// Shared bits for the campaign scripts.
import { D, OD } from '../../world/layout.js';
export { D, OD };
/** Facing (radians) for units that have not noticed anything yet. */
export const DOWN = { ahead: 0, left: Math.PI / 2, right: -Math.PI / 2, back: Math.PI };
/** Beside the right edge of a 14 m wide car with this much air between the edges. */
export const beside = (gap, side = 1, half = 7) => side * (half + gap + 2.6);
/** The two rear cars are long gone. */
export const rearLost = (m) => { m.stage.hide('tail', 'refinery'); };
