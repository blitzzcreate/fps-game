// The barges one stands on (convoy.barges, platforms 'barge_1' ..) with their mooring ropes; breakfast, which is the last thing one sees: Basin Nine at first light (`api`, spread into convoyArt).
// It only looks: the water moves the barges (src/convoy/water/), the layout says what of them is solid. Models: barge_{barge,lighter,pontoon}.glb, breakfast.glb. Handoff: docs/handoff/bargeart.md.
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, SphereGeometry, Vector3 } from 'three';
import { TAU, clamp, noise1 } from '../core/math.js'; import { mergeStatic } from '../core/geometry.js'; import { CARS8, LOCK } from '../world/layout.js'; import { getMaterial } from '../render/materials.js'; import { blockout } from './blockout.js'; import { paletteMaterial, paletteSlot, palettize } from './palette.js';
import { FloatPaint, FloatSigns, FloatWood, NEAR, POWER, SteamMaterial, WARM, bargeGlobals, floatUniforms } from './bargemat.js'; import { PEOPLE } from './skiffart.js'; import { RoomMaterial, SpillMaterial, PeopleMaterial, skiffGlobals } from './skiffmat.js';

const _v = new Vector3(), _w = new Vector3(), _a = new Vector3(), _b = new Vector3(), _n = new Vector3(), _u = new Vector3(), _m = new Matrix4(), MODEL = (kind) => `convoy/barge_${kind}`, KINDS = ['barge', 'lighter', 'pontoon'];
/** Cells of barge_signs.webp (tools/blender/barge/barge_tex.py): columns and pitch as a share of the atlas. */ const GRID = { LOT: [4, 256 / 1024, 96 / 1024], NAME: [2, 512 / 1024, 88 / 1024] };
/** Which name a float has on her: barges, then lighters. A pontoon has none. */ const NAMES = { barge_1: 0, barge_4: 1, barge_8: 2, barge_2: 3, barge_3: 4, barge_5: 5, barge_6: 6, barge_9: 7 };
/** Strength of the lantern on a float, against a lamp of the Cut: in the water, and on her own planks, where it has to do for everybody who wants to jump. */ const LANTERN = 0.22, OWN = 0.75;

/** Move the sign under `node` on to cell i of its grid. */
function relabel(node, i, [cols, du, dv]) { node?.traverse((o) => { if (!o.isMesh) return; const g = (o.geometry = o.geometry.clone()), uv = g.attributes.uv, a = new Float32Array(uv.count * 2); for (let k = 0; k < uv.count; k++) { a[k * 2] = uv.getX(k) + (i % cols) * du; a[k * 2 + 1] = uv.getY(k) + Math.floor(i / cols) * dv; } g.setAttribute('uv', new BufferAttribute(a, 2)); }); }
/** A float as it looks, all of it in a few meshes: {group, lamp, cleats} or null if the model is missing. u: floatUniforms(). */
export function floatModel(ctx, kind, i, name, u) {
  const model = ctx.assets?.instance?.(MODEL(kind)); if (!model) return null; const group = new Group(); group.name = 'bargeArt'; group.add(model); relabel(model.getObjectByName('LOT'), i, GRID.LOT); if (name !== undefined) relabel(model.getObjectByName('NAME'), name, GRID.NAME); else model.getObjectByName('NAME')?.removeFromParent();
  group.updateMatrixWorld(true); const at = (n) => { const o = model.getObjectByName(n); return o ? new Vector3().setFromMatrixPosition(o.matrixWorld) : null; }, lamp = at('LAMP'), cleats = [1, 2, 3, 4].map((k) => at(`CLEAT_${k}`)).filter(Boolean);
  palettize(group); const pal = [paletteMaterial('metal'), paletteMaterial('salt')], paint = new FloatPaint(u), wood = new FloatWood(u), signs = new FloatSigns(u); group.traverse((o) => { if (!o.isMesh) return; if (pal.includes(o.material)) o.material = paint; else if (o.material.name === 'M_b_wood') o.material = wood; else if (o.material.name === 'M_decal_b') { o.material = signs; o.castShadow = false; } }); mergeStatic(group); return { group, lamp, cleats, paint };
}

