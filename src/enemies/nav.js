// Where robots can stand, walk and see. One Nav per vehicle, everything in platform-local space.
//
// Shapes are plain numbers copied from the platform's colliders (boxes, upright cylinders, ramps): exact push-out, floor heights
// and line of sight without allocating. The grid has 0.5 m columns with several floors each (deck, crate tops, stairs, the
// catwalk, the galleries of a hall), linked to neighbours no more than a step higher or lower. A* runs on the grid; string pulling straightens the result.
// Fences are invisible walls along every unguarded edge, so nothing that moves through move() can leave the deck.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js'; import { BARGES } from '../world/layout.js';

export const CELL = 0.5;
const STEP = 0.46, /** The edge of a gallery at the head of its steps: they are steep, so somebody broad touches it well before they are level with it. */ LIP = 0.8, HEAD = 0.66, NEAR = 1.3;
/**
 * Body sizes the grid is prepared for. r: free radius beside low things (legs), R: beside things taller than 1.35 m (shoulders),
 * h: free height. hop: how high it can vault up or drop down, reach: how far it can leap.
 */
export const CLASSES = { small: { r: 0.34, R: 0.34, h: 0.66, hop: 1.42, reach: 5.2 }, human: { r: 0.34, R: 0.44, h: 1.92, hop: 1.36, reach: 2.3 }, heavy: { r: 0.55, R: 0.85, h: 2.5, hop: 0, reach: 0 } };
const CK = Object.keys(CLASSES);
/** The bailiff: fits through a doorway, does not vault, and takes an unbroken panel for a door that costs time. Only grids of the town have it (Nav.keys), so it is left out of loops over CLASSES. */
Object.defineProperty(CLASSES, 'ram', { value: { r: 0.42, R: 0.5, h: 2.3, hop: 0, reach: 0 }, enumerable: false });
/** What a cell inside an unbroken panel costs a bailiff on top, metres of walking. */
const DOOR = 3;
/** The hewer of the pit: as broad as the heavy ones, but the fall that shuts a road is part of its way; it cuts through (hewer.js). Only grids of districts with such roads have it. */
Object.defineProperty(CLASSES, 'cut', { value: { r: 0.55, R: 0.85, h: 2.1, hop: 0, reach: 0 }, enumerable: false });
/** The two of the Cut, on its grids only. The legger stands on a pound that is up as on a floor, and on the bed of one that is down, and gets from neither to the other or to a quay by itself. The diver walks on the bed whether there is water over it or not, and up the steps. */
Object.defineProperty(CLASSES, 'skate', { value: { r: 0.5, R: 0.62, h: 1.75, hop: 0, reach: 0 }, enumerable: false }); Object.defineProperty(CLASSES, 'sink', { value: { r: 0.42, R: 0.5, h: 2.35, hop: 0, reach: 0 }, enumerable: false });
/** Deeper than this nobody walks into water; so much of it carries a legger. */
const WADE = 0.5;
/** Widest belt that somebody who vaults gets over in one leap, metres from floor to floor. */
const OVER_BELT = 3;
const NO_FLOOR = new Set(['rail', 'gantry', 'load', 'pillar', 'stack', 'door', 'carriage', 'tank', 'girder', 'barrel', 'kiln', 'press', 'yardwall', 'roof', 'mast', 'towerleg', 'buffer', 'lever', 'relay', 'wagon', 'front', 'barricade', 'pylon', 'boiler', 'cord', 'panel', 'hallwall', 'window', 'ceiling', 'balustrade', 'cabinet', 'hoistframe', 'chair', 'drawer', 'wreck', 'ledger', 'rib', 'prop', 'fall', 'bulkhead', 'chock', 'shearer', 'lamprack', 'switchbox', 'lampbox', 'cagegate', 'pump', 'cell', 'ring', 'hull', 'canvas', 'rack', 'screen', 'coaming', 'valvebox', 'cowl', 'gate', 'bars', 'beam', 'bollard', 'paddlegear', 'blocks', 'leg', 'housedoor', 'pumpcase', 'barge', 'raft']);
/** Moving parts that nobody has to walk round when the grid is made: they travel, robots watch the clock (hazards.js). */
const CLOCKED = new Set(['press', 'stack']);
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], DC = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142];
const _o = new Vector3(), _d = new Vector3(), _n = new Vector3();

class Shape {
  constructor(c) { this.c = c; this.kind = c.kind; this.name = c.name; /** A piece of the boardroom floor: it moves, but it is ground like any other. */ this.bay = c.kind === 'bay'; /** The edge of a floor that steep steps lead up to. */ this.lip = c.kind === 'gallery' || c.kind === 'bench' || (c.kind === 'deck' && c.def.level > 0) || (c.kind === 'quay' && !/^step_|_sill$/.test(c.name)); this.dyn = (c.tags.includes('dynamic') && !this.bay) || c.kind === 'barrel'; this.fence = false; this.cyl = c.type === 'cyl'; this.run = c.def.run ?? null; this.r = this.cyl ? c.half.x : 0; this.on = true; /** A trough of molten slag or a pan of hot brine: nothing to bump into, but nobody walks through it. */ this.burn = c.kind === 'slag' || c.kind === 'pan'; /** A rolling wagon: it turns with its road, so its outline is an oriented box. */ this.wagon = c.kind === 'wagon'; /** A conveyor: it holds whoever lands on it, but nobody walks onto it. */ this.belt = c.kind === 'belt'; /** Salt that has come down and shuts a whole road. */ this.shut = c.kind === 'fall' && !!c.def.road; /** A registrar's ledger stands at any angle too. */ this.turned = this.wagon || c.kind === 'ledger'; /** The airship: a gas cell (a wall while it is in the way), the netting beside it (steps, while it is there), and the round of the hull, whose top falls away from the walk. */ this.cell = c.kind === 'cell'; this.net = c.kind === 'net'; this.skin = c.kind === 'canvas' ? Math.tan(2 * Math.asin(c.quat.z)) : null; this.ux = 0; this.uz = 1; this.hx = c.half.x; this.hz = c.half.z; this.sync(); }
  /** Does this trough burn a body whose feet are at y? */
  burns(y) { return this.burn && this.c.enabled && y > this.y0 - 0.35 && y < this.y1 + 0.15; }
  sync() { const c = this.c, a = c.aabb; this.on = c.enabled && (c.solid || this.kind === 'load'); this.solid = c.solid; this.x0 = a.min.x; this.x1 = a.max.x; this.y0 = a.min.y; this.y1 = a.max.y; this.z0 = a.min.z; this.z1 = a.max.z; this.cx = c.center.x; this.cz = c.center.z; if (this.turned && this.on) this._turn(); if (this.run) { this.x0 = c.center.x - c.half.x; this.x1 = c.center.x + c.half.x; this.z0 = Math.min(this.run[0], this.run[2]); this.z1 = Math.max(this.run[0], this.run[2]); if (this.pad) { this.z0 -= this.pad; this.z1 += this.pad; } } }
  /** Direction a wagon points in (its long side), from its collider. */
  _turn() { const q = this.c.quat; this.ux = 2 * (q.x * q.z + q.w * q.y); this.uz = 1 - 2 * (q.x * q.x + q.y * q.y); const l = Math.hypot(this.ux, this.uz) || 1; this.ux /= l; this.uz /= l; }
  /** Is the point inside the outline seen from above? */
  over(x, z) { if (this.turned) { const dx = x - this.cx, dz = z - this.cz; return Math.abs(dx * this.ux + dz * this.uz) <= this.hz && Math.abs(dx * this.uz - dz * this.ux) <= this.hx; } if (this.cyl) { const dx = x - this.cx, dz = z - this.cz; return dx * dx + dz * dz <= this.r * this.r; } return x >= this.x0 && x <= this.x1 && z >= this.z0 && z <= this.z1; }
  top(z) { const r = this.run; return r ? r[1] + (r[3] - r[1]) * clamp((z - r[0]) / (r[2] - r[0]), 0, 1) : this.y1; }
  /** Height of a slope that falls away sideways. */
  skinAt(x) { return this.c.center.y + (x - this.cx) * this.skin + 0.1; }
  bottom(z) { return this.run ? this.top(z) - 0.22 : this.y0; }
  /** Horizontal distance from a point to the outline; 0 inside. */
  dist(x, z) { if (this.cyl) return Math.max(0, Math.hypot(x - this.cx, z - this.cz) - this.r); if (this.turned) { const ax = x - this.cx, az = z - this.cz; return Math.hypot(Math.max(0, Math.abs(ax * this.ux + az * this.uz) - this.hz), Math.max(0, Math.abs(ax * this.uz - az * this.ux) - this.hx)); } const dx = Math.max(this.x0 - x, 0, x - this.x1), dz = Math.max(this.z0 - z, 0, z - this.z1); return Math.hypot(dx, dz); }
  /** Is this wagon about to run over a body at this point? Then it does not push it aside: it hits it. */
  runsOver(x, z) { const v = (this.vx ?? 0) * this.ux + (this.vz ?? 0) * this.uz; if (Math.abs(v) < 1) return false; const dx = x - this.cx, dz = z - this.cz; return (dx * this.ux + dz * this.uz) * Math.sign(v) > this.hz - 0.9 && Math.abs(dx * this.uz - dz * this.ux) < this.hx + 0.1; }
  /** Does it block a body whose feet are at y and which is h tall? Anything up to a step high is walked over. */
  blocks(y, h, z) { if (this.lip) return this.y1 > y + LIP && this.y0 < y + h; if (this.run) { const zz = clamp(z, this.z0, this.z1); return this.top(zz) > y + STEP && this.bottom(zz) < y + h; } return this.y1 > y + STEP && this.y0 < y + h; }
}
class Fence { constructor(x0, x1, z0, z1, y, k = 0.8) { this.kind = 'fence'; /** How much of a body's radius it keeps off. */ this.k = k; this.fence = true; this.on = true; this.solid = true; this.cyl = false; this.run = null; this.x0 = x0; this.x1 = x1; this.z0 = z0; this.z1 = z1; this.y = y; this.y0 = y - 0.2; this.y1 = y + 1.2; this.burn = false; } burns() { return false; } blocks(y) { return Math.abs(y - this.y) < 0.5; } }
/** Free radius a body needs beside a shape. */
const room = (s, c, y) => (s.fence ? c.r * s.k : s.y1 > y + 1.35 ? c.R : c.r);
/** The hull of a barge: it lies still in plan and square to the section, and goes up and down with its pound (cut.js says where). It is a wall and hides what is behind it; whoever stands on it is no business of the grid. */
class Raft { constructor(b, f) { const [w, , l] = b.size, turned = Math.abs(f.ry % 180) > 45, hx = (turned ? l : w) / 2, hz = (turned ? w : l) / 2; Object.assign(this, { id: b.id, pound: b.home.pound, kind: 'raft', name: b.id, c: { enabled: true, solid: true, surface: 'timber', def: {}, tags: [] }, dyn: true, raft: true, fence: false, cyl: false, run: null, skin: null, burn: false, on: true, solid: true, cx: f.x, cz: f.z, x0: f.x - hx, x1: f.x + hx, z0: f.z - hz, z1: f.z + hz, y0: 0, y1: 0, /** Has it come to rest? The grid waits for that. */ rest: false }); } sync() {} burns() { return false; } lay(level, rest) { this.y1 = level + 0.9; this.y0 = level - 0.3; this.rest = rest; } }
for (const k of ['over', 'top', 'bottom', 'dist', 'blocks']) Raft.prototype[k] = Shape.prototype[k];
Fence.prototype.dist = Shape.prototype.dist; Fence.prototype.over = () => false;

