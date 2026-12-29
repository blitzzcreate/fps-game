// Light underground (part six), for every lit material: lighting.js puts it into three.js's chunks. None of it is a three.js light, so nothing is recompiled when a lamp comes on and nothing is paid for it above ground.
//   - What the salt carries: a very dim even light that falls a little differently on every side of a block, so that shapes read with every lamp out. Dark, never blind.
//   - The lamps of the lighting mains and the ones that burn by themselves: a field, worked out once from the layout with the salt in its way, and looked up in one 3D texture: how much light arrives at a point and mostly from where.
//     Pit art bakes the same lamps into its static mesh (convoy/pitmat.js); such a shader says `hpLampsBaked = 1.0;` before the lights and is left alone. The field is for all that moves, and for effects.
//   - The cap lamp: a warm cone with a dim wide spill, on the head of the player, with shadows on high quality (it borrows the sun's shadow map, which has nothing to do down here).
//   - Up to four lamps of machines: cones, stopped by the pillars.
// PIT_GLSL and pitUniforms are there for custom shaders: hpPitAir(world) is what a grain of dust at that point gets from all of them.
import { Color, Data3DTexture, DataUtils, HalfFloatType, LinearFilter, Matrix4, Quaternion, RGBAFormat, Vector3 } from 'three';
import { CARS6, PD } from '../world/layout.js'; import { clamp, clamp01, damp, smoothstep } from '../core/math.js';

/** Districts as the light sees them, world metres, rear to front. */
export const DISTRICTS = CARS6.map((c) => ({ id: c.id, half: c.size[0] / 2, z0: c.at[2] - c.size[2] / 2, z1: c.at[2] + c.size[2] / 2, floor: c.at[1] + PD, box: c.at[2] + (c.markers.find((m) => m.type === 'main')?.p[2] ?? 0), at: c.at, def: c }));
/** A main comes on from its box, over this many metres of road; pitmat.js does the same sum for the baked light. */ const RUN = 90;
const X0 = -23, X1 = 23, Z0 = DISTRICTS.at(-1).z0 - 1, Z1 = DISTRICTS[0].z1 + 1, NX = 36, NY = 9, NZ = 204, DY = 1.5, LOW = 0.35; // cells; the first layer lies LOW over the lowest floor
/** Most machine lamps at once, and pillars that stand in their light. */ export const MACHINES = 4, BLOCKS = 12;
const CAP = 9, BOX = 13, MACH = 14, BLOCK = MACH + MACHINES * 3, N = BLOCK + BLOCKS * 2;
const world = new Float32Array(N * 4), view = new Float32Array(N * 4), P = new Float32Array(N * 4);
const texel = new Uint16Array(NX * NY * 2 * NZ * 4), field = new Data3DTexture(texel, NX, NY * 2, NZ); field.format = RGBAFormat; field.type = HalfFloatType; field.minFilter = field.magFilter = LinearFilter; field.generateMipmaps = false; field.needsUpdate = true; field.name = 'pit_field';
field.clone = () => field; // three.js clones the textures among a material's uniforms: everybody has to look at this one
export const pitUniforms = { uHpPit: { value: P }, tHpField: { value: field } };

