// What the current leaves standing: pillars of salt, a pool of boxes a section (`pillar_1..n`). They are cover, they insulate, and they come down by themselves. What one sees of them is crystalart.js's.
import { Vector3 } from 'three'; import { SD, VOLT } from '../../world/layout.js';
const _l = new Vector3(), /** So near nobody gets a pillar shut round them. */ NEAR = 0.95;

export class Pillars {
  constructor(ctx, place, pans) { this.ctx = ctx; this.place = place; this.pans = pans; this.pool = new Map(place.Ps.map((P) => [P.id, P.colliders.filter((c) => /^pillar_\d+$/.test(c.name))])); /** All that stand: [{platform, pos, t, collider, what, by, x, z}]. */ this.list = []; }
  _free(P, x, z) { const b = this.ctx.player?.body; if (!b) return true; P.toLocal(b.pos, _l); return Math.hypot(_l.x - x, _l.z - z) > NEAR || _l.y > SD + VOLT.tall + 0.1; }
  _pan(id, x, z) { return this.pans.list.find((p) => p.platform === id && x > p.def.box[0] && x < p.def.box[2] && z > p.def.box[1] && z < p.def.box[3]) ?? null; }
  stand(id, x, z, seconds = VOLT.pillar, what = 'light', by = 'script') {
    const P = this.ctx.convoy.get(id), pool = this.pool.get(id), spare = () => pool.find((c) => !this.list.some((q) => q.collider === c)); if (!pool?.length || !this.place.on) return null;
    let c = spare(); if (!c) { this.fall(this.list.find((q) => q.platform === id)); c = spare(); }
    const p = this._pan(id, x, z), y = p && !p.def.trench ? p.def.y : SD; c.center.set(x, y + c.half.y, z); c.refresh(); c.enabled = this._free(P, x, z);
    const q = { platform: id, pos: this.place.world(P, x, y, z), t: seconds, collider: c, what, by, x, z }; this.list.push(q); p?.pillars.push(q); this.place.emit('pillar:stand', { platform: id, pos: q.pos.clone(), what, by }); return q;
  }
  fall(q, quiet = false) { const i = this.list.indexOf(q); if (i < 0) return; this.list.splice(i, 1); for (const p of this.pans.list) { const k = p.pillars.indexOf(q); if (k >= 0) p.pillars.splice(k, 1); } q.collider.enabled = false; if (!quiet) this.place.emit('pillar:fall', { platform: q.platform, pos: q.pos.clone() }); }
  /** One after the other, the last a second before the stroke is over. */ earth() { this.list.forEach((q, i) => { q.t = Math.min(q.t, 0.4 + (i * (VOLT.earth - 1)) / Math.max(1, this.list.length)); }); }
  step(dt) { for (let i = this.list.length - 1; i >= 0; i--) { const q = this.list[i]; if ((q.t -= dt) <= 0) this.fall(q); else if (!q.collider.enabled && this._free(this.ctx.convoy.get(q.platform), q.x, q.z)) q.collider.enabled = true; } }
  clear() { for (const q of [...this.list]) this.fall(q, true); }
}
