// Cars of the hoists as robots see them: which one to get on, where it can be left. And the passengers: robots that hoists.send() brings up in a car. They stand still on it and step off at the first storey
// where it stops; only ushers ever get on one by themselves (usher.js).
import { Vector3 } from 'three';
import { LIFT } from '../world/layout.js';

const _v = new Vector3(), _w = new Vector3();
const PLACES = [[0, 0], [-0.62, -0.5], [0.62, 0.5], [-0.62, 0.5], [0.62, -0.5]];
const idOf = (p) => p?.id ?? p;
export const gone = (c) => !c || c.state === 'gone' || !c.vehicle?.enabled;
export const falls = (c) => c.state === 'falling' || c.state === 'fallen';

/** The hoist with this id in a hall: the entry of hoists.list, or null. */
export const hoistOf = (ctx, P, id) => ctx.convoyArt?.hoists?.list?.find((h) => h.id === idOf(id) && idOf(h.platform) === P.id) ?? null;
export const carsOf = (ctx, h) => ctx.convoyArt.hoists.cars.filter((c) => c.hoist === h || (idOf(c.hoist) === h.id && idOf(c.platform) === idOf(h.platform)));
/** A car that somebody can appear on: of an endless chain one that is out of sight below the floor, or else the lowest that comes up. */
export function carOf(ctx, h, alone = true) {
  const free = carsOf(ctx, h).filter((c) => !gone(c) && !falls(c) && c.state !== 'winding' && !(alone && ctx.enemies?.system?.alive.some((r) => r.car === c))); if (h.kind !== 'paternoster') return free[0] ?? null;
  const P = ctx.convoy.get(idOf(h.platform)), late = (c) => { P.toLocal(c.pos, _v); const x = _v.x - h.def.x, y = _v.y - h.def.y0; return x < 0.3 ? Math.max(0, 1 + y) : 40 - y; }; return free.sort((a, b) => late(a) - late(b))[0] ?? null;
}
/** The landings of a hoist, one for every storey and side, from the markers of the hall: [{x, y, z}]. */
export function landings(P, id) { const out = []; for (const m of P.markers.values()) if (m.type === 'stop' && m.hoist === id && m.side === 'car' && !out.some((s) => Math.abs(s.y - m.pos.y) < 0.3 && Math.abs(s.x - m.pos.x) < 1)) out.push({ x: m.pos.x, y: m.pos.y, z: m.pos.z }); return out; }

/** The car that comes up from below with somebody at this place on it (hoists.send), hall space; null if there is none. */
export function under(ctx, P, pos) { for (const c of ctx.convoyArt?.hoists?.cars ?? []) { if (idOf(c.platform) !== P.id || c.sent !== 'up' || gone(c)) continue; P.toLocal(c.pos, _v); if (Math.abs(_v.x - pos.x) < 1 && Math.abs(_v.z - pos.z) < 1 && Math.abs(_v.y - pos.y) < 0.5) return c; } return null; }

/** Put a robot that has just been made on a car. */
export function load(r, car, berth = null) { r.cargo = car; r.berth = berth ?? PLACES[r.sys.alive.filter((q) => q !== r && q.cargo === car).length % PLACES.length]; /** Where it was last put: the hoist moves its passengers as well, and the feet have to know. */ r.stood = r.pos.clone(); r.intr = 'lift'; r.fall = { down: true, t: 9 }; r.down = true; r.legs_ = landings(r.platform, idOf(car.hoist)); }
/** One tick of a passenger. True once it stands on the floor of the hall. */
export function carried(r, dt) {
  if (r.hop) { r.fall.down = r.down = false; r._hopping(dt); if (r.hop) return false; r.fall.down = r.down = true; r.cargo = null; r.floorY = undefined; return true; } const c = r.cargo; if (!gone(c)) {
    r.platform.toLocal(c.vehicle.position, _v); _v.x += r.berth[0]; _v.z += r.berth[1]; const p = r.stood, dy = _v.y - p.y; r.body?.carry?.(_v.x - p.x, dy, _v.z - p.z); p.copy(_v); r.pos.copy(_v); r.vy = dt > 0 ? dy / dt : 0; if (c.state === 'fallen') { r.die({ type: 'melee', weapon: 'lift', team: r.by === 'player' ? 'player' : 'neutral', source: 'lift', amount: r.maxHealth, point: r.centre(new Vector3()), dir: new Vector3(0, -1, 0), zone: 'body' }); return false; } if (c.state !== 'dwell') return false; }
  // The car stands level with a storey (or has been taken away): off it, to a free place by the landing.
  const N = r.nav; let best = null, bs = 1e9; for (const s of r.legs_) { const d = Math.abs(s.y - r.pos.y) * 3 + Math.hypot(s.x - r.pos.x, s.z - r.pos.z); if (d < bs && (gone(c) || Math.abs(s.y - r.pos.y) < 0.3)) { bs = d; best = s; } } if (!best) return jump(r, c);
  const away = Math.hypot(best.x - r.pos.x + r.berth[0], best.z - r.pos.z + r.berth[1]) || 1, ax = (best.x - r.pos.x + r.berth[0]) / away, az = (best.z - r.pos.z + r.berth[1]) / away; let n = -1; for (const k of [0.8, 0]) { n = N.nearest(r.cls, best.x + ax * k * Math.abs(r.berth[1]) + az * r.berth[0] * 1.4, best.y, best.z + az * k * Math.abs(r.berth[1]) - ax * r.berth[0] * 1.4, 1.3); if (n >= 0 && Math.abs(N.y[n] - best.y) < 0.3) break; n = -1; }
  if (n < 0) return false; N.nodePos(n, _w); r.startHop(_w.x, _w.y, _w.z); r.hop.pre = 0; return false;
}
/** A hoist without a landing (the one before the dais): down to the floor beside it. */
function jump(r, c) {
  const N = r.nav, p = r.pos; for (let i = 0; i < 24; i++) { const a = (i % 12) * 0.524 + r.id, R = i < 12 ? 2.6 : 3.8, x = p.x + Math.sin(a) * R, z = p.z + Math.cos(a) * R, y = N.floor(x, z, p.y, 0.3, 9); if (y !== y) continue; const n = N.nearest(r.cls, x, y, z, 0.6); if (n < 0 || Math.abs(N.y[n] - y) > 0.3 || N.cost[n] > 2.5) continue; N.nodePos(n, _w); r.startHop(_w.x, _w.y, _w.z); r.hop.pre = 0; r.hop.T = Math.max(r.hop.T, 0.4 + 0.09 * (p.y - _w.y)); return false; }
  if (gone(c)) r.die({ type: 'script' }); return false;
}
/** Half the width of the cars of a hoist. */
export const half = (h) => (h.kind === 'paternoster' ? LIFT.pater : LIFT.car) / 2;
