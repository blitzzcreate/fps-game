// The hazards and works of the electric works (train 10): pans, bars and their breakers, standpipes, motors and what they drive, pillars, the station, the main earthing switch. Contract: section 22 of docs/ARCHITECTURE.md; ground: docs/handoff/current.md; this: docs/handoff/currenthaz.md. src/stubs/current.js is the plain stand-in with the same shape.
// The rules are in place, pans, pillars, bars, pipes, motors, crew, station and marks, and all of them go through ctx.physics.current; what one sees of them is surface.js (the floor of every pan), glow.js (light in the bars) and gear.js (plates, knives, wheels, motors, shutters, the walkway, the switch, the dial), which only look. The pillars are crystalart.js's.
import { VOLT } from '../../world/layout.js'; import { Bars } from './bars.js'; import { Crew } from './crew.js'; import { Gear } from './gear.js'; import { Glow } from './glow.js'; import { Marks } from './marks.js'; import { Motors } from './motors.js'; import { Pans } from './pans.js'; import { Pillars } from './pillars.js'; import { Pipes } from './pipes.js'; import { Place } from './place.js'; import { EarthSwitch, Station } from './station.js'; import { Surface } from './surface.js';

export class Current {
  constructor(ctx) {
    this.ctx = ctx; const place = (this.place = new Place(ctx)), pans = (this.pans = new Pans(ctx, place)), pillars = (this.pillars = new Pillars(ctx, place, pans)), bars = (this.bars = new Bars(ctx, place, pans)), pipes = (this.pipes = new Pipes(ctx, place, pans)), motors = (this.motors = new Motors(ctx, place, bars)), station = (this.station = new Station()), earth = (this.earth = new EarthSwitch(ctx, place, { pans, bars, pillars, station })), crew = new Crew(ctx, place, pillars);
    /** What to keep out of, by section: made once and kept until the next tick or the next change. */ this.hot = new Map(); this.marks = new Marks(place, pans, bars, (id) => this.danger(id)); this.looks = []; pans.changed = () => this.hot.clear(); bars.changed = () => this.hot.clear(); pans.dead = bars.dead = pipes.dead = () => earth.api.thrown;
    /** What convoyArt offers of it. src/convoy/index.js joins `pans` and `danger` with those of the parts before. (`rainfall` is stationart.js's, `crust` crystalart.js's.) */
    this.api = {
      pans: {
        list: pans.list, get: (id, pid) => pans.get(id, pid), pillars: pillars.list, get raining() { return pans.raining; }, set: (id, pid, to, o) => pans.set(pans.get(id, pid), to, o), hold: (id, pid, on = true) => pans.hold(pans.get(id, pid), on), rain: (on = true) => pans.rain(on),
        /** Stand one up at {x, z} on the platform. what: the type it was. */ pillar: (id, { x, z }, seconds = VOLT.pillar, { what = 'light', by = 'script' } = {}) => pillars.stand(id, x, z, seconds, what, by),
        /** Everything back as it rests, at once, and the rain over. */ clear: () => { bars.runs.length = 0; pans.clear(); pillars.clear(); this.marks.clear(); },
      },
      bars: bars.api, pipes: pipes.api, motors: motors.api, danger: (id) => this.danger(id), station: station.api, earthswitch: earth.api,
    };
    const { fire } = bars; /* the frames lie there in the frame of the shot */ bars.fire = (...a) => { const ok = fire.apply(bars, a); if (ok) this.marks.sync(); return ok; };
    ctx.convoy.onTick((dt) => { if (!place.on || !(dt > 0)) return; this.hot.clear(); bars.step(dt); pans.step(dt); bars.run(dt); pipes.step(dt); motors.step(dt); crew.step(dt); pillars.step(dt); station.step(dt); earth.step(dt); this.hot.clear(); this.marks.sync(dt); });
    ctx.events.on('convoy:train', () => this.reset()); Gear.load(ctx); this.reset();
  }
  /** What robots keep out of: [{kind: 'live' | 'bar', id, rect: [x0, z0, x1, z1] | line: [[x, z], ...], t (seconds until it comes, 0: it is there), by}] on the platform. */
  danger(id) {
    let out = this.hot.get(id); if (out) return out; out = []; const { pans, bars } = this;
    const put = (kind, k, t, by) => { const o = out.find((q) => q.kind === kind && q.id === k); if (o) { if (t < o.t) { o.t = t; o.by = by; } return; } out.push({ kind, id: k, ...(kind === 'live' ? { rect: pans.get(id, k).def.box } : { line: bars.get(id, k).def.pts }), t, by }); };
    for (const p of pans.list) if (p.platform === id && p.state === 'live') put('live', p.id, 0, p.by);
    for (const b of bars.list) { if (b.platform !== id) continue; if (b.state === 'live') put('bar', b.id, 0, b.by); if (b.state === 'warn') for (const q of this.ctx.physics.current.reach(id, b.id)) { if (q.kind === 'bar' || pans.get(id, q.id)) put(q.kind === 'pan' ? 'live' : 'bar', q.id, b.t + q.t, b.by); } }
    for (const r of bars.runs) {
      if (r.nodes[0].rec.platform.id !== id) continue; r.ahead((kind, rec, t) => put(kind === 'pan' ? 'live' : 'bar', kind === 'pan' ? rec.pan : rec.bar, t, r.by));
      /* brine that will be across while a bar in it is still live */ for (const n of r.nodes) if (n.bar && n.rec.live) for (const q of n.rec.pans) { const p = pans.byRec.get(q); if (p?.state === 'flooding' && p.t < bars.byRec.get(n.rec).t) put('live', p.id, p.t, r.by); }
    } this.hot.set(id, out); return out;
  }
  /** What one sees. The first update() does it, when every model is there. */
  build() { if (!this.looks.length) this.looks.push(new Surface(this.ctx, this), new Glow(this.ctx, this), new Gear(this.ctx, this)); }
  update(dt) { this.build(); if (this.place.on) for (const l of this.looks) l.update(dt); else if (this.shown) for (const l of this.looks) l.hide?.(); this.shown = this.place.on; }
  reset() { const { place } = this; this.earth.clear(); this.api.pans.clear(); this.bars.clear(); this.pipes.clear(); this.motors.clear(); this.station.api.clear(); this.marks.clear(); this.hot.clear(); place.staff(place.on); for (const l of this.looks) l.reset(); }
}
