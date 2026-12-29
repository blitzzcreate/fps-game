// Water (part eight, section 20 of docs/ARCHITECTURE.md): how deep somebody stands in it, how it carries them, what it does to a bullet. A water is one or more boxes on a platform with a surface height `level` that whoever runs the locks writes from
// convoy.onTick(). A race is the same thing as moving air (draught.js): a lane and a speed. The player is pushed through moveBody (body.push); robots ask at() and races.at() themselves.
import { Vector3 } from 'three'; import { Draughts } from './draught.js'; import { CONFIG } from './config.js'; import { WASH } from '../world/layout.js';
const _l = new Vector3(), _d = new Vector3(), _o = new Vector3(), _p = new Vector3();
/** What water runs through and under: it shelters nobody. */ const THIN = new Set(['rail', 'gatewalk', 'bars']);

/** Races: lanes of running water. add({name, platform, rect, y0, y1, dir: [x, 0, z], gate, open}); write `speed` and `by`. */
export class Races extends Draughts {
  add({ gate = null, open = false, ...o }) { return Object.assign(super.add({ kind: 'race', reach: WASH.lee, ...o }), { /** Id of the gate whose paddle lets it loose. */ gate, /** It ends over a weir or through a gate: whoever is carried out of it is gone. */ open }); }
  /** Something solid close upstream, between here and the mouth: a bollard, a beam, a barge. It has to be there at knee height, so crouching makes no difference. */
  sheltered(d, p) {
    d.platform.dirToWorld(d.dir, _d).negate(); _o.copy(p); _o.y += 0.6; let left = Math.min(d.reach, this.along(d, d.platform.toLocal(p, _l))); for (let i = 0; i < 4 && left > 0.05; i++) { const h = this.physics.raycast(_o, _d, left, { solidOnly: true, salt: false }); if (!h) return false; if (!THIN.has(h.collider?.kind)) return true; _o.copy(h.point).addScaledVector(_d, 0.2); left -= h.distance + 0.2; } return false;
  }
  /** Metres from the mouth of a lane to a point of it (platform space), and how many are left to its end. */
  along(d, l) { return d.dir.x > 0.5 ? l.x - d.x0 : d.dir.x < -0.5 ? d.x1 - l.x : d.dir.z > 0.5 ? l.z - d.z0 : d.z1 - l.z; }
  left(d, l) { return (Math.abs(d.dir.x) > 0.5 ? d.x1 - d.x0 : d.z1 - d.z0) - this.along(d, l); }
}

export class Waters {
  constructor(physics) { this.physics = physics; /** [{name, pound, platform, rects: [[x0, z0, x1, z1]], bed, level, lid?}], heights on the platform. lid: ice over it (ice.js): where that lies there is no water to be in. */ this.list = []; this.races = new Races(physics); }
  /** o: {name, platform (Platform), pound (id or whatever its owner wants back from at()), rects, bed, level}. Returns the water; write its `level`. */
  add({ name = '', platform, pound = name, rects, bed, level = bed }) { const w = { name, platform, pound, rects, bed, level }; this.list.push(w); return w; }
  remove(w) { const i = this.list.indexOf(w); if (i >= 0) this.list.splice(i, 1); }
  /** Nothing runs any more (a reset, a change of train). */
  still() { this.races.still(); }
  _over(w, l) { if (w.lid?.covers(l.x, l.z)) return false; for (const [x0, z0, x1, z1] of w.rects) if (l.x > x0 && l.x < x1 && l.z > z0 && l.z < z1) return true; return false; }
  /** The water a body with its feet at p (world) stands in, or null: {depth, level (world y of the surface), flow (world, m/s), by (who let the race loose), pound, water}. Without `out` the answer is overwritten by the next one. */
  at(p, out = _r) {
    for (const w of this.list) {
      if (!w.platform.enabled) continue; w.platform.toLocal(p, _l); if (_l.y >= w.level || _l.y < w.bed - 0.6 || !this._over(w, _l)) continue; out.depth = w.level - _l.y; out.level = p.y + out.depth; out.pound = w.pound; out.water = w; const f = (out.flow ??= new Vector3()).set(0, 0, 0); out.by = null;
      for (const d of this.races.list) if (d.speed && d.platform === w.platform && this.races._in(d, _l)) { f.addScaledVector(d.platform.dirToWorld(d.dir, _d), d.speed); out.by = d.by; } return out;
    } return null;
  }
  /** The lane a world point (feet) lies in, running or not, or null. pad: metres round it. */
  race(p, pad = 0) { return this.races.lane(p, pad); }
  /** Metres a world point is under the surface, 0 when it is dry. */
  sunk(p) { for (const w of this.list) { if (!w.platform.enabled) continue; w.platform.toLocal(p, _l); if (_l.y < w.level && _l.y > w.bed - 0.6 && this._over(w, _l)) return w.level - _l.y; } return 0; }
  /** Where a ray from above first meets a surface: metres, or -1. */
  ray(o, dir, max) { let best = -1; if (dir.y > -1e-4) return best; for (const w of this.list) { if (!w.platform.enabled) continue; const y = w.platform.position.y + w.level, t = (y - o.y) / dir.y; if (t < 0 || t > max || (best >= 0 && t >= best)) continue; w.platform.toLocal(_p.copy(dir).multiplyScalar(t).add(o), _l); if (this._over(w, _l)) best = t; } return best; }
}
const _r = { depth: 0, level: 0, flow: new Vector3(), by: null, pound: null, water: null };

