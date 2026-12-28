// Phase 3, "Any other business": the back of the Chair opens on the company seal, turning. He tables everything at once, in patterns with one safe place, and is out of order for 5 s after each.
// The car of hoist j dropped at any other time staggers him at once: 6.5 s.
import { BoxGeometry, Mesh, Vector3 } from 'three';
import { clamp, lerp } from '../core/math.js';
import { getMaterial } from '../render/materials.js';
import { BOX, BOXZ, FLOOR, G1, GAL } from './arena.js';
import { BURST, LANES, canister, canisters, drawers } from './phase1.js';

const _v = new Vector3(), _w = new Vector3(), _e = new Vector3();
export function* phase3(b, fresh) {
  const { rig } = b; b.setPhase(3); b.targetParts = []; b.stagger(true); if (!fresh) yield 0.6; rig.slats.target = 1; rig.leaves.target = 1; rig.sealT = 1.6; b.glow.sealT = 0.6; b.sound('chairman_open', { node: rig.loc.seal_c, volume: 1 }); b.fx('spark_shower', { pos: rig.at('seal_c', _v), scale: 1.4 }); rig.recline.kick(0.8); b.slap('l'); b.slap('r'); if (!fresh) yield 1.6; b.stagger(false); b.shock = false; const glow = b.loop('seal_open', { node: rig.loc.seal_c, scale: 1 });
  try {
    for (let round = 0; ; round++) {
      b.shock = false; const job = b.script.run(pattern(b, round)); try { yield () => job.done || b.shock; } finally { job.stop(); } const hit = b.shock; if (hit) yield* reel(b); yield* outOfOrder(b, { seconds: hit ? 6.5 : 5, cause: hit ? 'hoist' : 'pattern' }); if (b.sealLeft <= 0) return;
      if (round > 0 && b.count('registrar') < 1) b.registrar(); else if (b.count() < 2) b.usher(); b.floor.settle(1); yield b.gap(1.1);
    }
  } finally { b.end(glow); }
}
/** Two items of business, three when he is losing patience. */
function* pattern(b, round) { const list = [carpet, beam, aisles, beam]; for (let i = 0; i < 2; i++) { yield* list[(round + i) % list.length](b); yield b.gap(0.5); } if (b.temper > 0) { yield* canisters(b, { count: 1 + b.temper }); yield b.gap(0.4); } }

/** Everything round the player is marked but one place: a hole in the pattern, two or three steps away. */
export function* carpet(b, { seed = null } = {}) {
  const { arena: A, ctx } = b, l = A.player().clone(), Y0 = A.footing(), at = A.where(), S = 3.7, T = b.windup(2.3), cells = [], jobs = [], long = at !== 'floor', side = Math.sign(l.x) || 1;
  // A lattice round the player. On a gallery it is a single row along it.
  for (let i = long ? 0 : -3; i <= (long ? 0 : 3); i++) for (let j = -3; j <= 3; j++) {
    const x = at === 'lift' ? l.x : long ? side * 18.8 : l.x + (i + (j & 1 ? 0.5 : 0)) * S, z = l.z + j * S * (long ? 1 : 0.87), d = Math.hypot(x - l.x, z - l.z); if (d > S * 2.4 || Math.abs(x) > 20.6 || z < -36.8 || z > 36.4 || (at === 'box' && (z < BOXZ[0] || z > BOXZ[1]))) continue;
    const y = A.ground(x, z, Math.max(Y0, FLOOR) + 0.8); if (Math.abs(y - Y0) > 1.4 || A.room(x, y, z) < 2) continue; cells.push({ x, y, z, d });
  }
  const near = cells.filter((c) => c.d > 1.5 && c.d < S * 1.4 && Math.abs(c.y - Y0) < 0.4), safe = near.length ? near[Math.floor((seed ?? ctx.rng.next()) * near.length) % near.length] : { x: l.x, y: Y0, z: l.z + 60 }, pos = A.world(safe.x, safe.y, safe.z); b.tell('carpet', 'telegraph', T, pos, { gap: pos.clone() }); b.slap('l'); b.slap('r');
  try { for (const c of cells) if (Math.hypot(c.x - safe.x, c.z - safe.z) > BURST + 0.55) jobs.push(b.script.run(canister(b, T + Math.min(0.5, c.d * 0.05), { x: c.x, y: c.y, z: c.z, amount: 20, quiet: true }))); yield T; b.tell('carpet', 'start', 0.5, pos, { gap: pos.clone() }); yield () => jobs.every((j) => j.done); } finally { for (const j of jobs) j.stop(); b.tell('carpet', 'end', 0, pos); }
}

