// The Charge: the standby battery of the electric works, two hundred glass jars in a steel frame the size of a chapel, hung on porcelain from the ring gantry over the beds. A floating charge is never earthed; it is fought with the guns, with the brine, and by earthing it.
// This module runs the fight and announces it with events. It hangs over the front pan whenever the electric works are on stage; enter() wakes it; start(phase) begins fighting; reset() puts everything back.
// Body: rig.js, drive.js, crystal.js. What it does: attacks.js, phase1.js, phase2.js, phase3.js, finale.js, written as generators for the boss module's script runner. See docs/handoff/charge.md.
import { Vector3 } from 'three';
import { clamp, clamp01, damp } from '../core/math.js';
import { Script } from '../boss/script.js';
import { Arena, EDGE, FLOOR, ROOM } from './arena.js';
import { lamps } from './materials.js';
import { Drive, HULL } from './drive.js';
import { RIG, Rig, STRINGS, TIERS, jointAt } from './rig.js';
import { Crystal } from './crystal.js';
import * as K from './attacks.js';
import * as P1 from './phase1.js';
import * as P2 from './phase2.js';
import * as P3 from './phase3.js';
import { death, wrecked } from './finale.js';

/** Hit points on normal: one string, one tier of jars, the whole fuse. */ export const HP = { string: 340, tier: 700, fuse: 1080 };
const LINE = { 1: 'Floating', 2: 'Crystallised', 3: 'Enforcement' }, BRIEF = { spark_shower: 0.45, smoke_column: 4 };
/** Where its people come in, and what to send while the new ones do not exist. */ const FROM = { jumper: [/^beds_spark_/, null], condenser: [/^beds_hatch_/, 'climb'] }, FALLBACK = { jumper: ['drudge', /^beds_hatch_/, 'climb'], condenser: ['bulwark', /^beds_heavy/, null] };
const _w = new Vector3(), _p = new Vector3(), UP = new Vector3(0, 1, 0), DROP = new Vector3(0, 0.3, 1).normalize(), _s = [];

export class Charge {
  constructor(ctx) {
    this.ctx = ctx; this.arena = new Arena(ctx); this.drive = new Drive(this.arena.G.def.charge); this.rig = new Rig(ctx, this.drive); this.script = new Script('charge'); this.fxs = new Set(); this.sounds = new Set();
    /** True from start() until it is dead. */ this.active = false; this.phase = 0; this.dying = false; this.dead = false; this.staggered = false; /** Seconds after which a part breaks by itself (0: only when it is shot), for bots and for looking at the rest of the game. */ this.auto = 0; this.autoT = 0;
    /** Everything there is to break: {name, phase, hp, max, alive, open, side, pan, ...a combat target}. */ this.parts = [];
    /** Highest phase reached in this session; survives reset() so a mission can offer to retry from there. */ this.reached = 1;
    /** Live world positions for cameras. */ this.center = new Vector3(); this.eyes = new Vector3(); this.glow = {}; this.kept = null; this.fixed = 0; /** When the brine in each pan came, by script time. */ this.brine = new Map();
  }
  init() {
    const { ctx, rig, arena: { G } } = this; /* not before: the convoy draws a plain box for every moving collider it finds when it is built */ this.crystal = new Crystal(this); rig.build(ctx.assets.scene('charge/charge')); this.crystal.look(rig.wall, rig.guard, rig.grain);
    /** What one bumps into, and what stops a bullet: the frame, jars and all. It goes with it. */ this.hull = G.addCollider({ name: 'charge_hull', kind: 'charge', surface: 'metal', tags: ['dynamic'], enabled: false, c: [0, FLOOR + 5, 0], s: [HULL[0] * 2, HULL[2], HULL[1] * 2] }); this.hull.rotated = true;
    const on = (n, f) => ctx.events.on(n, f); on('pan:live', (e) => this._live(e)); on('pan:state', (e) => { if (e.platform === ROOM) e.state === 'wet' ? this.brine.set(e.pan, this.script.now) : this.brine.delete(e.pan); }); on('breaker:ping', (e) => { if (e.platform === ROOM && e.by === 'player') this.pinged = e.bar; });
    on('player:death', () => { if (this.active && !this.dying) this.kept = this.parts.map((q) => (q.phase === 3 ? Math.ceil((q.hp / q.max) * 3 - 1e-6) / 3 : q.hp / q.max)); }); on('run:start', () => (this.kept = null)); on('convoy:train', () => this._stage()); this._targets(); this.reset(); this._stage();
  }
  /** Are the electric works on stage? */ get here() { return this.ctx.convoy.train === 10; }
  get works() { return this.ctx.convoyArt ?? {}; }
  _stage() { this.brine.clear(); this.rig.show(this.here); if (!this.here) { this._clear(); this._solid(false); } else this._solid(true); this.rig.update(1 / 60); this._where(); }

