// Phase 2, "In person": the canopy is torn, and it comes down and walks about on its arches. Eight plates of gilded salt; the gilt takes nothing off a gun. Where water runs over one, or a load comes down on it, the gilt flakes off, and for eight seconds there is only wet salt. Five of them end it.
// It keeps dry where it can: it goes under an awning the player has let out and stands still there, under a saint on a corbel. After it has been fooled twice it tears the next one. Without any of that: the plate that is nearest when it stamps its seal loses its gilt with the blow.
import { Vector3 } from 'three';
import { FLOOR, MID, ROOM } from './arena.js';
import { HULL, PACE } from './drive.js';
import { drench, fromRing, land, pair, seal, tribute, writ } from './attacks.js';

/** Seconds a plate is bare after water or a load, and after a stamp; seconds until it can lose its gilt again; how many have to go; seconds it stands still under cloth; how near a mason has to be to patch it, and how often. */ export const BARE = { wet: 8, slow: 5.5, rest: 1.5, need: 5, under: 4, near: 10, patch: 6 };
const _p = new Vector3(), box = (q, x, z, pad = 0) => { const b = q.def.box; return x > b[0] - pad && x < b[2] + pad && z > b[1] - pad && z < b[3] + pad; };

export function* phase2(b, fresh) {
  const { drive: D, arena: A } = b; b.setPhase(2); b.unlock(); b.fooled = 0; if (!fresh) { b.supply(true); yield* down(b); } else { D.put(...MID, 0); yield 0.6; }
  b.sound('crown_gild', { node: b.rig.loc.center, volume: 1 }); const jobs = [b.script.run(walk(b)), b.script.run(clock(b)), b.script.run(crew(b)), b.script.run(patch(b)), b.script.run(steps(b))];
  try { yield () => b.broken >= BARE.need; } finally { for (const j of jobs) j.stop(); b.busy = false; } void A;
}
/** The last rib has gone: the canopy tears from one side to the other, and it comes down in the middle, in its own rain. */
function* down(b) { const { rig, ctx } = b, pos = rig.at('center').clone(); b.busy = true; b.stagger(true, 3); rig.tear(); ctx.events.emit('crown:canopy', { state: 'torn', pos }); b.fx('canopy_tear', { pos, node: rig.loc.center, scale: 1, platform: b.arena.G }); b.sound('crown_canopy_tear', { pos, volume: 1 }); rig.jolt.kick(-8); ctx.cameraRig.shake(0.4, { pos, radius: 60 }); yield 0.9; yield* land(b, ...MID, { high: 6, speed: 7 }); b.stagger(false); b.busy = false; yield 0.6; }

/** Which awning of the player's would keep it dry? Not one it has just stood under. */ const cloth = (b) => b.works.awnings.list.find((q) => q.platform === ROOM && q.state === 'out' && q.by === 'player' && q !== b.sheltered) ?? null;
/** After the player at a walk, out of the way of any water; under cloth if there is some. */
function* walk(b) {
  const { arena: A, drive: D } = b, held = () => b.busy; for (;;) {
    yield () => !b.busy; const c = cloth(b); if (b.sheltered && b.sheltered.state !== 'out') b.sheltered = null;
    if (c) { if (b.fooled >= 2) { yield* rip(b, c); continue; } const x = (c.def.box[0] + c.def.box[2]) / 2, z = (c.def.box[1] + c.def.box[3]) / 2, n = b.hits; D.to(x, z, PACE.walk * 1.35); b.look = null; yield () => held() || c.state !== 'out' || D.left < 0.5 || b.hits > n; if (held() || c.state !== 'out') continue; D.still(); b.sheltered = c; b.tell('shelter', 'start', BARE.under, b.center, { awning: c.id }); const t0 = b.script.now; yield () => held() || b.script.now - t0 > BARE.under || b.hits > n; if (b.hits > n) { b.fooled++; yield 1; } b.tell('shelter', 'end', 0, b.center, { awning: c.id }); continue; }
    // About ten metres from the player, on the side where it is now; clear of rings with water in them.
    const l = A.player(), a = Math.atan2(D.x - l.x, D.z - l.z) + 0.35 * b.turn, far = 10.5; let x = l.x + Math.sin(a) * far, z = l.z + Math.cos(a) * far; for (const q of b.works.spouts.list) { if (q.platform !== ROOM || (q.state !== 'running' && q.state !== 'warn')) continue; const d = fromRing(q, x, z); if (d < HULL.r + 1) { const ux = x - q.def.ring[0], uz = z - q.def.ring[1], u = Math.hypot(ux, uz) || 1, m = HULL.r + 1 - d; x += (ux / u) * m; z += (uz / u) * m; } }
    x = Math.max(-12, Math.min(12, x)); z = Math.max(MID[1] - 12, Math.min(MID[1] + 12, z)); if (D.left < 0.8 && b.ctx.rng.next() < 0.3) b.turn = -b.turn; D.to(x, z, PACE.walk * Math.min(1.12, b.ctx.difficulty.tempo) * (b.open ? 0.7 : 1)); b.look = 'player'; yield 0.35;
  }
}
/** Fooled twice: it puts an arch through the cloth. */
function* rip(b, c) { const { drive: D } = b, x = (c.def.box[0] + c.def.box[2]) / 2, z = (c.def.box[1] + c.def.box[3]) / 2, pos = b.arena.world(x, c.def.y, z); D.to(x, z, PACE.walk * 1.35); yield () => b.busy || c.state !== 'out' || D.left < 6; if (b.busy || c.state !== 'out') return; D.still(); b.tell('rip', 'telegraph', 0.7, pos, { awning: c.id }); yield 0.7; if (c.state === 'out') { b.works.awnings.tear(ROOM, c.id); b.rig.jolt.kick(-6); b.fooled = 1; } b.tell('rip', 'end', 0, pos, { awning: c.id }); yield 0.6; }

