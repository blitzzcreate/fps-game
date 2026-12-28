// A line of the ropeway as a lineman sees it: where the cable is, whether it runs, what hangs on it. Everything is asked of ctx.convoyArt.ropeway; if a line has no path of its
// own (`path.at(s)`), the cable is walked from the supports the ropeway gives for it.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';

const _v = new Vector3(), _a = new Vector3();
const vec = (p) => (Array.isArray(p) ? new Vector3(p[0], p[1], p[2]) : new Vector3(p.x, p.y, p.z));

export class Rope {
  static find(sys, P, id) { const R = sys.ctx.convoyArt?.ropeway, l = R?.line?.(P.id, id) ?? R?.lines?.find?.((q) => q.id === id && (q.platform?.id ?? q.platform) === P.id) ?? P.def?.lines?.find((q) => q.id === id); return l ? new Rope(sys, P, l) : null; }
  constructor(sys, P, line) {
    this.sys = sys; this.P = P; this.line = line; this.id = line.id; this.path = typeof line.path?.at === 'function' ? line.path : null; this.pts = line.pts.map(vec); this.s = [0]; for (let i = 1; i < this.pts.length; i++) this.s.push(this.s[i - 1] + this.pts[i].distanceTo(this.pts[i - 1])); this.length = this.path?.length ?? this.s.at(-1);
    /** The stretch of it that hangs inside the walls. */ const W = P.size[0] / 2 - 1.3, L = P.size[2] / 2 - 1.3; this.s0 = this.length; this.s1 = 0; for (let s = 0; s <= this.length; s += 0.25) { this.at(s, _v); if (Math.abs(_v.x) < W && Math.abs(_v.z) < L) { this.s0 = Math.min(this.s0, s); this.s1 = Math.max(this.s1, s); } }
  }
  /** Point on the cable, in the section's frame. */
  at(s, out) { const q = clamp(s, 0, this.length); if (this.path) { const r = this.path.at(q, out); return r === out || !r ? out : out.copy(r); } let i = 1; while (i < this.pts.length - 1 && q > this.s[i]) i++; return out.lerpVectors(this.pts[i - 1], this.pts[i], clamp((q - this.s[i - 1]) / (this.s[i] - this.s[i - 1] || 1), 0, 1)); }
  /** Direction of travel there. */
  dir(s, out) { this.at(Math.min(this.length, s + 0.3), out); this.at(Math.max(0, s - 0.3), _a); out.sub(_a); return out.x * out.x + out.z * out.z > 1e-8 ? out.normalize() : out.set(0, 0, -1); /* a line without length, or straight up */ }
  /** Metres a second that the cable runs at now. */
  get v() { return this.line.v ?? (this.state === 'running' ? this.line.speed ?? 3 : 0); }
  get state() { return this.line.state ?? 'running'; }
  /** Nearest bucket on this line, seen from s: {b, ds} with ds > 0 ahead; null within `far` metres. */
  bucket(s, far = 5) { let best = null, bd = far; for (const b of this.sys.ctx.convoyArt?.ropeway?.buckets ?? []) { if ((b.line?.id ?? b.line) !== this.id || (b.platform?.id ?? b.platform) !== this.P.id || b.state === 'falling' || b.state === 'gone') continue; const d = Math.abs(b.s - s); if (d < bd) { bd = d; best = b; } } return best ? { b: best, ds: best.s - s } : null; }
}