  // ── module interface
  /** Hang idle over the front pan, the lamps low. */ park() { this._clear(); this.rig.update(1 / 60); this._where(); }
  /** The hooter, once; the lamps come up, the needle rises, the chains come down, and it goes a quarter of the way round the beds. Returns the seconds this takes; then it hangs there, watching, until start(). */
  enter({ seconds = 5, horn = seconds * 0.12 } = {}) { this.park(); this.awake = true; this._solid(true); this.script.run(this._enter(seconds, horn)); return seconds; }
  /** Begin fighting at phase 1, 2 or 3. */
  start(phase = 1) { const seen = this.awake && phase === 1 && !this.dead && !this.active; if (seen) { this.script.stop(); this.drive.still(); } else this._clear(); this.awake = this.active = true; this._solid(true); this.reached = Math.max(this.reached, phase); this._arm(); this._setup(phase); this._resume(phase); this._wake(); this.ctx.events.emit('charge:start', {}); this.script.run(this._fight(phase)); }
  /** The wreck, at once: for starting the game behind the fight. */
  wreck() { this._clear(); for (const q of this.parts) { q.hp = 0; q.alive = false; } this.awake = this.dead = true; this.phase = 3; wrecked(this); this._solid(true); for (let i = 0; i < 4; i++) this.rig.update(1 / 60); this._shove(); this._where(); this._materials(); }
  reset() { this._clear(); }
  /** 1 to 0, a third for each phase. */ get health() { if (this.dead) return 0; let s = 0; for (const [p, n] of [[1, 4], [2, 3], [3, 1]]) for (const q of this.parts) if (q.phase === p) s += clamp01(q.hp / q.max) / n; return this.parts.length ? s / 3 : 1; }
  /** Is there anything to shoot now? */ get open() { return this.parts.some((q) => q.open); }
  /** What this phase is about and still stands. */ get targetParts() { return this.active && !this.dying ? this.parts.filter((q) => q.alive && q.phase === this.phase) : []; }

