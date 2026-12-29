// How it gets about: eleven tons on four runners, pushed by one spiked wheel in the middle. It steers by turning on that wheel and the rest of it follows when it likes. Scripts say where it should be going; this moves it and keeps it off the banks and the kiosks.
// x, z: its middle in the frame of the pond; yaw 0 looks to -z, as everywhere.
import { clamp, damp, wrapPi } from '../core/math.js';
import { KIOSKS, PLINTH, POND } from './arena.js';

/** Half its length over the runners, half its width; how far in front of its middle the share is. */ export const HULL = [5.5, 2.35], SHARE = 6.5;
/** Metres a second on its round, in a charge; radians a second. */ export const PACE = { lap: 12, charge: 20, turn: 2.2 };
/** Its round: a figure of eight about all four kiosks, under the conveyor twice, by the two hoppers in the middle, and next time by the two outer ones. */
const ROUND = [
  [[0, 22], [-13.5, 21.6], [-18.8, 17], [-18.7, 10], [-12.4, 4.6], [-5.5, 1], [0, -3], [6, -5.6], [12.4, -6], [18.4, -10], [18.8, -17], [13.5, -21.6], [0, -22], [-13.5, -21.6], [-18.8, -17], [-18.4, -10], [-12.4, -6], [-6, -5.6], [0, -3], [5.5, 1], [12.4, 4.6], [18.7, 10], [18.8, 17], [13.5, 21.6]],
  [[0, 22], [-13.5, 21.6], [-18.8, 17], [-18.4, 9], [-16.5, 1], [-11, -4.6], [0, -5.6], [11, -6], [18.2, -10], [18.8, -17], [13.5, -21.6], [0, -22], [-13.5, -21.6], [-18.8, -17], [-18.2, -10], [-11, -6], [0, -5.6], [11, -4.6], [16.5, 1], [18.4, 9], [18.8, 17], [13.5, 21.6]],
];
/** Points every quarter of a metre along a closed curve through the given ones. */
const curve = (P) => { const out = [], n = P.length, c = (a, b, d, e, t) => 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); for (let i = 0; i < n; i++) { const [a, b, d, e] = [-1, 0, 1, 2].map((k) => P[(i + k + n) % n]), m = Math.ceil(Math.hypot(d[0] - b[0], d[1] - b[1]) / 0.25); for (let k = 0; k < m; k++) out.push([c(a[0], b[0], d[0], e[0], k / m), c(a[1], b[1], d[1], e[1], k / m)]); } return out; };
export const ROUNDS = ROUND.map(curve); const AHEAD = 4;
/** Where one can turn off on the way from one side of the kiosks to another. */ const VIA = [[0, 20.5], [0, -20.5], [18.8, 0], [-18.8, 0], [18.8, 20.5], [-18.8, 20.5], [18.8, -20.5], [-18.8, -20.5]];

