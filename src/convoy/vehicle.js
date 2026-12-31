// Visuals of one vehicle: loads its models, folds them into a few draws, and drives everything that moves by node name.
// Node names understood (see docs/handoff/convoy.md): DYN_ WHEEL_ FAN_ SWING_ SHAKE_ BEACON_ JOINT_ TRACK_ LINK EMIT_ LIGHT_ CABLE_ CLOTH_ NS_
import { Box3, Frustum, Group, Matrix4, Object3D, Quaternion, Sphere, Vector3 } from 'three';
import { mergeStatic as merge, bulletMeshLater, toSkinned } from '../core/geometry.js';
import { noise1, Spring, clamp } from '../core/math.js';
import { palettize } from './palette.js'; import { bare, plain, shadowCaster, simplify, withIndex } from './lod.js'; import { buildCloth, buildTracks, CableSet } from './motion.js'; import { blockout, blockoutMesh } from './blockout.js'; import { addClutterColliders, clutterMeshes } from './clutter.js'; import { deckOf, isYard } from './deck.js'; 

const ANIM = /^(WHEEL|FAN|SWING|SHAKE|BEACON|DRAWBAR|JOINT)/, X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), _q = new Quaternion(), _q2 = new Quaternion(), _v = new Vector3(), TAU = Math.PI * 2;
/** Colliders whose looks are not ours: rolling wagons, levers and live rail belong to yard/, the legs of the signal tower to dispatch. */
const HAZARD = new Set(['wagon', 'lever', 'live', 'towerleg', /* drawn on the car it was: hoistart.js */ 'wreck']);
/** Of a small moving thing only the big metal parts throw a shadow: each caster is drawn once more per shadow tile. */
const heavyOnly = (root) => root.traverse((m) => { if (m.isMesh && !/pal_(metal|armor)/.test(m.material.name)) m.castShadow = false; });
const extentZ = (meshes) => { let a = Infinity, b = -Infinity; for (const m of meshes) { m.geometry.computeBoundingBox(); a = Math.min(a, m.geometry.boundingBox.min.z); b = Math.max(b, m.geometry.boundingBox.max.z); } return [a, b]; };
/** Materials of things that are lower than the walls. */ const LOW = /ballast|y_wood|walkway|pal_rubber|pal_armor|M_decal$|M_props|t_paving|t_wood|t_canvas|t_brine|M_decal_t/, _f = new Frustum(), _m = new Matrix4(), _b = new Box3();
/** Number One's body is its own (src/numberone): the chocks, the cowl, the shearer and the pumps are not drawn here, neither is a cage that is not there. */ const NUMBERONE = new Set(['chock', 'shearer', 'pump']), foreign = (P, c) => HAZARD.has(c.kind) || (P.def.train === 6 && NUMBERONE.has(c.kind)) || (P.def.train === 9 && ICEWORKS.has(c.kind)) || /* the Charge's own (src/charge) */ (P.def.train === 10 && (c.kind === 'charge' || c.kind === 'crystalwall')) || /* the minster: stones, gargoyles, awnings and loads belong to stoneart.js and rain/, the Crown to src/crown */ (P.def.train === 11 && (!!c.def.stone || MINSTER.has(c.kind))) || /* the Lodestar: coils, plating, scrap and heaps belong to magnet/ and scrapart.js, the Lift to src/lift */ (P.def.train === 12 && LODESTAR.has(c.kind)) || /* the floor of a pan: the hazards draw it */ c.bare;
/** Drawn by others on the Lodestar. */ const LODESTAR = new Set(['coil', 'plating', 'scrap', 'heap', 'mainmagnet']);
/** Drawn by others in the minster. */ const MINSTER = new Set(['spout', 'awning', 'load', 'crown']);
/** Drawn by src/convoy/ice, with or without a model of the section. */ const ICEWORKS = new Set(['ice', 'hopper']);
const hasMesh = (o, skip) => { if (o.isMesh) return true; for (const c of o.children) if (!skip?.(c) && hasMesh(c, skip)) return true; return false; };
const mergeStatic = (o, opts = {}) => (hasMesh(o, opts.skip) ? merge(o, opts) : { meshes: [], triangles: 0 });
/** Named node, as opposed to the mesh holders the exporter adds. */
const isNode = (o) => !o.isMesh && !/__mesh/.test(o.name) && !/__mesh/.test(o.parent?.name ?? '');
const animAncestor = (o, root) => { for (let p = o.parent; p && p !== root; p = p.parent) if (isNode(p) && (ANIM.test(p.name) || p.name.startsWith('DYN_') || p.userData.own)) return p; return null; };
const inDyn = (o) => { for (let p = o.parent; p; p = p.parent) if (p.name?.startsWith('DYN_')) return p; return null; };

