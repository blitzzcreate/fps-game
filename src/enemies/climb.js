// Boarding: robots that were hanging on the hull haul themselves over the deck edge, or in the yard come over the wall and jump down inside.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';

export class Climb {
  constructor(sys) { this.sys = sys; }
  /**
   * Where to come aboard: the stretch of side rail closest to the marker that is free, has room to land behind it, nothing tall in
   * the way, and is not right next to the player or another climber. Markers in the middle of the deck are fine.
   */
  site(r) {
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
   * Track for something that crawls over the edge: up the hull, over the rail, down to the deck. Returns {len, at(t, pos, dir, up)}:
   * position of the feet, direction of travel and surface normal at 0..1.
   */
  path(s) {
    if (s.wall) return this._overWall(s);
    const o = new Vector3(s.ox, 0, s.oz), up = new Vector3(0, 1, 0), at = (d, y) => new Vector3(s.ex + s.ox * d, y, s.ez + s.oz * d), n = (a, b) => o.clone().multiplyScalar(a).addScaledVector(up, b).normalize(), top = s.rail + (s.rail > s.deck ? 0.04 : 0);
    // The body starts to fold over before its middle reaches the top, as the front legs already have hold of the other side.
    const pts = [at(0.02, s.deck - 3.4), at(0.02, top - 0.62), at(0.10, top - 0.24), at(-0.06, top + 0.07), at(-0.30, top - 0.12), at(-0.62, s.deck + 0.02), s.land.clone()], N = [o, o, n(0.8, 0.6), n(0.1, 1), n(-0.55, 0.85), n(-0.35, 0.95), up]; if (s.rail <= s.deck + 0.05) { pts.splice(4, 1); N.splice(4, 1); }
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
  begin(r) {
    const s = (r.site = this.site(r)); s.t = 0; s.k = r.def.mass > 800 ? 1.5 : 1; s.over = false; s.clang = 0; r.pos.set(s.ex + s.ox * 0.52, s.base, s.ez + s.oz * 0.52); r.yaw = Math.atan2(s.ox, s.oz); r.vel.set(0, 0, 0); r.real.set(0, 0, 0);
  }
  step(r, dt) {
    const s = r.site; if (r.hop) { r._hopping(dt); s.grab = Math.max(0, 1 - r.hop?.t * 2.6 || 0); if (!r.hop) { s.grab = 0; return true; } return false; }
    s.t += dt / s.k; const hang = s.rail - 2.42 * (r.def.height / 1.9), top = s.rail - 1.02 * (r.def.height / 1.9), a = clamp(s.t / 0.42, 0, 1), b = clamp((s.t - 0.55) / 0.36, 0, 1), c = clamp((s.t - 0.98) / 0.34, 0, 1), e = (u) => u * u * (3 - 2 * u); s.grab = clamp((s.t - 0.12) / 0.2, 0, 1);
    r.pos.y = s.base + (hang - s.base) * e(a) + (top - hang) * (0.55 * e(b) + 0.45 * e(c)); r.pos.x = s.ex + s.ox * (0.52 - 0.12 * e(c)); r.pos.z = s.ez + s.oz * (0.52 - 0.12 * e(c)); if (!s.clang && s.t > 0.3) { s.clang = 1; this.hands(r, 1, _v); this.sys.step(r, _v, 0.6); }
    if (s.t > 1.36) { r.startHop(s.land.x, s.land.y, s.land.z); r.hop.pre = 0; r.hop.T = 0.58 * Math.sqrt(s.k); r.hop.h = s.rail > s.deck + 0.3 ? 0.62 : 0.36; if (s.wall) { r.hop.T += 0.4; r.hop.h = 2.85; /* over the top of the wall with the feet clear of it, then a long way down */ } } return false;
  }
  /** Where a hand holds on, platform space. side: -1 left, 1 right. */
  hands(r, side, out) { const s = r.site; return out.set(s.ex - s.ox * 0.1 - s.oz * 0.34 * side * -1, s.rail + 0.03, s.ez - s.oz * 0.1 - s.ox * 0.34 * side); }
}
const _v = new Vector3(), _w = new Vector3();
