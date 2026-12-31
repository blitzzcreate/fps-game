// Motion of every vehicle. Owns platform transforms; art modules only add visuals under platform.object3D.
import { Vector3, Euler } from 'three';
import { CONFIG } from '../core/config.js';
import { Platform } from '../core/physics.js';
import { Spring, clamp, damp, noise1 } from '../core/math.js';
import { CARS, CARS2, CARS3, CARS4, CARS5, CARS6, CARS7, CARS8, CARS9, CARS10, CARS11, CARS12, BARGES, BUCKETS, CUT, LIFT, LIFTS, LODESTAR, MINSTER, OUTRIDERS, SKIFF_DEF, STATION, WORKS } from './layout.js'; import { Skiff } from './skiff.js';

const _e = new Euler(0, 0, 0, 'YXZ');

class Vehicle {
  constructor(def, isCar, idx) {
    this.def = def; this.id = def.id; this.isCar = isCar; this.idx = idx; this.platform = new Platform(def);
    this.home = new Vector3(...def.at); this.base = this.home.clone(); this.vel = new Vector3(); this.target = null; this.maxSpeed = 12; this.smooth = 1.4;
    this.weave = isCar ? 0 : 1; this.roll = new Spring(38, 5.5); this.pitch = new Spring(38, 5.5); this.heave = new Spring(60, 7); this.severed = false; this.fallV = 0; this.yaw = 0; this.hidden = false;
    this.arrived = true; this.platform.teleport(...def.at); this.platform.vehicle = this;
  }
}

