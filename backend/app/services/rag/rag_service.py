import asyncio
import json

from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.opportunity_chunk import OpportunityChunk
from app.schemas.opportunity import OpportunityOut
from app.schemas.rag import (
    RagOpportunityRecommendation,
    SemanticSearchRequest,
    SemanticSearchResponse,
    SourceCitation,
)
from app.schemas.user_profile import OpportunityTypeFilter, UserProfileSchema
from app.services.eligibility_engine import evaluate_opportunity_eligibility
from app.services.rag.vector_store import (
    RetrievedChunkResult,
    semantic_search_chunks,
)

TYPE_MAP: dict[OpportunityTypeFilter, str | None] = {
    "internships": "internship",
    "schemes": "scheme",
    "scholarships": "scholarship",
    "apprenticeships": "apprenticeship",
    "all": None,
}


class _GroundedItemExplanation(BaseModel):
    opportunity_id: int
    explanation: str
    eligibility_summary: str


class _GroundedRagGeneration(BaseModel):
    answer: str
    item_explanations: list[_GroundedItemExplanation] = Field(
        default_factory=list
    )


RAG_GROUNDING_INSTRUCTION = """
You are a grounded assistant for the India Schemes & Internships Intelligence Portal.

STRICT GROUNDING RULES:
1. Answer ONLY using the provided retrieved source chunks, verified opportunity records, and backend-evaluated eligibility facts.
2. NEVER invent schemes, stipends, benefits, deadlines, documents, eligibility criteria, or official URLs.
3. NEVER override or contradict the backend `eligibility_status` (`Eligible`, `Possibly Eligible`, `Not Eligible`).
4. Summarize eligibility requirements and clearly mention any `missing_requirements` that still need user verification.
5. If requested information is absent from the retrieved official source chunks, write: "Information not available in the official source."
"""


def build_profile_search_query(
    opportunity_type: OpportunityTypeFilter,
    profile: UserProfileSchema | None,
    explicit_query: str | None = None,
) -> str:
    parts: list[str] = []
    if explicit_query and explicit_query.strip():
        parts.append(explicit_query.strip())

    if opportunity_type != "all":
        parts.append(f"Opportunity category: {opportunity_type}")

    if profile is not None:
        if profile.state:
            parts.append(f"State: {profile.state}")
        if profile.qualification:
            parts.append(f"Qualification: {profile.qualification}")
        if profile.branch:
            parts.append(f"Branch/Course: {profile.branch}")
        if profile.interests:
            parts.append(f"Interests: {', '.join(profile.interests)}")
        if profile.category:
            parts.append(f"Category: {profile.category}")
        if profile.preferred_location:
            parts.append(f"Location: {profile.preferred_location}")
        if profile.preferred_mode:
            parts.append(f"Mode: {profile.preferred_mode}")

    return (
        " | ".join(parts)
        or "Indian government schemes, scholarships, internships, apprenticeships"
    )


async def generate_grounded_explanations(
    *,
    query_text: str,
    candidates: list[dict],
) -> _GroundedRagGeneration | None:
    settings = get_settings()
    if not settings.gemini_api_key.strip() or not candidates:
        return None

    context_blocks: list[str] = []
    for item in candidates:
        opp: OpportunityOut = item["opportunity"]
        excerpts: list[str] = item.get("excerpts", [])
        missing: list[str] = item.get("missing_requirements", [])
        context_blocks.append(
            f"Opportunity ID: {opp.id}\n"
            f"Name: {opp.name}\n"
            f"Organization: {opp.organization}\n"
            f"Backend Eligibility Status: {item['eligibility_status']}\n"
            f"Backend Match Score: {item['match_score']}/100\n"
            f"Backend Validated Facts: {item['matching_explanation']}\n"
            f"Missing Information: {', '.join(missing) if missing else 'None'}\n"
            f"Official Source Eligibility Text: {opp.eligibility}\n"
            f"Official Source URL: {opp.source_url}\n"
            f"Official Application URL: {opp.application_url}\n"
            f"Application Deadline: {opp.application_deadline or 'Information not available in the official source.'}\n"
            f"Stipend / Benefits: {opp.stipend or opp.benefits or 'Information not available in the official source.'}\n"
            f"Retrieved Official Excerpts:\n"
            + ("\n".join(excerpts[:3]) if excerpts else opp.description[:600])
        )

    prompt = (
        f"User Query / Profile Context:\n{query_text}\n\n"
        f"Retrieved & Backend-Validated Opportunities:\n\n"
        + "\n---\n".join(context_blocks)
    )

    client = genai.Client(api_key=settings.gemini_api_key.strip())
    for attempt in range(settings.extraction_max_retries):
        try:
            response = await asyncio.to_thread(
                client.models.generate_content,
                model=settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=RAG_GROUNDING_INSTRUCTION,
                    response_mime_type="application/json",
                    response_schema=_GroundedRagGeneration,
                ),
            )
            raw_json = (response.text or "").strip()
            if not raw_json:
                return None
            return _GroundedRagGeneration.model_validate(json.loads(raw_json))
        except Exception:
            if attempt < settings.extraction_max_retries - 1:
                await asyncio.sleep(2**attempt)
                continue
            return None
    return None


