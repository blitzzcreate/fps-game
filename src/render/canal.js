// Lamplight on the Cut (part eight), for every lit material: lighting.js puts it into three.js's chunks. The working lamps are baked into the masonry (canal art); this is the same light for all that moves: robots, barges, gates, the Receiver, the gun in the hand.
//   - A field, worked out once from the lamps in the layout with the quays, walls and roofs in the way, and looked up in one 3D texture: how much light arrives at a point and mostly from where. It borrows the texture of the pit (pit.js), which nobody looks at out here.
//     A shader with the lamps baked in says `hpLampsBaked = 1.0;` before the lights, as in the pit, and is left alone.
//   - Up to four lamps of machines (the Receiver's lantern, a diver's helmet): ctx.render.canal.add({node | pos, dir, length, angle, color, power}), the same handle as render.pit.add().
// The cold store of the ice works (part nine) is the one other place that lives by its lamps: the same field, worked out for it alone, while train 9 is on stage (`site`). The rest of the works stands in the sun.
// The cell house of the electric works (part ten) is another: `site` SITES[10] while train 10 is on stage. Daylight comes into it from the sawtooth roof as well, so its lamps are only half of what is seen there; `mains` dims them.
// The minster (part eleven) is the third, all four sections of it with the crypt: SITES[11]. Its walls melt, so nothing of salt stands in the light here; what glows because it is thin is saltstone.js's business.
// Below the decks of the Lodestar (part twelve) is the fourth: SITES[12], the hold and the cable tank, with sodium lamps; the light of a live coil (field.js) goes through the lamps of machines anywhere on her.
// None of this is a three.js light.
import { DataUtils, Quaternion, Vector3 } from 'three';
import { CARS10, CARS11, CARS12, CARS8, CARS9, CUT, KD, MELT, STATION, WORKS } from '../world/layout.js'; import { clamp } from '../core/math.js'; import { MACHINES, cut, pitField, pitState } from './pit.js'; import { lampPower } from './water.js';

