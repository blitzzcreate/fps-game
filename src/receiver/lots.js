// Crates of its own, each with a number and a green label: they stand on the quays as cover, it tags one, fetches it, and sets it down on whoever is in the way. Six of them; one that lands well stays where it is put, one that does not goes to pieces and it fetches another over the wall.
import { Vector3 } from 'three';
import { ease, lerp, wrapPi } from '../core/math.js';
import { AXIS, FLOOR, WALL } from './arena.js';
import { HOLD, LOTS } from './rig.js';

const _w = new Vector3(), _u = new Vector3(), UP = new Vector3(0, 1, 0);
/** Half sizes of a crate. */ export const HALF = [0.75, 0.575, 0.75];
/** Radius in which one hurts as it lands; how it falls (seconds, from metres over the mark). */ export const BURST = 2, FALL = 0.55, OVER = 6.5, STILL = 0.9;
/** Where they stand when nobody has touched them yet. */ export const HOMES = [[-10.4, 32.6], [10.6, 32.4], [27.2, 9.8], [-28.4, 16.6], [-27.8, -13.4], [26.8, -16.6]];

export const makeLots = (b) => Array.from({ length: LOTS }, (_, i) => ({ id: i + 1, on: false, held: false, at: 0, x: 0, z: 0, collider: b.arena.G.addCollider({ name: `receiver_lot_${i + 1}`, kind: 'crate', surface: 'wood', c: [0, FLOOR + HALF[1], 0], s: HALF.map((v) => v * 2), tags: ['dynamic'], enabled: false }) }));
function solid(b, s, on) { const c = s.collider; if (on) { c.center.set(s.x, FLOOR + HALF[1], s.z); c.refresh(); } c.enabled = on; b.arena.G.refreshBounds(); }
export function put(b, s, x, z, turn = ((Math.round(x * 7 + z * 3) % 7) - 3) * 0.02) { Object.assign(s, { on: true, held: false, at: b.script.now, x, z }); solid(b, s, true); b.rig.lot(s.id, true, x, FLOOR + HALF[1], z, turn); }
export function gone(b, s) { s.on = s.held = false; solid(b, s, false); b.rig.lot(s.id, false); if (b.rig.grab.lot === s.id) b.rig.grab.lot = 0; }
/** All of them back where they belong. */ export function layOut(b) { b.lots.forEach((s, i) => { gone(b, s); put(b, s, ...HOMES[i]); }); }

/** May one stay here? Only on a quay, clear of everything else, of the ways out of the water and of the places robots come from. */
export function fits(b, x, z, self = null) {
  const { arena: A } = b; if (!A.overLand(x, z) || Math.abs(x) > WALL[0] - 1 || Math.abs(z) > WALL[1] - 1 || (Math.abs(x) < 24.6 && Math.abs(z) < 28.6)) return false;
  for (const [x0, z0, x1, z1] of A.fixed) if (Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1)) < 1.7) return false; for (const s of b.lots) if (s !== self && s.on && Math.hypot(s.x - x, s.z - z) < 3.2) return false;
  for (const m of A.G.markers.values()) if (['checkpoint', 'rung', 'enemy', 'climb', 'dive', 'drop', 'objective', 'capstan', 'health', 'ammo', 'plate', 'barrel'].includes(m.type) && Math.abs(m.pos.y - FLOOR) < 2 && Math.hypot(m.pos.x - x, m.pos.z - z) < 1.5) return false;
  return Math.abs(Math.abs(x) - 19) > 2.6 || Math.abs(z) > 30; /* the steps */
}

/** Carry the grab from where it is to a place, round the crane and not through it. k: 0..1; from: a copy of where it started. */
export function glide(b, from, x, y, z, k, lift = 0) {
  const { rig } = b, [a0, r0] = rig.polar(from.x, from.z), [a1, r1] = rig.polar(x, z), r = lerp(r0, r1, k), near = Math.min(r0, r1); let px, pz; if (near < 5) { px = lerp(from.x, x, k); pz = lerp(from.z, z, k); } else { const a = a0 + wrapPi(a1 - a0) * k; px = AXIS[0] + Math.sin(a) * r; pz = AXIS[1] + Math.cos(a) * r; } rig.grab.p.set(px, lerp(from.y, y, k) + Math.sin(k * Math.PI) * lift, pz);
}

