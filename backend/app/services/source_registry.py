from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.source import Source
from app.schemas.extraction import (
    OfficialPortalPreset,
    SourceCreateRequest,
    SourceUpdateRequest,
)
from app.services.url_guard import validate_safe_public_url

OFFICIAL_SOURCE_CATALOG: list[OfficialPortalPreset] = [
    OfficialPortalPreset(
        key="nsp",
        name="National Scholarship Portal (NSP)",
        source_url="https://scholarships.gov.in/All-Scholarships",
        category="scholarships",
        source_type="webpage",
        government_level="central",
        access_status="accessible",
        notes="Official central, UGC, AICTE, and state scholarship schemes with downloadable PDF guidelines.",
    ),
    OfficialPortalPreset(
        key="aicte_internship",
        name="AICTE National Internship Portal",
        source_url="https://internship.aicte-india.org/internships",
        category="internships",
        source_type="webpage",
        government_level="central",
        access_status="accessible",
        notes="Official AICTE internship listings across ministries, PSUs, and approved bodies (robots.txt permits public pages).",
    ),
    OfficialPortalPreset(
        key="myscheme",
        name="myScheme (National Portal for Government Schemes)",
        source_url="https://www.myscheme.gov.in/",
        category="schemes",
        source_type="webpage",
        government_level="central",
        access_status="js_rendered",
        notes="Next.js static export shell; robots.txt allows /, requires headless JS rendering (Playwright) or official API credentials.",
    ),
    OfficialPortalPreset(
        key="ncs",
        name="National Career Service (NCS)",
        source_url="https://www.ncs.gov.in/",
        category="internships",
        source_type="webpage",
        government_level="central",
        access_status="js_rendered",
        notes="Ministry of Labour & Employment Angular SPA; requires client-side JS rendering or official partner API access.",
    ),
    OfficialPortalPreset(
        key="apprenticeship_india",
        name="Apprenticeship India (NAPS)",
        source_url="https://www.apprenticeshipindia.gov.in/",
        category="apprenticeships",
        source_type="webpage",
        government_level="central",
        access_status="access_restricted",
        notes="Returns HTTP 403 Forbidden on automated requests due to WAF/bot protection; disabled by default to respect access restrictions.",
    ),
    OfficialPortalPreset(
        key="india_gov",
        name="India.gov.in (National Portal of India)",
        source_url="https://www.india.gov.in/",
        category="schemes",
        source_type="webpage",
        government_level="central",
        access_status="accessible",
        notes="Official central government gateway linking ministry schemes and notifications.",
    ),
    OfficialPortalPreset(
        key="internshala",
        name="Internshala",
        source_url="https://internshala.com/internships",
        category="internships",
        source_type="webpage",
        government_level="private organization",
        access_status="accessible",
        notes="Public Internshala internship listings across Indian cities and Work From Home roles (robots.txt permits /internships and /internship/detail/).",
    ),
    OfficialPortalPreset(
        key="unstop",
        name="Unstop Internships",
        source_url="https://unstop.com/internships",
        category="internships",
        source_type="API",
        government_level="private organization",
        access_status="accessible",
        notes="Public Unstop internship opportunities via official API (robots.txt allows /api/public/* and /internship/).",
    ),
    OfficialPortalPreset(
        key="pm_internship",
        name="PM Internship Scheme (MCA)",
        source_url="https://pminternship.mca.gov.in/",
        category="internships",
        source_type="webpage",
        government_level="central",
        access_status="js_rendered",
        notes="Ministry of Corporate Affairs Prime Minister Internship Scheme for youth with monthly stipend at partner companies.",
    ),
    OfficialPortalPreset(
        key="linkedin_internships",
        name="LinkedIn Internships (India)",
        source_url="https://www.linkedin.com/jobs/internship-jobs-india",
        category="internships",
        source_type="webpage",
        government_level="private organization",
        access_status="access_restricted",
        notes="robots.txt enforces Disallow: / for automated crawlers without whitelist permission; disabled to respect site policy.",
    ),
    OfficialPortalPreset(
        key="indeed_internships",
        name="Indeed India Internships",
        source_url="https://in.indeed.com/q-internship-jobs.html",
        category="internships",
        source_type="webpage",
        government_level="private organization",
        access_status="access_restricted",
        notes="Returns HTTP 403 Forbidden on automated requests due to anti-bot protection; disabled by default.",
    ),
    OfficialPortalPreset(
        key="skill_india_digital",
        name="Skill India Digital Hub (SIDH)",
        source_url="https://www.skillindiadigital.gov.in/courses",
        category="schemes",
        source_type="webpage",
        government_level="central",
        access_status="access_restricted",
        notes="MSDE skilling & certification portal; robots.txt enforces Disallow: / for general bots and uses Angular SPA rendering.",
    ),
    OfficialPortalPreset(
        key="buddy4study",
        name="Buddy4Study Scholarships",
        source_url="https://www.buddy4study.com/scholarships",
        category="scholarships",
        source_type="webpage",
        government_level="private organization",
        access_status="accessible",
        notes="Aggregated government, corporate, and private scholarships extracted via official sitemap and SSR __NEXT_DATA__.",
    ),
    OfficialPortalPreset(
        key="vidyasaarathi",
        name="Vidyasaarathi Scholarship Portal",
        source_url="https://www.vidyasaarathi.co.in/Vidyasaarathi/scholarship",
        category="scholarships",
        source_type="webpage",
        government_level="private organization",
        access_status="accessible",
        notes="Protean eGov corporate and trust scholarships listed in public server-rendered portal data.",
    ),
    OfficialPortalPreset(
        key="mp_scholarship",
        name="MP Scholarship Portal",
        source_url="https://scholarshipportal.mp.nic.in/",
        category="scholarships",
        source_type="webpage",
        government_level="state",
        state="Madhya Pradesh",
        access_status="js_rendered",
        notes="Official Government of Madhya Pradesh state scholarship portal for post-matric and merit schemes.",
    ),
    OfficialPortalPreset(
        key="nats_apprenticeship",
        name="NATS (National Apprenticeship Training Scheme)",
        source_url="https://nats.education.gov.in/",
        category="apprenticeships",
        source_type="webpage",
        government_level="central",
        access_status="js_rendered",
        notes="Official Ministry of Education NATS portal for graduate, diploma, and technician apprentices.",
    ),
]


