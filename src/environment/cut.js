// What lies round the Cut (part eight): the salt plateau of Basin Nine with the trench of the canal in it, going down twenty metres to the sea; the bluffs; the foreshore with its mud and its creeks; the two moles outside the sea gate; open water; and far out
// on the left, on the flat salt over the sea, the Underwriter where she settled. Town, tower and headframe are the ones of the older parts, put down behind the wharf (CUT_TOWN). World coordinates throughout: world y 0 is the town's street.
// The plateau itself is still the ground shader (ground.js), which leaves a hole wherever the land goes down (HOLE_GLSL): both sides ask the same few numbers.
import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, Vector2, Vector3 } from 'three';
import { CARS8, CUT } from '../world/layout.js'; import { RNG, clamp01, lerp, smoothstep } from '../core/math.js'; import { box, coloured, cyl } from './shapes.js';

/** Where the town's own origin lies and how it is turned, seen from the Cut: the brine works look at the wharf over the last houses, the tower stands to the left of it. x, z, turn about y. */
export const CUT_TOWN = { x: -120, z: 336, turn: Math.PI / 2 };
/** The Underwriter: middle of the wreck, heading. */ export const WRECK = { x: -590, z: -800, yaw: 62 };
/** The plateau breaks off here: rear end of the trench; half width of its floor and of the whole; how deep the bluff over the sea is, front to back; the coast on the axis, far left, far right, and where it bends (|x| from, to). */
const T = { rear: 52, floor: 34, rim: 112, bluff: 62, coast: -222, left: [-1160, 170, 430], right: [-420, 150, 700] };
/** Along the axis: how high the ground outside the walls stands. It keeps below their tops. */
const FALL = [[52, 0], [30, -0.7], [8, -7.2], [-68, -9.2], [-80, -11], [-89, -17.2], [-106, -18.2], [-168, -20.05], [-205, -21.7], [-330, -23.3], [-480, -24.45], [-720, -26.5], [-1300, -34], [-6000, -40]];
const along = (z) => { for (let i = 1; i < FALL.length; i++) if (z >= FALL[i][0]) { const [a, p] = FALL[i], [b, q] = FALL[i - 1]; return lerp(p, q, clamp01((z - a) / (b - a))); } return FALL.at(-1)[1]; };
const coast = (x) => (x < 0 ? lerp(T.coast, T.left[0], smoothstep(T.left[1], T.left[2], -x)) : lerp(T.coast, T.right[0], smoothstep(T.right[1], T.right[2], x))) - 17 * Math.sin(x * 0.021) - 8 * Math.sin(x * 0.057 + 1);
/** Outside the harbour the trench opens into a bay. */ const bay = (z) => Math.min(1.25 * Math.max(0, -146 - z), 130);
/** Share of the plateau at a place, 0..1. */
export const plateau = (x, z) => (z >= T.rear ? 1 : smoothstep(T.floor + bay(z), T.rim + bay(z), Math.abs(x)) * smoothstep(coast(x) - T.bluff, coast(x), z));
/** Where a race leaves the masonry sideways, the ground has long been washed out: [x0, z0, x1, z1], how deep, which way. */
export const GULLIES = CARS8.flatMap((c) => c.gates.filter((g) => g.lane.open && g.lane.dir[0]).map((g) => { const b = c.bywash.find((w) => w.gate === g.id), s = g.lane.dir[0], x = s * c.size[0] / 2, m = (b.rect[1] + b.rect[3]) / 2 + c.at[2]; return { s, x, z: m, floor: b.floor + c.at[1], half: (b.rect[3] - b.rect[1]) / 2 + 4.5, len: 62 }; }));
const HOLES = GULLIES.map((g) => [Math.min(g.x, g.x + g.s * g.len), g.z - g.half, Math.max(g.x, g.x + g.s * g.len), g.z + g.half]);
const n1 = (x, z) => Math.sin(x * 0.31 + 1.7 * Math.sin(z * 0.13)) * Math.sin(z * 0.27 + 1.3 * Math.sin(x * 0.17)), CREEKS = [[0, 0, 1, 1], [-46, -215, 0.55, 2.3], [58, -240, 0.6, 4.1], [-128, -262, 0.5, 5.2], [150, -270, 0.55, 0.7]];
/** Height of the ground at a place of the world. */
export function landAt(x, z) {
  const s = plateau(x, z); let h = along(z) * (1 - s); const rough = 4 * s * (1 - s); h += rough * (0.9 * n1(x * 0.6, z * 0.6) + 0.35 * n1(x * 2.1, z * 2.1)); if (z < -168) h += (1 - s) * smoothstep(-168, -215, z) * (0.20 * n1(x * 0.5, z * 0.5) + 0.09 * n1(x * 1.7 + 4, z * 1.4));
  if (z < -160) for (const [x0, z0, k, ph] of CREEKS) { const t = Math.max(0, z0 ? z0 - z : -168 - z); if (z0 && z > z0) continue; const c = x0 + (z0 ? -Math.sign(x0) * Math.min(t * 0.16, Math.abs(x0) * 0.55) : 0) + smoothstep(z0 ? 0 : 170, 280, t) * 15 * Math.sin(t * 0.021 + ph), w = (z0 ? 1.5 : 7.6) + t * 0.018 * k, d = Math.abs(x - c) / w, deep = z0 ? h - Math.min(1.5, t * 0.03) * k : -25.3; if (d < 2.2) h = Math.min(h, lerp(deep, Math.max(h, deep), smoothstep(0.62, 2.2, d))); }
  for (const g of GULLIES) { const u = (x - g.x) * g.s, d0 = Math.abs(z - g.z) / g.half, d = d0 + 1.1 * d0 * (1 - d0) * n1(x * 0.9 + 3, z * 1.1); if (u < -0.5 || u > g.len || d0 >= 1) continue; const bed = g.floor - 1.6 - 4.6 * smoothstep(0, 9, u); h = Math.min(h, lerp(bed, h, Math.max(smoothstep(0.42, 1, d), smoothstep(g.len * 0.35, g.len, u)))); }
  return h;
}
/** Part nine: under the ice before the sea gate the mud lies this much lower, or it would come up through the floor of the works. */ export const sinkAt = (x, z) => 1.4 * smoothstep(-160, -169, z) * smoothstep(105, 60, Math.abs(x));
const f = (v) => v.toFixed(3);
/** For the ground shader: true where this file draws the land. */
export const HOLE_GLSL = /* glsl */`
bool cutHole(vec2 p) {
  ${HOLES.map((h) => `if (p.x > ${f(h[0])} && p.x < ${f(h[2])} && p.y > ${f(h[1])} && p.y < ${f(h[3])}) return true;`).join('\n  ')}
  if (abs(p.x) < 21.9 && p.y > 55.9 && p.y < 104.0) return true; if (p.y >= ${f(T.rear)}) return false; float c = (p.x < 0.0 ? mix(${f(T.coast)}, ${f(T.left[0])}, smoothstep(${f(T.left[1])}, ${f(T.left[2])}, -p.x)) : mix(${f(T.coast)}, ${f(T.right[0])}, smoothstep(${f(T.right[1])}, ${f(T.right[2])}, p.x))) - 17.0 * sin(p.x * 0.021) - 8.0 * sin(p.x * 0.057 + 1.0), b = min(1.25 * max(0.0, -146.0 - p.y), 130.0);
  return smoothstep(${f(T.floor)} + b, ${f(T.rim)} + b, abs(p.x)) * smoothstep(c - ${f(T.bluff)}, c, p.y) < 0.9985;
}`;

