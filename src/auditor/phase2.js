// Phase 2, "Write-off": two trucks gone, it can only crawl. The crucible comes down and pours, a curtain of flame sweeps the car, menders mend the trucks.
// The two rams that tip the crucible have to go: armoured, except against the coil rifle or while it pours.
import { Vector3 } from 'three';
import { clamp, clamp01, ease, lerp } from '../core/math.js';
import { tween } from '../boss/script.js';
import { DECK } from './arena.js';
import { REACH } from './rig.js';
import { guns } from './phase1.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3();
const TIP = 1.25, BURN_Z = 3.4; /** Metres per second at which the slag runs along the deck. */ const FLOW = 13;

export function* phase2(b, fresh) {
  const { rig } = b; b.setPhase(2); b.pace = false; b.targetParts = []; rig.drive(rig.z, { max: 1 }); if (!fresh) { b.stagger(true); yield 2.2; b.stagger(false); } b.pace = true; rig.cradle.goal = 1; b.glow.pool = 1.1; b.sound('auditor_servo', { node: rig.loc.melt, volume: 1 }); b.openRams(); yield fresh ? 1.4 : 2;
  const jobs = [b.script.run(writeOff(b)), b.script.run(menders(b))]; try { yield () => !b.rams.l.alive && !b.rams.r.alive; } finally { for (const j of jobs) j.stop(); } yield* fall(b);
}
function* writeOff(b) {
  const far = () => Math.abs(b.arena.player().z) > 32.5, list = [() => pour(b), () => curtain(b), () => pour(b), () => guns(b, { lanes: 2 }), () => pour(b), () => curtain(b), () => pour(b), () => guns(b)];
  for (let i = 0; ; i++) { yield* (far() ? guns(b, { lanes: 2 }) : list[i % list.length]()); if (b.temper > 0 && i % 2 === 0) { yield b.gap(0.5); yield* pour(b); } yield b.gap(1.7 - 0.35 * b.mended()); }
}

/** The crucible tips and slag runs down a marked lane, straight at the player and past. Step out of the lane or get up on something. The lane burns for a while. The rams are bare while it is tipped. */
export function* pour(b, { x, z } = {}) {
  const { ctx, rig, arena: A } = b, W = 2.3; let mark = null, stream = null; b.hold(); b.settle = false; rig.drive(rig.z, { max: 1.5 });
  try {
    const at = () => { const l = A.player(); return { x: x ?? l.x, z: z ?? l.z }; }; let p = at(); const s = p.z >= rig.z ? 1 : -1, P = {}, z0 = rig.z; rig.trolley.goal = clamp(p.x * 0.6, -3.2, 3.2);
    const aim = () => { p = at(); P.x0 = rig.trolley.x; P.z0 = rig.z + s * 1.75; let dx = p.x - P.x0, dz = p.z - P.z0, d = Math.hypot(dx, dz); if (d < 0.6) { dx = 0; dz = s; d = 1; } P.dx = dx / d; P.dz = dz / d; let L = clamp(d + 6, 9, 27); if (P.dx) L = Math.min(L, (Math.sign(P.dx) * 7 - P.x0) / P.dx); if (P.dz) L = Math.min(L, (Math.sign(P.dz) * 31.4 - P.z0) / P.dz); P.L = Math.max(1, L); return { from: A.world(P.x0, 0, P.z0), to: A.world(P.x0 + P.dx * P.L, 0, P.z0 + P.dz * P.L) }; };
    const T = b.windup(1.7); let q = aim(); mark = A.strip(P.x0, P.z0, P.x0 + P.dx * P.L, P.z0 + P.dz * P.L, W, T + 1); b.tell('pour', 'telegraph', T, A.world(p.x, 0.5, p.z)); b.glow.poolT = 1.35;
    for (let t = 0; t < T; ) { t += yield; if (t < T - 0.6) { q = aim(); mark.set(q); } rig.tilt = s * TIP * ease.inOutCubic(clamp01((t - T + 0.75) / 0.75)); b.pouring = Math.abs(rig.tilt) > 0.35; }
    b.pouring = true; b.tell('pour', 'start', P.L / FLOW + 0.9, A.world(P.x0, 0.5, P.z0)); const lip = () => rig.at('melt', _v).addScaledVector(_d.set(0, 0, s).transformDirection(A.G.matrix), 0.25).setY(_v.y - 0.75); stream = b.loop('molten_pour', { from: lip().clone(), to: q.from.clone(), platform: A.G }); b.fx('molten_splash', { pos: q.from, scale: 1.4, platform: A.G });
    let hit = false, r = 0, laid = 0; const D = P.L / FLOW; for (let t = 0; t < D + 0.7; ) {
      const dt = yield; t += dt; stream.set({ from: lip(), to: q.from }); r = Math.min(P.L, r + FLOW * dt); while (laid < r) { b.embers.add(P.x0 + P.dx * laid, P.z0 + P.dz * laid, W / 2 + 0.05, 3.6); laid += 1.9; }
      const l = A.player(), u = (l.x - P.x0) * P.dx + (l.z - P.z0) * P.dz, side = Math.abs((l.x - P.x0) * P.dz - (l.z - P.z0) * P.dx), near = Math.abs(rig.z - z0) < 9; if (!hit && near && side < W / 2 + 0.1 && u > r - 1.5 && u < r + 0.25 && l.y - DECK < 0.55 && l.y > DECK - 0.3 && t < D + 0.1) hit = A.strike(28, { dir: _w.set(P.dx, 0.3, P.dz), weapon: 'auditor_pour', type: 'fire', push: new Vector3(P.dz, 0, -P.dx).multiplyScalar((l.x - P.x0) * P.dz - (l.z - P.z0) * P.dx >= 0 ? 5 : -5).setY(3) });
      b.crush((e) => { const v = (e.x - P.x0) * P.dx + (e.z - P.z0) * P.dz; return e.h < 1.6 && Math.abs((e.x - P.x0) * P.dz - (e.z - P.z0) * P.dx) < W / 2 && v > r - 1.2 && v < r; }, 70, 'auditor_pour');
    }
    b.end(stream); stream = null; b.glow.poolT = 1; const a = rig.tilt; yield* tween(1.0, (k) => { rig.tilt = lerp(a, 0, k); b.pouring = Math.abs(rig.tilt) > 0.35; });
  } finally { A.drop(mark); b.end(stream); rig.tilt *= 0.5; b.settle = true; b.pouring = false; b.glow.poolT = 1; b.tell('pour', 'end'); b.release(); }
}

