// Loose wagons, shunted across the yard. The place of a wagon is a function of its own clock, so the step size does not matter.
// Collision is the pooled `wagon` collider; the look is a model of one of four kinds that follows it.
import { Group, Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { clamp01, ease, noise1, Spring } from '../../core/math.js'; import { YD, TRACK_HALF } from '../../world/layout.js'; import { cloneSkinned } from '../../core/geometry.js'; import { playerOn, robotsOn } from '../harm.js';
import { plainBox, skinned } from './models.js';
export const KINDS = ['box', 'tank', 'hopper', 'flat'], WAGON = { length: 6.4, width: 3, axle: 2.05, wheel: 0.46, damage: 55, bulwark: 300, tank: 120, wreck: 4 };
const HALF = WAGON.length / 2, START = -4 /* its middle waits this far short of the first point of the road, behind the wall */, OUT = 4.8, NEAR = 9 /* a road takes another wagon once the last is this far in */, BRAKE = 5, GATHER = 3, SINK = 0.7, LOOK = 2 /* s ahead that counts as dangerous */;
const EVERY = [7, 11], MIX = [['box', 0.4], ['flat', 0.64], ['hopper', 0.84], ['tank', 1]], UP = new Vector3(0, 1, 0), _a = new Vector3(), _b = new Vector3(), _l = new Vector3(), _w = new Vector3(), _near = { s: 0, d: 0 };

/** Middle of the wagon along its road, t seconds after it began to roll. */
export function travel(w, t) {
  if (t <= 0) return START; const v = w.speed0, c = w.halt; if (!c || t <= c.t1) return START + v * t; if (t <= c.t2) { const u = t - c.t1; return c.s1 + v * u - (BRAKE * u * u) / 2; } if (t <= c.t3) return c.at; const u = Math.min(t, c.t4) - c.t3; return c.at + (GATHER * u * u) / 2 + v * Math.max(0, t - c.t4);
}
const speedAt = (w, t) => { const c = w.halt; if (t < 0) return 0; if (!c || t <= c.t1) return w.speed0; if (t <= c.t2) return Math.max(0, w.speed0 - BRAKE * (t - c.t1)); if (t < c.t3) return 0; return Math.min(w.speed0, GATHER * (t - c.t3)); };
/** The moment its middle reaches s. */
export function when(w, s) { if (s <= START) return 0; if (!w.halt || s <= w.halt.s1) return (s - START) / w.speed0; let lo = 0, hi = w.halt.t4 + (s - START) / w.speed0 + 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (travel(w, m) < s) lo = m; else hi = m; } return hi; }

export class Wagons {
  constructor(ctx, yard, lamps) {
    this.ctx = ctx; this.yard = yard; this.lamps = lamps; this.list = []; this.wrecks = []; this.pool = new Map(); this.auto = new Map(); this.rigs = {}; this.free = Object.fromEntries(KINDS.map((k) => [k, []])); this.n = 0; this.tick = 0; this.cache = new Map();
    for (const k of KINDS) ctx.assets.loadModel(`yard/wagon_${k}`);
    for (const a of yard.arts) { const cs = a.platform.colliders.filter((c) => c.kind === 'wagon'); if (!cs.length) continue; this.pool.set(a.platform.id, cs.map((c) => ({ c, busy: false }))); this.auto.set(a.platform.id, { on: false, wait: 0 }); }
    this.api = { list: this.list, send: (id, track, o) => this.send(id, track, o), setActive: (id, on = true) => { const q = this.auto.get(id); if (!q || q.on === !!on) return; q.on = !!on; q.wait = on ? this.ctx.rng.range(1.5, 3.5) : 0; }, eta: (id, track) => this.eta(id, track), lanes: (id) => this.lanes(id), clear: () => this.clear() };
  }
  build() { for (const k of KINDS) { this.rigs[k] = skinned(this.ctx, `yard/wagon_${k}`, 5); this.free[k].push(this._rig(k, true)); } }

