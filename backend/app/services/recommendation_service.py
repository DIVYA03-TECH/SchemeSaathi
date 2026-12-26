from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.opportunity import Opportunity
from app.models.opportunity_chunk import OpportunityChunk
from app.models.user_profile import UserProfile
from app.schemas.opportunity import (
    OpportunityEligibilityResponse,
    OpportunityOut,
    RecommendationCitation,
    RecommendationExplainRequest,
    RecommendationRequest,
    RecommendationResponse,
    RecommendedOpportunityOut,
)
from app.schemas.user_profile import OpportunityTypeFilter, UserProfileSchema
from app.services.eligibility_engine import evaluate_opportunity_eligibility
from app.services.profile_service import create_user_profile
from app.services.rag.rag_service import (
    TYPE_MAP,
    build_profile_search_query,
    generate_grounded_explanations,
    has_indexed_chunks,
)
from app.services.rag.vector_store import semantic_search_chunks


def _profile_model_to_schema(row: UserProfile) -> UserProfileSchema:
    return UserProfileSchema(
        age=row.age,
        state=row.state or "",
        gender=row.gender or "",
        qualification=row.qualification or "",
        academic_year=row.academic_year or "",
        branch=row.branch or "",
        cgpa=row.cgpa,
        category=row.category or "",
        family_income=row.family_income or "",
        disability_status=row.disability_status or "",
        skills=row.skills or [],
        experience=row.experience or "",
        interests=row.interests or [],
        preferred_location=row.preferred_location or "",
        preferred_mode=row.preferred_mode or "",
    )