/** Writs, tribute, its own water, the seal (not while it is on its way to keep dry); two at a time once it has begun to lose plates. */
function* clock(b) {
  yield b.gap(1.6); const L = [() => writ(b), () => (cloth(b) || b.sheltered ? writ(b) : stamp(b)), () => tribute(b), () => drench(b), () => (cloth(b) || b.sheltered ? writ(b) : stamp(b)), () => writ(b), () => drench(b)]; for (let i = 0; ; i++) { yield () => !b.busy; const n = i % L.length; yield* (b.broken > 2 && n === 3 ? pair(b, L[n](), writ(b)) : L[n]()); if (b.temper > 1 && i % 2) yield* writ(b); yield b.gap(1.3); }
}
/** Up, and down on the player; the blow takes the gilt off the plate that is nearest to them. */
export function* stamp(b) {
  const { arena: A, rig, ctx } = b; yield* seal(b, { then: function* () { const l = A.player(), q = b.left(2).filter((k) => !k.open).map((k) => { rig.here(k.name, _p); return [k, Math.hypot(_p.x - l.x, _p.z - l.z)]; }).sort((p, k) => p[1] - k[1])[0]?.[0]; yield 0.2; if (q) b.flake(q, BARE.slow / Math.sqrt(ctx.difficulty.tempo), 'seal'); yield 2.4; } });
}
/** What wets it: any stream whose ring an arch stands in with no cloth over that arch. Looked at every tick (index.js). */
export function water(b) {
  const S = b.works.spouts.list, C = b.works.awnings.list; if (!S.some((q) => q.platform === ROOM && q.state === 'running')) return;
  for (const q of b.left(2)) { if (q.open || q.again > b.script.now) continue; const i = +q.name.slice(-1), n = [b.rig.here(q.name, _p).x, _p.z], f = b.rig.here(`foot_${i}`, _p); for (const s of S) { if (s.platform !== ROOM || s.state !== 'running') continue; const at = [n, [f.x, f.z]].find(([x, z]) => fromRing(s, x, z) < 0.2 && !C.some((c) => c.platform === ROOM && c.state === 'out' && box(c, x, z, 0.8))); if (at) { b.flake(q, BARE.wet / Math.sqrt(b.ctx.difficulty.tempo), 'stream', s.by); break; } } }
}
/** Something heavy has come down on it: the two plates nearest to the blow. */
export function struck(b, pos) { const l = b.arena.G.toLocal(pos.clone(), _p), x = l.x, z = l.z, D = b.drive; if (Math.hypot(x - D.x, z - D.z) > HULL.r + 1.6 || D.keel > 9) return false; const list = b.left(2).map((q) => { b.rig.here(q.name, _p); return [q, Math.hypot(_p.x - x, _p.z - z)]; }).sort((p, q) => p[1] - q[1]).slice(0, 2).map((q) => q[0]); for (const q of list) { b.flake(q, BARE.wet / Math.sqrt(b.ctx.difficulty.tempo), 'load'); b.wound(q, q.max * 0.4); } b.rig.jolt.kick(-12); return true; }
/** Masons: whoever of them stands near puts gilt back on one plate. */
function* patch(b) { for (;;) { yield BARE.patch; const m = [...(b.ctx.enemies.alive ?? [])].find((e) => e.tag === 'crown' && (e.type === 'mason' || e.sentAs === 'mason') && e.root && b.arena.G.toLocal(e.root.getWorldPosition(_p), _p) && Math.hypot(_p.x - b.drive.x, _p.z - b.drive.z) < BARE.near), q = m && b.left(2).find((k) => k.open); if (!q) continue; b.tell('patch', 'telegraph', 1, b.rig.at(q.name), { part: q.name }); yield 1; if (q.open && q.alive) { b.setOpen(q, false, 0, { cause: 'mason' }); q.again = b.script.now + 2; } } }
/** Its feet: one sound to four steps. */ function* steps(b) { for (;;) { const g = b.drive.gait; yield () => b.drive.gait > g + 1.65; b.sound('crown_step', { pos: b.arena.world(b.drive.x, FLOOR, b.drive.z), volume: 0.7 }); } }
function* crew(b) { yield b.gap(13); for (let i = 0; ; i++) { if (b.about < 1 + (b.broken > 2)) b.call(i % 2 ? 'verger' : 'mason'); const n = b.lost; let t = 0; while (t < b.gap(17) && b.lost === n) t += yield; yield b.gap(2.5); } }