export class ConvoySim {
  constructor(ctx) {
    this.ctx = ctx; this.vehicles = new Map(); this.t = 0;
    /** Metres travelled across the desert; drives ground scrolling, wheels and dust. */ this.distance = 0;
    /** Current ground speed, m/s. */ this.speed = CONFIG.speed; this.targetSpeed = CONFIG.speed;
    CARS.forEach((d, i) => this._add(new Vehicle(d, true, i))); OUTRIDERS.forEach((d, i) => this._add(new Vehicle(d, false, i + 5))); CARS2.forEach((d, i) => this._add(new Vehicle(d, true, i + 8))); CARS3.forEach((d, i) => this._add(new Vehicle(d, true, i + 12))); CARS4.forEach((d, i) => this._add(new Vehicle(d, true, i + 16)));
    /** The ropeway's buckets (train 4): platforms of their own, but neither cars nor outriders, so they are not in `vehicles`. get('bucket_3') finds them. Hidden until put() on stage. */ this.buckets = BUCKETS.map((d, i) => { const v = new Vehicle(d, false, i + 20); v.isBucket = true; this.ctx.physics.addPlatform(v.platform); this.ctx.scene?.add(v.platform.object3D); return v; }); this._pool = new Map(this.buckets.map((v) => [v.id, v])); CARS5.forEach((d, i) => this._add(new Vehicle(d, true, i + 32))); /* after the buckets: who counts the platforms before them still counts right */
    /** The cars and counterweights of the hoists (train 5): handled like the buckets. get('lift_3'), get('weight_1'). */ this.lifts = LIFTS.map((d, i) => { const v = new Vehicle(d, false, i + 36); v.isLift = true; this._pool.set(v.id, v); this.ctx.physics.addPlatform(v.platform); this.ctx.scene?.add(v.platform.object3D); return v; }); /** Everything that is moved with put(), move() and hide(). */ this.pooled = [...this.buckets, ...this.lifts]; CARS6.forEach((d, i) => this._add(new Vehicle(d, true, i + 54))); /* the districts of the pit come last, for the same reason */ CARS7.forEach((d, i) => this._add(new Vehicle(d, true, i + 58))); /* and now the airship */
    /** Lark's skiff (train 7): a platform handled like the buckets, get('skiff'), and Lark herself, who flies it: world/skiff.js. */ const sk = new Vehicle(SKIFF_DEF, false, 62); sk.isSkiff = true; this._pool.set(sk.id, sk); this.pooled.push(sk); this.ctx.physics.addPlatform(sk.platform); this.ctx.scene?.add(sk.platform.object3D); this.skiff = new Skiff(this, sk);
    CARS8.forEach((d, i) => this._add(new Vehicle(d, true, i + 63))); /* the Cut, after everything that was there before it */
    /** The barges of the Cut (train 8): handled like the buckets. get('barge_4'). Whoever runs the locks puts them on their pounds. */ this.barges = BARGES.map((d, i) => { const v = new Vehicle(d, false, i + 67); v.isBarge = true; this._pool.set(v.id, v); this.pooled.push(v); this.ctx.physics.addPlatform(v.platform); this.ctx.scene?.add(v.platform.object3D); return v; });
    CARS9.forEach((d, i) => this._add(new Vehicle(d, true, i + 67 + BARGES.length))); /* the ice works */ CARS10.forEach((d, i) => this._add(new Vehicle(d, true, i + 71 + BARGES.length))); /* the electric works */ CARS11.forEach((d, i) => this._add(new Vehicle(d, true, i + 75 + BARGES.length))); /* the minster */ CARS12.forEach((d, i) => this._add(new Vehicle(d, true, i + 79 + BARGES.length))); /* and the Lodestar, last again */
    this._tick = new Set();
    /** Which train is on stage: 1 the Meridian, 2 the Vesper, 3 the Terminus (the yard), 4 Basin Nine (the town), 5 Head Office (the tower), 6 Number One Pit, 7 the Underwriter (the airship), 8 the Cut (the canal), 9 the ice works on the mole, 10 the electric works on the pan fields, 11 the minster, 12 the Lodestar (a ship); all from 3 on stand still. They share one stretch of the world (but for 10 and 11, which stand further on, both in the same place, and 12, which lies far out at sea); the others are hidden and have no collision. */ this.train = 1; this.setTrain(1, true);
  }
  /** Put a train on stage and take the other one off (hidden, no collision). Outriders are not touched. Emits `convoy:train {train}`. reset() goes back to train 1. */
  setTrain(n, quiet = false) {
    this.train = n; /** True in the yard, in the town, in the tower, in the pit, on the canal, on the mole, on the pan fields, in the minster, on the Lodestar and on the airship (which holds its place over the town): nothing moves, the ground does not scroll. */ const was = this.still; this.still = n >= 3; if (this.still) this.speed = this.targetSpeed = 0; else if (was) this.speed = this.targetSpeed = CONFIG.speed; // back on a train: they run again
    for (const v of this.vehicles.values()) { if (!v.isCar) continue; if (v.def.train === n) this.place(v.id, v.home.x, v.home.z); else this.hide(v.id); }
    if (this.still) for (const v of this.vehicles.values()) if (!v.isCar) this.hide(v.id); // no trucks beside a yard
    this.skiff.reset(); for (const v of this.pooled) this.hide(v.id); this.ctx.physics.draughts?.still(); this.ctx.physics.waters?.still(); this.ctx.physics.ice?.still(); this.ctx.physics.current?.still(); this.ctx.physics.melt?.still(); this.ctx.physics.magnet?.still(); this.ctx.physics.groundY = n === 8 ? CUT.ground : n === 9 ? WORKS.ground : n === 10 ? STATION.ground : n === 11 ? MINSTER.ground : n === 12 ? LODESTAR.ground : 0; /* the Cut and the mole lie below the street, and so does the crypt of the minster */ // whoever runs the ropeway or the hoists puts them out again
    if (!quiet) this.ctx.events.emit('convoy:train', { train: n });
  }
  /** Cars of one train, rear to front (default: the one on stage). `cars` lists all of them. */
  trainCars(n = this.train) { return [...this.vehicles.values()].filter((v) => v.isCar && v.def.train === n).map((v) => v.platform); }
  _add(v) { this.vehicles.set(v.id, v); this.ctx.physics.addPlatform(v.platform); this.ctx.scene?.add(v.platform.object3D); }
  vehicle(id) { return this.vehicles.get(id) ?? this._pool.get(id); }
  /** Platform by id: 'tail','refinery','crane','gundeck','engine','outrider_a','outrider_b','outrider_c', train 2: 'slagcar','foundry','casthouse','vesper', train 3: 'throat','sorting','depot','tower', train 4: 'halt','rows','works','square' and the buckets 'bucket_1'..'bucket_12', train 5: 'lobby','records','counting','boardroom' and 'lift_1'..'lift_12', 'weight_1'..'weight_6', train 6: 'landing','beltroad','rooms','face' (its cage is 'lift_1'), train 7: 'stern','keel','back','bow' and 'skiff', train 8: 'wharf','flight','dock','harbour' and 'barge_1'..'barge_10', train 9: 'mole','tankroom','coldstore','pond', train 10: 'panfield','cellhouse','switchyard','beds', train 11: 'close','nave','chapter','crossing', train 12: 'afterdeck','wreckhold','cabletier','magnethouse'. */
  get(id) { return this.vehicle(id)?.platform; }
  get cars() { return [...this.vehicles.values()].filter((v) => v.isCar).map((v) => v.platform); }
  get outriders() { return [...this.vehicles.values()].filter((v) => !v.isCar).map((v) => v.platform); }

