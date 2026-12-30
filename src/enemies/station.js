// The electric works: current as robots know it. Who stands in a live pan, on a lead or beside a live bar and what that does to them, and what they keep out of once they have looked up. Everything here acts on train 10 only.
// It asks convoyArt.danger() what is about to be live and ctx.physics.current what would strike; what runs where, and when, is theirs. The pillars that the light ones leave are convoyArt.pans.pillar()'s.
import { Vector3 } from 'three'; import { clamp } from '../core/math.js'; import { VOLT } from '../world/layout.js'; import { steady } from './works.js';

/** late: share of the time to look up that anybody else's breaker leaves them, over the player's; ahead: seconds of walking within which something live turns them back; bar: metres they keep off a bar over what it strikes at; detour: what a cell in a pan that is about to go live costs a path, metres of walking; far: how far they look for a way out; again: seconds until a heavy one can be struck again. */
export const SHOCK = { late: 0.5, ahead: 0.32, bar: 0.25, detour: 14, far: 13, again: VOLT.live + 0.4 };
const NONE = [], UP = new Vector3(0, 1, 0), _w = new Vector3(), _v = new Vector3(), _opt = {}, _l = { x: 0, z: 0 };
const inside = (b, x, z, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
/** Metres in plan from a point to the pieces of a bar that strike: not to those overhead. rec: its record in ctx.physics.current. */
export function toBar(rec, x, z, out = null) { let best = 99; for (const s of rec.segs) { const t = s.l2 > 0 ? clamp(((x - s.x) * s.dx + (z - s.z) * s.dz) / s.l2, 0, 1) : 0, px = s.x + s.dx * t, pz = s.z + s.dz * t, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; if (out) { out.x = px; out.z = pz; } } } return best; }

export class Station {
  constructor(sys) { this.sys = sys; this.known = new Map(); /** Leads that lie, as Current.lead() gave them, and whose they are. */ this.leads = new Map(); }
  get on() { return this.sys.ctx.convoy.train === 10; }
  get I() { return this.sys.ctx.physics.current; }
  init() {
    const e = this.sys.ctx.events, P = (id) => this.sys.ctx.convoy.get(id); /** Whoever drinks does so before anybody in that pan feels it. */ e.on('pan:live', (q) => { if (!q.on) return; for (const r of this.sys.alive) if (r.drinks && r.platform.id === q.platform) { r.platform.toWorld(r.pos, _w); const a = this.I.at(_w); if (a && a.pan === q.pan && !a.insulated && r.drink(q.pan, q.by)) return; } });
    e.on('pillar:stand', ({ platform, pos }) => { const s = P(platform); if (this.sys._covers.has(s)) { s.toLocal(pos, _v); this.sys._covers.get(s).pillar(_v.x, _v.y, _v.z, VOLT.pillar); } }); e.on('pillar:fall', ({ platform, pos }) => { const s = P(platform); if (this.sys._covers.has(s)) { s.toLocal(pos, _v); this.sys._covers.get(s).down(`${_v.x.toFixed(1)},${_v.z.toFixed(1)}`); } });
  }
  clear() { this.known.clear(); for (const p of this.leads.keys()) this.I.unlead(p); this.leads.clear(); }
  update() {}
  lead(r, o) { const p = this.I.lead({ platform: r.platform, by: 'enemy', ...o }); if (p) this.leads.set(p, r); return p; }
  unlead(p) { if (this.leads.delete(p)) this.I.unlead(p); }