  // ── looks
  _rig(kind, first = false) {
    const src = this.rigs[kind], rig = src ? (first ? src : cloneSkinned(src)) : null, root = new Group(), tilt = new Group(); root.name = `wagon:${kind}`; root.add(tilt);
    if (rig) tilt.add(rig.root); else { const b = plainBox(3, 2.4, 6.2, { box: 0x7c3a22, tank: 0x9aa09f, hopper: 0x4d4843, flat: 0xa8916a }[kind], `wagon_${kind}`); b.position.y = 2; const u = plainBox(2.4, 0.5, 6.4, 0x26231f, 'wagon_under'); u.position.y = 0.65; tilt.add(b, u); }
    const n = (x) => rig?.nodes.get(x) ?? null; return { kind, root, tilt, body: n('BODY'), bodyAt: n('BODY')?.position.clone() ?? null, axles: ['AXLE_f', 'AXLE_r'].map(n).filter(Boolean), doors: ['DOOR_l', 'DOOR_r'].map(n).filter(Boolean).map((o) => ({ o, z: o.position.z })), whole: n('WHOLE'), burst: n('BURST'), roll: new Spring(60, 3.2), pitch: new Spring(70, 4) };
  }
  _dress(w) {
    const k = w.kind, r = (w.rig = this.free[k].pop() ?? this._rig(k)); w.node = r.root; w.P.object3D.add(r.root); r.root.visible = true; r.tilt.position.set(0, 0, 0); r.tilt.rotation.set(0, 0, 0); r.roll.reset(); r.pitch.reset(); if (r.body) { r.body.position.copy(r.bodyAt); r.body.rotation.set(0, 0, 0); } for (const d of r.doors) d.o.position.z = d.z; this._burst(r, false);
  }
  /** Joints of a skinned model cannot be hidden, but they can be made very small. */
  _burst(r, on) { if (!r.burst) return; r.whole?.scale.setScalar(on ? 1e-4 : 1); r.burst.scale.setScalar(on ? 1 : 1e-4); }
  _undress(w) { const r = w.rig; if (!r) return; r.root.removeFromParent(); this.free[w.kind].push(r); w.rig = null; }

  // ── orders
  send(platformId, track, { kind = 'box', speed = 9, warn = 1.6, cargo = null, late = 0 } = {}) {
    const r = this.yard.road(platformId, track), P = r?.platform; if (!r || !this.yard.on || !P.enabled) return null; if (!KINDS.includes(kind)) kind = 'box';
    const slot = this.pool.get(platformId)?.find((s) => !s.busy); if (!slot) return null; for (const o of this.list) if (o.r === r && (o.state === 'warn' || (o.state === 'rolling' && o.s < NEAR))) return null; // never two at once on one road
    slot.busy = true; const w = { id: `${platformId}/${++this.n}`, platform: platformId, P, r, kind, track: r.id, route: r.ways[0].id, way: r.ways[0], pos: new Vector3(0, YD, 0), dir: new Vector3(0, 0, -1), speed: 0, speed0: Math.max(1, speed), state: 'warn', collider: slot.c, node: null, slot, t: -Math.max(0, warn), s: START, yaw: 0, halt: null, halted: false, hitPlayer: false, hits: new Set(), health: WAGON.tank, target: null, tele: null, rig: null, wreck: null, seed: this.n % 7 };
    if (cargo !== null && cargo !== undefined) { const o = typeof cargo === 'object' ? cargo : { at: +cargo }, d = (w.speed0 * w.speed0) / (2 * BRAKE), at = Math.min(Math.max(+o.at || 14, START + d + 1), Math.max(...r.ways.map((q) => q.stop)) - 1); w.halt = { at, s1: at - d, hold: o.hold ?? 4 }; const h = w.halt; h.t1 = (h.s1 - START) / w.speed0; h.t2 = h.t1 + w.speed0 / BRAKE; h.t3 = h.t2 + h.hold; h.t4 = h.t3 + w.speed0 / GATHER; }
    this._route(w); this._dress(w); this._place(w); this._pose(w, 0); if (kind === 'tank') this._fuel(w); this.list.push(w); this.tick++;
    this.ctx.events.emit('wagon:warn', { wagon: w, platform: platformId, track: w.track, route: w.route, time: -w.t }); this._lay(w); if (late > 0) w.t += late; return w;
  }
  _route(w) { const pt = w.r.pt, i = pt ? this.yard._points.api.state(w.platform, pt.id) : 0; w.way = w.r.ways[i] ?? w.r.ways[0]; w.route = w.way.id; }
  /** The strip on the ground shows the road the wagon will take. */
  _lay(w) {
    w.tele?.stop?.(); w.tele = null; const W = w.way, from = Math.max(3, w.s + HALF), to = W.exit ? W.road.length - 2.2 : W.stop + HALF, time = w.t < 0 ? -w.t : Math.max(0.5, when(w, W.fork - HALF) - w.t); if (to - from < 1) return;
    const path = W.road.slice(from, to, YD).map((p) => w.P.toWorld(p, p)); w.tele = this.ctx.fx?.spawn?.('telegraph_strip', { path, pos: path[0].clone(), from: path[0].clone(), to: path[path.length - 1].clone(), normal: UP.clone(), width: WAGON.width, time, life: time, platform: w.P }) ?? null;
  }
  /** The points of a road have been thrown: whatever has not reached them yet changes its mind. */
  reroute(r) { for (const w of this.list) if (w.r === r && (w.state === 'warn' || w.state === 'rolling') && w.s + HALF < w.way.fork) { const was = w.way; this._route(w); if (was !== w.way) { this.tick++; this._lay(w); } } }
  /** Is any part of a wagon within `gap` metres of the blades of this road? */
  near(r, gap) { for (const w of this.list) if (w.r === r && w.state !== 'gone' && w.state !== 'warn' && Math.abs(w.s - w.way.fork) < HALF + gap) return true; return false; }
  danger(r, out = false) { for (const w of this.list) if (w.r === r && (w.state === 'warn' || w.state === 'rolling') && (!out || w.way.exit)) return true; return false; }

