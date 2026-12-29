// The Paymaster: Head Office's strongroom on four legs, the last boss of the game. It walks after the player on its own graph over the company square, and is fought on foot with the guns and with the buckets of the ropeway.
// This module runs the whole fight and announces it with events. It crouches dark in front of the pay hall whenever the town is on stage; enter() wakes it; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js. Where it may go: walk.js. Attacks: attacks.js, phase1.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/paymaster.md.
import { Group, Vector3 } from 'three';
import { approach, clamp, clamp01, damp, wrapPi } from '../core/math.js';
import { Script } from '../boss/script.js';
import { Arena, FLOOR, INK, ROOF } from './arena.js';
import { Scrap, Scrip, Tub } from './hazards.js';
import { lamps } from './materials.js';
import { LEGS, RIG, RIVETS, Rig, SEALS } from './rig.js';
import { Walker } from './walk.js';
import * as ATT from './attacks.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { DOWN, death, wrecked } from './finale.js';

/** Hit points on normal: one rivet (four hold a seal), one knee, the whole drum. */ export const HP = { rivet: 170, knee: 620, core: 1800 };
const LINE = { 1: 'Pay day', 2: 'Deductions', 3: 'Final notice' }, BRIEF = { spark_shower: 0.45, steam_jet: 0.8, smoke_column: 4 }, HOME = 'e2', /** How low it crouches while it waits. */ SQUAT = -2.3, FALLBACK = { bailiff: 'bulwark', lineman: 'drudge' };
const _v = new Vector3(), _w = new Vector3(), _s = new Vector3(), _f = new Vector3();

