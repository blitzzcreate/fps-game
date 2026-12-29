// Small helpers shared by the FX systems. Nothing in here allocates per call.
import { Vector3 } from 'three';

let s = 0x2f6e2b1;
/** Fast deterministic random for visuals (reseed with seedFx for repeatable captures). */
export function rnd() { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const seedFx = (v) => { s = v | 0; };
export const rr = (a, b) => a + (b - a) * rnd();
export const ri = (a, b) => a + Math.floor((b - a + 1) * rnd());
/** Range or constant: [a, b] picks between them. */
export const pick = (v) => (typeof v === 'number' ? v : v[0] + (v[1] - v[0]) * rnd());

const _t = new Vector3(), _b = new Vector3();
/** Any unit vector perpendicular to n. */
export function perp(n, out) { if (Math.abs(n.y) < 0.9) out.set(n.z, 0, -n.x); else out.set(0, -n.z, n.y); return out.normalize(); }
/** Random direction inside a cone. spread 0 = along dir, 1 = hemisphere, 2 = whole sphere. */
export function cone(dir, spread, out) {
  const z = 1 - rnd() * spread, r = Math.sqrt(Math.max(0, 1 - z * z)), a = rnd() * 6.2831853; perp(dir, _t); _b.crossVectors(dir, _t);
  const c = Math.cos(a) * r, d = Math.sin(a) * r; return out.set(dir.x * z + _t.x * c + _b.x * d, dir.y * z + _t.y * c + _b.y * d, dir.z * z + _t.z * c + _b.z * d);
}
/** Random direction in the plane perpendicular to n. */
export function disc(n, out) { const a = rnd() * 6.2831853; perp(n, _t); _b.crossVectors(n, _t); const c = Math.cos(a), d = Math.sin(a); return out.set(_t.x * c + _b.x * d, _t.y * c + _b.y * d, _t.z * c + _b.z * d); }
/** Offset inside a unit sphere. */
export function ball(out) { do out.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); while (out.lengthSq() > 1); return out; }

const _lo = new Vector3(), _ld = new Vector3(), _n = new Vector3();
function hitsBounds(o, d, b, max) {
  let t0 = 0, t1 = max; const ox = o.x, oy = o.y, oz = o.z, dx = d.x, dy = d.y, dz = d.z;
  if (Math.abs(dx) < 1e-9) { if (ox < b.min.x || ox > b.max.x) return false; } else { let a = (b.min.x - ox) / dx, c = (b.max.x - ox) / dx; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return false; }
  if (Math.abs(dy) < 1e-9) { if (oy < b.min.y || oy > b.max.y) return false; } else { let a = (b.min.y - oy) / dy, c = (b.max.y - oy) / dy; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return false; }
  if (Math.abs(dz) < 1e-9) { if (oz < b.min.z || oz > b.max.z) return false; } else { let a = (b.min.z - oz) / dz, c = (b.max.z - oz) / dz; if (a > c) { const q = a; a = c; c = q; } if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return false; }
  return true;
}
/** Allocation-free "is something big between p and the sun" test against platform colliders. Windows let it through, frosted partitions (part 'screen') do not. */
export function inSun(physics, p, sunDir) {
  for (const P of physics.platforms) {
    if (!P.enabled) continue; _lo.copy(p).applyMatrix4(P.inv); _ld.copy(sunDir).transformDirection(P.inv); if (!hitsBounds(_lo, _ld, P.bounds, 60)) continue;
    for (const c of P.colliders) { if (!c.enabled || !c.solid || (c.kind === 'window' && (c.part ?? c.def?.part) !== 'screen')) continue; const h = c.half; if (h.x * h.y + h.y * h.z + h.x * h.z < 0.5) continue; if (hitsBounds(_lo, _ld, c.aabb, 60) && c.ray(_lo, _ld, 60, _n) >= 0) return false; }
  }
  return true;
}
/** Height of the walkable surface under p (allocation-free, colliders only), or the salt. Writes the platform to floorHit.platform. */
export const floorHit = { y: 0, platform: null, edge: 99, surface: 'salt', /** It is a collider that moves by itself. */ dynamic: false, /** 400 m of air: there is nothing under it (y is then -1e4). */ open: false };
/** Higher than this over the ground nothing counts as lying on it: the airship is 400 m up, and whatever goes over her side is gone. */
export const ALOFT = 250;
const DOWN = new Vector3(0, -1, 0);
/** A heap of fallen roof stands in the game as a cylinder and is drawn as a mound: how much lower its surface is at a point (local). */
export function heapDip(c, p) { if (c.kind !== 'fall' || c.type !== 'cyl') return 0; const q = ((p.x - c.center.x) ** 2 + (p.z - c.center.z) ** 2) / (c.half.x * c.half.x); return c.half.y * 2 * Math.min(0.75, 0.03 + 0.65 * q * q); }
export function floorUnder(physics, p, max = 40) {
  floorHit.y = physics.groundY; floorHit.platform = null; floorHit.edge = 99; floorHit.surface = 'salt'; floorHit.dynamic = floorHit.open = false; if (p.y - physics.groundY > ALOFT) { floorHit.y = -1e4; floorHit.surface = ''; floorHit.open = true; } let best = Math.min(max, p.y - physics.groundY + 0.001);
  for (const P of physics.platforms) {
    if (!P.enabled) continue; _lo.copy(p).applyMatrix4(P.inv); _lo.y += 0.05; const b = P.bounds; if (_lo.x < b.min.x || _lo.x > b.max.x || _lo.z < b.min.z || _lo.z > b.max.z) continue; _ld.copy(DOWN).transformDirection(P.inv);
    for (const c of P.colliders) { if (!c.enabled || !c.solid) continue; const a = c.aabb; if (_lo.x < a.min.x || _lo.x > a.max.x || _lo.z < a.min.z || _lo.z > a.max.z) continue; const t = c.ray(_lo, _ld, best + 0.05, _n); if (t >= 0 && t - 0.05 < best) { best = t - 0.05; floorHit.y = p.y - best - heapDip(c, _lo); floorHit.platform = P; floorHit.open = false; floorHit.surface = c.surface; floorHit.dynamic = c.tags.length > 0 && c.tags.includes('dynamic'); floorHit.edge = c.rotated ? 99 : Math.min(a.max.x - _lo.x, _lo.x - a.min.x, a.max.z - _lo.z, _lo.z - a.min.z); } }
  }
  return floorHit;
}
/** Resolve a platform given as an object, an id or nothing. */
export const asPlatform = (ctx, p) => (!p ? null : typeof p === 'string' ? ctx.convoy.get(p) ?? null : p.matrix && p.inv ? p : null);
/** Turn any colour input (hex, css string, [r,g,b], Color) into a linear triple in out. */
export function colorTo(c, out, tmp) { if (c === undefined || c === null) return out; if (Array.isArray(c)) { out[0] = c[0]; out[1] = c[1]; out[2] = c[2]; } else if (c.isColor) { out[0] = c.r; out[1] = c.g; out[2] = c.b; } else { tmp.set(c); out[0] = tmp.r; out[1] = tmp.g; out[2] = tmp.b; } return out; }
