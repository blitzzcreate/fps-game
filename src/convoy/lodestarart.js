// The Lodestar (train 12) as far as the section art runs it: which section one sees from where, lamps that glint in wet steel, the light a live coil throws on whatever is near it, the binnacle and its needle (convoyArt.lodestar.dev), the buoy. It only looks at what src/convoy/magnet/ does, through convoyArt; nothing here is solid.
// Models: lodestar_<section>.glb (tools/blender/lodestar/, vehicle.js loads them). Coils, plating and plates are drawn by src/convoy/magnet/, scrap by scrapart.js, the Lift and its travelling beam by src/lift. The horizon is the environment's.
import { Quaternion, Vector3 } from 'three'; import { SPOTS } from './canalmat.js'; import { LODES, lodeGlobals } from './lodestarmat.js'; import { MAGNET } from '../world/layout.js';

const TRAIN = 12, /** Over this height on the after deck one looks across the brow into the hold. */ BROW = 6.2, /** So far under the gantry deck one is inside the tank. */ RIM = 1.2, /** Which way the needle looks when nothing keeps it from it: radians round y from -z. */ NORTH = -0.62, UP = new Vector3(0, 1, 0), _v = new Vector3(), _q = new Quaternion();
/** The pieces of a model by the number of their node: the hull and what rises over it, what stands on top of the tank, the buoy. */ const kindOf = (p) => ({ 1: 'shell', 2: 'top', 4: 'buoy' })[/^static_([124])\d$/.exec(p.meshes[0]?.parent?.name ?? '')?.[1]] ?? 'main';
const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export class LodestarArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) {
    this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === TRAIN); this.lamps = lamps; this.convoyArt = api; this.cars = this.arts.map((a) => a.platform); this.spots = []; this.on = false; this.t = 0; this.lodes = []; this.buoy = true; this.needle = null; this.turn = NORTH; this.v = 0;
    /** Spread into convoyArt after the hazards' own. harbourBuoy(on): is the buoy still lashed down on the after deck? A reset puts it back. */ this.api = { harbourBuoy: (on = true) => { this.buoy = !!on; if (this.lampOf) this.lampOf.on = this.buoy; } };
    /* Pools of lamp light stay on the plates in the coarser levels of detail, and long flat decks want a strict shadow caster: as in the minster. Each piece keeps its own caster. */
    for (const a of this.arts) { const build = a._buildLods; a._buildLods = async (parts, background, opts) => { const was = a.shadow; await build.call(a, parts, background, { light: 0.22, ...opts, shadowError: 0.02, strict: true }); if (a.shadow !== was && parts.length === 1) parts[0].caster = a.shadow; }; }
  }
  build() {
    const { cars } = this; this.z1 = cars[0].position.z + cars[0].size[2] / 2; this.z0 = cars.at(-1).position.z - cars.at(-1).size[2] / 2; this.gates = cars.map((P) => P.collider('gate') ?? null); this.pieces = this.arts.map((a) => a.parts.filter((p) => p.z).map((p) => ({ p, kind: kindOf(p) })));
    const lit = this.arts[0]?.node('BUOY_lamp'); if (lit && !this.lampOf) this.lampOf = this.lamps.add({ platform: cars[0], node: lit, moving: false, color: 'white', intensity: 1, size: 2.4, kind: 'blink', name: 'buoy' });
    this.needle = this.arts[2]?.node('NEEDLE') ?? null; if (this.needle) this.rest = this.needle.quaternion.clone();
    this.spots.length = 0; for (const l of this.lamps.list) if (l.platform?.def?.train === TRAIN && /^lamp_\d+$/.test(l.name ?? '')) { const p = l.platform.position; this.spots.push({ x: p.x + l.local.x, y: p.y + l.local.y, z: p.z + l.local.z, power: 6 }); } this.dist = new Float32Array(this.spots.length); this.pick = new Int16Array(SPOTS + 1);
  }
  /** Is the gate in front of section i shut? */ _shut(i) { const c = this.gates[i]; return !!c && c.enabled && c.center.y < c.def.c[1] + 0.02; }
  /** On a deck one sees that section, the next one through an open gate, and of the others what rises over the walls; from the top of the tank everything astern; inside the tank nothing but the tank; from the water everything. */
  _cull(cam) {
    const { cars } = this, n = cars.length; let at = 0; while (at < n - 1 && cam.z < cars[at].position.z - cars[at].size[2] / 2) at++; const P = cars[at], y = cam.y - P.position.y, x = Math.abs(cam.x - P.position.x), top = P.def.floors?.at(-1) ?? 0, tank = at === 2 && y < top - RIM, all = x > P.size[0] / 2 || cam.z > this.z1 || cam.z < this.z0 || y > 21.5, high = (at === 0 && y > BROW) || (at === 1 && y > BROW) || (at === 2 && !tank); this.at = all ? -1 : at;
    for (let i = 0; i < n; i++) {
      const a = this.arts[i], full = all || i === at || (Math.abs(i - at) === 1 && !this._shut(Math.min(i, at))) || (high && i <= at + (at === 0 ? 1 : 0)), back = i === at - 1, wall = -cars[i].size[2] / 2 + 3, shell = all || (!tank && (i === at || at < 2 || high || (at === 3 && full))); if (!a.root) continue; a.root.visible = full || shell || back; /* its gate, seen from the far side, and the wall it runs in */ a.full = full;
      for (const { p, kind } of this.pieces[i]) { const on = kind === 'shell' ? shell : kind === 'top' ? shell || full || (back && p.z[0] < wall) : kind === 'buoy' ? full && this.buoy : full || (back && p.z[0] < wall); for (const m of p.meshes) m.visible = on; if (p.caster) p.caster.visible = on; } if (!full) for (const e of a.details) e.o.visible = false;
    }
  }
  /** Which coils throw light, and how much: a flicker while one wakes, all of it while it is on, and it stutters before it lets go. */
  _lode(dt, cam) {
    const list = this.convoyArt()?.coils?.list ?? [], L = this.lodes, U = lodeGlobals.uLode.value; for (let i = 0; i < list.length; i++) { const c = list[i], q = (L[i] ??= { v: 0, d: 0, pos: null }); if (!q.pos) { const { at, face } = c.def, P = c.P ?? this.ctx.convoy.get(c.platform); q.pos = P.toWorld(_v.set(at[0] + face[0] * 0.5, at[1] + face[1] * 0.5, at[2] + face[2] * 0.5), new Vector3()); } const to = c.state === 'on' ? ((c.t ?? 9) < MAGNET.blink && (c.t * 8) % 2 > 1 ? 0.3 : 1) : c.state === 'warn' ? 0.12 + 0.16 * Math.abs(Math.sin(this.t * 31)) : 0; q.v = dt > 0 ? toward(q.v, to, dt * (to > q.v ? 9 : 6)) : to; q.d = q.v > 0.002 ? q.pos.distanceToSquared(cam) : Infinity; }
    for (let k = 0; k < LODES; k++) { let best = null; for (const q of L) if (q.d < Infinity && (!best || q.d < best.d)) best = q; if (!best) { U[k].w = 0; continue; } U[k].set(best.pos.x, best.pos.y, best.pos.z, best.v * (1 + 0.05 * Math.sin(this.t * 47 + k))); best.d = Infinity; }
  }
  /** The card lies as far off as convoyArt.lodestar.dev says; a coil that is on takes the needle along. */
  _compass(dt) {
    const o = this.needle; if (!o) return; const dev = this.convoyArt()?.lodestar?.dev ?? 1, wob = dev * (0.34 * Math.sin(this.t * 0.9) + 0.16 * Math.sin(this.t * 2.3 + 1)); let to = NORTH + dev * 2.3 + wob, best = 0; const U = lodeGlobals.uLode.value; o.getWorldPosition(_v); for (const l of U) if (l.w > best) { best = l.w; to = Math.atan2(-(l.x - _v.x), -(l.z - _v.z)); }
    if (dt > 0) { const d = Math.atan2(Math.sin(to - this.turn), Math.cos(to - this.turn)); this.v += (d * 9 - this.v * 1.5) * Math.min(dt, 0.05); this.turn += this.v * Math.min(dt, 0.05); } else { this.turn = to; this.v = 0; } o.quaternion.copy(this.rest).multiply(_q.setFromAxisAngle(UP, this.turn));
  }
  update(dt) {
    const { ctx } = this; if (ctx.convoy.train !== TRAIN || !this.dist) { if (this.on) { this.on = false; for (const v of lodeGlobals.uCutSpot.value) v.w = 0; for (const v of lodeGlobals.uLode.value) v.w = 0; } return; } this.on = true; this.t = (this.t + dt) % 1000; const cam = ctx.camera.position; this._cull(cam); this._lode(dt, cam); this._compass(dt); this._glints(cam);
  }
  /** The nearest lamps, sorted as they come; the last ones fade, so that none jumps in. */
  _glints(cam) {
    const { spots, dist, pick } = this; let m = 0; for (let i = 0; i < spots.length; i++) { const s = spots[i]; dist[i] = Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z); let j = m; if (j > SPOTS) { if (dist[i] >= dist[pick[SPOTS]]) continue; j = SPOTS; } else m++; while (j > 0 && dist[pick[j - 1]] > dist[i]) { pick[j] = pick[j - 1]; j--; } pick[j] = i; }
    const far = m > SPOTS ? dist[pick[SPOTS]] : 1e9; for (let i = 0; i < SPOTS; i++) { const v = lodeGlobals.uCutSpot.value[i]; if (i >= m) { v.w = 0; continue; } const s = spots[pick[i]]; v.set(s.x, s.y, s.z, s.power * Math.min(1, (far - dist[pick[i]]) / 6)); }
  }
  reset() { this.api.harbourBuoy(true); for (const q of this.lodes) q.v = 0; this.turn = NORTH + 2.3; this.v = 0; }
}
