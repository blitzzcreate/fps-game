// What lies round the ice works (part nine): the sea, frozen to the horizon in the shape it had, with the swell held in it, pressure ridges and a few dark leads; what was afloat and stands in it now; the works beyond the pond: engine house, stack, the end of the mole
// and its light. Behind lies the Cut of part eight (cut.js, moved by OFF, and convoy/cut_far with the Receiver where it stopped) and above it the town, all under rime (rime.js). World coordinates; the four sections fill FOOT9 and draw what is inside themselves.
// swell(), LEADS and the shader say the same thing twice: change both, the test looks.
import { BufferAttribute, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { CARS9, WD, WORKS } from '../world/layout.js'; import { RNG, clamp01, lerp, smoothstep } from '../core/math.js'; import { boxUV, sharedTexture } from '../render/materials.js'; import { box, coloured, cyl } from './shapes.js'; import { buoy, geo, grid, landAt, lines, props, sinkAt } from './cut.js'; import { OFF, rimeAll, rimeU, rimed } from './rime.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SEA = WORKS.sea, QUAY = WORKS.y + WD, f = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : `${s}.0`; };
/** The sections, world metres: [x0, z0, x1, z1]; the first starts at the sea gate, the last ends at the engine house. */
export const FOOT9 = CARS9.map((c) => [c.at[0] - c.size[0] / 2, c.at[2] - c.size[2] / 2, c.at[0] + c.size[0] / 2, c.at[2] + c.size[2] / 2]);
const Z1 = Math.max(...FOOT9.map((q) => q[3])), Z0 = Math.min(...FOOT9.map((q) => q[1])), HALF = Math.max(...FOOT9.map((q) => q[2]));
/** The end of the mole, behind the engine house, and where its light and the stack stand: x, z, height over the world. */
export const END = Z0 - 84, LIGHT = [-21, Z0 - 74, 8.2], STACK = [15, Z0 - 19, 23.5];
/** Height of the land by the shore, as part nine has it (world x, z). */ export const shoreAt = (x, z) => landAt(x - OFF[0], z - OFF[1]) - sinkAt(x - OFF[0], z - OFF[1]);
/** Metres to the works. */ const away = (x, z) => Math.hypot(Math.max(Math.abs(x) - HALF, 0), Math.max(END - z, z - Z1, 0));

/** Three swells, one over the other: [height, length, across, along, bend, how the bend runs over x and z, phase]. The last is too short for the mesh and only shades. */
export const SWELL = [[0.60, 46, 0.28, 0.96, 1.3, 0.011, 0.004, 0], [0.31, 31, -0.22, 0.975, 1.1, 0.017, -0.006, 2], [0.085, 17, 0.55, 0.835, 0.9, 0.023, 0.013, 4.1]];
/** Height of the held swell over the level of the sea, before the shore and the works take it down. n: how many of the three. */
export const swell = (x, z, n = 3) => { let h = 0; for (let i = 0; i < n; i++) { const [a, l, dx, dz, b, bx, bz, p] = SWELL[i], t = ((x * dx + z * dz) * Math.PI * 2) / l + b * Math.sin(x * bx + z * bz + p) + p; h += a * (Math.sin(t) - 0.2 * Math.cos(2 * t)); } return h; };
/** What is left of it at a place: nothing along the works and where it is shallow. */ export const held = (x, z, bed = shoreAt(x, z)) => smoothstep(3, 75, away(x, z)) * smoothstep(-20.9, -23.4, bed);
/** Cracks that have opened: middle x, z; direction; half the length; half the width; how they wind: metres, per metre, phase. */
export const LEADS = [[-86, -36, 0.06, -0.9982, 150, 3.6, 11, 0.031, 0.4], [196, -196, 0.86, -0.51, 170, 4.2, 15, 0.024, 2.1], [190, -490, 0.985, 0.17, 460, 8, 30, 0.0105, 1.0], [-168, -400, 0.12, -0.9928, 230, 6, 22, 0.016, 3.3], [112, 8, 0.72, -0.694, 78, 2.6, 7, 0.05, 5.0]];
const bend = (t, L) => L[6] * (Math.sin(t * L[7] + L[8]) + 0.34 * Math.sin(t * L[7] * 3.1 + 2 * L[8]) + 0.12 * Math.sin(t * L[7] * 9.7 + L[8]));
/** A place in a lead: t metres along it. */ export const leadAt = (L, t) => { const u = bend(t, L); return [L[0] + L[2] * t - L[3] * u, L[1] + L[3] * t + L[2] * u]; };
/** Metres to the nearest open water, less than 0 in it (roughly: measured across the lead). */
export const toLead = (x, z) => { let d = 1e3; for (const L of LEADS) { const px = x - L[0], pz = z - L[1], t = px * L[2] + pz * L[3], n = pz * L[2] - px * L[3]; d = Math.min(d, Math.abs(n - bend(t, L)) - L[5] * (0.8 + 0.4 * Math.sin(t * 0.061 + L[8])) * (1 - smoothstep(L[4] * 0.55, L[4], Math.abs(t))) + 3 * smoothstep(L[4] * 0.85, L[4], Math.abs(t))); } return d; };

const SEA_GLSL = /* glsl */`
float iceSwell(vec2 p, vec3 k) { float h = 0.0, t; ${SWELL.map(([a, l, dx, dz, b, bx, bz, ph], i) => `t = dot(p, vec2(${f((dx * Math.PI * 2) / l)}, ${f((dz * Math.PI * 2) / l)})) + ${f(b)} * sin(dot(p, vec2(${f(bx)}, ${f(bz)})) + ${f(ph)}) + ${f(ph)}; h += k.${'xyz'[i]} * ${f(a)} * (sin(t) - 0.2 * cos(2.0 * t));`).join(' ')} return h; }
float iceLead(vec2 p) { float d = 1e3; vec2 q; float t, n, e; ${LEADS.map((L) => `q = p - vec2(${f(L[0])}, ${f(L[1])}); t = dot(q, vec2(${f(L[2])}, ${f(L[3])})); if (abs(t) < ${f(L[4] * 1.02)}) { n = q.y * ${f(L[2])} - q.x * ${f(L[3])}; e = smoothstep(${f(L[4] * 0.55)}, ${f(L[4])}, abs(t)); d = min(d, abs(n - ${f(L[6])} * (sin(t * ${f(L[7])} + ${f(L[8])}) + 0.34 * sin(t * ${f(L[7] * 3.1)} + ${f(2 * L[8])}) + 0.12 * sin(t * ${f(L[7] * 9.7)} + ${f(L[8])}))) - ${f(L[5])} * (0.8 + 0.4 * sin(t * 0.061 + ${f(L[8])})) * (1.0 - e) + 3.0 * smoothstep(${f(L[4] * 0.85)}, ${f(L[4])}, abs(t))); }`).join('\n\t')} return d; }`;
const swap = (s, a, b) => { if (!s.includes(a)) console.warn('[works] three.js changed:', a); return s.replace(a, b); };
/** The frozen sea. Attribute `lie`: height of the ground under it, what is left of the swell, metres to the works. */
function seaMaterial(u) {
  const m = new MeshStandardMaterial({ roughness: 0.8 }); m.name = 'env_works_sea'; m.customProgramCacheKey = () => 'env_works_sea'; m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, rimeU); s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec3 lie; varying vec3 vAt, vLie;'), '#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vLie = lie;');
    s.fragmentShader = swap(swap(swap(swap(swap(s.fragmentShader, '#include <common>', `#include <common>\nvarying vec3 vAt, vLie; uniform sampler2D tIce, tRime, tGrain; uniform vec4 uRime; float gRough = 0.8, gDull = 0.0; vec3 gUp = vec3(0.0, 1.0, 0.0); ${SEA_GLSL}`), '#include <map_fragment>', /* glsl */`{
	vec2 P = vAt.xz, dx = dFdx(P), dy = dFdy(P); vec3 ray = vAt + vec3(0.0, ${f(SEA)}, 0.0) - cameraPosition; float d = length(ray), foot = max(length(dx), length(dy)), near = smoothstep(45.0, 5.0, d), melt = uRime.z; vec3 V = -ray / d;
	vec4 m1 = texture2D(tRime, P / 331.0), m2 = texture2D(tRime, P.yx / 71.0 + 0.31); vec2 Q = P + (m2.ab - 0.5) * 2.2, R = vec2(0.809 * Q.x + 0.588 * Q.y, 0.809 * Q.y - 0.588 * Q.x); vec4 a = texture2D(tIce, Q / 48.0), b = texture2D(tIce, R / 131.0 + 0.37), g = texture2D(tGrain, P / 1.6);
	// The swell as it stood: the slope is worked out here, because the mesh is far too coarse for the light to run over it. What gets shorter than a pixel fades out.
	vec3 k = smoothstep(vec3(${SWELL.map((w) => f(w[1] * 0.55)).join(', ')}), vec3(${SWELL.map((w) => f(w[1] * 0.16)).join(', ')}), vec3(foot)); float h0 = iceSwell(P, k); vec2 sw = vec2(iceSwell(P + vec2(0.7, 0.0), k) - h0, iceSwell(P + vec2(0.0, 0.7), k) - h0) / 0.7 * vLie.y * 2.4; // steeper than the mesh: the sun is too high to draw it otherwise
	// Rime lies in the hollows and behind the crests, in tails; the crests are blown bare and one looks into the ice there. Against stone and along the shore it is heaped.
	float bank = smoothstep(5.0, 0.4, vLie.z + (m2.r - 0.5) * 3.0), shore = smoothstep(${f(SEA - 1.0)}, ${f(SEA - 0.25)}, vLie.x + (b.b - 0.5) * 0.7), lie = a.b * 0.50 + b.b * 0.40 + (m1.r - 0.5) * 0.34 - h0 * vLie.y * 0.30 + sw.y * 0.55;
	float fur = smoothstep(0.375 + 0.21 * melt, 0.475 + 0.21 * melt, lie + 0.5 * max(bank, shore) + (g.b - 0.5) * 0.26 * near);
	float lead = iceLead(P + (m2.ab - 0.5) * 5.0) + (b.b - 0.5) * 3.0 + (a.b - 0.5) * 3.5 + (g.b - 0.5) * 0.9 * near, open = smoothstep(0.35 + foot, -0.35 - foot, lead) * step(5.0, vLie.z), young = smoothstep(7.0, 0.5, lead + (b.b - 0.5) * 12.0) * (1.0 - open), lip = smoothstep(1.7, 0.5, lead) * (1.0 - open) * smoothstep(0.30, 0.62, a.b);
	fur = clamp(fur * (1.0 - 0.75 * young) + lip, 0.0, 1.0);
	// Clear ice: black-green, and what is in it lies deeper than its face.
	vec2 in_ = -V.xz / max(V.y + 0.35, 0.3); vec4 deep = texture2D(tIce, (Q + in_ * 0.32) / 48.0), deeper = texture2D(tIce, (R + in_.yx * 0.5) / 29.0 + 0.6); float crack = max(a.a, 0.6 * deep.a) + 0.35 * deeper.a; vec3 ice = mix(vec3(0.011, 0.023, 0.024), vec3(0.042, 0.070, 0.078), smoothstep(0.35, 0.75, m1.b + 0.3 * (b.a - 0.2))) + vec3(0.20, 0.25, 0.28) * crack; ice = mix(ice, vec3(0.085, 0.115, 0.125), young * 0.8);
	vec3 white = vec3(0.69, 0.765, 0.85) * (0.88 + 0.20 * m2.r + 0.16 * (g.a - 0.5) * near + 0.12 * (a.b - 0.5)) * mix(vec3(1.0), mix(vec3(0.74, 0.82, 0.94), vec3(1.10, 1.09, 1.06), smoothstep(-0.5, 0.6, h0)), vLie.y); /* less sky down in the troughs */ vec3 c = mix(ice, white, fur);
	float pool = smoothstep(0.58, 0.46, lie) * melt; c = mix(c, vec3(0.030, 0.052, 0.058), pool * 0.7); c = mix(c, vec3(0.0035, 0.0065, 0.0075), open); diffuseColor.rgb = c;
	vec2 tilt = -(a.xy * 2.0 - 1.0) * vec2(1.0, -1.0) * mix(0.30, 0.55, fur) * smoothstep(0.5, 0.05, foot) - (g.xy * 2.0 - 1.0) * 0.65 * near * fur; tilt *= 1.0 - max(open, pool); gUp = normalize(vec3(-sw.x * (1.0 - open) - tilt.x, 1.0, -sw.y * (1.0 - open) - tilt.y));
	gRough = mix(mix(0.13, 0.30, crack), 0.84, fur); gRough = mix(gRough, 0.09, max(open, pool)); gRough = mix(gRough, max(gRough, 0.34), smoothstep(0.1, 1.0, foot)); gDull = max(open * 0.86, 0.55 * (1.0 - fur)); }`), '#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;'), '#include <normal_fragment_maps>', 'normal = normalize(mat3(viewMatrix) * gUp);'), '#include <aomap_fragment>', /* glsl */`#include <aomap_fragment>
	reflectedLight.indirectSpecular *= 1.0 - gDull; reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.6)); // dark is what tells open water and thin ice: they mirror less of the low sky than they should`); }; return m;
}
export function seaIceGeometry() {
  const edge = [...new Set(FOOT9.map((q) => q[2]))], half = [...edge, ...lines(0, 5900, 7.5, 1.15).filter((x) => edge.every((k) => Math.abs(k - x) > 1.5))].sort((a, b) => a - b), X = [...half.slice(1).map((x) => -x).reverse(), ...half], Z = [...new Set([...lines(Z1, Z0, 6, 1, FOOT9.map((q) => q[1])), ...lines(Z0, -5900, 6.5, 1.13)])].sort((a, b) => a - b), bed = new Map(), at = (x, z) => { const k = `${x},${z}`; let v = bed.get(k); if (v === undefined) bed.set(k, (v = shoreAt(x, z))); return v; };
  const inside = (x0, z0, x1, z1) => FOOT9.some((q) => x0 >= q[0] - 0.01 && x1 <= q[2] + 0.01 && z0 >= q[1] - 0.01 && z1 <= q[3] + 0.01), { P, E, I } = grid(X, Z, (x0, z0, x1, z1) => !inside(x0, z0, x1, z1) && Math.min(at(x0, z0), at(x1, z0), at(x0, z1), at(x1, z1)) < SEA + 0.3, (x, z) => swell(x, z, 2) * held(x, z, at(x, z)), (e, x, z) => e.push(at(x, z), held(x, z, at(x, z)), away(x, z)));
  const g = geo(P, I), n = new Float32Array(P.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; g.setAttribute('normal', new BufferAttribute(n, 3)); g.setAttribute('lie', new BufferAttribute(new Float32Array(E), 3)); g.computeBoundingSphere(); return g;
}

// ── Ridges: where the ice was pushed together, slabs a hand to an arm thick stand on edge in long low walls.
/** Lines of them: points [x, z], how high, how far from one slab to the next. */
export const RIDGES = [
  { h: 1.25, step: 0.62, pts: [[-26.5, 101], [-27.6, 70], [-26.4, 40], [-28, 14], [-34, -14], [-49, -44], [-58, -82], [-54, -124], [-66, -168]] }, { h: 1.7, step: 0.95, pts: [[-72, 62], [-112, 34], [-134, -12], [-178, -40], [-206, -96], [-262, -122]] }, { h: 1.5, step: 0.85, pts: [[34, 84], [47, 52], [44, 16], [66, -22], [72, -66], [101, -100], [108, -150], [146, -186]] },
  { h: 1.9, step: 1.25, pts: [[-118, -212], [-62, -262], [-16, -318], [44, -330], [92, -372], [164, -366]] }, { h: 2.8, step: 9, pts: [[-560, -300], [-420, -392], [-300, -420], [-190, -520], [-60, -560], [90, -640], [250, -610], [420, -700]] }, { h: 2.4, step: 5.5, pts: [[170, 70], [260, 8], [300, -90], [420, -160], [520, -300]] }, { h: 4.6, step: 15, pts: [[-1200, -900], [-820, -1050], [-420, -980], [-60, -1180], [360, -1120], [700, -1300], [1150, -1240]] },
];
/** A broken slab, lying: four or five ragged corners, a metre and a half across, a third thick. */
function floe(seed) {
  const r = new RNG(seed), n = 4 + (seed & 1), P = [], C = []; for (let i = 0; i < n; i++) { const a = ((i + r.range(-0.3, 0.3)) / n) * 6.283, d = r.range(0.55, 0.95); C.push([Math.cos(a) * d, Math.sin(a) * d * 0.75]); }
  /* without an underside, which nobody sees */ const v = ([x, z], y) => [x * (y < 0 ? 0.93 : 1), y, z * (y < 0 ? 0.93 : 1)], T = 0.16; for (let i = 0; i < n; i++) { const a = C[i], b = C[(i + 1) % n]; P.push(...v(a, -T), ...v(a, T), ...v(b, T), ...v(a, -T), ...v(b, T), ...v(b, -T)); if (i > 1) P.push(...v(C[i], T), ...v(C[i - 1], T), ...v(C[0], T)); }
  const g = geo(P, [...Array(P.length / 3).keys()]).toNonIndexed(); g.computeVertexNormals(); return g;
}
const _m = new Matrix4(), _q = new Quaternion(), _e = new Euler(), _p = new Vector3(), _s = new Vector3();
/** Every slab: [x, y, z, rx, ry, rz, size]. They thin out here and there, and never lie in a lead, on land or in the works. */
export function slabs({ h, step, pts }, seed) {
  const r = new RNG(seed), out = []; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L; for (let t = r.next() * step; t < L; t += step * r.range(0.6, 1.4)) {
    const s = L * i + t, k = 0.72 + 0.38 * Math.sin(s * 0.083 + seed) + 0.25 * Math.sin(s * 0.31), u = r.range(-1, 1), w = 3.4 * Math.sin(s * 0.045 + seed) * (h > 1.3 ? 1 : 0.3) + u * h * 0.9; if (k < 0.2) continue; const x = lerp(ax, bx, t / L) + nx * w, z = lerp(az, bz, t / L) + nz * w; if (away(x, z) < 1.6 || toLead(x, z) < 2 || shoreAt(x, z) > SEA - 0.5) continue;
    const core = r.next() < 0.6 * (1 - Math.abs(u)), size = h * r.range(0.42, 0.95) * (0.55 + 0.45 * k), up = core ? r.range(0.7, 1.35) : r.range(0.05, 0.6); out.push([x, SEA + swell(x, z, 2) * held(x, z) + (core ? size * 0.42 : size * 0.12) * Math.sin(up) + 0.05, z, up * Math.cos(r.range(-0.8, 0.8)), Math.atan2(nx, nz) + r.range(-0.7, 0.7) + (r.next() < 0.5 ? 3.14 : 0), r.range(-0.35, 0.35), size]); } } return out;
}