// ── Mooring ropes
const SAG = 9, LOOP = 9, SIDES = 5, R = 0.02;
/** Ropes of one float: from a cleat over the coping to a bollard, or round a stake at the edge of the quay. They follow when she rises or falls. Points are in the frame of the barge. */
class Moorings {
  constructor(F, lines, paint) {
    const n = lines.length * (SAG + LOOP), g = new BufferGeometry(), slot = paletteSlot(getMaterial('M_b_rope')), ix = [], uv = new Float32Array(n * SIDES * 2), masks = new Float32Array(n * SIDES * 4); this.F = F; this.lines = lines; this.y = NaN; this.p = new Float32Array(n * 3);
    for (let i = 0; i < n * SIDES; i++) { masks[i * 4] = 0.9; masks[i * 4 + 3] = slot; uv[i * 2] = ((i % SIDES) / SIDES) * R * TAU; uv[i * 2 + 1] = Math.floor(i / SIDES) * 0.25; }
    for (let l = 0; l < lines.length; l++) for (let i = 0; i < SAG + LOOP - 1; i++) for (let k = 0; k < SIDES; k++) { const o = (l * (SAG + LOOP) + i) * SIDES, a = o + k, b = o + ((k + 1) % SIDES); ix.push(a, b, b + SIDES, a, b + SIDES, a + SIDES); }
    g.setAttribute('position', (this.P = new BufferAttribute(new Float32Array(n * SIDES * 3), 3).setUsage(DynamicDrawUsage))); g.setAttribute('normal', (this.N = new BufferAttribute(new Float32Array(n * SIDES * 3), 3).setUsage(DynamicDrawUsage))); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('masks', new BufferAttribute(masks, 4)); g.setIndex(ix);
    this.mesh = new Mesh(g, paint); this.mesh.name = 'moorings'; this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; F.platform.object3D.add(this.mesh);
  }
  update() {
    const P = this.F.platform, y = P.position.y; if (Math.abs(y - this.y) < 0.002) return; this.y = y; const p = this.p, put = (i, v) => { p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; }; let i = 0;
    for (const L of this.lines) { // slack where it hangs, then over the lip, then round what it is made fast to
      P.toLocal(L.lip, _b); _a.copy(L.cleat); const over = _b.distanceTo(_a), sag = Math.min(0.5, 0.10 + 0.05 * over) * clamp(1.4 - Math.abs(_b.y - _a.y) / 4, 0.25, 1);
      for (let k = 0; k < SAG; k++) { const t = k / (SAG - 1); _v.lerpVectors(_a, _b, t); _v.y -= sag * 4 * t * (1 - t); put(i++, _v); } for (let k = 0; k < LOOP; k++) put(i++, P.toLocal(L.loop[k], _v));
    }
    const A = this.P.array, B = this.N.array, n = SAG + LOOP; for (let l = 0; l < this.lines.length; l++) for (let k = 0; k < n; k++) { const o = l * n + k, q = (l * n + Math.max(0, k - 1)) * 3, r = (l * n + Math.min(n - 1, k + 1)) * 3; _n.set(p[r] - p[q], p[r + 1] - p[q + 1], p[r + 2] - p[q + 2]).normalize(); _u.set(_n.z, 0, -_n.x); if (_u.lengthSq() < 1e-6) _u.set(1, 0, 0); _u.normalize(); _w.crossVectors(_n, _u);
      for (let s = 0; s < SIDES; s++) { const c = Math.cos((s / SIDES) * TAU), d = Math.sin((s / SIDES) * TAU), j = (o * SIDES + s) * 3; for (let e = 0; e < 3; e++) { const nn = (e === 0 ? _u.x : e === 1 ? _u.y : _u.z) * c + (e === 0 ? _w.x : e === 1 ? _w.y : _w.z) * d; B[j + e] = nn; A[j + e] = p[o * 3 + e] + nn * R; } } }
    this.P.needsUpdate = this.N.needsUpdate = true;
  }
}
/** Where a float at her berth can be made fast: up to one rope forward and one aft. def: the section, f: the float, cleats in her own frame. */
export function berth(def, f, cleats, reach = 5.4) {
  const at = def.at, ry = (f.ry * Math.PI) / 180, pound = def.pounds.find((p) => p.floats.includes(f)), top = pound.bed + LOCK.quay, solid = def.colliders.filter((c) => c.kind === 'quay' && Math.abs(c.c[1] + c.s[1] / 2 - top) < 0.02), clear = def.colliders.filter((c) => !['quay', 'bed', 'bollard'].includes(c.kind)), bollards = def.colliders.filter((c) => c.kind === 'bollard' && Math.abs(c.c[1] - c.h / 2 - top) < 0.05);
  const on = (list, x, z, m = 0) => list.some((c) => { const w = (c.s?.[0] ?? c.r * 2) / 2, d = (c.s?.[2] ?? c.r * 2) / 2; return Math.abs(x - c.c[0]) < w - m && Math.abs(z - c.c[2]) < d - m; }), out = [], [x0, z0, x1, z1] = pound.box, best = {};
  cleats.forEach((c) => {
    const x = f.x + c.x * Math.cos(ry) + c.z * Math.sin(ry), z = f.z - c.x * Math.sin(ry) + c.z * Math.cos(ry), end = c.z < 0 ? 'fore' : 'aft';
    const offer = (d, lip, loop) => { if (d < reach && d < (best[end]?.d ?? 1e9)) best[end] = { d, cleat: c, lip, loop }; }, W = (px, py, pz) => new Vector3(px + at[0], py + at[1], pz + at[2]);
    for (const [ax, s, e] of [['x', -1, x0], ['x', 1, x1], ['z', -1, z0], ['z', 1, z1]]) {
      const d = Math.abs((ax === 'x' ? x : z) - e), side = ax === 'x' ? Math.sign(x - f.x) === s : Math.sign(z - f.z) === s; if (!side || d > reach) continue; const edge = (t, o, h) => (ax === 'x' ? [e + s * o, top + h, t] : [t, top + h, e + s * o]), along = ax === 'x' ? z : x;
      for (const b of bollards) { const bo = ((ax === 'x' ? b.c[0] : b.c[2]) - e) * s, bt = ax === 'x' ? b.c[2] : b.c[0], dd = Math.hypot(bt - along, d); if (bo < 0 || bo > 2 || dd > reach) continue; const loop = Array.from({ length: LOOP }, (_, k) => { const t = Math.PI + ((k / (LOOP - 1)) * 2 - 1) * 2.9 + (ax === 'x' ? 0 : Math.PI / 2) + (s < 0 ? Math.PI : 0); return W(b.c[0] + Math.cos(t) * 0.385, top + 0.44 + 0.012 * k, b.c[2] + Math.sin(t) * 0.385); }); offer(dd * 0.7, W(...edge(along + (bt - along) * 0.8, 0.02, 0.06)), loop); }
      for (const lead of [1.3, -1.3, 0.5]) { const t = along + lead * (c.z < 0 ? -1 : 1) * (ax === 'x' ? Math.cos(ry) || 1 : 1), [px, , pz] = edge(t, 0.35, 0); if (!on(solid, px, pz, 0.2) || on(clear, px, pz, -0.5)) continue; const loop = Array.from({ length: LOOP }, (_, k) => { const [qx, qy, qz] = k === 0 ? edge(t, 0.2, 0.03) : edge(t + Math.sin((k - 1) * 0.95) * 0.13, 0.42 - Math.cos((k - 1) * 0.95) * 0.13, 0.025 + 0.008 * (k % 2)); return W(qx, qy, qz); }); offer(Math.hypot(d, lead) + 0.4, W(...edge(t, 0.02, 0.03)), loop); break; }
    }
  }); for (const k of ['fore', 'aft']) if (best[k]) out.push(best[k]); return out;
}

