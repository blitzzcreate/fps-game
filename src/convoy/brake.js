// The emergency brake on the Vesper's balcony: a lever on JOINT_brake that is thrown once, sticks for a moment, then goes home.
import { Vector3 } from 'three'; import { ease } from '../core/math.js';
const REST = 0.42, HOME = -0.62, KEYS = [[0, REST], [0.35, 0.34], [0.8, 0.02], [1.15, 0.05], [1.45, HOME - 0.07], [1.65, HOME]] /* seconds, rad about X; + leans towards the balcony */;
export class Brake {
  constructor(ctx, art, { node = 'JOINT_brake', lamp = 'brake', marker = 'brake', sound = 'brake_lever' } = {}) { this.ctx = ctx; this.art = art; Object.assign(this, { nodeName: node, lampName: lamp, marker, sound }); this.t = -1; this.pulled = false; }
  build() { this.node = this.art?.node(this.nodeName) ?? null; this.lamps = this.art ? this.art.lamps.find(this.lampName, this.art.platform) : []; this.reset(); }
  /** Throw the lever. Returns the seconds until it is home. */
  pull() { if (this.pulled) return 0; this.pulled = true; this.t = 0; this.ctx.audio?.play?.(this.sound, { pos: this._pos(), platform: this.art?.platform, volume: 1 }); return KEYS[KEYS.length - 1][0]; }
  _pos() { const m = this.art?.platform.markers.get(this.marker), v = new Vector3(); return m ? this.art.platform.toWorld(v.copy(m.pos).setY(m.pos.y + 1)) : v; }
  update(dt) {
    if (this.t < 0 || dt <= 0) return; this.t += dt; const last = KEYS[KEYS.length - 1]; let i = 0; while (i < KEYS.length - 2 && this.t > KEYS[i + 1][0]) i++; const [a, b] = [KEYS[i], KEYS[i + 1]], k = Math.min(1, (this.t - a[0]) / (b[0] - a[0])); if (this.node) this.node.rotation.x = a[1] + (b[1] - a[1]) * ease.inOutCubic(k);
    if (this.t >= last[0]) { this.t = -1; for (const l of this.lamps) { l.boost = 3; l.on = false; } this.ctx.cameraRig?.shake?.(0.35); this.ctx.fx?.spawn?.('sparks', { pos: this._pos(), platform: this.art?.platform, normal: new Vector3(0, 1, 0), scale: 0.8 }); }
  }
  reset() { this.t = -1; this.pulled = false; if (this.node) this.node.rotation.x = REST; for (const l of this.lamps ?? []) l.on = true; }
}
/** The master points of the Terminus: the same kind of lever, on the console at the foot of the signal tower. */
export class Master extends Brake { constructor(ctx, art) { super(ctx, art, { node: 'JOINT_master', lamp: 'master', marker: 'master', sound: 'master_lever' }); } }
