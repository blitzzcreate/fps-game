// What robots know about the yard's roads and points (train 3): where a road runs, whether a line crosses it, who is on it, and where to stand to throw a lever.
import { TRACK_HALF } from '../world/layout.js';

const tracks = (P) => P.def?.tracks ?? [];
/** Distance from a point on the floor to one road. */
export function offRoad(P, id, x, z) {
  const t = tracks(P).find((q) => q.id === id); let best = Infinity; if (!t) return best; for (let i = 1; i < t.pts.length; i++) { const [ax, az] = t.pts[i - 1], [bx, bz] = t.pts[i], dx = bx - ax, dz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - ax - k * dx, z - az - k * dz)); } return best;
}
/** Is the point in the way of a wagon on this road? */
export const onRoad = (P, id, x, z) => offRoad(P, id, x, z) < TRACK_HALF;
/** The road that the straight line from a to b crosses, or null. prefer: ids that are looked at first. */
export function crosses(P, ax, az, bx, bz, prefer = null) {
  const side = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); let any = null;
  for (const t of tracks(P)) for (let i = 1; i < t.pts.length; i++) { const [cx, cz] = t.pts[i - 1], [dx, dz] = t.pts[i]; if (side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) >= 0 || side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) >= 0) continue; if (!prefer || prefer.has(t.id)) return t.id; any ??= t.id; } return any;
}
/** Where a robot of a class stands to work the lever of a set of points: {x, y, z, lx, lz}, or null. Off the roads if there is a choice. */
export function leverSpot(nav, d, key, from) {
  const P = nav.P, m = P.markers.get(d.lever)?.pos; if (!m) return null; let best = null, bs = 1e9;
  for (const R of [0.86, 1.14]) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = m.x + Math.sin(a) * R, z = m.z + Math.cos(a) * R, y = nav.floor(x, z, m.y, 0.3, 0.3); if (y !== y || !nav.fits(key, x, y, z)) continue; let s = Math.hypot(x - from.x, z - from.z) * 0.4 + (R - 0.86) * 5; for (const t of tracks(P)) if (offRoad(P, t.id, x, z) < TRACK_HALF + 0.4) { s += 12; break; } for (const q of nav.rails) if (q.dist(x, z) < 0.42) { s += 40; break; } if (s < bs) { bs = s; best = { x, y, z, lx: m.x, lz: m.z }; } }
  return best;
}
