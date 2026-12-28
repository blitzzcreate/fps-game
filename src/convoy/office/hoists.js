// The hoists of Head Office: goods lifts in bare hoistways, a car on one side and its counterweight on the other. Ride the car, shoot its brake plate and it falls on whatever stands in the pit, or stand on the weight and be thrown to the top.
// Everything that moves is moved from convoy.onTick(), inside the core's own step, so a rider is carried exactly as far as the car goes at any frame rate. Where a car is follows from distances and clocks, not from the size of the step.
// Contract: section 17 of docs/ARCHITECTURE.md; src/stubs/hoists.js is the plain stand-in with the same shape.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { LIFT } from '../../world/layout.js'; import { playerOn, robotsOn } from '../harm.js';
import { Chain, legAt, legSpeed, legTime, weightY } from './chain.js'; import { crush, footed, hurtPlayer, hurtRobot, outwards } from './strike.js';
export { Chain, weightY };
export const HIT = { r: LIFT.strike, robots: 260, player: 35 }, WEIGHT = { r: 1.1, robots: 260, player: 35 };
const G = LIFT.gravity, RAMP = 0.5 /* s a hoist takes to stand still when it is held, and to get going again */, LOW = 0.6 /* m above the pit under which a car does not fall */, DOWN = 6 /* m/s of an empty car on its way to fetch something from below */, CELLAR = 3 /* m under the floor where it is loaded */, PATIENCE = 2 /* s a wreck waits for robots to be shouldered out of the pit */, LINGER = 1.5 /* s without a rider until a hoist that has been switched off goes away */;
const UP = new Vector3(0, 1, 0), _a = new Vector3(), _b = new Vector3(), _c = new Vector3();

export class Hoists {
  constructor(ctx, halls) {
    this.ctx = ctx; const C = ctx.convoy, all = C.lifts.map((v) => this._kit(v)); this.kits = all; this.freeCars = all.filter((k) => k.v.def.lift === 'car'); this.freeWeights = all.filter((k) => k.v.def.lift === 'weight'); this.list = []; this.cars = []; this.weights = []; this.active = new Set(); this.now = 0; this._lanes = new Map(); this.tick = 0;
    for (const P of halls) for (const d of P.def.hoists ?? []) this.list.push({ id: d.id, platform: P.id, kind: d.kind, state: 'running', car: null, weight: null, def: d, P, /** Seconds it is still held. */ hold: 0, /** 1 running .. 0 standing still. */ k: 1, locked: false, /** For the lamps at the hoistway: 'white' (runs), 'amber' (held), 'blue' (locked), 'dark'. */ lamp: 'dark', chain: d.kind === 'paternoster' ? new Chain(d) : null, cars: null, wrecks: P.colliders.filter((c) => c.kind === 'wreck'), retired: false, seen: -9 });
    const get = (this.get = (id, h) => this.list.find((x) => x.platform === id && x.id === h) ?? null), me = this;
    this.api = {
      list: this.list, cars: this.cars, weights: this.weights, get,
      /** The hoists of a hall run, or none of them is there. A hoist the player is riding when it is switched off goes on until they have left it. */ setActive: (id, on = true) => this.setActive(id, !!on),
      hold: (id, h, seconds = 3) => this.hold(get(id, h), seconds), lock: (id, h, on = true) => { const x = get(id, h); if (x) { x.locked = !!on; this._lamp(x); } }, release: (car, by = 'script') => this.release(car, by), send: (id, h, o) => this.send(get(id, h), o), kill: (id, h) => this.kill(get(id, h)), clear: () => this.clear(),
      nearest: (p, max = Infinity) => { let best = null, bd = max; for (const c of me.cars) { const d = c.pos.distanceTo(p); if (d < bd) { bd = d; best = c; } } return best; },
      /** The pit under a car, world space. */ below: (car, out = new Vector3()) => this._pit(car.hoist, out),
      /** How many robots stand where the car would land. */ under: (car) => { let n = 0; const h = car.hoist, d = h.def; robotsOn(ctx, h.P, (l) => { if (Math.hypot(l.x - d.x, l.z - d.z) <= HIT.r && Math.abs(l.y - d.y0) < 1) n++; }); return n; },
      /** Is the player on this car or weight? */ riding: (o) => this._rides(o),
      /** An usher on the car covers its plate: dir (world) is the side the guard faces; null takes it away. Without a word from anybody the guard follows the yaw of an usher that stands on the car. */ guard: (car, dir) => { if (!car) return; car.guard = dir ? (car.guard ?? new Vector3()).copy(dir).setY(0).normalize() : null; },
      /** Would a shot from here (world) at its plate meet the guard? */ guarded: (car, from) => car.kit.node !== null && this._guarded(car, { dir: _c.copy(car.pos).add(car.kit.node.position).sub(from).normalize() }),
      /** Pits something is falling into: [{kind: 'car' | 'weight', hoist, track, pos, a, b (all the same point, platform space), r, t: seconds left}]. Reused: do not keep it. */ lanes: (id) => this.lanes(id),
      /** Once per tick, from the owner. */ update: (dt = 0) => this.update(dt),
    };
  }
  _emit(n, e) { this.ctx.events.emit(n, e); }
  _rides(o) { const b = this.ctx.player?.body; return !!o && !!b && b.platform === o.vehicle; }
  _pit(h, out) { return h.P.toWorld(out.set(h.def.x, h.def.y0, h.def.z), out); }
  _lamp(h) { h.lamp = !h.car || h.state === 'fallen' || h.state === 'dead' ? 'dark' : h.state === 'held' ? 'amber' : h.locked ? 'blue' : 'white'; }