/** The heap under them: a low ragged bank along each line, so that the slabs stick out of something. */
export function heaps() {
  const P = [], I = []; RIDGES.forEach(({ h, pts }, n) => { const r = new RNG(300 + n), step = h > 2 ? 16 : 4.6; let last = -1; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L, m = Math.ceil(L / step); for (let j = i > 1 ? 1 : 0; j <= m; j++) {
    const t = (j / m) * L, s = L * i + t, k = 0.72 + 0.38 * Math.sin(s * 0.083 + 40 + n) + 0.25 * Math.sin(s * 0.31), off = 3.4 * Math.sin(s * 0.045 + 40 + n) * (h > 1.3 ? 1 : 0.3), x = lerp(ax, bx, t / L) + nx * off, z = lerp(az, bz, t / L) + nz * off, w = h * (1.2 + r.next()), up = k > 0.15 && away(x, z) > w + 0.4 && toLead(x, z) > w && shoreAt(x, z) < SEA - 0.5 ? h * 0.42 * clamp01(k) * r.range(0.25, 1.55) : -0.5, y = SEA + swell(x, z, 2) * held(x, z), o = P.length / 3;
    P.push(x - nx * w, y - 0.3, z - nz * w, x + nx * r.range(-0.3, 0.3) * h, y + up, z + nz * r.range(-0.3, 0.3) * h, x + nx * w, y - 0.3, z + nz * w); if (last >= 0) I.push(last, o, last + 1, o, o + 1, last + 1, last + 1, o + 1, last + 2, o + 1, o + 2, last + 2); last = o; } } });
  const g = geo(P, I).toNonIndexed(); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}

