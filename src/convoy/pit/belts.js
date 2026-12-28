// The conveyors: they carry, they are reversed at an amber switch, and what they carry to their end goes into the breaker.
// The speed is written to the colliders from step(), before anybody moves; the core carries the player, the robots ask platform.beltAt().
import { Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { BELT } from '../../world/layout.js'; import { playerOn } from '../harm.js'; import { hurtPlayer } from '../office/strike.js'; import { shift } from './place.js';
const QUIET = 0.45 /* s without a hit before a plate takes another: a burst or a shotgun throws it once */, CREEP = 0.3 /* m/s under which a breaker takes nothing */, AGAIN = 1 /* s before it bites the player again */, _l = new Vector3();

export class Belts {
  constructor(ctx, place) {
    this.ctx = ctx; this.place = place; this.now = 0;
    this.list = place.Ps.flatMap((P) => P.def.belts.map((d) => ({
      id: d.id, platform: P.id, pts: d.pts, y: d.y, /** m/s when it runs. May be changed while it does; a reset puts it back. */ speed: d.speed, /** The way it goes now: 1, 0, -1. */ dir: 0, /** The way it is meant to go. */ want: d.dir, state: 'stopped', locked: false, active: false,
      /** m/s now, signed. */ v: 0, /** Metres it has run, signed: for whoever draws it. */ travel: 0, P, def: d, parts: P.colliders.filter((c) => c.kind === 'belt' && c.def.belt === d.id), breaker: P.colliders.find((c) => c.kind === 'breaker' && c.def.belt === d.id) ?? null, bit: 0, hit: -9 }))); for (const b of this.list) this._switch(b);
    const me = this; this.api = {
      list: this.list, get: (id, belt) => me.get(id, belt), set: (id, belt, dir, by = 'script') => me.set(me.get(id, belt), dir, by), toggle: (id, belt, by = 'script') => me.toggle(me.get(id, belt), by), lock: (id, belt, on = true) => { const b = me.get(id, belt); if (b) b.locked = !!on; },
      setActive: (id, on = true) => { for (const b of me.list) if (b.platform === id) b.active = !!on; }, speedAt: (id, belt) => me.get(id, belt)?.v ?? 0, on: (p) => { const P = place.district(p), c = P?.beltAt(P.toLocal(p, _l)); return c ? me.get(P.id, c.def.belt) : null; }, reset: () => me.reset(),
    };
  }
  get(id, belt) { return this.list.find((b) => b.platform === id && b.id === belt) ?? null; }
  _switch(b) {
    const m = b.P.marker(b.def.switch), box = b.P.collider(b.def.switch), at = new Vector3().subVectors(m.pos, box.center).setY(0).normalize().multiplyScalar(0.25).add(box.center); // on the side one stands on
    this.place.plate(b.P, b.def.switch, at, () => true, () => { if (b.locked) return false; const fresh = this.now - b.hit > QUIET; b.hit = this.now; if (fresh) this.toggle(b, 'player'); return true; }, { belt: b });
    this.place.use({ label: 'Reverse the belt', pos: (o) => b.P.toWorld(at, o), radius: 2.2, enabled: () => this.place.on && b.P.enabled && b.active && !b.locked, onUse: () => this.toggle(b, 'player') });
  }
  set(b, dir, by) { dir = Math.sign(dir) || 0; if (!b || (b.locked && by !== 'script') || b.want === dir) return false; b.want = dir; this.place.emit('belt:set', { platform: b.platform, id: b.id, dir, by, pos: b.P.toWorld(b.P.marker(b.def.switch).pos, new Vector3()) }); return true; }
  toggle(b, by) { return !!b && this.set(b, b.want ? -b.want : b.def.dir, by); }

  step(dt) { this.now += dt; for (const b of this.list) { this._run(b, dt); this._feed(b, dt); } }
  _drive(b, v) { b.v = v; b.dir = Math.sign(v); for (const c of b.parts) c.speed = v; }
  _state(b, s) { if (b.state === s) return; b.state = s; this.place.emit('belt:state', { platform: b.platform, id: b.id, state: s }); }
  /** A second to run down, a second to run up again, whatever the ticks are. */
  _run(b, dt) {
    const goal = b.active ? b.want * b.speed : 0, rate = b.speed / BELT.run; if (b.v !== goal) this._turn(b, goal, rate, dt); b.travel += b.v * dt;
  }
  _turn(b, goal, rate, left) {
    if (b.v !== 0 && Math.sign(b.v) !== Math.sign(goal)) { const t = Math.abs(b.v) / rate; if (t > left + 1e-9) { this._drive(b, b.v - Math.sign(b.v) * rate * left); return this._state(b, 'stopping'); } left = Math.max(0, left - t); this._drive(b, 0); if (!goal) return this._state(b, 'stopped'); }
    const d = goal - b.v; if (Math.abs(d) <= rate * left + 1e-9) { this._drive(b, goal); return this._state(b, 'running'); } this._drive(b, b.v + Math.sign(d) * rate * left); this._state(b, 'starting');
  }
  /** The mouth of the breaker, while the belt runs into it. */
  _feed(b, dt) {
    b.bit -= dt; if (!b.breaker || b.v < CREEP || !b.P.enabled) return; const { ctx } = this, { P } = b, box = b.breaker.aabb, inside = (l) => l.x > box.min.x && l.x < box.max.x && l.z > box.min.z && l.z < box.max.z && l.y > b.y - 0.3 && l.y < box.max.y, tell = (e) => this.place.emit('breaker:feed', { platform: b.platform, id: b.id, pos: P.toWorld(b.breaker.center, new Vector3()), ...e });
    for (const e of [...(ctx.enemies?.list ?? [])]) if (e.alive && e.mode !== 'wait' && e.platform === P && e.root && inside(e.pos?.isVector3 ? e.pos : e.root.position)) { tell({ enemy: e }); ctx.enemies.kill?.(e, { weapon: 'breaker', type: 'melee', team: TEAM.NEUTRAL, source: 'breaker' }); }
    if (b.bit <= 0) playerOn(ctx, P, (l, pl) => { if (!inside(l)) return; const at = l.clone(); b.bit = AGAIN; tell({ player: true }); this._spit(b, pl, at); });
  }
  /** Out beside the belt, on the nearer side if there is room, and away from it. */
  _spit(b, pl, l) {
    const { P } = b, [ax, az] = b.parts.at(-1).def.along, c = b.breaker.center, h = b.def.w / 2 + 0.75, near = (l.x - c.x) * -az + (l.z - c.z) * ax >= 0 ? 1 : -1, y = b.y - BELT.top; let side = near;
    for (const s of [near, -near]) if (shift(this.ctx, P, [0, 1.2, 2.4, 3.6].map((back) => [c.x - az * h * s - ax * back, c.z + ax * h * s - az * back]), y)) { side = s; break; }
    pl.body.belt = null; pl.body.vel.set(0, 0, 0); hurtPlayer(this.ctx, P, BELT.bite, 'breaker', new Vector3(-az * side, 0, ax * side), c, 3, 2);
  }
  reset() { for (const b of this.list) { b.active = b.locked = false; b.want = b.def.dir; b.speed = b.def.speed; b.state = 'stopped'; b.bit = 0; b.hit = -9; b.travel = 0; this._drive(b, 0); } }
}
