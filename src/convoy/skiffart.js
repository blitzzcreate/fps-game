// Lark's skiff as one stands on it (convoy.skiff, platform 'skiff'), and what is seen of supper at the end: lamps in the windows of Basin Nine and people in the street (`api`, spread into convoyArt).
// It only looks: nothing here is solid. The platform never tilts; the model does, a little, about the feet of whoever stands on it. Handoff: docs/handoff/skiffart.md.
import { BufferAttribute, BufferGeometry, Color, Euler, Group, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, SphereGeometry, Vector3 } from 'three';
import { TAU, approach, clamp, damp, ease, noise1 } from '../core/math.js'; import { toSkinned } from '../core/geometry.js'; import { SKIFF, TD } from '../world/layout.js'; import { getMaterial } from '../render/materials.js';
import { blockout, blockoutMesh } from './blockout.js'; import { PaletteMaterial, paletteMaterial, paletteSlot, palettize } from './palette.js'; import { BulbMaterial, PeopleMaterial, RoomMaterial, SpillMaterial, TUNGSTEN, injectDeckLamp, skiffGlobals } from './skiffmat.js';

const DEG = Math.PI / 180, _v = new Vector3(), _w = new Vector3(), _e = new Euler(), _q = new Quaternion(), _m = new Matrix4(), _o = new Object3D(), UP = new Vector3(0, 1, 0);
/** The palette material of the convoy (palette.js) in the light of the lamp over the deck. */
class SkiffPaint extends PaletteMaterial { constructor() { super('skiff_paint'); } onBeforeCompile(s) { super.onBeforeCompile(s); injectDeckLamp(s); } customProgramCacheKey() { return 'wearPalDeckLamp'; } clone() { return new SkiffPaint(); } }

/** How far the model may leave the platform. heel: degrees, seen from outside; aboard: with somebody on deck; docked: at a landing; feet: metres between the drawn deck and the real one, under whoever stands there; lag: metres she hangs behind her platform. */
export const LOOSE = { heel: 3, aboard: 1.2, docked: 0.25, feet: 0.035, lag: 0.03 };
const FAN = 46 /* rad/s in the hover */, OPEN = 0.5, SHUT = 0.16 /* seconds the gates take */, DROP = SKIFF.rail /* metres they slide down: their upper edge becomes the edge of the deck */;

