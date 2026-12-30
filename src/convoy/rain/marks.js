// The marks on the floor: a ring where a stream comes down, a frame round every slab it will take, a ring under every load that will fall. They go by danger(), so they never say anything else than the robots know. While a stream runs its ring stays: that is how far it reaches.
/** So much a time may slip before a mark is laid anew. */ const LATE = 0.1;

export class Marks {
  constructor(place, spouts, danger) { this.place = place; this.spouts = spouts; this.danger = danger; /** `${platform}/${kind}/${id}` -> {t (left), by, run, handle, seen}. */ this.all = new Map(); }
  sync(dt = 0) {
    for (const m of this.all.values()) { m.t -= dt; m.seen = false; }
    if (this.place.on) for (const P of this.place.Ps) for (const d of this.danger(P.id)) {
      const key = `${P.id}/${d.kind}/${d.id}`, run = d.t <= 0; let { t } = d; if (run) { const g = d.kind === 'stream' ? this.spouts.get(P.id, d.id) : null; if (g?.state !== 'running') continue; t = g.t; }
      let m = this.all.get(key); if (m && (m.run !== run || m.by !== d.by || Math.abs(m.t - t) > LATE)) { this._drop(key, m); m = null; }
      if (!m) { const handle = d.ring ? this.place.ring(P, d.ring, t, d.by) : this.place.frame(P, d.rect, t, d.by); if (run) handle?.set?.({ progress: 0 }); /* a plain ring: nothing fills up any more */ this.all.set(key, (m = { by: d.by, run, handle })); } m.t = t; m.seen = true;
    }
    for (const [key, m] of this.all) if (!m.seen) this._drop(key, m);
  }
  _drop(key, m) { m.handle?.stop?.(); this.all.delete(key); }
  clear() { for (const [key, m] of this.all) this._drop(key, m); }
}