/** One barge, lighter or pontoon on stage. */
class Float {
  constructor(ctx, v, i) {
    const { platform: P, def } = v, u = (this.u = floatUniforms()), berths = CARS8.find((c) => c.id === def.home.platform), f = berths?.pounds.find((p) => p.id === def.home.pound).floats.find((q) => q.id === def.id); this.v = v; this.platform = P; this.phase = i * 3.7; const M = floatModel(ctx, def.barge, i, NAMES[def.id], u); if (!M) { P.object3D.add(blockout(P)); return; }
    this.lampAt = M.lamp; P.object3D.add(M.group); if (berths && f) {
      const lamps = berths.markers.filter((m) => m.type === 'light').map((m) => ({ p: m.p, d: Math.hypot(m.p[0] - f.x, m.p[2] - f.z) })).sort((a, b) => a.d - b.d).slice(0, NEAR); lamps.forEach(({ p }, k) => u.uFLamp.value[k].set(p[0] + berths.at[0], p[1] + berths.at[1], p[2] + berths.at[2], POWER)); if (berths.roofed) u.uFSky.value = 0.12;
      const lines = berth(berths, f, M.cleats); this.lines = lines.length; if (lines.length) this.ropes = new Moorings(v, lines, M.paint);
    }
    if (this.lampAt) { const n = new Object3D(); n.position.copy(this.lampAt); P.object3D.add(n); this.glare = ctx.convoyArt?.lamps?.add({ platform: P, node: n, name: 'barge', color: 'white', intensity: 0.42, size: 0.95 }); this.glare?.local.copy(this.lampAt); this.shine = { pos: new Vector3(), color: WARM, power: 0 }; }
  }
  update(t) { const P = this.platform, on = P.object3D.visible && P.enabled; if (this.shine) { const k = on ? 0.88 + 0.12 * noise1(t * 2.3 + this.phase, 5) : 0; this.shine.power = LANTERN * k; if (on) { P.toWorld(this.lampAt, this.shine.pos); this.u.uFLamp.value[NEAR].set(this.shine.pos.x, this.shine.pos.y, this.shine.pos.z, POWER * OWN * k); if (this.glare) this.glare.intensity = 0.42 * k; } } if (on) this.ropes?.update(); }
}