// ── The land as a mesh.
const FOOT = CARS8.map((c) => [-c.size[0] / 2, c.at[2] - c.size[2] / 2, c.size[0] / 2, c.at[2] + c.size[2] / 2]);
/** Lines that lie close where one looks and far apart on the horizon. keep: lines there have to be. */
export const lines = (from, to, step, grow, keep = []) => { const L = [from], s = Math.sign(to - from); let d = step, x = from; while ((to - x) * s > 0) { x += d * s; d *= grow; L.push((to - x) * s > 0 ? x : to); } for (const k of keep) { let b = 0; L.forEach((v, i) => { if (Math.abs(v - k) < Math.abs(L[b] - k)) b = i; }); if (L[b] !== k) { if (Math.abs(L[b] - k) < 0.4 * step) L[b] = k; else L.push(k); } } return [...new Set(L)].sort((a, b) => a - b); };
export const grid = (X, Z, use, height, extra) => {
  const at = new Map(), P = [], E = [], I = [], v = (i, j) => { const k = i * 4096 + j; let n = at.get(k); if (n === undefined) { n = P.length / 3; at.set(k, n); const y = height(X[i], Z[j]); P.push(X[i], y, Z[j]); extra?.(E, X[i], Z[j]); } return n; };
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) if (use(X[i], Z[j], X[i + 1], Z[j + 1])) { const a = v(i, j), b = v(i, j + 1), c = v(i + 1, j + 1), d = v(i + 1, j); (i + j) & 1 ? I.push(a, b, c, a, c, d) : I.push(a, b, d, b, c, d); } return { P, E, I };
};
export const geo = (P, I) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); return g; };
/** Is this cell under the masonry? */
const under = (x0, z0, x1, z1) => FOOT.some((q) => x0 >= q[0] - 0.01 && x1 <= q[2] + 0.01 && z0 >= q[1] - 0.01 && z1 <= q[3] + 0.01);
export function landGeometry() {
  const half = lines(0, 6000, 4.5, 1.075, [22, 26, 32]), X = [...half.slice(1).map((x) => -x).reverse(), ...half], Z = [...lines(T.rear, -168, 5.5, 1), ...lines(-168, -1700, 5, 1.052).slice(0, -1)].concat(CARS8.map((c) => c.at[2] - c.size[2] / 2).filter((z) => z < T.rear)); Z.push(55.9); const z = [...new Set(Z)].sort((a, b) => a - b).filter((v, i, L) => !i || v - L[i - 1] > 0.3 || FOOT.some((q) => q[1] === v));
  const main = grid(X, z, (x0, z0, x1, z1) => !under(x0, z0, x1, z1) && Math.min(plateau(x0, z0), plateau(x1, z0), plateau(x0, z1), plateau(x1, z1)) < 0.9992, (x, q) => landAt(x, q) - 0.004), P = main.P, I = main.I;
  for (const g of GULLIES) { const X2 = Array.from({ length: 17 }, (_, i) => g.x + g.s * g.len * (i / 16) ** 1.5).sort((a, b) => a - b), Z2 = Array.from({ length: 11 }, (_, i) => g.z + g.half * (i / 5 - 1)), q = grid(X2, Z2, () => true, (x, w) => landAt(x, w) + 0.004), o = P.length / 3; if (g.z < T.rear - 10) continue; P.push(...q.P); for (const i of q.I) I.push(i + o); } // the ones beside the wharf lie in the plateau
  const G = geo(P, I), N = new Float32Array(P.length), e = 0.7; for (let i = 0; i < P.length; i += 3) { const x = P[i], q = P[i + 2], dx = (landAt(x + e, q) - landAt(x - e, q)) / (2 * e), dz = (landAt(x, q + e) - landAt(x, q - e)) / (2 * e), l = 1 / Math.hypot(dx, 1, dz); N[i] = -dx * l; N[i + 1] = l; N[i + 2] = -dz * l; } G.setAttribute('normal', new BufferAttribute(N, 3)); G.computeBoundingSphere(); return G;
}
export function seaGeometry() {
  const half = lines(0, 5900, 7, 1.11), X = [...half.slice(1).map((x) => -x).reverse(), ...half], Z = lines(-168, -5900, 5, 1.075), { P, E, I } = grid(X, Z, (x0, z0, x1, z1) => Math.min(landAt(x0, z0), landAt(x1, z0), landAt(x0, z1), landAt(x1, z1)) < CUT.sea.high + 0.4, () => 0, (e, x, z) => e.push(landAt(x, z))), g = geo(P, I); g.setAttribute('bed', new BufferAttribute(new Float32Array(E), 1)); const n = new Float32Array(P.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new BufferAttribute(n, 3)); return g;
}

