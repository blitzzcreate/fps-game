// Foreman: a bucket-wheel excavator that rebuilt itself into a torso. This module runs the whole fight and announces it with events.
//   enter()  walks it out of the dust for the reveal; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js (joints), arms.js. Patterns: phase1.js, phase2.js, phase3.js, finale.js. Everything is a generator run by script.js.
import { Group, Vector3 } from 'three';
import { eyes, furnace } from './materials.js';
import { getMaterial } from '../render/materials.js';
import { clamp, clamp01, damp, ease, lerp } from '../core/math.js';
import { Arena } from './arena.js';
import { Blaze } from './blaze.js';
import { Debris } from './debris.js';
import { Rig, RIG, jointAt } from './rig.js';
import { aimQuat } from './arms.js';
import { Script, tween } from './script.js';
import { Dents } from './dents.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { death } from './finale.js';

const HP = { plate: 620, pod: 2300 }; const FACE = -Math.PI / 2;
const LINE = { 1: 'Broadside', 2: 'The Wheel', 3: 'Furnace' };
const BRIEF = { spark_shower: 0.45, fire: 1.2, smoke_column: 4, steam_jet: 0.8, dust_plume: 2, smoke_trail: 2 };
const _v = new Vector3();

export class Boss {
  constructor(ctx) {
    this.ctx = ctx; this.rig = new Rig(ctx); this.arena = new Arena(ctx); this.script = new Script('boss'); this.fxs = new Set(); this.sounds = new Set();
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false;
    /** Names for the HUD: what is still standing, and what to shoot now. */ this.parts = ['pod_l', 'pod_r', 'arm', 'furnace']; this.targetParts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras: middle of the torso, the lamps, and the point a cutscene should look at. */ this.center = new Vector3(); this.eyes = new Vector3(); this.focus = new Vector3();
    this.glow = { eye: 0, eyeT: 0, furnace: 0.25, furnaceT: 0.25, weak: 0.4, weakT: 0.4, flash: 0, on: 0 }; this.missiles = [];
  }
  // ── module interface
  init() {
    const { ctx, rig } = this; rig.build(ctx.assets.scene('boss/foreman')); this.wreckage = new Group(); this.wreckage.name = 'foreman_wreckage'; ctx.scene.add(this.wreckage); this.debris = new Debris(ctx, this.wreckage); this.dents = new Dents(ctx);
    this.audioNode = rig.loc.center; this.mats = { eye: getMaterial('M_boss_eye'), weak: getMaterial('M_boss_weak') }; this._targets(); this.reset();
  }
  /**
   * The machine comes out of the dust on the left and squares up to the train, for the reveal cutscene. Returns the seconds until it stands there.
   * Horn and lamps: at `horn` seconds. It keeps pacing (without attacking) until start().
   */
  enter({ seconds = 4.8, horn = seconds + 0.2, to = [-52, -86], from = [-128, -44] } = {}) { this._clear(); this.rig.show(true); this.script.run(this._enter(seconds, horn, to, from)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) {
    const seen = this.rig.root.visible && phase === 1 && !this.dead; if (seen) this.script.stop(); else this._clear(); this.rig.show(true); this.active = true; this.reached = Math.max(this.reached, phase); this._arm(); if (!seen) { this._setup(phase); this.glow.on = 1; } this.glow.eyeT = 1; this.ctx.events.emit('boss:start', {}); this.script.run(this._fight(phase));
  }
  get health() { return clamp01(this.pods.l.share + this.pods.r.share + (1 - this.armPull) / 3 + this.coreLeft / 9); }
  reset() { this._clear(); }

  _clear() {
    this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); for (const s of this.sounds) s.stop?.(0.1); this.sounds.clear(); this.missiles.length = 0; this.debris?.clear(); this.dents?.clear(); this.rig.reset(); this.active = this.dying = this.dead = this.staggered = false; this.phase = 0; this.targetParts = [];
    const hp = this.ctx.difficulty.health, pod = () => ({ plates: [HP.plate * hp, HP.plate * hp], hp: HP.pod * hp, max: HP.pod * hp, alive: true, share: 1 / 6, hitAt: -9 }); this.pods = { l: pod(), r: pod() }; this.armPull = 0; this.coreLeft = 3; this.armOff = false; this.hooked = null; this.lanced = null; this.hurtAt = -9; this.idle = false; this.aimAt = null; this.plumes = null; this.contact = null; this.falling = null; this.hanging = false; this.tenderIn = false; this.pullNow = 0; if (this.post) this.grip(false);
    Object.assign(this.glow, { eye: 0, eyeT: 0, furnace: 0.25, furnaceT: 0.25, weak: 0.4, weakT: 0.4, flash: 0, on: 0 }); for (const t of Object.values(this.targets ?? {})) { this.ctx.combat.unregister(t); t.alive = false; } this._materials();
  }