export class BargeArt {
  constructor(ctx, arts) { this.ctx = ctx; this.arts = arts; this.t = 0; this.floats = []; for (const k of KINDS) ctx.assets?.loadModel?.(MODEL(k)); this.morning = new Breakfast(ctx); ctx.assets?.loadModel?.('convoy/breakfast'); this.api = { breakfast: this.morning.api }; ctx.events.on('convoy:train', () => this.morning.off()); }
  build() { this.ctx.convoy.barges.forEach((v, i) => this.floats.push(new Float(this.ctx, v, i))); this.morning.build(); }
  /** The water mirrors every lamp it is told of. Whoever sets a new list there leaves ours out: put them back. */
  _shine() { const L = this.ctx.render?.water?.lamps; if (!Array.isArray(L) || L === this.told) return; this.told = L; for (const f of this.floats) if (f.shine && !L.includes(f.shine)) L.push(f.shine); }
  update(dt) { this.t += dt; if (this.ctx.convoy.train === 8) { this._shine(); for (const f of this.floats) f.update(this.t); } this.morning.update(dt); }
  reset() { this.morning.off(); for (const f of this.floats) if (f.ropes) f.ropes.y = NaN; }
}

// ── Breakfast ───────────────────────────────────────────────────────────────────────────────────
/** The top pound behind the works, in the yard between the two graduation frames: world metres of its middle, the height of its water, and what lies on it ({kind, lot, name, x, z, ry} in its own frame). */
export const WHARF = { at: [-87, 0, -61.8], water: 0.15, half: [24, 7], floats: [{ kind: 'barge', lot: 0, name: 6, x: -10.9, z: 4.3, ry: 90 }, { kind: 'lighter', lot: 1, name: 7, x: 9, z: -5.05, ry: 90 }] };
/** Those of supper who are somewhere else in the morning: `section/group/number in the group` -> where to, in the frame of `to` (a section, or 'wharf'). Everybody else is still, or again, where they stood, and nobody looks up at the windows any more. */
export const MOVED = {
  'halt/canteen/0': { to: 'halt', x: -7.0, z: 22.35, ry: 222, yaw: -6, up: -4 }, 'halt/canteen/1': { to: 'halt', x: -1.6, z: 20.6, ry: 52, yaw: 14, up: 0 }, 'halt/canteen/2': { to: 'halt', x: -2.4, z: 19.9, ry: 236, yaw: 8, up: 2 },
  'halt/barricade/0': { to: 'wharf', x: -13.6, z: 8.9, ry: 12, yaw: 12, up: -4, y: 0.93 }, 'halt/barricade/1': { to: 'wharf', x: -12.5, z: 9.1, ry: 44, yaw: 6, up: 0, y: 0.93 }, 'rows/doorstep/1': { to: 'wharf', x: 1.2, z: -8.6, ry: 196, yaw: -10, up: -3, y: 0.93 },
};
/** Everybody who is about in the morning: {who, section, x, y, z, ry, yaw, up, scale, body}. */
export const MORNING = (() => { const n = {}; return PEOPLE.map((p, index) => { const k = `${p.section}/${p.group}`, who = `${k}/${(n[k] = (n[k] ?? -1) + 1)}`, m = MOVED[who]; return { ...p, index, who, up: Math.min(p.up, 6) * 0.6, ...(m ? { ...m, section: m.to } : {}) }; }); })();
/** The panes of the canteen behind its shutters, and its doorway: [x, z from, to, y from, to], frame of `halt`. */ const PANES = [[-8.394, 18.02, 20.68, 1.15, 2.85], [-8.394, 22.52, 25.18, 1.15, 2.85], [-8.285, 21.08, 22.12, 0.43, 2.44]], ROOMS = 12 /* the clock of the lit windows, skiffmat.js */;