export class Drive {
  constructor(arena) { this.A = arena; this.put(0, -20, Math.PI); }
  put(x, z, yaw) { Object.assign(this, { x, z, yaw, vx: 0, vz: 0, w: 0, /** 'lap' (its round), 'go' (to `to`), 'still' (runs out and stands), 'own' (a script writes x, z, yaw). */ mode: 'still', to: null, pace: 1, drag: 5, turn: null, round: 0, i: 0, stuck: 0, /** Against a bank or a plinth in this tick. */ hit: false }); this.fit(); }
  get speed() { return Math.hypot(this.vx, this.vz); }
  /** Ahead of it. */ get fx() { return -Math.sin(this.yaw); } get fz() { return -Math.cos(this.yaw); }
  /** A place on it (across, along: -z is ahead) in the frame of the pond. */ spot(lx, lz) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [this.x + lx * c + lz * s, this.z - lx * s + lz * c]; }
  /** A place in the frame of the pond as it lies from here: [across, ahead]. */ from(x, z) { const dx = x - this.x, dz = z - this.z, c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [dx * c - dz * s, -dx * s - dz * c]; }

  lap() { if (this.mode === 'lap') return; this.mode = 'lap'; this.turn = null; this._join(); }
  still(drag = 5) { this.mode = 'still'; this.drag = drag; this.turn = null; }
  /** Pick up its round where it is quickest to get to. */
  _join(skip = 0) { let best = 1e9; const R = ROUNDS[this.round]; for (let i = 0; i < R.length; i += 4) { const [x, z] = R[i], d = Math.hypot(x - this.x, z - this.z); if (d < 3 + skip || d > 26 || !this.A.clear(this.x, this.z, x, z, HULL[1])) continue; const n = R[(i + 8) % R.length], a = Math.abs(wrapPi(Math.atan2(-(n[0] - x), -(n[1] - z)) - Math.atan2(-(x - this.x), -(z - this.z)))), b = Math.abs(wrapPi(Math.atan2(-(x - this.x), -(z - this.z)) - this.yaw)), q = d + 5 * a + 4 * b; if (q < best) { best = q; this.i = i; } } }
  /** Seconds until its round takes it past a place, at its usual pace; Infinity if it does not go there next. */
  eta(x, z, near = 1.5) { if (this.mode !== 'lap') return Infinity; const R = ROUNDS[this.round]; for (let k = 0; k < 160; k++) { const p = R[(this.i + k) % R.length]; if (Math.hypot(p[0] - x, p[1] - z) < near) return (AHEAD + k * 0.25) / (PACE.lap * this.pace * 0.93); if (this.i + k >= R.length - 1) return Infinity; } return Infinity; }

  tick(dt) {
    this.hit = false; if (dt <= 0) return; if (this.mode === 'own') { this.fit(); return; } const yaw = this.yaw;
    if (this.mode === 'lap' || this.mode === 'go') {
      let tx, tz, top = PACE.lap * this.pace; if (this.mode === 'lap') { let R = ROUNDS[this.round], n = 0; while (Math.hypot(R[this.i][0] - this.x, R[this.i][1] - this.z) < AHEAD && n++ < 60) { if (++this.i >= R.length) { this.i = 0; this.round ^= 1; R = ROUNDS[this.round]; } } [tx, tz] = R[this.i]; }
      else { [tx, tz] = this.to; const d = Math.hypot(tx - this.x, tz - this.z); top = Math.min(top, 1 + d * 1.6); }
      const off = wrapPi(Math.atan2(-(tx - this.x), -(tz - this.z)) - this.yaw), turn = clamp(off * 4.5, -PACE.turn, PACE.turn); this.w = damp(this.w, turn, 12, dt); this.yaw = wrapPi(this.yaw + this.w * dt); const want = top * clamp(Math.cos(off) * 1.15, 0.08, 1), v = this.speed, s = v + clamp(want - v, -16 * dt, 9 * dt), k = v < 0.3 ? 1 : 1 - Math.exp(-6 * dt) /* it follows its nose, but not at once */; let nx = this.vx * (1 - k) + this.fx * s * k, nz = this.vz * (1 - k) + this.fz * s * k; const n = Math.hypot(nx, nz) || 1; this.vx = (nx / n) * s; this.vz = (nz / n) * s;
    } else { const k = Math.exp(-this.drag * 0.35 * dt), v = this.speed, s = Math.max(0, v * k - this.drag * dt); if (v > 1e-4) { this.vx *= s / v; this.vz *= s / v; } if (this.turn === null) { this.w = damp(this.w, 0, 5, dt); this.yaw = wrapPi(this.yaw + this.w * dt); } else { this.w = clamp(wrapPi(this.turn - this.yaw) * 5, -PACE.turn, PACE.turn); this.yaw = wrapPi(this.yaw + this.w * dt); } }
    const x = this.x, z = this.z; this.x += this.vx * dt; this.z += this.vz * dt; this.fit(); if (this.hit) { const k = 1 / dt; this.vx = clamp((this.x - x) * k, -Math.abs(this.vx), Math.abs(this.vx)); this.vz = clamp((this.z - z) * k, -Math.abs(this.vz), Math.abs(this.vz)); }
    if (this.mode !== 'still' && this.speed < 1.2 && Math.abs(wrapPi(this.yaw - yaw)) < 0.4 * dt) { if ((this.stuck += dt) > 0.8 && this.mode === 'lap') { this.stuck = 0; this._join(4); } } else this.stuck = 0;
  }
  /** Out of the banks and the plinths, by the shortest way. */
  fit() {
    for (let n = 0; n < 4; n++) {
      const s = Math.abs(Math.sin(this.yaw)), c = Math.abs(Math.cos(this.yaw)), [L, W] = HULL, ex = s * L + c * W, ez = c * L + s * W, x = clamp(this.x, ex - POND[0], POND[0] - ex), z = clamp(this.z, ez - POND[1], POND[1] - ez); if (Math.abs(x - this.x) + Math.abs(z - this.z) > 1e-5) this.hit = true; this.x = x; this.z = z; let any = false;
      for (const [kx, kz] of KIOSKS) { const dx = this.x - kx, dz = this.z - kz; let best = 1e9, nx = 0, nz = 0; for (const [ax, az, half] of [[1, 0, ex + PLINTH], [0, 1, ez + PLINTH], [this.fx, this.fz, L + PLINTH * (s + c)], [-this.fz, this.fx, W + PLINTH * (s + c)]]) { const d = dx * ax + dz * az, q = half - Math.abs(d); if (q <= 0) { best = -1; break; } if (q < best) { best = q; const e = d < 0 ? -1 : 1; nx = ax * e; nz = az * e; } } if (best > 1e-5) { this.x += nx * best; this.z += nz * best; this.hit = any = true; } } if (!any) break;
    }
  }
  /** The places to turn at between here and there, and there: each can be reached in a straight line from the one before. */
  way(x, z, w = 2.6) { const A = this.A; if (A.clear(this.x, this.z, x, z, w)) return [[x, z]]; let best = null, bd = 1e9; const reach = VIA.filter(([a, b]) => A.clear(this.x, this.z, a, b, w)); for (const p of reach.length ? reach : VIA) { const d = Math.hypot(p[0] - this.x, p[1] - this.z); if (A.clear(...p, x, z, w)) { const e = d + Math.hypot(x - p[0], z - p[1]); if (e < bd) { bd = e; best = [p, [x, z]]; } } for (const q of VIA) if (q !== p && A.clear(...p, ...q, w) && A.clear(...q, x, z, w)) { const e = d + Math.hypot(q[0] - p[0], q[1] - p[1]) + Math.hypot(x - q[0], z - q[1]) + 2; if (e < bd) { bd = e; best = [p, q, [x, z]]; } } } return best ?? [[x, z]]; }
}
