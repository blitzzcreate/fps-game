// What one sees of the hazards of the Lodestar: the housings of the coils with their windings and poles, the plating with its rivets, the stanchions and the two amber plates on them, the violet of whatever is on. It reads what the rules do; nothing here is solid. Made at runtime (bag.js), so there is no file to fetch.
// A section costs one draw for all its steel, one for the lit plates of each shape, one for the windings, one for live plating (skins.js); the glare of all of them together is one more.
import { BufferAttribute, BufferGeometry, Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three';
import { MAGNET } from '../../world/layout.js'; import { approach, clamp01, noise1 } from '../../core/math.js'; import { mergeStatic } from '../../core/geometry.js'; import { Lamps } from '../lamps.js'; import { palettize } from '../palette.js'; import { Bag } from './bag.js'; import { Skins } from './skins.js'; import './mat.js';
const Y = new Vector3(0, 1, 0), ONE = new Vector3(1, 1, 1), _q = new Quaternion(), _c = new Color(), TAU = Math.PI * 2;
/** Linear, over 1 blooms. */ const AMBER = [2.8, 0.76, 0.02], OUT = [0.022, 0.013, 0.006], VIOLET = [1.3, 0.75, 7], COLD = [0.012, 0.01, 0.02];
/** A frame with its z along n and its y up, or along the ship where up is no help. */
const frame = (at, n) => { const z = new Vector3(...n), y = Math.abs(z.y) > 0.5 ? new Vector3(0, 0, -z.y) : Y.clone(), x = new Vector3().crossVectors(y, z); return new Matrix4().makeBasis(x, y, z).setPosition(...at); };
/** Quads and rings of light, flat, z out. */
const lightRing = (list, seg = 40) => { const p = [], i = []; for (const [r0, r1, z] of list) { const o = p.length / 3; for (let k = 0; k <= seg; k++) { const a = (k / seg) * TAU, c = Math.cos(a), s = Math.sin(a); p.push(r0 * c, r0 * s, z, r1 * c, r1 * s, z); } for (let k = 0; k < seg; k++) { const b = o + k * 2; i.push(b, b + 1, b + 3, b, b + 3, b + 2); } } const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(i); return g; };
const lightQuad = (w, z) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-w, -w, z, w, -w, z, w, w, z, -w, w, z]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

