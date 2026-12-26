// The end of the Auditor: it seizes, the lamps go out one by one, the bridge sags, the trolley tears loose and drops. About ten seconds. The wreck stays.
import { Vector3 } from 'three';
import { clamp, ease, lerp } from '../core/math.js';
import { tween } from '../boss/script.js';
import { DECK } from './arena.js';

const _v = new Vector3();
/** Where the trolley comes to lie, given where it hung: never blocking the whole width. */ const rest = (x) => clamp(x, -1.6, 1.6);
export function* death(b) {
  const { ctx, rig, arena: A } = b, at = rig.at('core_c').clone(); b.hold(); b.stagger(true); rig.drive(rig.z, { max: 0.5 }); rig.shut.target = 1; b.glow.coreT = 3; ctx.game.slowmo?.(0.3, 0.6); ctx.cameraRig.shake(0.8, { pos: at, radius: 80 });
  const blast = (name, kind, off = [0, 0, 0], scale = 1) => { const p = rig.at(name).add(_v.set(...off)); b.boom(p, kind); b.fx('spark_shower', { pos: p, scale: 1.8 * scale }); b.fx('debris_metal', { pos: p, scale: 1.8 * scale }); ctx.cameraRig.shake(0.35, { pos: p, radius: 60 }); return p.clone(); };
  try {
    // It tries to pull away once more, wheels screaming, and seizes.
    blast('core_c', 'large'); rig.slip = 12; rig.jolt({ roll: 0.6, pitch: 0.3, heave: -1.4 }); const run = b.script.run((function* () { for (;;) { yield 0.07; for (const k of ['fl', 'fr', 'bl', 'br']) if (rig.slip > 1 && ctx.rng.next() < 0.5) b.fx('sparks', { pos: rig.at('truck_' + k, _v).setY(_v.y - 0.45), dir: new Vector3(0, 0.5, -1), scale: 1.8 }); } })()); yield 1.1; b.glow.dead = 0.25; blast('muzzle_l', 'medium'); rig.guns.l.target = () => rig.at('pod_l', new Vector3()).add(new Vector3(0, -9, 1)); yield 0.7; rig.slip = 0; run.stop(); b.sound('metal_groan', { node: rig.loc.center, volume: 1 });
    // Legs burn, the bridge gives way in the middle.
    b.burn('leg_l', [-7.3, 2.6, 0.6], 1.3); blast('vent_fl', 'small'); b.glow.dead = 0.45; yield 0.7; b.burn('leg_r', [7.3, 3.2, -0.8], 1.5); blast('vent_br', 'medium'); rig.sag.target = 0.45; rig.jolt({ roll: -0.4, heave: -1 }); b.lose('hoist'); yield 0.9; blast('muzzle_r', 'medium'); b.glow.dead = 0.65; rig.trolley.max = 1.6; rig.trolley.goal = rest(rig.trolley.x); yield 1.1;
    // The trolley tears loose.
    const x = rest(rig.trolley.x), z = rig.z, mark = A.circle(x, z, 3, 1.6); rig.sag.target = 0.75; b.sound('metal_groan', { node: rig.loc.core_c, volume: 1, rate: 0.7 }); yield 1.2; const o = rig.detach('trolley', b.deck), y = o.position.y, x0 = o.position.x; b.glow.dead = 0.82; blast('center', 'medium', [0, 1, 0]);
    yield* tween(0.55, (k) => { o.position.y = lerp(y, DECK + LIE.y, k); o.position.x = lerp(x0, x, k); o.rotation.set(0.12 * k, LIE.ry * k, LIE.rz * k); rig.coreDrop.k = lerp(rig.coreDrop.k, 0, k); }, ease.inQuad); A.drop(mark); const p = A.world(x, 0.8, z), l = A.player(), d = Math.hypot(l.x - x, l.z - z); if (A.onDeck() && d < 2.8) A.strike(26, { dir: new Vector3(l.x - x, 0.3, l.z - z), push: new Vector3(l.x - x, 0, l.z - z).normalize().multiplyScalar(9).setY(4), weapon: 'auditor_drop' }); lie(b, x, z); b.boom(p, 'large', 9); b.fx('molten_splash', { pos: p, scale: 3, platform: A.G }); ctx.cameraRig.shake(1, { pos: p, radius: 80 }); ctx.convoy.jolt('casthouse', { heave: -1.2, roll: 0.03 }); b.part('trolley', p); rig.sag.target = 1; b.glow.coreT = 0.5; b.sound('auditor_drop', { pos: p, volume: 1 }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < 2.6, 400, 'auditor_drop');
    // The last lamps.
    yield 1.4; blast('eyes', 'small'); b.glow.dead = 0.94; b.burn('bridge', [2.5, 7.4, 0.8], 1.6); yield 1.1; b.glow.dead = 1.1; b.glow.eyeT = 0; b.glow.coreT = 0.12; yield 1.0;
  } finally { b.stagger(false); }
}
/** How the fallen trolley lies: height of its origin, turn, lean. */ const LIE = { y: 0.62, ry: 0.35, rz: 0.13 };
function lie(b, x, z) { const c = b.wreckCol; c.center.set(x, DECK + 0.95, z); c.refresh(); c.enabled = true; b.arena.G.refreshBounds(); b.arena.clearOf(x, z, c.half.x, c.half.z, 1.8); }
/** The same end state at once, for starting the game after the fight. */
export function wrecked(b, x = 1.4) {
  const { rig } = b; rig.trolley.x = rig.trolley.goal = x; for (const s of ['l', 'r']) rig.guns[s].pitch = -1.2; rig.sag.reset(1); b.lose('hoist', true); rig.update(1 / 60); const o = rig.detach('trolley', b.deck); o.position.set(x, DECK + LIE.y, rig.z); o.rotation.set(0.12, LIE.ry, LIE.rz); lie(b, x, rig.z); Object.assign(b.glow, { dead: 1.1, eye: 0, eyeT: 0, on: 0, core: 0.12, coreT: 0.12 }); b.burn('leg_r', [7.3, 3.2, -0.8], 0.8);
}
