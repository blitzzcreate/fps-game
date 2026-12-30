// The ice works (train 9) as far as the section art runs them: which section one sees from where, the shader of the ice one walks on, lamps that glint in it, flywheels and fans, and icicles that come down; and Basin Nine under rime for the opening and the ending (`api`, spread into convoyArt after the hazards' own). It only looks at what src/convoy/ice/ does, through convoyArt; nothing here is solid.
// Models: works_<section>.glb (tools/blender/works/, vehicle.js loads them). Sheets, mains, plates, hoppers and their chain, the stop wheel and the dial are drawn by src/convoy/ice/.
import { Quaternion, Vector3 } from 'three';
import { SPOTS } from './canalmat.js'; import { worksGlobals } from './worksmat.js'; import { frostOf } from './blockart.js';

const TRAIN = 9, /** Over this height in the frame of a section one looks across everything. */ HIGH = 13.4, /** Seconds the flywheels need to run up and, being heavy, to run down. */ RUN = { up: 4, down: 11 }, X = new Vector3(1, 0, 0), _q = new Quaternion(), _v = new Vector3(), _d = new Vector3();

export class WorksArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) {
    this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === TRAIN); this.lamps = lamps; this.convoyArt = api; this.cars = this.arts.map((a) => a.platform); this.spots = []; this.wheels = []; this.drips = []; this.falling = 0; this.on = false; /** What drips and runs at noon, by its place, and what the engines give off. */ this.wet = new Map(); this.steam = [];
    /** frost(v, seconds): how much rime lies on Basin Nine (train 4 on stage, on top of breakfast(true)): the table, the pot, the chairs frozen to the street, the top pound white. Returns the seconds it takes. */ const rimed = frostOf(ctx) /* blockart.js draws and runs it */, frost = Object.defineProperty((v = 0, seconds = 0) => rimed.set(v, seconds), 'v', { get: () => rimed.v, set: (v) => { rimed.set(v, 0); } }); this.api = { frost };
    ctx.events.on('hopper:drop', (e) => this._shake(e.pos, 7, 3)); ctx.events.on('stopvalve:turn', (e) => { this.falling = (e.seconds ?? 6) + 14; });
  }
  build() {
    const { ctx, cars } = this; this.z1 = cars[0].position.z + cars[0].size[2] / 2; this.z0 = cars.at(-1).position.z - cars.at(-1).size[2] / 2; this.gates = cars.map((P) => P.collider('gate') ?? null);
    for (const a of this.arts) {
      const P = a.platform; if (!a.complete) continue;
      const ice = ctx.render?.ice; if (ice && !ctx.headless) for (const m of a.statics) { const glaze = m.material.name === 'M_works_glaze'; if (!glaze && m.material.name !== 'M_works_sea') continue; m.material = ice.material({ glaze }); m.castShadow = false; m.renderOrder = 1; }
      for (const [name, o] of a.locators) { if (/^FLY_/.test(name)) this.wheels.push({ o, rest: o.quaternion.clone(), rate: o.userData.rate ?? 3, a: 0, k: 0, fan: /fan/.test(name), P }); else if (/^DRIP_/.test(name)) this.drips.push({ P, pos: new Vector3().setFromMatrixPosition(o.matrixWorld), t: 0 }); }
    }
    /** Pieces that are out of sight unless one looks into the section: all but its outside (static_1<n>), where it has one. */ this.inner = this.arts.map((a) => (a.parts.some((p) => this._shell(p)) ? { meshes: a.parts.filter((p) => p.z && !this._shell(p)).flatMap((p) => p.meshes), full: true } : null));
    for (const l of this.lamps.list) if (l.platform?.def?.train === TRAIN && /^lamp_\d+$/.test(l.name ?? '')) { const p = l.platform.position; this.spots.push({ x: p.x + l.local.x, y: p.y + l.local.y, z: p.z + l.local.z, power: l.platform.def.roofed ? 8 : 5 }); } this.dist = new Float32Array(this.spots.length); this.pick = new Int16Array(SPOTS + 1);
  }
  _shell(p) { return /^static_1\d$/.test(p.meshes[0]?.parent?.name ?? ''); }
  /** Icicles near a place come down, `n` of them at most. */
  _shake(pos, r, n) {
    if (!pos || this.ctx.convoy.train !== TRAIN) return; for (const d of this.drips) { if (n <= 0) return; if (d.t > 0 || !d.P.object3D.visible) continue; _v.copy(d.pos); d.P.toWorld(_v); if (Math.hypot(_v.x - pos.x, _v.z - pos.z) > r) continue; n--; d.t = 20; this.ctx.fx?.spawn?.('icicle_fall', { pos: _v.clone(), platform: d.P }); this.ctx.audio?.play?.('icicle', { pos: _v.clone(), volume: 0.5 }); }
  }
  /** The valve is shut: every fringe of icicles near the camera drips, and where a wall stands under it the water runs down that. Ten at a time. */
  _thaw(dt, cam) {
    if ((this.wetT = (this.wetT ?? 0) - dt) > 0) return; this.wetT = 0.6; const fx = this.ctx.fx, far = (d) => d.P.toWorld(_v.copy(d.pos)).distanceTo(cam); for (const [d, h] of this.wet) if (!d.P.object3D.visible || far(d) > 38) { h.stop?.(); this.wet.delete(d); }
    for (const d of this.drips.filter((q) => !this.wet.has(q) && q.P.object3D.visible && far(q) < 30).sort((a, b) => far(a) - far(b)).slice(0, Math.max(0, 10 - this.wet.size))) {
      const pos = d.P.toWorld(d.pos.clone()); let wall = null; for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const hit = this.ctx.physics.raycast(_v.copy(pos).setY(pos.y - 0.8), _d.set(x, 0, z), 0.7, { solidOnly: true, platforms: [d.P] }); if (hit) { wall = hit.normal.clone(); break; } }
      const h = fx?.spawn?.(wall ? 'thaw_run' : 'thaw_drip', { pos, platform: d.P, width: 2.2, ...(wall ? { normal: wall, dir: wall } : {}) }); if (h) this.wet.set(d, h);
    }
  }
  _dry() { for (const h of [...this.wet.values(), ...this.steam]) h?.stop?.(); this.wet.clear(); this.steam.length = 0; }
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
    const { ctx } = this; if (ctx.convoy.train !== TRAIN || !this.dist) { if (this.on) { this.on = false; this._dry(); for (const v of worksGlobals.uCutSpot.value) v.w = 0; } return; } this.on = true; const cam = ctx.camera.position; this._cull(cam); this._glints(cam);
    const A = this.convoyArt(), run = !!A?.plant?.active, off = !!A?.stopvalve?.turned; if (off && dt > 0) this._thaw(dt, cam); if (run && !off && !this.steam.length) for (const w of this.wheels) if (!w.fan) { const p = w.o.getWorldPosition(new Vector3()); p.y += 1.6; const h = ctx.fx?.spawn?.('vent_steam', { pos: p, platform: w.P, scale: 1.7 }); if (h) this.steam.push(h); } if ((!run || off) && this.steam.length) for (const h of this.steam.splice(0)) h.stop?.(); for (const w of this.wheels) { const to = off ? 0 : w.fan || run ? 1 : 0, s = dt / (to ? RUN.up : RUN.down); w.k += Math.max(-s, Math.min(s, to - w.k)); if (w.k > 0 && w.P.object3D.visible) { w.a = (w.a + w.rate * w.k * dt) % (Math.PI * 2); w.o.quaternion.copy(w.rest).multiply(_q.setFromAxisAngle(X, w.a)); } }
    for (const d of this.drips) if (d.t > 0) d.t -= dt; if (this.falling > 0 && dt > 0) { this.falling -= dt; if (Math.random() < dt * 2.5) this._shake(cam, 16, 1); }
  }
  /** The nearest lamps, sorted as they come; the last ones fade, so that none jumps in. */
  _glints(cam) {
    const { spots, dist, pick } = this; let m = 0; for (let i = 0; i < spots.length; i++) { const s = spots[i]; dist[i] = Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z); let j = m; if (j > SPOTS) { if (dist[i] >= dist[pick[SPOTS]]) continue; j = SPOTS; } else m++; while (j > 0 && dist[pick[j - 1]] > dist[i]) { pick[j] = pick[j - 1]; j--; } pick[j] = i; }
    const far = m > SPOTS ? dist[pick[SPOTS]] : 1e9; for (let i = 0; i < SPOTS; i++) { const v = worksGlobals.uCutSpot.value[i]; if (i >= m) { v.w = 0; continue; } const s = spots[pick[i]]; v.set(s.x, s.y, s.z, s.power * Math.min(1, (far - dist[pick[i]]) / 6)); }
  }
  reset() { this._dry(); this.api.frost.v = 0; this.falling = 0; for (const d of this.drips) d.t = 0; const on = !!this.convoyArt()?.plant?.active; for (const w of this.wheels) w.k = w.fan || on ? 1 : 0; }
}
