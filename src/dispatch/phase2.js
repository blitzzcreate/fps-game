// Phase 2, "Overhead line": the wire comes alive. A span sweeps the arena, high (slide) or low (jump), arcs strike, the grab snatches at people, box wagons bring robots.
// The four feeders on the masts have to go: their armour opens for 4 s after they have fired a span, and for good once a wagon has brought their wire down.
import { Vector3 } from 'three';
import { clamp, ease, lerp } from '../core/math.js';
import { tween } from '../boss/script.js';
import { FLOOR, VIOLET } from './arena.js';
import { CRANE, GRAB } from './rig.js';
import { arcs, beyond, land, wagons } from './phase1.js';

const _v = new Vector3(), _w = new Vector3();
/** Heights of the wire above the floor: slide under the one, jump over the other. */ /** Seconds a feeder stays open after its span has come to rest. */ const OPEN = 4;
export const WIRE = { high: 1.3, low: 0.4 };

export function* phase2(b, fresh) {
  const { rig } = b; b.setPhase(2); b.targetParts = []; b.signal(true); if (!fresh) { b.stagger(true); yield 2; b.stagger(false); } b.boxes.crushAll(); b.violet(1); for (const s of b.spans) s.on = true; b.lampsUp(1.8); yield 1.6; for (const s of b.spans) s.on = false; b.violet(0); b.signal(false); b.targetParts = b.feedersLeft();
  const jobs = [b.script.run(overheadLine(b)), b.script.run(helpers(b))]; try { yield () => b.feedersLeft().length === 0; } finally { for (const j of jobs) j.stop(); } yield* craneDies(b, rig);
}
function* overheadLine(b) {
  const list = [() => wire(b, { low: false }), () => wagons(b), () => wire(b, { low: true }), () => arcs(b), () => wire(b, { low: false }), () => cargo(b), () => wire(b, { low: true }), () => grab(b)];
  for (let i = 0; ; i++) { yield* list[i % list.length](); if (b.temper > 0 && i % 2) yield* arcs(b, { count: 1 + b.temper }); yield b.gap(1.1); }
}
function* helpers(b) { yield b.gap(20); for (;;) { if (b.count('pointsman') < 1) b.call('pointsman', { away: true }); yield b.gap(26); } }

/** Box wagons that stop on their road and let robots out. */
function* cargo(b) { yield* wagons(b, { count: 1, kind: 'box', cargo: b.count() < 2 ? ['drudge', 'drudge'] : null }); }

/** Round the feet of the tower, where no span reaches: the feeder discharges through arcs instead, and lies open afterwards just the same. */
function* earth(b) { const k = b.nextFeeder(); try { if (k) b.glow.feedT[k] = 1.3; yield* arcs(b, { count: 3 }); if (k) b.openFeeder(k, OPEN + 1); } finally { if (k) b.glow.feedT[k] = b.feeders[k].alive ? 0.12 : 0; } }

