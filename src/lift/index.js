// The Lift: the main magnet of a salvage ship that was never paid off. Whatever is not held by somebody is lost, and whatever is lost is its to recover. It is fought with the guns and with the ship's own coils.
// This module runs the fight and announces it with events. It hangs asleep over the forward end of the deck whenever the Lodestar is on stage; enter() wakes it; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js, drive.js. What it does: attacks.js, phase1.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/lift.md.
// It loads and is built on demand (core/parts.js): create() only notes the model, init() uses it. update, lateUpdate and reset have to be methods of the class: the game puts a boss to sleep by writing over them.
import { Vector3 } from 'three';
import { clamp, clamp01, damp, dampAngle } from '../core/math.js';
import { Script } from '../boss/script.js';
import { Arena, DECK, MID, ROOM } from './arena.js';
import { Drive, HULL } from './drive.js';
import { lamps } from './materials.js';
import { FEET, RIG, Rig, WRECK, wreckAngle } from './rig.js';
import * as K from './attacks.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { ROW, death, wrecked } from './finale.js';

/** Hit points on normal: one plate of wreck, one foot, the whole of the core; and how many times what a bullet does each of them takes while it is bare. */ export const HP = { wreck: 700, foot: 860, core: 1080 }, MULT = { 1: 2, 2: 3, 3: 1 };
const LINE = { 1: 'On the hook', 2: 'Under way', 3: 'No cure' }, NEED = { 1: P1.COAT.need, 2: P2.GRIP.need, 3: 1 };
/** Where its people come in, and what to send while the new ones do not exist. */ const FROM = { brasshand: [/^magnethouse_hatch_/, 'climb'], keeper: [/^magnethouse_keeper/, null] }, FALLBACK = { brasshand: ['drudge', /^magnethouse_hatch_/, 'climb'], keeper: ['bulwark', /^magnethouse_heavy/, null] };
const _w = new Vector3(), _p = new Vector3(), _q = new Vector3(), UP = new Vector3(0, 1, 0), DROP = new Vector3(0, 0.3, 1).normalize();

