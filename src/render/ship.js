// Light inside the Underwriter (part seven), for every lit material: lighting.js puts it into three.js's chunks. The hull is a round body of doped cloth, open in the bow and half open under the tail.
//   - The sky of the environment map does not come in. In its place stand an even fill (what is left after many bounces off silver cloth) and the glow of the cover, stronger on the side the sun or the moon stands on.
//   - The sun comes in only where the shadow map says so. Where the map knows nothing, the inside of the ship is dark, not lit.
// A point on the cloth itself is asked for a little way along its normal, so one skin can be bright outside and dim inside without two materials.
// Any standard material may call hpCover(world, inward) in its shader for the glow of the cloth seen from inside. None of this is a three.js light.
import { SHIP } from '../world/layout.js';

/** Uniforms: three vec4 at the end of uHpLight, from this slot on. */ export const SHIP_SLOT = 9;
/** Where the inside ends towards the bow, and from where to where the covers are off under the tail, world z; how much of the closed hull is left there. */
export const INSIDE = { front: -88, tail: [54, 66], half: 0.5, /** The keel is squarer than the round body: half width of its shell, from, to (world y), front, rear. */ keel: { x: 15.3, y0: 399.6, y1: 413.8, z0: -16.3, z1: 60 } };
/** How far along its normal a surface asks, metres. */ export const PROBE = 0.7;
const f = (x) => x.toFixed(3), [T0] = SHIP.taper, K = INSIDE.keel;

export const SHIP_GLSL = /* glsl */`
#ifndef HP_SHIP
#define HP_SHIP
// 9: even light inside the hull, 1 = the ship is there   10: glow of the cover where the light stands on it, -   11: direction to the light, level, -
/** How far inside the closed hull a world point is: 0 outside, 1 between the cells. */
float hpShipIn(vec3 p) {
  if (uHpLight[9].w <= 0.0 || p.z < ${f(INSIDE.front - 2)} || p.z > ${f(SHIP.tail)}) return 0.0; float k = max((p.z - ${f(T0)}) / ${f(SHIP.tail - T0)}, 0.0), d = ${f(SHIP.r)} * sqrt(max(1.0 - k * k, 0.0)) - length(p.xy - vec2(0.0, ${f(SHIP.axis)}));
  d = max(d, min(min(${f(K.x)} - abs(p.x), min(p.y - ${f(K.y0)}, ${f(K.y1)} - p.y)), min(p.z - ${f(K.z0)}, ${f(K.z1)} - p.z)));
  return uHpLight[9].w * smoothstep(0.0, 0.35, d) * smoothstep(${f(INSIDE.front - 2)}, ${f(INSIDE.front + 2)}, p.z) * mix(1.0, ${f(INSIDE.half)}, smoothstep(${f(INSIDE.tail[0])}, ${f(INSIDE.tail[1])}, p.z));
}
/** Light that arrives at p from the cloth all round, on a surface facing n, as a radiance. */
vec3 hpShipLight(vec3 p, vec3 n) { vec3 L = uHpLight[11].xyz; float side = clamp(0.5 + dot(p.xz, L.xz) / ${f(SHIP.r * 1.4)}, 0.0, 1.0); return uHpLight[9].rgb * (0.90 + 0.22 * n.y) + uHpLight[10].rgb * (0.45 + 0.55 * dot(n, L)) * (0.35 + 0.65 * side); }
/** Radiance of the cover itself, seen from inside at p. n points into the ship. */
vec3 hpCover(vec3 p, vec3 n) { float k = clamp(0.5 - 0.5 * dot(n, uHpLight[11].xyz), 0.0, 1.0); return uHpLight[9].rgb * 0.45 + uHpLight[10].rgb * (0.12 + 0.88 * k * k); }
/** Sunlight at p: s is what the shadow map says (light, how much it knows), sun what would arrive without a ship. */
float hpShipSun(vec2 s, vec3 p, vec3 n, float sun) { float k = hpShipIn(p + n * ${f(PROBE)}); return k <= 0.0 ? sun : mix(sun, max(s.x - (1.0 - s.y), 0.0), min(k * 2.0, 1.0)); }
#endif
`;

/** What setShip() was given last, for the CPU. */
export const ship = { on: 0, fill: [0, 0, 0], cover: [0, 0, 0], /** Red, green and blue added up of the light outside, to compare with. */ open: 1 };
/** uniforms: the array behind uHpLight. on: 0..1, or null for no ship. Colours are linear radiance, sun the direction to the key light. */
export function setShip(uniforms, o) {
  const i = SHIP_SLOT * 4; ship.on = o ? o.on ?? 1 : 0; if (!ship.on) { uniforms[i + 3] = 0; return; } const { fill, cover, sun, open = 1 } = o, l = Math.hypot(sun.x, sun.z) || 1; ship.fill = fill; ship.cover = cover; ship.open = open;
  uniforms[i] = fill[0]; uniforms[i + 1] = fill[1]; uniforms[i + 2] = fill[2]; uniforms[i + 3] = ship.on; uniforms[i + 4] = cover[0]; uniforms[i + 5] = cover[1]; uniforms[i + 6] = cover[2]; uniforms[i + 8] = sun.x / l; uniforms[i + 9] = 0; uniforms[i + 10] = sun.z / l;
}
const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** CPU version of hpShipIn(). */
export function shipIn(p) {
  if (!ship.on || p.z < INSIDE.front - 2 || p.z > SHIP.tail) return 0; const k = Math.max((p.z - T0) / (SHIP.tail - T0), 0), d = SHIP.r * Math.sqrt(Math.max(1 - k * k, 0)) - Math.hypot(p.x, p.y - SHIP.axis), e = Math.min(K.x - Math.abs(p.x), p.y - K.y0, K.y1 - p.y, p.z - K.z0, K.z1 - p.z);
  return ship.on * s(0, 0.35, Math.max(d, e)) * s(INSIDE.front - 2, INSIDE.front + 2, p.z) * (1 + (INSIDE.half - 1) * s(INSIDE.tail[0], INSIDE.tail[1], p.z));
}
/** Light inside the hull on a surface facing every way at once, as a radiance: for the hands and for effects. */
export const shipLight = (out = [0, 0, 0]) => { for (let i = 0; i < 3; i++) out[i] = ship.fill[i] * 0.9 + ship.cover[i] * 0.3; return out; };