const NX = 36, NY = 18, NZ = 204, X0 = -32, X1 = 32, LOW = 0.35, /** Metres between two layers. */ DY = 1.15;
/** Sections as the light sees them, world metres, rear to front. */
export const REACHES = CARS8.map((c) => ({ id: c.id, half: c.size[0] / 2, z0: c.at[2] - c.size[2] / 2, z1: c.at[2] + c.size[2] / 2, floor: CUT.y[c.id] + 0.4, at: c.at, def: c }));
const STORE = CARS9.find((c) => c.roofed), roof9 = STORE.colliders.find((c) => c.kind === 'roof');
/** The cold store, in the same form; and its room in world metres, for whoever asks whether a point is in there. The floor of the field is the bed of the sump. */
export const COLDSTORE = { id: STORE.id, half: STORE.size[0] / 2, z0: STORE.at[2] - STORE.size[2] / 2, z1: STORE.at[2] + STORE.size[2] / 2, floor: WORKS.y + STORE.sheets[0].bed - 0.4, top: WORKS.y + roof9.c[1] - roof9.s[1] / 2, at: STORE.at, def: STORE };
/** Is a world point under its roof? margin: metres it may be outside. */
export const inStore = (p, margin = 0) => p.y < COLDSTORE.top + 0.6 && Math.abs(p.x) < COLDSTORE.half + margin && p.z > COLDSTORE.z0 - margin && p.z < COLDSTORE.z1 + margin;
const HOUSE = CARS10.find((c) => c.roofed), roof10 = HOUSE.colliders.find((c) => c.kind === 'roof');
/** The cell house, in the same form. */
export const CELLHOUSE = { id: HOUSE.id, half: HOUSE.size[0] / 2, z0: HOUSE.at[2] - HOUSE.size[2] / 2, z1: HOUSE.at[2] + HOUSE.size[2] / 2, floor: STATION.y, top: STATION.y + roof10.c[1] - roof10.s[1] / 2, at: HOUSE.at, def: HOUSE };
/** Is a world point under its roof? margin: metres it may be outside. */
export const inHouse = (p, margin = 0) => p.y < CELLHOUSE.top + 0.6 && Math.abs(p.x - CELLHOUSE.at[0]) < CELLHOUSE.half + margin && p.z > CELLHOUSE.z0 - margin && p.z < CELLHOUSE.z1 + margin;
/** The sections of the minster, in the same form, from the churchyard to the crossing; the floor of the field is that of the crypt. */
export const REACHES11 = CARS11.map((c) => ({ id: c.id, half: c.size[0] / 2, z0: c.at[2] - c.size[2] / 2, z1: c.at[2] + c.size[2] / 2, floor: KD - MELT.crypt, at: c.at, def: c }));
/** What is under its roofs, as one room: nave, chapter house and crossing. open(k): the roof of the crossing has gone, 0..1, and with more than half of it gone the sky comes in there. shed: as setShelter() takes it; left: what is left of the sky in there, which is more than in a cellar: there are windows, and holes. */
export const MINSTER_ROOM = (() => { const [, nave, chapter, last] = REACHES11, half = Math.max(nave.half, last.half), top = Math.max(...last.def.roofs.map((r) => r.y)); const o = { at: [0, 0, 0], half, floor: KD - MELT.crypt, top, z1: nave.z1, z0: last.z0, gone: 0, left: { deep: 0.17, mouth: 0.36 }, shed: null, open(k) { o.gone = k; o.z0 = k > 0.5 ? chapter.z0 : last.z0; o.shed = { x: 0, half, z0: o.z0, z1: o.z1, top: top + 0.3 }; } }; o.open(0); return o; })();
/** Is a world point under its roof? margin: metres it may be outside. */
export const inMinster = (p, margin = 0) => p.y < MINSTER_ROOM.top + 0.6 && Math.abs(p.x) < MINSTER_ROOM.half + margin && p.z > MINSTER_ROOM.z0 - margin && p.z < MINSTER_ROOM.z1 + margin;
/** Below decks on the Lodestar: number two hold and the cable tank, with the sky each has left: a hatch thirty metres wide, and a round hole far up. shed: as setShelter() takes it, three metres short at both ends, or the walls outside would be dark. */
export const BELOW12 = CARS12.filter((c) => c.hold !== undefined).map((c) => { const half = c.size[0] / 2, z0 = c.at[2] - c.size[2] / 2, z1 = c.at[2] + c.size[2] / 2, tank = !!c.floors, top = tank ? c.floors.at(-1) - 0.3 : 5.3; return { id: c.id, half, z0, z1, floor: c.hold, top, at: c.at, def: c, tank, left: tank ? { deep: 0.17, mouth: 0.34 } : { deep: 0.26, mouth: 0.40 }, shed: { x: c.at[0], half: half - 0.45, z0: z0 + 3.4, z1: z1 - 3.4, top }, solid: ['well', 'hatch', 'landing'] }; });
/** The one a world point is in, or null. margin: metres it may be outside. */
export const belowAt = (p, margin = 0) => BELOW12.find((D) => p.y < D.top + 0.4 && Math.abs(p.x - D.at[0]) < D.half + margin && p.z > D.z0 - margin && p.z < D.z1 + margin) ?? null;
export const inBelow = (p, margin = 0) => !!belowAt(p, margin);
/** Places with a field of their own: the train, the stretch of z it covers, its reaches. */
export const SITES = { 8: { train: 8, Z0: REACHES.at(-1).z0, Z1: REACHES[0].z1, reaches: REACHES }, 9: { train: 9, Z0: COLDSTORE.z0, Z1: COLDSTORE.z1, reaches: [COLDSTORE], /** Lit while it is on stage; nobody sets `share`. */ own: true }, 10: { train: 10, Z0: CELLHOUSE.z0, Z1: CELLHOUSE.z1, reaches: [CELLHOUSE], own: true }, 11: { train: 11, Z0: REACHES11.at(-1).z0, Z1: REACHES11[0].z1, reaches: REACHES11, own: true }, 12: { train: 12, Z0: BELOW12.at(-1).z0, Z1: BELOW12[0].z1, reaches: BELOW12, own: true, /** Sodium. */ lamp: [1.0, 0.60, 0.22] } };
for (const s of Object.values(SITES)) for (const D of s.reaches) Object.defineProperty(D, 'site', { value: s });
/** Whose field stands in the cells. */ let site = SITES[8];
const U = new Float32Array(6 * 4), world = new Float32Array(6 * 4), view = new Float32Array(6 * 4);
export const canalUniforms = { uHpCut: { value: U } };
/** The numbers of the look: colour of the lamps, how much of their light comes from everywhere, strength of one lamp (irradiance a metre and a half away), its reach. */
export const CANAL_LOOK = { lamp: [1.0, 0.76, 0.47], even: 0.42, power: 10, reach: 17 };

