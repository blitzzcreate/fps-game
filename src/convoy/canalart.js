// The Cut (train 8) as far as canal art runs it: which section one can see from where, the lamps that glint in wet stone, and the lamps coming on one by one down to the sea. Nothing here is solid.
// Models: cut_<section>.glb (tools/blender/cut/, vehicle.js loads them). Leaves, paddle gear, plates, pumps, dials, the capstan and all water are drawn by src/convoy/water/.
import { cutGlobals, SPOTS } from './canalmat.js';
const TRAIN = 8, NEVER = 1e6, /** Radiant strength of a lamp in a wet stone; the ones high under the roof of the dock are bigger. */ POWER = { wharf: 6, flight: 6, dock: 9, harbour: 8 };
/** Over this world height one looks across everything. Under it the masonry decides. */ const HIGH = 6;

export class CanalArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) { this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === TRAIN); this.lamps = lamps; this.api = api; this.spots = []; this.k = this.to = 1; this.rate = 0; this.on = false; this.seen = []; this.cars = this.arts.map((a) => a.platform); }
  build() {
    const { cars } = this; this.glare = this.lamps.list.filter((l) => l.platform?.def?.train === TRAIN && /^lamp_\d+$/.test(l.name ?? '')); for (const l of this.glare) { const p = l.platform.position; this.spots.push({ x: p.x + l.local.x, y: p.y + l.local.y, z: p.z + l.local.z, power: POWER[l.platform.id] ?? 6 }); } this.dist = new Float32Array(this.spots.length); this.pick = new Int16Array(SPOTS + 1);
    this.z1 = cars[0].position.z + cars[0].size[2] / 2; const last = cars[cars.length - 1]; this.z0 = last.position.z - last.size[2] / 2;
    /** Pieces one sees from outside when nothing within can be seen: the roof of the dock. */ this.inner = this.arts.map((a) => (a.vehicle.def.roofed ? { meshes: a.parts.filter((p) => p.z && !/^static_1\d$/.test(p.meshes[0]?.parent?.name ?? '')).flatMap((p) => p.meshes), full: true } : null));
    this.doors = cars.map((P) => P.collider('gate')?.def.kind === 'door' ? P.collider('gate') : null); const A = this.api(); if (A) /** k 0..1: the lamps are lit from the rear of the wharf as far as that share of the way down to the harbour, the rest are out. 1 after a reset. */ A.cutLamps = (k, seconds = 0) => this.cutLamps(k, seconds);
  }
  cutLamps(k, seconds = 0) { this.to = Math.min(1, Math.max(0, k)); if (seconds > 0) this.rate = Math.abs(this.to - this.k) / seconds; else { this.k = this.to; this._light(); } }
  /** World z of the last lamp that burns. */
  _light() {
    const from = this.k >= 1 ? -NEVER : this.k <= 0 ? NEVER : this.z1 - this.k * (this.z1 - this.z0); if (from === cutGlobals.uCutFrom.value) return; cutGlobals.uCutFrom.value = from; for (const l of this.glare ?? []) l.on = l.platform.position.z + l.local.z > from;
    const W = this.ctx.render?.water; if (W?.lamps) for (const l of W.lamps) { l.cutPower ??= l.power; l.power = l.pos.z > from ? l.cutPower : 0; }
  }
  _shut(i) { const c = this.doors[i]; return !!c && c.enabled && c.center.y < c.def.c[1] + 0.02; }
  /** The Cut goes down in steps and the dock has a roof: hardly ever more than two sections are in sight. */
  _cull(cam) {
    const n = this.cars.length; let at = 0; while (at < n - 1 && cam.z < this.cars[at].position.z - this.cars[at].size[2] / 2) at++;
    const P = this.cars[at], all = cam.y > HIGH || Math.abs(cam.x) > P.size[0] / 2 || cam.z < this.z0 || cam.z > this.z1 || (P.def.roofed && cam.y > P.position.y + 15) || (at === n - 1 && cam.y > -6);
    for (let i = 0; i < n; i++) {
      const roof = this.cars[i].def.roofed; let on = all || i === at, full = on; if (!on) { if (i < at) on = this.cars[at].def.roofed || i < at - 1 ? i === at - 1 && !this._shut(i) : true; else on = this.cars[at].def.roofed ? !this._shut(at) : i <= at + 1 || !!roof; full = on && (i < at ? !this._shut(i) : !this._shut(i - 1)); }
      const a = this.arts[i]; if (a.root) a.root.visible = on; const q = this.inner[i]; if (q && q.full !== full) { q.full = full; for (const m of q.meshes) m.visible = full; }
    }
  }
  update(dt) {
    if (this.ctx.convoy.train !== TRAIN || !this.dist) { if (this.on) { this.on = false; for (const v of cutGlobals.uCutSpot.value) v.w = 0; } return; } this.on = true;
    if (this.k !== this.to) { const s = this.rate * dt; this.k += Math.max(-s, Math.min(s, this.to - this.k)); if (Math.abs(this.k - this.to) < 1e-5) this.k = this.to; this._light(); }
    const cam = this.ctx.camera.position, { spots, dist, pick } = this; this._cull(cam);
    // The nearest lamps, sorted as they come; the last ones fade, so that none jumps in.
    let m = 0; for (let i = 0; i < spots.length; i++) { const s = spots[i], x = s.x - cam.x, y = s.y - cam.y, z = s.z - cam.z; dist[i] = Math.sqrt(x * x + y * y + z * z); let j = m; if (j > SPOTS) { if (dist[i] >= dist[pick[SPOTS]]) continue; j = SPOTS; } else m++; while (j > 0 && dist[pick[j - 1]] > dist[i]) { pick[j] = pick[j - 1]; j--; } pick[j] = i; }
    const far = m > SPOTS ? dist[pick[SPOTS]] : 1e9, from = cutGlobals.uCutFrom.value; for (let i = 0; i < SPOTS; i++) { const v = cutGlobals.uCutSpot.value[i]; if (i >= m) { v.w = 0; continue; } const s = spots[pick[i]]; v.set(s.x, s.y, s.z, s.z > from ? s.power * Math.min(1, (far - dist[pick[i]]) / 6) : 0); }
  }
  reset() { this.k = this.to = 1; this.rate = 0; this._light(); }
}
