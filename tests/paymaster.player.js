// A scripted player for the Paymaster: real controls for the legs (runs, jumps, dashes, gets out of marks), the carbine's real damage and rate for the gun, one shot in two on target.
// buckets: it lures the vault under the ropeway and shoots release plates. Without: rivets, knees and drum with the gun alone.
import { Vector3 } from 'three'; import { TD } from '../src/world/layout.js';
export const F = TD + 0.02, ROOF_Y = F + 3.6;
/** Where the two lines cross the ways of the boss. */ const CROSS = [[0, 13.75], [0, -13.75], [-9, 10.3], [9, -10.3], [9, 17.1], [-9, -17.1]];
export class Fighter {
  constructor(g, { buckets = false, god = false, skill = 1, human = false } = {}) {
    this.g = g; this.c = g.ctx; this.B = g.ctx.paymaster; this.buckets = buckets; this.skill = skill; /** Sees a mark 0.3 s late, leads a bucket by eye, and needs a moment between two tries. */ this.human = human; this.cd = 0; this.plate = 0; this.side = 1; this.stuck = 0; this.jump = 0; this.dash = 0; this.i = 0; this.warn = null; this.rings = []; this.log = []; this.taken = {}; this.loads = 0; this.deaths = 0; this.still = 0; this.worst = 0; this.off = 0;
    const on = (n, f) => g.ctx.events.on(n, f); for (const e of ['start', 'phase', 'part', 'dying', 'dead']) on(`paymaster:${e}`, (p) => this.log.push(p.phase ?? p.name ?? e)); on('paymaster:attack', (p) => { const l = this.B.arena.G.toLocal(p.pos.clone()); if (p.stage === 'end') { if (this.warn?.name === p.name) this.warn = null; return; } if (p.name === 'stamp' && p.stage === 'start') this.rings.push({ x: l.x, z: l.z, y: l.y, t: 0 }); this.warn = { ...p, x: l.x, z: l.z, t: 0, gap: p.gap ? this.B.arena.G.toLocal(p.gap.clone()) : null }; });
    on('player:damage', ({ amount, info }) => { if (!info.weapon) this.odd = JSON.stringify({ ...info, point: 0, dir: 0, normal: 0, origin: 0 }).slice(0, 200); this.taken[info.weapon] = (this.taken[info.weapon] ?? 0) + amount; }); if (god) g.ctx.player.damage = (a, info) => { this.taken[info.weapon] = (this.taken[info.weapon] ?? 0) + a; };
  }
  _move() {
    const { B, c } = this, l = B.arena.player(), b = B.rig.pos, dx = l.x - b.x, dz = l.z - b.z, d = Math.hypot(dx, dz) || 1, W = this.warn; let gx, gz, sprint = true; const R = B.tier === 'roof' ? 17 : 10; if (W) W.t += 1 / 60;
    // Round the vault, always the same way: that is how one gets to see its sides.
    const w = (this.side * 1.05), a = Math.atan2(dx, dz) + w * 0.55; gx = b.x + Math.sin(a) * R; gz = b.z + Math.cos(a) * R;
    if (this.buckets && B.phase !== 2 && !B.open) { const q = CROSS.map(([x, z]) => [x, z, Math.hypot(x - b.x, z - b.z)]).sort((p, r) => p[2] - r[2])[0], ux = q[0] - b.x, uz = q[1] - b.z, n = Math.hypot(ux, uz); if (n > 1.5) { gx = q[0] + (ux / n) * 9 + Math.sin(this.i / 40) * 3; gz = q[1] + (uz / n) * 9; } }
    if (B.tier === 'roof') { gx = Math.sign(b.x) * 4 + Math.sin(this.i / 70) * 5; gz = b.z + Math.cos(this.i / 90) * 9; }
    if (B.open) { const y = B.rig.yaw; gx = b.x - Math.sin(y) * 8; gz = b.z - Math.cos(y) * 8; sprint = Math.hypot(gx - l.x, gz - l.z) > 4; }
    // Out of the marks.
    if (W && this.skill > 0 && (!this.human || W.t > 0.3 || W.stage === 'start')) {
      if (W.name === 'charge') { const y = B.rig.yaw, nx = Math.cos(y), nz = -Math.sin(y), s = (dx * nx + dz * nz) >= 0 ? 1 : -1; gx = l.x + nx * s * 8; gz = l.z + nz * s * 8; if (W.stage === 'start' && Math.abs(dx * nx + dz * nz) < 3.6 && d < 12) this.dash = 2; }
      else if ((W.name === 'throw' || W.name === 'climb') && Math.hypot(l.x - W.x, l.z - W.z) < 5.5) { gx = l.x + (l.x - W.x || 1) * 9; gz = l.z + (l.z - W.z) * 9; }
      else if (W.name === 'stamp' && d < 5) { gx = b.x + (dx / d) * 14; gz = b.z + (dz / d) * 14; }
      else if (W.name === 'payout' && W.stage === 'start' && W.gap) { gx = W.gap.x; gz = W.gap.z; sprint = false; }
      else if (W.name === 'beam' || (W.name === 'strafe' && W.stage === 'telegraph')) { gx = l.x + (dz / d) * this.side * 7; gz = l.z - (dx / d) * this.side * 7; }
    }
    if (Math.abs(gx) > 14.6) { gx = Math.sign(gx) * 14.2; if (Math.abs(l.x) > 13.5 && this.i % 90 === 0) this.side = -this.side; } if (Math.abs(gz) > 30) { gz = Math.sign(gz) * 29; if (Math.abs(l.z) > 28 && this.i % 90 === 0) this.side = -this.side; }
    const mx = gx - l.x, mz = gz - l.z, m = Math.hypot(mx, mz); if (m > 1.5 && Math.hypot(c.player.body.vel.x, c.player.body.vel.z) < 1.2) { if (++this.stuck > 14) { this.jump = 12; this.stuck = 0; if (++this.i % 3 === 0) this.side = -this.side; } } else this.stuck = 0;
    for (const r of this.rings) { r.t += 1 / 60; const rr = 1.6 + 11 * (r.t - 0.0), dd = Math.hypot(l.x - r.x, l.z - r.z); if (dd - rr < 3 && dd - rr > 1.2 && r.y < 2) this.jump = 3; } this.rings = this.rings.filter((r) => r.t < 1.6);
    const y = c.player.yaw, sx = m > 0.4 ? mx / m : 0, sz = m > 0.4 ? mz / m : 0; c.input.bot = { move: { x: sx * Math.cos(y) - sz * Math.sin(y), y: -(sx * Math.sin(y) + sz * Math.cos(y)) }, look: { x: 0, y: 0 }, down: { sprint, jump: this.jump-- > 0, dash: this.dash-- > 0 } };
  }
  _shoot() {
    const { B, c } = this, p = c.player, eye = p.eyePos; this.cd -= 1 / 60; this.plate -= 1 / 60;
    if (this.buckets && this.plate <= 0 && !B.climbing && !(B.staggered && B.phase !== 2)) for (const q of c.convoyArt.ropeway.buckets) {
      if (!q.full || q.state !== 'riding' || q.platform !== 'square') continue; const at = B.arena.G.toLocal(c.convoyArt.ropeway.below(q, new Vector3())), v = B.walker.vel, T = 0.9, ex = this.human ? Math.sin(this.i * 1.7) * 2.2 : 0, ez = this.human ? Math.cos(this.i * 2.3) * 2.2 : 0; if (B.edge(at.x - v.x * T + ex, at.z - v.z * T + ez) > (B.tier === 'roof' ? 1.7 : 0.6)) continue; const aim = q.target.aimPoint(new Vector3()); if (!c.physics.clearLine(eye, aim.clone().lerp(eye, 0.03))) continue; this.plate = this.human ? 3 : 0.7; this.loads++; if (this.human && this.i % 10 < 4) return; /* missed the plate */ c.combat.hitscan({ origin: eye.clone(), dir: aim.sub(eye).normalize(), damage: 24, team: 'player', weapon: 'kestrel' }); return;
    }
    if (this.cd > 0) return;
    // Its robots come first, unless something of its own lies open.
    const bare = B.open || B.kneesLeft().some((k) => B.phase === 2 && B.knees[k.slice(5)].open > 0); if (!bare) for (const e of c.enemies.alive ?? []) { const T = e.target; if (!T?.alive || !T.aimPoint) continue; const at = T.aimPoint(new Vector3()); if (at.distanceTo(eye) > 45 || !c.physics.clearLine(eye, at.clone().lerp(eye, 0.03))) continue; const dir = at.sub(eye).normalize(), h = c.combat.raycastTargets(eye, dir, 60, { team: 'player' }); if (h?.target !== T) continue; this.cd = this.human ? 0.26 : 0.17; c.combat.hitscan({ origin: eye.clone(), dir, damage: 24, team: 'player', weapon: 'kestrel', falloff: [28, 80, 0.55] }); return; }
    for (const n of [...B.targetParts, ...(B.ajar ? ['hull'] : [])]) { const T = B.targets[n]; if (!T.hitboxes.some((h) => h.zone === 'core' && h.enabled)) continue; const spots = n.startsWith('seal') ? T.hitboxes.filter((h) => h.enabled).map((h) => new Vector3().setFromMatrixPosition(h.node.matrixWorld)) : n === 'hull' ? [B.rig.at('core')] : [T.aimPoint(new Vector3())];
      for (const at of spots) { const dir = at.clone().sub(eye).normalize(), h = c.combat.raycastTargets(eye, dir, 80, { team: 'player' }); if (h?.target !== T || h.zone !== 'core' || !c.physics.clearLine(eye, h.point.clone().lerp(eye, 0.03))) continue; this.cd = this.human ? 0.26 : 0.17; c.combat.hitscan({ origin: eye.clone(), dir, damage: 24, team: 'player', weapon: 'kestrel', falloff: [28, 80, 0.55] }); return; } }
  }
  /** It must never leave its graph, and never stand about. */
  _watch() { const { B } = this; if (!B.active || B.dying) return; const p = B.rig.pos; if (!B.climbing && !B.staggered) this.off = Math.max(this.off, B.walker.off(p.x, p.z, B.tier)); const moving = B.walker.v > 0.2 || B.staggered || B.climbing || !B.alive; this.still = moving ? 0 : this.still + 1 / 60; if (this.still > this.worst) { this.worst = this.still; this.worstAt = `${B.phase} ${this.warn?.name} ${p.x.toFixed(1)},${p.z.toFixed(1)}`; } }
  tick() { this.i++; const { g, c } = this; if (c.player.alive) { this._move(); this._shoot(); } g.step(1); this._watch(); }
  run(seconds, until) { for (let i = 0; i < seconds * 60; i++) { if (until()) { this.c.input.bot = null; return i / 60; } this.tick(); } this.c.input.bot = null; return -1; }
}
/** The square, its ropeway on, the player somewhere on it. */
export function stage(g, at = [3.6, F, 24], { ropes = true, again = false } = {}) { if (again) g.respawn(); else g.start(); const { ctx } = g; ctx.convoy.setTrain(4); ctx.convoyArt.ropeway.clear(); if (ropes) ctx.convoyArt.ropeway.setActive('square', true); g.teleport('square', at); g.step(5); }
