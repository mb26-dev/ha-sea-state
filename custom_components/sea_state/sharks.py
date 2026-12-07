"""Shark information for surf spots (pure, no Home Assistant imports).

Background information: which shark species are part of the local ecosystem, which
safety measures exist, and where the official live service for the area is.

For Australia the card also shows the live SharkSmart alerts near a spot; the filtering
of that feed is at the end of this file, the client that fetches it is shark_alerts.py.

Keep the wording calm and factual. Shark bites are rare; the goal is that a surfer
knows where to check before paddling out.
"""

from __future__ import annotations

import math
from typing import Any

# key: (name, url, what it offers)
SERVICES: dict[str, tuple[str, str, str]] = {
    "sharksmart_wa": (
        "SharkSmart WA",
        "https://www.sharksmart.com.au/shark-activity",
        "Live map of reported sightings and tagged shark detections",
    ),
    "sharksmart_nsw": (
        "SharkSmart NSW",
        "https://www.sharksmart.nsw.gov.au/shark-activity",
        "Tagged shark listening stations, drones and SMART drumlines, alerts in the SharkSmart app",
    ),
    "sharksmart_qld": (
        "SharkSmart Queensland",
        "https://www.dpi.qld.gov.au/news-media/campaigns/sharksmart",
        "Queensland Shark Control Program: nets, drumlines and drones",
    ),
    "vicemergency": (
        "VicEmergency (Victorian Fisheries Authority)",
        "https://vfa.vic.gov.au/education/shark-smart/quick-links/current-sightings-and-warnings",
        "Current shark sightings and warnings in Victoria",
    ),
    "shark_spotters": (
        "Shark Spotters",
        "https://sharkspotters.org.za",
        "Spotters on duty with a four flag warning system and siren",
    ),
    "kzn_sharks_board": (
        "KwaZulu-Natal Sharks Board",
        "https://shark.co.za",
        "Shark nets and drumlines, bathing is closed when the gear is out of the water",
    ),
    "centre_securite_requin": (
        "Centre Sécurité Requin",
        "https://www.info-requin.re",
        "Official shark risk information for Réunion, including where water sports are allowed",
    ),
    "dlnr_hawaii": (
        "Hawaii DLNR Sharks",
        "https://dlnr.hawaii.gov/sharks/",
        "Recent shark incidents and safety information for Hawaii",
    ),
    "cdfw_white_shark": (
        "California Department of Fish and Wildlife",
        "https://wildlife.ca.gov/Conservation/Marine/White-Shark",
        "White sharks in California, incident information and safety tips",
    ),
    "isaf": (
        "International Shark Attack File",
        "https://www.floridamuseum.ufl.edu/shark-attacks/",
        "Confirmed incidents and background for the USA (Florida Museum)",
    ),
}

# area key: (species, measures or None, service key or None)
_AREAS: dict[str, tuple[str, str | None, str | None]] = {
    "hawaii": ("Tiger sharks", None, "dlnr_hawaii"),
    "california_north": ("White sharks, adults visit the coast in autumn", None, "cdfw_white_shark"),
    "california_south": ("Juvenile white sharks along the beaches, mostly in summer", None, "cdfw_white_shark"),
    "us_east": ("Bull, blacktip and spinner sharks close to the beach in summer", None, "isaf"),
    "ny": ("Juvenile white sharks and sand tiger sharks in summer", None, "isaf"),
    "wa_south": ("White sharks", "Tagged shark monitoring network", "sharksmart_wa"),
    "nsw": ("White, bull and tiger sharks", "Listening stations, drones and SMART drumlines", "sharksmart_nsw"),
    "qld": ("Bull and tiger sharks", "Nets, drumlines and drones at popular beaches", "sharksmart_qld"),
    "vic": ("White sharks and bronze whalers", None, "vicemergency"),
    "tas": ("White sharks", None, None),
    "cape_town": ("White sharks", "Shark Spotters on duty at popular beaches", "shark_spotters"),
    "cape_town_west": ("White sharks", None, "shark_spotters"),
    "eastern_cape": ("White sharks", None, None),
    "kzn": ("Bull (Zambezi), tiger and white sharks", "Shark nets and drumlines", "kzn_sharks_board"),
    "reunion": ("Bull and tiger sharks", "Water sports are restricted outside supervised zones", "centre_securite_requin"),
}

