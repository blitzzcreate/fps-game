// The Auditor: the straddle crane of the Vesper's cast house, fought on foot. This module runs the whole fight and announces it with events.
//   park()   stands dark at the front of the car; enter() rolls it out, lamps first; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js. Patterns: phase1.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/auditor.md.
import { Group, Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';
import { Blaze } from '../boss/blaze.js';
import { Debris } from '../boss/debris.js';
import { Script } from '../boss/script.js';
import { Arena, DECK } from './arena.js';
import { Bundles, Embers, Screens } from './hazards.js';
import { eyes, melt, vents } from './materials.js';
import { REACH, RIG, Rig, TRUCKS, jointAt } from './rig.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { death, wrecked } from './finale.js';

/** Hit points on normal: one truck, one ram, the whole core. */ export const HP = { truck: 1850, ram: 1900, core: 1950 };
const LINE = { 1: 'Inventory', 2: 'Write-off', 3: 'Final account' }, BRIEF = { spark_shower: 0.45, steam_jet: 0.8, smoke_column: 4 };
/** Trucks that are already broken when a later phase is started directly. */ const FIRST = ['fr', 'bl'];
const _v = new Vector3(), _w = new Vector3();

export class Auditor {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.rig = new Rig(ctx); this.script = new Script('auditor'); this.fxs = new Set(); this.sounds = new Set(); this.bundles = new Bundles(this); this.embers = new Embers(this); this.screens = new Screens(this);
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false;
    /** Names for the HUD: everything there is, and what to shoot now. */ this.parts = [...TRUCKS.map((k) => `truck_${k}`), 'ram_l', 'ram_r', 'core']; this.targetParts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.focus = new Vector3();
    this.glow = { eye: 0, eyeT: 0, on: 0, dead: 0, pool: 0.5, poolT: 0.5, core: 0.4, coreT: 0.4, truck: { fl: 0, fr: 0, bl: 0, br: 0 }, ram: { l: 0, r: 0 } };
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('boss/auditor')); this.wreckage = new Group(); this.wreckage.name = 'auditor_wreckage'; ctx.scene.add(this.wreckage); this.deck = new Group(); this.deck.name = 'auditor_on_deck'; G.object3D.add(this.deck); this.debris = new Debris(ctx, this.wreckage); this.bundles.init(); this.screens.init();
    this.cols = TRUCKS.map((k) => { const p = jointAt('truck_' + k); return G.addCollider({ name: `auditor_truck_${k}`, kind: 'gantry', surface: 'armor', c: [p[0], DECK + 1.42, p[2]], s: [0.66, 1.94, 2.2], tags: ['dynamic'], enabled: false }); });
    /** What hangs low enough to hit a head, so that robots get out of its way. */ this.load = G.addCollider({ name: 'auditor_load', kind: 'load', c: [0, 30, 0], s: [1, 0.3, 1], solid: false, tags: ['dynamic'], enabled: false }); this.wreckCol = G.addCollider({ name: 'auditor_wreck', kind: 'machinery', surface: 'armor', c: [0, DECK + 0.95, 0], s: [3.3, 1.9, 2.5], tags: ['dynamic'], enabled: false });
    this._targets(); this.reset();
  }

  // ── module interface
  /** Stand dark at the front end of the car, waiting. */
  park() { this._clear(); this._show(); this.rig.place(-REACH); this.rig.head.target = null; this.rig.update(1 / 60); }
  /** Lamps come on in the dark, then it rolls out to its place over the car. Returns the seconds until it stands there; it waits, watching, until start(). */
  enter({ seconds = 4.6, horn = seconds * 0.55, to = this.arena.G.marker('auditor_home').pos.z } = {}) { this.park(); this.script.run(this._enter(seconds, horn, to)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) {
    const seen = this.rig.root.visible && phase === 1 && !this.dead && !this.active; if (seen) this.script.stop(); else this._clear(); this._show(); this.active = true; this.reached = Math.max(this.reached, phase); this._arm(); if (!seen) { this._setup(phase); this.glow.on = 1; } this.glow.eyeT = 1; this.screens.set(true); this.rig.head.target = () => this.ctx.player.eyePos; this.ctx.events.emit('auditor:start', {}); this.script.run(this._fight(phase));
  }
  /** The wreck, at once: for starting the game behind the fight. */
  wreck(z = -8) { this._clear(); this._show(); for (const k of TRUCKS) this._loseTruck(k, true); this._quietLosses(); this.rig.place(z); wrecked(this); this.dead = true; for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this.glow.eye = 0; this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. */
  get health() { if (this.dead || !this.trucks) return this.dead ? 0 : 1; const t = this.phase > 1 ? 1 : this._truckShare(); return clamp01((1 - t) / 3 + (this.rams.l.hp / this.rams.l.max + this.rams.r.hp / this.rams.r.max) / 6 + this.coreLeft / 3); }
  _truckShare() { const d = TRUCKS.map((k) => 1 - clamp01(this.trucks[k].hp / this.trucks[k].max)).sort((a, b) => b - a); return (d[0] + d[1]) / 2; }

  _show() { this.rig.show(true); for (const c of this.cols) c.enabled = true; this._colliders(); }
  _clear() {
    this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); for (const s of this.sounds) s.stop?.(0.1); this.sounds.clear(); this.debris?.clear(); this.bundles.clear(); this.embers.clear(); this.screens.set(false, true); this.rig.reset(); this.active = this.dying = this.dead = this.staggered = false; this.phase = 0; this.targetParts = [];
    const hp = this.ctx.difficulty.health, mk = (n) => ({ hp: n * hp, max: n * hp, alive: true, mend: 0 }); this.trucks = Object.fromEntries(TRUCKS.map((k) => [k, mk(HP.truck)])); this.rams = { l: mk(HP.ram), r: mk(HP.ram) }; this.coreLeft = 1; this.floor = 2; this.open = this.pouring = this.pierced = this.charging = this.settle = false; this.pace = this.held = false; this.side = 1; this.dwell = 0; this.gapX = null; this.hurtAt = -9; this.temper = 0; this.calm = 0; this.supplyT = 6; this.legHit = false; this.bumps = new WeakMap(); this.travel = null; this.idle = false;
    const G = this.glow; Object.assign(G, { eye: 0, eyeT: 0, on: 0, dead: 0, pool: 0.5, poolT: 0.5, core: 0.4, coreT: 0.4 }); for (const k of TRUCKS) G.truck[k] = 0.02; G.ram.l = G.ram.r = 0; for (const t of Object.values(this.targets ?? {})) { this.ctx.combat.unregister(t); t.alive = false; } if (this.cols) { for (const c of [...this.cols, this.load, this.wreckCol]) c.enabled = false; this.arena.G.refreshBounds(); } this._materials();
  }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() { this.dying = true; this.targetParts = []; this.pace = false; for (const t of Object.values(this.targets)) t.alive = false; this.arena.clear(); this.ctx.enemies.killAll?.('auditor'); this.ctx.events.emit('auditor:dying', { pos: this.center.clone() }); yield* death(this); this.active = false; this.dying = false; this.dead = true; for (const t of Object.values(this.targets)) this.ctx.combat.unregister(t); for (const s of this.sounds) s.stop?.(1.5); this.sounds.clear(); this.travel = null; this.screens.set(false); this.ctx.events.emit('auditor:dead', {}); }
  *_enter(T, horn, to) {
    const { rig, ctx } = this, b = this; yield T * 0.12; b.glow.eyeT = 1; rig.head.speed = 2; b.sound('auditor_servo', { node: rig.loc.eyes }); this.script.run((function* () { yield Math.max(0.05, horn - T * 0.12); b.sound('auditor_horn', { node: rig.loc.horn, volume: 1 }); b.lamps(1.6); rig.jolt({ pitch: 0.12, heave: -0.4 }); ctx.cameraRig.shake(0.3); rig.head.target = () => ctx.player.eyePos; })());
    yield T * 0.24; const left = T * 0.64, d = Math.abs(to - rig.z); rig.drive(to, { max: Math.max(1.5, (d / left) * 1.5), acc: Math.max(1.5, (d / left / left) * 7) }); for (;;) yield 1;
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase) { const { rig } = this; rig.place(phase === 3 ? -REACH : this.arena.G.marker('auditor_home').pos.z); if (phase >= 2) { for (const k of FIRST) this._loseTruck(k, true); } if (phase >= 3) this._quietLosses(); rig.update(1 / 60); }
  _quietLosses() { for (const s of ['l', 'r']) { this.rams[s].alive = false; this.rams[s].hp = 0; this.targets[`ram_${s}`].alive = false; } this.rig.get('crucible').scale.setScalar(1e-3); for (const s of ['l', 'r']) for (const n of ['RAM', 'ROD']) this.rig.get(`${n}_tilt_${s}`).scale.setScalar(1e-3); }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = 0; this.calm = 0; this.ctx.events.emit('auditor:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */
  gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under 0.9 s. */
  windup(s) { return Math.max(0.9, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null) { this.ctx.events.emit('auditor:attack', { name, stage, time, pos: (pos ?? this.center).clone() }); }
  part(name, pos) { this.ctx.events.emit('auditor:part', { name, pos: pos.clone() }); }
  stagger(on) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('auditor:stagger', { on }); }
  /** An attack takes the controls; release() gives them back to the patrol. */ hold() { this.held = true; } release() { this.held = false; this.dwell = 0; }
  /** Patrol: up and down past the player, never standing still for long. */
  _pace(dt) {
    const { rig } = this, l = this.arena.player(), slow = this.phase === 1 ? 1 - 0.3 * this.broken : this.phase === 2 ? 0.36 + 0.3 * this.mended() : 0.7, r = this.phase === 2 ? 9 : 11; let z = l.z + this.side * r; if (Math.abs(z) > REACH) { this.side = -Math.sign(l.z) || 1; z = l.z + this.side * r; }
    rig.drive(z, { max: 5 * slow, acc: 3 }); if (Math.abs(rig.z - rig.goal.z) < 1 && (this.dwell += dt) > 2.4) { this.dwell = 0; if (this.phase !== 2) this.side *= -1; }
  }

  // ── things that can be shot
  _targets() {
    const n = (k) => this.rig.get(k), rb = (node, c, s, o = {}) => { const a = jointAt(node); return { node: n(node), type: 'box', c: [c[0] - a[0], c[1] - a[1], c[2] - a[2]], s, zone: 'armor', mult: 1, surface: 'armor', ...o }; };
    const T = (this.targets = {}), mk = (id, node, radius, hitboxes, onDamage, aim) => (T[id] = { id: `auditor_${id}`, name: 'Auditor', type: 'auditor', boss: true, team: 'enemy', alive: false, root: n(node), platform: this.arena.G, radius, hitboxes, onDamage, aimPoint: aim ?? ((o) => o.setFromMatrixPosition(n(node).matrixWorld)), blastRadius: 1 });
    const hull = [rb('bridge', [0, 7.0, -1.6], [16.6, 1.6, 1.0]), rb('bridge', [0, 7.0, 1.6], [16.6, 1.6, 1.0]), rb('head', [0, 9.3, 0], [5, 1.4, 2.2]), rb('trolley', [0, 7.95, 0], [3.4, 0.6, 2.4]), rb('hoist', [0, 6.7, 2.5], [1.8, 0.9, 0.9]), rb('hook', [0, 4.5, 2.6], [3.3, 0.6, 1.0]), rb('cradle', [0, 5.95, 0], [4.4, 0.4, 0.7]), { node: n('crucible'), type: 'capsule', c: [0, -0.1, 0], r: 1.25, h: 2.6, zone: 'armor', mult: 1, surface: 'armor' }];
    for (const s of ['l', 'r']) { const x = s === 'l' ? -7.6 : 7.6; hull.push(rb('leg_' + s, [x, 2.05, 0], [0.86, 0.76, 6.6]), rb('leg_' + s, [x, 4.3, -1.8], [0.9, 4.2, 1.1]), rb('leg_' + s, [x, 4.3, 1.8], [0.9, 4.2, 1.1]), rb('gun_' + s, [x * 0.776, 5.35, 0], [1.0, 0.8, 1.6])); }
    mk('hull', 'auditor', 13, hull, (i) => this._spark(i), (o) => o.copy(this.center)); T.hull.center = new Vector3(0, 5.5, 0);
    for (const k of TRUCKS) { const [x, y, z] = jointAt('truck_' + k), i = -Math.sign(x), w = 'truck_' + k, V = { zone: 'core', surface: 'robot', part: 'vent' }; mk(w, w, 2.2, [rb(w, [x, y + 0.1, z], [0.86, 1.2, 2.5]), rb(w, [x + i * 0.46, 1.0, z], [0.16, 0.7, 1.6], V), rb(w, [x, 1.0, z - 1.28], [0.66, 0.7, 0.16], V), rb(w, [x, 1.0, z + 1.28], [0.66, 0.7, 0.16], V)], (d) => this._hitTruck(k, d), (o) => this.rig.at('vent_' + k, o)); }
    for (const s of ['l', 'r']) { const R = `RAM_tilt_${s}`, x = s === 'l' ? -1.95 : 1.95; mk('ram_' + s, R, 2.4, [rb(R, [x, 4.95, 0], [0.62, 2.3, 0.62], { part: 'ram' })], (d) => this._hitRam(s, d), (o) => o.set(0, -1, 0).applyMatrix4(n(R).matrixWorld)); }
    mk('core', 'core', 1.6, [{ node: n('core'), type: 'sphere', c: [0, 0, 0], r: 0.92, zone: 'core', mult: 1, surface: 'robot' }], (d) => this._hitCore(d));
  }
  _arm() { for (const t of Object.values(this.targets)) { t.alive = true; this.ctx.combat.register(t); } this.targets.ram_l.alive = this.targets.ram_r.alive = false; }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _hitTruck(k, i) {
    const t = this.trucks[k]; if (!t.alive || !(this.phase === 1 || (this.phase === 2 && t.mended))) return this._spark(); const vent = i.hitbox?.part === 'vent' || i.type === 'explosive', a = i.amount * (vent ? 1 : i.weapon === 'longbow' ? 0.6 : 0); if (!a) return this._spark();
    t.hp -= a; this.glow.truck[k] = 2; this._hurt('truck_' + k, a, i.point); if (t.hp <= 0) { this._loseTruck(k); return { dealt: a, killed: true }; } return { dealt: a, killed: false };
  }
  _hitRam(s, i) { const r = this.rams[s]; if (!r.alive || this.phase !== 2) return this._spark(); const a = i.amount * (i.weapon === 'longbow' || this.pouring ? 1 : 0.1); r.hp -= a; this.glow.ram[s] = 2; this._hurt('ram_' + s, a, i.point); if (r.hp <= 0) { this._loseRam(s); return { dealt: a, killed: true }; } return { dealt: this.pouring || i.weapon === 'longbow' ? a : 0, killed: false }; }
  _hitCore(i) {
    if (!this.open || this.phase !== 3) return this._spark(); const least = this.floor / 3, a = i.amount / (HP.core * this.ctx.difficulty.health); this.coreLeft = Math.max(least, this.coreLeft - a); this.glow.core = Math.max(this.glow.core, 3); this._hurt('core', i.amount, i.point); if (this.coreLeft <= least + 1e-6) { this.coreLeft = least; this.open = false; this.pierced = true; return { dealt: i.amount, killed: least <= 0 }; } return { dealt: i.amount, killed: false };
  }
  _hurt(zone, amount, point) { this.calm = 0; const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('auditor:hurt', { zone, amount, point: (point ?? this.center).clone() }); }
  /** How many trucks are broken, which, and how many of the broken ones have been mended. */
  get broken() { return this.down().length; } down() { return TRUCKS.filter((k) => !this.trucks[k].alive); } standing() { return TRUCKS.filter((k) => this.trucks[k].alive).map((k) => `truck_${k}`); } mended() { return TRUCKS.filter((k) => this.trucks[k].alive && this.trucks[k].mended).length; }
  _loseTruck(k, quiet = false) {
    const t = this.trucks[k], { rig } = this; t.alive = false; t.hp = 0; t.mend = 0; t.mended = false; this.targets['truck_' + k].alive = false; rig.lame[k] = 1; t.smoke = this.loop('smoke_column', { node: rig.get('truck_' + k), scale: 0.5 }); this.targetParts = this.targetParts.filter((p) => p !== 'truck_' + k); if (quiet) return;
    const p = rig.at('vent_' + k).clone(); this.boom(p, 'medium', 4); this.fx('spark_shower', { pos: p, scale: 1.8 }); this.fx('debris_metal', { pos: p, scale: 1.8 }); rig.jolt({ roll: (k[1] === 'l' ? -1 : 1) * 0.35, pitch: (k[0] === 'f' ? 1 : -1) * 0.3, heave: -1.2 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); this.part('truck_' + k, p); this.supply(true); this.temper = 0; if (!this.dying) this.script.run(this._reel(1.4));
  }
  *_reel(s) { this.stagger(true); this.glow.eyeT = 0.25; yield s; this.glow.eyeT = 1; if (!this.open && !this.dying) this.stagger(false); }
  /** A mender at work. One of them needs about 13 s for a truck. */
  mend(k, amount) { const t = this.trucks[k]; if (t.alive || this.phase !== 2 || this.dying) return; t.mend += amount / (22 * 13); this.glow.truck[k] = Math.max(this.glow.truck[k], t.mend * 0.6); if (t.mend < 1) return; t.alive = t.mended = true; t.mend = 0; t.hp = t.max * 0.5; this.rig.lame[k] = 0; this.end(t.smoke); this.targets['truck_' + k].alive = true; if (!this.targetParts.includes('truck_' + k)) this.targetParts = [...this.targetParts, 'truck_' + k]; this.ctx.events.emit('auditor:repair', { name: 'truck_' + k, pos: this.rig.at('vent_' + k).clone() }); this.lamps(1.6); }
  openRams() { for (const s of ['l', 'r']) if (this.rams[s].alive) { this.targets['ram_' + s].alive = true; this.targetParts = [...this.targetParts, 'ram_' + s]; } }
  _loseRam(s) { const r = this.rams[s], { rig } = this; r.alive = false; r.hp = 0; this.targets['ram_' + s].alive = false; this.targetParts = this.targetParts.filter((p) => p !== 'ram_' + s); const p = rig.at('RAM_tilt_' + s).clone(); p.y -= 1; this.boom(p, 'medium', 4); this.fx('debris_metal', { pos: p, scale: 1.8 }); this.fx('steam_burst', { pos: p, scale: 1.6 }); rig.jolt({ roll: s === 'l' ? 0.35 : -0.35, heave: -0.8 }); for (const n of ['RAM', 'ROD']) rig.get(`${n}_tilt_${s}`).scale.setScalar(1e-3); this.part('ram_' + s, p); this.supply(true); this.temper = 0; if (this.rams.l.alive || this.rams.r.alive) this.script.run(this._reel(1.2)); }
  /** Break a joint off: it flies over the side. */
  lose(name, quiet = false) { const { rig } = this; if (rig.isDetached(name)) return; const o = rig.detach(name, this.wreckage); if (quiet) { o.scale.setScalar(1e-3); return; } const s = _v.setFromMatrixPosition(o.matrixWorld).x >= 0 ? 1 : -1; this.debris.add(o, { vel: new Vector3(s * 9, 7, 5), spin: 2, r: 0.8, fire: 0.8 }); this.part(name, _v); }
  /** The smashed crucible goes over the side. */
  shed(o, x) { o.updateWorldMatrix(true, true); this.wreckage.attach(o); const s = x >= 0 ? 1 : -1, p = o.position.clone(); this.boom(p, 'medium', 5); this.debris.add(o, { vel: new Vector3(s * 12, 8, 6), spin: 2.4, r: 1.1, fire: 1, axis: new Vector3(0, 0, -s) }); }

  // ── the rest of the arena
  /** Robots of its own. Returns null when that kind does not exist (yet). away: at the marker's end of the car farther from the player. */
  call(type, { marker, away = false } = {}) { const { G } = this.arena; if (away) { const l = this.arena.player(); let best = -1; for (const m of G.markers.values()) if (/^cast_\d/.test(m.name) && Math.abs(m.pos.z - l.z) > best && Math.abs(m.pos.z - this.rig.z) > 5) { best = Math.abs(m.pos.z - l.z); marker = m.name; } } let e = null; const warn = console.warn; if (!G.markers.has(marker)) return null; try { console.warn = () => {}; e = this.ctx.enemies.spawn(type, { platform: G.id, marker, tag: 'auditor' }); } finally { console.warn = warn; } return e ?? null; }
  count(type) { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e.type === type && e.tag === 'auditor') n++; return n; }
  /** Anything of the enemy's that is in the way. test gets {x, z, h (top of it above the deck)}. */
  crush(test, amount, weapon) {
    const { G } = this.arena, now = this.script.now; for (const t of this.ctx.combat.targets) { if (!t.alive || t.team !== 'enemy' || t.boss || t.platform !== G || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); const p = _w.clone(); G.toLocal(p); G.toLocal(_w, p); p.h = p.y - DECK + 0.4; if (!test(p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(0, 0.3, Math.sign(this.rig.v) || 1).normalize(), zone: 'body', weapon, team: 'neutral', source: 'auditor', type: 'melee', impulse: 14 }); }
  }
  /** Ammunition and a repair kit shaken out of the wreckage, near the player and on solid deck. */
  supply(reward = false) { const l = this.arena.player().clone(), P = this.ctx.weapons.pickups; if (!P?.spawn) return; const x = clamp(l.x * 0.7, -5, 5), z = clamp(l.z + (this.rig.z > l.z ? 3 : -3), -29, 29), drop = (kind, i) => P.spawn({ kind, platform: this.arena.G, pos: this.arena.world(x + i * 0.9, 2.6, z) }); drop('ammo', 0); if (reward) { drop('ammo', 1); if (this.ctx.player.health < 70) drop('health', -1); } }
  /** The legs own the rails: whoever stands there is eased back onto the deck, or thrown there by a charge. Nobody is ever pinned. */
  _edges(dt) {
    const { rig, arena: A } = this, p = this.ctx.player, l = A.player(); if (!p.alive || p.mounted || !A.onDeck()) return; const out = Math.abs(l.x), s = Math.sign(l.x) || 1, dz = l.z - rig.z; if (l.y > DECK + 3) return;
    if (this.charging && Math.abs(rig.v) > 4 && !this.legHit && out > 6.35 && Math.abs(dz) < 4.4 && A.strike(30, { dir: _w.set(-s, 0, Math.sign(rig.v)), push: new Vector3(-s * 8, 4, Math.sign(rig.v) * 3), weapon: 'auditor_charge' })) this.legHit = true;
    if (out > 6.78 && Math.abs(dz) < 4.2 + Math.abs(rig.v) * 0.08) { l.x = s * Math.max(6.78, out - (4 + Math.abs(rig.v)) * dt); A.G.toWorld(l, p.body.pos); }
  }
  _colliders() {
    const { rig } = this; TRUCKS.forEach((k, i) => { const c = this.cols[i]; c.center.z = rig.z + jointAt('truck_' + k)[2]; c.refresh(); }); const L = this.load, core = rig.coreDrop.k > 0.8 && !rig.isDetached('core') && !rig.isDetached('trolley'), hook = rig.hook.k > 0.5 && !rig.isDetached('hoist'); L.enabled = this.active && !this.open && (core || hook);
    if (L.enabled) { if (hook) { rig.here('hook', _v); L.center.set(_v.x, _v.y - 0.42, _v.z); L.half.set(1.5, 0.15, 0.4); } else { rig.here('core_c', _v); L.center.copy(_v); L.half.set(0.5, 0.45, 0.5); } L.refresh(); } this.arena.G.refreshBounds();
  }

  // ── effects and sound. The audio module answers auditor:* events by itself; sounds are played here only where no event says enough.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */
  loop(name, o) { const h = name === 'fire' && o.node ? new Blaze(this.ctx, o.node, o) : this.ctx.fx.spawn(name, o); this.fxs.add(h); return h; }
  /** Fire on a joint, at a rest position of the skeleton. */
  burn(joint, at, scale) { const n = this.rig.get(joint), a = jointAt(joint); n.updateWorldMatrix(true, false); const pos = n.localToWorld(new Vector3(at[0] - a[0], at[1] - a[1], at[2] - a[2])); this.loop('fire', { node: n, pos, scale }); this.loop('smoke_column', { node: n, pos: pos.clone(), scale: scale * 0.6 }); }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */
  boom(pos, kind = 'medium', radius = { small: 2.5, medium: 5, large: 8 }[kind]) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'auditor', normal: new Vector3(0, 1, 0) }); }
  lamps(k = 1.4) { this.glow.eyeT = 1; this.glow.eye = Math.max(this.glow.eye, k); }

  // ── every tick
  update(dt) {
    const { rig, ctx, glow } = this; this.debris?.update(dt); if (dt > 0) this.screens.update(dt); if (!rig.root.visible) return; if (dt <= 0) { rig.update(0); return; }
    this.script.update(dt); if (!rig.root.visible) return; if (this.pace && !this.held && this.active) this._pace(dt); if (this.settle && !this.pouring) rig.tilt = damp(rig.tilt, this.rams.l.alive === this.rams.r.alive ? 0 : 0.12, 2, dt); if (this.phase === 2 && !this.dying) glow.poolT = Math.max(glow.poolT, 1);
    rig.update(dt); for (const h of this.fxs) h.update?.(dt); this._colliders(); if (!this.dead) this._edges(dt); this.embers.update(dt); this.bundles.update(dt, ctx.difficulty.tempo < 1 ? 34 : 26); rig.at('center', this.center); rig.at('eyes', this.eyes); this.focus.copy(this.center); if (this.active && !this.dying && !this.idle) this._mood(dt);
    glow.eye = damp(glow.eye, glow.eyeT, 5, dt); glow.on = glow.eyeT > 0 ? Math.min(1.1, glow.on + dt * 0.7) : Math.max(0, glow.on - dt * 1.5); glow.pool = damp(glow.pool, glow.poolT, 4, dt); glow.core = damp(glow.core, glow.coreT, 5, dt); const vent = this.phase === 1 ? 1 : this.active || !glow.eyeT ? 0.02 : 0.5 * Math.min(1, glow.on); for (const k of TRUCKS) { const t = this.trucks[k]; glow.truck[k] = damp(glow.truck[k], t.alive ? (t.mended ? 1 : vent) : t.mend * 0.6, 7, dt); } for (const s of ['l', 'r']) glow.ram[s] = damp(glow.ram[s], this.phase === 2 && this.rams[s].alive ? (this.pouring ? 1.15 : 0.35) : 0, 7, dt); this._materials();
    const near = clamp01(1 - this.center.distanceTo(ctx.camera.position) / 45), v = Math.abs(rig.v); if (this.active) ctx.cameraRig.setRumble((0.12 + 0.05 * v) * near); if (!this.dead) { this.travel ??= this.hum('auditor_travel_loop', { node: rig.loc.center, volume: 0 }); this.travel.set?.({ volume: clamp01(v / 6), rate: 0.75 + v * 0.05 }); }
  }
  /** Left alone it gets impatient: shorter pauses, extra attacks, wasps. And it never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 32 && this.temper < 3) { this.calm = 0; this.temper++; this.lamps(2); this.tell('rage', 'start', 0); for (let i = this.count('wasp'); i < Math.min(2, this.temper); i++) this.call('wasp', { marker: i ? 'cast_air_1' : 'cast_air_2' }); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _materials() { const g = this.glow, t = this.rig.t; eyes.uClock.value = t; eyes.uOn.value = g.on; eyes.uLevel.value = g.eye * (0.94 + 0.06 * Math.sin(t * 29) * Math.sin(t * 17.3)); eyes.uDead.value = g.dead || (this.phase ? (1 - this.health) * 0.5 : 0); vents.uTruck.value.set(g.truck.fl, g.truck.fr, g.truck.bl, g.truck.br); vents.uRam.value.set(g.ram.l, g.ram.r, 0, 0); melt.uPool.value = g.pool; melt.uCore.value = g.core; }

  // ── for tests and tuning
  /** Run one attack on its own: 'drop', 'guns', 'hook', 'pour', 'curtain', 'charge', 'overheat'. Start with sandbox(phase). */
  attack(name, o = {}) { const f = P1[name] ?? P2[name] ?? P3[name]; return this.script.run(f(this, o)); }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 1, z = null) { this._clear(); this._show(); this.active = true; this._arm(); this._setup(phase); this.phase = phase; this.idle = true; this.glow.eyeT = this.glow.eye = this.glow.on = 1; this.rig.head.target = () => this.ctx.player.eyePos; if (phase === 2) { this.rig.cradle.k = this.rig.cradle.goal = 1; this.openRams(); } if (phase === 3) this.rig.coreDrop.k = this.rig.coreDrop.goal = 1; if (phase === 1) this.targetParts = this.standing(); if (z !== null) this.rig.place(z); for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._colliders(); this.rig.at('center', this.center); return this; }
}
export { RIG };
export function create(ctx) { ctx.assets.loadModel('boss/auditor'); return new Auditor(ctx); }