const swap = (s, a, b) => { if (!s.includes(a)) console.warn('[cut] three.js changed:', a); return s.replace(a, b); };
/** Salt on top, bands of clay and old crust in the bluffs, and below the high-water mark mud: grey-brown, rippled, with water standing in it, which is what shines when the tide is out. */
function landMaterial(u) {
  const m = new MeshStandardMaterial({ roughness: 0.95 }); m.name = 'env_cut_land'; m.customProgramCacheKey = () => 'env_cut_land'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u); s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nvarying vec3 vAt, vUpN; uniform float uSink;'), '#include <begin_vertex>', '#include <begin_vertex>\nif (uSink > 0.0) transformed.y -= uSink * 1.4 * smoothstep(-160.0, -169.0, position.z) * smoothstep(105.0, 60.0, abs(position.x)); vAt = transformed; vUpN = normal;');
    s.fragmentShader = swap(swap(swap(swap(swap(s.fragmentShader, '#include <common>', '#include <common>\nvarying vec3 vAt, vUpN; uniform sampler2D tMacro, tCrust, tGrain; uniform float uSea; uniform vec2 uAway; float gRough = 0.95; vec2 gTilt = vec2(0.0);'), '#include <map_fragment>', /* glsl */`{
	vec2 P = vAt.xz; float d = length(vAt + vec3(uAway.x, 0.0, uAway.y) - cameraPosition), near = smoothstep(90.0, 10.0, d), steep = 1.0 - smoothstep(0.80, 0.97, normalize(vUpN).y); vec4 m1 = texture2D(tMacro, P / 173.0), m2 = texture2D(tMacro, P.yx / 47.0 + 0.31), cr = texture2D(tCrust, P / 24.0), gr = texture2D(tGrain, P / 1.6);
	float y = vAt.y + (m2.r - 0.5) * 0.5, tone = (cr.a - 0.5) * 0.55 + (gr.a - 0.5) * 0.35 * near; vec3 salt = mix(vec3(0.78, 0.765, 0.735), vec3(0.60, 0.565, 0.51), smoothstep(0.35, 0.8, m1.r)) * (0.86 + 0.5 * tone);
	float band = texture2D(tMacro, vec2(vAt.y * 0.031 + m1.a * 0.03, 0.37 + P.x * 0.00035)).a, thin = texture2D(tMacro, vec2(vAt.y * 0.17, 0.11)).g; vec3 clay = mix(vec3(0.30, 0.255, 0.20), vec3(0.50, 0.46, 0.40), smoothstep(0.35, 0.65, band)) * (0.72 + 0.5 * thin) * (0.85 + 0.6 * tone); vec3 c = mix(salt, clay, steep * 0.85); c *= mix(1.0, 0.80, smoothstep(-1.0, -10.0, y) * (1.0 - steep));
	gTilt = (cr.xy * 2.0 - 1.0) * 0.6 + (gr.xy * 2.0 - 1.0) * 0.4 * near;
	float mud = smoothstep(${f(CUT.sea.high + 0.35)}, ${f(CUT.sea.high - 0.55)}, y); if (mud > 0.0) { // ripple marks, runnels, pools
		vec2 w = P + (m2.ab - 0.5) * 9.0; float rip = sin(w.y * 4.4 + sin(w.x * 0.55) * 1.6 + m2.g * 9.0), pool = smoothstep(0.47, 0.60, m2.b * 0.45 + m1.g * 0.35 + (0.5 - cr.b) * 0.40 - 0.02), film = smoothstep(uSea + 1.1, uSea + 0.05, vAt.y);
		vec3 s2 = mix(vec3(0.155, 0.132, 0.108), vec3(0.092, 0.083, 0.074), smoothstep(0.3, 0.7, m1.b)) * (0.88 + 0.5 * tone); s2 = mix(s2, vec3(0.42, 0.40, 0.36), 0.35 * smoothstep(0.72, 0.9, cr.b) * smoothstep(-24.0, -21.0, y)); pool = max(pool, film * 0.9);
		float wreck = smoothstep(0.35, 0.0, abs(y - ${f(CUT.sea.high + 0.05)})) * smoothstep(0.45, 0.7, m2.a); s2 = mix(s2, vec3(0.035, 0.040, 0.026), wreck * 0.8); // the line of weed
		c = mix(c, mix(s2, s2 * 0.42, pool), mud); gTilt = mix(gTilt, mix(gTilt * 0.35 + vec2(0.05, 0.20) * rip * near, vec2(0.0), pool), mud); gRough = mix(0.95, mix(0.42, 0.20, pool), mud); }
	diffuseColor.rgb = c; }`), '#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;'), '#include <normal_fragment_maps>', 'normal = normalize(normal + mat3(viewMatrix) * vec3(-gTilt.x, 0.0, -gTilt.y));'), '#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(0.16)); // the light of the first hour is a wide band, not a point: no sun in the mud before there is one'); }; return m;
}

