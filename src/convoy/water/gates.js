// The gates of the Cut: a paddle plate, a warning, a race down its lane, and two pounds that change places. What a race does to the player is the core's (src/core/water.js); robots that cannot look after themselves are swept from here.
import { Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { LOCK, WASH } from '../../world/layout.js'; import { AMBER, GREEN } from './place.js'; import { Pounds } from './pounds.js';
/** Whom water does not float and a race only shoves; the legger stands on it, the diver under it. */
export const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'legger']);
const _a = new Vector3(), _l = new Vector3(), NONE = [], shut = (g) => g.state === 'shut' || g.state === 'spent';
/** Feet of a robot, world. The stand-ins hang in the middle of their capsule. */
const feetOf = (e, out) => { if (e.pos?.isVector3) return out.copy(e.pos); e.root.getWorldPosition(out); out.y -= 0.85; return out; };

export class Gates {
  constructor(ctx, place, pounds) {
    this.ctx = ctx; this.place = place; this.pounds = pounds; this.hot = new Map(); pounds.changed = () => this.hot.clear(); const R = ctx.physics.waters.races;
    this.list = place.Ps.flatMap((P) => P.def.gates.map((d) => ({
      id: d.id, platform: P.id, from: d.from, to: d.to, /** shut, warn, running, spent */ state: 'shut', locked: false, /** Plates that do not answer just now, by marker name. */ dead: new Set(), t: 0, by: null, lane: d.lane, P, def: d, a: pounds.get(P.id, d.from), b: pounds.get(P.id, d.to), panels: [], seconds: d.seconds ?? WASH.seconds, strips: [], /** How high its water runs down a by-wash (platform), or null: then it is the pound's. Just under the coping, or as high as it carries somebody. */ top: this._top(P, d), marks: this._marks(P, d),
      race: R.add({ name: `${P.id}/${d.id}`, platform: P, rect: d.lane.rect, y0: d.lane.y0, y1: d.lane.y1, dir: [d.lane.dir[0], 0, d.lane.dir[1]], gate: d.id, open: d.lane.open }),
    })));
    for (const g of this.list) for (const name of g.def.panels) { const m = g.P.marker(name); g.panels.push(place.plate(g.P, m, g, () => { place.emit('paddle:ping', { platform: g.platform, gate: g.id, panel: name, by: 'player', pos: g.P.toWorld(m.pos, new Vector3()) }); if (!g.dead.has(name)) this.open(g, 'player'); })); }
    const me = this; this.api = {
      list: this.list, get: (id, gid) => me.get(id, gid), /** A plate that is shot, a robot or a script opens the paddle. warn: seconds until the race. */ open: (id, gid, by = 'script', { warn } = {}) => me.open(me.get(id, gid), by, warn),
      /** The whole gate, or only one of its plates (its marker). */ lock(id, gid, on = true, panel = null) { const g = me.get(id, gid); if (!g) return; if (panel) on ? g.dead.add(panel) : g.dead.delete(panel); else g.locked = on; },
      /** Would a shot at this plate open it? What its lamp says. */ lit: (g, panel) => me.lit(g, panel),
      /** What to keep out of: [{kind: 'race' | 'pound', id, rect, y0, y1, t (seconds until it comes, 0: it is there), by}] on the platform. The same list until the next tick. */ danger: (id) => me.danger(id), clear: () => me.clear(),
    };
  }
  get(id, gid) { return this.list.find((g) => g.platform === id && g.id === gid) ?? null; }
  /** Is there nothing behind it? A pound that is down has nothing to give, and the reach gives nothing to one that is up. A paddle that moves no pound rests a while. */
  spent(g) { return g.a ? Pounds.side(g.a) === 'low' : g.b ? Pounds.side(g.b) === 'high' : g.t > 0; }
  lit(g, panel) { return (g.state === 'shut' || g.state === 'warn') && !g.locked && !g.dead.has(panel); }

  open(g, by, warn = by === 'player' ? WASH.warn : WASH.warnBy) {
    if (!g || !this.place.on || (g.locked && by !== 'script') || !shut(g) || this.spent(g)) return false; g.state = 'warn'; g.t = warn; g.by = by; this.hot.clear();
    if (warn > 0) this._strips(g, warn, by === 'player' ? AMBER : by === 'receiver' ? GREEN : null); this.place.emit('gate:warn', { platform: g.platform, gate: g.id, lane: g.lane, time: warn, by }); return true;
  }

  _top(P, d) { return P.def.bywash.some((w) => w.gate === d.id && w.floor !== null) ? Math.min(Math.max(...P.def.pounds.map((p) => p.bed)) + LOCK.quay - 0.15, d.lane.y1 - 0.4) : null; }