  _wake() { const g = this.glow; g.lampT = 0.7; g.faceT = 0.8; g.restT = 0.42; this.rig.want.fill(this.rig.left ? 0 : 1); }
  _clear() {
    const { ctx, rig } = this; this.script.stop(); this.arena.clear(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(0.1); for (const p of ctx.combat.projectiles) if (p.source === 'charge') p.alive = false; this.crystal.clear(); this.unlock(); if (this.rained) this.rain(false);
    this.drive.hang(); rig.reset(); rig.want.fill(0); rig.down.fill(0); this.active = this.dying = this.dead = this.staggered = this.awake = false; this.phase = 0; const hp = ctx.difficulty.health; for (const q of this.parts) { q.max = q.hp = q.base * hp; q.alive = true; q.open = false; q.left = 0; q.lit = null; ctx.combat.unregister(q); }
    for (const t of this.links ?? []) { t.alive = false; ctx.combat.unregister(t); } this.floorLeft = 2; this.pierced = this.shock = this.used = this.idle = this.surging = false; /** 'ready' or 'dead': the plates of its earthing link. */ this.plate = 'dead'; this.linked = 1; /** The breaker that was used last. */ this.pinged = null; this.hurtAt = -9; this.temper = this.calm = this.lost = this.autoT = 0; /** 0..1 while a demand builds up. */ this.build = 0; this.supplyT = 6; this.bumps = new WeakMap(); this.voice = null; this.flare = 0;
    Object.assign(this.glow, { jar: [0.1, 0.1, 0.1], rest: 0.1, restT: 0.1, dark: 9, darkT: 9, face: 0.15, faceT: 0.15, lamp: 0.08, lampT: 0.08, fuse: 0, fuseT: 0, plate: 0, crust: 0.08, wall: 0.12 }); if (this.hull) this._solid(this.here); this._materials();
  }
  /** Stop every sound of its own. */ hush(fade = 1.5) { for (const s of this.sounds) s.stop?.(fade); this.sounds.clear(); this.voice = null; }

  // ── the fight
  *_fight(from) { if (from <= 1) yield* P1.phase1(this, false); if (from <= 2) yield* P2.phase2(this, from === 2); yield* P3.phase3(this, from === 3); yield* this._die(); }
  *_die() {
    this.dying = true; for (const q of this.parts) { q.alive = false; q.open = false; } for (const t of this.links) t.alive = false; this.arena.clear(); this.crystal.clear(false); this.ctx.enemies.killAll?.('charge'); this.unlock(); this.ctx.events.emit('charge:dying', { pos: this.eyes.clone() }); yield* death(this);
    this.active = this.dying = false; this.dead = true; this.stagger(false); this._disarm(); for (const h of this.fxs) h.stop?.(); this.fxs.clear(); this.hush(); this.ctx.events.emit('charge:dead', {});
  }
  *_enter(T, horn) {
    const { rig, drive: D, glow: g } = this, b = this; this.script.run((function* () { yield Math.max(0.05, horn); b.sound('charge_horn', { node: rig.loc.horn, volume: 1 }); rig.jolt.kick(-3); rig.needle.kick(8); })()); yield T * 0.16; g.lampT = 0.7; g.faceT = 0.8; g.restT = 0.42; yield T * 0.08; const hum = this.hum('charge_travel_loop', { node: rig.loc.bogie, volume: 0.8 }); b.sound('charge_servo', { node: rig.loc.center, volume: 0.8 });
    D.mode = 'own'; const s0 = D.s, far = D.length / 4, S = T * 0.6; for (let t = 0; t < S; ) { const dt = yield; t += dt; const k = Math.min(1, t / S), e = k * k * (3 - 2 * k), y = D.yaw; D.v = (6 * k * (1 - k) * far) / S; D.s = s0 + far * e; [D.x, D.z, D.yaw] = D.along(D.s, _s); D.w = Math.atan2(Math.sin(D.yaw - y), Math.cos(D.yaw - y)) / dt; if (k > 0.5) rig.want.fill(1); } D.v = D.w = 0; D.still(); this.end(hum);
    D.raise(D.def.keel.up - 1.6, 4); yield T * 0.1; b.flare = 1.6; rig.jolt.kick(-5); this.ctx.cameraRig.shake(0.2, { pos: b.center, radius: 40 }); D.raise(D.def.keel.up, 1.4);
  }
  /** Bring everything to the state a phase expects when it is started directly. */
  _setup(phase) { for (const q of this.parts) if (q.phase < phase) this.lose(q, true); if (phase > 1) { this.stand(); this.make(); } this.rig.update(1 / 60); this._follow(); if (phase > 1) this._shove(); }
  /** Again after the player has died: what was broken stays broken, and the rest keeps its damage: nobody has to do anything twice. */
  _resume(phase) { const k = this.kept; this.kept = null; if (k) this.parts.forEach((q, i) => { if (q.phase !== phase || !q.alive) return; if (q.phase === 3) q.hp = q.max * clamp(k[i], 1 / 3, 1); else if (k[i] <= 0) this.lose(q, true); else q.hp = q.max * k[i]; }); }
  setPhase(n) { this.phase = n; this.reached = Math.max(this.reached, n); this.temper = this.calm = 0; this.ctx.events.emit('charge:phase', { phase: n, name: LINE[n] }); }
  /** Pause between attacks: shorter on hard, and when nothing has been hurting it. */ gap(s) { return s / this.ctx.difficulty.tempo / (1 + this.temper * 0.3); }
  /** Wind-up time: shorter on hard, never under 1.1 s. */ windup(s) { return Math.max(1.1, s / Math.sqrt(this.ctx.difficulty.tempo)); }
  tell(name, stage, time = 0, pos = null, extra = null) { this.ctx.events.emit('charge:attack', { ...extra, name, stage, time, pos: (pos ?? this.eyes).clone() }); }
  tellPart(name, pos) { this.ctx.events.emit('charge:part', { name, pos: pos.clone() }); }
  stagger(on, time = 0) { if (on === this.staggered) return; this.staggered = on; this.ctx.events.emit('charge:stagger', { on, time }); }

  // ── the beds, the works
  /** Down in the middle, on its own frame. */ stand() { this.drive.stand(); if (!this.rig.left) this.rig.leave(); }
  /** What stands where it comes down goes: pillars, and its own people. */ make() { for (const p of this.works.pans?.pillars ?? []) { if (p.platform !== ROOM) continue; this.arena.G.toLocal(p.pos, _p); const [u, v] = this.drive.from(_p.x, _p.z); if (Math.abs(u) < HULL[0] + 0.7 && Math.abs(v) < HULL[1] + 0.7) p.t = Math.min(p.t, 0.01); } this.crush((e) => { const [u, v] = this.drive.from(e.x, e.z); return Math.abs(u) < HULL[0] + 0.3 && Math.abs(v) < HULL[1] + 0.3; }, 400, 'charge_drop'); }
  /** It rains, and every pan is wet. */ rain(on) { this.rained = on; this.works.pans?.rain?.(on); }
  /** Pillars that it has left standing. */ get stands() { return (this.works.pans?.pillars ?? []).filter((p) => p.platform === ROOM && p.by === 'charge'); }
  /** For how long the brine has stood in a pan, seconds; 0 if there is none. */ stood(pan) { if (this.works.pans?.get?.(ROOM, pan)?.state !== 'wet') return 0; const t = this.brine.get(pan); return t === undefined ? Infinity : this.script.now - t; }
  /** Where the tip of a chain is, x and z in the beds, now or so many seconds further on its round. */ tip(i, ahead = 0) { const D = this.drive, [lx, , lz] = jointAt(`chain_${i + 1}`); if (!ahead || D.mode === 'own') return D.spot(lx, lz); const [x, z, yaw] = D.along(D.s + D.v * ahead, _s); return D.spot(lx, lz, x, z, yaw); }
  /** Will a chain hang over a pan so many seconds from now? For a hint, and for whoever plays it by script. */ over(pan, ahead = 0) { const box = this.arena.G.def.pans.find((p) => p.id === pan).box; for (let i = 0; i < 4; i++) { const [x, z] = this.tip(i, ahead); if (x > box[0] && x < box[2] && z > box[1] && z < box[3]) return true; } return false; }
  _lock(id, on) { const G = this.arena.G, d = G.def.bars.find((q) => q.id === id); this.works.bars?.lock?.(ROOM, id, on); this.ctx.events.emit('charge:lock', { bar: id, panel: d.panels[0], on, pos: G.markerWorld(d.panels[0]) }); }
  /** The breaker that was used last does not answer any more; the one before it does again. */ lockOne() { const all = this.arena.G.def.bars.map((q) => q.id), n = this.pinged && this.pinged !== this.locked ? this.pinged : all[(all.indexOf(this.locked) + 1) % all.length]; this.unlock(); this.locked = n; this._lock(n, true); }
  unlock() { if (!this.locked) return; const n = this.locked; this.locked = null; this._lock(n, false); }
  /** A pan has gone live. Under a tier it takes the crust off it, whoever sent the current there. */
  _live({ platform, pan, on, by }) { if (platform !== ROOM || !on || !this.active || this.dying || this.phase !== 2) return; const q = this.left(2).find((k) => k.pan === pan); if (!q || !this.rig.coat[TIERS.indexOf(q.name)]) return; const at = this.front(q); this.fx('tier_crack', { pos: at, scale: 1.4, width: q.pan === 'n5' ? 9 : 3.4, dir: new Vector3(1, 0, 0), platform: this.arena.G }); this.sound('charge_tier_crack', { pos: at, volume: 1 }); this.rig.jolt.kick(-5); this.setOpen(q, true, P2.HOLD.bare / Math.sqrt(this.ctx.difficulty.tempo), { cause: by === 'player' ? 'pan' : 'own' }); }
  /** The middle of a tier on the face that is turned to the player. */ front(q) { const D = this.drive, l = this.arena.player(), s = D.from(l.x, l.z)[1] < 0 ? -1 : 1, [x, z] = D.spot(jointAt(`crust_${q.name.slice(-1)}`)[0], 2.4 * s); return this.arena.world(x, FLOOR + D.keel + 3.2, z); }
  /** It has fired a bar: the string that hangs nearest to it is bare. */ bare(def) { let best = null, bd = 1e9; for (const q of this.left(1)) { this.rig.here(q.name, _p); const d = K.fromBar(def, _p.x, _p.z); if (d < bd) { bd = d; best = q; } } if (best) this.setOpen(best, true, P1.JOLT.slow / Math.sqrt(this.ctx.difficulty.tempo), { cause: 'fire' }); }

  // ── what one bumps into
  _solid(on) { if (!this.hull) return; this.hull.enabled = on; if (on) this._follow(); }
  _follow() { const D = this.drive, c = this.hull; c.center.set(D.x, FLOOR + D.keel + HULL[2] / 2, D.z); c.quat.setFromAxisAngle(UP, D.yaw); c.refresh(); }
  /** Whoever is where it comes down stands beside it instead, on the side where there is room. */
  _shove() {
    const { arena: A, drive: D } = this, p = A.P, b = p?.body; if (!b || !p.alive || p.mounted || this.ctx.game.cinematic && !this.dead) return; const l = A.player(), r = b.radius + 0.04, [u, v] = D.from(l.x, l.z), y0 = FLOOR + D.keel, [L, W, H] = HULL; if (Math.abs(u) > L + r || Math.abs(v) > W + r || l.y + b.height < y0 || l.y > y0 + H - 0.05) return;
    const s = v < 0 ? -1 : 1, e = u < 0 ? -1 : 1, W1 = W + r + 0.02, L1 = L + r + 0.02; for (const [a, c] of [[u, s * W1], [u, -s * W1], [e * L1, v], [u - 1.2, s * W1], [u + 1.2, s * W1], [-e * L1, v]]) for (const y of [0.01, 0.27]) { const [x, z] = D.spot(a, c); A.world(x, Math.max(l.y, FLOOR + y), z, _w); if (this.ctx.physics.overlapsCapsule(_w, b.radius, b.height, 0.05)) continue; b.pos.copy(_w); return; }
  }

  // ── things that can be shot
  part(name) { return this.parts.find((q) => q.name === name); } left(phase) { return this.parts.filter((q) => q.phase === phase && q.alive); }
  /** Lay a part open, for so many seconds (0: until it is told otherwise), or shut it. */
  setOpen(q, on, seconds = 0, extra = null) { if (on && (!q.alive || this.dying)) return; if (on) q.left = Math.max(q.open ? q.left : 0, seconds || Infinity); else q.left = 0; if (q.phase === 2) this.rig.coat[TIERS.indexOf(q.name)] = on ? 0 : q.alive ? 1 : 0; if (q.open === on) return; q.open = on; this.ctx.events.emit('charge:open', { ...extra, name: q.name, on, time: on ? seconds : 0, pos: q.phase === 2 ? this.front(q) : this.rig.at(q.name).clone() }); }
  _targets() {
    const G = this.arena.G, L = this.rig.loc, mk = (name, phase, base, radius, surface, boxes, more = {}) => { const node = L[name] ?? L.fuse_c, q = { id: `charge_${name}`, name, phase, base, max: base, hp: base, alive: true, open: false, left: 0, side: 0, pan: null, node, boss: 'charge', type: 'charge', team: 'enemy', root: node, platform: G, radius, blastRadius: 1, hitboxes: boxes.map((h) => ({ node, mult: 1, zone: 'part', surface, ...h })), aimPoint: (o) => this.rig.at(name, o), onDamage: (d) => this._hit(q, d), ...more }; this.parts.push(q); };
    for (const k of STRINGS) mk(k, 1, HP.string, 1, 'porcelain', [{ type: 'sphere', c: [0, 0, 0], r: 0.75 }], { side: Math.sign(jointAt(k)[2]) });
    TIERS.forEach((k, i) => mk(k, 2, HP.tier, i === 1 ? 6.4 : 3.6, 'glass', i === 1 ? [-4.4, 4.4].map((x) => ({ type: 'box', c: [x, 0, 0], s: [3.7, 4.9, 4.7] })) : [{ type: 'box', c: [0, 0, 0], s: [3.6, 4.9, 4.7] }], { /** A tier stands over this pan. */ pan: `n${i + 4}`, aimPoint: (o) => { this.rig.at(k, o); if (i !== 1) return o; const l = this.arena.player(), [u] = this.drive.from(l.x, l.z), [x, z] = this.drive.spot(u < 0 ? -4.4 : 4.4, 0); return this.arena.world(x, FLOOR + this.drive.keel + 3.2, z, o); } })); mk('fuse', 3, HP.fuse, 1.4, 'glass', [{ type: 'sphere', c: [0, 0, 0], r: 0.95, zone: 'core' }]);
    /** The plates of its own earthing link, one on either flank. */ this.links = ['link_1', 'link_2'].map((k, i) => { const o = L[k]; return { id: `charge_${k}`, name: k, type: 'charge', team: 'neutral', alive: false, root: o, platform: G, radius: 0.6, link: i + 1, hitboxes: [{ node: o, type: 'sphere', c: [0, 0, 0], r: 0.4, zone: 'plate', mult: 1, surface: 'metal' }], onDamage: (d) => { if (d.team === 'player') this.link(i + 1); return this._spark(); } }; });
  }
  _arm() { for (const q of this.parts) if (q.alive) this.ctx.combat.register(q); for (const t of this.links) { t.alive = true; this.ctx.combat.register(t); } }
  _disarm() { for (const t of [...this.parts, ...this.links]) { t.alive = false; this.ctx.combat.unregister(t); } }
  _spark() { return { dealt: 0, killed: false, blocked: false }; }
  _hit(q, d) {
    if (!q.open || q.phase !== this.phase || !this.active || this.dying || d.team !== 'player') return this._spark(); const floor = q.phase === 3 ? (q.max * this.floorLeft) / 3 : 0, dealt = Math.min(d.amount, q.hp - floor); if (dealt <= 0) return this._spark(); q.hp -= dealt; this._flash(q); this._hurt(q.name, dealt, d.point);
    if (q.hp <= floor + 0.01) { q.hp = floor; if (q.phase === 3) { this.pierced = true; if (floor <= 0) q.alive = false; } else this.lose(q); } return { dealt, killed: !q.alive };
  }
  _flash(q) { const g = this.glow; if (q.phase === 2) g.jar[TIERS.indexOf(q.name)] = 1.7; else if (q.phase === 3) g.fuse = Math.max(g.fuse, 2); else g.face = 1.6; }
  _hurt(zone, amount, point) { this.calm = 0; this.rig.needle.kick(-1.2); const now = this.script.now; if (now - this.hurtAt < 0.22) return; this.hurtAt = now; this.ctx.events.emit('charge:hurt', { zone, amount, point: (point ?? this.eyes).clone() }); }
  /** A plate of its own earthing link. Does nothing while it is dead, or while it is staggered anyway. */ link(i = 1) { if (this.phase !== 3 || this.plate !== 'ready' || this.staggered || this.dying) return; this.plate = 'dead'; this.linked = i; this.calm = 0; const pos = this.rig.at(`link_${i}`).clone(); this.ctx.events.emit('charge:link', { pos, link: i }); this.sound('charge_link', { pos, volume: 1 }); this.shock = true; }
  /** A string or a tier is gone. quiet: it has been gone for a while. */
  lose(q, quiet = false) {
    if (!q.alive) return; const { rig } = this, p = q.phase === 2 && !quiet ? this.front(q) : rig.at(q.name).clone(); if (!quiet) this.setOpen(q, false); q.alive = q.open = false; q.hp = q.left = 0; this.lost++; rig.lose(q.name); if (quiet) return;
    this.fx(q.phase === 1 ? 'string_break' : 'tier_burst', { pos: p, scale: 1, ...(q.phase === 1 ? { height: 1.5 } : { width: 5 }), platform: this.arena.G, normal: UP.clone() }); if (q.phase === 1) this.sound('charge_string_break', { pos: p, volume: 1 }); else this.sound('charge_tier_break', { pos: p, volume: 1 }); this.boom(p, 'medium', 4); this.fx('spark_shower', { pos: p, scale: 1.6 }); this.ctx.cameraRig.shake(0.35, { pos: p, radius: 50 }); this.ctx.game.slowmo?.(0.45, 0.3); rig.jolt.kick(-6); this.tellPart(q.name, p); this.supply(true); this.temper = 0;
  }

  // ── the rest of the beds
  /** Robots of its own, near the player but not on top of them. Falls back on the older types while the new ones do not exist. */
  call(type, { marker = null, intro } = {}) {
    const { G } = this.arena, l = this.arena.player(), go = (t, o) => { const warn = console.warn; try { console.warn = () => {}; return this.ctx.enemies.spawn(t, { platform: ROOM, tag: 'charge', ...o }) ?? null; } catch { return null; } finally { console.warn = warn; } };
    const find = (re) => { let best = null, score = -1e9; for (const m of G.markers.values()) { if (!re.test(m.name)) continue; const d = Math.hypot(m.pos.x - l.x, m.pos.z - l.z), s = -Math.abs(d - 18) + this.ctx.rng.next() * 8 - (d < 7 ? 20 : 0); if (s > score) { score = s; best = m.name; } } return best; };
    const [re, how] = FROM[type] ?? [/^beds_\d+$/, null]; let e = go(type, { marker: marker ?? find(re), ...((intro ?? how) ? { intro: intro ?? how } : {}) }); if (!e && FALLBACK[type]) { const [t, r, i] = FALLBACK[type]; e = go(t, { marker: find(r), ...(i ? { intro: i } : {}) }); } if (e) { e.sentAs = type; this.tell('crew', 'start', 0, e.root ? e.root.getWorldPosition(_w) : null, { type: e.type }); } return e;
  }
  count(type) { let n = 0; for (const e of this.ctx.enemies.alive ?? []) if (e.tag === 'charge' && (!type || e.type === type || e.sentAs === type)) n++; return n; }
  /** Anything of the enemy's that is in the way. test gets a place in the beds, about the middle of the robot. */
  crush(test, amount, weapon) { const { G } = this.arena, now = this.script.now; for (const t of [...this.ctx.combat.targets]) { if (!t.alive || t.team !== 'enemy' || t.boss || (this.bumps.get(t) ?? -9) > now - 0.8) continue; t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); G.toLocal(_p.copy(_w), _p); if (!test(_p)) continue; this.bumps.set(t, now); this.ctx.combat.damage(t, { amount, point: _w.clone(), normal: UP.clone(), dir: DROP.clone(), zone: 'body', weapon, team: 'neutral', source: 'charge', type: 'melee', impulse: 10 }); } }
  /** Ammunition and a repair kit, near the player. */
  supply(reward = false) {
    const { arena: A } = this, P = this.ctx.weapons.pickups; if (!P?.spawn) return; const hurt = this.ctx.player.health < 70, l = A.player().clone(); let at = null; for (const [i, j] of [[0, -2.4], [0, 2.4], [2.4, 0], [-2.4, 0], [0, 0], [0, 5], [0, -5], [5, 0], [-5, 0]]) if (A.clearAt(l.x + i, l.z + j, 0.6)) { at = [l.x + i, l.z + j]; break; } at ??= [clamp(l.x, -EDGE[0], EDGE[0]), clamp(l.z, -EDGE[1], EDGE[1])];
    const y = A.ground(at[0], at[1]) + 1.2, drop = (kind, i) => P.spawn({ kind, platform: A.G, pos: A.world(at[0] + i * 0.9, y, at[1]) }); drop('ammo', 0); if (reward && hurt) drop('health', 1);
  }

