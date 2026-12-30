// The electric works (train 10) as far as the section art runs them: which section one sees from where, lamps that glint in wet slate, the wind pumps, the light in the insulators under load; and Basin Nine in the rain for the ending (`api`, spread into convoyArt after the hazards' own). It only looks at what src/convoy/current/ does, through convoyArt; nothing here is solid.
// Models: station_<section>.glb (tools/blender/station/, vehicle.js loads them). Floors of the pans, plates, knives, wheels, motors, shutters, the walkway, the earthing switch and the dial are drawn by src/convoy/current/, pillars and crust by crystalart.js.
import { Quaternion, Vector3 } from 'three';
import { SPOTS } from './canalmat.js'; import { buildBulletMesh } from '../core/geometry.js'; import { stationGlobals } from './stationmat.js';
import { rainfallOf } from './crystalart.js';

const TRAIN = 10, /** Over this height in the frame of a section one looks across everything. */ HIGH = 8.4, /** Seconds until the sails have picked up, and until the glow in the porcelain has. */ WIND = 6, LOAD = 2.5;
/** What a bullet hears, by the name of a material. */ const SOUND = [[/brick/, 'brick'], [/stone/, 'stone'], [/clay/, 'salt'], [/board/, 'timber'], [/slate/, 'slate'], [/gravel/, 'gravel'], [/concrete/, 'concrete'], [/thatch/, 'canvas'], [/glass/, 'glass']], soundOf = (n) => SOUND.find(([re]) => re.test(n))?.[1] ?? 'metal';
/** Dynamic things of the layout that others draw: vehicle.js puts a grey box there when a model has none. */ const THEIRS = new Set(['pillar', 'shutter', 'walkway']);
const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1), _q = new Quaternion();

