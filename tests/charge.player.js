// A scripted player for the Charge: real controls for the legs (runs, dashes, gets out of marks and out of pans that are about to go live, stands on the boards when there is nowhere else), the carbine's real damage and rate for the gun.
// brine: it shoots standpipes and breakers so that a pan is live when a chain hangs over it, and the plates of the earthing link. Without: only what lies open by itself, and in the second phase the plates, because there is no other way. human: sees everything 0.3 s late, fires slower and misses plates.
import { Vector3 } from 'three'; import { BLUE } from '../src/charge/arena.js';
import { VOLT } from '../src/world/layout.js';
export const F = 0.62, T = 0.87; const flat = (a, x, z) => Math.hypot(a.x - x, a.z - z), CELL = 0.5, NX = 128, NZ = 160, at = (x, z) => Math.floor((x + 32) / CELL) + Math.floor((z + 40) / CELL) * NX, mid = (n) => [((n % NX) + 0.5) * CELL - 32, (Math.floor(n / NX) + 0.5) * CELL - 40];
const FLOORS = new Set(['bank', 'bed', 'pan', 'boards', 'mat', 'quay']);
/** From where one sees the plates that belong together: the pan, its standpipe, the breakers that get to it, a place on the bank. */
export const POSTS = [{ pan: 'n2', pipe: 'w_n2', bars: ['b_n1'], at: [-4, 29.6] }, { pan: 'n4', pipe: 'w_n4', bars: ['b_n7'], at: [-26.4, -7] }, { pan: 'n8', pipe: 'w_n8', bars: ['b_n9', 'b_n5'], at: [4, -30] }, { pan: 'n6', pipe: 'w_n6', bars: ['b_n3'], at: [26.4, 7] }];
export class Fitter {
  constructor(g, { brine = false, god = false, human = false } = {}) {
    Object.assign(this, { g, c: g.ctx, B: g.ctx.charge, brine, human, cd: 0, plate: 0, i: 0, stuck: 0, jump: 0, dash: 0, log: [], taken: {}, plates: 0, marks: new Set(), frames: new Map(), gap: null, routeAt: -99, route: [], post: POSTS[0] }); const on = (n, f) => g.ctx.events.on(n, f), loc = (p) => this.B.arena.G.toLocal(p.clone());
    for (const e of ['start', 'phase', 'part', 'dying', 'dead']) on(`charge:${e}`, (p) => this.log.push(p.phase ?? p.name ?? e)); on('charge:attack', (p) => { const t = this.B.script.now; if (p.name === 'ring') this.gap = p.stage === 'end' ? null : { ...loc(p.gap), t: this.gap?.t ?? t }; });
    on('player:damage', ({ amount, info }) => { const k = info.weapon === 'shock' ? `shock_${info.by}` : info.weapon; this.taken[k] = (this.taken[k] ?? 0) + amount; }); if (god) g.ctx.player.damage = (a, info) => { this.taken[info?.weapon] = (this.taken[info?.weapon] ?? 0) + a; return a; }; this._watch();
  }
  /** Every circle and strip on the floor is something it can see: that is how a player knows. */
  _watch() { const fx = this.c.fx, old = fx.spawn, me = this; fx.spawn = (name, o) => { const h = old.call(fx, name, o) ?? { stop() {}, set() {} }; if (!name.startsWith('telegraph_') || o.color !== BLUE) return h; const G = o.platform, m = { t: 0, r: o.radius, w: o.width, p: o.pos && G.toLocal(o.pos.clone()), a: o.from && G.toLocal(o.from.clone()), b: o.to && G.toLocal(o.to.clone()) }; me.marks.add(m); return { stop() { me.marks.delete(m); h.stop?.(); }, set(q) { if (q.pos) G.toLocal(q.pos, m.p); if (q.from) G.toLocal(q.from, m.a); if (q.to) G.toLocal(q.to, m.b); h.set?.(q); } }; }; }
  _inside(m, x, z, pad) { if (m.p) return flat(m.p, x, z) < m.r + pad; const { a, b } = m, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, t = ((x - a.x) * dx + (z - a.z) * dz) / L, s = Math.abs((x - a.x) * dz - (z - a.z) * dx) / L; return t > -pad && t < L + pad && s < m.w / 2 + pad; }
  _grid() {
    const n = (this.grid ??= new Uint8Array(NX * NZ)), A = this.B.arena; for (let i = 0; i < n.length; i++) { const [x, z] = mid(i); n[i] = Math.abs(x) < 29.4 && Math.abs(z) < 34 ? 0 : 1; }
    for (const c of A.G.colliders) { if (!c.enabled || c.solid === false || FLOORS.has(c.kind)) continue; const a = c.aabb; if (a.max.y < 1 || a.min.y > 2.4) continue; for (let x = Math.max(0, Math.floor((a.min.x + 31.58) / CELL)); x <= Math.min(NX - 1, Math.floor((a.max.x + 32.42) / CELL)); x++) for (let z = Math.max(0, Math.floor((a.min.z + 39.58) / CELL)); z <= Math.min(NZ - 1, Math.floor((a.max.z + 40.42) / CELL)); z++) n[x + z * NX] = 1; }
  }
  _way(l, gx, gz) {
    if (this.i - this.routeAt < 12 && this.goal && flat(this.goal, gx, gz) < 1.5) return; this.routeAt = this.i; this.goal = { x: gx, z: gz }; this._grid(); const s = at(l.x, l.z), from = new Int32Array(NX * NZ).fill(-1), q = [s]; from[s] = s; let best = s, bd = 1e9, e = -1; const t = at(gx, gz);
    for (let i = 0; i < q.length; i++) { const n = q[i], [x, z] = mid(n), d = Math.hypot(x - gx, z - gz); if (d < bd) { bd = d; best = n; } if (n === t) { e = n; break; } for (const [dx, k] of [[1, 1], [-1, -1], [0, NX], [0, -NX]]) { const m = n + k; if (m < 0 || m >= from.length || from[m] >= 0 || (dx && Math.floor(m / NX) !== Math.floor(n / NX)) || (this.grid[m] && !(this.grid[n] && i < 40))) continue; from[m] = n; q.push(m); } }
    const r = []; for (let n = e >= 0 ? e : best; n !== s && n >= 0; n = from[n]) r.push(mid(n)); this.route = r.reverse();
  }
  _free(ax, az, bx, bz) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.3); for (let i = 1; i <= n; i++) if (this.grid[at(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)]) return false; return true; }
  bar(id) { return this.c.convoyArt.bars.get('beds', id); } pan(id) { return this.c.convoyArt.pans.get('beds', id); } pipe(id) { return this.c.convoyArt.pipes.get('beds', id); }
  /** Where it would like to be: where the plates of a pan can be seen that it can still use; at the bank by the tier that is left; in the last phase on the boards before a flank, with the plate and the board in view. */
  _wish(l) {
    const { B, i } = this, w = Math.sin(i / 55), u = Math.cos(i / 40), usable = (p) => p.bars.some((b) => !this.bar(b).locked);
    if (B.phase === 1) { if (!usable(this.post) && !B.staggered) this.post = POSTS.filter(usable).sort((a, b) => flat(l, ...a.at) - flat(l, ...b.at))[0]; const open = B.left(1).find((q) => q.open); if (open && !this._sight(open)) { const p = B.rig.here(open.name), [, v] = B.drive.from(p.x, p.z), s = v < 0 ? -1 : 1, [x, z] = B.drive.spot(0, s * 15); return [Math.max(-28, Math.min(28, x)), Math.max(-33, Math.min(33, z))]; } return [this.post.at[0] + w, this.post.at[1] + u * 0.6]; }
    if (B.phase === 2) { const q = B.left(2).find((k) => k.open) ?? B.left(2).map((k) => [k, flat(l, ...(k.pan === 'n4' ? POSTS[1] : k.pan === 'n6' ? POSTS[3] : POSTS[2]).at)]).sort((a, b) => a[1] - b[1])[0]?.[0]; const p = q?.pan === 'n4' ? POSTS[1] : q?.pan === 'n6' ? POSTS[3] : POSTS[2]; return [p.at[0] + w, p.at[1] + u]; }
    const s = l.x < 0 ? -1 : 1, f = B.staggered ? B.rig.face : l.z < 0 ? -1 : 1; return [s * (12 + w * 0.4), f * 8.4];
  }
  _sight(q) { const eye = this.c.player.eyePos, p = q.aimPoint(new Vector3()), dir = p.clone().sub(eye).normalize(), h = this.c.combat.raycastTargets(eye, dir, 90, { team: 'player' }); if (h?.target !== q) return false; const w = this.c.physics.raycast(eye, dir, h.distance + 0.01, { visual: true }); return !(w && w.distance < h.distance); }
  _stick(mx, mz, sprint) { const p = this.c.player, m = Math.hypot(mx, mz), sx = m > 0.18 ? mx / m : 0, sz = m > 0.18 ? mz / m : 0; if (sprint && m > 0.5 && !this.c.combat.busy) p.yaw = Math.atan2(-sx, -sz); const Y = p.yaw; this.c.input.bot = { move: { x: sx * Math.cos(Y) - sz * Math.sin(Y), y: -(sx * Math.sin(Y) + sz * Math.cos(Y)) }, look: { x: 0, y: 0 }, down: { sprint, jump: this.jump-- > 0, dash: this.dash-- > 0 } }; }
  _move() {
    const { B, c } = this, A = B.arena, p = c.player, l = A.player().clone(), now = B.script.now, late = this.human ? 0.3 : 0; for (const m of this.marks) m.t += 1 / 60; if (!this.grid || this.i % 15 === 0) this._grid();
    const D = c.convoyArt.danger('beds'), keys = new Set(D.map((d) => d.kind + d.id)); for (const k of this.frames.keys()) if (!keys.has(k)) this.frames.delete(k); for (const d of D) { const k = d.kind + d.id; this.frames.set(k, (this.frames.get(k) ?? 0) + 1 / 60); }
    const seen = [...this.marks].filter((m) => m.t > late), pans = D.filter((d) => this.frames.get(d.kind + d.id) > late); let [gx, gz] = this._wish(l), sprint = flat(l, gx, gz) > 4;
    const wet = (x, z, pad = 0.35) => pans.some((d) => (d.rect ? x > d.rect[0] - pad && x < d.rect[2] + pad && z > d.rect[1] - pad && z < d.rect[3] + pad && !A.joint(x, z, -0.05) : A.G.def.bars.some((b) => b.id === d.id && near(b, x, z) < VOLT.reach + 0.4))), mark = (x, z, pad = 0.55) => seen.some((m) => this._inside(m, x, z, pad)), hot = (x, z, pad) => mark(x, z, pad) || wet(x, z);
    if (p.held && this.i - (this.dashAt ?? -99) > 30 && p.held.seconds - p.held.left > late && (hot(l.x, l.z, 0.1) || p.held.left > 1)) { this.dash = 3; this.dashAt = this.i; }
    if (this.gap && now - this.gap.t > late + 0.1) { gx = this.gap.x; gz = this.gap.z; sprint = flat(l, gx, gz) > 1.5; }
    else if (hot(l.x, l.z)) {
      const f = this.flee; let best = f && flat(l, ...f) > 0.5 && flat(l, ...f) < 8 && !hot(...f) && this._free(l.x, l.z, ...f) ? 0 : 1e9; if (best) for (let k = 0; k < 24; k++) for (const r of [1.2, 1.8, 2.5, 3.5, 5, 7, 9]) { const x = l.x + Math.cos(k * 0.2618) * r, z = l.z + Math.sin(k * 0.2618) * r; if (Math.abs(x) > 29.3 || Math.abs(z) > 33.9 || this.grid[at(x, z)] || !this._free(l.x, l.z, x, z) || hot(x, z)) continue; let cross = 0; if (!wet(l.x, l.z)) for (let q = 0.5; q < r; q += 0.5) if (wet(l.x + Math.cos(k * 0.2618) * q, l.z + Math.sin(k * 0.2618) * q, 0)) cross += 3; const d = r + cross + 0.12 * Math.hypot(x - gx, z - gz) - (0.12 * (p.body.vel.x * (x - l.x) + p.body.vel.z * (z - l.z))) / r; if (d < best) { best = d; this.flee = [x, z]; } }
      if (best < 1e9) { [gx, gz] = this.flee; sprint = true; /* no time left on foot */ const urgent = seen.some((m) => m.t > 0.95 && this._inside(m, l.x, l.z, 0.1)) || c.physics.current.live(p.body.pos, 0.1); if (urgent && p.dashCharges > 0 && this.i - (this.dashAt ?? -99) > 40) { this.dash = 3; this.dashAt = this.i; } }
    } else if (hot(gx, gz)) { gx = l.x; gz = l.z; sprint = false; }
    let tx = gx, tz = gz; if (!this._free(l.x, l.z, gx, gz)) { this._way(l, gx, gz); while (this.route.length > 1 && flat(l, ...this.route[0]) < 0.5) this.route.shift(); let k = Math.min(this.route.length - 1, 10); while (k > 0 && !this._free(l.x, l.z, ...this.route[k])) k--; if (this.route[k]) [tx, tz] = this.route[k]; }
    let mx = tx - l.x, mz = tz - l.z; const m = Math.hypot(mx, mz), v = p.body.vel; /* not into what is about to be live */ if (m > 0.4 && !hot(l.x, l.z) && hot(l.x + (mx / m) * 1.1, l.z + (mz / m) * 1.1)) mx = mz = 0; if (m > 0.8 && Math.hypot(mx, mz) > 0 && Math.hypot(v.x, v.z) < 0.6 && !p.held) { if (++this.stuck > 20) { this.jump = 10; this.stuck = 0; } } else this.stuck = 0; this._stick(mx, mz, sprint);
  }
  _fire(eye, dir) { this.cd = this.human ? 0.26 : 0.17; this.c.player.lastShot = this.c.time.now; this.c.combat.hitscan({ origin: eye.clone(), dir, damage: 24, team: 'player', weapon: 'kestrel', falloff: [28, 80, 0.55] }); }
  _try(Q, p, eye) { const dir = p.clone().sub(eye).normalize(), h = this.c.combat.raycastTargets(eye, dir, 90, { team: 'player' }); if (h?.target !== Q) return false; const w = this.c.physics.raycast(eye, dir, h.distance + 0.01, { visual: true }); if (w && w.distance < h.distance) return false; this._fire(eye, dir); return true; }
  /** Shoot an amber plate, if it can be seen. */
  _plate(q, eye) { const t = q.root.getWorldPosition(new Vector3()), dir = t.clone().sub(eye).normalize(), h = this.c.combat.raycastTargets(eye, dir, 80, { team: 'player' }); if (h?.target !== q) return false; const w = this.c.physics.raycast(eye, dir, h.distance - 0.05, { visual: true }); if (w) return false; this.plate = this.human ? 0.9 : 0.4; if (this.human && (this.tries = (this.tries ?? 0) + 1) % 5 < 2) return true; /* missed */ this._fire(eye, dir); this.plates++; return true; }
  /** Would a shot at this breaker run into the player? */ _own(id, l) { return this.c.physics.current.reach('beds', id).some((r) => (r.kind === 'pan' ? ((q) => l.x > q[0] - 0.4 && l.x < q[2] + 0.4 && l.z > q[1] - 0.4 && l.z < q[3] + 0.4)(this.pan(r.id).def.box) : near(this.bar(r.id).def, l.x, l.z) < 1.5)); }
  _wants(l) {
    const { B } = this, A = this.c.convoyArt, plates = (o) => o.panels, bars = A.bars.list.filter((b) => b.platform === 'beds' && A.bars.lit(b) && !this._own(b.id, l)), learned = B.lost > 0, reach = (b) => this.c.physics.current.reach('beds', b.id);
    if (B.phase === 1 && this.brine && !B.staggered) {
      for (const b of bars) for (const r of reach(b)) { if (r.kind !== 'pan') continue; const t0 = VOLT.warn + r.t; if (learned && B.stood(r.id) + t0 + 0.4 > 3) continue; if ([0.1, 0.5, 0.9, 1.3].filter((k) => B.over(r.id, t0 + k)).length >= 2) return plates(b); }
      for (const p of POSTS) if (A.pipes.lit(this.pipe(p.pipe)) && p.bars.some((b) => A.bars.lit(this.bar(b))) && [2.2, 2.6, 3, 3.4].filter((k) => B.over(p.pan, k)).length >= 3) return plates(this.pipe(p.pipe));
    }
    if (B.phase === 2 && !B.left(2).some((q) => q.open)) { const at = (id) => this.pan(id).state; for (const q of B.left(2)) { for (const b of bars) if (reach(b).some((r) => r.kind === 'pan' && r.id === q.pan)) return plates(b); if (q.pan !== 'n5' && at(q.pan) === 'dry') { const w = this.pipe(`w_${q.pan}`), g = B.crystal.guards.find((k) => k.guard === w.id); if (g.on) { if (this._try(g.target, g.node.getWorldPosition(new Vector3()).add(new Vector3(0, 1.65, 0)), this.c.player.eyePos.clone())) return []; } else if (A.pipes.lit(w)) return plates(w); } } }
    if (B.phase === 3 && this.brine && B.plate === 'ready' && !B.staggered) return B.links; return [];
  }
  _shoot() {
    const { B, c } = this, eye = c.player.eyePos.clone(), l = B.arena.player().clone(); this.cd -= 1 / 60; this.plate -= 1 / 60; if (!B.active || B.dying) return; if (this.plate <= 0 && this.cd <= 0) for (const q of this._wants(l)) if (this._plate(q, eye)) return; if (this.cd > 0) return;
    for (const q of B.targetParts) if (q.open && [[0, 0], [0, 0.4], [0.35, 0], [-0.35, 0], [0, 0.65]].some(([dz, dy]) => { const p = q.aimPoint(new Vector3()); p.x += dz; p.y += dy; return this._try(q, p, eye); })) return;
    for (const e of c.enemies.alive ?? []) { const t = e.target; if (t?.alive && t.aimPoint) { const p = t.aimPoint(new Vector3()); if (p.distanceTo(eye) < 45 && this._try(t, p, eye)) return; } }
  }
  forget() { this.marks.clear(); this.frames.clear(); this.gap = null; this.route = []; this.flee = null; }
  tick() { this.i++; if (this.c.player.alive) { this._move(); this._shoot(); } this.g.step(1); }
  run(seconds, until) { for (let i = 0; i < seconds * 60; i++) { if (until()) { this.c.input.bot = null; return i / 60; } this.tick(); } this.c.input.bot = null; return -1; }
}
/** Distance from the copper of a bar, in plan. */
const near = (def, x, z) => { let d = 1e9; for (let i = 0; i + 1 < def.pts.length; i++) { if (def.over?.includes(i)) continue; const [ax, az] = def.pts[i], [bx, bz] = def.pts[i + 1], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };
/** The beds, the player at the checkpoint before the fight. */
export function stage(g, to = 'cp_charge', { again = false } = {}) { if (again) g.respawn(); else g.start(); const { ctx } = g; ctx.convoy.setTrain(10); g.teleport('beds', to); g.step(5); }