export const CANAL_GLSL = /* glsl */`
#ifndef HP_CANAL
#define HP_CANAL
// 0: z between the sections, strength (0: not on the Cut)   1: floor of each   2: colour, share from everywhere   3: one answer for every point (the hands): direction and amount   4: 1 = use it, machines' lamps   5: z the field runs from and to
uniform vec4 uHpCut[6];
bool hpCutOn() { return uHpCut[0].w > 0.0; }
/** Lamps at p: xyz the direction it comes from times its amount, w the amount. */
vec4 hpCutField(vec3 p) {
  if (uHpCut[4].x > 0.5) return uHpCut[3]; int k = p.z > uHpCut[0].x ? 0 : p.z > uHpCut[0].y ? 1 : p.z > uHpCut[0].z ? 2 : 3; float half_ = ${((X1 - X0) / 2).toFixed(1)}, away = max(abs(p.x) - half_, max(p.z - uHpCut[5].y, uHpCut[5].x - p.z)); if (away > 6.0) return vec4(0.0);
  vec3 q = vec3((p.x - ${X0.toFixed(1)}) / ${(X1 - X0).toFixed(1)}, (p.y - uHpCut[1][k] - ${LOW.toFixed(2)}) / ${(DY * NY).toFixed(2)} + ${(0.5 / NY).toFixed(5)}, (p.z - uHpCut[5].x) / (uHpCut[5].y - uHpCut[5].x)); return textureLod(tHpField, q, 0.0) * (1.0 - smoothstep(0.0, 6.0, away)) * (1.0 - smoothstep(1.0, 1.4, q.y));
}
/** Their light on a surface facing n, as a radiance. */
vec3 hpCutGlow(vec3 p, vec3 n) { vec4 f = hpCutField(p + n * 0.4); float a = uHpCut[2].w; return uHpCut[2].rgb * uHpCut[0].w * max(a * f.w + (1.0 - a) * dot(n, f.xyz), 0.16 * f.w) * 0.31831; }
#endif
`;