const NONE = [], inRect = ([a, b, c, d], x, z) => x > a && x < c && z > b && z < d, inBox = (b, x, z, m) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m;
/** A rolling stack: the box it stands in at rest (r*), which nobody can walk through, and the aisle beside it. */
function stackOf(s) { const d = s.c.def, [x, , z] = d.c, hx = d.s[0] / 2, hz = d.s[2] / 2, a = x + d.dir * hx, b = a + d.dir * d.stroke; return { s, name: s.name, y0: s.y0, y1: s.y1, rx0: x - hx, rx1: x + hx, rz0: z - hz, rz1: z + hz, x0: Math.min(a, b), x1: Math.max(a, b), z0: z - hz, z1: z + hz }; }

/** Reusable polyline. hop[i] is 1 if point i is reached by a leap from point i-1. */
export class Path { constructor(cap = 96) { this.p = new Float32Array(cap * 3); this.hop = new Uint8Array(cap); this.n = 0; this.i = 0; this.cap = cap; } clear() { this.n = this.i = 0; } push(x, y, z, hop = 0) { if (this.n < this.cap) { this.hop[this.n] = hop; const k = this.n++ * 3; this.p[k] = x; this.p[k + 1] = y; this.p[k + 2] = z; } } get done() { return this.i >= this.n; } length() { let s = 0; for (let k = 3; k < this.n * 3; k += 3) s += Math.hypot(this.p[k] - this.p[k - 3], this.p[k + 2] - this.p[k - 1]); return s; } }

export class Nav {
  constructor(P) {
    this.P = P; /** Body sizes this grid is made for. */ this.keys = P.colliders.some((c) => c.kind === 'panel') || P.def?.train >= 4 || P.vehicle?.def.train >= 4 ? [...CK, 'ram'] : CK; /** Part five: a hall with galleries. */ this.tower = !!P.def?.hoists; /** Part six: a district of the pit. */ this.pit = (P.def?.train ?? P.vehicle?.def.train) === 6; /** Part seven: a section of the airship. */ this.ship = (P.def?.train ?? P.vehicle?.def.train) === 7; /** Several levels: robots come out of holes and look for the player on every level. */ this.indoor = this.tower || this.pit || this.ship || (P.def?.train ?? P.vehicle?.def.train) === 8; /** Those who fly stay in here, under the roof. */ this.roofed = this.tower || this.pit || (this.ship && P.colliders.some((c) => c.name === 'roof' && c.kind === 'hull')); if (this.roofed && this.ship) this.roofY = P.collider('roof').aabb.min.y; /** Part eight: a section of the Cut. */ this.cut = (P.def?.train ?? P.vehicle?.def.train) === 8; if (this.cut) { this.keys = [...this.keys, 'skate', 'sink']; if (P.def.roofed) { this.roofed = true; this.roofY = P.collider('roof').aabb.min.y; } /** Its pounds as the grid knows them; cut.js keeps them up to date. wet: nobody walks in there now; high: a legger walks on it. */ this.ponds = P.def.pounds.map((d) => ({ id: d.id, def: d, level: d[d.rest], wet: d.rest === 'high', high: d.rest === 'high', nodes: [], outs: {}, src: null, rects: [d.box, d.channel, d.culvert].filter(Boolean) })); /** Set while a legger moves: then water is a floor. */ this.skating = false; } if (this.pit && P.colliders.some((c) => c.kind === 'fall' && c.def.road)) this.keys = [...this.keys, 'cut']; /** Floors kept per column: every gallery, the floor, and one for the steps or whatever stands under them. */ this.lv = this.tower ? 2 + Math.max(...P.colliders.map((c) => c.def.level ?? 0)) : this.cut ? 5 : 4; const [W, , L] = P.size; this.W = W; this.L = L; this.nx = Math.ceil(W / CELL - 1e-6); this.nz = Math.ceil(L / CELL - 1e-6); this.x0 = (-this.nx * CELL) / 2; this.z0 = (-this.nz * CELL) / 2;
    this.version = 0; /** Changes only when solid scenery does, not for doors or barrels. */ this.built = 0; this.shapes = []; this.dyn = []; this.grid = false; /** A grid in the making: the copy and its unfinished work. */ this.next = null; this.job = null; /** Bays that the grid has yet to follow: see settle(). */ this.moved = []; this.at_ = -1; this.join = -1; this._shapes();
  }
  _shapes() { this.shapes = this.P.colliders.map((c) => new Shape(c)); /** Barges. */ this.rafts = this.cut ? BARGES.filter((b) => b.home.platform === this.P.id).map((b) => new Raft(b, this.P.def.pounds.find((d) => d.id === b.home.pound).floats.find((f) => f.id === b.id))) : NONE; if (this.cut) { for (const s of this.shapes) if (s.run) { s.pad = 0.12; s.sync(); } /* the steps end a hand's breadth short of the stone: nobody trips over that */ for (const r of this.rafts) { const q = this.ponds.find((o) => o.id === r.pound); r.lay(q.level, q.high || !q.wet); this.shapes.push(r); } } this.dyn = this.shapes.filter((s) => s.dyn); this.stat = this.shapes.filter((s) => !s.dyn); /** Drop hammers and slag troughs of this vehicle. */ this.presses = this.dyn.filter((s) => s.kind === 'press'); this.slag = this.stat.filter((s) => s.burn); /** Strips of live rail, and the wagons of the yard. */ this.rails = this.stat.filter((s) => s.kind === 'live'); this.wagons = this.dyn.filter((s) => s.wagon); /** Doors and shopfronts a bailiff goes through. */ this.panels = this.dyn.filter((s) => s.kind === 'panel'); /** On the airship: the door in the hull, with a landing right behind it. */ this.doors = this.P.def.train === 7 ? this.dyn.filter((s) => s.kind === 'door') : this.cut ? this.dyn.filter((s) => s.kind === 'door' || s.kind === 'gate' || s.kind === 'housedoor') : []; /** Conveyors, and the rubber curtains of the air doors they run through. */ this.belts = this.stat.filter((s) => s.belt); this.flaps = this.stat.filter((s) => s.kind === 'flaps'); /** Gas cells, and netting that is only there to be walked on while its cell is slack. */ this.cells = this.dyn.filter((s) => s.cell); this.nets = this.dyn.filter((s) => s.net); this.roofs_ = this.stat.filter((s) => s.kind === 'roof' || s.kind === 'ceiling'); /** The floor of the boardroom, piece by piece. */ this.bays = this.stat.filter((s) => s.bay); /** Rolling stacks: where they stand at rest, and the aisle that each one shuts. */ this.stacks = this.dyn.filter((s) => s.kind === 'stack').map((s) => stackOf(s)); /** Landings under the hoists. */ this.pits = this.P.def?.hoists ? this.P.colliders.filter((c) => c.kind === 'pit').map((c) => ({ x0: c.aabb.min.x, x1: c.aabb.max.x, z0: c.aabb.min.z, z1: c.aabb.max.z, y: c.aabb.min.y, endless: this.P.def.hoists.find((h) => h.id === c.def.hoist)?.kind === 'paternoster' })) : NONE; this.count = this.P.colliders.length; }