export const PIT_GLSL = /* glsl */`
#ifndef HP_PIT
#define HP_PIT
// 0: light the salt carries, 1 = underground   1: field: x of its edge, 1/width, z of its edge, 1/length   2: z between the districts, -   3: lowest floor of each   4: main of each, 0..1
// 5: colour of the lamps, share of them that comes from everywhere   6: one answer for every point (the hands): direction and amount   7: 1 = use it, pillars, 1 = the cap lamp has a shadow map, -   8: up, -
// 9: cap lamp: place, reach   10: its direction, cos of the full cone   11: colour, cos of its edge   12: spill, cos of the spill's edge, distance at which it is down to a half, near plane of its map
// 13: z of the box of each main: the lamps come on from there
// ${MACH}..: machines' lamps, three each: place, reach / direction, cos full / colour, cos edge   ${BLOCK}..: pillars: middle, half size
uniform vec4 uHpPit[${N}]; uniform highp sampler3D tHpField;
/** 1 where the surface has the lamps of the pit baked into it already. */
float hpLampsBaked = 0.0;
bool hpPitOn() { return uHpPit[0].w > 0.0; }
/** Lamps at p: xyz the direction it comes from times its amount, w the amount. */
float hpPitMain(int k, float z) { return clamp(uHpPit[4][k] * 2.0 - abs(z - uHpPit[13][k]) / ${RUN.toFixed(1)}, 0.0, 1.0); }
vec4 hpPitField(vec3 p) {
  if (uHpPit[7].x > 0.5) return uHpPit[6]; int k = p.z > uHpPit[2].x ? 0 : p.z > uHpPit[2].y ? 1 : p.z > uHpPit[2].z ? 2 : 3;
  float y = clamp((p.y - uHpPit[3][k] - ${LOW.toFixed(2)}) / ${DY.toFixed(2)} + 0.5, 0.5, ${(NY - 0.5).toFixed(1)}) / ${(NY * 2).toFixed(1)}; vec3 q = vec3((p.x - uHpPit[1].x) * uHpPit[1].y, y, (p.z - uHpPit[1].z) * uHpPit[1].w); vec4 f = textureLod(tHpField, q, 0.0);
  float on = hpPitMain(k, p.z); if (on > 0.0) f += textureLod(tHpField, q + vec3(0.0, 0.5, 0.0), 0.0) * on; return f;
}
/** What the salt carries on a surface facing n, as a radiance. */
vec3 hpPitDim(vec3 n) { vec3 up = uHpPit[8].xyz; float h = dot(n, up); return uHpPit[0].rgb * (0.80 + 0.32 * h + 0.16 * n.x * (1.0 - abs(h)) + 0.10 * n.z); }
/** The lamps' share of it. */
vec3 hpPitGlow(vec3 p, vec3 n) { vec4 f = hpPitField(p + n * 0.5); float a = uHpPit[5].w; return uHpPit[5].rgb * max(a * f.w + (1.0 - a) * dot(n, f.xyz), 0.12 * f.w) * 0.31831; }
/** 1 where the straight line from p to a lamp is free of pillars. */
float hpPitFree(vec3 p, vec3 lamp) {
  vec3 d = lamp - p, inv = 1.0 / (d + vec3(1e-5)); int n = int(uHpPit[7].y); for (int i = 0; i < ${BLOCKS}; i++) { if (i >= n) break; vec3 c = uHpPit[${BLOCK} + i * 2].xyz - p, h = uHpPit[${BLOCK + 1} + i * 2].xyz - 0.03, a = (c - h) * inv, b = (c + h) * inv, lo = min(a, b), hi = max(a, b); float t0 = max(max(lo.x, lo.y), max(lo.z, 0.003)), t1 = min(min(hi.x, hi.y), min(hi.z, 0.98)); if (t0 < t1) return 0.0; } return 1.0;
}
/** The cap lamp at p, before shadows. l: direction to it. */
vec3 hpCapLight(vec3 p, out vec3 l) {
  vec3 v = uHpPit[9].xyz - p; float d = length(v); l = v / max(d, 1e-3); if (uHpPit[11].r <= 0.0 || d > uHpPit[9].w) return vec3(0.0); float c = -dot(l, uHpPit[10].xyz), s = smoothstep(uHpPit[11].w, uHpPit[10].w, c), w = max(c - uHpPit[12].y, 0.0) / (1.0 - uHpPit[12].y), q = d / uHpPit[12].z, r = d / uHpPit[9].w; r *= r;
  return uHpPit[11].rgb * (s * s * (1.0 + 0.35 * smoothstep(uHpPit[10].w, 1.0, c)) + uHpPit[12].x * w) * (1.0 - r * r) / (1.0 + q * q);
}
/** Lamp i of the machines at p. */
vec3 hpMachineLight(int i, vec3 p, out vec3 l) {
  int k = ${MACH} + i * 3; vec4 a = uHpPit[k], b = uHpPit[k + 1], e = uHpPit[k + 2]; vec3 v = a.xyz - p; float d = length(v); l = v / max(d, 1e-3); if (a.w <= 0.0 || d > a.w) return vec3(0.0); float s = smoothstep(e.w, b.w, -dot(l, b.xyz)); if (s <= 0.0) return vec3(0.0);
  float r = d / a.w; r *= r; return e.rgb * s * (1.0 - r * r) / (1.0 + d * d / (a.w * a.w * 0.12)) * hpPitFree(p, a.xyz);
}
/** Light on a grain of dust at p from everywhere, as a radiance. */
vec3 hpPitAir(vec3 p) { vec3 l, s = uHpPit[0].rgb + uHpPit[5].rgb * hpPitField(p).w * 0.16 + hpCapLight(p, l) * 0.16; for (int i = 0; i < ${MACHINES}; i++) s += hpMachineLight(i, p, l) * 0.16; return s; }
#endif
`;

