// Plain working hazards of the minster (train 11) for the convoy stand-in, the real convoy module until its own are written, and the tests: stones that melt in rain and in streams, spouts and awnings with their plates, loads that hang on salt and come down, the rain dial, the altar. White boxes that get thinner, a blue column, a lit plate are all one sees.
// The real ones live in src/convoy/rain/ (section 23 of docs/ARCHITECTURE.md, docs/handoff/minster.md). What matters in both: every stone, spout and awning is changed from convoy.onTick(), before the player moves, and only through ctx.physics.melt; what a spout takes is worked out there (hits, reach), and what a stream does to the player is the core's business too.
import { BoxGeometry, CircleGeometry, CylinderGeometry, Mesh, MeshStandardMaterial, Object3D, RingGeometry, Vector3 } from 'three'; import { KD, MELT } from '../world/layout.js'; import { STAGES, stageBox } from '../core/melt.js';
const TRAIN = 11, _a = new Vector3(), _l = new Vector3(), clamp01 = (v) => Math.min(1, Math.max(0, v));
/** Whom a stream only slows, and who falls harder. In here the type is enough. */
const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer', 'condenser', 'mason', 'keeper']);
/** A stage is a third of the way from whole (0) to gone (1). */ const stageOf = (w) => STAGES[Math.min(3, Math.floor(w * 3 + 1e-6))], wearOf = (s) => STAGES.indexOf(s) / 3;

