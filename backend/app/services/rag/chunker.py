import hashlib
import re
from dataclasses import dataclass


@dataclass
class TextChunk:
    index: int
    content: str
    content_hash: str


def clean_document_text(raw_text: str) -> str:
    """Normalize whitespace and strip empty boilerplate lines."""
    lines = [
        re.sub(r"[ \t]+", " ", line).strip()
        for line in raw_text.splitlines()
    ]
    non_empty = [line for line in lines if len(line) > 1]
    return "\n".join(non_empty)


def chunk_document_text(
    raw_text: str,
    *,
    chunk_size: int = 900,
    overlap: int = 150,
) -> list[TextChunk]:
    """
    Split cleaned text into overlapping chunks breaking cleanly near
    paragraph or sentence boundaries when possible.
    """
    cleaned = clean_document_text(raw_text)
    if not cleaned:
        return []

    if len(cleaned) <= chunk_size:
        digest = hashlib.sha256(cleaned.encode("utf-8")).hexdigest()
        return [TextChunk(index=0, content=cleaned, content_hash=digest)]

    chunks: list[TextChunk] = []
    start = 0
    idx = 0
    text_len = len(cleaned)

    while start < text_len:
        end = min(start + chunk_size, text_len)
        if end < text_len:
            # Prefer breaking at newline or sentence boundary inside trailing window
            newline_pos = cleaned.rfind("\n", start + chunk_size // 2, end)
            period_pos = cleaned.rfind(". ", start + chunk_size // 2, end)
            break_pos = max(newline_pos, period_pos + 1 if period_pos != -1 else -1)
            if break_pos > start:
                end = break_pos

        segment = cleaned[start:end].strip()
        if segment:
            digest = hashlib.sha256(segment.encode("utf-8")).hexdigest()
            chunks.append(
                TextChunk(index=idx, content=segment, content_hash=digest)
            )
            idx += 1

        if end >= text_len:
            break
        start = max(end - overlap, start + 1)

    return chunks
