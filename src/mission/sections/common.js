// Shared bits for the campaign scripts.
import { D, OD, YD } from '../../world/layout.js';
export { D, OD, YD };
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

// ── Part three ──
/** The four sections of the yard, in the order they are walked. */
export const YARD = ['throat', 'sorting', 'depot', 'tower'];
/** Nothing rolls and nothing is live until a script says so. */
export const quietYard = (m) => { for (const id of YARD) { m.wagons(id, false); m.live(id, false); } m._try(() => m.ctx.convoyArt.wagons?.clear?.(), 'wagons'); };
/** Fresh start somewhere in the yard: it stands still, it is morning, and the Matins waits outside the right wall. */
export const onYard = (m) => { m.ctx.convoy.setTrain(3); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.biome('yard', 0); m.weather('morning', 0); quietYard(m); m.matins('show', true); };
/** Shut a gate once the player is well through it, so that a fight stays in the section it belongs to. */
export const shutBehind = (m, from, door, to, z) => m.go(function* () { yield m.past(to, z); m.door(from, door, false, 1.4); }, 'gate behind');
/** Objective: throw a set of points. The marker sits on the lever; the plate can be shot as well. */
export const aimPoints = (m, text, platform, id, state = 1) => { const p = m.ctx.convoy.get(platform).def.points.find((x) => x.id === id); m.aim(text, [platform, p.lever], { kind: 'use', label: 'Points', use: () => m._try(() => m.ctx.convoyArt.points?.set?.(platform, id, state, 'player'), 'points') }); };
/** Condition: a set of points lies this way. */
export const lies = (m, platform, id, state = 1) => () => m.ctx.convoyArt.points?.state?.(platform, id) === state;
/** Condition: a wagon sent by the script has left the yard, crashed or been cleared away (true at once if there was none). */
export const rolled = (w) => () => !w || w.state === 'crashed' || w.state === 'gone';
/** The crew of the first lesson: at work on the spur with their backs to the player, there from the start (nobody drops in later). */
export const spurCrew = (m) => { if (!m.spawns.left('ta')) m.wave('ta', 'throat', [['drudge', 'thr_4', { ry: DOWN.ahead, doze: true }], ['drudge', 'thr_5', { ry: DOWN.ahead, doze: true }], ['drudge', 'thr_heavy', { ry: DOWN.ahead, doze: true, min: 1 }]]); };
