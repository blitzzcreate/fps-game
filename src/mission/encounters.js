// Waves of enemies by tag. Keeps spawns fair: nobody appears in the player's face, never more than MAX_ALIVE at once,
// and stragglers that got lost can not hold up the mission.
import { Vector3 } from 'three'; import { inLane } from './sections/lodestar.js';

export const MAX_ALIVE = 12;
const LEVEL = { story: 0, normal: 1, hard: 2 };
/** Who comes instead when the robots module does not know a type yet. */ const INSTEAD = { lineman: 'drudge', bailiff: 'bulwark', usher: 'drudge', registrar: 'bulwark', shotfirer: 'drudge', hewer: 'bulwark', rigger: 'drudge', adjuster: 'bulwark', legger: 'wasp', diver: 'stoker', packer: 'drudge', sealer: 'bulwark', jumper: 'drudge', condenser: 'bulwark', verger: 'drudge', mason: 'bulwark', brasshand: 'drudge', keeper: 'bulwark' }, HEAVY = new Set(['bulwark', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer', 'condenser', 'mason', 'keeper']);
const MIN_DIST = { stand: 6.5, drop: 5, climb: 3.5, fly: 8, surface: 7, dive: 4 };
const _w = new Vector3(), _d = new Vector3(), _l = new Vector3();

export class Encounters {
  constructor(m) { this.m = m; this.ctx = m.ctx; this.pending = []; this.naps = []; this.deep = []; /** Robots of the yard and the town that have just arrived: they come to fight, wherever they come in. */ this.fresh = []; this.t = 0; this.quiet = 0; this.lookT = 0; this.woken = false; this.quarry = null; /** Seconds since each of the last robots was in view. */ this.lost = new Map();
    // An usher that was sent for has come up out of the floor on its car.
    this.ctx.events.on('enemy:spawn', ({ enemy: e }) => { const p = this.pending.find((q) => q.coming && !q.done && q.type === e.type && q.tag === e.tag); if (p) { p.done = true; e.sentOn = p.hoist; if (e.root) this.fresh.push({ e, at: this.t + 1.6 }); } }); }
  /** Wave size: 0 story, 1 normal, 2 hard. Someone who died three times in a row at the same checkpoint quietly gets the next smaller one. */
  get level() { return Math.max(0, (LEVEL[this.ctx.settings.difficulty] ?? 1) - (this.m.mercy >= 3 ? 1 : 0)); }
  /** How many may be about before nobody new comes. On the Lodestar as few as in the minster, where they are fewer than elsewhere: a verger calls people in who are in no list, and the player's own cover is going, so a crew that piles up shoots from three sides. Not on story, whose waves are small, and not in Night Shift, which counts for itself. */
  get most() { return this.ctx.convoy.train >= 11 && !this.m.run.active ? [MAX_ALIVE, 4, 6][this.level] : MAX_ALIVE; }
  /**
   * wave('tail_b', 'tail', [[type, marker, {intro, delay, ry, min}], ...])
   * doze: busy with its work: notices the player only close by, and no wagon at all, until a shot or a mate wakes it. 'deep': deaf to shots as well (_deep).
   * line: a lineman comes in along this line of the ropeway; it needs no marker (null). or: the marker for its replacement if there are no linemen or bailiffs.
   * hoist: an usher rides this hoist of the hall. or: also where it stands when no car is free for it.
   * belt: rides in on this belt of the pit; needs no marker (null). The script has the belt run inwards first (pit.js). Once the player has turned it round nobody gets on any more: whoever has `or` comes on foot from there after a while, the others do not come at all.
   * anchor: where the line of a rigger is made fast (a marker). Without it the robots module takes the nearest one.
   * A legger comes in on a `surface` marker and only while its pound is high; if that takes too long, on another one close by that is, or not at all. A diver comes up at a `dive` marker.
   * unseen: waits up to this many seconds for a moment when the player can not see the spot, so that somebody can simply be there.
   * min: lowest difficulty that gets this enemy (0 story, 1 normal, 2 hard).
   */
  wave(tag, platform, list) { for (const [type, marker, o = {}] of list) { if ((o.min ?? 0) > this.level) continue; this.pending.push({ tag, type, platform, marker, intro: o.intro ?? DEFAULT_INTRO[type] ?? 'stand', ry: o.ry, doze: o.doze ?? false, line: o.line ?? null, hoist: o.hoist ?? null, belt: o.belt ?? null, or: o.or ?? null, anchor: o.anchor ?? null, unseen: o.unseen ?? 0, at: this.t + (o.delay ?? 0), waited: 0 }); } this._flush(0); }
  /** Enemies of a wave that are alive or still to come. */
  left(tag) { let n = 0; for (const p of this.pending) if (p.tag === tag) n++; try { n += this.ctx.enemies.count(tag) || 0; } catch { /* module missing */ } return n; }
  cleared(tag, left = 0) { return () => this.left(tag) <= left; }
  /** Remove a wave without a fuss (the player has moved on). */
  dismiss(tag) { this.pending = this.pending.filter((p) => p.tag !== tag); this.ctx.enemies.killAll?.(tag); }

  update(dt) { if (dt <= 0 || this.ctx.player.overboard /* over the side: nobody new comes until they are back */) return; this.t += dt; this._flush(dt); this._rouse(); if (this.deep.length) this.deep = this.deep.filter((n) => !n.tick()); this._unstick(dt); }
  /** In the yard and in the town a robot that has not seen the player stays idle for good, and there is a lot to be hidden by. */
  _rouse() { for (let i = this.fresh.length - 1; i >= 0; i--) { const { e, at } = this.fresh[i]; if (at > this.t) continue; this.fresh.splice(i, 1); if (e?.alive && e.aware === false && e.root) this.ctx.enemies.alert?.(this._at(e, _d), 1.2); } }
  _flush(dt) {
    if (!this.pending.length) return; const E = this.ctx.enemies; let alive = E.alive?.length ?? 0;
    for (const p of this.pending) {
      if (p.at > this.t || alive >= (p.doze === 'deep' ? MAX_ALIVE : this.most)) continue; const P = this.ctx.convoy.get(p.platform); if (!P?.enabled) { p.done = true; continue; } if (p.line) { this._send(P, p); alive++; continue; } if (p.coming) { if (this.t < p.coming) continue; p.coming = 0; p.waited = 8; /* nobody came: another way in */ } if (p.hoist) { const free = this._free(p); if (!free && (p.waited += dt) < 8) continue; if (free && !p.asked && this._fetch(p)) { alive++; continue; } this._send(P, p, p.or, free); alive++; continue; } if (p.belt) { const way = this._rideIn(P, p); if (way < 1) { if (way === 0 || (p.waited += dt) < 5) continue; if (!p.or) { p.done = true; continue; } p.belt = null; p.marker = p.or; p.waited = 0; } else { this._send(P, p); alive++; continue; } } if (p.unseen > 0 && this._seen(P, p.marker)) { p.unseen -= dt; continue; }
      if (p.type === 'legger' && !this._afloat(P, p.marker)) { if ((p.waited += dt) < 10) continue; const own = P.markers.get(p.marker)?.pos, mk = own && P.markersOf('surface').find((k) => k.pos.distanceTo(own) < 14 && this._afloat(P, k.name) && this._clear(P, k, 7))?.name; if (!mk) { p.done = true; continue; } p.marker = mk; }
      if (P.def.train === 9 && !this._firm(P, P.markers.get(p.marker)) && !this._place(P, p)) { /* the ice it was to stand on is open, or the water it was to stand in has set: that passes */ if ((p.waited += dt) > 22) p.done = true; continue; }
      const mk = this._place(P, p); if (!mk && (p.waited += dt) < (HEAVY.has(p.type) ? 9 : 3)) continue; // too close to the player: wait for a better moment, then spawn anyway
      alive++; this._send(P, p, mk ?? (P.def.train === 11 ? this._granite(P, p) : p.marker));
    }
    if (this.pending.some((p) => p.done)) this.pending = this.pending.filter((p) => !p.done);
  }
  /** 1: the belt brings people in and there is room at its mouth. 0: somebody (a robot) is in the way for a moment. -1: it runs the other way, stands still, or the player is at the mouth. */
  _rideIn(P, p) {
    const mk = P.markersOf('belt').find((m) => m.belt === p.belt), v = this.m._try(() => this.ctx.convoyArt.belts?.speedAt?.(P.id, p.belt), 'belt') ?? 0; if (!mk || v * mk.dir < 0.9 * (P.def.belts.find((b) => b.id === p.belt)?.speed ?? 1)) return -1; P.toWorld(mk.pos, _w); if (_w.distanceTo(this.ctx.player.body.pos) < 5) return -1;
    return (this.ctx.enemies.alive ?? []).some((e) => e.platform === P && e.root && _d.setFromMatrixPosition(e.root.matrixWorld).distanceTo(_w) < 1.8) ? 0 : 1;
  }
  /** Is there a car of its hoist in service for an usher, away from the player and with nobody else of its kind on it? */
  _free(p) {
    const H = this.ctx.convoyArt.hoists, h = H?.list?.find((x) => x.platform === p.platform && x.id === p.hoist), b = this.ctx.player.body; if (!h || (h.state !== 'running' && h.state !== 'held')) return false; if (h.kind === 'paternoster') return true;
    const c = h.car; return !!c && (c.state === 'riding' || c.state === 'dwell') && b.platform !== c.vehicle && c.pos.distanceTo(b.pos) > 5 && !(this.ctx.enemies.alive ?? []).some((e) => e.sentOn === p.hoist && e.platform === c.vehicle);
  }
  /** While the player can see the car, the usher does not just stand on it: the hoist goes down and fetches it, which takes about five seconds. The wave counts it as still to come. False if the hoist does not do that. */
  _fetch(p) {
    p.asked = true; const H = this.ctx.convoyArt.hoists, h = H.list.find((x) => x.platform === p.platform && x.id === p.hoist), e = this.ctx.player.eyePos; if (h.kind === 'paternoster' || typeof H.riding !== 'function' /* the stand-in brings nobody up */ || !h.car || !this.ctx.physics.clearLine(e, _w.copy(h.car.pos).setY(h.car.pos.y + 1.1))) return false;
    if (!this.m._try(() => H.send(p.platform, p.hoist, { cargo: [{ type: p.type, tag: p.tag }] }), 'send')) return false; p.coming = this.t + 10; return true;
  }
  _send(P, p, marker = null, car = false) {
    p.done = true; const E = this.ctx.enemies, base = { platform: p.platform, ry: p.ry, tag: p.tag, intro: p.intro };
    try { let e = E.spawn(p.type, p.line ? { ...base, line: p.line, intro: undefined } : p.belt ? { ...base, belt: p.belt, intro: 'belt' } : car ? { ...base, hoist: p.hoist, intro: undefined } : { ...base, marker, ...(p.anchor ? { anchor: p.anchor } : {}) }); if (!e && INSTEAD[p.type] && (p.or ?? marker)) e = E.spawn(INSTEAD[p.type], { ...base, marker: p.or ?? marker }); if (e && p.belt) e.sentOn = p.belt; else if (e && (p.line || car)) /** The line a lineman was sent along, or the hoist of an usher (the Night Shift counts them). */ e.sentOn = p.line ?? p.hoist; if (p.doze === 'deep') this._deep(e); else if (p.doze) this._doze(e); else if (P.def.train >= 3) this.fresh.push({ e, at: this.t + 1.6 }); } catch (e) { console.error(`[mission] could not spawn ${p.type}`, e); }
  }
  /** Is there deep water at a marker? */
  _afloat(P, marker) { const mk = P.markers.get(marker); if (!mk) return false; const d = P.def.pounds?.find((q) => mk.pos.x > q.box[0] && mk.pos.x < q.box[2] && mk.pos.z > q.box[1] && mk.pos.z < q.box[3]), q = d && this.m.pound(P.id, d.id); return !d || !q || q.state === 'high'; }
  /** Can the player see somebody standing at a marker? */
  _seen(P, marker) { const mk = P.markers.get(marker), p = this.ctx.player; if (!mk) return false; P.toWorld(_w.copy(mk.pos), _w).y += 1.1; _d.subVectors(_w, p.eyePos); const l = _d.length(); return _d.dot(p.forward) > l * 0.3 && this.ctx.physics.clearLine(p.eyePos, _w); }
  /** Dull a robot's senses until something wakes it. Its numbers are shared by its kind, so it gets a copy of them meanwhile. */
  _doze(e) { if (!e?.def) return; const def = e.def; e.def = Object.assign(Object.create(Object.getPrototypeOf(def)), def, { sight: 9, reflex: 99 }); const off = this.ctx.events.on('enemy:alert', ({ enemy }) => { if (enemy === e) { e.def = def; off(); } }), gone = this.ctx.events.on('enemy:death', ({ enemy }) => { if (enemy === e) { off(); gone(); } }); this.naps.push(() => { off(); gone(); }); }
  /**
   * Deaf as well: noise and a mate's alarm do nothing, only being hit or seeing the player close by (5 m: a hoist takes them past 8 m overhead). Once one of them has woken the others follow after a moment, and for
   * two seconds more nobody thinks of looking up. For the crew that is meant to be under a load of salt: the shot that tips the bucket must not be what saves them.
   */
  _deep(e) {
    if (!e?.def) return; const def = e.def, tag = e.tag; let at = Infinity; e.def = Object.assign(Object.create(Object.getPrototypeOf(def)), def, { sight: 5, reflex: 99 }); e.waitT = 1e3; /* and nobody strolls out from under it */ const own = Object.hasOwn(e, 'wake'); if (!own && e.wake) e.wake = function (quiet) { if (!quiet) Object.getPrototypeOf(this).wake.call(this, false); };
    const hear = () => { if (!own) delete e.wake; }, off = this.ctx.events.on('enemy:alert', ({ enemy }) => { if (enemy.tag !== tag) return; at = Math.min(at, this.t + (enemy === e ? 0 : 0.7)); if (enemy === e) hear(); });
    const nap = { tag, tick: () => { if (this.t < at) return false; hear(); e.def = { ...def, reflex: 99 }; Object.setPrototypeOf(e.def, Object.getPrototypeOf(def)); if (e.alive && !e.aware) e.wake?.(true); nap.tick = () => { if (this.t < at + 2) return false; e.def = def; off(); return true; }; return false; }, rouse: () => { at = Math.min(at, this.t); }, end: () => { off(); hear(); } }; this.deep.push(nap);
  }
  /** Wake a crew that is deep in its work. */
  rouse(tag) { for (const n of this.deep) if (n.tag === tag) n.rouse(); }
  /** The marker itself, or the nearest free one of the same kind and height when the player is standing on it. Heavy machines only fit their own. */
  _place(P, p) {
    const min = MIN_DIST[p.intro] ?? 6, own = P.markers.get(p.marker); if (!own) return p.marker; if (this._clear(P, own, min) && !this._wet(P, own)) return p.marker; if (HEAVY.has(p.type)) return null;
    let best = null, bd = 14; for (const m of P.markers.values()) { if (m.type !== own.type || m === own || (own.type === 'surface' && !this._afloat(P, m.name)) || this._wet(P, m) || Math.abs(m.pos.y - own.pos.y) > 0.6 || /heavy|sniper/.test(m.name) || !this._clear(P, m, min + 1.5)) continue; const d = m.pos.distanceTo(own.pos); if (d < bd) { bd = d; best = m.name; } } return best;
  }
  /** Would somebody on foot stand in the water here? (On the Lodestar: in the way of steel that is on its way.) */
  _wet(P, mk) { if (P.def.train === 12) return mk.type !== 'air' && inLane(this.m, P.id, _l.copy(mk.pos).setY(mk.pos.y + 1)); if (P.def.train === 11) return this._bare(P, mk); if (P.def.train === 9) return !this._firm(P, mk); return P.def.train === 8 && mk.type !== 'surface' && mk.type !== 'air' && this.ctx.physics.waters.sunk(P.toWorld(mk.pos, _w)) > 0.5; }
  /** On the ice works: is a marker on a sheet where somebody can stand there now? One at the level of the ice needs it to be whole, one on the bed needs it to be open. */
  _firm(P, mk) { if (!mk || mk.type === 'air') return true; const s = P.def.sheets?.find((q) => mk.pos.x > q.box[0] && mk.pos.x < q.box[2] && mk.pos.z > q.box[1] && mk.pos.z < q.box[3]); if (!s || mk.pos.y > s.level + 0.2) return true; const q = this.ctx.physics.ice.at(P.toWorld(_w.copy(mk.pos), _w).setY(_w.y + 0.1)); if (!q) return true; const up = mk.pos.y > s.level - 0.2; return up ? q.solid && q.state === 'ice' && !(this.m.sheet(P.id, s.id)?.holes ?? []).some((h) => (h.rect ? mk.pos.x > h.rect[0] - 0.8 && mk.pos.x < h.rect[2] + 0.8 && mk.pos.z > h.rect[1] - 0.8 && mk.pos.z < h.rect[3] + 0.8 : Math.hypot(h.x - mk.pos.x, h.z - mk.pos.z) < h.r + 0.8)) : !q.solid && q.state === 'water'; }
  /** The marker, or if its floor has gone the nearest one of its kind that still has some. */
  _granite(P, p) { const own = P.markers.get(p.marker); if (!own || !this._bare(P, own)) return p.marker; let best = null, bd = 1e9; for (const m of P.markers.values()) { if (m.type !== own.type || Math.abs(m.pos.y - own.pos.y) > 0.6 || this._bare(P, m) || !this._clear(P, m, 4)) continue; const d = m.pos.distanceTo(own.pos); if (d < bd) { bd = d; best = m.name; } } return best ?? p.marker; }
  /** In the minster: is there no floor under a marker any more, or is water about to come down there? */
  _bare(P, mk) { if (mk.type === 'air' || mk.pos.y < 0 /* in the crypt */) return false; if (mk.pos.y < 1 && !this.ctx.physics.melt.holds(P.id, mk.pos.x, mk.pos.z)) return true; return (this.m._try(() => this.ctx.convoyArt.danger?.(P.id), 'danger') ?? []).some((d) => (d.ring ? Math.hypot(d.ring[0] - mk.pos.x, d.ring[1] - mk.pos.z) < d.ring[2] + 0.4 : d.rect && mk.pos.x > d.rect[0] && mk.pos.x < d.rect[2] && mk.pos.z > d.rect[1] && mk.pos.z < d.rect[3])); }
  _clear(P, mk, min) { P.toWorld(mk.pos, _w); if (_w.distanceTo(this.ctx.player.body.pos) < min) return false; for (const e of this.ctx.enemies.alive ?? []) { if (e.platform !== P || !e.root) continue; if (_d.setFromMatrixPosition(e.root.matrixWorld).distanceTo(_w) < 1) return false; /* the crew at a pit stands 1.05 m apart */ } return true; }
  /**
   * The last one or two robots of a fight, and nothing happening: first they are told where the player is, then a marker points at them.
   * One that nobody has seen for a very long time (fallen behind a tank, stuck in a corner) is removed so that it can not block the mission.
   */
  _unstick(dt) {
    const alive = this.ctx.enemies.alive ?? [], calm = !alive.length || alive.length > 2 || this.pending.length > 0 || this.ctx.game.cinematic || (this.ctx.convoy.train === 7 && this.ctx.convoy.skiff.aboard && this.ctx.convoy.skiff.state !== 'docked'); /* whoever follows the skiff is not lost, only behind */ if (calm) { this.quiet = 0; this.woken = false; this.quarry = null; this.lost.clear(); return; }
    this.quiet = (this.quiet ?? 0) + dt; if (this.quiet > 12 && !this.woken) { this.woken = true; this.ctx.enemies.alert?.(); } if ((this.lookT -= dt) > 0) return; this.lookT = 0.5; const eye = this.ctx.player.eyePos; let near = null, nd = 1e9;
    for (const e of [...alive]) { const at = this._at(e, _d), d = at.distanceTo(eye), seen = d < 70 && this.ctx.physics.clearLine(eye, at); const t = seen ? 0 : (this.lost.get(e) ?? 0) + 0.5; this.lost.set(e, t); if (this.ctx.convoy.train >= 4 ? t > 28 && this.quiet > 20 /* the town has roofs without a way down, and the tower galleries */ : t > 55 && this.quiet > 30) { this.ctx.enemies.kill?.(e, { type: 'script' }); continue; } if (d < nd) { nd = d; near = e; } } this.quarry = this.quiet > 8 ? near : null;
  }
  _at(e, out) { return e.target?.aimPoint ? e.target.aimPoint(out) : out.setFromMatrixPosition(e.root.matrixWorld); }
  /** World position of the robot the marker should point at, or null. */
  quarryAt(out) { return this.quarry?.alive ? this._at(this.quarry, out) : null; }
  /** Any hit on an enemy means the fight is still going on. */
  touched() { this.quiet = 0; this.quarry = null; }
  reset() { this.pending.length = 0; this.quiet = 0; this.woken = false; for (const f of this.naps) f(); this.naps.length = 0; for (const n of this.deep) n.end(); this.deep.length = 0; this.fresh.length = 0; this.t = 0; this.quarry = null; this.lost.clear(); }
}
const DEFAULT_INTRO = { legger: 'surface', diver: 'dive', packer: 'skate', jumper: 'spark', skitter: 'climb', wasp: 'fly', mender: 'fly', pointsman: 'climb' };