  // ── effects and sound. The audio module answers charge:* events by itself; sounds are played here only where no event says enough, and the loops.
  fx(name, o = {}) { const p = { ...o }; if (o.pos) p.pos = o.pos.clone(); if (BRIEF[name] && p.life === undefined) p.life = BRIEF[name]; return this.ctx.fx.spawn(name, p); }
  /** A continuous effect, stopped by end() or reset(). */ loop(name, o) { const h = this.ctx.fx.spawn(name, o); if (h) this.fxs.add(h); return h; }
  end(h) { if (h) { h.stop?.(); this.fxs.delete(h); this.sounds.delete(h); } }
  sound(name, o = {}) { if (o.pos) o = { ...o, pos: o.pos.clone() }; return this.ctx.audio.play?.(name, o) ?? { stop() {}, set() {} }; }
  hum(name, o = {}) { const h = this.sound(name, { loop: true, ...o }); this.sounds.add(h); return h; }
  /** An explosion for show: it hurts nobody. */ boom(pos, kind = 'medium', radius = 5) { this.ctx.events.emit('explosion', { pos: pos.clone(), radius, kind, team: 'enemy', platform: this.arena.G, source: 'charge', normal: UP.clone() }); }

  // ── every tick
  update(dt) {
    const { rig, glow: G } = this; if (!this.here) return; if (dt <= 0) { rig.update(0); return; } this.script.update(dt); if (this.active && !this.dying && !this.idle) this._mood(dt); this.drive.tick(dt); if (this.hull.enabled) { this._follow(); if (this.drive.keel < 2) this._shove(); } this.crystal.tick(dt); this._parts(dt); this._seen();
    if (this.awake && !this.dead && !this.dying) rig.needle.target = clamp(0.2 + 0.5 * this.health + 0.35 * this.build - (this.staggered ? 0.15 : 0), 0, 1); rig.update(dt); this._where(); this.flare = damp(this.flare, 0, 4, dt);
    const low = this.staggered && !this.dying ? 0.5 : 1; G.lamp = damp(G.lamp, G.lampT * low + this.flare * 0.7 + this.build * 0.8, 6, dt); G.face = damp(G.face, G.faceT + this.flare * 0.3, 5, dt); G.rest = damp(G.rest, G.restT * low + this.build * 0.4, 3, dt); G.fuse = damp(G.fuse, this.part('fuse').open ? 1.05 : G.fuseT, 5, dt); G.plate = damp(G.plate, this.plate === 'ready' && this.phase === 3 ? 1 : 0, 6, dt); G.dark = damp(G.dark, G.darkT, 3, dt); this._materials(); if (this.awake && !this.dead && !this.dying) this.voice ??= this.hum('charge_loop', { node: rig.loc.center, volume: 0.6 }); if (this.auto > 0 && this.active && !this.dying) this._auto(dt);
  }
  /** Whoever is under the roof of the cell house, or before it, does not need it drawn. */ _seen() { const p = this.ctx.player?.body?.platform?.id; this.rig.show(this.awake || this.ctx.game.cinematic || !(p === 'cellhouse' || p === 'panfield')); }
  _where() { this.rig.at('center', this.center); this.rig.at('eyes', this.eyes); }
  _parts(dt) { const g = this.glow; for (const q of this.parts) { if (q.open && q.left !== Infinity && (q.left -= dt) <= 0) this.setOpen(q, false); if (q.phase === 2) { const i = TIERS.indexOf(q.name), on = this.dead ? 0 : this.dying ? g.rest : !q.alive ? 0.02 : q.open ? 0.95 : g.rest; g.jar[i] = damp(g.jar[i], on, 7, dt); } } if (this.phase === 1) for (const q of this.parts) if (q.phase === 1 && q.open && !q.lit) { q.lit = this.loop('string_glow', { node: q.node, height: 1.5, scale: 1 }); } else if (!q.open && q.lit) { this.end(q.lit); q.lit = null; } }
  /** Left alone it gets impatient: shorter pauses, more fixing, more robots. And it never lets the player run out of ammunition. */
  _mood(dt) {
    this.calm += dt; if (this.calm > 36 && this.temper < 3) { this.calm = 0; this.temper++; this.rig.jolt.kick(-4); this.tell('rage', 'start', 0); if (this.count() < 2 + this.temper) this.call('jumper'); }
    if ((this.supplyT -= dt) > 0) return; this.supplyT = 9; const L = this.ctx.weapons.list; if (!Array.isArray(L) || !L.length || L[0].mag === undefined) return; const left = L.reduce((s, w) => s + (w.mag + w.reserve) / (w.magSize * 5), 0) / L.length; if (left < 0.45 && (this.ctx.weapons.pickups?.list?.length ?? 0) < 3) this.supply();
  }
  _auto(dt) { if ((this.autoT += dt) < this.auto) return; this.autoT = 0; const q = this.left(this.phase)[0]; if (!q) return; if (q.phase < 3) this.lose(q); else if (this.staggered && q.open) this._hit(q, { amount: q.max / 3, team: 'player' }); else { this.plate = 'ready'; this.link(1); this.autoT = this.auto - 1.5; } }
  _materials() { const g = this.glow, L = lamps; if (!g.jar) return; L.uClock.value = this.rig.t; L.uJar.value.fromArray(g.jar); L.uDark.value = g.dark; L.uFace.value = g.face; L.uLamp.value = g.lamp; L.uFuse.value = g.fuse; L.uPlate.value = g.plate; for (const [m, v] of [[this.rig.crust, g.crust], [this.rig.grain, g.wall]]) if (m?.userData.uLive) m.userData.uLive.value = v; }

