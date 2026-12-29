// What reaches the skiff: a fan of wax slugs across her deck with one gap in it, the bare end of the beam raked across one half of her, fore or aft. And what drives somebody off the trim deck who will not get on.
// Everything here is in the skiff's own frame: x across, -z ahead, her deck at y 0. She never turns, so what is marked on her stays where it is marked.
import { Vector3 } from 'three';
import { clamp, ease, lerp } from '../core/math.js';
import { FLOOR } from './arena.js';
import { slug } from './swing.js';

const _w = new Vector3(), _u = new Vector3(), _s = new Vector3();
/** Lines of a fan, metres along her deck; how many of them are left out for the gap. The two halves of her deck: middle and width. */ export const LINES = [-1.7, -0.7, 0.3, 1.3, 2.3, 3.2], HALVES = { fore: -1, aft: 2 }, HALFW = 2.5;
const local = (b, out = new Vector3()) => b.arena.skiff.platform.toLocal(b.ctx.player.body.pos, out), gone = (b) => { const S = b.arena.skiff; return !S || S.state === 'hidden' || S.state === 'catching' || !b.arena.aboard(); };

/** A place to throw from that sees her: beside a door that is left, else an end of the beam. */
export function muzzle(b) {
  const { rig, arena: A } = b, S = A.skiff, to = _u.copy(S.platform.position).setY(S.platform.position.y + 1.7), l = []; for (const k of b.doorsLeft()) { const p = rig.at(k).clone(), c = A.G.toLocal(p, _s); p.x += Math.sign(c.x) * 0.9; p.y -= 1.1; p.z += 2.7; l.push(p); } l.push(rig.at('tip_l').clone(), rig.at('tip_r').clone());
  return l.map((p) => ({ p, d: p.distanceTo(to) })).filter((q) => q.d > 7 && q.d < 48 && q.p.y > to.y + q.d * 0.1 /* from below the plates would keep off everything */ && b.ctx.physics.clearLine(q.p, to)).sort((p, q) => p.d - q.d)[0]?.p ?? null;
}
/** Every tick: what has been thrown at the skiff moves with her as well as by itself. She turns, brakes and pulls away while it is in the air, and what is marked on her deck has to be what is hit. */
export function carry(b) { const P = b.arena.skiff?.platform; if (!P) return; if (P.enabled && b.deck.on && b.arena.skiff.state !== 'catching') { _u.subVectors(P.position, b.deck.p); if (_u.lengthSq() < 9) for (const p of b.ctx.combat.projectiles) if (p.alive && p.source === 'underwriter' && p.data?.ride) p.pos.add(_u); } b.deck.on = P.enabled && b.arena.skiff.state !== 'catching'; b.deck.p.copy(P.position); }

/** Slugs of wax across her deck, all along it but for one gap: stand in the gap; what does not come in too steeply also misses whoever gets down behind the plates. */
export function* broadside(b, { shots = 3 } = {}) {
  const { arena: A } = b, S = A.skiff; if (gone(b) || !muzzle(b)) { yield 0.4; return; } const K = S.platform, l = local(b), T = b.windup(1.5), i0 = LINES.reduce((p, z, i) => (Math.abs(z - l.z) < Math.abs(LINES[p] - l.z) ? i : p), 0);
  // One line goes through where the player stands; the gap is next to it.
  const by = clamp(l.z - LINES[i0], -0.5, 0.5), side = i0 <= 1 ? 1 : i0 >= LINES.length - 2 ? -1 : b.ctx.rng.sign(), out = side > 0 ? [i0 + 1, i0 + 2] : [i0 - 1, i0 - 2], z0 = LINES[out[0]] + by, z1 = (LINES[out[1]] ?? LINES[out[0]]) + by, gap = new Vector3(0, 0, (z0 + z1) / 2), lines = LINES.filter((z, i) => !out.includes(i)).map((z) => z + by), marks = lines.map((z) => A.strip(-1.85, z, 1.85, z, 0, 0.4, T + shots * 0.14, K));
  try {
    b.tell('fan', 'telegraph', T, K.toWorld(gap, new Vector3()), { skiff: true, gap: K.toWorld(gap, new Vector3()) }); b.flare = 1; yield T; if (gone(b)) return; b.tell('fan', 'start', shots * 0.14, K.toWorld(gap, new Vector3()), { skiff: true });
    for (let k = 0; k < shots; k++) { const from = muzzle(b); if (!from || gone(b)) return; const x = clamp(local(b, _w).x, -1.5, 1.5); for (const z of lines) { slug(b, from, K.toWorld(new Vector3(x, 1.4, z)), 8, true); } if (!k) b.fx('muzzle_blister', { pos: from, dir: _w.subVectors(S.platform.position, from).normalize().clone(), scale: 1 }); yield 0.14; } yield 0.7;
  } finally { b.flare = 0; for (const m of marks) A.drop(m); b.tell('fan', 'end', 0, b.center, { skiff: true }); }
}