  /** Steer an outrider to a convoy-frame position. Outriders hold formation there with a little weave. */
  drive(id, { x, z, maxSpeed = 12, smooth = 1.4, weave = 1 }) { const v = this.vehicle(id); if (!v || v.severed) return v; v.target = new Vector3(x ?? v.base.x, 0, z ?? v.base.z); v.maxSpeed = maxSpeed; v.smooth = smooth; v.weave = weave; v.arrived = false; v.platform.enabled = true; v.platform.object3D.visible = true; v.hidden = false; return v; }
  /** Put a vehicle somewhere instantly. It keeps the height it stands at (the halls of Head Office and the districts of the pit stand one above the other). */
  place(id, x, z) { const v = this.vehicle(id); v.base.set(x, v.home.y, z); v.vel.set(0, 0, 0); v.yaw = 0; v.target = null; v.arrived = true; v.severed = false; v.fallV = 0; v.platform.enabled = true; v.platform.object3D.visible = true; v.hidden = false; this._pose(v, 0); v.platform.teleport(v.platform.position.x, v.platform.position.y, v.platform.position.z, 0); return v; }
  /** Bring a bucket (world point where the hanger holds the cable) or a car or weight of a hoist (middle of its floor) on stage, standing still. w: width of a hoist car, LIFT.pater for the paternoster; ry: which way a barge lies, radians. */
  put(id, x, y, z, { w = LIFT.car, ry = 0 } = {}) { const v = this.vehicle(id); if (v.def.lift === 'car') { const c = v.platform.colliders[0]; if (c.half.x !== w / 2) { c.half.x = c.half.z = w / 2; c.refresh(); v.platform.refreshBounds(); } } v.base.set(x, y, z); v.vel.set(0, 0, 0); v.yaw = 0; v.hidden = false; v.platform.enabled = true; v.platform.object3D.visible = true; v.platform.teleport(x, y, z, ry); return v; }
  /**
   * Take a bucket, a car or a weight to a point by the end of this tick. Whoever stands on it is carried exactly that far and velocityAt() is true, whatever the frame rate, but only if this is called from an
   * onTick() function: later in the tick (a module's update) the move would be felt one tick late and with the wrong dt.
   */
  move(id, x, y, z) { const v = this.vehicle(id); if (!v.hidden) v.base.set(x, y, z); return v; }
  /** Run fn(dt) every tick (not while paused) before the vehicles are committed and before the player moves: the place to move() buckets and cars from. Returns a function that ends it. Survives reset(). */
  onTick(fn) { this._tick.add(fn); return () => this._tick.delete(fn); }
  /** Cut vehicles loose: they brake and fall behind the convoy, then get hidden. */
  sever(ids, { delay = 0, brake = 2.6 } = {}) { for (const id of ids) { const v = this.vehicle(id); if (!v) continue; v.severed = true; v.severDelay = delay; v.brake = brake; v.fallV = 0; } this.ctx.events.emit('convoy:sever', { ids }); }
  /** Hide and disable a vehicle. */
  hide(id) { const v = this.vehicle(id); v.hidden = true; v.platform.enabled = false; v.platform.object3D.visible = false; }
  /** Shove a vehicle: roll/pitch in rad/s, heave in m/s. id null jolts all cars, falling off with distance from pos. */
  jolt(id, { roll = 0, pitch = 0, heave = 0, pos = null } = {}) {
    if (this.still) return; // the yard, the town, the tower and the pit are ground: nothing rocks them
    for (const v of this.vehicles.values()) { if (id && v.id !== id) continue; if (!id && (!v.isCar || v.hidden)) continue; const k = pos ? clamp(1.2 - Math.abs(pos.z - v.base.z) / 90, 0, 1) : 1; v.roll.kick(roll * k); v.pitch.kick(pitch * k); v.heave.kick(heave * k); }
  }
  /** Convoy-frame speed of a vehicle (for wheel spin add this.speed - vel.z). */
  groundSpeedOf(id) { const v = this.vehicle(id); return this.speed - v.vel.z; }

