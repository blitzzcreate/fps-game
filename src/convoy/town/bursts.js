// A single column of steam out of a floor grate, on order: a marked circle, then the column. The ordinary cycle of the vents is vents.js.
import { Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { playerOn, robotsOn } from '../harm.js';
export const BURST = { r: 1.3, high: 6, contact: 26, dps: 20 }; const TICK = 0.25, UP = new Vector3(0, 1, 0);
export class Bursts {
  constructor(ctx, vents) { this.ctx = ctx; this.vents = vents; this.list = []; ctx.events.on('convoy:train', () => this.reset()); }
  /** Returns the seconds until it is over; 0 if that grate is busy or not there. */
  burst(id, marker, { warn = 1.2, seconds = 1.6 } = {}) {
    const P = this.ctx.convoy.get(id), m = P?.markers.get(marker); if (!m || !P.enabled || this.list.some((b) => b.P === P && b.marker === marker)) return 0; const v = this.vents?.list.find((q) => q.platform === P && q.name === marker); if (v) { this.vents._stop(v); v.t = warn + seconds + 1; }
    const b = { P, marker, at: m.pos.clone(), pos: P.toWorld(m.pos, new Vector3()), t: -warn, end: seconds, next: 0, met: new Set(), tele: this.ctx.fx?.spawn?.('telegraph_circle', { pos: P.toWorld(m.pos, new Vector3()), normal: UP.clone(), radius: BURST.r, time: warn, life: warn, platform: P }) ?? null }; this.list.push(b); this._emit(b, 'telegraph', warn); return warn + seconds;
  }
  _emit(b, stage, time) { this.ctx.events.emit('vent:burst', { platform: b.P.id, marker: b.marker, pos: b.pos.clone(), stage, time }); }
  update(dt) {
    if (dt <= 0) return; for (let i = this.list.length - 1; i >= 0; i--) { const b = this.list[i], was = b.t; b.t += dt; if (was < 0 && b.t >= 0) { b.tele?.stop?.(); b.tele = null; this._emit(b, 'start', b.end); } if (b.t < 0) continue; const stop = Math.min(b.t, b.end); while (b.next <= stop && b.next < b.end) { this._scald(b); b.next += TICK; } if (b.t >= b.end) { this.list.splice(i, 1); this._emit(b, 'end', 0); } }
  }
  /** The first touch costs the most, once a burst; staying in it costs by the second. */
  _scald(b) {
    const { ctx } = this, { P } = b, inside = (l, r) => Math.hypot(l.x - b.at.x, l.z - b.at.z) < BURST.r + r && l.y > b.at.y - 0.6 && l.y < b.at.y + BURST.high, amount = (who) => { const first = !b.met.has(who); b.met.add(who); return first ? BURST.contact : BURST.dps * TICK; };
    const info = (n, l, point) => { const d = new Vector3(l.x - b.at.x, 0, l.z - b.at.z); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); return { amount: n, weapon: 'steam', type: 'fire', point, normal: UP.clone(), dir: P.dirToWorld(d.normalize(), d), origin: b.pos.clone(), team: TEAM.NEUTRAL, source: 'steam', zone: 'body', impulse: 0.5 }; };
    playerOn(ctx, P, (l, p) => { if (!inside(l, 0.15)) return; const n = amount(p), i = info(n, l, p.body.pos.clone().setY(p.body.pos.y + 0.6)); p.damage(n, i); }); robotsOn(ctx, P, (l, t) => { if (inside(l, 0.15)) ctx.combat.damage(t, info(amount(t), l, t.aimPoint ? t.aimPoint(new Vector3()) : P.toWorld(l, new Vector3()))); });
  }
  reset() { for (const b of this.list) b.tele?.stop?.(); this.list.length = 0; }
}
