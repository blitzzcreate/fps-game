// The yard's own hazards (train 3, the Terminus): points, the wagons that roll through them, and live rail. Contract: section 15 of docs/ARCHITECTURE.md.
import './materials.js';
import { Road } from './path.js'; import { Points } from './points.js'; import { Signals } from './signals.js'; import { Wagons } from './wagons.js'; import { LiveRail } from './live.js';

/** Everything known about the roads of one section: each `enter` track with its points and the two ways on from there. */
function roadsOf(platform) {
  const { tracks = [], points = [] } = platform.def, by = new Map(tracks.map((t) => [t.id, t])), out = [];
  for (const t of tracks) if (t.enter) {
    const pt = points.find((p) => p.from === t.id) ?? null, ways = pt ? pt.routes.map((id) => by.get(id)) : [t];
    out.push({ id: t.id, platform, pt, ways: ways.map((w) => {
      const road = new Road(pt ? [...t.pts, ...w.pts.slice(1)] : t.pts), L = road.length, exit = w.end === 'exit', way = { id: w.id, road, exit, relay: w.relay ?? null, fork: pt ? road.nearest(...pt.at).s : Infinity, stop: L };
      if (!exit) { // the front stops at the face of the buffer
        const end = road.at(L), d = road.dir(L), b = platform.colliders.filter((c) => c.kind === 'buffer').map((c) => ({ c, k: (c.center.x - end.x) * d.x + (c.center.z - end.z) * d.z, off: Math.abs((c.center.x - end.x) * d.z - (c.center.z - end.z) * d.x) })).filter((q) => q.off < 1.5 && q.k > -1 && q.k < 4).sort((p, q) => p.k - q.k)[0];
        way.stop = L + (b ? b.k - (Math.abs(d.x) * b.c.half.x + Math.abs(d.z) * b.c.half.z) : 0.7) - 3.4;
      } return way; }) });
  }
  return out;
}

export class Yard {
  constructor(ctx, arts) {
    this.ctx = ctx; this.arts = arts.filter((a) => a.platform.def.tracks); this.roads = this.arts.flatMap((a) => roadsOf(a.platform)); const lamps = arts[0]?.lamps ?? null;
    this._points = new Points(ctx, this, lamps); this._signals = new Signals(ctx, this, lamps); this._wagons = new Wagons(ctx, this, lamps); this._live = new LiveRail(ctx, this.arts, lamps);
    this.points = this._points.api; this.wagons = this._wagons.api; this.live = this._live.api; ctx.events.on('convoy:train', () => this.reset());
  }
  get on() { return this.ctx.convoy.train === 3; }
  road(platformId, track) { return this.roads.find((r) => r.platform.id === platformId && r.id === track) ?? null; }
  build() {
    this._points.build(); this._signals.build(); this._wagons.build(); this._live.build();
    // Colliders that this module draws itself: no plain boxes for them.
    for (const a of this.arts) { a.dyn = a.dyn.filter((d) => { if (d.c.kind !== 'wagon') return true; d.o.removeFromParent(); return false; }); a.root?.traverse((o) => { if (o.isMesh && /^block_(lever|live)$/.test(o.material?.name)) o.visible = false; }); }
    this.reset();
  }
  update(dt) { if (!this.on) return; this._points.update(dt); if (dt > 0) { this._wagons.update(dt); this._live.update(dt); } this._signals.update(dt); }
  reset() { this._wagons.reset(); this._points.reset(); this._live.reset(); this._signals.reset(); }
}