  // ── the fight
  *_fight(from) {
    if (from <= 1) yield* P1.phase1(this); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die();
  }
  *_die() { this.dying = true; this.targetParts = []; for (const t of Object.values(this.targets)) t.alive = false; this.ctx.events.emit('boss:dying', { pos: this.center.clone() }); yield* death(this); this.active = false; this.dying = false; this.dead = true; this.ctx.events.emit('boss:dead', {}); }
  *_enter(T, horn, to, from) {
    const { rig, ctx } = this; rig.place(from[0], from[1], -0.35); rig.armR.fn = rig.armR.trail; rig.armR.k = 1; rig.wheelSpin.target = 2.2; rig.head.target = null; this.glow.eyeT = 0; this.dust(1.6);
    this.script.run((function* (b) { yield horn; b.sound('boss_horn', { node: rig.loc.horn, volume: 1 }); b.lamps(1.5); rig.jolt({ lean: -0.5 }); ctx.cameraRig.shake(0.35); yield 0.4; rig.armR.to(rig.armR.carry, 2.6); b.sound('boss_servo', { node: rig.loc.joint_r }); })(this));
    yield* tween(T, (k) => { rig.pos.x = lerp(from[0], to[0], ease.outCubic(k)); rig.pos.z = lerp(from[1], to[1], ease.outQuad(k)); rig.goal.x = rig.pos.x; rig.goal.z = rig.pos.z; rig.vel.set(0, 0, 0); rig.waist.target = lerp(-0.35, FACE, clamp01((k - 0.45) / 0.5)); }, (k) => k);
    rig.head.target = () => ctx.player.eyePos; for (;;) { rig.drive(to[0] + Math.sin(rig.t * 0.3) * 1.5, to[1] + Math.sin(rig.t * 0.23) * 4); yield; }
  }
  /** Bring the world to the state a phase expects when it is started directly. */
  _setup(phase) {
    const { rig } = this; rig.place(phase === 1 ? -52 : phase === 2 ? -30 : -40, -88, FACE); rig.head.target = () => this.ctx.player.eyePos; rig.armR.fn = rig.armR.carry; rig.armR.k = 1; this.dust(1);
    if (phase >= 2) { for (const k of ['l', 'r']) this._losePod(k, true); this.ctx.turrets?.get?.('battery')?.remove?.(true); } if (phase >= 3) this.loseArm(true);
  }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.ctx.events.emit('boss:phase', { phase: n, name: LINE[n] }); }
  /** Tempo-scaled pause between attacks. */
  gap(s) { return s / this.ctx.difficulty.tempo; }
  /** Wind-up time: shorter on hard, never under 0.9 s. */
  windup(s) { return Math.max(0.9, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null) { this.ctx.events.emit('boss:attack', { name, stage, time, pos: (pos ?? this.center).clone() }); }
  stagger(on) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('boss:stagger', { on }); }

  // ── things that can be shot
  _targets() {
    const n = (k) => this.rig.get(k), rb = (node, c, s, zone = 'armor', o = {}) => { const a = jointAt(node); return { node: n(node), type: 'box', c: [c[0] - a[0], c[1] - a[1], c[2] - a[2]], s, zone, mult: 1, surface: 'armor', ...o }; };
    const hull = [rb('chassis', [0, 6.8, 0], [9.6, 3.2, 9.6]), rb('waist', [0, 9.1, 0], [11, 1.0, 11]), rb('torso', [0, 13.6, 0.6], [9.8, 7.8, 8.6]), rb('torso', [0, 19, 0.6], [16.4, 4.4, 7.4]), rb('ballast', [0, 17.4, 8.4], [7.4, 5, 4.4]), rb('head', [0, 23.8, -4.4], [3.8, 2.6, 3.4]), rb('neck', [0, 22, -2.8], [1.8, 2.6, 2]), rb('door_l', [-1.24, 13, -6.1], [2.4, 4.4, 0.6]), rb('door_r', [1.24, 13, -6.1], [2.4, 4.4, 0.6]), rb('cannon_barrel', [-4.9, 14.7, -7], [0.9, 0.9, 4.6]), rb('up_r', [9.2, 15.4, -0.5], [2.3, 8, 2.1]), rb('ext_r', [9.2, 13.6, -0.5], [1.7, 7, 1.5]), rb('fore_r', [9.2, 10, -8.6], [1.7, 0.95, 13.6]), rb('carrier', [9.6, 10, -18.7], [1.4, 1.1, 6.4]), rb('up_l', [-8.6, 15.8, -0.5], [1.9, 7, 1.9]), rb('ext_l', [-8.6, 14, -0.5], [1.4, 6, 1.3]), rb('fore_l', [-8.6, 11, -4.7], [1.4, 1.5, 8.4]), rb('grab', [-8.6, 9.2, -9], [2.6, 3.8, 2.6])];
    for (const k of ['fl', 'fr', 'bl', 'br']) { const p = jointAt(`pod_${k}`), h = jointAt(`leg_${k}`); hull.push(rb(`pod_${k}`, [p[0], 1.7, p[2]], [3.8, 3.4, 9]), rb(`leg_${k}`, [(p[0] + h[0]) / 2, (p[1] + h[1]) / 2, (p[2] + h[2]) / 2], [3.6, 3.2, 3.6])); } hull.push({ node: n('wheel'), type: 'sphere', c: [0, 0, 0], r: 2.6, zone: 'armor', mult: 1, surface: 'armor' });
    const T = (this.targets = {}); const mk = (id, node, radius, hitboxes, onDamage, aim) => (T[id] = { id: `boss_${id}`, name: 'Foreman', type: 'boss', boss: true, team: 'enemy', alive: false, root: n(node), radius, hitboxes, onDamage, aimPoint: aim ?? ((o) => o.setFromMatrixPosition(n(node).matrixWorld)), blastRadius: 2 });
    mk('hull', 'foreman', 46, hull, (i) => this._spark(i), (o) => o.copy(this.center)); T.hull.center = new Vector3(0, 16, 0);
    for (const k of ['l', 'r']) { const s = k === 'l' ? -1 : 1, c = [s * 5.7, 23.7, 0.9]; mk(`pod_${k}`, `msl_${k}`, 7, [rb(`msl_${k}`, [c[0], c[1], c[2] + 0.3], [3.4, 2.6, 3.9], 'body', { surface: 'robot', part: 'body' }), rb(`msl_${k}`, [c[0], c[1], -1.35], [3.1, 2.3, 0.5], 'core', { surface: 'robot', mult: 1.5, part: 'cells' }), rb(`plate_${k}_a`, [c[0], c[1], -1.78], [3.9, 3.0, 0.34], 'armor', { part: 'a' }), rb(`plate_${k}_b`, [s * 7.78, c[1], 0.9], [0.34, 3.0, 4.6], 'armor', { part: 'b' })], (i) => this._hitPod(k, i)); }
    mk('joint', 'fore_r', 5, [{ node: n('fore_r'), type: 'sphere', c: [0, 0, 0], r: 1.55, zone: 'core', mult: 1, surface: 'robot' }], (i) => this._hitJoint(i)); mk('furnace', 'torso', 12, [{ node: this.rig.loc.furnace, type: 'sphere', c: [0, 0, 0.5], r: 2.0, zone: 'core', mult: 1, surface: 'robot' }], (i) => this._hitFurnace(i), (o) => this.rig.at('furnace', o));
  }
  _arm() { for (const t of Object.values(this.targets)) { t.alive = true; this.ctx.combat.register(t); } this.targets.joint.alive = false; this.targets.furnace.alive = false; }
  static heavy(i) { return i.weapon === 'shell' || i.weapon === 'battery' || i.weapon === 'lance' || i.weapon === 'harpoon' || i.source === 'battery'; }
  _spark(i) { if (Boss.heavy(i) && i.type === 'bullet') this.rig.jolt({ lean: -0.01 }); return { dealt: 0, killed: false, blocked: false }; }
  _hitPod(k, i) {
    const p = this.pods[k]; if (!p.alive || this.phase !== 1) return { dealt: 0 }; p.hitAt = this.script.now; const heavy = Boss.heavy(i), part = i.hitbox?.part ?? 'body'; let a = i.amount * (heavy ? 1 : i.weapon === 'longbow' ? 0.3 : 0.05);
    if (part === 'a' || part === 'b') { const j = part === 'a' ? 0 : 1; if (p.plates[j] <= 0) return { dealt: 0 }; p.plates[j] -= a; this._hurt(`pod_${k}`, a, i.point); if (p.plates[j] <= 0) this._losePlate(k, part); return { dealt: heavy ? a : 0, killed: false }; }
    if (i.type === 'explosive') a *= 0.6; p.hp -= a; p.share = (1 / 6) * clamp01(p.hp / p.max); this._hurt(`pod_${k}`, a, i.point); if (heavy) { this.glow.flash = 1; this.rig.jolt({ lean: -0.025, tilt: k === 'l' ? -0.01 : 0.01 }); }
    if (p.hp <= 0) { this._losePod(k); return { dealt: a, killed: true }; } return { dealt: heavy || i.weapon === 'longbow' ? a : 0, killed: false };
  }
  _hurt(zone, amount, point) { const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('boss:hurt', { zone, amount, point: (point ?? this.center).clone() }); }
  _losePlate(k, part) { const name = `plate_${k}_${part}`, s = k === 'l' ? -1 : 1, o = this.rig.detach(name, this.wreckage); this.targets[`pod_${k}`].hitboxes.find((h) => h.part === part).enabled = false; _v.setFromMatrixPosition(o.matrixWorld); this.debris.add(o, { vel: new Vector3(9 + Math.random() * 6, 6, 5 + s * 3), spin: 3.2, r: 0.7 }); this.fx('explosion_small', { pos: _v }); this.fx('debris_metal', { pos: _v, scale: 1.6 }); this.ctx.events.emit('boss:part', { name, pos: _v.clone() }); this.rig.jolt({ lean: -0.12, tilt: s * 0.05 }); }
  _losePod(k, quiet = false) {
    const p = this.pods[k], { rig } = this, s = k === 'l' ? -1 : 1, name = `msl_${k}`, T = this.targets[`pod_${k}`]; p.alive = false; p.hp = p.share = 0; T.alive = false; this.ctx.combat.unregister(T); const node = rig.get(name); _v.setFromMatrixPosition(node.matrixWorld); _v.y += 1.4; if (quiet) { node.scale.setScalar(1e-3); return; }
    const o = rig.detach(name, this.wreckage); this.debris.add(o, { vel: new Vector3(-6, 10, s * 7 + 4), spin: 1.5, r: 1.6, fire: 1 }); this.boom(_v, 'large', 7); this.loop('fire', { node: rig.get('torso'), pos: _v.clone().setY(_v.y - 1.2), scale: 2.2 }); this.loop('smoke_column', { node: rig.get('torso'), pos: _v.clone(), scale: 1.6 });
    rig.jolt({ lean: -0.55, tilt: s * -0.4, heave: -1.6 }); this.ctx.cameraRig.shake(0.4); this.ctx.game.slowmo?.(0.45, 0.35); this.ctx.events.emit('boss:part', { name: `pod_${k}`, pos: _v.clone() }); this.script.run(this._reel(1.8));
  }
  *_reel(s) { this.stagger(true); this.glow.eyeT = 0.25; yield s; this.glow.eyeT = 1; this.stagger(false); }
  _hitJoint(i) { if (i.weapon === 'harpoon' && this.phase === 2 && !this.hooked) { this.hooked = { point: i.point.clone() }; this.glow.flash = 1; this.rig.jolt({ tilt: 0.3, twist: -0.25 }); this.ctx.events.emit('boss:hurt', { zone: 'joint', amount: 0, point: i.point.clone() }); return { dealt: 60, killed: false }; } return this._spark(i); }
  _hitFurnace(i) {
    if (i.weapon !== 'lance' || this.rig.doors.x < 0.5 || this.phase !== 3 || this.lanced) return this._spark(i); this.coreLeft--; this.lanced = { point: i.point.clone(), left: this.coreLeft }; this.ctx.events.emit('boss:hurt', { zone: 'furnace', amount: 1000, point: i.point.clone() }); return { dealt: 1000, killed: this.coreLeft <= 0 };
  }
  /** Tear off the right forearm. The severed part is returned (still in place) so a script can animate its fall. */
  loseArm(quiet = false) { const { rig } = this; this.armOff = true; this.armPull = 1; rig.armR.torn = true; this.targets.joint.alive = false; const o = rig.detach('fore_r', this.wreckage); rig.armR.to(P3.stump(rig), quiet ? 0 : 1.6); if (quiet) o.scale.setScalar(1e-3); return o; }

  /** The grab holding the deck is solid: a post the player has to walk around (and can hide behind). */
  grip(on) { const P = this.arena.G; if (!this.post) { if (!on) return; this.post = P.addCollider({ name: 'boss_grab', kind: 'machinery', surface: 'armor', c: [P3.CLAMP.x, 9.2, P3.CLAMP.z], s: [2.2, 4.4, 2.2], tags: ['dynamic'] }); } if (on !== this.post.enabled || on) { this.post.enabled = on; P.refreshBounds(); } }
  aim(q, dir, top) { return aimQuat(dir, top, q); }

  // ── effects and sound
  /** One-shot effect. Continuous ones get a short life here, so that nothing keeps burning in mid-air. */
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect that reset() cleans up. */
  /** Continuous effect, stopped by end() or reset(). Fire on a joint goes where the joint goes. */
  loop(name, o) { const h = name === 'fire' && o.node ? new Blaze(this.ctx, o.node, o) : this.ctx.fx.spawn(name, o); this.fxs.add(h); return h; }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */
  boom(pos, kind = 'medium', radius = { small: 2.5, medium: 5, large: 8, boss: 14 }[kind]) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: null, source: 'boss', normal: new Vector3(0, 1, 0) }); }
  lamps(k = 1.4) { this.glow.eyeT = 1; this.glow.eye = Math.max(this.glow.eye, k); }
  /** Salt thrown up by the four crawlers, and the stacks. */
  dust(scale = 1) { if (this.plumes) for (const h of this.plumes) this.end(h); this.plumes = ['fl', 'fr', 'bl', 'br'].map((k) => { const p = jointAt(`pod_${k}`); return this.loop('dust_plume', { node: this.rig.root, pos: this.rig.root.localToWorld(new Vector3(p[0], 0.3, p[2] + 4)), dir: new Vector3(0, 0.35, 1), scale: scale * (k[0] === 'b' ? 2.2 : 1.5) }); }); for (const i of [1, 2]) this.plumes.push(this.loop('smoke_column', { node: this.rig.loc[`smoke_${i}`], scale: 1.5, rate: 1.8 })); }

  update(dt) {
    if (!this.rig.root.visible) { this.debris?.update(dt); return; } if (dt <= 0) { this.rig.update(0); return; }
    const { rig, ctx, glow } = this; this.script.update(dt); if (!rig.root.visible) return; if (this.aimAt) rig.face(typeof this.aimAt === 'function' ? this.aimAt() : this.aimAt); rig.update(dt); for (const h of this.fxs) h.update?.(dt); this.contact?.(dt); rig.at('center', this.center); rig.at('eyes', this.eyes); this.focus.copy(this.center); this._missiles(dt); this.debris.update(dt);
    glow.eye = damp(glow.eye, glow.eyeT, 5, dt); glow.on = glow.eyeT > 0 ? Math.min(1, glow.on + dt * 0.8) : Math.max(0, glow.on - dt * 1.5); glow.furnace = damp(glow.furnace, glow.furnaceT, 4, dt); glow.weak = damp(glow.weak, glow.weakT, 5, dt); glow.flash = Math.max(0, glow.flash - dt * 7); this._materials();
    const near = clamp01(1 - (Math.abs(rig.pos.x) - 20) / 70); if (this.active) ctx.cameraRig.setRumble(0.35 * near);
  }
  _materials() { const g = this.glow, m = this.mats; if (!m) return; const t = this.rig.t, fl = 0.92 + 0.08 * Math.sin(t * 31) * Math.sin(t * 17.3); m.eye.emissiveIntensity = 0.15 + g.eye * 11 * fl; eyes.uOn.value = g.on; eyes.uClock.value = t; eyes.uDead.value = this.phase ? (1 - this.health) * 0.55 : 0; furnace.uHeat.value = (0.25 + g.furnace) * (0.93 + 0.07 * Math.sin(t * 23) * Math.sin(t * 9.1)); furnace.uTime.value = t; m.weak.emissiveIntensity = 0.25 + g.weak * (5 + 2.5 * Math.sin(t * 7)) + g.flash * 16; }

  // ── missiles fly on curves, but as ordinary projectiles: combat moves them, tests hits and explodes them
  launch(pod, cell, to, T) {
    const { ctx, rig } = this, from = rig.loc[`cells_${pod}`].localToWorld(new Vector3(-1.05 + (cell % 4) * 0.7, 0.5 - (Math.floor(cell / 4) % 2) * 1.0, -0.4)), a = this.arena, up = new Vector3(0, 0.75, -0.7).transformDirection(rig.get('torso').matrixWorld); const d = to.distanceTo(from), c1 = from.clone().addScaledVector(up, 12 + d * 0.16), c2 = new Vector3(lerp(from.x, to.x, 0.72), to.y + 24 + d * 0.12, lerp(from.z, to.z, 0.8));
    const p = ctx.combat.spawnProjectile({ kind: 'missile', pos: from, vel: up.clone().multiplyScalar(20), team: 'enemy', damage: 0, radius: 0.25, life: T + 3, source: 'boss', splash: { radius: 3.0, damage: 30, kind: 'medium' } }); const m = { p, t: 0, T, from, c1, c2, local: a.G.toLocal(to, new Vector3()), to: to.clone(), pod }; this.missiles.push(m); return m;
  }
  _missiles(dt) {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i], p = m.p; if (!p.alive) { this.missiles.splice(i, 1); continue; } m.t += dt; const u = Math.min(1.02, m.t / m.T), s = Math.min(1, u * u * (0.62 + 0.38 * u)), q = 1 - s; this.arena.G.toWorld(m.local, m.to);
      if (s >= 1) { p.vel.subVectors(m.to, p.pos); if (p.vel.lengthSq() < 0.3) p.vel.set(0, -40, 0); else p.vel.normalize().multiplyScalar(45); continue; }
      _v.copy(m.from).multiplyScalar(q * q * q).addScaledVector(m.c1, 3 * q * q * s).addScaledVector(m.c2, 3 * q * s * s).addScaledVector(m.to, s * s * s); p.vel.subVectors(_v, p.pos).multiplyScalar(1 / Math.max(dt, 1e-3)); if (p.vel.lengthSq() < 1) p.vel.setLength(1);
    }
  }

  // ── for tests and tuning
  /** Run one attack on its own: boss.attack('high'), 'low', 'thrust', 'slam', 'volley', 'cannon', 'strafe', 'beam', 'fist'. Start with boss.sandbox(phase). */
  attack(name, o = {}) { const f = P1[name] ?? P2[name] ?? P3[name]; return this.script.run(f(this, o)); }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 2) { this._clear(); this.rig.show(true); this.active = true; this._arm(); this._setup(phase); this.glow.eyeT = this.glow.eye = this.glow.on = 1; this.phase = phase; this.idle = true; if (phase === 2) this.rig.place(-24, -92, FACE); if (phase === 3) P3.hold(this, true); for (let i = 0; i < 90; i++) this.rig.update(1 / 60); return this; }
}
export { FACE, RIG };
export function create(ctx) { ctx.assets.loadModel('boss/foreman'); return new Boss(ctx); }
