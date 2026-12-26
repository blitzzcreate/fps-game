// Shared bits for the campaign scripts.
import { D, OD } from '../../world/layout.js';
export { D, OD };
/** Facing (radians) for units that have not noticed anything yet. */
export const DOWN = { ahead: 0, left: Math.PI / 2, right: -Math.PI / 2, back: Math.PI };
/** Beside the right edge of a 14 m wide car with this much air between the edges. */
export const beside = (gap, side = 1, half = 7) => side * (half + gap + 2.6);
/** The two rear cars are long gone. */
export const rearLost = (m) => { m.stage.hide('tail', 'refinery'); };
export const GUNS = ['kestrel', 'anvil', 'longbow'];

// ── Part two ──
/** How far apart the two lines are, centre to centre. The Vesper runs on the right of the Meridian. The dead power line on the salt stands at 87 to 97 m. */
export const LINES_APART = 72;
/** The Meridian as it is in part two, seen from the Vesper: without the cars that were cut loose. */
export const meridianBeside = (m, x = -LINES_APART, z = 0) => m.stage.showGhost(1, x, z, { except: ['tail', 'refinery'] });
/** Fresh start somewhere on the Vesper. */
export const onVesper = (m) => { m.ctx.convoy.setTrain(2); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.biome('char', 0); m.weather('night', 0); quietLadles(m); m.presses('foundry', false); };
/** The ladles run by themselves whenever the Vesper comes on stage. The script decides when. */
export const quietLadles = (m) => { m.ladles('slagcar', false); m.ladles('foundry', false); };
