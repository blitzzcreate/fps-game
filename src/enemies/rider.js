// Conveyors as robots see them. Some come in standing on one (spawn {belt}): it carries them in from its portal, and at the first free place beside it after six metres they step off. Reverse it under them and they go
// back the way they came, into the breaker if there is one. Nobody walks onto a belt, but whoever ends up on one is carried like anybody else, and gets off again as soon as they have noticed.
// Robots do not go through moveBody(), so this moves them: exactly as far as the belt runs in a tick, whatever the frame rate.
import { Vector3 } from 'three';
import { BELT } from '../world/layout.js'; import { clamp, wrapPi } from '../core/math.js'; import { CLASSES } from './nav.js';

/** Metres a rider goes before it looks for a place to step off, seconds on a belt that stands still before it gets off anyway, and the room it needs to the next one in the mouth of the belt. */
export const RIDE = { in: 6, still: 1.5, gap: 1.3 };
const _v = new Vector3(), _w = new Vector3();

/** The belt with this id in a district, and where one gets on: {def, marker}. at: a marker that has been asked for. Null if there is none. */
export function beltOf(P, id, at = null, taken = () => false) {
  const def = P.def?.belts?.find((b) => b.id === (id?.id ?? id)); if (!def) return null; const L = [...P.markers.values()].filter((m) => m.type === 'belt' && m.belt === def.id); return { def, marker: at ?? L.find((m) => !taken(m.pos)) ?? L[0] ?? null };
}
/** Put a robot that has just been made on a belt. */
export function mount(r, { def, marker }) {
  const P = r.platform, brk = def.end === 'breaker'; r.belt = { def, /** The way in, along the belt. */ inn: marker?.dir ?? (brk ? -1 : 1), rode: 0, still: 0, on: null, clear: () => !r.sys.alive.some((o) => o !== r && o.belt && o.mode === 'intro' && !o.hop && o.platform === P && o.pos.distanceTo(r.pos) < RIDE.gap + (o.def.gap + r.def.gap) * 0.4) };
  r.intr = 'belt'; r.fall = { down: true, t: 9 }; r.down = true;
}
/** Carry it as far as the belt under its feet runs in dt; at the end of the belt it stays. Returns the belt's collider, or null when it stands on none. */
function carry(r, dt, last = null) {
  const c = r.platform.beltAt(r.pos) ?? last; if (!c) return null; const d = c.speed * dt; if (!d) { r.end = false; return c; } _v.copy(r.pos).addScaledVector(c.along, d); const next = r.platform.beltAt(_v); r.end = false;
  if (!next) { r.end = true; const s = (_v.x - c.center.x) * c.along.x + (_v.z - c.center.z) * c.along.z, h = Math.abs(c.along.x) * c.half.x + Math.abs(c.along.z) * c.half.z, k = clamp(s, 0.01 - h, h - 0.01) - s; _v.addScaledVector(c.along, k); }
  r.body?.carry?.(_v.x - r.pos.x, 0, _v.z - r.pos.z); r.pos.x = _v.x; r.pos.z = _v.z; return next ?? c;
}
/** Off it, to a free place on the floor beside it: near is how far along the belt it may be. False if there is none here. */
function ashore(r, c, near = 0.45) {
  const N = r.nav, C = CLASSES[r.cls], y = r.pos.y - BELT.top, ax = c.along.x, az = c.along.z, across = (r.pos.x - c.center.x) * -az + (r.pos.z - c.center.z) * ax; let best = -1, bs = 1e9;
  for (const side of r.id & 1 ? [1, -1] : [-1, 1]) for (let d = BELT.w / 2 + C.R + 0.15; d < BELT.w / 2 + C.R + 1.3; d += 0.35) {
    const x = r.pos.x + -az * (side * d - across), z = r.pos.z + ax * (side * d - across), n = N.nearest(r.cls, x, y, z, near); if (n < 0 || Math.abs(N.y[n] - y) > 0.3 || N.cost[n] > 3 || N.area[r.cls][N.comp[r.cls][n]] < 30) continue; N.nodePos(n, _w); if (r.platform.beltAt(_w) || !N.sees(r.pos.x, r.pos.y + 1, r.pos.z, _w.x, r.pos.y + 1, _w.z) || r.sys.hazards.falls_(r.platform, _w)) continue;
    let s = d + (side === (r.id & 1 ? 1 : -1) ? 0 : 0.6); for (const o of r.sys.alive) if (o !== r && o.platform === r.platform && Math.hypot((o.hop?.to ?? o.pos).x - _w.x, (o.hop?.to ?? o.pos).z - _w.z) < 0.9) s += 1.5; if (s < bs) { bs = s; best = n; }
  }
  if (best < 0) return false; N.nodePos(best, _w); r.startHop(_w.x, _w.y, _w.z); r.hop.pre = 0; r.vel.set(0, 0, 0); return true;
}
/** Is the head of a tall one about to meet the lintel of an air door? */
const lintels = new WeakMap();
function low(r, c) {
  const C = CLASSES[r.cls], P = r.platform, tall = r.def.height ?? C.h; if (!c?.speed || tall <= BELT.head) return false; let L = lintels.get(P); if (!L) lintels.set(P, (L = P.colliders.filter((k) => k.kind === 'bulkhead' && k.def?.part === 'lintel')));
  for (const k of L) { const dx = k.center.x - r.pos.x, dz = k.center.z - r.pos.z, ax = c.along.x, az = c.along.z, s = (dx * ax + dz * az) * Math.sign(c.speed), half = Math.abs(ax) * k.half.x + Math.abs(az) * k.half.z; if (s > 0 && s < half + C.R + 0.35 && Math.abs(dx * az - dz * ax) < 1.5 && k.center.y - k.half.y < r.pos.y + tall) return true; } return false;
}
/** One tick of a robot that rides in. True once it stands on the floor. */
export function riding(r, dt) {
  const b = r.belt; if (r.hop) { r.fall.down = r.down = false; r._hopping(dt); if (r.hop) return false; r.fall.down = r.down = true; r.belt = null; return true; }
  if (low(r, b.on)) { /* it gets off in front of the door, or holds on to the frame until there is room */ b.still += dt; r.real.set(0, 0, 0); r.vel.set(0, 0, 0); ashore(r, b.on, 2.5); return false; }
  const c = (b.on = carry(r, dt, b.on)); if (!c) { r.belt = null; return true; } /* somebody has knocked it off */ const v = c.speed * b.inn; r.real.set(0, 0, 0); r.vel.set(0, 0, 0); /* it stands still: the legs have nothing to do */ if (dt > 0) r.yaw = wrapPi(r.yaw + clamp(wrapPi(r.bearing - r.yaw), -r.def.turn * dt, r.def.turn * dt));
  if (!r.end) b.rode += v * dt; b.still = Math.abs(v) < 0.3 || r.end ? b.still + dt : 0; if ((v > 0.3 && b.rode >= RIDE.in) || b.still > RIDE.still) ashore(r, c, b.still > RIDE.still ? 1.2 : 0.45); return false;
}
/** Everybody else: carried while they stand on one, off it once they have noticed. */
export function conveyed(r, dt) {
  if (r.def.flies || r.airborne || r.hop || r.riding || dt <= 0) return; const c = carry(r, dt); if (!c) { r.beltT = 0; return; } r.beltT += dt; if (!r.alive || r.stun > 0 || r.mode !== 'live') return;
  if (r.beltT > (r.def.reflex ?? 0.6) * 1.6 / Math.sqrt(r.ctx.difficulty.tempo) && ashore(r, c, 0.8)) { r.beltT = 0; r.needPath = r.going; }
}
