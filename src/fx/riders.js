// Things that lie on a vehicle for a long time (brass, bullet marks) keep their matrix in the vehicle's own space, and the vertex shader
// puts them on it. The vehicles sway all the time; this way nothing that lies still has to be touched again.
import { Matrix4, Vector3 } from 'three';

/** Vehicles the shaders know about; slot 0 is the ground, which scrolls away. The four districts of Number One Pit are platforms 55 to 58. */
export const SLOTS = 60;
export class Riders {
  constructor(ctx) { this.ctx = ctx; this.uniform = { value: Array.from({ length: SLOTS }, () => new Matrix4()) }; this.base = 0; }
  /** Slot of a platform; 0 for the ground, -1 when it has none (then draw nothing). */
  slot(P) { if (!P) return 0; const i = this.ctx.physics.platforms.indexOf(P) + 1; return i > 0 && i < SLOTS ? i : -1; }
  /** A world matrix turned into what slot s wants. */
  toSlot(m, P) { if (P) m.premultiply(P.inv); else m.elements[14] -= this.scroll; return m; }
  /** How far the ground has run back since base. Rebased when nothing lies on it, so that it stays small. */
  get scroll() { return this.ctx.convoy.distance - this.base; }
  rebase() { this.base = this.ctx.convoy.distance; }
  update() {
    const M = this.uniform.value, L = this.ctx.physics.platforms; M[0].makeTranslation(0, 0, this.scroll); for (let i = 0; i < SLOTS - 1; i++) { const P = L[i]; if (P?.enabled) M[i + 1].copy(P.matrix); else M[i + 1].makeScale(0, 0, 0); }
  }
  /** Patch a compiled vertex shader: `instanceMatrix` becomes the vehicle's matrix times the stored one. The geometry needs an instanced float `aSlot`. */
  patch(s) { s.uniforms.uRide = this.uniform; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform mat4 uRide[${SLOTS}]; attribute float aSlot;\nmat4 ridden() { return uRide[int(aSlot + 0.5)] * instanceMatrix; }\n#define instanceMatrix ridden()`); }
}
export const ONE = new Vector3(1, 1, 1);