export class SkiffArt {
  constructor(ctx) {
    this.ctx = ctx; this.gates = []; this.hull = null; this.supper = new Supper(ctx); ctx.assets?.loadModel?.('convoy/skiff_deck'); ctx.assets?.loadModel?.('convoy/people');
    /** supper(on, seconds) -> seconds: the lamps in the windows and the people in the streets of the town (train 4), for the ending. */ this.api = { supper: (on = true, seconds = 12) => this.supper.set(on, seconds) }; Object.defineProperty(this.api.supper, 'on', { get: () => this.supper.on }); // supper.on: is it being served?
    ctx.events.on('ballast:hit', (e) => { if (e?.what === 'skiff') this.shake = 1; }); ctx.events.on('player:caught', () => { this.heaveV -= 0.42; this.shake = Math.max(this.shake, 0.3); this.glance = 1.6; }); ctx.events.on('convoy:train', () => this.supper.off()); this._zero();
  }
  _zero() { this.t = 0; this.v = new Vector3(); this.a = new Vector3(); this.heel = 0; this.pitch = 0; this.limit = LOOSE.docked; this.heave = 0; this.heaveV = 0; this.shake = 0; this.spin = 0; this.fresh = true; this.look = { yaw: 0, pitch: 0, to: 0, next: 1 }; this.glance = 0; }
  /** n: the part it is built for. The deck is wanted by the town and by the Lodestar, whichever comes first; supper only by the town. */
  build(n = 4) {
    const { ctx } = this, P = ctx.convoy.skiff.platform; if (n === 4) this.supper.build(); if (this.platform) return; const model = ctx.assets?.instance?.('convoy/skiff_deck'); this.platform = P;
    if (!model) { P.object3D.add(blockout(P)); for (const c of P.colliders) if (c.kind === 'gate') { const m = blockoutMesh(c); P.object3D.add(m); this.gates.push({ c, k: c.enabled ? 1 : 0, box: m }); } return; }
    const g = (this.hull = new Group()); g.name = 'skiffArt'; g.add(model); palettize(g); const paint = new SkiffPaint(), pal = paletteMaterial('metal'); g.traverse((o) => { if (o.isMesh && o.material === pal) o.material = paint; });
    const { skinned, nodes } = toSkinned(g, { radius: 8 }); for (const m of skinned) { m.boundingSphere.center.set(0, 0.8, 0); m.castShadow = !/glow|pane|decal/.test(m.material.name); if (m.material.userData.pane) m.renderOrder = 2; } P.object3D.add(g); this.skinned = skinned;
    const node = (n) => nodes.get(n) ?? new Object3D(); this.nacelles = [1, 2, 3, 4].map((i) => ({ o: node(`NACELLE_${i}`), fan: node(`FAN_${i}`), way: i % 2 ? 1 : -1, x: 0, z: 0 })); this.head = node('LARK_head'); this.hook = node('SWING_hook'); this.lampAt = node('lamp');
    for (const [k, name] of [['gate_l', 'GATE_l'], ['gate_r', 'GATE_r']]) { const c = P.collider(k); if (c && nodes.has(name)) this.gates.push({ c, o: nodes.get(name), k: c.enabled ? 1 : 0 }); }
    const L = ctx.convoyArt?.lamps, glare = (parent, at, color, o) => { const n = new Object3D(); n.position.set(...at); parent.add(n); n.updateWorldMatrix(true, false); return L?.add({ platform: P, node: n, moving: true, name: 'skiff', color, ...o }); }; g.updateMatrixWorld(true);
    this.lamp = glare(this.lampAt, [0, 0, 0], 'white', { intensity: 0.55, size: 1.1 }); this.nacelles.forEach((n, i) => glare(n.o, [(i % 2 ? 1 : -1) * 1.3, 0.1, 0], i % 2 ? 'green' : 'amber', { intensity: 0.4, size: 0.7 })); glare(this.hull, [-0.5, 3.2, -2.95], 'amber', { intensity: 0.8, size: 1.2, kind: 'blink' });
  }
  /** Metres by which the drawn deck lies above the real one at a place on it. */
  lift(x, z) { return this.hull ? this.hull.position.y + x * Math.sin(this.hull.rotation.z) - z * Math.sin(this.hull.rotation.x) : 0; }
  update(dt) {
    this.supper.update(dt); const S = this.ctx.convoy.skiff, on = S.state !== 'hidden' && this.platform?.object3D.visible !== false; if (!on) { if (!this.fresh) this._zero(); skiffGlobals.uDeckLampOn.value = 0; for (const g of this.gates) g.k = 1; return; }
    for (const g of this.gates) { g.k = this.fresh ? +g.c.enabled : approach(g.k, +g.c.enabled, dt / (g.c.enabled ? SHUT : OPEN)); if (g.box) g.box.visible = g.c.enabled; else g.o.position.y = -DROP * (1 - ease.inOutCubic(g.k)); }
    if (!this.hull) return; const { hull } = this, first = this.fresh; this.fresh = false; this.t += dt; const t = this.t, still = S.state === 'docked' || S.state === 'holding' ? 1 : 0;
    // How she flies, smoothed: a put() or a catch moves her in one step, and that is no speed.
    _v.copy(S.vel); if (_v.length() > 22) _v.setLength(22); if (dt > 0) { if (first) this.v.copy(_v); _w.copy(this.v); this.v.lerp(_v, 1 - Math.exp(-4 * dt)); _w.subVectors(this.v, _w).divideScalar(dt); this.a.lerp(_w, 1 - Math.exp(-3 * dt)); } const { v, a } = this;
    // A heel into the turn and a nose that dips when she pulls away, as far as it is allowed just now.
    const b = this.ctx.player?.body, l = b ? P_(this.platform, b.pos) : null, aboard = !!l && Math.abs(l.x) < 2.3 && Math.abs(l.z) < 3.8 && l.y > -0.8 && l.y < 4, lim = S.state === 'docked' ? LOOSE.docked : aboard ? LOOSE.aboard : LOOSE.heel; this.limit = first ? lim : lim < this.limit ? Math.max(lim, damp(this.limit, lim, 9, dt) - 0.01) : damp(this.limit, lim, 1.5, dt);
    const max = this.limit * DEG; this.heel = damp(this.heel, -(a.x * 0.016 + v.x * 0.0035) + noise1(t * 0.37, 3) * 0.006, 3, dt); this.pitch = damp(this.pitch, a.z * 0.012 + v.z * 0.0022 + noise1(t * 0.31, 7) * 0.003, 3, dt);
    this.shake = Math.max(0, this.shake - dt / 1.1); const sh = this.shake * this.shake; this.heaveV += (-90 * this.heave - 9 * this.heaveV) * dt; this.heave = clamp(this.heave + this.heaveV * dt, -0.035, 0.02); hull.rotation.z = clamp(this.heel + sh * 0.02 * noise1(t * 23, 1), -max, max); hull.rotation.x = clamp(this.pitch + sh * 0.008 * noise1(t * 27, 2), -max * 0.4, max * 0.4);
    const slack = LOOSE.lag * (1 - 0.8 * +(S.state === 'docked')); hull.position.set(clamp(-v.x * 0.004, -slack, slack) + sh * 0.012 * noise1(t * 31, 4), this.heave + 0.006 * noise1(t * 0.5, 9), clamp(-v.z * 0.004, -slack, slack));
    if (l && aboard) { const d = this.lift(clamp(l.x, -2, 2), clamp(l.z, -3.5, 3.5)), over = Math.abs(d) - LOOSE.feet; if (over > 0) hull.position.y -= Math.sign(d) * over; } // the deck stays under the feet, whatever the rest of her does
    // Nacelles: over in the direction she goes, against it to stop, and more air when she climbs.
    const roll = clamp(-(v.x * 0.03 + a.x * 0.045), -0.34, 0.34), tilt = clamp(v.z * 0.062 + a.z * 0.05, -0.62, 0.4), power = clamp(1 + v.y * 0.035 + Math.hypot(a.x, a.y, a.z) * 0.02 + (S.state === 'catching' ? 0.35 : 0), 0.75, 1.6); this.spin = (this.spin + FAN * power * dt) % TAU;
    this.nacelles.forEach((n, i) => { n.x = damp(n.x, tilt + 0.012 * noise1(t * 1.3, 20 + i) - Math.sign(n.o.position.z) * hull.rotation.x, 5, dt); n.z = damp(n.z, roll + 0.012 * noise1(t * 1.1, 30 + i), 5, dt); n.o.rotation.set(n.x, 0, n.z); n.fan.rotation.y = n.way * this.spin; }); this.hook.rotation.set(clamp(a.z * 0.09, -0.6, 0.6) + 0.05 * noise1(t * 0.8, 40), 0, clamp(-a.x * 0.09, -0.6, 0.6) + 0.05 * noise1(t * 0.7, 41));
    this._lark(dt, S, still); const f = 1 - 0.75 * sh * (noise1(t * 30, 5) > 0 ? 1 : 0); skiffGlobals.uDeckLampOn.value = f; if (this.lamp) this.lamp.boost = 0.55 * (f - 1); hull.updateMatrixWorld(true); skiffGlobals.uDeckLamp.value.setFromMatrixPosition(this.lampAt.matrixWorld);
  }
  /** She watches where she flies, glances at the landing she lies at, and over her shoulder when she has caught somebody. Never right round. */
  _lark(dt, S, still) {
    const k = this.look; if ((k.next -= dt) < 0) { k.next = 1.4 + Math.random() * 3.2; k.to = still ? (Math.random() - 0.5) * 1.5 : (Math.random() - 0.5) * 0.5; } this.glance = Math.max(0, this.glance - dt); let yaw = clamp(k.to - this.v.x * 0.05, -0.95, 0.95); if (S.state === 'docked' && k.to * (S.station && SKIFF.stations.find((s) => s.id === S.station)?.side === 'l' ? 1 : -1) > 0.3) yaw = Math.sign(yaw || 1) * 0.95; if (this.glance > 0) yaw = -1.15;
    k.yaw = damp(k.yaw, yaw, 6, dt); k.pitch = damp(k.pitch, clamp(this.v.y * 0.03, -0.25, 0.3) + 0.04 * noise1(this.t * 0.9, 50), 4, dt); this.head.rotation.set(k.pitch, k.yaw, -this.hull.rotation.z * 0.7 + 0.02 * noise1(this.t * 0.6, 51), 'YXZ');
  }
  reset() { this._zero(); this.supper.off(); if (this.hull) { this.hull.position.set(0, 0, 0); this.hull.rotation.set(0, 0, 0); } }
}
const _l = new Vector3(), P_ = (P, p) => P.toLocal(p, _l);