export class Paymaster {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.rig = new Rig(ctx); this.walker = new Walker(this.arena.G); this.script = new Script('paymaster'); this.fxs = new Set(); this.sounds = new Set(); this.tub = new Tub(this); this.scrip = new Scrip(this);
    /** It plays paymaster_step, _climb, _fall and _door_off itself, on the frame they happen. */ this.ownSounds = true;
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; /** false, or why: 'salt', 'pillar', 'dry', 'seals', 'fall', 'dying'. */ this.staggered = false;
    /** Names for the HUD: everything there is, and what to shoot now. */ this.parts = [...SEALS.map((s) => `seal_${s}`), ...LEGS.map((k) => `knee_${k}`), 'core']; this.targetParts = [];
    /** Highest phase reached in this session; survives reset(). */ this.reached = 1; /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.pos = new Vector3(); this.glow = {};
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('boss/paymaster')); rig.onStep = (f, w) => this._footfall(f, w); this.wreckage = new Group(); this.wreckage.name = 'paymaster_wreckage'; ctx.scene.add(this.wreckage); this.scrap = new Scrap(this, this.wreckage); this.tub.init(); this.scrip.init();
    /** Solid only while it crouches and once it is a wreck: nobody walks through a strongroom that stands still. */ this.hull = G.addCollider({ name: 'paymaster_hull', kind: 'machinery', surface: 'armor', c: [0, FLOOR + 2, -26], s: [4.5, 4, 4.5], tags: ['dynamic'], enabled: false });
    const on = (n, f) => ctx.events.on(n, f); on('bucket:release', (e) => { if (e.by && e.by !== 'player') this.mine.add(e.bucket); else this.mine.delete(e.bucket); }); on('bucket:land', (e) => this._landed(e)); on('player:death', () => { if (!this.active || this.dying) return; if (this.phase === 2) this.kept = this.knees; else if (this.phase === 3) this.keptCore = Math.ceil(this.coreLeft * 3 - 1e-6) / 3; }); on('run:start', () => { this.kept = null; this.keptCore = 1; }); on('convoy:train', () => this._stage()); this._targets(); this.reset(); this._stage();
  }
  /** Is the town on stage? */ get here() { return this.ctx.convoy.train === 4; }
  /** Is there somebody to fight? */ get alive() { return this.ctx.player.alive; }
  _stage() { this.rig.show(this.here); this.wreckage.visible = this.here; this._solid(); if (this.here && this.active === false && !this.dead) { this.rig.update(1 / 60); this._where(); } }

  // ── module interface
  get yaw() { return this.rig.yaw; } get tier() { return this.rig.pos.y > (FLOOR + ROOF) / 2 ? 'roof' : 'floor'; }
  /** Crouch dark in front of the pay hall, where anybody would take it for part of the building. */
  park() { this._clear(); this.rig.update(1 / 60); this._where(); }
  /** The lamps light one after another, it gets up off its belly, finds the player, and sounds its horn. Returns the seconds this takes; then it waits, watching, until start(). */
  enter({ seconds = 5, horn = seconds * 0.72 } = {}) { this.park(); this.awake = true; this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) { const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) { this.script.stop(); this.face = null; } else this._clear(); this.awake = this.active = true; this.reached = Math.max(this.reached, phase); this._arm(); if (!seen) { this._setup(phase); this._resume(phase); } this._wake(!seen); this._solid(); this.ctx.events.emit('paymaster:start', {}); this.script.run(this._fight(phase)); }
  /** The wreck, at once: for starting the game behind the fight. */
  wreck() { this._clear(); this._setup(3); this.awake = true; this.coreLeft = 0; this.dead = true; wrecked(this); this.targetParts = []; for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._where(); this._solid(); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. */
  get health() { if (this.dead || !this.seals) return this.dead ? 0 : 1; const mean = (l) => l.reduce((s, x) => s + clamp01(x), 0) / l.length; return clamp01((mean(SEALS.flatMap((s) => this.seals[s].riv.map((h) => h / this.seals[s].max))) + mean(LEGS.map((k) => this.knees[k].hp / this.knees[k].max)) + this.coreLeft) / 3); }

  _wake(now) { const G = this.glow; G.onT = G.lampT = 1; if (now) G.on = 1; this.rig.lift.target = this.stoop; }
  _clear() {
    this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); for (const s of this.sounds) s.stop?.(0.1); this.sounds.clear(); this.scrap?.clear(); if (this.hull) { this.scrip.clear(); this.tub.free(); } this.rig.reset(); this.walker.reset(HOME);
    this.active = this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; this.targetParts = []; const hp = this.ctx.difficulty.health; this.seals = Object.fromEntries(SEALS.map((s) => [s, { alive: true, max: HP.rivet * hp, riv: RIVETS.map(() => HP.rivet * hp) }])); this.knees = Object.fromEntries(LEGS.map((k) => [k, { hp: HP.knee * hp, max: HP.knee * hp, alive: true, open: 0, free: false }]));
    this.coreLeft = 1; this.floor = 2; this.open = this.pierced = this.shock = this.idle = this.stand = this.own = this.busy = this.manual = this.climbing = this.ajar = false; this.busyLegs = false; this.ajarLeft = 0; this.stoop = 0; this.face = null; this.turn = null; this.hurtAt = -9; this.temper = 0; this.calm = 0; this.supplyT = 6; this.lastGun = 0; this.expelT = this.trampleT = 0; /** Script time until which it keeps from under the cables. */ this.wary = 0; this.bumps = new WeakMap(); /** Buckets it has emptied itself: their salt does not hurt it. */ this.mine = new WeakSet(); this.voice = null;
    const p = this.walker.pos; this.rig.place(p.x, p.y, p.z, Math.PI); this.rig.lift.reset(SQUAT); Object.assign(this.glow, { on: 0, onT: 0, dead: 0, lamp: 0, lampT: 0, chase: 0, drum: 0.05, drumT: 0.05, gun: 0, gunT: 0, knee: { fl: 0, fr: 0, hl: 0, hr: 0 } });
    if (this.targets) for (const t of Object.values(this.targets)) { this.ctx.combat.unregister(t); t.alive = false; } if (this.unhook) this.unhook(); this.unhook = null; if (this.hull) this._solid(); this._materials();
  }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() { this.dying = true; this.targetParts = []; for (const t of Object.values(this.targets)) t.alive = false; this.arena.clear(); this.ctx.enemies.killAll?.('paymaster'); this.ctx.events.emit('paymaster:dying', { pos: this.center.clone() }); yield* death(this); this.active = this.dying = false; this.dead = true; for (const t of Object.values(this.targets)) this.ctx.combat.unregister(t); for (const s of this.sounds) s.stop?.(1.5); this.sounds.clear(); this.voice = null; this._solid(); this.ctx.events.emit('paymaster:dead', {}); }
  *_enter(T, horn) {
    const { rig, ctx, glow } = this, b = this; this.script.run((function* () { yield Math.max(0.05, horn); b.sound('paymaster_horn', { node: rig.loc.horn, volume: 1 }); glow.lamp = 2.6; rig.pitch.kick(0.9); ctx.cameraRig.shake(0.25); b.fx('steam_burst', { pos: rig.at('top', _v), scale: 1.6 }); })());
    yield T * 0.06; glow.onT = 1; glow.lampT = 1; yield T * 0.3; rig.wheelV = 3; b.sound('paymaster_servo', { node: rig.loc.center, volume: 1 }); const { lift } = rig; lift.k = 16; lift.c = 6.5; lift.target = 0.12; this.solidUntil = -1; this._solid(); b.fx('dust_land', { pos: b.pos, scale: 4 }); yield T * 0.34; rig.wheelV = 0; lift.k = 60; lift.c = 11; lift.target = 0; this.face = () => this._toPlayer(); for (;;) yield 1;
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase) {
    const { rig, walker: W } = this; if (phase >= 2) for (const s of SEALS) this._loseSeal(s, true); if (phase === 2) W.reset('d1'); if (phase >= 3) { for (const k of LEGS) this._loseKnee(k, true); this._lineGone(); W.reset('d3'); }
    const l = this.arena.player(); rig.place(W.pos.x, W.pos.y, W.pos.z, Math.atan2(-(l.x - W.pos.x), -(l.z - W.pos.z))); rig.lift.reset(0); if (phase === 3) this.lame(true); rig.update(1 / 60); this._where();
  }
  /** Line e has been down for a while: its buckets are not left to fall on somebody who has only just come back. */
  _lineGone() { const R = this.ctx.convoyArt?.ropeway; if (!R) return; if (R.take) for (const q of [...R.buckets]) if (q.platform === 'square' && q.line?.id === 'e') R.take(q); R.cut?.('square', 'e', 3, true); }
  /** The same phase again after the player has died in it. Phase 2: knees that were broken stay broken, the others keep half of the damage. Phase 3: thirds of the drum that are gone stay gone. */
  _resume(phase) { if (phase === 3) this.coreLeft = Math.max(1 / 3, this.keptCore ?? 1); this.keptCore = 1; const k = this.kept; this.kept = null; if (phase !== 2 || !k) return; for (const f of LEGS) if (!k[f].alive) this._loseKnee(f, true); else this.knees[f].hp = (this.knees[f].max * (1 + clamp01(k[f].hp / k[f].max))) / 2; }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = 0; this.calm = 0; this.ctx.events.emit('paymaster:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */ gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under 0.9 s. */ windup(s) { return Math.max(0.9, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  pace(v, acc = 4, brake = 6) { Object.assign(this.walker, { max: v, acc, brake }); }
  /** Phase 3: the legs hardly carry it. */
  lame(quiet = false) { this.rig.lame = true; this.stoop = -0.5; this.pace(1.7, 2.2, 5); if (quiet) this.rig.lift.reset(this.stoop); else this.rig.lift.target = this.stoop; }
  /** After a climb or a leap: the legs are its own again. */ landed() { const { rig } = this; rig.auto = true; this.manual = this.climbing = this.busyLegs = false; this.stand = this.own = false; this.face = this.turn = null; for (const f of rig.feet) { f.own = false; f.hand = null; f.swing = false; f.p.y = this.walker.pos.y; } rig.pitch.target = rig.roll.target = 0; rig.lift.target = this.stoop; }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('paymaster:attack', { ...extra, name, stage, time, pos: (pos ?? this.center).clone() }); }
  part(name, pos) { this.ctx.events.emit('paymaster:part', { name, pos: pos.clone() }); }
  stagger(on, reason = '') { const next = on ? reason || 'hit' : false; if (next === this.staggered) return; const change = !!next !== !!this.staggered; this.staggered = next; if (change || on) this.ctx.events.emit('paymaster:stagger', { on, reason }); }

  // ── where it is and what it sees
  _toPlayer() { const l = this.arena.player(); return Math.atan2(-(l.x - this.rig.pos.x), -(l.z - this.rig.pos.z)); }
  yawOff(yaw) { return wrapPi(yaw - this.rig.yaw); }
  /** Can either gun see the player? */ sees() { return this.arena.sees(this.rig.at('muzzle_l', _f)) || this.arena.sees(this.rig.at('muzzle_r', _f)); }
  /** Index into 'lr' of the gun with the better view; they take turns. */ gunSide() { this.lastGun ^= 1; const k = 'lr'[this.lastGun]; if (!this.arena.sees(this.rig.at(`muzzle_${k}`, _f))) this.lastGun ^= 1; return this.lastGun; }
  /** The line whose cable is nearest to the player, if it still runs. */ nearLine() { const L = this.ctx.convoyArt?.ropeway?.lines?.filter?.((l) => l.platform === 'square' && l.state === 'running') ?? [], p = this.arena.player(); let best = null, bd = Infinity; for (const l of L) for (const q of l.pts) { const d = Math.hypot(q[0] - p.x, q[2] - p.z); if (d < bd) { bd = d; best = l.id; } } return best; }
  /** Metres between a place on the ground (section) and the footprint of the machine. */ edge(x, z) { const c = Math.cos(this.rig.yaw), s = Math.sin(this.rig.yaw), dx = x - this.rig.pos.x, dz = z - this.rig.pos.z, a = Math.abs(dx * c - dz * s) - 2.6, d = Math.abs(dx * s + dz * c) - 2.5; return Math.hypot(Math.max(a, 0), Math.max(d, 0)); }

  // ── salt
  /** Does a load that comes down at x, z reach it? On a roof the line runs beside it, at the height of its knees. */
  _under(x, z) { return this.edge(x, z) < (this.tier === 'roof' ? 2.1 : 1.1); }
  _catch({ to, bucket, platform }) { if (!this.active || this.dying || platform !== 'square' || (bucket && this.mine.has(bucket))) return false; const l = this.arena.G.toLocal(to, _s); return this._under(l.x, l.z) && l.y < this.rig.pos.y + (this.tier === 'roof' && Math.abs(l.x) < 15.2 ? 2.8 : 6.2 + this.rig.lift.x); }
  _landed(e) { if (!this.active || this.dying || (e.platform?.id ?? e.platform) !== 'square' || (e.by && e.by !== 'player' && e.by !== 'script') || (e.bucket && this.mine.has(e.bucket))) return; const l = this.arena.G.toLocal(e.pos, _s); if (e.caught || this._under(l.x, l.z)) this.salted(e.pos); }
  /** Two tonnes of salt have come down on it. */
  salted(pos) {
    if (!this.active || this.dying) return false; const p = this.rig.at('top', _v).clone(); this.calm = 0; this.fx('salt_puff', { pos: p, scale: 3 }); this.fx('dust_land', { pos: p, scale: 3 }); this.ctx.cameraRig.shake(0.4, { pos: p, radius: 40 });
    if (this.phase === 1) { if (this.staggered === 'salt') return false; const l = this.sealsLeft().map((n) => n.slice(5)); if (!l.length) return false; const s = l.reduce((a, k) => (this._sealSum(k) < this._sealSum(a) ? k : a)); this._hurt(`seal_${s}`, this._sealSum(s), pos); this._loseSeal(s, false, true); this.shock = true; return true; }
    if (this.phase === 2) { const l = LEGS.filter((k) => this.knees[k].alive); if (!l.length) return false; const near = (k) => this.rig.at(`knee_${k}`, _w).distanceTo(pos) + (this.knees[k].free ? 40 : 0), k = l.reduce((a, q) => (near(q) < near(a) ? q : a)), r = this.knees[k]; this.shock = true; const q = this.rig.at(`knee_${k}`).clone(); r.open = 1e9; if (!r.free) { r.free = true; this.ctx.events.emit('paymaster:open', { name: `knee_${k}`, on: true, time: Infinity, pos: q }); } this._kneeHit(k, r.max * 0.5, q); return true; }
    if (this.phase === 3) { if (this.staggered || this.shock) return false; this.shock = true; return true; } return false;
  }

  // ── things that can be shot
  sealsLeft() { return SEALS.filter((s) => this.seals[s].alive).map((s) => `seal_${s}`); } kneesLeft() { return LEGS.filter((k) => this.knees[k].alive).map((k) => `knee_${k}`); } _sealSum(s) { return this.seals[s].riv.reduce((a, h) => a + Math.max(0, h), 0); }
  /** All knees that still have their armour show for a while: it is off balance. */
  openKnees(seconds) { for (const k of LEGS) { const r = this.knees[k]; if (!r.alive || r.free || this.dying) continue; const T = seconds / Math.min(1, this.ctx.difficulty.tempo), was = r.open > 0; r.open = Math.max(r.open, T); if (!was) this.ctx.events.emit('paymaster:open', { name: `knee_${k}`, on: true, time: T, pos: this.rig.at(`knee_${k}`).clone() }); } }
  _targets() {
    const n = (k) => this.rig.get(k), at = (k) => RIG.joints[k].at, box = (node, c, s, o = {}) => { const a = at(node); return { node: n(node), type: 'box', c: [c[0] - a[0], c[1] - a[1], c[2] - a[2]], s, zone: 'armor', mult: 1, surface: 'armor', ...o }; };
    const T = (this.targets = {}), mk = (id, node, radius, hitboxes, onDamage, aim) => (T[id] = { id: `paymaster_${id}`, name: 'Paymaster', type: 'paymaster', boss: true, team: 'enemy', alive: false, root: n(node), platform: this.arena.G, radius, hitboxes, onDamage: (d) => (d.team === 'player' ? onDamage(d) : this._spark()), aimPoint: aim, blastRadius: 1 });
    // The vault is hollow to a bullet only at the door: walls, floor, roof and the frame round the opening.
    const W = [], wall = (c, s, part) => W.push(box('body', c, s, { part })); wall([-2.12, 4.4, 0], [0.26, 3.9, 4.4]); wall([2.12, 4.4, 0], [0.26, 3.9, 4.4]); wall([0, 4.4, 2.1], [4.4, 3.9, 0.26]); wall([0, 6.24, 0], [4.4, 0.24, 4.4]); wall([0, 2.6, 0], [4.4, 0.3, 4.4]); wall([-1.68, 4.4, -2.2], [1.1, 3.9, 0.36]); wall([1.68, 4.4, -2.2], [1.1, 3.9, 0.36]); wall([0, 6, -2.2], [2.4, 0.6, 0.36]); wall([0, 2.95, -2.2], [2.4, 1, 0.36]);
    for (const x of [-2.72, 2.72]) W.push(box(x < 0 ? 'gun_l' : 'gun_r', [x, 5.45, -1.3], [0.6, 0.8, 1.1])); this.doorBox = box('door', [0, 4.6, -2.45], [2.5, 2.5, 0.36], { part: 'door' }); this.gapBoxes = [{ node: n('body'), type: 'sphere', c: [0, 1.4, -1.5], r: 0.95, zone: 'core', mult: 1, surface: 'robot', part: 'gap', enabled: false }];
    const mid = (a, c, t = 0.5) => a.map((v, i) => v + (c[i] - v) * t); for (const k of LEGS) { const h = at(`hip_${k}`), q = at(`knee_${k}`), f = at(`foot_${k}`); W.push(box(`hip_${k}`, mid(h, q, 0.4), [0.5, 1.1, 0.7]), box(`knee_${k}`, mid(q, f, 0.65), [0.46, 1.0, 0.5])); }
    mk('hull', 'body', 7, [...W, this.doorBox, ...this.gapBoxes], (d) => (d.hitbox?.part === 'gap' ? this._gapHit(d) : this._spark()), (o) => o.copy(this.center));
    for (const s of SEALS) mk(`seal_${s}`, `seal_${s}`, 2.4, RIVETS.map((i) => ({ node: n(`riv_${s}${i}`), type: 'sphere', c: [0, 0, 0], r: 0.24, zone: 'core', mult: 1, surface: 'robot', part: i })), (d) => this._rivetHit(s, d), (o) => this._rivetPoint(s, o));
    for (const k of LEGS) { const q = at(`knee_${k}`), z = k[0] === 'f' ? -0.16 : 0.16; mk(`knee_${k}`, `knee_${k}`, 1.2, [box(`knee_${k}`, [q[0], q[1], q[2] + z], [0.78, 0.9, 0.76], { part: 'cap' }), { node: n(`knee_${k}`), type: 'sphere', c: [0, 0, 0], r: 0.52, zone: 'core', mult: 1, surface: 'robot', part: 'joint', enabled: false }], (d) => this._kneeHit(k, d.hitbox?.part === 'joint' || (d.type === 'explosive' && this.knees[k].open > 0) ? d.amount : 0, d.point), (o) => this.rig.at(`knee_${k}`, o)); }
    mk('core', 'drum', 1.7, [{ node: n('body'), type: 'sphere', c: [0, 1.4, -1.15], r: 1.0, zone: 'core', mult: 1, surface: 'robot', enabled: false }], (d) => this._coreHit(d), (o) => this.rig.at('core', o));
  }
  _arm() { const { combat, convoyArt } = this.ctx; for (const [n, t] of Object.entries(this.targets)) { t.alive = n === 'hull' || n === 'core' || (this.seals[n.slice(5)] ?? this.knees[n.slice(5)]).alive; combat.register(t); } this.unhook ??= convoyArt?.ropeway?.onLand?.(() => false, { catches: (e) => this._catch(e) }) ?? null; }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  /** A rivet of this seal that can be seen by the player, else any. */
  _rivetPoint(s, o) { let best = null; const eye = this.ctx.player.eyePos, r = this.seals[s].riv; for (const i of RIVETS) { if (r[i - 1] <= 0) continue; this.rig.at(`riv_${s}${i}`, _w); const d = _w.distanceTo(eye); if (best === null || d < best) { best = d; o.copy(_w); } } if (best === null) this.rig.at(`seal_${s}`, o); return o; }
  _rivetHit(s, d) {
    const q = this.seals[s]; if (!q.alive || this.phase !== 1) return this._spark(); let i = d.hitbox?.part; if (!i) { if (d.type !== 'explosive') return this._spark(); i = RIVETS.filter((k) => q.riv[k - 1] > 0).map((k) => [k, this.rig.at(`riv_${s}${k}`, _w).distanceToSquared(d.origin ?? d.point)]).sort((a, c) => a[1] - c[1])[0]?.[0]; } if (!i || q.riv[i - 1] <= 0) return this._spark();
    q.riv[i - 1] -= d.amount; this._hurt(`seal_${s}`, d.amount, d.point); if (q.riv[i - 1] <= 0) this._popRivet(s, i); return { dealt: d.amount, killed: !q.alive };
  }
  _popRivet(s, i, quiet = false) { const q = this.seals[s], n = this.rig.get(`riv_${s}${i}`), p = this.rig.at(`riv_${s}${i}`).clone(); q.riv[i - 1] = 0; n.scale.setScalar(1e-3); if (this.targets) this.targets[`seal_${s}`].hitboxes[i - 1].enabled = false; if (quiet) return; this.fx('sparks', { pos: p, scale: 2 }); this.part(`rivet_${s}${i}`, p); if (q.riv.every((h) => h <= 0)) this._loseSeal(s); }
  /** Shots through the open door work on the seal that is weakest, one rivet at most for each time it stands open. */
  _gapHit(d) { if (!this.ajar || this.phase !== 1 || this.ajarLeft <= 0) return this._spark(); const s = this.sealsLeft().map((n) => n.slice(5)).sort((a, c) => this._sealSum(a) - this._sealSum(c))[0]; if (!s) return this._spark(); const i = this.seals[s].riv.findIndex((h) => h > 0) + 1, q = this.seals[s], a = Math.min(d.amount * 0.6, this.ajarLeft * q.max * 4); this.ajarLeft -= a / (q.max * 4); q.riv[i - 1] -= a; this._hurt(`seal_${s}`, a, d.point); if (q.riv[i - 1] <= 0) this._popRivet(s, i); return { dealt: a, killed: false }; }
  _kneeHit(k, amount, point) { const r = this.knees[k]; if (!r.alive || this.phase !== 2 || !(r.open > 0) || !amount) return this._spark(); r.hp -= amount; this.glow.knee[k] = 2; this._hurt(`knee_${k}`, amount, point); if (r.hp <= 0) this._loseKnee(k); return { dealt: amount, killed: !r.alive }; }
  _coreHit(d) { if (!this.open || this.phase !== 3) return this._spark(); const least = this.floor / 3, a = d.amount / (HP.core * this.ctx.difficulty.health); this.coreLeft = Math.max(least, this.coreLeft - a); this.glow.drum = Math.max(this.glow.drum, 3); this._hurt('core', d.amount, d.point); if (this.coreLeft <= least + 1e-6) { this.coreLeft = least; this.open = false; this.pierced = true; return { dealt: d.amount, killed: least <= 0 }; } return { dealt: d.amount, killed: false }; }
  _hurt(zone, amount, point) { this.calm = 0; const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('paymaster:hurt', { zone, amount, point: (point ?? this.center).clone() }); }
  _loseSeal(s, quiet = false, salt = false) {
    const q = this.seals[s], { rig } = this; if (!q.alive) return; q.alive = false; for (const i of RIVETS) if (q.riv[i - 1] > 0 || quiet) this._popRivet(s, i, true); if (this.targets) this.targets[`seal_${s}`].alive = false; this.targetParts = this.targetParts.filter((p) => p !== `seal_${s}`); const name = `seal_${s}`, p = rig.at(name).clone(), o = rig.detach(name, this.wreckage); if (quiet) { o.scale.setScalar(1e-3); return; }
    const d = s === 'top' ? new Vector3(0, 0, 1) : new Vector3(s === 'l' ? -1 : 1, 0, 0), v = d.clone().applyAxisAngle(_v.set(0, 1, 0), rig.yaw).multiplyScalar(5).setY(4.5); this.scrap.add(o, { vel: v, spin: 3, r: 0.12, face: d, axis: new Vector3(d.z, 0.2, -d.x) }); this.fx('seal_burst', { pos: p, scale: 1, dir: v.clone().normalize(), platform: this.arena.G }); this.boom(p, 'medium', 4); this.fx('debris_metal', { pos: p, scale: 1.8 }); this.fx('spark_shower', { pos: p, scale: 1.6 });
    this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.part(name, p); this.supply(true); this.temper = 0; if (!salt && !this.dying && this.sealsLeft().length) { rig.roll.kick(s === 'l' ? 0.9 : -0.9); rig.lift.kick(-3); this.ctx.game.slowmo?.(0.45, 0.3); }
  }
  _loseKnee(k, quiet = false) {
    const r = this.knees[k], { rig } = this; if (!r.alive) return; r.alive = false; r.hp = 0; r.open = 0; if (this.targets) this.targets[`knee_${k}`].alive = false; this.targetParts = this.targetParts.filter((p) => p !== `knee_${k}`); const name = `cap_${k}`, p = rig.at(`knee_${k}`).clone(), o = rig.detach(name, this.wreckage); if (quiet) { o.scale.setScalar(1e-3); return; }
    const z = k[0] === 'f' ? -1 : 1, v = new Vector3(k[1] === 'l' ? -0.5 : 0.5, 0, z).applyAxisAngle(_v.set(0, 1, 0), rig.yaw).multiplyScalar(5.5).setY(4); this.scrap.add(o, { vel: v, spin: 4, r: 0.18, face: new Vector3(0, 0, 1), axis: new Vector3(1, 0.2, 0.3) }); this.fx('knee_burst', { pos: p, scale: 1, platform: this.arena.G }); this.boom(p, 'medium', 4); this.fx('spark_shower', { pos: p, scale: 1.8 }); this.loop('smoke_column', { node: rig.loc[`kneep_${k}`], scale: 0.35 });
    rig.lift.kick(-3); rig.roll.kick(k[1] === 'l' ? 1 : -1); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); this.part(`knee_${k}`, p); this.supply(true); this.temper = 0;
  }
  /** The round door comes off its hinge and rolls away. */
  tearDoor(quiet = false) { const { rig } = this; if (rig.isDetached('door')) return; const p = rig.at('eyes').clone(), o = rig.detach('door', this.wreckage); if (quiet) { o.scale.setScalar(1e-3); return; } const F = rig.facing(), v = new Vector3(F.x * 7, 4, F.z * 7); this.scrap.add(o, { vel: v, spin: 3, r: 0.3, axis: new Vector3(F.z, 0.1, -F.x) }); this.sound('paymaster_door_off', { pos: p, volume: 1 }); this.boom(p, 'medium', 5); this.fx('spark_shower', { pos: p, scale: 2 }); this.fx('debris_metal', { pos: p, scale: 2 }); this.ctx.cameraRig.shake(0.5, { pos: p, radius: 60 }); this.ctx.events.emit('paymaster:open', { name: 'vault', on: true, time: Infinity, pos: p }); }

  // ── the rest of the arena
  /** Robots of its own, from the wall marker farthest from the player; the type that stands in for one that does not exist yet. */
  call(type, { line = null } = {}) {
    const { G } = this.arena, l = this.arena.player(); let marker = null, best = -1; for (const m of G.markers.values()) { const d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z); if (/^sq_wall_/.test(m.name) && d > best) { best = d; marker = m.name; } }
    const go = (t, o) => { const warn = console.warn; try { console.warn = () => {}; return this.ctx.enemies.spawn(t, { platform: G.id, tag: 'paymaster', ...o }) ?? null; } catch { return null; } finally { console.warn = warn; } }; return (line ? go(type, { line }) : go(type, { marker })) ?? (FALLBACK[type] ? go(FALLBACK[type], { marker }) : null);
  }
  count(type) { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e.tag === 'paymaster' && (!type || e.type === type)) n++; return n; }
  /** Anything of the enemy's that is in the way. test gets a place in the section. */
  crush(test, amount, weapon) { const { G } = this.arena, now = this.script.now; for (const t of [...this.ctx.combat.targets]) { if (!t.alive || t.team !== 'enemy' || t.boss || t.platform !== G || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); const p = _w.clone(); G.toLocal(p, p); if (!test(p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(0, 0.3, 1).normalize(), zone: 'body', weapon, team: 'neutral', source: 'paymaster', type: 'melee', impulse: 14 }); } }
  /** Ammunition and a repair kit shaken out of it, near the player and on clear floor. */
  supply(reward = false) { const { arena: A } = this, l = A.player().clone(), P = this.ctx.weapons.pickups; if (!P?.spawn) return; const y = A.ground(), x = clamp(l.x * 0.9, -20.5, 20.5), z = clamp(l.z + (l.z > 0 ? -2.5 : 2.5), -29, 36), drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(x + i * 0.9, y + 1.8, z) }); drop('ammo', 0); if (reward) { drop('ammo', 1); if (this.ctx.player.health < 70) drop('health', -1); } }
  _solid() { const c = this.hull, { rig } = this; if (!c) return; const on = this.here && (this.dead || this.lying || (!this.active && !this.dying && rig.lift.target < -1)); c.center.set(rig.pos.x, FLOOR + 2, rig.pos.z); c.quat.setFromAxisAngle(_v.set(0, 1, 0), rig.yaw); c.rotated = true; c.refresh(); c.enabled = on; this.arena.G.refreshBounds(); }
  /** Its last breath: nobody may be under the vault when it comes down. */ hollow(on) { this.lying = false; this.closing = on; }
  belly() { const { rig, arena: A } = this, p = A.world(rig.pos.x, FLOOR + 0.1, rig.pos.z); this.lying = true; this._solid(); A.clearOf(rig.pos.x, rig.pos.z, 3.2, FLOOR + 4); this.boomless(p); this.fx('dust_land', { pos: p, scale: 5 }); this.fx('dust_plume', { pos: p, scale: 2 }); this.ctx.cameraRig.shake(0.9, { pos: p, radius: 80 }); rig.pitch.kick(0.5); }

  // ── the machine and the player in each other's way
  /** The legs shoulder people aside; whoever gets onto or into the vault is thrown off. */
  _shove(dt) {
    const { rig, arena: A } = this, p = A.P, b = p.body; if (!p.alive || p.mounted || !A.inside()) return; const l = A.player();
    for (const f of rig.feet) { const dx = l.x - f.p.x, dz = l.z - f.p.z, d = Math.hypot(dx, dz), R = 0.5 + b.radius; if (d >= R || l.y > f.p.y + 2.4 || l.y + b.height < f.p.y) continue; const k = (R - d) / (d || 1); _w.copy(b.pos); A.G.dirToWorld(_v.set(d ? dx : 1, 0, d ? dz : 0), _v); b.pos.addScaledVector(_v, Math.min(k, 8 * dt / Math.max(d, 0.05))); if (this.ctx.physics.overlapsCapsule(b.pos, b.radius, b.height, 0.05)) b.pos.copy(_w); }
    if ((this.expelT -= dt) > 0) return; if (A.gapBox(rig.root.matrixWorld, 0, 4.45 + rig.lift.x, 0, 2.2, 1.9, 2.2) > -0.05) return; this.expelT = 0.45; const c = Math.cos(rig.yaw), s = Math.sin(rig.yaw), dx = l.x - rig.pos.x, dz = l.z - rig.pos.z, side = Math.sign(dx * c - dz * s) || 1; let vx = side * c, vz = -side * s; if (Math.abs(l.x) > 15 && vx * l.x > 0) { vx = -Math.sign(l.x); vz = 0; } A.strike(6, { dir: _w.set(vx, 0.3, vz), weapon: 'paymaster_shake' }); if (p.alive) p.knockback(_w.set(vx * 11, 3.5, vz * 11).clone()); rig.roll.kick(side * 0.8);
  }
  _footfall(f, w) { const p = this.rig.at(`sole_${f.k}`, _v); this.stepSound(w, p); this.fx('dust_puff', { pos: p, scale: 0.7 + w * 0.5 }); this.ctx.cameraRig.shake(0.1 + 0.08 * w, { pos: p, radius: 26 }); const l = this.arena.player(); if (this.active && !this.dying && Math.hypot(l.x - f.p.x, l.z - f.p.z) < 0.62 && Math.abs(l.y - f.p.y) < 1) this.arena.strike(10, { dir: _w.set(l.x - f.p.x, 0.2, l.z - f.p.z), weapon: 'paymaster_stamp' }); }
  stepSound(w = 1, pos = this.center) { this.sound('paymaster_step', { pos, volume: 0.6 + 0.4 * w }); }

  // ── effects and sound. The audio module answers paymaster:* events by itself; sounds are played here only where the exact frame matters.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; const warn = console.warn; try { console.warn = () => {}; return this.ctx.fx.spawn(name, p) ?? null; } finally { console.warn = warn; } }
  /** A continuous effect, stopped by end() or reset(). */
  loop(name, o) { const h = this.ctx.fx.spawn(name, o); if (h) this.fxs.add(h); return h; }
  loopFor(seconds, name, o) { const b = this, h = this.fx(name, o); if (h) this.fxs.add(h); this.script.run((function* () { try { yield seconds; } finally { b.end(h); } })()); }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  /** An explosion for show: it hurts nobody. */ boom(pos, kind = 'medium', radius = 5) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'paymaster', normal: new Vector3(0, 1, 0) }); }
  /** Dust and splinters without a fireball. */ boomless(pos) { this.fx('debris_metal', { pos, scale: 1.6 }); this.fx('spark_shower', { pos, scale: 1.8 }); this.fx('shockwave', { pos, radius: 6 }); }

  // ── every tick
  update(dt) {
    const { rig, ctx, glow, walker: W } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } this.scrap.update(dt); this.scrip.update(dt); this.script.update(dt); if (this.dead) return this._pose(dt);
    if (this.staggered && !this.climbing && !this.own && W.path.length) W.stop(); if (this.stand && !this.own && W.path.length) W.stop(); if (this.active || this.awake) W.update(dt); else W.vel.set(0, 0, 0);
    if (!this.manual) { rig.vel.copy(W.vel); rig.pos.copy(W.pos); } else rig.vel.set(0, 0, 0);
    const locked = !this.face && (this.stand || this.staggered) && !this.dying, want = this.face ? this.face() : this.active && !locked && !this.dying ? this._toPlayer() : null, slow = this.phase === 3 ? 0.62 : 0.95; if (want !== null) { const rate = (this.turn ?? slow * Math.sqrt(ctx.difficulty.tempo)) * (this.staggered && this.phase !== 3 ? 0 : 1), off = this.yawOff(want); this.yawV = approach(this.yawV ?? 0, clamp(off * 4, -rate, rate), 6 * dt); rig.yaw = wrapPi(rig.yaw + this.yawV * dt); } else this.yawV = 0;
    this._pose(dt); if (this.closing && !this.lying) this.arena.clearOf(rig.pos.x, rig.pos.z, 2.9, FLOOR + 1.2); if (this.active && !this.dying) { if ((this.trampleT -= dt) < 0) { this.trampleT = 0.2; if (this.tier === 'floor' && !this.climbing) ctx.convoyArt?.ropeway?.flatten?.('square', this.pos, 2.6); /* it walks heaps flat */ } this._shove(dt); if (!this.idle) this._mood(dt); }
  }
  _pose(dt) {
    const { rig, glow, ctx } = this; rig.update(dt); this._where(); this._parts(dt); glow.lamp = damp(glow.lamp, glow.lampT, 5, dt); glow.on = glow.onT > 0 ? Math.min(1, glow.on + dt * 0.75) : Math.max(0, glow.on - dt * 1.5); glow.drum = damp(glow.drum, glow.drumT, 5, dt); glow.gun = damp(glow.gun, glow.gunT, 10, dt); this._materials();
    if (this.active) ctx.cameraRig.setRumble(0.05 * clamp01(this.walker.v / 8) * clamp01(1 - this.center.distanceTo(ctx.camera.position) / 40));
  }
  _where() { this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); this.arena.G.toWorld(this.rig.pos, this.pos); }
  /** Knees open and shut. */
  _parts(dt) {
    const { rig, glow: g } = this; for (const k of LEGS) { const r = this.knees[k]; if (r.open > 0 && !r.free && (r.open -= dt) <= 0 && r.alive) this.ctx.events.emit('paymaster:open', { name: `knee_${k}`, on: false, time: 0, pos: rig.at(`knee_${k}`).clone() }); if (r.alive) rig.cap[k].target = r.open > 0 ? 1 : 0; g.knee[k] = damp(g.knee[k], !r.alive ? 0 : r.open > 0 ? 1.1 : this.phase === 2 ? 0.1 : 0.02, 7, dt); const [cap, joint] = this.targets[`knee_${k}`].hitboxes; joint.enabled = r.open > 0; cap.enabled = !joint.enabled; }
    for (const s of SEALS) for (const i of RIVETS) this.targets[`seal_${s}`].hitboxes[i - 1].enabled = this.seals[s].riv[i - 1] > 0; this.targets.core.hitboxes[0].enabled = this.open; const gone = rig.isDetached('door'); this.doorBox.enabled = !gone; this.gapBoxes[0].enabled = this.ajar;
  }
  /** Left alone it gets impatient: shorter pauses, more guns, wasps. And it never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 34 && this.temper < 3) { this.calm = 0; this.temper++; this.glow.lamp = 2.4; this.tell('notice', 'start', 0); if (this.count('wasp') < Math.min(2, this.temper)) { try { this.ctx.enemies.spawn('wasp', { platform: 'square', marker: `sq_air_${1 + (this.temper % 3)}`, tag: 'paymaster' }); } catch { /* none here */ } } }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _materials() { const g = this.glow, t = this.rig.t; lamps.uClock.value = t; lamps.uOn.value = g.on; lamps.uLevel.value = g.lamp * (0.94 + 0.06 * Math.sin(t * 29) * Math.sin(t * 17.3)); lamps.uDead.value = g.dead || (this.phase === 3 ? (1 - this.coreLeft) * 0.4 : 0); lamps.uChase.value = g.chase; lamps.uDrum.value = g.drum; lamps.uGun.value = g.gun; lamps.uKnee.value.set(g.knee.fl, g.knee.fr, g.knee.hl, g.knee.hr); }

  // ── for tests and tuning
  /** Run one attack on its own: 'strafe', 'flak', 'stamp', 'charge', 'swat', 'notice', 'climb', 'leap', 'tear', 'toss', 'payout', 'beam', 'dry', 'reel'. Start with sandbox(phase). */
  attack(name, o = {}) { const f = { throw: P2.toss, ...ATT, ...P1, ...P2, ...P3 }[name]; return this.script.run(name === 'reel' ? P1.reel(this, o.seconds ?? 4) : f(this, o)); }
  /** Stand in a phase without running its pattern. at: a node of its graph ('b2', 'roof_r2', ...). */
  sandbox(phase = 1, { at = phase === 2 ? 'roof_r2' : 'd2', yaw = null } = {}) { this._clear(); this.awake = this.active = true; this._setup(phase); this.phase = phase; this.walker.reset(at); if (phase === 3) { this.lame(true); this.tearDoor(true); this.glow.drum = this.glow.drumT = 0.8; } else this.pace(2.6); const p = this.walker.pos; this.rig.place(p.x, p.y, p.z, yaw ?? 0); if (yaw === null) this.rig.place(p.x, p.y, p.z, this._toPlayer()); this._arm(); this.idle = true; this._wake(true); this.rig.lift.reset(this.stoop); this.glow.lamp = 1; this.targetParts = phase === 1 ? this.sealsLeft() : phase === 2 ? this.kneesLeft() : []; this._solid(); for (let i = 0; i < 20; i++) this.rig.update(1 / 60); this._where(); return this; }
}
export { DOWN, INK, RIG };
export function create(ctx) { ctx.assets.loadModel('boss/paymaster'); return new Paymaster(ctx); }
