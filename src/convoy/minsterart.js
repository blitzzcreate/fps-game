// The minster (train 11) as far as the section art runs it: which section one sees from where, the crypt when there is a way to look into it, the light that falls through a floor that has gone, the roof of the crossing when it goes, lamps that glint in wet granite, candles. It only looks at what src/convoy/rain/ does, through ctx.physics.melt and the environment; nothing here is solid.
// Models: minster_<section>.glb (tools/blender/minster/, vehicle.js loads them). Stones are drawn by stoneart.js, gargoyles, plates, cloth, bells, saints, dial and dish by src/convoy/rain/, the Crown by src/crown.
import { SPOTS } from './canalmat.js'; import { BAYS, minsterGlobals } from './minstermat.js'; import { KD } from '../world/layout.js';

const TRAIN = 11, /** Over this height in the churchyard one looks across everything. */ HIGH = 8.4, /** So near to a flight of stairs one can see down into the crypt. */ NEAR = 15, /** Seconds until the light has found its way through a new hole, and until a roof has gone. */ FALL = 0.5, OFF = 2.5;
/** The pieces of a model by the number of their node: what rises over the walls, the crypt, the roof that goes. */ const kindOf = (p) => ({ 1: 'shell', 2: 'crypt', 3: 'roof' })[/^static_([123])\d$/.exec(p.meshes[0]?.parent?.name ?? '')?.[1]] ?? 'main';
const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));

