// How it gets about: on its falls under the travelling gantry, and on the deck on four magnet feet it had never needed. Scripts say where to and how fast; this moves it, and sets its feet one after the other.
// x, z: its middle in the frame of the foredeck; keel: its face over the deck; yaw 0: its front (the stem of the steamer, the ram of the cab) to +z, which is where one comes in.
import { clamp, damp, wrapPi } from '../core/math.js';
import { MID } from './arena.js';

/** Metres a second on the gantry, on its feet. */ export const PACE = { hang: 6.5, walk: 3.4 };
/** Radius of what stops a bullet: with its coat on, without. How high it is. How near one gets to it on its feet. */ export const HULL = { coat: 3.05, pot: 2.35, high: 2.2, legs: 3.5 };
/** Where a foot stands, from the middle; how far it may be from there before it takes a step, how long a step takes, how high it goes. */ export const FOOT = { r: 3.6, slack: 1.05, time: 0.34, lift: 0.7 };
export const footAngle = (i) => Math.PI / 4 + (i * Math.PI) / 2;

export class Drive {
  constructor(keel) { this.K = keel; /** {x, z: where it stands, up: 0..1 over the deck, t, from, to, held, gone}. */ this.feet = [0, 1, 2, 3].map(() => ({ x: 0, z: 0, up: 0, t: -1, from: [0, 0], to: [0, 0], held: false, gone: false, pin: null })); this.hang(); }
  /** Asleep over the forward end of the deck. */ hang() { Object.assign(this, { x: 0, z: -14, yaw: 0, keel: this.K.up, vx: 0, vz: 0, vy: 0, w: 0, gx: 0, gz: -14, speed: 0, lift: this.K.up, rate: 4, look: 0, turn: 0.9, /** Down on its feet (and not folded). */ legs: false, /** Metres it has walked. */ gait: 0, held: false }); for (const f of this.feet) Object.assign(f, { held: false, gone: false, t: -1, up: 0, pin: null }); this.stand(); }
  /** Set down at a place, at once. */ put(x, z, keel) { Object.assign(this, { x, z, gx: x, gz: z, keel, lift: keel, vx: 0, vz: 0, vy: 0, w: 0 }); this.stand(); }
  /** Every foot under its hip. */ stand() { this.feet.forEach((f, i) => { [f.x, f.z] = this.under(i); f.t = -1; f.up = 0; }); }
  under(i, x = this.x, z = this.z) { const a = footAngle(i) + this.yaw; return [x + Math.sin(a) * FOOT.r, z + Math.cos(a) * FOOT.r]; }
  to(x, z, speed = PACE.hang) { this.gx = x; this.gz = z; this.speed = speed; } still() { this.gx = this.x; this.gz = this.z; }
  raise(keel, rate = 4) { this.lift = keel; this.rate = rate; }
  get left() { return Math.hypot(this.gx - this.x, this.gz - this.z); }
  tick(dt) {
    if (dt <= 0) return; const stop = this.held ? 0 : 1, dx = this.gx - this.x, dz = this.gz - this.z, d = Math.hypot(dx, dz), v = Math.min(this.speed, d * 2.2) * stop, k = d > 1e-3 ? v / d : 0, soft = this.legs ? 5 : 3.2; this.vx = damp(this.vx, dx * k, this.held ? 14 : soft, dt); this.vz = damp(this.vz, dz * k, this.held ? 14 : soft, dt); this.x += this.vx * dt; this.z += this.vz * dt;
    this.w = damp(this.w, clamp(wrapPi(this.look - this.yaw) * 1.6, -this.turn, this.turn) * stop, 4, dt); this.yaw = wrapPi(this.yaw + this.w * dt); this.vy = damp(this.vy, clamp((this.lift - this.keel) * 3, -this.rate, this.rate), 8, dt); this.keel = Math.max(0, this.keel + this.vy * dt); if (this.legs) this._walk(dt); else this.stand();
  }
  _walk(dt) {
    const F = this.feet; this.gait += Math.hypot(this.vx, this.vz) * dt; for (const f of F) if (f.t >= 0) { f.t += dt / FOOT.time; const u = Math.min(1, f.t), e = u * u * (3 - 2 * u); f.x = f.from[0] + (f.to[0] - f.from[0]) * e; f.z = f.from[1] + (f.to[1] - f.from[1]) * e; f.up = Math.sin(u * Math.PI); if (u >= 1) { f.t = -1; f.up = 0; this.down = f; } }
    const off = F.map((f, i) => { if (f.held || f.gone || f.t >= 0) return 0; const [x, z] = f.pin ?? this.under(i, this.x + this.vx * 0.3, this.z + this.vz * 0.3); return Math.hypot(x - f.x, z - f.z); }), far = Math.max(...off), i = off.indexOf(far), slack = F[i].pin ? 0.12 : Math.hypot(this.vx, this.vz) < 0.3 ? 0.35 : FOOT.slack;
    if (far > slack && (far > 1.9 || !F.some((f, k) => f.t >= 0 && f.t < 0.6 && k !== i))) { const f = F[i]; f.from = [f.x, f.z]; f.to = f.pin ?? this.under(i, this.x + this.vx * 0.5, this.z + this.vz * 0.5); f.t = 0; }
  }
}