async def generate_recommendations(
    db: Session,
    payload: RecommendationRequest,
    *,
    persisted_profile_id: int | None = None,
) -> RecommendationResponse:
    if persisted_profile_id is None and payload.save_profile:
        saved = create_user_profile(db, payload.user_profile)
        persisted_profile_id = saved.id

    target_type = TYPE_MAP[payload.opportunity_type]
    profile = payload.user_profile
    today = datetime.now(timezone.utc).date()

    # 1. Database retrieval (public recommendations only ever inspect Verified, non-expired records)
    stmt = select(Opportunity).where(
        Opportunity.verification_status == "Verified",
        Opportunity.status.in_(["open", "closing_soon", "unknown", "upcoming"]),
        or_(
            Opportunity.application_deadline.is_(None),
            Opportunity.application_deadline >= today,
        ),
    )
    if target_type is not None:
        stmt = stmt.where(Opportunity.opportunity_type == target_type)
    if profile.state:
        stmt = stmt.where(
            or_(
                Opportunity.state == "All India",
                Opportunity.state.ilike(profile.state),
            )
        )
    db_rows = list(db.scalars(stmt.limit(60)).all())

    # 2. RAG Semantic retrieval (if vector chunks are indexed)
    similarity_by_opp: dict[int, float] = {}
    citations_by_opp: dict[int, list[RecommendationCitation]] = {}
    excerpts_by_opp: dict[int, list[str]] = {}
    opp_by_id: dict[int, Opportunity] = {row.id: row for row in db_rows}

    search_query = build_profile_search_query(payload.opportunity_type, profile)
    if has_indexed_chunks(db):
        try:
            chunk_hits = await semantic_search_chunks(
                db,
                query_text=search_query,
                opportunity_type=target_type,
                state=profile.state or None,
                limit=36,
            )
            for hit in chunk_hits:
                if hit.opportunity is None:
                    continue
                if hit.opportunity.verification_status != "Verified":
                    continue
                if (
                    hit.opportunity.application_deadline is not None
                    and hit.opportunity.application_deadline < today
                ):
                    continue
                oid = hit.opportunity.id
                opp_by_id.setdefault(oid, hit.opportunity)
                prev_sim = similarity_by_opp.get(oid, 0.0)
                if hit.similarity_score > prev_sim:
                    similarity_by_opp[oid] = hit.similarity_score
                excerpts_by_opp.setdefault(oid, []).append(hit.chunk.content)
                citations_by_opp.setdefault(oid, []).append(
                    RecommendationCitation(
                        source_url=hit.chunk.source_url or hit.opportunity.source_url,
                        chunk_excerpt=hit.chunk.content[:280],
                        similarity_score=hit.similarity_score,
                    )
                )
        except Exception:
            # Continue cleanly with DB records if embedding service is unavailable
            pass

    if not opp_by_id:
        return RecommendationResponse(
            profile_id=persisted_profile_id,
            opportunities=[],
            total=0,
            opportunity_type=payload.opportunity_type,
            eligibility_status="Not Evaluated",
            match_score=None,
            matching_explanation=(
                "No verified opportunity records matched in PostgreSQL yet. "
                "Run official source extraction (/api/admin/ingest-catalog or /api/admin/extract) first."
            ),
            database_empty=True,
            total_verified_in_category=0,
        )

    # 3. Mandatory rule-based eligibility validation & weighted ranking
    evaluated_items: list[dict] = []
    for opp_id, opp in opp_by_id.items():
        sim = similarity_by_opp.get(opp_id)
        eval_res = evaluate_opportunity_eligibility(
            opp, profile, semantic_similarity=sim
        )
        if (
            not payload.include_ineligible
            and eval_res.eligibility_status == "Not Eligible"
        ):
            continue

        opp_out = OpportunityOut.model_validate(opp)
        rec_out = RecommendedOpportunityOut(
            opportunity=opp_out,
            eligibility_status=eval_res.eligibility_status,
            eligibility_validated=eval_res.eligibility_validated,
            validated_conditions=eval_res.validated_conditions,
            missing_requirements=eval_res.missing_requirements,
            match_score=eval_res.match_score,
            score_breakdown=eval_res.score_breakdown,
            matching_explanation=eval_res.matching_explanation,
            eligibility_summary=eval_res.eligibility_summary,
            official_source_url=opp.source_url,
            application_url=opp.application_url,
            last_verified_at=opp.last_verified_at,
            citations=citations_by_opp.get(opp_id, [])[:2],
        )
        evaluated_items.append(
            {
                "rec": rec_out,
                "opportunity": opp_out,
                "eligibility_status": eval_res.eligibility_status,
                "match_score": eval_res.match_score,
                "matching_explanation": eval_res.matching_explanation,
                "missing_requirements": eval_res.missing_requirements,
                "excerpts": excerpts_by_opp.get(opp_id, []),
            }
        )

    if not evaluated_items:
        return RecommendationResponse(
            profile_id=persisted_profile_id,
            opportunities=[],
            total=0,
            opportunity_type=payload.opportunity_type,
            eligibility_status="No Eligible Matches",
            match_score=None,
            matching_explanation=(
                "All inspected opportunities failed mandatory eligibility rules for your profile."
            ),
        )

    evaluated_items.sort(key=lambda item: item["match_score"], reverse=True)
    top_items = evaluated_items[:12]

    # 4. Grounded Gemini match explanations (never overrides eligibility)
    grounded = await generate_grounded_explanations(
        query_text=search_query,
        candidates=top_items,
    )
    if grounded is not None:
        by_id = {
            entry.opportunity_id: entry for entry in grounded.item_explanations
        }
        for item in top_items:
            rec: RecommendedOpportunityOut = item["rec"]
            if rec.opportunity.id in by_id:
                rec.matching_explanation = by_id[rec.opportunity.id].explanation
                rec.eligibility_summary = by_id[
                    rec.opportunity.id
                ].eligibility_summary
        summary_text = grounded.answer
    else:
        summary_text = (
            f"Evaluated {len(opp_by_id)} verified opportunities and ranked "
            f"the top {len(top_items)} matches by eligibility compatibility and relevance."
        )

    final_recs = [item["rec"] for item in top_items]
    avg_score = round(
        sum(r.match_score for r in final_recs) / len(final_recs), 1
    )
    eligible_count = sum(
        1 for r in final_recs if r.eligibility_status == "Eligible"
    )

    return RecommendationResponse(
        profile_id=persisted_profile_id,
        opportunities=final_recs,
        total=len(final_recs),
        opportunity_type=payload.opportunity_type,
        eligibility_status=(
            "Eligible Matches Found"
            if eligible_count > 0
            else "Possibly Eligible Matches Found"
        ),
        match_score=avg_score,
        matching_explanation=summary_text,
    )


