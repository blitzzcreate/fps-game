// Things the mission puts on the train: an open case with a weapon in it.
import { BoxGeometry, Group, Mesh } from 'three';
import { mergeStatic } from '../core/geometry.js';
import { ensureWearAttributes, boxUV, getMaterial } from '../render/materials.js';

const SIZE = { w: 1.5, h: 0.34, d: 0.6, top: 0.86 }; // the gun lies at a comfortable height, not on the floor
function box(g, mat, w, h, d, x, y, z, rx = 0) { const geo = new BoxGeometry(w, h, d).toNonIndexed(); boxUV(geo); ensureWearAttributes(geo); const m = new Mesh(geo, getMaterial(mat)); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); return m; }

/** Case on a stand. Front is +Z. */
function buildCase() {
  const { w, h, d, top } = SIZE, g = new Group(), y0 = top - h; g.name = 'weapon_case';
  for (const x of [-1, 1]) { for (const z of [-1, 1]) box(g, 'M_steel_dark', 0.07, y0, 0.07, x * (w / 2 - 0.09), y0 / 2, z * (d / 2 - 0.07)); box(g, 'M_steel_dark', 0.05, 0.05, d - 0.2, x * (w / 2 - 0.09), 0.16, 0); } box(g, 'M_steel_dark', w - 0.2, 0.05, 0.05, 0, 0.16, -d / 2 + 0.07);
  box(g, 'M_paint_dark', w, 0.04, d, 0, y0 + 0.02, 0); for (const z of [-1, 1]) box(g, 'M_paint_dark', w, h, 0.035, 0, y0 + h / 2, z * (d / 2 - 0.018)); for (const x of [-1, 1]) box(g, 'M_paint_dark', 0.035, h, d - 0.07, x * (w / 2 - 0.018), y0 + h / 2, 0);
  box(g, 'M_rubber', w - 0.08, 0.2, d - 0.08, 0, top - 0.2, 0); const lid = new Group(); lid.position.set(0, top + 0.01, -d / 2); lid.rotation.x = -1.92; g.add(lid); box(lid, 'M_paint_dark', w, 0.05, d, 0, 0.1, d / 2); box(lid, 'M_rubber', w - 0.1, 0.05, d - 0.1, 0, 0.05, d / 2); for (const x of [-1, 1]) box(lid, 'M_paint_dark', 0.035, 0.12, d, x * (w / 2 - 0.018), 0.06, d / 2); box(lid, 'M_paint_dark', w, 0.12, 0.035, 0, 0.06, d - 0.018);
  for (const x of [-0.42, 0.42]) box(g, 'M_steel', 0.1, 0.12, 0.05, x, top - 0.09, d / 2 + 0.012); for (const x of [-1, 1]) box(g, 'M_paint_orange', 0.05, h + 0.012, d + 0.014, x * (w / 2 - 0.16), y0 + h / 2, 0); const lamp = (g.userData.lamp = box(g, 'M_glow_amber', w - 0.5, 0.022, 0.012, 0, top - 0.2, d / 2 + 0.006)); mergeStatic(g, { skip: (o) => o === lamp }); return g;
}

export class Props {
  constructor(m) { this.m = m; this.ctx = m.ctx; this.cases = new Map(); this.levers = new Map(); }
  /**
   * Put a case with weapon `id` at a platform-local spot, its front towards the local point look [x, z].
   * Returns {take()} which empties it. The case itself stays as scenery until the run ends.
   */
  weaponCase(id, platform, at, look) {
    const P = this.ctx.convoy.get(platform), key = `${platform}:${id}`; let c = this.cases.get(key);
    if (!c) {
      const ry = Math.atan2(look[0] - at[0], look[1] - at[2]), col = P.addCollider({ name: `case_${id}`, kind: 'crate', c: [at[0], at[1] + SIZE.top / 2, at[2]], s: [Math.abs(Math.cos(ry)) * SIZE.w + Math.abs(Math.sin(ry)) * SIZE.d, SIZE.top, Math.abs(Math.sin(ry)) * SIZE.w + Math.abs(Math.cos(ry)) * SIZE.d], tags: ['dynamic'] }); c = { P, col, group: null, gun: null }; this.cases.set(key, c);
      if (!this.ctx.headless) { c.group = buildCase(); c.group.position.set(...at); c.group.rotation.y = ry; const gun = this.ctx.assets.instance(`weapons/${id}`); if (gun) { const h = (c.gun = new Group()); gun.position.set(0, 0, 0.14); h.add(gun); h.rotation.set(0, Math.PI / 2, 0); gun.rotation.set(0, 0, -Math.PI / 2); h.position.set(0, SIZE.top - 0.05, 0.02); h.scale.setScalar(1.12); c.group.add(h); } P.object3D.add(c.group); }
    }
    this._show(c, true); if (c.gun) c.gun.visible = true; return { take: () => { if (c.gun) c.gun.visible = false; if (c.group?.userData.lamp) c.group.userData.lamp.visible = false; } };
  }
  /** The Meridian's brake: a lever on a back plate, on a wall that faces +Z. Returns {pull()}. It has no collision. */
  lever(platform, at) {
    const P = this.ctx.convoy.get(platform), key = `${platform}:lever`; let c = this.levers.get(key);
    if (!c) { c = { group: null, arm: null, t: -1 }; this.levers.set(key, c); if (!this.ctx.headless) { const g = (c.group = new Group()), arm = (c.arm = new Group()); g.name = 'brake_lever'; g.position.set(...at); box(g, 'M_paint_dark', 0.62, 0.9, 0.05, 0, 1.15, 0.025); box(g, 'M_steel_dark', 0.16, 0.5, 0.14, 0, 1.12, 0.11); for (const x of [-0.26, 0.26]) for (const y of [0.76, 1.54]) box(g, 'M_steel', 0.05, 0.05, 0.03, x, y, 0.06); box(g, 'M_glow_amber', 0.3, 0.03, 0.02, 0, 1.52, 0.055); arm.position.set(0, 0.98, 0.16); box(arm, 'M_steel', 0.05, 0.46, 0.05, 0, 0.23, 0); box(arm, 'M_paint_orange', 0.2, 0.09, 0.09, 0, 0.48, 0); g.add(arm); mergeStatic(g, { skip: (o) => o.parent === arm }); P.object3D.add(g); } }
    c.t = -1; if (c.arm) c.arm.rotation.x = 0.12; if (c.group) c.group.visible = true; return { pull: () => { c.t = 0; } };
  }
  update(dt) { for (const c of this.levers.values()) if (c.t >= 0 && c.arm) { c.t += dt; const k = Math.min(1, c.t / 0.22); c.arm.rotation.x = 0.12 + 1.25 * k * k; } }
  _show(c, on) { c.col.enabled = on; c.P.refreshBounds(); if (c.group) { c.group.visible = on; c.group.userData.lamp.visible = on; } }
  reset() { for (const c of this.cases.values()) this._show(c, false); for (const c of this.levers.values()) if (c.group) c.group.visible = false; }
}