// ── shapes
/** A coil that hangs or stands: 1.8 across, 0.8 deep, its face at z 0. */
function pot(b, m) {
  b.use('black', m).box([0, 0, -0.76], [1.8, 1.8, 0.08], 0.02); b.use('yellow').box([0, 0, -0.45], [1.7, 1.7, 0.56], 0.13);
  for (const k of [0, 1, 2, 3]) { const f = m.clone().multiply(new Matrix4().makeRotationZ((k * Math.PI) / 2)).multiply(new Matrix4().makeRotationX(-Math.PI / 2)); /* a flank: x along it, y into the housing */ b.use('black', f).stripes(-0.7, 0.7, 0.33, 0.57, 0.854, 0.28, 0.2); }
  b.use('iron', m); for (const x of [-1, 1]) for (const y of [-1, 1]) { b.stud(x * 0.64, y * 0.64, -0.17, 0.075, 0.05); b.box([x * 0.79, y * 0.79, -0.7], [0.14, 0.14, 0.1], 0.02); }
  b.use('yellow').turned([[0.86, -0.18], [0.86, -0.03], [0.83, 0, 1], [0.71, 0], [0.69, -0.02, 1], [0.69, -0.17]], 40); b.use('black').dashes(0.72, 0.825, 0.003, 15);
  b.ao = 0.35; b.use('black').turned([[0.7, -0.165], [0.4, -0.165]], 32); b.ao = 0.7; b.use('winding'); for (const r of [0.5, 0.56, 0.62]) b.bead(r, -0.1, 0.026, 32); b.ao = 1;
  b.use('pole').turned([[0.43, -0.165], [0.43, -0.03], [0.4, 0, 1], [0.24, 0], [0.225, -0.018, 1], [0.185, -0.018], [0.17, 0, 1], [0, 0]], 36); b.use('iron'); for (let i = 0; i < 4; i++) { const a = (i + 0.5) * (TAU / 4); b.stud(Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0, 0.028, 0.014); }
}
const POT = [[0.44, 0.685, -0.15], [0.432, 0.462, -0.012]];
/** One let into the deck: 3.8 across, 16 cm proud. */
function lid(b, m) {
  b.use('yellow', m).turned([[1.9, -0.16], [1.84, -0.04, 1], [1.76, 0, 1], [1.5, 0], [1.47, -0.025, 1], [1.47, -0.12]], 64); b.use('black').dashes(1.53, 1.75, 0.003, 26);
  b.ao = 0.35; b.use('black').turned([[1.5, -0.115], [0.9, -0.115]], 40); b.ao = 0.7; b.use('winding'); for (const r of [1.04, 1.14, 1.24, 1.34]) b.bead(r, -0.07, 0.036, 44); b.ao = 1;
  b.use('pole').turned([[0.95, -0.115], [0.95, -0.03], [0.91, 0, 1], [0.6, 0], [0.58, -0.02, 1], [0.5, -0.02], [0.48, 0, 1], [0, 0]], 48); b.use('iron'); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.stud(Math.cos(a) * 0.76, Math.sin(a) * 0.76, 0, 0.05, 0.012); b.stud(Math.cos(a + 0.2) * 1.8, Math.sin(a + 0.2) * 1.8, -0.022, 0.05, 0.03); }
}
const LID = [[0.955, 1.465, -0.1], [0.955, 1.01, -0.008]];
/** Plating: sheets about two metres square, riveted along their seams, with the painted edge that says how far it goes. */
function sheets(b, m, w, h) {
  const nx = Math.max(1, Math.round(w / 2.1)), ny = Math.max(1, Math.round(h / 2.1)), pw = w / nx, ph = h / ny, E = 0.1; b.ao = 0.4; b.use('black', m).face([[-w / 2, -h / 2, -0.03], [w / 2, -h / 2, -0.03], [w / 2, h / 2, -0.03], [-w / 2, h / 2, -0.03]], [0, 0, 1]); b.ao = 1;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -w / 2 + (i + 0.5) * pw, y = -h / 2 + (j + 0.5) * ph; b.use('plate').box([x, y, -0.029], [pw - 0.016, ph - 0.016, 0.058], 0.012); b.use('rivet'); const n = Math.max(2, Math.round(pw / 0.4)), k = Math.max(2, Math.round(ph / 0.4)); for (let q = 0; q < n; q++) for (const s of [-1, 1]) b.rivet(x + (-0.5 + (q + 0.5) / n) * (pw - 0.2), y + s * (ph / 2 - 0.16), 0, 0.028, 0.016); for (let q = 0; q < k; q++) for (const s of [-1, 1]) b.rivet(x + s * (pw / 2 - 0.16), y + (-0.5 + (q + 0.5) / k) * (ph - 0.5), 0, 0.028, 0.016); }
  const turn = (a) => m.clone().multiply(new Matrix4().makeRotationZ(a)); for (const [a, L, H] of [[0, w, h], [Math.PI / 2, h, w], [Math.PI, w, h], [-Math.PI / 2, h, w]]) { b.use('yellow', turn(a)).face([[-L / 2, -H / 2, 0.004], [L / 2, -H / 2, 0.004], [L / 2 - E, -H / 2 + E, 0.004], [-L / 2 + E, -H / 2 + E, 0.004]], [0, 0, 1]); b.use('black').stripes(-L / 2 + E, L / 2 - E, -H / 2 + 0.004, -H / 2 + E, 0.006, 0.42); }
}
/** The stanchion a plate hangs on; its foot at y 0. A hair fatter than its collider, whoever else may draw one. */
function post(b, m) {
  b.use('iron', m).box([0, 0.025, 0], [0.62, 0.05, 0.62], 0.015); b.use('iron').box([0, 1.05, 0], [0.415, 2.06, 0.415], 0.05); b.use('yellow').box([0, 0.3, 0], [0.43, 0.42, 0.43], 0.05); b.use('cream').box([0, 2.09, 0], [0.46, 0.07, 0.46], 0.02); b.use('yellow').box([0, 0.78, 0], [0.43, 0.07, 0.43], 0.045);
  for (let k = 0; k < 4; k++) { b.use('black', m.clone().multiply(new Matrix4().makeRotationY((k * Math.PI) / 2))).stripes(-0.165, 0.165, 0.12, 0.48, 0.2165, 0.12, 0.09); }
}
const bolts = (b, m) => { for (const x of [-0.26, 0.26]) for (const z of [-0.26, 0.26]) b.use('iron', m.clone().multiply(new Matrix4().makeTranslation(x, 0.05, z)).multiply(new Matrix4().makeRotationX(-Math.PI / 2))).stud(0, 0, 0, 0.03, 0.03); };
/** The round plate: a horseshoe on amber. z out, the glass at 0.02. */
function round(b, m) {
  b.use('iron', m).turned([[0.29, -0.05], [0.29, 0.02], [0.275, 0.04, 1], [0.248, 0.04], [0.238, 0.02, 1]], 28); b.use('black').turned([[0.24, 0.014], [0, 0.014]], 20);
  b.turned([[0.135, 0.027], [0.075, 0.027]], 14, { from: 0, to: Math.PI, at: [0, 0.02] }); for (const s of [-1, 1]) { b.face([[s * 0.105 - 0.03, -0.075, 0.027], [s * 0.105 + 0.03, -0.075, 0.027], [s * 0.105 + 0.03, 0.02, 0.027], [s * 0.105 - 0.03, 0.02, 0.027]], [0, 0, 1]); b.face([[s * 0.105 - 0.03, -0.13, 0.027], [s * 0.105 + 0.03, -0.13, 0.027], [s * 0.105 + 0.03, -0.092, 0.027], [s * 0.105 - 0.03, -0.092, 0.027]], [0, 0, 1]); }
}
/** The square one: a contact that stands open. */
function square(b, m) {
  b.use('iron', m); for (const s of [-1, 1]) { b.box([0, s * 0.235, -0.005], [0.52, 0.05, 0.09], 0.012); b.box([s * 0.235, 0, -0.005], [0.05, 0.43, 0.09], 0.012); } const bar = (x0, y0, x1, y1, w) => { const l = Math.hypot(x1 - x0, y1 - y0), nx = (-(y1 - y0) / l) * w, ny = ((x1 - x0) / l) * w; b.face([[x0 - nx, y0 - ny, 0.027], [x1 - nx, y1 - ny, 0.027], [x1 + nx, y1 + ny, 0.027], [x0 + nx, y0 + ny, 0.027]], [0, 0, 1]); };
  b.use('black').face([[-0.21, -0.21, 0.014], [0.21, -0.21, 0.014], [0.21, 0.21, 0.014], [-0.21, 0.21, 0.014]], [0, 0, 1]); bar(-0.17, -0.05, -0.07, -0.05, 0.026); bar(0.07, -0.05, 0.17, -0.05, 0.026); bar(-0.07, -0.05, 0.05, 0.1, 0.026); b.stud(-0.07, -0.05, 0.02, 0.036, 0.01, 10);
}

