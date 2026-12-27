// Phase 1, "All roads": the shutters are closed. Dispatch runs wagons through the arena and drops containers from the yard crane.
// Each shutter hangs on a relay cabinet behind the buffer of a spur: send a wagon into it, or shoot its vents just after its road has carried a wagon.
import { Vector3 } from 'three';
import { clamp, ease, lerp } from '../core/math.js';
import { tween } from '../boss/script.js';
import { FLOOR, VIOLET } from './arena.js';
import { CRANE, GRAB, HOIST_UP } from './rig.js';
import { BOX } from './hazards.js';

const _v = new Vector3(), _w = new Vector3();
/** Height of the container's underside above the floor when the grab's joint is at rest. */ const HANG = GRAB - 2.15 - FLOOR;
/** z of the straight part of each road. */ export const ROAD_Z = { g: 22, h: 2, j: -14 };

export function* phase1(b) {
  b.setPhase(1); b.targetParts = b.relaysLeft(); yield 1.6; const jobs = [b.script.run(allRoads(b)), b.script.run(pointsmen(b))]; try { yield () => b.relaysLeft().length === 0; } finally { for (const j of jobs) j.stop(); }
}
function* allRoads(b) {
  // One departure at a time, with the crane at work in between: time to set the road again, because it has put all of them back.
  yield* container(b, { count: 2 }); yield b.gap(1.4); for (let i = 0; ; i++) { const lost = 3 - b.relaysLeft().length; yield* wagons(b, { count: lost > 0 ? 2 : 1 }); yield b.gap(2); yield* container(b, { count: 2 }); yield b.gap(1.4); yield* arcs(b, { count: 2 + lost + b.temper }); yield b.gap(1.4); yield* container(b); yield b.gap(1.4); }
}
function* pointsmen(b) { yield b.gap(11); for (let i = 0; ; i++) { if (b.count('pointsman') < (b.ctx.difficulty.tempo > 1 ? 2 : 1)) b.call('pointsman', { away: true }); const n = b.relaysLeft().length; /* another one when a relay has gone, or after a while */ let t = 0; while (t < b.gap(20) && b.relaysLeft().length === n) t += yield; yield b.gap(4); yield () => b.count('pointsman') === 0; } }

/** Roads to use, one next to the player first. In phase 1 the first one always leads to a relay that still stands, and a second one does not if that can be helped: one relay for each departure; one that has breathed and was left alone waits its turn. */
export function pickRoads(b, n) { const l = b.arena.player(), up = (r) => +b.relays['ghj'.indexOf(r) + 1].alive, free = ['g', 'h', 'j'].filter((r) => !b.busy(r)); return free.map((r) => [r, Math.abs(ROAD_Z[r] - l.z) / 26 + b.ctx.rng.range(0, 1.3) + (b.phase === 1 ? b.relays['ghj'.indexOf(r) + 1].missed * 3 : 0)]).sort((a, c) => a[1] - c[1]).map((e) => e[0]).sort((a, c) => (b.phase === 1 ? up(c) - up(a) : 0)).filter((r, i, l) => b.phase !== 1 || i === 0 || !up(r) || !up(l[0])).slice(0, n); }
/** Orders wagons on one road or more. The wagons announce themselves (lamps, bell, marked road); this only nods at the road. */
export function* wagons(b, { count = 1, roads = null, kind = null, cargo = null, tight = 0.55 } = {}) {
  const list = roads ?? pickRoads(b, count); if (!list.length) { yield* arcs(b, { count: 2 }); return; } const T = b.windup(1.7); b.tell('wagons', 'telegraph', T, b.arena.world(0, 1, ROAD_Z[list[0]]), { roads: list }); b.signal(true); b.anger(0.6);
  try { for (const r of list) { b.send(r, { kind: kind ?? b.ctx.rng.pick(['box', 'hopper', 'flat', 'box']), speed: 9 + b.temper, warn: T, cargo }); yield tight; } yield Math.max(0.1, T - tight * list.length); b.tell('wagons', 'start', 2, b.arena.world(0, 1, ROAD_Z[list[0]]), { roads: list }); yield 1.2; } finally { b.signal(false); b.anger(0); b.tell('wagons', 'end', 0, null, { roads: list }); }
}

/** Out of the crane's reach: round the feet of the tower and beyond the end of the runway. */ export const beyond = (A) => { const l = A.player(); return l.z < CRANE.z0 - 2.6 || l.z > CRANE.z1 + 3 || Math.abs(l.x) > CRANE.x + 3.2; };

