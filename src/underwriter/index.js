// The Underwriter: the ship's trim gear, a pair of scales twenty-two metres across on a mast at the front of the trim deck, with a lantern for a face. It never leaves its mast; it weighs. It is fought with the guns, with the ship's own gas, and once from Lark's skiff.
// This module runs the fight and announces it with events. It hangs there whenever the ship is on stage; enter() wakes it; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js. What it does: swing.js (deck), broadside.js (against the skiff), ferry.js (Lark in phase 2), phase1.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/underwriter.md.
import { Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';
import { Script } from '../boss/script.js';
import { Arena, CELLS, FLOOR, G1, ROOM, SIDE } from './arena.js';
import { air, lamps } from './materials.js';
import { ARM, DOORS, DOWN, LINKS, NORMAL, PIVOT, RIG, Rig, SIDES, jointAt } from './rig.js';
import * as SW from './swing.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import * as BS from './broadside.js';
import { death, wrecked } from './finale.js';

/** Hit points on normal: one link of a pan, one belly door, the whole seal. */ export const HP = { link: 500, door: 600, seal: 2100 };
const LINE = { 1: 'Assessment', 2: 'Deductions', 3: 'Settlement' }, BRIEF = { spark_shower: 0.45, smoke_column: 4 }, FALLBACK = { rigger: 'drudge', adjuster: 'bulwark' };
const _v = new Vector3(), _w = new Vector3(), _p = new Vector3(), UP = new Vector3(0, 1, 0), DROP = new Vector3(0, 0.3, 1).normalize();

export class Underwriter {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.rig = new Rig(ctx); this.script = new Script('underwriter'); this.fxs = new Set(); this.sounds = new Set(); this.stones = []; this.pools = []; this.windows = null; /** Where the skiff was in the last tick. */ this.deck = { on: false, p: new Vector3() };
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false;
    /** Names for the HUD: everything there is, and what to shoot now. */ this.parts = [...LINKS, ...DOORS, 'seal']; this.targetParts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.glow = {}; this.kept = null;
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('underwriter/underwriter')); this.stones = SW.makeStones(this);
    /** Solid only while they are down on the deck: the pans, and the stem of the lantern, thinner than the seal so that shots get at that. */
    this.panCol = Object.fromEntries(SIDES.map((s) => [s, G.addCollider({ name: `underwriter_pan_${s}`, kind: 'pan', surface: 'metal', c: [(s === 'l' ? -1 : 1) * ARM, FLOOR + 0.6, PIVOT.z], s: [4, 1.2, 4], tags: ['dynamic'], enabled: false })])); this.headCol = G.addCollider({ name: 'underwriter_head', kind: 'lantern', surface: 'metal', c: [DOWN.x, FLOOR + 2.3, DOWN.z - 0.35], s: [1.3, 4.6, 0.9], tags: ['dynamic'], enabled: false });
    const on = (n, f) => ctx.events.on(n, f); on('cell:jet', (e) => e.on && e.platform === ROOM && this._vented(e)); on('player:aboard', () => { if (this.active) this.arena.peace = ctx.time.now + 2.5; /* nobody is thrown again the moment they are back */ });
    on('player:death', () => { if (this.active && !this.dying) this.kept = { links: this.links, doors: this.doors, seal: Math.ceil(this.sealLeft * 3 - 1e-6) / 3 }; }); on('run:start', () => (this.kept = null)); on('convoy:train', () => this._stage()); this._targets(); this.reset(); this._stage();
  }
  /** Is the ship on stage? */ get here() { return this.ctx.convoy.train === 7; }
  get cells() { return this.ctx.convoyArt?.cells ?? null; }
  _stage() { this.rig.show(this.here); if (!this.here) return; this.rig.update(1 / 60); this._where(); }

  // ── module interface
  /** Hang idle: the beam wanders about level, the lantern is shut. */
  park() { this._clear(); this.rig.update(1 / 60); this._where(); }
  /** One stroke of a bell, the beam comes round, the lamps light one after another round the ring, the shutter opens and the lantern looks for the player. Returns the seconds this takes; then it waits, watching, until start(). */
  enter({ seconds = 5, horn = seconds * 0.55 } = {}) { this.park(); this.awake = true; this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) {
    const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) this.script.stop(); else this._clear(); this.awake = this.active = true; this.reached = Math.max(this.reached, phase); this._arm(); if (!seen) this._setup(phase); this._resume(phase); this._wake(); this.level(); this.ctx.events.emit('underwriter:start', {}); this.script.run(this._fight(phase));
  }
  /** The wreck, at once: for starting the game behind the fight. */
  wreck() { this._clear(); this._setup(3); this.awake = this.dead = true; this.sealLeft = 0; this.solidHead(true); wrecked(this); this.targetParts = []; for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._where(); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. */
  get health() { if (this.dead || !this.links) return this.dead ? 0 : 1; const share = (o) => { const l = Object.values(o); return l.reduce((s, r) => s + clamp01(r.hp / r.max), 0) / l.length; }; return clamp01((share(this.links) + share(this.doors) + this.sealLeft) / 3); }

  _wake() { const g = this.glow; g.smallT = 1; g.ringN = 8; g.ringT = 0.8; g.glassT = 0.25; }
  _clear() {
    const { ctx, rig } = this; this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(0.1); this.pools.length = 0; for (const p of ctx.combat.projectiles) if (p.source === 'underwriter') p.alive = false; if (this.stones.length) SW.sweepStones(this, true); if (this.here && this.locks) this.unlockAll();
    rig.reset(); this.active = this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; this.targetParts = []; const hp = ctx.difficulty.health, mk = (n) => ({ hp: n * hp, max: n * hp, alive: true, open: 0, free: false }); this.links = Object.fromEntries(LINKS.map((k) => [k, mk(HP.link)])); this.doors = Object.fromEntries(DOORS.map((k) => [k, mk(HP.door)]));
    this.sealLeft = 1; this.floorLeft = 2; this.open = this.pierced = this.shock = this.idle = this.gassed = false; /** The side that is coming down or lying on the deck. */ this.tipping = null; this.tipped = { l: false, r: false }; this.lastTip = null; /** Cells whose panels it has locked. */ this.locks = {}; this.mine = null; this.lastArm = 'r'; this.hurtAt = -9; this.temper = this.calm = this.lost = this.left = 0; this.supplyT = 6; this.bumps = new WeakMap(); this.voice = null; this.flare = 0;
    Object.assign(this.glow, { ring: 0, ringT: 0, ringN: 8, glass: 0, glassT: 0, small: 0.3, smallT: 0.3, seal: 0, sealT: 0, hot: Object.fromEntries([...LINKS, ...DOORS].map((k) => [k, 0])) }); for (const t of Object.values(this.targets ?? {})) { ctx.combat.unregister(t); t.alive = false; } if (this.headCol) { this.solidHead(false); for (const s of SIDES) this.solidPan(s, false); } this._materials();
  }
  /** Stop every sound of its own. */ hush(fade = 1.5) { for (const s of this.sounds) s.stop?.(fade); this.sounds.clear(); this.voice = null; }
  _solid(c, on, hx, hz) { if (c.enabled === on) return; if (on && !this.arena.clearOf(c.center.x, c.center.z, hx, hz, c.aabb.max.y)) return; c.enabled = on; this.arena.G.refreshBounds(); }
  /** The lantern stands on the deck, or not. Nobody is shut in. */ solidHead(on) { this._solid(this.headCol, on, 0.65, 0.45); }
  /** A pan lies on the deck, or not. */ solidPan(s, on) { this._solid(this.panCol[s], on, 2, 2); }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this, false); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() {
    this.dying = true; this.targetParts = []; for (const t of Object.values(this.targets)) t.alive = false; this.arena.clear(); this.pools.length = 0; this.ctx.enemies.killAll?.('underwriter'); this.unlockAll(); this.ctx.events.emit('underwriter:dying', { pos: this.eyes.clone() }); yield* death(this);
    this.active = this.dying = false; this.dead = true; this.stagger(false); for (const t of Object.values(this.targets)) this.ctx.combat.unregister(t); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(); this.ctx.events.emit('underwriter:dead', {});
  }
  *_enter(T, horn) {
    const { rig, glow: g, ctx } = this, b = this; g.smallT = 1; g.ringN = 0; g.ringT = 0.8; rig.sway = 1; this.script.run((function* () { yield Math.max(0.05, horn); b.sound('writer_horn', { node: rig.loc.horn, volume: 1 }); rig.jolt.kick(-3); ctx.cameraRig.shake(0.15); })()); rig.slew.goal = 1.1; rig.slew.max = 1.2; this.sound('writer_servo', { node: rig.loc.center, volume: 1 }); yield T * 0.12;
    for (let i = 1; i <= 8; i++) { g.ringN = i; yield T * 0.055; } rig.tilt.goal = 0.16; yield T * 0.12; rig.square(1.2); rig.tilt.goal = -0.1; g.glassT = 0.7; rig.shutter.target = 0.55; yield T * 0.2; rig.tilt.goal = 0; for (;;) { const l = b.arena.player(); rig.head.look = clamp(Math.atan2(l.x - rig.head.p.x, l.z - rig.head.p.z), -1.2, 1.2); yield; }
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase) { if (phase >= 2) for (const k of LINKS) this._loseLink(k, true); if (phase >= 3) for (const k of DOORS) this._loseDoor(k, true); this.rig.update(1 / 60); }
  /** Again after the player has died: what was broken stays broken, and the rest keeps its damage: nobody has to do anything twice. */
  _resume(phase) { const k = this.kept; this.kept = null; if (!k) return; const back = (now, was, lose) => { for (const n in now) if (now[n].alive) { if (!was[n].alive) lose(n); else now[n].hp = now[n].max * clamp01(was[n].hp / was[n].max); } }; if (phase === 1) back(this.links, k.links, (n) => this._loseLink(n, true)); else if (phase === 2) back(this.doors, k.doors, (n) => this._loseDoor(n, true)); else this.sealLeft = clamp(k.seal, 1 / 3, 1); }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = this.calm = 0; this.ctx.events.emit('underwriter:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */ gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under 0.9 s. */ windup(s) { return Math.max(0.9, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('underwriter:attack', { ...extra, name, stage, time, pos: (pos ?? this.eyes).clone() }); }
  part(name, pos) { this.ctx.events.emit('underwriter:part', { name, pos: pos.clone() }); }
  stagger(on) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('underwriter:stagger', { on }); }

  // ── the ship
  /** How the beam hangs with what is on it: the heavier side a little lower. */ level() { const m = (s) => (this.rig.arms[s].bare ? 0 : 1); this.rig.tilt.goal = (m('r') - m('l')) * 0.13; }
  /** Lock the panel of a cell, or let it go. */
  lock(id, on) { if (!!this.locks[id] === on && this.cells?.get?.(ROOM, id)?.locked === on) return; this.locks[id] = on; this.cells?.lock?.(ROOM, id, on); if (this.active) this.ctx.events.emit('underwriter:lock', { cell: id, on, pos: this.arena.world(...this.arena.G.marker(`panel_${id}`).p) }); }
  lockSide(s, on) { for (const id of CELLS) if (SIDE[id] === s) this.lock(id, on); }
  unlockAll() { for (const id of CELLS) if (this.locks[id]) this.lock(id, false); }
  /** Gas has been let out somewhere: the ship sags on that side, or a door loses its leaves, or it goes right across the lantern. */
  _vented(e) {
    if (this.dying) return; const n = e.cell; if (n[0] === 'h') { if (this.active && this.phase === 2) this._blown(`door_${n[1]}`); return; } const s = SIDE[n]; if (!s || n === this.mine) return; const pos = this.arena.world(this.rig.arms[s].q * ARM, FLOOR, PIVOT.z).clone();
    if (this.phase === 3) { if ((n === 'c3' || n === 'c4') && e.by === 'player') this.jolt(); return; } if (this.active && this.phase === 1 && !this.rig.arms[s].bare && !this.tipping) { this.lastTip = s; this.ctx.events.emit('underwriter:tip', { side: s, pos }); this.script.run(P1.tip(this, s)); return; }
    this.rig.tilt.v += this.rig.arms[s].q * 0.5; if (this.active && !this.tipping) this.ctx.events.emit('underwriter:tip', { side: s, pos });
  }
  /** Phase 3: a jet has gone right across the lantern. Does nothing while the seal is open anyway. */
  jolt() { if (this.phase !== 3 || this.staggered || this.dying) return; this.calm = 0; this.shock = true; }
  /** The jet of a flank cell has torn the leaves off a door: it stays open, and has taken a knock. */
  _blown(k) { const r = this.doors[k]; if (!r?.alive || r.free) return; const p = this.rig.at(k).clone(); r.free = true; r.open = Infinity; this.rig.tear(k); this.fx('door_burst', { pos: p, scale: 0.8, platform: this.arena.G }); this.boom(p, 'medium', 4); this.rig.jolt.kick(-4); this.ctx.events.emit('underwriter:open', { name: k, on: true, time: Infinity, pos: p }); this._doorHit(k, r.max * 0.25, p); }
  *_reel(s) { this.stagger(true); const r = this.glow.ringT; this.glow.ringT *= 0.25; yield s; if (this.dying) return; this.glow.ringT = Math.max(r, 0.8); if (!this.open && !this.tipping) this.stagger(false); }

  // ── things that can be shot
  linksLeft() { return LINKS.filter((k) => this.links[k].alive); } doorsLeft() { return DOORS.filter((k) => this.doors[k].alive); }
  _opened(name, r, seconds) { const T = seconds / Math.min(1, this.ctx.difficulty.tempo); r.open = T; this.ctx.events.emit('underwriter:open', { name, on: true, time: T, pos: this.rig.at(name).clone() }); return T; }
  /** Both links of a pan lie open. */ openPan(s, seconds) { if (this.dying) return; for (const k of [`link_${s}1`, `link_${s}2`]) { const r = this.links[k]; if (r.alive && r.open < seconds) this._opened(k, r, seconds); } }
  openDoor(k, seconds) { const r = this.doors[k]; if (r.alive && !r.free && !this.dying) this._opened(k, r, seconds); }
  _targets() {
    const n = (k) => this.rig.get(k), rb = (node, c, s, o = {}) => { const a = jointAt(node); return { node: n(node), type: 'box', c: [c[0] - a[0], c[1] - a[1], c[2] - a[2]], s, zone: 'armor', mult: 1, surface: 'armor', ...o }; }, core = { zone: 'core', surface: 'robot', enabled: false };
    const T = (this.targets = {}), mk = (id, node, radius, hitboxes, onDamage, aim) => (T[id] = { id: `underwriter_${id}`, name: 'The Underwriter', type: 'underwriter', boss: true, team: 'enemy', alive: false, root: n(node), platform: this.arena.G, radius, hitboxes, onDamage, aimPoint: aim, blastRadius: 1 });
    mk('hull', 'slew', 60, [rb('beam', [0, 19.4, -4], [21.2, 1.1, 0.9]), rb('hood', [0, 16.6, -4], [2.4, 3.2, 2.4], { surface: 'glass' }), rb('seal', [0, 14.75, -4], [2.6, 0.3, 2.6], { part: 'seal' }), ...SIDES.map((s) => { const x = (s === 'l' ? -1 : 1) * ARM; return rb(`pan_${s}`, [x, 6.5, -4], [4, 1.1, 4], { part: s }); })], () => this._spark(), (o) => o.copy(this.eyes));
    for (const k of LINKS) { const [x, y, z] = jointAt(k); mk(k, k, 1.6, [rb(k, [x, y, z], [0.95, 1.05, 0.95], { part: 'sleeve' }), { node: n(k), type: 'sphere', c: [0, 0, 0], r: 0.6, part: 'works', ...core, mult: 1 }], (d) => this._linkHit(k, d.hitbox?.part === 'works' || (d.type === 'explosive' && this.links[k].open > 0) ? d.amount : 0, d.point), (o) => this.rig.at(k, o)); }
    for (const k of DOORS) { const c = jointAt(k), s = Math.sign(c[0]), o = [s * NORMAL[0], NORMAL[1]]; mk(k, k, 4, [{ node: n(k), type: 'box', c: [o[0] * 0.1, o[1] * 0.1, 0], s: [2.9, 2.5, 4.4], part: 'leaves', zone: 'armor', mult: 1, surface: 'armor' }, { node: n(k), type: 'box', c: [o[0] * 0.15, o[1] * 0.15, 0], s: [2.8, 2.4, 4.2], part: 'works', ...core, mult: 1 }], (d) => this._doorHit(k, d.hitbox?.part === 'works' || (d.type === 'explosive' && this.doors[k].open > 0) ? d.amount : 0, d.point), (q) => { this.rig.at(k, q); q.x += o[0] * 0.8; q.y += o[1] * 0.8; return q; }); }
    mk('seal', 'seal', 2.4, [rb('seal', [0, 14.6, -4], [2.5, 0.6, 2.5], { ...core, mult: 1 })], (d) => this._sealHit(d), (o) => this.rig.at('seal', o));
  }
  _arm() { for (const t of Object.values(this.targets)) { t.alive = true; this.ctx.combat.register(t); } }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _linkHit(k, amount, point) { const r = this.links[k]; if (!r.alive || this.phase !== 1 || !(r.open > 0) || !amount) return this._spark(); r.hp -= amount; this.glow.hot[k] = 2.2; this._hurt(k, amount, point); if (r.hp <= 0) this._loseLink(k); return { dealt: amount, killed: !r.alive }; }
  _doorHit(k, amount, point) { const r = this.doors[k]; if (!r.alive || this.phase !== 2 || !(r.open > 0) || !amount) return this._spark(); r.hp -= amount; this.glow.hot[k] = 2.2; this._hurt(k, amount, point); if (r.hp <= 0) this._loseDoor(k); return { dealt: amount, killed: !r.alive }; }
  _sealHit(d) { if (!this.open || this.phase !== 3) return this._spark(); const least = this.floorLeft / 3; this.sealLeft = Math.max(least, this.sealLeft - d.amount / (HP.seal * this.ctx.difficulty.health)); this.glow.seal = Math.max(this.glow.seal, 3); this._hurt('seal', d.amount, d.point); if (this.sealLeft <= least + 1e-6) { this.sealLeft = least; this.open = false; this.pierced = true; return { dealt: d.amount, killed: least <= 0 }; } return { dealt: d.amount, killed: false }; }
  _hurt(zone, amount, point) { this.calm = 0; const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('underwriter:hurt', { zone, amount, point: (point ?? this.eyes).clone() }); }
  /** A link has parted: the pan hangs crooked from the other. When both have, it goes over the side. */
  _loseLink(k, quiet = false) {
    const r = this.links[k], { rig } = this, s = k[5]; if (!r.alive) return; r.alive = false; r.hp = r.open = 0; if (this.targets) this.targets[k].alive = false; this.targetParts = this.targetParts.filter((p) => p !== k); const p = rig.at(k).clone(), gone = !this.links[`link_${s}1`].alive && !this.links[`link_${s}2`].alive; rig.part(k); this.lost++; if (gone) { this.solidPan(s, false); rig.lose(s, quiet); if (!this.tipping) this.level(); } if (quiet) return;
    this.fx('link_burst', { pos: p, scale: 1, platform: this.arena.G }); this.boom(p, 'medium', 4); this.fx('spark_shower', { pos: p, scale: 1.6 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.jolt.kick(-4); if (gone) { this.sound('writer_pan_fall', { node: rig.get(`pan_${s}`), volume: 1 }); rig.tilt.v -= rig.arms[s].q * 1.2; } this.part(k, p); this.supply(true); this.temper = 0; if (!this.dying && this.linksLeft().length) this.script.run(this._reel(1.2));
  }
  /** A door is gone, works and all, and with it a quarter of what it had left to drop. */
  _loseDoor(k, quiet = false) {
    const r = this.doors[k], { rig } = this; if (!r.alive) return; r.alive = false; r.hp = r.open = 0; if (this.targets) this.targets[k].alive = false; this.targetParts = this.targetParts.filter((p) => p !== k); const p = rig.at(k).clone(); rig.tear(k); if (quiet) return;
    this.fx('door_burst', { pos: p, scale: 1.3, platform: this.arena.G }); this.boom(p, 'medium', 5); this.loop('smoke_column', { pos: p, scale: 0.5, platform: this.arena.G }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 60 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.jolt.kick(-4); this.part(k, p); this.supply(true); this.temper = 0; if (!this.dying && this.doorsLeft().length) this.script.run(this._reel(1));
  }

  // ── the rest of the deck
  /** Robots of its own, at a hatch, a line or the place farthest from the player. Falls back on the older types while the new ones do not exist. */
  call(type, { marker = null, intro = 'drop' } = {}) {
    const { G } = this.arena, go = (t, o) => { const warn = console.warn; try { console.warn = () => {}; return this.ctx.enemies.spawn(t, { platform: ROOM, tag: 'underwriter', ...o }) ?? null; } catch { return null; } finally { console.warn = warn; } };
    if (!marker) { const l = this.arena.player(), re = type === 'adjuster' ? /^bow_heavy/ : type === 'rigger' ? /^bow_(up_)?\d+$/ : /^bow_(\d+|drop_\d+)$/; let best = -1; for (const m of G.markers.values()) if (re.test(m.name) && !this.stones.some((s) => s.on && Math.hypot(s.x - m.pos.x, s.z - m.pos.z) < 1.6)) { const d = Math.min(26, Math.hypot(m.pos.x - l.x, m.pos.z - l.z)) + this.ctx.rng.next() * 6; if (d > best && d > 9) { best = d; marker = m.name; } } marker ??= 'bow_10'; if (/_drop_/.test(marker)) intro = undefined; }
    const o = { marker, ...(intro && intro !== 'fly' ? { intro } : {}) }, e = go(type, o) ?? (FALLBACK[type] ? go(FALLBACK[type], o) : null); if (e) this.tell('crew', 'start', 0, G.markerWorld(marker, _w), { type: e.type }); return e;
  }
  count(type) { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e.tag === 'underwriter' && (!type || e.type === type || e.type === FALLBACK[type])) n++; return n; }
  /** Anything of the enemy's that is in the way. test gets a place in the section, about the middle of the robot. */
  crush(test, amount, weapon) { const { G } = this.arena, now = this.script.now; for (const t of this.ctx.combat.targets) { if (!t.alive || t.team !== 'enemy' || t.boss || t.platform !== G || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); G.toLocal(_p.copy(_w), _p); if (!test(_p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: UP.clone(), dir: DROP.clone(), zone: 'body', weapon, team: 'neutral', source: 'underwriter', type: 'melee', impulse: 14 }); } }
  /** Ammunition and a repair kit, near the player: on the deck, or on Lark's. */
  supply(reward = false) {
    const { arena: A } = this, P = this.ctx.weapons.pickups; if (!P?.spawn) return; const w = A.where(), hurt = this.ctx.player.health < 70; if (w === 'over') return;
    if (w === 'skiff') { const K = A.skiff.platform, drop = (kind, m) => P.spawn({ kind, platform: K, pos: K.toWorld(K.marker(m).pos.clone().setY(0.6)) }); if ((P.list ?? []).filter((q) => (q.platform?.id ?? q.platform) === K.id).length > 2) return; drop('ammo', 'skiff_ammo'); if (reward && hurt) drop('health', 'skiff_health'); return; }
    const l = A.player().clone(), y = l.y > G1 + 4 ? l.y : l.y > G1 - 1 ? G1 : FLOOR; let x = clamp(l.x * 0.9, -17, 17), z = clamp(l.z + (l.z > 0 ? -2.5 : 2.5), -26, 30); if (y !== FLOOR || !A.clearAt(x, z, y, 0.8)) { x = l.x; z = l.z; } const drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(x + i * 0.9, y + 1.6, z) }); drop('ammo', 0); if (reward) { drop('ammo', 1); if (hurt) drop('health', -1); }
  }

  // ── effects and sound. The audio module answers underwriter:* events by itself; sounds are played here only where no event says enough, and the loops.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */ loop(name, o) { const h = this.ctx.fx.spawn(name, o); if (h) this.fxs.add(h); return h; }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */ boom(pos, kind = 'medium', radius = 5) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'underwriter', normal: UP.clone() }); }

  // ── every tick
  update(dt) {
    const { rig, glow: G } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } BS.carry(this); this.script.update(dt); if (this.active && !this.dying && !this.idle) this._mood(dt); SW.pools(this, dt); this._parts(dt); this._seen(); rig.update(dt); this._where();
    G.ring = damp(G.ring, G.ringT + this.flare, 6, dt); G.glass = damp(G.glass, G.glassT + this.flare * 1.4, 7, dt); G.small = damp(G.small, G.smallT, 3, dt); G.seal = damp(G.seal, G.sealT, 5, dt); this._materials(); if (this.awake && !this.dead && !this.dying) this.voice ??= this.hum('writer_loop', { node: rig.loc.center, volume: 0.6 });
  }
  /** It is one big skinned model: nobody inside the ship needs it drawn. */
  _seen() { const p = this.ctx.player?.body.platform?.id; this.rig.show(this.awake || this.ctx.game.cinematic || !(p === 'stern' || p === 'keel')); }
  _where() { this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); }
  /** Sleeves and leaves open and shut. */
  _parts(dt) {
    const g = this.glow, { rig } = this, tick = (r, name) => { if (!(r.open > 0) || r.free) return; r.open -= dt; if (r.open <= 0) { r.open = 0; if (r.alive) this.ctx.events.emit('underwriter:open', { name, on: false, time: 0, pos: rig.at(name).clone() }); } };
    for (const k of LINKS) { const r = this.links[k]; tick(r, k); rig.cover[k].target = r.open > 0 ? 1 : 0; g.hot[k] = damp(g.hot[k], !r.alive ? 0 : r.open > 0 ? 1.2 : this.phase === 1 ? 0.1 : 0.02, 7, dt); const [sleeve, works] = this.targets[k].hitboxes; works.enabled = r.open > 0; sleeve.enabled = !works.enabled; }
    for (const k of DOORS) { const r = this.doors[k]; tick(r, k); if (r.alive && !r.free) rig.leaf[k].target = r.open > 0 ? 1 : 0; g.hot[k] = damp(g.hot[k], !r.alive ? 0 : r.open > 0 ? 1.2 : r.busy ? 0.7 : this.phase === 2 ? 0.12 : 0.02, 7, dt); const [leaves, works] = this.targets[k].hitboxes; works.enabled = r.open > 0; leaves.enabled = !works.enabled; }
    this.targets.seal.hitboxes[0].enabled = this.open; for (const h of this.targets.hull.hitboxes) if (h.part) h.enabled = h.part === 'seal' ? !this.open : !rig.arms[h.part].bare; if (this.phase === 1 && !this.tipping) rig.head.look = clamp(Math.atan2(this.arena.player().x - rig.head.p.x, this.arena.local.z - rig.head.p.z), -2.6, 2.6);
  }
  /** Left alone it gets impatient: shorter pauses, more wax, more robots. And it never lets the player run out of ammunition. */
  _mood(dt) {
    if (this.phase !== 2 || P2.riding(this)) this.calm += dt; if (this.calm > 36 && this.temper < 3) { this.calm = 0; this.temper++; this.rig.jolt.kick(-4); this.tell('rage', 'start', 0); if (this.phase !== 2 && this.count() < 2 + this.temper) this.call('drudge'); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _materials() { const g = this.glow, L = lamps, h = g.hot; L.uClock.value = this.rig.t; L.uRing.value = g.ringN; L.uRingK.value = g.ring; L.uGlass.value = g.glass; L.uLink.value.set(h.link_l1, h.link_l2, h.link_r1, h.link_r2); L.uDoor.value.set(h.door_1, h.door_2, h.door_3, h.door_4); L.uSeal.value = g.seal; L.uSmall.value = g.small; air.uGlow.value = Math.min(1.6, g.ring * (g.ringN / 8) * 0.45 + g.seal * 0.2); air.uGlowAt.value.copy(this.eyes); }

  // ── for tests and tuning
  /** Run one attack on its own: 'block', 'sweep', 'stamp', 'fan', 'vents', 'beam', 'ring', 'open', 'doors' ({door}), 'tip' ({side}), 'broadside', 'deckBeam', 'rake', 'crew'. Start with sandbox(phase). */
  attack(name, o = {}) {
    const f = name === 'doors' ? P2.door(this, o.door ?? 'door_1', o) : name === 'tip' ? P1.tip(this, o.side ?? 'l') : name === 'crew' ? (function* (b) { b.call(o.type ?? 'rigger', o); yield 0.1; })(this) : (P3[name] ?? SW[name] ?? BS[name])(this, o); return this.script.run(f);
  }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 1) {
    this._clear(); this.awake = this.active = true; this._arm(); this._setup(phase); this.phase = phase; this.idle = true; this._wake(); this.level(); if (phase === 2) this.rig.slide.reset(1); if (phase === 3) { const { rig } = this; rig.head.p.copy(DOWN); rig.head.goal.copy(DOWN); rig.shutter.reset(1); this.glow.ringT = this.glow.glassT = 1; this.solidHead(true); } this.targetParts = phase === 1 ? this.linksLeft() : phase === 2 ? this.doorsLeft() : []; for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._where(); return this;
  }
}
export { DOORS, LINKS, RIG };
export function create(ctx) { ctx.assets.loadModel('underwriter/underwriter'); return new Underwriter(ctx); }