const EXTRA = [['slag', (m) => m.userData.slag], ['gravel', (m) => /ballast|stone/.test(m.name)], ['concrete', (m) => /concrete|y_wood/.test(m.name)], ['plaster', (m) => /t_wall/.test(m.name)], ['paving', (m) => /t_paving/.test(m.name)], ['wood', (m) => /t_wood|t_canvas|o_wood|p_wood/.test(m.name)], ['marble', (m) => /o_marble/.test(m.name)], ['lino', (m) => /o_lino/.test(m.name)], ['carpet', (m) => /o_carpet/.test(m.name)], ['paper', (m) => /o_files/.test(m.name)], ['rocksalt', (m) => /p_salt|p_floor/.test(m.name)], ['belt', (m) => /p_belt/.test(m.name)], /* the ship; `glass` in the name of its grating only keeps a transparent thing in the bullet mesh */ ['grate', (m) => /a_grateglass/.test(m.name)], ['canvas', (m) => /a_(skin|lining|cell)/.test(m.name)], ['rope', (m) => /a_net/.test(m.name)], ['rocksalt', (m) => /a_salt/.test(m.name)], /* the Cut */ ['stone', (m) => /cut_(ashlar|flag)/.test(m.name)], ['timber', (m) => /cut_oak/.test(m.name)], ['mud', (m) => /cut_mud/.test(m.name)], /* the ice works */ ...[[/brick/, 'brick'], [/flag|ashlar/, 'stone'], [/cork/, 'cork'], [/timber/, 'timber'], [/hoar/, 'rime'], [/icicle|glaze|sea/, 'ice'], [/grit/, 'grit'], [/glass/, 'glass']].map(([re, s]) => [s, (m) => /^M_works_/.test(m.name) && re.test(m.name)]), /* the minster */ ...['granite', 'lead', 'oak', 'glass'].map((s) => [s, (m) => /^M_minster_/.test(m.name) && m.name.includes(s)]), /* the Lodestar */ ...['teak', 'chain', 'brass', 'rubber', 'steel'].map((s) => [s, (m) => /^M_lodestar_/.test(m.name) && m.name.includes(s)])];
/** Bullet mesh that also knows molten slag, ballast and concrete: each goes last, so its triangles are one range. */
function bulletMesh(solid, root) {
  const rest = [], own = EXTRA.map(() => []); for (const m of solid) { const i = EXTRA.findIndex(([, is]) => is(m.material)); (i < 0 ? rest : own[i]).push(m); }
  const tris = (l) => l.reduce((n, m) => n + m.geometry.index.count / 3, 0), counts = [tris(rest), own.map(tris)], later = bulletMeshLater([...rest, ...own.flat()], root); return () => {
  const mesh = later(); if (!own.some((l) => l.length)) return mesh; const at = mesh.userData.surfaceAt, ends = []; let t = counts[0]; const first = t; own.forEach((l, i) => ends.push([(t += counts[1][i]), EXTRA[i][0]]));
  mesh.userData.surfaceAt = (hit) => (hit.faceIndex < first ? at(hit) : ends.find((e) => hit.faceIndex < e[0])?.[1] ?? 'metal'); return mesh;
  };
}