export class Lift {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.drive = new Drive(this.arena.keel); this.rig = new Rig(ctx, this.arena, this.drive); this.script = new Script('lift'); this.fxs = new Set(); this.sounds = new Set();
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false; /** Seconds after which a part breaks by itself (0: only when it is shot), for bots and for looking at the rest of the game. */ this.auto = 0; this.autoT = 0;
    /** Everything there is to break: {name, phase, hp, max, alive, open, ...a combat target}. */ this.parts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.glow = {}; this.kept = null;
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('lift/lift'));
    /** What stops a bullet, and nothing else: it comes down on people, so they are put aside (_aside) and not pushed by a wall. */ this.hull = [0, 1].map((i) => { const c = G.addCollider({ name: `lift_hull_${i + 1}`, kind: 'mainmagnet', surface: 'steel', solid: false, tags: ['dynamic'], enabled: false, c: [0, DECK, 0], s: [4, 1, 4] }); c.rotated = true; return c; });
    /** What is left at the end: it lies on the bed, and there is the row. */ const far = ROW.x(13), near = ROW.x(1); this.left_ = [[0, DECK + 1.6, this.arena.bed[1], 4.4, 2.4, 4.4], ...[1, -1].map((s) => [(s * (far + near)) / 2, DECK + 0.6, ROW.z, far - near + 1.3, 1.2, 1.2])].map(([x, y, z, w, h, d], i) => G.addCollider({ name: `lift_left_${i + 1}`, kind: 'mainmagnet', surface: 'steel', tags: ['dynamic'], enabled: false, c: [x, y, z], s: [w, h, d] }));
    const on = (n, f) => ctx.events.on(n, f); /* a coil that has gone on has not had it yet */ on('coil:on', (e) => { if (e.platform === ROOM) this.had.delete(e.coil); });
    on('player:death', () => { if (this.active && !this.dying) this.kept = this.parts.map((q) => (q.phase === 3 ? Math.ceil((q.hp / q.max) * 3 - 1e-6) / 3 : q.hp / q.max)); }); on('run:start', () => (this.kept = null)); on('convoy:train', () => this._stage()); this.had = new Set(); this._targets(); this.reset(); this._stage();
  }
  /** Is the Lodestar on stage? */ get here() { return this.ctx.convoy.train === 12; }
  _stage() { this.rig.show(this.here); if (!this.here) { this._clear(); this._solid(false); } else this._solid(!this.dead); this.rig.update(1 / 60); this._where(); }

  // ── module interface
  /** Hang asleep over the bed, the lamp out. */ park() { this._clear(); this.rig.update(1 / 60); this._where(); }
  /** Its whistle; the lamp comes on, and it comes along the gantry over the middle of the deck and has a look at whoever that is. Returns the seconds this takes; then it hangs there until start(). */
  enter({ seconds = 4, horn = seconds * 0.1 } = {}) { this.park(); this.awake = true; this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) { const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) this.script.stop(); else this._clear(); this.awake = this.active = true; this._solid(true); this.reached = Math.max(this.reached, phase); this._arm(); this._setup(phase, seen); this._resume(phase); this.glow.lampT = 0.8; this.ctx.events.emit('lift:start', {}); this.script.run(this._fight(phase)); }
  /** What is left of it, at once: for starting the game behind the fight. */
  wreck() { this._clear(); for (const q of this.parts) { q.hp = 0; q.alive = false; } this.awake = this.dead = true; this.phase = 3; wrecked(this); this._solid(false); this._remains(true); for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._where(); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. Four plates of the six are enough, and three feet of the four. */
  get health() { if (this.dead) return 0; if (!this.parts.length) return 1; const lost = (p) => this.parts.filter((q) => q.phase === p).map((q) => 1 - clamp01(q.hp / q.max)).sort((a, b) => b - a).slice(0, NEED[p]).reduce((s, v) => s + v, 0) / NEED[p]; return clamp01(1 - (lost(1) + lost(2) + lost(3)) / 3); }
  /** Is there anything to shoot now? */ get open() { return this.parts.some((q) => q.open); }
  /** What this phase is about and still stands. */ get targetParts() { return this.active && !this.dying ? this.parts.filter((q) => q.alive && q.phase === this.phase) : []; }
  /** How many parts of a phase have gone. */ gone(p) { return this.parts.filter((q) => q.phase === p && !q.alive).length; }

  _clear() {
    const { ctx, rig } = this, was = this.active; /* first: nobody starts anything on their way out */ this.active = false; this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(0.1); for (const p of ctx.combat.projectiles) if (p.source === 'lift') p.alive = false; if (was) this.still();
    this.drive.hang(); rig.reset(); this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; const hp = ctx.difficulty.health; for (const q of this.parts) { q.max = q.hp = q.base * hp; q.alive = true; q.open = false; q.left = 0; q.held = q.cause = null; if (q.lit) this.end(q.lit); q.lit = null; ctx.combat.unregister(q); }
    for (const t of this.plates ?? []) { t.alive = false; ctx.combat.unregister(t); } this.floorLeft = 2; this.pierced = this.shock = this.used = this.idle = this.busy = this.jolted = this.face = false; /** 'ready' or 'dead': the square plates on the legs of the gantry. */ this.plate = 'dead'; this.hurtAt = -9; this.temper = this.calm = this.lost = this.autoT = 0; /** Which coils have had it since they went on. */ this.had?.clear(); this.shy = null; this.goal = null; /** Arms that go round just now: {dir, omega, v, arms: [{low, angle}], x, z}. */ this.arms = null; /** 0..1: it draws steel to itself. */ this.pull = 0; this.cab = null; this.supplyT = 6; this.bumps = new WeakMap(); this.voice = null; this.flare = 0;
    Object.assign(this.glow, { lamp: 0, lampT: 0, core: 0, coreT: 0, wind: 0, windT: 0, foot: [0, 0, 0, 0], wreck: new Float32Array(6) }); if (this.hull) { this._solid(this.here); this._remains(false); } this._materials();
  }
  /** The coils that it has switched on itself: off. */ still() { for (const c of this.arena.works.coils?.list ?? []) if (c.platform === ROOM && c.by === 'lift' && (c.state === 'on' || c.state === 'warn')) this.arena.works.coils.cut(ROOM, c.id, 'lift'); }
  /** Stop every sound of its own. */ hush(fade = 1.5) { for (const s of this.sounds) s.stop?.(fade); this.sounds.clear(); this.voice = null; }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this, false); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() {
    this.dying = true; for (const q of this.parts) { q.alive = false; q.open = false; } for (const t of this.plates) t.alive = false; this.arena.clear(); this.still(); this.ctx.enemies.killAll?.('lift'); this._solid(false); this.ctx.events.emit('lift:dying', { pos: this.eyes.clone() }); yield* death(this);
    this.active = this.dying = false; this.dead = true; this.stagger(false); this._disarm(); this._remains(true); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(); this.ctx.events.emit('lift:dead', {});
  }
  *_enter(T, horn) { const { rig, drive: D, glow: g } = this, b = this; this.script.run((function* () { yield Math.max(0.05, horn); b.sound('lift_horn', { node: rig.loc.horn, volume: 1 }); b.flare = 1.4; rig.jolt.kick(-3); })()); yield T * 0.18; g.lampT = 0.8; g.windT = 0.35; const hum = this.hum('lift_gantry_loop', { node: rig.loc.center, volume: 0.9 }); D.to(MID[0], MID[1] - 2, 15 / (T * 0.35)); this.cab = 'player'; yield T * 0.62; b.flare = 1.4; rig.jolt.kick(-4); this.end(hum); }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase, seen = false) { const { drive: D, rig, arena: A } = this; for (const q of this.parts) if (q.phase < phase) this.lose(q, true); if (phase > 1) for (let i = 0; i < 6; i++) rig.shed(i, true); if (phase === 1 && !seen) D.put(MID[0], MID[1], A.keel.up); if (phase === 2) P2.settle(this); if (phase === 3) { D.put(MID[0], MID[1], A.keel.low); P3.aloft(this); rig.legs = 0; } this.glow.windT = 0.35; this.cab = 'player'; rig.crab = [D.x, D.z]; rig.update(1 / 60); this._follow(); if (phase > 1) this._aside(9); }
  /** Again after the player has died: what was broken stays broken, and the rest keeps its damage: nobody has to do anything twice. */
  _resume(phase) { const k = this.kept; this.kept = null; if (k) this.parts.forEach((q, i) => { if (q.phase !== phase || !q.alive) return; if (q.phase === 3) q.hp = q.max * clamp(k[i], 1 / 3, 1); else if (k[i] <= 0) this.lose(q, true); else q.hp = q.max * k[i]; }); }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = this.calm = 0; for (const q of this.parts) if (q.phase < n && q.alive) { this.setOpen(q, false); q.alive = false; q.hp = 0; } this.ctx.events.emit('lift:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */ gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under a second. */ windup(s) { return Math.max(1, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('lift:attack', { ...extra, name, stage, time, pos: (pos ?? this.eyes).clone() }); }
  tellPart(name, pos) { this.ctx.events.emit('lift:part', { name, pos: pos.clone() }); }
  stagger(on, time = 0) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('lift:stagger', { on, time }); }
  /** The rest of the steamer goes over the side. */ shedAll() { for (let i = 0; i < 6; i++) this.rig.shed(i); }

  // ── the ship's coils
  /** What a coil that is on does to it, once each time one runs. */
  _coils() { const D = this.drive; if (this.phase > 2) return; for (const c of this.arena.coils) { if (this.had.has(c.id) || this.arena.coil(c.id)?.state !== 'on') continue; const rec = this.ctx.physics.magnet.coil(ROOM, c.id), far = Math.hypot(c.x - D.x, c.y - (DECK + D.keel + 1), c.z - D.z); if (far > (rec?.reach ?? 18)) continue; if (this.phase === 1 ? P1.strip(this, c) : P2.grip(this, c)) this.had.add(c.id); } }
  /** Does it stand on a coil, or is it on its way to it? */ stands(c) { return this.goal === c.id || this.drive.feet.some((f) => !f.gone && Math.hypot(f.x - c.x, f.z - c.z) < 4); }
  /** The coil it is on its way to; its keepers go and stand before a plate of that one, the plate nearest to the player. */
  guard(c) { this.goal = c.id; const G = this.arena.G, l = this.arena.player(), m = G.def.coils.find((q) => q.id === c.id).panels.map((n) => G.marker(n)?.pos).filter(Boolean).sort((p, q) => Math.hypot(p.x - l.x, p.z - l.z) - Math.hypot(q.x - l.x, q.z - l.z))[0]; if (!m) return; const d = Math.hypot(l.x - m.x, l.z - m.z) || 1; for (const e of this.ctx.enemies.alive ?? []) if (e.tag === 'lift' && e.sentAs === 'keeper' && 'post' in e) e.post = { x: m.x + ((l.x - m.x) / d) * 1.5, z: m.z + ((l.z - m.z) / d) * 1.5 }; }

  // ── what one bumps into
  _solid(on) { if (!this.hull) return; for (const c of this.hull) c.enabled = on; if (on) this._follow(); }
  _remains(on) { for (const c of this.left_) { c.enabled = on; } if (on) this._clearOff(); }
  /** Whoever stands where something has been put down is put beside it. */ _clearOff() { const b = this.arena.P?.body; if (!b) return; const l = this.arena.player(); for (const c of this.left_) if (Math.abs(l.x - c.center.x) < c.half.x + b.radius && Math.abs(l.z - c.center.z) < c.half.z + b.radius && l.y < c.center.y + c.half.y) { b.pos.copy(this.arena.world(l.x, l.y, c.center.z + c.half.z + b.radius + 0.1, _w)); return; } }
  _follow() { const D = this.drive, coat = this.phase === 1 || !this.active, r = coat ? HULL.coat : HULL.pot; this.hull.forEach((c, i) => { c.center.set(D.x, DECK + D.keel + HULL.high / 2 + 0.1, D.z); c.half.y = HULL.high / 2; c.half.x = c.half.z = r * 0.85; c.quat.setFromAxisAngle(UP, D.yaw + (i * Math.PI) / 4); c.refresh(); }); }
  /** Whoever is where it stands or comes down is moved out from under it, quickly but not at once: at most v metres a second. */
  _aside(v = 14, dt = 1) {
    const { arena: A, drive: D } = this, b = A.P?.body; if (!b || !A.P.alive || A.P.mounted || A.P.plate || D.keel > 1.7 || (this.ctx.game.cinematic && !this.active)) return; const l = A.player(), dx = l.x - D.x, dz = l.z - D.z, d = Math.hypot(dx, dz), R = (D.legs ? HULL.legs : 2.6) + b.radius + 0.05; if (d >= R || l.y > DECK + 3) return;
    const a0 = d > 0.05 ? Math.atan2(dx, dz) : 0, m = Math.min(v * dt, R - d); for (const t of [0, 0.4, -0.4, 0.9, -0.9, 1.5, -1.5]) { const x = l.x + Math.sin(a0 + t) * m, z = l.z + Math.cos(a0 + t) * m; if (!A.in(x, z)) continue; A.world(x, l.y + 0.01, z, _w); if (this.ctx.physics.overlapsCapsule(_w, b.radius, b.height, 0.05)) { _w.y += 0.32; if (this.ctx.physics.overlapsCapsule(_w, b.radius, b.height, 0.05)) continue; } b.pos.copy(_w); return; }
  }

  // ── things that can be shot
  part(name) { return this.parts.find((q) => q.name === name); } left(phase) { return this.parts.filter((q) => q.phase === phase && q.alive); }
  /** Lay a part open, for so many seconds (0: until it is told otherwise), or shut it. */
  setOpen(q, on, seconds = 0, extra = null) {
    if (on && (!q.alive || this.dying)) return; if (on) q.left = Math.max(q.open ? q.left : 0, seconds || Infinity); else q.left = 0; if (q.open === on) return; q.open = on; q.cause = on ? extra?.cause ?? null : null; q.held = null; const pos = this.rig.at(q.name).clone(), i = +q.name.slice(-1) - 1; if (on) this.calm = 0;
    if (q.phase === 1) { this.rig.offT[i] = on ? 1 : 0; q.time = seconds; } else if (q.phase === 2) { const D = this.drive, f = D.feet[i]; f.held = on; D.held = D.feet.some((k) => k.held); this.ctx.events.emit('lift:foot', { part: q.name, on, pos: pos.clone() }); }
    this.ctx.events.emit('lift:open', { ...extra, name: q.name, on, time: on ? seconds : 0, pos });
  }
  /** Out of it at a place. */ _out(pos) { return new Vector3().subVectors(pos, this.center).setY(0.3).normalize(); }
  _targets() {
    const G = this.arena.G, L = this.rig.loc, mk = (name, phase, base, radius, zone, boxes) => { const node = L[name], q = { id: `lift_${name}`, name, phase, base, max: base, hp: base, alive: true, open: false, left: 0, node, boss: 'lift', type: 'lift', team: 'enemy', root: node, platform: G, radius, blastRadius: 1, hitboxes: boxes.map((h) => ({ node, mult: MULT[phase], zone, surface: 'steel', type: 'sphere', ...h })), aimPoint: (o) => this.rig.at(name, o), onDamage: (d) => this._hit(q, d) }; /* what belongs to another phase is in nobody's way: folded feet hang before the coat, and the pole under it */ for (const h of q.hitboxes) Object.defineProperty(h, 'enabled', { get: () => this.phase === phase }); this.parts.push(q); };
    WRECK.forEach((k, i) => { const a = wreckAngle(i), s = Math.sin(a), c = Math.cos(a); mk(k, 1, HP.wreck, 3.2, 'part', [{ c: [s * 0.1, -0.55, c * 0.1], r: 1.4 }, { c: [s * 0.1, 0.9, c * 0.1], r: 1.35 }]); }); /* a foot is bigger than the coil's own appetite (MAGNET.eat): what the coil draws in ends in the foot */ for (const k of FEET) mk(k, 2, HP.foot, 2.6, 'part', [{ c: [0, 0.15, 0], r: 1.4 }, { c: [0, 1.4, 0], r: 0.75 }]); mk('core', 3, HP.core, 1.4, 'core', [{ c: [0, 0, 0], r: 1.05 }]);
    /** The square plates on the legs of the gantry. */ this.plates = [1, 2].map((i) => { const k = `leg_${i}`, o = { id: `lift_${k}`, name: k, type: 'lift', team: 'neutral', alive: false, plate: 'cut', panel: k, leg: i, platform: G, radius: 0.6, onDamage: (d) => { if (d.team === 'player') this.cut(i); return this._spark(); } }, n = this.rig.legPlate(k, G.marker(k)); o.root = n; o.aimPoint = (v) => v.setFromMatrixPosition(n.matrixWorld); o.hitboxes = [{ node: n, type: 'box', c: [0, 0, 0.05], s: [0.68, 0.68, 0.24], zone: 'plate', mult: 1, surface: 'metal' }]; return o; });
  }
  _arm() { for (const q of this.parts) if (q.alive) this.ctx.combat.register(q); for (const t of this.plates) { t.alive = true; this.ctx.combat.register(t); } }
  _disarm() { for (const t of [...this.parts, ...this.plates]) { t.alive = false; this.ctx.combat.unregister(t); } }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _hit(q, d) {
    if (!q.open || q.phase !== this.phase || !this.active || this.dying || d.team !== 'player') { /* its own field: from in front a shot at the coat does not even arrive */ if (q.phase === 1 && this.phase === 1 && d.team === 'player' && d.point && !q.open && this.script.now - (this.ateAt ?? -9) > 0.15) { const p = this.arena.G.toLocal(_q.copy(d.point), _q), D = this.drive; if (Math.cos(Math.atan2(p.x - D.x, p.z - D.z) - D.yaw) > 0.5) { this.ateAt = this.script.now; this.fx('coil_eat', { pos: d.point, scale: 0.7, platform: this.arena.G }); return { dealt: 0, killed: false, blocked: true }; } } return this._spark(); }
    const floor = q.phase === 3 ? (q.max * this.floorLeft) / 3 : 0, dealt = Math.min(d.amount, q.hp - floor); if (dealt <= 0) return this._spark(); this._flash(q); this._hurt(q.name, dealt, d.point); this.wound(q, dealt, floor); return { dealt, killed: !q.alive };
  }
  /** Take so much off a part. */ wound(q, amount, floor = 0) { if (!q.alive) return; q.hp -= amount; if (q.hp > floor + 0.01) return; q.hp = floor; if (q.phase === 3) { this.pierced = true; if (floor <= 0) q.alive = false; } else this.lose(q); }
  _flash(q) { const g = this.glow, i = +q.name.slice(-1) - 1; if (q.phase === 1) g.wreck[i] = 1.8; else if (q.phase === 2) g.foot[i] = 1.8; else g.core = Math.max(g.core, 2); }
  _hurt(zone, amount, point) { this.calm = 0; this.rig.jolt.kick(-0.8); const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('lift:hurt', { zone, amount, point: (point ?? this.eyes).clone() }); }
  /** A square plate on a leg of the gantry. Does nothing while it is dead, or while the core is open anyway. */ cut(i = 1) { if (this.phase !== 3 || this.plate !== 'ready' || this.staggered || this.dying) return; this.plate = 'dead'; this.calm = 0; const pos = this.rig.loc[`leg_${i}`].getWorldPosition(new Vector3()); this.ctx.events.emit('lift:cut', { pos, leg: i }); this.sound('coil_cut', { pos, volume: 1 }); this.fx('coil_cut', { pos, platform: this.arena.G }); this.shock = true; }
  /** A plate or a foot is gone. quiet: it has been gone for a while. */
  lose(q, quiet = false) {
    if (!q.alive) return; const { rig } = this, p = rig.at(q.name).clone(), i = +q.name.slice(-1) - 1; q.alive = false; if (!quiet) this.setOpen(q, false); q.open = false; q.hp = q.left = 0; this.lost++; if (q.phase === 1) rig.shed(i, quiet); else if (q.phase === 2) Object.assign(this.drive.feet[i], { gone: true, held: false, pin: null, t: -1, up: 0 }); this.drive.held = this.drive.feet.some((f) => f.held); if (quiet) return;
    const dir = this._out(p); this.fx(q.phase === 1 ? 'lift_strip' : 'lift_foot_break', { pos: p, normal: dir, dir, scale: 1.8, platform: this.arena.G }); this.sound(q.phase === 1 ? 'lift_strip' : 'lift_foot_break', { pos: p, volume: 1 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.jolt.kick(-7); this.tellPart(q.name, p); this.supply(true); this.temper = 0;
  }

  // ── the rest of the deck
  /** Robots of its own, near the player but not on top of them. Falls back on the older types while the new ones do not exist. */
  call(type, { marker = null, intro } = {}) {
    const { G } = this.arena, l = this.arena.player(), D = this.drive, go = (t, o) => { const warn = console.warn; try { console.warn = () => {}; return this.ctx.enemies.spawn(t, { platform: ROOM, tag: 'lift', ...o }) ?? null; } catch { return null; } finally { console.warn = warn; } }, goal = type === 'keeper' ? this.arena.coils.find((c) => c.id === this.goal) : null;
    const find = (re) => { let best = null, score = -1e9; for (const m of G.markers.values()) { if (!re.test(m.name)) continue; const d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z), s = (goal ? -Math.hypot(m.pos.x - goal.x, m.pos.z - goal.z) * 2 : -Math.abs(d - 18)) + this.ctx.rng.next() * 8 - (d < 7 ? 20 : 0) - (Math.hypot(m.pos.x - D.x, m.pos.z - D.z) < 5 && D.keel < 3 ? 40 : 0); if (s > score) { score = s; best = m.name; } } return best; };
    const [re, how] = FROM[type] ?? [/^magnethouse_\d+$/, null]; let e = go(type, { marker: marker ?? find(re), ...((intro ?? how) ? { intro: intro ?? how } : {}) }); if (!e && FALLBACK[type]) { const [t, r, i] = FALLBACK[type]; e = go(t, { marker: find(r), ...(i ? { intro: i } : {}) }); } if (e) { e.sentAs = type; if (goal) this.guard(goal); this.tell('crew', 'start', 0, e.root ? e.root.getWorldPosition(_w) : null, { type: e.type }); } return e;
  }
  /** How many robots there are at all. */ get about() { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e) n++; return n; }
  /** Anything of the enemy's that is in the way. test gets a place on the deck, about the middle of the robot. */
  crush(test, amount, weapon) { const { G } = this.arena, now = this.script.now; for (const t of [...this.ctx.combat.targets]) { if (!t.alive || t.team !== 'enemy' || t.boss || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); G.toLocal(_p.copy(_w), _p); if (!test(_p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: UP.clone(), dir: DROP.clone(), zone: 'body', weapon, team: 'neutral', source: 'lift', type: 'melee', impulse: 10 }); } }
  /** Ammunition and a repair kit, near the player. */
  supply(reward = false) {
    const { arena: A } = this, P = this.ctx.weapons.pickups; if (!P?.spawn) return; const hurt = this.ctx.player.health < 70, l = A.player().clone(); let at = null; const y = A.ground(l.x, l.z); for (const r of [2.4, 4, 6, 8]) { for (let i = 0; i < 12 && !at; i++) { const x = l.x + Math.sin(i * 0.5236) * r, z = l.z + Math.cos(i * 0.5236) * r; if (A.clearAt(x, z, 0.6, y) && Math.hypot(x - this.drive.x, z - this.drive.z) > 5) at = [x, z]; } if (at) break; } at ??= [l.x, l.z];
    const drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(at[0] + i * 0.7, y + 1.2, at[1]) }); drop('ammo', 0); if (reward && hurt) drop('health', 1);
  }

  // ── effects and sound. The audio module answers lift:* events by itself; sounds are played here only where no event says enough, and the loops.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */ loop(name, o) { const h = this.ctx.fx.spawn(name, o); if (h) this.fxs.add(h); return h; }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */ boom(pos, kind = 'medium', radius = 5) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'lift', normal: UP.clone() }); }

  // ── every tick
  update(dt) {
    const { rig, glow: G, drive: D } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } if (this.active && !this.dying) this._coils(); this.script.update(dt); if (this.active && !this.dying && !this.idle) this._mood(dt);
    if (this.cab === 'player' || this.face) { const l = this.arena.player(), a = Math.atan2(l.x - D.x, l.z - D.z); rig.look = dampAngle(rig.look, a, 5, dt); if (this.face || !D.legs) D.look = this.arms || (this.staggered && !this.face) ? D.yaw : a; } else rig.look = dampAngle(rig.look, D.yaw, 3, dt);
    D.tick(dt); if (this.hull[0].enabled) { this._follow(); for (const c of this.hull) if (this.face) c.half.y = 0.01; this._aside(14, dt); } this._parts(dt); rig.update(dt); this._where(); const s = rig.splash(); if (s) { const p = this.arena.world(s.x, -3.4, s.z); this.fx('sea_spray', { pos: p, scale: 2.4, platform: this.arena.G }); this.sound('scrap_drop', { pos: p, volume: 0.6 }); }
    this.flare = damp(this.flare, 0, 4, dt); G.lamp = damp(G.lamp, G.lampT + this.flare * 0.6, 6, dt); G.core = damp(G.core, this.part('core').open ? 1.1 : G.coreT, 5, dt); G.wind = damp(G.wind, G.windT * (this.staggered ? 0.3 : 1) + this.pull * 0.6, 5, dt); this._materials(); if (this.awake && !this.dead && !this.dying) this.voice ??= this.hum('lift_loop', { node: rig.loc.center, volume: 0.6 }); rig.lights(this.phase === 3 && this.plate === 'ready' && !this.dying, dt); if (this.auto > 0 && this.active && !this.dying) this._auto(dt);
  }
  _where() { this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); }
  _parts(dt) {
    const g = this.glow; for (const q of this.parts) {
      /* while the coil that pulled it is on it does not get it back */ if (q.held && this.arena.coil(q.held)?.state !== 'on') q.held = null; if (q.open && !q.held && q.left !== Infinity && (q.left -= dt) <= 0) this.setOpen(q, false); const i = +q.name.slice(-1) - 1; if (q.phase === 1) { g.wreck[i] = damp(g.wreck[i], q.open ? 1.05 : 0, 7, dt); /* it winds it in again: how far it stands off says how long there is */ if (q.open) this.rig.offT[i] = q.held || q.left > 1.5 ? 1 : 0.35 + 0.43 * q.left; } else if (q.phase === 2) g.foot[i] = damp(g.foot[i], q.open ? 1.05 : this.drive.legs && q.alive ? 0.25 : 0, 7, dt);
    }
  }
  /** Left alone it gets impatient: shorter pauses, more rivets, more hands. And it never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 36 && this.temper < 3) { this.calm = 0; this.temper++; this.rig.jolt.kick(-4); this.tell('rage', 'start', 0); if (this.about < 2 + this.temper) this.call('brasshand'); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _auto(dt) { if ((this.autoT += dt) < this.auto) return; this.autoT = 0; const q = this.left(this.phase)[0]; if (!q) return; if (q.phase < 3) { if (this.gone(q.phase) < NEED[q.phase]) this.lose(q); } else if (this.staggered && q.open) this._hit(q, { amount: q.max / 3, team: 'player' }); else { this.plate = 'ready'; this.cut(1); this.autoT = this.auto - 1.5; } }
  _materials() { const g = this.glow, L = lamps; if (!g.foot) return; L.uClock.value = this.rig.t; L.uLamp.value = g.lamp; L.uCore.value = g.core; L.uWind.value = g.wind; L.uFoot.value.fromArray(g.foot); L.uWreck.value.set(g.wreck); }

  // ── for tests and tuning
  /** Run one attack on its own: 'rivet', 'drop', 'stamp' (the drop and what it lays bare), 'chain' ({dir}), 'salvage', 'haul' (salvage and the foot), 'plating', 'sweep' ({dir}), 'open' (the core), 'crew' ({type}). Start with sandbox(phase). */
  attack(name, o = {}) { const b = this, f = name === 'open' ? P3.open(this, o) : name === 'stamp' ? P1.stamp(this) : name === 'haul' ? P2.haul(this) : name === 'crew' ? (function* () { b.call(o.type ?? 'brasshand', o); yield 0.1; })() : { rivet: K.rivet, drop: K.drop, chain: K.chain, salvage: K.salvage, plating: K.plating, sweep: K.sweep }[name]?.(this, o); return f ? this.script.run(f) : null; }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 1) { this._clear(); this.awake = this.active = true; this._solid(true); this._arm(); this._setup(phase); this.phase = phase; this.idle = true; this.glow.lampT = this.glow.lamp = 0.8; if (phase === 3) this.plate = 'ready'; for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._follow(); this._where(); return this; }
}
export { RIG };
export function create(ctx) { ctx.assets.loadModel('lift/lift'); return new Lift(ctx); }