// ── Supper ──────────────────────────────────────────────────────────────────────────────────────
const WHERE = ['halt', 'rows', 'square'], CLOCK = 12 /* seconds the lamps take on the clock they are baked with; supper(on, seconds) runs it faster or slower */;
/**
 * Where people stand: [section, x, z (its own frame, metres), ry (degrees; 0 looks to -z, 90 to -x), body, [head yaw, head up (degrees)], group]. In twos and threes, clear of everything solid (a test keeps it so). The feet are at `y` (the street unless said otherwise).
 * The groups are named so that a camera can ask for one: PEOPLE.filter((p) => p.group === 'canteen').
 */
const crowd = (section, group, list) => list.map(([x, z, ry, body, yaw = 0, up = 0, scale = 1, y = TD]) => ({ section, group, x, z, y, ry, body, yaw, up, scale }));
export const PEOPLE = [
  ...crowd('halt', 'shoulders', [[0.5, 17.4, 12, 'bearer', -6, 20], [0.5, 17.4, 12, 'rider', 4, 24], [1.55, 17.0, 32, 'woman', -4, 18, 0.99]]), ...crowd('halt', 'canteen', [[-5.3, 23.5, 215, 'server', 0, 0], [-3.7, 24.3, 70, 'worker', 20, 12], [-3.75, 25.6, 116, 'elder', -10, 4]]), ...crowd('halt', 'table', [[-3.3, 18.9, 78, 'man', 0, 2], [-3.5, 17.8, 172, 'woman', -30, 4, 1.02]]),
  ...crowd('halt', 'market', [[2.9, 11.6, -62, 'worker', 10, 22], [3.75, 12.3, 34, 'man', 10, 20, 1.02], [4.0, 11.2, 74, 'woman', 20, 5]]), ...crowd('halt', 'stall', [[0.1, 8.1, 172, 'server', 14, 4, 0.98], [-0.6, 11.7, 8, 'elder', -14, 6]]), ...crowd('halt', 'bench', [[3.7, 6.3, 60, 'woman', 10, -8, 0.96], [2.85, 6.0, -70, 'girl', 0, 14]]), ...crowd('halt', 'barricade', [[2.3, -3.6, -48, 'man', 10, 14], [3.2, -3.2, 40, 'elder', -10, 10, 1.01]]),
  ...crowd('rows', 'left', [[-7.9, 22.6, -40, 'elder', -10, 12], [-7.0, 22.1, 36, 'woman', -8, 16]]), ...crowd('rows', 'right', [[7.0, 16.9, -44, 'man', 6, 18, 0.98], [8.0, 17.3, 24, 'worker', 12, 18], [8.2, 16.1, 88, 'girl', 0, 20]]), ...crowd('rows', 'doorstep', [[-7.6, 3.3, 150, 'woman', 10, 0, 1.02], [-7.1, 2.4, 30, 'man', -14, 4]]), ...crowd('rows', 'pump', [[-0.2, -23.3, -20, 'worker', -14, 16], [-1.1, -23.9, -76, 'man', 10, 2, 1.03], [0.2, -24.4, 48, 'girl', 10, 26]]),
  ...crowd('square', 'south', [[0.8, 12.9, 16, 'worker', -10, 20, 1.01], [1.8, 12.6, 44, 'elder', -20, 12]]), ...crowd('square', 'west', [[-7.6, 1.2, -66, 'woman', 8, 14, 0.98], [-8.5, 1.8, -20, 'man', -10, 18], [-8.2, 0.4, -84, 'girl', 20, 10]]), ...crowd('square', 'east', [[7.9, -12.0, 70, 'server', -8, 6], [7.0, -12.6, -80, 'man', 14, 8]]),
];
/** Skins, hair and dyed wool: linen, slate, brick, moss, ochre, brine blue. Nothing the company would hand out. */
const SKINS = [0xbf9f8b, 0x8a6856, 0xa8836f, 0x614a3e, 0xc7a896, 0x775c4d], HAIRS = [0x261b15, 0x181413, 0x42301f, 0x7d7a74, 0x33261d, 0x54402e], WOOL = [0x7c3f2c, 0x3f5666, 0x6f7355, 0xa67a3c, 0x54504a, 0x8f8776, 0x39474a, 0x6b4350], LINEN = [0xc9c0ab, 0xb5b3a6, 0xa9b0ad, 0xc4ac88], DARKS = [0x3b3833, 0x2f3a42, 0x4b4238, 0x45463a], SCARFS = [0xa8452c, 0xc09440, 0x4d6c78, 0x7d8560, 0xb9ab92];
const _c = new Color(), rnd = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }, pick = (l, n) => l[Math.floor(rnd(n) * l.length) % l.length];
const dress = (part, i, body) => { switch (part) { case 'skin': case 'face': return pick(SKINS, i * 3.1 + (body === 'rider' ? -3.1 : 0)); case 'hair': return body === 'elder' ? 0xa9a59c : pick(HAIRS, i * 5.3 + 1); case 'top': return body === 'worker' || body === 'rider' || body === 'woman' ? pick(WOOL, i * 7.7 + 2) : pick(LINEN, i * 7.7 + 2); case 'coat': return pick(WOOL, i * 2.9 + 5); case 'legs': return body === 'worker' ? 0x35506b : pick(DARKS, i * 4.1 + 3); case 'shoes': return i % 3 ? 0x2a211b : 0x3e2d20; case 'hat': return pick(DARKS, i * 6.1 + 7); case 'scarf': return body === 'server' ? 0xa8703a /* the loaf */ : pick(SCARFS, i * 8.3 + 4); case 'white': return 0xcdc8ba; case 'wood': return 0x6d4f34; case 'tin': return 0xb9b6ac; default: return 0x888888; } };
/** Metres from the feet to the crown. */ const TALL = { man: 1.74, woman: 1.66, elder: 1.70, bearer: 1.72, rider: 0.80, server: 1.73, worker: 1.69, girl: 1.21 };

