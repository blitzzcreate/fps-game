// Fire on things that fly. The `fire` effect burns where it was lit: right for a deck, wrong for wreckage, whose flames would stay hanging in the air behind it.
// In the air a burning piece drags a hot ribbon; once it runs along the ground its flames travel with it.
import { Matrix4, Vector3 } from 'three';

const _p = new Vector3(), HOT = [4.6, 1.15, 0.16];
/** As much of a Platform as the FX module needs: what is spawned "on" it moves at the speed of the node. */
export class Carrier {
  constructor(node) { this.node = node; this.id = 'carrier'; this.enabled = true; this.vehicle = null; this.vel = new Vector3(); this.matrix = new Matrix4(); this.inv = new Matrix4(); this.sync(); }
  sync() { this.matrix.copy(this.node.matrixWorld); this.inv.copy(this.matrix).invert(); }
  velocityAt(p, out = new Vector3()) { return out.copy(this.vel); }
  toWorld(p, out = new Vector3()) { return out.copy(p).applyMatrix4(this.matrix); }
  toLocal(p, out = new Vector3()) { return out.copy(p).applyMatrix4(this.inv); }
  dirToWorld(d, out = new Vector3()) { return out.copy(d).transformDirection(this.matrix); }
  dirToLocal(d, out = new Vector3()) { return out.copy(d).transformDirection(this.inv); }
}

export class Blaze {
  /** pos: where on the node it burns (world space, default its origin). Call update(dt) every tick after the node has moved. */
  constructor(ctx, node, { pos = null, scale = 1 } = {}) {
    this.ctx = ctx; this.node = node; this.scale = scale; node.updateWorldMatrix(true, false); this.ride = new Carrier(node); this.at = new Vector3(); if (pos) this.ride.toLocal(pos, this.at);
    this.last = this.ride.toWorld(this.at, new Vector3()); this.flying = false; this.t = 0; this.alive = true; this.fx = this._light();
  }
  _light() { const pos = this.ride.toWorld(this.at, new Vector3()), { node, scale } = this; return this.flying ? this.ctx.fx.spawn('smoke_trail', { node, pos, scale: scale * 0.42, color: HOT }) : this.ctx.fx.spawn('fire', { node, pos, scale, platform: this.ride }); }
  update(dt) {
    if (!this.alive || dt <= 0) return; const { ride } = this; ride.sync(); ride.toWorld(this.at, _p); const v = _p.clone().sub(this.last).divideScalar(dt); this.last.copy(_p); if (v.lengthSq() > 70 * 70) return; /* put somewhere else, not flown there */
    ride.vel.lerp(v, 1 - Math.exp(-14 * dt)); this.t += dt; const up = Math.abs(ride.vel.y), fly = this.flying ? up > 1.5 : up > 4.5; if (fly !== this.flying && this.t > 0.12) { this.flying = fly; this.t = 0; this.fx?.stop?.(); this.fx = this._light(); }
  }
  stop() { this.alive = false; this.fx?.stop?.(); this.fx = null; }
}
