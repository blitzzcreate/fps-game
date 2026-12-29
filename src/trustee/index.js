// The Trustee: the works' glazing engine, a brine tank on four runners in the spray pond. What it means to keep it stamps: FROZEN. The first boss that moves faster than the player; it is fought with the guns, with the salt, and with the ice it lays itself.
// This module runs the fight and announces it with events. It stands at the far end of the pond whenever the ice works are on stage; enter() wakes it; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js, drive.js, walls.js. What it does: attacks.js, phase1.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/trustee.md.
import { Mesh, Object3D, PlaneGeometry, Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';
import { Script } from '../boss/script.js';
import { Arena, BANK, ICE_Y, POND, ROOM, SHEET } from './arena.js';
import { lamps } from './materials.js';
import { Drive, HULL } from './drive.js';
import { COILS, RIG, RUNNERS, Rig, SEALS, SUNK, jointAt } from './rig.js';
import { Walls } from './walls.js';
import * as K from './attacks.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { death, wrecked } from './finale.js';

/** Hit points on normal: one axle box, one coil, the whole drum. */ export const HP = { box: 340, coil: 700, drum: 1080 };
const LINE = { 1: 'Stay', 2: 'Custody', 3: 'Discharge' }, BRIEF = { spark_shower: 0.45, smoke_column: 4 }, TOP = 3.4;
/** Where its own people come in, and what to send while the new ones do not exist. */ const FROM = { packer: [/^pond_skate_/, null], sealer: [/^pond_hatch_/, 'climb'], drudge: [/^pond_hatch_/, 'climb'] }, FALLBACK = { packer: ['drudge', /^pond_hatch_/, 'climb'], sealer: ['bulwark', /^pond_heavy/, null] };
const _w = new Vector3(), _p = new Vector3(), UP = new Vector3(0, 1, 0), DROP = new Vector3(0, 0.3, 1).normalize();

export class Trustee {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.drive = new Drive(this.arena); this.rig = new Rig(ctx, this.drive); this.script = new Script('trustee'); this.fxs = new Set(); this.sounds = new Set(); this.seals = Array.from({ length: SEALS }, () => ({ on: false, x: 0, y: 0, z: 0, lit: 0, t: 0 })); this.walls = new Walls(this);
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false;
    /** Everything there is to break: {name, phase, hp, max, alive, open, ...a combat target}. */ this.parts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.glow = {}; this.kept = null; this.sealed = 0;
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('trustee/trustee')); this.walls.look(rig.wall); const dyn = { kind: 'trustee', surface: 'metal', tags: ['dynamic'], enabled: false };
    /** What one bumps into: the tank on its runners, and the press. They go with it. */ this.body = [G.addCollider({ ...dyn, name: 'trustee_hull', c: [0, ICE_Y + TOP / 2, 0], s: [4.2, TOP, 10] }), G.addCollider({ ...dyn, name: 'trustee_head', c: [0, ICE_Y + 2.6, -5], s: [1.5, 5.2, 1.7] })]; for (const c of this.body) c.rotated = true;
    /** The top of its tank once it has gone down, to stand on. */ this.isle = G.addCollider({ name: 'trustee_wreck', kind: 'stage', surface: 'metal', c: [0, ICE_Y + TOP - SUNK - 1.5, 0], s: [9.6, 3, 2.6], enabled: false });
    /** Ice it lays over a bank. The core has to know it is ice. */ this.skin = G.addCollider({ name: 'trustee_glaze', kind: 'glaze', surface: 'ice', c: [0, BANK - 0.09, 0], s: [1, 0.2, 1], tags: ['dynamic'], enabled: false }); ctx.physics.ice?.sections.find((s) => s.P === G)?.skins.push(this.skin); this._skin();
    const on = (n, f) => ctx.events.on(n, f); on('hopper:drop', (e) => this._salt(e)); on('hopper:ping', (e) => { if (e.platform === ROOM && e.by === 'player') this.pinged = e.hopper; });
    on('player:death', () => { if (this.active && !this.dying) this.kept = this.parts.map((q) => (q.phase === 3 ? Math.ceil((q.hp / q.max) * 3 - 1e-6) / 3 : q.hp / q.max)); }); on('run:start', () => (this.kept = null)); on('convoy:train', () => this._stage()); this._targets(); this.reset(); this._stage();
  }
  /** Are the ice works on stage? */ get here() { return this.ctx.convoy.train === 9; }
  get works() { return this.ctx.convoyArt ?? {}; }
  _stage() { this.rig.show(this.here); if (!this.here) { this._solid(false); this.walls.clear(); } else if (!this.awake) this._solid(true); this.rig.update(1 / 60); this._where(); }

  // ── module interface
  /** Stand idle at the far end, the lamp low. */ park() { this._clear(); this.rig.update(1 / 60); this._where(); }
  /** The hooter, once; the lamp comes up, it runs the length of the pond towards whoever has come in, turns broadside and stands, and the press comes down once. Returns the seconds this takes; then it waits, watching, until start(). */
  enter({ seconds = 5, horn = seconds * 0.12 } = {}) { this.park(); this.awake = true; this._solid(true); this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) { const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) this.script.stop(); else this._clear(); this.awake = this.active = true; this._solid(true); this.reached = Math.max(this.reached, phase); this._arm(); this._setup(phase); this._resume(phase); this._wake(); this.ctx.events.emit('trustee:start', {}); this.script.run(this._fight(phase)); }
  /** The wreck, at once: for starting the game behind the fight. */
  wreck() { this._clear(); for (const q of this.parts) { q.hp = 0; q.alive = false; } this.awake = this.dead = true; this.phase = 3; wrecked(this); for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._where(); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. */ get health() { if (this.dead) return 0; let s = 0; for (const [p, n] of [[1, 4], [2, 3], [3, 1]]) for (const q of this.parts) if (q.phase === p) s += clamp01(q.hp / q.max) / n; return this.parts.length ? s / 3 : 1; }
  /** Is there anything to shoot now? */ get open() { return this.parts.some((q) => q.open); }
  /** What this phase is about and still stands. */ get targetParts() { return this.active && !this.dying ? this.parts.filter((q) => q.alive && q.phase === this.phase) : []; }

  _wake() { const g = this.glow; g.smallT = 1; g.lensT = 1; g.dieT = 0.5; }
  _clear() {
    const { ctx, rig, works: W } = this; this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(0.1); for (const p of ctx.combat.projectiles) if (p.source === 'trustee') p.alive = false; this.walls.clear(); this.unlock(); if (this.moving) this.chain(false);
    /* the pond back as it was */ if (this.cut || this.block || this.let) { W.sheets?.hold?.(ROOM, SHEET, false); W.sheets?.set?.(ROOM, SHEET, 'ice', { seconds: 0.05, by: 'script' }); } this.cut = this.block = this.let = false; if (this.isle) { this.island(false); this.glazeLeft = 0; this.skin.enabled = false; if (this.sheen) this.sheen.visible = false; }
    this.drive.put(0, -20.5, Math.PI); rig.reset(); this.active = this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; const hp = ctx.difficulty.health; for (const q of this.parts) { q.max = q.hp = q.base * hp; q.alive = true; q.open = false; q.left = 0; ctx.combat.unregister(q); }
    for (const t of this.valves ?? []) { t.alive = false; ctx.combat.unregister(t); } for (const s of this.seals) Object.assign(s, { on: false, lit: 0 }); this.floorLeft = 2; this.pierced = this.shock = this.used = this.idle = false; /** 'ready' or 'dead': the plate of the defrost valve. */ this.plate = 'dead'; /** The hopper that is locked just now. */ this.pinged = null; this.hurtAt = -9; this.temper = this.calm = this.lost = 0; /** 0..1 while a cold snap builds up. */ this.chill = 0; this.supplyT = 6; this.bumps = new WeakMap(); this.voice = null; this.flare = 0; this.stamping = 0; this.shoved = 0;
    Object.assign(this.glow, { lens: 0.12, lensT: 0.12, small: 0.3, smallT: 0.3, die: 0, dieT: 0, drum: 0, drumT: 0, plate: 0, box: [0, 0, 0, 0], coil: [0, 0, 0] }); if (this.body) this._solid(this.here); this._materials();
  }
  /** Stop every sound of its own. */ hush(fade = 1.5) { for (const s of this.sounds) s.stop?.(fade); this.sounds.clear(); this.voice = null; }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this, false); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() {
    this.dying = true; for (const q of this.parts) { q.alive = false; q.open = false; } for (const t of this.valves) t.alive = false; this.arena.clear(); this.walls.clear(false); this.ctx.enemies.killAll?.('trustee'); this.unlock(); this.ctx.events.emit('trustee:dying', { pos: this.eyes.clone() }); yield* death(this);
    this.active = this.dying = false; this.dead = true; this.stagger(false); this._disarm(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(); this.ctx.events.emit('trustee:dead', {});
  }
  *_enter(T, horn) {
    const { rig, drive: D, glow: g, ctx } = this, b = this; this.script.run((function* () { yield Math.max(0.05, horn); b.sound('trustee_horn', { node: rig.loc.horn, volume: 1 }); rig.jolt.kick(-3); })()); yield T * 0.16; g.smallT = g.lensT = 1; yield T * 0.08; const hum = this.hum('trustee_run_loop', { node: rig.loc.wheel_c, volume: 0.8 }); rig.share.target = 1;
    D.mode = 'own'; const z0 = D.z, z1 = 5, S = T * 0.5; for (let t = 0; t < S; ) { const dt = yield; t += dt; const k = Math.min(1, t / S), e = k * k * (3 - 2 * k), z = z0 + (z1 - z0) * e, a = clamp01((k - 0.55) / 0.45), y = Math.PI + (Math.PI / 2) * a * a * (3 - 2 * a); D.vz = (z - D.z) / dt; D.w = (y - D.yaw) / dt; D.z = z; D.yaw = y; } D.vz = D.w = 0; D.still(20); this.end(hum); rig.share.target = 0; ctx.cameraRig.shake(0.2, { pos: b.center, radius: 40 });
    yield T * 0.08; this.press(1); g.dieT = 0.6; yield 0.2; b.sound('trustee_stamp', { node: rig.loc.die, volume: 1 });
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase) { for (const q of this.parts) if (q.phase < phase) this.lose(q, true); if (phase > 1) this.drive.put(0, 0, Math.PI / 2); this.rig.update(1 / 60); this._follow(); }
  /** Again after the player has died: what was broken stays broken, and the rest keeps its damage: nobody has to do anything twice. */
  _resume(phase) { const k = this.kept; this.kept = null; if (k) this.parts.forEach((q, i) => { if (q.phase !== phase || !q.alive) return; if (q.phase === 3) q.hp = q.max * clamp(k[i], 1 / 3, 1); else if (k[i] <= 0) this.lose(q, true); else q.hp = q.max * k[i]; }); }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = this.calm = 0; this.ctx.events.emit('trustee:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */ gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under 0.9 s. */ windup(s) { return Math.max(0.9, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('trustee:attack', { ...extra, name, stage, time, pos: (pos ?? this.eyes).clone() }); }
  tellPart(name, pos) { this.ctx.events.emit('trustee:part', { name, pos: pos.clone() }); }
  stagger(on, time = 0) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('trustee:stagger', { on, time }); }

  // ── the pond, the hoppers
  /** Every hole in the pond shut again. */ freeze() { this.works.sheets?.set?.(ROOM, SHEET, 'ice', { by: 'trustee' }); }
  /** The pond is one block down to the bed, or a sheet like any other. */ custody(on) { const S = this.works.sheets; if (!S || on === !!this.block) return; if (on) { const s = this.arena.sheet; if (s && (s.state !== 'ice' || s.holes.length)) S.set(ROOM, SHEET, 'ice', { by: 'trustee' }); } this.block = on; this.cut = true; S.hold(ROOM, SHEET, on, { block: on }); }
  /** And at the end it is water. */ release(seconds) { const S = this.works.sheets; if (!S) return; this.let = true; this.block = false; S.hold(ROOM, SHEET, false); S.set(ROOM, SHEET, 'water', { seconds, by: 'trustee' }); S.hold(ROOM, SHEET, true); }
  /** The hoppers go round overhead. */ chain(on) { this.moving = on; for (const h of this.arena.G.def.hoppers) this.works.hoppers?.move?.(ROOM, h.id, on); }
  _lock(id, on) { const G = this.arena.G, h = G.def.hoppers.find((q) => q.id === id); this.works.hoppers?.lock?.(ROOM, id, on); const pos = this.works.hoppers?.get?.(ROOM, id)?.pos?.clone?.() ?? G.markerWorld(h.panels[0]); this.ctx.events.emit('trustee:lock', { hopper: id, panel: h.panels[0], on, pos }); }
  /** The hopper that was used last does not answer any more; the one before it does again. */ lockOne() { const all = this.arena.G.def.hoppers.map((h) => h.id), n = this.pinged && this.pinged !== this.locked ? this.pinged : all[(all.indexOf(this.locked) + 1) % all.length]; this.unlock(); this.locked = n; this._lock(n, true); }
  unlock() { if (!this.locked) return; const n = this.locked; this.locked = null; this._lock(n, false); }
  /** Salt has come down. On its back it takes the rime off a coil. */
  _salt({ platform, fall }) { if (platform !== ROOM || !this.active || this.dying || this.phase !== 2 || !fall) return; let best = null, bd = fall[2]; for (const q of this.left(2)) { const [, , lz] = jointAt(q.name), [x, z] = this.drive.spot(0, lz), d = Math.hypot(x - fall[0], z - fall[1]); if (d < bd) { bd = d; best = q; } } if (!best) return; const at = this.rig.at(best.name).clone(); this.fx('coil_strip', { pos: at, scale: 1, platform: this.arena.G }); this.sound('trustee_coil_strip', { pos: at, volume: 1 }); this.setOpen(best, true, P2.COLD.bare / Math.sqrt(this.ctx.difficulty.tempo), { cause: 'salt' }); }
  /** Which side of it the player gets to see: the one they are on if a box is left there, else the other. 0: neither. */
  flank() { const l = this.arena.player(), [u] = this.drive.from(l.x, l.z), side = u < 0 ? -1 : 1, of = (s) => this.left(1).some((q) => Math.sign(jointAt(q.name)[0]) === s); return of(side) ? side : of(-side) ? -side : 0; }
  /** Slew round, as a thing on ice will, until that side is to the player. */
  *slew(side, most = 1.1) { const l = this.arena.player(), D = this.drive; D.turn = Math.atan2(-(l.x - D.x), -(l.z - D.z)) + side * 1.25; for (let t = 0; t < most && Math.abs(Math.atan2(Math.sin(D.turn - D.yaw), Math.cos(D.turn - D.yaw))) > 0.35; ) t += yield; D.turn = null; }
  /** The runners of one side come up off the ice. */ hang(side, seconds) { if (this.phase !== 1 || !side) return; this.rig.lean(side); for (const q of this.left(1)) if (Math.sign(jointAt(q.name)[0]) === side) this.setOpen(q, true, seconds / Math.sqrt(this.ctx.difficulty.tempo), { cause: 'bank' }); }
  /** Would a cold snap have the player now? Something solid between them and its middle is all it takes. */
  sees(l = this.arena.player()) { const h = this.arena.P.body.height; return this.arena.sees(l.x, l.y + Math.min(1, h * 0.56), l.z, this.drive.x, ICE_Y + K.SNAP.y, this.drive.z, (c) => !c || this.body.includes(c)); }
  /** The press comes down. */ press(k = 0.6) { this.stamping = 0.16; this.rig.screw.target = 0.42 * k; this.glow.die = 1.6; this.flare = Math.max(this.flare, 0.8); }
  /** A seal stays where it came down. */ mark(x, y, z) { let s = this.seals.find((q) => !q.on); if (!s) s = this.seals.reduce((a, q) => (q.t < a.t ? q : a)); Object.assign(s, { on: true, x, y, z, lit: 1, t: this.script.now }); this.rig.seal(this.seals.indexOf(s) + 1, true, x, y + 0.02, z, Math.atan2(x - this.drive.x, z - this.drive.z)); }
  /** Turn its flank with the plate on it to the player, not quite broadside. */ show() { const l = this.arena.player(), a = Math.atan2(-(l.x - this.drive.x), -(l.z - this.drive.z)), D = this.drive, off = Math.atan2(Math.sin(a - D.yaw), Math.cos(a - D.yaw)); D.still(30); D.turn = a - (off < 0 ? -1 : 1) * 1.15; }
  /** Ice over a piece of the bank. */ glazed(x, z, hx, hz, seconds) { const c = this.skin; c.center.set(x, BANK - 0.09, z); c.half.set(hx, 0.1, hz); c.refresh(); c.enabled = true; this.glazeLeft = seconds; if (this.sheen) { this.sheen.visible = true; this.sheen.position.set(x, BANK + 0.016, z); this.sheen.scale.set(hx * 2, 1, hz * 2); } }
  _skin() { if (this.ctx.headless) return; const m = (this.sheen = new Mesh(new PlaneGeometry(1, 1, 6, 6).rotateX(-Math.PI / 2), this.ctx.render?.ice?.material?.({ glaze: true }))); m.name = 'trustee_glaze'; m.receiveShadow = true; m.visible = false; this.arena.G.object3D.add(m); }
  island(on) { if (this.isle.enabled === on && !on) return; this.isle.enabled = on; if (on) { const D = this.drive; this.isle.center.set(D.x, ICE_Y + TOP - SUNK - 1.5, D.z); this.isle.quat.setFromAxisAngle(UP, D.yaw); this.isle.rotated = true; this.isle.refresh(); this._solid(false); this._shove(4.8, 1.3, ICE_Y + TOP - SUNK); } }

  // ── what one bumps into
  _solid(on) { for (const c of this.body ?? []) c.enabled = on; if (on) this._follow(); }
  _follow() { const D = this.drive, y = ICE_Y - this.rig.sink; for (const [c, lz, h] of [[this.body[0], 0, TOP], [this.body[1], -5, 5.2]]) { const [x, z] = D.spot(0, lz); c.center.set(x, y + h / 2, z); c.quat.setFromAxisAngle(UP, D.yaw); c.refresh(); } }
  /** It moves faster than anybody can be pushed: whoever is where it is now stands beside it instead, on the side where there is room. */
  _shove(L = HULL[0] + 0.1, W = 2.12, top = null) {
    const { arena: A, drive: D } = this, p = A.P, b = p.body; if (!p.alive || p.mounted) return; const l = A.player(), r = b.radius + 0.04, [u, f] = D.from(l.x, l.z), y1 = top ?? ICE_Y + TOP - this.rig.sink; if (Math.abs(u) > W + r || Math.abs(f) > L + r || l.y > y1 - 0.05 || l.y + b.height < ICE_Y - this.rig.sink) return;
    const s = u < 0 ? -1 : 1, e = f < 0 ? -1 : 1, near = W + r - Math.abs(u) < L + r - Math.abs(f), W1 = W + r + 0.02, L1 = L + r + 0.02, to = near ? [[s * W1, f], [e < 0 ? u : u, e * L1], [-s * W1, f], [u, -e * L1]] : [[u, e * L1], [s * W1, f], [-s * W1, f], [u, -e * L1]];
    for (const [a, c] of to) for (const up of [0.01, BANK - ICE_Y + 0.03]) { const [x, z] = D.spot(a, -c); if (!A.onPond(x, z, 8)) continue; A.world(x, Math.max(l.y, Math.min(l.y, ICE_Y)) + up, z, _w); if (this.ctx.physics.overlapsCapsule(_w, b.radius, b.height, 0.05)) continue; b.pos.copy(_w); return; }
  }

  // ── things that can be shot
  part(name) { return this.parts.find((q) => q.name === name); } left(phase) { return this.parts.filter((q) => q.phase === phase && q.alive); }
  /** Lay a part open, for so many seconds (0: until it is told otherwise), or shut it. */
  setOpen(q, on, seconds = 0, extra = null) { if (on && (!q.alive || this.dying)) return; if (on) q.left = Math.max(q.open ? q.left : 0, seconds || Infinity); else q.left = 0; if (q.phase === 2) this.rig.coat[COILS.indexOf(q.name)] = on ? 0 : q.alive ? 1 : 0; if (q.phase === 1) this.rig.lid[RUNNERS.indexOf(q.name)].target = on ? 1 : 0; if (q.open === on) return; q.open = on; this.ctx.events.emit('trustee:open', { ...extra, name: q.name, on, time: on ? seconds : 0, pos: this.rig.at(q.name).clone() }); }
  _targets() {
    const G = this.arena.G, n = (k) => this.rig.get(k), core = { surface: 'robot', mult: 1 }, mk = (name, phase, base, radius, node, boxes) => { const q = { id: `trustee_${name}`, name, phase, base, max: base, hp: base, alive: true, open: false, left: 0, node, boss: 'trustee', type: 'trustee', team: 'enemy', root: node, platform: G, radius, blastRadius: 1, hitboxes: boxes, aimPoint: (o) => this.rig.at(name, o), onDamage: (d) => this._hit(q, d) }; this.parts.push(q); };
    for (const k of RUNNERS) mk(k, 1, HP.box, 1, n(k), [{ node: n(k), type: 'sphere', c: [Math.sign(jointAt(k)[0]) * 0.12, 0.02, 0], r: 0.56, zone: 'part', ...core }]); for (const k of COILS) mk(k, 2, HP.coil, 1.6, n(k), [{ node: n(k), type: 'box', c: [0, 0.05, 0], s: [1.9, 1.3, 2.1], zone: 'part', ...core }]); const d = this.rig.loc.drum_c; mk('drum', 3, HP.drum, 1.6, d, [{ node: d, type: 'sphere', c: [0, 0, 0], r: 0.95, zone: 'core', ...core }]);
    /** The plate of the defrost valve, one on either flank. */ this.valves = ['defrost', 'defrost_2'].map((k) => { const o = this.rig.loc[k]; return { id: `trustee_${k}`, name: k, type: 'trustee', team: 'neutral', alive: false, root: o, platform: G, radius: 0.6, hitboxes: [{ node: o, type: 'sphere', c: [0, 0, 0], r: 0.38, zone: 'plate', mult: 1, surface: 'metal' }], onDamage: (i) => { if (i.team === 'player') this.defrost(k); return this._spark(); } }; });
  }
  _arm() { for (const q of this.parts) if (q.alive) this.ctx.combat.register(q); for (const t of this.valves) { t.alive = true; this.ctx.combat.register(t); } }
  _disarm() { for (const t of [...this.parts, ...this.valves]) { t.alive = false; this.ctx.combat.unregister(t); } }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _hit(q, d) {
    if (!q.open || q.phase !== this.phase || !this.active || this.dying || d.team !== 'player' || d.weapon === 'salt') return this._spark(); const floor = q.phase === 3 ? (q.max * this.floorLeft) / 3 : 0, dealt = Math.min(d.amount, q.hp - floor); if (dealt <= 0) return this._spark(); q.hp -= dealt; this._flash(q); this._hurt(q.name, dealt, d.point);
    if (q.hp <= floor + 0.01) { q.hp = floor; if (q.phase === 3) { this.pierced = true; if (floor <= 0) q.alive = false; } else this.lose(q); } return { dealt, killed: !q.alive };
  }
  _flash(q) { const g = this.glow; if (q.phase === 1) g.box[RUNNERS.indexOf(q.name)] = 1.8; else if (q.phase === 2) g.coil[COILS.indexOf(q.name)] = 1.8; else g.drum = Math.max(g.drum, 2); }
  _hurt(zone, amount, point) { this.calm = 0; const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('trustee:hurt', { zone, amount, point: (point ?? this.eyes).clone() }); }
  /** The plate of its own defrost valve. Does nothing while it is dead, or while it is staggered anyway. */ defrost(k = 'defrost') { if (this.phase !== 3 || this.plate !== 'ready' || this.staggered || this.dying) return; this.plate = 'dead'; this.calm = 0; const pos = this.rig.at(k).clone(); this.ctx.events.emit('trustee:defrost', { pos }); this.sound('trustee_defrost', { pos, volume: 1 }); this.shock = true; }
  /** A box or a coil is gone. quiet: it has been gone for a while. */
  lose(q, quiet = false) {
    if (!q.alive) return; const { rig } = this, p = rig.at(q.name).clone(); if (!quiet) this.setOpen(q, false); q.alive = q.open = false; q.hp = q.left = 0; this.lost++; rig.lose(q.name); if (quiet) return;
    this.fx(q.phase === 1 ? 'box_burst' : 'coil_burst', { pos: p, scale: 1, platform: this.arena.G, normal: UP.clone() }); this.boom(p, 'medium', 4); this.fx('spark_shower', { pos: p, scale: 1.6 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.jolt.kick(-5); this.tellPart(q.name, p); this.supply(true); this.temper = 0;
  }

  // ── the rest of the pond
  /** Robots of its own, near the player but not on top of them, and never on a hole. Falls back on the older types while the new ones do not exist. */
  call(type, { marker = null, intro } = {}) {
    const { G } = this.arena, A = this.arena, l = A.player(), go = (t, o) => { const warn = console.warn; try { console.warn = () => {}; return this.ctx.enemies.spawn(t, { platform: ROOM, tag: 'trustee', ...o }) ?? null; } catch { return null; } finally { console.warn = warn; } };
    const find = (re) => { let best = null, score = -1e9; for (const m of G.markers.values()) { if (!re.test(m.name) || A.hole(m.pos.x, m.pos.z)) continue; const d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z), e = Math.hypot(m.pos.x - this.drive.x, m.pos.z - this.drive.z), s = -Math.abs(d - 16) + this.ctx.rng.next() * 8 - (d < 6 ? 20 : 0) - (e < 8 ? 20 : 0); if (s > score) { score = s; best = m.name; } } return best; };
    const [re, how] = FROM[type] ?? [/^pond_\d+$/, null]; let e = go(type, { marker: marker ?? find(re), ...((intro ?? how) ? { intro: intro ?? how } : {}) }); if (!e && FALLBACK[type]) { const [t, r, i] = FALLBACK[type]; e = go(t, { marker: find(r), ...(i ? { intro: i } : {}) }); } if (e) { e.sentAs = type; this.tell('crew', 'start', 0, e.root ? e.root.getWorldPosition(_w) : null, { type: e.type }); } return e;
  }
  count(type) { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e.tag === 'trustee' && (!type || e.type === type || e.sentAs === type)) n++; return n; }
  /** Anything of the enemy's that is in the way. test gets a place in the pond, about the middle of the robot. */
  crush(test, amount, weapon) { const { G } = this.arena, now = this.script.now; for (const t of [...this.ctx.combat.targets]) { if (!t.alive || t.team !== 'enemy' || t.boss || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); G.toLocal(_p.copy(_w), _p); if (!test(_p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: UP.clone(), dir: DROP.clone(), zone: 'body', weapon, team: 'neutral', source: 'trustee', type: 'melee', impulse: 14 }); } }
  /** Ammunition and a repair kit, near the player, on something that will not melt under them. */
  supply(reward = false) {
    const { arena: A } = this, P = this.ctx.weapons.pickups; if (!P?.spawn) return; const hurt = this.ctx.player.health < 70, l = A.player().clone(); let at = null; for (const [i, j] of [[0, -2.4], [0, 2.4], [2.4, 0], [-2.4, 0], [0, 0], [0, 5], [0, -5], [5, 0], [-5, 0]]) if (A.clearAt(l.x + i, l.z + j, 0.6)) { at = [l.x + i, l.z + j]; break; } at ??= [clamp(l.x, -26, 26), (l.z < 0 ? -1 : 1) * (POND[1] + 2)];
    const y = A.ground(at[0], at[1]) + 1.2, drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(at[0] + i * 0.9, y, at[1]) }); drop('ammo', 0); if (reward && hurt) drop('health', 1);
  }

  // ── effects and sound. The audio module answers trustee:* events by itself; sounds are played here only where no event says enough, and the loops.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */ loop(name, o) { const h = this.ctx.fx.spawn(name, o); if (h) this.fxs.add(h); return h; }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */ boom(pos, kind = 'medium', radius = 5) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'trustee', normal: UP.clone() }); }

  // ── every tick
  update(dt) {
    const { rig, glow: G } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } this.script.update(dt); if (this.active && !this.dying && !this.idle) this._mood(dt); this.drive.tick(dt); if (this.body[0].enabled) { this._follow(); this._shove(); } this.walls.tick(dt); this._parts(dt); this._floor(dt); this._look(dt); if (this.stamping > 0 && (this.stamping -= dt) <= 0) rig.screw.target = 0; this._seen(); rig.update(dt); this._where(); this.flare = damp(this.flare, 0, 4, dt);
    G.lens = damp(G.lens, G.lensT * (this.staggered && !this.dying ? 0.45 : 1) + this.flare + this.chill * 1.6, 6, dt); G.small = damp(G.small, G.smallT, 3, dt); G.die = damp(G.die, G.dieT, 4, dt); G.drum = damp(G.drum, this.part('drum').open ? 1.05 : G.drumT, 5, dt); G.plate = damp(G.plate, this.plate === 'ready' && this.phase === 3 ? 1 : 0, 6, dt); this._materials(); if (this.awake && !this.dead && !this.dying) this.voice ??= this.hum('trustee_loop', { node: rig.loc.center, volume: 0.6 });
  }
  /** Under a roof in the sections before nobody needs it drawn. */ _seen() { const p = this.ctx.player?.body.platform?.id; this.rig.show(this.awake || this.ctx.game.cinematic || !(p === 'tankroom' || p === 'coldstore' || p === 'mole')); }
  _where() { this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); }
  /** The press keeps the player in sight; idle, it looks slowly about. */ _look(dt) { const { rig, drive: D } = this; if (this.dead || this.dying) return; if (!this.awake) { rig.head.look = Math.sin(rig.t * 0.3) * 0.7; return; } const l = this.arena.player(); rig.head.look = Math.atan2(-(l.x - D.x), -(l.z - D.z)) - D.yaw; void dt; }
  _parts(dt) {
    const g = this.glow; for (const q of this.parts) { if (q.open && q.left !== Infinity && (q.left -= dt) <= 0) this.setOpen(q, false); if (q.phase === 1) { const i = RUNNERS.indexOf(q.name); g.box[i] = damp(g.box[i], !q.alive ? 0 : q.open ? 0.95 : 0.03, 7, dt); } else if (q.phase === 2) { const i = COILS.indexOf(q.name); g.coil[i] = damp(g.coil[i], !q.alive ? 0 : q.open ? 0.95 : this.phase === 2 ? 0.12 : 0.03, 7, dt); } }
  }
  /** The glaze on the bank, and the seals: what lay on ice that has gone is gone. */
  _floor(dt) { if (this.glazeLeft > 0 && (this.glazeLeft -= dt) <= 0) { this.skin.enabled = false; if (this.sheen) this.sheen.visible = false; } this.seals.forEach((s, i) => { if (s.on && s.y < BANK - 0.2 && this.arena.hole(s.x, s.z)) { s.on = false; s.lit = 0; this.rig.seal(i + 1, false); } }); }
  /** Left alone it gets impatient: shorter pauses, more seals, more robots. And it never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 36 && this.temper < 3) { this.calm = 0; this.temper++; this.rig.jolt.kick(-4); this.tell('rage', 'start', 0); if (this.count() < 2 + this.temper) this.call('packer'); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _materials() { const g = this.glow, L = lamps; if (!g.box) return; L.uClock.value = this.rig.t; L.uLens.value = g.lens; L.uDie.value = g.die; L.uBox.value.fromArray(g.box); L.uCoil.value.fromArray(g.coil); L.uDrum.value = g.drum; L.uPlate.value = g.plate; L.uSmall.value = g.small; const S = this.seals.map((s) => (s.lit ? 0.8 + 0.2 * Math.sin(this.rig.t * 3 + s.t) : 0)); L.uSealA.value.fromArray(S, 0); L.uSealB.value.fromArray(S, 4); }

  // ── for tests and tuning
  /** Run one attack on its own: 'charge', 'seal', 'wall', 'glaze', 'snap', 'ring', 'floe', 'swing', 'open' (the drum), 'jam' (a runner through), 'crew' ({type}). Start with sandbox(phase). */
  attack(name, o = {}) { const f = name === 'open' ? P3.open(this, o) : name === 'jam' ? P1.jam(this, { q: this.left(1)[0], p: this.drive.spot(...[0, 2].map((i) => jointAt('runner_1')[i])) }) : name === 'crew' ? (function* (b) { b.call(o.type ?? 'packer', o); yield 0.1; })(this) : K[name]?.(this, o); return f ? this.script.run(f) : null; }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 1) { this._clear(); this.awake = this.active = true; this._solid(true); this._arm(); this._setup(phase); this.phase = phase; this.idle = true; this._wake(); this.glow.lens = this.glow.small = 1; if (phase === 2) { this.custody(true); this.rig.header.reset(1); } if (phase === 3) this.plate = 'ready'; for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._where(); return this; }
}
export { COILS, RIG, RUNNERS };
export function create(ctx) { ctx.assets.loadModel('trustee/trustee'); return new Trustee(ctx); }
