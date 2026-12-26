// Shows how to cross to another vehicle: arrows on the deck where to take off, a ring where to land, and the keys to press.
// It reads the mission's goal, so every leap in the campaign gets it. The colour is one that no attack warning uses.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';
const COLOR = [0.08, 0.95, 0.62], RUN = 2.6, WIDTH = 2.2, REACH = 8, DOWN = new Vector3(0, -1, 0), SOLID = { solidOnly: true };
const _a = new Vector3(), _d = new Vector3(), _l = new Vector3();

/**
 * Where to jump from: the spot on the edge of platform P nearest to a point (P-local) on another vehicle, with room to run and no railing.
 * Returns {from, to} in P's own coordinates, to being on the edge, or null.
 */
export function takeoff(physics, P, target) {
  const hw = P.size[0] / 2, hl = P.size[2] / 2, y = P.size[1], side = Math.abs(target.x) > hw + 0.3, s = Math.sign(side ? target.x : target.z), mid = side ? target.z : target.x, lim = (side ? hl : hw) - WIDTH / 2;
  // along: position along the edge, back: distance from it
  const at = (along, back, h) => (side ? _a.set(s * (hw - back), y + h, along) : _a.set(along, y + h, s * (hl - back))), out = side ? _d.set(s, 0, 0) : _d.set(0, 0, s);
  const free = (c) => { for (const o of [-0.8, 0, 0.8]) { if (physics.raycast(P.toWorld(at(c + o, 1, 0.6), new Vector3()), P.dirToWorld(out, new Vector3()), 1.5, SOLID)) return false; for (const back of [0.5, 1.5, RUN - 0.2]) { const h = physics.raycast(P.toWorld(at(c + o, back, 1.6), new Vector3()), DOWN, 2, SOLID); if (!h || Math.abs(h.distance - 1.6) > 0.25) return false; } } return true; };
  for (let i = 0; i <= 40; i++) for (const k of i ? [1, -1] : [1]) { const c = mid + k * i * 0.25; if (Math.abs(c) > lim && i < 40) { const e = clamp(c, -lim, lim); if (i > 0 || !free(e)) continue; return { from: at(e, RUN, 0).clone(), to: at(e, 0.1, 0).clone() }; } if (Math.abs(c) <= lim && free(c)) return { from: at(c, RUN, 0).clone(), to: at(c, 0.1, 0).clone() }; }
  return null;
}

export class LeapGuide {
  constructor(m) { this.m = m; this.ctx = m.ctx; this.goal = null; this.P = null; this.strip = this.ring = null; /** Take-off spot in the current vehicle's coordinates, for tests. */ this.spot = null; this.t = 0; }
  update(dt) {
    const { ctx, m } = this, g = m.goal, live = ctx.game.state === 'playing' && !ctx.game.cinematic, body = ctx.player.body; if (!live || g?.kind !== 'leap' || !g.show) return this.clear();
    const P = body.platform, G = ctx.convoy.get(g.platform); if (!P || !G?.enabled || P === G || this._air(P, G) > REACH) return this.clear();
    if (this.goal !== g || this.P !== P) { this.clear(); this.goal = g; this.P = P; this.t = 0; m.hints.offer('leap', { seconds: 90, when: () => body.platform === P }); }
    if ((this.t -= dt) > 0) return; this.t = 0.25; // the vehicles drift against each other
    const s = takeoff(ctx.physics, P, P.toLocal(G.toWorld(g.pos, _l), _l)); if (!s) return; if (this.spot && this.spot.to.distanceTo(s.to) < 0.6) return; this.spot = s;
    const from = P.toWorld(s.from, new Vector3()), to = P.toWorld(s.to, new Vector3());
    if (this.strip) this.strip.set({ from, to }); else { this.strip = ctx.fx.spawn?.('telegraph_strip', { platform: P, from, to, width: WIDTH, color: COLOR, time: 1e6 }); this.strip?.set?.({ progress: 0.3 }); this.ring = ctx.fx.spawn?.('telegraph_circle', { platform: G, pos: G.toWorld(g.pos, new Vector3()), radius: 1.4, color: COLOR, time: 1e6 }); this.ring?.set?.({ progress: 0.3 }); }
  }
  /** Air between two vehicles, edge to edge. */
  _air(A, B) { const d = (k, i) => Math.max(0, Math.abs(A.position[k] - B.position[k]) - (A.size[i] + B.size[i]) / 2); return Math.hypot(d('x', 0), d('z', 2)); }
  clear() { if (!this.goal) return; this.strip?.stop?.(); this.ring?.stop?.(); this.strip = this.ring = this.goal = this.P = this.spot = null; this.m.hints.drop('leap'); }
}