  // ── the pool
  /** What stays with one car or weight of the pool for good: its platform, and for a car its brake plate as a target. */
  _kit(v) {
    const k = { id: v.id, v, P: v.platform, c: v.platform.colliders[0], o: null, node: null, target: null, plain: null }; if (v.def.lift !== 'car') return k;
    const node = (k.node = new Object3D()); node.name = 'brake_plate'; node.position.copy(v.platform.marker('plate').pos); v.platform.object3D.add(node);
    k.target = { id: `brake:${v.id}`, team: TEAM.NEUTRAL, kind: 'plate', alive: false, root: node, platform: v.platform, radius: 0.5, blastRadius: 0.3, hitboxes: [{ node, type: 'sphere', c: [0, 0, 0], r: 0.29, zone: 'plate', mult: 0, surface: 'metal' }], aimPoint: (o) => (k.o ? o.copy(k.o.pos).add(node.position) : o.setFromMatrixPosition(node.matrixWorld)), velocity: (o) => k.P.velocityAt(k.P.position, o), onDamage: (i) => this._struck(k.o, i) }; return k;
  }
  _struck(car, i) {
    if (!car || i.team !== TEAM.PLAYER) return { dealt: 0, killed: false }; if (car.hoist.locked || this._guarded(car, i)) return { dealt: 0, killed: false, blocked: true };
    this.release(car, 'player'); return { dealt: 0, killed: false };
  }
  /** The guard stops what comes at its face; not what comes from behind it, or steeply from below. */
  _guarded(car, i) {
    let f = car.guard; if (!f) { const e = this.ctx.enemies?.list?.find?.((q) => q.alive && q.type === 'usher' && q.platform === car.vehicle); if (!e) return false; if (typeof e.yaw === 'number') f = _a.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)); else { const p = footed(this.ctx); if (!p) return false; f = _a.subVectors(p.pos, car.pos).setY(0).normalize(); } }
    const d = i.dir; if (!d || d.y > 0.45) return false; return d.x * f.x + d.z * f.z < -0.35 * Math.hypot(d.x, d.z);
  }
  _bring(h, pool, more) {
    const k = pool.shift(); if (!k) return null; const o = (k.o = { id: k.id, platform: h.platform, hoist: h, pos: new Vector3(), y: h.def.y0, dir: 1, state: 'riding', vehicle: k.P, node: h.chain ? null : k.node, cargo: null, /** Seconds left of a stop, or of lying in the pit. */ t: 0, /** Speed now, m/s. */ v: 0, kit: k, ...more }); this._place(o);
    this.ctx.convoy.put(k.id, o.pos.x, o.pos.y, o.pos.z, { w: h.chain ? LIFT.pater : LIFT.car }); k.c.enabled = true; if (o.node) { k.target.alive = true; o.target = k.target; this._track(o); this.ctx.combat?.register(k.target); } this._looks(k); return o;
  }
  _drop(o, from, pool) {
    from.splice(from.indexOf(o), 1); const k = o.kit; if (o.target) { k.target.alive = false; this.ctx.combat?.unregister(k.target); } this._clearWreck(o); o.tele?.stop?.(); k.o = null; k.c.enabled = true; this.ctx.convoy.hide(k.id); this._looks(k); pool.push(k); pool.sort((a, b) => a.v.idx - b.v.idx); /* the same run gives the same cars */ o.state = 'gone';
  }
  _place(o) {
    const h = o.hoist, d = h.def; if (o.s !== undefined) { h.chain.at(o.s, o.pos); o.y = o.pos.y; o.dir = h.chain.dir(o.s); } else if (o.weightOf) o.pos.set(d.x + d.weight[0], o.y, d.z + d.weight[1]); else o.pos.set(d.x, o.y, d.z); h.P.toWorld(o.pos, o.pos);
  }
  /** Shots are tested before the next draw refreshes the matrices, so the plate's is set by hand. */
  _track(o) { const n = o.kit.node; n.matrixWorld.makeTranslation(o.pos.x + n.position.x, o.pos.y + n.position.y, o.pos.z + n.position.z); }

  _start(h) {
    h.retired = false; if (h.car || h.state === 'dead') return; h.state = 'running'; h.hold = 0; h.k = 1; const { def: d } = h;
    if (h.chain) { h.cars = []; for (let i = 0; i < h.chain.count; i++) { const c = this._bring(h, this.freeCars, { s: i * LIFT.paterSpacing, v: d.speed }); if (c) { h.cars.push(c); this.cars.push(c); } } h.car = h.cars[0] ?? null; }
    else { const y = d.stops[0]; h.car = this._bring(h, this.freeCars, { y, state: 'dwell', t: d.dwell, stop: 0, next: 0, leg: null, wreck: null, fall: null, guard: null, sent: null, load: null, tele: null, met: new Set() }); h.weight = this._bring(h, this.freeWeights, { y: weightY(d, y), weightOf: true, dir: -1, fall: null }); if (h.car) this.cars.push(h.car); if (h.weight) this.weights.push(h.weight); } this._lamp(h);
  }
  _stop(h) { for (let i = this.cars.length - 1; i >= 0; i--) if (this.cars[i].hoist === h) this._drop(this.cars[i], this.cars, this.freeCars); if (h.weight) this._drop(h.weight, this.weights, this.freeWeights); h.car = h.weight = h.cars = null; h.locked = h.retired = false; this._lamp(h); }
  _ridden(h) { return h.chain ? !!h.cars?.some((c) => this._rides(c)) : this._rides(h.car) || this._rides(h.weight); }
  setActive(id, on) {
    if (on === this.active.has(id)) return; const mine = this.list.filter((h) => h.platform === id); if (!mine.length) return;
    if (!on) { this.active.delete(id); for (const h of mine) if (this._ridden(h)) { h.retired = true; h.seen = this.now; } else this._stop(h); return; }
    if (this.ctx.convoy.train !== 5) return; let cars = 0, weights = 0; for (const h of mine) if (!h.car && h.state !== 'dead') { cars += h.chain?.count ?? 1; weights += h.chain ? 0 : 1; } if (cars > this.freeCars.length || weights > this.freeWeights.length) { for (const o of [...this.active]) this.setActive(o, false); /* the pool is enough for one hall */ for (const h of this.list) if (h.retired && h.platform !== id) this._stop(h); }
    this.active.add(id); for (const h of mine) this._start(h);
  }

  // ── orders
  /** It stands still with amber lamps. 0 seconds lets it go. */
  hold(h, seconds) { if (!h || (h.state !== 'running' && h.state !== 'held')) return false; if (!(seconds > 0)) { if (h.state === 'held') this._unhold(h); return true; } h.hold = seconds; if (h.state !== 'held') { h.state = 'held'; this._lamp(h); this._emit('hoist:hold', { platform: h.platform, hoist: h.id, on: true, seconds }); } return true; }
  _unhold(h) { h.state = 'running'; h.hold = 0; this._lamp(h); this._emit('hoist:hold', { platform: h.platform, hoist: h.id, on: false }); }
  /** Let a car fall. Nothing happens to one that is (nearly) in its pit, to a locked one unless a script says so, or to a paternoster car. */
  release(car, by = 'script') {
    const h = car?.hoist; if (!h || h.chain || h.car !== car || (h.state !== 'running' && h.state !== 'held') || (car.state !== 'riding' && car.state !== 'dwell') || car.y < h.def.y0 + LOW || (h.locked && by !== 'script')) return false;
    if (h.state === 'held') this._unhold(h); h.state = 'fallen'; this._fall(car, by); this._emit('lift:release', { car, by, pos: car.pos.clone(), time: car.fall.time }); const w = h.weight; if (w) { w.state = 'launch'; w.dir = 1; w.v = LIFT.launch; w.rider = this._rides(w); this._emit('weight:launch', { weight: w, hoist: h, rider: w.rider }); } this._lamp(h); return true;
  }
  _fall(car, by) {
    const h = car.hoist, high = Math.max(0, car.y - h.def.y0); car.state = 'falling'; car.dir = -1; car.leg = car.sent = car.load = null; car.met.clear(); car.fall = { y: car.y, t: 0, time: Math.sqrt((2 * high) / G), by }; car.kit.target.alive = false; this.tick++;
    if (by !== 'player') { const time = Math.max(0.2, car.fall.time); car.tele = this.ctx.fx?.spawn?.('telegraph_circle', { pos: this._pit(h, new Vector3()), normal: UP.clone(), radius: HIT.r, time, life: time, platform: h.P }) ?? null; } // nobody has aimed this one: say where it comes down
  }
  /** The rope parts: car and weight both fall, and the hoist is done for. */
  kill(h) {
    if (!h || h.chain || h.state === 'dead') return false; if (h.state === 'held') this._unhold(h); h.state = 'dead'; h.hold = 0; const { car, weight: w, def: d } = h; this._emit('hoist:kill', { platform: h.platform, hoist: h.id, pos: h.P.toWorld(new Vector3(d.x, d.y1 + 4, d.z), new Vector3()) });
    if (car && car.state !== 'fallen' && car.state !== 'falling') this._fall(car, 'script'); if (w) { w.state = 'falling'; w.dir = -1; w.fall = { y: w.y, t: 0, time: Math.sqrt((2 * Math.max(0, w.y - d.y0)) / G) }; } this._lamp(h); return true;
  }
  /**
   * The car goes down through the pit, is loaded in the cellar and comes up again with robots on it. cargo: a list of type names or of {type, tag, ...}; they are spawned with {hoist}, which is how a robot knows that it is a passenger and has to step off at the first stop.
   * False while somebody rides it, while it is on such an errand already, or when it is not in service.
   */
  send(h, { cargo = null } = {}) { const car = h?.car; if (!car || h.chain || h.state !== 'running' || (car.state !== 'riding' && car.state !== 'dwell') || car.sent || this._rides(car)) return false; car.sent = 'down'; car.load = cargo; car.state = 'riding'; car.dir = -1; car.leg = null; car.t = 0; this._emit('lift:leave', { car }); return true; }
  _board(car) {
    const h = car.hoist, l = new Vector3(h.def.x, car.y, h.def.z); car.cargo = car.load; car.load = null; car.sent = 'up'; this._place(car); this.ctx.convoy.move(car.id, car.pos.x, car.pos.y, car.pos.z);
    for (const q of car.cargo ? [car.cargo].flat() : []) this.ctx.enemies?.spawn?.(typeof q === 'string' ? q : q.type, { ...(typeof q === 'object' ? q : null), platform: h.platform, pos: l.clone(), hoist: h.id }); this._leg(car, l.y, h.def.stops[0], 0); this._emit('lift:leave', { car });
  }

  // ── every tick, before the vehicles are committed and the player moves
  step(dt) {
    this.now += dt; this.tick++; const C = this.ctx.convoy;
    for (const h of this.list) {
      if (!h.car) continue; if (h.retired) { if (this._ridden(h)) h.seen = this.now; else if (this.now - h.seen > LINGER) { this._stop(h); continue; } }
      const move = this._clock(h, dt); if (h.chain) { for (const c of h.cars) { c.s = (c.s + move * h.def.speed) % h.chain.length; c.v = h.def.speed * h.k; this._place(c); C.move(c.id, c.pos.x, c.pos.y, c.pos.z); } continue; }
      const car = h.car, w = h.weight; if (car.state === 'falling') this._falling(car, dt); else if (car.state === 'fallen') this._lying(car, dt); else if (car.state === 'winding') this._winding(car, dt); else this._serve(h, car, move); if (w) this._weight(h, w, car, dt);
      if (h.car !== car) continue; /* somebody switched it all off in an event */ this._place(car); this._track(car); C.move(car.id, car.pos.x, car.pos.y, car.pos.z); if (w) { this._place(w); C.move(w.id, w.pos.x, w.pos.y, w.pos.z); }
    }
  }
  /** Seconds of service that pass in this tick: fewer than dt while a hoist that is held comes to a stand or gets going again. */
  _clock(h, dt) {
    if (h.state !== 'held' && h.state !== 'running') { h.k = 1; return dt; } let left = dt, sum = 0;
    if (h.state === 'held') { const t = Math.min(left, h.hold); sum += this._ramp(h, 0, t); h.hold -= t; left -= t; if (h.hold <= 1e-9) this._unhold(h); } return left > 0 && h.state === 'running' ? sum + this._ramp(h, 1, left) : sum;
  }
  _ramp(h, to, dt) { const t = Math.min(dt, Math.abs(to - h.k) * RAMP), k0 = h.k; h.k = t < dt ? to : k0 + (Math.sign(to - k0) * t) / RAMP; return ((k0 + h.k) / 2) * t + h.k * (dt - t); }
  _leg(car, from, to, next) { car.leg = { from, to, L: Math.abs(to - from), t: 0, T: legTime(Math.abs(to - from), car.hoist.def.speed) }; car.next = next; car.dir = Math.sign(to - from) || 1; car.state = 'riding'; }
  _serve(h, car, left) {
    const d = h.def, S = d.stops;
    if (car.sent === 'down') { const y = car.y - DOWN * left, low = d.y0 - CELLAR; car.v = DOWN * h.k; if (car.y > d.y0 && y <= d.y0) { car.y = d.y0; car.kit.c.enabled = false; /* whoever has jumped on stays on the floor */ return; } if (car.y <= d.y0) car.kit.c.enabled = false; car.y = Math.max(low, y); if (y <= low) this._board(car); return; }
    for (let n = 0; left > 1e-9 && n < 4; n++) {
      if (car.state === 'dwell') { car.v = 0; const t = Math.min(left, car.t); car.t -= t; left -= t; if (car.t > 1e-9) return; if (S.length < 2) { car.t = d.dwell; return; } const dir = car.stop <= 0 ? 1 : car.stop >= S.length - 1 ? -1 : car.dir; this._leg(car, S[car.stop], S[car.stop + dir], car.stop + dir); this._emit('lift:leave', { car }); if (h.car !== car || car.state !== 'riding') return; continue; }
      const g = car.leg; g.t += left; if (g.t < g.T - 1e-9) { car.y = g.from + car.dir * legAt(g.L, d.speed, g.t); car.v = legSpeed(g.L, d.speed, g.t) * h.k; if (car.sent && !car.kit.c.enabled && car.y > d.y0 - 0.35) car.kit.c.enabled = true; return; }
      left = g.t - g.T; car.y = g.to; car.v = 0; car.stop = car.next; car.state = 'dwell'; car.t = d.dwell; car.leg = null; const cargo = car.cargo; if (car.sent) { car.sent = null; car.kit.c.enabled = true; } this._emit('lift:stop', { car, y: car.y, stop: car.stop, cargo }); car.cargo = null; if (h.car !== car || car.state !== 'dwell') return;
    }
  }
  /** Free fall. Whoever is in the air in the hoistway is struck on the way, since a car this fast goes through people. */
  _falling(car, dt) {
    const h = car.hoist, d = h.def, f = car.fall, top = car.y; f.t += dt; car.y = Math.max(d.y0, f.y - (G * f.t * f.t) / 2); car.v = Math.min(G * f.t, G * f.time); const low = car.y - LIFT.floor, wide = LIFT.car / 2 + 0.2, met = (l, tall) => Math.abs(l.x - d.x) < wide && Math.abs(l.z - d.z) < wide && l.y > d.y0 + 1 && l.y < top && l.y + tall > low /* and what stands on it falls with it */ && !(tall < 1.6 && l.y > top - 0.3);
    if (!this._rides(car)) playerOn(this.ctx, h.P, (l, pl) => { if (car.met.has(pl.target) || !met(l, pl.body.height)) return; car.met.add(pl.target); const p = _b.set(d.x, l.y, d.z).clone(); hurtPlayer(this.ctx, h.P, HIT.player, 'lift', outwards(p, l), p, 9, 0); });
    robotsOn(this.ctx, h.P, (l, t) => { if (car.met.has(t) || !met(l, 1.4)) return; car.met.add(t); hurtRobot(this.ctx, h.P, t, HIT.robots, 'lift', outwards(_b.set(d.x, l.y, d.z), l), 6); });
    if (f.t >= f.time) this._land(car);
  }
  _land(car) {
    const { ctx } = this, h = car.hoist, d = h.def; car.y = d.y0; car.v = 0; car.state = 'fallen'; car.t = LIFT.lie; car.wait = 0; car.kit.c.enabled = true; car.tele?.stop?.(); car.tele = null; car.cargo = null; this._place(car); this.tick++;
    const pos = this._pit(h, new Vector3()), rider = this._rides(car), targets = car.fall.time > 0.2 ? crush(ctx, h.P, new Vector3(d.x, d.y0, d.z), { ...HIT, ride: car.vehicle, met: car.met }) : []; if (rider) ctx.cameraRig?.shake?.(0.6); else ctx.cameraRig?.shake?.(0.6, { pos, radius: 26 }); this._emit('lift:land', { car, pos, platform: h.platform, hits: targets.length, targets, by: car.fall.by, rider });
  }
  /** The fallen car becomes cover, but only once the pit is clear: nobody is ever shut inside something solid. */
  _lying(car, dt) {
    if (!car.wreck) this._crumple(car, dt); if (car.hoist.state === 'dead' || (car.t -= dt) > 0) return; const h = car.hoist; this._clearWreck(car); car.state = 'winding'; car.dir = 1; car.leg = { t: -car.t }; car.y = h.def.y0; car.kit.c.enabled = false; if (h.weight) { h.weight.state = 'winding'; h.weight.dir = -1; } this._emit('lift:wind', { car });
  }
  _clearWreck(o) { const c = o.wreck; if (!c) return; o.wreck = null; c.enabled = false; c.center.set(...c.def.c); c.refresh(); o.hoist.P.refreshBounds(); }
  _crumple(car, dt) {
    const h = car.hoist, d = h.def, half = LIFT.car / 2, m = footed(this.ctx); if (m) { h.P.toLocal(m.pos, _a); const r = half + m.radius + 0.01; if (Math.abs(_a.x - d.x) < r && Math.abs(_a.z - d.z) < r && _a.y < d.y0 + LIFT.wreck && _a.y + m.height > d.y0) return; }
    if ((car.wait += dt) < PATIENCE) { let busy = false; robotsOn(this.ctx, h.P, (l, t) => { const e = t.enemy; if (!e?.shove || Math.abs(l.x - d.x) > half + 0.25 || Math.abs(l.z - d.z) > half + 0.25 || l.y > d.y0 + LIFT.wreck || l.y < d.y0 - 1) return; busy = true; const o = outwards(_b.set(d.x, 0, d.z), l); if ((e.knock?.lengthSq?.() ?? 0) < 4) e.shove(o.x, o.z, 5); }); if (busy) return; }
    const c = h.wrecks.find((x) => !x.enabled); if (!c) return; c.center.set(d.x, d.y0 + LIFT.wreck / 2, d.z); c.refresh(); c.enabled = true; h.P.refreshBounds(); car.wreck = c; car.kit.c.enabled = false; // the wreck stands where its floor was
  }
  _winding(car, dt) {
    const h = car.hoist, d = h.def, T = (d.y1 - d.y0) / LIFT.wind, w = h.weight; car.leg.t += dt; car.v = LIFT.wind; car.y = Math.min(d.y1, d.y0 + LIFT.wind * car.leg.t); if (car.leg.t < T || this._inside(car)) return;
    car.state = 'dwell'; car.t = d.dwell; car.stop = car.next = d.stops.length - 1; car.v = 0; car.dir = -1; car.leg = car.fall = null; car.kit.c.enabled = true; car.kit.target.alive = true; h.state = 'running'; h.k = 1; if (w) { w.state = 'riding'; w.fall = null; } this._lamp(h); this._emit('lift:ready', { car }); if (h.car === car) this._emit('lift:stop', { car, y: d.y1, stop: car.stop, cargo: null });
  }
  /** Is the player where the floor of this car is about to be solid again? */
  _inside(car) { const m = footed(this.ctx); if (!m) return false; const P = car.hoist.P; P.toLocal(m.pos, _a); const d = car.hoist.def, r = LIFT.car / 2 + m.radius; return Math.abs(_a.x - d.x) < r && Math.abs(_a.z - d.z) < r && _a.y < car.y - 0.01 && _a.y + m.height > car.y - LIFT.floor; }
  _weight(h, w, car, dt) {
    const d = h.def;
    if (w.state === 'launch') { w.y = Math.min(d.weightTop, w.y + LIFT.launch * dt); if (w.y < d.weightTop) return; w.state = 'top'; w.v = 0; const pos = h.P.toWorld(new Vector3(d.x + d.weight[0], w.y, d.z + d.weight[1]), new Vector3()), rider = this._rides(w); if (rider) this.ctx.cameraRig?.shake?.(0.3); this._emit('weight:top', { weight: w, pos, rider }); }
    else if (w.state === 'falling') { const f = w.fall; f.t += dt; w.y = Math.max(d.y0, f.y - (G * f.t * f.t) / 2); w.v = G * f.t; if (f.t < f.time) return; w.state = 'fallen'; w.v = 0; const p = new Vector3(d.x + d.weight[0], d.y0, d.z + d.weight[1]), targets = f.time > 0.2 ? crush(this.ctx, h.P, p, { ...WEIGHT, ride: w.vehicle }) : []; const pos = h.P.toWorld(p, new Vector3()); this.ctx.cameraRig?.shake?.(0.4, { pos, radius: 20 }); this._emit('weight:land', { weight: w, pos, platform: h.platform, hits: targets.length, targets }); }
    else if (w.state === 'riding' || w.state === 'winding') { w.y = Math.max(d.y0, Math.min(d.weightTop, weightY(d, car.y))); w.v = car.v; w.dir = -car.dir; }
  }

  lanes(id) {
    const c = this._lanes.get(id); if (c && c.tick === this.tick) return c.out; const e = c ?? { tick: 0, out: [] }; if (!c) this._lanes.set(id, e); e.tick = this.tick; e.out.length = 0;
    for (const h of this.list) { if (h.platform !== id || h.chain || !h.car) continue; const d = h.def; if (h.car.state === 'falling') { const pos = (h.spot ??= new Vector3(d.x, d.y0, d.z)); e.out.push({ kind: 'car', hoist: h.id, track: h.id, pos, a: pos, b: pos, r: HIT.r, t: Math.max(0, h.car.fall.time - h.car.fall.t) }); } if (h.weight?.state === 'falling') { const pos = (h.spotW ??= new Vector3(d.x + d.weight[0], d.y0, d.z + d.weight[1])); e.out.push({ kind: 'weight', hoist: h.id, track: `${h.id}w`, pos, a: pos, b: pos, r: WEIGHT.r, t: Math.max(0, h.weight.fall.time - h.weight.fall.t) }); } } return e.out;
  }

  // ── looks: plain boxes until there is a model
  /** The art hangs a model named `model` under vehicle.object3D (see docs/handoff/hoists.md); then the boxes go. */
  build() {
    const mat = (name, color) => new MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.2, name }), wood = mat('hoist_plain', 0x9a6a30), steel = mat('hoist_plain_steel', 0x3a3d40), amber = mat('hoist_plain_plate', 0xf0a020), box = (g, w, h, d, x, y, z, m, name = '') => { const o = new Mesh(new BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; o.name = name; g.add(o); return o; };
    for (const k of this.kits) {
      if (k.plain || k.P.object3D.getObjectByName('model')) continue; const g = (k.plain = new Group()); g.name = 'plain'; k.P.object3D.add(g); if (!k.node) { const [w, h, d] = LIFT.weight; box(g, w, h, d, 0, -h / 2, 0, steel); continue; }
      const W = LIFT.car, r = W / 2 - 0.04; box(g, W, LIFT.floor, W, 0, -LIFT.floor / 2, 0, wood); for (const [x, z] of [[-r, -r], [r, -r], [-r, r], [r, r]]) box(g, 0.06, 2.5, 0.06, x, 1.25, z, steel); for (const z of [-r, r]) box(g, W, 0.08, 0.08, 0, 2.5, z, steel); k.plate = box(g, 0.5, 0.5, 0.5, k.node.position.x, k.node.position.y, k.node.position.z, amber, 'plate'); k.heap = box(k.P.object3D, W, LIFT.wreck, W, 0, LIFT.wreck / 2, 0, steel, 'plain_wreck'); k.heap.visible = false;
    }
  }
  _looks(k) { const g = k.plain; if (!g) return; if (k.P.object3D.getObjectByName('model')) { g.removeFromParent(); k.heap?.removeFromParent(); k.plain = k.heap = null; return; } const w = k.c.half.x / (LIFT.car / 2); if (k.node) { g.scale.set(w, 1, w); k.plate.visible = !k.o?.hoist.chain; } }
  update() { for (const k of this.kits) if (k.heap) { const on = !!k.o?.wreck; if (k.heap.visible !== on) { k.heap.visible = on; k.plain.visible = !on; } } }
  /** Everything off, whole and forgotten. No events. */
  clear() { for (const h of this.list) { this._stop(h); h.state = 'running'; h.hold = 0; h.k = 1; h.lamp = 'dark'; } this.active.clear(); this._lanes.clear(); this.tick++; }
}
