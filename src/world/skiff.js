// Lark at the controls (part seven, section 19 of docs/ARCHITECTURE.md): flies the one skiff platform along its routes, holds where the script wants her, puts in at landings, carries the player between two of them like a ropeway bucket, and catches whoever goes over the side.
// ctx.convoy.skiff. It moves inside convoy.update(), before the player does, so whoever stands on deck is carried exactly. No looks, no sound: the convoy art draws it, audio and fx follow `state`, `vel` and the events.
import { CatmullRomCurve3, Vector3 } from 'three'; import { clamp, ease } from '../core/math.js'; import { OVER, SKIFF, hullAt, SHIP } from './layout.js';
const _p = new Vector3(), _l = new Vector3();
/** A way through points, by metres. */
export class Way { constructor(pts, closed = false) { this.curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), closed, 'centripetal'); this.closed = closed; const rough = this.curve.getLength(); this.curve.arcLengthDivisions = Math.ceil(rough * 2); this.curve.updateArcLengths(); this.length = this.curve.getLength(); this.pts = pts; } at(s, out) { return this.curve.getPointAt(this.closed ? ((s / this.length) % 1 + 1) % 1 : clamp(s / this.length, 0, 1), out); }
  /** Metres to point i of the way. */
  to(i) { const n = this.pts.length - (this.closed ? 0 : 1), t = i / n, L = this.curve.getLengths(), k = t * (L.length - 1), a = Math.floor(k); return L[a] + ((L[a + 1] ?? L[a]) - L[a]) * (k - a); } }
const ROUTES = SKIFF.routes.map((r) => { const dock = r.dock && SKIFF.stations.find((s) => s.id === r.dock), way = new Way(dock ? [...r.pts, dock.at] : r.pts, !!r.closed); return { ...r, way, dock: dock ?? null, stops: r.holds.map((h) => ({ id: h.id, s: way.to(h.at) })) }; });
const STATIONS = new Map(SKIFF.stations.map((s) => [s.id, s])), LINKS = SKIFF.links.map((l) => ({ ...l, way: new Way([STATIONS.get(l.a).at, ...l.pts, STATIONS.get(l.b).at]) }));

