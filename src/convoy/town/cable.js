// A line of the ropeway as a path. The cable runs straight from support to support; whatever hangs on it takes the corners in a short curve, so a rider is never jerked from one direction into the next.
import { Vector3 } from 'three';
const TRIM = 0.6 /* m either side of a support that belong to its bend: 0.2 m inside the corner at 90 degrees */, _a = new Vector3(), _b = new Vector3(), _c = new Vector3();

export class Cable {
  /** pts: the tops of the supports, [[x, y, z], ...], in the section's frame. */
  constructor(pts) { this.pts = pts.map((p) => new Vector3(...p)); this.at0 = [0]; for (let i = 1; i < pts.length; i++) this.at0.push(this.at0[i - 1] + this.pts[i].distanceTo(this.pts[i - 1])); this.length = this.at0.at(-1); }
  _seg(s) { let i = 1; while (i < this.pts.length - 1 && s > this.at0[i]) i++; return i; }
  _straight(i, s, out) { return out.lerpVectors(this.pts[i - 1], this.pts[i], Math.min(1, Math.max(0, (s - this.at0[i - 1]) / (this.at0[i] - this.at0[i - 1])))); }
  /** The support whose bend holds s, or 0. Writes nothing. */
  _bend(s) { for (let i = 1; i < this.pts.length - 1; i++) if (Math.abs(s - this.at0[i]) < this.trim(i)) return i; return 0; }
  /** Half the length of the bend at a support. */
  trim(i) { return Math.min(TRIM, (this.at0[i] - this.at0[i - 1]) / 2, (this.at0[i + 1] - this.at0[i]) / 2); }
  /** The point s metres from the first support, in the section's frame. */
  at(s, out = new Vector3()) {
    const k = this._bend(s); if (!k) return this._straight(this._seg(s), s, out); const d = this.trim(k), t = (s - this.at0[k] + d) / (2 * d);
    this._straight(k, this.at0[k] - d, _a); this._straight(k + 1, this.at0[k] + d, _c); _b.copy(this.pts[k]); return out.set(0, 0, 0).addScaledVector(_a, (1 - t) * (1 - t)).addScaledVector(_b, 2 * t * (1 - t)).addScaledVector(_c, t * t);
  }
  /** Direction of travel at s, a unit vector. */
  dir(s, out = new Vector3()) {
    const k = this._bend(s), i = k || this._seg(s); out.subVectors(this.pts[i], this.pts[i - 1]).normalize(); if (!k) return out;
    const d = this.trim(k), t = (s - this.at0[k] + d) / (2 * d); return out.lerp(_a.subVectors(this.pts[k + 1], this.pts[k]).normalize(), t).normalize();
  }
  /** Metres along the line at the point nearest to p. */
  nearest(p) { let best = 0, bd = Infinity; for (let i = 1; i < this.pts.length; i++) { const a = this.pts[i - 1], d = _a.subVectors(this.pts[i], a), t = Math.min(1, Math.max(0, _b.subVectors(p, a).dot(d) / d.lengthSq())), q = _b.copy(a).addScaledVector(d, t).distanceTo(p); if (q < bd) { bd = q; best = this.at0[i - 1] + t * (this.at0[i] - this.at0[i - 1]); } } return best; }
}
