/*
 * Sea State Forecast globe renderer.
 * Day side: NASA Blue Marble Next Generation (topography and bathymetry), night side:
 * NASA Black Marble (both NASA Earth Observatory). The images are downloaded by the
 * integration and served from Home Assistant; this module decodes them and renders the
 * lit globe pixel by pixel in an orthographic projection, with the significant wave
 * height painted over the oceans.
 */

export const DEG = Math.PI / 180;

function smooth(e0, e1, x) {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** unit vector (earth fixed) for latitude/longitude in degrees */
export function ecef(latDeg, lonDeg) {
  const la = latDeg * DEG;
  const lo = lonDeg * DEG;
  const c = Math.cos(la);
  return [c * Math.cos(lo), c * Math.sin(lo), Math.sin(la)];
}

/** view frame looking at (lat, lon): view, east and north unit vectors */
export function viewFrame(latDeg, lonDeg) {
  const la = latDeg * DEG;
  const lo = lonDeg * DEG;
  const sl = Math.sin(la), cl = Math.cos(la), so = Math.sin(lo), co = Math.cos(lo);
  return {
    view: [cl * co, cl * so, sl],
    east: [-so, co, 0],
    north: [-sl * co, -sl * so, cl],
  };
}

/** sun direction (earth fixed) for a time in ms, low precision */
export function sunDirection(ms) {
  const jd = ms / 86400000 + 2440587.5;
  const n = jd - 2451545.0;
  const L = (280.46 + 0.9856474 * n) * DEG;
  const g = (357.528 + 0.9856003 * n) * DEG;
  const lambda = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG;
  const eps = (23.439 - 0.0000004 * n) * DEG;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const T = n / 36525.0;
  let gmst = (280.46061837 + 360.98564736629 * n + 0.000387933 * T * T) % 360;
  if (gmst < 0) gmst += 360;
  const lon = ra / DEG - gmst;
  return ecef(dec / DEG, lon);
}

async function decode(blob, w, h) {
  let source;
  if (typeof createImageBitmap === "function") {
    source = await createImageBitmap(blob);
  } else {
    source = await new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(blob);
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (e) => {
        URL.revokeObjectURL(url);
        reject(e);
      };
      img.src = url;
    });
  }
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, w, h);
  if (source.close) source.close();
  return ctx.getImageData(0, 0, w, h).data;
}

/** texture size: high resolution on desktops, half on phones */
export function textureSize() {
  let big = true;
  try {
    const coarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const mem = navigator.deviceMemory;
    if (coarse || (typeof mem === "number" && mem < 4)) big = false;
  } catch (_e) {
    big = true;
  }
  return big ? [4096, 2048] : [2048, 1024];
}

/**
 * ocean mask (0..1) from the Blue Marble colours. The deep ocean is almost black
 * (around rgb 1,5,17), so the test is how strongly blue dominates, not how bright
 * the blue is; land, ice and snow never have blue far above red and green.
 */
function oceanMask(day, w, h) {
  const mask = new Uint8Array(w * h);
  for (let i = 0, o = 0; i < w * h; i++, o += 4) {
    const r = day[o], g = day[o + 1], b = day[o + 2];
    const ratio = b / (Math.max(r, g) + 2);
    const v = smooth(1.25, 1.6, ratio) * smooth(5, 10, b);
    mask[i] = Math.round(v * 255);
  }
  return mask;
}

/** download both images through the authenticated API and decode them */
export async function loadEarth(hass) {
  const [w, h] = textureSize();
  const get = async (kind) => {
    const resp = await hass.fetchWithAuth(`/api/sea_state/earth/${kind}`);
    if (!resp.ok) {
      const err = new Error(`HTTP ${resp.status}`);
      err.status = resp.status;
      throw err;
    }
    return decode(await resp.blob(), w, h);
  };
  const [day, night] = await Promise.all([get("day"), get("night").catch(() => null)]);
  return { w, h, day, night, ocean: oceanMask(day, w, h) };
}