/** Goes to the end of three.js's direct lights: `reflectedLight`, `material` and the rest are in scope there. */
/** ('uHpCut' is canal.js: out on the Cut only the lamps of machines are lit by this.) */
export const PIT_DIRECT = /* glsl */`
#if defined( STANDARD ) && defined( RE_Direct )
	if ( hpPitOn() || uHpCut[4].y > 0.5 ) {
		vec3 hpP = cameraPosition + ( vec4( geometryPosition, 0.0 ) * viewMatrix ).xyz, hpL; IncidentLight hpI; hpI.visible = true;
		hpI.color = hpCapLight( hpP, hpL );
		if ( hpI.color.r > 0.0 ) {
			#ifdef HP_SUN_SHADOW
			if ( uHpPit[7].z > 0.5 && receiveShadow ) { vec4 q = vDirectionalShadowCoord[ 0 ]; if ( q.w > 0.2 ) { q.xyz /= q.w; vec2 e = abs( q.xy - 0.5 ); float k = smoothstep( 0.44, 0.49, max( e.x, e.y ) ); if ( k < 1.0 ) { q.z -= uHpPit[12].w * ( 0.03 + 0.012 * q.w ) / ( q.w * q.w ); hpI.color *= mix( hpPcf3( directionalShadowMap[ 0 ], q.xyz, 0.0, directionalLightShadows[ 0 ].shadowMapSize ), 1.0, k ); } } }
			#endif
			hpI.direction = normalize( ( viewMatrix * vec4( hpL, 0.0 ) ).xyz ); RE_Direct( hpI, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		}
		for ( int i = 0; i < ${MACHINES}; i ++ ) { hpI.color = hpMachineLight( i, hpP, hpL ); if ( hpI.color.r + hpI.color.b <= 0.0 ) continue; hpI.direction = normalize( ( viewMatrix * vec4( hpL, 0.0 ) ).xyz ); RE_Direct( hpI, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
	}
#endif
`;

