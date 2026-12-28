// Light inside Head Office, shared by every lit material (lighting.js puts it into three.js's chunks). The open sky of the environment map does not come in; instead each hall gets
//   - the sky through its two rows of windows: a soft light from the side, strongest at the wall and falling off across the hall,
//   - the sun's own patches thrown back up by the floor: warm, from below, strongest low down on the side the sun does not come from,
//   - an even fill, what is left after many bounces off concrete and paper, and, when the blinds are down, the ink-blue emergency lamps along the walls;
//   - and reflections of the windows, as bright bars standing in the marble where they belong (the environment map knows nothing of walls).
// The sun itself is the shadow map's business. Where the map knows nothing, the inside of the tower is dark, not lit. Blinds are cut here and not in the map: their slats are far finer than its texels.
import { Vector3 } from 'three'; import { CARS5 } from '../world/layout.js';

const N = 17, R = new Float32Array(N * 4);
export const roomUniforms = { uHpRoom: { value: R } };
/** Halls as the light sees them, in world metres, rear to front. first, pitch, count: the regular run of windows (one that stands out of step is left to the shadow map). */
export const HALLS = CARS5.map((c) => {
  const lid = c.colliders.find((k) => k.kind === 'ceiling'), w = c.colliders.filter((k) => /^window_l\d+$/.test(k.name)), z = w.map((k) => k.c[2] + c.at[2]).sort((a, b) => b - a), gaps = z.slice(1).map((v, i) => +(z[i] - v).toFixed(3)), pitch = gaps[0]; let count = 1; while (gaps[count - 1] === pitch) count++;
  const floor = c.at[1] + c.size[1], top = c.at[1] + lid.c[1] - lid.s[1] / 2; return { id: c.id, half: c.size[0] / 2, z0: c.at[2] - c.size[2] / 2, z1: c.at[2] + c.size[2] / 2, floor, top, first: z[0], pitch, count, sill: c.at[1] + w[0].c[1] - w[0].s[1] / 2, head: c.at[1] + w[0].c[1] + w[0].s[1] / 2, width: w[0].s[2], windows: z };
});
const [H0, , , H3] = HALLS;
R.set([HALLS[1].z1, HALLS[2].z1, HALLS[3].z1, 0, H0.z1, H3.z0, 0, H0.width / 2], 0); HALLS.forEach((h, i) => { R.set([h.half, h.floor, h.top - h.floor, h.pitch], 8 + i * 4); R.set([h.first, h.count, h.sill, h.head], 24 + i * 4); });

