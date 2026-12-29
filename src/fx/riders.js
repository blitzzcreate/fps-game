// Things that lie on a vehicle for a long time (brass, bullet marks) keep their matrix in the vehicle's own space, and the vertex shader
// puts them on it. The vehicles sway all the time; this way nothing that lies still has to be touched again.
import { Matrix4, Vector3 } from 'three';

/**
 * Vehicles the shaders know about at once; slot 0 is the ground, which scrolls away. There are more platforms in the game than WebGL2 promises room for (256 vectors, 4 to a matrix), but only one train is on stage:
 * slots go to its platforms, and to anything else (outriders, a hoist car borrowed by the pit) for as long as it is enabled. The fullest stage is Head Office with 22 platforms.
 */
export const SLOTS = 40;
export class Riders {
  constructor(ctx) { this.ctx = ctx; this.uniform = { value: Array.from({ length: SLOTS }, () => new Matrix4()) }; this.base = 0; /** Who has which slot. */ this.on = new Array(SLOTS).fill(null); this.at = new Map(); this.train = ctx.convoy?.train; /** (platform, slot): a slot is taken back, and what lies on it has to go. */ this.dropped = null; }
  /** Is it part of what is being played? */
  staged(P) { return !!P && (P.enabled || (P.def?.train !== undefined && P.def.train === this.ctx.convoy.train)); }
  /** Slot of a platform; 0 for the ground, -1 when it is not on stage (then draw nothing). The first question gives it one. */
  slot(P) {
    if (!P) return 0; if (this.ctx.convoy.train !== this.train) this.shuffle(); const have = this.at.get(P); if (have) return have; if (!this.staged(P)) return -1;
    let i = this.on.indexOf(null, 1); if (i < 0) { i = this.on.findIndex((Q, j) => j > 0 && !this.staged(Q)); if (i < 0) return -1; this._drop(i); } this.on[i] = P; this.at.set(P, i); this._write(i); return i;
  }
  _drop(i) { const P = this.on[i]; this.on[i] = null; this.at.delete(P); this.dropped?.(P, i); }
  /** Another train is on stage: whoever has left it gives its slot back. Those that stay keep theirs, and their marks. */
  shuffle() { this.train = this.ctx.convoy.train; for (let i = 1; i < SLOTS; i++) if (this.on[i] && !this.staged(this.on[i])) { this._drop(i); this._write(i); } }
  /** A world matrix turned into what slot s wants. */
  toSlot(m, P) { if (P) m.premultiply(P.inv); else m.elements[14] -= this.scroll; return m; }
  /** How far the ground has run back since base. Rebased when nothing lies on it, so that it stays small. */
  get scroll() { return this.ctx.convoy.distance - this.base; }
  rebase() { this.base = this.ctx.convoy.distance; }
  _write(i) { const P = this.on[i], m = this.uniform.value[i]; if (P?.enabled) m.copy(P.matrix); else m.makeScale(0, 0, 0); }
  update() { if (this.ctx.convoy.train !== this.train) this.shuffle(); this.uniform.value[0].makeTranslation(0, 0, this.scroll); for (let i = 1; i < SLOTS; i++) this._write(i); }
  /** Patch a compiled vertex shader: `instanceMatrix` becomes the vehicle's matrix times the stored one. The geometry needs an instanced float `aSlot`. */
  patch(s) { s.uniforms.uRide = this.uniform; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform mat4 uRide[${SLOTS}]; attribute float aSlot;\nmat4 ridden() { return uRide[int(aSlot + 0.5)] * instanceMatrix; }\n#define instanceMatrix ridden()`); }
}
export const ONE = new Vector3(1, 1, 1);
