// Small rotation toolbox for procedural posing. Everything works in the robot's root space unless noted.
import { Vector3, Quaternion } from 'three';
import { clamp } from '../core/math.js';

const _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _v = new Vector3(), _p = new Vector3(), _q = new Quaternion();

/** Quaternion of an orthonormal basis given by its three column vectors. */
export function fromBasis(x, y, z, out) {
  const a = x.x, b = y.y, c = z.z, t = a + b + c; if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); return out.set((y.z - z.y) * s, (z.x - x.z) * s, (x.y - y.x) * s, 0.25 / s); }
  if (a > b && a > c) { const s = 2 * Math.sqrt(1 + a - b - c); return out.set(0.25 * s, (y.x + x.y) / s, (z.x + x.z) / s, (y.z - z.y) / s); }
  if (b > c) { const s = 2 * Math.sqrt(1 + b - a - c); return out.set((y.x + x.y) / s, 0.25 * s, (z.y + y.z) / s, (z.x - x.z) / s); }
  const s = 2 * Math.sqrt(1 + c - a - b); return out.set((z.x + x.z) / s, (z.y + y.z) / s, 0.25 * s, (x.y - y.x) / s);
}
/** Frame with +Y along dir and +Z leaning towards pole. */
export function frame(dir, pole, out) {
  _y.copy(dir).normalize(); _z.copy(pole).addScaledVector(_y, -pole.dot(_y));
  if (_z.lengthSq() < 1e-8) { if (Math.abs(_y.x) < 0.9) _z.set(1, 0, 0).addScaledVector(_y, -_y.x); else _z.set(0, 0, 1).addScaledVector(_y, -_y.z); }
  _z.normalize(); _x.crossVectors(_y, _z); return fromBasis(_x, _y, _z, out);
}
/** Rotation that turns -Z to dir, keeping +Y as close to up as possible. */
export function look(dir, up, out) { _z.copy(dir).negate().normalize(); _x.crossVectors(up, _z); if (_x.lengthSq() < 1e-8) _x.set(1, 0, 0); _x.normalize(); _y.crossVectors(_z, _x); return fromBasis(_x, _y, _z, out); }
/** Pitch (x, up positive), yaw (y, left positive), roll (z, left positive), applied YXZ like three's Euler. */
export function pyr(p, y, r, out) { const a = Math.cos(p / 2), b = Math.cos(y / 2), c = Math.cos(r / 2), d = Math.sin(p / 2), e = Math.sin(y / 2), f = Math.sin(r / 2); return out.set(d * b * c + a * e * f, a * e * c - d * b * f, a * b * f - d * e * c, a * b * c + d * e * f); }

/** A rigid part whose rest direction (joint to next joint) and bend side are known; aim() gives its rotation for a new direction. */
export class Bone {
  constructor(dir, pole) { this.len = dir.length(); this.inv = frame(dir, pole, new Quaternion()).invert(); }
  aim(dir, pole, out) { return frame(dir, pole, out).multiply(this.inv); }
}
/** Elbow or knee position for a two-bone chain from a to t, bending towards pole. t is pulled in if it is out of reach. Returns the reach ratio. */
export function twoBone(a, t, pole, l1, l2, mid) {
  _v.subVectors(t, a); let d = _v.length(); const max = (l1 + l2) * 0.998, min = Math.abs(l1 - l2) * 1.02 + 0.01, ratio = d / max; if (d < 1e-5) { _v.set(0, -1, 0); d = 1e-5; } else _v.multiplyScalar(1 / d);
  const c = clamp(d, min, max); if (c !== d) t.copy(a).addScaledVector(_v, c); _p.copy(pole).addScaledVector(_v, -pole.dot(_v)); if (_p.lengthSq() < 1e-8) _p.set(0, 0, -1).addScaledVector(_v, _v.z); _p.normalize();
  const x = (l1 * l1 - l2 * l2 + c * c) / (2 * c), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); mid.copy(a).addScaledVector(_v, x).addScaledVector(_p, h); return ratio;
}
/** out = parentInverse * world: turn a root-space rotation into a local one. */
export const toLocal = (parentQ, worldQ, out) => out.copy(_q.copy(parentQ).conjugate()).multiply(worldQ);
/** Keyframes [[t, value], ...] with smooth interpolation. */
export function keys(t, k) { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]), s = u * u * (3 - 2 * u); return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * s; } return k[k.length - 1][1]; }
