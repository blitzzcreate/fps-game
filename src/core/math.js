import { Vector3, Quaternion, Matrix4 } from 'three';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const clamp01 = (v) => clamp(v, 0, 1);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, v) => clamp01((v - a) / (b - a));
export const remap = (v, a, b, c, d) => lerp(c, d, invLerp(a, b, v));
export const smoothstep = (a, b, v) => { const t = invLerp(a, b, v); return t * t * (3 - 2 * t); };
/** Frame-rate independent exponential approach. lambda is roughly "how many times per second". */
export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
export const dampV = (v, target, lambda, dt) => v.lerp(target, 1 - Math.exp(-lambda * dt));
export const dampAngle = (a, b, lambda, dt) => a + wrapPi(b - a) * (1 - Math.exp(-lambda * dt));
export const wrapPi = (a) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
export const approach = (v, target, step) => (v < target ? Math.min(v + step, target) : Math.max(v - step, target));
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t, outQuad: (t) => t * (2 - t), inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
  inCubic: (t) => t * t * t, outCubic: (t) => 1 - (1 - t) ** 3, inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outQuart: (t) => 1 - (1 - t) ** 4, outExpo: (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t)), inExpo: (t) => (t <= 0 ? 0 : 2 ** (10 * t - 10)),
  outBack: (t) => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
  outElastic: (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * (TAU / 3)) + 1),
};

/** Small, fast, seedable RNG (mulberry32). */
export class RNG {
  constructor(seed = 1) { this.s = seed >>> 0; }
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a, b) { return a + (b - a) * this.next(); }
  int(a, b) { return Math.floor(this.range(a, b + 1)); }
  sign() { return this.next() < 0.5 ? -1 : 1; }
  chance(p) { return this.next() < p; }
  pick(arr) { return arr[Math.floor(this.next() * arr.length)]; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  /** Uniform point in unit sphere. */
  inSphere(out = new Vector3()) { do { out.set(this.range(-1, 1), this.range(-1, 1), this.range(-1, 1)); } while (out.lengthSq() > 1); return out; }
}

/** Damped spring for a scalar. Semi-implicit; stable for dt up to ~1/30 with stiffness below ~600. */
export class Spring {
  constructor(stiffness = 120, damping = 14, value = 0) { this.k = stiffness; this.c = damping; this.x = value; this.v = 0; this.target = value; }
  update(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 120))); const h = dt / n; for (let i = 0; i < n; i++) { this.v += ((this.target - this.x) * this.k - this.v * this.c) * h; this.x += this.v * h; } return this.x; }
  kick(v) { this.v += v; }
  reset(x = 0) { this.x = x; this.v = 0; this.target = x; }
}

/** Damped spring for a Vector3. */
export class SpringV {
  constructor(stiffness = 120, damping = 14) { this.k = stiffness; this.c = damping; this.x = new Vector3(); this.v = new Vector3(); this.target = new Vector3(); this._a = new Vector3(); }
  update(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 120))); const h = dt / n; for (let i = 0; i < n; i++) { this._a.subVectors(this.target, this.x).multiplyScalar(this.k).addScaledVector(this.v, -this.c); this.v.addScaledVector(this._a, h); this.x.addScaledVector(this.v, h); } return this.x; }
  kick(x, y, z) { this.v.x += x; this.v.y += y; this.v.z += z; }
  reset() { this.x.set(0, 0, 0); this.v.set(0, 0, 0); this.target.set(0, 0, 0); }
}

/** Smooth 1D value noise in [-1,1], good for sway and shake. */
export function noise1(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10);
  const h = (n) => { let t = Math.imul((n + seed * 7919) ^ 0x27d4eb2d, 0x85ebca6b); t ^= t >>> 13; t = Math.imul(t, 0xc2b2ae35); t ^= t >>> 16; return ((t >>> 0) / 4294967295) * 2 - 1; };
  return lerp(h(i), h(i + 1), u);
}

export const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
/** Yaw (rotation about +Y) that makes -Z point along dir. */
export const yawOf = (dir) => Math.atan2(-dir.x, -dir.z);
export { Vector3, Quaternion, Matrix4 };
