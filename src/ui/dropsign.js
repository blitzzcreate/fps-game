// Beside the crosshair while the player looks at a release plate. A bucket's: a tub that tips, and a tick when something hostile stands where its load would land.
// In the pit: the yield plate of a prop and the switch of a belt (pitsign.js), with a cross when the player would be hit.
// The brake plate of a hoist car: the same tick for its pit, an arrow up when the player stands on its counterweight, a lock while the plate answers to nobody.
import { Vector3 } from 'three'; import { LIFT } from '../world/layout.js';
import { damp } from '../core/math.js'; import { setText, svg, toggle } from './dom.js'; import { pitInSight, pitState, pitWords } from './pitsign.js';

const REACH = 70, SALT = 2.4 /* metres round the landing point */, VAULT = 2.2 /* half the Paymaster */, _v = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3();
/** The plate in world space. */
const plate = (b, out) => { const m = b.vehicle?.marker?.('plate')?.pos; return m ? out.copy(b.pos).add(m) : out.copy(b.pos).setY(b.pos.y - 0.3); };
/** How far off the crosshair a plate is: 0 dead on, 1 as far as counts (about a hand's width close by, a little more far off), Infinity when it is out of reach or something solid hides it. */
export function aim(ctx, eye, dir, at, limit) {
  _v.copy(at).sub(eye); const d = _v.length(); if (d > REACH || d < 0.2) return Infinity; const s = Math.acos(Math.min(1, _v.dot(dir) / d)) / Math.max(0.022, Math.atan2(0.6, d)); if (s >= limit) return Infinity;
  return ctx.physics.raycast(eye, _v.divideScalar(d), Math.max(0.1, d - 0.4), { solidOnly: true }) ? Infinity : s;
}
/**
 * The bucket whose release plate is in the crosshair and could be shot now, or null.
 * Something solid in front hides it, its own tub too. The one the player rides does not count: its plate is in their face the whole way.
 */
export function plateInSight(ctx, eye, dir) {
  if (ctx.convoy.train !== 4) return null; let best = null, bs = 1; const mine = ctx.player.body?.platform;
  for (const b of ctx.convoyArt.ropeway?.buckets ?? []) {
    if (!b.full || b.state !== 'riding' || b.target?.alive === false || b.vehicle === mine) continue; const s = aim(ctx, eye, dir, plate(b, _q), bs); if (s < bs) { bs = s; best = b; }
  } return best;
}
/** Would its load hit something hostile now? The ropeway knows about robots; the Paymaster is too big to be one. */
export function onTarget(ctx, b) {
  const R = ctx.convoyArt.ropeway, at = R?.below?.(b, _p); if (!at) return false; const near = (x, y, z, r) => Math.hypot(x - at.x, z - at.z) <= r && Math.abs(y - at.y) < 3.5, B = ctx.paymaster;
  if (B?.active && !B.dying) { const c = B.center ?? B.pos; if (c && Math.hypot(c.x - at.x, c.z - at.z) <= SALT + VAULT) return true; }
  if (R.under) return R.under(b) > 0; for (const e of ctx.enemies.list ?? []) { if (e.alive === false || !e.pos) continue; e.platform ? e.platform.toWorld(e.pos, _d) : _d.copy(e.pos); if (near(_d.x, _d.y, _d.z, SALT)) return true; } return false;
}
/** The hoist car whose brake plate is in the crosshair, locked or not, or null. Not one that is already falling, lies in its pit or is being wound up, and not the one the player rides. */
export function brakeInSight(ctx, eye, dir) {
  if (ctx.convoy.train !== 5) return null; let best = null, bs = 1; const mine = ctx.player.body?.platform;
  for (const c of ctx.convoyArt.hoists?.cars ?? []) { const h = c.hoist; if (!h || h.kind === 'paternoster' || !/^(running|held)$/.test(h.state) || !/^(riding|dwell)$/.test(c.state) || !c.vehicle || c.vehicle === mine) continue; const s = aim(ctx, eye, dir, plate(c, _q), bs); if (s < bs) { bs = s; best = c; } } return best;
}
/** What the marker says about a car: 'locked', 'guard' (an usher's guard covers the plate from where the player looks), 'up' (the player stands on its weight), 'hit' (something hostile is in its pit) or '' (nobody is). */
export function brakeState(ctx, c) { const h = c.hoist, w = h.weight?.vehicle; return h.locked ? 'locked' : ctx.convoyArt.hoists.guarded?.(c, ctx.player.eyePos) ? 'guard' : w && ctx.player.body?.platform === w ? 'up' : inPit(ctx, c) ? 'hit' : ''; }
/** The Chairman is the building: a governor in the pit, a hand reaching into the hoistway, and in the last phase the Chair itself behind hoist j all want the car. */
function inPit(ctx, c) {
  const H = ctx.convoyArt.hoists, at = H.below?.(c, _p); if (!at) return false; const B = ctx.chairman, id = c.hoist.id; if (B?.active && !B.dying && c.platform === 'boardroom') { const l = B.targetParts ?? []; if (l.includes(`governor_${id}`) || (B.phase === 3 && id === 'j' && !B.staggered)) return true; for (const n of l) { if (!HAND.test(n)) continue; const q = B.rig?.at?.(n, _d); if (q && Math.hypot(q.x - at.x, q.z - at.z) <= LIFT.strike && q.y < c.pos.y) return true; } }
  if (H.under) return H.under(c) > 0; for (const e of ctx.enemies.list ?? []) { if (e.alive === false || !e.pos) continue; e.platform ? e.platform.toWorld(e.pos, _d) : _d.copy(e.pos); if (Math.hypot(_d.x - at.x, _d.z - at.z) <= LIFT.strike && Math.abs(_d.y - at.y) < 3) return true; } return false;
}
const HAND = /^(wrist|elbow|hand|housing)/, /** What is written under the title. */ SAYS = { locked: 'Not now', guard: 'Usher in the way', up: 'Takes you up', hit: 'On target', '': 'Nobody under it' };