/** Feet of a swimmer: so far under the surface that the eyes are WASH.eyes over it. */ export const DRAFT = CONFIG.eyeStand - WASH.eyes;
/** Depths at which one state gives way to the other: a hand's breadth apart, so that nobody flickers between the two on a slope. */ const IN = WASH.swim + 0.06, OUT = WASH.swim - 0.1;
/**
 * Gives a player p: `wading`, `swimming`, `washed` ('race' | null), `under` (the head is under the surface), `water` {depth, level (world)}, `wash` (what a race does to them, m/s, world: add it to body.push), `lastWashed` {gate, platform (id), by, t, dir} and
 * waterTick(dt) (once a tick, before anything moves), waterDrop() (dry at once: a teleport, a mount, a reset). Shared by the real player and its stand-in. guns(on): put the guns away, or take them up again.
 * Emits `player:water {state: 'dry' | 'wade' | 'swim', pos}` and `player:washed {on, gate, by}`.
 */
export function addWater(ctx, p, { guns = () => {} } = {}) {
  const W = ctx.physics.waters, emit = (n, e) => ctx.events.emit(n, e); let state = 'dry', washT = 0, lane = null, deep = 0; p.wading = p.swimming = p.under = false; p.washed = p.lastWashed = null; p.washedOut = false; p.water = { depth: 0, level: -Infinity }; p.wash = new Vector3();
  const set = (s) => { if (s === state) return; const was = state; state = s; p.wading = s === 'wade'; p.swimming = s === 'swim'; if (p.swimming) guns(false); else if (was === 'swim') guns(true); emit('player:water', { state: s, pos: p.body.pos.clone() }); };
  const washing = (d) => { if (d) { p.lastWashed ??= { gate: null, platform: null, by: null, t: 0, dir: new Vector3() }; const q = p.lastWashed; q.gate = d.gate; q.platform = d.platform.id; q.by = d.by; q.t = ctx.time.now; d.platform.dirToWorld(d.dir, q.dir); } if (!!d === !!lane) { lane = d; return; } const e = d ?? lane; lane = d; washT = 0; p.washed = d ? 'race' : null; emit('player:washed', { on: !!d, gate: e.gate, by: e.by }); };
  p.waterDrop = () => { p.wash.set(0, 0, 0); p.under = p.washedOut = false; p.water.depth = 0; p.water.level = -Infinity; deep = 0; washing(null); set('dry'); };
  p.waterTick = (dt) => {
    const b = p.body, q = W.list.length ? W.at(b.pos) : null, D = (p.water.depth = q?.depth ?? 0); p.water.level = q?.level ?? -Infinity; set(D >= (state === 'swim' ? OUT : IN) ? 'swim' : D >= WASH.wade ? 'wade' : 'dry');
    p.wash.set(0, 0, 0); p.washedOut = false; const run = W.races.list.length && p.alive && !p.mantling && !ctx.game.cinematic ? W.races.at(b.pos, b.height, p.wash).by : null; washing(run); washT += dt;
    if (run) p.washedOut = run.open && W.races.left(run, run.platform.toLocal(b.pos, _l)) < 0.7;
    /* Under the Receiver when the basin comes up: the water lets one out on the nearer side. */ const hull = !run && p.under ? q?.water.platform.def.receiver : null; if (hull) { q.water.platform.toLocal(b.pos, _l); const [x0, , x1] = hull.deck; if (_l.x > x0 - 0.5 && _l.x < x1 + 0.5) q.water.platform.dirToWorld(_d.set(_l.x < (x0 + x1) / 2 ? -1 : 1, 0, 0), _d), p.wash.addScaledVector(_d, 3); }
    /* Held down under something (a hull, the roof of a culvert) or, for a moment, by a race. A dive from a quay is over before it counts. */ deep = p.swimming && D > DRAFT + 0.45 ? deep + dt : 0; p.under = p.swimming && (deep > 1.1 || (!!run && washT > 0.12 && washT < 0.5)); return state;
  };
  /** Up and down for a swimmer: writes body.vel.y. */
  p.buoy = (dt) => { const b = p.body, want = Math.max(-3, Math.min(5.5, (p.water.depth - DRAFT) * 7)), a = (b.vel.y < want ? 60 : 24) * dt; b.vel.y += Math.max(-a, Math.min(a, want - b.vel.y)); };
  return p;
}
