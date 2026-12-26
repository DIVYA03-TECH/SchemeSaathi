import asyncio
import json

from fastapi import HTTPException, status
from google import genai
from google.genai import types
from pydantic import ValidationError

from app.core.config import get_settings
from app.schemas.extraction import (
    ExtractedOpportunitySchema,
    ExtractionBatchResult,
)

EXTRACTION_SYSTEM_INSTRUCTION = """
You are a strict Indian opportunity data extractor covering official government portals and verified internship portals (such as Internshala and AICTE).
Extract structured records ONLY from the provided webpage, JSON-LD metadata, or PDF text.

STRICT RULES:
1. NEVER invent, guess, or fabricate scheme/internship names, deadlines, stipends, eligibility rules, or URLs.
2. If any field is not explicitly stated in the source text, return null for that field.
3. Preserve `source_url` from the input Source URL, and set `official_application_url` only to a real application link explicitly found in the text/links (otherwise null).
4. NEVER infer `application_status` as "open" unless the text explicitly confirms applications are currently open or gives an active future deadline. Otherwise use "unknown".
5. Set `confidence_score` between 0.0 and 1.0 based on completeness and clarity. Set `uncertainty_notes` explaining any missing critical details (such as missing deadline, missing apply URL, or unclear eligibility).
6. For `application_start_date`, `application_deadline`, and `source_publication_date`, only emit ISO dates (YYYY-MM-DD) when explicitly confirmed in the text; otherwise return null.
"""


def _get_gemini_client() -> genai.Client:
    settings = get_settings()
    if not settings.gemini_api_key.strip():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GEMINI_API_KEY is not configured in backend/.env.",
        )
    return genai.Client(api_key=settings.gemini_api_key.strip())


async def extract_opportunities_with_gemini(
    *,
    cleaned_text: str,
    source_url: str,
    discovered_links: list[str],
    default_government_level: str,
    default_state: str | None,
) -> list[ExtractedOpportunitySchema]:
    settings = get_settings()
    client = _get_gemini_client()

    links_block = "\n".join(discovered_links[:40]) if discovered_links else "None"
    prompt = (
        f"Source URL: {source_url}\n"
        f"Source Government Level Hint: {default_government_level}\n"
        f"Source State Hint: {default_state or 'All India'}\n\n"
        f"Discovered Hyperlinks:\n{links_block}\n\n"
        f"Source Text:\n{cleaned_text}"
    )

    last_error: Exception | None = None
    for attempt in range(settings.extraction_max_retries):
        try:
            response = await asyncio.to_thread(
                client.models.generate_content,
                model=settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=EXTRACTION_SYSTEM_INSTRUCTION,
                    response_mime_type="application/json",
                    response_schema=ExtractionBatchResult,
                ),
            )
            raw_json = (response.text or "").strip()
            if not raw_json:
                return []

            parsed_payload = json.loads(raw_json)
            validated = ExtractionBatchResult.model_validate(parsed_payload)
            return validated.opportunities

        except (json.JSONDecodeError, ValidationError) as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Gemini returned invalid structured JSON: {exc}",
            ) from exc
        except Exception as exc:
            last_error = exc
            if attempt < settings.extraction_max_retries - 1:
                await asyncio.sleep(2**attempt)
                continue

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail=f"Gemini extraction failed after retries: {last_error}",
    )
