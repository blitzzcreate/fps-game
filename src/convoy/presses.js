// Drop hammers across the lane of the foundry. They run on a fixed beat, warn with lamps and a hiss, and move their collider with them.
import { Object3D, Vector3 } from 'three'; import { TEAM } from '../core/config.js'; import { D } from '../world/layout.js'; import { clamp01, ease } from '../core/math.js'; import { burnRobot, robotsOn } from './harm.js';
/** Seconds of each phase, in order. */
export const CYCLE = { up: 1.5, warn: 0.45, drop: 0.12, down: 0.5, rise: 0.85 }; const ORDER = Object.keys(CYCLE), TOTAL = ORDER.reduce((n, k) => n + CYCLE[k], 0), DAMAGE = 70, _v = new Vector3(), _w = new Vector3();
export class Presses {
  constructor(ctx, arts) {
    this.ctx = ctx; this.list = []; this.active = new Map();
    for (const a of arts) { const P = a.platform, cs = P.colliders.filter((c) => c.kind === 'press'); if (cs.length) this.active.set(P.id, true); cs.forEach((c, i) => { const node = new Object3D(); node.position.set(c.center.x, D + 1, c.center.z); P.object3D.add(node); this.list.push({ name: c.name, art: a, platform: P, c, node, home: c.center.y, drop: c.def.drop ?? 2.5, offset: (i / cs.length) * TOTAL, phase: 'up', t: 0, y: 0, lamps: [], snd: null }); }); }
    ctx.events.on('convoy:train', () => this.reset());
  }
  build() { for (const p of this.list) { p.lamps = p.art.lamps.find(p.name, p.platform); for (const l of p.lamps) l.kind = 'steady'; /* the warning is shorter than one blink of an alarm lamp */ } this.reset(); }
  setActive(id, on = true) { if (this.active.has(id)) this.active.set(id, !!on); }
  /** {y 0 up .. 1 down, phase, t: seconds left in this phase} or null. */
  state(id, name) { const p = this.list.find((q) => q.platform.id === id && q.name === name); return p ? { y: Math.max(0, p.y), phase: p.phase, t: Math.max(0, p.t) } : null; }
  _near(p) { return p.node.getWorldPosition(_w).distanceToSquared(this.ctx.camera.position) < 55 * 55; }
  _enter(p, phase) {
    const { ctx } = this; p.phase = phase; p.t += CYCLE[phase]; for (const l of p.lamps) l.on = phase === 'warn' || phase === 'drop' || phase === 'down';
    const near = this._near(p); // audio follows state() and `press:slam` by itself
    if (phase === 'warn') { if (near) for (const s of [-1, 1]) ctx.fx?.spawn?.('steam_burst', { pos: p.platform.toWorld(_v.set(s * 2.4, D + 4.9, p.c.center.z), new Vector3()), platform: p.platform, dir: new Vector3(-s, -0.3, 0), scale: 0.55 }); }
    else if (phase === 'down') this._slam(p, near);
  }
  _slam(p, near) {
    const { ctx } = this, P = p.platform, c = p.c, pos = P.toWorld(new Vector3(c.center.x, D, c.center.z)); this._pose(p, 1); this._crush(p); c.solid = true;
    if (near) ctx.cameraRig?.shake?.(0.5, { pos, radius: 22 }); ctx.convoy.jolt(P.id, { heave: -0.07, pitch: c.center.z > 0 ? 0.004 : -0.004 }); ctx.events.emit('press:slam', { platform: P, name: p.name, pos });
  }
  /** Everything between hammer and anvil: the player is thrown out towards the nearer side, robots are scrap. */
  _crush(p) {
    const { ctx } = this, P = p.platform, c = p.c, pl = ctx.player, b = pl?.body;
    if (b && pl.alive && !pl.mounted && !ctx.game.cinematic) {
      const l = P.toLocal(b.pos, _v), r = b.radius ?? 0.35; if (Math.abs(l.x - c.center.x) < c.half.x + r * 0.4 && Math.abs(l.z - c.center.z) < c.half.z + r * 0.4 && l.y < D + 1.6 && l.y > D - 0.6) {
        const s = l.z >= c.center.z ? 1 : -1, dir = new Vector3(0, 0, s).transformDirection(P.matrix), point = b.pos.clone(); point.y += 1.4; pl.damage(DAMAGE, { amount: DAMAGE, weapon: 'press', type: 'melee', point, normal: dir.clone(), dir: dir.clone(), origin: P.toWorld(new Vector3(c.center.x, D + 3, c.center.z)), team: TEAM.NEUTRAL, source: 'press', zone: 'body', impulse: 10 });
        l.z = c.center.z + s * (c.half.z + r + 0.05); P.toWorld(l, b.pos); if (pl.alive) pl.knockback?.(dir.multiplyScalar(6.5).setY(3.2)); } }
    robotsOn(ctx, P, (l, t) => { if (Math.abs(l.x - c.center.x) < c.half.x + 0.25 && Math.abs(l.z - c.center.z) < c.half.z + 0.25 && l.y < D + 2 && l.y > D - 0.6) burnRobot(ctx, t, 9999, 'press', 'melee'); });
  }
  _pose(p, y) { p.y = y; p.c.center.y = p.home - y * p.drop; p.c.refresh(); }
  update(dt) {
    if (dt <= 0 || this.ctx.convoy.train !== 2) return;
    for (const p of this.list) {
      const P = p.platform; if (!P.enabled) continue; if (!this.active.get(P.id) && p.phase === 'up') { for (const l of p.lamps) l.on = false; continue; } // switched off: finish the stroke, then stay up
      p.t -= dt; while (p.t <= 0) this._enter(p, ORDER[(ORDER.indexOf(p.phase) + 1) % ORDER.length]);
      const k = 1 - clamp01(p.t / CYCLE[p.phase]); this._pose(p, p.phase === 'drop' ? k * k : p.phase === 'down' ? 1 : p.phase === 'rise' ? 1 - ease.inOutCubic(k) : p.phase === 'warn' ? -0.012 * Math.sin(k * 40) * k : 0);
      p.c.solid = (p.phase === 'down' || p.phase === 'rise') && p.c.aabb.min.y < D + 1.9; P.refreshBounds();
    }
  }
  reset() { for (const id of this.active.keys()) this.active.set(id, true); for (const p of this.list) { let o = p.offset, i = 0; while (o >= CYCLE[ORDER[i]]) o -= CYCLE[ORDER[i++]]; p.phase = ORDER[i]; p.t = CYCLE[ORDER[i]] - o; p.c.solid = false; this._pose(p, p.phase === 'down' ? 1 : 0); for (const l of p.lamps) l.on = false; p.platform.refreshBounds(); } }
}