export const ROOM_GLSL = /* glsl */`
#ifndef HP_ROOM
#define HP_ROOM
// 0: z of the three doors between the halls, 1 = the tower is on stage   1: rear and front end, blinds 0..1 (the last hall), half width of a window
// 2-5: a hall: half width, floor, height, windows' pitch   6-9: its first window, how many, sill, head   10: sky seen through the windows, share of a wall that is window
// 11: fill, how much more of it comes from above   12: light off the sunlit floor, how fast it fades upwards (1/m)   13: emergency lamps, height above the floor   14: direction to the sun, side it comes from   15: walls as a mirror sees them, -   16: -
uniform vec4 uHpRoom[${N}];
/** Which hall a world point is in, or -1. */
int hpHall(vec3 p) {
  if (uHpRoom[0].w <= 0.0 || p.z > uHpRoom[1].x || p.z < uHpRoom[1].y) return -1; int k = p.z > uHpRoom[0].x ? 0 : p.z > uHpRoom[0].y ? 1 : p.z > uHpRoom[0].z ? 2 : 3; vec4 h = uHpRoom[2 + k];
  return abs(p.x) > h.x - 0.12 || p.y < h.y - 0.7 || p.y > h.y + h.z + 0.2 ? -1 : k;
}
/** What the blinds let through towards p: 1 with none down, bright slats with soft edges below them. */
float hpBlinds(vec3 p, int k) {
  float shut = uHpRoom[1].z; if (k != 3 || shut <= 0.0) return 1.0; vec3 L = uHpRoom[14].xyz; float s = sign(L.x), t = (uHpRoom[5].x - 0.2 - s * p.x) / max(s * L.x, 0.05), y = p.y + L.y * t, edge = mix(uHpRoom[9].w, uHpRoom[9].z, shut);
  float f = abs(fract(y / 0.42) - 0.5) * 0.42, w = 0.012 + t * 0.0030; return mix(1.0, 0.96 * smoothstep(0.066 + w, 0.066 - w, f), smoothstep(edge - 0.05, edge + 0.05, y));
}
/** Sunlight at p from what the shadow map says: x light, y how much it knows. */
float hpSunIn(vec2 s, vec3 p) { int k = hpHall(p); return k < 0 ? s.x : max(s.x - (1.0 - s.y), 0.0) * hpBlinds(p, k); }
float hpShutIn(int k) { return k == 3 ? uHpRoom[1].z : 0.0; }
/** Light that arrives at p from everywhere but the sun and the lamps, as a radiance. */
vec3 hpRoomLight(int k, vec3 p, vec3 n) {
  vec4 h = uHpRoom[2 + k], w = uHpRoom[6 + k]; float open = 1.0 - 0.93 * hpShutIn(k), y = max(p.y - h.y, 0.0), a = max(h.x - p.x, 0.0), b = max(h.x + p.x, 0.0), r = 0.45 * h.z; // a: to the right-hand wall, b: to the left-hand one
  float beat = 0.5 + 0.5 * cos((p.z - w.x) * 6.2832 / h.w), i = clamp((w.x - p.z) / h.w, -1.0, w.y), run = smoothstep(-1.0, 0.0, i) * smoothstep(w.y, w.y - 1.0, i); beat = mix(0.35, beat, run);
  vec2 d = vec2(a, b), f = r * r / (r * r + d * d), c = vec2(0.5 + 0.5 * n.x, 0.5 - 0.5 * n.x); f *= c * c * mix(vec2(1.0), vec2(0.45 + 1.1 * beat), smoothstep(vec2(6.0), vec2(0.5), d));
  float up = 0.5 + 0.5 * n.y, lee = 0.5 + 0.5 * clamp(-uHpRoom[14].w * p.x / h.x, -1.0, 1.0); // the sun's patches lie on the far side of the hall
  vec3 e = uHpRoom[10].rgb * uHpRoom[10].w * (f.x + f.y) * open + uHpRoom[11].rgb * mix(1.0 - uHpRoom[11].w, 1.0 + uHpRoom[11].w, up) + uHpRoom[12].rgb * (0.25 + 0.75 * (1.0 - up)) * (0.45 + 0.55 * lee) * exp(-y * uHpRoom[12].w) * mix(1.0, 0.30, hpShutIn(k));
  float q = y - uHpRoom[13].w; vec2 g = 16.0 / (16.0 + d * d); e += uHpRoom[13].rgb * hpShutIn(k) * (0.30 + (c.x * g.x + c.y * g.y) * exp(-q * q * 0.045)); return e;
}
/** What a mirror at p sees in direction r: the windows of the nearer wall where they really stand, or a wall. sky: the open sky in that direction. */
vec3 hpRoomMirror(int k, vec3 p, vec3 r, float rough, vec3 sky) {
  vec4 h = uHpRoom[2 + k], w = uHpRoom[6 + k]; float s = r.x < 0.0 ? -1.0 : 1.0, tx = (h.x - 0.3 - s * p.x) / max(s * r.x, 1e-3), ty = (r.y > 0.0 ? h.y + h.z - p.y : p.y - h.y) / max(abs(r.y), 1e-3); vec3 q = p + r * tx;
  float i = clamp(floor((w.x - q.z) / h.w + 0.5), 0.0, w.y - 1.0), dz = abs(q.z - (w.x - i * h.w)), soft = 0.05 + rough * rough * 0.9 * min(tx, 24.0), hw = uHpRoom[1].w, bar = smoothstep(hw + soft, max(hw - soft, -soft), dz) * min(1.0, hw / (soft * 0.8)) * smoothstep(w.z - soft, w.z + soft, q.y) * smoothstep(w.w + soft, w.w - soft, q.y) * smoothstep(1.15, 0.85, tx / max(ty, 1e-3));
  vec3 wall = uHpRoom[15].rgb * (0.7 + 0.5 * r.y) + uHpRoom[13].rgb * hpShutIn(k) * 0.12; return mix(wall, max(sky, uHpRoom[10].rgb * 0.7), bar * (1.0 - 0.85 * hpShutIn(k)));
}
#endif
`;

