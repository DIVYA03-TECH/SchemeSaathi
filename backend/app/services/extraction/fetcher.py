import asyncio
import re
from dataclasses import dataclass
from urllib.parse import urljoin

import fitz  # PyMuPDF
import httpx
from bs4 import BeautifulSoup
from fastapi import HTTPException, status

from app.core.config import get_settings
from app.services.url_guard import (
    BOT_USER_AGENT,
    check_robots_txt_allowed,
    enforce_host_rate_limit,
    validate_safe_public_url,
)

CAPTCHA_MARKERS = (
    "verify you are human",
    "captcha",
    "g-recaptcha",
    "hcaptcha",
    "cf-challenge",
    "please enable cookies to continue",
)


@dataclass
class ExtractedDocumentContent:
    cleaned_text: str
    source_url: str
    discovered_links: list[str]
    extraction_method: str


def _detect_access_restriction(text_lower: str) -> None:
    for marker in CAPTCHA_MARKERS:
        if marker in text_lower:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=(
                    "Source page presents a CAPTCHA or bot verification challenge. "
                    "Extraction aborted without bypassing restrictions."
                ),
            )


def _clean_html_with_beautifulsoup(
    html: str, base_url: str
) -> tuple[str, list[str]]:
    soup = BeautifulSoup(html, "lxml")

    structured_snippets: list[str] = []
    for ld_script in soup.find_all("script", attrs={"type": "application/ld+json"}):
        raw_ld = (ld_script.string or ld_script.get_text() or "").strip()
        if raw_ld and ("JobPosting" in raw_ld or "ItemList" in raw_ld):
            structured_snippets.append(raw_ld[:8000])

    for tag in soup(["script", "style", "noscript", "svg", "iframe"]):
        tag.decompose()

    links: list[str] = []
    seen_links: set[str] = set()
    for anchor in soup.find_all("a", href=True):
        href = anchor["href"].strip()
        if not href or href.startswith(("#", "javascript:", "mailto:", "tel:")):
            continue
        absolute_url = urljoin(base_url, href)
        anchor_label = anchor.get_text(" ", strip=True)
        if absolute_url not in seen_links:
            seen_links.add(absolute_url)
            links.append(
                f"{anchor_label}: {absolute_url}" if anchor_label else absolute_url
            )
        if anchor_label:
            anchor.replace_with(f"{anchor_label} [{absolute_url}]")

    raw_text = soup.get_text(separator="\n")
    lines = [
        re.sub(r"\s+", " ", line).strip()
        for line in raw_text.splitlines()
        if line.strip()
    ]
    cleaned_body = "\n".join(lines)
    if structured_snippets:
        cleaned = (
            "--- Structured JSON-LD Metadata ---\n"
            + "\n".join(structured_snippets[:3])
            + "\n--- Page Text ---\n"
            + cleaned_body
        )
    else:
        cleaned = cleaned_body
    _detect_access_restriction(cleaned.lower())

    # Keep prompt payload focused and within sensible token bounds
    return cleaned[:45000], links[:100]


async def _fetch_static_html(url: str) -> tuple[str, str, bytes, str]:
    settings = get_settings()
    current_url = validate_safe_public_url(url)

    for attempt in range(settings.extraction_max_retries):
        try:
            async with httpx.AsyncClient(
                timeout=20.0,
                follow_redirects=False,
                headers={"User-Agent": BOT_USER_AGENT},
            ) as client:
                hops = 0
                while True:
                    await enforce_host_rate_limit(current_url)
                    response = await client.get(current_url)

                    if response.status_code in {301, 302, 303, 307, 308}:
                        location = response.headers.get("location")
                        if not location or hops >= 3:
                            raise HTTPException(
                                status_code=status.HTTP_502_BAD_GATEWAY,
                                detail="Too many or invalid redirects from target source.",
                            )
                        current_url = validate_safe_public_url(
                            urljoin(current_url, location)
                        )
                        hops += 1
                        continue
                    break

            if response.status_code in {401, 403}:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=(
                        f"Source returned HTTP {response.status_code} (access restricted). "
                        "Extraction stopped without bypassing access controls."
                    ),
                )

            if response.status_code >= 500 and attempt < settings.extraction_max_retries - 1:
                await asyncio.sleep(2**attempt)
                continue

            response.raise_for_status()
            content_type = response.headers.get("content-type", "").lower()
            return current_url, content_type, response.content, response.text

        except HTTPException:
            raise
        except httpx.HTTPError as exc:
            if attempt == settings.extraction_max_retries - 1:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY,
                    detail=f"Failed to fetch source URL after retries: {exc}",
                ) from exc
            await asyncio.sleep(2**attempt)

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail="Unable to fetch content from source URL.",
    )


