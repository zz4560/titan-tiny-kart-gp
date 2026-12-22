// Track geometry: closed Catmull-Rom spline sampled to N points, plus the
// per-track features that make size matter — 2 TINY-only shortcut tunnels
// (chords cutting a bend), 3 smash barriers, item-box rows, boost pads,
// soap patches, a moving hazard, and themed scenery placed off-road.
import { TRACKS, WORLDS } from './data.js';

export const SAMPLES = 720;      // spline samples per lap
export const ROAD_HALF = 88;     // half road width in world units

// Deterministic RNG so staging/screenshots are reproducible.
export function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
  };
}

export function buildTrack(trackIndex) {
  const def = TRACKS[trackIndex];
  const world = WORLDS[def.world];
  const rand = mulberry(1000 + trackIndex * 77);
  const R = 1050 * def.scale;
  const ctrl = def.shape.map((m, i) => {
    const a = (i / def.shape.length) * Math.PI * 2 - Math.PI / 2;
    // Slight per-track squash so no two tracks share a silhouette.
    const squash = 0.82 + (trackIndex % 3) * 0.09;
    return { x: Math.cos(a) * R * m, y: Math.sin(a) * R * m * squash };
  });
  const pts = [];
  for (let i = 0; i < SAMPLES; i++) {
    const u = (i / SAMPLES) * ctrl.length;
    const seg = Math.floor(u) % ctrl.length;
    const t = u - Math.floor(u);
    const p = catmull(
      ctrl[(seg - 1 + ctrl.length) % ctrl.length], ctrl[seg],
      ctrl[(seg + 1) % ctrl.length], ctrl[(seg + 2) % ctrl.length], t);
    pts.push(p);
  }
  // Tangents, normals, curvature (for AI braking + minimap).
  for (let i = 0; i < SAMPLES; i++) {
    const prev = pts[(i - 1 + SAMPLES) % SAMPLES];
    const next = pts[(i + 1) % SAMPLES];
    let dx = next.x - prev.x, dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    pts[i].tx = dx; pts[i].ty = dy;
    pts[i].nx = -dy; pts[i].ny = dx;
    pts[i].ang = Math.atan2(dy, dx);
  }
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[(i - 14 + SAMPLES) % SAMPLES].ang;
    const b = pts[(i + 14) % SAMPLES].ang;
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    pts[i].curve = Math.abs(d);
  }
  let lapLength = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const a = pts[i], b = pts[(i + 1) % SAMPLES];
    lapLength += Math.hypot(b.x - a.x, b.y - a.y);
  }

  const at = (frac, lateral = 0) => {
    const i = Math.floor(frac * SAMPLES) % SAMPLES;
    const p = pts[i];
    return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, idx: i, ang: p.ang, nx: p.nx, ny: p.ny };
  };

  // 2 shortcut tunnels: chords from frac a to frac b cutting the bend.
  // Tunnel A entrance sits just after barrier 1 so both read in one shot.
  const tunnels = [
    { a: 0.175, b: 0.255 },
    { a: 0.615, b: 0.700 },
  ].map((t) => {
    const A = at(t.a), B = at(t.b);
    return {
      aIdx: A.idx, bIdx: B.idx,
      ax: A.x, ay: A.y, bx: B.x, by: B.y,
      mx: (A.x + B.x) / 2, my: (A.y + B.y) / 2,
      ang: Math.atan2(B.y - A.y, B.x - A.x),
      len: Math.hypot(B.x - A.x, B.y - A.y),
    };
  });

  // 3 smash barriers across most of the road (a gap remains at one edge).
  const barriers = [
    { frac: 0.160, lateral: -18 },
    { frac: 0.470, lateral: 20 },
    { frac: 0.845, lateral: -14 },
  ].map((b) => {
    const p = at(b.frac, b.lateral);
    return { ...p, frac: b.frac, lateral: b.lateral, halfLen: 58, broken: false, breakT: 0 };
  });

  // Item-box rows: 4 rows x 4 boxes.
  const itemBoxes = [];
  for (const frac of [0.09, 0.34, 0.58, 0.80]) {
    for (const lateral of [-54, -18, 18, 54]) {
      const p = at(frac, lateral);
      itemBoxes.push({ x: p.x, y: p.y, taken: 0, phase: rand() * Math.PI * 2 });
    }
  }
  // Boost pads.
  const boostPads = [0.28, 0.52, 0.93].map((frac) => {
    const p = at(frac, 0);
    return { x: p.x, y: p.y, ang: p.ang, idx: p.idx };
  });
  // Static soap patches.
  const soapPatches = [0.40, 0.74].map((frac, i) => {
    const p = at(frac, i === 0 ? 34 : -36);
    return { x: p.x, y: p.y, r: 30 };
  });
  // Moving hazard crossing the road (boulder / snowball / barrel / ...).
  const hazardSpot = at(0.665, 0);
  const hazard = { idx: hazardSpot.idx, phase: rand() * Math.PI * 2, x: hazardSpot.x, y: hazardSpot.y, r: 30 };

  // Scenery: themed decorations kept clear of road and tunnels.
  const scenery = [];
  let guard = 0;
  while (scenery.length < 240 && guard++ < 4000) {
    const x = (rand() * 2 - 1) * R * 1.45;
    const y = (rand() * 2 - 1) * R * 1.25;
    let ok = true;
    for (let i = 0; i < SAMPLES; i += 6) {
      const dx = pts[i].x - x, dy = pts[i].y - y;
      if (dx * dx + dy * dy < (ROAD_HALF + 55) * (ROAD_HALF + 55)) { ok = false; break; }
    }
    if (ok) {
      for (const t of tunnels) {
        if (distToSegment(x, y, t.ax, t.ay, t.bx, t.by) < 95) { ok = false; break; }
      }
    }
    if (ok) scenery.push({ x, y, s: 0.75 + rand() * 0.8, v: rand() });
  }
  // Grandstand + banners near the start line.
  const start = at(0, 0);
  const stands = [at(0.985, ROAD_HALF + 95), at(0.015, ROAD_HALF + 95), at(0.0, -(ROAD_HALF + 105))];

  return {
    index: trackIndex, def, world, pts, lapLength, tunnels, barriers,
    itemBoxes, boostPads, soapPatches, hazard, scenery, stands, start,
    bounds: { minX: -R * 1.5, maxX: R * 1.5, minY: -R * 1.3, maxY: R * 1.3 },
  };
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t;
  return Math.hypot(px - cx, py - cy);
}

// Nearest spline sample near a hint index (local window search).
export function nearestIndex(track, x, y, hint) {
  hint = Math.round(hint);
  let best = hint, bestD = Infinity;
  for (let o = -90; o <= 90; o++) {
    const i = ((hint + o) % SAMPLES + SAMPLES) % SAMPLES;
    const p = track.pts[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { idx: best, dist: Math.sqrt(bestD) };
}

// If (x,y) is inside a shortcut tunnel corridor, return its mapped spline
// progress (interpolated between entrance and exit indices), else null.
export function tunnelProgress(track, x, y) {
  for (const t of track.tunnels) {
    const dx = t.bx - t.ax, dy = t.by - t.ay;
    const len2 = dx * dx + dy * dy || 1;
    const u = ((x - t.ax) * dx + (y - t.ay) * dy) / len2;
    if (u < -0.02 || u > 1.02) continue;
    const cx = t.ax + dx * u, cy = t.ay + dy * u;
    if (Math.hypot(x - cx, y - cy) < 52) {
      let span = t.bIdx - t.aIdx;
      if (span < 0) span += SAMPLES;
      return { idxFloat: t.aIdx + span * Math.max(0, Math.min(1, u)), tunnel: t, u };
    }
  }
  return null;
}
