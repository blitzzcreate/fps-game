// Plain working pit for the convoy stand-in and the tests: props that let the roof down, falls that shut a road or can be climbed, belts that carry and are reversed, breakers, lighting mains, the cage, the bell. No looks, no sound.
// The real ones live in src/convoy/pit/ (section 18 of docs/ARCHITECTURE.md, docs/handoff/pit.md). What matters in both: everything solid, every belt speed and the cage are changed from convoy.onTick(), before the player moves,
// and nothing solid is ever switched on round the player: push first, then switch it on.
import { Vector3, Object3D } from 'three'; import { ease } from '../core/math.js'; import { BELT, CAGE, PD, ROOF, ST } from '../world/layout.js';
const _a = new Vector3(), _b = new Vector3(), _l = new Vector3(), TRAIN = 6;

export function createPit(ctx) {
  const C = ctx.convoy, Ps = C.trainCars(TRAIN), emit = (n, e) => ctx.events.emit(n, e), player = () => ctx.player?.body, on = () => C.train === TRAIN, at = (P, x, y, z) => P.toWorld(new Vector3(x, y, z));
  /** The district a world point is in, or null. */
  const district = (p) => (on() ? Ps.find((P) => Math.abs(p.z - P.position.z) <= P.size[2] / 2 && Math.abs(p.x) <= P.size[0] / 2) ?? null : null);
  /** Put the player down at the nearest of some local points [x, z] where there is room. */
  const shift = (P, spots, y) => { const b = player(); P.toLocal(b.pos, _l); const list = spots.map(([x, z]) => ({ x, z, d: Math.hypot(x - _l.x, z - _l.z) })).sort((p, q) => p.d - q.d); for (const s of list) for (const h of [_l.y, y]) { P.toWorld(_a.set(s.x, h + 0.02, s.z), _a); if (!ctx.physics.overlapsCapsule(_a, b.radius, b.height, 0.03)) { b.pos.copy(_a); return true; } } return false; };
  /** Targets and interactions exist only while the pit is on stage: nobody else has to look past them. */
  const targets = [], uses = []; let taken = null; const staff = (v) => { if (v === !!taken) return; if (v) { for (const t of targets) ctx.combat?.register(t); taken = uses.map((u) => ctx.interact?.add(u)); } else { for (const t of targets) ctx.combat?.unregister(t); for (const f of taken) f?.(); taken = null; } };
  /** Something amber that a round of the player's trips. */
  const plate = (P, marker, fn, dx = 0, dy = 0) => { const n = new Object3D(); n.position.copy(P.marker(marker).pos); n.position.x += dx; n.position.y += dy; P.object3D.add(n); n.updateWorldMatrix(true, false); targets.push({ team: 'neutral', alive: true, root: n, platform: P, radius: 0.5, hitboxes: [{ node: n, type: 'sphere', c: [0, 0, 0], r: 0.27, zone: 'plate', mult: 0, surface: 'metal' }], onDamage: (i) => { if (i.team === 'player') fn(i); return { dealt: 0, killed: false }; } }); return n; };

  // ── props and bays
  const bays = Ps.flatMap((P) => P.def.bays.map((d) => ({ id: d.id, platform: P.id, kind: d.kind, rect: d.rect, floor: d.floor, roof: d.roof, keep: !!d.keep, state: 'up', fall: null, P, def: d, t: 0, by: null, time: 0, age: 0, locked: false }))), list = [];
  const bayOf = (id, b) => bays.find((x) => x.platform === id && x.id === b) ?? null, mid = (b, out = new Vector3()) => b.P.toWorld(out.set((b.rect[0] + b.rect[2]) / 2, b.floor, (b.rect[1] + b.rect[3]) / 2)), under = (b, l, pad = 0) => l.x > b.rect[0] - pad && l.x < b.rect[2] + pad && l.z > b.rect[1] - pad && l.z < b.rect[3] + pad && l.y > b.floor - 0.6 && l.y < b.roof;
  for (const b of bays) for (const name of b.def.props) { const c = b.P.collider(name), q = { name, platform: b.platform, bay: b.id, pos: at(b.P, c.center.x, b.floor, c.center.z), state: 'set', get locked() { return b.locked; }, collider: c }; list.push(q); q.node = plate(b.P, `plate_${name}`, () => { if (q.state !== 'set') return; emit('prop:ping', { platform: b.platform, bay: b.id, prop: name, by: 'player', pos: new Vector3().setFromMatrixPosition(q.node.matrixWorld) }); api.props.release(b.platform, b.id, 'player'); }); }
  const propsOf = (b) => list.filter((q) => q.platform === b.platform && q.bay === b.id);
  const strike = (b) => {
    let hits = 0; const m = mid(b, new Vector3()); for (const t of [...(ctx.combat?.targets ?? [])]) {
      if (!t.alive || (t.team !== 'enemy' && t.team !== 'player')) continue; t.aimPoint?.(_b) ?? _b.setFromMatrixPosition(t.root.matrixWorld); if (!under(b, b.P.toLocal(_b, _l))) continue; hits++; const dir = new Vector3(_b.x - m.x, 0, _b.z - m.z); if (dir.lengthSq() < 0.01) dir.set(1, 0, 0); dir.normalize();
      ctx.combat.damage(t, { amount: t.team === 'player' ? ROOF.player : ROOF.robots, point: _b.clone(), normal: new Vector3(0, 1, 0), dir, zone: 'body', weapon: 'roof', team: 'neutral', source: 'roof', type: 'melee', impulse: 6 }); if (t.team === 'player') ctx.player.knockback?.(dir.clone().multiplyScalar(5).setY(2));
    } return hits;
  };
  /** The heap or the block that a bay leaves, with the player out of it first. If there is no room for them anywhere it leaves none. */
  const settle = (b) => {
    if (b.def.bare) return null; const P = b.P, own = P.colliders.find((c) => c.kind === 'fall' && c.def.bay === b.id); let c = own; const x = (b.rect[0] + b.rect[2]) / 2, z = (b.rect[1] + b.rect[3]) / 2;
    if (!c) { const loose = bays.filter((q) => q !== b && q.platform === b.platform && q.fall && !q.fall.def.bay); c = P.colliders.find((k) => k.kind === 'fall' && !k.def.bay && !k.enabled); if (!c) { const old = loose.sort((p, q) => q.age - p.age)[0]; c = old.fall; gone(old, 'time', old.state !== 'clearing'); } c.center.set(x, b.floor + c.half.y, z); }
    const body = player(), r = 0.42; if (body && P.enabled) {
      const l = P.toLocal(body.pos, _l), cyl = c.type === 'cyl', near = l.y < c.center.y + c.def.h / 2 && l.y > b.floor - 1.5; if (cyl && near && Math.hypot(l.x - x, l.z - z) < c.half.x + r) { const a0 = Math.atan2(l.z - z, l.x - x); if (!shift(P, Array.from({ length: 24 }, (_, i) => [x + Math.cos(a0 + (i * Math.PI) / 12) * (c.half.x + r + 0.04), z + Math.sin(a0 + (i * Math.PI) / 12) * (c.half.x + r + 0.04)]), b.floor)) return null; }
      else if (!cyl && l.y > b.floor - 1.5 && l.y < b.roof && l.x > b.rect[0] - r && l.x < b.rect[2] + r && l.z > b.rect[1] - r && l.z < b.rect[3] + r) { const [x0, z0, x1, z1] = b.rect; if (!shift(P, [[l.x, z1 + r + 0.04], [l.x, z0 - r - 0.04], [x, z1 + r + 0.04], [x, z0 - r - 0.04], [x1 + r + 0.04, l.z], [x0 - r - 0.04, l.z], [x1 + r + 0.04, z], [x0 - r - 0.04, z]], b.floor)) return null; }
    }
    c.half.y = (c.type === 'cyl' ? c.def.h : c.def.s[1]) / 2; c.center.y = b.floor + c.half.y; c.enabled = true; c.refresh(); P.refreshBounds(); return c;
  };
  /** The fall goes: from now on it slumps (or is gone at once). Bays stay down until set(). */
  const gone = (b, by, tell = true) => { if (tell) emit('fall:clear', { platform: b.platform, bay: b.id, by }); if (b.fall) b.fall.enabled = false; b.fall = null; b.state = 'down'; };
  const slump = (b, by) => { b.state = 'clearing'; b.t = ROOF.slump; emit('fall:clear', { platform: b.platform, bay: b.id, by }); };
  const work = (b, dt) => {
    if (b.state === 'warn') { if ((b.t -= dt) <= 0) { b.state = 'falling'; b.t += ROOF.drop; for (const q of propsOf(b)) q.state = 'gone'; } return; }
    if (b.state === 'falling') { if ((b.t -= dt) > 0) return; b.state = 'down'; b.age = 0; const hits = strike(b); b.fall = settle(b); emit('roof:fall', { platform: b.platform, bay: b.id, pos: mid(b), kind: b.kind, by: b.by, hits }); return; }
    if (b.state === 'clearing') { b.t -= dt; if (b.t <= 0) return gone(b, null, false); const c = b.fall, full = c.type === 'cyl' ? c.def.h : c.def.s[1]; c.half.y = Math.max(0.02, (full * b.t) / ROOF.slump) / 2; c.center.y = b.floor + c.half.y; c.refresh(); return; }
    if (b.state === 'down' && b.fall) { b.age += dt; if (!b.keep && b.age >= (b.kind === 'road' ? ROOF.road : ROOF.heap[2])) slump(b, 'time'); }
  };
  const restore = (b) => { if (b.fall) b.fall.enabled = false; b.fall = null; b.state = 'up'; b.age = b.t = 0; for (const q of propsOf(b)) { const p = player(); if (p && b.P.enabled && !q.collider.enabled) { const l = b.P.toLocal(p.pos, _l), c = q.collider; if (Math.abs(l.x - c.center.x) < 0.52 && Math.abs(l.z - c.center.z) < 0.52 && l.y > b.floor - 1.8 && l.y < b.roof) shift(b.P, [[c.center.x + 0.6, l.z], [c.center.x - 0.6, l.z], [l.x, c.center.z + 0.6], [l.x, c.center.z - 0.6]], b.floor); } q.collider.enabled = true; q.state = 'set'; } };
  const props = {
    list, bays, get: bayOf,
    release(id, bid, by = 'script', { warn = by === 'player' ? ROOF.warn : ROOF.warnBy } = {}) { const b = bayOf(id, bid); if (!b || !on() || b.state !== 'up' || (b.locked && by !== 'script')) return false; b.state = 'warn'; b.t = warn; b.by = by; for (const q of propsOf(b)) { q.state = 'going'; q.collider.enabled = false; } emit('roof:warn', { platform: id, bay: bid, rect: b.rect, time: warn, by }); return true; },
    lock(id, bid, v = true) { const b = bayOf(id, bid); if (b) b.locked = v; },
    set(id, bid) { const b = bayOf(id, bid); if (!b || b.state === 'up') return false; restore(b); emit('roof:set', { platform: id, bay: bid }); return true; },
    /** Somebody cuts through a fall. True if there was one. */ cut(id, bid, by = 'hewer') { const b = bayOf(id, bid); if (!b?.fall || b.state !== 'down') return false; slump(b, by); return true; },
    over(p) { const P = district(p); if (!P) return null; P.toLocal(p, _l); return bays.find((b) => b.P === P && under(b, _l)) ?? null; }, danger: (id) => bays.filter((b) => b.platform === id && (b.state === 'warn' || b.state === 'falling')), clear() { for (const b of bays) { b.locked = false; b.by = null; restore(b); } },
  };

  // ── belts and breakers
  const lines = Ps.flatMap((P) => P.def.belts.map((d) => ({ id: d.id, platform: P.id, pts: d.pts, y: d.y, speed: d.speed, dir: 0, want: d.dir, state: 'stopped', locked: false, active: false, v: 0, P, def: d, parts: P.colliders.filter((c) => c.kind === 'belt' && c.def.belt === d.id), breaker: P.colliders.find((c) => c.kind === 'breaker' && c.def.belt === d.id) ?? null, bit: 0 }))), lineOf = (id, b) => lines.find((x) => x.platform === id && x.id === b) ?? null;
  const drive = (b, v) => { b.v = v; b.dir = Math.sign(v); for (const c of b.parts) c.speed = v; }, tell = (b, s) => { if (b.state === s) return; b.state = s; emit('belt:state', { platform: b.platform, id: b.id, state: s }); };
  const bite = (b, dt) => {
    b.bit -= dt; if (!b.breaker || b.v < 0.3) return; const box = b.breaker.aabb, inside = (l) => l.x > box.min.x && l.x < box.max.x && l.z > box.min.z && l.z < box.max.z && l.y > b.y - 0.3 && l.y < box.max.y, pos = b.P.toWorld(b.breaker.center.clone());
    for (const e of [...(ctx.enemies?.list ?? [])]) if (e.alive && e.platform === b.P && e.root && inside(_l.copy(e.root.position))) { emit('breaker:feed', { platform: b.platform, id: b.id, pos, enemy: e }); ctx.enemies.kill?.(e, { weapon: 'breaker', type: 'melee' }); }
    const p = player(); if (!p || !ctx.player.alive || b.bit > 0 || !inside(b.P.toLocal(p.pos, _l))) return; b.bit = 1; emit('breaker:feed', { platform: b.platform, id: b.id, pos, player: true }); const [ax, az] = b.parts.at(-1).def.along, h = b.def.w / 2 + 0.75, c = b.breaker.center, side = (_l.x - c.x) * -az + (_l.z - c.z) * ax >= 0 ? 1 : -1, spots = []; for (const s of [side, -side]) for (const back of [0, 1.2, 2.4]) spots.push([c.x - az * h * s - ax * back, c.z + ax * h * s - az * back]);
    const from = p.pos.clone(); shift(b.P, spots, b.y - BELT.top); p.belt = null; const dir = p.pos.clone().sub(from).setY(0).normalize(); ctx.player.damage(BELT.bite, { amount: BELT.bite, weapon: 'breaker', type: 'melee', team: 'neutral', source: 'breaker', dir }); p.vel.set(0, 0, 0); ctx.player.knockback?.(dir.multiplyScalar(3).setY(2));
  };
  const run = (b, dt) => { const goal = b.active ? b.want * b.speed : 0, step = (b.speed / BELT.run) * dt; if (b.v !== goal) { const back = b.v !== 0 && Math.sign(b.v) !== Math.sign(goal); let v = b.v + Math.sign(goal - b.v) * Math.min(step, Math.abs(goal - b.v)); if (back && Math.sign(v) !== Math.sign(b.v)) v = 0; drive(b, v); tell(b, v === goal ? (v ? 'running' : 'stopped') : back ? 'stopping' : 'starting'); } bite(b, dt); };
  const belts = {
    list: lines, get: lineOf, set(id, bid, dir, by = 'script') { const b = lineOf(id, bid); if (!b || (b.locked && by !== 'script') || b.want === dir) return false; b.want = dir; const m = b.P.marker(b.def.switch); emit('belt:set', { platform: id, id: bid, dir, by, pos: b.P.toWorld(m.pos.clone()) }); return true; },
    toggle(id, bid, by = 'script') { const b = lineOf(id, bid); return !!b && belts.set(id, bid, b.want ? -b.want : b.def.dir, by); }, lock(id, bid, v = true) { const b = lineOf(id, bid); if (b) b.locked = v; }, setActive(id, v = true) { for (const b of lines) if (b.platform === id) b.active = v; },
    speedAt: (id, bid) => lineOf(id, bid)?.v ?? 0, on(p) { const P = district(p), c = P?.beltAt(P.toLocal(p, _l)); return c ? lineOf(P.id, c.def.belt) : null; }, reset() { for (const b of lines) { b.active = b.locked = false; b.want = b.def.dir; b.state = 'stopped'; b.bit = 0; drive(b, 0); } },
  };
  for (const b of lines) { const m = b.P.marker(b.def.switch), box = b.P.collider(b.def.switch), n = plate(b.P, m.name, () => belts.toggle(b.platform, b.id, 'player')); n.position.copy(box.center); const out = _a.subVectors(m.pos, box.center).setY(0); out.normalize().multiplyScalar(0.25); n.position.add(out); n.updateWorldMatrix(true, false); uses.push({ label: 'Reverse the belt', pos: (o) => o.setFromMatrixPosition(n.matrixWorld), radius: 2.2, enabled: () => on() && b.active && !b.locked, onUse: () => belts.toggle(b.platform, b.id, 'player') }); }

  // ── the lighting mains
  const mains = Ps.map((P) => ({ platform: P.id, on: P.def.main.on, level: +P.def.main.on, rate: 0, P })), glow = new Map(Ps.map((P) => [P.id, P.markersOf('light').map((m) => ({ pos: P.toWorld(m.pos.clone()), on: true, own: !!m.own }))])), mainOf = (id) => mains.find((m) => m.platform === id);
  const lights = {
    mains, set(id, v, seconds = 0.6, by = 'script') { const m = mainOf(id); if (!m || m.on === !!v) return false; m.on = !!v; m.rate = seconds > 0 ? 1 / seconds : 1e9; emit('lights:set', { platform: id, on: m.on, by, seconds }); return true; },
    lit(p) { const P = district(p); if (!P) return false; if (mainOf(P.id).on) return true; return glow.get(P.id).some((l) => l.own && l.pos.distanceTo(p) < 5); }, lamps(id) { const m = mainOf(id), l = glow.get(id) ?? []; for (const x of l) x.on = x.own || m.on; return l; }, reset() { for (const m of mains) { m.on = m.P.def.main.on; m.level = +m.on; } },
  };
  for (const P of Ps) if (P.def.main.box) { const m = P.marker(`main_${P.id}`), c = P.collider('main_box').center; uses.push({ label: () => (mainOf(P.id).on ? 'Lights off' : 'Lights on'), pos: (o) => P.toWorld(o.set(c.x, c.y, c.z), o), radius: 2.4, hold: 0.6, enabled: () => on() && P.enabled && !!m, onUse: () => lights.set(P.id, !mainOf(P.id).on, 0.6, 'player') }); }

  // ── the cage
  const L = C.get('landing'), gate = L.collider('cage_gate'), low = PD + ST * CAGE.level, S = { k: 1, dir: 0, t: 0, seconds: 1, done: null };
  /** Nobody stands in the gateway when the gate shuts: whoever does is put on the deck if more than half in, else outside. */
  const shutGate = (shut) => { if (shut === gate.enabled) return; const b = player(); if (shut && b && L.enabled) { const l = L.toLocal(b.pos, _l), g = gate.center.z; if (Math.abs(l.z - g) < 0.47 && Math.abs(l.x) < CAGE.half + 0.4 && l.y < low + 3 && l.y > low - 1) { const z = l.z > g ? g + 0.6 : g - 0.6; b.pos.copy(at(L, Math.max(-0.9, Math.min(0.9, l.x)), l.y, z)); } } gate.enabled = shut; };
  const stand = (state) => { cage.state = state; const v = C.vehicle(CAGE.id); if (v.hidden || state === 'top' || state === 'bottom') { at0(); C.put(CAGE.id, _b.x, _b.y, _b.z); } }, at0 = () => L.toWorld(_b.set(CAGE.x, low + S.k * CAGE.rise, CAGE.z), _b);
  const cage = {
    vehicle: C.get(CAGE.id), state: 'hidden', put(where) { if (!on()) return false; S.done?.(); S.done = null; S.dir = 0; S.k = where === 'top' ? 1 : 0; stand(where); shutGate(where === 'top'); return true; },
    /** Runs from where it is to the other end with whoever stands on it. Resolves when it stops. */ ride(dir, seconds = 14) { if (!on()) return Promise.resolve(false); if (cage.state === 'hidden') cage.put(dir < 0 ? 'top' : 'bottom'); S.done?.(); S.dir = Math.sign(dir) || -1; S.from = S.k; S.t = 0; S.seconds = Math.max(1, seconds); cage.state = dir < 0 ? 'down' : 'up'; shutGate(true); emit('cage:move', { dir: S.dir, seconds: S.seconds }); return new Promise((ok) => { S.done = ok; }); },
    hide() { S.done?.(); S.done = null; S.dir = 0; if (cage.state !== 'hidden') { cage.state = 'hidden'; C.hide(CAGE.id); } gate.enabled = false; },
  };
  const wind = (dt) => { if (!S.dir) return; S.t += dt; const k = Math.min(1, S.t / S.seconds), goal = S.dir < 0 ? 0 : 1; S.k = S.from + (goal - S.from) * ease.inOutQuad(k); if (k >= 1) S.k = goal; at0(); C.move(CAGE.id, _b.x, _b.y, _b.z); if (k < 1) return; S.dir = 0; const where = goal ? 'top' : 'bottom', done = S.done; S.done = null; cage.state = where; shutGate(where === 'top'); emit('cage:stop', { where }); done?.(true); };

  const bell = { pulled: false, pull() { if (bell.pulled) return 0; bell.pulled = true; return 3; } }, quake = { k: 0, t: 0, seconds: 1 };
  const subside = (strength = 0.5, seconds = 2) => { quake.k = strength; quake.t = quake.seconds = Math.max(0.1, seconds); emit('subside', { strength, seconds }); };
  C.onTick((dt) => { if (!on()) return; for (const b of bays) if (b.state !== 'up') work(b, dt); for (const b of lines) run(b, dt); wind(dt); });
  ctx.events.on('convoy:train', ({ train }) => { if (train !== TRAIN) reset(); else staff(true); });
  const api = { props, belts, lights, cage, bell, subside };
  const reset = () => { props.clear(); belts.reset(); lights.reset(); cage.hide(); bell.pulled = false; quake.t = 0; staff(on()); };
  staff(on());
  return { api, reset, update(dt) { for (const m of mains) if (m.level !== +m.on) m.level = m.on ? Math.min(1, m.level + m.rate * dt) : Math.max(0, m.level - m.rate * dt); if (quake.t > 0) { quake.t -= dt; ctx.cameraRig?.setRumble(quake.k * Math.min(1, (quake.t / quake.seconds) * 2)); } } };
}