// ── What men have put there.
const STONE = 0x8c877b, STONE2 = 0x6c6860, CRUST = 0xb9b7b0, OAK = 0x2b241c, IRON = 0x2f2e2c, TAR = 0x1d1916, WHITE = 0xc9c4b6, RED = 0x7d2a1c, SLATE = 0x3f4448, GREEN = 0x2f4a48;
/** A drifter lying in the ice since last night: 17 m, two masts, a wheelhouse aft. Its deck is a metre over the ice. */
function drifter(x, z, ry, heel, hull) {
  const P = [], put = (g, c) => P.push([g, c]); for (const [w, l, y, h, c] of [[4.6, 12.5, 0.15, 1.5, hull], [3.6, 14.6, 0.2, 1.6, hull], [2.0, 16.4, 0.35, 1.7, hull], [0.5, 17.6, 0.5, 1.9, TAR], [4.9, 12.4, 0.92, 0.2, WHITE], [3.9, 14.6, 1.0, 0.2, WHITE]]) put(box(w, h, l, 0, y, 0), c);
  put(box(2.4, 2.2, 3.0, 0, 2.0, 4.6), WHITE); put(box(2.8, 0.18, 3.4, 0, 3.15, 4.6), GREEN); put(box(2.44, 0.6, 2.2, 0, 2.45, 4.4), 0x10171a); put(cyl(0.34, 2.6, 8, 0, 4.2, 5.4), RED); put(box(2.0, 0.6, 2.6, 0, 1.3, -1.6), OAK); put(cyl(0.13, 9.5, 6, 0, 5.4, -4.4, 0.05), OAK); put(cyl(0.10, 6.5, 6, 0, 4.4, 7.2, -0.05), OAK); put(cyl(0.08, 6.4, 5, 0, 3.6, -1.6, 1.25), OAK);
  for (const [a, b] of [[[0, 10, -4.6], [0, 1.4, -8.6]], [[0, 10, -4.6], [2.1, 1.2, -2.4]], [[0, 10, -4.6], [-2.1, 1.2, -2.4]], [[0, 10, -4.6], [0, 7.5, 7]]]) { _p.set(...a); _s.set(...b); const l = _p.distanceTo(_s), g = new CylinderGeometry(0.025, 0.025, l, 3, 1, true); _q.setFromUnitVectors(new Vector3(0, 1, 0), _s.clone().sub(_p).normalize()); put(g.applyMatrix4(_m.compose(_p.clone().add(_s).multiplyScalar(0.5), _q, new Vector3(1, 1, 1))), IRON); }
  for (const [g] of P) g.rotateZ(heel).rotateX(0.02).rotateY(ry).translate(x, SEA, z); return P;
}
/** The body of the mole behind the engine house, its head and light, sheds, coal, the condensers on the roof; and the footing under the four sections, so that nobody looks under them. */
function masonry() {
  const P = [], put = (g, c) => P.push([g, c]), run = (x0, x1, z0, z1, y0, y1, c) => put(box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c);
  for (const [w, y0, y1, c] of [[31, -26, SEA + 0.5, STONE2], [30.4, SEA + 0.5, QUAY - 0.35, STONE], [30.8, QUAY - 0.35, QUAY, CRUST]]) run(-w, w, Z0 - 38, Z0, y0, y1, c); for (const [w, y0, y1, c] of [[16.6, -26, SEA + 0.5, STONE2], [16, SEA + 0.5, QUAY - 0.35, STONE], [16.4, QUAY - 0.35, QUAY, CRUST]]) { run(-w - 8, w - 8, END + 10, Z0 - 38, y0, y1, c); put(cyl(w, y1 - y0, 24, -8, (y0 + y1) / 2, END + 12), c); }
  put(box(1, 1.3, 36, 7.6, QUAY + 0.65, Z0 - 56), STONE); put(box(1.2, 0.2, 36, 7.6, QUAY + 1.35, Z0 - 56), CRUST);
  // The light: white, a red band, a gallery, the lantern.
  { const [x, z, top] = LIGHT, H = top - 1.6 - QUAY; put(cyl(3.6, 1.6, 14, x, QUAY + 0.8, z), STONE); put(new CylinderGeometry(1.75, 2.75, H, 14).translate(x, QUAY + H / 2, z), WHITE); put(new CylinderGeometry(2.13, 2.42, H * 0.24, 14).translate(x, QUAY + H * 0.50, z), RED); put(cyl(2.7, 0.24, 14, x, top - 1.6, z), IRON); for (let i = 0; i < 10; i++) { const q = i * 0.6283; put(box(0.06, 1.0, 0.06, x + Math.cos(q) * 2.55, top - 1.0, z + Math.sin(q) * 2.55), IRON); if (i % 2) put(box(0.1, 2.2, 0.1, x + Math.cos(q) * 1.25, top - 0.4, z + Math.sin(q) * 1.25), IRON); } put(cyl(2.58, 0.06, 14, x, top - 0.5, z), IRON); put(cyl(0.5, 1.2, 8, x, top - 0.3, z), 0x6f5a2c); put(new ConeGeometry(1.7, 1.5, 12).translate(x, top + 1.4, z), IRON); put(cyl(0.05, 1.6, 4, x, top + 2.8, z), IRON); put(box(5, 3, 6, x + 7, QUAY + 1.5, z + 3), WHITE); put(box(5.6, 0.3, 6.6, x + 7, QUAY + 3.15, z + 3), SLATE); }
  // On the roof of the engine house: racks of condenser pipe that drip and freeze; a brine tank; the pipes down.
  const R = QUAY + 10.2; for (const x of [-22, -14, -6]) { for (let i = 0; i < 7; i++) for (const s of [-1, 1]) put(cyl(0.11, 13, 5, x + s * 0.7, R + 0.8 + i * 0.44, Z0 - 13, Math.PI / 2), i % 3 ? 0x5a5d60 : IRON); for (const z of [-19, -13, -7]) put(box(2.2, 4.4, 0.22, x, R + 1.6, Z0 + z), IRON); put(box(2.8, 0.2, 13.8, x, R + 3.9, Z0 - 13), OAK); }
  put(cyl(3.2, 4.6, 18, 25, R + 2.0, Z0 - 13), 0x4d5a58); put(new ConeGeometry(3.4, 1.3, 18).translate(25, R + 4.9, Z0 - 13), SLATE); for (const y of [0.4, 2, 3.6]) put(cyl(3.26, 0.16, 18, 25, R + y, Z0 - 13), IRON); for (const x of [-26, 3, 21]) put(cyl(0.3, 12, 7, x, QUAY + 6, Z0 - 25.6), 0x3a3835);
  // Coal for the boilers, a crane, barrows of salt.
  for (const [x, z, r, h, c] of [[-14, -31, 6, 3, 0x121212], [-3, -32, 4.5, 2.2, 0x121212], [17, -33, 4, 2.4, 0xc9b3a4]]) put(new ConeGeometry(r, h, 11, 2).translate(x, QUAY + h / 2 - 0.1, Z0 + z), c); put(box(1.2, 9, 1.2, 26, QUAY + 4.5, Z0 - 33), IRON); put(box(0.6, 0.6, 12, 26, QUAY + 9.6, Z0 - 37, 0.42), IRON); put(box(2.4, 2.2, 2.6, 26, QUAY + 2.6, Z0 - 31.6), GREEN);
  // Two drifters in the roads, and one that had nearly made it.
  P.push(...drifter(-61, 4, 0.5, 0.07, 0x23343c), ...drifter(-104, -118, -0.7, -0.10, 0x4a2219), ...drifter(83, -58, 2.6, 0.05, 0x2c3a2f)); return coloured(P);
}
/** Brick: the engine house behind the wall at the end of the pond, with its roof lights, and the stack. In metres, for the bricks of the works. */
function brickwork() {
  const P = [], put = (g) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); P.push(g); }, T = QUAY; put(box(60, 10, 25, 0, T + 5, Z0 - 13)); for (const x of [-20, 0, 20]) put(box(0.9, 1.4, 25.4, x, T + 10.4, Z0 - 13)); for (const z of [-0.6, -25.4]) put(box(60.4, 0.8, 0.8, 0, T + 10.2, Z0 + z)); for (let i = 0; i < 7; i++) put(box(1.0, 9.4, 0.7, -27 + i * 9, T + 4.7, Z0 - 25.8));
  { const [x, z, top] = STACK, H = top - T; put(box(6.4, 8, 6.4, x, T + 4, z)); put(new CylinderGeometry(1.75, 2.75, H - 8, 16, 6).translate(x, T + 8 + (H - 8) / 2, z)); put(new CylinderGeometry(2.25, 1.8, 1.6, 16).translate(x, top - 1.6, z)); put(cyl(2.05, 0.8, 16, x, top - 0.4, z)); } const g = mergeGeometries(P); boxUV(g); g.computeBoundingSphere(); return g;
}
/** Bricks from a picture that is already there, whitewashed once: rime sits on it like on everything. */
function brickMaterial() { const T = (n, c) => sharedTexture(`../models/convoy/${n}`, c), m = new MeshStandardMaterial({ map: T('town_brick_a', true), roughness: 0.9, color: 0xc4aa9c }); m.name = 'env_works_brick'; return m; }

