// The stones: rain wears them in a minute and a half, a stream in two seconds, dry they stay as they are; a mason or a script takes them down or lays them again. Every change of stage goes through ctx.physics.melt, which moves the collider.
import { KD, MELT } from '../../world/layout.js'; import { STAGES } from '../../core/melt.js'; import { clamp01 } from '../../core/math.js'; import { middle, rectOf } from './place.js';
/** A stage is a third of the way from whole (0) to gone (1). */ export const stageOf = (w) => STAGES[Math.min(3, Math.floor(w * 3 + 1e-6))], wearOf = (stage) => STAGES.indexOf(stage) / 3, restOf = (d) => d.rest ?? 'whole';

export class Stones {
  /** over: (stone) => the spout that runs over it now, or null; floor: (stone) => its slab has gone; dry: () => the rain has stopped for good. */
  constructor(ctx, place, { over, floor, dry }) {
    Object.assign(this, { ctx, place, over, floor, dry }); const M = (this.M = ctx.physics.melt); this.frozen = false; /** Sections without a roof, and how much faster it rains there. */ this.deluge = new Map(); /** Told after relay(). */ this.laid = () => {};
    /** wear: 0 whole .. 1 gone; wet: 0 | 'rain' | 'stream'; to, rate: where a script or a mason is taking it; cracked: it has said that it goes. */
    this.list = place.Ps.flatMap((P) => P.def.stones.map((d) => ({ id: d.id, platform: P.id, kind: d.kind, stage: restOf(d), wear: wearOf(restOf(d)), wet: 0, open: d.open, def: d, P, rec: M.stone(P.id, d.id), by: null, to: null, rate: 0, cracked: false })));
    this.byRec = new Map(this.list.map((s) => [s.rec, s])); this.byName = new Map(this.list.map((s) => [`${s.platform}/${s.id}`, s])); M.onChange((rec, from) => this._changed(rec, from)); const me = this;
    this.api = {
      list: this.list, get: (id, sid) => me.get(id, sid), /** Nothing melts by itself. */ get frozen() { return me.frozen; },
      /** Take a stone to a stage, down or up, over so many seconds (0: at once). It does not come back where somebody stands. */ set: (id, sid, stage, o) => me.set(me.get(id, sid), stage, o),
      /** All whole again (or as they rest), and what hung on them hangs. */ relay: (id = null) => me.relay(id), freeze: (on = true) => { me.frozen = !!on; },
      /** The roof of a section is off: every stone in it is out in the rain, and that comes down so many times as hard. 0 or 1 ends it. */ deluge: (id, k = MELT.deluge) => { if (k > 1) me.deluge.set(id, k); else me.deluge.delete(id); M.sky(id, k > 1); },
      /** Seconds until it has gone, as things stand (Infinity: nothing wears it). */ left: (s) => me.left(s), clear: () => me.clear(),
    };
  }
  get(id, sid) { return this.byName.get(`${id}/${sid}`) ?? null; }
  /** What the events of a stone say. */
  _say(s) { const b = s.def.box; return { platform: s.platform, stone: s.id, kind: s.kind, stage: s.stage, by: s.rec.by, pos: this.place.world(s.P, ...middle(b)), size: [b[3] - b[0], b[4] - b[1], b[5] - b[2]] }; }
  _top(s) { const [x, , z] = middle(s.def.box); return { platform: s.platform, stone: s.id, by: s.rec.by, pos: this.place.world(s.P, x, KD, z), rect: rectOf(s.def.box) }; }
  _changed(rec, from) {
    const s = this.byRec.get(rec); if (!s) return; s.stage = rec.stage; if (rec.by === null) return; /* laid again by a reset: nobody hears of it */ const { place } = this;
    if (STAGES.indexOf(rec.stage) < STAGES.indexOf(from)) { place.emit('stone:laid', this._say(s)); return; }
    place.emit('stone:stage', this._say(s)); if (rec.stage !== 'gone') return; place.emit('stone:gone', this._say(s)); if (s.kind === 'slab') { place.emit('floor:gone', this._top(s)); this.floor(s); }
  }

  set(s, stage, { seconds = 0, by = 'script' } = {}) {
    if (!s || !this.place.on || !STAGES.includes(stage)) return false; s.by = by; const to = wearOf(stage); if (seconds > 0) { s.to = to; s.rate = Math.abs(to - s.wear) / seconds; return true; }
    if (to < s.wear && s.stage === 'gone' && this.place.busy(s.P, s.def.box)) { s.to = to; s.rate = 1e3; return true; } s.to = null; s.wear = to; this.M.set(s.rec, stage, by); return true;
  }
  step(dt) { for (const s of this.list) this._step(s, dt); }
  _step(s, dt) {
    const g = s.stage === 'gone' ? null : this.over(s); s.wet = g ? 'stream' : s.stage !== 'gone' && !this.dry() && this.M.rained(s.rec) ? 'rain' : 0; this.M.soak(s.rec, s.wet === 'stream');
    if (s.to !== null) { const d = s.to - s.wear, step = s.rate * dt; if (d < 0 && s.stage === 'gone' && this.place.busy(s.P, s.def.box)) return; s.wear += Math.max(-step, Math.min(step, d)); if (Math.abs(s.to - s.wear) < 1e-6) { s.wear = s.to; s.to = null; } }
    else if (this.frozen) return;
    else if (g) { s.by = g.by; s.wear += dt / MELT.stream; }
    else if (s.wet === 'rain') { const k = this.deluge.get(s.platform) ?? 1, l = this.place.player(s.P), [x, , z] = middle(s.def.box); if (k > 1 || Math.hypot(l.x - x, l.z - z) < MELT.near) { s.by = k > 1 ? 'crown' : 'rain'; s.wear += (dt * k) / MELT.rain; } }
    if (s.kind === 'slab' && g && !s.cracked && (1 - s.wear) * MELT.stream <= MELT.crack) { s.cracked = true; this.place.emit('floor:crack', { ...this._top(s), by: s.by, time: MELT.crack }); }
    s.wear = clamp01(s.wear); if (s.wear < 0.66) s.cracked = false; const want = stageOf(s.wear); if (want !== s.rec.stage && s.rec.next !== want) this.M.set(s.rec, want, s.by ?? 'script');
  }
  left(s) { if (s.stage === 'gone') return 0; const d = 1 - s.wear; if (s.to !== null) return s.to >= 1 ? d / Math.max(s.rate, 1e-6) : Infinity; if (this.frozen) return Infinity; if (s.wet === 'stream') return d * MELT.stream; return s.wet === 'rain' ? (d * MELT.rain) / (this.deluge.get(s.platform) ?? 1) : Infinity; }
  relay(id = null) { this.M.relay(id); for (const s of this.list) if (!id || s.platform === id) { s.wear = wearOf(restOf(s.def)); s.to = null; s.wet = 0; s.by = null; s.cracked = false; s.stage = s.rec.stage; } this.laid(id); }
  clear() { this.frozen = false; for (const id of [...this.deluge.keys()]) this.api.deluge(id, 0); this.relay(); }
}
