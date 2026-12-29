// Plain working airship for the convoy stand-in and the tests: gas cells that vent, hang slack and fill again, gusts, ballast, blisters, the settling valve. No looks, no sound, no marks on the deck.
// The real ones live in src/convoy/air/ (section 19 of docs/ARCHITECTURE.md, docs/handoff/airship.md). What matters in both: every collider and every draught is changed from convoy.onTick(), before the player moves, and a cell never fills
// while the player stands where it goes ('up'); one that comes up from below ('down') lifts whoever stands on it.
import { Vector3, Object3D } from 'three'; import { BALLAST, GAS, GUST, SKIFF } from '../world/layout.js';
const _a = new Vector3(), _b = new Vector3(), _l = new Vector3(), TRAIN = 7;
/** What a jet does not shift: a rigger on its line, an adjuster with a block in its arms (`enemy.held` of the real ones; in here the type is enough). */
const HELD = new Set(['rigger', 'adjuster']);

export function createAir(ctx) {
  const C = ctx.convoy, A = ctx.physics.draughts, Ps = C.trainCars(TRAIN), emit = (n, e) => ctx.events.emit(n, e), player = () => ctx.player?.body, on = () => C.train === TRAIN, world = (P, p) => P.toWorld(new Vector3(...p));
  const targets = []; let taken = false; const staff = (v) => { if (v === taken) return; taken = v; for (const t of targets) v ? ctx.combat?.register(t) : ctx.combat?.unregister(t); };
  /** Something the player shoots at: r metres round a point on a platform. fn(info) -> {dealt, killed} or nothing. */
  const mark = (P, pos, r, zone, fn) => { const n = new Object3D(); n.position.copy(pos); P.object3D.add(n); n.updateWorldMatrix(true, false); const t = { team: 'neutral', alive: true, root: n, platform: P, radius: r + 0.2, hitboxes: [{ node: n, type: 'sphere', c: [0, 0, 0], r, zone, mult: 1, surface: 'metal' }], onDamage: (i) => (i.team === 'player' && fn(i)) || { dealt: 0, killed: false } }; targets.push(t); return t; };

  // ── gas cells
  const cells = Ps.flatMap((P) => P.def.cells.map((d) => ({ id: d.id, platform: P.id, kind: d.kind, state: 'full', fill: 1, locked: false, by: null, t: 0, P, def: d, lane: d.lane, collider: d.collider ? P.collider(d.collider) : null, net: d.net ? P.collider(d.net) : null, base: d.box ? [d.box[1], d.box[4]] : null, panels: [], draught: A.add({ name: `${P.id}/${d.id}`, kind: d.kind === 'riser' ? 'riser' : 'jet', platform: P, rect: d.lane.rect, y0: d.lane.y0, y1: d.lane.y1, dir: d.lane.dir }) }))), cellOf = (id, c) => cells.find((x) => x.platform === id && x.id === c) ?? null;
  for (const c of cells) for (const name of c.def.panels) { const m = c.P.marker(name), out = new Vector3(-Math.sin(m.ry), 0, -Math.cos(m.ry)).multiplyScalar(0.12); /* a little off whatever it is mounted on */ c.panels.push(mark(c.P, m.pos.clone().add(out), 0.32, 'panel', () => { emit('cell:ping', { platform: c.platform, cell: c.id, panel: name, by: 'player', pos: c.P.toWorld(m.pos.clone()) }); api.cells.vent(c.platform, c.id, 'player'); })); }
  /** fill: 1 stands, 0 hangs. The collider follows; the netting is there to walk on as soon as the cell is out of the way. */
  const shape = (c, fill) => { c.fill = fill; if (c.net) c.net.enabled = fill < 0.05; if (!c.collider) return; let [y0, y1] = c.base; if (c.def.slack === 'up') y0 = Math.min(y1 - 0.1, y0 + c.def.to * (1 - fill)); else y1 = y0 + c.def.to + (y1 - y0 - c.def.to) * fill; c.collider.half.y = (y1 - y0) / 2; c.collider.center.y = (y0 + y1) / 2; c.collider.refresh(); c.P.refreshBounds(); };
  const inWay = (c) => { const b = player(), B = c.def.box; if (!b || !B || c.def.slack !== 'up' || !c.P.enabled) return false; c.P.toLocal(b.pos, _l); return _l.x > B[0] - 0.4 && _l.x < B[3] + 0.4 && _l.z > B[2] - 0.4 && _l.z < B[5] + 0.4 && _l.y > B[1] - 1 && _l.y < B[4]; };
  const inLane = (c, p) => { c.P.toLocal(p, _l); const [x0, z0, x1, z1] = c.lane.rect; return _l.x > x0 && _l.x < x1 && _l.z > z0 && _l.z < z1 && _l.y > c.lane.y0 && _l.y < c.lane.y1; };
  /** The stand-in robots are simply gone. The real ones feel the draught themselves (`enemies.drifts`), and nobody helps them. */
  const jet = (c) => { if (c.kind === 'riser') return; if (!ctx.enemies?.drifts) for (const e of [...(ctx.enemies?.list ?? [])]) { if (!e.alive || HELD.has(e.type) || !e.root) continue; e.root.getWorldPosition(_a); _a.y -= 0.8; if (!inLane(c, _a)) continue; const dir = c.P.dirToWorld(new Vector3(...c.lane.dir)); if (c.lane.open) ctx.enemies.kill?.(e, { weapon: 'overboard', type: 'gust', team: 'player', dir }); else ctx.combat.damage(e.target, { amount: GAS.robots, point: _a.clone(), normal: dir.clone().negate(), dir, zone: 'body', weapon: 'jet', team: 'neutral', source: 'jet', type: 'gust' }); } for (const b of blisters) if (b.alive && b.cell === c.id && b.platform === c.platform) kill(b, 'jet'); };
  const work = (c, dt) => {
    if (c.state === 'full') return; c.t -= dt;
    if (c.state === 'warn') { if (c.t > 0) return; c.state = 'venting'; c.t += c.def.seconds ?? GAS.jet; c.draught.speed = c.kind === 'riser' ? GAS.up : GAS.speed; c.draught.by = c.by; emit('cell:jet', { platform: c.platform, cell: c.id, kind: c.kind, by: c.by, on: true, pos: world(c.P, c.P.marker(c.def.valve).p), dir: c.P.dirToWorld(new Vector3(...c.lane.dir)), time: c.def.seconds ?? GAS.jet }); }
    if (c.state === 'venting') { jet(c); const T = c.def.seconds ?? GAS.jet; if (c.fill > 0) shape(c, Math.max(0, 1 - (T - c.t) / GAS.sag)); if (c.t > 0) return; c.draught.speed = 0; c.state = 'slack'; c.t += GAS.slack; emit('cell:jet', { platform: c.platform, cell: c.id, kind: c.kind, by: c.by, on: false }); emit('cell:slack', { platform: c.platform, cell: c.id, kind: c.kind, time: GAS.slack }); return; }
    if (c.state === 'slack') { if (c.fill > 0) shape(c, 0); if (c.t > 0 || inWay(c)) return; c.state = 'filling'; c.t = GAS.fill; emit('cell:fill', { platform: c.platform, cell: c.id, kind: c.kind, time: GAS.fill }); return; }
    if (c.state === 'filling') { if (inWay(c)) { c.state = 'slack'; c.t = 0.8; shape(c, 0); return; } shape(c, Math.min(1, 1 - Math.max(0, c.t) / GAS.fill)); if (c.t <= 0) { c.state = 'full'; shape(c, 1); emit('cell:full', { platform: c.platform, cell: c.id }); } }
  };
  const full = (c) => { c.state = 'full'; c.t = 0; c.draught.speed = 0; shape(c, 1); };

  // ── wind
  const gusts = Ps.flatMap((P) => P.def.gusts.map((d) => ({ id: d.id, platform: P.id, state: 'still', t: 0, speed: GUST.speed, seconds: GUST.blow, P, def: d, draught: A.add({ name: `${P.id}/${d.id}`, kind: 'gust', platform: P, rect: d.rect, y0: d.y0, y1: d.y1, dir: [d.dir[0], 0, d.dir[1]], reach: GUST.lee }) }))), blowing = new Set(); let calm = 2, last = null;
  const gustOf = (id, g) => gusts.find((x) => x.platform === id && x.id === g) ?? null, hush = (g) => { g.state = 'still'; g.t = 0; g.draught.speed = 0; };
  const air = (dt) => {
    for (const g of gusts) { if (g.state === 'still') continue; g.t -= dt; if (g.state === 'warn' && g.t <= 0) { g.state = 'blow'; g.t += g.seconds; g.draught.speed = g.speed; g.draught.by = 'wind'; emit('gust:blow', { platform: g.platform, gust: g.id, on: true, dir: g.P.dirToWorld(new Vector3(g.def.dir[0], 0, g.def.dir[1])), speed: g.speed, time: g.seconds }); } else if (g.state === 'blow' && g.t <= 0) { hush(g); emit('gust:blow', { platform: g.platform, gust: g.id, on: false }); } }
    if (!blowing.size || (calm -= dt) > 0) return; const list = gusts.filter((g) => blowing.has(g.platform) && g.state === 'still' && (g !== last || gusts.length < 2)); last = list[Math.floor(ctx.rng.next() * list.length)] ?? null; if (last) api.gusts.blow(last.platform, last.id); calm = GUST.warn + GUST.blow + GUST.rest[0] + (GUST.rest[1] - GUST.rest[0]) * 0.5;
  };

  // ── ballast
  const blocks = [], bays = Ps.flatMap((P) => P.markersOf('ballast').map((m) => ({ id: m.name, platform: P.id, pos: P.toWorld(m.pos.clone()) })));
  const fall = (q, dt) => {
    if (q.t > 0) { if ((q.t -= dt) <= 0) emit('ballast:fall', { block: q, pos: q.pos.clone() }); return; } const y0 = q.pos.y; q.v = Math.min(60, q.v + 20 * dt); q.pos.y -= q.v * dt; const D = C.skiff.platform, b = player(), over = D.enabled && Math.abs(q.pos.x - D.position.x) < SKIFF.w / 2 + 0.4 && Math.abs(q.pos.z - D.position.z) < SKIFF.l / 2 + 0.4;
    if (over && y0 >= D.position.y && q.pos.y < D.position.y + 0.4) { q.gone = true; let hits = 0; if (b && ctx.player.alive && b.platform === D && Math.hypot(b.pos.x - q.pos.x, b.pos.z - q.pos.z) < BALLAST.r + b.radius) { hits++; const dir = new Vector3(b.pos.x - q.pos.x, 0, b.pos.z - q.pos.z); if (dir.lengthSq() < 0.01) dir.set(0, 0, 1); dir.normalize(); ctx.player.damage(BALLAST.player, { amount: BALLAST.player, weapon: 'ballast', type: 'melee', team: 'neutral', source: 'ballast', dir }); ctx.player.knockback?.(dir.clone().multiplyScalar(4).setY(2)); } emit('ballast:hit', { pos: q.pos.clone(), what: 'skiff', hits }); }
    else if (q.pos.y <= 0) { q.gone = true; emit('ballast:land', { pos: q.pos.clone().setY(0) }); }
  };

  // ── gun blisters: shut, open to fire, shut. This one only goes through the motions; the real one shoots.
  const blisters = Ps.flatMap((P) => P.def.blisters.map((d) => ({ id: d.id, platform: P.id, cell: d.cell, side: d.side, pos: world(P, d.at), P, alive: true, hp: 160, max: 160, state: 'shut', t: 0, active: false })));
  const kill = (b, by) => { if (!b.alive) return; b.alive = false; b.state = 'dead'; b.hp = 0; b.target.alive = false; emit('blister:dead', { platform: b.platform, blister: b.id, by, pos: b.pos.clone() }); };
  for (const b of blisters) b.target = mark(b.P, new Vector3(...b.P.def.blisters.find((d) => d.id === b.id).at).add(new Vector3(b.side * 0.8, 0, 0)), 1.1, 'blister', (i) => { if (!b.alive) return null; if (b.state === 'shut') return { dealt: 0, killed: false, blocked: true }; b.hp -= i.amount; if (b.hp <= 0) kill(b, 'player'); return { dealt: i.amount, killed: !b.alive }; });
  const guns = (b, dt) => { if (!b.alive || !b.active) return; if ((b.t -= dt) > 0) return; b.state = b.state === 'shut' ? 'open' : 'shut'; b.t = b.state === 'open' ? 2.6 : 2; emit('blister:state', { platform: b.platform, blister: b.id, state: b.state, time: b.t, pos: b.pos.clone() }); };

  const settle = { pulled: false, pull() { if (settle.pulled) return 0; settle.pulled = true; emit('settle:pull', { pos: world(C.get('bow'), C.get('bow').marker('settle').p), seconds: 4 }); return 4; } };
  const api = {
    cells: {
      list: cells, get: cellOf,
      vent(id, cid, by = 'script', { warn = by === 'player' ? GAS.warn : GAS.warnBy } = {}) { const c = cellOf(id, cid); if (!c || !on() || c.state !== 'full' || (c.locked && by !== 'script')) return false; c.state = 'warn'; c.t = warn; c.by = by; emit('cell:warn', { platform: id, cell: cid, kind: c.kind, lane: c.lane, time: warn, by }); return true; },
      lock(id, cid, v = true) { const c = cellOf(id, cid); if (c) c.locked = v; }, /** Stands again at once (the boss, a reset); not on top of the player. */ fill(id, cid) { const c = cellOf(id, cid); if (!c || c.state === 'full' || inWay(c)) return false; full(c); emit('cell:full', { platform: id, cell: cid }); return true; },
      danger: (id) => cells.filter((c) => c.platform === id && (c.state === 'warn' || c.state === 'venting')), clear() { for (const c of cells) { c.locked = false; c.by = null; full(c); } },
    },
    gusts: {
      list: gusts, get: gustOf, setActive(id, v = true) { v ? blowing.add(id) : blowing.delete(id); calm = 2; }, active: (id) => blowing.has(id),
      blow(id, gid, { warn = GUST.warn, seconds = GUST.blow, speed = GUST.speed } = {}, by = 'script') { const g = gustOf(id, gid); if (!g || !on() || g.state !== 'still') return false; g.state = 'warn'; g.t = warn; g.seconds = seconds; g.speed = speed; emit('gust:warn', { platform: id, gust: gid, rect: g.def.rect, dir: g.P.dirToWorld(new Vector3(g.def.dir[0], 0, g.def.dir[1])), time: warn, by }); return true; },
      danger: (id) => gusts.filter((g) => g.platform === id && g.state !== 'still'), /** 0..1, for the needle. */ gauge: (id) => Math.max(0.12, ...gusts.filter((g) => g.platform === id).map((g) => (g.state === 'blow' ? 1 : g.state === 'warn' ? 0.35 + 0.4 * (1 - g.t / GUST.warn) : 0))), clear() { blowing.clear(); for (const g of gusts) hush(g); },
    },
    ballast: { bays, blocks, drop(id, { warn = BALLAST.warn } = {}) { const b = bays.find((x) => x.id === id); if (!b || !on()) return null; const q = { bay: id, pos: b.pos.clone(), t: warn, v: 0, gone: false }; blocks.push(q); emit('ballast:warn', { bay: id, pos: b.pos.clone(), time: warn }); return q; }, clear() { blocks.length = 0; } },
    blisters: { list: blisters, get: (id) => blisters.find((b) => b.id === id) ?? null, setActive(id, v = true) { const b = blisters.find((x) => x.id === id); if (b) { b.active = v && b.alive; b.state = b.alive ? 'shut' : 'dead'; b.t = 1; } }, clear() { for (const b of blisters) { b.alive = b.target.alive = true; b.hp = b.max; b.active = false; b.state = 'shut'; b.t = 0; } } },
    settle,
  };
  const reset = () => { api.cells.clear(); api.gusts.clear(); api.ballast.clear(); api.blisters.clear(); settle.pulled = false; staff(on()); };
  C.onTick((dt) => { if (!on()) return; for (const c of cells) work(c, dt); air(dt); for (let i = blocks.length - 1; i >= 0; i--) { fall(blocks[i], dt); if (blocks[i]?.gone) blocks.splice(i, 1); } for (const b of blisters) guns(b, dt); });
  ctx.events.on('convoy:train', reset); staff(on());
  return { api, reset, update() {} };
}