// ── What stands on it.
const STONE = 0x8c877b, STONE2 = 0x6c6860, CRUST = 0xcfc9ba, OAK = 0x2b241c, IRON = 0x3a3835, TAR = 0x1d1916, WHITE = 0xc9c4b6;
/** The moles: from the front corners of the harbour out to their heads, x, z; where the lamps on them stand. */
export const MOLES = [-1, 1].map((s) => ({ a: [s * 37, -166], b: [s * 27, -352] }));
export const MOLE_TOP = -18.7;
/** Lamps outside: two at the heads of the moles, which are higher, and three along each. [x, y, z, power] */
export const MOLE_LAMPS = MOLES.flatMap(({ a, b }) => [[b[0], MOLE_TOP + 7.7, b[1], 2.2], ...[0.2, 0.47, 0.74].map((t) => [lerp(a[0], b[0], t), MOLE_TOP + 4.1, lerp(a[1], b[1], t), 0.8])]);
/** frozen: as part nine sees them, in the ice: without the moles, where the works stand now, and the marks in the way of them. */
export function props(frozen = false) {
  const P = [], put = (g, c) => P.push([g, c]), r = new RNG(1888);
  for (const { a, b } of frozen ? [] : MOLES) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, s = Math.sign(a[0]);
    // Courses of stone, each a little narrower, then the coping, a parapet on the weather side, bollards, lamp posts, the round head with its beacon.
    for (const [w, y0, y1, c] of [[9.4, -28, -22.6, STONE2], [8.0, -22.6, -20.2, STONE2], [7.0, -20.2, MOLE_TOP - 0.4, STONE], [7.4, MOLE_TOP - 0.4, MOLE_TOP, CRUST]]) put(box(w, y1 - y0, L, mx, (y0 + y1) / 2, mz, 0, ry), c);
    put(box(0.9, 1.2, L, mx + s * 3.0, MOLE_TOP + 0.6, mz, 0, ry), STONE); put(box(1.1, 0.2, L, mx + s * 3.0, MOLE_TOP + 1.3, mz, 0, ry), CRUST); for (let i = 1; i < 14; i++) { const t = i / 14, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t); put(cyl(0.3, 0.8, 7, x - s * 2.9, MOLE_TOP + 0.4, z), IRON); if (i % 2) for (const y of [-21, -23.4]) put(box(0.35, 2.2, 0.35, x - s * 3.9, y + 0.7, z), OAK); }
    put(cyl(7.2, 6.4, 20, b[0], -24.8, b[1]), STONE2); put(cyl(6.2, 3, 20, b[0], MOLE_TOP - 1.5, b[1]), STONE); put(cyl(6.5, 0.4, 20, b[0], MOLE_TOP - 0.1, b[1]), CRUST); put(cyl(1.25, 6.2, 12, b[0], MOLE_TOP + 3.1, b[1]), WHITE); put(cyl(1.28, 1.2, 12, b[0], MOLE_TOP + 3.4, b[1]), 0x7d2a1c); put(cyl(1.75, 0.2, 12, b[0], MOLE_TOP + 6.3, b[1]), IRON); for (let i = 0; i < 6; i++) { const q = (i / 6) * 6.283; put(box(0.09, 1.6, 0.09, b[0] + Math.cos(q) * 0.85, MOLE_TOP + 7.2, b[1] + Math.sin(q) * 0.85), IRON); } const cap = new CylinderGeometry(0.12, 1.25, 0.8, 12); put(cap.translate(b[0], MOLE_TOP + 8.4, b[1]), IRON);
  }
  for (const [x, y, z] of frozen ? [] : MOLE_LAMPS) if (y < MOLE_TOP + 5) { put(cyl(0.09, 4, 6, x, MOLE_TOP + 2, z), IRON); put(box(0.42, 0.12, 0.42, x, y + 0.32, z), IRON); }
  // The channel goes on between withies; the ribs of old barges lie on the mud; groynes against the drift; a bell buoy at the end of it.
  for (let i = frozen ? 9 : 0; i < 18; i++) { const z = -372 - i * 21, s = i & 1 ? 1 : -1, x = s * (11 + i * 0.5) + r.range(-1, 1), y = landAt(x, z); put(cyl(0.11, 8.4, 5, x, y + 3.2, z, r.range(-0.09, 0.09), 0, r.range(-0.09, 0.09)), OAK); if (s > 0) put(box(0.9, 0.7, 0.08, x, y + 7, z), 0x7d2a1c); else put(box(0.7, 0.9, 0.08, x, y + 7, z, 0, 0, 0.78), WHITE); }
  for (const [x, z, ry, l, h] of [[-78, -262, 0.5, 19, 0.16], [94, -236, -0.8, 17, -0.2], [118, -318, 1.9, 21, 0.12], [-140, -330, 2.4, 18, -0.1]]) { const y = landAt(x, z) - 0.5, g = []; g.push([box(0.4, 0.5, l, 0, 0.2, 0), TAR]); for (let i = 0; i < 11; i++) { const w = 2.4 * Math.sqrt(Math.max(0.08, 1 - ((i - 5) / 5.6) ** 2)), q = (i / 10 - 0.5) * l * 0.96; for (const s of [-1, 1]) if (r.next() < 0.86) { const top = r.range(1.3, 2.8); g.push([box(0.16, top, 0.2, s * w, top / 2 + 0.2, q, 0, 0, -s * 0.16), TAR], [box(w, 0.14, 0.2, s * w * 0.5, 0.35, q), TAR]); } } for (const s of [-1, 1]) g.push([box(0.1, 0.55, l * 0.6, s * 2.3, 0.9, l * 0.1, 0, 0, -s * 0.2), OAK]); for (const [q, c] of g) put(q.rotateZ(h).rotateY(ry).translate(x, y, z), c); }
  for (const [x, z, ry] of [[-70, -196, 0.15], [-104, -204, 0.1], [72, -196, -0.12], [108, -206, -0.2], [146, -222, -0.25]]) for (let i = 0; i < 13; i++) { const q = i * 2.6, px = x + Math.sin(ry) * q, pz = z - Math.cos(ry) * q; put(cyl(0.17, 3.4, 5, px, landAt(px, pz) + 0.5 - i * 0.03, pz, 0, 0, r.range(-0.06, 0.06)), OAK); if (i % 2 === 0) put(box(0.12, 0.3, 5.0, px, landAt(px, pz) + 1.2, pz - 1.2, 0, -ry), OAK); }
  return coloured(P);
}
/** A bell buoy that lies on the tide. */
export const buoy = () => coloured([[cyl(1.3, 1.1, 12, 0, 0.1, 0), 0x7d2a1c], [cyl(1.36, 0.2, 12, 0, 0.55, 0), IRON], ...[0, 1, 2, 3].map((i) => [box(0.1, 3.4, 0.1, Math.cos(i * 1.571) * 0.62, 2.1, Math.sin(i * 1.571) * 0.62, Math.sin(i * 1.571) * -0.2, 0, Math.cos(i * 1.571) * 0.2), IRON]), [cyl(0.36, 0.5, 8, 0, 2.5, 0), 0x6f5a2c], [cyl(0.5, 0.12, 8, 0, 3.75, 0), IRON]]);
export const BUOY = [17, -560];

