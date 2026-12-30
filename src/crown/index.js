// The Crown: eight gilded arches, a canopy, ermine, and nobody inside. The company has been dissolved, says the order, so the Crown is seeing to it that it dissolves; it hangs in the tower of the minster with every gutter in its hand. Under the gilt it is salt itself. It is fought with the guns and with its own rain.
// This module runs the fight and announces it with events. It hangs asleep under the vault whenever the minster is on stage; enter() wakes it; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js, drive.js. What it does: attacks.js, phase1.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/crown.md.
import { Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';
import { MELT } from '../world/layout.js';
import { Script } from '../boss/script.js';
import { ALTAR, Arena, FACE, FLOOR, MID, ROOM } from './arena.js';
import { lamps } from './materials.js';
import { Drive, HULL } from './drive.js';
import { ARCHES, RIBS, RIG, Rig } from './rig.js';
import * as K from './attacks.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { death, wrecked } from './finale.js';

/** Hit points on normal: one rib of the canopy, one plate of salt (which takes MELTS times what a bullet does), the whole of the vacancy. */ export const HP = { rib: 340, arch: 1020, vacancy: 1080 }, MELTS = 3;
const LINE = { 1: 'In state', 2: 'In person', 3: 'In abeyance' }, BRIEF = { spark_shower: 0.45, smoke_column: 4 };
/** Where its people come in, and what to send while the new ones do not exist. */ const FROM = { verger: [/^crossing_drop_/, null], mason: [/^crossing_mason/, null] }, FALLBACK = { verger: ['drudge', /^crossing_hatch_/, 'climb'], mason: ['bulwark', /^crossing_heavy/, null] };
const _w = new Vector3(), _p = new Vector3(), UP = new Vector3(0, 1, 0), DROP = new Vector3(0, 0.3, 1).normalize();

export class Crown {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.drive = new Drive(this.arena.keel); this.rig = new Rig(ctx, this.arena, this.drive); this.script = new Script('crown'); this.fxs = new Set(); this.sounds = new Set();
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false; /** Seconds after which a part breaks by itself (0: only when it is shot), for bots and for looking at the rest of the game. */ this.auto = 0; this.autoT = 0;
    /** Everything there is to break: {name, phase, hp, max, alive, open, ...a combat target}. */ this.parts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.glow = {}; this.kept = null; /** Its canopy keeps the wet off whatever is under it (core/melt.js). */ this.cover = { x: 0, y: 0, z: 0, r: 7.4, on: false };
  }
  init() {
    const { ctx, rig, arena: { G } } = this; rig.build(ctx.assets.scene('crown/crown'));
    /** What stops a bullet: the band and what hangs from it. Nobody bumps into it, they are put aside (_aside), because it comes down on people. */ this.hull = [0, 1].map((i) => { const c = G.addCollider({ name: `crown_hull_${i + 1}`, kind: 'crown', surface: 'gilt', solid: false, tags: ['dynamic'], enabled: false, c: [0, FLOOR, 0], s: [HULL.r * 1.75, 1, HULL.r * 1.75] }); c.rotated = true; return c; });
    const on = (n, f) => ctx.events.on(n, f); on('spout:ping', (e) => { if (e.platform === ROOM && e.by === 'player') this.pinged = e.spout; }); on('load:land', (e) => { if (e.platform === ROOM && this.active && !this.dying && this.phase === 2 && P2.struck(this, e.pos)) this.calm = 0; });
    on('player:death', () => { if (this.active && !this.dying) this.kept = this.parts.map((q) => (q.phase === 3 ? Math.ceil((q.hp / q.max) * 3 - 1e-6) / 3 : q.hp / q.max)); }); on('run:start', () => (this.kept = null)); on('convoy:train', () => this._stage()); this._targets(); ctx.physics.melt.covers.add(this.cover); this.reset(); this._stage();
  }
  /** Is the minster on stage? */ get here() { return this.ctx.convoy.train === 11; }
  get works() { return this.ctx.convoyArt; }
  _stage() { this.rig.show(this.here); if (!this.here) { this._clear(); this._solid(false); } else this._solid(true); this.rig.update(1 / 60); this._where(); }

  // ── module interface
  /** Hang asleep under the vault, the lamps out. */ park() { this._clear(); this.rig.update(1 / 60); this._where(); }
  /** A fanfare, one trumpet short; the lamps come up, and it comes down on its chains over the player's end of the floor and looks at them. Returns the seconds this takes; then it hangs there until start(). */
  enter({ seconds = 5, horn = seconds * 0.1 } = {}) { this.park(); this.awake = true; this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) { const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) this.script.stop(); else this._clear(); this.awake = this.active = true; this._solid(true); this.reached = Math.max(this.reached, phase); this._arm(); this._setup(phase, seen); this._resume(phase); this._wake(); this.ctx.events.emit('crown:start', {}); this.script.run(this._fight(phase)); }
  /** What is left of it, at once: for starting the game behind the fight. */
  wreck() { this._clear(); for (const q of this.parts) { q.hp = 0; q.alive = false; } this.awake = this.dead = true; this.phase = 3; wrecked(this); this._solid(false); for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._where(); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. In the second five plates of the eight are enough. */
  get health() { if (this.dead) return 0; if (!this.parts.length) return 1; const lost = (p) => this.parts.filter((q) => q.phase === p).map((q) => 1 - clamp01(q.hp / q.max)).sort((a, b) => b - a), sum = (a) => a.reduce((s, v) => s + v, 0); return clamp01(1 - (sum(lost(1)) / 4 + sum(lost(2).slice(0, P2.BARE.need)) / P2.BARE.need + sum(lost(3))) / 3); }
  /** Is there anything to shoot now? */ get open() { return this.parts.some((q) => q.open); }
  /** What this phase is about and still stands. */ get targetParts() { return this.active && !this.dying ? this.parts.filter((q) => q.alive && q.phase === this.phase) : []; }
  /** How many plates of the second phase have gone. */ get broken() { return this.parts.filter((q) => q.phase === 2 && !q.alive).length; }

  _wake() { this.glow.lampT = 0.8; }
  _clear() {
    const { ctx, rig } = this; this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(0.1); for (const p of ctx.combat.projectiles) if (p.source === 'crown') p.alive = false; this.unlock(); if (this.bare) this.roof(true);
    this.drive.hang(); rig.reset(); this.active = this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; const hp = ctx.difficulty.health; for (const q of this.parts) { q.max = q.hp = q.base * hp; q.alive = true; q.open = false; q.left = q.again = 0; if (q.lit) this.end(q.lit); q.lit = null; ctx.combat.unregister(q); }
    for (const t of this.plates ?? []) { t.alive = false; ctx.combat.unregister(t); } this.floorLeft = 2; this.pierced = this.shock = this.used = this.idle = this.busy = false; /** 'ready' or 'dead': the amber plates of the last awnings. */ this.plate = 'dead'; /** The spout that was used last. */ this.pinged = null; this.hurtAt = -9; this.temper = this.calm = this.lost = this.autoT = 0; /** How often water or a load has got it; how often under cloth. */ this.hits = this.fooled = 0; this.sheltered = null; this.wetT = -99; this.turn = 1; this.look = null; this.supplyT = 6; this.bumps = new WeakMap(); this.voice = null; this.flare = 0;
    Object.assign(this.glow, { lamp: 0, lampT: 0, core: 0, coreT: 0, rib: [0, 0, 0, 0], plate: new Float32Array(8) }); if (this.hull) this._solid(this.here); this._materials();
  }
  /** Stop every sound of its own. */ hush(fade = 1.5) { for (const s of this.sounds) s.stop?.(fade); this.sounds.clear(); this.voice = null; }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this, false); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() {
    this.dying = true; for (const q of this.parts) { q.alive = false; q.open = false; } for (const t of this.plates) t.alive = false; this.arena.clear(); this.ctx.enemies.killAll?.('crown'); this.unlock(); this.ctx.events.emit('crown:dying', { pos: this.eyes.clone() }); yield* death(this);
    this.active = this.dying = false; this.dead = true; this.stagger(false); this._disarm(); this._solid(false); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(); this.ctx.events.emit('crown:dead', {});
  }
  *_enter(T, horn) {
    const { rig, drive: D, glow: g, arena: A } = this, b = this; this.script.run((function* () { yield Math.max(0.05, horn); b.sound('crown_horn', { node: rig.loc.horn, volume: 1 }); b.flare = 1.4; rig.jolt.kick(-3); })()); yield T * 0.18; g.lampT = 0.8; const hum = this.hum('crown_chain_loop', { node: rig.loc.center, volume: 0.9 }); D.raise(A.keel.up - 1.6, (A.keel.top - A.keel.up) / (T * 0.3)); D.to(MID[0], MID[1] + 6, 7 / (T * 0.4)); this.look = 'player';
    yield T * 0.6; b.flare = 1.6; rig.jolt.kick(-5); this.ctx.cameraRig.shake(0.2, { pos: b.center, radius: 40 }); D.raise(A.keel.up, 2); this.end(hum); this.look = null;
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase, seen = false) { const { drive: D, rig, arena: A } = this; for (const q of this.parts) if (q.phase < phase) this.lose(q, true); if (phase === 1 && !seen) D.put(MID[0], MID[1], A.keel.up); if (phase > 1) { rig.tear(true); D.put(MID[0], MID[1], 0); } if (phase > 2) { rig.strip(true); this.look = null; } rig.update(1 / 60); this._follow(); if (phase > 1) this._aside(9); }
  /** Again after the player has died: what was broken stays broken, and the rest keeps its damage: nobody has to do anything twice. */
  _resume(phase) { const k = this.kept; this.kept = null; if (k) this.parts.forEach((q, i) => { if (q.phase !== phase || !q.alive) return; if (q.phase === 3) q.hp = q.max * clamp(k[i], 1 / 3, 1); else if (k[i] <= 0) this.lose(q, true); else q.hp = q.max * k[i]; }); }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = this.calm = 0; this.ctx.events.emit('crown:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */ gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under a second. */ windup(s) { return Math.max(1, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('crown:attack', { ...extra, name, stage, time, pos: (pos ?? this.eyes).clone() }); }
  tellPart(name, pos) { this.ctx.events.emit('crown:part', { name, pos: pos.clone() }); }
  stagger(on, time = 0) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('crown:stagger', { on, time }); }

  // ── the crossing, the water
  /** The spout that was used last does not answer any more; the one before it does again. */ lockOne() { const all = this.arena.G.def.spouts.map((q) => q.id), n = this.pinged && this.pinged !== this.locked ? this.pinged : all[(all.indexOf(this.locked) + 1) % all.length]; this.unlock(); this.locked = n; this.works.spouts.lock(ROOM, n, true); }
  unlock() { if (!this.locked) return; const n = this.locked; this.locked = null; this.works.spouts?.lock?.(ROOM, n, false); }
  /** The roof of the crossing, there or gone: without it everything of salt that is left melts six times as fast. */ roof(on) { this.bare = !on; this.works?.stones?.deluge?.(ROOM, on ? 0 : MELT.deluge); }
  /** Cloth over a place where it wants to hang: it goes through it. */ clearCloth(x, z) { for (const c of this.works.awnings.list) { const b = c.def.box; if (c.platform === ROOM && c.state === 'out' && x > b[0] - 5 && x < b[2] + 5 && z > b[1] - 5 && z < b[3] + 5) this.works.awnings.tear(ROOM, c.id); } }
  /** A plate loses its gilt for so long. */ flake(q, seconds, cause, by = null) { if (!q.alive || q.open || this.phase !== 2 || this.dying) return; this.hits++; this.calm = 0; if (cause !== 'seal') this.sound('crown_canopy_sag', { pos: this.rig.at(q.name), volume: 0.4 }); this.setOpen(q, true, seconds, { cause, by }); }

  // ── what one bumps into
  _solid(on) { if (!this.hull) return; for (const c of this.hull) c.enabled = on; if (on) this._follow(); }
  /** Hanging, only its band is in the way of a bullet, and its iron frame lets one see into the middle. */
  _follow() { const D = this.drive, up = D.keel > 2, y0 = up ? 2.2 : 0, y1 = this.phase === 3 ? HULL.frame : HULL.band; this.hull.forEach((c, i) => { c.center.set(D.x, FLOOR + D.keel + (y0 + y1) / 2, D.z); c.half.y = (y1 - y0) / 2; c.half.x = c.half.z = (up ? 0.72 : 0.85) * HULL.r; c.quat.setFromAxisAngle(UP, D.yaw + (i * Math.PI) / 4); c.refresh(); }); }
  /** Whoever is where it stands or comes down is moved out from under it, quickly but not at once: at most v metres a second. */
  _aside(v = 14, dt = 1) {
    const { arena: A, drive: D } = this, b = A.P?.body; if (!b || !A.P.alive || A.P.mounted || D.keel > 1.6 || (this.ctx.game.cinematic && !this.active)) return; const l = A.player(), dx = l.x - D.x, dz = l.z - D.z, d = Math.hypot(dx, dz), R = HULL.r + b.radius + 0.05; if (d >= R || l.y < FLOOR - 1 || l.y > FLOOR + 3) return;
    const a0 = d > 0.05 ? Math.atan2(dx, dz) : 0, m = Math.min(v * dt, R - d); for (const t of [0, 0.4, -0.4, 0.9, -0.9, 1.5, -1.5]) { const x = l.x + Math.sin(a0 + t) * m, z = l.z + Math.cos(a0 + t) * m; if (!A.in(x, z)) continue; A.world(x, l.y + 0.01, z, _w); if (this.ctx.physics.overlapsCapsule(_w, b.radius, b.height, 0.05)) { _w.y += 0.32; if (this.ctx.physics.overlapsCapsule(_w, b.radius, b.height, 0.05)) continue; } b.pos.copy(_w); return; }
  }

  // ── things that can be shot
  part(name) { return this.parts.find((q) => q.name === name); } left(phase) { return this.parts.filter((q) => q.phase === phase && q.alive); }
  /** Lay a part open, for so many seconds (0: until it is told otherwise), or shut it. */
  setOpen(q, on, seconds = 0, extra = null) {
    if (on && (!q.alive || this.dying)) return; if (on) q.left = Math.max(q.open ? q.left : 0, seconds || Infinity); else q.left = 0; if (q.open === on) return; q.open = on; const pos = this.rig.at(q.name).clone();
    if (q.phase === 2 && q.alive) { const n = q.name.slice(-1); if (on) this.rig.off(`gild_${n}`); else { this.rig.on(`gild_${n}`); q.again = this.script.now + P2.BARE.rest; } this.ctx.events.emit('crown:gild', { part: q.name, on: !on, pos: pos.clone(), cause: extra?.cause ?? 'time' }); this.fx(on ? 'gild_flake' : 'gild_on', { pos, normal: this._out(pos), scale: 1.5, platform: this.arena.G }); this.sound('crown_gild', { pos, volume: on ? 0.9 : 0.6 }); }
    this.ctx.events.emit('crown:open', { ...extra, name: q.name, on, time: on ? seconds : 0, pos });
  }
  /** Out of it at a place. */ _out(pos) { return new Vector3().subVectors(pos, this.center).setY(0.3).normalize(); }
  _targets() {
    const G = this.arena.G, L = this.rig.loc, mk = (name, phase, base, radius, surface, boxes) => { const node = L[name], q = { id: `crown_${name}`, name, phase, base, max: base, hp: base, alive: true, open: false, left: 0, again: 0, node, boss: 'crown', type: 'crown', team: 'enemy', root: node, platform: G, radius, blastRadius: 1, hitboxes: boxes.map((h) => ({ node, mult: 1, zone: 'part', surface, ...h })), aimPoint: (o) => this.rig.at(name, o), onDamage: (d) => this._hit(q, d) }; this.parts.push(q); };
    for (const k of RIBS) mk(k, 1, HP.rib, 1.1, 'gilt', [{ type: 'sphere', c: [0, 0, 0], r: 0.75 }]);
    /* a plate lies along its arch: its shoulder on the band, its back, its top */ ARCHES.forEach((k, i) => { const a = (i * Math.PI) / 4, s = Math.sin(a), c = Math.cos(a); mk(k, 2, HP.arch, 3.1, 'saltstone', [[0.2, -1.2, 0.8], [0, 0, 0.85], [-0.75, 1.35, 0.85], [-2.2, 2.1, 0.75]].map(([r, y, R]) => ({ type: 'sphere', c: [s * r, y, c * r], r: R, mult: MELTS }))); }); mk('vacancy', 3, HP.vacancy, 1.4, 'glass', [{ type: 'sphere', c: [0, 0, 0], r: 1.05, zone: 'core' }]);
    /** The amber plates of the last awnings, on their posts by the altar. */ this.plates = ['dais_1', 'dais_2'].map((k, i) => { const m = G.marker(k), o = { id: `crown_${k}`, name: k, type: 'crown', team: 'neutral', alive: false, plate: 'awning', panel: k, platform: G, radius: 0.6, onDamage: (d) => { if (d.team === 'player') this.cloth(i + 1); return this._spark(); } }; const n = this.rig.dais(k, m); o.root = n; o.aimPoint = (v) => v.setFromMatrixPosition(n.matrixWorld); o.hitboxes = [{ node: n, type: 'box', c: [0, 0, 0.05], s: [0.66, 0.66, 0.2], zone: 'plate', mult: 1, surface: 'metal' }]; return o; });
  }
  _arm() { for (const q of this.parts) if (q.alive) this.ctx.combat.register(q); for (const t of this.plates) { t.alive = true; this.ctx.combat.register(t); } }
  _disarm() { for (const t of [...this.parts, ...this.plates]) { t.alive = false; this.ctx.combat.unregister(t); } }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _hit(q, d) {
    if (!q.open || q.phase !== this.phase || !this.active || this.dying || d.team !== 'player') return this._spark(); const floor = q.phase === 3 ? (q.max * this.floorLeft) / 3 : 0, dealt = Math.min(d.amount, q.hp - floor); if (dealt <= 0) return this._spark(); this._flash(q); this._hurt(q.name, dealt, d.point); this.wound(q, dealt, floor); return { dealt, killed: !q.alive };
  }
  /** Take so much off a part. */ wound(q, amount, floor = 0) { if (!q.alive) return; q.hp -= amount; if (q.hp > floor + 0.01) return; q.hp = floor; if (q.phase === 3) { this.pierced = true; if (floor <= 0) q.alive = false; } else this.lose(q); }
  _flash(q) { const g = this.glow; if (q.phase === 1) g.rib[+q.name.slice(-1) - 1] = 1.8; else if (q.phase === 2) g.plate[+q.name.slice(-1) - 1] = 1.7; else g.core = Math.max(g.core, 2); }
  _hurt(zone, amount, point) { this.calm = 0; this.rig.jolt.kick(-0.8); const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('crown:hurt', { zone, amount, point: (point ?? this.eyes).clone() }); }
  /** An amber plate by the altar. Does nothing while it is dead, or while it is open anyway. */ cloth(i = 1) { if (this.phase !== 3 || this.plate !== 'ready' || this.staggered || this.dying) return; this.plate = 'dead'; this.calm = 0; const pos = this.rig.loc[`dais_${i}`].getWorldPosition(new Vector3()); this.ctx.events.emit('crown:cloth', { pos, dais: i }); this.sound('awning_ping', { pos, volume: 1 }); this.fx('awning_ping', { pos, platform: this.arena.G }); this.shock = true; }
  /** A rib or a plate is gone. quiet: it has been gone for a while. */
  lose(q, quiet = false) {
    if (!q.alive) return; const { rig } = this, p = rig.at(q.name).clone(), n = q.name.slice(-1); q.alive = false; if (!quiet) this.setOpen(q, false); q.open = false; q.hp = q.left = 0; this.lost++; if (q.phase === 1) rig.off(q.name, quiet); else if (q.phase === 2) { rig.off(`gild_${n}`, quiet); rig.off(`salt_${n}`, quiet); rig.off(`skirt_${n}`, quiet); } if (quiet) return;
    const dir = this._out(p); this.fx(q.phase === 1 ? 'rib_break' : 'plate_break', { pos: p, normal: dir, dir, scale: q.phase === 1 ? 1 : 1.6, platform: this.arena.G }); this.sound(q.phase === 1 ? 'crown_rib_break' : 'crown_plate_break', { pos: p, volume: 1 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.jolt.kick(-6); this.tellPart(q.name, p); this.supply(true); this.temper = 0;
  }

  // ── the rest of the crossing
  /** Robots of its own, near the player but not on top of them. Falls back on the older types while the new ones do not exist. */
  call(type, { marker = null, intro } = {}) {
    const { G } = this.arena, l = this.arena.player(), go = (t, o) => { const warn = console.warn; try { console.warn = () => {}; return this.ctx.enemies.spawn(t, { platform: ROOM, tag: 'crown', ...o }) ?? null; } catch { return null; } finally { console.warn = warn; } };
    const find = (re) => { let best = null, score = -1e9; for (const m of G.markers.values()) { if (!re.test(m.name) || !this.arena.holds(m.pos.x, m.pos.z)) continue; const d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z), s = -Math.abs(d - 18) + this.ctx.rng.next() * 8 - (d < 7 ? 20 : 0); if (s > score) { score = s; best = m.name; } } return best; };
    const [re, how] = FROM[type] ?? [/^crossing_\d+$/, null]; let e = go(type, { marker: marker ?? find(re), ...((intro ?? how) ? { intro: intro ?? how } : {}) }); if (!e && FALLBACK[type]) { const [t, r, i] = FALLBACK[type]; e = go(t, { marker: find(r), ...(i ? { intro: i } : {}) }); } if (e) { e.sentAs = type; this.tell('crew', 'start', 0, e.root ? e.root.getWorldPosition(_w) : null, { type: e.type }); } return e;
  }
  count(type) { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e.tag === 'crown' && (!type || e.type === type || e.sentAs === type)) n++; return n; }
  /** How many robots there are at all: a verger calls others. */ get about() { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e) n++; return n; }
  /** Anything of the enemy's that is in the way. test gets a place in the crossing, about the middle of the robot. */
  crush(test, amount, weapon) { const { G } = this.arena, now = this.script.now; for (const t of [...this.ctx.combat.targets]) { if (!t.alive || t.team !== 'enemy' || t.boss || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); G.toLocal(_p.copy(_w), _p); if (!test(_p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: UP.clone(), dir: DROP.clone(), zone: 'body', weapon, team: 'neutral', source: 'crown', type: 'melee', impulse: 10 }); } }
  /** Ammunition and a repair kit, near the player: on granite, or it would be gone with the slab. */
  supply(reward = false) {
    const { arena: A } = this, P = this.ctx.weapons.pickups; if (!P?.spawn) return; const hurt = this.ctx.player.health < 70, l = A.player().clone(); let at = null, y = FLOOR; if (A.where() === 'crypt') { at = [l.x, l.z]; y = l.y; } else for (const r of [2.4, 4, 6, 8]) { for (let i = 0; i < 12 && !at; i++) { const x = l.x + Math.sin(i * 0.5236) * r, z = l.z + Math.cos(i * 0.5236) * r; if (!A.bay(x, z, 0.3) && A.clearAt(x, z, 0.6) && Math.hypot(x - this.drive.x, z - this.drive.z) > HULL.r + 1) at = [x, z]; } if (at) break; } at ??= [l.x, l.z];
    const drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(at[0] + i * 0.7, y + 1.2, at[1]) }); drop('ammo', 0); if (reward && hurt) drop('health', 1);
  }

  // ── effects and sound. The audio module answers crown:* events by itself; sounds are played here only where no event says enough, and the loops.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */ loop(name, o) { const h = this.ctx.fx.spawn(name, o); if (h) this.fxs.add(h); return h; }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */ boom(pos, kind = 'medium', radius = 5) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'crown', normal: UP.clone() }); }

  // ── every tick
  update(dt) {
    const { rig, glow: G, drive: D } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } this.script.update(dt); if (this.active && !this.dying && !this.idle) this._mood(dt); if (this.look === 'player') { const l = this.arena.player(), a = Math.atan2(l.x - D.x, l.z - D.z), e = Math.PI / 4; /* any of its eight faces will do */ D.look = a - Math.round((a - D.yaw) / e) * e; } D.tick(dt); if (this.hull[0].enabled) { this._follow(); this._aside(14, dt); } if (this.active && this.phase === 2 && !this.dying) P2.water(this); this._parts(dt); this._seen();
    rig.update(dt); this._where(); this.flare = damp(this.flare, 0, 4, dt); const low = this.staggered && !this.dying ? 0.45 : 1; G.lamp = damp(G.lamp, G.lampT * low + this.flare * 0.6, 6, dt); G.core = damp(G.core, this.part('vacancy').open ? 1.1 : G.coreT, 5, dt); this._materials(); if (this.awake && !this.dead && !this.dying) this.voice ??= this.hum('crown_loop', { node: rig.loc.center, volume: 0.6 }); rig.lights(this.phase === 3 && this.plate === 'ready' && !this.dying, dt); if (this.auto > 0 && this.active && !this.dying) this._auto(dt);
  }
  /** Whoever is still in the churchyard or the nave does not need it drawn. */ _seen() { const p = this.ctx.player?.body?.platform?.id; this.rig.show(this.awake || this.ctx.game.cinematic || !(p === 'close' || p === 'nave')); }
  _where() { this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); const c = this.cover; c.on = this.here && !this.dead && this.rig.want.cap > 0 && this.drive.keel < 8; c.x = this.center.x; c.y = this.center.y; c.z = this.center.z; }
  _parts(dt) {
    const g = this.glow; for (const q of this.parts) { if (q.open && q.left !== Infinity && (q.left -= dt) <= 0) this.setOpen(q, false); const i = +q.name.slice(-1) - 1; if (q.phase === 1) g.rib[i] = damp(g.rib[i], q.open ? 1.05 : this.awake && q.alive ? 0.12 : 0, 7, dt); else if (q.phase === 2) g.plate[i] = damp(g.plate[i], q.open ? 0.95 : 0, 7, dt); if (q.phase === 3) continue; const n = q.phase === 1 ? 'rib_glow' : 'plate_melt'; if (q.open && !q.lit) { const p = this.rig.at(q.name).clone(), d = this._out(p); q.lit = this.loop(n, { node: q.node, pos: p, dir: d, normal: d, seconds: q.left, scale: q.phase === 1 ? 0.6 : 1.3, platform: this.arena.G }); } else if (!q.open && q.lit) { this.end(q.lit); q.lit = null; } }
  }
  /** Left alone it gets impatient: shorter pauses, more writs, more robots. And it never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 36 && this.temper < 3) { this.calm = 0; this.temper++; this.rig.jolt.kick(-4); this.tell('rage', 'start', 0); if (this.count() < 2 + this.temper) this.call('verger'); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _auto(dt) { if ((this.autoT += dt) < this.auto) return; this.autoT = 0; const q = this.left(this.phase)[0]; if (!q) return; if (q.phase < 3) this.lose(q); else if (this.staggered && q.open) this._hit(q, { amount: q.max / 3, team: 'player' }); else { this.plate = 'ready'; this.cloth(1); this.autoT = this.auto - 1.5; } }
  _materials() { const g = this.glow, L = lamps; if (!g.rib) return; L.uClock.value = this.rig.t; L.uLamp.value = g.lamp; L.uCore.value = g.core; L.uRib.value.fromArray(g.rib); L.uPlate.value.set(g.plate); }

  // ── for tests and tuning
  /** Run one attack on its own: 'drench' ({spout}), 'writ', 'seal' ({bay}), 'stamp' (the seal and what it lays bare), 'tribute', 'coronation' ({dir}), 'hail', 'open' (the vacancy), 'full' (the canopy), 'crew' ({type}). Start with sandbox(phase). */
  attack(name, o = {}) { const b = this, f = name === 'open' ? P3.open(this, o) : name === 'full' ? P1.full(this, { id: o.spout ?? null }) : name === 'stamp' ? (this.phase === 1 ? P1 : P2).stamp(this) : name === 'crew' ? (function* () { b.call(o.type ?? 'verger', o); yield 0.1; })() : K[name]?.(this, o); return f ? this.script.run(f) : null; }
  /** Stand in a phase without running its pattern. In the third at the altar if asked. */
  sandbox(phase = 1, { altar = false } = {}) { this._clear(); this.awake = this.active = true; this._solid(true); this._arm(); this._setup(phase); this.phase = phase; this.idle = true; this._wake(); this.glow.lamp = 0.8; if (altar) { this.drive.put(...ALTAR); this.drive.yaw = this.drive.look = FACE; } if (phase === 3) this.plate = 'ready'; for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._follow(); this._where(); return this; }
}
export { RIG };
export function create(ctx) { ctx.assets.loadModel('crown/crown'); return new Crown(ctx); }