/** Seven burners across the car, two of them dead. The curtain walks over the player: stand in the unmarked gap, or dash through the flames. */
export function* curtain(b, { gap } = {}) {
  const { rig, arena: A, ctx } = b, l = A.player(), marks = [], fires = []; let cd = 0; if (l.z < BURN_Z - REACH + 0.5) { yield* pour(b); return; } // the burners do not reach the very front
  b.hold();
  try {
    const bz = () => rig.z + BURN_Z, s = l.z >= bz() ? 1 : -1, me = clamp(Math.floor((l.x + 7) / 2), 0, 6); let g = gap ?? 0; if (gap === undefined) { let best = 99; for (let i = 0; i < 6; i++) { if (i === me || i + 1 === me) continue; const c = -5 + 2 * i, score = Math.abs(c - l.x) + ctx.rng.range(0, 2) + [A.moulds, A.slag].reduce((n, list, k) => n + (list.some((m) => Math.abs(m.z - l.z) < m.hz + 4.5 && Math.abs(m.x - c) < m.hx + 0.6) ? 3 + 12 * k : 0), 0); if (score < best) { best = score; g = i; } } }
    const live = [0, 1, 2, 3, 4, 5, 6].filter((i) => i !== g && i !== g + 1), E = clamp(l.z + s * 7 - BURN_Z, -REACH, REACH), V = 3.4 + 0.6 * b.mended(), T = b.windup(1.7), run = Math.abs(E - rig.z) / V; rig.drive(rig.z, { max: 1 }); rig.burner.goal = 1;
    const block = (i0, i1) => { if (i1 < i0) return; marks.push(A.strip(-6 + i0 + i1, bz(), -6 + i0 + i1, E + BURN_Z, (i1 - i0 + 1) * 2 - 0.15, T + run, { color: [1, 0.2, 0.02] })); }; block(0, g - 1); block(g + 2, 6); b.gapX = -5 + 2 * g;
    b.tell('curtain', 'telegraph', T, A.world(l.x, 1, l.z)); for (const i of live) b.fx('sparks', { pos: rig.at(`burn_${i}`, _v), scale: 1 }); yield T;
    for (const i of live) fires.push(b.loop('flame_stream', { node: rig.loc[`burn_${i}`], dir: new Vector3(0, -1, 0), length: 3.9, spread: 0.26, scale: 1.7 })); b.tell('curtain', 'start', run, rig.at('burn_3', _v)); rig.drive(E, { max: V, acc: 5 });
    for (let t = 0; t < 16 && Math.abs(rig.z - E) > 0.15; ) {
      const dt = yield; t += dt; cd -= dt; const q = A.player(), i = clamp(Math.floor((q.x + 7) / 2), 0, 6), inside = Math.abs(q.z - bz()) < 0.65 && q.y - DECK < 3.6 && q.y > DECK - 0.3;
      if (inside && cd <= 0 && live.includes(i) && Math.abs(q.x - b.gapX) > 1.85 && A.strike(22, { dir: _w.set(0, 0.2, Math.sign(rig.v) || s), weapon: 'auditor_flame', type: 'fire' })) cd = 0.7;
      b.crush((e) => Math.abs(e.z - bz()) < 0.6 && Math.abs(e.x - b.gapX) > 2, 45, 'auditor_flame');
    }
  } finally { for (const m of marks) A.drop(m); for (const f of fires) b.end(f); rig.burner.goal = 0; b.gapX = null; b.tell('curtain', 'end'); b.release(); }
}

