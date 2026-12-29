// Current (part ten, section 22 of docs/ARCHITECTURE.md): which pan a pair of feet stands in, whether it would strike there now, and where a shot at a breaker would run. ctx.physics.current.
//   - `Current` holds every pan and bar of the sections on stage (from `pans` and `bars` in layout.js) and what state they are in. It works nothing: whoever runs the works (src/convoy/current/, src/stubs/current.js) writes with set(), power() and drain() from convoy.onTick(), before the player moves; everybody else reads.
//   - `Run` is one shot on its way: a bar at once, each further pan and bar VOLT.hop later. The owner of the works steps it. reach() is the same thing foretold, so the frame, the marker beside the reticle and the robots all go by one answer.
//   - addCurrent() is what the player does with it. Shared by the real player and its stand-in.
import { Vector3 } from 'three'; import { VOLT } from '../world/layout.js';
const _l = new Vector3(), EPS = 0.05;
/** On these one is insulated; every other solid thing that stands over the floor of a pan is as good, but a floor of these carries like the pan under it. */ const CARRIES = new Set(['grate', 'metal']);
/** How near the top of something feet have to be to stand on it, and how far over its edge they may be. */ const TOP = 0.12, LAP = 0.12;

/** Does the piece of a bar from a to b ([x, z]) run through a box [x0, z0, x1, z1]? */
export function crosses(a, b, [x0, z0, x1, z1]) { let t0 = 0, t1 = 1; for (const [p, q, lo, hi] of [[a[0], b[0], x0, x1], [a[1], b[1], z0, z1]]) { const d = q - p; if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) return false; continue; } let u = (lo - p) / d, v = (hi - p) / d; if (u > v) { const s = u; u = v; v = s; } t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; } return true; }
/** The pans of a section that a bar (as in layout.js) touches, by id, in order along it. */
export function touched(bar, pans) { const out = []; for (let i = 0; i + 1 < bar.pts.length; i++) { if (bar.over?.includes(i)) continue; const [a, b] = [bar.pts[i], bar.pts[i + 1]], on = (p) => ((p.box[0] + p.box[2]) / 2 - a[0]) * (b[0] - a[0]) + ((p.box[1] + p.box[3]) / 2 - a[1]) * (b[1] - a[1]); for (const p of pans.filter((q) => !out.includes(q.id) && crosses(a, b, q.box)).sort((p, q) => on(p) - on(q))) out.push(p.id); } return out; }
const inside = (b, x, z, m = 0) => x > b[0] - m && x < b[2] + m && z > b[1] - m && z < b[3] + m;
/** Distance in plan from a point to a piece of a bar. */ const off = (s, x, z) => { const t = s.l2 > 0 ? Math.max(0, Math.min(1, ((x - s.x) * s.dx + (z - s.z) * s.dz) / s.l2)) : 0; return Math.hypot(x - s.x - s.dx * t, z - s.z - s.dz * t); };