  // ── building
  build() { for (const _ of this._steps()); return this; }
  /** Redo the grid a little at a time, on a copy; this one stays in use until work() has finished the new one. */
  redo() { this.next = new Nav(this.P); this.job = this.next._steps(); }
  /** Do n portions of the grid that is being made (all of them by default). True if it has just been put in place. */
  work(n = Infinity) {
    while (this.job && n-- > 0) if (this.job.next().done) {
      const { next, dyn, version, built } = this; next.refresh(); for (const s of next.dyn) { const o = dyn.find((q) => q.c === s.c); s.vx = o?.vx ?? 0; s.vz = o?.vz ?? 0; }
      Object.assign(this, next); this.version = version + 1; this.built = built + 1; return true;
    } return false;
  }
  /** The whole grid in about two hundred portions, each a small part of a millisecond. A full one is far too long for one frame. */
  *_steps() {
    const { nx, nz, lv: LV } = this, N = nx * nz * LV; /** Floors that did not fit in: must stay 0. */ this.lost = 0; this.N = N; this.y = new Float32Array(N).fill(NaN); this.head = new Float32Array(N); this.link = new Int32Array(N * 8).fill(-1); this.cost = new Float32Array(N).fill(1); this.pass = {}; this.tight = {}; this.comp = {}; /** Cells in each connected area, by class and area. */ this.area = {};
    for (const k of this.keys) { this.pass[k] = new Uint8Array(N); this.tight[k] = new Uint8Array(N); this.comp[k] = new Int16Array(N); } if (this.cut) { /** What a body fits on if there were no water; the pound a cell lies in (number + 1); is it the surface of one? */ this.dry = {}; for (const k of this.keys) this.dry[k] = new Uint8Array(N); this.pond = new Uint8Array(N); this.sheet = new Uint8Array(N); for (const q of this.ponds) { q.nodes = []; q.outs = {}; } this._anywhere = new Int16Array(N); }
    this._g = new Float32Array(N); this._f = new Float32Array(N); this._from = new Int32Array(N); this._seen = new Int32Array(N); this._shut = new Int32Array(N); this._run = 0; this._heap = new Int32Array(N); this._hn = 0; this._crowd = new Float32Array(N); this._crowdAt = new Int32Array(N); this._crowdRun = 1; this._q = new Int32Array(N); yield;
    this.near = Array.from({ length: nx * nz }, () => []); for (const s of this.stat) this._raster(s); for (const s of this.nets) this._raster(s); yield;
    // Parts that travel back and forth claim the whole strip they sweep.
    const mk = (n) => this.P.markers.get(n)?.pos; this.sweeps = []; for (const s of this.dyn) { const [a, b] = s.kind === 'gantry' || s.kind === 'load' ? [mk('gantry_min'), mk('gantry_max')] : s.kind === 'carriage' ? [mk('battery_min'), mk('battery_max')] : []; if (a && b) { const hz = (s.z1 - s.z0) / 2; this.sweeps.push({ shape: s, kind: s.kind, x0: s.x0, x1: s.x1, z0: Math.min(a.z, b.z) - hz, z1: Math.max(a.z, b.z) + hz, y0: s.y0, y1: s.y1 }); } }
    for (let z = 0; z < nz; z += 6) { this._floors(z, Math.min(z + 6, nz)); yield; } yield* this._fences(); for (let z = 0; z < nz; z += 24) { this._links(z, Math.min(z + 24, nz)); yield; } for (let n = 0; n < N; n += 2048) { this._costs(n, Math.min(n + 2048, N)); yield; }
    this.hops = {}; for (const k of this.keys) { for (let z = 0; z < nz; z += 4) { this._classify(k, 0, nx - 1, z, Math.min(z + 4, nz) - 1); yield; } this.hops[k] = new Map(); if (CLASSES[k].reach) for (let n = 0; n < N; n += 1024) { this._hops(k, n, Math.min(n + 1024, N)); yield; } }
    for (const k of this.keys) { this._component(k); yield; } this._sig(); if (this.cut) { this.ponds.forEach((q, i) => { for (let n = 0; n < N; n++) if (this.pond[n] === i + 1) q.nodes.push(n); }); } this.grid = true; this.version++; this.built++;
  }
  _raster(s) { const a = Math.max(0, Math.floor((s.x0 - NEAR - this.x0) / CELL)), b = Math.min(this.nx - 1, Math.floor((s.x1 + NEAR - this.x0) / CELL)), c = Math.max(0, Math.floor((s.z0 - NEAR - this.z0) / CELL)), d = Math.min(this.nz - 1, Math.floor((s.z1 + NEAR - this.z0) / CELL)); for (let iz = c; iz <= d; iz++) for (let ix = a; ix <= b; ix++) this.near[ix + iz * this.nx].push(s); }
  cx(ix) { return this.x0 + (ix + 0.5) * CELL; } cz(iz) { return this.z0 + (iz + 0.5) * CELL; }
  _floors(z0, z1, x0 = 0, x1 = this.nx) {
    const LV = this.lv, tops = []; for (let iz = z0; iz < z1; iz++) for (let ix = x0; ix < x1; ix++) {
      const x = this.cx(ix), z = this.cz(iz), cell = ix + iz * this.nx, list = this.near[cell]; tops.length = 0;
      for (const s of list) if ((s.net || (s.on && s.solid && !NO_FLOOR.has(s.kind))) && s.over(x, z)) tops.push(s.top(z)); let sheet = NaN, pn = 0; if (this.cut) for (let i = 0; i < this.ponds.length; i++) { const d = this.ponds[i].def; if (inRect(d.box, x, z) || (d.channel && inRect(d.channel, x, z))) { tops.push((sheet = d.high)); pn = i + 1; } else if (d.culvert && inRect(d.culvert, x, z)) pn = i + 1; } tops.sort((a, b) => a - b); let k = 0, last = -99;
      for (const t of tops) { if (t - last < 0.06) continue; let buried = false, head = 50; for (const s of list) { if (!(s.on || s.net) || !s.solid || !s.over(x, z)) continue; const b = s.bottom(z), u = s.top(z); if (b < t + 0.05 && u > t + 0.02) { buried = true; break; } if (b >= t + 0.05) head = Math.min(head, b - t); } if (buried || head < HEAD) continue; if (k >= LV) { this.lost++; continue; } const n = cell * LV + k++; this.y[n] = t; this.head[n] = head; last = t; if (pn) { const d = this.ponds[pn - 1].def; if (t === sheet) { this.sheet[n] = 1; this.pond[n] = pn; } else if (t < d.high - WADE && t > d.bed - 0.3) this.pond[n] = pn; } }
    }
  }
  /** Floor of a column within a step of height y, or -1. */
  _floorNear(ix, iz, y, lim, sheet = this.skating) { if (ix < 0 || iz < 0 || ix >= this.nx || iz >= this.nz) return -1; const LV = this.lv, b = (ix + iz * this.nx) * LV; let best = -1, bd = lim; for (let k = 0; k < LV; k++) { const f = this.y[b + k]; if (f !== f) break; const d = Math.abs(f - y); if (d <= bd && (sheet || !this.sheet?.[b + k])) { bd = d; best = b + k; } } return best; }
  *_fences() {
    // A drop: the neighbouring column has nothing at this height or above. Neighbouring pieces are merged into long ones.
    const LV = this.lv, drop = (ix, iz, y) => { if (ix < 0 || iz < 0 || ix >= this.nx || iz >= this.nz) return true; const b = (ix + iz * this.nx) * LV; for (let k = 0; k < LV; k++) { const f = this.y[b + k]; if (f !== f) break; if (f >= y - STEP - 0.04 && !this.sheet?.[b + k]) return false; } return true; }; const out = [], near = this.cut ? 0.7 : 0.8; // a plank walk along a gate is only a metre wide
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const along = dx ? this.nz : this.nx, across = dx ? this.nx : this.nz; for (let j = 0; j < across; j++) { const open = []; for (let i = 0; i <= along; i++) { const here = []; if (i < along) { const ix = dx ? j : i, iz = dx ? i : j, b = (ix + iz * this.nx) * LV; for (let k = 0; k < LV; k++) { const f = this.y[b + k]; if (f !== f) break; if (!this.sheet?.[b + k] && drop(ix + dx, iz + dz, f)) here.push(f); } } for (const y of here) { const o = open.find((o) => o.live && Math.abs(o.y - y) < 0.12 && o.i1 === i - 1); if (o) o.i1 = i; else open.push({ y, i0: i, i1: i, live: true }); } for (const o of open) if (o.live && o.i1 < i) { o.live = false; const at = (dx || dz) > 0 ? j + 1 : j; if (dx) { const x = this.x0 + at * CELL; out.push(new Fence(x - 0.01, x + 0.01, this.z0 + o.i0 * CELL, this.z0 + (o.i1 + 1) * CELL, o.y, near)); } else { const z = this.z0 + at * CELL; out.push(new Fence(this.x0 + o.i0 * CELL, this.x0 + (o.i1 + 1) * CELL, z - 0.01, z + 0.01, o.y, near)); } } } if (j % 16 === 15) yield; } }
    this.fences = out; for (const f of out) this._raster(f); yield;
  }
  _links(z0, z1, x0 = 0, x1 = this.nx) { const LV = this.lv; for (let iz = z0; iz < z1; iz++) for (let ix = x0; ix < x1; ix++) for (let k = 0; k < LV; k++) { const n = (ix + iz * this.nx) * LV + k, y = this.y[n]; if (y !== y) break; const on = !!this.sheet?.[n]; for (let d = 0; d < 8; d++) { const m = this._floorNear(ix + DX[d], iz + DZ[d], y, STEP, on); this.link[n * 8 + d] = on && m >= 0 && !this.sheet[m] ? -1 : m; } } }
  _costs(n0, n1) { const P = this.P, LV = this.lv; for (let n = n0; n < n1; n++) { if (this.y[n] !== this.y[n]) continue; const c = (n / LV) | 0, x = this.cx(c % this.nx), z = this.cz((c / this.nx) | 0); let k = 1; for (const s of this.sweeps) if (x > s.x0 - 0.5 && x < s.x1 + 0.5 && z > s.z0 && z < s.z1) k += s.kind === 'carriage' ? 5 : s.kind === 'load' ? 1.2 : 0; for (const m of P.markers.values()) if (m.type === 'vent' && Math.abs(m.pos.y - this.y[n]) < 1 && Math.hypot(m.pos.x - x, m.pos.z - z) < 1.3) k += 2.5; /* walk through under a hammer if that is the way, but do not stop there; keep off the crane rails */ for (const s of this.presses) if (this.y[n] < s.y0 && s.dist(x, z) < 0.6) k += 6; for (const s of this.rails) if (Math.abs(this.y[n] - s.y0) < 0.4 && s.dist(x, z) < 0.3) k += 2.6; /* live rail: cross it, do not wait on it */ for (const s of this.near[c]) if ((s.kind === 'track' || s.kind === 'parapet') && s.over(x, z)) k += 3; for (const s of this.panels) if (s.on && s.blocks(this.y[n], 2, z) && s.dist(x, z) < 0.5) k += DOOR; for (const s of this.stacks) if (inBox(s, x, z, 0.3)) k += 4; /* an aisle that shuts: through it, never stop in it */ for (const q of this.pits) if (Math.abs(this.y[n] - q.y) < 0.5 && inBox(q, x, z, 0.2)) k += 1.4; this.cost[n] = k; } }
  /** Which nodes a body class fits on. */
  _classify(key, ax, bx, az, bz) {
    const LV = this.lv, cl = CLASSES[key], { h } = cl, pass = this.pass[key], tight = this.tight[key], X0 = this.cx(ax) - NEAR, X1 = this.cx(bx) + NEAR, Z0 = this.cz(az) - NEAR, Z1 = this.cz(bz) + NEAR, moving = this.dyn.filter((s) => s.on && s.solid && !CLOCKED.has(s.kind) && !s.wagon && ((s.x1 > X0 && s.x0 < X1 && s.z1 > Z0 && s.z0 < Z1) || this.sweeps.some((w) => w.shape === s))); for (let iz = az; iz <= bz; iz++) for (let ix = ax; ix <= bx; ix++) { const cell = ix + iz * this.nx, x = this.cx(ix), z = this.cz(iz), list = this.near[cell]; for (let k = 0; k < LV; k++) {
      const n = cell * LV + k, y = this.y[n]; if (y !== y) { pass[n] = 0; continue; } let d = this.head[n] < h ? -1 : 9; for (const s of this.belts) if (Math.abs(y - s.y1) < 0.05 && s.over(x, z)) d = -1; /* nobody walks on a belt */ for (const s of this.nets) if (!s.on && s.over(x, z) && Math.abs(y - s.top(z)) < 0.03) d = -1; /* nor on netting that is rolled up behind a full cell */ if (d > 0) { for (const s of list) { if (s.burn) { if (s.burns(y)) { d = Math.min(d, s.dist(x, z) - cl.r); if (d < 0) break; } continue; } if (!s.on || !s.solid || !s.blocks(y, h, z)) continue; const q = s.dist(x, z) - room(s, cl, y); if (q < d) { d = q; if (d < 0) break; } } if (d >= 0) for (const s of moving) { if ((key === 'ram' && s.kind === 'panel') || (key === 'cut' && s.shut)) continue; const w = this.sweeps.find((w) => w.shape === s); if (w) { if (w.kind === 'gantry' && s.y0 < y + h && s.y1 > y + STEP) { const q = Math.hypot(Math.max(w.x0 - x, 0, x - w.x1), Math.max(w.z0 - z, 0, z - w.z1)) - cl.r; if (q < d) d = q; } } else if (s.blocks(y, h, z)) { const q = s.dist(x, z) - room(s, cl, y); if (q < d) d = q; } } if (d >= 0) for (const s of this.stacks) if (y < s.y1 - STEP && y > s.y0 - h) { const q = Math.hypot(Math.max(s.rx0 - x, 0, x - s.rx1), Math.max(s.rz0 - z, 0, z - s.rz1)) - cl.R; if (q < d) d = q; } }
      if (d >= 0) for (const q of this.pits) if (q.endless && Math.abs(y - q.y) < 0.5 && inBox(q, x, z, cl.r)) d = -1; /* its cars never stop */
      if (this.cut) { this.dry[key][n] = d >= 0 ? 1 : 0; pass[n] = d >= 0 && this._stands(key, n) ? 1 : 0; } else pass[n] = d >= 0 ? 1 : 0; tight[n] = d < 0.25 ? 1 : 0; } }
  }
  /** The Cut: does the water, as it is now, let this body size stand in this cell? */
  _stands(key, n) { const i = this.pond[n]; if (!i) return true; const q = this.ponds[i - 1]; if (this.sheet[n]) return key === 'skate' && q.high; return key === 'sink' || (!q.wet && (key !== 'skate' || (this.y[n] < q.def.bed + 0.1 && this.y[n] + this.head[n] > q.def.high + 1.7))); } // not into a culvert or under a hull, where there would be no surface to come up on
  /** A pound has gone up or down (or is about to): its cells change at once, the connected areas follow one body size a tick. */
  flood(q, wet, high) { if (q.wet === wet && q.high === high) return; q.wet = wet; q.high = high; for (const k of this.keys) { const pass = this.pass[k], dry = this.dry[k]; if (k !== 'sink') for (const n of q.nodes) pass[n] = dry[n] && this._stands(k, n) ? 1 : 0; } this.join = 0; }
  /** Dry cells next to the bed or the steps of a pound: the ways out of it for a body size. */
  outs(q, key) { let L = q.outs[key]; if (L) return L; const dry = this.dry[key], i = this.ponds.indexOf(q) + 1, set = new Set(); for (const n of q.nodes) if (dry[n] && !this.sheet[n]) for (let d = 0; d < 4; d++) { const m = this.link[n * 8 + d]; if (m >= 0 && dry[m] && this.pond[m] !== i && !this.sheet[m]) set.add(m); } return (q.outs[key] = [...set]); }
  /** path() for somebody who is running from the water: over what is still dry a moment longer. */
  bolt(key, ax, ay, az, bx, by, bz, out) { const P = this.pass[key], C = this.comp[key]; this.pass[key] = this.dry[key]; this.comp[key] = this._anywhere; const ok = this.path(key, ax, ay, az, bx, by, bz, out, { slack: 1 }); this.pass[key] = P; this.comp[key] = C; return ok; }
  /** The pound a point of the section lies over or in, or null. */
  pondAt(x, z) { if (this.cut) for (const q of this.ponds) for (const r of q.rects) if (inRect(r, x, z)) return q; return null; }
  /** Metres of water over a point, 0 when it is dry. */
  depthAt(x, y, z) { const q = this.pondAt(x, z); return q && y > q.def.bed - 0.6 ? Math.max(0, q.level - y) : 0; }
  /** Is there air over the water here? */
  _open(x, z) { if (!this.sheet) return true; const b = (Math.floor((x - this.x0) / CELL) + Math.floor((z - this.z0) / CELL) * this.nx) * this.lv; for (let k = 0; k < this.lv; k++) if (this.sheet[b + k]) return true; return false; }
  /** The surface a legger stands on, or NaN where there is too little water. */
  sheetAt(x, z) { const q = this.pondAt(x, z); return q && this._open(x, z) && q.level - q.def.bed >= WADE ? q.level : NaN; }
  /** Leaps over covers, onto crates, across gaps, in and out of the trench. hops[key]: node -> flat list of [target, apex height, ...]. */
  _hops(key, n0, n1) {
    const LV = this.lv, { hop, reach, h } = CLASSES[key], pass = this.dry?.[key] ?? this.pass[key], out = this.hops[key], K = Math.floor(reach / CELL), far_ = reach && this.belts.length ? Math.max(K, OVER_BELT / CELL) : K;
    for (let a = n0; a < n1; a++) { if (!pass[a] || this.sheet?.[a]) continue; const c = (a / LV) | 0, ix = c % this.nx, iz = (c / this.nx) | 0, ya = this.y[a], x = this.cx(ix), z = this.cz(iz); let list = null; for (let d = 0; d < 4; d++) {
      const m = this.link[a * 8 + d]; if (m >= 0 && pass[m]) continue; let top = ya, belt = false; for (let k = 1; k <= (belt ? far_ : K); k++) {
        const jx = ix + DX[d] * k, jz = iz + DZ[d] * k; if (jx < 0 || jz < 0 || jx >= this.nx || jz >= this.nz) break; const b = (jx + jz * this.nx) * LV; let hit = -1; for (let q = 0; q < LV; q++) { const f = this.y[b + q]; if (f !== f) break; if (Math.abs(f - ya) <= hop && pass[b + q] && !this.sheet?.[b + q]) hit = b + q; } if (hit >= 0 && k > 1) { const yb = this.y[hit], apex = Math.max(top, ya, yb), far = k * CELL; if (apex - ya <= hop && (far <= 2.3 || top <= ya + 0.1 || (belt && far <= OVER_BELT)) && this._airfree(x, ya, z, this.cx(jx), yb, this.cz(jz), apex, h)) (list ??= []).push(hit, apex); break; }
        for (const s of this.near[jx + jz * this.nx]) if (s.on && s.solid && !s.fence && s.kind !== 'load' && s.over(this.cx(jx), this.cz(jz)) && s.bottom(this.cz(jz)) < ya + h) { top = Math.max(top, s.top(this.cz(jz))); belt ||= s.belt; } for (const s of this.panels) if (s.over(this.cx(jx), this.cz(jz)) && s.y0 < ya + h) top = Math.max(top, s.y1); /* whole or not: broken, it is walked through */ if (top - ya > hop) break; } } if (list) out.set(a, list); }
  }
  /** Is there head room along the arc, and nothing (rails, posts, walls) sticking up into it? */
  _airfree(ax, ay, az, bx, by, bz, apex, h) { const n = Math.max(3, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12)); for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n, l = this._near(x, z); for (const s of this.panels) if (s.dist(x, z) < 0.18 && s.y0 < ay + h && s.y1 > ay) return false; for (const s of this.flaps) if (s.dist(x, z) < 0.35 && s.y0 < ay + h && s.y1 > ay) return false; /* an air door: only the belt goes through */ for (const s of this.doors) if (s.dist(x, z) < 0.18 && s.y0 < ay + h && s.y1 > ay) return false; for (const s of this.cells) if (s.dist(x, z) < 0.18) return false; /* full or slack: nobody leaps through where one stands */ if (l) for (const s of l) if (s.on && s.solid && !s.fence && s.dist(x, z) < 0.18 && s.top(z) > apex + 0.03 && s.bottom(z) < apex + h) return false; } return true; }
  _component(key) { const pass = this.pass[key], comp = this.comp[key], q = this._q, hops = this.hops[key]; const size = (this.area[key] = [0]); comp.fill(0); let id = 0; for (let s = 0; s < this.N; s++) { if (!pass[s] || comp[s]) continue; id++; let a = 0, b = 0; q[b++] = s; comp[s] = id; while (a < b) { const n = q[a++]; for (let d = 0; d < 4; d++) { const m = this.link[n * 8 + d]; if (m >= 0 && pass[m] && !comp[m]) { comp[m] = id; q[b++] = m; } } const hl = hops.get(n); if (hl) for (let i = 0; i < hl.length; i += 2) { const m = hl[i]; if (pass[m] && !comp[m]) { comp[m] = id; q[b++] = m; } } } size[id] = b; } }
  _sig() { for (const s of this.shapes) { s.sOn = s.on; s.sx = s.x0; s.sy = s.y0; s.sz = s.z0; s.st = s.y1; } }
  /** Copy moving colliders; cheap, call every tick. */
  refresh(dt = 0) { for (const s of this.bays) s.sync(); for (const s of this.dyn) { const x = s.cx, z = s.cz; s.sync(); if (dt > 1e-5) { s.vx = (s.cx - x) / dt; s.vz = (s.cz - z) / dt; } } }
  /** Has solid scenery come, gone or been switched since the shapes were read? */
  _stale() { if (this.P.colliders.length !== this.count) return true; for (const s of this.stat) if (s.on !== (s.c.enabled && s.c.solid)) return true; return false; }
  /**
   * Notice moved doors and barrels, and new or switched scenery. Call a few times per second. Moved parts change the grid on the spot.
   * New scenery is solid for collisions and sight at once, and the grid follows as soon as work() has redone it. True if the grid changed.
   */
  sync() {
    if (this.next?._stale()) this.redo(); if (!this.grid) return false;
    if (this._stale()) {
      const C = this.P.colliders; let solid = C.length < this.count; if (solid) this._shapes(); else for (const s of this.stat) { const was = s.on; s.sync(); if (s.on !== was) solid = true; }
      for (let i = this.count; i < C.length; i++) { const s = new Shape(C[i]); this.shapes.push(s); if (s.dyn) { this.dyn.push(s); s.sOn = !s.on; s.sx = s.x0; s.sy = s.y0; s.sz = s.z0; } else { this.stat.push(s); this._raster(s); solid = true; } } this.count = C.length; if (solid) this.redo();
    }
    let hit = false; for (const s of this.dyn) { if (this.sweeps.some((w) => w.shape === s) || CLOCKED.has(s.kind) || s.wagon || (s.raft && !s.rest) || (s.cell && s.cyl) /* a drum is in the way whether it is full or a heap */ || (!s.on && !s.sOn)) continue; if (s.cell ? !this._cellMoved(s) : s.on === s.sOn && Math.abs(s.x0 - s.sx) + Math.abs(s.y0 - s.sy) + Math.abs(s.z0 - s.sz) < 0.3) continue; hit = true; if (s.sOn) this._again(s.sx, s.sx + s.x1 - s.x0, s.sz, s.sz + s.z1 - s.z0, s); if (s.on) this._again(s.x0, s.x1, s.z0, s.z1, s); s.sOn = s.on; s.sx = s.x0; s.sy = s.y0; s.sz = s.z0; s.st = s.y1; } for (const s of this.bays) { const moving = s.y0 !== s.was; s.was = s.y0; const d = Math.abs(s.y0 - s.sy); if (d < 0.03 || (moving && d < 0.5)) continue; s.sy = s.y0; if (this.moved.indexOf(s) < 1) this.moved.push(s); /* the first one may be half done */ } if (hit && (this.ship || this.cut)) { for (const q of this.ponds ?? NONE) q.outs = {}; this.join = 0; return false; } /* one body size a tick, see settle() */ if (hit) { for (const k of this.keys) this._component(k); this.version++; } return hit;
  }
  /** A cell sags in under a second and fills in two and a half: the grid follows when it starts to come back and when it has come to rest, not all the way. */
  _cellMoved(s) { const d = Math.abs(s.y0 - s.sy) + Math.abs(s.y1 - s.st), rest = s.y0 === s.w0 && s.y1 === s.w1; s.w0 = s.y0; s.w1 = s.y1; return d > 0.02 && (rest || (d > 0.35 && !s.away)) ? ((s.away = !rest), true) : false; }
  /**
   * Bays of the floor that have risen or sunk: their nodes go with them, and what can be reached from round about is worked out again. One small portion a tick (floors, then each body size, and at the end
   * the connected areas), since the boss moves several at once. Bodies do not wait for it: floor() always asks the bay itself.
   */
  settle() {
    const Q = this.moved, K = this.keys; if (Q.length) { const s = Q[0]; if (this.at_ < 0) this._level(s); else this._around(s, K[this.at_]); if (++this.at_ < K.length) return; Q.shift(); this.at_ = -1; if (!Q.length) this.join = 0; } else if (this.join >= 0) { this._component(K[this.join]); if (++this.join >= K.length) { this.join = -1; this.version++; } }
  }
  _box(s) { const at = (v, o, n) => clamp(Math.floor((v - o) / CELL), 0, n - 1); return [at(s.x0 + 0.01, this.x0, this.nx), at(s.x1 - 0.01, this.x0, this.nx), at(s.z0 + 0.01, this.z0, this.nz), at(s.z1 - 0.01, this.z0, this.nz)]; }
  _level(s) {
    const { nx, lv } = this, [a, b, c, d] = this._box(s); for (let z = c; z <= d; z++) this.y.fill(NaN, (a + z * nx) * lv, (b + 1 + z * nx) * lv); this._floors(c, d + 1, a, b + 1); this._links(Math.max(0, c - 1), Math.min(this.nz, d + 2), Math.max(0, a - 1), Math.min(nx, b + 2));
  }
  _around(s, k) {
    const { nx, lv } = this, [a, b, c, d] = this._box(s), m = 3; this._classify(k, Math.max(0, a - m), Math.min(nx - 1, b + m), Math.max(0, c - m), Math.min(this.nz - 1, d + m)); if (!CLASSES[k].reach) return;
    const w = Math.ceil(CLASSES[k].reach / CELL) + 1, e = Math.max(0, a - w), f = Math.min(nx - 1, b + w); for (let z = Math.max(0, c - w), h = Math.min(this.nz - 1, d + w); z <= h; z++) { const n0 = (e + z * nx) * lv, n1 = (f + 1 + z * nx) * lv; for (let n = n0; n < n1; n++) this.hops[k].delete(n); this._hops(k, n0, n1); }
  }
  /** The cell whose place a body at this point would be in, `m` metres clear of it, or null. */
  cellAt(x, z, y, m = 0) { for (const s of this.cells) if (s.dist(x, z) < m + 1e-6 && y > s.c.def.c[1] - (s.c.def.s?.[1] ?? s.c.def.h) / 2 - 1 && y < s.c.def.c[1] + (s.c.def.s?.[1] ?? s.c.def.h) / 2) return s; return null; }
  /** Underside of the roof over a point, looking up from y; 99 if it is open. */
  roofOver(x, z, y) { let best = 99; for (const s of this.roofs_) if (s.on && s.y0 > y && s.y0 < best && s.over(x, z)) best = s.y0; return best; }
  /** The bay of the floor under a point, or null. */
  bayAt(x, z) { for (const s of this.bays) if (s.over(x, z)) return s; return null; }
  /** Something that moves was or is here: which cells can be stood on now? */
  _again(x0, x1, z0, z1, s) {
    const m = 1.3, nx = this.nx, ax = clamp(Math.floor((x0 - m - this.x0) / CELL), 0, nx - 1), bx = clamp(Math.floor((x1 + m - this.x0) / CELL), 0, nx - 1), az = clamp(Math.floor((z0 - m - this.z0) / CELL), 0, this.nz - 1), bz = clamp(Math.floor((z1 + m - this.z0) / CELL), 0, this.nz - 1);
    for (const k of this.keys) this._classify(k, ax, bx, az, bz); if (s.kind === 'panel') for (let z = az; z <= bz; z++) this._costs((ax + z * nx) * this.lv, (bx + 1 + z * nx) * this.lv);
  }

  // ── queries
  /** The trough of slag a point is in, or null. */
  slagAt(x, y, z) { for (const s of this.slag) if (s.burns(y) && s.over(x, z)) return s; return null; }
  node(x, y, z, lim = 0.7) { return this._floorNear(Math.floor((x - this.x0) / CELL), Math.floor((z - this.z0) / CELL), y, lim); }
  nodePos(n, out) { const c = (n / this.lv) | 0; return out.set(this.cx(c % this.nx), this.y[n], this.cz((c / this.nx) | 0)); }
  _near(x, z) { const ix = Math.floor((x - this.x0) / CELL), iz = Math.floor((z - this.z0) / CELL); return ix < 0 || iz < 0 || ix >= this.nx || iz >= this.nz ? null : this.near[ix + iz * this.nx]; }
  /** Exact floor height under a point, looking at surfaces between y-down and y+up. NaN if there is none. */
  floor(x, z, y, up = STEP + 0.04, down = 0.6) { const l = this._near(x, z); let best = NaN; if (l) for (const s of l) { if (s.fence || !s.on || !s.solid || NO_FLOOR.has(s.kind) || !s.over(x, z)) continue; const t = s.top(z); if (t <= y + up && t >= y - down && !(best >= t)) best = t; } if (this.skating) { const w = this.sheetAt(x, z); if (w <= y + up && w >= y - down && !(best >= w)) best = w; } return best; }
  /** Surface kind under a point, for footsteps. */
  surface(x, z, y) { if (this.cut && (this.skating ? this.sheetAt(x, z) > y - 0.2 : this.depthAt(x, y, z) > 0.05)) return 'water'; const l = this._near(x, z); let best = -99, sf = 'metal'; if (l) for (const s of l) if (!s.fence && s.on && s.solid && s.over(x, z)) { const t = s.top(z); if (t <= y + 0.25 && t > best) { best = t; sf = s.c.surface; } } return sf; }
  /** Nearest node a class can stand on. comp: only in this connected area. */
  nearest(key, x, y, z, maxR = 2.5, comp = 0) {
    const LV = this.lv, pass = this.pass[key], cp = this.comp[key], ix = Math.floor((x - this.x0) / CELL), iz = Math.floor((z - this.z0) / CELL), R = Math.ceil(maxR / CELL); let best = -1, bd = maxR + 1;
    for (let r = 0; r <= R; r++) { if (best >= 0 && (r - 1) * CELL > bd) break; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const a = ix + dx, c = iz + dz; if (a < 0 || c < 0 || a >= this.nx || c >= this.nz) continue; const b = (a + c * this.nx) * LV; for (let k = 0; k < LV; k++) { const f = this.y[b + k]; if (f !== f) break; if (!pass[b + k] || (comp && cp[b + k] !== comp)) continue; const d = Math.hypot(this.cx(a) - x, this.cz(c) - z) + Math.abs(f - y) * 1.6; if (d < bd) { bd = d; best = b + k; } } } } return best;
  }
  /** Are there roofs to walk on here? Then this is the height of the lowest of them, else null. */
  get roofs() { return this.P.vehicle?.def.train === 4 ? this.P.size[1] + 3.2 : null; }
  /** Like random(), but no lower than y. */
  randomAbove(key, rng, comp, y) { const LV = this.lv, pass = this.pass[key], cp = this.comp[key]; for (let i = 0; i < 60; i++) { const b = ((rng.next() * this.nx * this.nz) | 0) * LV; for (let k = LV - 1; k >= 0; k--) if (this.y[b + k] >= y && pass[b + k] && cp[b + k] === comp) return b + k; } return -1; }
  /** A random standable node (rng.next() based), or -1. comp: only in this connected area. */
  random(key, rng, comp = 0) { const LV = this.lv, pass = this.pass[key], cp = this.comp[key]; if (this.indoor) { for (let i = 0; i < 90; i++) { const n = (rng.next() * this.N) | 0; if (pass[n] && (!comp || cp[n] === comp)) return n; } return -1; } /* any gallery */ for (let i = 0; i < 40; i++) { const n = ((rng.next() * this.nx * this.nz) | 0) * LV + (rng.next() < 0.75 ? 0 : 1); if (pass[n] && (!comp || cp[n] === comp)) return n; } return -1; }
  /** Exact test: does a body fit here? */
  fits(key, x, y, z) { const l = this._near(x, z), c = CLASSES[key], f = this.floor(x, z, y, 0.1, 0.1); if (!l || f !== f) return false; for (const s of this.slag) if (s.burns(y) && s.dist(x, z) < c.r - 0.01) return false; for (const s of l) if (s.on && s.solid && s.blocks(y, c.h, z) && s.dist(x, z) < room(s, c, y) - 0.01) return false; for (const s of this.dyn) if (s.on && s.solid && s.blocks(y, c.h, z) && s.dist(x, z) < room(s, c, y)) return false; return true; }
  /** Deepest contact of a small sphere with the vehicle. Writes the normal to n, returns the depth (0: none). fromY: where it came from, so fast falls land on top. */
  contact(x, y, z, r, fromY, n) {
    const l = this._near(x, z); if (!l) return 0; let best = 0; for (let i = 0, c = l.length + this.dyn.length; i < c; i++) {
      const s = i < l.length ? l[i] : this.dyn[i - l.length]; if (s.fence || !s.on || !s.solid || (s.skin !== null && s.skin !== undefined && !s.over(x, z))) continue; const top = s.skin === null ? s.top(z) : s.skinAt(x), bot = s.skin === null ? s.bottom(z) : top - 0.6; if (s.net && i >= l.length) continue; if (y - r > top || y + r < bot) continue; let d, nx = 0, ny = 0, nz = 0;
      if (s.turned) { const ax = x - s.cx, az = z - s.cz, a = ax * s.ux + az * s.uz, b = ax * s.uz - az * s.ux, da = s.hz + r - Math.abs(a), db = s.hx + r - Math.abs(b); if (da <= 0 || db <= 0) continue; if (da < db) { d = da; const q = Math.sign(a) || 1; nx = s.ux * q; nz = s.uz * q; } else { d = db; const q = Math.sign(b) || 1; nx = s.uz * q; nz = -s.ux * q; } }
      else if (s.cyl) { const dx = x - s.cx, dz = z - s.cz, q = Math.hypot(dx, dz) || 1e-4; d = s.r + r - q; if (d <= 0) continue; nx = dx / q; nz = dz / q; }
      else { const a = x + r - s.x0, b = s.x1 - x + r, e = z + r - s.z0, f = s.z1 - z + r; if (a <= 0 || b <= 0 || e <= 0 || f <= 0) continue; d = Math.min(a, b, e, f); if (d === a) nx = -1; else if (d === b) nx = 1; else if (d === e) nz = -1; else nz = 1; }
      const up = top - y + r; if (up < d || fromY > top - 0.05 || s.skin) { d = up; nx = nz = 0; ny = 1; if (s.skin) { const k = Math.hypot(1, s.skin); nx = -s.skin / k; ny = 1 / k; } } if (d > best) { best = d; n.set(nx, ny, nz); }
    } return best;
  }
  /** Push a body out of everything it overlaps. p: {x,y,z}. Returns the kind of the strongest contact, or null. */
  resolve(key, p) {
    const c = CLASSES[key], { h } = c; let kind = null; for (let it = 0; it < 3; it++) { const l = this._near(p.x, p.z); if (!l) return kind; let any = false; for (let i = 0, n = l.length + this.dyn.length; i < n; i++) {
      const s = i < l.length ? l[i] : this.dyn[i - l.length]; if (s.burn ? this.wade || !s.burns(p.y) : !s.on || !s.solid || !s.blocks(p.y, h, p.z)) continue; const rr = s.burn ? c.r * 0.8 : room(s, c, p.y); let nx, nz, d;
      if (s.turned) { if (s.wagon && s.runsOver(p.x, p.z)) continue; const ax = p.x - s.cx, az = p.z - s.cz, a = ax * s.ux + az * s.uz, b = ax * s.uz - az * s.ux, ca = clamp(a, -s.hz, s.hz), cb = clamp(b, -s.hx, s.hx), ea = a - ca, eb = b - cb; d = Math.hypot(ea, eb); let na, nb; if (d > 1e-5) { na = ea / d; nb = eb / d; } else { const qa = s.hz - Math.abs(a), qb = s.hx - Math.abs(b); d = -Math.min(qa, qb); na = qa < qb ? Math.sign(a) || 1 : 0; nb = na ? 0 : Math.sign(b) || 1; } nx = na * s.ux + nb * s.uz; nz = na * s.uz - nb * s.ux; }
      else if (s.cyl) { nx = p.x - s.cx; nz = p.z - s.cz; const q = Math.hypot(nx, nz) || 1e-4; d = q - s.r; nx /= q; nz /= q; } else { const qx = clamp(p.x, s.x0, s.x1), qz = clamp(p.z, s.z0, s.z1); nx = p.x - qx; nz = p.z - qz; d = Math.hypot(nx, nz); if (d > 1e-5) { nx /= d; nz /= d; } else { const a = p.x - s.x0, b = s.x1 - p.x, f = p.z - s.z0, e = s.z1 - p.z, m = Math.min(a, b, f, e); nx = m === a ? -1 : m === b ? 1 : 0; nz = nx ? 0 : m === f ? -1 : 1; d = -m; } }
      if (d >= rr) continue; p.x += nx * (rr - d); p.z += nz * (rr - d); any = true; kind = s.burn ? 'fence' : s.kind; } if (!any) break; } return kind;
  }
  /** Walk a body by (dx,dz), sliding along walls and edges, following stairs. Returns 'fence', another shape kind, or null. */
  move(key, p, dx, dz) {
    const ox = p.x, oy = p.y, oz = p.z, len = Math.hypot(dx, dz), n = Math.max(1, Math.ceil(len / 0.2)); let kind = null; for (let i = 0; i < n; i++) { const bx = p.x, by = p.y, bz = p.z; p.x += dx / n; p.z += dz / n; kind = this.resolve(key, p) ?? kind; const f = this.floor(p.x, p.z, p.y); if (f !== f) { p.x = bx; p.y = by; p.z = bz; kind ??= 'fence'; break; } p.y = f; }
    if (p.x !== p.x || p.z !== p.z) { p.x = ox; p.y = oy; p.z = oz; } return kind;
  }
  /** Can a body walk straight from a to b? */
  straight(key, ax, ay, az, bx, by, bz) { const pass = this.pass[key], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / 0.22)); let y = ay; for (let i = 1; i <= n; i++) { const t = i / n, m = this.node(ax + (bx - ax) * t, y, az + (bz - az) * t, STEP + 0.05); if (m < 0 || (!pass[m] && i < n)) return false; y = this.y[m]; } return Math.abs(y - by) < 0.8; }

  /** Other bodies to walk around: call crowdClear, then crowdAdd for each one that stands still. */
  crowdClear() { this._crowdRun++; }
  crowdAdd(x, y, z, r, cost = 4) { const a = Math.floor((x - r - this.x0) / CELL), b = Math.floor((x + r - this.x0) / CELL), c = Math.floor((z - r - this.z0) / CELL), d = Math.floor((z + r - this.z0) / CELL); for (let iz = c; iz <= d; iz++) for (let ix = a; ix <= b; ix++) { const n = this._floorNear(ix, iz, y, 0.6); if (n >= 0) { this._crowd[n] = this._crowdAt[n] === this._crowdRun ? this._crowd[n] + cost : cost; this._crowdAt[n] = this._crowdRun; } } }
  /**
   * Path for a body class from a to b. Fills out (a Path) and returns true. If b is not reachable the path ends at the nearest
   * reachable point within `slack` metres of it, else the result is false. leap: what a leap costs, in metres of walking.
   */
  path(key, ax, ay, az, bx, by, bz, out, { slack = 3, crowd = true, bias = null, leap: leapCost = 7 } = {}) {
    const LV = this.lv; out.clear(); const pass = this.pass[key], tight = this.tight[key], comp = this.comp[key]; const s = this.nearest(key, ax, ay, az, 2); if (s < 0) return false; const g = this.nearest(key, bx, by, bz, slack, comp[s]); if (g < 0) return false;
    if (this.straight(key, ax, ay, az, bx, by, bz) && !crowd) { out.push(bx, this.y[g], bz); return true; }
    const hops = this.hops[key], { link, y, cost, nx } = this, G = this._g, F = this._f, from = this._from, seen = this._seen, shut = this._shut, run = ++this._run, cr = this._crowd, crAt = this._crowdAt, crRun = crowd ? this._crowdRun : -1; const gc = (g / LV) | 0, gx = gc % nx, gz = (gc / nx) | 0, gy = y[g];
    const H = (n) => { const c = (n / LV) | 0, dx = Math.abs((c % nx) - gx), dz = Math.abs(((c / nx) | 0) - gz); return (Math.max(dx, dz) + 0.4142 * Math.min(dx, dz)) * 1.02 + Math.abs(y[n] - gy); };
    this._hn = 0; G[s] = 0; F[s] = H(s); from[s] = -1; seen[s] = run; this._push(s); let found = false;
    while (this._hn) { const n = this._pop(); if (n === g) { found = true; break; } if (shut[n] === run) continue; shut[n] = run; for (let d = 0; d < 8; d++) { const m = link[n * 8 + d]; if (m < 0 || !pass[m] || shut[m] === run) continue; if (d > 3) { const a = link[n * 8 + (DX[d] > 0 ? 0 : 1)], b = link[n * 8 + (DZ[d] > 0 ? 2 : 3)]; if (a < 0 || b < 0 || !pass[a] || !pass[b]) continue; } let c = cost[m] + (tight[m] ? 0.5 : 0); if (crAt[m] === crRun) c += cr[m]; if (bias) c += bias(m); const q = G[n] + DC[d] * c + Math.abs(y[m] - y[n]) * 1.5; if (seen[m] === run && q >= G[m]) continue; seen[m] = run; G[m] = q; F[m] = q + H(m); from[m] = n; this._push(m); }
      const hl = hops.get(n); if (hl) for (let i = 0; i < hl.length; i += 2) { const m = hl[i]; if (!pass[m] || shut[m] === run) continue; const ca = (n / LV) | 0, cb = (m / LV) | 0, q = G[n] + Math.abs((ca % nx) - (cb % nx)) + Math.abs(((ca / nx) | 0) - ((cb / nx) | 0)) + leapCost + Math.abs(y[m] - y[n]) * 2 + (crAt[m] === crRun ? cr[m] * 3 : 0); if (seen[m] === run && q >= G[m]) continue; seen[m] = run; G[m] = q; F[m] = q + H(m); from[m] = n; this._push(m); } }
    if (!found) return false;
    // Back-track into a node list, then keep only the corners that matter.
    const list = this._q; let c = 0; for (let n = g; n >= 0; n = from[n]) list[c++] = n; for (let i = 0; i < c >> 1; i++) { const t = list[i]; list[i] = list[c - 1 - i]; list[c - 1 - i] = t; }
    const leap = (a, b) => { for (let d = 0; d < 8; d++) if (link[a * 8 + d] === b) return false; return true; };
    let px = ax, py = ay, pz = az, i = 0; while (i < c - 1) { if (leap(list[i], list[i + 1])) { const a = (list[i] / LV) | 0, b = (list[i + 1] / LV) | 0; if (Math.hypot(this.cx(a % nx) - px, this.cz((a / nx) | 0) - pz) > 0.05) out.push(this.cx(a % nx), y[list[i]], this.cz((a / nx) | 0)); px = this.cx(b % nx); py = y[list[i + 1]]; pz = this.cz((b / nx) | 0); out.push(px, py, pz, 1); i++; continue; } let far = i + 1; while (far < c - 1 && far < i + 24 && !leap(list[far], list[far + 1])) far++; let j = far; for (; j > i + 1; j--) { const q = (list[j] / LV) | 0; if (this._plain(list, i, j) && this.straight(key, px, py, pz, this.cx(q % nx), y[list[j]], this.cz((q / nx) | 0))) break; } const q = (list[j] / LV) | 0; px = this.cx(q % nx); py = y[list[j]]; pz = this.cz((q / nx) | 0); out.push(px, py, pz); i = j; }
    if (!out.n) out.push(px, py, pz); const lx = out.p[out.n * 3 - 3], ly = out.p[out.n * 3 - 2], lz = out.p[out.n * 3 - 1]; if (Math.hypot(bx - lx, bz - lz) > 0.05 && Math.abs(by - ly) < 0.7 && this.fits(key, bx, ly, bz)) out.push(bx, this.floor(bx, bz, ly) || ly, bz); return true;
  }
  /** Do not cut corners through crowded or costly ground. */
  _plain(list, i, j) { for (let k = i + 1; k <= j; k++) { const n = list[k]; if (this.cost[n] > 1.01 || this._crowdAt[n] === this._crowdRun) return false; } return true; }
  _push(n) { const h = this._heap, F = this._f; let i = this._hn++; while (i > 0) { const p = (i - 1) >> 1; if (F[h[p]] <= F[n]) break; h[i] = h[p]; i = p; } h[i] = n; if (this._hn >= this.N) this._hn = this.N - 1; }
  _pop() { const h = this._heap, F = this._f, top = h[0], last = h[--this._hn], c = this._hn; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= c) break; if (k + 1 < c && F[h[k + 1]] < F[h[k]]) k++; if (F[h[k]] >= F[last]) break; h[i] = h[k]; i = k; } h[i] = last; return top; }

  /** Line of sight against this vehicle only, local coordinates. rails: count railings and low curbs as solid. */
  sees(ax, ay, az, bx, by, bz, rails = false) {
    const dx = bx - ax, dy = by - ay, dz = bz - az; for (const s of this.shapes) {
      if (!s.on || !s.solid || (!rails && s.kind === 'rail')) continue; if (s.run || s.turned || s.skin !== null) { const L = Math.hypot(dx, dy, dz); if (L > 1e-4 && s.c.ray(_o.set(ax, ay, az), _d.set(dx / L, dy / L, dz / L), L - 0.02, _n) >= 0) return false; continue; }
      if (s.cyl) { const ox = ax - s.cx, oz = az - s.cz, A = dx * dx + dz * dz, B = ox * dx + oz * dz, C = ox * ox + oz * oz - s.r * s.r; let t0 = 0, t1 = 1; if (A < 1e-9) { if (C > 0) continue; } else { const D = B * B - A * C; if (D <= 0) continue; const q = Math.sqrt(D); t0 = Math.max(0, (-B - q) / A); t1 = Math.min(1, (-B + q) / A); if (t0 >= t1) continue; } const ya = ay + dy * t0, yb = ay + dy * t1; if (Math.max(ya, yb) < s.y0 || Math.min(ya, yb) > s.y1) continue; return false; }
      let t0 = 0, t1 = 1; if (Math.abs(dx) < 1e-9) { if (ax < s.x0 || ax > s.x1) continue; } else { const i = 1 / dx; let a = (s.x0 - ax) * i, b = (s.x1 - ax) * i; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 >= t1) continue; }
      if (Math.abs(dy) < 1e-9) { if (ay < s.y0 || ay > s.y1) continue; } else { const i = 1 / dy; let a = (s.y0 - ay) * i, b = (s.y1 - ay) * i; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 >= t1) continue; }
      if (Math.abs(dz) < 1e-9) { if (az < s.z0 || az > s.z1) continue; } else { const i = 1 / dz; let a = (s.z0 - az) * i, b = (s.z1 - az) * i; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 >= t1) continue; } return false;
    } return true;
  }
}