export class VehicleArt {
  constructor(ctx, vehicle, lamps) {
    this.ctx = ctx; this.vehicle = vehicle; this.platform = vehicle.platform; this.id = vehicle.id; this.lamps = lamps; this.seed = vehicle.idx * 17 + 3;
    /** A hall of Head Office or a district of the pit: a yard section with walls and a ceiling, unseen from any other one unless the door between is open. */ this.hall = vehicle.def.train === 5 || vehicle.def.train === 6; /** A section of the Underwriter: its hull is seen from outside, from every side, by whoever flies round it (shipart.js). */ this.ship = vehicle.def.train === 7; /** A section of the yard: one model, no chassis, nothing below the floor, and it never moves. */ this.yard = isYard(this.platform); this.models = this.yard ? [`convoy/${{ 4: 'town', 5: 'office', 6: 'pit', 7: 'ship', 8: 'cut', 9: 'works', 10: 'station', 11: 'minster', 12: 'lodestar' }[vehicle.def.train] ?? 'yard'}_${this.id}`] : vehicle.isCar ? [`convoy/chassis_${this.id}`, `convoy/${this.id}`] : [`convoy/${this.id}`]; for (const m of this.models) ctx.assets.loadModel(m); ctx.assets.loadModel('props/clutter'); addClutterColliders(this.platform);
    this.dyn = []; this.spins = []; this.swings = []; this.shakes = []; this.emitters = []; this.locators = new Map(); this.tracks = null; this.cables = null; this.dist = 0; this.t = this.seed; this.sx = new Spring(26, 1.6); this.sz = new Spring(26, 1.6); this.lastRoll = this.lastPitch = this.lastHeave = 0; this.detail = null; /** Speed of wheels that belong to a moving part (gantry) instead of the ground. */ this.localSpeed = 0; this.parts = []; this.statics = []; this.cloths = []; this.emitting = false; this.moving = null; this.lods = false;
  }
  build() {
    const { ctx, platform: P } = this, root = (this.root = new Group()); root.name = `art:${this.id}`; const scenes = this.models.map((n) => { const s = ctx.assets.scene(n); if (s) root.add(s); return s; }), top = !!scenes[scenes.length - 1], chassis = !!scenes[0]; this.complete = scenes.every(Boolean);
    root.updateMatrixWorld(true); const nodes = []; root.traverse((o) => { if (o !== root && isNode(o) && o.name && !scenes.includes(o)) nodes.push(o); }); const animTop = [], owned = [], dynNodes = new Map(), links = new Map(), trackDefs = [], cables = [], cloths = [];
    for (const o of nodes) {
      const n = o.name, x = o.userData ?? {}; if (!this.locators.has(n)) this.locators.set(n, o);
      if (x.own) owned.push(o); /* a thing of its own that somebody animates: a relay cabinet */ else if (n.startsWith('DYN_')) dynNodes.set(n.slice(4), o);
      else if (ANIM.test(n)) { if (!animAncestor(o, root)) animTop.push(o); this._register(o, n, x); }
      else if (n.startsWith('TRACK_')) { if (x.loop && x.links) trackDefs.push({ matrix: new Matrix4().copy(o.matrixWorld), loop: [...x.loop], links: x.links, link: x.link ?? 'LINK' }); }
      else if (/^LINK/.test(n)) links.set(n, o); else if (n.startsWith('CLOTH_')) cloths.push([o, x]);
      else if (n.startsWith('EMIT_')) this.emitters.push({ node: o, kind: n.split('_')[1], x, handle: null, timer: 1 + Math.random() * 4 });
      else if (n.startsWith('LIGHT_')) this.lamps.add({ platform: P, node: o, moving: !!animAncestor(o, root), ...x, name: n.slice(6) }); /* last: the glTF loader leaves the raw node name in the extras */
      else if (n.startsWith('CABLE_') && x.to) { const a = new Vector3().setFromMatrixPosition(o.matrixWorld), b = new Vector3(...x.to).applyMatrix4(o.parent.matrixWorld); cables.push({ a, b, r: x.r ?? 0.02, sag: x.sag ?? 0.3, sway: x.sway, mat: x.mat }); }
    }
    palettize(root); const part = (meshes, under = false, z = null) => { const p = { /** Extent along the platform, for a piece of the yard. */ z, /** Hull of the ship: seen when nothing inside it is. */ shell: false, meshes, under, level: 0, levels: meshes.map((m) => [m.geometry]) }; this.parts.push(p); return p; };
    // Tracks.
    if (trackDefs.length) { const l = links.get(trackDefs[0].link) ?? links.values().next().value; if (l) this.tracks = buildTracks(l, trackDefs); } for (const l of links.values()) l.removeFromParent();
    const inv = new Matrix4(); for (let i = 0; i < cloths.length; i++) { const [o, x] = cloths[i]; cloths[i] = buildCloth(o, x, inv); o.removeFromParent(); } this.cloths = cloths;
    // Moving parts: everything that spins or swings becomes one skinned mesh per material.
    if (animTop.length) { const g = new Group(); g.name = 'moving'; root.add(g); g.updateMatrixWorld(true); for (const o of animTop) g.attach(o); const { skinned } = toSkinned(g), L = P.size[2]; for (const m of skinned) { m.boundingSphere = new Sphere(new Vector3(0, 6, 0), L * 0.5 + 10); m.computeBoundingSphere = () => {}; m.frustumCulled = true; } this.moving = skinned; if (this.yard) for (const m of skinned) m.castShadow = false; part(skinned, this.vehicle.isCar && !this.yard); }
    /* Everything heavy that moves in a hall is one skinned mesh a material. */ const works = this.hall ? new Group() : null; if (works) { works.name = 'works'; root.add(works); }
    // Doors, gantries, carriages: one group each, positioned at their collider.
    for (const [name, o] of dynNodes) { const c = P.collider(name); if (works && c && c.kind !== 'door') { works.attach(o); this.dyn.push({ c, o, joint: true }); continue; } let moving = false; o.traverse((k) => { if (k !== o && isNode(k) && ANIM.test(k.name)) moving = true; }); root.attach(o); if (moving) for (const m of toSkinned(o, { radius: 9 }).skinned) m.boundingSphere.center.set(0, 0, 0); else mergeStatic(o); if (this.yard) heavyOnly(o); if (c) this.dyn.push({ c, o }); }
    if (works?.children.length) for (const m of toSkinned(works, { radius: 60 }).skinned) { m.boundingSphere.center.set(0, 0, 0); m.castShadow = !/glow|decal/.test(m.material.name); }
    for (const o of owned) { root.attach(o); for (const m of toSkinned(o, { radius: 4 }).skinned) m.boundingSphere.center.set(0, 1.5, 0); heavyOnly(o); const c = P.collider(o.name); if (c?.kind === 'panel') { dynNodes.set(o.name, o); this.dyn.push({ c, o }); } /* gone when a bailiff has come through */ }
    // Everything else, per model file. NS_ nodes are small detail: no shadows, hidden from afar.
    const small = nodes.filter((o) => o.name.startsWith('NS_') && o.parent); this.details = []; if (this.yard) for (const o of small) { const { meshes } = mergeStatic(o); for (const m of meshes) m.castShadow = false; if (meshes.length) this.details.push({ o, z: extentZ(meshes) }); } else if (small.length) { this.detail = new Group(); this.detail.name = 'detail'; for (const o of small) this.detail.attach(o); mergeStatic(this.detail); for (const m of this.detail.children) if (m.isMesh) m.castShadow = false; }
    const extra = clutterMeshes(ctx.assets, P, this.vehicle.def.train === 2 ? scenes[scenes.length - 1] : null); if (extra) scenes[scenes.length - 1]?.add(extra); const keep = new Set([...dynNodes.values(), ...owned]), statics = []; if (this.yard && scenes[0]) for (const o of nodes) if (/^static_\d+$/.test(o.name)) { const { meshes } = mergeStatic(o); if (!meshes.length) continue; part(meshes, false, extentZ(meshes)).shell = this.ship && /^static_1\d$/.test(o.name); statics.push(...meshes); keep.add(o); for (const m of meshes) if (/ballast/.test(m.material.name) || m.material.userData.ground) m.castShadow = false; } else if (/^soft_\d+$/.test(o.name)) { /* leaves and washing: no bullet stops on them, so they stay out of the statics */ const { meshes } = mergeStatic(o); if (meshes.length) part(meshes, false, extentZ(meshes)); keep.add(o); }
    for (const d of this.details) keep.add(d.o);
    scenes.forEach((sc, i) => { if (!sc) return; const { meshes } = mergeStatic(sc, { skip: (o) => keep.has(o) }); part(meshes, i === 0 && scenes.length > 1); statics.push(...meshes); }); this.statics = statics; if (this.detail) root.add(this.detail); if (this.tracks) root.add(this.tracks.mesh);
    if (cables.length) this.cables = new CableSet(root, cables);
    for (const c of cloths) root.add(c.mesh);
    // Fallbacks.
    const using = ctx.game?.using ?? {}, blocks = []; if (!top) { const b = blockout(P, (c) => !(chassis && c.kind === 'hull') && c.kind !== 'barrel' && c.kind !== 'clutter' && c.solid !== false && !foreign(P, c)); root.add(b); blocks.push(...b.children); } if (!chassis && this.vehicle.isCar && top) { const b = blockout(P, (c) => c.kind === 'hull'); root.add(b); blocks.push(...b.children); }
    for (const c of P.colliders) if (c.tags.includes('dynamic') && !foreign(P, c) && !(this.hall && c.kind === 'fall' && top) /* pitart.js lays them */ && !(this.ship && top && (c.kind === 'cell' || c.kind === 'net')) /* shipart.js hangs them */ && !dynNodes.has(c.name) && !(c.kind === 'carriage' && (top || using.turrets === 'real'))) { const o = new Object3D(); o.name = `DYN_${c.name}`; const m = blockoutMesh(c, true); m.quaternion.identity(); o.add(m); root.add(o); this.dyn.push({ c, o }); }
    P.object3D.add(root); P.object3D.updateMatrixWorld(true); const solid = [...statics, ...blocks].filter((m) => !m.material.transparent || /glass/.test(m.material.name)); if (solid.length && (top || chassis)) P.setVisualMesh(bulletMesh(solid, P.object3D));
  }
  /** Coarser index buffers for distance, and a single shadow caster. Runs in the background; until it is done the full meshes are used. */
  async buildLods(background = true) {
    if (this.yard) { for (const p of this.parts) if (p.z) { p.box = new Box3(); for (const m of p.meshes) p.box.union(m.geometry.boundingBox); p.meshes.forEach((m) => this._cull(m, p.box)); } for (const p of this.parts) await this._buildLods([p], background, { shadowError: 0.05, farError: 0.16, floor: deckOf(this.platform) + 0.085, ...(this.hall ? { light: 0.22, farError: 0.14 } : {}), ...(this.vehicle.def.train === 6 ? { shadowError: 0.02, strict: true } : {}), /* hung in the air: what is under the walks throws a shadow on the hull as well */ ...(this.ship ? { light: 0.22, floor: -Infinity, shadowError: 0.04, farError: 0.10 } : {}), /* pools of lamp light stay on the stone */ ...(this.vehicle.def.train === 8 ? { light: 0.22 } : {}), /* long flat halls again: a loose caster throws straight shadows that nothing stands in */ ...(this.vehicle.def.train === 9 ? { light: 0.22, shadowError: 0.02, strict: true } : {}) }); this.lods = true; return; } await this._buildLods(this.parts, background); this.lods = true;
  }
  async _buildLods(parts, background, opts = {}) {
    const slots = parts.flatMap((p) => p.meshes.map((m, i) => ({ p, i, m, cast: this.statics.includes(m) && m.castShadow && !m.material.transparent }))); if (!slots.length) return;
    const r = await simplify({ meshes: slots.map(({ m, cast }) => plain(m.geometry, cast, m.material.transparent)), link: this.tracks?.link ?? null, ...opts }, background);
    slots.forEach(({ p, i, m }, k) => { const l = r.levels[k], g = m.geometry; p.levels[i] = l ? [g, ...l.map((x) => withIndex(g, x, !!m.material.userData.keepMasks))] : [g, g, g]; }); if (r.link) this.tracks.setFarLink(r.link);
    if (r.shadow?.index.length) { this.shadow = shadowCaster(bare(r.shadow)); this.root.add(this.shadow); (this.casters ??= []).push(this.shadow); for (const s of slots) if (s.cast) s.m.castShadow = false; }
  }
  /** Pick detail levels from the camera position. Under-deck parts stay coarse while the camera is on the deck above them. */
  _lod(cam) {
    if (!this.lods || !this.platform.object3D.visible) return; const P = this.platform, [W, , L] = P.size, l = P.toLocal(cam, _v), dx = Math.max(Math.abs(l.x) - W / 2, 0), dz = Math.max(Math.abs(l.z) - L / 2, 0), d = Math.hypot(dx, dz, Math.max(l.y - 14, 0)), on = !this.yard && l.y > 6.9 && dx + dz < 0.01, past = (lim, was) => d > lim * (was ? 0.9 : 1); // 0.9: do not flicker at a threshold
    const low = this.ctx.render?.quality === 'low'; if (this.yard) return this._lodYard(l, dx, low); if (this.detail) this.detail.visible = !past(low ? 16 : 38, !this.detail.visible);
    for (const p of this.parts) { const k = past(low ? 45 : 85, p.level > 1) ? 2 : past(low ? 8 : 14, p.level > 0) || (p.under && on) ? 1 : 0; if (k === p.level || !p.levels[0]?.[k]) continue; p.level = k; p.meshes.forEach((m, i) => { m.geometry = p.levels[i][k]; }); if (p.meshes === this.moving) for (const m of p.meshes) m.castShadow = k < 1; }
    this.tracks?.setFar((this._tf = past(26, this._tf) || on));
  }
  /** The yard is long and you stand in it: every piece of a section has its own distance. Behind a shut gate only what rises over the 4.5 m walls can be seen from the ground. */
  _lodYard(l, dx, low) {
    if (this.ship) this._inside(l);
    if (this.hall && (this.root.visible = this._seen(l)) === false) return;
    const far = (z) => Math.hypot(dx, Math.max(z[0] - l.z, l.z - z[1], 0)), past = (d, lim, was) => d > lim * (was ? 0.9 : 1), shut = this.hall || this.ship ? 0 : this._shut(l);
    if (shut !== this.shut) { this.shut = shut; for (const m of this.statics) m.visible = !shut || !LOW.test(m.material.name); for (const c of this.casters ?? []) c.visible = shut !== 1; }
    for (const p of this.parts) { const d = p.z ? far(p.z) : Math.hypot(dx, Math.max(Math.abs(l.z) - this.platform.size[2] / 2, 0)), k = shut || past(d, low ? 24 : 40, p.level > 1) ? 2 : past(d, low ? 2 : 6, p.level > 0) ? 1 : 0; if (k === p.level || !p.levels[0]?.[k]) continue; p.level = k; p.meshes.forEach((m, i) => { m.geometry = p.levels[i][k]; if (p.box) this._cull(m, p.box); }); }
    for (const e of this.details) e.o.visible = !shut && this.full !== false && !past(far(e.z), low ? 4 : 14, !e.o.visible);
  }
  /** Is anything of this hall to be seen? From inside it, through an open door from the next one, or from outside the tower. */
  _seen(l) {
    const { ctx } = this, halls = (this._cars ??= ctx.convoy.trainCars(this.vehicle.def.train)), me = halls.indexOf(this.platform), z = this.platform.position.z + l.z, y = this.platform.position.y + l.y, at = halls.findIndex((P) => Math.abs(z - P.position.z) <= P.size[2] / 2 && Math.abs(l.x) < P.size[0] / 2 && y > P.position.y - 1 && y < P.position.y + (this.vehicle.def.train === 6 ? 44 : 22));
    if (at < 0 || at === me) return true; if (Math.abs(at - me) > 1) return false; const door = halls[Math.min(at, me)].colliders.find((c) => c.kind === 'door' && c.tags.includes('dynamic')); return !door || !door.enabled || door.center.y > door.def.c[1] + 0.02;
  }
  /** From inside the keel nothing of the back or the bow can be seen, from the back or from high up nothing of what is inside the keel and the stern, and between those two there is a gate. */
  _inside(l) {
    const P = this.platform.position, x = Math.abs(l.x), y = P.y + l.y, z = P.z + l.z, keel = x < 15.1 && y > 397 && y < 413 && z < 56 && z > -16, me = this.id, on = !(keel && (me === 'back' || me === 'bow')), mouth = x < 14 && y < 411 && z >= 56 && z < 104, gate = (this._gate ??= this.ctx.convoy.get('stern')?.collider('gate')), shut = !!gate?.enabled && gate.center.y < gate.def.c[1] + 0.02, full = !((me === 'keel' && ((!keel && y > 416) || (mouth && shut))) || (me === 'stern' && (y > 424 || (keel && shut))) || (mouth && (me === 'back' || me === 'bow')));
    this.root.visible = on; if (full === this.full) return; this.full = full; for (const p of this.parts) if (p.z && !p.shell) for (const m of p.meshes) m.visible = full; for (const e of this.details) e.o.visible = full;
  }
  /** 0: in the open. 1: this section lies ahead (-Z) of a shut gate between it and the camera, 2: behind one. Its shadows fall towards -Z, so in case 2 they still count. */
  _shut(l) {
    const L = this.platform.size[2] / 2; const town = this.vehicle.def.train === 4; /* what divides the town's sections is 7.9 m high */ if (l.y > (town ? 7.9 : 5.2) || Math.abs(l.x) > (town ? 22 : 20) || Math.abs(l.z) <= L) return 0; const { ctx } = this, cars = (this._cars ??= ctx.convoy.trainCars(this.vehicle.def.train)), me = cars.indexOf(this.platform), z = this.platform.position.z + l.z, at = cars.findIndex((P) => Math.abs(z - P.position.z) <= P.size[2] / 2); if (at < 0) return 0;
    for (let i = Math.min(me, at); i < Math.max(me, at); i++) for (const c of cars[i].colliders) if (c.kind === 'door' && c.aabb.min.y < deckOf(this.platform) + 0.05) return me > at ? 1 : 2; return 0;
  }
  /** A piece is as long as the yard is wide, so its bounding sphere nearly always reaches into view. Its box is tested with the camera that draws it. */
  _cull(m, box) { if (m.isSkinnedMesh) return; m.onBeforeRender = (r, s, cam, g) => { _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); g.setDrawRange(0, _f.intersectsBox(_b.copy(box).applyMatrix4(this.platform.matrix)) ? Infinity : 0); }; }
  _register(o, n, x) {
    const rest = o.quaternion.clone();
    if (n.startsWith('WHEEL_')) this.spins.push({ o, rest, axis: X, k: -1 / (x.radius ?? 0.5), a: 0, wheel: true, local: !!inDyn(o) }); else if (n.startsWith('FAN_')) this.spins.push({ o, rest, axis: Y, k: x.speed ?? 14, a: Math.random() * 6, wheel: false }); else if (n.startsWith('BEACON_')) this.spins.push({ o, rest, axis: Y, k: x.speed ?? 6.5, a: Math.random() * 6, wheel: false });
    else if (n.startsWith('SWING_')) { const L = x.length ?? 0.8, w = 9.8 / L; this.swings.push({ o, rest, x: new Spring(w, 0.55), z: new Spring(w, 0.55), gain: x.gain ?? 1, seed: Math.random() * 90, limit: x.limit ?? 0.7 }); }
    else if (n.startsWith('SHAKE_')) this.shakes.push({ o, p: o.position.clone(), amp: x.amp ?? 0.004, hz: x.hz ?? 24, seed: Math.random() * 90 });
  }
  /** Locator or any named node of the models. */
  node(name) { return this.locators.get(name) ?? null; }
  get speed() { return this.vehicle.severed || !this.vehicle.isCar ? this.ctx.convoy.groundSpeedOf(this.id) : this.ctx.convoy.speed; }
  update(dt) {
    this._lod(this.ctx.camera.position); for (const { c, o, joint } of this.dyn) { o.position.copy(c.center); if (c.rotated) o.quaternion.copy(c.quat); if (joint) o.scale.setScalar(c.enabled ? 1 : 1e-4); else o.visible = c.enabled && !((this.hall || this.ship) && c.center.y > c.def.c[1] + c.half.y * 2); /* a hall's door goes up through the ceiling */ }
    if (dt <= 0 || !this.platform.object3D.visible) return; const v = this.vehicle, gs = Math.max(0, this.speed), t = (this.t += dt); this.dist += gs * dt;
    // At 26 m/s a link moves almost one pitch per frame, which reads as creeping backwards. Show at most a third of a pitch per frame; slow motion shows the true speed.
    const step = Math.min(gs * dt, this.tracks ? this.tracks.pitch * 0.32 : 0.085); this.tracks?.advance(step);
    for (const s of this.spins) { s.a = (s.a + s.k * (s.wheel ? (s.local ? this.localSpeed * dt : step) : dt)) % TAU; s.o.quaternion.copy(s.rest).multiply(_q.setFromAxisAngle(s.axis, s.a)); }
    // Jolts reach hanging things as changes in roll, pitch and heave rate.
    const kr = v.roll.v - this.lastRoll, kp = v.pitch.v - this.lastPitch, kh = v.heave.v - this.lastHeave; this.lastRoll = v.roll.v; this.lastPitch = v.pitch.v; this.lastHeave = v.heave.v; const rough = gs / 26;
    this.sx.kick(kr * 2.2 + noise1(t * 1.3, this.seed) * 0.5 * rough * dt * 6); this.sz.kick(kp * 3 + noise1(t * 1.1, this.seed + 9) * 0.5 * rough * dt * 6); this.sx.update(dt); this.sz.update(dt);
    for (const s of this.swings) { s.z.kick((kr * 3.2 + kh * 0.12 * Math.sin(s.seed)) * s.gain + noise1(t * 2.1, s.seed) * 1.1 * rough * s.gain * dt); s.x.kick((kp * 4 + kh * 0.12 * Math.cos(s.seed)) * s.gain + noise1(t * 1.9, s.seed + 5) * 1.1 * rough * s.gain * dt); const ax = clamp(s.x.update(dt), -s.limit, s.limit), az = clamp(s.z.update(dt), -s.limit, s.limit); s.o.quaternion.copy(s.rest).multiply(_q.setFromAxisAngle(X, ax)).multiply(_q2.setFromAxisAngle(_v.set(0, 0, 1), az)); }
    for (const c of this.cloths) c.update(dt, rough * 0.8 + 0.2 + 0.6 * (this.ctx.environment?.storm ?? 0));
    for (const s of this.shakes) { s.o.position.set(s.p.x + noise1(t * s.hz, s.seed) * s.amp, s.p.y + noise1(t * s.hz * 1.1, s.seed + 1) * s.amp, s.p.z + noise1(t * s.hz * 0.9, s.seed + 2) * s.amp); }
    if (this.cables) this.cables.sway.set(this.sx.x * 0.9 + noise1(t * 2.7, this.seed + 3) * 0.05 * rough, noise1(t * 6.1, this.seed + 4) * 0.02 * rough, this.sz.x * 0.9 + (0.06 + noise1(t * 2.2, this.seed + 5) * 0.06) * rough);
  }
  // ── effects attached to locators
  startEmitters() {
    this.stopEmitters(); this.emitting = true; const fx = this.ctx.fx; if (!fx?.spawn) return;
    for (const e of this.emitters) { const { x } = e, base = { node: e.node, scale: x.scale ?? 1, dir: x.dir ? new Vector3(...x.dir) : undefined }; if (e.kind === 'dust') e.handle = fx.spawn('dust_plume', { ...base, dir: base.dir ?? new Vector3(0, 0.25, 1), vehicle: this.id }); else if (e.kind === 'smoke') e.handle = fx.spawn('smoke_column', { ...base, dir: base.dir ?? new Vector3(0, 1, 0) }); else if (e.kind === 'steam' && x.steady) e.handle = fx.spawn('steam_jet', { ...base, dir: base.dir ?? new Vector3(0, 1, 0) }); }
  }
  stopEmitters() { this.emitting = false; for (const e of this.emitters) { e.handle?.stop?.(); e.handle = null; } }
  updateEmitters(dt, camPos) {
    const seen = this.platform.object3D.visible; if (seen !== this.emitting) { if (seen) { if (dt > 0) this.startEmitters(); } else this.stopEmitters(); } if (dt <= 0 || !seen) return; const k = clamp(this.speed / 26, 0, 1.3); if (Math.abs(k - (this._ek ?? 1)) > 0.04) { this._ek = k; for (const e of this.emitters) if (e.kind === 'dust') e.handle?.set?.({ intensity: k, rate: k }); }
    for (const e of this.emitters) { if (e.handle || (e.kind !== 'spark' && e.kind !== 'steam')) continue; e.timer -= dt; if (e.timer > 0) continue; const every = e.x.every ?? (e.kind === 'spark' ? 5 : 4); e.timer = every * (0.5 + Math.random()); _v.setFromMatrixPosition(e.node.matrixWorld); if (_v.distanceToSquared(camPos) > 55 * 55) continue; const dir = e.x.dir ? new Vector3(...e.x.dir) : undefined; this.ctx.fx?.spawn?.(e.kind === 'spark' ? 'sparks' : 'steam_burst', { node: e.node, pos: _v.clone(), scale: e.x.scale ?? 0.6, dir, normal: dir }); if (e.kind === 'spark') this.ctx.audio?.play?.('ricochet', { pos: _v.clone(), volume: 0.12, rate: 0.7 }); }
  }
  reset() { this.dist = 0; this.sx.reset(); this.sz.reset(); this.lastRoll = this.lastPitch = this.lastHeave = 0; for (const s of this.swings) { s.x.reset(); s.z.reset(); } }
}
export { isNode };