  // ── what the robots ask
  eta(platformId, track) {
    let best = Infinity; for (const w of this.list) { if (w.platform !== platformId || (w.state !== 'warn' && w.state !== 'rolling')) continue; const f = w.way.fork; let t = Infinity; if (track === w.track) { if (w.s - HALF < Math.min(f, w.way.road.length)) t = when(w, -HALF) - w.t; } else if (track === w.route) t = when(w, f - HALF) - w.t; best = Math.min(best, Math.max(0, t)); } return best;
  }
  /** Corridors in the way of a wagon now or within two seconds: [{track, a, b}], a and b on the floor in platform space. Do not keep the list. */
  lanes(platformId) {
    const c = this.cache.get(platformId); if (c && c.tick === this.tick) return c.out; const out = []; this.cache.set(platformId, { tick: this.tick, out });
    for (const w of this.list) { if (w.platform !== platformId || !(w.state === 'rolling' || (w.state === 'warn' && w.t > -LOOK))) continue; const W = w.way, end = W.exit ? W.road.length : W.stop + HALF, s0 = Math.max(0, w.s - HALF), s1 = Math.min(end, travel(w, w.t + LOOK) + HALF); if (s1 - s0 < 0.2) continue; for (const [a, b, track] of [[s0, Math.min(s1, W.fork), w.track], [Math.max(s0, W.fork), s1, w.route]]) { if (!(b - a > 0.05)) continue; const p = W.road.slice(a, b, YD); for (let i = 0; i < p.length - 1; i++) out.push({ track, a: p[i], b: p[i + 1] }); } }
    return out;
  }