/** All the drawers of one side, then all of the other. The safe places are the aisles between the lanes. */
export function* aisles(b) {
  const { arena: A, floor: F } = b, l = A.player(); if (l.y > FLOOR + 1.6) { yield* canisters(b, { count: 4 }); return; } const s = l.x < 0 ? ['l', 'r'] : ['r', 'l']; for (const q of F.list) if (!q.inner && (q.row === 2 || q.row === 3)) F.set(q.name, q.side === s[0] ? -1 : 1.1, 1);
  for (const k of s) { yield* drawers(b, { names: LANES.map((_, i) => `drawer_${k}${i + 1}`), warn: b.windup(1.4) }); yield 0.25; } yield* canisters(b, { count: 2 });
}

/** How high over a level the beam goes: duck under it. */ export const BEAM = 1.35;
/** A bar of light out of the lamp ring sweeps one level from end to end at the height of a chest. Duck, stand in a sunk bay, or be on another level. */
export function* beam(b, { dir = null } = {}) {
  const { rig, arena: A, ctx } = b, l = A.player(), side = Math.sign(l.x) || 1, up = l.y > BOX - 1.4 ? BOX : l.y > G1 - 1.4 ? G1 : FLOOR, [x0, x1] = up === FLOOR ? [-21.4, 21.4] : side < 0 ? [-21.4, 1 - GAL] : [GAL - 1, 21.4], [z0, z1] = up === BOX ? [BOXZ[1] + 1, BOXZ[0] - 1] : up === G1 ? [31, -24.6] : [36.5, -24], s = dir ?? (l.z > 6 ? -1 : 1), to = s < 0 ? z1 : z0, V = 17 + b.temper, T = b.windup(1.9); let z = s < 0 ? z0 : z1, mark = null, hum = null, hit = false, seen = 0; const rays = [], bar = b.bar, dz = Math.sign(to - z), D = Math.abs(to - z) / V, start = A.world((x0 + x1) / 2, up + BEAM, z);
  try {
    b.glow.chase = 1; rig.wings.target = 1; b.tell('beam', 'telegraph', T, start, { level: up, run: D }); b.sound('chairman_beam_charge', { node: rig.loc.eyes, volume: 1 }); mark = A.strip(x0, z + dz * 1.4, x1, z + dz * 1.4, up, 2.8, T + D); const aim = new Vector3(), look = () => A.world((x0 + x1) / 2, up + BEAM, z, aim); look(); rig.head.target = () => aim;
    for (let t = 0; t < T; ) { t += yield; mark?.set?.({ progress: Math.min(1, t / T) }); b.glow.lampT = 1 + 1.8 * (t / T); }
    b.tell('beam', 'start', D, start, { level: up }); hum = b.hum('chairman_beam_loop', { pos: start, volume: 0.9 }); for (let i = 0; i < 3; i++) rays.push(b.loop('beam', { from: rig.at('eyes').clone(), to: start.clone(), width: 0.16, color: [0.5, 1.6, 11], hit: i === 1 })); if (bar) { bar.visible = true; bar.scale.set(x1 - x0, 1, 1); }
    while (dz * (to - z) > 0) {
      const dt = yield, was = z; z += dz * V * dt; look(); rig.at('eyes', _e); for (let i = 0; i < 3; i++) rays[i]?.set?.({ from: _e.clone(), to: A.world(i === 1 ? lerp(x0, x1, 0.5 + 0.48 * Math.sin(b.script.now * 23)) : i ? x1 : x0, up + BEAM, z) }); if (bar) bar.position.set((x0 + x1) / 2, up + BEAM, z); mark?.set?.({ from: A.world(x0, up + 0.03, z + dz * 1.4), to: A.world(x1, up + 0.03, z + dz * 1.4) }); if ((seen += dt) > 0.06) { seen = 0; hum.set?.({ pos: A.world(clamp(A.player().x, x0, x1), up + BEAM, z) }); }
      const q = A.player(); if (!hit && q.z > Math.min(was, z) - 0.32 && q.z < Math.max(was, z) + 0.32 && q.x > x0 - 0.3 && q.x < x1 + 0.3 && q.y < up + BEAM + 0.05 && q.y + ctx.player.body.height > up + BEAM - 0.02) hit = A.strike(26, { dir: _w.set(0, 0, dz), weapon: 'chairman_beam', type: 'fire' }); b.crush((e) => Math.abs(e.z - z) < 0.6 && Math.abs(e.y - up - 1) < 1.2 && e.x > x0 && e.x < x1, 50, 'chairman_beam');
    }
  } finally { A.drop(mark); for (const r of rays) b.end(r); b.end(hum); if (bar) bar.visible = false; b.glow.chase = 0; b.glow.lampT = 1; rig.wings.target = 0; rig.head.target = () => ctx.player.eyePos; b.tell('beam', 'end', 0, rig.at('eyes', _v)); }
}
/** The bar of the beam: one glowing mesh, scaled to the level. */
export function makeBar(b) { if (b.ctx.headless) return null; const m = new Mesh(new BoxGeometry(1, 0.07, 0.07), getMaterial('M_ch_beam')); m.name = 'chairman_bar'; m.visible = m.castShadow = m.receiveShadow = false; m.frustumCulled = false; b.arena.G.object3D.add(m); return m; }

