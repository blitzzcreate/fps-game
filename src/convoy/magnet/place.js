// What the hazards of the Lodestar share: which train is on, the two kinds of amber plate one shoots at, who is where, and the marks on the floor.
import { Object3D, Vector3 } from 'three'; import { TEAM } from '../../core/config.js';
export const TRAIN = 12;
/** Linear colours of the marks: whatever the player sets off; the Lift's lodestone; null is the red-orange of anybody else. */
export const AMBER = [1, 0.44, 0.06], VIOLET = [0.3, 0.14, 1];
export const markColor = (by) => (by === 'player' ? AMBER : by === 'lift' ? VIOLET : null);
/** Whose doing it is, for the damage. */ export const teamOf = (by) => (by === 'player' ? TEAM.PLAYER : by === 'lift' || by === 'enemy' || by?.type ? TEAM.ENEMY : TEAM.NEUTRAL);
/** What answers a shot, in the frame of the plate. The square one hangs under the round one, so neither may be too generous. */
const SHAPES = { coil: { type: 'sphere', c: [0, 0, 0], r: 0.28 }, cut: { type: 'box', c: [0, 0, 0], s: [0.5, 0.5, 0.24] } };
/** Half of what counts of a robot up and down from the middle of it, metres. */ const HALF = 0.6;
const _a = new Vector3(), _u = new Vector3(), UP = new Vector3(0, 1, 0);

export class Place {
  constructor(ctx) { this.ctx = ctx; this.Ps = ctx.convoy.trainCars(TRAIN); this.targets = []; this.taken = false; /** Whoever is about: {key: 'player' or the robot, enemy, lo, hi}: the line down the middle of a body, on its platform. Kept, to be filled again. */ this._folk = []; }
  get on() { return this.ctx.convoy.train === TRAIN; }
  emit(name, e) { this.ctx.events.emit(name, e); }
  world(P, x, y, z) { return P.toWorld(new Vector3(x, y, z)); }

  /** A plate at its marker. kind: 'coil' | 'cut'; of: the coil it works, for whoever looks at the target; fn(): the player has hit it. */
  plate(P, m, kind, of, fn) {
    const node = new Object3D(); node.name = `plate_${m.name}`; node.position.copy(m.pos); node.rotation.y = m.ry; P.object3D.add(node); node.updateWorldMatrix(true, false);
    const t = { id: `magnet:${P.id}:${m.name}`, team: TEAM.NEUTRAL, kind: 'plate', plate: kind, of, panel: m.name, marker: m, alive: true, root: node, platform: P, radius: 0.5, hitboxes: [{ node, zone: 'plate', mult: 1, surface: 'metal', ...SHAPES[kind] }], aimPoint: (o = new Vector3()) => P.toWorld(node.position, o), onDamage: (i) => { if (i.team === TEAM.PLAYER) fn(i); return { dealt: 0, killed: false }; } };
    this.targets.push(t); return t;
  }
  /** The rest of the game knows the plates only while the ship is on stage. */
  staff(on) { const { combat } = this.ctx; if (on) for (const t of this.targets) t.root.updateWorldMatrix(true, false); if (on === this.taken || !combat) return; this.taken = on; for (const t of this.targets) on ? combat.register(t) : combat.unregister(t); }

  // ── who is where
  /** Everybody alive on a platform, the player first, wherever their down is just now. Overwritten by the next question. */
  folk(P) {
    const out = this._folk, p = this.ctx.player; let n = 0; const put = (key, enemy) => { const f = (out[n++] ??= { lo: new Vector3(), hi: new Vector3() }); f.key = key; f.enemy = enemy; return f; };
    if (p?.alive && p.body) { const f = put('player', null), up = P.dirToLocal(p.up ?? UP, _u), h = p.body.height ?? 1.8; P.toLocal(p.body.pos, f.lo); f.hi.copy(f.lo).addScaledVector(up, h - 0.3); f.lo.addScaledVector(up, 0.3); }
    for (const e of this.ctx.enemies?.list ?? []) if (e.alive && e.root && e.platform === P) { const f = put(e, e); P.toLocal(e.target?.aimPoint?.(_a) ?? e.root.getWorldPosition(_a), f.lo); f.hi.copy(f.lo); f.hi.y += HALF; f.lo.y -= HALF; }
    out.n = n; return out;
  }
  /** Is somebody's body in this box (a collider), or so near that it would be in it? Whoever stands on top of it is not. */
  busy(P, c, room = 0.42) { const F = this.folk(P); for (let i = 0; i < F.n; i++) { const { lo, hi } = F[i]; let is = true; for (const k of ['x', 'z']) if (Math.min(lo[k], hi[k]) > c.center[k] + c.half[k] + room || Math.max(lo[k], hi[k]) < c.center[k] - c.half[k] - room) is = false; if (is && Math.min(lo.y, hi.y) - 0.3 < c.center.y + c.half.y - 0.02 && Math.max(lo.y, hi.y) + 0.3 > c.center.y - c.half.y) return true; } return false; }

  // ── marks. null without an FX module
  /** A ring of light round a point on a floor. */
  ring(P, [x, y, z], r, time, by) { const color = markColor(by), o = { pos: this.world(P, x, y + 0.02, z), radius: r, time, life: time, normal: UP.clone(), platform: P }; if (color) o.color = color; return this.ctx.fx?.spawn?.('telegraph_circle', o) ?? null; }
  /** A lane on a floor from a to b. */
  lane(P, a, b, width, time, by) { const color = markColor(by), path = [a, b].map(([x, y, z]) => this.world(P, x, y + 0.03, z)), o = { path, pos: path[0], width, time, life: time, normal: UP.clone(), platform: P }; if (color) o.color = color; return this.ctx.fx?.spawn?.('telegraph_strip', o) ?? null; }
}
/** Metres between the segments a-b and c-d (closest points of two lines, clamped). */
export function apart(a, b, c, d) {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - c.x, vy = d.y - c.y, vz = d.z - c.z, wx = a.x - c.x, wy = a.y - c.y, wz = a.z - c.z, A = ux * ux + uy * uy + uz * uz, E = vx * vx + vy * vy + vz * vz, F = vx * wx + vy * wy + vz * wz, C = ux * wx + uy * wy + uz * wz, B = ux * vx + uy * vy + uz * vz, cl = (v) => Math.min(1, Math.max(0, v)); let s = 0, t = 0;
  if (A < 1e-9) t = E < 1e-9 ? 0 : cl(F / E); else if (E < 1e-9) s = cl(-C / A); else { const D = A * E - B * B; s = D > 1e-9 ? cl((B * F - C * E) / D) : 0; t = (B * s + F) / E; if (t < 0) { t = 0; s = cl(-C / A); } else if (t > 1) { t = 1; s = cl((B - C) / A); } }
  return Math.hypot(wx + ux * s - vx * t, wy + uy * s - vy * t, wz + uz * s - vz * t);
}
