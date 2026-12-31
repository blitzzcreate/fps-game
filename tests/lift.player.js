// A scripted player for the Lift: real controls for the legs (runs, dashes, gets out of marks, jumps the chain, ducks under the high half of the sweep), the carbine's real damage and rate for the gun.
// coils: it switches a deck coil on when the Lift is within its reach or stands on it, cuts it again so that its shots fly straight, and shoots the plates on the gantry. Without: only what lies open by itself. human: sees everything 0.3 s late, fires slower and misses plates.
import { Vector3 } from 'three'; import { COILS, DECK, ROOM, VIOLET } from '../src/lift/arena.js'; import { footOn } from '../src/lift/phase2.js'; import { COAT } from '../src/lift/phase1.js';
export const F = DECK + 0.02; const flat = (a, x, z) => Math.hypot(a.x - x, a.z - z), CELL = 0.5, NX = 104, NZ = 136, TAU = Math.PI * 2, at = (x, z) => Math.min(NX - 1, Math.max(0, Math.floor((x + 26) / CELL))) + Math.min(NZ - 1, Math.max(0, Math.floor((z + 34) / CELL))) * NX, mid = (n) => [((n % NX) + 0.5) * CELL - 26, (Math.floor(n / NX) + 0.5) * CELL - 34];
/** Places on the deck with room round them. */ const STANDS = [[0, 20], [-7, 16], [7, 16], [-13, 7], [13, 7], [-17, 0], [11, -3], [-10, -5], [6, -10], [-6, -10], [0, -16], [-18, 17], [18, 17], [-19, -14.5], [18, -16], [0, 11], [-9, 28], [6, 28.6]];
export class Salvor {
  constructor(g, { coils = false, god = false, human = false } = {}) {
    Object.assign(this, { g, c: g.ctx, B: g.ctx.lift, coils, human, cd: 0, plate: 0, i: 0, stuck: 0, jump: 0, dash: 0, duck: 0, log: [], taken: {}, plates: 0, bent: 0, marks: new Set(), routeAt: -99, route: [], post: [0, 20], since: new Map() }); const on = (n, f) => g.ctx.events.on(n, f);
    for (const e of ['start', 'phase', 'part', 'dying', 'dead']) on(`lift:${e}`, (p) => this.log.push(`${p.phase ?? p.name ?? e}@${Math.round(this.B.script.now)}`)); on('hit', (h) => { if (h.bent && h.team === 'player' && h.amount > 0) this.bent++; });
    on('player:damage', ({ amount, info }) => { const k = info.weapon; this.taken[k] = (this.taken[k] ?? 0) + amount; }); if (god) g.ctx.player.damage = (a, info) => { this.taken[info?.weapon] = (this.taken[info?.weapon] ?? 0) + a; return a; }; this._watch();
  }
  /** Every circle and strip on the deck is something it can see: that is how a player knows. The lines under the arms go round: those it times. */
  _watch() { const fx = this.c.fx, old = fx.spawn, me = this; fx.spawn = (name, o) => { const h = old.call(fx, name, o) ?? { stop() {}, set() {} }; if (!name.startsWith('telegraph_') || o.color !== VIOLET || me.B.arms || o.life > 4) return h; const G = o.platform, m = { t: 0, r: o.radius, w: o.width, p: o.pos && G.toLocal(o.pos.clone()), a: o.from && G.toLocal(o.from.clone()), b: o.to && G.toLocal(o.to.clone()) }; me.marks.add(m); return { stop() { me.marks.delete(m); h.stop?.(); }, set(q) { if (q.pos) G.toLocal(q.pos, m.p); if (q.from) G.toLocal(q.from, m.a); if (q.to) G.toLocal(q.to, m.b); h.set?.(q); } }; }; }
  _inside(m, x, z, pad) { if (m.p) return flat(m.p, x, z) < m.r + pad; const { a, b } = m, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, t = ((x - a.x) * dx + (z - a.z) * dz) / L, s = Math.abs((x - a.x) * dz - (z - a.z) * dx) / L; return t > -pad && t < L + pad && s < m.w / 2 + pad; }
  _grid() {
    const n = (this.grid ??= new Uint8Array(NX * NZ)), A = this.B.arena; for (let i = 0; i < n.length; i++) { const [x, z] = mid(i); n[i] = A.in(x, z) ? 0 : 1; }
    for (const c of A.G.colliders) { if (!c.enabled || c.solid === false || ['quay', 'coil', 'plating', 'dais', 'stairs'].includes(c.kind)) continue; const a = c.aabb; if (a.max.y < DECK + 0.35 || a.min.y > DECK + 1.7) continue; for (let x = Math.max(0, Math.floor((a.min.x + 25.6) / CELL)); x <= Math.min(NX - 1, Math.floor((a.max.x + 26.4) / CELL)); x++) for (let z = Math.max(0, Math.floor((a.min.z + 33.6) / CELL)); z <= Math.min(NZ - 1, Math.floor((a.max.z + 34.4) / CELL)); z++) n[x + z * NX] = 1; }
    const D = this.B.drive; if (D.keel < 2) for (let i = 0; i < n.length; i++) { const [x, z] = mid(i); if (Math.hypot(x - D.x, z - D.z) < 5) n[i] = 1; }
  }
  _way(l, gx, gz) {
    if (this.i - this.routeAt < 12 && this.goal && flat(this.goal, gx, gz) < 1.5) return; this.routeAt = this.i; this.goal = { x: gx, z: gz }; const s = at(l.x, l.z), from = new Int32Array(NX * NZ).fill(-1), q = [s]; from[s] = s; let best = s, bd = 1e9, e = -1; const t = at(gx, gz);
    for (let i = 0; i < q.length; i++) { const n = q[i], [x, z] = mid(n), d = Math.hypot(x - gx, z - gz); if (d < bd) { bd = d; best = n; } if (n === t) { e = n; break; } for (const [dx, k] of [[1, 1], [-1, -1], [0, NX], [0, -NX]]) { const m = n + k; if (m < 0 || m >= from.length || from[m] >= 0 || (dx && Math.floor(m / NX) !== Math.floor(n / NX)) || (this.grid[m] && !(this.grid[n] && i < 40))) continue; from[m] = n; q.push(m); } }
    const r = []; for (let n = e >= 0 ? e : best; n !== s && n >= 0; n = from[n]) r.push(mid(n)); this.route = r.reverse();
  }
  _free(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3); for (let i = 1; i <= n; i++) if (this.grid[at(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)]) return false; return true; }
  /** Where it would like to be: ten to eighteen metres from it, on the side of whatever is open. */
  _wish(l) {
    const { B } = this, D = B.drive, w = Math.sin(this.i / 55) * 1.2; if (this.i % 20 === 0) {
      const o = B.targetParts.find((q) => q.open), far = (s) => Math.hypot(s[0] - D.x, s[1] - D.z), toward = o && o.phase < 3 ? (() => { const p = B.rig.here(o.name), a = Math.atan2(p.x - D.x, p.z - D.z); return (s) => { const b = Math.atan2(s[0] - D.x, s[1] - D.z); return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) * 9; }; })() : () => 0, seen = o && this._sight(o);
      if (!seen) this.post = STANDS.map((s) => { const d = far(s), g = B.phase === 2 && !o && B.goal ? B.arena.coils.find((c) => c.id === B.goal) : null; return [s, flat(l, ...s) * 0.45 + (d < 8 ? 40 : 0) + Math.abs(d - 13) * 0.8 + toward(s) + (B.phase === 3 && s[1] < -9 ? 12 : 0) + (g ? Math.abs(Math.hypot(s[0] - g.x, s[1] - g.z) - 10) * 0.8 : 0)]; }).sort((u, v) => u[1] - v[1])[0][0];
    } return [this.post[0] + w, this.post[1] + w * 0.4];
  }
  _sight(q) { const eye = this.c.player.eyePos, p = q.aimPoint(new Vector3()), dir = p.clone().sub(eye).normalize(); return this.c.combat.raycastTargets(eye, dir, 90, { team: 'player', straight: true })?.target === q; }
  _stick(mx, mz, sprint) { const p = this.c.player, m = Math.hypot(mx, mz), sx = m > 0.18 ? mx / m : 0, sz = m > 0.18 ? mz / m : 0; if (sprint && m > 0.5 && !this.c.combat.busy) p.yaw = Math.atan2(-sx, -sz); const Y = p.yaw; this.c.input.bot = { move: { x: sx * Math.cos(Y) - sz * Math.sin(Y), y: -(sx * Math.sin(Y) + sz * Math.cos(Y)) }, look: { x: 0, y: 0 }, down: { sprint, jump: this.jump-- > 0, dash: this.dash-- > 0, slide: this.duck-- > 0 } }; }
  /** Seconds until each arm is here, and which it is. */ arms(l) { const s = this.B.arms, P = Math.atan2(l.x - s.x, l.z - s.z); return s.arms.map((q) => { const d = (P - q.angle) * s.dir; return { low: q.low, t: (((d % TAU) + TAU) % TAU) / Math.max(0.6, s.v) }; }); }
  _move() {
    const { B, c } = this, p = c.player, l = B.arena.player().clone(), late = this.human ? 0.3 : 0; for (const m of this.marks) m.t += 1 / 60; if (!this.grid || this.i % 15 === 0) this._grid(); const seen = [...this.marks].filter((m) => m.t > late); let [gx, gz] = this._wish(l), sprint = flat(l, gx, gz) > 4; const hot = (x, z, pad = 0.6) => seen.some((m) => this._inside(m, x, z, pad));
    if (B.arms) { let low = 9, high = 9; for (const q of this.arms(l)) if (q.low) low = Math.min(low, q.t); else high = Math.min(high, q.t); if (low < 0.2 && p.body.grounded) this.jump = 14; if (high < 0.3 && p.body.grounded) this.duck = 8; if (high < 0.3 || this.duck > 0) { this._stick(0, 0, false); return; } }
    if (hot(l.x, l.z)) {
      const f = this.flee; let best = f && flat(l, ...f) > 0.5 && flat(l, ...f) < 9 && !hot(...f) && this._free(l.x, l.z, ...f) ? 0 : 1e9; if (best) for (let k = 0; k < 24; k++) for (const r of [0.9, 1.3, 1.8, 2.5, 3.5, 5, 7]) { const x = l.x + Math.cos(k * 0.2618) * r, z = l.z + Math.sin(k * 0.2618) * r; if (this.grid[at(x, z)] || !this._free(l.x, l.z, x, z) || hot(x, z, r < 1.5 ? 0.42 : 0.6)) continue; const d = r + 0.12 * Math.hypot(x - gx, z - gz) - (0.12 * (p.body.vel.x * (x - l.x) + p.body.vel.z * (z - l.z))) / r; if (d < best) { best = d; this.flee = [x, z]; } }
      if (best < 1e9) { [gx, gz] = this.flee; sprint = flat(l, gx, gz) > 1.4; const urgent = seen.some((m) => m.t > 0.95 && this._inside(m, l.x, l.z, 0.1)); if (urgent && p.dashCharges > 0 && this.i - (this.dashAt ?? -99) > 40) { this.dash = 3; this.dashAt = this.i; } }
    } else if (hot(gx, gz)) { gx = l.x; gz = l.z; sprint = false; }
    let tx = gx, tz = gz; if (!this._free(l.x, l.z, gx, gz)) { this._way(l, gx, gz); while (this.route.length > 1 && flat(l, ...this.route[0]) < 0.5) this.route.shift(); let k = Math.min(this.route.length - 1, 10); while (k > 0 && !this._free(l.x, l.z, ...this.route[k])) k--; if (this.route[k]) [tx, tz] = this.route[k]; }
    let mx = tx - l.x, mz = tz - l.z; const m = Math.hypot(mx, mz), v = p.body.vel; if (m > 0.4 && !hot(l.x, l.z) && hot(l.x + (mx / m) * 1.1, l.z + (mz / m) * 1.1)) mx = mz = 0; if (m > 0.8 && Math.hypot(mx, mz) > 0 && Math.hypot(v.x, v.z) < 0.6) { if (++this.stuck > 20) { this.jump = 10; this.stuck = 0; } } else this.stuck = 0; this._stick(mx, mz, sprint);
  }
  _fire(eye, dir) { this.cd = this.human ? 0.26 : 0.17; this.c.player.lastShot = this.c.time.now; this.c.combat.hitscan({ origin: eye.clone(), dir, damage: 24, team: 'player', weapon: 'kestrel', falloff: [28, 80, 0.55] }); }
  _try(Q, p, eye) { const dir = p.clone().sub(eye).normalize(), h = this.c.combat.raycastTargets(eye, dir, 90, { team: 'player' }); if (h?.target !== Q) return false; if (!h.bent) { const w = this.c.physics.raycast(eye, dir, h.distance + 0.01, { visual: true }); if (w && w.distance < h.distance) return false; } this._fire(eye, dir); return true; }
  /** Shoot an amber plate, if it can be seen. */
  _plate(q, eye) { const t = q.root.getWorldPosition(new Vector3()), dir = t.clone().sub(eye).normalize(), h = this.c.combat.raycastTargets(eye, dir, 80, { team: 'player', straight: true }); if (h?.target !== q) return false; if (this.c.physics.raycast(eye, dir, h.distance - 0.05, { visual: true })) return false; this.plate = this.human ? 0.8 : 0.4; if (this.human && (this.tries = (this.tries ?? 0) + 1) % 5 < 2) return true; /* missed */ this._fire(eye, dir); this.plates++; return true; }
  _wants() {
    const { B } = this, D = B.drive, W = this.c.convoyArt.coils; if (!this.coils) return []; if (B.phase === 3) return B.plate === 'ready' && !B.staggered ? B.plates : []; const list = COILS.map((id) => W.get(ROOM, id));
    if (B.phase === 1) { const on = list.filter((q) => q.state === 'on' && B.had.has(q.id)); /* it has done what it was for: off with it, or no shot goes where it is sent */ if (on.length) return on.flatMap((q) => q.cuts); if (B.open || B.gone(1) >= COAT.need) return []; return list.filter((q) => W.lit(q) && Math.hypot(q.def.at[0] - D.x, q.def.at[2] - D.z) < 14.5).flatMap((q) => q.panels); }
    return B.left(2).some((q) => q.open) ? [] : list.filter((q) => W.lit(q) && footOn(B, { x: q.def.at[0], z: q.def.at[2] })).flatMap((q) => q.panels);
  }
  _shoot() {
    const { B, c } = this, eye = c.player.eyePos.clone(); this.cd -= 1 / 60; this.plate -= 1 / 60; if (!B.active || B.dying) return; if (this.plate <= 0 && this.cd <= 0) for (const q of this._wants()) if (this._plate(q, eye)) return; if (this.cd > 0) return;
    for (const q of B.targetParts.filter((k) => k.open)) { const p = q.aimPoint(new Vector3()), s = new Vector3().subVectors(p, eye).cross(new Vector3(0, 1, 0)).normalize(), r = eye.distanceTo(p); for (const [a, h] of c.physics.magnet.any ? [[0, 0], [0, 0.12], [0.12, 0], [-0.12, 0], [0.25, 0.1], [-0.25, 0.1], [0.4, 0.2], [-0.4, 0.2]] : [[0, 0], [0, 0.05], [0.05, 0], [-0.05, 0]]) if (this._try(q, p.clone().addScaledVector(s, a * r).setY(p.y + h * r), eye)) return; }
    for (const e of c.enemies.alive ?? []) { const t = e.target; if (t?.alive && t.aimPoint) { const p = t.aimPoint(new Vector3()); if (p.distanceTo(eye) < 45 && this._try(t, p, eye)) return; } }
  }
  forget() { this.marks.clear(); this.route = []; this.flee = null; }
  tick() { this.i++; if (this.c.player.alive) { this._move(); this._shoot(); } this.g.step(1); }
  run(seconds, until) { for (let i = 0; i < seconds * 60; i++) { if (until()) { this.c.input.bot = null; return i / 60; } this.tick(); } this.c.input.bot = null; return -1; }
}
/** The foredeck, the player at the checkpoint before the fight. */
export function stage(g, to = 'cp_lift', { again = false } = {}) { if (again) g.respawn(); else g.start(); const { ctx } = g; ctx.convoy.setTrain(12); g.teleport(ROOM, to); g.step(5); }