/** What setRoom() was given last, for the CPU. */
export const room = { on: false, blind: 0, sky: [0, 0, 0], fill: [0, 0, 0], bounce: [0, 0, 0], ink: [0, 0, 0], share: 0.26, /** Red, green and blue added up of the light outdoors, to compare with. */ open: 1 };
/**
 * The tower on stage, or null. All colours are linear radiance. sky: what stands outside the windows, fill: everywhere, bounce: off the sunlit floor, ink: emergency lamps, which come with the blinds.
 * blind: 0..1, how far the blinds of the last hall are down. sun: direction to the sun. above: how much more of the fill comes from above than from below.
 */
export function setRoom(o) {
  room.on = !!o; R[3] = o ? 1 : 0; if (!o) { R[6] = room.blind = 0; return; } const { sky, fill, bounce, ink, sun, blind = 0, share = 0.26, above = 0.12, fade = 0.085 } = o; Object.assign(room, { blind, sky, fill, bounce, ink, share });
  R[6] = blind; R.set([...sky, share, ...fill, above, ...bounce, fade, ...ink, 3.2, sun.x, sun.y, sun.z, Math.sign(sun.x) || 1, ...fill.map((v, i) => (v + bounce[i] * 0.35) * 0.42), 0], 40);
}
/** The hall a world point is in, or null; also when the tower is not on stage. margin: metres it may be outside. */
export const hallAt = (p, margin = 0) => (room.on ? HALLS.find((h) => p.z <= h.z1 + margin && p.z >= h.z0 - margin && Math.abs(p.x) <= h.half + margin && p.y >= h.floor - 0.7 - margin && p.y <= h.top + 0.2 + margin) ?? null : null);
/** The light at p on a surface facing every way at once, as a radiance: for the hands and for effects. */
export function roomLight(p, out = [0, 0, 0]) {
  const h = hallAt(p, 0.5); if (!h) return null; const last = h === HALLS[3] ? room.blind : 0, r = 0.45 * (h.top - h.floor), f = (d) => (r * r) / (r * r + d * d), w = 0.33 * room.share * (f(Math.max(h.half - p.x, 0)) + f(Math.max(h.half + p.x, 0))) * (1 - 0.93 * last), b = 0.45 * Math.exp(-Math.max(p.y - h.floor, 0) * 0.085) * (1 - 0.7 * last); for (let i = 0; i < 3; i++) out[i] = room.sky[i] * w + room.fill[i] + room.bounce[i] * b + room.ink[i] * last * 0.55; return out;
}
/** Nothing indoors for the next draw (the hands live in a space of their own, round the origin), and back. */
let keep = 0; export const leaveRoom = () => { keep = R[3]; R[3] = 0; }; export const enterRoom = () => { R[3] = keep; };
const _p = new Vector3();
/** Size of the square that holds a hall and a little of what is behind its doors, seen from the light, and its middle. right, up: axes of the light. */
export function fitHall(h, right, up, out) { const e = (v) => Math.abs(v.x) * h.half * 2 + Math.abs(v.y) * (h.top - h.floor + 1) + Math.abs(v.z) * (h.z1 - h.z0); out.copy(_p.set(0, (h.top + h.floor) / 2, (h.z0 + h.z1) / 2)); return Math.max(e(right), e(up)) + 5; }
