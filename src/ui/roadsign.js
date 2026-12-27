// Which way a set of points lies, shown beside the crosshair while the player looks at its lever: a small fork with the way that is set in amber.
import { Vector3 } from 'three';
import { damp } from '../core/math.js'; import { setText, svg, toggle } from './dom.js';

const REACH = 60, PLATE = 1.85 /* height of the amber plate over the floor */, _v = new Vector3();
/**
 * The set of points whose lever is in the crosshair: {platform, def, d} or null. Within a hand's width of the plate close by, a little more generous far off.
 * Something solid in front hides it; the lever's own collider does not count.
 */
export function leverAt(ctx, eye, dir) {
  if (ctx.convoy.train !== 3) return null; let best = null, bs = 1;
  for (const P of ctx.convoy.trainCars()) { if (!P.enabled) continue; for (const def of P.def.points ?? []) {
    const c = P.collider(def.lever)?.center; if (!c) continue; P.toWorld(_v.set(c.x, P.size[1] + PLATE, c.z), _v).sub(eye); const d = _v.length(); if (d > REACH || d < 0.2) continue; const off = Math.acos(Math.min(1, _v.dot(dir) / d)), s = off / Math.max(0.022, Math.atan2(0.6, d)); if (s >= bs) continue;
    const hit = ctx.physics.raycast(eye, _v.divideScalar(d), Math.max(0.1, d - 0.7), { solidOnly: true }); if (hit) continue; bs = s; best = { platform: P.id, def, d };
  } } return best;
}
/** What the sign says. eta: seconds until something is on the road. */
export function wording(state, eta) { return { title: state ? 'SPUR' : 'MAIN ROAD', text: eta < 90 ? (eta < 0.5 ? 'Wagon on it now' : `Wagon in ${Math.ceil(eta)} s`) : state ? 'Ends at the buffer' : 'Leaves the yard' }; }

const way = (d) => svg('g.way', svg('path.o', { d, 'stroke-width': 6.4 }), svg('path.l', { d, 'stroke-width': 3.4 }));
export class RoadSign {
  constructor(ctx, root) { this.ctx = ctx; this.ways = [way('M0 16V-18'), way('M0 6C0 -4 14 -6 14 -18')]; this.title = svg('text', { x: 26, y: -3 }); this.sub = svg('text.sub', { x: 26, y: 16 }); this.el = svg('g.road', { transform: 'translate(62 44)', opacity: '0' }, ...this.ways, this.title, this.sub); root.append(this.el); this.t = 0; this.a = 0; /** The points in the crosshair. */ this.at = null; this.state = null; }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = p.alive && !p.mounted && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live) this.at = null; else if ((this.t -= dt) <= 0) { this.t = 0.08; this.at = leverAt(ctx, p.eyePos, p.forward); }
    this.a = damp(this.a, this.at ? 1 : 0, this.at ? 22 : 12, dt); const o = this.a < 0.02 ? '0' : this.a.toFixed(2); if (o !== this._o) { this._o = o; this.el.setAttribute('opacity', o); } if (!this.at) return;
    const { platform, def } = this.at, A = ctx.convoyArt, state = A.points?.state?.(platform, def.id) ?? 0, eta = A.wagons?.eta?.(platform, def.from) ?? Infinity, w = wording(state, eta);
    if (state !== this.state) { this.state = state; this.ways.forEach((n, i) => toggle(n, 'on', i === state)); this.el.insertBefore(this.ways[state], this.title); } setText(this.title, w.title); setText(this.sub, w.text); toggle(this.el, 'due', eta < 90);
  }
}
