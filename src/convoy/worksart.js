// The ice works (train 9) as far as the section art runs them: which section one sees from where, the shader of the ice one walks on, lamps that glint in it, flywheels and fans, icicles that come down, what a bullet hears; and Basin Nine under rime for the opening and the ending (`api`, spread into convoyArt after the hazards' own). It only looks at what src/convoy/ice/ does, through convoyArt; nothing here is solid.
// Models: works_<section>.glb (tools/blender/works/, vehicle.js loads them). Sheets, mains, plates, hoppers and their chain, the stop wheel and the dial are drawn by src/convoy/ice/.
import { Quaternion, Vector3 } from 'three';
import { buildBulletMesh } from '../core/geometry.js'; import { SPOTS } from './canalmat.js'; import { worksGlobals } from './worksmat.js'; import { frostOf } from './blockart.js';

const TRAIN = 9, /** Over this height in the frame of a section one looks across everything. */ HIGH = 13.4, /** Seconds the flywheels need to run up and, being heavy, to run down. */ RUN = { up: 4, down: 11 }, X = new Vector3(1, 0, 0), _q = new Quaternion(), _v = new Vector3();
/** What a bullet hears, by the name of a material. */ const SOUND = [[/brick/, 'brick'], [/flag|ashlar/, 'stone'], [/cork/, 'cork'], [/timber/, 'timber'], [/hoar/, 'rime'], [/icicle|glaze|works_sea/, 'ice'], [/grit/, 'grit'], [/glass/, 'glass']], soundOf = (n) => SOUND.find(([re]) => re.test(n))?.[1] ?? 'metal';
/** Dynamic things of the layout that others draw: vehicle.js puts a grey box there when a model has none. */ const THEIRS = new Set(['ice', 'hopper']);