# spot id: area key
SPOT_AREAS: dict[str, str] = {
    # Hawaii
    "pipeline": "hawaii",
    "sunset_beach": "hawaii",
    "waimea_bay": "hawaii",
    "jaws": "hawaii",
    "honolua_bay": "hawaii",
    "waikiki": "hawaii",
    "ala_moana_bowls": "hawaii",
    # California
    "mavericks": "california_north",
    "ocean_beach_sf": "california_north",
    "steamer_lane": "california_north",
    "rincon": "california_south",
    "malibu": "california_south",
    "huntington": "california_south",
    "trestles": "california_south",
    "blacks": "california_south",
    # US East Coast
    "cape_hatteras": "us_east",
    "cocoa_beach": "us_east",
    "ditch_plains": "ny",
    # Australia
    "margaret_river": "wa_south",
    "the_pass": "nsw",
    "north_narrabeen": "nsw",
    "bondi": "nsw",
    "snapper_rocks": "qld",
    "kirra": "qld",
    "burleigh_heads": "qld",
    "noosa": "qld",
    "bells_beach": "vic",
    "shipstern": "tas",
    # South Africa
    "muizenberg": "cape_town",
    "dungeons": "cape_town_west",
    "jeffreys_bay": "eastern_cape",
    "durban": "kzn",
    # Réunion
    "saint_leu": "reunion",
}


def shark_info(spot_id: str) -> dict[str, Any] | None:
    """Shark background for a spot, or None outside the known shark areas."""
    area = SPOT_AREAS.get(spot_id)
    if area is None:
        return None
    species, measures, service = _AREAS[area]
    out: dict[str, Any] = {"area": area, "species": species, "measures": measures, "service": None}
    if service:
        name, url, offers = SERVICES[service]
        out["service"] = {"key": service, "name": name, "url": url, "offers": offers}
    return out


# ---------------------------------------------------------------- live SharkSmart alerts
# Pure filtering of the Sea State relay feed (see shark_alerts.py for the client).

RADIUS_KM = 30
MAX_SHARK = 5
MAX_SERVICE = 2
# the area the SharkSmart feed covers (Australia); spots outside never contact the relay
COVERAGE = (-45.0, -9.0, 110.0, 160.0)  # min lat, max lat, min lon, max lon
# operational notices (drones paused or resumed, no drumlines), shown quieter than shark alerts
SERVICE_WORDS = ("drone paused", "drone resumed", "no drones", "no drumlines", "drumlines", "drone")


def in_coverage(lat: float, lon: float) -> bool:
    """True when a spot lies in the area of the SharkSmart feed."""
    return COVERAGE[0] <= lat <= COVERAGE[1] and COVERAGE[2] <= lon <= COVERAGE[3]


def _distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = p2 - p1
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 6371.0 * 2 * math.asin(min(1.0, math.sqrt(a)))


def alert_kind(alert: dict[str, Any]) -> str:
    """'shark' for sightings and detections, 'service' for drone and drumline notices."""
    kind = str(alert.get("type") or "").lower()
    if alert.get("species") or "sighting" in kind or "shark" in kind or alert.get("source") == "DS":
        return "shark"
    if any(word in kind for word in SERVICE_WORDS):
        return "service"
    return "shark" if not kind else "service"


def _text(value: Any, limit: int) -> str | None:
    if value is None or value == "":
        return None
    return str(value)[:limit]