export class MinsterArt {
  /** api: () => convoyArt. */
  constructor(ctx, arts, lamps, api) {
    this.ctx = ctx; this.arts = arts.filter((a) => a.vehicle.def.train === TRAIN); this.lamps = lamps; this.convoyArt = api; /** Spread into convoyArt after the hazards' own. */ this.api = {}; this.cars = this.arts.map((a) => a.platform); this.spots = []; this.on = false; this.open = 0;
    /* Pools of lamp light stay on the walls in the coarser levels of detail, and long flat ground wants a strict shadow caster: as in the electric works. Each piece keeps its own caster, so that a roof takes its shadow along. */
    for (const a of this.arts) { const build = a._buildLods; a._buildLods = async (parts, background, opts) => { const was = a.shadow; await build.call(a, parts, background, { light: 0.22, ...opts, shadowError: 0.02, strict: true }); if (a.shadow !== was && parts.length === 1) parts[0].caster = a.shadow; }; }
  }
  build() {
    const { cars } = this; this.z1 = cars[0].position.z + cars[0].size[2] / 2; this.z0 = cars.at(-1).position.z - cars.at(-1).size[2] / 2; this.gates = cars.map((P) => P.collider('gate') ?? null);
    this.pieces = this.arts.map((a) => a.parts.filter((p) => p.z).map((p) => ({ p, kind: kindOf(p) })));
    /* nothing under the floor throws a shadow anybody sees */ for (const l of this.pieces) for (const { p, kind } of l) if (kind === 'crypt') for (const m of p.meshes) m.castShadow = false;
    for (const a of this.arts) for (const [name, o] of a.locators) if (/^CANDLE_/.test(name)) this.lamps.add({ platform: a.platform, node: o, moving: false, color: 'white', intensity: 0.34, size: o.userData.size ?? 1.1, kind: 'flicker', name: `candle_${a.id}_${name.slice(7)}` });
    /** For every section with a crypt: which slab lies over which patch of it. */
    this.over = cars.map((P) => { const S = this.ctx.physics.melt?.sections.find((q) => q.P === P), c = P.def.crypt; if (!c || !S) return null; const [x0, z0, x1, z1] = c.box, [nx, nz] = BAYS, at = [], R = 1.2; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + ((i + 0.5) / nx) * (x1 - x0), z = z0 + ((j + 0.5) / nz) * (z1 - z0); at.push(S.slabs.filter(({ def: { box: b } }) => x > b[0] - R && x < b[3] + R && z > b[2] - R && z < b[5] + R)); } return { S, at, now: new Float32Array(at.length), box: [P.position.x + x0, P.position.z + z0, 1 / (x1 - x0), 1 / (z1 - z0)], heads: P.def.pits.slice(1) }; });
    this.spots.length = 0; for (const l of this.lamps.list) if (l.platform?.def?.train === TRAIN && /^lamp_\d+$/.test(l.name ?? '')) { const p = l.platform.position; this.spots.push({ x: p.x + l.local.x, y: p.y + l.local.y, z: p.z + l.local.z, power: l.platform.def.roofed ? 6 : 4 }); } this.dist = new Float32Array(this.spots.length); this.pick = new Int16Array(SPOTS + 1);
    const P = cars.at(-1), [w, , d] = P.size; minsterGlobals.uOpenBox.value.set(P.position.x - w / 2 + 0.6, P.position.z - d / 2 + 0.6, P.position.x + w / 2 - 0.6, P.position.z + d / 2 - 0.6);
  }
  /** Is the gate in front of section i shut? */ _shut(i) { const c = this.gates[i]; return !!c && c.enabled && c.center.y < c.def.c[1] + 0.02; }
  /** Does one see into the crypt of section i from here: from in it, down a flight of stairs, or through a floor that is not all there? */
  _down(i, cam) {
    const o = this.over[i]; if (!o) return false; const P = this.cars[i], x = cam.x - P.position.x, y = cam.y - P.position.y, z = cam.z - P.position.z; if (y < KD + 0.3) return true;
    for (const [x0, z0, x1, z1] of o.heads) if (Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)) < NEAR) return true; for (const s of o.S.slabs) if (s.stage === 'thin' || s.stage === 'gone') return true; return false;
  }
  /** From a hall one sees that hall, and the next one through an open gate. From the yard one sees what rises over the west wall, from outside or from above everything. */
  _cull(cam) {
    const { cars } = this, n = cars.length; let at = 0; while (at < n - 1 && cam.z < cars[at].position.z - cars[at].size[2] / 2) at++; const P = cars[at], y = cam.y - P.position.y, top = P.def.roofed ? P.def.roofs[0].y + 0.4 : HIGH, all = y > top || Math.abs(cam.x - P.position.x) > P.size[0] / 2 || cam.z > this.z1 || cam.z < this.z0; this.at = all ? -1 : at;
    for (let i = 0; i < n; i++) {
      const a = this.arts[i], full = all || i === at || (Math.abs(i - at) === 1 && !this._shut(Math.min(i, at))), shell = all || full || at === 0, down = full && this._down(i, cam), roof = this.open < 0.5 || i !== n - 1; if (!a.root) continue; a.root.visible = full || shell; a.full = full;
      for (const { p, kind } of this.pieces[i]) { const on = kind === 'shell' ? shell : kind === 'crypt' ? down : kind === 'roof' ? roof && shell : full; for (const m of p.meshes) m.visible = on; if (p.caster) p.caster.visible = kind === 'roof' ? roof : kind !== 'crypt'; } if (!full) for (const e of a.details) e.o.visible = false;
    }
  }
  /** What falls through the floor of the section one is in. */
  _light(dt, i) {
    const G = minsterGlobals, o = this.over[i < 0 ? this.cars.length - 1 : i]; if (!o) { G.uBayY.value = -1e6; return; } const jump = this.lit !== o; this.lit = o; G.uBayY.value = KD; G.uBayBox.value.set(...o.box); const t = G.uBays.value, D = t.image.data; let moved = jump;
    for (let k = 0; k < o.at.length; k++) { let to = 0; for (const s of o.at[k]) to = Math.max(to, s.stage === 'gone' ? 1 : s.stage === 'thin' ? 0.22 : 0); const v = jump ? to : toward(o.now[k], to, dt / FALL); if (v !== o.now[k] || jump) { o.now[k] = v; D[k] = Math.round(v * 255); moved = true; } } if (moved) t.needsUpdate = true;
  }
  update(dt) {
    const { ctx } = this, G = minsterGlobals; if (ctx.convoy.train !== TRAIN || !this.dist) { if (this.on) { this.on = false; for (const v of G.uCutSpot.value) v.w = 0; G.uBayY.value = -1e6; G.uOpen.value = 0; } return; } this.on = true; const cam = ctx.camera.position;
    const env = ctx.environment?.rain11?.gone?.get('crossing')?.v ?? 0, bare = this.over.at(-1)?.S.roofless; this.open = Math.max(env, bare ? Math.min(1, this.open + dt / OFF) : 0); G.uOpen.value = this.open; G.uMinTime.value = (G.uMinTime.value + dt) % 1000;
    this._cull(cam); this._light(dt, this.at); this._glints(cam);
  }
  /** The nearest lamps, sorted as they come; the last ones fade, so that none jumps in. */
  _glints(cam) {
    const { spots, dist, pick } = this; let m = 0; for (let i = 0; i < spots.length; i++) { const s = spots[i]; dist[i] = Math.hypot(s.x - cam.x, s.y - cam.y, s.z - cam.z); let j = m; if (j > SPOTS) { if (dist[i] >= dist[pick[SPOTS]]) continue; j = SPOTS; } else m++; while (j > 0 && dist[pick[j - 1]] > dist[i]) { pick[j] = pick[j - 1]; j--; } pick[j] = i; }
    const far = m > SPOTS ? dist[pick[SPOTS]] : 1e9; for (let i = 0; i < SPOTS; i++) { const v = minsterGlobals.uCutSpot.value[i]; if (i >= m) { v.w = 0; continue; } const s = spots[pick[i]]; v.set(s.x, s.y, s.z, s.power * Math.min(1, (far - dist[pick[i]]) / 6)); }
  }
  reset() { this.open = 0; this.lit = null; minsterGlobals.uOpen.value = 0; }
}