const texel = new Uint16Array(NX * NY * NZ * 4), cells = new Float32Array(NX * NY * NZ * 4), rock = new Uint8Array(NX * NY * NZ), at3 = (i, j, k) => i + NX * (j + NY * k), xOf = (i) => X0 + ((i + 0.5) / NX) * (X1 - X0), zOf = (k) => site.Z0 + ((k + 0.5) / NZ) * (site.Z1 - site.Z0);
const SOLID = new Set(['quay', 'wall', 'roof', 'culvert', 'bed', 'pumpcase', /* the cold store; ice lets light through */ 'coldwall', 'pillar']), HOLLOW = 'cabin';
/** What stands in the light, in world metres: [x0, y0, z0, x1, y1, z1]. */
export const stoneOf = (D) => D.def.colliders.filter((c) => (SOLID.has(c.kind) || c.kind === HOLLOW || D.solid?.includes(c.kind)) && c.s && !c.ry).map(({ c, s }) => [c[0] - s[0] / 2, c[1] - s[1] / 2, c[2] - s[2] / 2, c[0] + s[0] / 2, c[1] + s[1] / 2, c[2] + s[2] / 2].map((v, i) => v + D.at[i % 3]));
/** Lamps of a section, world metres, each with its `power`. */
export const lampsOf = (D) => D.def.markers.filter((m) => m.type === 'light').map((m) => Object.assign(new Vector3(m.p[0] + D.at[0], m.p[1] + D.at[1], m.p[2] + D.at[2]), { power: lampPower(D.def, m) }));
/** Work out one section. The first one of another site takes the field over. */
export function bakeReach(D, lamps = lampsOf(D)) {
  if (site !== D.site) { site = D.site; cells.fill(0); texel.fill(0); } const { Z0, Z1 } = site, B = stoneOf(D), k0 = Math.max(0, Math.round(((D.z0 - Z0) / (Z1 - Z0)) * NZ)), k1 = Math.min(NZ, Math.round(((D.z1 - Z0) / (Z1 - Z0)) * NZ)) - 1, yOf = (j) => D.floor + LOW + j * DY;
  for (let k = k0; k <= k1; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = xOf(i), y = yOf(j), z = zOf(k), a = at3(i, j, k); rock[a] = +B.some((b) => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5]); cells.fill(0, a * 4, a * 4 + 4); }
  for (const { x: lx, y: ly, z: lz, power = 1 } of lamps) { const R = CANAL_LOOK.reach * Math.sqrt(power);
    const near = B.filter((b) => b[0] < lx + R && b[3] > lx - R && b[2] < lz + R && b[5] > lz - R && !(lx > b[0] - 0.05 && lx < b[3] + 0.05 && ly > b[1] - 0.05 && ly < b[4] + 0.05 && lz > b[2] - 0.05 && lz < b[5] + 0.05)); // a bracket on a wall is not inside it
    for (let k = k0; k <= k1; k++) { const z = zOf(k), dz = lz - z; if (Math.abs(dz) > R) continue; for (let i = 0; i < NX; i++) { const x = xOf(i), dx = lx - x; if (dx * dx + dz * dz > R * R) continue; for (let j = 0; j < NY; j++) { const a = at3(i, j, k); if (rock[a]) continue; const y = yOf(j), dy = ly - y, d2 = dx * dx + dy * dy + dz * dz, r = d2 / (R * R); if (r >= 1 || cut(near, x, y, z, lx, ly, lz)) continue; const d = Math.sqrt(d2 || 1), e = (((CANAL_LOOK.power * power) / (1.6 + d2)) * (1 - r * r)) / d, q = a * 4; cells[q] += e * dx; cells[q + 1] += e * dy; cells[q + 2] += e * dz; cells[q + 3] += e * d; } } }
  }
  // Cells inside the stone take over what is beside them, or whoever stands against a wall would be dark on that side; and a little goes round every corner.
  const base = at3(0, 0, k0) * 4, tmp = cells.slice(base, (at3(NX - 1, NY - 1, k1) + 1) * 4), free = (i, j, k) => i >= 0 && i < NX && j >= 0 && j < NY && k >= k0 && k <= k1 && !rock[at3(i, j, k)];
  for (let k = k0; k <= k1; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = at3(i, j, k), q = a * 4; let m = 0, x = 0, y = 0, z = 0, w = 0; for (const [u, v, t] of NEXT) { if (!free(i + u, j + v, k + t)) continue; const s = at3(i + u, j + v, k + t) * 4 - base; m++; x += tmp[s]; y += tmp[s + 1]; z += tmp[s + 2]; w += tmp[s + 3]; } if (m) { if (rock[a]) { cells[q] = x / m; cells[q + 1] = y / m; cells[q + 2] = z / m; cells[q + 3] = w / m; } else cells[q + 3] += (w / m) * 0.22; } for (let c = 0; c < 4; c++) texel[q + c] = DataUtils.toHalfFloat(clamp(cells[q + c], -900, 900)); }
}
const NEXT = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) NEXT.push([x, y, z]);
/** The same look-up on the CPU, nearest cell: direction times amount, amount. */
export function lampsAt(p, out = [0, 0, 0, 0]) { out[0] = out[1] = out[2] = out[3] = 0; const { Z0, Z1 } = site, D = site.reaches.find((d) => p.z > d.z0 && p.z <= d.z1); if (!D || p.x < X0 || p.x > X1) return out; const j = Math.round((p.y - D.floor - LOW) / DY); if (j >= NY) return out; const a = at3(clamp(Math.floor(((p.x - X0) / (X1 - X0)) * NX), 0, NX - 1), Math.max(0, j), clamp(Math.floor(((p.z - Z0) / (Z1 - Z0)) * NZ), 0, NZ - 1)) * 4; for (let c = 0; c < 4; c++) out[c] = cells[a + c]; return out; }