  // ── the marks. A strip lies on what is there when the paddle rattles: the water of the pound its lane is in, or the floor of the by-wash; and on every plank walk the race will come over.
  _marks(P, d) {
    const { rect, y0, y1 } = d.lane, mid = [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2], has = ([a, b, c, e]) => mid[0] > a && mid[0] < c && mid[1] > b && mid[1] < e, clip = ([a, b, c, e]) => [Math.max(rect[0], a), Math.max(rect[1], b), Math.min(rect[2], c), Math.min(rect[3], e)];
    const p = this.pounds.list.find((q) => q.P === P && has(q.def.box)), w = P.def.bywash.find((q) => q.floor !== null && has(q.rect)), out = [];
    if (p) { out.push({ p, rect: clip(p.def.box) }); if (p.def.channel) out.push({ p, rect: clip(p.def.channel) }); } else out.push({ y: (w ? w.floor : y0 + 0.3) + 0.14, rect: w ? clip(w.rect) : rect });
    for (const c of P.colliders) if (c.kind === 'gatewalk' && c.aabb.max.y > y0 + 0.5 && c.aabb.max.y < y1) { const { min, max } = c.aabb, r = clip([min.x, min.z, max.x, max.z]); if (r[2] - r[0] > 0.5 && r[3] - r[1] > 0.5) out.push({ y: max.y + 0.03, rect: r }); }
    return out;
  }
  _strips(g, time, color) {
    this._hush(g); const [dx, dz] = g.lane.dir; for (const { p, y, rect: [x0, z0, x1, z1] } of g.marks) { const h = p ? p.level + 0.04 : y, X = (x0 + x1) / 2, Z = (z0 + z1) / 2, at = (s) => new Vector3(dx ? (dx * s > 0 ? x1 : x0) : X, h, dz ? (dz * s > 0 ? z1 : z0) : Z); const s = this.place.strip(g.P, at(-1), at(1), dx ? z1 - z0 : x1 - x0, time, color); if (s) g.strips.push(s); }
  }
  _hush(g) { for (const s of g.strips) s.stop?.(); g.strips.length = 0; }

  // ── the race
  step(g, dt) {
    if (g.t > 0) g.t -= dt; if (shut(g)) { g.state = this.spent(g) ? 'spent' : 'shut'; return; }
    if (g.state === 'warn') { if (g.t > 0) return; this._run(g); }
    this._sweep(g); if (g.t > 0) return; this._stop(g); this.place.emit('gate:race', { platform: g.platform, gate: g.id, by: g.by, on: false }); if (!g.a && !g.b) g.t = LOCK.again; g.state = this.spent(g) ? 'spent' : 'shut';
  }
  _run(g) {
    g.state = 'running'; g.t += g.seconds; g.race.speed = WASH.speed; g.race.by = g.by; this._hush(g); this.hot.clear(); this.place.emit('gate:race', { platform: g.platform, gate: g.id, by: g.by, on: true, pos: g.P.markerWorld(g.def.valve), dir: g.P.dirToWorld(g.race.dir, new Vector3()), time: g.seconds });
    if (g.a) this.pounds.move(g.a, 'low', LOCK.move, g.by); if (g.b) this.pounds.move(g.b, 'high', LOCK.move, g.by);
  }
  _stop(g) { g.race.speed = 0; g.state = 'shut'; g.t = 0; this._hush(g); this.hot.clear(); }

  // ── robots that do not feel the water themselves (`enemies.floats` says that they do: then nobody helps them)
  /** Out through an open end, or against a wall: gone, or hurt. Once a race. */
  _sweep(g) {
    const { enemies, combat, physics } = this.ctx; if (enemies?.floats || !enemies?.list?.length) return; const R = physics.waters.races; for (const e of [...enemies.list]) {
      if (!e.alive || !e.root || HEAVY.has(e.type) || e.washed === g || !R._in(g.race, g.P.toLocal(feetOf(e, _a), _l)) || R.sheltered(g.race, _a)) continue; e.washed = g; const dir = g.P.dirToWorld(g.race.dir, new Vector3()), team = g.by === 'player' ? TEAM.PLAYER : TEAM.NEUTRAL;
      if (g.lane.open) enemies.kill?.(e, { weapon: 'washed', type: 'water', team, dir }); else combat.damage(e.target, { amount: WASH.robots, point: _a.clone(), normal: dir.clone().negate(), dir, zone: 'body', weapon: 'washed', team, source: 'race', type: 'water' });
    }
  }
  /** Light robots in deep water are shorted out after a while. */
  drown(dt) {
    const { enemies, physics } = this.ctx; if (enemies?.floats || !enemies?.list?.length) return; for (const e of [...enemies.list]) { if (!e.alive || !e.root || HEAVY.has(e.type)) continue; const q = physics.waters.at(feetOf(e, _a)); if (!q || q.depth < WASH.float) { e.wet = 0; continue; } e.wet = (e.wet ?? 0) + dt; if (e.wet >= WASH.short) enemies.kill?.(e, { weapon: 'drowned', type: 'water', team: this.pounds.get(q.water.platform.id, q.pound)?.by === 'player' ? TEAM.PLAYER : TEAM.NEUTRAL }); }
  }

  danger(id) {
    let out = this.hot.get(id); if (out) return out; out = NONE; const add = (d) => { if (out === NONE) out = []; out.push(d); }, pound = (p, t, by) => add({ kind: 'pound', id: p.id, rect: p.def.box, y0: p.def.bed - 0.3, y1: p.def.high, t, by });
    for (const g of this.list) if (g.platform === id && !shut(g)) { const t = g.state === 'warn' ? g.t : 0; add({ kind: 'race', id: g.id, rect: g.lane.rect, y0: g.lane.y0, y1: g.lane.y1, t, by: g.by }); if (t && g.b && Pounds.side(g.b) === 'low') pound(g.b, t, g.by); }
    for (const p of this.pounds.list) if (p.platform === id && p.state === 'rising') pound(p, 0, p.by); this.hot.set(id, out); return out;
  }
  clear() { for (const g of this.list) { this._stop(g); g.locked = false; g.dead.clear(); g.by = null; } }
}
