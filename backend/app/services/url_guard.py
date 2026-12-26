import asyncio
import ipaddress
import socket
import time
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import httpx
from fastapi import HTTPException, status

from app.core.config import get_settings

BOT_USER_AGENT = "IndiaSchemesIntelligencePortalBot/1.0 (+official-public-ingestion)"
_host_last_request: dict[str, float] = {}


def _is_disallowed_ip(ip_str: str) -> bool:
    ip_obj = ipaddress.ip_address(ip_str)
    return (
        ip_obj.is_private
        or ip_obj.is_loopback
        or ip_obj.is_link_local
        or ip_obj.is_multicast
        or ip_obj.is_reserved
        or ip_obj.is_unspecified
    )


def validate_safe_public_url(raw_url: str) -> str:
    """
    Validate that a URL is public http(s) and does not target localhost,
    private networks, or cloud link-local metadata endpoints.
    """
    parsed = urlparse(raw_url.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only public http:// or https:// URLs are allowed.",
        )

    hostname = (parsed.hostname or "").strip().lower()
    if not hostname or hostname in {"localhost", "127.0.0.1", "::1"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Localhost and loopback addresses are not permitted.",
        )

    try:
        addr_info = socket.getaddrinfo(hostname, None)
    except socket.gaierror as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not resolve hostname '{hostname}'.",
        ) from exc

    for entry in addr_info:
        ip_candidate = entry[4][0]
        if _is_disallowed_ip(ip_candidate):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Private, loopback, or link-local IP targets are blocked.",
            )

    return raw_url.strip()


async def check_robots_txt_allowed(url: str) -> None:
    """
    Respect robots.txt rules before fetching external pages.
    If robots.txt is unreachable or returns 404, proceed cautiously; if it
    explicitly disallows the path, abort without bypassing.
    """
    parsed = urlparse(url)
    robots_url = f"{parsed.scheme}://{parsed.netloc}/robots.txt"

    try:
        async with httpx.AsyncClient(
            timeout=8.0,
            follow_redirects=False,
            headers={"User-Agent": BOT_USER_AGENT},
        ) as client:
            resp = await client.get(robots_url)
            if resp.status_code == 200 and resp.text:
                rp = RobotFileParser()
                rp.parse(resp.text.splitlines())
                if not rp.can_fetch(BOT_USER_AGENT, url) or not rp.can_fetch("*", url):
                    raise HTTPException(
                        status_code=status.HTTP_403_FORBIDDEN,
                        detail=(
                            f"Extraction blocked by robots.txt policy at {parsed.netloc}. "
                            "This portal never bypasses site restrictions."
                        ),
                    )
    except HTTPException:
        raise
    except Exception:
        # If robots.txt cannot be retrieved, do not crash; rate limit still applies.
        return


async def enforce_host_rate_limit(url: str) -> None:
    """Enforce per-host cooldown between outbound fetches."""
    settings = get_settings()
    host = (urlparse(url).hostname or "").lower()
    now = time.monotonic()
    last_ts = _host_last_request.get(host)
    cooldown = settings.extraction_rate_limit_seconds

    if last_ts is not None:
        elapsed = now - last_ts
        if elapsed < cooldown:
            await asyncio.sleep(cooldown - elapsed)

    _host_last_request[host] = time.monotonic()