export class Gear {
  constructor(ctx, rules) {
    this.ctx = ctx; this.rules = rules; this.t = 0; /** Their own glare: the convoy's list is closed before this is built. */ this.lamps = new Lamps(ctx); this.sections = rules.place.Ps.map((P) => this._section(P)); this.lamps.build(); this.lamps.mesh.name = 'magnetGlare';
    this.blink = (c) => (c.t > MAGNET.blink || c.seconds <= MAGNET.blink ? 1 : (c.t * 6) % 1 < 0.45 ? 0.15 : 1); ctx.events.on('coil:ping', (e) => { for (const S of this.sections) if (S.P.id === e.platform) for (const p of S.plates) if (p.t.panel === e.panel) p.kick = 1; }); this.reset();
  }
  _section(P) {
    const b = new Bag(), root = new Group(); root.name = `magnet_gear_${P.id}`; const coils = this.rules.coils.list.filter((c) => c.P === P), S = { P, root, coils: [], plates: [], skins: null };
    const light = (n, geo, name) => { const m = new InstancedMesh(geo, new MeshBasicMaterial({ name, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1 }), n); m.name = name; m.castShadow = m.receiveShadow = false; m.setColorAt(0, _c.setRGB(0, 0, 0)); return m; };
    const lamp = (at, m, o) => { const n = new Object3D(); n.applyMatrix4(m); n.position.set(...at); n.rotateY(Math.PI); n.updateMatrixWorld(true); return this.lamps.add({ platform: P, node: n, facing: true, ...o }); };
    const flat = coils.filter((c) => c.def.face[1] > 0).length; S.glow = [light(Math.max(1, coils.length - flat), lightRing(POT), 'M_coil_glow'), flat ? light(flat, lightRing(LID, 64), 'M_coil_glow') : null]; const count = [0, 0];
    for (const c of coils) { const up = +(c.def.face[1] > 0), m = frame(c.def.at, c.def.face); (up ? lid : pot)(b, m); const i = count[up]++; S.glow[up].setMatrixAt(i, m); const at = c.def.at.map((v, k) => v + c.def.face[k] * 0.35); S.coils.push({ c, mesh: S.glow[up], i, heat: 0, lamp: lamp(at, m, { name: 'coil', color: 0x7a5cff, intensity: 1, size: up ? 5 : 3.4 }) }); }
    const plating = coils.flatMap((c) => c.rec.plating.map((rec) => { const q = rec.def.box, n = rec.def.normal, a = n.findIndex(Boolean), mid = [0, 1, 2].map((k) => (k === a ? (n[k] > 0 ? q[k + 3] : q[k]) : (q[k] + q[k + 3]) / 2)), m = frame(mid, n), w = a === 0 ? q[5] - q[2] : q[3] - q[0], h = a === 1 ? q[5] - q[2] : q[4] - q[1]; sheets(b, m, w, h); return { rec, c, m, w, h }; })); if (plating.length) S.skins = new Skins(P, plating);
    for (const k of P.colliders) if (k.kind === 'post' && /^stanchion_/.test(k.name)) { const m = new Matrix4().makeTranslation(k.center.x, k.center.y - k.half.y, k.center.z); post(b, m); bolts(b, m); }
    const signs = { coil: coils.flatMap((c) => c.panels), cut: coils.flatMap((c) => c.cuts) }; S.lit = { coil: light(signs.coil.length, lightRing([[0, 0.24, 0.02]], 28), 'M_plate_lit'), cut: light(signs.cut.length, lightQuad(0.215, 0.02), 'M_plate_lit') };
    for (const kind of ['coil', 'cut']) signs[kind].forEach((t, i) => { const { pos, ry } = t.marker, m = new Matrix4().compose(pos, _q.setFromAxisAngle(Y, ry + Math.PI), ONE); (kind === 'coil' ? round : square)(b, m); S.lit[kind].setMatrixAt(i, m); const out = [pos.x - Math.sin(ry) * 0.12, pos.y, pos.z - Math.cos(ry) * 0.12]; S.plates.push({ t, kind, i, kick: 0, mesh: S.lit[kind], lamp: lamp(out, m, { name: `plate_${kind}`, color: 'amber', intensity: 0.26, size: 0.7 }) }); });
    root.add(...b.meshes()); palettize(root); S.triangles = mergeStatic(root).triangles; for (const m of [...S.glow, S.lit.coil, S.lit.cut]) if (m) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); root.add(m); } P.object3D.add(root); return S;
  }
  update(dt) {
    this.t += dt; this.lamps.mesh.visible = true; const { t, rules } = this, lit = rules.coils.api.lit; for (const S of this.sections) {
      if (!S.P.object3D.visible) continue; for (const q of S.coils) {
        const { c } = q, to = c.state === 'on' ? this.blink(c) : c.state === 'warn' ? 0.12 + 0.5 * clamp01(1 - c.t / Math.max(c.span, 1e-3)) * (0.6 + 0.4 * Math.sin(t * 70)) : 0; q.heat = to > q.heat ? approach(q.heat, to, dt / 0.05) : approach(q.heat, to, dt / (c.state === 'on' ? 0.05 : 0.25)); const k = q.heat * (1 + 0.08 * noise1(t * 22, q.i * 5)); q.mesh.setColorAt(q.i, _c.setRGB(COLD[0] + VIOLET[0] * k, COLD[1] + VIOLET[1] * k, COLD[2] + VIOLET[2] * k)); q.lamp.on = q.heat > 0.02; q.lamp.intensity = 0.9 * k;
      }
      for (const p of S.plates) { const c = p.t.of, is = c.state === 'warn' && p.kind === 'coil' ? Math.sin(t * 60) > -0.2 : lit(c, p.kind); p.kick = Math.max(0, p.kick - dt * 5); const k = is ? 1 + p.kick : p.kick * 0.25, A = is || p.kick > 0 ? AMBER : null; _c.setRGB(...[0, 1, 2].map((i) => OUT[i] + (A ? A[i] * k : 0))); p.mesh.setColorAt(p.i, _c); p.lamp.on = is; if (p.kick > 0.8 && is) p.lamp.boost = 0.5; }
      for (const m of [...S.glow, S.lit.coil, S.lit.cut]) if (m) m.instanceColor.needsUpdate = true; S.skins?.update(dt, this.blink);
    } this.lamps.update(dt);
  }
  hide() { this.lamps.mesh.visible = false; }
  reset() { for (const S of this.sections) { for (const q of S.coils) q.heat = 0; for (const p of S.plates) p.kick = 0; for (const q of S.skins?.plates ?? []) q.level = 0; } this.lamps.reset(); this.update(0); if (!this.rules.place.on) this.hide(); }
}