def seed_default_sources(db: Session) -> list[Source]:
    """Ensure core official portals exist in the sources table without overwriting admin edits."""
    existing_urls = set(db.scalars(select(Source.source_url)).all())
    created: list[Source] = []
    for preset in OFFICIAL_SOURCE_CATALOG:
        if preset.source_url in existing_urls:
            continue
        is_restricted = preset.access_status == "access_restricted"
        row = Source(
            name=preset.name,
            source_url=preset.source_url,
            category=preset.category,
            source_type=preset.source_type,
            government_level=preset.government_level,
            state=preset.state,
            active=not is_restricted,
            last_sync_status="access_restricted" if is_restricted else "never_synced",
            last_error_message=preset.notes if is_restricted else None,
            sync_interval_minutes=1440,
        )
        db.add(row)
        created.append(row)
    if created:
        db.commit()
        for row in created:
            db.refresh(row)
    return created


def list_registered_sources(db: Session) -> list[Source]:
    return list(
        db.scalars(select(Source).order_by(Source.created_at.desc())).all()
    )


def get_source_or_404(db: Session, source_id: int) -> Source:
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Source {source_id} was not found.",
        )
    return source


def register_source(db: Session, payload: SourceCreateRequest) -> Source:
    safe_url = validate_safe_public_url(payload.source_url)
    source = Source(
        name=payload.name,
        source_url=safe_url,
        category=payload.category,
        source_type=payload.source_type,
        government_level=payload.government_level,
        state=payload.state,
        sync_interval_minutes=payload.sync_interval_minutes,
        active=payload.active,
        last_sync_status="never_synced",
    )
    db.add(source)
    try:
        db.commit()
        db.refresh(source)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A source with this source_url is already registered.",
        ) from exc
    return source


def update_source(
    db: Session, source_id: int, payload: SourceUpdateRequest
) -> Source:
    source = get_source_or_404(db, source_id)
    updates = payload.model_dump(exclude_unset=True)
    if "source_url" in updates and updates["source_url"] is not None:
        updates["source_url"] = validate_safe_public_url(updates["source_url"])

    for key, value in updates.items():
        setattr(source, key, value)

    try:
        db.commit()
        db.refresh(source)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Another source already uses this source_url.",
        ) from exc
    return source
