// The Receiver: the harbour's crane barge on its four legs in Basin One, which never rises or falls with the water, and a crane on it that reaches every quay. It reads everything as a lot: what it tags it lifts. It is fought with the guns, with the water, and on its own deck.
// This module runs the fight and announces it with events. It stands there whenever the Cut is on stage; enter() wakes it; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js. What it does: works.js, lots.js, phase1.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/receiver.md.
import { Mesh, Object3D, PlaneGeometry, Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';
import { Script } from '../boss/script.js';
import { Arena, FLOOR, GREEN, HULL, ROOM } from './arena.js';
import { LAMPS, air, lamps } from './materials.js';
import { COCKS, PUMPS, RACK, RIG, Rig, jointAt } from './rig.js';
import * as W from './works.js';
import { gone, layOut, makeLots } from './lots.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { REST, death, wrecked } from './finale.js';

/** Hit points on normal: one sea-cock, one pump engine, the whole drum. */ export const HP = { cock: 420, pump: 480, drum: 1440 };
const LINE = { 1: 'Inventory', 2: 'Realisation', 3: 'Winding up' }, BRIEF = { spark_shower: 0.45, smoke_column: 4 }, GATE = 'h_sea', PLATES = ['plate_h_sea', 'plate_h_sea_2', 'plate_h_sea_3'];
/** What to send while the new ones do not exist, and where that comes in. */ const FALLBACK = { legger: ['drudge', /^harbour_hatch_/, 'climb'], diver: ['bulwark', /^harbour_heavy/, null] };
const _w = new Vector3(), _p = new Vector3(), UP = new Vector3(0, 1, 0), DROP = new Vector3(0, 0.3, 1).normalize();

export class Receiver {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.rig = new Rig(ctx); this.script = new Script('receiver'); this.fxs = new Set(); this.sounds = new Set(); this.lots = []; this.pools = [];
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false;
    /** Everything there is to break: {name, phase, hp, max, alive, open, ...a combat target}. */ this.parts = []; /** How deep its deck stands under water. */ this.awash = 0;
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.gaze = new Vector3(0, 0, 1); this.glow = {}; this.kept = null;
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('receiver/receiver')); this.lots = makeLots(this); this.leaves = ['house_door_l', 'house_door_r'].map((n) => G.collider(n));
    /** The fly once it has come down: a way over to the quay. And the grab beside it. */ this.fallen = [G.addCollider({ name: 'receiver_gangway', kind: 'stage', surface: 'grate', c: [Math.sin(REST.a) * (REST.r - 7), FLOOR + 0.42, 1 + Math.cos(REST.a) * (REST.r - 7)], s: [1.3, 0.84, 14], ry: REST.a, tags: ['dynamic'], enabled: false }), G.addCollider({ name: 'receiver_grab', kind: 'crate', surface: 'metal', c: [28.6, FLOOR + 1, 10.9], s: [1.8, 2, 1.8], tags: ['dynamic'], enabled: false })];
    const on = (n, f) => ctx.events.on(n, f); on('paddle:ping', (e) => { if (e.platform === ROOM && e.by === 'player') this.pinged = e.panel; }); on('player:aboard', () => { if (this.active) this.arena.peace = ctx.time.now + 2.5; /* nobody is hit again the moment they are back */ });
    on('player:death', () => { if (this.active && !this.dying) this.kept = this.parts.map((q) => (q.phase === 3 ? Math.ceil((q.hp / q.max) * 3 - 1e-6) / 3 : q.hp / q.max)); }); on('run:start', () => (this.kept = null)); on('convoy:train', () => this._stage()); this._targets(); this._sheet(); this.reset(); this._stage();
  }
  /** Is the Cut on stage? */ get here() { return this.ctx.convoy.train === 8; }
  get gates() { return this.ctx.convoyArt?.gates ?? null; }
  _stage() {
    this.rig.show(this.here); air.uLevel.value = this.arena.G.position.y + 4.7; if (this.here) [...this.arena.G.markers.values()].filter((m) => m.type === 'light').sort((a, b) => Math.hypot(a.pos.x, a.pos.z) - Math.hypot(b.pos.x, b.pos.z)).slice(0, LAMPS).forEach((m, i) => this.arena.G.toWorld(m.pos, air.uLamps.value[i]));
    this.rig.update(1 / 60); this._where(); }

  // ── module interface
  /** Stand idle: the crane wanders, the lamp is low. */ park() { this._clear(); this.rig.update(1 / 60); this._where(); }
  /** The siren, once; the lamps come up, the crane swings round, the printer runs, and the lantern looks for the player. Returns the seconds this takes; then it waits, watching, until start(). */
  enter({ seconds = 5, horn = seconds * 0.3 } = {}) { this.park(); this.awake = true; this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) {
    const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) this.script.stop(); else this._clear(); this.rig.ticket = 0; this.awake = this.active = true; this.reached = Math.max(this.reached, phase); this._arm(); this._setup(phase); this._resume(phase); this._wake(); this.ctx.events.emit('receiver:start', {}); this.script.run(this._fight(phase));
  }
  /** The wreck, at once: for starting the game behind the fight. */
  wreck() { this._clear(); for (const q of this.parts) { q.hp = 0; q.alive = false; } this.awake = this.dead = true; this.phase = 3; wrecked(this); for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._where(); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. */ get health() { if (this.dead) return 0; let s = 0; for (const [p, n] of [[1, 4], [2, 3], [3, 1]]) for (const q of this.parts) if (q.phase === p) s += clamp01(q.hp / q.max) / n; return this.parts.length ? s / 3 : 1; }
  /** Is there anything to shoot now? */ get open() { return this.parts.some((q) => q.open); }
  /** What this phase is about and still stands. */ get targetParts() { return this.active && !this.dying ? this.parts.filter((q) => q.alive && q.phase === this.phase) : []; }

  _wake() { const g = this.glow; g.smallT = 1; g.lensT = 1; g.labels = 6; }
  _clear() {
    const { ctx, rig } = this, was = this.touched; this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(0.1); this.pools.length = 0; for (const p of ctx.combat.projectiles) if (p.source === 'receiver') p.alive = false; if (was) { this.unlockAll(); this.hold(false); } this.touched = false;
    rig.reset(); this.active = this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; const hp = ctx.difficulty.health; for (const q of this.parts) { q.max = q.hp = q.base * hp; q.alive = true; q.open = false; q.left = 0; q.strain = 0; ctx.combat.unregister(q); }
    for (const t of [this.targets?.hull, this.targets?.tank]) if (t) { t.alive = false; ctx.combat.unregister(t); } this.floorLeft = 2; this.pierced = this.shock = this.idle = this.emptied = this.printed = this.shutting = false; /** 'ready' or 'dead': the plate of the ballast tank. */ this.tank = 'dead'; /** The plate that does not answer just now. */ this.locked = null; this.pinged = null; this.hurtAt = -9; this.temper = this.calm = this.lost = this.awash = 0; this.water = null; this.supplyT = 6; this.bumps = new WeakMap(); this.voice = null; this.flare = 0; this.gushes = {};
    Object.assign(this.glow, { lens: 0.12, lensT: 0.12, small: 0.3, smallT: 0.3, drum: 0, drumT: 0, tank: 0, labels: 0, cock: [0, 0, 0, 0], pump: [0, 0, 0] }); if (this.leaves) { this.doors(false); this.gangway(false); layOut(this); } this._materials();
  }
  /** Stop every sound of its own. */ hush(fade = 1.5) { for (const s of this.sounds) s.stop?.(fade); this.sounds.clear(); this.voice = null; }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this, false); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() {
    this.dying = true; for (const q of this.parts) { q.alive = false; q.open = false; } this.targets.tank.alive = false; this.arena.clear(); this.pools.length = 0; this.ctx.enemies.killAll?.('receiver'); this.unlockAll(); this.ctx.events.emit('receiver:dying', { pos: this.eyes.clone() }); yield* death(this);
    this.active = this.dying = false; this.dead = true; this.stagger(false); this._disarm(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(); this.ctx.events.emit('receiver:dead', {});
  }
  *_enter(T, horn) {
    const { rig, glow: g, ctx } = this, b = this; this.script.run((function* () { yield Math.max(0.05, horn); b.sound('receiver_horn', { node: rig.loc.horn, volume: 1 }); rig.jolt.kick(-3); ctx.cameraRig.shake(0.15); })()); yield T * 0.12; g.smallT = 1; b.sound('receiver_servo', { node: rig.loc.center, volume: 1 }); rig.tip.goal.a = -1.3; rig.tip.max = 0.9; yield T * 0.3; g.lensT = 1; for (let t = 0; t < T * 0.2; ) { t += yield; g.labels = Math.ceil(Math.min(1, t / (T * 0.2)) * 6); }
    rig.tip.goal.a = 0.35; b.sound('receiver_ticket', { node: rig.loc.printer, volume: 1 }); for (let t = 0; t < T * 0.2; ) { t += yield; rig.ticket = Math.min(1, t / (T * 0.2)); } rig.tip.max = 0.4;
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase) { for (const q of this.parts) if (q.phase < phase) this.lose(q, true); this.rig.update(1 / 60); }
  /** Again after the player has died: what was broken stays broken, and the rest keeps its damage: nobody has to do anything twice. */
  _resume(phase) { const k = this.kept; this.kept = null; if (k) this.parts.forEach((q, i) => { if (q.phase !== phase || !q.alive) return; if (q.phase === 3) q.hp = q.max * clamp(k[i], 1 / 3, 1); else if (k[i] <= 0) this.lose(q, true); else q.hp = q.max * k[i]; }); }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = this.calm = 0; this.ctx.events.emit('receiver:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */ gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under 0.9 s. */ windup(s) { return Math.max(0.9, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('receiver:attack', { ...extra, name, stage, time, pos: (pos ?? this.eyes).clone() }); }
  tellPart(name, pos) { this.ctx.events.emit('receiver:part', { name, pos: pos.clone() }); }
  stagger(on) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('receiver:stagger', { on }); }
  tag(id, pos, what) { this.ctx.events.emit('receiver:tag', { id, pos: pos.clone(), what }); }

  // ── the basin, the plates, the house
  /** It keeps the basin as it is, or lets it go back to its rest by itself. */ hold(on) { this.touched = true; this.ctx.convoyArt?.pounds?.hold?.(ROOM, 'h1', on); }
  /** Fill it, or let it out through the sea gate with a race down the middle. */
  basinTo(to) { const A = this.ctx.convoyArt; if (to === 'high') A?.pounds?.set?.(ROOM, 'h1', 'high', { by: 'receiver' }); else if (!this.gates?.open?.(ROOM, GATE, 'receiver', { warn: 1.2 })) A?.pounds?.set?.(ROOM, 'h1', 'low', { by: 'receiver' }); this.ctx.events.emit('receiver:cycle', { to, time: 3 }); }
  _plate(name, on) { this.touched = true; this.gates?.lock?.(ROOM, GATE, on, name); this.ctx.events.emit('receiver:lock', { gate: GATE, panel: name, on, pos: this.arena.G.markerWorld(name) }); }
  /** The plate that was used last does not answer any more; the one before it does again. */
  lockOne() { const n = this.pinged && this.pinged !== this.locked ? this.pinged : PLATES.find((p) => p !== this.locked); if (this.locked) this._plate(this.locked, false); this.locked = n; this._plate(n, true); }
  lockAll() { this.locked = 'all'; for (const n of PLATES) this._plate(n, true); }
  unlockAll() { if (!this.locked) return; for (const n of this.locked === 'all' ? PLATES : [this.locked]) this._plate(n, false); this.locked = null; }
  /** The doors of the machinery house, for people and for the eye. */ doors(open) { this.shutting = false; this.rig.doors.target = open ? 1 : 0; if (this.leaves.every((c) => c.enabled === !open)) return; for (const c of this.leaves) c.enabled = !open; this.arena.G.refreshBounds(); }
  /** Shut them as soon as nobody is in the way. */ shutHouse() { this.shutting = true; }
  gangway(on) { for (const c of this.fallen) { if (c.enabled === on || (on && !this.arena.clearOf(c.center.x, c.center.z, c === this.fallen[0] ? 0.1 : c.half.x, c.half.z > 3 ? 0.1 : c.half.z, FLOOR + 1.6))) continue; c.enabled = on; } if (on) this._offFly(); this.arena.G.refreshBounds(); }
  /** Whoever stands where the fly comes to lie ends up on top of it. */ _offFly() { const b = this.ctx.player?.body, c = this.fallen[0]; if (b && this.here && this.ctx.physics.overlapsCapsule(b.pos, b.radius, b.height, 0.02)) { const l = this.arena.player(); if (Math.hypot(l.x - c.center.x, l.z - c.center.z) < 8 && l.y > FLOOR - 1) b.pos.y = this.arena.G.position.y + FLOOR + 0.9; } }
  /** Taking a crate from the far side, it trims itself: the cocks of one side ('l' | 'r') go up their racks and out of the water. */
  strain(side, seconds = 3) { if (this.phase !== 1) return; for (const k of side === 'l' ? COCKS.slice(0, 2) : COCKS.slice(2)) { const q = this.part(k); if (q.alive) q.strain = (seconds + 0.5) / Math.min(1, this.ctx.difficulty.tempo); } this.sound('receiver_lift', { node: this.rig.loc.center, volume: 0.8 }); }
  /** The governors of the engines lift. */ liftGovernors(seconds) { for (const q of this.left(2)) this.setOpen(q, true, seconds); }
  /** Something heavy has come down at a place: the engine beside it gets its governor knocked open. */ jar(x, z) { if (this.phase !== 2) return; for (const q of this.left(2)) { const [px, , pz] = jointAt(q.name); if (Math.hypot(px - x, pz - z) < W.SLAM.r + 0.9 && q.left < P2.TIDE.jar) this.setOpen(q, true, P2.TIDE.jar, { cause: 'grab' }); } }

  // ── things that can be shot
  part(name) { return this.parts.find((q) => q.name === name); } left(phase) { return this.parts.filter((q) => q.phase === phase && q.alive); }
  /** Lay a part open, for so many seconds (0: until it is told otherwise), or shut it. */
  setOpen(q, on, seconds = 0, extra = null) { if (on && (!q.alive || this.dying)) return; if (on) q.left = seconds || Infinity; else q.left = 0; if (q.open === on) return; q.open = on; this.ctx.events.emit('receiver:open', { ...extra, name: q.name, on, time: on ? seconds : 0, pos: this.rig.at(q.name).clone() }); }
  _targets() {
    const n = (k) => this.rig.get(k), box = (node, c, s, o = {}) => { const a = jointAt(node); return { node: n(node), type: 'box', c: [c[0] - a[0], c[1] - a[1], c[2] - a[2]], s, zone: 'armor', mult: 1, surface: 'armor', ...o }; };
    const mk = (name, phase, base, radius, boxes) => { const q = { id: `receiver_${name}`, name, phase, base, max: base, hp: base, alive: true, open: false, left: 0, strain: 0, node: n(name), boss: 'receiver', type: 'receiver', team: 'enemy', root: n(name), platform: this.arena.G, radius, blastRadius: 1, hitboxes: boxes, aimPoint: (o) => this.rig.at(name, o), onDamage: (d) => this._hit(q, d) }; this.parts.push(q); }, core = { surface: 'robot' };
    for (const k of COCKS) mk(k, 1, HP.cock, 1.2, [{ node: n(k), type: 'sphere', c: [0, 0, 0], r: 0.55, zone: 'part', mult: 1, ...core }]); for (const k of PUMPS) mk(k, 2, HP.pump, 1.8, [{ node: n(k), type: 'capsule', c: [0, 0.1, 0], r: 0.6, h: 1.7, zone: 'part', mult: 1, ...core }]); mk('drum', 3, HP.drum, 3.2, [{ node: n('receiver'), type: 'box', c: jointAt('drum'), s: [4.4, 2.6, 2.6], zone: 'core', mult: 1, ...core }]);
    const still = (id, node, radius, hitboxes, onDamage, team = 'enemy') => ({ id: `receiver_${id}`, name: 'The Receiver', type: 'receiver', boss: team === 'enemy' ? 'receiver' : undefined, team, alive: false, root: node, platform: this.arena.G, radius, hitboxes, onDamage });
    const plate = new Object3D(); plate.position.copy(this.arena.G.marker('tank').pos); plate.name = 'receiver_tank_plate'; this.arena.G.object3D.add(plate); plate.updateWorldMatrix(true, false);
    this.targets = { hull: { ...still('hull', n('slew'), 48, [box('slew', [0, 13.9, 0.6], [2.6, 2, 3.4]), box('slew', [0, 14, -2.3], [2.8, 1.8, 1.8]), { node: n('lantern'), type: 'sphere', c: [0, 0, 0], r: 0.85, zone: 'armor', mult: 1, surface: 'glass' }, box('grab', [0, 13.3, 24], [1.7, 1.6, 1.7])], () => this._spark()), aimPoint: (o) => o.copy(this.eyes) }, tank: still('tank', plate, 0.6, [{ node: plate, type: 'sphere', c: [0, 0, 0], r: 0.36, zone: 'plate', mult: 1, surface: 'metal' }], (d) => { if (d.team === 'player') this.drain(); return this._spark(); }, 'neutral') };
  }
  _arm() { for (const q of this.parts) if (q.alive) this.ctx.combat.register(q); for (const t of [this.targets.hull, this.targets.tank]) { t.alive = true; this.ctx.combat.register(t); } }
  _disarm() { for (const t of [...this.parts, this.targets.hull, this.targets.tank]) { t.alive = false; this.ctx.combat.unregister(t); } }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _hit(q, d) {
    if (!q.open || q.phase !== this.phase || !this.active || this.dying || d.team !== 'player') return this._spark(); const floor = q.phase === 3 ? (q.max * this.floorLeft) / 3 : 0, dealt = Math.min(d.amount, q.hp - floor); if (dealt <= 0) return this._spark(); q.hp -= dealt; this._flash(q); this._hurt(q.name, dealt, d.point);
    if (q.hp <= floor + 0.01) { q.hp = floor; if (q.phase === 3) { this.pierced = true; if (floor <= 0) q.alive = false; } else this.lose(q); } return { dealt, killed: !q.alive };
  }
  _flash(q) { const g = this.glow; if (q.phase === 1) g.cock[COCKS.indexOf(q.name)] = 2.2; else if (q.phase === 2) g.pump[PUMPS.indexOf(q.name)] = 2.2; else g.drum = Math.max(g.drum, 2.6); }
  _hurt(zone, amount, point) { this.calm = 0; const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('receiver:hurt', { zone, amount, point: (point ?? this.eyes).clone() }); }
  /** The plate of its own ballast tank. Does nothing while it is dead, or while it is staggered anyway. */ drain() { if (this.phase !== 3 || this.tank !== 'ready' || this.staggered || this.dying) return; this.tank = 'dead'; this.calm = 0; this.ctx.events.emit('receiver:tank', { pos: this.arena.G.markerWorld('tank') }); this.sound('receiver_tank', { pos: this.arena.G.markerWorld('tank'), volume: 1 }); this.shock = true; }
  /** A cock or an engine is gone. quiet: it has been gone for a while. */
  lose(q, quiet = false) {
    if (!q.alive) return; const { rig } = this, p = rig.at(q.name).clone(); if (!quiet) this.setOpen(q, false); q.alive = q.open = false; q.hp = q.left = 0; this.lost++; rig.lose(q.name); if (q.phase === 2) { const [x, y, z] = jointAt(q.name); this.gushes[q.name] = this.loop('smoke_column', { pos: this.arena.world(x, y, z), scale: 0.4, platform: this.arena.G }); } if (quiet) return;
    this.fx(q.phase === 1 ? 'cock_burst' : 'pump_burst', { pos: p, scale: 1, platform: this.arena.G, normal: q.phase === 1 ? new Vector3(Math.sign(jointAt(q.name)[0]), 0.1, 0) : UP.clone() }); this.boom(p, 'medium', 4); this.fx('spark_shower', { pos: p, scale: 1.6 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.jolt.kick(-4); this.tellPart(q.name, p); this.supply(true); this.temper = 0;
  }

  // ── the rest of the harbour
  /** Robots of its own, near the player but not on top of them. Falls back on the older types while the new ones do not exist. deck: over its own side. */
  call(type, { marker = null, deck = false, intro } = {}) {
    const { G } = this.arena, l = this.arena.player(), low = this.arena.basin?.state === 'low', go = (t, o) => { const warn = console.warn; try { console.warn = () => {}; return this.ctx.enemies.spawn(t, { platform: ROOM, tag: 'receiver', ...o }) ?? null; } catch { return null; } finally { console.warn = warn; } };
    const find = (re) => { let best = null, score = -1e9; for (const m of G.markers.values()) { if (!re.test(m.name)) continue; const d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z), s = -Math.abs(d - (deck ? 9 : 15)) + this.ctx.rng.next() * 8 - (d < 5 ? 20 : 0); if (s > score) { score = s; best = m.name; } } return best; };
    const FROM = { legger: [/^harbour_surface_/, 'surface'], diver: [deck ? /^deck_dive_/ : /^harbour_dive_/, 'dive'], drudge: [deck ? /^deck_hatch_/ : /^harbour_hatch_/, 'climb'] }[type] ?? [/^harbour_\d+$/, null]; if (type === 'legger' && low) type = 'drudge';
    const [re, how] = type === 'drudge' && FROM[1] === 'surface' ? [/^harbour_hatch_/, 'climb'] : FROM; let e = go(type, { marker: marker ?? find(re), ...((intro ?? how) ? { intro: intro ?? how } : {}) }); if (!e && FALLBACK[type]) { const [t, r, i] = FALLBACK[type]; e = deck ? go('drudge', { marker: find(/^deck_hatch_/), intro: 'climb' }) : go(t, { marker: find(r), ...(i ? { intro: i } : {}) }); } if (e) { e.sentAs = type; this.tell('crew', 'start', 0, e.root ? e.root.getWorldPosition(_w) : null, { type: e.type }); } return e;
  }
  count(type) { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e.tag === 'receiver' && (!type || e.type === type || e.sentAs === type)) n++; return n; }
  /** Anything of the enemy's that is in the way. test gets a place in the harbour, about the middle of the robot. */
  crush(test, amount, weapon) { const { G } = this.arena, now = this.script.now; for (const t of this.ctx.combat.targets) { if (!t.alive || t.team !== 'enemy' || t.boss || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); G.toLocal(_p.copy(_w), _p); if (!test(_p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: UP.clone(), dir: DROP.clone(), zone: 'body', weapon, team: 'neutral', source: 'receiver', type: 'melee', impulse: 14 }); } }
  /** Ammunition and a repair kit, near the player: on a quay or on its deck, never in the water. */
  supply(reward = false) {
    const { arena: A } = this, P = this.ctx.weapons.pickups; if (!P?.spawn) return; const hurt = this.ctx.player.health < 70, l = A.player().clone(), w = A.where(); let x = l.x, z = l.z; if (w !== 'deck' && w !== 'quay') { if (this.phase === 1) { x = (l.x < 0 ? -1 : 1) * 26; z = clamp(l.z, -20, 20); } else { x = 4; z = 7; } }
    let at = null; for (const [i, j] of [[0, -2.4], [0, 2.4], [2.4, 0], [-2.4, 0], [0, 0]]) if (A.clearAt(x + i, z + j, 0.8, 0.4)) { at = [x + i, z + j]; break; } if (!at) return; const drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(at[0] + i * 0.9, FLOOR + 1.2, at[1]) }); drop('ammo', 0); if (reward && hurt) drop('health', 1);
  }

  // ── effects and sound. The audio module answers receiver:* events by itself; sounds are played here only where no event says enough, and the loops.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */ loop(name, o) { const h = this.ctx.fx.spawn(name, o); if (h) this.fxs.add(h); return h; }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */ boom(pos, kind = 'medium', radius = 5) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'receiver', normal: UP.clone() }); }
  /** The water on its deck, when there is any. */
  _sheet() { if (this.ctx.headless) return; const m = (this.sheet = new Mesh(new PlaneGeometry(HULL[0] * 2 - 0.2, HULL[1] * 2 - 0.2, 8, 16), this.ctx.render?.water?.material?.({ tint: 0x05090b, foam: 0 }))); m.rotation.x = -Math.PI / 2; m.name = 'water_scuppers'; m.userData.water = true; m.visible = false; this.arena.G.object3D.add(m); }

  // ── every tick
  update(dt) {
    const { rig, glow: G } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } this.script.update(dt); if (this.active && !this.dying && !this.idle) this._mood(dt); W.pools(this, dt); this._basin(); this._parts(dt); if (this.shutting && P3.clearHouse(this, dt)) this.doors(false); this._look(dt); this._seen(); rig.update(dt); this._where(); this._beam(); this.flare = damp(this.flare, 0, 3, dt);
    G.lens = damp(G.lens, G.lensT * (this.staggered && !this.dying ? 0.45 : 1) + this.flare, 6, dt); G.small = damp(G.small, G.smallT, 3, dt); G.drum = damp(G.drum, this.part('drum').open ? 1.3 : G.drumT, 5, dt); G.tank = damp(G.tank, this.tank === 'ready' && this.phase === 3 ? 1 : 0, 6, dt); this._materials(); if (this.awake && !this.dead && !this.dying) this.voice ??= this.hum('receiver_loop', { node: rig.loc.center, volume: 0.6 });
    if (this.sheet) { this.sheet.visible = this.awash > 0.02; this.sheet.position.y = FLOOR + this.awash; }
  }
  /** Under a roof in the sections above nobody needs it drawn. */ _seen() { const p = this.ctx.player?.body.platform?.id; this.rig.show(this.awake || this.ctx.game.cinematic || !(p === 'wharf' || p === 'flight')); }
  _where() { this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); }
  /** Its lantern is a real lamp as well: a weak green cone that goes where it looks. */
  _beam() { const p = this.ctx.player?.eyePos; if (!p) return; if (this.awake && !this.dead) this.gaze.copy(p).sub(this.eyes).normalize(); this.beam ??= this.ctx.render?.canal?.add?.({ pos: this.eyes, dir: this.gaze, length: 60, angle: 46, color: GREEN, power: 1.5, level: 0 }) ?? null; if (this.beam) this.beam.level = this.dead || !this.awake ? 0 : Math.min(1.2, this.glow.lens ?? 0); }
  /** The lantern keeps the player in sight; idle, it goes slowly round. */
  _look(dt) { const { rig } = this; if (this.dead || this.dying) return; if (!this.awake) { rig.head.look += dt * 0.25; rig.tip.goal.a = Math.sin(rig.t * 0.05) * 0.5; return; } const l = this.arena.player(); rig.head.look = Math.atan2(l.x, l.z - 1); if (!rig.grab.own && !rig.tip.fixed && this.active) { const a = rig.head.look + 0.6; rig.tip.goal.a = rig.tip.a + Math.atan2(Math.sin(a - rig.tip.a), Math.cos(a - rig.tip.a)); } }
  /** In the first phase its pumps bring the basin back sooner than the by-wash would. */ _basin() { const B = this.arena.basin; if (!B) return; air.uLevel.value = Math.max(this.arena.G.position.y + B.level, air.uLevel.value - 0.002); if (this.phase === 1 && this.active && !this.idle && B.state === 'low' && !B.held) { const r = P1.REST[this.lost ? 1 : 0] / Math.min(1.1, this.ctx.difficulty.tempo); if (B.idle > r) B.idle = r; } }
  /** Cocks lie open while they are in the air, governors and the drum for as long as they were told. */
  _parts(dt) {
    const g = this.glow, { rig } = this, B = this.arena.basin, level = B ? B.level : 0.7;
    for (const q of this.parts) {
      if (q.phase === 1) { const i = COCKS.indexOf(q.name); if (q.strain > 0) q.strain -= dt; const up = q.alive && q.strain > 0; rig.rack[q.name].target = up ? 1 : 0; const y = jointAt(q.name)[1] + RACK * rig.rack[q.name].x, dry = q.alive && this.active && !this.dying && this.phase === 1 && y - 0.35 > level; if (dry !== q.open) this.setOpen(q, dry, dry ? (up ? q.strain : (B?.idle ?? 9) + 1) : 0); g.cock[i] = damp(g.cock[i], !q.alive ? 0 : q.open ? 1.2 : this.phase === 1 ? 0.25 : 0.04, 7, dt); continue; }
      if (q.open && q.left !== Infinity && (q.left -= dt) <= 0) this.setOpen(q, false); if (q.phase === 2) { const i = PUMPS.indexOf(q.name); rig.valve[q.name].target = q.open ? 1 : 0; g.pump[i] = damp(g.pump[i], !q.alive ? 0 : q.open ? 1.2 : this.phase === 2 ? 0.15 : 0.03, 7, dt); }
    }
  }
  /** Left alone it gets impatient: shorter pauses, more tags, more robots. And it never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 36 && this.temper < 3) { this.calm = 0; this.temper++; this.rig.jolt.kick(-4); this.tell('rage', 'start', 0); if (this.count() < 2 + this.temper) this.call('drudge', { deck: this.arena.where() === 'deck' }); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _materials() { const g = this.glow, L = lamps; if (!g.cock) return; L.uClock.value = this.rig.t; L.uLens.value = g.lens; L.uCock.value.fromArray(g.cock); L.uPump.value.fromArray(g.pump); L.uDrum.value = g.drum; L.uTank.value = g.tank; L.uLabels.value = g.labels; L.uSmall.value = g.small; air.uGlow.value = Math.min(1.8, g.lens); air.uGlowAt.value.copy(this.eyes); }

  // ── for tests and tuning
  /** Run one attack on its own: 'lot', 'sweep', 'tag', 'grab', 'ring', 'flood', 'swing' (the grab across the deck), 'open' (the house), 'crew' ({type}). Start with sandbox(phase). */
  attack(name, o = {}) { const f = name === 'open' ? P3.open(this, o) : name === 'crew' ? (function* (b) { b.call(o.type ?? 'legger', o); yield 0.1; })(this) : W[name]?.(this, o); return f ? this.script.run(f) : null; }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 1) { this._clear(); this.awake = this.active = true; this._arm(); this._setup(phase); this.phase = phase; this.idle = true; this._wake(); this.glow.lens = this.glow.small = 1; if (phase === 2) this.rig.pipe.reset(1); if (phase === 3) this.tank = 'ready'; for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._where(); return this; }
}
export { COCKS, PUMPS, RIG, gone };
export function create(ctx) { ctx.assets.loadModel('receiver/receiver'); return new Receiver(ctx); }