/** The whole job: the tag, the crane goes over, takes it, and while it swings the hull strains and shows the cocks on the player's side; a circle follows the player, stands still, and down it comes. */
export function* lot(b, { from = null, x, z, strain = true } = {}) {
  const { arena: A, rig } = b, G = rig.grab, w = A.where(); if (w === 'over' || w === 'under' || w === 'house') { yield 0.5; return; } const l = A.player(), q = l.x < 0 ? -1 : 1, side = q < 0 ? 'l' : 'r';
  // Something from across the water, so that it leans away from the player.
  let s = from ? b.lots[from - 1] : b.lots.filter((o) => o.on && !o.held && o.x * q < 0 && Math.hypot(o.x - l.x, o.z - l.z) > 8).sort((m, n) => Math.abs(m.z - l.z) - Math.abs(n.z - l.z))[b.ctx.rng.next() < 0.7 ? 0 : 1]; const own = !!s; s ??= b.lots.find((o) => !o.on && !o.held) ?? b.lots.find((o) => !o.held); if (!s) return;
  const at = own ? [s.x, FLOOR, s.z] : [-q * (WALL[0] + 6), FLOOR + 1, l.z * 0.5]; let mark = null, label = null, X = 0, Yy = 0, Z = 0, down = false; s.held = true; const pick = () => { const p = A.player(); X = A.clampX(x ?? p.x); Z = A.clampZ(z ?? p.z); Yy = A.ground(X, Z, x === undefined ? p.y : FLOOR); }, say = (stage, time) => b.tell('lot', stage, time, A.world(X, Yy, Z), { lot: s.id });
  try {
    if (own) { const p = A.world(s.x, FLOOR + 0.8, s.z); b.tag(s.id, p, 'lot'); label = b.loop('tag_label', { pos: p, platform: A.G, scale: 1, life: 4 }); yield b.gap(0.4); } G.own = true; rig.jaw.target = 1; let p0 = G.p.clone(); const T0 = b.gap(own ? 1.3 : 1.6);
    for (let t = 0; t < T0; ) { t += yield; const k = Math.min(1, t / T0); rig.over(at[0], at[2]); glide(b, p0, at[0], at[1] + 1.1, at[2], ease.inOutQuad(k), 5); } rig.jaw.target = 0.45; for (let t = 0; t < 0.22; ) { t += yield; G.p.set(at[0], lerp(at[1] + 1.1, at[1] + HALF[1] - HOLD, t / 0.22), at[2]); }
    if (own) { solid(b, s, false); s.on = false; } G.lot = s.id; G.turn = rig.tip.a; const up = A.world(at[0], at[1] + 0.6, at[2]); b.ctx.events.emit('receiver:lift', { what: 'lot', id: s.id, pos: up.clone() }); b.fx('lot_lift', { pos: up, scale: 1, platform: A.G }); b.end(label); label = null; rig.jolt.kick(-4); if (strain) b.strain(side);
    p0 = G.p.clone(); if (A.away()) { yield 0.4; } pick(); const T = b.windup(2); mark = A.circle(X, Yy, Z, BURST, T); say('telegraph', T);
    for (let t = 0; t < T; ) {
      t += yield; const left = T - t; if (x === undefined && left > STILL && !A.away()) { pick(); mark?.set?.({ pos: A.world(X, Yy + 0.03, Z) }); } rig.over(X, Z);
      if (left > FALL) glide(b, p0, X, Yy + OVER, Z, ease.inOutQuad(Math.min(1, t / (T - FALL))), 4); else { if (!down) { down = true; G.lot = 0; rig.jaw.target = 1; G.own = false; G.vel.set(0, 5, 0); } const f = 1 - Math.max(0, left) / FALL; rig.lot(s.id, true, X, Yy + HALF[1] + (OVER - 0.4) * (1 - f * f), Z, rig.tip.a); }
    }
    land(b, s, X, Yy, Z);
  } finally { A.drop(mark); b.end(label); G.own = false; if (G.lot === s.id) G.lot = 0; if (s.held) gone(b, s); rig.idle(); rig.jaw.target = 0; say('end', 0); }
}
export function land(b, s, x, y, z, amount = 28) {
  const { arena: A, ctx } = b, at = A.world(x, y + 0.1, z), wet = A.wet(x, y, z); b.tell('lot', 'start', 0, at, { lot: s.id }); b.fx(wet ? 'impact_water' : 'grab_slam', { pos: at, scale: wet ? 2.4 : 0.8, normal: UP.clone(), platform: A.G }); ctx.cameraRig.shake(0.3, { pos: at, radius: 18 }); const l = A.player(), d = Math.hypot(l.x - x, l.z - z);
  if (b.active && !b.dying) { if (d < BURST + 0.05 && l.y - y < 1.8 && y - l.y < 1.9) A.strike(amount, { dir: _w.set(l.x - x, 0.4, l.z - z), push: _u.set(l.x - x, 0, l.z - z).normalize().multiplyScalar(4).setY(2.5), weapon: 'receiver_lot', point: at }); b.crush((e) => Math.hypot(e.x - x, e.z - z) < BURST && Math.abs(e.y - y) < 2.4, 120, 'receiver_lot'); }
  if (!wet && Math.abs(y - FLOOR) < 0.25 && fits(b, x, z, s) && A.clearOf(x, z, HALF[0], HALF[2], FLOOR + HALF[1] * 2)) { put(b, s, x, z); return true; } gone(b, s); b.fx('debris_metal', { pos: at, scale: 0.8, normal: UP.clone(), platform: A.G }); b.fx('dust_plume', { pos: at, scale: 0.6, normal: UP.clone(), platform: A.G }); return false;
}