/** The car of hoist j has come down in front of him. */
function* reel(b) { const { rig, ctx } = b, at = rig.at('eyes').clone(); b.stagger(true); rig.recline.kick(-2.2); rig.sway.kick(ctx.rng.sign() * 1.2); rig.heave.kick(-3); rig.bell.kick(7); b.fx('spark_shower', { pos: at, scale: 1.8 }); ctx.cameraRig.shake(0.5, { pos: at, radius: 60 }); ctx.game.slowmo?.(0.45, 0.35); yield 0.35; }

/** Out of order: the lamps dim, the clockwork runs down, and the seal is open to fire. Ends early once a third of it has been shot away. */
export function* outOfOrder(b, { seconds = 5, cause = 'pattern' } = {}) {
  const { rig, ctx } = b, W = seconds / Math.sqrt(ctx.difficulty.tempo), steam = b.loop('steam_jet', { node: rig.loc.top, scale: 0.9 }), flag = (on, time) => ctx.events.emit('chairman:open', { name: 'seal', on, time, pos: rig.at('seal_c').clone() }); b.pierced = false; b.floorLeft = Math.ceil(b.sealLeft * 3 - 1e-6) - 1;
  try {
    b.stagger(true); rig.recline.target = -0.1; rig.head.target = null; rig.clockworkT = 0.1; rig.sealT = 0.4; b.glow.lampT = 0.3; b.glow.sealT = 2; b.targetParts = ['seal']; b.tell('out_of_order', 'start', W, rig.at('seal_c', _v), { cause }); yield 0.2; b.open = true; flag(true, W); const t0 = b.script.now; yield () => b.pierced || b.script.now - t0 > W;
    if (b.pierced) { const at = rig.at('seal_c').clone(), n = 3 - Math.round(b.sealLeft * 3); b.open = false; ctx.game.hitstop?.(90); ctx.game.slowmo?.(0.35, 0.45); b.glow.seal = 4; b.boom(at, 'medium', 5); b.fx('spark_shower', { pos: at, scale: 2 }); rig.recline.kick(-2); rig.sway.kick(n % 2 ? 0.9 : -0.9); if (b.sealLeft > 0) { b.part(`seal_${n}`, at); b.supply(true); yield 1.5; } }
  } finally { b.open = false; b.targetParts = []; flag(false, 0); rig.recline.target = 0; rig.clockworkT = 1.6; rig.sealT = 1.6; rig.head.target = () => ctx.player.eyePos; b.glow.sealT = 0.6; b.glow.lampT = 1; b.end(steam); b.stagger(false); b.tell('out_of_order', 'end', 0, rig.at('seal_c', _v)); }
}