/** decode an already available image source (used by the preview page) */
export async function earthFromBlobs(dayBlob, nightBlob) {
  const [w, h] = textureSize();
  const day = await decode(dayBlob, w, h);
  const night = nightBlob ? await decode(nightBlob, w, h) : null;
  return { w, h, day, night, ocean: oceanMask(day, w, h) };
}

// wave height palette (metres -> rgb), tuned to the Douglas sea state steps
const STOPS = [
  [0.0, [9, 34, 78]],
  [0.5, [14, 70, 138]],
  [1.25, [24, 122, 186]],
  [2.5, [38, 178, 196]],
  [4.0, [120, 214, 172]],
  [6.0, [242, 210, 110]],
  [9.0, [240, 138, 75]],
  [14.0, [214, 64, 96]],
  [20.0, [150, 44, 150]],
];
const LUT_MAX = 20;
const LUT_N = 256;
export const WAVE_LUT = (() => {
  const lut = new Uint8Array(LUT_N * 3);
  for (let i = 0; i < LUT_N; i++) {
    const v = (i / (LUT_N - 1)) * LUT_MAX;
    let k = 0;
    while (k < STOPS.length - 2 && v > STOPS[k + 1][0]) k++;
    const [a, ca] = STOPS[k];
    const [b, cb] = STOPS[k + 1];
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = Math.round(ca[c] + (cb[c] - ca[c]) * t);
  }
  return lut;
})();
export const WAVE_STOPS = STOPS;

// sea surface temperature anomaly (degrees C), blue colder, red warmer than normal
const ANOM_STOPS = [
  [-4, [40, 70, 160]],
  [-2, [70, 130, 205]],
  [-0.5, [150, 195, 225]],
  [0, [205, 218, 222]],
  [0.5, [240, 214, 160]],
  [1.5, [245, 160, 80]],
  [2.5, [226, 88, 58]],
  [4, [160, 30, 60]],
];
export const ANOM_MIN = -4;
export const ANOM_MAX = 4;
export const ANOM_LUT = (() => {
  const lut = new Uint8Array(LUT_N * 3);
  for (let i = 0; i < LUT_N; i++) {
    const v = ANOM_MIN + (i / (LUT_N - 1)) * (ANOM_MAX - ANOM_MIN);
    let k = 0;
    while (k < ANOM_STOPS.length - 2 && v > ANOM_STOPS[k + 1][0]) k++;
    const [a, ca] = ANOM_STOPS[k];
    const [b, cb] = ANOM_STOPS[k + 1];
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = Math.round(ca[c] + (cb[c] - ca[c]) * t);
  }
  return lut;
})();
export const ANOM_STOPS_LIST = ANOM_STOPS;

export function anomColor(c) {
  const i = Math.max(0, Math.min(LUT_N - 1, Math.round(((c - ANOM_MIN) / (ANOM_MAX - ANOM_MIN)) * (LUT_N - 1))));
  return [ANOM_LUT[i * 3], ANOM_LUT[i * 3 + 1], ANOM_LUT[i * 3 + 2]];
}

export function waveColor(m) {
  const i = Math.max(0, Math.min(LUT_N - 1, Math.round((m / LUT_MAX) * (LUT_N - 1))));
  return [WAVE_LUT[i * 3], WAVE_LUT[i * 3 + 1], WAVE_LUT[i * 3 + 2]];
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
}

/**
 * Upsample a coarse lat/lon grid (rows = latitude, columns wrap around in longitude)
 * by `factor` with Catmull-Rom splines. Plain bilinear filtering of a 6° grid shows
 * straight edges and diamond shapes on the globe; the spline gives smooth, round
 * gradients. Values never drop below `min`. Returns { data, nlat, nlon, step }.
 */
