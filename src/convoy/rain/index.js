// The hazards and works of the minster (train 11): stones that melt, spouts, awnings, loads, the rain dial, the altar. Contract: section 23 of docs/ARCHITECTURE.md; ground: docs/handoff/minster.md; this: docs/handoff/rain.md. src/stubs/melt.js is the plain stand-in with the same shape.
// The rules are in place, stones, spouts, awnings, loads, crew, minster and marks, and all of them go through ctx.physics.melt. What one sees of plates, gargoyles, cloth, loads, dial and dish is gear.js, which only looks; the stones themselves are ../stoneart.js's, the falling water src/fx's.
import { MELT } from '../../world/layout.js'; import { Awnings } from './awnings.js'; import { Crew } from './crew.js'; import { Gear } from './gear.js'; import { Loads } from './loads.js'; import { Marks } from './marks.js'; import { Altar, Dial } from './minster.js'; import { Place, rectOf } from './place.js'; import { Spouts } from './spouts.js'; import { Stones } from './stones.js';

export class Rain {
  constructor(ctx) {
    this.ctx = ctx; this.M = ctx.physics.melt; const place = (this.place = new Place(ctx)), crew = new Crew(ctx, place), spouts = (this.spouts = new Spouts(ctx, place, (g) => crew.drench(g))), dial = (this.dial = new Dial()), altar = (this.altar = new Altar(ctx, place, spouts, dial)), stones = (this.stones = new Stones(ctx, place, { over: (s) => spouts.over(s), floor: (s) => crew.drop(s), dry: () => altar.done })), awnings = (this.awnings = new Awnings(ctx, place)), loads = (this.loads = new Loads(ctx, place, stones, awnings, crew));
    /** What to keep out of, by section: made once and kept until the next tick or the next change. */ this.hot = new Map(); this.marks = new Marks(place, spouts, (id) => this.danger(id)); this._reach = { stones: [], loads: [] }; spouts.dead = () => altar.done; spouts.changed = awnings.changed = () => this.hot.clear();
    /** What convoyArt offers of it. src/convoy/index.js joins `danger` with those of the parts before. (`washed` and `mirror` are stoneart.js's.) */
    this.api = { stones: stones.api, spouts: spouts.api, awnings: awnings.api, loads: loads.api, danger: (id) => this.danger(id), minster: dial.api, altar: altar.api };
    const { run } = spouts; /* the ring lies there in the frame of the shot */ spouts.run = (...a) => { const ok = run.apply(spouts, a); if (ok) this.marks.sync(); return ok; };
    ctx.convoy.onTick((dt) => { if (!place.on || !(dt > 0)) return; this.hot.clear(); spouts.step(dt); awnings.step(dt); stones.step(dt); loads.step(dt); dial.step(dt); altar.step(dt); this.hot.clear(); this.marks.sync(dt); });
    ctx.events.on('convoy:train', () => this.reset()); Gear.load(ctx); this.reset();
  }
  /** What robots keep out of: [{kind: 'stream' | 'floor' | 'load', id, ring: [x, z, r] | rect: [x0, z0, x1, z1], t (seconds until it comes, 0: it is there), by}] on the platform. */
  danger(id) {
    let out = this.hot.get(id); if (out) return out; out = []; const { stones, spouts, loads, _reach: R } = this;
    const put = (kind, k, t, by, where) => { const o = out.find((q) => q.kind === kind && q.id === k); if (o) { if (t < o.t) { o.t = t; o.by = by; } return; } out.push({ kind, id: k, ...where, t, by }); };
    for (const g of spouts.list) {
      if (g.platform !== id || (g.state !== 'warn' && g.state !== 'running')) continue; const wait = g.state === 'warn' ? g.t : 0, end = g.state === 'warn' ? wait + g.seconds : g.t; put('stream', g.id, wait, g.by, { ring: g.def.ring }); this.M.reach(id, g.id, R);
      for (const n of R.stones) { const s = stones.get(id, n), t = wait + (1 - s.wear) * MELT.stream; if (t > end) continue; if (s.kind === 'slab') put('floor', n, t, g.by, { rect: rectOf(s.def.box) }); const l = s.def.hold ? loads.get(id, s.def.hold) : null; if (l?.state === 'hung') put('load', l.id, t + MELT.hang, g.by, { ring: l.def.ring }); }
    }
    for (const s of stones.list) if (s.platform === id && s.kind === 'slab' && s.stage === 'thin' && s.wet === 'rain') { const t = ((1 - s.wear) * MELT.rain) / (stones.deluge.get(id) ?? 1); if (t < 3) put('floor', s.id, t, s.by, { rect: rectOf(s.def.box) }); }
    for (const l of loads.list) if (l.platform === id && (l.state === 'warn' || l.state === 'falling')) put('load', l.id, l.state === 'warn' ? l.t : 0, l.by, { ring: l.def.ring }); this.hot.set(id, out); return out;
  }
  /** Part eleven has been fetched: models may be asked for from here on, not before. */
  build() { this.gear ??= new Gear(this.ctx, this); }
  update(dt) { if (!this.gear) return; if (this.place.on) this.gear.update(dt); else if (this.shown) this.gear.hide(); this.shown = this.place.on; }
  reset() { const { place } = this; this.altar.clear(); this.stones.clear(); this.spouts.clear(); this.awnings.clear(); this.loads.api.clear(); this.dial.api.clear(); this.marks.clear(); this.hot.clear(); place.staff(place.on); this.gear?.reset(); }
}
