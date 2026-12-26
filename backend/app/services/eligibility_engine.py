import re
from dataclasses import dataclass
from datetime import date, datetime, timezone

from app.models.opportunity import Opportunity
from app.schemas.opportunity import (
    EligibilityLabel,
    MatchScoreBreakdown,
)
from app.schemas.user_profile import UserProfileSchema

INCOME_UPPER_BOUNDS_INR: dict[str, int] = {
    "Below ₹1 Lakh": 100_000,
    "₹1 Lakh – ₹2.5 Lakh": 250_000,
    "₹2.5 Lakh – ₹5 Lakh": 500_000,
    "₹5 Lakh – ₹8 Lakh": 800_000,
    "Above ₹8 Lakh": 1_500_000,
}

QUALIFICATION_RANKS: list[tuple[str, int]] = [
    ("10th", 1),
    ("secondary", 1),
    ("matric", 1),
    ("12th", 2),
    ("higher secondary", 2),
    ("intermediate", 2),
    ("iti", 3),
    ("vocational", 3),
    ("diploma", 3),
    ("undergraduate", 4),
    ("bachelor", 4),
    ("b.tech", 4),
    ("b.e", 4),
    ("b.sc", 4),
    ("b.com", 4),
    ("b.a", 4),
    ("graduate", 4),
    ("postgraduate", 5),
    ("master", 5),
    ("m.tech", 5),
    ("m.sc", 5),
    ("mba", 5),
    ("doctorate", 6),
    ("phd", 6),
]

EXPERIENCE_MONTHS: dict[str, int] = {
    "Fresher / No prior experience": 0,
    "Less than 6 months": 3,
    "6 – 12 months": 9,
    "1 – 2 years": 18,
    "More than 2 years": 30,
}


@dataclass
class EligibilityEvaluationResult:
    eligibility_status: EligibilityLabel
    eligibility_validated: bool
    validated_conditions: list[str]
    missing_requirements: list[str]
    disqualifications: list[str]
    match_score: float
    score_breakdown: MatchScoreBreakdown
    matching_explanation: str
    eligibility_summary: str


def _infer_qualification_rank(text: str | None) -> int | None:
    if not text:
        return None
    lower = text.lower()
    matched = [rank for token, rank in QUALIFICATION_RANKS if token in lower]
    return max(matched) if matched else None


def _tokenize(text: str | None) -> set[str]:
    if not text:
        return set()
    return {
        token
        for token in re.findall(r"[a-zA-Z0-9\+\#]+", text.lower())
        if len(token) > 1
    }


def _compute_freshness_score(opp: Opportunity) -> float:
    ref_dt = opp.last_verified_at or opp.updated_at or opp.created_at
    if ref_dt is None:
        return 1.0
    if ref_dt.tzinfo is None:
        ref_dt = ref_dt.replace(tzinfo=timezone.utc)
    days_old = max(0, (datetime.now(timezone.utc) - ref_dt).days)
    if days_old <= 7:
        return 5.0
    if days_old <= 30:
        return 4.0
    if days_old <= 90:
        return 2.5
    return 1.0


