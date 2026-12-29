// The wind across the back of the ship: one lane after the other, each with its warning. The needle of the gauge says it first.
import { Vector3 } from 'three'; import { noise1 } from '../../core/math.js'; import { GUST } from '../../world/layout.js'; import { WHITE } from './place.js';
/** Where the needle lies when nothing blows, and seconds in which it falls back. */ const REST = 0.15, BACK = 0.45;

export class Gusts {
  constructor(ctx, place) {
    this.ctx = ctx; this.place = place; const A = ctx.physics.draughts;
    this.list = place.Ps.flatMap((P) => P.def.gusts.map((d) => ({ id: d.id, platform: P.id, /** still, warn, blow */ state: 'still', t: 0, speed: GUST.speed, seconds: GUST.blow, warn: GUST.warn, by: null, P, def: d, tele: null, draught: A.add({ name: `${P.id}/${d.id}`, kind: 'gust', platform: P, rect: d.rect, y0: d.y0, y1: d.y1, dir: [d.dir[0], 0, d.dir[1]], reach: GUST.lee }) })));
    /** Per section: is the wind up, seconds until the next gust, the lanes still to come this round, the last one, the needle. */
    this.airs = new Map(place.Ps.map((P) => [P.id, { id: P.id, on: false, calm: 2, bag: [], last: null, v: REST, needle: REST, lanes: this.list.filter((g) => g.P === P) }])); this.hot = new Map(place.Ps.map((P) => [P.id, []])); this.clock = 0;
    const me = this; this.api = {
      list: this.list, get: (id, gid) => me.get(id, gid), setActive(id, on = true) { const a = me.airs.get(id); if (!a || a.on === !!on) return; a.on = !!on; a.calm = 2; }, active: (id) => !!me.airs.get(id)?.on,
      blow: (id, gid, o, by) => me.blow(me.get(id, gid), o, by), danger: (id) => me.hot.get(id) ?? [], /** 0..1, for the needle: it climbs through the warning, stands at the stop when it blows, and is never quite still. */ gauge: (id) => me.airs.get(id)?.needle ?? REST, clear: () => me.clear(),
    };
  }
  get(id, gid) { return this.list.find((g) => g.platform === id && g.id === gid) ?? null; }
  _dir(g) { return g.P.dirToWorld(new Vector3(g.def.dir[0], 0, g.def.dir[1])); }
  _go(g, state, t) { g.state = state; g.t = t; const L = this.hot.get(g.platform), hot = state !== 'still'; if (hot !== L.includes(g)) this.hot.set(g.platform, hot ? [...L, g] : L.filter((x) => x !== g)); }
  _hush(g) { g.tele?.stop?.(); g.tele = null; g.draught.speed = 0; this._go(g, 'still', 0); }
  blow(g, { warn = GUST.warn, seconds = GUST.blow, speed = GUST.speed } = {}, by = 'script') {
    if (!g || !this.place.on || g.state !== 'still') return false; Object.assign(g, { warn, seconds, speed, by }); this._go(g, 'warn', warn);
    if (warn > 0) { const [x0, z0, x1, z1] = g.def.rect, y = g.def.y1 - 3 + 0.03, w = (x) => g.P.toWorld(new Vector3(x, y, (z0 + z1) / 2), new Vector3()), back = g.def.dir[0] < 0; g.tele = this.place.strip(g.P, w(back ? x1 : x0), w(back ? x0 : x1), z1 - z0, warn, WHITE); }
    this.place.emit('gust:warn', { platform: g.platform, gust: g.id, rect: g.def.rect, dir: this._dir(g), time: warn, by }); return true;
  }
  clear() { for (const g of this.list) this._hush(g); for (const a of this.airs.values()) { a.on = false; a.calm = 2; a.bag.length = 0; a.last = null; a.v = a.needle = REST; } }

  step(dt) {
    this.clock += dt; for (const g of this.list) {
      if (g.state === 'still') continue; g.t -= dt; if (g.t > 0) continue; const e = { platform: g.platform, gust: g.id };
      if (g.state === 'warn') { g.tele?.stop?.(); g.tele = null; this._go(g, 'blow', g.t + g.seconds); g.draught.by = g.by === 'script' ? 'wind' : g.by; g.draught.speed = g.speed; this.place.emit('gust:blow', { ...e, on: true, dir: this._dir(g), speed: g.speed, time: g.seconds }); }
      else { this._hush(g); this.place.emit('gust:blow', { ...e, on: false }); }
    }
    for (const a of this.airs.values()) { if (a.on) this._turns(a, dt); this._needle(a, dt); }
  }
  /** Every lane has its turn before one comes again, and none comes twice running. Nobody is blown at while Lark has them. */
  _turns(a, dt) {
    if (!a.lanes.length || this.place.over || this.ctx.game?.cinematic) return; for (const g of a.lanes) if (g.state !== 'still') return; if ((a.calm -= dt) > 0) return; const { rng } = this.ctx;
    if (!a.bag.length) { a.bag = rng.shuffle([...a.lanes]); if (a.bag.length > 1 && a.bag.at(-1) === a.last) a.bag.unshift(a.bag.pop()); } const g = a.bag.pop(); a.last = g; this.blow(g, {}, 'wind'); a.calm = rng.range(...GUST.rest);
  }
  _needle(a, dt) {
    let to = REST, up = false; for (const g of a.lanes) { if (g.state === 'still') continue; const top = REST + (1 - REST) * Math.min(1, Math.max(0.3, g.speed / GUST.speed)); up = true; if (g.state === 'blow') to = Math.max(to, top); else { const k = 1 - Math.max(0, g.t) / (g.warn || 1); to = Math.max(to, REST + (top - REST) * k * k * (3 - 2 * k)); } }
    if (up && to >= a.v) a.v = to; else a.v = to + (a.v - to) * Math.exp(-dt / BACK);
    const n = noise1(this.clock * 7, 3) * 0.6 + noise1(this.clock * 19, 8) * 0.4, stop = Math.min(1, (1 - a.v) * 12); /* against its stop it hardly trembles */ a.needle = Math.min(1, Math.max(0, a.v + n * 0.04 * stop));
  }
}