/** A span of the overhead wire comes down at the far end and sweeps the arena lengthwise. The feeder that drives it lies open for a while afterwards. */
export function* wire(b, { low = false, from = null } = {}) {
  const { arena: A, rig } = b, l = A.player(); if (l.z < -21) { yield* earth(b); return; }
  const S = from === 'front' || (from === null && l.z > 6) ? b.spans[1] : b.spans[0], dir = S === b.spans[1] ? 1 : -1, end = dir > 0 ? 36.4 : -22.4, H = low ? WIRE.low : WIRE.high, V = 8.4 + b.temper * 0.5, T = b.windup(2), k = b.nextFeeder(), x = { low, feeder: k }; let mark = null, hum = null, hit = false, bare = false; const arcsOn = [];
  try {
    rig.grab.goal = 0; b.violet(1); b.anger(1); S.z = S.home; S.on = true; S.goal = H; const at = () => A.world(0, H, S.z); b.tell('wire', 'telegraph', T, at(), x); if (k) b.glow.feedT[k] = 1.3; hum = b.hum('dispatch_wire_loop', { pos: at(), volume: 0.6 });
    // The mark on the floor runs ahead of the wire.
    const lane = () => ({ from: A.world(-19.4, 0, S.z + dir * 2.2), to: A.world(19.4, 0, S.z + dir * 2.2) }), q = lane(); mark = A.strip(-19.4, S.z + dir * 2.2, 19.4, S.z + dir * 2.2, 2.2, T + 12, { color: VIOLET }); mark.set({ ...q, progress: 0.1 });
    for (const s of [-1, 1]) arcsOn.push(b.loop('wire_arc', { from: b.feedPoint(k, s), to: A.world(s * 17.5, 8.8, S.z), scale: 0.7 })); const ends = () => { [-1, 1].forEach((s, i) => { const p = A.world(s * 17.5, 8.8, S.z, _v); arcsOn[i].set?.({ from: b.source(s * 17.5, S.z - dir * 6), to: p.clone() }); }); }; ends();
    for (let t = 0; t < T; ) { t += yield; mark.set({ progress: Math.min(1, t / T) }); }
    const D = Math.abs(end - S.z) / V; b.tell('wire', 'start', D, at(), x); let spark = 0;
    const bareIt = () => { if (bare || !k) return; bare = true; b.openFeeder(k, OPEN + Math.abs(end - S.z) / V); }; /* as soon as the wire is past the player: whoever got by it can turn and shoot */
    while (dir * (end - S.z) > 0) {
      const dt = yield, z0 = S.z; S.z += dir * V * dt; mark.set(lane()); ends(); hum.set?.({ pos: at(), volume: 1 });
      if (dir * (S.z - A.player().z) > 0.8) bareIt(); if (!hit && A.inside() && S.touches(z0)) hit = A.strike(24, { dir: _w.set(0, 0, dir), weapon: 'dispatch_wire', type: 'shock', push: new Vector3(0, 3, dir * 3) });
      b.crush((e) => Math.abs(e.z - S.z) < 0.7 && (low || e.h > 1.3), 60, 'dispatch_wire'); if ((spark -= dt) < 0) { spark = 0.09; const X = b.ctx.rng.range(-19, 19); b.fx('wire_arc', { from: A.world(X, Math.abs(X) > 17 ? H : S.heightAt(X), S.z), to: A.world(X + b.ctx.rng.range(-0.8, 0.8), 0.02, S.z + b.ctx.rng.range(-0.8, 0.8)), life: 0.12, scale: 0.6 }); }
    }
    b.tell('wire', 'end', 0, at(), x); S.on = false; S.goal = 8.8; bareIt(); yield 0.4;
  } finally { A.drop(mark); b.end(hum); for (const a of arcsOn) b.end(a); b.violet(0); b.anger(0); if (S.on) b.tell('wire', 'end', 0, null, x); S.on = false; S.goal = 8.8; if (k) b.glow.feedT[k] = b.feeders[k].alive ? 0.12 : 0; }
}