async def _fetch_with_playwright(url: str) -> tuple[str, str]:
    from playwright.async_api import async_playwright

    safe_url = validate_safe_public_url(url)
    await enforce_host_rate_limit(safe_url)

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        try:
            context = await browser.new_context(user_agent=BOT_USER_AGENT)
            page = await context.new_page()
            await page.goto(safe_url, wait_until="networkidle", timeout=30000)
            final_url = validate_safe_public_url(page.url)
            html = await page.content()
            return final_url, html
        finally:
            await browser.close()


def extract_pdf_bytes(
    pdf_bytes: bytes, source_url: str
) -> ExtractedDocumentContent:
    settings = get_settings()
    if len(pdf_bytes) > settings.extraction_max_pdf_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="PDF file exceeds the 15 MB size limit.",
        )

    if not pdf_bytes.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is not a valid PDF document.",
        )

    text_chunks: list[str] = []
    discovered_links: list[str] = []
    seen_links: set[str] = set()

    with fitz.open(stream=pdf_bytes, filetype="pdf") as doc:
        for page_index, page in enumerate(doc, start=1):
            page_text = page.get_text("text")
            if page_text:
                cleaned_page = re.sub(r"[ \t]+", " ", page_text).strip()
                text_chunks.append(f"--- Page {page_index} ---\n{cleaned_page}")

            for link_info in page.get_links():
                uri = link_info.get("uri")
                if uri and uri.startswith(("http://", "https://")) and uri not in seen_links:
                    seen_links.add(uri)
                    discovered_links.append(uri)

    full_text = "\n\n".join(text_chunks).strip()
    if not full_text:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No selectable text found inside PDF (scanned image PDFs are not supported yet).",
        )

    return ExtractedDocumentContent(
        cleaned_text=full_text[:45000],
        source_url=source_url,
        discovered_links=discovered_links[:100],
        extraction_method="pymupdf",
    )


async def fetch_source_content(
    url: str, *, use_playwright: bool = False
) -> ExtractedDocumentContent:
    safe_url = validate_safe_public_url(url)
    await check_robots_txt_allowed(safe_url)

    if use_playwright:
        final_url, html = await _fetch_with_playwright(safe_url)
        cleaned_text, links = _clean_html_with_beautifulsoup(html, final_url)
        return ExtractedDocumentContent(
            cleaned_text=cleaned_text,
            source_url=final_url,
            discovered_links=links,
            extraction_method="playwright+beautifulsoup",
        )

    final_url, content_type, raw_bytes, raw_text = await _fetch_static_html(safe_url)

    if "application/pdf" in content_type or final_url.lower().endswith(".pdf"):
        return extract_pdf_bytes(raw_bytes, final_url)

    cleaned_text, links = _clean_html_with_beautifulsoup(raw_text, final_url)

    # Automatic Playwright fallback if static HTML appears to be a JS-rendered shell
    if len(cleaned_text) < 300:
        try:
            pw_url, pw_html = await _fetch_with_playwright(final_url)
            pw_text, pw_links = _clean_html_with_beautifulsoup(pw_html, pw_url)
            if len(pw_text) > len(cleaned_text):
                return ExtractedDocumentContent(
                    cleaned_text=pw_text,
                    source_url=pw_url,
                    discovered_links=pw_links,
                    extraction_method="playwright+beautifulsoup",
                )
        except HTTPException:
            raise
        except Exception:
            # Keep static result if Playwright browser binary is not installed yet
            pass

    return ExtractedDocumentContent(
        cleaned_text=cleaned_text,
        source_url=final_url,
        discovered_links=links,
        extraction_method="httpx+beautifulsoup",
    )
