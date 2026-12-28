// Pans of hot brine, flush with the street. Whatever has its feet in one is scalded; jumping over is free, and so is a heap of salt to stand on. Built like slag.js.
import { Object3D, Vector3 } from 'three'; import { TD } from '../../world/layout.js'; import { burnPlayer, burnRobot, playerOn, robotsOn } from '../harm.js';
const TICK = 0.25, PLAYER = 12, ROBOT = 40, TOP = 0.14, EDGE = 0.08, _w = new Vector3();
export class Pans {
  constructor(ctx, platforms) {
    this.ctx = ctx; this.list = []; this.wait = this.tick = 0;
    for (const P of platforms) for (const c of P.colliders) if (c.kind === 'pan') { const node = new Object3D(); node.position.set(c.center.x, TD + 0.05, c.center.z); P.object3D.add(node); this.list.push({ name: c.name, platform: P, collider: c, node, center: new Vector3(c.center.x, TD, c.center.z), half: new Vector3(c.half.x, 0.15, c.half.z), fx: null }); }
    this.sections = new Set(this.list.map((z) => z.platform)); ctx.events.on('convoy:train', () => this.reset());
    this.api = { /** Pans of one section (or all): {name, platform, collider, center, half} in platform space. */ zones: (id) => (id ? this.list.filter((z) => z.platform.id === id) : this.list), /** The pan that holds a point (feet, platform space), or null. */ at: (P, l) => this.at(P, l) };
  }
  at(P, l) { if (l.y > TD + TOP || l.y < TD - 0.6) return null; for (const z of this.list) if (z.platform === P && Math.abs(l.x - z.center.x) < z.half.x - EDGE && Math.abs(l.z - z.center.z) < z.half.z - EDGE) return z; return null; }
  update(dt) {
    if (dt <= 0 || this.ctx.convoy.train !== 4) return; const { ctx } = this, cam = ctx.camera.position;
    for (const z of this.list) { const d = z.platform.enabled ? Math.hypot(Math.max(0, Math.abs(cam.x - z.platform.position.x - z.center.x) - z.half.x), Math.max(0, Math.abs(cam.z - z.platform.position.z - z.center.z) - z.half.z)) : 1e9; if (d < 30 && !z.fx) z.fx = ctx.fx?.spawn?.('brine_steam', { node: z.node, pos: z.platform.toWorld(z.center, new Vector3()), extent: z.half.clone(), radius: Math.max(z.half.x, z.half.z), platform: z.platform, life: Infinity }) ?? {}; else if (d > 36 && z.fx) this._still(z); }
    if (this.wait > 0) this.wait -= dt; if (this.wait <= 0) for (const P of this.sections) playerOn(ctx, P, (l, p) => { const z = this.at(P, l); if (!z) return; this.wait += TICK; if (this.wait <= 0) this.wait = TICK; burnPlayer(ctx, P, PLAYER * TICK, 'brine', z.center); const pos = p.body.pos.clone(); ctx.audio?.play?.('scald_hurt', { pos, volume: 0.6 }); ctx.fx?.spawn?.('brine_splash', { pos, platform: P, normal: new Vector3(0, 1, 0), scale: 0.6 }); });
    this.tick -= dt; if (this.tick > 0) return; this.tick = Math.max(0, this.tick + TICK); for (const P of this.sections) if (P.enabled) robotsOn(ctx, P, (l, t) => { if (!this.at(P, l)) return; burnRobot(ctx, t, ROBOT * TICK, 'brine'); if (Math.random() < 0.4) ctx.fx?.spawn?.('brine_splash', { pos: _w.setFromMatrixPosition(t.root.matrixWorld).clone(), platform: P, normal: new Vector3(0, 1, 0), scale: 0.5 }); });
  }
  _still(z) { z.fx?.stop?.(); z.fx = null; }
  reset() { for (const z of this.list) this._still(z); this.wait = this.tick = 0; }
}