class Supper {
  constructor(ctx) { this.ctx = ctx; this.on = false; this.t = -1; this.rate = 1; /** [{section, at, normal, w, h, when}] in the frame of the section; when < 0: stays dark. */ this.windows = []; this.lamps = []; this.saved = null; }
  build() {
    const { ctx } = this, root = (this.root = new Group()); root.name = 'supper'; root.visible = false; ctx.scene?.add(root); this.parts = []; this.mats = { room: new RoomMaterial(), spill: new SpillMaterial(), bulb: new BulbMaterial(), people: new PeopleMaterial() };
    for (const id of WHERE) {
      const P = ctx.convoy.get(id); if (!P) continue; const g = new Group(); g.name = `supper_${id}`; root.add(g); this.parts.push({ P, g }); const wins = this._windows(id, P); this.windows.push(...wins);
      const doors = (ctx.convoyArt?.lamps?.list ?? []).filter((l) => l.platform === P && l.color === 'ink').map((l) => ({ section: id, l, at: l.local.clone(), when: rnd(l.local.x * 3.3 + l.local.z * 1.7) * 0.8 * CLOCK })); this.lamps.push(...doors);
      if (wins.length) g.add(this._rooms(wins)); const spill = this._spill(P, wins, doors); if (spill) g.add(spill);
      if (doors.length) { const m = new InstancedMesh(new SphereGeometry(0.066, 10, 7), this.mats.bulb, doors.length); m.name = 'bulbs'; doors.forEach((d, i) => { d.mesh = m; d.i = i; const k = (d.l.size ?? 1.1) / 1.1; _o.position.copy(d.at).y += 0.035 * k; _o.rotation.set(0, 0, 0); _o.scale.set(k, k * 1.15, k); _o.updateMatrix(); m.setMatrixAt(i, _o.matrix); m.setColorAt(i, _c.setScalar(0)); }); m.computeBoundingSphere(); g.add(m); }
      const people = this._people(id, wins, doors); if (people) g.add(people);
    }
  }
  /** The panes of the town, read off its models: whatever is made of M_t_pane, stands upright and is as large as a window. House by house they get a time, and one in eight stays dark. */
  _windows(id, P) {
    const slot = Math.round(paletteSlot(getMaterial('M_t_pane')) * 255), out = [], inv = new Matrix4(); P.object3D.updateMatrixWorld(true); inv.copy(P.object3D.matrixWorld).invert();
    P.object3D.traverse((o) => {
      const M = o.geometry?.attributes?.masks, pos = o.geometry?.attributes?.position, ix = o.geometry?.index; if (!o.isMesh || !M || !ix || !o.material?.isPalette) return; _m.multiplyMatrices(inv, o.matrixWorld); const tris = [];
      for (let i = 0; i < ix.count; i += 3) { const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (v.some((k) => Math.round(M.getW(k) * 255) !== slot)) continue; const p = v.map((k) => new Vector3().fromBufferAttribute(pos, k).applyMatrix4(_m)), n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])), area = n.length() / 2; if (area < 0.02) continue; n.divideScalar(area * 2); if (Math.max(Math.abs(n.x), Math.abs(n.z)) > 0.99) tris.push({ p, n }); }
      // two triangles that share a side make a pane
      const by = new Map(); for (const t of tris) { const ax = Math.abs(t.n.x) > 0.5 ? 'x' : 'z', key = (q) => `${ax}${Math.sign(t.n[ax])}|${q.x.toFixed(2)}|${q.y.toFixed(2)}|${q.z.toFixed(2)}`; t.box = t; for (const q of t.p) { const k = key(q), u = by.get(k); if (u) { let a = u; while (a.box !== a) a = a.box; let b = t; while (b.box !== b) b = b.box; b.box = a; } else by.set(k, t); } }
      const sets = new Map(); for (const t of tris) { let a = t; while (a.box !== a) a = a.box; if (!sets.has(a)) sets.set(a, []); sets.get(a).push(...t.p); }
      for (const [t, pts] of sets) { const n = new Vector3(Math.round(t.n.x), 0, Math.round(t.n.z)), side = new Vector3().crossVectors(UP, n); let a = Infinity, b = -Infinity, lo = Infinity, hi = -Infinity; for (const q of pts) { const u = q.dot(side); a = Math.min(a, u); b = Math.max(b, u); lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); } const w = b - a, h = hi - lo; if (w < 0.4 || h < 0.16) continue; const at = side.clone().multiplyScalar((a + b) / 2).addScaledVector(n, pts[0].dot(n)); at.y = (lo + hi) / 2; out.push({ section: id, at, normal: n, side, w, h, lo, when: 0 }); }
    });
    for (const q of out) { const seed = Math.round(q.at.x * 7 + q.at.z * 13 + q.lo * 5), house = Math.round((q.normal.x ? q.at.z : q.at.x) / 7) * 3.7 + q.normal.x * 11 + q.normal.z * 5 + Math.round(q.normal.x ? q.at.x : q.at.z) * 0.61; q.seed = rnd(seed); q.when = rnd(seed + 0.7) < 0.13 ? -1 : Math.min(CLOCK - 0.6, rnd(house) * 0.82 * CLOCK + rnd(seed + 0.3) * 1.6); }
    if (out.length && !out.some((q) => q.when > CLOCK * 0.7)) out[0].when = CLOCK * 0.9; return out;
  }
  _rooms(wins) { const pos = [], nor = [], uv = [], win = [], ix = []; for (const q of wins) { const o = pos.length / 3; for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { _v.copy(q.at).addScaledVector(q.side, (x - 0.5) * q.w).addScaledVector(q.normal, 0.004); pos.push(_v.x, q.lo + y * q.h, _v.z); nor.push(q.normal.x, 0, q.normal.z); uv.push(x * q.w, y * q.h); win.push(q.w, q.h, q.seed, q.when); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } return this._mesh('rooms', this.mats.room, { position: [pos, 3], normal: [nor, 3], uv: [uv, 2], aWin: [win, 4] }, ix); }
  _mesh(name, mat, attrs, ix) { const g = new BufferGeometry(); for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new BufferAttribute(new Float32Array(a), n)); g.setIndex(ix); g.computeBoundingSphere(); const m = new Mesh(g, mat); m.name = name; return m; }
  /** Highest thing under a point that light from a height would fall on. */
  _floor(P, x, z, below) { let y = -Infinity; for (const c of P.colliders) { if (c.type !== 'box' || c.rotated || c.tags?.includes('dynamic')) continue; const top = c.center.y + c.half.y; if (top < below && top > y && Math.abs(x - c.center.x) < c.half.x && Math.abs(z - c.center.z) < c.half.z) y = top; } return y; }
  _spill(P, wins, doors) {
    const pos = [], uv = [], win = [], ix = [], quad = (c, w) => { const o = pos.length / 3; for (const [p, u, v] of c) { pos.push(p.x, p.y, p.z); uv.push(u, v); win.push(...w); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    for (const q of wins) { if (q.when < 0 || q.h < 0.7) continue; _v.copy(q.at).addScaledVector(q.normal, 0.9); const y = this._floor(P, _v.x, _v.z, q.lo); if (q.lo - y > 1.7) continue; const at = (d, s) => q.at.clone().addScaledVector(q.normal, d).addScaledVector(q.side, s).setY(y + 0.025); quad([[at(0.22, -q.w / 2 - 0.25), 0, 0], [at(0.22, q.w / 2 + 0.25), 1, 0], [at(3.4, q.w / 2 + 1.5), 1, 1], [at(3.4, -q.w / 2 - 1.5), 0, 1]], [0, 0.16 * Math.min(1.5, q.w * q.h / 1.4), q.seed, q.when]); }
    for (const d of doors) { const y = this._floor(P, d.at.x, d.at.z, d.at.y); if (d.at.y - y > 4.2) continue; const r = 2.1, c = [[-r, r, 0, 0], [r, r, 1, 0], [r, -r, 1, 1], [-r, -r, 0, 1]].map(([x, z, u, v]) => [new Vector3(d.at.x + x, y + 0.03, d.at.z + z), u, v]); quad(c, [1, 0.34, 0, d.when]); }
    if (!ix.length) return null; const m = this._mesh('spill', this.mats.spill, { position: [pos, 3], uv: [uv, 2], aWin: [win, 4] }, ix); m.renderOrder = 1; return m;
  }
  /** Everybody of one section in one mesh. */
  _people(id, wins, doors) {
    const scene = this.ctx.assets?.scene?.('convoy/people'); if (!scene) return null; scene.updateMatrixWorld(true); const pos = [], nor = [], uv = [], col = [], masks = [], pivot = [], body = [], warm = [], ix = [], v = new Vector3(), n = new Vector3(), J = new Vector3(), at = new Matrix4(), inv = new Matrix4(), turn = new Matrix4(), full = new Matrix4(), nm = new Matrix4();
    PEOPLE.forEach((p, i) => {
      if (p.section !== id) return; const node = scene.getObjectByName(p.body), head = scene.getObjectByName(`${p.body}_head`); if (!node || !head) return; const ride = p.body === 'rider', host = ride ? i - 1 : i, tall = TALL[p.body];
      at.compose(_v.set(p.x, p.y, p.z), _q.setFromEuler(_e.set(0, p.ry * DEG, 0)), _w.setScalar(p.scale)); if (ride) at.multiply(_m.makeTranslation(0, 1.405, 0.055)); inv.copy(node.matrixWorld).invert(); J.setFromMatrixPosition(_m.multiplyMatrices(inv, head.matrixWorld)); const joint = J.clone().applyMatrix4(at), phase = rnd(host * 1.9 + 0.5) * 10;
      const E = new Vector3(); let sum = 0; for (const q of [...wins, ...doors]) { if (q.when < 0) continue; _v.copy(q.at).sub(_w.set(p.x, p.y + 1.3, p.z)); const d2 = _v.lengthSq(), k = (q.normal ? Math.max(0, -_v.dot(q.normal)) / Math.sqrt(d2) * q.w * q.h * 1.3 : 1.7) / (d2 + 1.5); E.addScaledVector(_v.normalize(), k); sum += k; } const w = clamp(0.10 + sum * 1.5, 0.12, 1.1); if (!sum) E.set(0, 1, 0); E.normalize().y += 0.15;
      node.traverse((o) => {
        if (!o.isMesh) return; const part = /M_p_(\w+)/.exec(o.material.name)?.[1] ?? /M_p_(\w+)/.exec(o.name)?.[1] ?? 'top'; let q = o, isHead = false; while (q && q !== node) { if (q === head) isHead = true; q = q.parent; } full.multiplyMatrices(inv, o.matrixWorld); if (isHead) { turn.makeRotationFromEuler(_e.set(p.up * DEG, p.yaw * DEG, 0, 'YXZ')); _e.order = 'XYZ'; full.premultiply(_m.makeTranslation(-J.x, -J.y, -J.z)).premultiply(turn).premultiply(_m.makeTranslation(J.x, J.y, J.z)); } full.premultiply(at); nm.copy(full).invert().transpose();
        const A = o.geometry.attributes, base = pos.length / 3; _c.set(dress(part, i, p.body)); if (part === 'top' || part === 'coat' || part === 'legs') _c.multiplyScalar(0.85 + 0.3 * rnd(i * 9.1 + part.length)); const toHead = isHead ? new Matrix4().copy(head.matrixWorld).invert().multiply(o.matrixWorld) : null, chin = head.userData.chin ?? 0.04, size = head.userData.size ?? 1, face = part === 'face' ? 1 : part === 'skin' ? 0.8 : 0;
        for (let k = 0; k < A.position.count; k++) {
          v.fromBufferAttribute(A.position, k); if (face === 1) { _w.copy(v).applyMatrix4(toHead); uv.push(_w.x / size, (_w.y - chin) / size); } else uv.push(A.uv?.getX(k) ?? 0, A.uv?.getY(k) ?? 0); v.applyMatrix4(full); n.fromBufferAttribute(A.normal, k).transformDirection(nm);
          pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(_c.r, _c.g, _c.b); masks.push(A.masks ? A.masks.getX(k) : 1, 0, 0, 1); pivot.push(joint.x, joint.y, joint.z, phase); body.push(isHead ? 1 : 0, face, ride ? 0.95 : clamp((v.y - p.y) / (tall * p.scale), 0, 1), ride ? 0.8 : 1); warm.push(E.x, E.y, E.z, w);
        }
        const I = o.geometry.index; for (let k = 0; k < I.count; k++) ix.push(base + I.getX(k));
      });
    });
    if (!ix.length) return null; const m = this._mesh('people', this.mats.people, { position: [pos, 3], normal: [nor, 3], uv: [uv, 2], color: [col, 3], masks: [masks, 4], aPivot: [pivot, 4], aBody: [body, 4], aWarm: [warm, 4] }, ix); m.castShadow = m.receiveShadow = true; return m;
  }
  /** Everything at once, or away with it. Returns the seconds until the last lamp is lit. */
  set(on, seconds = 12) {
    if (!on) { this.off(); return 0; } if (this.ctx.convoy.train !== 4 || !this.root) return 0; const s = Math.max(0, seconds); this.rate = s > 0 ? CLOCK / s : 1; this.t = s > 0 ? 0 : CLOCK + 5; this.ctx.convoyArt?.shutters?.hold?.(true);
    if (!this.saved) this.saved = this.lamps.map(({ l }) => ({ l, col: l.col.clone(), intensity: l.intensity, on: l.on })); this.on = true; this.root.visible = true; for (const { P, g } of this.parts) { P.object3D.updateWorldMatrix(true, false); g.matrixAutoUpdate = false; g.matrix.copy(P.object3D.matrixWorld); g.matrixWorldNeedsUpdate = true; } this._light(); return s;
  }
  off() { if (!this.on) return; this.on = false; this.t = -1; this.root.visible = false; skiffGlobals.uSupperTime.value = -1; for (const { l, col, intensity, on } of this.saved ?? []) { l.col.copy(col); l.intensity = intensity; l.on = on; } this.saved = null; this.ctx.convoyArt?.shutters?.hold?.(false); }
  _light() { skiffGlobals.uSupperTime.value = this.t; for (const d of this.lamps) { const on = this.t >= d.when; if (d.lit === on && d.l.on === on) continue; d.lit = on; d.l.on = on; d.l.col.copy(TUNGSTEN).lerp(_c.setRGB(1, 0.8, 0.5), 0.3); d.l.intensity = 1.0; d.mesh.setColorAt(d.i, _c.setScalar(on ? 1 : 0.004)); d.mesh.instanceColor.needsUpdate = true; } }
  update(dt) { if (!this.on) return; if (this.ctx.convoy.train !== 4) return this.off(); this.t += dt * this.rate; skiffGlobals.uPeopleTime.value += dt; this._light(); }
}
