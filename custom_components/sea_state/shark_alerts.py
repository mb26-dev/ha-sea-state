"""Live SharkSmart alerts near a surf spot.

The alerts come from the official SharkSmart service (Mobiddiction M4 platform). The
Sea State relay fetches them with one API key every 15 minutes and serves a cached copy,
so Home Assistant installations never call the SharkSmart API and never need a key.

Home Assistant only asks the relay when a card opens a spot inside the covered area, and
caches the answer for a few minutes. Alerts are shown unchanged, with the time they were
issued. When the relay cannot be reached or its data is old, the card says that live
alerts are not available; it never shows "no alerts" in that case.
"""

from __future__ import annotations

import asyncio
import time
from typing import Any

import aiohttp

from .sharks import alerts_near, in_coverage, tracks_from

RELAY_URL = "https://sea-state-relay.mb26-dev.workers.dev/v1/sharksmart"
CACHE_SECONDS = 5 * 60
ERROR_CACHE_SECONDS = 60
TIMEOUT_SECONDS = 15


class SharkAlertClient:
    """Fetches the relay feed at most every few minutes and filters it per spot."""

    def __init__(self, session: aiohttp.ClientSession) -> None:
        self._session = session
        self._lock = asyncio.Lock()
        self._payload: dict[str, Any] | None = None
        self._fetched = 0.0
        self._failed = False

    async def _feed(self) -> dict[str, Any] | None:
        async with self._lock:
            ttl = ERROR_CACHE_SECONDS if self._failed else CACHE_SECONDS
            if self._fetched and time.monotonic() - self._fetched < ttl:
                return self._payload
            payload: dict[str, Any] | None
            try:
                async with self._session.get(
                    RELAY_URL,
                    timeout=aiohttp.ClientTimeout(total=TIMEOUT_SECONDS),
                    headers={"Accept": "application/json"},
                ) as resp:
                    # the relay answers 503 with a JSON status when its data is stale or missing
                    payload = await resp.json(content_type=None)
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError):
                payload = None
            if not isinstance(payload, dict):
                payload = None
            self._payload = payload
            self._failed = payload is None or payload.get("status") != "ok"
            self._fetched = time.monotonic()
            return payload

    async def async_near(self, lat: float, lon: float) -> dict[str, Any]:
        """Alerts near a spot; status 'outside' when the feed does not cover it."""
        if not in_coverage(lat, lon):
            return {"status": "outside", "alerts": []}
        return alerts_near(await self._feed(), lat, lon)

    async def async_tracks(self) -> dict[str, Any]:
        """Tagged sharks detected in the last 24 hours, for the globe."""
        return tracks_from(await self._feed())