  // ── every tick
  update(dt) {
    this.tick++; this._auto(dt); const touched = this._touched ??= new Set(); touched.clear();
    for (const w of [...this.list]) {
      if (w.state === 'gone') continue; if (!w.P.enabled) { this._drop(w); continue; } w.t += dt; touched.add(w.P);
      if (w.state === 'warn' && w.t >= 0) { w.state = 'rolling'; w.collider.enabled = true; if (w.target) w.target.alive = true; this.ctx.events.emit('wagon:roll', { wagon: w }); }
      if (w.state === 'rolling') {
        const W = w.way, s0 = w.s; let s = travel(w, w.t); w.speed = speedAt(w, w.t); const stop = W.exit ? Infinity : W.stop, block = this._blocked(w, s); if (s >= Math.min(stop, block)) { const at = Math.min(stop, block); w.wreckAt = when(w, at); w.s = at; this._place(w); this._strike(w, at - s0); if (w.state === 'rolling') this._crash(w, block < stop ? 'blocked' : 'buffer'); }
        else if (W.exit && s >= W.road.length + OUT) { w.s = s; this._drop(w); continue; } else { w.s = s; this._place(w); if (w.halt) this._cargo(w); if (w.speed > 1.2) this._strike(w, s - s0); if (s0 + WAGON.axle < W.fork && s + WAGON.axle >= W.fork) this.ctx.fx?.spawn?.('sparks', { pos: w.P.toWorld(_a.set(w.r.pt.at[0], YD + 0.15, w.r.pt.at[1]), new Vector3()), platform: w.P, normal: UP.clone(), scale: 0.7 }); }
      }
      if (w.state === 'crashed' && w.t - w.wreckAt >= WAGON.wreck) { this._drop(w, true); continue; }
      this._pose(w, dt);
    }
    for (const P of touched) P.refreshBounds(); for (let i = this.wrecks.length - 1; i >= 0; i--) { const w = this.wrecks[i]; w.sink += dt; if (w.sink >= SINK) { this._undress(w); this.wrecks.splice(i, 1); } else { const k = w.sink / SINK; w.rig.root.position.y = YD - 3.4 * k * k; w.rig.tilt.rotation.z += dt * 0.25 * (w.lean || 1); } }
  }
  /** A section that is switched on sends one wagon after the other by itself. */
  _auto(dt) {
    const { ctx } = this; if (ctx.game.cinematic) return; for (const [id, q] of this.auto) { if (!q.on || !ctx.convoy.get(id).enabled) continue; q.wait -= dt; while (q.wait <= 0) { const late = -q.wait, free = this.yard.roads.filter((r) => r.platform.id === id && !this.danger(r) && !this.list.some((w) => w.r === r)); if (!free.length) { q.wait += 1; continue; } const r = ctx.rng.pick(free), k = ctx.rng.next(); this.send(id, r.id, { kind: MIX.find((m) => k < m[1])[0], late }); q.wait += ctx.rng.range(...EVERY); } }
  }
  /** Where this wagon runs into another one that stands on its road, or Infinity. */
  _blocked(w, s) { let at = Infinity; for (const o of this.list) if (o !== w && o.r === w.r && o.s > w.s && (o.state === 'crashed' || o.state === 'rolling') && (o.way === w.way || o.s < w.way.fork + HALF)) at = Math.min(at, o.s - WAGON.length); return s >= at ? Math.max(at, w.s) : Infinity; }
  _place(w) {
    const R = w.way.road, a = R.at(w.s + WAGON.axle, _a), b = R.at(w.s - WAGON.axle, _b); w.pos.set((a.x + b.x) / 2, YD, (a.z + b.z) / 2); w.dir.set(a.x - b.x, 0, a.z - b.z).normalize(); w.yaw = Math.atan2(-w.dir.x, -w.dir.z);
    const c = w.collider; c.center.x = w.pos.x; c.center.z = w.pos.z; c.quat.setFromAxisAngle(UP, w.yaw); c.rotated = true; c.refresh(); if (w.node) { w.node.position.copy(w.pos); w.node.rotation.y = w.yaw; w.node.updateWorldMatrix(true, false); /* its hitbox and whatever follows it are read before the next draw */ }
  }
  _pose(w, dt) {
    const r = w.rig; if (!r) return; r.root.position.copy(w.pos); r.root.rotation.y = w.yaw; for (const x of r.axles) x.rotation.x = -((w.s - START) / WAGON.wheel) % (Math.PI * 2);
    if (dt > 0) { const turn = (w.yaw - (w.yaw0 ?? w.yaw)) / dt; w.yaw0 = w.yaw; const v = w.speed / 9; r.roll.target = Math.max(-0.05, Math.min(0.05, (Math.abs(turn) < 6 ? turn : 0) * w.speed * 0.005)); r.roll.kick(noise1(w.t * 5, w.seed) * 1.6 * v * dt); r.pitch.kick(noise1(w.t * 6.3, 3) * 0.7 * v * dt); const acc = (w.speed - (w.v0 ?? w.speed)) / dt; w.v0 = w.speed; if (Math.abs(acc) < 40) r.pitch.kick(-acc * 0.03 * dt); r.roll.update(dt); r.pitch.update(dt); }
    if (r.body && !w.wreck) { r.body.rotation.set(r.pitch.x, 0, r.roll.x); }
    if (w.wreck) { const k = w.wreck, u = (k.t += dt), q = ease.outBack(clamp01(u / 0.3)), h = clamp01(u / 0.3); r.tilt.rotation.set(k.nose * q, 0, k.lean * q); r.tilt.position.y = Math.abs(Math.sin(k.nose * q)) * 1.7 + Math.sin(h * Math.PI) * 0.25; if (r.body) { r.body.position.copy(r.bodyAt); r.body.position.z -= k.slide * q; r.body.rotation.set(-0.03 * q, 0.03 * k.lean * 10 * q, k.lean * 0.5 * q); } }
    if (r.doors.length) { const c = w.halt, open = c && w.state !== 'crashed' ? clamp01((w.t - c.t2) / 0.5) * clamp01((c.t3 - 0.1 - w.t) / 0.5) : 0; for (const d of r.doors) d.o.position.z = d.z + 1.55 * ease.inOutCubic(open); }
  }
  _cargo(w) {
    const c = w.halt; if (w.halted || w.t < c.t2) return; w.halted = true; const local = [-1, 1].map((k) => new Vector3(w.pos.x - w.dir.z * k * 2.5, YD, w.pos.z + w.dir.x * k * 2.5)); this.ctx.events.emit('wagon:halt', { wagon: w, doors: local.map((p) => w.P.toWorld(p, new Vector3())), local, time: Math.max(0, c.t3 - w.t) });
  }

