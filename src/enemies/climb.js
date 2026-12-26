// Boarding: robots that were hanging on the hull haul themselves over the deck edge.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';

export class Climb {
  constructor(sys) { this.sys = sys; }
  /** Find the edge next to the marker: outward direction, rail height, and a free landing spot inside. */
  site(r) {
    const nav = r.nav, p = r.pos, W = nav.W / 2, L = nav.L / 2, deck = nav.P.size[1], ox = Math.abs(p.x) / W > Math.abs(p.z) / L ? Math.sign(p.x) || 1 : 0, oz = ox ? 0 : Math.sign(p.z) || 1; const ex = ox ? ox * W : p.x, ez = oz ? oz * L : p.z; let rail = deck; for (const s of nav.shapes) if (s.on && s.solid && s.kind === 'rail' && s.dist(ex - ox * 0.15, ez - oz * 0.15) < 0.25 && s.y0 < deck + 0.3) rail = Math.max(rail, s.y1);
    let land = null; for (let d = 0.8; d < 3 && !land; d += 0.25) { const n = nav.nearest(r.cls, ex - ox * d, deck, ez - oz * d, 0.8); if (n >= 0) land = nav.nodePos(n, new Vector3()); } return { ox, oz, ex, ez, deck, rail, land: land ?? new Vector3(ex - ox, deck, ez - oz) };
  }
  /**
   * Track for something that crawls over the edge: up the hull, over the rail, down to the deck. Returns {len, at(t, pos, dir, up)}:
   * position of the feet, direction of travel and surface normal at 0..1.
   */
  path(s) {
    const o = new Vector3(s.ox, 0, s.oz), up = new Vector3(0, 1, 0), at = (d, y) => new Vector3(s.ex + s.ox * d, y, s.ez + s.oz * d), n = (a, b) => o.clone().multiplyScalar(a).addScaledVector(up, b).normalize(), top = s.rail + (s.rail > s.deck ? 0.04 : 0);
    // The body starts to fold over before its middle reaches the top, as the front legs already have hold of the other side.
    const pts = [at(0.02, s.deck - 3.4), at(0.02, top - 0.62), at(0.10, top - 0.24), at(-0.06, top + 0.07), at(-0.30, top - 0.12), at(-0.62, s.deck + 0.02), s.land.clone()], N = [o, o, n(0.8, 0.6), n(0.1, 1), n(-0.55, 0.85), n(-0.35, 0.95), up]; if (s.rail <= s.deck + 0.05) { pts.splice(4, 1); N.splice(4, 1); }
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const len = L[L.length - 1]; return { len, at: (t, pos, dir, nrm) => { const d = t * len; let i = 1; while (i < pts.length - 1 && L[i] < d) i++; const u = clamp((d - L[i - 1]) / (L[i] - L[i - 1] || 1), 0, 1); pos.lerpVectors(pts[i - 1], pts[i], u); dir.subVectors(pts[i], pts[i - 1]).normalize(); nrm.lerpVectors(N[i - 1], N[i], u); if (nrm.lengthSq() < 0.01) nrm.copy(N[i]); nrm.addScaledVector(dir, -nrm.dot(dir)).normalize(); } };
  }
  /** Humanoids: hands find the rail, a heave, one more, then over the top. Durations grow with weight. */
  begin(r) {
    const s = (r.site = this.site(r)); s.t = 0; s.k = r.def.mass > 800 ? 1.5 : 1; s.over = false; s.clang = 0; r.pos.set(s.ex + s.ox * 0.52, s.deck - 3.3, s.ez + s.oz * 0.52); r.yaw = Math.atan2(s.ox, s.oz); r.vel.set(0, 0, 0); r.real.set(0, 0, 0);
  }
  step(r, dt) {
    const s = r.site; if (r.hop) { r._hopping(dt); s.grab = Math.max(0, 1 - r.hop?.t * 2.6 || 0); if (!r.hop) { s.grab = 0; return true; } return false; }
    s.t += dt / s.k; const hang = s.rail - 2.42 * (r.def.height / 1.9), top = s.rail - 1.02 * (r.def.height / 1.9), a = clamp(s.t / 0.42, 0, 1), b = clamp((s.t - 0.55) / 0.36, 0, 1), c = clamp((s.t - 0.98) / 0.34, 0, 1), e = (u) => u * u * (3 - 2 * u); s.grab = clamp((s.t - 0.12) / 0.2, 0, 1);
    r.pos.y = s.deck - 3.3 + (hang - s.deck + 3.3) * e(a) + (top - hang) * (0.55 * e(b) + 0.45 * e(c)); r.pos.x = s.ex + s.ox * (0.52 - 0.12 * e(c)); r.pos.z = s.ez + s.oz * (0.52 - 0.12 * e(c)); if (!s.clang && s.t > 0.3) { s.clang = 1; this.hands(r, 1, _v); this.sys.step(r, _v, 0.6); }
    if (s.t > 1.36) { r.startHop(s.land.x, s.land.y, s.land.z); r.hop.pre = 0; r.hop.T = 0.58 * Math.sqrt(s.k); r.hop.h = s.rail > s.deck + 0.3 ? 0.62 : 0.36; } return false;
  }
  /** Where a hand holds on, platform space. side: -1 left, 1 right. */
  hands(r, side, out) { const s = r.site; return out.set(s.ex - s.ox * 0.1 - s.oz * 0.34 * side * -1, s.rail + 0.03, s.ez - s.oz * 0.1 - s.ox * 0.34 * side); }
}
const _v = new Vector3();
