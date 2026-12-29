// Plain working locks for the convoy stand-in, the real convoy module until its own are written, and the tests: pounds that fill and empty, gates with their paddle plates and races, the barges on them, the back-pumps, the capstan. A flat sheet of water per pound is all one sees.
// The real ones live in src/convoy/water/ (section 20 of docs/ARCHITECTURE.md, docs/handoff/canal.md). What matters in both: every level, every race, every leaf and every barge is changed from convoy.onTick(), before the player moves; a pound does not go back
// to its rest while the player stands in a gateway or a culvert of it; and a leaf never shuts on anybody.
import { Mesh, Object3D, PlaneGeometry, Vector3 } from 'three'; import { LOCK, WASH } from '../world/layout.js'; import { ease } from '../core/math.js';
const TRAIN = 8, _a = new Vector3(), _l = new Vector3(), _d = new Vector3();
/** Whom water does not float and a race only shoves; the legger stands on it, the diver under it. In here the type is enough. */
const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'legger']), SHUT = new Set(['shut', 'spent']);

export function createWater(ctx) {
  const C = ctx.convoy, W = ctx.physics.waters, Ps = C.trainCars(TRAIN), emit = (n, e) => ctx.events.emit(n, e), body = () => ctx.player?.body, on = () => C.train === TRAIN;
  const targets = []; let taken = false; const staff = (v) => { if (v === taken) return; taken = v; for (const t of targets) v ? ctx.combat?.register(t) : ctx.combat?.unregister(t); };
  /** A paddle plate: 0.3 m round a point on a platform, shot at by the player. */
  const mark = (P, m, fn) => { const n = new Object3D(); n.position.copy(m.pos); n.position.x -= Math.sin(m.ry) * 0.06; n.position.z -= Math.cos(m.ry) * 0.06; P.object3D.add(n); n.updateWorldMatrix(true, false); const t = { team: 'neutral', alive: true, root: n, platform: P, radius: 0.5, hitboxes: [{ node: n, type: 'sphere', c: [0, 0, 0], r: 0.3, zone: 'plate', mult: 1, surface: 'metal' }], onDamage: (i) => { if (i.team === 'player') fn(); return { dealt: 0, killed: false }; } }; targets.push(t); return t; };

  // ── pounds
  /** level: height of the surface on the platform; t: seconds left of a move; idle: seconds until it goes back to its rest by itself. */
  const pounds = Ps.flatMap((P) => P.def.pounds.map((d) => ({ id: d.id, platform: P.id, state: d.rest, level: d[d.rest], t: 0, held: false, by: null, idle: 0, floats: d.floats, P, def: d, from: 0, to: 0, span: 0, leaves: [], water: W.add({ name: `${P.id}/${d.id}`, pound: d.id, platform: P, rects: [d.box, d.culvert, d.channel].filter(Boolean), bed: d.bed, level: d[d.rest] }) })));
  const poundOf = (id, p) => pounds.find((x) => x.platform === id && x.id === p) ?? null, side = (p) => (p.state === 'high' || p.state === 'rising' ? 'high' : 'low');
  const lie = (p, put = false) => { for (const f of p.floats) { const y = p.P.position.y + p.level + LOCK.free; put ? C.put(f.id, f.x, y, p.P.position.z + f.z, { ry: (f.ry * Math.PI) / 180 }) : C.move(f.id, f.x, y, p.P.position.z + f.z); } };
  const settleAt = (p, to) => { p.state = to; p.level = p.water.level = p.def[to]; p.t = p.idle = 0; p.by = null; };
  const inRect = (P, [x0, z0, x1, z1], pad, y0 = -Infinity, y1 = Infinity) => { const b = body(); if (!b || !P.enabled) return false; P.toLocal(b.pos, _l); return _l.x > x0 - pad && _l.x < x1 + pad && _l.z > z0 - pad && _l.z < z1 + pad && _l.y > y0 && _l.y < y1; };
  /** Is the player where water would shut them in: in the culvert, or in a gateway whose leaf has to shut first? */
  const inWay = (p) => (p.def.culvert && inRect(p.P, p.def.culvert, 0.1, p.def.bed - 0.5, p.def.roof)) || p.leaves.some((l) => l.isOpen && inLeaf(l));
  const move = (p, to, seconds, by) => {
    if (p.def.reach && to === 'low') return false; if (side(p) === to) { p.idle = LOCK.rest; return false; } p.from = p.level; p.to = p.def[to]; p.span = p.t = Math.max(0.05, seconds); p.state = to === 'high' ? 'rising' : 'falling'; p.by = by; p.idle = LOCK.rest;
    emit('pound:move', { platform: p.platform, pound: p.id, to, time: p.t, by }); if (to === 'high') for (const f of p.floats) emit('barge:float', { barge: f.id, pos: C.get(f.id).position.clone() }); return true;
  };
  const flow = (p, dt) => {
    if (p.t > 0) { p.t = Math.max(0, p.t - dt); p.level = p.water.level = p.from + (p.to - p.from) * ease.inOutQuad(1 - p.t / p.span); if (p.t <= 0) { p.state = p.state === 'rising' ? 'high' : 'low'; p.level = p.water.level = p.to; emit('pound:level', { platform: p.platform, pound: p.id, state: p.state }); if (p.state === 'low') for (const f of p.floats) emit('barge:ground', { barge: f.id, pos: C.get(f.id).position.clone() }); } }
    else if (p.state !== p.def.rest && !p.held) { if ((p.idle -= dt) <= 0) { if (inWay(p)) p.idle = 0.5; else move(p, p.def.rest, LOCK.settle, 'rest'); } } lie(p);
  };

  // ── leaves
  const leaves = Ps.flatMap((P) => P.def.leaves.map((d) => { const c = P.collider(d.id), l = { id: d.id, P, def: d, c, isOpen: false, forced: false, box: [c.aabb.min.x, c.aabb.min.z, c.aabb.max.x, c.aabb.max.z], needs: (d.pounds ?? []).map((n) => poundOf(P.id, n)) }; for (const p of l.needs) p.leaves.push(l); return l; }));
  const inLeaf = (l) => inRect(l.P, l.box, 0.5, l.c.aabb.min.y - 1.7, l.c.aabb.max.y);
  const swing = (l) => {
    const g = l.def.gate && gateOf(l.P.id, l.def.gate), want = l.forced || (l.def.open === 'low' ? l.needs.every((p) => p.state === 'low') : l.def.open === 'race' ? g?.state === 'running' : false); if (want === l.isOpen) return;
    if (!want && inLeaf(l)) { /* out of the way, the way they were going, or back where they came from: whichever is nearer */ const b = body(), m = (l.box[1] + l.box[3]) / 2, s = _l.z < m ? -1 : 1; b.pos.copy(l.P.toWorld(_l.setZ(s < 0 ? l.box[1] - b.radius - 0.03 : l.box[3] + b.radius + 0.03))); } l.isOpen = want; l.c.enabled = !want;
  };

  // ── gates
  const gates = Ps.flatMap((P) => P.def.gates.map((d) => ({ id: d.id, platform: P.id, from: d.from, to: d.to, state: 'shut', locked: false, /** Plates that do not answer just now, by marker name. */ dead: new Set(), t: 0, by: null, lane: d.lane, P, def: d, a: poundOf(P.id, d.from), b: poundOf(P.id, d.to), panels: [], race: W.races.add({ name: `${P.id}/${d.id}`, platform: P, rect: d.lane.rect, y0: d.lane.y0, y1: d.lane.y1, dir: [d.lane.dir[0], 0, d.lane.dir[1]], gate: d.id, open: d.lane.open }) }))), gateOf = (id, g) => gates.find((x) => x.platform === id && x.id === g) ?? null;
  for (const g of gates) for (const name of g.def.panels) { const m = g.P.marker(name); g.panels.push(mark(g.P, m, () => { emit('paddle:ping', { platform: g.platform, gate: g.id, panel: name, by: 'player', pos: g.P.toWorld(m.pos.clone()) }); if (!g.dead.has(name)) api.gates.open(g.platform, g.id, 'player'); })); }
  /** Is there anything behind it? A pound that is down has nothing to give, and the reach gives nothing to one that is up. */
  const spent = (g) => (g.a ? side(g.a) === 'low' : g.b ? side(g.b) === 'high' : g.t > 0);
  /** The stand-in robots are simply gone, or hurt. The real ones feel the race themselves (`enemies.floats`), and nobody helps them. */
  const sweep = (g) => {
    if (ctx.enemies?.floats) return; for (const e of [...(ctx.enemies?.list ?? [])]) { if (!e.alive || !e.root || HEAVY.has(e.type) || e.washed === g) continue; e.root.getWorldPosition(_a); _a.y -= 0.85; if (!W.races._in(g.race, g.P.toLocal(_a, _l)) || W.races.sheltered(g.race, _a)) continue; e.washed = g; const dir = g.P.dirToWorld(g.race.dir, new Vector3()), team = g.by === 'player' ? 'player' : 'neutral';
      if (g.lane.open) ctx.enemies.kill?.(e, { weapon: 'washed', type: 'water', team, dir }); else ctx.combat.damage(e.target, { amount: WASH.robots, point: _a.clone(), normal: dir.clone().negate(), dir, zone: 'body', weapon: 'washed', team, source: 'race', type: 'water' }); }
  };
  /** Light robots in deep water: shorted out after a while. */
  const drown = (dt) => { if (ctx.enemies?.floats) return; for (const e of [...(ctx.enemies?.list ?? [])]) { if (!e.alive || !e.root || HEAVY.has(e.type)) continue; e.root.getWorldPosition(_a); _a.y -= 0.85; const q = W.at(_a); if (!q || q.depth < WASH.float) { e.wet = 0; continue; } e.wet = (e.wet ?? 0) + dt; if (e.wet >= WASH.short) ctx.enemies.kill?.(e, { weapon: 'drowned', type: 'water', team: poundOf(q.water.platform.id, q.pound)?.by === 'player' ? 'player' : 'neutral' }); } };
  const run = (g, dt) => {
    if (g.t > 0) g.t -= dt; if (SHUT.has(g.state)) { g.state = spent(g) ? 'spent' : 'shut'; return; }
    if (g.state === 'warn') { if (g.t > 0) return; g.state = 'running'; g.t += g.def.seconds ?? WASH.seconds; g.race.speed = WASH.speed; g.race.by = g.by; emit('gate:race', { platform: g.platform, gate: g.id, by: g.by, on: true, pos: g.P.markerWorld(g.def.valve), dir: g.P.dirToWorld(g.race.dir, new Vector3()), time: g.def.seconds ?? WASH.seconds }); if (g.a) move(g.a, 'low', LOCK.move, g.by); if (g.b) move(g.b, 'high', LOCK.move, g.by); }
    sweep(g); if (g.t > 0) return; stop(g); emit('gate:race', { platform: g.platform, gate: g.id, by: g.by, on: false }); if (!g.a && !g.b) g.t = LOCK.again; g.state = spent(g) ? 'spent' : 'shut';
  };
  const stop = (g) => { g.race.speed = 0; g.state = 'shut'; g.t = 0; };

  // ── the pumps, the capstan
  const pumps = { level: 0, active: false, to: 0, rate: 0, setLevel(v, seconds = 0) { pumps.to = Math.min(1, Math.max(0, v)); if (seconds > 0) pumps.rate = Math.abs(pumps.to - pumps.level) / seconds; else pumps.level = pumps.to; }, setActive(v = true) { pumps.active = !!v; }, clear() { pumps.level = pumps.to = 0; pumps.active = false; } };
  const capstan = { pulled: false, pull() { if (capstan.pulled) return 0; capstan.pulled = true; const H = C.get('harbour'); for (const l of leaves) if (l.def.open === 'race' && l.P === H) l.forced = true; for (const p of pounds) if (p.P === H) { p.held = true; move(p, 'low', LOCK.capstan, 'script'); } emit('capstan:pull', { pos: H.markerWorld('sea_gate'), seconds: LOCK.capstan }); return LOCK.capstan; } };

  const api = {
    pounds: {
      list: pounds, get: poundOf, set(id, pid, to, { seconds = LOCK.move, by = 'script' } = {}) { const p = poundOf(id, pid); return !!p && on() && move(p, to, seconds, by); }, hold(id, pid, v = true) { const p = poundOf(id, pid); if (p) { p.held = v; p.idle = LOCK.rest; } }, /** Everything back at its rest at once. */ clear() { for (const p of pounds) { p.held = false; settleAt(p, p.def.rest); } },
    },
    gates: {
      list: gates, get: gateOf,
      open(id, gid, by = 'script', { warn = by === 'player' ? WASH.warn : WASH.warnBy } = {}) { const g = gateOf(id, gid); if (!g || !on() || (g.locked && by !== 'script') || !SHUT.has(g.state) || spent(g)) return false; g.state = 'warn'; g.t = warn; g.by = by; emit('gate:warn', { platform: id, gate: gid, lane: g.lane, time: warn, by }); return true; },
      /** The whole gate, or only one of its plates (its marker). */ lock(id, gid, v = true, panel = null) { const g = gateOf(id, gid); if (!g) return; if (panel) v ? g.dead.add(panel) : g.dead.delete(panel); else g.locked = v; },
      /** What to keep out of: [{kind: 'race' | 'pound', id, rect, y0, y1, t (seconds until it comes, 0: it is there), by}] on the platform. */
      danger(id) { const out = []; for (const g of gates) if (g.platform === id && (g.state === 'warn' || g.state === 'running')) { const t = g.state === 'warn' ? g.t : 0; out.push({ kind: 'race', id: g.id, rect: g.lane.rect, y0: g.lane.y0, y1: g.lane.y1, t, by: g.by }); if (t && g.b && side(g.b) === 'low') out.push({ kind: 'pound', id: g.b.id, rect: g.b.def.box, y0: g.b.def.bed - 0.3, y1: g.b.def.high, t, by: g.by }); } for (const p of pounds) if (p.platform === id && p.state === 'rising') out.push({ kind: 'pound', id: p.id, rect: p.def.box, y0: p.def.bed - 0.3, y1: p.def.high, t: 0, by: p.by }); return out; },
      clear() { for (const g of gates) { stop(g); g.locked = false; g.dead.clear(); g.by = null; } },
    },
    pumps, capstan,
  };
  const reset = () => { api.gates.clear(); api.pounds.clear(); pumps.clear(); capstan.pulled = false; for (const l of leaves) { l.forced = false; l.isOpen = false; l.c.enabled = true; } staff(on()); if (on()) for (const p of pounds) lie(p, true); };
  C.onTick((dt) => { if (!on()) return; for (const g of gates) run(g, dt); for (const p of pounds) flow(p, dt); for (const l of leaves) swing(l); drown(dt); if (pumps.level !== pumps.to) { const s = pumps.rate * dt; pumps.level += Math.max(-s, Math.min(s, pumps.to - pumps.level)); } });
  ctx.events.on('convoy:train', reset); reset();

  // ── something to look at
  const sheets = []; if (!ctx.headless) { const mat = ctx.render?.water?.material({ tint: 0x05090b, foam: 0 }); for (const p of pounds) for (const [x0, z0, x1, z1] of p.water.rects) { const m = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, p.level, (z0 + z1) / 2); m.name = `water_${p.id}`; m.userData.water = true; p.P.object3D.add(m); sheets.push([p, m]); } }
  return { api, reset, update() { for (const [p, m] of sheets) m.position.y = p.level; } };
}
