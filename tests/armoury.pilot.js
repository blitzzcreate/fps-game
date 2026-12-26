// Teaches the test pilot (mission.pilot.js) to fight with whatever is carried: one gun, a store gun, or any three. Call anyGun() once before flying a Night Shift.
import { Vector3 } from 'three'; import { Pilot } from './mission.pilot.js';
const _a = new Vector3(), _g = new Vector3(), _b = new Vector3(), _c = new Vector3();
/** How far each gun is worth firing. */ const FAR = { kestrel: 60, anvil: 11, longbow: 80, riveter: 45, notice: 60, ladle: 10.5, splicer: 12.5 };
/** How well a gun suits a robot at a distance; the pilot takes the best one it carries. */
function fits(id, e, d) {
  if (d > FAR[id]) return 1 - d / 100; const big = ['bulwark', 'stoker', 'thumper', 'lancer'].includes(e.type), air = e.type === 'wasp' || e.type === 'mender';
  return { kestrel: 5, anvil: air ? 4 : 7, longbow: big ? 8 : 3, riveter: big ? 7 : 4.5, notice: air ? 4.6 : 5.5, ladle: air ? 3 : 6.5, splicer: 6.8 }[id];
}
export function anyGun() {
  if (Pilot.prototype.anyGun) return; Pilot.prototype.anyGun = true; const move = Pilot.prototype._move;
  Pilot.prototype._fight = function (e, dt) {
    const { ctx } = this, W = ctx.weapons, w = W.current, p = ctx.player; e.target.aimPoint(_g); if (e.type === 'stoker') this._tank(e); const d = _g.distanceTo(p.eyePos); if (e.target.velocity) { e.target.velocity(_b); _g.addScaledVector(_b, 0.02 + (w.id === 'riveter' ? d / 110 : w.id === 'ladle' ? d / 21 : 0)); } if (w.id === 'ladle') _g.y += 0.5 * 9 * (d / 21) ** 2; const off = this._aim(_g, dt), have = W.list.filter((x) => x.mag + x.reserve > 0);
    const want = have.length ? have.reduce((a, b) => (fits(b.id, e, d) > fits(a.id, e, d) + (a.id === w.id ? 0.5 : 0) ? b : a)).id : w.id; if (want !== w.id && !w.reloading && (this.swapT ?? 0) < this.t) { this.swapT = this.t + 1.2; this.key(`weapon${W.list.findIndex((x) => x.id === want) + 1}`); }
    if (this.seenT < 0.28 / this.skill) return; const tol = Math.max(0.018, Math.atan2(0.42, d)); if (d < 2.4) this.key('melee', !this.was.melee); if (W.grenades > 0 && d > 5 && d < 18 && (e.type === 'bulwark' || d > FAR[w.id]) && Math.random() < dt * 0.6) this.key('grenade');
    if (w.mag === 0) { if (!w.reloading) this.key('reload', !this.was.reload); return; } if (d > FAR[w.id]) return; if (d > 14) this.key('ads');
    switch (w.id) {
      case 'longbow': this.pull = this.was.fire && !(w.charge > 0) ? (this.pull ?? 0) + dt : 0; if (this.pull > 0.25) this.pull = 0; else if ((w.charge ?? 0) < 1 || off > tol) this.key('fire'); break;
      case 'anvil': if (off < tol * 1.6) this.key('fire', !this.was.fire); break;
      case 'ladle': case 'splicer': if (off < tol * 2.5) this.key('fire'); break;
      case 'riveter': if ((W.arsenal.specials?.planted ?? 0) >= 5 && !w.reloading) this.key('reload', !this.was.reload); else if (off < tol) this.key('fire'); break;
      case 'notice': if (d > 5) this.key('ads'); if (off < tol * 0.8) this.key('fire', d <= 5 || !this.was.fire); break;
      default: this.burst -= dt; if (off < tol * 1.5 && this.burst < 0.55) this.key('fire'); if (this.burst < 0) this.burst = 0.75;
    }
  };
  /** Whoever holds nothing that reaches has to go there. */
  Pilot.prototype._move = function (goal, foe, dt) {
    const { ctx } = this, p = ctx.player, P = p.body.platform, reach = Math.max(...ctx.weapons.list.filter((x) => x.mag + x.reserve > 0).map((x) => FAR[x.id]), 0);
    if (foe && P && reach && reach < 20 && p.body.grounded && !(this.leaping > 0) && !(this.hop > 0)) { foe.target.aimPoint(_a); const d = Math.hypot(_a.x - p.eyePos.x, _a.z - p.eyePos.z); if (d > reach * 0.75) { if (foe.platform === P && foe.type !== 'wasp' && foe.type !== 'mender') { P.toLocal(_a, _a); _a.y = P.toLocal(foe.pos, _b).y; this._walk(P, _a, { run: true, near: 2 }); return; } _c.subVectors(_a, p.eyePos).setY(0).normalize(); if (this._safe(_c)) { this._steer(_c, true); return; } } }
    return move.call(this, goal, foe, dt);
  };
}