export class Skiff {
  constructor(convoy, vehicle) { this.convoy = convoy; this.ctx = convoy.ctx; this.v = vehicle; /** Its Platform. */ this.platform = vehicle.platform; this.gates = { l: this.platform.collider('gate_l'), r: this.platform.collider('gate_r') }; /** All routes as they are flown: [{id, way, stops: [{id, s}], dock}]. */ this.routes = ROUTES; this.stations = STATIONS; this.pos = new Vector3(); /** m/s, world. */ this.vel = new Vector3(); this.saved = null; this._zero(); }
  _zero() { /** 'hidden' | 'flying' | 'holding' (on a route, until go()) | 'docked' (at a landing, its side open) | 'crossing' (between two landings) | 'catching' */ this.state = 'hidden'; this.route = null; this.link = null; this.s = 0; this.v0 = 0; this.top = SKIFF.speed; /** Id of the hold she stands at or makes for next. */ this.hold = null; /** The hold she left last. */ this.past = null; /** Id of the station she lies at, or makes for. */ this.station = null; /** Stations she plies between, or null. */ this.duty = null; this.boarded = 0; this.fresh = true; this.done = null; this.idle = 0; this.vel.set(0, 0, 0); }
  get speed() { return this.v0; }
  emit(n, e) { this.ctx.events.emit(n, e); }
  get body() { return this.ctx.player?.body ?? null; }
  /** Is the player standing on the deck? */
  get aboard() { const b = this.body; return !!b && this.state !== 'hidden' && b.grounded && b.platform === this.platform; }
  _end(ok) { const d = this.done; this.done = null; d?.(ok); }
  /** Put her somewhere at once, standing still: the id of a station, {route, at: hold id | metres}, or [x, y, z]. Whoever stands on her stays behind. */
  put(where) {
    this._end(false); this._zero(); if (typeof where === 'string') { const st = STATIONS.get(where); this.station = st.id; this.state = 'docked'; this.pos.set(...st.at); }
    else if (Array.isArray(where)) { this.state = 'holding'; this.pos.set(...where); } else { const r = this._route(where.route); this.route = r; const h = r.stops.find((x) => x.id === where.at); this.s = h ? h.s : (where.at ?? 0); this.hold = h?.id ?? null; this.state = 'holding'; r.way.at(this.s, this.pos); }
    this.convoy.put(this.v.id, this.pos.x, this.pos.y, this.pos.z); this._gates(); return this.platform;
  }
  _route(id) { const r = ROUTES.find((x) => x.id === id); if (!r) throw new Error(`no route "${id}" for the skiff`); return r; }
  /**
   * Fly a route. from: a hold id, or metres (default: where she is on it, else its start). speed: m/s. She stops at every hold until go() (skipHolds: at none). Resolves true at the end of the route (never for a closed one), false when something else was ordered first.
   */
  fly(id, { from = null, speed = null, skipHolds = false } = {}) {
    const r = this._route(id), on = this.route === r && from === null; if (!on) this.put({ route: id, at: from ?? 0 }); else this._end(false); this.duty = null; this.top = speed ?? r.speed ?? SKIFF.speed; this.skip = skipHolds; this.past = r.stops.find((h) => Math.abs(h.s - this.s) < 0.03)?.id ?? null; this.state = 'flying'; this.hold = null; this.station = r.dock?.id ?? null; this._gates(); return new Promise((ok) => { this.done = ok; });
  }
  /** On, from the hold where she waits. */
  go({ speed = null } = {}) { if (this.state !== 'holding' || !this.route) return false; if (speed) this.top = speed; const id = this.hold; this.state = 'flying'; this.past = id; this.hold = null; this.emit('skiff:go', { route: this.route.id, id }); return true; }
  /** Faster or slower, m/s. */
  pace(speed) { this.top = speed; }
  /** Ply between the two ends of a link ('keel_out', 'back_in'): she lies at the one nearer to the player, takes them across when they step on, and comes back for them when they are at the other. */
  serve(a, b) { const l = LINKS.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a)); if (!l) throw new Error(`no link ${a} to ${b} for the skiff`); const near = this._near(l); this.put(near); this.duty = l; this.link = l; this.fresh = true; return near; }
  _near(l) { const b = this.body; if (!b) return l.a; const d = (id) => _p.set(...STATIONS.get(id).at).distanceTo(b.pos); return d(l.a) <= d(l.b) ? l.a : l.b; }
  /** Across now, with or without anybody. */
  cross() { const l = this.duty; if (!l || this.state !== 'docked') return false; const from = this.station; this.back = from === l.b; this.station = this.back ? l.a : l.b; this.s = 0; this.state = 'crossing'; this.top = l.speed ?? SKIFF.speed; this.boarded = 0; this._gates(); this.emit('skiff:leave', { station: from, to: this.station, aboard: this.aboard }); return true; }
  /** Lie at a landing and stay there. */
  dock(id) { return this.put(id); }
  hide() { this._end(false); this._zero(); this.saved = null; this.convoy.hide(this.v.id); }
  reset() { this.hide(); }

  /** Only the side at a landing is open, and only while she lies there. Nobody is caught in it: whoever stands in the gate goes in if they stand on the deck, else out. */
  _gates() {
    const side = this.state === 'docked' ? STATIONS.get(this.station).side : null, b = this.body; for (const k of ['l', 'r']) { const c = this.gates[k], shut = k !== side; if (shut && !c.enabled && b) { const l = _l.copy(b.pos).sub(this.pos), sg = Math.sign(c.center.x), lim = Math.abs(c.center.x) - 0.06 - b.radius - 0.02; if (Math.abs(l.z) < SKIFF.gate + b.radius && l.y > -1.7 && l.y < SKIFF.rail && l.x * sg > lim && l.x * sg < Math.abs(c.center.x) + 0.06 + b.radius) b.pos.x = this.pos.x + sg * (b.platform === this.platform ? lim : Math.abs(c.center.x) + 0.08 + b.radius); } c.enabled = shut; }
  }
  /** Speed for the metres that are left: up at `accel`, and down in time. slow: the last metres to a landing. */
  _pace(dt, left, slow) { const A = SKIFF.accel, want = Math.min(this.top, Math.sqrt(2 * A * 0.8 * Math.max(0, left)) + (left > 0 ? 0.25 : 0), slow && left < 5 ? SKIFF.slow : Infinity); this.v0 = this.v0 < want ? Math.min(want, this.v0 + A * dt) : Math.max(want, this.v0 - A * 2.5 * dt); return Math.min(this.v0 * dt, Math.max(0, left)); }
  _arrive() { const id = this.station; this.v0 = 0; this.pos.set(...STATIONS.get(id).at); this.state = 'docked'; this.boarded = 0; this.idle = 0; this.fresh = !this.aboard; this._gates(); this.emit('skiff:dock', { station: id, aboard: this.aboard }); }
  tick(dt) {
    if (this.state === 'hidden') return; _p.copy(this.pos);
    if (this.state === 'catching') this._catch(dt);
    else if (this.state === 'flying') {
      const r = this.route, L = r.way.length, next = this.skip ? null : r.stops.find((h) => h.s > this.s - 0.03 && h.id !== this.past), goal = r.closed ? Infinity : next ? next.s : L; this.hold = next?.id ?? null; this.s += this._pace(dt, goal - this.s, !next && !!r.dock); if (r.closed) this.s %= L; r.way.at(this.s, this.pos);
      if (!r.closed && goal - this.s < 0.02) { this.v0 = 0; if (next) { this.s = next.s; this.state = 'holding'; this.hold = next.id; this.past = null; this.emit('skiff:hold', { route: r.id, id: next.id }); } else { this.route = null; if (r.dock) this._arrive(); else this.state = 'holding'; this.emit('skiff:end', { route: r.id }); this._end(true); } }
    } else if (this.state === 'crossing') { const w = this.link.way; this.s += this._pace(dt, w.length - this.s, true); w.at(this.back ? w.length - this.s : this.s, this.pos); if (w.length - this.s < 0.02) this._arrive(); }
    else if (this.state === 'docked' && this.duty) this._wait(dt);
    this.vel.subVectors(this.pos, _p).divideScalar(dt); this.convoy.move(this.v.id, this.pos.x, this.pos.y, this.pos.z);
  }
  /** Lying at a landing with work to do: off when somebody has got on (and stood there for a moment), across to fetch somebody who is at the other end. */
  _wait(dt) {
    const b = this.body, on = this.aboard && Math.abs(b.pos.x - this.pos.x) < SKIFF.w / 2 - 0.1; if (!on) { this.fresh = true; this.boarded = 0; } else if (this.fresh && (this.boarded += dt) > 0.6) { this.fresh = false; return void this.cross(); }
    if (on || !b || !this.ctx.player.alive) { this.idle = 0; return; } const near = this._near(this.duty); this.idle = near !== this.station && b.grounded ? this.idle + dt : 0; if (this.idle > 1.2) { this.idle = 0; this.cross(); }
  }

  // ── the safety net (core/overboard.js asks for it)
  /** Where somebody who has gone over at p is caught: beside the hull, or below it for whoever went through the belly. */
  netFor(p, out) { const R = hullAt(p.z), wide = p.y > SHIP.axis - 10 || Math.abs(p.x) > 17; /* from the walks under and inside the hull it goes straight down, out through the belly */ return out.set(wide ? (p.x < 0 ? -1 : 1) * Math.max(Math.abs(p.x) + 3, R + 4.5) : p.x, wide ? p.y - 10 : Math.min(p.y - 9, SHIP.axis - R - 7), p.z); }
  /** Drop everything and be under `at` in `seconds`, then climb away with them. What she was doing is kept for endCatch(). */
  catchAt(at, seconds) {
    if (this.state !== 'catching') this.saved = { state: this.state, route: this.route, link: this.link, s: this.s, v0: this.v0, top: this.top, hold: this.hold, station: this.station, duty: this.duty, past: this.past, skip: this.skip, back: this.back, fresh: true, pos: this.pos.clone() };
    this.state = 'catching'; this.net = { at: at.clone(), from: at.clone(), t: 0, seconds, side: Math.sign(at.x) || 1 }; this.net.from.x += this.net.side * 13; this.net.from.y -= 4; this.net.from.z += 6; this.pos.copy(this.net.from); this.convoy.put(this.v.id, this.pos.x, this.pos.y, this.pos.z); this._gates();
  }
  _catch(dt) { const n = this.net; n.t += dt; const k = clamp(n.t / n.seconds, 0, 1); this.pos.lerpVectors(n.from, n.at, ease.outCubic(k)); if (n.t > n.seconds) { const u = n.t - n.seconds; this.pos.y -= 0.7 * Math.sin(Math.min(1, u / 0.35) * Math.PI) * (u < 0.35 ? 1 : 0); this.pos.x += n.side * 3 * u * u; this.pos.y += 3.5 * u * u; } }
  /** Back to what she was doing, exactly where she left it. */
  endCatch() { const o = this.saved; if (this.state !== 'catching') return; this.saved = null; if (!o || o.state === 'hidden') { this._zero(); this.convoy.hide(this.v.id); return; } const p = o.pos; delete o.pos; Object.assign(this, o); this.pos.copy(p); this.boarded = 0; this.convoy.put(this.v.id, p.x, p.y, p.z); this._gates(); }
}
