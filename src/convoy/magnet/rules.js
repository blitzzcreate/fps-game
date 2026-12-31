// The rules of the Lodestar's hazards, without anything to look at: coils, scrap, robots that are dragged, what to keep out of, the compass. Behind both the real ones (index.js) and the stand-in (src/stubs/magnet.js), so that the two cannot mean different things.
import { MAGNET } from '../../world/layout.js'; import { Coils } from './coils.js'; import { Crew } from './crew.js'; import { Place } from './place.js'; import { reach, Scrap } from './scrap.js';
const clamp01 = (v) => Math.min(1, Math.max(0, v)), flat = (a, b, r) => [Math.min(a[0], b[0]) - r, Math.min(a[2], b[2]) - r, Math.max(a[0], b[0]) + r, Math.max(a[2], b[2]) + r];
/** Round the foot of a coil, when it lets go of what it holds, metres. */ export const FOOT = 1.8;

export class Rules {
  /** after(dt): called when everything has moved, and with 0 after every change in between. */
  constructor(ctx, after = () => {}) {
    this.ctx = ctx; const place = (this.place = new Place(ctx)), crew = (this.crew = new Crew(ctx, place)); /** What to keep out of, by section: made once and kept until the next tick or the next change. */ this.hot = new Map();
    const coils = (this.coils = new Coils(ctx, place, { warn: (c) => scrap.warn(c), calm: (c) => scrap.calm(c), start: (c) => scrap.start(c), release: (c) => { /* first: it asks who hangs there */ scrap.release(c); crew.release(c); }, step: (c, dt) => crew.drag(c, dt), changed: () => { this.hot.clear(); after(0); } })), scrap = (this.scrap = new Scrap(ctx, place, (id, n) => coils.get(id, n), (e, c) => crew.holds(e, c)));
    const dial = (this.dial = { /** How far the compass lies, 0..1: a dial and no countdown. */ dev: 1, active: false, to: 1, rate: 0, setDev(v, seconds = 0) { dial.to = clamp01(v); if (seconds > 0) dial.rate = Math.abs(dial.to - dial.dev) / seconds; else dial.dev = dial.to; }, setActive(v = true) { dial.active = !!v; }, clear() { dial.dev = dial.to = 1; dial.rate = 0; dial.active = false; } });
    /** What convoyArt offers of it. */ this.api = { coils: coils.api, scrap: scrap.api, danger: (id) => this.danger(id), lodestar: dial }; const { clear } = coils.api; coils.api.clear = () => { crew.clear(); clear(); scrap.loose(); this.hot.clear(); after(0); };
    ctx.convoy.onTick((dt) => { if (!place.on || !(dt > 0)) return; this.hot.clear(); coils.step(dt); scrap.step(dt); if (dial.dev !== dial.to) { const k = dial.rate * dt; dial.dev += Math.max(-k, Math.min(k, dial.to - dial.dev)); } this.hot.clear(); after(dt); });
  }
  /**
   * What to keep out of: [{kind: 'lane' | 'heap' | 'plating', id, coil, rect: [x0, z0, x1, z1] | ring: [x, z, r], t (seconds until it comes, 0: it is there), by}] on the platform. The same array until something changes.
   * A lane goes up and down as well: `line` [x, y, z, x, y, z] and `r` say where it really is. Plating is there to be fallen off: t is when it lets go.
   */
  danger(id) {
    let out = this.hot.get(id); if (out) return out; this.hot.set(id, (out = [])); for (const c of this.coils.list) {
      if (c.platform !== id || c.state === 'off') continue; const soon = c.state === 'on' && c.t < MAGNET.blink; let heap = null;
      for (const s of this.scrap.of(c)) {
        if (s.state === 'flying' || (c.state === 'warn' && s.state !== 'falling')) { const a = s.at.toArray(), r = reach(s); out.push({ kind: 'lane', id: s.id, coil: c.id, rect: flat(a, c.def.at, r), line: [...a, ...c.def.at], r, t: c.state === 'warn' ? Math.max(0, c.t) : 0, by: c.by }); }
        else if (s.state === 'falling' || (s.state === 'held' && soon)) { const t = s.state === 'held' ? c.t : 0; if (!heap) out.push((heap = { kind: 'heap', id: c.id, coil: c.id, ring: [c.def.foot[0], c.def.foot[2], FOOT], t, by: c.by })); else heap.t = Math.min(heap.t, t); }
      }
      if (soon) for (const q of c.rec.plating) { const b = q.def.box; out.push({ kind: 'plating', id: q.plating, coil: c.id, rect: flat(b, b.slice(3), 0), t: c.t, by: c.by }); }
    } return out;
  }
  reset() { this.coils.api.clear(); this.scrap.clear(); this.dial.clear(); this.hot.clear(); this.place.staff(this.place.on); }
}
