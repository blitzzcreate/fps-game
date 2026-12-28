// Doors, shopfronts and thin walls that a bailiff can come through. Only breach() opens one: not the player, not grenades, not salt.
import { Vector3 } from 'three'; import { playerOn, robotsOn } from '../harm.js';
const REACH = 2, SHOVE = 6.5, _l = new Vector3();
export class Panels {
  constructor(ctx, platforms) {
    this.ctx = ctx; this.list = platforms.flatMap((P) => P.colliders.filter((c) => c.kind === 'panel').map((c) => ({ name: c.name, platform: P, collider: c, broken: false })));
    this.api = { list: this.list, get: (id, name) => this.get(id, name), breach: (id, name, o) => this.breach(id, name, o), reset: () => this.reset() };
  }
  get(id, name) { return this.list.find((p) => p.platform.id === id && p.name === name) ?? null; }
  /** by: who (a robot, or a name). dir: which way they are going (world); without it, away from `by`. Switching the collider off is all the navigation needs: it watches the dynamic ones. */
  breach(id, name, { by = null, dir = null } = {}) {
    const p = this.get(id, name); if (!p || p.broken) return false; const { ctx } = this, P = p.platform, c = p.collider, thin = c.half.x < c.half.z, side = (v) => Math.sign(thin ? v.x : v.z), n = new Vector3(); let s = dir ? side(P.dirToLocal(_l.copy(dir), _l)) : 0; if (!s && by?.pos?.isVector3) s = side(_l.subVectors(c.center, by.pos)); /* a robot's pos is in platform space */
    n.set(thin ? s || 1 : 0, 0, thin ? 0 : s || 1); p.broken = true; c.enabled = false; const across = thin ? c.half.z : c.half.x, floor = c.center.y - c.half.y;
    /** Metres beyond the panel, or 0 if out of reach. */ const far = (l) => { const x = l.x - c.center.x, z = l.z - c.center.z, d = thin ? x * n.x : z * n.z, o = Math.max(0, Math.abs(thin ? z : x) - across); return l.y < floor - 1 || l.y > floor + 2.4 || (s && d < -0.1) || Math.hypot(d, o) > REACH ? 0 : 1; };
    const push = (l) => { const v = new Vector3(l.x - c.center.x, 0, l.z - c.center.z).multiplyScalar(0.25).addScaledVector(n, s ? 1 : Math.sign(thin ? l.x - c.center.x : l.z - c.center.z) || 1); return v.normalize(); };
    playerOn(ctx, P, (l, pl) => { if (!far(l)) return; pl.knockback?.(P.dirToWorld(push(l), new Vector3()).multiplyScalar(SHOVE).setY(2.6)); ctx.cameraRig?.shake?.(0.45); }); robotsOn(ctx, P, (l, t) => { if (t.enemy && t.enemy !== by && far(l)) { const v = push(l); t.enemy.shove?.(v.x, v.z, 5); } });
    const pos = P.toWorld(c.center, new Vector3()); ctx.cameraRig?.shake?.(0.3, { pos, radius: 16 }); ctx.events.emit('panel:breach', { platform: id, name, pos, dir: P.dirToWorld(n, new Vector3()), by }); return true;
  }
  reset() { for (const p of this.list) { p.broken = false; p.collider.enabled = true; } }
}
