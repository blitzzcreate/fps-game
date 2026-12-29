// Ballast: ten-tonne blocks of salt out of the belly. A bay opens, a circle lies where the block will come through the skiff's deck, and it falls: on the deck, through a robot, or 400 m onto Basin Nine.
import { Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { BALLAST, SKIFF } from '../../world/layout.js'; import { WAX, feetOf, live } from './place.js';
/** m/s2, and the most a block falls at. */ const PULL = 20, MOST = 60;
/** Seconds between two blocks that come through different halves of the deck: time to cross over; and between two out of the same bay. */ const CROSS = 1.6, NEXT = 0.6;
const _l = new Vector3(), _p = new Vector3();
/** Seconds to fall h metres. */ const drop = (h) => { const h1 = (MOST * MOST) / (2 * PULL); return h <= 0 ? 0 : h < h1 ? Math.sqrt((2 * h) / PULL) : MOST / PULL + (h - h1) / MOST; };

export class Ballast {
  constructor(ctx, place) {
    this.ctx = ctx; this.place = place; /** Blocks in a bay that opens (t > 0: seconds left) or in the air. pos: the middle of the underside. */ this.blocks = [];
    this.bays = place.Ps.flatMap((P) => P.markersOf('ballast').map((m) => ({ id: m.name, platform: P.id, pos: P.toWorld(m.pos, new Vector3()), /** 0..1: how far its doors stand open; the lamp is on while that is more than 0. */ open: 0, hold: 0 })));
    const me = this; this.api = { bays: this.bays, blocks: this.blocks, drop: (id, o) => me.drop(id, o), clear: () => me.clear() };
  }
  /** Is a world point over her deck, give or take pad? */
  _over(p, pad) { const D = this.ctx.convoy.skiff.platform; return D.enabled && p.y > D.position.y && Math.abs(p.x - D.position.x) < SKIFF.w / 2 + pad && Math.abs(p.z - D.position.z) < SKIFF.l / 2 + pad; }
  _left(q) { const D = this.ctx.convoy.skiff.platform, h = q.pos.y - D.position.y; return q.t > 0 ? q.t + drop(h) : Math.max(0, h) / Math.max(q.v, 10); }

  /** Half of the deck is always safe: a block for the other half waits until one has had time to cross over, its warning is that much longer. */
  drop(id, { warn = BALLAST.warn } = {}) {
    const bay = this.bays.find((x) => x.id === id); if (!bay || !this.place.on) return null; const q = { bay: id, pos: bay.pos.clone(), t: warn, v: 0, gone: false, /** Of the warning, all of it. */ warn, /** For the art: how it turns, rad/s. */ spin: (Math.random() - 0.5) * 0.7, tele: null, hit: null };
    if (this._over(q.pos, 0.4)) for (let again = true, i = 0; again && i < 12; i++) { again = false; const mine = this._left(q); for (const o of this.blocks) if (!o.gone && this._over(o.pos, 0.4)) { const his = this._left(o), gap = o.bay === id ? NEXT : CROSS; if (Math.abs(mine - his) < gap - 0.01) { q.t += his + gap - mine; again = true; break; } } }
    q.warn = q.t; bay.hold = q.t + 0.9; this.blocks.push(q); this._mark(q); this.place.emit('ballast:warn', { bay: id, pos: q.pos.clone(), time: q.t }); return q;
  }
  clear() { for (const q of this.blocks) { q.gone = true; this._unmark(q); } this.blocks.length = 0; for (const b of this.bays) b.open = b.hold = 0; }

  _unmark(q) { q.tele?.stop?.(); q.tele = null; }
  /** The circle rides with her deck but stays under the block, whichever way she goes. */
  _mark(q) {
    if (!this._over(q.pos, 0.4)) return this._unmark(q); const D = this.ctx.convoy.skiff.platform, x = q.pos.x - D.position.x, z = q.pos.z - D.position.z; if (q.tele && Math.hypot(x - q.x, z - q.z) < 0.15) return;
    q.x = x; q.z = z; const pos = D.toWorld(_p.set(x, 0.03, z), new Vector3()); if (q.tele) q.tele.set?.({ pos, radius: BALLAST.r }); else q.tele = this.place.circle(D, pos, BALLAST.r, Math.max(0.1, this._left(q)), WAX);
  }

  step(dt) {
    for (const b of this.bays) { b.hold = Math.max(0, b.hold - dt); b.open = b.hold > 0 ? Math.min(1, b.open + dt / 0.5) : Math.max(0, b.open - dt / 0.8); }
    const { blocks } = this; for (let i = blocks.length - 1; i >= 0; i--) { const q = blocks[i]; if (!q) continue; /* somebody who heard of a hit has cleared them */ this._fall(q, dt); if (!q.gone) this._mark(q); else { this._unmark(q); const at = blocks.indexOf(q); if (at >= 0) blocks.splice(at, 1); } }
  }
  _fall(q, dt) {
    if (q.t > 0) { if ((q.t -= dt) > 0) return; dt = -q.t; q.t = 0; this.place.emit('ballast:fall', { block: q, pos: q.pos.clone() }); if (q.gone || !dt) return; }
    const D = this.ctx.convoy.skiff.platform, y0 = q.pos.y, v0 = q.v; q.v = Math.min(MOST, v0 + PULL * dt); const y1 = y0 - ((v0 + q.v) / 2) * dt, deck = D.enabled ? D.position.y : -Infinity, struck = y0 >= deck && y1 < deck && this._over(q.pos, 0.4); q.pos.y = struck ? deck : y1;
    this._robots(q, y0, q.pos.y); if (q.gone) return; if (struck) { q.gone = true; const hits = this._player(q, D) + (q.hit?.size ?? 0); this.ctx.cameraRig?.shake?.(0.6, { pos: q.pos, radius: 14 }); this.place.emit('ballast:hit', { pos: q.pos.clone(), what: 'skiff', hits }); }
    else if (q.pos.y <= 0) { q.gone = true; this.place.emit('ballast:land', { pos: q.pos.clone().setY(0) }); }
  }
  /** Whoever is on her deck, or just above it, within reach of the block: knocked aside, towards the half that is safe. */
  _player(q, D) {
    const { ctx } = this, b = this.place.body; if (!b || !live(ctx)) return 0; const dx = b.pos.x - q.pos.x, dz = b.pos.z - q.pos.z, y = b.pos.y - D.position.y; if (y < -0.5 || y > 2.5 || Math.hypot(dx, dz) >= BALLAST.r + b.radius || Math.abs(b.pos.x - D.position.x) > SKIFF.w / 2) return 0;
    const dir = new Vector3(dx * 0.35, 0, dz); /* along the deck, not over the plates */ if (dir.lengthSq() < 0.01) dir.set(0, 0, Math.sign(D.position.z - q.pos.z) || 1); dir.normalize(); const point = b.pos.clone(); point.y += 1.3;
    ctx.player.damage(BALLAST.player, { amount: BALLAST.player, weapon: 'ballast', type: 'melee', team: TEAM.NEUTRAL, source: 'ballast', zone: 'body', impulse: 6, point, normal: new Vector3(0, 1, 0), dir, origin: q.pos.clone() }); if (ctx.player.alive) ctx.player.knockback?.(dir.clone().multiplyScalar(4).setY(2)); return 1;
  }
  /** Robots it meets on the way: the wasps under the hull, whoever hangs off it. Each once. */
  _robots(q, y0, y1) {
    let hit = null; for (const e of this.ctx.enemies?.list ?? []) { if (!e.alive || !e.root || !e.platform?.enabled || q.hit?.has(e)) continue; e.platform.toWorld(feetOf(e, _l), _p); if (Math.hypot(_p.x - q.pos.x, _p.z - q.pos.z) < BALLAST.r + 0.4 && _p.y < y0 + BALLAST.size && _p.y + 1.6 > y1) (hit ??= []).push(e); }
    if (hit) for (const e of hit) { if (!e.alive || q.gone) continue; (q.hit ??= new Set()).add(e); const t = e.target; this.ctx.combat.damage(t, { amount: BALLAST.robots, point: t.aimPoint ? t.aimPoint(new Vector3()) : new Vector3().setFromMatrixPosition(t.root.matrixWorld), normal: new Vector3(0, 1, 0), dir: new Vector3(0, -1, 0), zone: 'body', weapon: 'ballast', team: TEAM.NEUTRAL, source: 'ballast', type: 'melee', impulse: 12 }); }
  }
}
