// Lightning as light (part ten): ctx.render.flash(power, from). For a frame or two the sun lamp of the scene is lent to the cloud: hard white light from its side, with the shadows the sun's own map draws for it. No light is added, so nothing recompiles.
// The picture as a whole opens by less than half a stop; it is never filled with white. The strike itself, its bolt and its thunder are the environment's.
//   - Two strokes, 0.3 s in all. A call while one is under way only makes it stronger, and the next may start a second after it: two strokes a second at most, whatever the storm does.
//   - Time passes in update(), but only once a frame has shown it: however slow the picture, no flash is lost. One that nobody has drawn is dropped after half a second.
import { Vector3 } from 'three'; import { clamp01 } from '../core/math.js';

/** Of the sun: how much of it is left while the flash is up, how much light it throws on level ground against what the sun does (a low sun hardly any, so the flash must not simply be a multiple of the lamp), how bright it is at least; its colour; stops the picture opens; seconds. */
export const FLASH = { left: 0.35, over: 1.3, least: 3, color: [0.86, 0.93, 1.0], stops: 0.25, seconds: 0.32, /** Below this the shadows are the sun's again. */ turn: 0.22, /** Seconds until the next one may start. */ gap: 1.0 };
/** From where, when nobody says: the cloud stands over the works, ahead and a little to the left. */ const HOME = new Vector3(-0.38, 0.72, -0.58).normalize();
/** Strength over time: a stroke, a gap, a second stroke that dies away. */
export const stroke = (t) => (t < 0 || t >= FLASH.seconds ? 0 : t < 0.045 ? 1 : t < 0.085 ? 0.25 : 0.80 * (1 - (t - 0.085) / (FLASH.seconds - 0.085)) ** 1.6);

const _u = new Vector3();
export class Flash {
  constructor() { this.t = 9; this.idle = 0; this.power = 0; this.shown = false; this.strike = { at: null, t: 9 }; /** Towards the light. */ this.dir = HOME.clone(); this._k = { pos: new Vector3(), r: 1, g: 1, b: 1, i: 0 }; this.lent = false; this.was = false; }
  /** 0..1.3, what is to be drawn now. */ get now() { return this.power * stroke(this.t); }
  /** from: a direction towards the cloud (x, z count), or a bearing in radians as environment.lightning() returns it, or nothing: then the last strike, if it was just now. */
  start(power = 1, from = null, eye = null) {
    power = Math.min(1.3, Math.max(0, power)); if (!(power > 0)) return; if (this.t < FLASH.gap) { this.power = Math.max(this.power, power); return; } this.power = power; this.t = 0; this.idle = 0; this.shown = false;
    let x = HOME.x, z = HOME.z; if (typeof from === 'number') { x = Math.sin(from); z = Math.cos(from); } else if (from) { x = from.x; z = from.z; } else if (this.strike.at && this.strike.t < 0.5 && eye) { x = this.strike.at.x - eye.x; z = this.strike.at.z - eye.z; }
    const l = Math.hypot(x, z); if (l < 1e-3) this.dir.copy(HOME); else this.dir.set((x / l) * 0.69, HOME.y, (z / l) * 0.69).normalize();
  }
  /** The environment's `lightning` event. */ struck(pos) { this.strike.at = pos; this.strike.t = 0; }
  update(dt) { this.strike.t += dt; if (this.t > 1) return; if (this.shown) this.t += dt; else if ((this.idle += dt) > 0.5) this.t = 9; }
  /** Before a frame: lends out the sun lamp and returns how strong the flash is, 0 for none. */
  lend(sun) {
    const f = this.now; this.shown = true; const S = sun.shadow; if (f <= 0) { if (this.was) { this.was = false; S.last = null; } return 0; } const k = this._k; k.pos.copy(sun.position); k.i = sun.intensity; k.r = sun.color.r; k.g = sun.color.g; k.b = sun.color.b; this.lent = true;
    const turned = f > FLASH.turn, [r, g, b] = FLASH.color, rest = k.i * (1 - (1 - FLASH.left) * clamp01(f)), up = Math.max(0, _u.copy(k.pos).sub(sun.target.position).normalize().y), add = f * Math.max((FLASH.over * k.i * up) / this.dir.y, FLASH.least), sum = rest + add; sun.color.setRGB((k.r * rest + r * add) / sum, (k.g * rest + g * add) / sum, (k.b * rest + b * add) / sum); sun.intensity = sum;
    if (turned) { sun.position.copy(sun.target.position).addScaledVector(this.dir, 100); sun.updateMatrixWorld(); } if (turned || this.was) S.last = null; /* the wide tile as well: it stands still for a frame or two otherwise */ this.was = turned; this.turned = turned; return f;
  }
  /** After the frame. */
  giveBack(sun) { if (!this.lent) return; this.lent = false; const k = this._k; sun.position.copy(k.pos); sun.intensity = k.i; sun.color.setRGB(k.r, k.g, k.b); sun.updateMatrixWorld(); }
  reset() { this.t = 9; this.power = 0; this.strike.t = 9; this.strike.at = null; }
}