def has_indexed_chunks(db: Session) -> bool:
    count = db.scalar(select(func.count()).select_from(OpportunityChunk)) or 0
    return count > 0


async def run_rag_retrieval(
    db: Session,
    request: SemanticSearchRequest,
) -> SemanticSearchResponse:
    target_type = TYPE_MAP[request.opportunity_type]
    effective_state = request.state or (
        request.user_profile.state if request.user_profile else None
    )
    search_text = build_profile_search_query(
        request.opportunity_type, request.user_profile, request.query
    )

    retrieved_chunks: list[RetrievedChunkResult] = []
    if has_indexed_chunks(db):
        retrieved_chunks = await semantic_search_chunks(
            db,
            query_text=search_text,
            opportunity_type=target_type,
            state=effective_state,
            limit=36,
        )

    if not retrieved_chunks:
        return SemanticSearchResponse(
            query=request.query,
            answer="Information not available in the official source.",
            opportunities=[],
            total=0,
            citations=[],
            retrieved_chunks_count=0,
        )

    grouped_chunks: dict[int, list[RetrievedChunkResult]] = {}
    for item in retrieved_chunks:
        if item.opportunity is None:
            continue
        grouped_chunks.setdefault(item.opportunity.id, []).append(item)

    profile = request.user_profile or UserProfileSchema()
    candidates: list[dict] = []
    all_citations: list[SourceCitation] = []

    for opp_id, chunk_hits in grouped_chunks.items():
        opp = chunk_hits[0].opportunity
        if opp is None or opp.verification_status != "Verified":
            continue

        max_sim = max(hit.similarity_score for hit in chunk_hits)
        eval_res = evaluate_opportunity_eligibility(
            opp, profile, semantic_similarity=max_sim
        )
        if eval_res.eligibility_status == "Not Eligible":
            continue

        opp_out = OpportunityOut.model_validate(opp)
        citations = [
            SourceCitation(
                opportunity_id=opp.id,
                title=opp.name,
                source_url=hit.chunk.source_url or opp.source_url,
                official_application_url=opp.application_url,
                chunk_excerpt=hit.chunk.content[:320],
                similarity_score=hit.similarity_score,
                last_verified_at=opp.last_verified_at,
            )
            for hit in chunk_hits[:2]
        ]
        all_citations.extend(citations)

        rec = RagOpportunityRecommendation(
            opportunity=opp_out,
            eligibility_status=eval_res.eligibility_status,
            eligibility_validated=eval_res.eligibility_validated,
            validated_conditions=eval_res.validated_conditions,
            match_score=eval_res.match_score,
            semantic_similarity=max_sim,
            matching_explanation=eval_res.matching_explanation,
            citations=citations,
        )
        candidates.append(
            {
                "rec": rec,
                "opportunity": opp_out,
                "eligibility_status": eval_res.eligibility_status,
                "match_score": eval_res.match_score,
                "matching_explanation": eval_res.matching_explanation,
                "missing_requirements": eval_res.missing_requirements,
                "excerpts": [hit.chunk.content for hit in chunk_hits],
            }
        )

    candidates.sort(key=lambda item: item["match_score"], reverse=True)
    top_candidates = candidates[: request.top_k]

    grounded = await generate_grounded_explanations(
        query_text=search_text,
        candidates=top_candidates,
    )

    if grounded is not None:
        explanation_map = {
            item.opportunity_id: item.explanation
            for item in grounded.item_explanations
        }
        for item in top_candidates:
            rec: RagOpportunityRecommendation = item["rec"]
            if rec.opportunity.id in explanation_map:
                rec.matching_explanation = (
                    f"{explanation_map[rec.opportunity.id]} "
                    f"(Eligibility: {rec.eligibility_status}.)"
                )
        answer_text = grounded.answer
    else:
        answer_text = (
            f"Retrieved {len(top_candidates)} official opportunity matches "
            f"with backend-validated eligibility status."
            if top_candidates
            else "Information not available in the official source."
        )

    final_opportunities = [item["rec"] for item in top_candidates]
    return SemanticSearchResponse(
        query=request.query,
        answer=answer_text,
        opportunities=final_opportunities,
        total=len(final_opportunities),
        citations=all_citations[:12],
        retrieved_chunks_count=len(retrieved_chunks),
    )