  // ── what to keep out of
  /** What danger() lists, once per tick and section, and the leads on those bars; each is the same object from the first tick to the last, with the time since when. */
  lanes(P) {
    let R = this.known.get(P); if (!R) this.known.set(P, (R = { at: -1, list: [], map: new Map() })); if (R.at === this.sys.frame) return R.list; R.at = this.sys.frame; R.list.length = 0; const c = this.sys.ctx, now = c.time.now; for (const q of R.map.values()) q.on = false; let L = NONE; try { L = c.convoyArt?.danger?.(P.id) ?? NONE; } catch { /* a lead in the way of somebody who has not heard of leads */ }
    const put = (key, d, more) => { let q = R.map.get(key); if (!q) R.map.set(key, (q = { kind: d.kind, id: d.id, born: now, on: true, t: 0, by: d.by, ...more })); q.on = true; q.t = d.t; q.by = d.by; R.list.push(q); };
    for (const d of L) if (d.kind === 'live') { const i = P.def.pans.findIndex((p) => p.id === d.id); if (i >= 0) put(`live/${d.id}`, d, { rect: d.rect, pan: i + 1, lead: null }); } else { const rec = this.I.bar(P.id, d.id); if (!rec) continue; put(`bar/${d.id}`, d, { rec }); for (const [p] of this.leads) if (p.platform === P && p.bars[0] === rec) put(`live/${p.pan}`, { kind: 'live', id: p.pan, t: d.t, by: d.by }, { rect: p.box, pan: 0, lead: p }); }
    for (const [k, q] of R.map) if (!q.on) R.map.delete(k); return R.list;
  }
  /** Has this one looked up yet? Once for everything that one shot has set going. */
  _sees(r, q) { if (r.heard !== q.born) { r.heard = q.born; r.hears = (r.def.reflex ?? 0.6) * this.sys.rng.range(1.15, 2.3); } return this.sys.ctx.time.now - q.born >= (r.hears * (q.by === 'player' ? 1 : SHOCK.late)) / Math.sqrt(this.sys.ctx.difficulty.tempo); }
  /** Would it strike somebody whose feet are at this place of the section? */
  hits(P, q, x, y, z, m = SHOCK.bar) {
    if (q.kind === 'bar') return y < q.rec.y + VOLT.reach && y + 1.8 > q.rec.y - 1.9 && toBar(q.rec, x, z) < VOLT.reach + m; if (!inside(q.rect, x, z)) return false; if (q.lead) return Math.abs(y - q.lead.y) < VOLT.foot; return this.sys.nav(P).panAt(x, z, y) === q.pan;
  }
  /** Is this a place to keep out of now? For those who choose where to go. */
  bad(P, x, y, z) { for (const q of this.lanes(P)) if (this.hits(P, q, x, y, z)) return true; return false; }
  /** Nobody plans a way through a pan that is about to go live. */
  route(r, base) { const P = r.platform, L = this.lanes(P); let hot = 0; for (const q of L) if (q.pan && this._sees(r, q)) hot |= 1 << q.pan; if (!hot) return base; const N = r.nav; _opt.leap = base?.leap; if (_opt.leap === undefined) delete _opt.leap; _opt.bias = (n) => ((hot >> N.pan[n]) & 1 && N.pan[n] ? SHOCK.detour : 0); return _opt; }
  /** May it leap there now? Not over a bar that is live or about to be, nor down into a pan like that. */
  barred(r, x, y, z) { if (r.drinks) return false; const p = r.pos; for (const q of this.lanes(r.platform)) { if (!this._sees(r, q)) continue; if (this.hits(r.platform, q, x, y, z)) return true; if (q.kind === 'bar') for (let i = 1; i < 5; i++) if (toBar(q.rec, p.x + ((x - p.x) * i) / 5, p.z + ((z - p.z) * i) / 5) < VOLT.reach) return true; } return false; }
  /** Out of what is about to strike once they have looked up, and into none of it. Whoever is insulated goes where it likes. */
  steer(r, w) {
    if (r.airborne || r.fixed || r.drinks || r.st === 'charge' || r.st === 'rush' || r.st === 'burst') return; const L = this.lanes(r.platform); if (!L.length) return; const p = r.pos, P = r.platform; let off = null; for (const q of L) if (this._sees(r, q) && this.hits(P, q, p.x, p.y, p.z, 0.1)) { off = q; break; }
    if (off) { const now = this.sys.ctx.time.now; if (!r.lane || now > r.lane.until || Math.hypot(r.lane.x - p.x, r.lane.z - p.z) < 0.2) { if (!r.lane || now > r.lane.until + 1) r.flushed?.(); r.lane = this._exit(r); r.lane.until = now + 0.4; } const ax = r.lane.x - p.x, az = r.lane.z - p.z, l = Math.hypot(ax, az) || 1, v = Math.max(r.def.run, 3) * 1.2; w.set((ax / l) * v, 0, (az / l) * v); r.eyeBoost = Math.max(r.eyeBoost, 0.4); return; }
    if (Math.hypot(w.x, w.z) < 0.05) return; const k = SHOCK.ahead, free = (vx, vz) => { const l = Math.hypot(vx, vz) || 1; for (const u of [0.15, 0.4, 0.7, 1]) { const x = p.x + (vx * k + (vx / l) * 0.2) * u, z = p.z + (vz * k + (vz / l) * 0.2) * u, y = r.nav.floor(x, z, p.y, 0.5, 0.6); for (const q of L) if (this._sees(r, q) && this.hits(P, q, x, y === y ? y : p.y, z)) return false; } return true; };
    if (free(w.x, w.z)) return; const a = Math.abs(w.x) > 0.4 && free(w.x, 0), c = Math.abs(w.z) > 0.4 && free(0, w.z); if (a && (!c || Math.abs(w.x) > Math.abs(w.z))) w.z = 0; else if (c) w.x = 0; else { w.set(0, 0, 0); r.stays = true; }
  }
  /** The nearest place where nothing will strike, straight ahead: boards, a bank, the next pan. */
  _exit(r) {
    const N = r.nav, p = r.pos, P = r.platform; let best = null, bs = 1e9; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, sx = Math.sin(a), sz = Math.cos(a); let y = p.y; for (let d = 0.35; d < Math.min(SHOCK.far, bs + 1); d += 0.35) { const x = p.x + sx * d, z = p.z + sz * d, f = N.floor(x, z, y, 0.46, 0.46); if (f !== f || (d > 0.7 && !N.fits(r.cls, x, f, z))) break; y = f; if (this.bad(P, x, y, z)) continue; const s = d - 0.12 * (sx * r.vel.x + sz * r.vel.z); if (s < bs) { bs = s; /* a little further than the edge of it */ best = { x: x + sx * 0.25, z: z + sz * 0.25, until: 0 }; } break; } } if (best) return best;
    let cx = 0, cz = 0; for (const q of this.lanes(P)) if (this.hits(P, q, p.x, p.y, p.z)) { if (q.rect) { cx = (q.rect[0] + q.rect[2]) / 2; cz = (q.rect[1] + q.rect[3]) / 2; } else { toBar(q.rec, p.x, p.z, _l); cx = _l.x; cz = _l.z; } } const l = Math.hypot(p.x - cx, p.z - cz) || 1; return { x: p.x + ((p.x - cx) / l) * 2, z: p.z + ((p.z - cz) / l) * 2, until: 0 };
  }

  // ── bodies in the circuit
  /** Once a tick for everybody who is here. True when it has been taken: then its brain has no say. */
  tick(r, dt) {
    r.dazed = Math.max(0, r.dazed - dt); r.jolted = Math.max(0, r.jolted - dt); r.platform.toWorld(r.pos, _w); const s = this.I.strikes(_w); if (!s || r.jolted > 0) return false; const { on, id, by } = s; if (r.drinks) { if (on === 'pan') r.drink(id, by); return false; } return this.shock(r, on, id, by);
  }
  shock(r, on, id, by) {
    const e = this.sys.ctx.events, pos = r.platform.toWorld(r.pos, new Vector3()), team = by === 'player' ? 'player' : 'neutral'; e.emit('enemy:shock', { enemy: r, pos: pos.clone(), by }); const info = { type: 'shock', weapon: 'shock', team, by, on, id, source: 'current', point: r.centre(new Vector3()), normal: UP.clone(), dir: UP.clone(), zone: 'body', hitbox: null, impulse: 0.5 };
    if (!steady(r.def)) { const x = r.pos.x, z = r.pos.z; r.salted = !r.def.flies && this._stands(r); const { salted } = r; r.die({ ...info, amount: r.maxHealth }); if (salted) this.sys.ctx.convoyArt.pans.pillar(r.platform.id, { x, z }, VOLT.pillar, { what: r.type, by }); return true; }
    r.jolted = SHOCK.again; this.sys.ctx.combat.damage(r.target, { ...info, amount: VOLT.robots * (r.earthed ? 2 : 1) }); if (!r.alive) return true; r.stagger(VOLT.stun); r.dazed = VOLT.stun; r.eyeBoost = 1.6; return true;
  }
  /** Is there ground for a pillar under it: the floor of the works, and not the head of a stair? */
  _stands(r) { const A = this.sys.ctx.convoyArt, y = r.nav.floor(r.pos.x, r.pos.z, r.pos.y, 0.1, 1.4); return !!A?.pans?.pillar && y === y && Math.abs(y - r.platform.size[1]) < 0.45; }
  /** Dazed, everything hurts half as much again. */
  hurt(r, info) { return r.dazed > 0 && info.weapon !== 'shock' ? { ...info, amount: info.amount * VOLT.hurt } : info; }
}