/** The beam is run out over the side, and what hangs from its end is raked across her deck: the fore half or the aft half, whichever the player is in. */
export function* deckBeam(b, { half = null } = {}) {
  const { rig, arena: A, ctx } = b, S = A.skiff; if (gone(b)) { yield 0.3; return; } const K = S.platform, l = local(b), n = half ?? (l.z < 0.5 ? 'fore' : 'aft'), zc = HALVES[n], T = b.windup(1.8), RUN = 0.45, c = A.G.toLocal(K.position, new Vector3()), s = c.x > 0 === Math.cos(rig.slew.x) > 0 ? 'r' : 'l', h = rig.arms[s], q = Math.sign(c.x) || 1; let mark = null, hum = null, trail = null, hit = false;
  const at = (x, y) => A.G.toLocal(K.toWorld(_u.set(x, y, zc), _u), _u);
  try {
    mark = A.strip(-1.9, zc, 1.9, zc, 0, HALFW, T + RUN, K); const pos = K.toWorld(new Vector3(0, 0, zc)); b.tell('beam', 'telegraph', T, pos, { skiff: true, half: n, side: s }); b.sound('writer_servo', { node: rig.get(`yoke_${s}`), volume: 1 }); rig.slide.target = 1; h.own = true; const p0 = h.p.clone();
    for (let t = 0; t < T; ) { t += yield; if (gone(b)) return; const k = ease.inOutQuad(clamp(t / (T - 0.2), 0, 1)); A.G.toLocal(K.position, c); rig.face(s, c.x, c.z, 2.4); rig.tilt.goal = h.q * 0.42; h.p.lerpVectors(p0, at(-q * 4.2, 3 - 2.7 * k * k), k); }
    b.tell('beam', 'start', RUN, K.toWorld(_w.set(0, 0, zc), _w), { skiff: true, half: n, side: s }); hum = b.hum('writer_beam_loop', { node: rig.get(`yoke_${s}`), volume: 1 }); trail = b.loop('beam_wake', { pos: A.world(h.p.x, h.p.y, h.p.z), dir: new Vector3(q, 0, 0), width: HALFW, scale: 1 });
    for (let t = 0; t < RUN; ) { t += yield; if (gone(b)) return; const x = lerp(-q * 4.2, q * 4.2, Math.min(1, t / RUN)); h.p.copy(at(x, 0.3)); trail?.set?.({ pos: A.world(h.p.x, h.p.y, h.p.z) }); local(b, l); if (!hit && Math.abs(l.z - zc) < HALFW / 2 + 0.1 && Math.abs(l.x - x) < 1 && l.y < 2 && l.y > -0.3) { hit = A.strike(24, { dir: _w.set(q, 0.2, 0), push: new Vector3(q * 1.5, 2.5, n === 'fore' ? 2 : -2), weapon: 'underwriter_beam' }); } }
    b.fx('sparks', { pos: K.toWorld(_w.set(q * 1.9, 0.9, zc), _w), scale: 1.4 }); ctx.cameraRig.shake(0.35); b.tell('beam', 'end', 0, K.position, { skiff: true, half: n, side: s }); h.vel.set(q * 8, 4, 0); h.own = false; h.home(); yield 0.5;
  } finally { A.drop(mark); b.end(trail); b.end(hum); h.own = false; h.home(); rig.tilt.goal = 0; }
}

/** Nobody has got on for a while: the beam goes right across the deck, end to end. The safe place is with Lark. */
export function* rake(b, { warn = 3 } = {}) {
  const { rig, arena: A, ctx } = b, T = b.windup(warn), marks = [], s = b.lastArm === 'l' ? 'r' : 'l', h = rig.arms[s], RUN = 1.3; let hum = null, trail = null, hit = false; b.lastArm = s; const mid = A.world(0, FLOOR, 4);
  try {
    for (let i = -2; i <= 2; i++) marks.push(A.strip(i * 7, 30, i * 7, -26, FLOOR, 6.4, T + RUN)); b.tell('beam', 'telegraph', T, mid, { rake: true, side: s }); b.sound('writer_servo', { node: rig.get('beam'), volume: 1 }); rig.slide.target = 1; rig.slew.goal = rig.slew.x + 0.6; yield T; if (A.where() === 'skiff') return;
    b.tell('beam', 'start', RUN, mid, { rake: true, side: s }); hum = b.hum('writer_beam_loop', { node: rig.get('beam'), volume: 1 }); h.own = true; const p0 = h.p.clone(), l = A.player().clone(); trail = b.loop('beam_wake', { pos: A.world(p0.x, p0.y, p0.z), dir: new Vector3(1, 0, 0), width: 3, scale: 1 });
    for (let t = 0; t < RUN; ) { t += yield; const k = Math.min(1, t / RUN); rig.slew.goal = rig.slew.x + 2.2; rig.slew.max = 3; h.p.set(lerp(p0.x, l.x, clamp(k * 2, 0, 1)), lerp(p0.y, FLOOR + 0.9, clamp(k * 2.2, 0, 1)), lerp(p0.z, l.z, clamp(k * 2, 0, 1))); trail?.set?.({ pos: A.world(h.p.x, h.p.y, h.p.z) }); if (!hit && k > 0.5 && ['deck', 'gallery', 'ledge'].includes(A.where())) hit = A.strike(30, { dir: _w.set(1, 0.2, 0), push: new Vector3(7, 4, 0), weapon: 'underwriter_beam' }); }
    ctx.cameraRig.shake(0.5);
  } finally { for (const m of marks) A.drop(m); b.end(trail); b.end(hum); h.own = false; h.home(); rig.square(1); b.tell('beam', 'end', 0, mid, { rake: true, side: s }); }
}
