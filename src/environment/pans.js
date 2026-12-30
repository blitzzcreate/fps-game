// The pan fields behind Basin Nine as a plan (part ten): where the clay banks run and what lies between them. World metres; the works stand in the strip that is left out in the middle, the pipe track comes to them along x = TRACK.x. The ground shader draws it (PANS_GLSL), flats.js puts things on the banks (panAt): both are made from the same numbers.
import { STATION } from '../world/layout.js';

/** Width and length of a pan with its bank, the middle causeway on either side of x 0, the row the works begin and end at, where the fields end towards the town; how many columns and rows there are. */
export const PLAN = { w: 38, l: 161 / 3, mid: 2, z0: -852, z1: -530, end: -530 + 322 / 3, cols: 36, rows: 46 };
/** The pipe track from the brine works: middle, half its width. */ export const TRACK = { x: 10.5, half: 5 };
/** Half the width of a bank; every third one is a causeway for carts, and so much wider. */ export const BANK = 1.5, WIDE = 1.3;
const f = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : `${s}.0`; }, P = PLAN;
if (STATION.z !== -640) console.warn('[pans] the works have moved: PLAN no longer fits');

/** panAt(P): x metres from the middle of the nearest bank (wide ones already taken off), or -1: trodden ground of the works and the track, -2: no pans; y: which pan it is, 0..1. */
export const PANS_GLSL = /* glsl */`
#define BANK ${f(BANK)}
float panHash(vec2 i) { return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453); }
vec2 panAt(vec2 p) {
  float ax = abs(p.x) - ${f(P.mid)}; vec2 S = vec2(${f(P.w)}, ${f(P.l)}), c = vec2(ax, p.y - ${f(P.z1)}) / S, i = floor(c), n = floor(c + 0.5), q = abs(c - n) * S; if (p.y > ${f(P.end)}) return vec2(-2.0, 0.0); if (ax < 0.0) return p.y < ${f(P.z0)} ? vec2(max(${f(P.mid)} + ax, 0.0) * 0.5, 0.0) : vec2(-1.0, 0.0);
  if (i.x < 0.5 && p.y > ${f(P.z0)} && p.y <= ${f(P.z1)}) return vec2(-1.0, 0.0); float side = p.x < 0.0 ? 57.0 : 0.0, out_ = max(i.x / ${f(P.cols)}, -i.y / ${f(P.rows)}); if (out_ > 0.35 && panHash(floor(i / 3.0) + vec2(side + 7.0, 3.0)) < (out_ - 0.35) * 1.7) return vec2(-2.0, 0.0);
  q -= ${f(WIDE)} * vec2(mod(n.x, 3.0) < 0.5 ? 1.0 : 0.0, mod(n.y, 3.0) < 0.5 ? 1.0 : 0.0); float e = max(min(q.x, q.y), 0.0); if (p.y > ${f(P.z1)}) { float t = abs(p.x - ${f(TRACK.x)}) - ${f(TRACK.half - BANK)}; if (t < 0.0) return vec2(-1.0, 0.0); e = min(e, t); } return vec2(e, panHash(i + side));
}`;
const fr = (v) => v - Math.floor(v), hash = (x, z) => fr(Math.sin(x * 127.1 + z * 311.7) * 43758.5453);
/** The same in JS: [metres from the bank | -1 | -2, which pan]. */
export function panAt(x, z) {
  const ax = Math.abs(x) - P.mid; if (z > P.end) return [-2, 0]; if (ax < 0) return z < P.z0 ? [Math.max(P.mid + ax, 0) * 0.5, 0] : [-1, 0]; const cx = ax / P.w, cz = (z - P.z1) / P.l, ix = Math.floor(cx), iz = Math.floor(cz), nx = Math.floor(cx + 0.5), nz = Math.floor(cz + 0.5);
  if (ix < 0.5 && z > P.z0 && z <= P.z1) return [-1, 0]; const side = x < 0 ? 57 : 0, out = Math.max(ix / P.cols, -iz / P.rows); if (out > 0.35 && hash(Math.floor(ix / 3) + side + 7, Math.floor(iz / 3) + 3) < (out - 0.35) * 1.7) return [-2, 0]; const mod3 = (n) => ((n % 3) + 3) % 3 === 0;
  let e = Math.max(0, Math.min(Math.abs(cx - nx) * P.w - (mod3(nx) ? WIDE : 0), Math.abs(cz - nz) * P.l - (mod3(nz) ? WIDE : 0))); if (z > P.z1) { const t = Math.abs(x - TRACK.x) - TRACK.half + BANK; if (t < 0) return [-1, 0]; e = Math.min(e, t); } return [e, hash(ix + side, iz + side)];
}
/** Places on a bank where nothing is in the way: the crossings of the causeways and the middles of the banks along x, near the works first. [x, z, along: the way the bank runs, crossing] */
export function bankSpots(reach = 560) {
  const out = []; for (const s of [-1, 1]) for (let i = 1; i * P.w < reach; i++) for (let k = -26; k <= 1; k++) { const x = s * (P.mid + i * P.w), z = P.z1 + k * P.l; for (const [dz, cross] of [[0, true], [P.l / 2, false]]) if (z + dz < P.end - 6 && panAt(x, z + dz)[0] >= 0 && Math.abs(z + dz + 690) < reach) out.push([x, z + dz, Math.PI / 2, cross, i, k]); } return out.sort((a, b) => Math.hypot(a[0], a[1] + 690) - Math.hypot(b[0], b[1] + 690));
}
