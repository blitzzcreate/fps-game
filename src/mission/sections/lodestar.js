// Shared bits for the scripts of part twelve, the Lodestar: a fresh start in any section of the ship, both kinds of plate, a way that wants a coil (or the rungs beside it), and the way from one section into the next.
// SKELETON of the ground job: it holds together and can be played from end to end; the mission agent of part twelve writes the crews, the lines, the lessons and the guides.
// Two rules hold everywhere. The marker sits on a plate only as a help: every way can be gone without it. And nothing here waits for a piece of scrap or for a coil that is spent: both come back by themselves.
import { Vector3 } from 'three';
import { LD } from '../../world/layout.js';
import { at, crewIn, goThrough, here, keep, lost, supplies } from './cut.js'; import { shutUp, spread } from './icework.js';
export { at, crewIn, goThrough, here, keep, LD, lost, shutUp, spread, supplies };
/** The four sections, in the order one goes through them. */ export const SHIP12 = ['afterdeck', 'wreckhold', 'cabletier', 'magnethouse'];
/** Floor of the hold and of the cable tank, and the gantry deck. */ export const HOLD = LD - 7, TOP = LD + 15;
/** How far the compass lies by now, 1..0. It is a dial and no countdown: it is seen from the gantry on. */
export const DEV = { afterdeck: 1, afterdeck_mid: 0.96, wreckhold: 0.92, wreckhold_mid: 0.88, wreckhold_big: 0.84, cabletier: 0.78, cabletier_mid: 0.74, cabletier_big: 0.7, gantry: 0.66, lift: 0.6, lift_2: 0.45, lift_3: 0.3, letgo: 0.12 };

/** Fresh start somewhere on the ship: every coil off, everything loose where it lay, the three gates shut. */
export const onShip = (m, id) => {
  const A = m.ctx.convoyArt; m.ctx.convoy.setTrain(12); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.weather('seamorning', 0); m.grade('lodestar', 0); m._try(() => { A.coils?.clear?.(); A.scrap?.clear?.(); }, 'coils'); for (const s of SHIP12.slice(0, 3)) m.door(s, 'gate', false, 0); m.shipOn(true); m.deviation(DEV[id], 0); m.ctx.convoy.skiff?.hide?.();
};
/** A beat has been reached on foot. */ export const further = (m, id, seconds = 20) => m.deviation(DEV[id], seconds);
/** A kit beside the checkpoint for whoever starts a fight again. */ export const aid = (m, how, hall, ...at_) => { if (how.respawn || m.spawns.level > 0) supplies(m, hall, [['health', ...at_]]); };

const _w = new Vector3();
/** The plate of a coil to shoot at from here: in sight first, then the nearest: {name, pos, seen}. kind: 'coil' (round) or 'cut' (square). */
export const plateOf = (m, hall, kind, id) => { const P = m.ctx.convoy.get(hall), d = P.def.coils.find((c) => c.id === id), l = m.local(hall).clone(), eye = m.ctx.player.eyePos; let best = null, bs = Infinity; for (const name of kind === 'cut' ? d.cuts : d.panels) { const k = P.marker(name), x = -Math.sin(k.ry), z = -Math.cos(k.ry), far = k.pos.distanceTo(l), seen = (l.x - k.pos.x) * x + (l.z - k.pos.z) * z > 0.3 && far < 36 && m.ctx.physics.clearLine(eye, P.toWorld(_w.set(k.pos.x + x * 0.1, k.pos.y, k.pos.z + z * 0.1), _w)), s = far + (seen ? 0 : 40); if (s < bs) { bs = s; best = { name, pos: k.pos, seen }; } } return best; };
/** Would its round plate answer now? */ export const ripe = (m, hall, id) => { const c = m.coil(hall, id); return !!c && c.state === 'off' && !c.locked; };
/** Objective: a plate. `goal.coil` or `goal.cut` says which. */ export const aimPlate = (m, hall, kind, id, text) => m.aim(text, [hall, plateOf(m, hall, kind, id).pos.toArray()], { kind: 'mark', label: kind === 'cut' ? 'Cut-out' : 'Coil', [kind]: id });
/** Objective: up or along plating. While its coil is off the marker sits on the round plate, while it is on at `foot`, and once the player is on it at `to`. `over()` ends it, however they got there. */
export function* walk(m, hall, id, { shoot, go, foot, to, over }) { const on = () => !!m.ctx.player.plate, what = () => (on() ? 'up' : m.coil(hall, id)?.state === 'on' ? 'foot' : ripe(m, hall, id) ? 'plate' : 'wait'); const guide = m.go(function* () { for (;;) { const w = what(); if (w === 'plate') aimPlate(m, hall, 'coil', id, shoot); else m.aim(go, [hall, w === 'up' ? to : foot]); m.goal.walk = { coil: id, foot, to }; /* for the test bots */ const end = m.now + 2.5; yield () => what() !== w || m.now > end; yield 0.1; } }, 'plating guide'); try { yield over; } finally { guide.cancel(); } }
