// Rounds that just miss the head: a crack beside the ear and a small jolt away from it. Heard and felt, never harmful.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';

const NEAR = 1.15, FAST = 14, _a = new Vector3(), _d = new Vector3();
export class NearMiss {
  constructor(ctx, p) { this.ctx = ctx; this.p = p; this.t = 0; /** Where each round was a tick ago: distance to the head, squared. */ this.was = new WeakMap(); this.count = 0; ctx.events.on('tracer', (e) => { if (e.team === 'enemy') this._line(e.from, e.to, e.weapon === 'lancer' ? 1.4 : 1); }); }
  reset() { this.t = 0; this.was = new WeakMap(); }
  update(dt) {
    this.t -= dt; const { ctx, p } = this; if (dt <= 0 || !p.alive || p.mounted) return;
    for (const b of ctx.combat.projectiles) { // the moment a round stops coming closer it has passed
      if (b.team === 'player' || !b.alive || b._past) continue; const d = b.pos.distanceToSquared(p.eyePos), was = this.was.get(b); if (d > 90 && was === undefined) continue; if (was === undefined || d < was) { this.was.set(b, d); continue; }
      b._past = true; const sp = b.vel.length(); if (sp < FAST) continue; _d.copy(b.vel).multiplyScalar(1 / sp); const s = _a.subVectors(p.eyePos, b.pos).dot(_d); _a.copy(b.pos).addScaledVector(_d, s); this._pass(_a, b.kind === 'bolt' ? 0.8 : 1.2);
    }
  }
  _line(from, to, k) { const p = this.p; if (!p.alive || p.mounted) return; _d.subVectors(to, from); const L = _d.length(); if (L < 2) return; _d.multiplyScalar(1 / L); const s = _a.subVectors(p.eyePos, from).dot(_d); if (s < 1 || s > L - 0.3) return; _a.copy(from).addScaledVector(_d, s); this._pass(_a, k); }
  /** at: the point of its path nearest to the head. */
  _pass(at, k) {
    const { ctx, p } = this, d = at.distanceTo(p.eyePos); if (d > NEAR || this.t > 0) return; this.t = 0.09; this.count++; const f = k * clamp(1.25 - d / NEAR, 0.25, 1), S = ctx.settings.shake ?? 1, side = (at.x - p.eyePos.x) * Math.cos(p.yaw) - (at.z - p.eyePos.z) * Math.sin(p.yaw);
    ctx.audio?.play?.('near_miss', { pos: at, volume: 0.6 + 0.5 * f, rate: 0.94 + Math.random() * 0.14 }); ctx.cameraRig.kick(0, 0, Math.sign(side || 1) * 0.2 * f * S); ctx.cameraRig.kickPos.kick(-Math.sign(side || 1) * Math.cos(p.yaw) * 0.2 * f * S, 0, Math.sign(side || 1) * Math.sin(p.yaw) * 0.2 * f * S); ctx.events.emit('player:nearmiss', { pos: at, distance: d });
  }
}