export class StationArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) {
    this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === 10); this.lamps = lamps; this.convoyArt = api;
    /** rainfall(on): the town in the rain (train 4 on stage, on top of breakfast(true)): the street wet, the awning out, the gutters running. */ const rain = rainfallOf(ctx) /* crystalart.js draws and runs it */, rainfall = Object.defineProperty((on = true) => rain.set(on), 'v', { get: () => (rain.on ? 1 : 0), set: (v) => { rain.set(!!v); } }); this.api = { rainfall };
    this.cars = this.arts.map((a) => a.platform); this.spots = []; this.mills = []; this.t = 0; this.load = 0; this.on = false;
    /* Pools of lamp light stay on the walls in the coarser levels of detail, and long flat ground wants a strict shadow caster: as in the ice works. */ for (const a of this.arts) { const build = a._buildLods; a._buildLods = (parts, background, opts) => build.call(a, parts, background, { light: 0.22, ...opts, shadowError: 0.02, strict: true }); }
  }
  build() {
    const { cars } = this; this.z1 = cars[0].position.z + cars[0].size[2] / 2; this.z0 = cars.at(-1).position.z - cars.at(-1).size[2] / 2; this.gates = cars.map((P) => P.collider('gate') ?? null);
    for (const a of this.arts) {
      const P = a.platform; if (!a.complete) continue; a.dyn = a.dyn.filter((d) => { if (!THEIRS.has(d.c.kind)) return true; d.o.removeFromParent(); return false; });
      // One bullet mesh that knows brick from slate: each mesh of the section is one range of triangles.
      const solid = a.statics.filter((m) => !m.material.transparent || /glass/.test(m.material.name)); if (solid.length) { const ends = []; let t = 0; for (const m of solid) ends.push([(t += m.geometry.index.count / 3), soundOf(m.material.name)]); const mesh = buildBulletMesh(solid, P.object3D); mesh.userData.surfaceAt = (hit) => ends.find((e) => hit.faceIndex < e[0])?.[1] ?? 'metal'; P.setVisualMesh(mesh); }
      for (const [name, o] of a.locators) if (/^FLY_mill/.test(name)) this.mills.push({ o, P, rest: o.quaternion.clone(), rate: o.userData.rate ?? 0.6, axis: o.userData.axis === 'x' ? X : Z, a: this.mills.length * 0.7, seed: this.mills.length * 2.1 });
    }
    /** Pieces that are out of sight unless one looks into the section: all but what rises over its walls (static_1<n>), where it has such. */ this.inner = this.arts.map((a) => (a.parts.some((p) => this._shell(p)) ? { meshes: a.parts.filter((p) => p.z && !this._shell(p)).flatMap((p) => p.meshes), full: true } : null));
    for (const l of this.lamps.list) if (l.platform?.def?.train === TRAIN && /^lamp_\d+$/.test(l.name ?? '')) { const p = l.platform.position; this.spots.push({ x: p.x + l.local.x, y: p.y + l.local.y, z: p.z + l.local.z, power: l.platform.def.roofed ? 7 : 4 }); } this.dist = new Float32Array(this.spots.length); this.pick = new Int16Array(SPOTS + 1);
  }
  _shell(p) { return /^static_1\d$/.test(p.meshes[0]?.parent?.name ?? ''); }
  /** Is the gate in front of section i shut? */ _shut(i) { const c = this.gates[i]; return !!c && c.enabled && c.center.y < c.def.c[1] + 0.02; }
  /** Walls of five to eight metres stand between the sections, and gates in them. Beyond a shut one only what rises over its wall is drawn: the roof of the cell house, the gantries of the yard, the ring over the beds. */
  _cull(cam) {
    const { cars } = this, n = cars.length; let at = 0; while (at < n - 1 && cam.z < cars[at].position.z - cars[at].size[2] / 2) at++; const P = cars[at], y = cam.y - P.position.y, all = y > HIGH || Math.abs(cam.x) > P.size[0] / 2 || cam.z > this.z1 || cam.z < this.z0;
    for (let i = 0; i < n; i++) {
      const next = Math.abs(i - at) === 1, full = all || i === at || (next && !this._shut(Math.min(i, at))); /* the cell house has a roof: from in there one sees nothing but what an open gate shows, and through it nobody sees the pans from the yard */
      const on = full || (at !== 1 && !!this.inner[i] && !(at === 0 && i === 3)), a = this.arts[i]; if (a.root) a.root.visible = on; const q = this.inner[i]; if (q && q.full !== full) { q.full = full; for (const m of q.meshes) m.visible = full; for (const e of a.details) e.o.visible = full; a.full = full; }
    }
  }
  update(dt) {
    const { ctx } = this, G = stationGlobals; if (ctx.convoy.train !== TRAIN || !this.dist) { if (this.on) { this.on = false; this.load = G.uLoad.value = 0; for (const v of G.uCutSpot.value) v.w = 0; } return; } this.on = true; const cam = ctx.camera.position; this._cull(cam); this._glints(cam);
    const A = this.convoyArt(), st = A?.station, dead = !!A?.earthswitch?.thrown, to = dead || !st?.active ? 0 : 0.45 + 0.55 * (st.charge ?? 0); this.t += dt; this.load += Math.max(-dt * 3, Math.min(dt / LOAD, to - this.load)); G.uLoad.value = this.load; G.uLoadTime.value = this.t % 1000;
    /* the wind comes in gusts, more of it the nearer the storm */ const storm = ctx.environment?.storm ?? 0; for (const w of this.mills) { if (!w.P.object3D.visible) continue; const gust = 0.62 + 0.38 * Math.sin(this.t * 0.23 + w.seed) * Math.sin(this.t * 0.61 + w.seed * 2); w.k = (w.k ?? gust) + (gust * (1 + 0.8 * storm) - (w.k ?? gust)) * Math.min(1, dt / WIND * 3); w.a = (w.a + w.rate * w.k * dt) % (Math.PI * 2); w.o.quaternion.copy(w.rest).multiply(_q.setFromAxisAngle(w.axis, w.a)); }
  }
  /** The nearest lamps, sorted as they come; the last ones fade, so that none jumps in. */
  _glints(cam) {
    const { spots, dist, pick } = this; let m = 0; for (let i = 0; i < spots.length; i++) { const s = spots[i]; dist[i] = Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z); let j = m; if (j > SPOTS) { if (dist[i] >= dist[pick[SPOTS]]) continue; j = SPOTS; } else m++; while (j > 0 && dist[pick[j - 1]] > dist[i]) { pick[j] = pick[j - 1]; j--; } pick[j] = i; }
    const far = m > SPOTS ? dist[pick[SPOTS]] : 1e9; for (let i = 0; i < SPOTS; i++) { const v = stationGlobals.uCutSpot.value[i]; if (i >= m) { v.w = 0; continue; } const s = spots[pick[i]]; v.set(s.x, s.y, s.z, s.power * Math.min(1, (far - dist[pick[i]]) / 6)); }
  }
  reset() { this.api.rainfall.v = 0; this.load = 0; stationGlobals.uLoad.value = 0; for (const w of this.mills) w.k = undefined; }
}
