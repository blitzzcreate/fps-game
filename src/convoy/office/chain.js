// The sums of a hoistway: the endless chain of a paternoster, the way a car goes from stop to stop, and where the counterweight hangs. Nothing in here depends on the size of a step.
import { Vector3 } from 'three'; import { LIFT } from '../../world/layout.js';

/** The endless chain of a paternoster: at(s) is the floor of the car s metres from where it starts up, in the hall's frame. Up at x, over the top, down at x + 2, back under the floor. */
export class Chain {
  constructor(d) { this.d = d; this.lo = d.y0 - LIFT.paterOver; this.h = d.y1 + LIFT.paterOver - this.lo; this.w = LIFT.paterAcross; this.length = 2 * (this.h + this.w); this.count = Math.round(this.length / LIFT.paterSpacing); }
  _s(s) { return ((s % this.length) + this.length) % this.length; }
  at(s, out = new Vector3()) { const { h, w, lo, d } = this; s = this._s(s); if (s < h) return out.set(d.x, lo + s, d.z); if ((s -= h) < w) return out.set(d.x + s, lo + h, d.z); if ((s -= w) < h) return out.set(d.x + w, lo + h - s, d.z); return out.set(d.x + w - (s - h), lo, d.z); }
  /** 1 going up, -1 going down, 0 on the way across. */ dir(s) { s = this._s(s); return s < this.h ? 1 : s < this.h + this.w ? 0 : s < 2 * this.h + this.w ? -1 : 0; }
}
/** Height of a weight's top for a height of its car. */
export const weightY = (d, y) => d.weightTop - (y - d.y0);

/** m/s^2 of a car that starts or stops. */ export const ACC = 6;
/** Seconds a car takes for L metres at v m/s, starting and stopping gently. */
export const legTime = (L, v) => (L >= (v * v) / ACC ? L / v + v / ACC : 2 * Math.sqrt(L / ACC));
/** Metres covered t seconds after leaving. */
export function legAt(L, v, t) { const T = legTime(L, v), ta = Math.min(v / ACC, T / 2); if (t <= 0) return 0; if (t >= T) return L; if (t < ta) return (ACC * t * t) / 2; if (t > T - ta) return L - (ACC * (T - t) ** 2) / 2; return ACC * ta * (t - ta / 2); }
/** Speed at that moment, m/s. */
export function legSpeed(L, v, t) { const T = legTime(L, v), ta = Math.min(v / ACC, T / 2); return t <= 0 || t >= T ? 0 : ACC * Math.min(ta, t, T - t); }
