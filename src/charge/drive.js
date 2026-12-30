// How it gets about: it hangs on a bogie on the rail of the ring gantry and goes round the beds, long side along the rail, its face outwards. Scripts say how fast and how high; this moves it.
// x, z: its middle in the frame of the beds; yaw 0: as it stands down in the middle, its face to +z; keel: its underside over the floor.
import { clamp, damp, wrapPi } from '../core/math.js';

/** Metres a second on its round, while it deals with something, when it comes in. */ export const PACE = { round: 7, slow: 3 };
/** Half its length, half its width, its height. */ export const HULL = [10, 2.2, 6.5];
const N = 480;

export class Drive {
  constructor(def) {
    this.def = def; const { rx, rz } = def.ring, P = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2; return [Math.sin(a) * rx, Math.cos(a) * rz, Math.atan2(Math.sin(a) * rz, Math.cos(a) * rx)]; }); this.path = P; this.at = [0];
    for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; this.at.push(this.at[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } /** Metres round. */ this.length = this.at[N]; this.hang();
  }
  /** Back where it has hung for sixty years: over the front pan, before the battery house. */ hang() { Object.assign(this, { s: this.length / 2, v: 0, pace: 1, /** 'round', 'still' (runs out and hangs), 'own' (a script writes x, z, yaw, keel). */ mode: 'still', keel: this.def.keel.up, lift: this.def.keel.up, rate: 3, vy: 0, w: 0 }); this._put(); }
  stand() { Object.assign(this, { mode: 'own', x: 0, z: 0, yaw: 0, keel: this.def.keel.down, lift: this.def.keel.down, v: 0, vy: 0, w: 0 }); }
  /** Where it is s metres along the rail: [x, z, yaw]. */
  along(s, out = []) { s = ((s % this.length) + this.length) % this.length; let i = Math.min(N - 1, Math.floor((s / this.length) * N)); while (this.at[i + 1] < s) i++; while (this.at[i] > s) i--; const a = this.path[i], b = this.path[(i + 1) % N], k = (s - this.at[i]) / (this.at[i + 1] - this.at[i]); out[0] = a[0] + (b[0] - a[0]) * k; out[1] = a[1] + (b[1] - a[1]) * k; out[2] = wrapPi(a[2] + wrapPi(b[2] - a[2]) * k); return out; }
  _put() { const [x, z, yaw] = this.along(this.s, _a); this.x = x; this.z = z; this.yaw = yaw; }
  round(pace = 1) { this.mode = 'round'; this.pace = pace; } still() { this.mode = 'still'; }
  /** Up or down to a height, so many metres a second at most. */ raise(keel, rate = 3) { this.lift = keel; this.rate = rate; }
  /** A place on it in the frame of the beds. */ spot(lx, lz, x = this.x, z = this.z, yaw = this.yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); return [x + lx * c + lz * s, z - lx * s + lz * c]; }
  /** A place in the beds as it lies from here: [along, across (+: its face)]. */ from(x, z) { const dx = x - this.x, dz = z - this.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [dx * c - dz * s, dx * s + dz * c]; }
  tick(dt) {
    if (dt <= 0) return; if (this.mode !== 'own') { const yaw = this.yaw; this.v = damp(this.v, this.mode === 'round' ? PACE.round * this.pace : 0, this.mode === 'round' ? 1.6 : 2.6, dt); if (this.v < 0.02 && this.mode === 'still') this.v = 0; this.s = (this.s + this.v * dt) % this.length; this._put(); this.w = wrapPi(this.yaw - yaw) / dt; }
    const to = clamp((this.lift - this.keel) * 3.2, -this.rate, this.rate); this.vy = damp(this.vy, to, 9, dt); this.keel = Math.max(this.def.keel.down, this.keel + this.vy * dt);
  }
}
const _a = [];
