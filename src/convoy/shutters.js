// The end of the curfew: when the boilers let go, the shutters of the town go up like a wave, house by house. Which one when is baked into the models (tkit.py, WAVE); the
// material lifts them (townmat.js). Colliders do not change, and at every other time they are down.
import { Vector3 } from 'three'; import { townGlobals } from './townmat.js';
/** Seconds after the start at which one hears them: [section, x, y, z, when], along the way of the wave. */
const HEARD = [['square', -21, 2, 24, 2.6], ['square', 21, 2, 8, 3.4], ['halt', -8, 2, 20, 8], ['rows', 4.6, 2, 24, 10], ['rows', 11, 2, 8, 12.2], ['rows', 4.6, 2, -9, 14.8], ['rows', 11, 2, -13, 15.6], ['rows', 4.6, 2, -18, 16.3], ['rows', 9, 2, -27, 17.4]], END = 24;
export class Shutters {
  constructor(ctx) { this.ctx = ctx; this.t = -1; this.next = 0; this.held = false; const me = this; ctx.events.on('boilers:vent', () => this.open()); ctx.events.on('convoy:train', () => this.reset()); this.api = { open: () => me.open(), /** Seconds since they began to go up, or -1. */ get time() { return me.held ? END : me.t; }, /** Up at once and kept up, without the noise, for as long as this is on (supper, part seven); off: as they were. Only the town has them. */ hold: (on = true) => { me.held = !!on && me.ctx.convoy.train === 4; townGlobals.uShutters.value = me.held ? END : me.t; } }; }
  open() { if (this.t >= 0 || this.ctx.convoy.train !== 4) return; this.t = 0; this.next = 0; }
  update(dt) {
    if (this.t >= 0 && this.t < END) { this.t += dt; for (; this.next < HEARD.length && HEARD[this.next][4] <= this.t; this.next++) { const [id, x, y, z] = HEARD[this.next], P = this.ctx.convoy.get(id); this.ctx.audio?.play?.('shutter_rattle', { pos: P.toWorld(new Vector3(x, y, z)), volume: 1.4 }); } }
    townGlobals.uShutters.value = this.held ? END : this.t;
  }
  reset() { this.t = -1; this.next = 0; this.held = false; townGlobals.uShutters.value = -1; }
}
