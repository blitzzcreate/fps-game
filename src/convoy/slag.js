// Troughs of molten slag, flush with the deck. Whatever has its feet in one burns; jumping over is free.
import { Object3D, Vector3 } from 'three'; import { D } from '../world/layout.js'; import { burnPlayer, burnRobot, playerOn, robotsOn } from './harm.js'; import { lampGlobals } from './lamplight.js';
const TICK = 0.25, PLAYER = 18, ROBOT = 60, TOP = 0.14 /* feet higher than this above the deck are clear of it */, EDGE = 0.08 /* forgiveness at the lip */, _w = new Vector3();
export class Slag {
  constructor(ctx, arts) {
    this.ctx = ctx; this.list = []; this.tick = 0; this.wait = 0; this.t = 0;
    for (const a of arts) for (const c of a.platform.colliders) if (c.kind === 'slag') { const node = new Object3D(); node.position.set(c.center.x, D + 0.02, c.center.z); a.platform.object3D.add(node); this.list.push({ name: c.name, platform: a.platform, collider: c, node, center: new Vector3(c.center.x, D, c.center.z), half: new Vector3(c.half.x, 0.15, c.half.z), fx: null, snd: null }); }
    this.pools = new Set(this.list.map((z) => z.platform)); ctx.events.on('convoy:train', () => this._quiet());
  }
  /** Troughs of one car (or all): {name, platform, collider, center, half} in platform space. */
  zones(id) { return id ? this.list.filter((z) => z.platform.id === id) : this.list; }
  /** Is a point in platform space (feet) in slag? */
  at(P, l) { if (l.y > D + TOP || l.y < D - 0.6) return null; for (const z of this.list) if (z.platform === P && Math.abs(l.x - z.center.x) < z.half.x - EDGE && Math.abs(l.z - z.center.z) < z.half.z - EDGE) return z; return null; }
  update(dt) {
    if (dt <= 0) return; const { ctx } = this; lampGlobals.uSlagTime.value = this.t = (this.t + dt) % 4000; const on = ctx.convoy.train === 2; if (!on) return; const cam = ctx.camera.position;
    for (const z of this.list) {   // the glow in the air and the sound, only for the troughs you are near
      const d = z.platform.enabled ? z.node.getWorldPosition(_w).distanceTo(cam) : 1e9; if (d < 26 && !z.fx) { z.fx = ctx.fx?.spawn?.('ember_drift', { node: z.node, pos: _w.clone(), radius: Math.max(z.half.x, z.half.z), extent: z.half.clone(), platform: z.platform, scale: 1, life: Infinity }) ?? {}; z.snd = ctx.audio?.play?.('slag_loop', { node: z.node, loop: true, volume: 0.7 }); } else if (d > 32 && z.fx) this._stop(z);
    }
    this.wait -= dt; const beat = (this.tick -= dt) <= 0; if (beat) this.tick += TICK; if (this.tick <= -TICK) this.tick = 0;
    if (this.wait <= 0) for (const P of this.pools) playerOn(ctx, P, (l, p) => { const z = this.at(P, l); if (!z) return; this.wait = TICK; burnPlayer(ctx, P, PLAYER * TICK, 'slag', z.center); const pos = p.body.pos.clone(); ctx.audio?.play?.('slag_sizzle', { pos, volume: 0.8 }); ctx.fx?.spawn?.('molten_splash', { pos, platform: P, normal: new Vector3(0, 1, 0), scale: 0.6 }); });
    if (beat) for (const P of this.pools) if (P.enabled) robotsOn(ctx, P, (l, t) => { const z = this.at(P, l); if (z) { burnRobot(ctx, t, ROBOT * TICK, 'slag'); if (Math.random() < 0.5) ctx.fx?.spawn?.('molten_splash', { pos: new Vector3().setFromMatrixPosition(t.root.matrixWorld), platform: P, scale: 0.5 }); } });
  }
  _stop(z) { z.fx?.stop?.(); z.snd?.stop?.(0.4); z.fx = z.snd = null; }
  _quiet() { for (const z of this.list) this._stop(z); }
  reset() { this._quiet(); this.tick = this.wait = 0; }
}