/** The grab comes down with its claws open and the crane runs it along a marked lane. Slide under it or leave the lane; whoever stands there is picked up, shaken and dropped. */
export function* grab(b, { x } = {}) {
  const { rig, arena: A, ctx } = b; if (beyond(A)) { yield* arcs(b, { count: 3 }); return; } let mark = null, held = false; const LOW = GRAB - FLOOR - 3.45 /* tips of the claws 1.35 m above the floor */;
  try {
    let l = A.player(), s = Math.sign(rig.crane.x - l.z) || 1; if (l.z + s * 11 > CRANE.z1) s = -1; else if (l.z + s * 11 < CRANE.z0) s = 1; rig.grab.rate = 7; rig.grab.goal = 0; const ready = () => { const d = (rig.crane.x - A.player().z) * s; return d > 9 && d < 24; };
    for (let t = 0; t < 5 && !ready(); ) { t += yield; l = A.player(); rig.drive({ z: l.z + s * 13, x: x ?? l.x, max: 13, acc: 14 }); }
    const T = b.windup(1.6), pick = () => clamp(x ?? A.player().x, -CRANE.x, CRANE.x), end = () => clamp(A.player().z - s * 8, CRANE.z0, CRANE.z1); let X = pick(), E = end(); const z0 = rig.crane.x; rig.drive({ z: z0, x: X, max: 9, acc: 12 }); rig.claws.target = 1; rig.grab.goal = LOW; b.anger(1); const lane = () => ({ from: A.world(X, 0, rig.crane.x), to: A.world(X, 0, E) }); mark = A.strip(X, z0, X, E, 3.8, T + 1); b.tell('grab', 'telegraph', T, A.world(X, 1.4, A.player().z));
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.5) { X = pick(); E = end(); mark.set(lane()); } rig.drive({ z: z0, x: X, max: 9, acc: 14 }); }
    b.tell('grab', 'start', Math.abs(E - z0) / 9, rig.at('grab_tip', _v)); rig.drive({ z: E, x: X, max: 10, acc: 15 }); const g = rig.get('grab');
    for (let t = 0; t < 6 && (Math.abs(rig.crane.x - E) > 0.3 || t < 0.3); ) {
      t += yield; if (!held && Math.abs(rig.crane.v) > 1.5 && A.gapBox(g.matrixWorld, 0, -1.35, 0, 1.55, 0.55, 0.95) < 0) { if (A.strike(16, { dir: _w.set(0, 0, Math.sign(rig.crane.v)), weapon: 'dispatch_grab' })) { held = true; break; } }
      if (Math.abs(rig.crane.v) > 3) b.crush((q) => Math.abs(q.x - rig.trolley.x) < 1.9 && Math.abs(q.z - rig.crane.x) < 1.2 && q.h > 1.2, 90, 'dispatch_grab');
    }
    A.drop(mark); mark = null; if (held) yield* snatch(b, g); b.tell('grab', 'end', 0, rig.at('grab_tip', _v)); yield 0.3;
  } finally { A.drop(mark); rig.claws.target = 0; rig.grab.goal = 0; b.anger(0); }
}
/** Up in the claws for a second, then let go. A dash tears free. */
function* snatch(b, g) {
  const { rig, arena: A, ctx } = b, p = ctx.player, k = { t: 0 }; rig.claws.target = 0.25; rig.drive({ z: rig.crane.x, x: rig.trolley.x, max: 3, acc: 14 }); rig.grab.rate = 4; rig.grab.goal = rig.grab.d - 2.6; b.sound('dispatch_grab', { node: g, volume: 1 }); const from = p.body.pos.clone();
  while (k.t < 1.15 && p.alive && !p.dashing && !p.mounted && ctx.game.state === 'playing') { k.t += yield; rig.at('grab_tip', _v); _v.y -= 0.35; from.lerp(_v, Math.min(1, k.t * 5)); p.body.pos.copy(from); p.body.vel.set(0, 0, 0); p.body.grounded = false; p.body.platform = null; }
  rig.claws.target = 1; if (p.alive && k.t >= 1.15) { A.strike(8, { dir: new Vector3(0, -1, 0), weapon: 'dispatch_grab' }); } const l = A.player(), f = A.free(clamp(l.x, -18, 18), clamp(l.z, -36, 36), 0.4, 0.4); A.G.toWorld(_v.set(f.x, l.y, f.z), p.body.pos); yield 0.5;
}

/** All four feeders gone: the crane has no current. Its load drops, one end of the bridge jumps the rail, and there it hangs. */
function* craneDies(b, rig) {
  const { arena: A, ctx } = b; let mark = null, e = null; b.targetParts = []; b.stagger(true); rig.claws.target = 0; rig.grab.goal = -0.4;
  try {
    const l = A.player(), f = A.free(clamp(rig.trolley.x, -11, 11), clamp(rig.crane.x, -12, 26), 1.5, 1), x = clamp(f.x, -12, 12), z = clamp(f.z, -14, 28), T = 1.9; e = b.boxes.take(); rig.drive({ z, x, max: 6, acc: 6 }); mark = A.circle(x, z, 3, T + 0.6); b.tell('load', 'telegraph', T + 0.6, A.world(x, 1, z)); b.sound('metal_groan', { node: rig.loc.trolley_c, volume: 1 });
    const carry = () => { const p = rig.here('grab', _v); b.boxes.hold(e, p.x, p.y - FLOOR - 2.15, p.z, -rig.swing.z, rig.swing.x + Math.sin(rig.t * 21) * 0.02); }; for (let t = 0; t < T; ) { t += yield; carry(); if (ctx.rng.next() < 0.25) b.fx('sparks', { pos: rig.at('trolley_c', _v), scale: 1.6 }); }
    const p = e.node.position.clone(); rig.claws.target = 1; b.tell('load', 'start', 0.6, A.world(x, 1, z)); b.boom(rig.at('trolley_c', _v), 'medium', 5); yield* tween(0.6, (k) => b.boxes.hold(e, lerp(p.x, x, k), (p.y - FLOOR) * (1 - k), lerp(p.z, z, k), 0.3 * k * (1 - k)), ease.inQuad); A.drop(mark); mark = null; land(b, e, x, z, 3, 34); e = null; b.boom(A.world(x, 0.5, z), 'medium', 5); b.tell('load', 'end', 0, A.world(x, 0.3, z)); void l;
    b.craneOut(); b.part('crane', rig.at('trolley_c', _v)); yield 1.6;
  } finally { A.drop(mark); if (e) b.boxes.free(e); b.stagger(false); }
}