def evaluate_opportunity_eligibility(
    opp: Opportunity,
    profile: UserProfileSchema,
    *,
    semantic_similarity: float | None = None,
) -> EligibilityEvaluationResult:
    validated_conditions: list[str] = []
    missing_requirements: list[str] = []
    disqualifications: list[str] = []

    # 1. Application deadline / closed status check
    if opp.status == "closed":
        disqualifications.append("Opportunity status is marked closed.")
    elif opp.application_deadline and opp.application_deadline < date.today():
        disqualifications.append(
            f"Application deadline ({opp.application_deadline.isoformat()}) has passed."
        )

    # 2. Age requirements
    if opp.age_min is not None or opp.age_max is not None:
        if profile.age is None:
            missing_requirements.append(
                f"Age ({opp.age_min or 'any'}–{opp.age_max or 'any'} years required)"
            )
        else:
            min_ok = opp.age_min is None or profile.age >= opp.age_min
            max_ok = opp.age_max is None or profile.age <= opp.age_max
            if min_ok and max_ok:
                validated_conditions.append(
                    f"Age {profile.age} is within the allowed range."
                )
            else:
                disqualifications.append(
                    f"Age {profile.age} does not meet age requirement ({opp.age_min or 'any'}–{opp.age_max or 'any'})."
                )

    # 3. State / UT eligibility
    if opp.state.lower() == "all india":
        validated_conditions.append("Open to residents across All India.")
    elif not profile.state:
        missing_requirements.append(f"State / UT residency ({opp.state} required)")
    elif opp.state.lower() == profile.state.lower():
        validated_conditions.append(f"State / UT matches ({profile.state}).")
    else:
        disqualifications.append(
            f"Restricted to {opp.state} (your profile state is {profile.state})."
        )

    # 4. Educational qualification
    qual_match_ratio = 0.5
    if opp.qualification:
        if not profile.qualification:
            missing_requirements.append(
                f"Educational qualification ({opp.qualification} required)"
            )
            qual_match_ratio = 0.2
        else:
            req_rank = _infer_qualification_rank(opp.qualification)
            user_rank = _infer_qualification_rank(profile.qualification)
            if req_rank is not None and user_rank is not None:
                if user_rank >= req_rank:
                    validated_conditions.append(
                        f"Qualification ({profile.qualification}) meets minimum ({opp.qualification})."
                    )
                    qual_match_ratio = 1.0
                else:
                    disqualifications.append(
                        f"Requires {opp.qualification}; profile lists {profile.qualification}."
                    )
                    qual_match_ratio = 0.0
            else:
                overlap = _tokenize(opp.qualification) & _tokenize(
                    profile.qualification
                )
                if overlap:
                    validated_conditions.append(
                        f"Qualification aligns with {opp.qualification}."
                    )
                    qual_match_ratio = 1.0
                else:
                    missing_requirements.append(
                        f"Confirm qualification equivalence for: {opp.qualification}"
                    )
                    qual_match_ratio = 0.5

    # 5. Academic year
    if opp.academic_year:
        if not profile.academic_year:
            missing_requirements.append(
                f"Academic year ({opp.academic_year} specified)"
            )
        else:
            req_yr = opp.academic_year.lower()
            user_yr = profile.academic_year.lower()
            if (
                user_yr in req_yr
                or "all" in req_yr
                or "any" in req_yr
                or ("pursuing" in req_yr and "graduated" not in user_yr)
            ):
                validated_conditions.append(
                    f"Academic year ({profile.academic_year}) aligns."
                )
            else:
                disqualifications.append(
                    f"Academic year ({profile.academic_year}) does not match {opp.academic_year}."
                )

    # 6. Degree / branch
    branch_bonus = 0.0
    if opp.branch:
        if not profile.branch:
            missing_requirements.append(
                f"Degree / branch / stream ({opp.branch})"
            )
        else:
            opp_branch_tokens = _tokenize(opp.branch)
            user_branch_tokens = _tokenize(profile.branch)
            tech_aliases = {
                "b.tech",
                "btech",
                "tech",
                "b.e",
                "be",
                "engineering",
                "technical",
                "computer",
                "cs",
                "cse",
                "it",
                "ece",
                "eee",
                "mechanical",
                "civil",
                "diploma",
                "polytechnic",
                "bca",
                "mca",
            }
            opp_is_tech = bool(opp_branch_tokens & tech_aliases)
            user_is_tech = bool(user_branch_tokens & tech_aliases)
            if "all" in opp_branch_tokens or "any" in opp_branch_tokens:
                validated_conditions.append("Open to all academic branches.")
                branch_bonus = 1.0
            elif (opp_branch_tokens & user_branch_tokens) or (
                opp_is_tech and user_is_tech
            ):
                validated_conditions.append(
                    f"Branch ({profile.branch}) matches {opp.branch}."
                )
                branch_bonus = 1.0
            else:
                disqualifications.append(
                    f"Branch restriction ({opp.branch}) does not match {profile.branch}."
                )

    # 7. Minimum CGPA / percentage
    if opp.minimum_cgpa is not None:
        if profile.cgpa is None:
            missing_requirements.append(
                f"Minimum CGPA / percentage ({opp.minimum_cgpa} required)"
            )
        else:
            normalized_cgpa = (
                profile.cgpa / 10.0 if profile.cgpa > 10.0 else profile.cgpa
            )
            req_cgpa = (
                opp.minimum_cgpa / 10.0
                if opp.minimum_cgpa > 10.0
                else opp.minimum_cgpa
            )
            if normalized_cgpa >= req_cgpa:
                validated_conditions.append(
                    f"Academic score ({profile.cgpa}) meets minimum {opp.minimum_cgpa}."
                )
            else:
                disqualifications.append(
                    f"Academic score ({profile.cgpa}) is below minimum {opp.minimum_cgpa}."
                )

    # 8. Family income limit
    if opp.income_limit is not None:
        if not profile.family_income:
            missing_requirements.append(
                f"Annual family income (must be ≤ ₹{opp.income_limit:,})"
            )
        else:
            estimated_income = INCOME_UPPER_BOUNDS_INR.get(profile.family_income)
            if estimated_income is None:
                missing_requirements.append(
                    f"Verify family income against ceiling of ₹{opp.income_limit:,}"
                )
            elif estimated_income <= opp.income_limit:
                validated_conditions.append(
                    f"Family income ({profile.family_income}) is within ₹{opp.income_limit:,} ceiling."
                )
            else:
                disqualifications.append(
                    f"Family income ({profile.family_income}) exceeds limit of ₹{opp.income_limit:,}."
                )

    # 9. Gender eligibility
    if opp.gender_eligibility and opp.gender_eligibility.lower() not in {
        "all",
        "any",
    }:
        if not profile.gender or profile.gender == "Prefer not to say":
            missing_requirements.append(
                f"Gender eligibility ({opp.gender_eligibility})"
            )
        elif profile.gender.lower() in opp.gender_eligibility.lower():
            validated_conditions.append(
                f"Gender criteria ({opp.gender_eligibility}) matched."
            )
        else:
            disqualifications.append(
                f"Opportunity is restricted to {opp.gender_eligibility}."
            )

    # 10. Social category eligibility
    if opp.category_eligibility:
        allowed_lower = [c.lower() for c in opp.category_eligibility]
        if "all" in allowed_lower:
            validated_conditions.append("Open to all social categories.")
        elif not profile.category:
            missing_requirements.append(
                f"Social category ({', '.join(opp.category_eligibility)} eligible)"
            )
        elif profile.category.lower() in allowed_lower:
            validated_conditions.append(
                f"Social category ({profile.category}) is eligible."
            )
        else:
            disqualifications.append(
                f"Restricted to categories: {', '.join(opp.category_eligibility)}."
            )

    # 11. Disability eligibility
    if opp.disability_eligibility and opp.disability_eligibility.lower() not in {
        "none",
        "all",
        "any",
    }:
        if not profile.disability_status:
            missing_requirements.append(
                f"Disability status ({opp.disability_eligibility})"
            )
        elif (
            "pwbd" in opp.disability_eligibility.lower()
            and profile.disability_status.lower() == "none"
        ):
            disqualifications.append(
                f"Restricted to Persons with Benchmark Disabilities ({opp.disability_eligibility})."
            )
        else:
            validated_conditions.append("Disability eligibility condition matched.")

    # 12. Required skills & Experience requirements (parsed from eligibility text if present)
    combined_opp_text = f"{opp.eligibility} {opp.description}".lower()
    if opp.opportunity_type == "internship" and profile.skills:
        matched_skills = [
            skill
            for skill in profile.skills
            if skill.lower() in combined_opp_text
        ]
        if matched_skills:
            validated_conditions.append(
                f"Skills match source requirements: {', '.join(matched_skills)}."
            )

    exp_match = re.search(
        r"(\d+)\s*\+?\s*(year|years|month|months)\s*(of)?\s*experience",
        combined_opp_text,
    )
    if exp_match:
        qty = int(exp_match.group(1))
        unit = exp_match.group(2)
        required_months = qty * 12 if "year" in unit else qty
        if not profile.experience:
            missing_requirements.append(
                f"Prior experience ({exp_match.group(0)} mentioned in source)"
            )
        else:
            user_months = EXPERIENCE_MONTHS.get(profile.experience, 0)
            if user_months >= required_months:
                validated_conditions.append(
                    f"Experience ({profile.experience}) meets requirement."
                )
            else:
                disqualifications.append(
                    f"Requires {exp_match.group(0)}; profile indicates {profile.experience}."
                )

    # Final classification rule: never assume missing info, never override failures
    if disqualifications:
        eligibility_status: EligibilityLabel = "Not Eligible"
        eligibility_validated = True
    elif missing_requirements or len(validated_conditions) == 0:
        eligibility_status = "Possibly Eligible"
        eligibility_validated = False
    else:
        eligibility_status = "Eligible"
        eligibility_validated = True

    # Weighted Match Score: 50% Eligibility + 20% Interest + 15% Qualification + 10% Location + 5% Freshness
    if eligibility_status == "Not Eligible":
        eligibility_pts = 0.0
    elif eligibility_status == "Eligible":
        eligibility_pts = 50.0
    else:
        total_checks = max(
            1, len(validated_conditions) + len(missing_requirements)
        )
        eligibility_pts = round(
            25.0 + (20.0 * (len(validated_conditions) / total_checks)), 1
        )

    # Interest relevance (20%)
    interest_tokens = _tokenize(
        " ".join(profile.interests + profile.skills)
    )
    opp_tokens = _tokenize(
        f"{opp.name} {opp.description} {opp.eligibility} {opp.branch or ''}"
    )
    if interest_tokens:
        keyword_ratio = min(
            1.0, len(interest_tokens & opp_tokens) / max(1, min(4, len(interest_tokens)))
        )
    else:
        keyword_ratio = 0.5
    if semantic_similarity is not None:
        interest_pts = round(
            20.0 * ((keyword_ratio * 0.4) + (semantic_similarity * 0.6)), 1
        )
    else:
        interest_pts = round(20.0 * keyword_ratio, 1)

    # Qualification relevance (15%)
    qual_pts = round(
        min(15.0, (qual_match_ratio * 10.0) + (branch_bonus * 5.0)), 1
    )

    # Location & mode preference (10%)
    location_pts = 5.0
    if opp.state.lower() == "all india" or (
        profile.state and opp.state.lower() == profile.state.lower()
    ):
        location_pts += 2.5
    if profile.preferred_location and opp.location:
        if (
            profile.preferred_location.lower() in opp.location.lower()
            or "anywhere" in profile.preferred_location.lower()
        ):
            location_pts += 1.5
    if (
        profile.preferred_mode
        and profile.preferred_mode.lower() != "any"
        and opp.mode
        and opp.mode.lower() == profile.preferred_mode.lower()
    ):
        location_pts += 1.0
    location_pts = round(min(10.0, location_pts), 1)

    # Opportunity freshness (5%)
    freshness_pts = _compute_freshness_score(opp)

    total_score = round(
        eligibility_pts
        + interest_pts
        + qual_pts
        + location_pts
        + freshness_pts,
        1,
    )

    # Guard: never allow relevance score to mask mandatory eligibility failure
    if eligibility_status == "Not Eligible":
        total_score = min(total_score, 25.0)

    breakdown = MatchScoreBreakdown(
        eligibility_compatibility=eligibility_pts,
        interest_relevance=interest_pts,
        qualification_relevance=qual_pts,
        location_preference=location_pts,
        opportunity_freshness=freshness_pts,
    )

    if disqualifications:
        explanation = "Not eligible: " + " ".join(disqualifications)
    elif missing_requirements:
        base_facts = (
            " ".join(validated_conditions)
            if validated_conditions
            else "Potential match based on category and scope."
        )
        explanation = (
            f"{base_facts} Verification needed for: "
            + "; ".join(missing_requirements)
            + "."
        )
    else:
        explanation = " ".join(validated_conditions)

    eligibility_summary = opp.eligibility

    return EligibilityEvaluationResult(
        eligibility_status=eligibility_status,
        eligibility_validated=eligibility_validated,
        validated_conditions=validated_conditions,
        missing_requirements=missing_requirements,
        disqualifications=disqualifications,
        match_score=total_score,
        score_breakdown=breakdown,
        matching_explanation=explanation,
        eligibility_summary=eligibility_summary,
    )