async def generate_recommendations_for_profile_id(
    db: Session,
    *,
    profile_id: int,
    opportunity_type: OpportunityTypeFilter = "all",
    include_ineligible: bool = False,
) -> RecommendationResponse:
    profile_row = db.get(UserProfile, profile_id)
    if profile_row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User profile {profile_id} was not found.",
        )

    req = RecommendationRequest(
        opportunity_type=opportunity_type,
        user_profile=_profile_model_to_schema(profile_row),
        include_ineligible=include_ineligible,
        save_profile=False,
    )
    return await generate_recommendations(
        db, req, persisted_profile_id=profile_id
    )


async def explain_single_opportunity(
    db: Session, payload: RecommendationExplainRequest
) -> RecommendedOpportunityOut:
    opp = db.get(Opportunity, payload.opportunity_id)
    if opp is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Opportunity {payload.opportunity_id} was not found.",
        )

    if payload.user_profile is not None:
        profile = payload.user_profile
    elif payload.profile_id is not None:
        profile_row = db.get(UserProfile, payload.profile_id)
        if profile_row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"User profile {payload.profile_id} was not found.",
            )
        profile = _profile_model_to_schema(profile_row)
    else:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Provide either user_profile or profile_id.",
        )

    eval_res = evaluate_opportunity_eligibility(opp, profile)
    chunks = list(
        db.scalars(
            select(OpportunityChunk)
            .where(OpportunityChunk.opportunity_id == opp.id)
            .order_by(OpportunityChunk.chunk_index.asc())
            .limit(4)
        ).all()
    )
    opp_out = OpportunityOut.model_validate(opp)
    citations = [
        RecommendationCitation(
            source_url=chunk.source_url or opp.source_url,
            chunk_excerpt=chunk.content[:280],
            similarity_score=None,
        )
        for chunk in chunks[:2]
    ]

    candidate = {
        "opportunity": opp_out,
        "eligibility_status": eval_res.eligibility_status,
        "match_score": eval_res.match_score,
        "matching_explanation": eval_res.matching_explanation,
        "missing_requirements": eval_res.missing_requirements,
        "excerpts": [c.content for c in chunks],
    }

    explanation = eval_res.matching_explanation
    summary = eval_res.eligibility_summary

    grounded = await generate_grounded_explanations(
        query_text=f"Explain eligibility and match for {opp.name}",
        candidates=[candidate],
    )
    if grounded and grounded.item_explanations:
        explanation = grounded.item_explanations[0].explanation
        summary = grounded.item_explanations[0].eligibility_summary

    return RecommendedOpportunityOut(
        opportunity=opp_out,
        eligibility_status=eval_res.eligibility_status,
        eligibility_validated=eval_res.eligibility_validated,
        validated_conditions=eval_res.validated_conditions,
        missing_requirements=eval_res.missing_requirements,
        match_score=eval_res.match_score,
        score_breakdown=eval_res.score_breakdown,
        matching_explanation=explanation,
        eligibility_summary=summary,
        official_source_url=opp.source_url,
        application_url=opp.application_url,
        last_verified_at=opp.last_verified_at,
        citations=citations,
    )


def check_opportunity_eligibility(
    db: Session,
    *,
    opportunity_id: int,
    profile: UserProfileSchema,
) -> OpportunityEligibilityResponse:
    opp = db.get(Opportunity, opportunity_id)
    if opp is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Opportunity {opportunity_id} was not found.",
        )

    eval_res = evaluate_opportunity_eligibility(opp, profile)
    return OpportunityEligibilityResponse(
        opportunity=OpportunityOut.model_validate(opp),
        eligibility_status=eval_res.eligibility_status,
        eligibility_validated=eval_res.eligibility_validated,
        validated_conditions=eval_res.validated_conditions,
        missing_requirements=eval_res.missing_requirements,
        disqualifications=eval_res.disqualifications,
        match_score=eval_res.match_score,
        score_breakdown=eval_res.score_breakdown,
        matching_explanation=eval_res.matching_explanation,
        eligibility_summary=eval_res.eligibility_summary,
        official_source_url=opp.source_url,
        application_url=opp.application_url,
        last_verified_at=opp.last_verified_at,
    )