export class WorksScene {
  /** tex: {tMacro, tGrain} as uniforms (the ground's own pictures). back: the node of the Cut (cut.js), which `cut_far` belongs in. */
  constructor(group, { tex = {}, back = null } = {}) {
    this.root = new Group(); this.root.name = 'env_works'; this.root.visible = false; group.add(this.root); this.share = -1; this.back = back; this.far = null; if (tex.tMacro) rimeU.tRime = tex.tMacro; this.u = { tIce: { value: null }, tRime: rimeU.tRime, tGrain: tex.tGrain ?? { value: null } };
    const add = (n, g, m, o = {}) => { const q = new Mesh(g, m); q.name = `env_works_${n}`; q.receiveShadow = true; Object.assign(q, o); this.root.add(q); return q; }, paint = rimed(new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }), { own: true, heavy: 0.62 });
    this.sea = add('sea', seaIceGeometry(), seaMaterial(this.u), { frustumCulled: false, renderOrder: 895 }); this.sea.position.y = SEA - 0.012; /* a hair under the floors of the sections */ this.stone = add('stone', masonry(), paint); this.brick = add('brick', brickwork(), rimed(brickMaterial(), { own: true, heavy: 0.40 }));
    { const g = props(true).translate(OFF[0], 0, OFF[1]); g.computeBoundingSphere(); this.props = add('props', g, paint); const b = buoy().rotateZ(0.32).rotateX(-0.2).translate(-96, SEA + 0.1, -262); b.computeBoundingSphere(); this.buoy = add('buoy', b, paint); }
    // Broken ice is blue where it is broken and white where it has lain.
    const ice = rimed(new MeshStandardMaterial({ color: new Color(0.24, 0.42, 0.47), roughness: 0.22 }), { own: true, heavy: 0.44 }), kinds = [floe(3), floe(8)]; this.ridges = RIDGES.flatMap((R, i) => { const S = slabs(R, 40 + i), cut = 150, out = []; for (let a = 0; a < S.length; a += cut) { const part = S.slice(a, a + cut), m = new InstancedMesh(kinds[(a / cut + i) & 1], ice, part.length); m.name = `env_works_ridge_${i}`; m.receiveShadow = true; part.forEach(([x, y, z, rx, ry, rz, s], j) => m.setMatrixAt(j, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(s * 1.15, s * (R.h > 2 ? 1.3 : 0.9), s)))); m.computeBoundingSphere(); this.root.add(m); out.push(m); } return out; }); this.heaps = add('heaps', heaps(), rimed(new MeshStandardMaterial({ color: new Color(0.30, 0.42, 0.47), roughness: 0.5, side: DoubleSide }), { own: true, heavy: 0.60 }));
    /** The light at the end of the mole: one slow beat, pale by day. */ this.lamps = [{ pos: new Vector3(LIGHT[0], LIGHT[2], LIGHT[1]), color: new Color(1, 0.86, 0.62), power: 0 }]; this.show(0);
  }
  /** The Cut as it is seen from here: scene of convoy/cut_far.glb. Its lamps are out, its pounds are ice, its masonry takes rime. */
  use(scene) {
    if (!scene || this.far || !this.back) return; const drop = [], ice = rimed(new MeshStandardMaterial({ color: new Color(0.10, 0.17, 0.19), roughness: 0.25 }), { own: true, heavy: 0.46 }); ice.name = 'env_works_pound'; scene.traverse((o) => { if (!o.isMesh) return; const n = o.material?.name ?? ''; if (/halo|starboard|^M_glow/i.test(n) || /iron|wood|amber/.test(n) && /^(wharf|flight|dock)_/.test(o.name)) drop.push(o); /* rails and gear up there are too small to see from here */ else if (/water/i.test(n)) o.material = ice; }); for (const o of drop) o.removeFromParent();
    rimeAll(scene, { heavy: 0.86 }); scene.name = 'env_works_cut'; scene.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = true; } }); this.far = scene; scene.visible = this.share > 0.001; this.back.add(scene); scene.updateMatrixWorld(true);
  }
  /** The open sea of part eight (cut.js) once the frost has come over it: the same ice on its flat sheet. */
  over(mesh, on) { if (on === (mesh.material === this.sea.material)) return; const g = mesh.geometry; if (!g.attributes.lie) { const b = g.attributes.bed, L = new Float32Array(b.count * 3); for (let i = 0; i < b.count; i++) { L[i * 3] = b.getX(i); L[i * 3 + 1] = smoothstep(-20.9, -23.4, b.getX(i)); L[i * 3 + 2] = 100; } g.setAttribute('lie', new BufferAttribute(L, 3)); } this.water ??= mesh.material; mesh.material = on ? this.sea.material : this.water; }
  show(share) { if (share === this.share) return; this.share = share; this.root.visible = share > 0.001; if (this.far) this.far.visible = this.root.visible; this.root.position.y = share >= 1 ? 0 : -6 * (1 - smoothstep(0, 1, clamp01(share))); this.root.updateMatrixWorld(true); }
  /** t: seconds, day: how little the light at the end is needed, 0..1. */
  update(t, day = 1) { if (!this.root.visible) return; const k = (t % 7) / 7; this.lamps[0].power = (0.25 + 2.6 * smoothstep(0.0, 0.09, k) * smoothstep(0.30, 0.16, k)) * lerp(1, 0.55, day); }
}