export function upsampleGrid(src, nlat, nlon, step, factor, min = 0, max = Infinity) {
  const fl = (nlat - 1) * factor + 1;
  const fn = nlon * factor;
  // longitude first (wraps), then latitude (clamped at the ends)
  const rows = new Float32Array(nlat * fn);
  for (let i = 0; i < nlat; i++) {
    const base = i * nlon;
    for (let J = 0; J < fn; J++) {
      const j = Math.floor(J / factor);
      const t = (J % factor) / factor;
      const a = src[base + ((j - 1 + nlon) % nlon)];
      const b = src[base + j];
      const c = src[base + ((j + 1) % nlon)];
      const d = src[base + ((j + 2) % nlon)];
      let v = t === 0 ? b : catmull(a, b, c, d, t);
      if (!(v === v)) v = b === b ? (c === c ? b + (c - b) * t : b) : c;
      rows[i * fn + J] = v;
    }
  }
  const out = new Float32Array(fl * fn);
  for (let I = 0; I < fl; I++) {
    const i = Math.min(nlat - 1, Math.floor(I / factor));
    const t = I >= (nlat - 1) * factor ? 0 : (I % factor) / factor;
    const i0 = Math.max(0, i - 1), i2 = Math.min(nlat - 1, i + 1), i3 = Math.min(nlat - 1, i + 2);
    for (let J = 0; J < fn; J++) {
      const b = rows[i * fn + J];
      let v = b;
      if (t > 0) v = catmull(rows[i0 * fn + J], b, rows[i2 * fn + J], rows[i3 * fn + J], t);
      if (v === v) {
        if (v < min) v = min;
        if (v > max) v = max;
      } else {
        // a NaN neighbour: fall back to plain linear blending of what exists
        const c = rows[i2 * fn + J];
        v = b === b ? (c === c ? b + (c - b) * t : b) : c;
        if (v === v) v = Math.min(max, Math.max(min, v));
      }
      out[I * fn + J] = v;
    }
  }
  return { data: out, nlat: fl, nlon: fn, step: step / factor };
}

/**
 * Render the globe into `canvas` (width x height pixels).
 * G: view frame, sunE: sun direction, R: globe radius in pixels.
 * allDay: ignore the real sun, light the whole visible half (shading still comes from sunE).
 * waves (optional): { field: Float32Array (land filled), mask: Float32Array (1 sea, 0 land), nlat, nlon, lat0, lon0, step, amount }
 * Pixels outside the disk stay transparent.
 */
