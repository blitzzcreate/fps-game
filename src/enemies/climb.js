// Boarding: robots that were hanging on the hull haul themselves over the deck edge, or in the yard come over the wall and jump down inside.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js'; import { CLASSES } from './nav.js';

/** Things on the ground that are not in the way of somebody coming down a wall. */
const COMMON = new Set(['rail', 'deck', 'front', 'parapet', 'bucket', 'pan', 'heap']);

export class Climb {
  constructor(sys) { this.sys = sys; }
  /**
   * Where to come aboard: the stretch of side rail closest to the marker that is free, has room to land behind it, nothing tall in
   * the way, and is not right next to the player or another climber. Markers in the middle of the deck are fine.
   */
  site(r) {
    if (r.nav.cut) return this._coping(r); if (r.nav.works) return r.sys.works.site(r); if (r.nav.indoor) return this._hall(r); if (r.nav.shapes.some((s) => s.kind === 'front')) return this._roofs(r);
    const nav = r.nav, p = r.pos, W = nav.W / 2, deck = nav.P.size[1], key = r.cls, exact = Math.abs(p.x) > W - 0.3, near = nav.nearest(key, clamp(p.x, 1 - W, W - 1), deck, p.z, 3.5), comp = near >= 0 ? nav.comp[key][near] : 0, f = r.T.feet, yard = nav.shapes.some((s) => s.kind === 'yardwall'); let best = null, bs = 1e9;
    for (const side of [1, -1]) {
      if (exact && Math.sign(p.x) !== side) continue; for (let k = 0; k <= 18; k++) {
        const dz = (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.7, z = p.z + dz, x = side * W; if (Math.abs(z) > nav.L / 2 - 1) continue; let n = -1; for (let d = 0.9; d < 2.6 && n < 0; d += 0.3) { const fl = yard ? nav.floor(side * (W - d), z, deck + 1.3, 0, 1.4) : deck; if (fl !== fl) continue; /* a loading dock will do too */ n = nav.nearest(key, side * (W - d), fl, z, 0.3, comp); if (n >= 0 && (Math.abs(nav.y[n] - fl) > 0.1 || nav.nodePos(n, _v).distanceTo(_w.set(side * (W - d), fl, z)) > 0.6)) n = -1; } if (n < 0) continue;
        if (nav.shapes.some((s) => s.on && s.solid && s.kind !== 'rail' && s.kind !== 'deck' && s.kind !== 'curb' && s.kind !== 'yardwall' && s.kind !== 'dock' && s.y1 > deck + 0.5 && s.y0 < deck + 3 && s.dist(x - side * 0.25, z) < (yard && key === 'heavy' ? 1.4 : 0.5))) continue; let v = Math.abs(dz) + (exact || Math.sign(p.x || 1) === side ? 0 : 1.2 + Math.abs(p.x) * 0.4); if (Math.hypot(f.x - x, f.z - z) < 4.5) v += 7; for (const o of this.sys.alive) if (o !== r && o.site && o.mode === 'intro' && Math.hypot(o.site.ex - x, o.site.ez - z) < 1.5) v += 5; if (v < bs) { bs = v; best = { ox: side, oz: 0, ex: x, ez: z, land: nav.nodePos(n, new Vector3()) }; }
      }
    }
    best ??= { ox: Math.sign(p.x) || 1, oz: 0, ex: (Math.sign(p.x) || 1) * W, ez: p.z, land: near >= 0 ? nav.nodePos(near, new Vector3()) : new Vector3(p.x, deck, p.z) }; let rail = deck; for (const s of nav.shapes) if (s.on && s.solid && (s.kind === 'rail' || s.kind === 'yardwall') && s.y0 < deck + 0.3 && s.dist(best.ex - best.ox * 0.15, best.ez) < 0.25) rail = Math.max(rail, s.y1); return { ...best, deck, rail, wall: yard && rail > deck + 2, base: yard ? Math.max(0.1, rail - 4.4) : deck - 3.3 };
  }
  /**
   * In the town they come over the top of a housefront and down onto whatever lies below, open to the sky: the street, a low roof, the roof of an arcade.
   * The front may be the wall of the section or stand in the middle of it; whoever climbs starts hidden behind (or inside) it.
   */
  _roofs(r) {
    const nav = r.nav, p = r.pos, key = r.cls, C = CLASSES[key], f = r.T.feet, faces = []; let best = null, bs = 1e9;
    for (const s of nav.shapes) { if (s.kind !== 'front' || !s.on || s.y0 > nav.P.size[1] + 1) continue; for (const [ox, oz] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const at = ox > 0 ? s.x0 : ox < 0 ? s.x1 : oz > 0 ? s.z0 : s.z1, d = ox ? (at - p.x) * ox : (at - p.z) * oz; if (d < -0.3) continue; /* the marker is behind this face */ const a = ox ? s.z0 : s.x0, b = ox ? s.z1 : s.x1, t = ox ? p.z : p.x, off = Math.max(0, a - t, t - b); faces.push({ s, ox, oz, at, a, b, t: clamp(t, a, b), d: d + off * 1.5 }); } }
    faces.sort((m, n) => m.d - n.d); for (const F of faces.slice(0, 3)) for (let k = 0; k <= 18; k++) {
      const dt = (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 0.7, t = F.t + dt; if (t < F.a + 0.5 || t > F.b - 0.5) continue; const { ox, oz, s } = F, ex = ox ? F.at + ox * 0.4 : t, ez = ox ? t : F.at + oz * 0.4; if (Math.abs(ox ? ez : ex) > (ox ? nav.L : nav.W) / 2 - 1) continue; let n = -1, y = NaN;
      for (let d = 0.4 + C.R + 0.06; d < 2.8 && n < 0; d += 0.3) { const x = ex - ox * d, z = ez - oz * d; y = nav.floor(x, z, s.y1 - 1, 0, 30); if (y !== y) continue; n = nav.nearest(key, x, y, z, 0.4); if (n >= 0 && (Math.abs(nav.y[n] - y) > 0.1 || nav.head[n] < 20 || nav.cost[n] > 2)) n = -1; } if (n < 0) continue;
      if (nav.shapes.some((q) => q !== s && q.on && q.solid && !COMMON.has(q.kind) && q.y1 > y + 0.5 && q.dist(ex - ox * 0.65, ez - oz * 0.65) < (key === 'heavy' ? 1 : 0.4))) continue;
      let v = F.d + Math.abs(dt) + (Math.abs(y - p.y) > 0.6 ? 3 : 0) + (nav.area[key][nav.comp[key][n]] < 40 ? 8 : 0); if (Math.hypot(f.x - ex, f.z - ez) < 4.5) v += 7; for (const o of this.sys.alive) if (o !== r && o.site && o.mode === 'intro' && Math.hypot(o.site.ex - ex, o.site.ez - ez) < 1.5) v += 5; if (v < bs) { bs = v; best = { ox, oz, ex, ez, rail: s.y1, land: nav.nodePos(n, new Vector3()) }; }
    }
    if (!best) { const n = nav.nearest(key, p.x, p.y, p.z, 4), s = faces[0], l = n >= 0 ? nav.nodePos(n, new Vector3()) : p.clone(); best = { ox: s?.ox ?? -1, oz: s?.oz ?? 0, ex: s ? (s.ox ? s.at + s.ox * 0.4 : s.t) : l.x, ez: s ? (s.ox ? s.t : s.at + s.oz * 0.4) : l.z, rail: s?.s.y1 ?? l.y + 4.5, land: l }; }
    return { ...best, deck: best.land.y, wall: true, base: best.rail - 4.4 };
  }
  /**
   * In a hall of the tower: on the floor out of a hatch at the marker, facing the middle of the hall; on a gallery over its balustrade, where it is nearest and the player does not see them hang underneath.
   * The hatch is 1.2 m square with the marker in its middle; whoever comes out ends up a good metre from there.
   */
  _hall(r) {
    const nav = r.nav, p = r.pos, key = r.cls, C = CLASSES[key], n0 = nav.nearest(key, p.x, p.y, p.z, 2), comp = n0 >= 0 ? nav.comp[key][n0] : 0, y = n0 >= 0 ? nav.y[n0] : p.y, f = r.T.feet; let best = null, bs = 1e9;
    const land = (x, z, far) => { const n = nav.nearest(key, x, y, z, far, comp); return n >= 0 && Math.abs(nav.y[n] - y) < 0.1 && nav.cost[n] < 3 ? n : -1; }, busy = (x, z) => { for (const o of this.sys.alive) if (o !== r && o.site && o.mode === 'intro' && Math.hypot(o.site.ex - x, o.site.ez - z) < 1.5) return 5; return 0; };
    if (y > nav.P.size[1] + 1) for (const s of nav.shapes) {
      if (s.kind !== 'balustrade' || !s.on || Math.abs(s.y0 - y) > 0.1) continue; const along = s.x1 - s.x0 > s.z1 - s.z0, a = along ? s.x0 : s.z0, b = along ? s.x1 : s.z1; if (b - a < 1.6 || s.dist(p.x, p.z) > 9) continue; const m = along ? s.cz : s.cx;
      for (const side of [1, -1]) { const ox = along ? 0 : side, oz = along ? side : 0; if (nav.floor(s.cx - ox * 0.6, s.cz - oz * 0.6, y, 0.1, 0.1) !== y) continue; /* the other way round it faces into the well */
        for (let k = 0; k < 7; k++) { const t = clamp((along ? p.x : p.z) + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 1.1, a + 0.8, b - 0.8), ex = along ? t : m + ox * 0.07, ez = along ? m + oz * 0.07 : t, n = land(ex - ox * (0.45 + C.R), ez - oz * (0.45 + C.R), 0.7); if (n < 0 || !nav.sees(ex + ox * 0.55, y - 2.6, ez + oz * 0.55, ex + ox * 0.55, y + 1.6, ez + oz * 0.55)) continue;
          let v = Math.hypot(ex - p.x, ez - p.z) + busy(ex, ez) + (Math.hypot(f.x - ex, f.z - ez) < 3.5 && Math.abs(f.y - y) < 3 ? 7 : 0) + (nav.sees(this.sys.view(nav.P).eye.x, this.sys.view(nav.P).eye.y, this.sys.view(nav.P).eye.z, ex + ox * 0.55, y - 1.6, ez + oz * 0.55) ? 3 : 0); if (v < bs) { bs = v; best = { ox, oz, ex, ez, rail: y + 1, land: nav.nodePos(n, new Vector3()) }; } } } }
    if (!best) { const m = r.marker?.pos ?? p; for (let i = 0; i < 8; i++) { const a = Math.atan2(-m.x, -m.z) + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 0.785, dx = Math.sin(a), dz = Math.cos(a), n = land(m.x + dx * (0.95 + C.R * 0.5), m.z + dz * (0.95 + C.R * 0.5), 0.6); if (n < 0) continue; const v = i * 0.4 + busy(m.x, m.z); if (v < bs) { bs = v; best = { ox: -dx, oz: -dz, ex: m.x + dx * 0.52, ez: m.z + dz * 0.52, rail: y, land: nav.nodePos(n, new Vector3()) }; } } }
    if (!best) { const l = n0 >= 0 ? nav.nodePos(n0, new Vector3()) : p.clone(); best = { ox: 0, oz: 1, ex: l.x, ez: l.z + 0.9, rail: y, land: l }; } return { ...best, deck: y, wall: false, base: y - 3 };
  }
  /**
   * In the Cut: up the rungs of a chamber, or over the coping from a barge, at the climb marker (its own, or the nearest one on this level), which stands a step behind the edge and looks away from the water. From a pound that is up they come out from under the surface; from one that is down all the way from its bed.
   */
  _coping(r) {
    const N = r.nav, key = r.cls, p = r.pos; let m = r.marker?.type === 'climb' || r.marker?.type === 'dive' ? r.marker : null; if (!m) { let bs = 14; for (const q of N.P.markersOf('climb')) { const s = Math.hypot(q.pos.x - p.x, q.pos.z - p.z) + Math.abs(q.pos.y - p.y) * 4; if (s < bs) { bs = s; m = q; } } }
    const at = m?.pos ?? p, ry = m?.ry ?? r.yaw, ox = Math.sin(ry), oz = Math.cos(ry), y = at.y; let d = 0; while (d < 2.2 && N.floor(at.x + ox * d, at.z + oz * d, y, 0.15, 0.15) === N.floor(at.x + ox * d, at.z + oz * d, y, 0.15, 0.15)) d += 0.05; const ex = at.x + ox * d, ez = at.z + oz * d, wx = ex + ox * 0.6, wz = ez + oz * 0.6;
    let rail = y; for (const s of N.shapes) if (s.on && s.solid && s.kind === 'rail' && s.y0 < y + 0.3 && s.y1 > y && s.dist(ex - ox * 0.1, ez - oz * 0.1) < 0.3) rail = Math.max(rail, s.y1); let n = -1; for (const b of [0.2, 0.7, 1.2]) if (n < 0) { n = N.nearest(key, at.x - ox * b, y, at.z - oz * b, 1.2); if (n >= 0 && Math.abs(N.y[n] - y) > 0.12) n = -1; }
    const land = n >= 0 ? N.nodePos(n, new Vector3()) : new Vector3(at.x - ox * 0.3, y, at.z - oz * 0.3), q = N.pondAt(wx, wz), top = q ? q.level : -99, base = y - 3.3, f = N.floor(wx, wz, y - 0.3, 0, 12); return { ox, oz, ex, ez, land, deck: y, rail, wall: false, base, /** Where it starts, if that is further down than usual. */ foot: top < y - 1.6 && f === f && f < base ? f : null };
  }
  /**
   * Track for something that crawls over the edge: up the hull, over the rail, down to the deck. Returns {len, at(t, pos, dir, up)}:
   * position of the feet, direction of travel and surface normal at 0..1.
   */
  path(s) {
    if (s.wall) return this._overWall(s);
    const o = new Vector3(s.ox, 0, s.oz), up = new Vector3(0, 1, 0), at = (d, y) => new Vector3(s.ex + s.ox * d, y, s.ez + s.oz * d), n = (a, b) => o.clone().multiplyScalar(a).addScaledVector(up, b).normalize(), top = s.rail + (s.rail > s.deck ? 0.04 : 0);
    // The body starts to fold over before its middle reaches the top, as the front legs already have hold of the other side.
    const pts = [at(0.02, s.foot ?? s.deck - 3.4), at(0.02, top - 0.62), at(0.10, top - 0.24), at(-0.06, top + 0.07), at(-0.30, top - 0.12), at(-0.62, s.deck + 0.02), s.land.clone()], N = [o, o, n(0.8, 0.6), n(0.1, 1), n(-0.55, 0.85), n(-0.35, 0.95), up]; if (s.rail <= s.deck + 0.05) { pts.splice(4, 1); N.splice(4, 1); }
    return this._track(pts, N);
  }
  _track(pts, N) {
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const len = L[L.length - 1]; return { len, at: (t, pos, dir, nrm) => { const d = t * len; let i = 1; while (i < pts.length - 1 && L[i] < d) i++; const u = clamp((d - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1); pos.lerpVectors(pts[i - 1], pts[i], u); dir.subVectors(pts[i], pts[i - 1]).normalize(); nrm.lerpVectors(N[i - 1], N[i], u); if (nrm.lengthSq() < 0.01) nrm.copy(N[i]); nrm.addScaledVector(dir, -nrm.dot(dir)).normalize(); } };
  }
  /** Up the far side of the yard wall, across its top, and head first down the inside. */
  _overWall(s) {
    const o = new Vector3(s.ox, 0, s.oz), up = new Vector3(0, 1, 0), i = o.clone().negate(), at = (d, y) => new Vector3(s.ex + s.ox * d, y, s.ez + s.oz * d), n = (a, b) => o.clone().multiplyScalar(a).addScaledVector(up, b).normalize(), top = s.rail, y = s.land.y;
    return this._track([at(0.03, top - 2.6), at(0.03, top - 0.35), at(-0.04, top + 0.03), at(-0.36, top + 0.03), at(-0.44, top - 0.35), at(-0.44, y + 0.45), at(-0.78, y + 0.02), s.land.clone()], [o, o, n(0.7, 0.7), n(-0.5, 0.85), i, i, n(-0.7, 0.7), up]);
  }
  /** Humanoids: hands find the rail, a heave, one more, then over the top. Durations grow with weight. */
  begin(r, at = null) {
    const s = (r.site = at ?? this.site(r)); s.t = 0; s.k = r.def.mass > 800 ? 1.5 : 1; s.over = false; s.clang = 0; r.pos.set(s.ex + s.ox * 0.52, s.foot ?? s.base, s.ez + s.oz * 0.52); r.yaw = Math.atan2(s.ox, s.oz); r.vel.set(0, 0, 0); r.real.set(0, 0, 0);
  }
  step(r, dt) {
    const s = r.site; if (r.hop) { r._hopping(dt); s.grab = Math.max(0, 1 - r.hop?.t * 2.6 || 0); if (!r.hop) { s.grab = 0; return true; } return false; }
    if (s.foot != null && r.pos.y < s.base) { s.grab = 1; r.pos.y = Math.min(s.base, r.pos.y + 3.4 * dt); r.vy = 3.4; return false; } /* rung by rung */ s.t += dt / s.k; const hang = Math.max(s.ground ? s.base : -99, s.rail - 2.42 * (r.def.height / 1.9)), top = s.rail - 1.02 * (r.def.height / 1.9), a = clamp(s.t / 0.42, 0, 1), b = clamp((s.t - 0.55) / 0.36, 0, 1), c = clamp((s.t - 0.98) / 0.34, 0, 1), e = (u) => u * u * (3 - 2 * u); s.grab = clamp((s.t - 0.12) / 0.2, 0, 1);
    r.pos.y = s.base + (hang - s.base) * e(a) + (top - hang) * (0.55 * e(b) + 0.45 * e(c)); r.pos.x = s.ex + s.ox * (0.52 - 0.12 * e(c)); r.pos.z = s.ez + s.oz * (0.52 - 0.12 * e(c)); if (!s.clang && s.t > 0.3) { s.clang = 1; this.hands(r, 1, _v); this.sys.step(r, _v, 0.6); }
    if (s.t > 1.36) { r.startHop(s.land.x, s.land.y, s.land.z); r.hop.pre = 0; r.hop.T = 0.58 * Math.sqrt(s.k); r.hop.h = s.rail > s.deck + 0.3 ? 0.62 : 0.36; if (s.wall) { const more = Math.max(0, s.rail - s.land.y - 4.5); r.hop.T += 0.4 + 0.05 * more; r.hop.h = 2.85 + 0.4 * more; /* over the top of the wall with the feet clear of it, then a long way down */ } } return false;
  }
  /** Where a hand holds on, platform space. side: -1 left, 1 right. */
  hands(r, side, out) { const s = r.site; return out.set(s.ex - s.ox * 0.1 - s.oz * 0.34 * side * -1, s.rail + 0.03, s.ez - s.oz * 0.1 - s.ox * 0.34 * side); }
}
const _v = new Vector3(), _w = new Vector3();
