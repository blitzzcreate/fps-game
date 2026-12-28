// The rolling stacks of Records: each shuts its aisle every five seconds, after a bell, and whoever is still in it is squeezed out of the end. The collider is what moves; the art follows it (DYN_stack_a1 and so on).
import { Vector3 } from 'three'; import { clamp01, ease } from '../../core/math.js'; import { robotsOn } from '../harm.js'; import { footed, hurtPlayer, robotOf, slide } from './strike.js';
/** Seconds of one round of a stack. */ export const CYCLE = { open: 2.6, warn: 0.7, close: 0.3, shut: 0.6, part: 0.8 };
const PHASES = Object.keys(CYCLE), ROUND = PHASES.reduce((s, k) => s + CYCLE[k], 0), DAMAGE = 60, OUT = 16 /* m/s: how fast one is squeezed out */, ROOM = 0.8 /* m a stack leaves while somebody is still in there */, _v = new Vector3(), _d = new Vector3();
export class Stacks {
  constructor(ctx, P) {
    this.ctx = ctx; this.P = P; this.on = false; const me = this;
    this.list = P.colliders.filter((c) => c.kind === 'stack').map((c, i) => ({ name: c.name, platform: P, collider: c, aisle: c.def.aisle, x0: c.center.x, dir: c.def.dir, stroke: c.def.stroke, /** Seconds it starts later than the first: neighbours never move together. */ late: ((i * 2 * ROUND) / 5) % ROUND, x: 0, phase: 'open', at: 0, busy: false, side: 0, met: new Set(), tele: null, view: { x: 0, phase: 'open', t: 0 } })); this.byName = new Map(this.list.map((s) => [s.name, s]));
    this.api = { list: this.list, setActive: (id, on = true) => { if (id === P.id) me.setActive(!!on); }, /** {x: 0..1 (1 = shut), phase, t: seconds into it}, or null. One object per stack, written again on every call. */ state: (id, name) => { const s = id === P.id && me.byName.get(name); if (!s) return null; s.view.x = s.x; s.view.phase = s.phase; s.view.t = Math.max(0, s.at); return s.view; } };
  }
  setActive(on) {
    if (on === this.on || (on && this.ctx.convoy.train !== 5)) return; this.on = on;
    for (const s of this.list) if (on) { if (!s.busy) { s.busy = true; s.phase = 'open'; s.at = -s.late; } } else if (s.phase === 'open' || s.phase === 'warn') this._idle(s); /* the others finish their stroke first */
  }
  _idle(s) { s.busy = false; s.phase = 'open'; s.at = 0; this._mark(s, false); }
  _mark(s, on) { s.tele?.stop?.(); s.tele = null; if (!on) return; const { P } = this, m = P.markers.get(s.aisle), c = s.collider, time = CYCLE.warn + CYCLE.close, w = (z) => P.toWorld(new Vector3(m.pos.x, m.pos.y, z), new Vector3()); s.tele = this.ctx.fx?.spawn?.('telegraph_strip', { from: w(c.center.z - c.half.z), to: w(c.center.z + c.half.z), width: s.stroke, time, life: time, normal: new Vector3(0, 1, 0), platform: P }) ?? null; }
  _pos(s) { return this.P.toWorld(this.P.markers.get(s.aisle).pos, new Vector3()); }
  _enter(s, phase) {
    s.phase = phase; const { ctx } = this;
    if (phase === 'warn') { this._mark(s, true); ctx.events.emit('stack:warn', { platform: this.P.id, name: s.name, pos: this._pos(s), time: CYCLE.warn }); }
    else if (phase === 'close') { s.met.clear(); s.side = 0; }
    else if (phase === 'shut') { this._mark(s, false); this._robots(s, s.stroke + 0.4); const pos = this._pos(s); ctx.cameraRig?.shake?.(0.35, { pos, radius: 14 }); ctx.events.emit('stack:shut', { platform: this.P.id, name: s.name, pos, hits: s.met.size }); }
  }
  /** Is a place (feet, platform space) in the gap this stack rolls into? */
  _in(s, l, pad = 0.35) { const c = s.collider, d = (l.x - s.x0) * s.dir - c.half.x; return d > -0.4 && d < s.stroke + 0.4 && Math.abs(l.z - c.center.z) < c.half.z + pad && l.y < c.aabb.max.y && l.y > c.aabb.min.y - 1; }
  /** Robots in there are scrap as soon as the stack has reached them. */
  _robots(s, reach) { robotsOn(this.ctx, this.P, (l, t) => { if (s.met.has(t) || !this._in(s, l, 0.2) || (l.x - s.x0) * s.dir - s.collider.half.x > reach) return; s.met.add(t); const e = robotOf(this.ctx, t), info = { amount: 9999, weapon: 'stack', type: 'melee', team: 'neutral', source: 'stack', zone: 'body', point: t.aimPoint ? t.aimPoint(new Vector3()) : l.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(s.dir, 0, 0), impulse: 10 }; if (e && this.ctx.enemies?.kill) this.ctx.enemies.kill(e, info); else this.ctx.combat.damage(t, info); }); }
  /** True while the player is in the aisle: they are hurt once, slid to the nearer end, and the stack waits for them. */
  _player(s, dt) {
    const { ctx, P } = this, b = footed(ctx), c = s.collider; if (!b || !P.enabled) return false; P.toLocal(b.pos, _v); if (!this._in(s, _v)) return false; if (!s.side) s.side = _v.z < c.center.z ? -1 : 1; const z = c.center.z + s.side * (c.half.z + 0.8);
    if (!s.met.has(ctx.player.target)) { s.met.add(ctx.player.target); hurtPlayer(ctx, P, DAMAGE, 'stack', _d.set(0, 0, s.side), c.center, 0, 0); } if (!slide(ctx, P, _v.x, z, OUT, dt)) return true; ctx.player.knockback?.(P.dirToWorld(_d.set(0, 0, s.side), _d).multiplyScalar(5).setY(2)); return false;
  }
  step(dt) {
    for (const s of this.list) {
      if (!s.busy) continue; s.at += dt; while (s.at >= CYCLE[s.phase]) { s.at -= CYCLE[s.phase]; if (s.phase === 'part' && !this.on) { this._idle(s); break; } this._enter(s, PHASES[(PHASES.indexOf(s.phase) + 1) % PHASES.length]); }
      const k = clamp01(s.at / CYCLE[s.phase]); let x = s.phase === 'close' ? ease.inQuad(k) : s.phase === 'shut' ? 1 : s.phase === 'part' ? 1 - ease.inOutCubic(k) : 0;
      if (s.phase === 'close' || s.phase === 'shut') { if (this._player(s, dt)) x = Math.min(x, 1 - ROOM / s.stroke); x = Math.min(x, s.x + 8 * dt); /* whatever held it up, it does not jump */ this._robots(s, s.stroke * x + 0.3); } else x = Math.min(x, Math.max(s.x, 0));
      if (x !== s.x) this._pose(s, x);
    }
  }
  _pose(s, x) { s.x = x; s.collider.center.x = s.x0 + s.dir * s.stroke * x; s.collider.refresh(); }
  reset() { this.on = false; for (const s of this.list) { this._idle(s); s.met.clear(); this._pose(s, 0); } }
}