/** A lamp that is out. */ const DEAD = new MeshStandardMaterial({ color: 0x1a2028, roughness: 0.25 });

class Breakfast {
  constructor(ctx) {
    this.ctx = ctx; this.on = false; this.t = 0; this.rate = 1; /** breakfast(on, seconds) -> seconds: Basin Nine in the morning (train 4 on stage). The lamps of the canteen come on over so many seconds; all the rest is there at once. */ this.api = (on = true, seconds = 4) => this.set(on, seconds); Object.defineProperty(this.api, 'on', { get: () => this.on }); Object.assign(this.api, { people: MORNING, wharf: WHARF });
  }
  build() {
    const { ctx } = this, root = (this.root = new Group()); root.name = 'breakfast'; root.visible = false; ctx.scene?.add(root); this.frames = new Map(); const frame = (id) => { let g = this.frames.get(id); if (!g) { g = new Group(); g.name = `breakfast_${id}`; root.add(g); this.frames.set(id, g); } return g; }, model = ctx.assets?.instance?.('convoy/breakfast');
    const street = frame('halt'), wharf = frame('wharf'); wharf.position.set(...WHARF.at);
    if (model) {
      for (const [name, g] of [['street', street], ['wharf', wharf]]) { const o = model.getObjectByName(name); if (!o) continue; const steam = []; o.traverse((q) => { if (/^STEAM/.test(q.name)) steam.push(q.position.clone().add(o.position)); }); const h = new Group(); h.add(o); o.position.set(0, 0, 0); palettize(h); mergeStatic(h); h.traverse((q) => { if (q.isMesh && /decal/.test(q.material.name)) q.castShadow = false; }); g.add(h); for (const p of steam) g.add(this._steam(p, steam.indexOf(p) ? 0.26 : 0.42)); }
    }
    for (const f of WHARF.floats) { const M = floatModel(ctx, f.kind, f.lot, f.name, floatUniforms()); if (!M) continue; M.group.position.set(f.x, WHARF.water + LOCK.free, f.z); M.group.rotation.y = (f.ry * Math.PI) / 180; wharf.add(M.group); }
    this._water(wharf); street.add(...this._rooms()); this._people(frame);
    // The company's blue lamps over the doors are out for good: a dead bulb over every one that burns in the model.
    this.lamps = (ctx.convoyArt?.lamps?.list ?? []).filter((l) => l.color === 'ink' && l.platform?.def.train === 4); for (const id of new Set(this.lamps.map((l) => l.platform.id))) { const list = this.lamps.filter((l) => l.platform.id === id), m = new InstancedMesh(new SphereGeometry(0.068, 10, 7), DEAD, list.length); m.name = 'bulbs'; list.forEach((l, i) => { const k = (l.size ?? 1.1) / 1.1; m.setMatrixAt(i, _m.makeScale(k, k * 1.15, k).setPosition(l.local.x, l.local.y + 0.035 * k, l.local.z)); }); m.computeBoundingSphere(); frame(id).add(m); }
  }
  _steam(p, h) { const g = new PlaneGeometry(h * 0.42, h, 1, 8); g.translate(0, h / 2, 0); const m = new Mesh(g, (this.steam ??= new SteamMaterial())); m.name = 'steam'; m.position.copy(p); m.renderOrder = 4; return m; }
  /** Brim full and flat. The sheet knows its own bed, so that the water does not look for one of the pounds of the real Cut. */
  _water(g) { const mat = this.ctx.render?.water?.material?.({ sea: true }), [x, z] = WHARF.half, w = new PlaneGeometry(2 * x, 2 * z, 12, 4); w.rotateX(-Math.PI / 2); const n = w.attributes.position.count; w.setAttribute('bed', new BufferAttribute(new Float32Array(n).fill(WHARF.water - 1.1), 1)); const under = new Mesh(new PlaneGeometry(2 * x, 2 * z).rotateX(-Math.PI / 2), getMaterial('M_b_dark')); under.position.y = 0.07; under.name = 'bed'; g.add(under); if (!mat) return; const m = new Mesh(w, mat); m.name = 'pound'; m.position.y = WHARF.water; m.renderOrder = 1; g.add(m); }
  _rooms() {
    const make = (name, mat, quads, ok) => { const pos = [], nor = [], uv = [], win = [], ix = []; for (const [pts, uvs, w] of quads) { const o = pos.length / 3; pts.forEach((p, i) => { pos.push(...p); nor.push(...ok); uv.push(...uvs[i]); win.push(...w); }); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } const g = new BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aWin', win, 4]]) g.setAttribute(k, new BufferAttribute(new Float32Array(a), n)); g.setIndex(ix); g.computeBoundingSphere(); const m = new Mesh(g, mat); m.name = name; return m; }, seeds = [0.31, 0.67, 0.12];
    // side = up x normal with the normal along +x: it runs to -z
    const rooms = make('rooms', new RoomMaterial(), PANES.map(([x, z0, z1, y0, y1], i) => { const w = z1 - z0, h = y1 - y0; return [[[x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1]], [[0, 0], [w, 0], [w, h], [0, h]], [w, h, seeds[i], 0.3 + i * 4]]; }), [1, 0, 0]);
    const spill = make('spill', new SpillMaterial(), PANES.map(([, z0, z1], i) => [[[-7.98, 0.425, z0 - 0.2], [-7.98, 0.425, z1 + 0.2], [-5.0, 0.425, z1 + 1.2], [-5.0, 0.425, z0 - 1.2]], [[0, 0], [1, 0], [1, 1], [0, 1]], [0, i === 2 ? 0.16 : 0.10, seeds[i], 0.3 + i * 4]]), [0, 1, 0]); spill.renderOrder = 1; return [rooms, spill];
  }
  /** The very same people as at supper: taken out of the meshes that skiffart.js has made of them, dressed and all, turned round and set down again. One mesh a section. */
  _people(frame) {
    const from = this.ctx.scene?.getObjectByName?.('supper'), DEG = Math.PI / 180; if (!from) return; const out = new Map(), was = new Matrix4(), now = new Matrix4(), head = new Matrix4(), e = new Euler(), q = new Quaternion(), s = new Vector3(), J = new Vector3(), v = new Vector3(), place = (m, p) => m.compose(v.set(p.x, p.y, p.z), q.setFromEuler(e.set(0, p.ry * DEG, 0, 'XYZ')), s.setScalar(p.scale));
    for (const id of new Set(PEOPLE.map((p) => p.section))) {
      const mesh = from.getObjectByName(`supper_${id}`)?.getObjectByName('people'); if (!mesh) continue; const A = mesh.geometry.attributes, I = mesh.geometry.index.array, n = A.position.count, list = MORNING.filter((p) => PEOPLE[p.index].section === id && p.body !== 'rider'); let i = 0, k = 0, who = 0;
      while (i < n) { // a person ends where the next one's phase begins; a rider has that of whoever carries her
        const ph = A.aPivot.getW(i); let j = i; while (j < n && A.aPivot.getW(j) === ph) j++; let l = k; while (l < I.length && I[l] < j) l++; const p = list[who++], old = p && PEOPLE[p.index]; if (!p) break; place(was, old).invert(); place(now, p).multiply(was); let O = out.get(p.section); if (!O) out.set(p.section, (O = { ix: [], n: 0, a: Object.fromEntries(Object.keys(A).map((c) => [c, []])) })); const lone = PEOPLE[p.index + 1]?.body !== 'rider';
        for (let c = i; c < j; c++) {
          J.fromBufferAttribute(A.aPivot, c); const turned = lone && A.aBody.getX(c) > 0.5; if (turned) { head.makeTranslation(J.x, J.y, J.z).multiply(_m.makeRotationFromEuler(e.set(0, old.ry * DEG, 0, 'YXZ'))).multiply(_m.makeRotationFromEuler(e.set(p.up * DEG, p.yaw * DEG, 0, 'YXZ'))).multiply(_m.makeRotationFromEuler(e.set(old.up * DEG, old.yaw * DEG, 0, 'YXZ')).invert()).multiply(_m.makeRotationFromEuler(e.set(0, old.ry * DEG, 0, 'YXZ')).invert()).multiply(_m.makeTranslation(-J.x, -J.y, -J.z)); }
          v.fromBufferAttribute(A.position, c); if (turned) v.applyMatrix4(head); v.applyMatrix4(now); O.a.position.push(v.x, v.y, v.z); v.fromBufferAttribute(A.normal, c); if (turned) v.transformDirection(head); v.transformDirection(now); O.a.normal.push(v.x, v.y, v.z); J.applyMatrix4(now); O.a.aPivot.push(J.x, J.y, J.z, ph);
          const warm = p.who === 'halt/canteen/0' ? 0.12 : 0; O.a.aWarm.push(-1, 0.4, -0.3, warm); for (const name of ['uv', 'color', 'masks', 'aBody']) for (let d = 0; d < A[name].itemSize; d++) O.a[name].push(A[name].getComponent(c, d));
        }
        for (; k < l; k++) O.ix.push(I[k] - i + O.n); O.n += j - i; i = j;
      }
    }
    const mat = new PeopleMaterial(); for (const [id, O] of out) { const g = new BufferGeometry(); for (const [k, a] of Object.entries(O.a)) g.setAttribute(k, new BufferAttribute(new Float32Array(a), a.length / O.n)); g.setIndex(O.ix); g.computeBoundingSphere(); const m = new Mesh(g, mat); m.name = 'people'; m.castShadow = m.receiveShadow = true; frame(id).add(m); }
  }
  set(on, seconds = 4) {
    if (!on) { this.off(); return 0; } const { ctx } = this; if (ctx.convoy.train !== 4 || !this.root) return 0; if (ctx.convoyArt?.supper?.on) ctx.convoyArt.supper(false); const s = Math.max(0, seconds); this.rate = s > 0 ? ROOMS / s : 1; this.t = s > 0 ? 0 : ROOMS + 5; this.on = true; this.root.visible = true; this._lamps(false); ctx.convoyArt?.shutters?.hold?.(true);
    for (const [id, g] of this.frames) { const P = id === 'wharf' ? null : ctx.convoy.get(id); if (P) { P.object3D.updateWorldMatrix(true, false); g.matrixAutoUpdate = false; g.matrix.copy(P.object3D.matrixWorld); g.matrixWorldNeedsUpdate = true; } } skiffGlobals.uSupperTime.value = this.t; return s;
  }
  off() { if (!this.on) return; this.on = false; this.root.visible = false; this._lamps(true); if (this.ctx.convoyArt?.supper?.on) return; /* the evening has the lamps and the shutters now */ skiffGlobals.uSupperTime.value = -1; this.ctx.convoyArt?.shutters?.hold?.(false); }
  _lamps(on) { for (const l of this.lamps) l.on = on; }
  update(dt) { if (!this.on) return; if (this.ctx.convoy.train !== 4 || this.ctx.convoyArt?.supper?.on) return this.off(); this.t += dt * this.rate; skiffGlobals.uSupperTime.value = this.t; skiffGlobals.uPeopleTime.value += dt; bargeGlobals.uBreakTime.value += dt; }
}
