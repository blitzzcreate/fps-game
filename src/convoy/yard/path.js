// Roads as smooth curves. The wagons, the blades and the lanes the robots avoid all come from here, and the rails the art draws have to match:
// tools/blender/hp_lib.py fillet_path(points, FILLET, STEPS) is the same function. Pure data, no three.js scene.
import { Vector3 } from 'three';
/** Corner radius of the roads, and how finely a corner is cut. Distance between the centres of the rails, and their height above the ballast. */
export const FILLET = 14, STEPS = 8, GAUGE = 1.5, RAIL_H = 0.14;
/** Round the corners of [[x, z], ...] with a parabola, as hp_lib does. */
export function fillet(pts, r = FILLET, n = STEPS) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], ux = a[0] - b[0], uz = a[1] - b[1], vx = c[0] - b[0], vz = c[1] - b[1], lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); if (lu < 1e-6 || lv < 1e-6) continue;
    const ang = Math.acos(Math.max(-1, Math.min(1, (ux * vx + uz * vz) / (lu * lv)))); if (ang > (176 * Math.PI) / 180) { out.push(b); continue; }
    const t = Math.min(r / Math.tan(ang / 2), lu * 0.48, lv * 0.48), p = [b[0] + (ux / lu) * t, b[1] + (uz / lu) * t], q = [b[0] + (vx / lv) * t, b[1] + (vz / lv) * t];
    for (let k = 0; k <= n; k++) { const s = k / n, w = (1 - s) ** 2, m = 2 * s * (1 - s), e = s * s; out.push([p[0] * w + b[0] * m + q[0] * e, p[1] * w + b[1] * m + q[1] * e]); }
  }
  out.push(pts[pts.length - 1]); return out;
}
/** A road by arc length. s = 0 at the first point; it runs on in a straight line beyond both ends. */
export class Road {
  constructor(pts) { this.p = fillet(pts); this.s = [0]; for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1])); this.length = this.s[this.s.length - 1]; }
  _i(s) { const S = this.s; let lo = 0, hi = S.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (S[m] <= s) lo = m; else hi = m - 1; } while (lo < S.length - 2 && S[lo + 1] - S[lo] < 1e-6) lo++; return lo; }
  /** Point at arc length s, on the floor (y is left alone). */
  at(s, out = new Vector3()) { const i = this._i(s), k = (s - this.s[i]) / (this.s[i + 1] - this.s[i] || 1), a = this.p[i], b = this.p[i + 1]; out.x = a[0] + (b[0] - a[0]) * k; out.z = a[1] + (b[1] - a[1]) * k; return out; }
  /** Unit direction of travel at s. */
  dir(s, out = new Vector3()) { const i = this._i(s), a = this.p[i], b = this.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return out.set((b[0] - a[0]) / l, 0, (b[1] - a[1]) / l); }
  /** Arc length of the place nearest to (x, z), and how far off it is: {s, d}. */
  nearest(x, z, out = { s: 0, d: 0 }) { let best = Infinity; for (let i = 0; i < this.p.length - 1; i++) { const a = this.p[i], b = this.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], q = dx * dx + dz * dz; if (q < 1e-12) continue; const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / q)), d = Math.hypot(x - a[0] - k * dx, z - a[1] - k * dz); if (d < best) { best = d; out.s = this.s[i] + k * (this.s[i + 1] - this.s[i]); } } out.d = best; return out; }
  /** Points from s0 to s1 with the bends in between, on height y. */
  slice(s0, s1, y = 0) { const out = [this.at(s0, new Vector3(0, y, 0))]; for (let i = 0; i < this.s.length; i++) if (this.s[i] > s0 + 0.05 && this.s[i] < s1 - 0.05) { const l = out[out.length - 1], [x, z] = this.p[i]; if (Math.hypot(x - l.x, z - l.z) > 0.05) out.push(new Vector3(x, y, z)); } out.push(this.at(s1, new Vector3(0, y, 0))); return out; }
}