  update(dt) {
    if (dt <= 0) { for (const v of this.vehicles.values()) v.platform.commit(0); for (const v of this.pooled) if (!v.hidden) v.platform.commit(0); return; }
    this.t += dt; this.speed = damp(this.speed, this.targetSpeed, 0.6, dt); this.distance += this.speed * dt;
    for (const v of this.vehicles.values()) {
      if (v.hidden) continue;
      if (v.severed) {
        v.severDelay -= dt; if (v.severDelay <= 0) { v.fallV = Math.min(v.fallV + v.brake * dt, this.speed); v.vel.z = v.fallV; v.base.z += v.fallV * dt; if (v.base.z > 620) this.hide(v.id); }
      } else if (v.target) {
        // Critically damped approach with a speed limit.
        for (const ax of ['x', 'z']) { const w = 2 / v.smooth, x = w * dt, ex = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x); const lim = v.maxSpeed * v.smooth; const ch = clamp(v.base[ax] - v.target[ax], -lim, lim), tg = v.base[ax] - ch, tmp = (v.vel[ax] + w * ch) * dt; v.vel[ax] = (v.vel[ax] - w * tmp) * ex; v.base[ax] = tg + (ch + tmp) * ex; }
        if (!v.arrived && Math.hypot(v.base.x - v.target.x, v.base.z - v.target.z) < 0.35) { v.arrived = true; this.ctx.events.emit('convoy:arrived', { id: v.id }); }
      }
      this._pose(v, dt); v.platform.commit(dt);
    }
    this.skiff.tick(dt); this.ctx.physics.melt?.tick(); for (const fn of this._tick) { try { fn(dt); } catch (e) { if (!this.ctx.game?._report) throw e; this.ctx.game._report('convoy', 'onTick', e); } }
    for (const v of this.pooled) { if (v.hidden) continue; const P = v.platform; v.vel.subVectors(v.base, P.position).divideScalar(dt); P.position.copy(v.base); P.commit(dt); }
  }
  _pose(v, dt) {
    const t = this.t, s = v.idx * 13 + 1, k = this.speed / CONFIG.speed, P = v.platform; v.roll.update(dt); v.pitch.update(dt); v.heave.update(dt);
    if (v.isCar) {
      const f = v.severed ? clamp(1 - v.fallV / 30, 0, 1) : 1;
      P.position.set(v.base.x + noise1(t * 0.23, s + 5) * 0.05 * k * f, (noise1(t * 0.7, s) * 0.03 + noise1(t * 3.1, s + 1) * 0.006) * k * f + v.heave.x + v.base.y, v.base.z);
      _e.set((noise1(t * 0.45, s + 2) * 0.0016) * k * f + v.pitch.x, noise1(t * 0.17, s + 3) * 0.0012 * k * f, (noise1(t * 0.38, s + 4) * 0.0045) * k * f + v.roll.x);
    } else {
      const w = v.weave;
      P.position.set(v.base.x + noise1(t * 0.31, s + 5) * 0.32 * w, (noise1(t * 1.1, s) * 0.06 + noise1(t * 4.3, s + 1) * 0.012) * k + v.heave.x, v.base.z + noise1(t * 0.27, s + 6) * 0.5 * w);
      v.yaw = damp(v.yaw, clamp(-v.vel.x / Math.max(this.speed, 8), -0.22, 0.22), 3, dt || 1 / 60);
      _e.set(noise1(t * 0.8, s + 2) * 0.007 * k + v.pitch.x, v.yaw, noise1(t * 0.66, s + 4) * 0.014 * k + v.roll.x + v.vel.x * 0.004);
    }
    P.quaternion.setFromEuler(_e);
  }
  reset() { this.speed = this.targetSpeed = CONFIG.speed; for (const v of this.vehicles.values()) { v.severed = false; v.fallV = 0; v.vel.set(0, 0, 0); v.target = null; v.arrived = true; v.roll.reset(); v.pitch.reset(); v.heave.reset(); v.yaw = 0; v.weave = v.isCar ? 0 : 1; this.place(v.id, v.home.x, v.home.z); } this.setTrain(1, true); }
}
