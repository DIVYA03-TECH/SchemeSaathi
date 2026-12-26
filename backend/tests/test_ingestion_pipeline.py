import asyncio
from datetime import date, timedelta
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.database.base import Base
from app.models.opportunity import Opportunity
from app.models.opportunity_audit_log import OpportunityAuditLog
from app.models.source import Source
from app.schemas.extraction import (
    ExtractedOpportunitySchema,
    OpportunityReviewUpdateRequest,
    VerifyOpportunityRequest,
)
from app.services.extraction.fetcher import ExtractedDocumentContent
from app.services.extraction.ingestion_pipeline import (
    get_source_lock,
    run_url_extraction,
)
from app.services.opportunity_service import (
    apply_verification_decision,
    expire_past_deadline_opportunities,
    query_opportunities,
    update_opportunity_review_fields,
)
from app.services.url_guard import validate_safe_public_url


@pytest.fixture()
def db_session() -> Session:
    engine = create_engine("sqlite:///:memory:", future=True)
    Base.metadata.create_all(engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


def _make_source(db: Session, url: str = "https://scholarships.gov.in/All-Scholarships") -> Source:
    src = Source(
        name="Test Official Portal",
        source_url=url,
        category="scholarships",
        source_type="webpage",
        government_level="central",
        active=True,
    )
    db.add(src)
    db.commit()
    db.refresh(src)
    return src


def test_invalid_and_private_urls_blocked() -> None:
    for bad_url in [
        "http://localhost:8000/secret",
        "http://127.0.0.1/admin",
        "ftp://scholarships.gov.in/file",
        "http://169.254.169.254/latest/meta-data/",
    ]:
        with pytest.raises(HTTPException) as exc:
            validate_safe_public_url(bad_url)
        assert exc.value.status_code == 400


@pytest.mark.asyncio
async def test_successful_extraction_and_missing_fields_flagged(db_session: Session) -> None:
    src = _make_source(db_session)
    future_date = date.today() + timedelta(days=30)

    extracted = [
        ExtractedOpportunitySchema(
            name="National Means Scholarship",
            description="Central government financial assistance scheme for eligible students.",
            opportunity_type="scholarship",
            government_level="central",
            organization="Ministry of Education",
            eligibility="Indian students meeting income and merit rules.",
            application_deadline=future_date,
            official_application_url="https://scholarships.gov.in/apply/nms",
            source_url=src.source_url,
            application_status="open",
            confidence_score=0.92,
        ),
        ExtractedOpportunitySchema(
            name="Incomplete Ministry Grant",
            description="Official notification without stated closing date.",
            opportunity_type="scheme",
            government_level="central",
            organization="Ministry of Education",
            eligibility="Open to graduate applicants.",
            application_deadline=None,
            official_application_url=None,
            source_url=src.source_url,
            application_status="unknown",
            confidence_score=0.60,
            uncertainty_notes="Deadline missing in PDF.",
        ),
    ]

    with (
        patch(
            "app.services.extraction.ingestion_pipeline.fetch_source_content",
            new=AsyncMock(
                return_value=ExtractedDocumentContent(
                    cleaned_text="Sample official notification text",
                    source_url=src.source_url,
                    discovered_links=[],
                    extraction_method="httpx+beautifulsoup",
                )
            ),
        ),
        patch(
            "app.services.extraction.ingestion_pipeline.extract_opportunities_with_gemini",
            new=AsyncMock(return_value=extracted),
        ),
        patch(
            "app.services.extraction.ingestion_pipeline.index_opportunity_chunks",
            new=AsyncMock(return_value=0),
        ),
    ):
        res = await run_url_extraction(
            db_session,
            source_id=src.id,
            source_url=None,
            source_name=None,
            government_level="central",
            state=None,
            use_playwright=False,
        )

    assert res.job.records_created == 2
    assert res.flagged_for_review_count == 2  # Never auto-verified on extraction

    # Public endpoint must return 0 until admin approves
    public_page = query_opportunities(db_session)
    assert public_page.total == 0

    rows = db_session.query(Opportunity).order_by(Opportunity.id.asc()).all()
    assert rows[0].verification_status == "Discovered"
    assert rows[1].verification_status == "Pending Review"
    assert rows[1].application_deadline is None


@pytest.mark.asyncio
async def test_duplicate_detection_updates_and_logs_audit(db_session: Session) -> None:
    src = _make_source(db_session)
    future_date = date.today() + timedelta(days=45)

    item_v1 = ExtractedOpportunitySchema(
        name="AICTE Pragati Scholarship Scheme",
        description="AICTE scholarship supporting technical education.",
        opportunity_type="scholarship",
        government_level="central",
        organization="AICTE",
        eligibility="First year girl students in degree/diploma.",
        application_deadline=future_date,
        official_application_url="https://scholarships.gov.in/pragati",
        source_url=src.source_url,
        application_status="open",
        confidence_score=0.90,
        stipend="Rs 50,000 per annum",
    )

    with (
        patch(
            "app.services.extraction.ingestion_pipeline.fetch_source_content",
            new=AsyncMock(
                return_value=ExtractedDocumentContent(
                    cleaned_text="Official AICTE page",
                    source_url=src.source_url,
                    discovered_links=[],
                    extraction_method="httpx+beautifulsoup",
                )
            ),
        ),
        patch(
            "app.services.extraction.ingestion_pipeline.extract_opportunities_with_gemini",
            new=AsyncMock(return_value=[item_v1]),
        ),
        patch(
            "app.services.extraction.ingestion_pipeline.index_opportunity_chunks",
            new=AsyncMock(return_value=0),
        ),
    ):
        await run_url_extraction(
            db_session,
            source_id=src.id,
            source_url=None,
            source_name=None,
            government_level="central",
            state=None,
            use_playwright=False,
        )

    item_v2 = item_v1.model_copy(
        update={
            "name": "AICTE Pragati Scholarship Scheme ",
            "stipend": "Rs 50,000/year updated",
        }
    )

    with (
        patch(
            "app.services.extraction.ingestion_pipeline.fetch_source_content",
            new=AsyncMock(
                return_value=ExtractedDocumentContent(
                    cleaned_text="Official AICTE updated page",
                    source_url=src.source_url,
                    discovered_links=[],
                    extraction_method="httpx+beautifulsoup",
                )
            ),
        ),
        patch(
            "app.services.extraction.ingestion_pipeline.extract_opportunities_with_gemini",
            new=AsyncMock(return_value=[item_v2]),
        ),
        patch(
            "app.services.extraction.ingestion_pipeline.index_opportunity_chunks",
            new=AsyncMock(return_value=0),
        ),
    ):
        res2 = await run_url_extraction(
            db_session,
            source_id=src.id,
            source_url=None,
            source_name=None,
            government_level="central",
            state=None,
            use_playwright=False,
        )

    assert res2.job.records_created == 0
    assert res2.job.records_updated == 1
    assert db_session.query(Opportunity).count() == 1
    logs = db_session.query(OpportunityAuditLog).all()
    assert any(l.action == "updated_from_source" for l in logs)


@pytest.mark.asyncio
async def test_gemini_malformed_json_failure_records_failed_job(db_session: Session) -> None:
    src = _make_source(db_session)

    with (
        patch(
            "app.services.extraction.ingestion_pipeline.fetch_source_content",
            new=AsyncMock(
                return_value=ExtractedDocumentContent(
                    cleaned_text="Official notification body",
                    source_url=src.source_url,
                    discovered_links=[],
                    extraction_method="httpx+beautifulsoup",
                )
            ),
        ),
        patch(
            "app.services.extraction.ingestion_pipeline.extract_opportunities_with_gemini",
            new=AsyncMock(side_effect=HTTPException(status_code=502, detail="Gemini returned malformed JSON.")),
        ),
    ):
        with pytest.raises(HTTPException) as exc:
            await run_url_extraction(
                db_session,
                source_id=src.id,
                source_url=None,
                source_name=None,
                government_level="central",
                state=None,
                use_playwright=False,
            )
    assert exc.value.status_code == 502
    db_session.refresh(src)
    assert src.last_sync_status == "failed"


@pytest.mark.asyncio
async def test_concurrency_lock_blocks_duplicate_source_sync(db_session: Session) -> None:
    src = _make_source(db_session)
    lock = get_source_lock(src.id)
    async with lock:
        with pytest.raises(HTTPException) as exc:
            await run_url_extraction(
                db_session,
                source_id=src.id,
                source_url=None,
                source_name=None,
                government_level="central",
                state=None,
                use_playwright=False,
            )
        assert exc.value.status_code == 409


def test_verification_edit_approve_reject_and_auto_expiry(db_session: Session) -> None:
    opp = Opportunity(
        name="National Apprenticeship Stipend Scheme",
        description="Official apprenticeship scheme under MSDE.",
        opportunity_type="apprenticeship",
        government_level="central",
        state="All India",
        organization="Ministry of Skill Development",
        eligibility="ITI / Diploma holders",
        application_deadline=date.today() + timedelta(days=10),
        application_url="https://apprenticeshipindia.gov.in/apply",
        source_url="https://apprenticeshipindia.gov.in/",
        status="open",
        verification_status="Pending Review",
        needs_manual_review=True,
    )
    db_session.add(opp)
    db_session.commit()
    db_session.refresh(opp)

    update_opportunity_review_fields(
        db_session,
        opp.id,
        OpportunityReviewUpdateRequest(stipend="Rs 9,000/month"),
        actor="reviewer1",
    )
    approved = apply_verification_decision(
        db_session,
        opp.id,
        VerifyOpportunityRequest(approved=True, verification_status="Verified"),
        actor="reviewer1",
    )
    assert approved.verification_status == "Verified"
    assert query_opportunities(db_session).total == 1

    # Simulate deadline passing
    opp.application_deadline = date.today() - timedelta(days=2)
    db_session.commit()
    expired_n = expire_past_deadline_opportunities(db_session)
    assert expired_n == 1
    assert query_opportunities(db_session).total == 0

    rejected = apply_verification_decision(
        db_session,
        opp.id,
        VerifyOpportunityRequest(approved=False, verification_status="Rejected"),
        actor="reviewer1",
    )
    assert rejected.verification_status == "Rejected"
    assert get_settings().app_name


def test_internshala_catalog_seed_and_jsonld_preservation(db_session: Session) -> None:
    from app.services.extraction.fetcher import _clean_html_with_beautifulsoup
    from app.services.source_registry import seed_default_sources

    created = seed_default_sources(db_session)
    created_urls = {s.source_url for s in created}
    for expected_url in [
        "https://internshala.com/internships",
        "https://unstop.com/internships",
        "https://pminternship.mca.gov.in/",
        "https://www.linkedin.com/jobs/internship-jobs-india",
        "https://in.indeed.com/q-internship-jobs.html",
        "https://www.skillindiadigital.gov.in/courses",
        "https://www.buddy4study.com/scholarships",
        "https://www.vidyasaarathi.co.in/Vidyasaarathi/scholarship",
        "https://scholarshipportal.mp.nic.in/",
        "https://nats.education.gov.in/",
    ]:
        assert expected_url in created_urls

    internshala = next(
        (s for s in created if s.source_url == "https://internshala.com/internships"),
        None,
    )
    assert internshala is not None
    assert internshala.category == "internships"
    assert internshala.government_level == "private organization"
    assert internshala.active is True

    linkedin = next(
        (s for s in created if "linkedin.com" in s.source_url),
        None,
    )
    assert linkedin is not None
    assert linkedin.active is False

    sample_html = """
    <html><head>
      <script type="application/ld+json">
        {"@type": "JobPosting", "title": "Python Internship", "validThrough": "2026-12-31 23:59:59"}
      </script>
    </head><body><h1>Python Internship</h1><a href="/internship/detail/sample-1">Apply</a></body></html>
    """
    cleaned, links = _clean_html_with_beautifulsoup(
        sample_html, "https://internshala.com/internships"
    )
    assert '"@type": "JobPosting"' in cleaned
    assert "2026-12-31" in cleaned
    assert any("https://internshala.com/internship/detail/sample-1" in l for l in links)