const pic = (d, w, cls = '') => svg(`g.way.on${cls}`, svg('path.o', { d, 'stroke-width': w + 3 }), svg('path.l', { d, 'stroke-width': w }));
export class DropSign {
  constructor(ctx, root) {
    this.ctx = ctx; this.title = svg('text', { x: 26, y: -3 }); this.sub = svg('text.sub', { x: 26, y: 16 }); this.tick = pic('M-13 9L-3 20L16 -8', 5, '.tick');
    this.slab = svg('g.slab', pic('M-14 -18H14L9 -8H-9Z', 2.8), pic('M0 -2V17M-7 10L0 18L7 10', 2.8)); this.strap = svg('g.strap', pic('M-14 -7H9M3 -13L10 -7L3 -1', 2.8), pic('M14 9H-9M-3 3L-10 9L-3 15', 2.8)); this.cross = pic('M-11 -11L11 11M11 -11L-11 11', 5, '.cross');
    this.tub = svg('g.tub', pic('M0 -20V-12M-11 -9L6 -15L11 -2L-6 4Z', 2.8), pic('M-9 12V20M-1 10V22M7 8V16', 2.4)); this.cage = svg('g.cage', pic('M-9 -20V-4H9V-20M-9 -12H9', 2.8), pic('M0 3V19M-7 12L0 20L7 12', 2.8)); this.up = pic('M0 20V-16M-12 -5L0 -18L12 -5', 5, '.up'); this.lock = svg('g.lock', pic('M-7 -2V-9A7 7 0 0 1 7 -9V-2', 3), pic('M-11 -2H11V15H-11ZM0 4V9', 3));
    this.el = svg('g.road.drop', { transform: 'translate(62 44)', opacity: '0' }, (this.plate = svg('rect.plate', { x: -21, y: -26, width: 176, height: 52 })), this.tub, this.cage, this.slab, this.strap, this.tick, this.cross, this.up, this.lock, this.title, this.sub); root.append(this.el); this.clear(); ctx.events.on('chairman:lock', () => (this.t = 0)); // he locks a plate while one is aiming at it: say so in the same frame
  }
  clear() { this.t = 0; this.a = 0; /** The bucket or the hoist car whose plate is in the crosshair. */ this.at = null; this.state = ''; this._o = '0'; this.el.setAttribute('opacity', '0'); }
  /** at: {bay, prop, dist} or {belt, dist}. */
  _pit(p) { this.at = pitInSight(this.ctx, p.eyePos, p.forward, aim); if (!this.at) return; const q = this.at.prop?.pos; this.at.dist = q ? q.distanceTo(p.body.pos) : 0; this.state = pitState(this.ctx, this.at); this.words = pitWords(this.ctx, this.at, this.state); }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = p.alive && !p.mounted && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live) this.at = null; else if ((this.t -= dt) <= 0) { this.t = 0.08; this.lift = ctx.convoy.train === 5; this.pit = ctx.convoy.train === 6; if (this.pit) this._pit(p); else { this.at = (this.lift ? brakeInSight : plateInSight)(ctx, p.eyePos, p.forward); if (this.at) this.state = this.lift ? brakeState(ctx, this.at) : onTarget(ctx, this.at) ? 'hit' : ''; } }
    this.a = damp(this.a, this.at ? 1 : 0, this.at ? 22 : 12, dt); const o = this.a < 0.02 ? '0' : this.a.toFixed(2); if (o !== this._o) { this._o = o; this.el.setAttribute('opacity', o); } if (!this.at) return; for (const k of ['hit', 'up', 'locked', 'under']) toggle(this.el, k, this.state === k); toggle(this.el, 'cab', this.lift); toggle(this.el, 'bay', !!this.at.bay); toggle(this.el, 'belt', !!this.at.belt); if (!this.pit) this.plate.setAttribute('width', '176'); if (this.at.bay || this.at.belt) { const [a, b] = this.words; this.plate.setAttribute('width', this.at.belt ? '226' : '190'); setText(this.title, a); setText(this.sub, b); return; } setText(this.title, !this.lift ? 'DROP THE SALT' : this.state === 'locked' ? 'LOCKED' : 'DROP THE CAR'); setText(this.sub, SAYS[this.state]);
  }
}
