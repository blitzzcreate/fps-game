// Beside the crosshair while the player looks at the release plate of a bucket: a tub that tips, and a tick when something hostile stands where its load would land.
import { Vector3 } from 'three';
import { damp } from '../core/math.js'; import { setText, svg, toggle } from './dom.js';

const REACH = 70, SALT = 2.4 /* metres round the landing point */, VAULT = 2.2 /* half the Paymaster */, _v = new Vector3(), _d = new Vector3(), _p = new Vector3();
/** The plate in world space. */
const plate = (b, out) => { const m = b.vehicle?.marker?.('plate')?.pos; return m ? out.copy(b.pos).add(m) : out.copy(b.pos).setY(b.pos.y - 0.3); };
/**
 * The bucket whose release plate is in the crosshair and could be shot now, or null. About a hand's width of tolerance close by, a little more far off.
 * Something solid in front hides it, its own tub too. The one the player rides does not count: its plate is in their face the whole way.
 */
export function plateInSight(ctx, eye, dir) {
  if (ctx.convoy.train !== 4) return null; let best = null, bs = 1; const mine = ctx.player.body?.platform;
  for (const b of ctx.convoyArt.ropeway?.buckets ?? []) {
    if (!b.full || b.state !== 'riding' || b.target?.alive === false || b.vehicle === mine) continue; plate(b, _v).sub(eye); const d = _v.length(); if (d > REACH || d < 0.2) continue; const s = Math.acos(Math.min(1, _v.dot(dir) / d)) / Math.max(0.022, Math.atan2(0.6, d)); if (s >= bs) continue;
    if (ctx.physics.raycast(eye, _v.divideScalar(d), Math.max(0.1, d - 0.4), { solidOnly: true })) continue; bs = s; best = b;
  } return best;
}
/** Would its load hit something hostile now? The ropeway knows about robots; the Paymaster is too big to be one. */
export function onTarget(ctx, b) {
  const R = ctx.convoyArt.ropeway, at = R?.below?.(b, _p); if (!at) return false; const near = (x, y, z, r) => Math.hypot(x - at.x, z - at.z) <= r && Math.abs(y - at.y) < 3.5, B = ctx.paymaster;
  if (B?.active && !B.dying) { const c = B.center ?? B.pos; if (c && Math.hypot(c.x - at.x, c.z - at.z) <= SALT + VAULT) return true; }
  if (R.under) return R.under(b) > 0; for (const e of ctx.enemies.list ?? []) { if (e.alive === false || !e.pos) continue; e.platform ? e.platform.toWorld(e.pos, _d) : _d.copy(e.pos); if (near(_d.x, _d.y, _d.z, SALT)) return true; } return false;
}

const pic = (d, w, cls = '') => svg(`g.way.on${cls}`, svg('path.o', { d, 'stroke-width': w + 3 }), svg('path.l', { d, 'stroke-width': w }));
export class DropSign {
  constructor(ctx, root) {
    this.ctx = ctx; this.title = svg('text', { x: 26, y: -3, text: 'DROP THE SALT' }); this.sub = svg('text.sub', { x: 26, y: 16 }); this.tick = pic('M-13 9L-3 20L16 -8', 5, '.tick');
    this.tub = svg('g.tub', pic('M0 -20V-12M-11 -9L6 -15L11 -2L-6 4Z', 2.8), pic('M-9 12V20M-1 10V22M7 8V16', 2.4)); this.el = svg('g.road.drop', { transform: 'translate(62 44)', opacity: '0' }, svg('rect.plate', { x: -21, y: -26, width: 176, height: 52 }), this.tub, this.tick, this.title, this.sub); root.append(this.el); this.clear();
  }
  clear() { this.t = 0; this.a = 0; /** The bucket whose plate is in the crosshair. */ this.at = null; this.on = false; this._o = '0'; this.el.setAttribute('opacity', '0'); }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = p.alive && !p.mounted && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live) this.at = null; else if ((this.t -= dt) <= 0) { this.t = 0.08; this.at = plateInSight(ctx, p.eyePos, p.forward); if (this.at) this.on = onTarget(ctx, this.at); }
    this.a = damp(this.a, this.at ? 1 : 0, this.at ? 22 : 12, dt); const o = this.a < 0.02 ? '0' : this.a.toFixed(2); if (o !== this._o) { this._o = o; this.el.setAttribute('opacity', o); } if (!this.at) return; toggle(this.el, 'hit', this.on); setText(this.sub, this.on ? 'On target' : 'Nobody under it');
  }
}