export class Current {
  constructor(physics) { this.physics = physics; /** [{P, pans, bars, leads}]. */ this.sections = []; this._hit = { on: null, id: null, by: null, platform: null }; }
  /** Called by addPlatform for every platform whose def has `pans`. Its records: pan {pan (id), platform, def, box, y, state: 'dry' | 'wet' | 'live', by, bars, floor}, bar {bar (id), platform, def, live, by, pans, segs}. Leads lie among the pans of their bar with `lead: true`. */
  section(P) {
    const pans = P.def.pans.map((d) => ({ pan: d.id, platform: P, def: d, box: d.box, y: d.y, state: 'dry', by: null, bars: [], floor: P.collider(`floor_${d.id}`) ?? null, tops: [], lead: false }));
    const bars = P.def.bars.map((d) => ({ bar: d.id, platform: P, def: d, live: false, by: null, y: d.y, pans: d.pans.map((id) => pans.find((p) => p.pan === id)), segs: d.pts.slice(1).map((b, i) => { const a = d.pts[i]; return { x: a[0], z: a[1], dx: b[0] - a[0], dz: b[1] - a[1], l2: (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, over: !!d.over?.includes(i) }; }).filter((s) => !s.over) }));
    for (const b of bars) for (const p of b.pans) p.bars.push(b); const S = { P, pans, bars, leads: [], known: -1 }; this.sections.push(S); this._still(S); return S;
  }
  /** Is there any current to be had on stage? On trains 1 to 9 nothing below this line ever runs. */
  get any() { for (let i = 0; i < this.sections.length; i++) if (this.sections[i].P.enabled) return true; return false; }
  _sec(id) { for (const S of this.sections) if (S.P.id === id) return S; return null; }
  pan(platformId, id) { return this._sec(platformId)?.pans.find((p) => p.pan === id) ?? null; }
  bar(platformId, id) { return this._sec(platformId)?.bars.find((b) => b.bar === id) ?? null; }

  // ── the owner's
  /** What a pan is now: 'dry' | 'wet' | 'live'. Its floor sounds and splashes accordingly. */
  set(p, state, by = null) { p.state = state; p.by = by; if (p.floor) p.floor.surface = state === 'dry' ? 'pan' : 'brine'; }
  power(b, on, by = null) { b.live = !!on; b.by = by; for (const p of b.pans) if (p.lead) this.set(p, on ? 'live' : 'wet', by); }
  /** A jumper's lead: a strip of boards {platform (Platform), bar (id), box, y (what one stands on there)} that counts as a wet pan on that bar until unlead(rec). */
  lead({ platform, bar, box, y, by = null }) { const S = this._sec(platform.id), b = S?.bars.find((q) => q.bar === bar); if (!b) return null; const p = { pan: `lead_${++this._n}`, platform, def: null, box, y, state: b.live ? 'live' : 'wet', by, bars: [b], floor: null, tops: [], lead: true }; b.pans.push(p); S.leads.push(p); return p; }
  unlead(p) { const S = this._sec(p?.platform.id), i = S ? S.leads.indexOf(p) : -1; if (i < 0) return; S.leads.splice(i, 1); const b = p.bars[0]; b.pans.splice(b.pans.indexOf(p), 1); }
  _n = 0;
  /** Everything as the layout has it (a reset, a change of train): no bar live, every pan as it rests. */
  still() { for (const S of this.sections) this._still(S); }
  _still(S) { for (const p of [...S.leads]) this.unlead(p); for (const b of S.bars) this.power(b, false); for (const p of S.pans) this.set(p, p.def.rest); }

  // ── everybody's
  /** What stands in each pan and over its floor, once, and again whenever somebody has built something new on the platform. */
  _tops(S) { if (S.known === S.P.colliders.length) return; S.known = S.P.colliders.length; for (const p of S.pans) p.tops = S.P.colliders.filter((c) => c.solid && c !== p.floor && !c.def.over && c.kind !== 'bar' && c.aabb.min.x < p.box[2] && c.aabb.max.x > p.box[0] && c.aabb.min.z < p.box[3] && c.aabb.max.z > p.box[1] && (c.tags.includes('dynamic') || (c.aabb.max.y > p.y + 0.005 && c.aabb.min.y < p.y + 0.5))); }
  /** Are feet at l (on the platform) insulated from the pan they are over? */
  _dry(p, l) {
    let floor = p.y; const T = p.tops; for (let i = 0; i < T.length; i++) { const c = T[i]; if (!c.enabled) continue; const a = c.aabb; if (l.x < a.min.x - LAP || l.x > a.max.x + LAP || l.z < a.min.z - LAP || l.z > a.max.z + LAP) continue; const top = a.max.y; if (CARRIES.has(c.surface)) { if (top < p.y + 0.6 && l.y > top - TOP) floor = Math.max(floor, top); } else if (Math.abs(l.y - top) < TOP) return true; }
    return l.y - floor > VOLT.foot;
  }
  /** The pan a body with its feet at p (world) stands in, or is over, or null: {pan (id), state: 'dry' | 'wet' | 'live', insulated, platform (id), by, lead, rec}. insulated: on boards, rubber, crystal or anything else that stands in it, or more than VOLT.foot over its floor. Without `out` the answer is overwritten by the next one. */
  at(p, out = _at) {
    for (let s = 0; s < this.sections.length; s++) {
      const S = this.sections[s], P = S.P; if (!P.enabled) continue; P.toLocal(p, _l); if (Math.abs(_l.x) > P.size[0] / 2 || Math.abs(_l.z) > P.size[2] / 2) continue;
      for (let i = 0; i < S.leads.length; i++) { const q = S.leads[i], h = _l.y - q.y; if (h > -TOP && h < 2.4 && inside(q.box, _l.x, _l.z)) return tell(out, q, h > VOLT.foot); }
      for (let i = 0; i < S.pans.length; i++) { const q = S.pans[i]; if (_l.y < q.y - 0.3 || _l.y > q.y + 3 || !inside(q.box, _l.x, _l.z)) continue; this._tops(S); return tell(out, q, this._dry(q, _l)); } return null;
    } return null;
  }
  /** Would it strike a body with its feet at p (world) now? {on: 'pan' | 'bar', id, by, platform} or null, overwritten by the next answer. pad: so much nearer, metres. */
  strikes(p, pad = 0) {
    const H = this._hit; for (let s = 0; s < this.sections.length; s++) {
      const S = this.sections[s], P = S.P; if (!P.enabled) continue; P.toLocal(p, _l); if (Math.abs(_l.x) > P.size[0] / 2 + 1 || Math.abs(_l.z) > P.size[2] / 2 + 1) continue;
      for (let i = 0; i < S.leads.length; i++) { const q = S.leads[i], h = _l.y - q.y; if (q.state === 'live' && h > -TOP && h <= VOLT.foot && inside(q.box, _l.x, _l.z, pad)) { H.on = 'pan'; H.id = q.pan; H.by = q.by; H.platform = P.id; return H; } }
      for (let i = 0; i < S.pans.length; i++) { const q = S.pans[i]; if (q.state !== 'live' || _l.y < q.y - 0.3 || _l.y > q.y + 3 || !inside(q.box, _l.x, _l.z, pad)) continue; this._tops(S); if (this._dry(q, _l)) continue; H.on = 'pan'; H.id = q.pan; H.by = q.by; H.platform = P.id; return H; }
      for (let i = 0; i < S.bars.length; i++) { const b = S.bars[i]; if (!b.live) continue; const dy = Math.max(0, _l.y - b.y, b.y - 0.9 - (_l.y + 1.8)), r = VOLT.reach + pad; if (dy > r) continue; for (let k = 0; k < b.segs.length; k++) if (Math.hypot(off(b.segs[k], _l.x, _l.z), dy) < r) { H.on = 'bar'; H.id = b.bar; H.by = b.by; H.platform = P.id; return H; } }
    } return null;
  }
  live(p, pad = 0) { return this.strikes(p, pad) !== null; }
  /** Where a shot at this breaker would run, as things stand now: [{kind: 'bar' | 'pan', id, t}] in order, t in seconds after the bar goes live. Wet pans only; what is live already is not run through again. Fills and returns `out` (its entries are used again). */
  reach(platformId, barId, out = []) {
    const S = this._sec(platformId), first = S?.bars.find((b) => b.bar === barId); let n = 0; const put = (kind, id, t, rec) => { const e = (out[n] ??= { kind, id, t }); e.kind = kind; e.id = id; e.t = t; _q[n++] = rec; }; if (!first) { out.length = 0; return out; }
    put('bar', barId, 0, first); for (let i = 0; i < n; i++) { const rec = _q[i], t = out[i].t + VOLT.hop; if (out[i].kind === 'bar') { for (const p of rec.pans) if (p.state === 'wet' && !seen(p, n)) put('pan', p.pan, t, p); } else for (const b of rec.bars) if (!b.live && !seen(b, n)) put('bar', b.bar, t, b); }
    out.length = n; _q.fill(null, 0, n); return out;
  }
}
const _q = [], seen = (rec, n) => { for (let i = 0; i < n; i++) if (_q[i] === rec) return true; return false; };
const _at = { pan: null, state: null, insulated: false, platform: null, by: null, lead: false, rec: null }, tell = (o, q, dry) => { o.pan = q.pan; o.state = q.state; o.insulated = dry; o.platform = q.platform.id; o.by = q.by; o.lead = q.lead; o.rec = q; return o; };

/**
 * One shot on its way through the works. new Run(first bar's record, by, {bar(rec, by, run), pan(rec, by, run)}): the owner makes live what it is handed (power(), set()) and lets it die again after VOLT.live; step(dt) once a tick. Nothing is run through twice, and a pan that is wetted while a bar in it is still live is caught as well.
 */
export class Run {
  constructor(first, by, on) { this.by = by; this.on = on; this.nodes = []; this.done = false; this.pans = 0; this._take(first, true); }
  _take(rec, bar) { this.nodes.push({ rec, bar, age: 0 }); if (!bar && !rec.lead) this.pans++; this.on[bar ? 'bar' : 'pan'](rec, this.by, this); }
  _has(rec) { for (const n of this.nodes) if (n.rec === rec) return true; return false; }
  step(dt) {
    let left = false; const N = this.nodes, was = N.length; for (let i = 0; i < was; i++) { const n = N[i], { rec } = n; n.age += dt; const live = n.bar ? rec.live : rec.state === 'live'; if (!live) continue; left = true; if (n.age < VOLT.hop - 1e-6) continue; if (n.bar) { for (const p of rec.pans) if (p.state === 'wet' && !p.lead && !this._has(p)) this._take(p, false); } else for (const b of rec.bars) if (!b.live && !this._has(b)) this._take(b, true); }
    this.done = !left && N.length === was; return !this.done;
  }
  /** What it will still come to, as things stand now: calls fn('bar' | 'pan', rec, seconds). */
  ahead(fn) { const Q = []; for (const n of this.nodes) if (n.bar ? n.rec.live : n.rec.state === 'live') Q.push([n.rec, n.bar, Math.max(0, VOLT.hop - n.age)]); Q.sort((a, b) => a[2] - b[2]); for (let i = 0; i < Q.length; i++) { const [rec, bar, t] = Q[i]; for (const o of bar ? rec.pans : rec.bars) { if (o.lead || (bar ? o.state !== 'wet' : o.live) || this._has(o) || Q.some((q) => q[0] === o)) continue; Q.push([o, !bar, t + VOLT.hop]); fn(bar ? 'pan' : 'bar', o, t); } } }
}

/**
 * Gives a player p: `inPan` ('dry' | 'wet' | 'live' | null: the state of the pan they are in or over), `insulated` (nothing that is in a pan reaches them: on boards, rubber, crystal, in the air, or in no pan at all), currentTick(dt) (once a tick, before they move) and currentDrop() (a teleport, a mount, a reset).
 * Whoever a live pan or a live bar has takes VOLT.player at once and VOLT.burn a second for as long as it lasts; nothing holds them. hurt(amount, info): the player module's own damage(); if it says 0 (a dash) the first jolt is still to come. info: {type: 'shock', weapon: 'shock', by, on: 'pan' | 'bar'}.
 * Emits `player:pan {state, insulated, pos}` when either changes and `player:shock {on, by, pos, what: 'pan' | 'bar', id}` when it takes them and when it lets go.
 */
export function addCurrent(ctx, p, { hurt = (a, i) => p.damage(a, i) } = {}) {
  const C = ctx.physics.current, emit = (n, e) => ctx.events.emit(n, e); let shocked = false, jolted = false, out = 9, what = null, id = null, by = null; p.inPan = null; p.insulated = true;
  const say = (state, dry) => { if (state === p.inPan && dry === p.insulated) return; p.inPan = state; p.insulated = dry; emit('player:pan', { state, insulated: dry, pos: p.body.pos.clone() }); };
  const free = () => { if (!shocked) return; shocked = false; out = 0; emit('player:shock', { on: false, by, pos: p.body.pos.clone(), what, id }); };
  p.currentDrop = () => { free(); jolted = false; out = 9; say(null, true); };
  p.currentTick = (dt) => {
    if (!C.any) { if (p.inPan !== null || shocked) p.currentDrop(); return; } const pos = p.body.pos, a = C.at(pos); say(a ? a.state : null, a ? a.insulated : true);
    const s = p.alive && !p.mounted && !ctx.game.cinematic && ctx.game.state === 'playing' ? C.strikes(pos) : null; if (!s) { free(); out += dt; if (out > 0.5) jolted = false; return; }
    what = s.on; id = s.id; by = s.by; if (!shocked) { shocked = true; emit('player:shock', { on: true, by, pos: pos.clone(), what, id }); }
    const amount = (jolted ? 0 : VOLT.player) + VOLT.burn * dt, got = hurt(amount, { amount, type: 'shock', weapon: 'shock', by, on: what, id, team: 'neutral', source: 'current', point: pos.clone(), dir: UP.clone(), zone: 'body' }); if (got !== 0) jolted = true;
  };
  return p;
}
const UP = new Vector3(0, 1, 0);