// ── The field.
/** Strength of one lamp of a main (irradiance a metre and a half away), and how far it reaches. */ const POWER = 11, REACH = 19;
const cells = new Float32Array(NX * NY * 2 * NZ * 4), rock = new Uint8Array(NX * NY * NZ), at3 = (i, j, k) => i + NX * (j + NY * 2 * k);
const xOf = (i) => X0 + ((i + 0.5) / NX) * (X1 - X0), zOf = (k) => Z0 + ((k + 0.5) / NZ) * (Z1 - Z0);
const SOLID = new Set(['rib', 'roof', 'pillar', 'bench', 'deck', 'bulkhead', 'crib']);
/** Boxes of salt that stand in the light, in world metres: [x0, y0, z0, x1, y1, z1]. */
export const rockOf = (D) => D.def.colliders.filter((c) => SOLID.has(c.kind) && c.s && !c.dynamic && !c.tags?.includes?.('dynamic') && !c.ry).map(({ c, s }) => [c[0] - s[0] / 2, c[1] - s[1] / 2, c[2] - s[2] / 2, c[0] + s[0] / 2, c[1] + s[1] / 2, c[2] + s[2] / 2].map((v, i) => v + D.at[i % 3]));
/** Is the line from a to b cut by one of the boxes? */
export function cut(B, ax, ay, az, bx, by, bz) {
  const dx = 1 / (bx - ax || 1e-9), dy = 1 / (by - ay || 1e-9), dz = 1 / (bz - az || 1e-9); for (const b of B) { let p = (b[0] - ax) * dx, q = (b[3] - ax) * dx, lo = Math.max(0, Math.min(p, q)), hi = Math.min(1, Math.max(p, q)); p = (b[1] - ay) * dy; q = (b[4] - ay) * dy; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); if (lo >= hi) continue; p = (b[2] - az) * dz; q = (b[5] - az) * dz; lo = Math.max(lo, Math.min(p, q)); hi = Math.min(hi, Math.max(p, q)); if (lo < hi - 1e-6) return true; } return false;
}
/** Work out one district. lamps: [{pos, own}] in world metres. */
export function bakeField(D, lamps) {
  const B = rockOf(D), k0 = Math.max(0, Math.ceil(((D.z0 - Z0) / (Z1 - Z0)) * NZ - 0.5)), k1 = Math.min(NZ - 1, Math.floor(((D.z1 - Z0) / (Z1 - Z0)) * NZ - 0.5)), inside = (x, y, z) => B.some((b) => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5]);
  for (let k = k0; k <= k1; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { rock[i + NX * (j + NY * k)] = inside(xOf(i), D.floor + LOW + j * DY, zOf(k)) || Math.abs(xOf(i)) > D.half ? 1 : 0; for (const l of [0, NY]) cells.fill(0, at3(i, j + l, k) * 4, at3(i, j + l, k) * 4 + 4); }
  for (const l of lamps) {
    const { x: lx, y: ly, z: lz } = l.pos, off = l.own ? 0 : NY, near = B.filter((b) => b[0] < lx + REACH && b[3] > lx - REACH && b[2] < lz + REACH && b[5] > lz - REACH && !(lx > b[0] && lx < b[3] && ly > b[1] && ly < b[4] && lz > b[2] && lz < b[5]));
    for (let k = k0; k <= k1; k++) { const z = zOf(k), dz = lz - z; if (Math.abs(dz) > REACH) continue; for (let i = 0; i < NX; i++) { const x = xOf(i), dx = lx - x; if (dx * dx + dz * dz > REACH * REACH) continue; for (let j = 0; j < NY; j++) { if (rock[i + NX * (j + NY * k)]) continue; const y = D.floor + LOW + j * DY, dy = ly - y, d2 = dx * dx + dy * dy + dz * dz, r = d2 / (REACH * REACH); if (r >= 1 || cut(near, x, y, z, lx, ly, lz)) continue; const e = ((POWER / (1.6 + d2)) * (1 - r * r)) / Math.sqrt(d2 || 1), q = at3(i, j + off, k) * 4; cells[q] += e * dx; cells[q + 1] += e * dy; cells[q + 2] += e * dz; cells[q + 3] += e * Math.sqrt(d2 || 1); } } }
  }
  // Light goes on from wall to wall: a soft share from the neighbourhood, and cells inside the salt take over what is beside them, or surfaces would be dark along their edges.
  const n = (k1 - k0 + 1) * NX * NY * 2 * 4, base = at3(0, 0, k0) * 4, tmp = new Float32Array(n), free = (i, j, k) => i >= 0 && i < NX && j >= 0 && j < NY && k >= k0 && k <= k1 && !rock[i + NX * (j + NY * k)];
  const spread = (r, into) => { tmp.set(cells.subarray(base, base + n)); for (let k = k0; k <= k1; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (const o of [0, NY]) { const q = at3(i, j + o, k) * 4; let m = 0, a = 0, b = 0, c = 0, d = 0; if (into !== !!rock[i + NX * (j + NY * k)]) continue; for (const [x, y, z] of r) { if (!free(i + x, j + y, k + z)) continue; const s = at3(i + x, j + y + o, k + z) * 4 - base; m++; a += tmp[s]; b += tmp[s + 1]; c += tmp[s + 2]; d += tmp[s + 3]; } if (!m) continue; if (into) { cells[q] = a / m; cells[q + 1] = b / m; cells[q + 2] = c / m; cells[q + 3] = d / m; } else cells[q + 3] += (d / m) * 0.45; } };
  spread(FAR26, false); spread(NEXT, true); for (let q = base; q < base + n; q++) texel[q] = DataUtils.toHalfFloat(clamp(cells[q], -900, 900)); field.needsUpdate = true;
}
const NEXT = [], FAR26 = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) { NEXT.push([x, y, z]); FAR26.push([x * 2, y, z * 2]); }
const _f = [0, 0, 0, 0], _g = [0, 0, 0, 0], NONE = [0, 0, 0, 0];
/** The same look-up on the CPU, nearest cell. */
export function fieldAt(p, levels, out = _f) {
  out[0] = out[1] = out[2] = out[3] = 0; const n = DISTRICTS.findIndex((d) => p.z > d.z0), K = n < 0 ? 3 : n, i = clamp(Math.floor(((p.x - X0) / (X1 - X0)) * NX), 0, NX - 1), k = clamp(Math.floor(((p.z - Z0) / (Z1 - Z0)) * NZ), 0, NZ - 1), j = clamp(Math.round((p.y - DISTRICTS[K].floor - LOW) / DY), 0, NY - 1), a = at3(i, j, k) * 4, b = at3(i, j + NY, k) * 4; const on = clamp01((levels[K] ?? 0) * 2 - Math.abs(p.z - DISTRICTS[K].box) / RUN); for (let c = 0; c < 4; c++) out[c] = cells[a + c] + cells[b + c] * on; return out;
}

