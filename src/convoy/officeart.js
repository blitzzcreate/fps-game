// What moves in the halls of Head Office besides the hoists, as far as one sees it: clocks that agree, the red lamps of the rolling stacks, drawers that lengthen, blinds, and the light of the rooms when those come down.
import { BoxGeometry, InstancedMesh, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { clamp01 } from '../core/math.js'; import { getMaterial } from '../render/materials.js'; import { ensureWearAttributes } from '../core/geometry.js'; import { palettize } from './palette.js'; import { DAYLIGHT, TUNGSTEN, roomGlobals } from './officemat.js';
const TAU = Math.PI * 2, START = 14 * 60 + 38 /* minutes after midnight when a hall is first entered */, SLAT = 0.42 /* m from slat to slat: hpBlinds in render/interior.js cuts the sun with the same comb */, GAP = 0.066, WALL = 21.6, SECTION = 3.5, _q = new Quaternion(), _o = new Object3D(), _n = new Vector3();
export class OfficeArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) {
    this.ctx = ctx; this.lamps = lamps; this.api = api; this.arts = arts.filter((a) => a.vehicle.def.train === 5); this.hands = []; this.aisles = []; this.drawers = []; this.t = 0; this.step = -1; this.p = -1; const me = this;
    /** The time in the building. stop() is what happens when the Chairman goes. */ this.clocks = { stop() { me.stopped = true; }, start() { me.stopped = false; }, get stopped() { return me.stopped; }, get minutes() { return START + me.t / 60; } }; this.stopped = false; ctx.events.on('chairman:dying', () => { this.clocks.stop(); for (const h of 'ghj') this.broken.add(h); }); /** Governors that are scrap: their lamps are out. */ this.broken = new Set(); ctx.events.on('chairman:part', ({ name = '' }) => { const m = /^governor_(\w)$/.exec(name); if (m) this.broken.add(m[1]); });
  }
  build() {
    for (const a of this.arts) {
      for (const [n, o] of a.locators) { const m = /^JOINT_clock_\w+_([hm])$/.exec(n); if (m) this.hands.push({ o, rest: o.quaternion.clone(), n: new Vector3(...(o.userData.normal ?? [0, 0, 1])), hour: m[1] === 'h' }); }
      for (const c of a.platform.colliders) { if (c.kind === 'stack') this.aisles.push({ a, name: c.name, lights: this.lamps.find(c.def.aisle, a.platform) }); if (c.kind === 'drawer') { const node = a.node(`DYN_${c.name}`); if (node) this.drawers.push({ c, node, side: Math.sign(c.center.x), parts: [1, 2, 3, 4, 5].map((i) => a.node(`SEC_${c.name}_${i}`)).filter(Boolean), front: -1 }); } }
      const boxes = [...a.locators].filter(([n]) => n.startsWith('BLIND_')).map(([, o]) => ({ p: a.platform.object3D.worldToLocal(o.getWorldPosition(new Vector3())), w: o.userData.w, h: o.userData.h })); if (boxes.length) this._blinds(a.platform, boxes);
    }
    const hall = this.arts.at(-1)?.platform; this.govLamps = [...'ghj'].map((h) => ({ h, lights: this.lamps.find(`governor_${h}`, hall) })); this.update(0);
  }
  _blinds(P, boxes) {
    const y0 = P.position.y, rows = []; for (const b of boxes) for (let k = Math.ceil((y0 + b.p.y - b.h) / SLAT); k * SLAT < y0 + b.p.y; k++) rows.push({ x: b.p.x, z: b.p.z, y: k * SLAT - y0, w: b.w, top: b.p.y, h: b.h });
    const g = ensureWearAttributes(new BoxGeometry(0.012, SLAT - GAP * 2 + 0.02, 1)), m = g.attributes.masks; for (let i = 0; i < m.count; i++) m.setXYZ(i, 0.36, 0, 0.36); const one = palettize(new Mesh(g, getMaterial('M_o_cream'))); this.slats = new InstancedMesh(one.geometry, one.material, rows.length); this.slats.name = 'blinds'; this.slats.castShadow = false; this.slats.receiveShadow = false; this.slats.frustumCulled = false; P.object3D.add(this.slats); this.rows = rows;
  }
  _draw(p) {
    this.p = p; if (this.slats) { let n = 0; for (const r of this.rows) { if (r.y < r.top - p * (r.h + 0.4)) continue; _o.position.set(r.x, r.y, r.z); _o.rotation.set(0, 0, 0); _o.scale.set(1, 1, r.w); _o.updateMatrix(); this.slats.setMatrixAt(n++, _o.matrix); } this.slats.count = p > 0.001 ? n : 0; this.slats.instanceMatrix.needsUpdate = true; }
  }
  update(dt) {
    if (this.ctx.convoy.train !== 5 && dt > 0) return; const A = this.api(); if (!this.stopped) this.t += dt;
    const s = Math.floor(this.t * 2) / 2; /* slave clocks jump, all of them at once */ if (s !== this.step) { this.step = s; const min = START + s / 60; for (const h of this.hands) h.o.quaternion.copy(_q.setFromAxisAngle(h.n, -TAU * (h.hour ? min / 720 : min / 60))).multiply(h.rest); }
    for (const { h, lights } of this.govLamps ?? []) { const on = !this.broken.has(h) && this.ctx.chairman?.governors?.[h]?.alive !== false /* lost before a respawn, without an event */; for (const l of lights) l.on = on; }
    for (const q of this.aisles) { const st = A?.stacks?.state('records', q.name), on = !!st && st.phase !== 'open' && st.phase !== 'part'; for (const l of q.lights) l.on = on; }
    for (const d of this.drawers) { const f = d.c.half.x * 2; d.node.position.x = d.side * (WALL - f); if (f === d.front) continue; d.front = f; d.parts.forEach((o, i) => { const len = clamp01((f - 0.1 - SECTION * i) / (SECTION + 0.1)); o.position.x = d.side * (0.1 + SECTION * i); o.scale.setScalar(len > 0.002 ? 1 : 1e-4); o.scale.x = Math.max(1e-4, len); }); }
    const hall = this.ctx.convoy.trainCars(5).at(-1), p = A?.blinds?.p ?? 0; if (p !== this.p) this._draw(p); /* Only the boardroom has blinds, and one sees no other hall from it. */ const near = this.ctx.camera.position.z < hall.position.z + hall.size[2] / 2 + 0.5 ? p : 0, day = 1 - 0.9 * near, lamp = 1 - 0.5 * near;
    roomGlobals.uDayLight.value.setRGB(DAYLIGHT[0] * day, DAYLIGHT[1] * day, DAYLIGHT[2] * day); roomGlobals.uLampLight.value.setRGB(TUNGSTEN[0] * lamp, TUNGSTEN[1] * lamp, TUNGSTEN[2] * lamp); roomGlobals.uRoomMix.value = 0.25 + 0.75 * near;
  }
  reset() { this.t = 0; this.step = -1; this.stopped = false; this.broken.clear(); }
}