def alerts_near(payload: dict[str, Any] | None, lat: float, lon: float, radius_km: float = RADIUS_KM) -> dict[str, Any]:
    """Alerts of a relay answer within radius_km of a spot, newest first."""
    if not isinstance(payload, dict) or payload.get("status") != "ok" or not isinstance(payload.get("alerts"), list):
        status = payload.get("status") if isinstance(payload, dict) else None
        return {"status": status if status in ("stale", "unavailable") else "unavailable", "alerts": []}
    shark: list[dict[str, Any]] = []
    service: list[dict[str, Any]] = []
    for raw in payload["alerts"]:
        if not isinstance(raw, dict):
            continue
        try:
            a_lat, a_lon = float(raw["lat"]), float(raw["lon"])
        except (KeyError, TypeError, ValueError):
            continue
        dist = _distance_km(lat, lon, a_lat, a_lon)
        if dist > radius_km:
            continue
        item = {
            "id": _text(raw.get("id"), 64),
            "kind": alert_kind(raw),
            "type": _text(raw.get("type"), 120),
            "message": _text(raw.get("message"), 600),
            "note": _text(raw.get("note"), 200),
            "species": _text(raw.get("species"), 80),
            "place": _text(raw.get("place"), 120),
            "issued": _text(raw.get("issued"), 40),
            "distance_km": round(dist, 1),
        }
        (shark if item["kind"] == "shark" else service).append(item)
    shark = _newest_per_group(shark)
    service = _newest_per_group(service)
    return {
        "status": "ok",
        "fetched_at": _text(payload.get("fetched_at"), 40),
        "radius_km": radius_km,
        "shark_count": sum(a["count"] for a in shark),
        "alerts": shark[:MAX_SHARK] + service[:MAX_SERVICE],
    }


def _newest_per_group(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Newest alert per place, kind, type and species; repeats (a tagged shark detected
    again and again by the same receiver) only raise its count."""
    items = sorted(items, key=lambda a: a.get("issued") or "", reverse=True)  # ISO times sort as text
    out: dict[tuple[Any, ...], dict[str, Any]] = {}
    for item in items:
        key = (item.get("place"), item["kind"], item.get("type"), item.get("species"))
        if key in out:
            out[key]["count"] += 1
        else:
            out[key] = {**item, "count": 1}
    return list(out.values())


def tracks_from(payload: dict[str, Any] | None) -> dict[str, Any]:
    """Tagged sharks detected in the feed: release point to latest detection, one per tag."""
    if not isinstance(payload, dict) or payload.get("status") != "ok" or not isinstance(payload.get("alerts"), list):
        status = payload.get("status") if isinstance(payload, dict) else None
        return {"status": status if status in ("stale", "unavailable") else "unavailable", "tracks": []}
    tags: dict[str, dict[str, Any]] = {}
    for raw in payload["alerts"]:
        if not isinstance(raw, dict) or not isinstance(raw.get("tag"), dict):
            continue
        tag = raw["tag"]
        tag_id = _text(tag.get("id"), 12)
        try:
            lat, lon = float(raw["lat"]), float(raw["lon"])
        except (KeyError, TypeError, ValueError):
            continue
        if not tag_id:
            continue
        issued = _text(raw.get("issued"), 40) or ""
        item = tags.get(tag_id)
        if item is None:
            item = tags[tag_id] = {
                "id": tag_id,
                "species": _text(raw.get("species") or tag.get("species"), 80),
                "released": _text(tag.get("released"), 10),
                "release_place": _text(tag.get("release_place"), 120),
                "release_lat": None,
                "release_lon": None,
                "detections": 0,
                "issued": "",
            }
            try:
                item["release_lat"] = float(tag["release_lat"])
                item["release_lon"] = float(tag["release_lon"])
            except (KeyError, TypeError, ValueError):
                pass
        item["detections"] += 1
        if issued >= item["issued"]:  # ISO times sort as text
            item.update(
                issued=issued,
                lat=round(lat, 5),
                lon=round(lon, 5),
                place=_text(raw.get("place"), 120),
                receiver=_text(tag.get("receiver"), 120),
                message=_text(raw.get("message"), 600),
            )
    tracks = sorted(tags.values(), key=lambda t: t["issued"], reverse=True)
    for t in tracks:
        if t["release_lat"] is not None:
            t["distance_km"] = round(_distance_km(t["release_lat"], t["release_lon"], t["lat"], t["lon"]))
    return {"status": "ok", "fetched_at": _text(payload.get("fetched_at"), 40), "tracks": tracks}
