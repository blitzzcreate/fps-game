// The Lift: the main magnet of a salvage ship that was never paid off. Whatever is not held by somebody is lost, and whatever is lost is its to recover. It is fought with the guns and with the ship's own coils. Contract: section 24 of docs/ARCHITECTURE.md; ground: docs/handoff/lodestar.md.
// PLACEHOLDER of the ground job: the fight is the stand-in's (src/stubs/lift.js) with a body of boxes round it (standin.js). The boss agent of part twelve writes the real one behind the same shape: enter, start(phase), active, phase, health, parts, targetParts, dying, dead, staggered, open, center, eyes, rig.at, sandbox, attack, wreck, reset, park.
// It sleeps until part twelve is there (core/parts.js): ask for models in the constructor (assets.loadModel('lift/...') only notes them), use them in init(), which runs when they have come.
import { create as fight } from '../stubs/lift.js'; import { buildStandIn } from './standin.js';
/** The game puts a boss to sleep by writing over update(), lateUpdate() and reset() and wakes it by deleting them again (core/parts.js), so these have to be methods of a class and not properties of a plain object. */
export function create(ctx) {
  const own = fight(ctx), P = ctx.convoy.get('magnethouse'); let body = null; const { update } = own; own.update = (dt) => { update(dt); body?.update(own); };
  own.init = () => { if (!ctx.headless) body ??= buildStandIn(P); }; return Object.defineProperty(Object.create(own), 'auto', { get: () => own.auto, set: (v) => (own.auto = v), enumerable: true });
}
