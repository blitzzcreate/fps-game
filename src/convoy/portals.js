// The rubber strips that hang in every opening of the yard's walls (nodes JOINT_flap_<road>_<in|out>_<i>). A wagon pushes them up as it comes through and they swing back after it.
import { clamp, noise1 } from '../core/math.js'; import { isYard } from './deck.js';
/** Half a wagon, and the angle at which a strip lies on its roof. */ const HALF = 3.2, UP = 1.42;
export class Portals {
  constructor(ctx, arts, wagons) { this.ctx = ctx; this.arts = arts.filter((a) => isYard(a.platform)); this.wagons = wagons; this.list = []; this.t = 0; }
  build(mine = () => true) {
    for (const a of this.arts) if (mine(a.platform)) for (const m of a.platform.markersOf('portal')) { const strips = []; for (let i = 0; ; i++) { const n = a.node(`JOINT_flap_${m.name.slice(7)}_${i}`); if (!n) break; strips.push({ n, a: 0, v: 0 }); } if (strips.length) this.list.push({ platform: a.platform, x: strips[0].n.position.x, z: m.pos.z, strips, awake: false }); }
  }
  update(dt) {
    if (dt <= 0 || !this.ctx.convoy.still) return; this.t += dt; const wagons = this.wagons() ?? [];
    for (const p of this.list) {
      let hold = 0; for (const w of wagons) { if (w.platform !== p.platform.id && w.platform !== p.platform || w.state === 'gone' || !w.pos) continue; const vx = w.dir?.x ?? 0, d = (w.pos.x - p.x) * Math.sign(vx || 1); if (w.state !== 'rolling' || Math.abs(w.pos.z - p.z) > 1.6 || d < -HALF || d > HALF) continue; hold = Math.sign(vx || 1) * clamp((d + HALF) / 2.2, 0.05, 1) * UP; }
      if (hold) p.awake = true; else if (!p.awake) { if (p.platform.object3D.visible) for (let i = 0; i < p.strips.length; i++) { const s = p.strips[i]; s.n.rotation.z = noise1(this.t * 0.7, i * 7 + p.z) * 0.025; } continue; }
      let still = true; p.strips.forEach((s, i) => { if (hold) { const a = hold * (0.94 + 0.05 * Math.sin(i * 2.3)); s.v = (a - s.a) / dt * 0.3; s.a = a; } else { s.v += (-9.8 / 2.3 * Math.sin(s.a) * 2.2 - s.v * (1.5 + (i % 3) * 0.25)) * dt; s.v = clamp(s.v, -6, 6); s.a = clamp(s.a + s.v * dt, -1.5, 1.5); } if (Math.abs(s.a) > 0.02 || Math.abs(s.v) > 0.05) still = false; s.n.rotation.z = s.a; }); if (still && !hold) p.awake = false;
    }
  }
  reset() { for (const p of this.list) { p.awake = false; for (const s of p.strips) { s.a = s.v = 0; s.n.rotation.z = 0; } } }
}