export class WorksArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) {
    this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === TRAIN); this.lamps = lamps; this.convoyArt = api; this.cars = this.arts.map((a) => a.platform); this.spots = []; this.wheels = []; this.drips = []; this.falling = 0; this.on = false;
    /* Pools of lamp light have to stay on the walls in the coarser levels of detail, as on the Cut. */ for (const a of this.arts) { const build = a._buildLods; a._buildLods = (parts, background, opts) => build.call(a, parts, background, { light: 0.22, ...opts }); }
    /** frost(v, seconds): how much rime lies on Basin Nine (train 4 on stage, on top of breakfast(true)): the table, the pot, the chairs frozen to the street, the top pound white. Returns the seconds it takes. */ const rimed = frostOf(ctx) /* blockart.js draws and runs it */, frost = Object.defineProperty((v = 0, seconds = 0) => rimed.set(v, seconds), 'v', { get: () => rimed.v, set: (v) => { rimed.set(v, 0); } }); this.api = { frost };
    ctx.events.on('hopper:drop', (e) => this._shake(e.pos, 7, 3)); ctx.events.on('stopvalve:turn', (e) => { this.falling = (e.seconds ?? 6) + 14; });
  }
  build() {
    const { ctx, cars } = this; this.z1 = cars[0].position.z + cars[0].size[2] / 2; this.z0 = cars.at(-1).position.z - cars.at(-1).size[2] / 2; this.gates = cars.map((P) => P.collider('gate') ?? null);
    for (const a of this.arts) {
      const P = a.platform; a.dyn = a.dyn.filter((d) => { if (!THEIRS.has(d.c.kind)) return true; d.o.removeFromParent(); return false; }); if (!a.complete) continue;
      // One bullet mesh that knows brick from cork: each mesh of the section is one range of triangles.
      const solid = a.statics.filter((m) => !m.material.transparent || /glass/.test(m.material.name)); if (solid.length) { const ends = []; let t = 0; for (const m of solid) ends.push([(t += m.geometry.index.count / 3), soundOf(m.material.name)]); const mesh = buildBulletMesh(solid, P.object3D); mesh.userData.surfaceAt = (hit) => ends.find((e) => hit.faceIndex < e[0])?.[1] ?? 'metal'; P.setVisualMesh(mesh); }
      const ice = ctx.render?.ice; if (ice && !ctx.headless) for (const m of a.statics) { const glaze = m.material.name === 'M_works_glaze'; if (!glaze && m.material.name !== 'M_works_sea') continue; m.material = ice.material({ glaze }); m.castShadow = false; m.renderOrder = 1; }
      for (const [name, o] of a.locators) { if (/^FLY_/.test(name)) this.wheels.push({ o, rest: o.quaternion.clone(), rate: o.userData.rate ?? 3, a: 0, k: 0, fan: /fan/.test(name), P }); else if (/^DRIP_/.test(name)) this.drips.push({ P, pos: new Vector3().setFromMatrixPosition(o.matrixWorld), t: 0 }); }
    }
    /** Pieces that are out of sight unless one looks into the section: all but its outside (static_1<n>), where it has one. */ this.inner = this.arts.map((a) => (a.parts.some((p) => this._shell(p)) ? { meshes: a.parts.filter((p) => p.z && !this._shell(p)).flatMap((p) => p.meshes), full: true } : null));
    for (const l of this.lamps.list) if (l.platform?.def.train === TRAIN && /^lamp_\d+$/.test(l.name ?? '')) { const p = l.platform.position; this.spots.push({ x: p.x + l.local.x, y: p.y + l.local.y, z: p.z + l.local.z, power: l.platform.def.roofed ? 8 : 5 }); } this.dist = new Float32Array(this.spots.length); this.pick = new Int16Array(SPOTS + 1);
  }
  _shell(p) { return /^static_1\d$/.test(p.meshes[0]?.parent?.name ?? ''); }
  /** Icicles near a place come down, `n` of them at most. */
  _shake(pos, r, n) {
    if (!pos || this.ctx.convoy.train !== TRAIN) return; for (const d of this.drips) { if (n <= 0) return; if (d.t > 0 || !d.P.object3D.visible) continue; _v.copy(d.pos); d.P.toWorld(_v); if (Math.hypot(_v.x - pos.x, _v.z - pos.z) > r) continue; n--; d.t = 20; this.ctx.fx?.spawn?.('icicle_fall', { pos: _v.clone(), platform: d.P }); this.ctx.audio?.play?.('icicle', { pos: _v.clone(), volume: 0.5 }); }
  }
  /** Is the door in front of section i shut? */ _shut(i) { const c = this.gates[i]; return !!c && c.enabled && c.center.y < c.def.c[1] + 0.02; }
  /** Walls of eleven to fourteen metres stand between the sections, and doors in them. Beyond a shut one only what rises over its wall is drawn. */
  _cull(cam) {
    const { cars } = this, n = cars.length; let at = 0; while (at < n - 1 && cam.z < cars[at].position.z - cars[at].size[2] / 2) at++; const P = cars[at], y = cam.y - P.position.y, z = cam.z - P.position.z, all = y > HIGH || Math.abs(cam.x) > P.size[0] / 2 || cam.z > this.z1 || cam.z < this.z0;
    for (let i = 0; i < n; i++) {
      let on = all || i === at, full = on; if (!on && Math.abs(i - at) === 1) { const k = Math.min(i, at); /* the slip lies on the store's side of the tank room's door, and there is none between them */ const open = k === 1 ? (at === 1 && z < -20.6) || (at === 2 && z > 0) || !this._shut(1) : !this._shut(k); full = open; /* the walls of the tank room stand over the front of the mole, the roof of the store over the rear wall of the pond */ on = open || (!!this.inner[i] && (at === 0 || at === 3)); }
      const a = this.arts[i]; if (a.root) a.root.visible = on; const q = this.inner[i]; if (q && q.full !== full) { q.full = full; for (const m of q.meshes) m.visible = full; }
    }
  }
  update(dt) {
    const { ctx } = this; if (ctx.convoy.train !== TRAIN || !this.dist) { if (this.on) { this.on = false; for (const v of worksGlobals.uCutSpot.value) v.w = 0; } return; } this.on = true; const cam = ctx.camera.position; this._cull(cam); this._glints(cam);
    const A = this.convoyArt(), run = !!A?.plant?.active, off = !!A?.stopvalve?.turned; for (const w of this.wheels) { const to = off ? 0 : w.fan || run ? 1 : 0, s = dt / (to ? RUN.up : RUN.down); w.k += Math.max(-s, Math.min(s, to - w.k)); if (w.k > 0 && w.P.object3D.visible) { w.a = (w.a + w.rate * w.k * dt) % (Math.PI * 2); w.o.quaternion.copy(w.rest).multiply(_q.setFromAxisAngle(X, w.a)); } }
    for (const d of this.drips) if (d.t > 0) d.t -= dt; if (this.falling > 0 && dt > 0) { this.falling -= dt; if (Math.random() < dt * 2.5) this._shake(cam, 16, 1); }
  }
  /** The nearest lamps, sorted as they come; the last ones fade, so that none jumps in. */
  _glints(cam) {
    const { spots, dist, pick } = this; let m = 0; for (let i = 0; i < spots.length; i++) { const s = spots[i]; dist[i] = Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z); let j = m; if (j > SPOTS) { if (dist[i] >= dist[pick[SPOTS]]) continue; j = SPOTS; } else m++; while (j > 0 && dist[pick[j - 1]] > dist[i]) { pick[j] = pick[j - 1]; j--; } pick[j] = i; }
    const far = m > SPOTS ? dist[pick[SPOTS]] : 1e9; for (let i = 0; i < SPOTS; i++) { const v = worksGlobals.uCutSpot.value[i]; if (i >= m) { v.w = 0; continue; } const s = spots[pick[i]]; v.set(s.x, s.y, s.z, s.power * Math.min(1, (far - dist[pick[i]]) / 6)); }
  }
  reset() { this.api.frost.v = 0; this.falling = 0; for (const d of this.drips) d.t = 0; const on = !!this.convoyArt()?.plant?.active; for (const w of this.wheels) w.k = w.fan || on ? 1 : 0; }
}
