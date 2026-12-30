// How it gets about: in the air on its four chains, which are paid out and drawn in up in the tower, and on the floor on its eight arches, like a spider that has never had to hurry. Scripts say where to and how fast; this moves it.
// x, z: its middle in the frame of the crossing; keel: its feet over the floor; yaw 0: arch_1 to +z, which is where one comes in.
import { clamp, damp, wrapPi } from '../core/math.js';
import { MID } from './arena.js';

/** Metres a second on its chains, on its feet. */ export const PACE = { hang: 6, walk: 2.9 };
/** Radius of what one bumps into; height of the band, of the frame once the skirts have gone. */ export const HULL = { r: 6.1, band: 3.2, frame: 2.4 };

export class Drive {
  constructor(keel) { this.K = keel; this.hang(); }
  /** Up in the tower, where everybody took it for the ornament. */ hang() { Object.assign(this, { x: MID[0], z: MID[1], yaw: 0, keel: this.K.top, vx: 0, vz: 0, vy: 0, w: 0, gx: MID[0], gz: MID[1], speed: 0, lift: this.K.top, rate: 4, /** Radians a second while it whirls; where it looks otherwise. */ spin: 0, look: 0, /** Metres it has walked. */ gait: 0, fall: false }); }
  /** Set down at a place, at once. */ put(x, z, keel) { Object.assign(this, { x, z, gx: x, gz: z, keel, lift: keel, vx: 0, vz: 0, vy: 0, w: 0, spin: 0, fall: false }); }
  to(x, z, speed = PACE.hang) { this.gx = x; this.gz = z; this.speed = speed; } still() { this.gx = this.x; this.gz = this.z; }
  /** Up or down to a height, so many metres a second at most. */ raise(keel, rate = 4) { this.lift = keel; this.rate = rate; this.fall = false; }
  /** The winches let go: it is on the floor after `seconds`. */ drop(seconds) { this.fall = { from: this.keel, t: 0, T: seconds }; this.lift = 0; }
  get left() { return Math.hypot(this.gx - this.x, this.gz - this.z); } get down() { return this.keel < 0.05; }
  /** A place on it (its own frame, turned with it) in the frame of the crossing. */ spot(lx, lz) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw); return [this.x + lx * c + lz * s, this.z - lx * s + lz * c]; }
  tick(dt) {
    if (dt <= 0) return; const dx = this.gx - this.x, dz = this.gz - this.z, d = Math.hypot(dx, dz), v = Math.min(this.speed, d * 2.2), k = d > 1e-3 ? v / d : 0; this.vx = damp(this.vx, dx * k, 3.2, dt); this.vz = damp(this.vz, dz * k, 3.2, dt); this.x += this.vx * dt; this.z += this.vz * dt; if (this.keel < 0.6) this.gait += Math.hypot(this.vx, this.vz) * dt + Math.abs(this.w) * dt * 3;
    this.w = this.spin ? damp(this.w, this.spin, 4, dt) : damp(this.w, clamp(wrapPi(this.look - this.yaw) * 1.4, -0.7, 0.7), 3, dt); this.yaw = wrapPi(this.yaw + this.w * dt);
    if (this.fall) { const f = this.fall; f.t += dt; const u = Math.min(1, f.t / f.T); this.keel = f.from * (1 - u * u); this.vy = 0; if (u >= 1) { this.keel = 0; this.fall = false; } return; }
    this.vy = damp(this.vy, clamp((this.lift - this.keel) * 3, -this.rate, this.rate), 8, dt); this.keel = Math.max(0, this.keel + this.vy * dt); if (this.lift <= 0 && this.keel < 0.03) this.keel = this.vy = 0;
  }
}
