// Phase 3, "Final account": the core hangs bare under the trolley. It charges the length of the car, stops overheated with the shutters open, calls stokers, and starts again.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';
import { drop, guns } from './phase1.js';
import { REACH } from './rig.js';

const _v = new Vector3(), _w = new Vector3();
/** Core in the air: radius of its cage. */ export const CORE_R = 0.98;

export function* phase3(b, fresh) {
  const { rig } = b; b.setPhase(3); b.hold(); b.targetParts = []; rig.cradle.goal = 0; rig.coreDrop.goal = 1; b.glow.coreT = 0.8; b.sound('auditor_servo', { node: rig.loc.core_c, volume: 1 }); yield fresh ? 1.4 : 1.8;
  for (let round = 0; ; round++) { const n = Math.min(2, 1 + round); for (let i = 0; i < n; i++) { yield* charge(b); if (i < n - 1) yield b.gap(0.5); } yield* overheat(b); if (b.coreLeft <= 0) return; yield* rest(b, round); }
}

/** The charge: from one end of the car to the other. The legs take the edges, the core a lane in the middle: stand between, or slide under the core. */
export function* charge(b, { x } = {}) {
  const { ctx, rig, arena: A } = b; let marks = [], hit = false; b.hold(); rig.coreDrop.goal = 1;
  try {
    if (Math.abs(rig.z) < REACH - 1.5) { const e = A.player().z > 0 ? -1 : 1; for (let t = 0; t < 9 && Math.abs(rig.z - e * REACH) > 0.4; ) { rig.drive(e * REACH, { max: 7.5, acc: 6 }); t += yield; } }
    const s = -Math.sign(rig.z), E = s * REACH, T = b.windup(1.6), pick = () => clamp(x ?? A.player().x, -3.3, 3.3); let X = pick(); rig.trolley.max = 6; const z0 = rig.z; marks = [A.strip(X, z0, X, E + s * 3, 2.7, T + 2.5), A.strip(-7.1, z0, -7.1, E + s * 3, 1.7, T + 2.5), A.strip(7.1, z0, 7.1, E + s * 3, 1.7, T + 2.5)];
    b.tell('charge', 'telegraph', T, A.world(X, 1.4, rig.z + s * 3)); b.lamps(1.8); b.glow.coreT = 1.5;
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.55) { X = pick(); marks[0].set({ from: A.world(X, 0, z0), to: A.world(X, 0, E + s * 3) }); } rig.trolley.goal = X; rig.slip = s * 9 * Math.min(1, t); if (ctx.rng.next() < 0.3) b.fx('sparks', { pos: rig.at('truck_' + ctx.rng.pick(['fl', 'fr', 'bl', 'br']), _v).setY(_v.y - 0.45), dir: new Vector3(0, 0.4, -s), scale: 1.4 }); }
    rig.slip = 0; b.tell('charge', 'start', Math.abs(E - rig.z) / 13, rig.at('core_c', _v)); rig.drive(E, { max: 14.5, acc: 13 }); b.charging = true; b.legHit = false;
    for (let t = 0; t < 9 && (Math.abs(rig.z - E) > 0.2 || t < 0.3); ) {
      t += yield; rig.at('core_c', _v); if (!hit && Math.abs(rig.v) > 2 && A.gapSphere(_v, CORE_R) < 0) { const l = A.player(); hit = A.strike(34, { dir: _w.set(0, 0, s), push: new Vector3((l.x >= rig.trolley.x ? 1 : -1) * 5, 5, s * 5), weapon: 'auditor_charge' }); }
      if (Math.abs(rig.v) > 5) b.crush((e) => Math.abs(e.z - rig.z) < 1.3 && Math.abs(e.x - rig.trolley.x) < 1.4 && e.h > 1.05, 400, 'auditor_charge');
    }
    ctx.cameraRig.shake(0.35, { pos: rig.at('center', _v), radius: 40 }); rig.jolt({ pitch: s * 0.35, heave: -0.4 }); b.tell('charge', 'end');
  } finally { for (const m of marks) A.drop(m); b.charging = false; rig.slip = 0; rig.trolley.max = 3; b.glow.coreT = 0.8; b.release(); }
}

/** Out of breath: the shutters fold up and the core lies open. Ends early once a third of it has been shot away. */
export function* overheat(b) {
  const { rig } = b, W = 8 / Math.sqrt(b.ctx.difficulty.tempo), steam = [b.loop('steam_jet', { node: rig.loc.core_c, scale: 1.4 }), b.loop('smoke_column', { node: rig.loc.core_c, scale: 0.7 })]; b.hold(); b.pierced = false; b.floor = Math.ceil(b.coreLeft * 3 - 1e-6) - 1;
  try {
    rig.drive(rig.z, { max: 1 }); rig.shut.target = 1; b.glow.coreT = 2.2; b.stagger(true); b.targetParts = ['core']; b.tell('overheat', 'start', W, rig.at('core_c', _v)); b.open = true; const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('core_c').clone(), n = 3 - Math.round(b.coreLeft * 3); b.open = false; b.ctx.game.hitstop?.(90); b.ctx.game.slowmo?.(0.35, 0.45); b.glow.core = 4; b.boom(at, 'medium', 5); b.fx('spark_shower', { pos: at, scale: 2 }); rig.jolt({ roll: n % 2 ? 0.4 : -0.4, heave: -1 }); if (b.coreLeft > 0) { b.part(`core_${n}`, at); b.supply(true); yield 1.6; } }
  } finally { b.open = false; b.targetParts = []; rig.shut.target = 0; b.glow.coreT = 0.8; for (const h of steam) b.end(h); b.stagger(false); b.tell('overheat', 'end'); b.release(); }
}

/** Between charges it leaves the work to stokers and its guns. */
function* rest(b, round) {
  const { rig } = b;
  const n = 1; for (let i = b.count('stoker') + b.count('drudge'); i < n; i++) b.call('stoker', { marker: ['cast_2', 'cast_7', 'cast_4', 'cast_5'][(round + i) % 4], away: true }) ?? b.call('drudge', { marker: 'cast_2', away: true });
  rig.coreDrop.goal = 0.3; b.pace = true; yield b.gap(1); yield* guns(b, { lanes: 2 }); yield b.gap(0.8); yield* drop(b, { count: round > 0 ? 2 : 1 }); yield b.gap(0.8); b.pace = false;
}