export function renderEarth(canvas, earth, G, sunE, width, height, R, waves, allDay = false) {
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  // one pixel buffer per canvas, reused every frame: a new 4-5 MB buffer per frame made
  // the garbage collector stop the page now and then while the globe was dragged
  let img = canvas._seaImg;
  if (!img || img.width !== width || img.height !== height) {
    img = ctx.createImageData(width, height);
    canvas._seaImg = img;
  }
  const d = img.data;
  d.fill(0);
  const E = G.east, N = G.north, V = G.view;
  const cx = width / 2, cy = height / 2;
  const invR = 1 / R;
  const inv2pi = 1 / (2 * Math.PI);
  const invPi = 1 / Math.PI;
  const has = !!(earth && earth.day);
  const w = has ? earth.w : 0;
  const h = has ? earth.h : 0;
  const day = has ? earth.day : null;
  const night = has ? earth.night : null;
  const omask = has ? earth.ocean : null;
  const wv = waves && waves.field ? waves : null;
  const amount = wv ? wv.amount : 0;
  const wf = wv ? wv.field : null;
  const wm = wv ? wv.mask || null : null;
  const wnl = wv ? wv.nlat : 0, wnn = wv ? wv.nlon : 0;
  const wlat0 = wv ? wv.lat0 : 0, wlon0 = wv ? wv.lon0 : 0, wstep = wv ? wv.step : 1;
  // other layers (ocean warming) bring their own colour table and value range
  const lut = wv && wv.lut ? wv.lut : WAVE_LUT;
  const vmin = wv && wv.lut ? wv.vmin : 0;
  const lutScale = (LUT_N - 1) / (wv && wv.lut ? wv.vmax - wv.vmin : LUT_MAX);
  // texels larger than screen pixels: bilinear filtering avoids blocky coasts
  const bilinear = has && R * 2 * Math.PI > w * 1.15;
  const j0 = Math.max(0, Math.floor(cy - R));
  const j1 = Math.min(height, Math.ceil(cy + R));
  const i0 = Math.max(0, Math.floor(cx - R));
  const i1 = Math.min(width, Math.ceil(cx + R));
  for (let j = j0; j < j1; j++) {
    const y = (cy - (j + 0.5)) * invR;
    const yy = y * y;
    let o = (j * width + i0) * 4;
    for (let i = i0; i < i1; i++, o += 4) {
      const x = (i + 0.5 - cx) * invR;
      const q = x * x + yy;
      if (q >= 1) continue;
      const z = Math.sqrt(1 - q);
      const n0 = x * E[0] + y * N[0] + z * V[0];
      const n1 = x * E[1] + y * N[1] + z * V[1];
      const n2 = x * E[2] + y * N[2] + z * V[2];
      const dot = n0 * sunE[0] + n1 * sunE[1] + n2 * sunE[2];
      // allDay: the whole visible half is in daylight, shaded softly from the upper left
      const dayF = allDay ? 1 : smooth(-0.12, 0.08, dot);
      const light = allDay
        ? 0.62 + 0.48 * Math.min(1, Math.max(0, dot))
        : 0.35 + 0.75 * Math.min(1, Math.max(0, dot * 1.3 + 0.12));
      const k = dayF * light;
      const lat = Math.asin(n2 > 1 ? 1 : n2 < -1 ? -1 : n2);
      const lon = Math.atan2(n1, n0);
      let R0, G0, B0, Rn = 0, Gn = 0, Bn = 0;
      let sea = 1;
      if (has) {
        const fu = (lon * inv2pi + 0.5) * w - 0.5;
        const fv = (0.5 - lat * invPi) * h - 0.5;
        if (bilinear) {
          let u0 = Math.floor(fu);
          let v0 = Math.floor(fv);
          const du = fu - u0;
          const dv = fv - v0;
          let u1 = u0 + 1;
          let v1 = v0 + 1;
          if (u0 < 0) u0 += w;
          if (u1 >= w) u1 -= w;
          if (u0 >= w) u0 -= w;
          if (v0 < 0) v0 = 0;
          if (v1 >= h) v1 = h - 1;
          if (v0 >= h) v0 = h - 1;
          const ia = v0 * w + u0, ib = v0 * w + u1, ic = v1 * w + u0, ie = v1 * w + u1;
          const a = ia * 4, b = ib * 4, c = ic * 4, e = ie * 4;
          const w00 = (1 - du) * (1 - dv), w10 = du * (1 - dv), w01 = (1 - du) * dv, w11 = du * dv;
          R0 = day[a] * w00 + day[b] * w10 + day[c] * w01 + day[e] * w11;
          G0 = day[a + 1] * w00 + day[b + 1] * w10 + day[c + 1] * w01 + day[e + 1] * w11;
          B0 = day[a + 2] * w00 + day[b + 2] * w10 + day[c + 2] * w01 + day[e + 2] * w11;
          if (night) {
            Rn = night[a] * w00 + night[b] * w10 + night[c] * w01 + night[e] * w11;
            Gn = night[a + 1] * w00 + night[b + 1] * w10 + night[c + 1] * w01 + night[e + 1] * w11;
            Bn = night[a + 2] * w00 + night[b + 2] * w10 + night[c + 2] * w01 + night[e + 2] * w11;
          }
          if (omask) sea = (omask[ia] * w00 + omask[ib] * w10 + omask[ic] * w01 + omask[ie] * w11) / 255;
        } else {
          let u = Math.round(fu);
          let v = Math.round(fv);
          if (u < 0) u += w;
          if (u >= w) u -= w;
          if (v < 0) v = 0;
          if (v >= h) v = h - 1;
          const ti = v * w + u;
          const t = ti * 4;
          R0 = day[t];
          G0 = day[t + 1];
          B0 = day[t + 2];
          if (night) {
            Rn = night[t];
            Gn = night[t + 1];
            Bn = night[t + 2];
          }
          if (omask) sea = omask[ti] / 255;
        }
      } else {
        // no imagery yet: a plain ocean globe, land comes from the wave grid below
        R0 = 18;
        G0 = 58;
        B0 = 110;
      }
      let Rc = R0 * k, Gc = G0 * k, Bc = B0 * k;
      if (wv) {
        // bilinear sample of the (land filled) wave field
        const fi = (lat / DEG - wlat0) / wstep;
        const fj = ((lon / DEG - wlon0) % 360 + 360) % 360 / wstep;
        let gi = Math.floor(fi);
        let gj = Math.floor(fj);
        const ti = fi - gi, tj = fj - gj;
        let gi1 = gi + 1;
        if (gi < 0) gi = 0;
        if (gi1 < 0) gi1 = 0;
        if (gi >= wnl) gi = wnl - 1;
        if (gi1 >= wnl) gi1 = wnl - 1;
        const gj1 = (gj + 1) % wnn;
        gj = gj % wnn;
        const ia = gi * wnn + gj, ib = gi * wnn + gj1, ic = gi1 * wnn + gj, ie = gi1 * wnn + gj1;
        const w00 = (1 - tj) * (1 - ti), w10 = tj * (1 - ti), w01 = (1 - tj) * ti, w11 = tj * ti;
        if (!has && wm) {
          // no imagery yet: the ocean grid itself tells land from sea
          sea = smooth(0.35, 0.65, wm[ia] * w00 + wm[ib] * w10 + wm[ic] * w01 + wm[ie] * w11);
          if (sea < 1) {
            const land = 1 - sea;
            Rc = Rc * sea + (46 * k + 10) * land;
            Gc = Gc * sea + (60 * k + 12) * land;
            Bc = Bc * sea + (44 * k + 12) * land;
          }
        }
        if (sea > 0.02) {
          const hv = wf[ia] * w00 + wf[ib] * w10 + wf[ic] * w01 + wf[ie] * w11;
          if (hv === hv) {
            let li = Math.round((hv - vmin) * lutScale);
            if (li < 0) li = 0;
            if (li > LUT_N - 1) li = LUT_N - 1;
            const shade = (0.55 + 0.45 * light) * (0.32 + 0.68 * dayF);
            const al = amount * sea;
            Rc = Rc * (1 - al) + lut[li * 3] * shade * al;
            Gc = Gc * (1 - al) + lut[li * 3 + 1] * shade * al;
            Bc = Bc * (1 - al) + lut[li * 3 + 2] * shade * al;
          }
        }
      }
      const nf = (1 - dayF) * 1.25;
      if (night) {
        Rc += Rn * nf;
        Gc += Gn * nf;
        Bc += Bn * nf;
      } else {
        Bc += 18 * (1 - dayF);
        Gc += 6 * (1 - dayF);
      }
      // sun glint on the water
      if (sea > 0.3 && dayF > 0.5) {
        const hx = sunE[0] + V[0], hy = sunE[1] + V[1], hz = sunE[2] + V[2];
        const hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1;
        const spec = (n0 * hx + n1 * hy + n2 * hz) / hl;
        if (spec > 0.985) {
          const g = Math.pow((spec - 0.985) / 0.015, 2) * 70 * sea;
          Rc += g;
          Gc += g;
          Bc += g * 0.9;
        }
      }
      const rim = Math.pow(1 - z, 2.2);
      const al = rim * (0.25 + 0.5 * dayF);
      Rc = Rc * (1 - al) + 110 * al;
      Gc = Gc * (1 - al) + 165 * al;
      Bc = Bc * (1 - al) + 255 * al;
      d[o] = Rc > 255 ? 255 : Rc;
      d[o + 1] = Gc > 255 ? 255 : Gc;
      d[o + 2] = Bc > 255 ? 255 : Bc;
      d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}