const MACH = 14 * 4, _v = new Vector3(), _q = new Quaternion(), cos = (a) => Math.cos((a * Math.PI) / 180);
/** One per renderer; ctx.render.canal. The environment switches it on with `share` (0..1) and says how bright the lamps look with `strength`. */
export class CanalLight {
  constructor() { /** Whose lamps: SITES[8], the Cut, or SITES[9], the cold store. The renderer says so when the works come on stage; then `share` need not be set. */ this.site = SITES[8]; this.share = 0; this.strength = 1; /** The cell house: how much its lamps burn, 0..1; the renderer sets it. */ this.mains = 1; this.lamps = []; this.baked = null; this.here = [0, 0, 0, 0]; this.lent = false; U.fill(0); }
  get on() { return this.share > 0 || !!this.site.own; }
  /** A machine's lamp. o: {node, or pos and dir (Vector3, kept by reference), length = 30, angle = 40 (full cone, degrees), color = [1, 1, 1], power = 6}. A node shines along its own -Z, or along `dir` in its own frame. Returns a handle: {level 0..1, power, off()}; off() and a reset take it down, a level above 0 hangs it up again. The four that matter most are lit; nothing throws a shadow in them. */
  add(o) { const L = this.lamps, h = { length: 30, angle: 40, color: [1, 1, 1], power: 6, node: null, pos: null, dir: null, at: new Vector3(), to: new Vector3(0, 0, -1), score: 0, ...o, off: () => { const i = L.indexOf(h); if (i >= 0) L.splice(i, 1); } }; let level = 0; Object.defineProperty(h, 'level', { get: () => level, set: (v) => { level = v; if (v > 0 && !L.includes(h)) L.push(h); } }); h.level = o.level ?? 1; return h; }
  reset() { this.lamps.length = 0; }
  /** Once a tick, after the camera has moved. */
  update(camera) {
    if (!this.on) { if (this.lent) { this.lent = false; pitField.image.data = this.pits; pitField.needsUpdate = true; U.fill(0); world.fill(0); for (let i = 0; i < MACHINES; i++) pitState[MACH + i * 12 + 3] = 0; } return; }
    if (this.baked !== this.site || site !== this.site) { this.baked = this.site; for (const D of this.site.reaches) bakeReach(D); if (this.lent) pitField.needsUpdate = true; } // once, behind the cut to the wharf or to the mole
    if (!this.lent) { this.lent = true; this.pits = pitField.image.data; pitField.image.data = texel; pitField.needsUpdate = true; }
    const e = camera.position, K = CANAL_LOOK, f = lampsAt(e, this.here), R = this.site.reaches, share = this._share; for (let i = 0; i < 3; i++) world[i] = R[i + 1] ? R[i].z0 : -1e6; world[3] = share * this.strength; for (let i = 0; i < 4; i++) world[4 + i] = (R[i] ?? R[0]).floor; world[20] = site.Z0; world[21] = site.Z1; world.set(this.site.lamp ?? K.lamp, 8); world[11] = K.even; world[16] = 0; let n = 0;
    for (const l of this.lamps) { if (l.node) { l.node.updateWorldMatrix(true, false); l.at.setFromMatrixPosition(l.node.matrixWorld); l.dir ? l.to.copy(l.dir) : l.to.set(0, 0, -1); l.to.transformDirection(l.node.matrixWorld); } else { if (l.pos) l.at.copy(l.pos); if (l.dir) l.to.copy(l.dir).normalize(); } l.score = (l.level * l.power * l.length) / (12 + l.at.distanceTo(e)); }
    if (this.lamps.length > 1) this.lamps.sort(byScore); const P = pitState; for (let i = 0; i < MACHINES; i++) { const l = this.lamps[i], o = MACH + i * 12; if (!l || l.level <= 0) { P[o + 3] = 0; continue; } n++; const h = Math.min(l.angle / 2, 176), k = l.power * l.level * share; P[o] = l.at.x; P[o + 1] = l.at.y; P[o + 2] = l.at.z; P[o + 3] = l.length; P[o + 4] = l.to.x; P[o + 5] = l.to.y; P[o + 6] = l.to.z; P[o + 7] = cos(h * 0.72); P[o + 8] = l.color[0] * k; P[o + 9] = l.color[1] * k; P[o + 10] = l.color[2] * k; P[o + 11] = cos(Math.min(h * 1.12, 180)); }
    world[17] = n; P[7 * 4 + 1] = 0; U.set(world);
    // The hands and the gun live in the camera's own space: one answer for all of them, seen from there.
    view.set(world); _q.copy(camera.quaternion).invert(); _v.set(f[0], f[1], f[2]).applyQuaternion(_q); view[12] = _v.x; view[13] = _v.y; view[14] = _v.z; view[15] = f[3]; view[16] = 1; view[17] = 0;
  }
  get _share() { return this.site === SITES[10] ? Math.max(this.mains, 0.02) : this.site.own ? 1 : this.share; }
  /** Radiance of a white grain at p in the light of the lamps, for effects and for skyLight. */
  airAt(p, out = [0, 0, 0]) { const f = lampsAt(p, _f), k = (this.on ? this.strength * this._share : 0) * 0.16 * f[3]; for (let i = 0; i < 3; i++) out[i] = CANAL_LOOK.lamp[i] * k; return out; }
}
const _f = [0, 0, 0, 0], byScore = (a, b) => b.score - a.score;
/** The first-person layer, and back. */
export const canalView = () => { if (world[3]) U.set(view); }; export const canalWorld = () => { if (world[3]) U.set(world); };
