// Pure screen maths for the HUD, kept apart from the DOM so it can be tested.
import { Vector3 } from 'three';
const _v = new Vector3();
/** Clockwise angle in radians of a world direction seen from above, relative to where the player looks. 0 is ahead, positive is to the right. */
export const bearing = (dx, dz, yaw) => { const s = Math.sin(yaw), c = Math.cos(yaw); return Math.atan2(dx * c - dz * s, -dx * s - dz * c); };
const _f = new Vector3(), _r = new Vector3();
/** The same for a direction in the world, for somebody who may be standing on a wall or a deckhead: measured round their own up, from where they look. p: ctx.player. */
export function turnTo(p, v) {
  if (!p.up || (p.up.y > 0.999 && !(p.turning > 0))) return bearing(v.x, v.z, p.viewYaw ?? p.yaw); _f.copy(p.forward).addScaledVector(p.up, -p.forward.dot(p.up));
  if (_f.lengthSq() < 0.02) { p.into(_r.copy(v)); return bearing(_r.x, _r.z, p.viewYaw ?? p.yaw); } /* looks along their own up: the yaw of their frame still says which way */ _r.crossVectors(_f, p.up); return Math.atan2(v.dot(_r), v.dot(_f));
}
/** World direction a hit came from (not normalised), or null when it has none (falls). */
export function hitFrom(info, eye, out) { if (info?.origin) return out.subVectors(info.origin, eye); if (info?.dir && info.type !== 'fall') return out.copy(info.dir).negate(); const r = info?.source?.root ?? info?.source?.target?.root; if (r) return out.setFromMatrixPosition(r.matrixWorld).sub(eye); return null; }
/**
 * Where a world point is on screen, clamped to a border when it is outside. Returns {x, y (px), off (outside the border), angle (radians, 0 = up, clockwise), behind}.
 * m: margins {l, r, t, b} in px.
 */
export function project(p, camera, w, h, m, out = {}) {
  _v.copy(p).applyMatrix4(camera.matrixWorldInverse); const behind = _v.z > -0.05, pz = Math.max(0.05, Math.abs(_v.z)), f = 1 / Math.tan((camera.fov * Math.PI) / 360); let nx = (_v.x / pz) * (f / camera.aspect), ny = (_v.y / pz) * f;
  if (behind) { const l = Math.hypot(nx, ny) || 1; nx = (nx / l) * 9; ny = (ny / l) * 9; if (Math.abs(nx) + Math.abs(ny) < 1e-6) ny = -9; }
  let x = nx * w * 0.5, y = -ny * h * 0.5; const x0 = -w / 2 + m.l, x1 = w / 2 - m.r, y0 = -h / 2 + m.t, y1 = h / 2 - m.b; const off = behind || x < x0 || x > x1 || y < y0 || y > y1;
  if (off) { const k = Math.min(x > 0 ? x1 / x : x < 0 ? x0 / x : 1e9, y > 0 ? y1 / y : y < 0 ? y0 / y : 1e9); if (k < 1 || behind) { x *= k; y *= k; } }
  out.x = x + w / 2; out.y = y + h / 2; out.off = off; out.behind = behind; out.angle = Math.atan2(x, -y); return out;
}
/** Radius in HUD units (540 = half the screen height) that a cone of half angle a covers. */
export const coneRadius = (a, fovDeg) => (Math.tan(a) / Math.tan((fovDeg * Math.PI) / 360)) * 540;
/** SVG arc path around the origin from angle a to b (radians, 0 = up, clockwise). */
export const arcPath = (r, a, b) => { const p = (t) => `${(Math.sin(t) * r).toFixed(2)} ${(-Math.cos(t) * r).toFixed(2)}`; return `M${p(a)}A${r} ${r} 0 ${Math.abs(b - a) > Math.PI ? 1 : 0} ${b > a ? 1 : 0} ${p(b)}`; };
/** Crescent at the top of a circle of radius r: spans +-half radians, t thick in the middle, sharp at both ends. */
export const crescent = (r, t, half) => { const x = Math.sin(half) * r, y = -Math.cos(half) * r, s = r * (1 - Math.cos(half)) + t, R = (x * x + s * s) / (2 * s), f = (v) => v.toFixed(2); return `M${f(-x)} ${f(y)}A${f(R)} ${f(R)} 0 0 1 ${f(x)} ${f(y)}A${r} ${r} 0 0 0 ${f(-x)} ${f(y)}Z`; };