export function createMelt(ctx) {
  const C = ctx.convoy, M = ctx.physics.melt, Ps = C.trainCars(TRAIN), emit = (n, e) => ctx.events.emit(n, e), on = () => C.train === TRAIN, own = () => !ctx.enemies?.washes;
  const targets = []; let taken = false, frozen = false, paid = false; /** Sections without a roof, and how much faster it rains there. */ const deluge = new Map(); const staff = (v) => { if (v === taken) return; taken = v; for (const t of targets) v ? ctx.combat?.register(t) : ctx.combat?.unregister(t); };
  /** A plate: 0.3 m round a point on a platform; any hit from the player trips it. */
  const mark = (P, m, plate, of, fn) => { const n = new Object3D(); n.name = m.name; n.position.copy(m.pos); n.rotation.y = m.ry; P.object3D.add(n); n.updateWorldMatrix(true, false); const t = { team: 'neutral', alive: true, root: n, platform: P, radius: 0.5, marker: m, plate, of, panel: m.name, hitboxes: [{ node: n, type: 'sphere', c: [0, 0, 0], r: 0.3, zone: 'plate', mult: 1, surface: 'metal' }], onDamage: (i) => { if (i.team === 'player') fn(); return { dealt: 0, killed: false }; } }; targets.push(t); return t; };
  const world = (P, x, y, z) => P.toWorld(new Vector3(x, y, z)), teamOf = (by) => (by === 'player' ? 'player' : 'neutral'), middle = (d) => [(d.box[0] + d.box[3]) / 2, (d.box[1] + d.box[4]) / 2, (d.box[2] + d.box[5]) / 2];
  const playerAt = (P) => P.toLocal(ctx.player?.body?.pos ?? _a.set(0, -99, 0), _l);

  // ── stones
  /** wear: 0 whole .. 1 gone; wet: 0 | 'rain' | 'stream'; to, rate: where a script or a mason is taking it. */
  const stones = Ps.flatMap((P) => P.def.stones.map((d) => ({ id: d.id, platform: P.id, kind: d.kind, stage: d.rest ?? 'whole', wear: wearOf(d.rest ?? 'whole'), wet: 0, open: d.open, def: d, P, rec: M.stone(P.id, d.id), by: null, to: null, rate: 0, cracked: false }))), stoneBy = new Map(stones.map((s) => [s.rec, s])), stoneOf = (id, n) => stones.find((s) => s.platform === id && s.id === n) ?? null;
  const say = (s, extra) => ({ platform: s.platform, stone: s.id, kind: s.kind, stage: s.stage, by: s.rec.by, pos: world(s.P, ...middle(s.def)), size: [s.def.box[3] - s.def.box[0], s.def.box[4] - s.def.box[1], s.def.box[5] - s.def.box[2]], ...extra });
  const rectOf = (d) => [d.box[0], d.box[2], d.box[3], d.box[5]];
  M.onChange((rec, from) => {
    const s = stoneBy.get(rec); if (!s) return; s.stage = rec.stage; if (rec.by === null) return; /* laid again by a reset: nobody hears of it */ const down = STAGES.indexOf(rec.stage) > STAGES.indexOf(from); if (!down) { emit('stone:laid', say(s)); return; }
    emit('stone:stage', say(s)); if (rec.stage !== 'gone') return; emit('stone:gone', say(s)); if (s.kind === 'slab') { emit('floor:gone', { platform: s.platform, stone: s.id, by: rec.by, pos: world(s.P, middle(s.def)[0], KD, middle(s.def)[2]), rect: rectOf(s.def) }); drop(s); }
  });
  /** Is anybody where this stone would come back to? */
  const nobody = (s) => { const [x0, y0, z0, x1, y1, z1] = s.def.box, is = (l, h) => l.x > x0 - 0.45 && l.x < x1 + 0.45 && l.z > z0 - 0.45 && l.z < z1 + 0.45 && l.y < y1 && l.y + h > y0; if (is(playerAt(s.P), 1.8)) return false; for (const e of ctx.enemies?.list ?? []) if (e.alive && e.root && e.platform === s.P && is(s.P.toLocal(feet(e), _l), 1.9)) return false; return true; };
  const stoneTick = (s, dt) => {
    const streams = s.stage === 'gone' ? null : runningOn(s); s.wet = streams ? 'stream' : s.stage !== 'gone' && M.rained(s.rec) && !paid ? 'rain' : 0; M.soak(s.rec, s.wet === 'stream');
    if (s.to !== null) { const d = s.to - s.wear, st = s.rate * dt; if (d < 0 && s.stage === 'gone' && !nobody(s)) return; s.wear += Math.max(-st, Math.min(st, d)); if (Math.abs(s.to - s.wear) < 1e-6) { s.wear = s.to; s.to = null; } } else if (frozen) return;
    else if (streams) { s.by = streams.by; s.wear += dt / MELT.stream; } else if (s.wet === 'rain') { const l = playerAt(s.P), [x, , z] = middle(s.def), k = deluge.get(s.platform) ?? 1; if (k > 1 || Math.hypot(l.x - x, l.z - z) < MELT.near) { s.by = k > 1 ? 'crown' : 'rain'; s.wear += (dt * k) / MELT.rain; } }
    if (s.kind === 'slab' && streams && !s.cracked && (1 - s.wear) * MELT.stream <= MELT.crack) { s.cracked = true; emit('floor:crack', { platform: s.platform, stone: s.id, time: MELT.crack, by: s.by, pos: world(s.P, middle(s.def)[0], KD, middle(s.def)[2]), rect: rectOf(s.def) }); }
    s.wear = clamp01(s.wear); if (s.wear < 0.66) s.cracked = false; const want = stageOf(s.wear); if (want !== s.rec.stage && s.rec.next !== want) M.set(s.rec, want, s.by ?? 'script');
  };
  const runningOn = (s) => { for (const g of spouts) if (g.state === 'running' && g.P === s.P && M.hits(g.rec, s.rec)) return g; return null; };
  const relaid = (id = null) => { for (const s of stones) if (!id || s.platform === id) { s.wear = wearOf(s.def.rest ?? 'whole'); s.to = null; s.wet = 0; s.by = null; s.cracked = false; s.stage = s.rec.stage; } };

  // ── robots. Only while they do not look after themselves (`enemies.washes`): one of the real ones that this knows nothing about is simply gone.
  const real = () => ctx.game?.using?.enemies === 'real', feet = (e) => { e.root.getWorldPosition(_a); if (!real()) _a.y -= 0.9; return _a; };
  const hit = (e, amount, weapon, by, pos) => ctx.combat.damage(e.target, { amount, point: pos, normal: new Vector3(0, 1, 0), dir: new Vector3(0, -1, 0), zone: 'body', weapon, team: teamOf(by), source: weapon, type: weapon, impulse: 0.5 });
  const drop = (s) => { if (!own()) return; const [x0, , z0, x1, , z1] = s.def.box; for (const e of [...(ctx.enemies?.list ?? [])]) { if (!e.alive || !e.root || e.platform !== s.P) continue; const pos = feet(e).clone(); s.P.toLocal(pos, _l); if (_l.x < x0 || _l.x > x1 || _l.z < z0 || _l.z > z1 || Math.abs(_l.y - KD) > 0.3) continue; emit('enemy:fell', { enemy: e, pos, by: s.rec.by }); hit(e, HEAVY.has(e.type) ? MELT.fallHeavy : MELT.fall, 'fall', s.rec.by, pos); if (!e.alive) continue; if (real()) ctx.enemies.kill?.(e, { weapon: 'fall', type: 'fall', team: teamOf(s.rec.by) }); else { e.root.position.y -= MELT.crypt; e.root.updateWorldMatrix(true, false); } } };
  const drench = (g) => { if (!own()) return; for (const e of [...(ctx.enemies?.list ?? [])]) { if (!e.alive || !e.root || e.platform !== g.P || g.had.has(e)) continue; const pos = feet(e).clone(); if (M.streamAt(pos) !== g.rec) continue; g.had.add(e); emit('enemy:drenched', { enemy: e, pos, by: g.by }); if (!HEAVY.has(e.type)) hit(e, MELT.drench, 'spout', g.by, pos); } };

  // ── spouts
  const spouts = Ps.flatMap((P) => P.def.spouts.map((d) => ({ id: d.id, platform: P.id, state: 'ready', locked: false, t: 0, by: null, panels: [], def: d, P, rec: M.spout(P.id, d.id), seconds: MELT.run, /** Robots it has had in this run. */ had: new Set() }))), spoutOf = (id, g) => spouts.find((x) => x.platform === id && x.id === g) ?? null, foot = (g) => world(g.P, g.def.ring[0], KD, g.def.ring[1]);
  const running = (g, v) => emit('spout:run', { platform: g.platform, spout: g.id, on: v, by: g.by, pos: foot(g), ring: g.def.ring }), shut = (g) => { if (g.state !== 'running') return; M.stream(g.rec, false); running(g, false); };
  const spoutTick = (g, dt) => { if (g.state === 'ready') return; if (g.state === 'running') drench(g); if ((g.t -= dt) > 0) return; if (g.state === 'warn') { g.state = 'running'; g.t = g.seconds; g.had.clear(); M.stream(g.rec, true, g.by); running(g, true); } else if (g.state === 'running') { shut(g); g.state = 'spent'; g.t = MELT.again; } else { g.state = 'ready'; g.t = 0; g.by = null; } };
  for (const g of spouts) for (const name of g.def.panels) { const m = g.P.marker(name); g.panels.push(mark(g.P, m, 'spout', g.id, () => { emit('spout:ping', { platform: g.platform, spout: g.id, panel: name, by: 'player', pos: world(g.P, ...m.pos.toArray()) }); api.spouts.run(g.platform, g.id, 'player'); })); }

  // ── awnings
  const awnings = Ps.flatMap((P) => P.def.awnings.map((d) => ({ id: d.id, platform: P.id, state: 'in', t: 0, by: null, panels: [], def: d, P, rec: M.awning(P.id, d.id), seconds: MELT.awning }))), awningOf = (id, a) => awnings.find((x) => x.platform === id && x.id === a) ?? null;
  const cloth = (a, v) => { M.out(a.rec, v, a.by); emit('awning:out', { platform: a.platform, awning: a.id, on: v, by: a.by, pos: world(a.P, (a.def.box[0] + a.def.box[2]) / 2, a.def.y, (a.def.box[1] + a.def.box[3]) / 2), rect: a.def.box }); };
  const awningTick = (a, dt) => { if (a.state === 'in' || (a.t -= dt) > 0) return; if (a.state === 'warn') { a.state = 'out'; a.t = a.seconds; cloth(a, true); } else if (a.state === 'out') { cloth(a, false); a.state = 'spent'; a.t = MELT.awningAgain; } else { a.state = 'in'; a.t = 0; a.by = null; } };
  for (const a of awnings) for (const name of a.def.panels) { const m = a.P.marker(name); a.panels.push(mark(a.P, m, 'awning', a.id, () => { emit('awning:ping', { platform: a.platform, awning: a.id, panel: name, by: 'player', pos: world(a.P, ...m.pos.toArray()) }); api.awnings.drop(a.platform, a.id, 'player'); })); }

  // ── loads
  const loads = Ps.flatMap((P) => P.def.loads.map((d) => ({ id: d.id, platform: P.id, state: 'hung', t: 0, v: 0, by: null, def: d, P, collider: P.collider(`load_${d.id}`), s: stoneOf(P.id, d.corbel) }))), loadOf = (id, l) => loads.find((x) => x.platform === id && x.id === l) ?? null, under = (l) => world(l.P, l.def.ring[0], KD, l.def.ring[1]);
  const put = (l, y, solid) => { const c = l.collider; c.center.y = y; c.enabled = solid; c.refresh(); }, hang = (l) => { l.state = 'hung'; l.t = l.v = 0; l.by = null; put(l, l.def.at[1], true); }, floor = (l) => KD + l.def.size[1] / 2;
  const land = (l) => {
    const [x, z, r] = l.def.ring, pos = under(l); l.state = 'down'; l.t = MELT.down; put(l, floor(l), false); emit('load:land', { platform: l.platform, load: l.id, by: l.by, pos }); const p = ctx.player, q = playerAt(l.P); if (p?.alive && Math.hypot(q.x - x, q.z - z) < r && q.y > KD - 0.5 && q.y < KD + 2.5) p.damage(MELT.load, { amount: MELT.load, type: 'load', weapon: 'load', by: l.by, on: l.id, team: 'neutral', source: 'load', point: pos.clone(), dir: new Vector3(0, -1, 0), zone: 'body' });
    for (const e of [...(ctx.enemies?.list ?? [])]) { if (!e.alive || !e.root || e.platform !== l.P) continue; const at = feet(e).clone(); l.P.toLocal(at, _l); if (Math.hypot(_l.x - x, _l.z - z) < r && Math.abs(_l.y - KD) < 1) hit(e, MELT.loadRobots, 'load', l.by, at); }
  };
  const clear = (l) => { const { half: h, center: k } = l.collider, is = (q) => Math.abs(q.x - k.x) < h.x + 0.4 && Math.abs(q.z - k.z) < h.z + 0.4 && q.y < k.y + h.y && q.y > KD - 1; if (is(playerAt(l.P))) return false; for (const e of ctx.enemies?.list ?? []) if (e.alive && e.root && e.platform === l.P && is(l.P.toLocal(feet(e), _l))) return false; return true; };
  const loadTick = (l, dt) => {
    if (l.state === 'hung') { if (l.s.stage === 'gone') { l.state = 'warn'; l.t = MELT.hang; l.by = l.s.rec.by; emit('load:warn', { platform: l.platform, load: l.id, time: MELT.hang, by: l.by, pos: under(l), ring: l.def.ring }); } return; }
    if (l.state === 'warn') { if ((l.t -= dt) > 0) return; l.state = 'falling'; l.v = 0; put(l, l.def.at[1], false); emit('load:fall', { platform: l.platform, load: l.id, by: l.by, pos: world(l.P, ...l.def.at) }); return; }
    if (l.state === 'falling') { l.v += 20 * dt; const y = l.collider.center.y - l.v * dt; for (const a of awnings) if (a.P === l.P && a.state === 'out' && a.def.y < l.collider.center.y && a.def.y >= y - l.def.size[1] / 2 && l.def.ring[0] > a.def.box[0] && l.def.ring[0] < a.def.box[2] && l.def.ring[1] > a.def.box[1] && l.def.ring[1] < a.def.box[3]) api.awnings.tear(a.platform, a.id); if (y > floor(l)) put(l, y, false); else land(l); return; }
    if (!l.collider.enabled && clear(l)) l.collider.enabled = true; if (l.t > 0) l.t -= dt; else if (l.s.stage === 'whole') hang(l);
  };

  // ── the dial, the altar, the town
  const minster = { left: 1, active: false, to: 1, rate: 0, setLeft(v, seconds = 0) { minster.to = clamp01(v); if (seconds > 0) minster.rate = Math.abs(minster.to - minster.left) / seconds; else minster.left = minster.to; }, setActive(v = true) { minster.active = !!v; }, clear() { minster.left = minster.to = 1; minster.active = false; } };
  const altar = { get paid() { return paid; }, pay() { if (paid) return 0; paid = true; for (const g of spouts) { shut(g); g.state = 'spent'; g.t = Infinity; } minster.active = false; emit('altar:pay', { pos: C.get('crossing').markerWorld('penny_dish'), seconds: MELT.pay }); return MELT.pay; } };
  const washed = Object.assign((v = 0) => { washed.v = clamp01(+v); return 0; }, { v: 0 }), mirror = Object.assign((v = true) => { mirror.v = v ? 1 : 0; return 0; }, { v: 0 });
  /** What to keep out of, made once a tick. */ const lists = new Map(), _r = { stones: [], loads: [] };
  const dangers = (id) => {
    const out = [], put = (kind, k, t, by, where) => { const o = out.find((q) => q.kind === kind && q.id === k); if (o) { if (t < o.t) { o.t = t; o.by = by; } return; } out.push({ kind, id: k, ...where, t, by }); };
    for (const g of spouts) { if (g.platform !== id || (g.state !== 'warn' && g.state !== 'running')) continue; const wait = g.state === 'warn' ? g.t : 0; put('stream', g.id, wait, g.by, { ring: g.def.ring }); M.reach(id, g.id, _r); for (const n of _r.stones) { const s = stoneOf(id, n), t = wait + (1 - s.wear) * MELT.stream; if (t > wait + (g.state === 'warn' ? g.seconds : g.t)) continue; if (s.kind === 'slab') put('floor', n, t, g.by, { rect: rectOf(s.def) }); if (s.def.hold) { const l = loadOf(id, s.def.hold); if (l.state === 'hung') put('load', l.id, t + MELT.hang, g.by, { ring: l.def.ring }); } } }
    for (const s of stones) if (s.platform === id && s.kind === 'slab' && s.stage === 'thin' && s.wet === 'rain') { const t = ((1 - s.wear) * MELT.rain) / (deluge.get(id) ?? 1); if (t < 3) put('floor', s.id, t, s.by, { rect: rectOf(s.def) }); } for (const l of loads) if (l.platform === id && (l.state === 'warn' || l.state === 'falling')) put('load', l.id, l.state === 'warn' ? l.t : 0, l.by, { ring: l.def.ring }); return out;
  };

  const api = {
    stones: {
      list: stones, get: stoneOf, /** Nothing melts by itself. */ get frozen() { return frozen; },
      /** Take a stone to a stage, down or up, over so many seconds (0: at once). It does not come back where somebody stands. */ set(id, sid, stage, { seconds = 0, by = 'script' } = {}) { const s = stoneOf(id, sid); if (!s || !on() || !STAGES.includes(stage)) return false; s.by = by; const to = wearOf(stage); if (seconds > 0) { s.to = to; s.rate = Math.abs(to - s.wear) / seconds; return true; } if (to < s.wear && s.stage === 'gone' && !nobody(s)) { s.to = to; s.rate = 1e3; return true; } s.to = null; s.wear = to; M.set(s.rec, stage, by); return true; },
      relay(id = null) { M.relay(id); relaid(id); for (const l of loads) if (!id || l.platform === id) hang(l); }, freeze(v = true) { frozen = !!v; },
      /** The roof of a section is off: every stone in it is out in the rain, and that comes down so many times as hard. 0 or 1 ends it. */ deluge(id, k = MELT.deluge) { if (k > 1) deluge.set(id, k); else deluge.delete(id); M.sky(id, k > 1); },
      clear() { frozen = false; for (const id of [...deluge.keys()]) api.stones.deluge(id, 0); api.stones.relay(); },
    },
    spouts: {
      list: spouts, get: spoutOf,
      run(id, gid, by = 'script', { warn = by === 'player' ? MELT.warn : MELT.warnBy, seconds = MELT.run } = {}) { const g = spoutOf(id, gid); if (!g || !on() || paid || g.state !== 'ready' || (g.locked && by !== 'script')) return false; g.state = 'warn'; g.t = Math.max(0.001, warn); g.seconds = seconds; g.by = by; emit('spout:warn', { platform: id, spout: gid, ring: g.def.ring, time: warn, by, takes: M.reach(id, gid, { stones: [], loads: [] }), pos: foot(g) }); return true; },
      lock(id, gid, v = true) { const g = spoutOf(id, gid); if (g) g.locked = !!v; }, /** Would a shot do anything? */ lit: (g) => !paid && g.state === 'ready' && !g.locked, clear() { for (const g of spouts) { M.stream(g.rec, false); g.state = 'ready'; g.t = 0; g.by = null; g.locked = false; g.had.clear(); } },
    },
    awnings: {
      list: awnings, get: awningOf,
      drop(id, aid, by = 'script', { warn = by === 'player' ? MELT.warn : MELT.warnBy, seconds = MELT.awning } = {}) { const a = awningOf(id, aid); if (!a || !on() || a.state !== 'in') return false; a.state = 'warn'; a.t = Math.max(0.001, warn); a.seconds = seconds; a.by = by; return true; },
      tear(id, aid) { const a = awningOf(id, aid); if (!a || (a.state !== 'out' && a.state !== 'warn')) return false; if (a.state === 'out') cloth(a, false); a.state = 'spent'; a.t = MELT.awningAgain; emit('awning:tear', { platform: id, awning: aid, pos: world(a.P, (a.def.box[0] + a.def.box[2]) / 2, a.def.y, (a.def.box[1] + a.def.box[3]) / 2), rect: a.def.box }); return true; },
      lit: (a) => a.state === 'in', clear() { for (const a of awnings) { M.out(a.rec, false); a.state = 'in'; a.t = 0; a.by = null; } },
    },
    loads: { list: loads, get: loadOf, /** Without its corbel: it comes down as if that had gone. */ drop(id, lid, by = 'script') { const l = loadOf(id, lid); if (!l || !on() || l.state !== 'hung') return false; l.state = 'warn'; l.t = MELT.hang; l.by = by; emit('load:warn', { platform: id, load: lid, time: MELT.hang, by, pos: under(l), ring: l.def.ring }); return true; }, clear() { for (const l of loads) hang(l); } },
    /** What robots keep out of: [{kind: 'stream' | 'floor' | 'load', id, ring: [x, z, r] | rect: [x0, z0, x1, z1], t (seconds until it comes, 0: it is there), by}] on the platform; the same array until the next tick. */ danger(id) { let l = lists.get(id); if (!l) lists.set(id, (l = dangers(id))); return l; },
    minster, altar, washed, mirror,
  };
  const reset = () => { paid = false; api.stones.clear(); api.spouts.clear(); api.awnings.clear(); api.loads.clear(); minster.clear(); washed.v = mirror.v = 0; lists.clear(); staff(on()); };
  C.onTick((dt) => {
    if (!on() || dt <= 0) return; lists.clear(); for (const g of spouts) spoutTick(g, dt); for (const a of awnings) awningTick(a, dt); for (const s of stones) stoneTick(s, dt); for (const l of loads) loadTick(l, dt); if (minster.left !== minster.to) { const k = minster.rate * dt; minster.left += Math.max(-k, Math.min(k, minster.to - minster.left)); }
  });
  ctx.events.on('convoy:train', reset); reset();

  // ── something to look at
  let show = () => {}; if (!ctx.headless) {
    const mat = (name, color, roughness, emissive = 0, more = {}) => new MeshStandardMaterial({ name, color, roughness, emissive, emissiveIntensity: emissive ? 1.6 : 0, ...more }), M_ = { whole: mat('M_salt', 0xf2ede4, 0.8), worn: mat('M_salt_worn', 0xe4ddd0, 0.6), thin: mat('M_salt_thin', 0xe8c890, 0.4, 0x4a3010), wet: mat('M_salt_wet', 0xb4c4cc, 0.2), water: mat('M_water', 0x8ab4cc, 0.1, 0, { transparent: true, opacity: 0.45 }), ring: mat('M_ring', 0xffa020, 0.4, 0xffa020), lead: mat('M_lead', 0x5a6068, 0.6), stone: mat('M_saint', 0x4a4c50, 0.8), lit: mat('M_plate', 0xffa020, 0.4, 0xffa020), out: mat('M_plate_out', 0x3a3026, 0.8) };
    const unit = new BoxGeometry(1, 1, 1), disc = new CircleGeometry(0.3, 24), square = new BoxGeometry(0.52, 0.52, 0.04), add = (P, g, m, name) => { const o = new Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; P.object3D.add(o); return o; }, fit = (o, [x0, y0, z0, x1, y1, z1]) => { o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); o.scale.set(x1 - x0, y1 - y0, z1 - z0); };
    const blocks = stones.map((s) => [s, add(s.P, unit, M_.whole, `stone_${s.id}`), null]), falls = spouts.map((g) => { const [x, z, r] = g.def.ring, top = g.def.at[1], w = add(g.P, new CylinderGeometry(r * 0.8, r, top - KD, 24, 1, true), M_.water, `water_${g.id}`), o = add(g.P, new RingGeometry(r - 0.12, r, 48), M_.ring, `ring_${g.id}`), k = add(g.P, unit, M_.lead, `spout_${g.id}`); w.castShadow = false; w.position.set(x, (top + KD) / 2, z); o.rotation.x = -Math.PI / 2; o.position.set(x, KD + 0.03, z); fit(k, [g.def.at[0] - 0.35, top + 0.05, g.def.at[2] - 0.35, g.def.at[0] + 0.35, top + 0.65, g.def.at[2] + 0.35]); return [g, w, o]; });
    const cloths = awnings.map((a) => { const o = add(a.P, unit, M_.lead, `awning_${a.id}`), [x0, z0, x1, z1] = a.def.box; fit(o, [x0, a.def.y, z0, x1, a.def.y + 0.12, z1]); return [a, o]; }), weights = loads.map((l) => { const o = add(l.P, unit, l.def.what === 'bell' ? M_.lead : M_.stone, `load_${l.id}`); o.scale.set(...l.def.size); return [l, o]; });
    const plates = [...spouts.flatMap((g) => g.panels.map((t) => [t, () => api.spouts.lit(g), disc])), ...awnings.flatMap((a) => a.panels.map((t) => [t, () => api.awnings.lit(a), square]))].map(([t, lit, g]) => { const m = new Mesh(g, M_.lit); m.rotation.y = Math.PI; t.root.add(m); return [m, lit]; });
    show = () => { if (!on()) return; for (const b of blocks) { const [s, o] = b; o.visible = s.stage !== 'gone'; if (b[2] !== s.stage) { b[2] = s.stage; fit(o, stageBox(s.def, s.stage)); } o.material = s.wet === 'stream' ? M_.wet : M_[s.stage] ?? M_.thin; } for (const [g, w, o] of falls) { w.visible = g.state === 'running'; o.visible = g.state === 'warn' || g.state === 'running'; } for (const [a, o] of cloths) o.visible = a.state === 'out'; for (const [l, o] of weights) o.position.copy(l.collider.center); for (const [m, lit] of plates) m.material = lit() ? M_.lit : M_.out; };
  }
  return { api, reset, update() { show(); } };
}