export class CutScene {
  /** tex: {tMacro, tCrust, tGrain} as uniforms (the ground's own pictures); water: ctx.render.water. */
  constructor(group, { tex = {}, water = null } = {}) {
    this.root = new Group(); this.root.name = 'env_cut'; this.root.visible = false; group.add(this.root); this.share = -1; this.u = { tMacro: tex.tMacro ?? { value: null }, tCrust: tex.tCrust ?? { value: null }, tGrain: tex.tGrain ?? { value: null }, /** Level of the sea now, world y. */ uSea: { value: CUT.sea.high }, /** Part nine (works.js): 1 lowers the mud under the ice (sinkAt); how far the whole of it is moved, x and z. */ uSink: { value: 0 }, uAway: { value: new Vector2() } };
    const add = (n, g, m, o = {}) => { const q = new Mesh(g, m); q.name = `env_cut_${n}`; q.receiveShadow = true; Object.assign(q, o); this.root.add(q); return q; }; this.paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 });
    this.land = add('land', landGeometry(), landMaterial(this.u), { frustumCulled: false, renderOrder: 890 }); this.props = add('props', props(), this.paint, { castShadow: false }); this.buoy = add('buoy', buoy(), this.paint); this.buoy.position.set(BUOY[0], CUT.sea.high, BUOY[1]);
    this.sea = add('sea', seaGeometry(), water?.material({ tint: 0x070d10, foam: 0, sea: true }) ?? new MeshStandardMaterial({ color: 0x05090b, roughness: 0.1 }), { frustumCulled: false, renderOrder: 940 }); this.wreck = null; this.lamps = MOLE_LAMPS.map(([x, y, z, power]) => ({ pos: new Vector3(x, y, z), color: new Color(1, 0.80, 0.54), power }));
  }
  /** The Underwriter: scene of convoy/ship_far.glb. Only what lies on the salt is wanted. */
  use(scene) { const s = scene?.getObjectByName('settled'); if (!s || this.wreck) return; const g = new Group(); g.name = 'env_cut_wreck'; g.add(s); s.visible = true; s.traverse((o) => { o.visible = true; if (o.isMesh) { o.castShadow = false; o.frustumCulled = true; } }); g.position.set(WRECK.x, -0.4, WRECK.z); g.rotation.y = (WRECK.yaw * Math.PI) / 180; this.wreck = g; this.root.add(g); g.updateMatrixWorld(true); }
  /** Part nine: the sea is ice (works.js draws it and what stands in it), and all of this lies off, seen from the mole. */
  freeze(on, off) { if (on === !!this.frozen) return; this.frozen = on; { /* what lies under the ice need not be drawn */ const g = this.land.geometry, y = g.attributes.position.array; if (!this.whole) { this.whole = g.index; const I = this.whole.array, D = []; for (let i = 0; i < I.length; i += 3) if (Math.max(...[0, 1, 2].map((k) => y[I[i + k] * 3 + 1])) > CUT.sea.high - 0.7) D.push(I[i], I[i + 1], I[i + 2]); this.dry = new BufferAttribute(new (I.constructor)(D), 1); } g.setIndex(on ? this.dry : this.whole); } this.sea.visible = this.props.visible = this.buoy.visible = !on; this.u.uSink.value = on ? 1 : 0; this.u.uAway.value.set(on ? off[0] : 0, on ? off[1] : 0); this.root.position.set(on ? off[0] : 0, 0, on ? off[1] : 0); this.root.updateMatrixWorld(true); }
  /** share: 0..1 of the whole. */
  show(share) { if (share === this.share) return; this.share = share; this.root.visible = share > 0.001; this.root.scale.y = share >= 1 ? 1 : Math.max(smoothstep(0, 1, share), 1e-3); this.root.updateMatrixWorld(true); }
  update(t, sea) { if (!this.root.visible) return; this.u.uSea.value = sea; this.sea.position.y = sea; const bed = landAt(...BUOY), b = this.buoy; b.position.y = Math.max(sea + 0.07 * Math.sin(t * 0.9), bed + 0.45); b.rotation.set(0.05 * Math.sin(t * 0.8), 0, 0.06 * Math.sin(t * 1.1 + 1)); }
}
/** Four corners for an instanced card. lists: name -> [numbers per instance, flat array]. */
export const cards = (lists, n) => { const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const k in lists) g.setAttribute(k, new InstancedBufferAttribute(new Float32Array(lists[k][1]), lists[k][0])); g.instanceCount = n; return g; };