  // ── for tests and tuning
  /** Run one attack on its own: 'fire' ({bar}), 'bolt', 'fix', 'surge', 'sweep' ({kind}), 'ring', 'strike', 'open' (the fuse), 'jolt' (up a chain), 'wall' (all rings), 'crew' ({type}). Start with sandbox(phase). */
  attack(name, o = {}) { const b = this, f = name === 'open' ? P3.open(this, o) : name === 'jolt' ? P1.jolt(this, { i: o.i ?? 0 }) : name === 'wall' ? (function* () { for (const w of b.crystal.list) { b.crystal.raise(w); yield 0.05; } })() : name === 'crew' ? (function* () { b.call(o.type ?? 'jumper', o); yield 0.1; })() : K[name]?.(this, o); return f ? this.script.run(f) : null; }
  /** Stand in a phase without running its pattern. */
  sandbox(phase = 1) { this._clear(); this.awake = this.active = true; this._solid(true); this._arm(); this._setup(phase); this.phase = phase; this.idle = true; this._wake(); this.glow.lamp = this.glow.face = 0.7; this.glow.rest = 0.42; if (phase === 1) { this.rig.want.fill(1); this.rig.down.fill(1); } if (phase === 2) this.rig.coat.fill(1); if (phase === 3) { this.plate = 'ready'; this.rain(true); } for (let i = 0; i < 30; i++) this.rig.update(1 / 60); this._where(); return this; }
}
export { RIG };
export function create(ctx) { ctx.assets.loadModel('charge/charge'); return new Charge(ctx); }
