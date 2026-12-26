// Broken-off pieces: rigged parts that fly, bounce on the salt and are swept away behind the convoy.
import { Quaternion, Vector3 } from 'three';
import { Blaze } from './blaze.js';

const _q = new Quaternion(), _ax = new Vector3(), _p = new Vector3();
export class Debris {
  constructor(ctx, group) { this.ctx = ctx; this.group = group; this.items = []; }
  /** node: an Object3D already placed in the world. opts: {vel, spin (rad/s), r (rough radius, for resting on the ground), g, fire, onHit} */
  add(node, { vel, spin = 2, r = 1, g = 14, fire = 0, axis = null } = {}) { const it = { node, vel: vel.clone(), axis: axis?.clone().normalize() ?? new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin, r, g, t: 0, hits: 0, fx: fire ? [new Blaze(this.ctx, node, { scale: fire * 1.4 }), this.ctx.fx.spawn('smoke_trail', { node, scale: fire * 1.5 })] : [] }; this.items.push(it); return it; }
  update(dt) {
    if (dt <= 0) return; const sweep = this.ctx.convoy.speed;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i], n = it.node; it.t += dt; it.vel.y -= it.g * dt; n.position.addScaledVector(it.vel, dt); n.quaternion.premultiply(_q.setFromAxisAngle(it.axis, it.spin * dt));
      if (n.position.y < it.r) { n.position.y = it.r; const v = -it.vel.y; if (v > 2.5) { it.hits++; it.vel.y = v * 0.34; it.spin = Math.min(9, it.spin * 0.6 + sweep / Math.max(1, it.r) * 0.35); it.axis.set(1, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.7).normalize(); if (it.r > 0.4) { _p.copy(n.position).setY(0.1); this.ctx.fx.spawn('salt_spray', { pos: _p.clone(), scale: 0.8 + it.r * 0.8, dir: _ax.set(0, 0.7, 0.7).clone() }); this.ctx.fx.spawn('dust_land', { pos: _p.clone(), scale: 1 + it.r }); if (v > 5) this.ctx.audio.play?.('debris', { pos: _p.clone(), volume: Math.min(1, it.r * 0.6) }); } } else it.vel.y = 0; it.vel.z += (sweep - it.vel.z) * Math.min(1, dt * 3.2); it.vel.x *= Math.exp(-dt * 1.6); it.spin *= Math.exp(-dt * 0.5); }
      n.updateMatrixWorld(true); for (const h of it.fx) h.update?.(dt); if (n.position.z > 260 || it.t > 16) { for (const h of it.fx) h.stop?.(); n.scale.setScalar(1e-3); n.updateMatrixWorld(true); this.items.splice(i, 1); }
    }
  }
  clear() { for (const it of this.items) for (const h of it.fx) h.stop?.(); this.items.length = 0; }
}