/** The crane runs over the player and lets a container go. Leave the circle; the container stays as cover. */
export function* container(b, { count = 1, x, z } = {}) {
  const { rig, arena: A } = b, RAD = 2.6; if (z === undefined && beyond(A)) { yield* arcs(b, { count: count + 1 }); return; } let mark = null, e = null;
  try {
    for (let i = 0; i < count; i++) {
      // Another one out of the rack in the bridge.
      rig.grab.rate = 9; rig.grab.goal = HOIST_UP; yield () => rig.grab.d < HOIST_UP + 0.05; e = b.boxes.take(); rig.claws.target = 0; let X = 0, Z = 0;
      const pick = () => { const l = A.player(), v = b.ctx.player.body.vel, f = A.free(clamp(x ?? l.x + v.x * 0.25, -CRANE.x, CRANE.x), clamp(z ?? l.z + v.z * 0.25, CRANE.z0, CRANE.z1), BOX.x, BOX.z); X = clamp(f.x, -CRANE.x, CRANE.x); Z = clamp(f.z, CRANE.z0, CRANE.z1); }, carry = () => { const p = rig.here('grab', _v); b.boxes.hold(e, p.x, p.y - FLOOR - 2.15, p.z, -rig.swing.z, rig.swing.x); }; pick(); carry(); yield 0.25; rig.grab.goal = 0;
      for (let t = 0; t < 6 && (Math.abs(rig.crane.x - Z) > 5 || rig.grab.d < -0.6); ) { t += yield; pick(); rig.drive({ z: Z, x: X, max: 12, acc: 13 }); carry(); }
      const T = b.windup(i ? 1.3 : 1.6); pick(); mark = A.circle(X, Z, RAD, T + 0.55); b.tell('container', 'telegraph', T + 0.55, A.world(X, 1, Z)); b.anger(1);
      for (let t = 0; t < T; ) { t += yield; if (t < T - 0.4) { pick(); mark.set({ pos: A.world(X, 0, Z) }); } rig.drive({ z: Z, x: X, max: 14, acc: 16 }); carry(); }
      // Let go: it falls to the middle of the circle.
      const p = e.node.position.clone(), rx = e.node.rotation.x; rig.claws.target = 1; b.tell('container', 'start', 0.55, A.world(X, 1, Z)); yield* tween(0.55, (k) => b.boxes.hold(e, lerp(p.x, X, Math.min(1, k * 1.6)), (p.y - FLOOR) * (1 - k), lerp(p.z, Z, Math.min(1, k * 1.6)), rx * (1 - k)), ease.inQuad); A.drop(mark); mark = null; land(b, e, X, Z, RAD); e = null; b.tell('container', 'end', 0, A.world(X, 0.3, Z)); b.anger(0); yield b.gap(0.4);
    }
  } finally { A.drop(mark); if (e) b.boxes.free(e); if (rig.grab.goal < 0) rig.grab.goal = 0; b.anger(0); }
}
export function land(b, e, x, z, R, amount = 32) {
  const { ctx, arena: A } = b, l = A.player().clone(), d = Math.hypot(l.x - x, l.z - z), at = A.world(x, 0.1, z); b.boxes.land(e, x, z); b.fx('container_drop_dust', { pos: at, scale: 1, platform: A.G }); ctx.cameraRig.shake(0.45, { pos: at, radius: 28 });
  if (A.inside() && d < R && l.y - FLOOR < 1.8) A.strike(amount * (1 - 0.35 * (d / R)), { dir: _w.set(l.x - x, 0.2, l.z - z), push: new Vector3(l.x - x, 0, l.z - z).normalize().multiplyScalar(6).setY(4), weapon: 'dispatch_container' });
  A.clearOf(x, z, BOX.x, BOX.z, 1.15); b.crush((t) => Math.abs(t.x - x) < 2 && Math.abs(t.z - z) < 1.6, 160, 'dispatch_container');
}
export { HANG };

/** Arcs jump from the overhead wire onto marked circles, one after another. Keep moving. */
export function* arcs(b, { count = 3, x, z } = {}) {
  const { arena: A } = b, R = 2.1, live = new Set(); b.violet(1); b.anger(0.8);
  const one = function* (T) {
    const l = A.player(); let X = 0, Z = 0; const pick = () => { X = clamp(x ?? l.x, -19, 19); Z = clamp(z ?? l.z, -37, 37); }; pick(); let mark = A.circle(X, Z, R, T, { color: VIOLET });
    try {
      b.tell('arcs', 'telegraph', T, A.world(X, 0, Z)); for (let t = 0; t < T; ) { t += yield; if (t < T - 0.55) { A.player(); pick(); mark.set({ pos: A.world(X, 0, Z) }); } } A.drop(mark); mark = null; const at = A.world(X, 0.05, Z), from = b.source(X, Z); b.fx('wire_arc', { from, to: at.clone(), life: 0.4, scale: 1.4 }); b.fx('arc_strike', { pos: at, radius: R, platform: A.G }); b.tell('arcs', 'start', 0.3, at); b.ctx.cameraRig.shake(0.22, { pos: at, radius: 16 });
      const q = A.player(); if (A.inside() && Math.hypot(q.x - X, q.z - Z) < R + 0.15 && q.y - FLOOR < 2.4) A.strike(18, { dir: _w.set(0, 1, 0), weapon: 'dispatch_arc', type: 'shock', point: at }); b.crush((e) => Math.hypot(e.x - X, e.z - Z) < R, 70, 'dispatch_arc');
    } finally { A.drop(mark); }
  };
  try { for (let i = 0; i < count; i++) { live.add(b.script.run(one(b.windup(i ? 1.2 : 1.45)))); yield 0.7; } yield () => [...live].every((j) => j.done); } finally { for (const j of live) j.stop(); b.violet(0); b.anger(0); b.tell('arcs', 'end'); }
}