  // ── what it runs into. `step`: metres covered this tick
  _strike(w, step) {
    const { ctx } = this, P = w.P, d = w.dir, wx = -d.z, wz = d.x, at = (l, k) => { const x = l.x - w.pos.x, z = l.z - w.pos.z; _w.set(x * wx + z * wz, l.y - YD, x * d.x + z * d.z); return Math.abs(_w.x) < WAGON.width / 2 + k && _w.z < HALF + k && _w.z > -HALF - k; };
    if (!w.hitPlayer) playerOn(ctx, P, (l, p) => { const r = p.body.radius ?? 0.35; if (!at(l, r + 0.03) || Math.abs(_w.x) > WAGON.width / 2 + r * 0.7 || _w.y > 2.9 || _w.y < -0.5 || _w.z < HALF - 0.9 - step) return; this._hitPlayer(w, l.clone(), p, _w.x); });
    robotsOn(ctx, P, (l, t) => {
      if (!at(l, 0.3) || _w.y > 2.8 || _w.y < -0.6) return; const e = t.enemy, side = Math.sign(_w.x) || 1, tough = e?.type === 'bulwark'; if (tough && e.shove) { const room = WAGON.width / 2 + 0.9 - Math.abs(_w.x); if (room > 0) e.shove(wx * side, wz * side, Math.min(3, room * 2)); }
      if (w.hits.has(t)) return; w.hits.add(t); const point = t.aimPoint ? t.aimPoint(new Vector3()) : P.toWorld(l, new Vector3()), dir = P.dirToWorld(_a.set(d.x + wx * side * 0.5, 0.25, d.z + wz * side * 0.5).normalize(), new Vector3());
      ctx.combat.damage(t, { amount: tough ? WAGON.bulwark : 9999, point, normal: dir.clone().negate(), dir, zone: 'body', weapon: 'wagon', team: TEAM.NEUTRAL, source: 'wagon', type: 'melee', impulse: 16 }); if (tough && t.alive) e.stagger?.(1.6); ctx.events.emit('wagon:hit', { wagon: w, target: t, enemy: e ?? null, pos: point.clone() });
    });
    for (const b of ctx.convoyArt?.barrels ?? []) if (b.platform === P && b.state !== 'gone' && at(b.root.position, 0.25)) ctx.convoyArt.explodeBarrel?.(b);
  }
  _hitPlayer(w, l, p, lx) {
    const { ctx } = this, P = w.P; w.hitPlayer = true; const spot = this._aside(w, l, p.body, Math.sign(lx) || 1), out = spot ? spot.out : _b.set(-w.dir.z * (Math.sign(lx) || 1), 0, w.dir.x * (Math.sign(lx) || 1)).clone(), dir = P.dirToWorld(_a.copy(w.dir).multiplyScalar(0.8).addScaledVector(out, 0.6).normalize(), new Vector3()), point = p.body.pos.clone(); point.y += 1.1;
    p.damage(WAGON.damage, { amount: WAGON.damage, weapon: 'wagon', type: 'melee', point, normal: dir.clone().negate(), dir, origin: P.toWorld(w.pos, new Vector3()).setY(point.y), team: TEAM.NEUTRAL, source: 'wagon', zone: 'body', impulse: 10 });
    ctx.cameraRig?.shake?.(0.6); ctx.events.emit('wagon:hit', { wagon: w, target: p.target, player: true, pos: point.clone() }); if (!spot) return;
    p.body.vel.set(0, 0, 0); P.toWorld(spot.at, p.body.pos); if (p.alive) p.knockback?.(P.dirToWorld(out, new Vector3()).multiplyScalar(spot.far * 2).setY(3.4));
  }
  /** Where to throw the player: beside the wagon, with room to land that is neither blocked nor on a road. {at, out, far} in platform space, or null. */
  _aside(w, l, body, side0) {
    const { ctx } = this, P = w.P, R = w.way.road, r = body.radius ?? 0.35, s0 = R.nearest(l.x, l.z, _near).s, W = P.size[0] / 2 - 0.4 - r, Z = P.size[2] / 2 - r, clear = (v) => Math.abs(v.x) < W && Math.abs(v.z) < Z && !ctx.physics.overlapsCapsule(P.toWorld(v, _w), r, 1.8), road = (v) => { let m = Infinity; for (const o of this.yard.roads) if (o.platform === P) for (const q of o.ways) m = Math.min(m, q.road.nearest(v.x, v.z, _near).d); return m; };
    const floor = (v) => { const h = ctx.physics.groundBelow(P.toWorld(_l.set(v.x, YD + 1.9, v.z), _w), 2.4, { platforms: [P] }); return h ? P.toLocal(h.point, _l).y : NaN; }; let best = null, bs = Infinity; const c = new Vector3(), n = new Vector3(), a = new Vector3(), b = new Vector3();
    for (const ds of [0, 0.7, 1.4, 2.2, 3.2, 4.4, 5.8, -1, -2.2]) for (const side of [side0, -side0]) {
      const cost = Math.abs(ds) * 0.6 + (side === side0 ? 0 : 1.6); if (cost >= bs) continue; R.at(s0 + ds, c); R.dir(s0 + ds, n); n.set(-n.z * side, 0, n.x * side); for (const near of [1.98, 2.3]) {
        a.copy(c).addScaledVector(n, near); const y = floor(a); if (!(y < YD + 1.3)) continue; a.y = Math.max(y + 0.03, Math.min(l.y, y + 0.6)); if (!clear(a)) continue;
        for (const far of [2.8, 2.1, 1.4, 0.8, 0.3]) { const q = cost + (2.8 - far) * 0.5 + (near - 1.98); if (q >= bs) continue; let ok = true; for (const k of [0.5, 1, 1.25]) { b.copy(a).addScaledVector(n, far * k); if (!clear(b)) { ok = false; break; } } if (!ok) continue; b.copy(a).addScaledVector(n, far); const g = floor(b), m = road(b); if (!(Math.abs(g - y) < 0.5) || m < TRACK_HALF) continue; const total = q + Math.max(0, TRACK_HALF + 0.6 - m) * 2.5; if (total >= bs) continue; bs = total; best = { at: a.clone(), out: n.clone(), far }; }
      }
    } return best;
  }