/** Repair drones, one for each broken truck. A mended truck gives the crane its speed back until it is broken again. */
function* menders(b) {
  const { ctx } = b, near = ['cast_air_1', 'cast_air_2']; yield b.gap(6);
  for (;;) {
    const down = b.down(), n = Math.min(down.length, ctx.difficulty.tempo < 1 ? 1 : 2); for (let i = 0; i < n; i++) { const k = down[i], e = b.call('mender', { marker: near[i % 2] }) ?? (b.count('wasp') < 2 ? b.call('wasp', { marker: near[i % 2] }) : null); if (typeof e?.attach === 'function') e.attach({ pos: (o = new Vector3()) => b.rig.at('vent_' + k, o), heal: (amount) => b.mend(k, amount), alive: () => b.phase === 2 && !b.dying && !b.trucks[k].alive }); }
    yield 4; yield () => b.count('mender') === 0; yield b.gap(b.temper ? 9 : 14); yield () => b.down().length > 0;
  }
}

/** Both rams gone: the crucible hangs crooked, then drops. */
function* fall(b) {
  const { ctx, rig, arena: A } = b; b.hold(); b.pouring = false; b.targetParts = []; b.stagger(true); let mark = null; rig.drive(rig.z, { max: 1 }); b.settle = false;
  try {
    const x = rig.trolley.x, z = rig.z, T = 1.7; rig.trolley.goal = x; mark = A.circle(x, z, 3.3, T + 0.4); b.tell('crucible', 'telegraph', T + 0.4, A.world(x, 1, z)); b.sound('metal_groan', { node: rig.loc.melt, volume: 1 }); const a = rig.tilt; yield* tween(T, (k, t) => { rig.tilt = a + (0.5 * k + Math.sin(t * 13) * 0.05 * k); });
    const o = rig.detach('crucible', b.deck), y = o.position.y; b.targets.ram_l.alive = b.targets.ram_r.alive = false; yield* tween(0.4, (k) => { o.position.y = lerp(y, DECK + 1.05, k); }, ease.inQuad); A.drop(mark); mark = null; const at = A.world(x, 0.6, z), l = A.player(), d = Math.hypot(l.x - x, l.z - z);
    b.tell('crucible', 'start', 0, at); b.fx('molten_splash', { pos: at, scale: 3, platform: A.G }); b.boom(at, 'large', 6); ctx.cameraRig.shake(0.7, { pos: at, radius: 60 }); ctx.convoy.jolt('casthouse', { heave: -1, pitch: 0.03 }); if (A.onDeck() && d < 3.3) A.strike(34, { dir: _w.set(l.x - x, 0.3, l.z - z), push: new Vector3(l.x - x, 0, l.z - z).normalize().multiplyScalar(7).setY(4.5), weapon: 'auditor_pour', type: 'fire' }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < 3, 300, 'auditor_pour');
    b.embers.add(x, z, 1.6, 6); for (let i = 0; i < 7; i++) { const w = (i / 7) * 6.283; b.embers.add(x + Math.cos(w) * 2.3, z + Math.sin(w) * 2.3, 1.1, 4 + (i % 3)); } b.part('crucible', at); yield 0.5; b.shed(o, x); yield 1.2;
  } finally { A.drop(mark); b.stagger(false); b.release(); }
}
