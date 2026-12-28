// A scripted player for the Chairman: real controls for the legs (runs, jumps, ducks, gets out of marks, climbs onto weights), the carbine's real damage and rate for the gun, one shot in two on target.
// hoists: it drops the cars (on governors, on the hand it has lured into a hoistway, in front of the dais). Without: governors, housings and seal with the gun alone, when they lie open.
import { Vector3 } from 'three'; import { HD } from '../src/world/layout.js'; import { HOIST } from '../src/chairman/arena.js';
export const F = HD + 0.02;
const flat = (a, x, z) => Math.hypot(a.x - x, a.z - z);
export class Member {
  constructor(g, { hoists = false, god = false, human = false } = {}) {
    this.g = g; this.c = g.ctx; this.B = g.ctx.chairman; this.hoists = hoists; /** Sees a mark 0.3 s late and misses plates now and then. */ this.human = human; this.cd = 0; this.plate = 0; this.i = 0; this.side = 1; this.stuck = 0; this.jump = 0; this.dash = 0; this.duck = 0; this.log = []; this.taken = {}; this.deaths = 0; this.low = 9; this.drops = 0; this.marks = new Set(); this.pen = this.beam = this.gap = null;
    const on = (n, f) => g.ctx.events.on(n, f), loc = (p) => this.B.arena.G.toLocal(p.clone()); for (const e of ['start', 'phase', 'part', 'dying', 'dead']) on(`chairman:${e}`, (p) => this.log.push(p.phase ?? p.name ?? e));
    on('chairman:attack', (p) => { const t = this.B.script.now; if (p.name === 'pen') this.pen = p.stage === 'end' ? null : { a: loc(p.from), b: loc(p.to), run: p.run, at: p.stage === 'start' ? t : null, t }; if (p.name === 'beam') this.beam = p.stage === 'end' ? null : { on: p.stage === 'start', level: p.level, z: loc(p.pos).z, run: p.time, t }; if (p.name === 'carpet') this.gap = p.stage === 'end' ? null : { ...loc(p.gap), t }; });
    on('player:damage', ({ amount, info }) => { this.taken[info.weapon] = (this.taken[info.weapon] ?? 0) + amount; }); if (god) g.ctx.player.damage = (a, info) => { this.taken[info.weapon] = (this.taken[info.weapon] ?? 0) + a; }; this._watchMarks();
  }
  /** Every circle and strip on the floor is something it can see: that is how a player knows. */
  _watchMarks() { const fx = this.c.fx, old = fx.spawn, me = this; fx.spawn = (name, o) => { const h = old.call(fx, name, o) ?? { stop() {}, set() {} }; if (!name.startsWith('telegraph_')) return h; const G = me.B.arena.G, m = { name, t: 0, life: o.time ?? 1, r: o.radius, w: o.width, p: o.pos && G.toLocal(o.pos.clone()), a: o.from && G.toLocal(o.from.clone()), b: o.to && G.toLocal(o.to.clone()) }; me.marks.add(m); return { stop() { me.marks.delete(m); h.stop?.(); }, set(q) { if (q.pos) G.toLocal(q.pos, (m.p ??= new Vector3())); if (q.from) G.toLocal(q.from, m.a); if (q.to) G.toLocal(q.to, m.b); h.set?.(q); } }; }; }
  _inside(m, x, z, y, pad) { if (m.p) return Math.abs(m.p.y - y) < 2 && flat(m.p, x, z) < m.r + pad; const { a, b } = m, dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, t = ((x - a.x) * dx + (z - a.z) * dz) / L, s = Math.abs((x - a.x) * dz - (z - a.z) * dx) / L; return Math.abs(a.y - y) < 2 && t > -pad && t < L + pad && s < m.w / 2 + pad; }
  /** Where it would like to be: near what is to be done next, on open floor. */
  _wish(l) {
    const { B, i } = this, w = Math.sin(i / 55); if (this.want) return this.want; if (l.y > HD + 3) return [Math.sign(l.x) * 13.4, l.z + 3]; // down again
    if (B.phase === 1) { const n = B.governorsLeft()[0]?.slice(-1) ?? 'g', [x, z] = HOIST[n]; return n === 'j' ? [7.5 + w * 2.5, -8.5 + Math.cos(i / 40) * 3.5] : [x * 0.66 + w * 2, z + 7 + Math.cos(i / 40) * 3]; }
    if (B.phase === 2) return [(l.x < 0 ? -1 : 1) * (10 + w * 3), 6 + Math.cos(i / 50) * 9]; return [(l.x < 0 ? -1 : 1) * (5.4 + w), -8 + Math.cos(i / 45) * 5];
  }
  /** Phase 2 with the hoists: onto the weight of a hoist whose car is at the top, wait for the hand, then shoot the plate. */
  _bait(l) {
    const { B, c } = this; this.want = null; if (!this.hoists || B.phase !== 2 || B.staggered) return; const id = !B.rig.hands.pen.dead && !B.housings.wrist_l.free && !B.housings.elbow_l.free ? 'g' : !B.rig.hands.press.dead && !B.housings.wrist_r.free && !B.housings.elbow_r.free ? 'h' : null, ride = B.arena.riding(); if (!id) return; const e = B.entry(id); if (!e?.weight) return;
    const p = B.arena.G.toLocal(e.weight.pos.clone()); if (ride?.id === id) { this.want = [p.x, p.z]; return; } if (l.y > HD + 3) return; if (p.y < HD + 0.35) this.want = [p.x, p.z]; else this.want = [p.x * 0.82, p.z + 3.2]; void c;
  }
  _move() {
    const { B, c } = this, l = B.arena.player(), now = B.script.now; this.low = Math.min(this.low, l.y); this._bait(l); const riding = B.arena.riding(); let [gx, gz] = this._wish(l), sprint = Math.hypot(gx - l.x, gz - l.z) > 3; const seen = [...this.marks].filter((m) => { m.t += 1 / 60; return !this.human || m.t > 0.3; });
    // Out of the marks: the nearest place that is in none of them, a few steps in every direction.
    const jumpable = (m) => this.pen && m.a && Math.abs(m.w - 2.4) < 0.01, beamy = (m) => this.beam && m.a && Math.abs(m.w - 2.8) < 0.01, bay = (m) => m.a && m.w > 4, bad = seen.filter((m) => !beamy(m) && !bay(m) && !(jumpable(m) && this.i % 7 > 7)), hot = (x, z, pad = 0.55) => bad.some((m) => this._inside(m, x, z, l.y, pad)), waiting = riding && B.inShaft; if (!waiting && !(riding && this.want && B.phase === 2)) {
      if (this.gap && !this.skip && now - this.gap.t > (this.human ? 0.4 : 0)) { gx = this.gap.x; gz = this.gap.z; sprint = true; if (flat(this.gap, l.x, l.z) < 0.4) sprint = false; }
      else if (hot(l.x, l.z)) { let best = 1e9; for (let k = 0; k < 16; k++) for (const r of [2, 3.5, 5, 7]) { const x = l.x + Math.cos(k * 0.3927) * r, z = l.z + Math.sin(k * 0.3927) * r; if (Math.abs(x) > (l.y > HD + 3 ? 21 : 15.6) || z > 34 || z < -23 || hot(x, z) || (l.y < HD + 0.8 && Math.abs(x) < 3.3 && z < 21.5 && z > -18)) continue; const d = r + 0.25 * Math.hypot(x - gx, z - gz); if (d < best) { best = d; this.flee = [x, z]; } } if (best < 1e9) { [gx, gz] = this.flee; sprint = true; } }
    }
    const p = this.pen; if (p?.at !== null && p) { const L = flat(p.a, p.b.x, p.b.z), eta = ((flat(p.a, l.x, l.z) - 1) / L) * p.run - (now - p.at); if (eta < 0.2 && eta > -0.1) this.jump = 3; } const b = this.beam; this.duck = b?.on && Math.abs(l.y - b.level) < 2.5 ? 1 : 0; if (b?.on) { const dz = Math.sign(-b.z + 5), z = b.z + dz * 17 * (now - b.t); this.duck = Math.abs(l.z - z) < 7 && dz * (l.z - z) > -1 ? 1 : 0; }
    if (l.y < HD + 0.8 && Math.sign(gx) !== Math.sign(l.x) && l.z < 22 && l.z > -18) { gx = Math.sign(l.x) * 7; gz = l.z > 2 ? 25 : -20; } // round the table
    const mx = gx - l.x, mz = gz - l.z, m = Math.hypot(mx, mz), v = c.player.body.vel; if (m > 1 && Math.hypot(v.x, v.z) < 1.2) { if (++this.stuck > 12) { this.jump = 10; if (this.stuck > 50) { this.stuck = 0; this.side = -this.side; } } } else this.stuck = 0;
    const y = c.player.yaw, slow = this.want && m < 1.2 ? 0.55 : 1, sx = m > 0.18 ? (mx / m) * slow : 0, sz = m > 0.18 ? (mz / m) * slow : 0; c.input.bot = { move: { x: sx * Math.cos(y) - sz * Math.sin(y), y: -(sx * Math.sin(y) + sz * Math.cos(y)) }, look: { x: 0, y: 0 }, down: { sprint: sprint && !this.duck, jump: this.jump-- > 0, dash: this.dash-- > 0, crouch: !!this.duck, slide: !!this.duck } };
  }
  _fire(eye, dir) { this.cd = this.human ? 0.26 : 0.17; this.c.combat.hitscan({ origin: eye.clone(), dir, damage: 24, team: 'player', weapon: 'kestrel', falloff: [28, 80, 0.55] }); }
  _try(T, at, eye, zone) { const dir = at.clone().sub(eye).normalize(), h = this.c.combat.raycastTargets(eye, dir, 80, { team: 'player' }); if (h?.target !== T || (zone && h.zone !== zone) || !this.c.physics.clearLine(eye, h.point.clone().lerp(eye, 0.03))) return false; this._fire(eye, dir); return true; }
  _shoot() {
    const { B, c } = this, eye = c.player.eyePos; this.cd -= 1 / 60; this.plate -= 1 / 60;
    if (this.hoists && this.plate <= 0 && !B.staggered && !B.dying) for (const id of ['g', 'h', 'j']) {
      const e = B.entry(id), car = e?.car; if (!car || e.locked || (car.state !== 'riding' && car.state !== 'dwell')) continue; const use = B.phase === 1 ? B.governors[id].alive : B.phase === 2 ? B.inShaft?.id === id : id === 'j'; if (!use) continue; const at = car.pos.clone(); at.y -= 0.55; if (!c.physics.clearLine(eye, at.clone().lerp(eye, 0.12))) continue; this.plate = this.human ? 1.4 : 0.4; if (this.human && this.i % 10 < 4) return; /* missed */ const dir = at.sub(eye).normalize(); this._fire(eye, dir); this.drops++; return;
    }
    if (this.cd > 0) return; const open = B.targetParts.filter((n) => B.targets[n].hitboxes.some((h) => h.zone === 'core' && h.enabled)); for (const n of open) if (this._try(B.targets[n], B.targets[n].aimPoint(new Vector3()), eye, 'core')) return;
    for (const e of c.enemies.alive ?? []) { const T = e.target; if (!T?.alive || !T.aimPoint) continue; const at = T.aimPoint(new Vector3()); if (at.distanceTo(eye) < 45 && this._try(T, at, eye)) return; }
  }
  tick() { this.i++; if (this.c.player.alive) { this._move(); this._shoot(); } this.g.step(1); }
  run(seconds, until) { for (let i = 0; i < seconds * 60; i++) { if (until()) { this.c.input.bot = null; return i / 60; } this.tick(); } this.c.input.bot = null; return -1; }
}
/** The boardroom, its hoists running, the player at the foot of the table. */
export function stage(g, at = [6, F, 24], { again = false } = {}) { if (again) g.respawn(); else g.start(); const { ctx } = g; ctx.convoy.setTrain(5); ctx.convoyArt.hoists.setActive('boardroom', true); g.teleport('boardroom', at); g.step(5); }
