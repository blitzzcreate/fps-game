// The hazards and works of Number One Pit (train 6): the roof and its props, the belts and breakers, the lighting mains, the cage, the bell, the tremors. Contract: section 18 of docs/ARCHITECTURE.md, docs/handoff/roof.md; src/stubs/pit.js is the plain stand-in with the same shape.
// Nothing is drawn here: src/convoy/pitart.js looks at what this does.
import { Vector3 } from 'three'; import { HallDoor } from '../office/doors.js'; import { Belts } from './belts.js'; import { Cage } from './cage.js'; import { Lights } from './lights.js'; import { Place } from './place.js'; import { Roof } from './roof.js';
const RING = 3; /* s until the one stroke has rung out */

/** The doors between the districts: iron, shut to begin with, and like those of Head Office they rise off their own floor into the wall above. */
export class PitDoor extends HallDoor { constructor(ctx, platform, collider) { super(ctx, platform, collider); this.moveSound = 'gate_move'; } }

export class Pit {
  constructor(ctx) {
    const C = ctx.convoy, place = (this.place = new Place(ctx)); this.ctx = ctx; this._roof = new Roof(ctx, place); this._belts = new Belts(ctx, place); this._lights = new Lights(ctx, place); this._cage = new Cage(ctx, place); this.quake = { k: 0, t: 0, seconds: 1 };
    const bell = { pulled: false, /** One stroke, once a run. Returns the seconds until it has rung out. */ pull() { if (bell.pulled) return 0; bell.pulled = true; place.emit('bell:pull', { pos: C.get('face').markerWorld('signal', new Vector3()), seconds: RING }); return RING; } };
    const subside = (strength = 0.5, seconds = 2) => { const s = Math.max(0.1, seconds); this.quake = { k: strength, t: s, seconds: s }; place.emit('subside', { strength, seconds }); };
    /** What convoyArt offers of it. */ this.api = { props: this._roof.api, belts: this._belts.api, lights: this._lights.api, cage: this._cage.api, bell, subside };
    // Everything solid, every belt and the cage move here: inside the core's own step, before the player does.
    C.onTick((dt) => { if (!place.on || !(dt > 0)) return; place.refresh(); this._roof.step(dt); this._belts.step(dt); this._cage.step(dt); }); ctx.events.on('convoy:train', () => this.reset()); place.staff(place.on);
  }
  update(dt) { if (!(dt > 0)) return; this._lights.update(dt); const q = this.quake; if (q.t > 0) { q.t -= dt; this.ctx.cameraRig?.setRumble(q.k * Math.max(0, Math.min(1, (q.t / q.seconds) * 2))); } }
  reset() { this._roof.clear(); this._belts.reset(); this._lights.reset(); this._cage.hide(); this.api.bell.pulled = false; this.quake.t = 0; this.place.staff(this.place.on); }
}
