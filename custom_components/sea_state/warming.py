"""Ocean warming: daily sea surface temperature anomaly and coral bleaching alerts.

Source: NOAA Coral Reef Watch daily global 5 km product (CoralTemp v3.1), read through
an ERDDAP server with a stride, so only a coarse 2 degree grid is downloaded. PacIOOS
(University of Hawaii) mirrors the product and answers quickly worldwide; NOAA
CoastWatch West Coast is the fallback.
The anomaly is the difference to the 1985-2012 climatology for the same day of year.
Pure functions only (no aiohttp), so the tests can load this module directly.
"""

from __future__ import annotations

import math
from typing import Any

ERDDAP_SOURCES = (
    "https://pae-paha.pacioos.hawaii.edu/erddap/griddap/dhw_5km.json",
    "https://coastwatch.pfeg.noaa.gov/erddap/griddap/NOAA_DHW.json",
)
SOURCE_STEP = 0.05  # degrees of the 5 km product
STRIDE = 40  # 40 x 0.05 = 2 degrees
LAT_N, LAT_S = 89.975, -89.975
LON_W, LON_E = -179.975, 179.975
VARS = ("CRW_SSTANOMALY", "CRW_BAA")
# NOAA computes the bleaching alert everywhere, but warm water reefs only grow in the
# tropics; outside this belt (kelp coasts like California) the alert means nothing
CORAL_LAT = 32.0
# bump when the packed grid changes, so a cached grid is fetched again after an update
PACK_FORMAT = 2

# Bleaching Alert Area levels (CRW BAA)
BAA_LABELS = {
    0: "No stress",
    1: "Bleaching watch",
    2: "Bleaching warning",
    3: "Bleaching alert level 1",
    4: "Bleaching alert level 2",
    5: "Bleaching alert level 3",
    6: "Bleaching alert level 4",
    7: "Bleaching alert level 5",
}


def warming_url(base: str = ERDDAP_SOURCES[0]) -> str:
    """ERDDAP request for both variables on the coarse grid (latitude runs north to south)."""
    lat = f"({LAT_N}):{STRIDE}:({LAT_S})"
    lon = f"({LON_W}):{STRIDE}:({LON_E})"
    part = f"%5B(last)%5D%5B{lat}%5D%5B{lon}%5D"
    return base + "?" + ",".join(f"{v}{part}" for v in VARS)


def _num(value: Any) -> float | None:
    if value is None:
        return None
    try:
        f = float(value)
    except (TypeError, ValueError):
        return None
    return f if math.isfinite(f) else None


def parse_warming(payload: dict[str, Any]) -> dict[str, Any] | None:
    """ERDDAP JSON table -> packed grid, rows from south to north.

    Returns {"time", "nlat", "nlon", "lat0", "lon0", "step", "anom", "baa"} with the
    anomaly in tenths of a degree C (None over land) and the alert level 0..7.
    """
    table = (payload or {}).get("table") or {}
    names = [str(n) for n in table.get("columnNames") or []]
    rows = table.get("rows") or []
    try:
        it, ilat, ilon = names.index("time"), names.index("latitude"), names.index("longitude")
        ia = names.index("CRW_SSTANOMALY")
    except ValueError as err:
        raise ValueError(f"unexpected columns {names}") from err
    ib = names.index("CRW_BAA") if "CRW_BAA" in names else None
    if not rows:
        return None
    lats = sorted({round(float(r[ilat]), 3) for r in rows})
    lons = sorted({round(float(r[ilon]), 3) for r in rows})
    if len(lats) < 2 or len(lons) < 2:
        raise ValueError("grid too small")
    step = round(lats[1] - lats[0], 4)
    lat_index = {v: i for i, v in enumerate(lats)}
    lon_index = {v: j for j, v in enumerate(lons)}
    nlat, nlon = len(lats), len(lons)
    anom: list[int | None] = [None] * (nlat * nlon)
    baa: list[int | None] = [None] * (nlat * nlon)
    for r in rows:
        i = lat_index[round(float(r[ilat]), 3)]
        j = lon_index[round(float(r[ilon]), 3)]
        a = _num(r[ia])
        if a is None or abs(a) > 15:
            continue
        anom[i * nlon + j] = int(round(a * 10))
        if ib is not None and abs(float(r[ilat])) <= CORAL_LAT:
            b = _num(r[ib])
            baa[i * nlon + j] = int(b) if b is not None and 0 <= b <= 7 else None
    return {
        "format": PACK_FORMAT,
        "time": str(rows[0][it]),
        "nlat": nlat,
        "nlon": nlon,
        "lat0": lats[0],
        "lon0": lons[0],
        "step": step,
        "anom": anom,
        "baa": baa,
    }


def warming_at(packed: dict[str, Any] | None, lat: float, lon: float, reach: int = 1) -> dict[str, Any] | None:
    """Anomaly and alert level at a point: the grid cell, or the nearest sea cell within
    `reach` cells (surf spots sit on the coast, their own cell is often land)."""
    if not packed:
        return None
    nlat, nlon, step = packed["nlat"], packed["nlon"], packed["step"]
    ci = round((lat - packed["lat0"]) / step)
    cj = round((((lon - packed["lon0"]) % 360) + 360) % 360 / step) % nlon
    best = None
    for di in range(-reach, reach + 1):
        i = ci + di
        if i < 0 or i >= nlat:
            continue
        for dj in range(-reach, reach + 1):
            j = (cj + dj) % nlon
            a = packed["anom"][i * nlon + j]
            if a is None:
                continue
            d = di * di + dj * dj
            if best is None or d < best[0]:
                best = (d, a, packed["baa"][i * nlon + j])
    if best is None:
        return None
    return {"anom_c": best[1] / 10, "baa": best[2]}


def warming_label(anom_c: float | None) -> str | None:
    """Short words for an anomaly, used in the spot details."""
    if anom_c is None:
        return None
    if anom_c >= 2.0:
        return "Marine heatwave"
    if anom_c >= 1.0:
        return "Warmer than normal"
    if anom_c <= -2.0:
        return "Much colder than normal"
    if anom_c <= -1.0:
        return "Colder than normal"
    return "Near normal"
