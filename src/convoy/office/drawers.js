// Filing drawers two metres high that shoot out of the boardroom's side walls across a marked lane. The box grows out of the wall and shrinks back into it, so there is never anything behind it to be caught by. Driven by the Chairman.
import { Vector3 } from 'three'; import { HD } from '../../world/layout.js'; import { robotsOn } from '../harm.js'; import { footed, free, hurtPlayer, hurtRobot, slide } from './strike.js';
/** Seconds out, standing, back. */ export const DRAW = { out: 0.35, stand: 0.5, back: 0.9 };
const WALL = 21.6, DAMAGE = 40, ASIDE = 14 /* m/s: how fast one is shouldered out of the lane */, PATIENCE = 1.2, INK = [0.06, 0.16, 1], _v = new Vector3(), _d = new Vector3();
export class Drawers {
  constructor(ctx, P) {
    this.ctx = ctx; this.P = P; this.list = P.colliders.filter((c) => c.kind === 'drawer').map((c) => { const sg = Math.sign(c.center.x); return { name: c.name, platform: P, collider: c, /** +1 the right wall, -1 the left. */ side: sg, home: c.half.x * 2, full: Math.abs(sg * WALL - c.def.lane), /** Metres its front stands out from the wall. */ front: c.half.x * 2, /** 0 shut .. 1 right across. */ out: 0, stage: null, t: 0, wait: 0, to: null, met: new Set(), tele: null }; }); this.byName = new Map(this.list.map((d) => [d.name, d]));
    this.api = { list: this.list, get: (name) => this.byName.get(name) ?? null, fire: (name, o) => this.fire(name, o), reset: () => this.reset() };
  }
  _emit(d, stage, time) { this.ctx.events.emit('drawer:fire', { name: d.name, stage, time, platform: this.P.id, pos: this.P.toWorld(_v.set(d.side * (WALL - d.front), HD + 1, d.collider.center.z), new Vector3()) }); }
  _mark(d, on, time = 0) { d.tele?.stop?.(); d.tele = null; if (!on) return; const { P } = this, w = (x) => P.toWorld(new Vector3(x, HD, d.collider.center.z), new Vector3()); d.tele = this.ctx.fx?.spawn?.('telegraph_strip', { from: w(d.side * (WALL - d.home)), to: w(d.collider.def.lane), width: d.collider.half.z * 2, time, life: time, normal: new Vector3(0, 1, 0), platform: P, color: INK }) ?? null; }
  /** False while it is still out from the last time. */
  fire(name, { warn = 0.9 } = {}) { const d = this.byName.get(name); if (!d || d.stage || !this.P.enabled) return false; d.stage = 'telegraph'; d.t = -Math.max(0, warn); d.wait = 0; d.to = null; d.met.clear(); this._mark(d, true, Math.max(0.05, warn)); this._emit(d, 'telegraph', warn); return true; }
  _pose(d, front) { d.front = front; d.out = (front - d.home) / (d.full - d.home); const c = d.collider; c.half.x = front / 2; c.center.x = d.side * (WALL - front / 2); c.refresh(); }
  /** How far from the wall somebody in the lane stands, or -1. */
  _depth(d, l, height, pad) { const c = d.collider; return Math.abs(l.z - c.center.z) < c.half.z + pad && l.y < c.aabb.max.y - 0.02 && l.y + height > c.aabb.min.y ? (d.side * WALL - l.x) * d.side : -1; }
  /** The front wants to be at `want`. Whoever it meets is hurt once and shouldered out of the lane, and it does not pass them until they are out of it. */
  _push(d, want, dt) {
    const { ctx, P } = this, c = d.collider, b = footed(ctx);
    if (P.enabled) robotsOn(ctx, P, (l, t) => { const q = this._depth(d, l, 1.6, 0.3); if (q < d.front - 0.3 || q > want + 0.3 || d.met.has(t)) return; d.met.add(t); const s = l.z < c.center.z ? -1 : 1; hurtRobot(ctx, P, t, DAMAGE, 'drawer', _d.set(-d.side * 0.5, 0, s).normalize(), 9); });
    if (!b || !P.enabled) return want; P.toLocal(b.pos, _v); const q = this._depth(d, _v, b.height, b.radius + 0.02), gap = b.radius + 0.04; if (q < d.front || q - gap > want) return want;
    if (!d.to) { // the nearer side, unless something stands there (the edge of a sunk bay)
      const off = c.half.z + b.radius + 0.1, near = _v.z < c.center.z ? -1 : 1, x = _v.x - d.side * 0.7; for (const s of [near, -near]) for (const px of [x, _v.x]) if (!d.to && free(ctx, P, px, c.center.z + s * off)) d.to = { x: px, z: c.center.z + s * off, s };
    }
    if (!d.met.has(ctx.player.target)) { d.met.add(ctx.player.target); hurtPlayer(ctx, P, DAMAGE, 'drawer', _d.set(-d.side, 0, (d.to?.s ?? 0) * 0.4).normalize(), c.center, 0, 0); }
    if (d.to && slide(ctx, P, d.to.x, d.to.z, ASIDE, dt)) { ctx.player.knockback?.(P.dirToWorld(_d.set(-d.side, 0, d.to.s * 0.4).normalize(), _d).multiplyScalar(6).setY(2)); return want; }
    d.wait += dt; return Math.min(want, Math.max(d.front, q - gap));
  }
  step(dt) {
    for (const d of this.list) {
      if (!d.stage) continue; d.t += dt;
      if (d.stage === 'telegraph') { if (d.t < 0) continue; this._mark(d, false); d.stage = 'start'; this._emit(d, 'start', DRAW.out); }
      if (d.stage === 'start') { const run = d.full - d.home, want = Math.min(d.home + run * Math.min(1, d.t / DRAW.out), d.front + (run / DRAW.out) * dt); this._pose(d, this._push(d, want, dt)); if (d.front >= d.full - 1e-6) { d.stage = 'out'; d.t = Math.max(0, d.t - DRAW.out); if (d.wait) d.t = 0; this._emit(d, 'out', DRAW.stand); } else if (d.wait > PATIENCE) { d.stage = 'back'; d.t = DRAW.back * (1 - d.out); } }
      if (d.stage === 'out' && d.t >= DRAW.stand) { d.stage = 'back'; d.t -= DRAW.stand; } if (d.stage === 'back') { this._pose(d, d.home + (d.full - d.home) * Math.max(0, 1 - d.t / DRAW.back)); if (d.t >= DRAW.back) { d.stage = null; this._emit(d, 'end', 0); } }
    }
  }
  reset() { for (const d of this.list) { d.stage = null; d.t = d.wait = 0; d.to = null; d.met.clear(); this._mark(d, false); this._pose(d, d.home); } }
}