// ── What is lit now.
/** The numbers of the look. Colours are linear, light is irradiance; angles are from the middle of the beam, degrees. */
export const PIT_LOOK = {
  dim: [0.0190, 0.0177, 0.0165], lamp: [1.0, 0.72, 0.42], even: 0.36,
  cap: { color: [1.0, 0.70, 0.40], power: 5.2, full: 8, edge: 27, spill: 0.13, wide: 72, half: 7, reach: 38, /** From the eye, camera space. */ from: [0.08, 0.16, 0.04], follow: 17 },
  /** Stops the eye opens with every lamp out, seconds it takes, and seconds to close again. */ open: 1.5, slow: 2, fast: 0.35,
};
const _v = new Vector3(), _w = new Vector3(), _q = new Quaternion(), _m = new Matrix4();
/** One per renderer; ctx.render.pit. The environment switches it on with `share` (0..1). */
export class PitLight {
  constructor(ctx) { this.ctx = ctx; /** How far underground we are, 0..1; set by the environment. */ this.share = 0; this.levels = [0, 0, 0, 0]; this.lamps = []; this.baked = [false, false, false, false]; this.pos = new Vector3(); this.dir = new Vector3(0, 0, -1); /** 0..1, how bright the cap lamp burns. */ this.cap = 0; /** 0..1, how far the eye has opened in the dark. */ this.night = 0; /** Shadow map for the cap lamp (quality). */ this.shadows = false; this.snap = true; this.here = [0, 0, 0, 0]; this.pillars = DISTRICTS.map((D) => rockOf({ ...D, def: { colliders: D.def.colliders.filter((c) => c.kind === 'pillar') } })); this.light = new Color(); /** Without the cap lamp: what the air between here and there is lit by. */ this.haze = new Vector3(); P.fill(0); }
  get on() { return this.share > 0; }
  /** The cap lamp needs the shadow map this frame. */
  get casting() { return this.on && this.shadows && this.cap > 0.02; }
  /**
   * A machine's lamp (hewer, Number One). o: {node, or pos and dir (Vector3, kept by reference), length = 30, angle = 40 (full cone, degrees), color = [1, 1, 1], power = 6}, half as bright at a third of its length. A node shines along its own -Z, or along `dir` in its own frame. Returns a handle: {level 0..1, power, off()}; off() and a reset of the game take it down, a level above 0 hangs it up again.
   * The four that matter most to the picture are real, the others only have what effects draw.
   */
  add(o) { const L = this.lamps, h = { length: 30, angle: 40, color: [1, 1, 1], power: 6, node: null, pos: null, dir: null, ...o, off: () => { const i = L.indexOf(h); if (i >= 0) L.splice(i, 1); } }; let level = 0; Object.defineProperty(h, 'level', { get: () => level, set: (v) => { level = v; if (v > 0 && !L.includes(h)) L.push(h); } }); h.level = o.level ?? 1; return h; }
  reset() { this.lamps.length = 0; this.cap = this.night = 0; this.snap = true; }
  /** Work out the fields that are missing; the one with the camera first, one a tick after that. */
  bake(z) {
    const near = DISTRICTS.map((d, i) => [Math.max(d.z0 - z, z - d.z1, 0), i]).sort((a, b) => a[0] - b[0]); for (const [d, i] of near) { if (this.baked[i]) continue; const D = DISTRICTS[i], live = this.ctx.convoyArt?.lights?.lamps?.(D.id), own = D.def.markers.filter((m) => m.type === 'light'); this.baked[i] = true;
      const L = own.map((m, n) => ({ pos: live?.length === own.length ? live[n].pos : _v.set(m.p[0], m.p[1], m.p[2]).add(_w.set(...D.at)).clone(), own: !!m.own })); bakeField(D, L); if (d > 0) return; }
  }
  /** How much the lamps of machines keep the eye from opening: all of it for whoever stands in a beam, a quarter for one who only sees it pass. */
  glare(e) {
    let g = 0; for (const l of this.lamps) { if (!(l.level > 0.05) || !l.at) continue; const d = l.at.distanceTo(e); if (d > l.length * 1.3) continue; g = Math.max(g, 0.25 * l.level); if (d < l.length && _v.subVectors(e, l.at).divideScalar(d || 1).dot(l.to) > Math.cos((l.angle * Math.PI) / 330) && !cut(this.pillars.flat(), e.x, e.y, e.z, l.at.x, l.at.y, l.at.z)) g = Math.max(g, l.level); } return g;
  }
  /** Once a tick, after the camera has moved. */
  update(dt, camera) {
    if (!this.on) { if (this.ctx.environment?.biome === 'pithead') this.bake(DISTRICTS[0].z0 + 1); /* in the cutscene before it, so that the first look into the shaft does not wait for it */ if (P[3]) { P[3] = world[3] = 0; } this.snap = true; this.night = this.cap = 0; return; }
    const { ctx } = this, K = PIT_LOOK, c = K.cap, p = ctx.player, mains = ctx.convoyArt?.lights?.mains; this.bake(camera.position.z); DISTRICTS.forEach((d, i) => { const m = mains?.find((x) => x.platform === d.id); this.levels[i] = m ? clamp01(m.level ?? +m.on) : +(d.def.main?.on ?? 0); });
    // The lamp sits on the player's head, not on the camera: a cutscene or the photo camera may be somewhere else.
    const want = p?.lamp?.on && p.alive !== false ? 1 : 0; this.cap = this.snap ? want : damp(this.cap, want, want ? 45 : 26, dt); if (this.cap < 0.004 && !want) this.cap = 0; const own = !p?.eyePos || p.eyePos.distanceToSquared(camera.position) < 2.6; _q.copy(camera.quaternion); if (!own) { _w.copy(p.forward); _q.setFromRotationMatrix(_m.lookAt(p.eyePos, _v.copy(p.eyePos).add(_w), camera.up)); }
    this.pos.set(...c.from).applyQuaternion(_q).add(own ? camera.position : p.eyePos); _w.set(0, 0, -1).applyQuaternion(_q); if (this.snap || this.dir.dot(_w) < 0.4) this.dir.copy(_w); else this.dir.lerp(_w, 1 - Math.exp(-c.follow * dt)).normalize();
    // The eye.
    const f = fieldAt(camera.position, this.levels, this.here), dim = fieldAt(camera.position, NONE, _g)[3], lit = Math.max(own ? this.cap : 0, smoothstep(0.12, 0.7, f[3] - dim), 0.35 * smoothstep(0.3, 1.5, dim), this.glare(camera.position)) /* a single lamp that burns by itself does not blind one to the rest */, to = 1 - lit; this.night = this.snap ? to : clamp(this.night + clamp(to - this.night, -dt / K.fast, dt / K.slow), 0, 1); this.snap = false;
    this._write(camera); return this.night;
  }
  _write(camera) {
    const K = PIT_LOOK, c = K.cap, W = world, cos = (a) => Math.cos((a * Math.PI) / 180), e = camera.position; W.set([...K.dim.map((v) => v * this.share), this.share, X0, 1 / (X1 - X0), Z0, 1 / (Z1 - Z0), DISTRICTS[0].z0, DISTRICTS[1].z0, DISTRICTS[2].z0, 0, ...DISTRICTS.map((d) => d.floor), ...this.levels, ...K.lamp, K.even, 0, 0, 0, 0, 0, 0, +this.casting, 0, 0, 1, 0, 0], 0);
    W.set([this.pos.x, this.pos.y, this.pos.z, c.reach, this.dir.x, this.dir.y, this.dir.z, cos(c.full), ...c.color.map((v) => v * c.power * this.cap), cos(c.edge), c.spill, cos(c.wide), c.half, NEAR, ...DISTRICTS.map((d) => d.box)], CAP * 4);
    // Machines: the brightest at the camera first.
    for (const l of this.lamps) { l.at ??= new Vector3(); l.to ??= new Vector3(); if (l.node) { l.node.updateWorldMatrix(true, false); l.at.setFromMatrixPosition(l.node.matrixWorld); if (l.dir) l.to.copy(l.dir); else l.to.set(0, 0, -1); l.to.transformDirection(l.node.matrixWorld); } else { if (l.pos) l.at.copy(l.pos); if (l.dir) l.to.copy(l.dir).normalize(); } l.score = l.level * l.power * l.length / (12 + l.at.distanceTo(e)); }
    this.lamps.sort((a, b) => b.score - a.score); for (let i = 0; i < MACHINES; i++) { const l = this.lamps[i], o = (MACH + i * 3) * 4; if (!l || l.level <= 0) { W[o + 3] = 0; continue; } const h = l.angle / 2; W.set([l.at.x, l.at.y, l.at.z, l.length, l.to.x, l.to.y, l.to.z, cos(h * 0.72), l.color[0] * l.power * l.level, l.color[1] * l.power * l.level, l.color[2] * l.power * l.level, cos(h * 1.12)], o); }
    { const k = DISTRICTS.findIndex((d) => e.z > d.z0), B = this.lamps.length ? this.pillars[k < 0 ? 3 : k] : []; W[7 * 4 + 1] = Math.min(BLOCKS, B.length); B.slice(0, BLOCKS).forEach((b, i) => W.set([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2, 0, (b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2, 0], (BLOCK + i * 2) * 4)); } P.set(W);
    // The hands and the gun live in the camera's own space: the same lights, seen from there, and one answer for the field.
    const V = view; V.set(W); _q.copy(camera.quaternion).invert(); const turn = (o, place) => { _v.set(V[o], V[o + 1], V[o + 2]); if (place) _v.sub(e); _v.applyQuaternion(_q); V[o] = _v.x; V[o + 1] = _v.y; V[o + 2] = _v.z; }; V.set(this.here, 6 * 4); turn(6 * 4); V[7 * 4] = 1; V[7 * 4 + 1] = 0; V[7 * 4 + 2] = 0; turn(8 * 4); turn(CAP * 4, true); turn((CAP + 1) * 4); for (let i = 0; i < MACHINES; i++) { const o = (MACH + i * 3) * 4; if (V[o + 3] <= 0) continue; if (cut(this.pillars.flat(), e.x, e.y, e.z, V[o], V[o + 1], V[o + 2])) { V[o + 3] = 0; continue; } turn(o, true); turn(o + 4); }
    const a = this.airAt(e); this.light.setRGB(a[0], a[1], a[2]); /* the cap lamp lights the air in its own beam only (lampdust.js) */ for (let i = 0; i < 3; i++) this.haze.setComponent(i, this.share * (K.dim[i] + K.lamp[i] * this.here[3] * 0.16));
  }
  /** CPU version of hpPitAir() without the machines: radiance of a white grain at p, for effects and for skyLight. */
  airAt(p, out = [0, 0, 0]) { const K = PIT_LOOK, f = fieldAt(p, this.levels), c = K.cap, d = p.distanceTo(this.pos), k = d < c.reach ? (c.power * this.cap * 0.16 * 0.4) / (1 + (Math.max(d, 3) / c.half) ** 2) : 0; for (let i = 0; i < 3; i++) out[i] = this.share * (K.dim[i] + K.lamp[i] * f[3] * 0.16 + c.color[i] * k); return out; }
}
/** Near plane of the cap lamp's shadow map, and the angle it covers. What stands closer casts nothing: the districts throw the shadow of a much simpler shape (convoy/lod.js), and beside the head that would cut into the beam. */ export const NEAR = 1.6, CONE = 62;
/** The first-person layer, and back. */
export const pitView = () => { if (world[3]) P.set(view); }; export const pitWorld = () => { if (world[3]) P.set(world); };
/** The uniform as it stands: for tests, and for canal.js, which hangs its machines' lamps there. */ export const pitState = P;
/** The texture of the field: canal.js lays its own numbers in it while the Cut is on stage. */ export const pitField = field;