  // ── the end
  /** A tank wagon is a target of its own: 120 damage from the player's guns and it goes up where it is. */
  _fuel(w) {
    const root = w.node; w.target = { id: `wagon:${w.id}`, team: TEAM.NEUTRAL, kind: 'wagon', alive: false, root, platform: w.P, radius: 4.2, center: new Vector3(0, 1.7, 0), blastRadius: 2, hitboxes: [{ node: root, type: 'box', c: [0, 1.75, 0], s: [WAGON.width + 0.06, 3.16, WAGON.length + 0.06], zone: 'body', mult: 1, surface: 'metal' }], aimPoint: (o) => w.P.toWorld(o.set(w.pos.x, YD + 3.45, w.pos.z), o), velocity: (o) => o.copy(w.dir).multiplyScalar(w.speed), onDamage: (i) => {
      if (i.team !== TEAM.PLAYER || w.state !== 'rolling') return { dealt: 0, killed: false }; w.health -= i.amount; if (w.health <= 0) { w.wreckAt = w.t; this._crash(w, 'blown'); } return { dealt: i.amount, killed: false }; } }; this.ctx.combat.register(w.target);
  }
  _crash(w, how) {
    const { ctx } = this, P = w.P, tank = w.kind === 'tank', kind = tank ? 'large' : 'medium', relay = how === 'buffer' ? w.way.relay : null, front = how === 'blown' ? 0 : HALF - 0.6; w.state = 'crashed'; w.speed = 0; w.tele?.stop?.(); w.tele = null; if (w.target) { w.target.alive = false; ctx.combat.unregister(w.target); } this.tick++;
    w.lean = Math.sin(w.pos.x * 3.1 + w.pos.z * 1.7) < 0 ? -1 : 1; w.wreck = { t: 0, nose: how === 'blown' ? 0.02 : 0.085, lean: w.lean * (how === 'blown' ? 0.13 : 0.055), slide: how === 'blown' ? 0 : 0.22 }; if (tank) this._burst(w.rig, true);
    const local = new Vector3(w.pos.x + w.dir.x * front, YD + 1.3, w.pos.z + w.dir.z * front), pos = P.toWorld(local, new Vector3()); ctx.cameraRig?.shake?.(tank ? 0.9 : 0.55, { pos, radius: tank ? 34 : 24 });
    ctx.combat.explode({ pos, radius: tank ? 7 : 3.6, damage: tank ? 115 : 55, team: TEAM.NEUTRAL, source: 'wagon', weapon: 'wagon', kind, platform: P, impulse: tank ? 16 : 9 });
    ctx.events.emit('wagon:crash', { wagon: w, pos: pos.clone(), kind, relay: relay ?? undefined, how }); if (relay) ctx.dispatch?.onWagon?.({ relay, wagon: w, pos: pos.clone() });
  }
  /** Off the stage. sink: a wreck that goes down in its own dust instead of vanishing. */
  _drop(w, sink = false) {
    if (w.state === 'gone') return; w.state = 'gone'; w.speed = 0; w.tele?.stop?.(); w.tele = null; if (w.target) { w.target.alive = false; this.ctx.combat.unregister(w.target); } w.collider.enabled = false; this._home(w.collider); w.slot.busy = false; const i = this.list.indexOf(w); if (i >= 0) this.list.splice(i, 1); this.tick++;
    this.ctx.events.emit('wagon:gone', { wagon: w }); if (sink) { w.sink = 0; this.wrecks.push(w); const at = w.P.toWorld(_a.copy(w.pos).setY(YD + 0.2), new Vector3()); this.ctx.fx?.spawn?.('dust_land', { pos: at, platform: w.P, normal: UP.clone(), scale: 2.2 }); this.ctx.fx?.spawn?.('smoke_puff', { pos: at.clone().setY(at.y + 0.8), platform: w.P, normal: UP.clone(), scale: 2.4 }); } else this._undress(w);
  }
  _home(c) { c.center.set(...c.def.c); c.quat.identity(); c.rotated = false; c.refresh(); }
  clear() { for (const w of [...this.list]) this._drop(w); for (const w of this.wrecks) this._undress(w); this.wrecks.length = 0; }
  reset() { this.clear(); for (const q of this.auto.values()) { q.on = false; q.wait = 0; } this.n = 0; this.cache.clear(); for (const [id] of this.pool) this.ctx.convoy.get(id)?.refreshBounds(); }
}