/** Line of sight between two world points across every vehicle, and past the buckets of the ropeway and the cars of the hoists (they have no grid of their own). */
export class Sight {
  constructor(navs, buckets = [], skiff = null) { this.navs = navs; this.buckets = buckets; this.skiff = skiff; }
  /** Is one of the plates of the skiff, her cabin or her deck between the two points? She never turns. Her plates count when `rails` do. */
  _plates(a, b, rails) {
    const o = this.skiff.position; for (const c of this.skiff.colliders) { if (!c.enabled || (!rails && (c.kind === 'rail' || c.kind === 'gate'))) continue; const n = c.aabb.min, x = c.aabb.max; let t0 = 0, t1 = 1; for (let i = 0; i < 3; i++) { const A = i ? (i > 1 ? a.z - o.z : a.y - o.y) : a.x - o.x, d = i ? (i > 1 ? b.z - a.z : b.y - a.y) : b.x - a.x, lo = (i ? (i > 1 ? n.z : n.y) : n.x) - A, hi = (i ? (i > 1 ? x.z : x.y) : x.x) - A; if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) { t1 = -1; break; } continue; } const p = lo / d, q = hi / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 >= t1) break; } if (t0 < t1) return true; } return false;
  }
  /** Does a tub hang between the two points? Buckets never turn, so this is a plain box. */
  _tub(a, b) {
    for (const v of this.buckets) { if (v.hidden) continue; const P = v.platform, c = P.colliders[0], o = P.position; if (!c?.enabled) continue; let t0 = 0, t1 = 1, miss = false; for (const k of ['x', 'y', 'z']) { const d = b[k] - a[k], lo = o[k] + c.center[k] - c.half[k] - a[k], hi = o[k] + c.center[k] + c.half[k] - a[k]; if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) { miss = true; break; } continue; } const p = lo / d, q = hi / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); if (t0 >= t1) { miss = true; break; } } if (!miss) return true; } return false;
  }
  clear(a, b, rails = false) { if (this.buckets.length && this._tub(a, b)) return false; if (this.skiff?.enabled && this._plates(a, b, rails)) return false; for (const nav of this.navs.values()) { const P = nav.P; if (!P.enabled) continue; const e = P.inv.elements, ax = e[0] * a.x + e[4] * a.y + e[8] * a.z + e[12], ay = e[1] * a.x + e[5] * a.y + e[9] * a.z + e[13], az = e[2] * a.x + e[6] * a.y + e[10] * a.z + e[14], bx = e[0] * b.x + e[4] * b.y + e[8] * b.z + e[12], by = e[1] * b.x + e[5] * b.y + e[9] * b.z + e[13], bz = e[2] * b.x + e[6] * b.y + e[10] * b.z + e[14], m = P.bounds.min, M = P.bounds.max; if (Math.max(ax, bx) < m.x || Math.min(ax, bx) > M.x || Math.max(ay, by) < m.y || Math.min(ay, by) > M.y || Math.max(az, bz) < m.z || Math.min(az, bz) > M.z) continue; if (!nav.sees(ax, ay, az, bx, by, bz, rails)) return false; } return true; }
}
