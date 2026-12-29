// Plain working ice for the convoy stand-in, the real convoy module until its own is written, and the tests: sheets that freeze, melt and have holes, cold plates on their brine mains, salt hoppers (four of them on a chain), grit, the compressors, the main stop valve. A flat pane per sheet is all one sees.
// The real ones live in src/convoy/ice/ (section 21 of docs/ARCHITECTURE.md, docs/handoff/ice.md). What matters in both: every sheet, hole, patch of grit and hopper is changed from convoy.onTick(), before the player moves, and only through ctx.physics.ice; what that does to the player is the core's business (src/core/ice.js).
import { CircleGeometry, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Vector3 } from 'three'; import { HOPPER, ICE, WD } from '../world/layout.js'; import { inHole } from '../core/ice.js';
const TRAIN = 9, _a = new Vector3(), _l = new Vector3(), DOWN = new Vector3(0, -1, 0);
/** Whom ice holds only for a moment and no hole drowns. In here the type is enough. */
const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer']);

export function createIce(ctx) {
  const C = ctx.convoy, I = ctx.physics.ice, W = ctx.physics.waters, Ps = C.trainCars(TRAIN), emit = (n, e) => ctx.events.emit(n, e), on = () => C.train === TRAIN, own = () => !ctx.enemies?.skids;
  const targets = []; let taken = false; const staff = (v) => { if (v === taken) return; taken = v; for (const t of targets) v ? ctx.combat?.register(t) : ctx.combat?.unregister(t); };
  /** A plate: 0.3 m round a point on a platform, shot at by the player. */
  const mark = (P, m, fn) => { const n = new Object3D(); n.name = m.name; n.position.copy(m.pos); P.object3D.add(n); n.updateWorldMatrix(true, false); const t = { team: 'neutral', alive: true, root: n, platform: P, radius: 0.5, marker: m, hitboxes: [{ node: n, type: 'sphere', c: [0, 0, 0], r: 0.3, zone: 'plate', mult: 1, surface: 'metal' }], onDamage: (i) => { if (i.team === 'player') fn(); return { dealt: 0, killed: false }; } }; targets.push(t); return t; };
  const world = (P, x, y, z) => P.toWorld(new Vector3(x, y, z)), teamOf = (by) => (by === 'player' ? 'player' : 'neutral');

  // ── robots. Only the stand-in's: the real ones look after themselves (`enemies.skids`).
  const robots = (P, fn) => { if (!own()) return; for (const e of [...(ctx.enemies?.list ?? [])]) if (e.alive && e.root && e.platform === P) { e.root.getWorldPosition(_a); _a.y -= 0.9; fn(e, P.toLocal(_a, new Vector3())); } };
  const kill = (e, weapon, by) => ctx.enemies.kill?.(e, { weapon, type: weapon === 'frozen' ? 'cold' : 'water', team: teamOf(by) }), pos = (e) => e.root.getWorldPosition(new Vector3());
  /** In the water of a sheet (or of one hole of it) when that sets. */
  const caught = (s, by, hole = null) => robots(s.P, (e, l) => { const [x0, z0, x1, z1] = s.def.box; if (l.x < x0 || l.x > x1 || l.z < z0 || l.z > z1 || l.y > s.def.level - 0.1 || (hole && !inHole(hole, l.x, l.z))) return; const heavy = HEAVY.has(e.type); if (!s.def.shallow) return kill(e, 'frozen', by); e.stuck = heavy ? ICE.holdHeavy : ICE.hold; e.vuln = heavy ? ICE.hurtHeavy : ICE.hurt; e.held = true; e.on = s; emit('enemy:held', { enemy: e, on: true, pos: pos(e), by }); });
  /** Standing on ice that goes. */
  const through = (s, by, hole = null) => robots(s.P, (e, l) => { const [x0, z0, x1, z1] = s.def.box; if (l.x < x0 || l.x > x1 || l.z < z0 || l.z > z1 || Math.abs(l.y - s.def.level) > 0.15 || (hole && !inHole(hole, l.x, l.z))) return; if (!s.def.shallow) { emit('enemy:through', { enemy: e, pos: pos(e), by }); if (!HEAVY.has(e.type)) return kill(e, 'drowned', by); } e.root.position.y = s.def.bed + 0.9; });
  const letGo = (dt) => { if (!own()) return; for (const e of ctx.enemies?.list ?? []) { if (!e.alive || !(e.stuck > 0)) continue; if ((e.stuck -= dt) > 0 && e.on.state !== 'water') continue; e.stuck = 0; e.vuln = 1; e.held = false; if (e.on.state !== 'water') e.root.position.y = e.on.def.level + 0.9; emit('enemy:held', { enemy: e, on: false, pos: pos(e), by: null }); } };

  // ── sheets
  /** state: 'ice' | 'water' | 'freezing' | 'thawing'; t: seconds left of a change; idle: seconds until it goes back to its rest by itself. holes: [{x, z, r | rect, t, state: 'melt' | 'open' | 'skin'}]; grit: [{x, z, r, t}]. */
  const sheets = Ps.flatMap((P) => P.def.sheets.map((d) => { const water = W.add({ name: `${P.id}/${d.id}`, pound: d.id, platform: P, rects: [d.box], bed: d.bed, level: d.level }); return { id: d.id, platform: P.id, state: d.rest, t: 0, held: false, by: null, idle: 0, holes: [], grit: [], water, P, def: d, rec: I.add({ platform: P, def: d, water }) }; }));
  const sheetOf = (id, s) => sheets.find((x) => x.platform === id && x.id === s) ?? null, side = (s) => (s.state === 'ice' || s.state === 'freezing' ? 'ice' : 'water'), state = (s, v) => { s.state = s.rec.state = v; };
  const whole = (s) => s.state === 'ice' && !s.holes.length, stir = (s) => { s.idle = ICE.rest; };
  const set = (s, to, seconds, by) => { stir(s); if (side(s) === to && !(to === 'ice' && s.holes.length)) return false; state(s, to === 'ice' ? 'freezing' : 'thawing'); s.t = Math.max(0.05, seconds); s.by = by; emit('sheet:set', { platform: s.platform, sheet: s.id, to, time: s.t, by }); return true; };
  const patches = [], drop = (g) => { I.lift(g.rec); const i = patches.indexOf(g); if (i >= 0) patches.splice(i, 1); if (g.sheet) { const k = g.sheet.grit.indexOf(g); if (k >= 0) g.sheet.grit.splice(k, 1); } };
  const lay = (P, { x, z, r }, seconds, s = null) => { const y = s ? s.def.level : ctx.physics.raycast(world(P, x, WD + 3.5, z), DOWN, 8, { solidOnly: true, salt: false, platforms: [P] })?.point.y - P.position.y; if (!Number.isFinite(y)) return null; const g = { platform: P.id, x, z, r, y, t: seconds, sheet: s, rec: I.lay({ platform: P, x, z, r, y }) }; patches.push(g); s?.grit.push(g); emit('grit:lay', { platform: P.id, pos: world(P, x, y, z), r, time: seconds }); return g; };
  const shut = (s, h, by, quiet = false) => { const i = s.holes.indexOf(h); if (i >= 0) s.holes.splice(i, 1); if (h.state === 'melt') return; caught(s, by, h); I.shut(s.rec, h); if (!quiet) emit('hole:shut', { platform: s.platform, sheet: s.id, pos: middle(s, h) }); };
  const middle = (s, h) => (h.rect ? world(s.P, (h.rect[0] + h.rect[2]) / 2, s.def.level, (h.rect[1] + h.rect[3]) / 2) : world(s.P, h.x, s.def.level, h.z));
  const settle = (s, to) => { for (const h of [...s.holes]) { s.holes.length = 0; I.shut(s.rec, h); } for (const g of [...s.grit]) drop(g); state(s, to); s.t = s.idle = 0; s.by = null; to === 'ice' ? I.freeze(s.rec) : I.melt(s.rec); };
  const sheetTick = (s, dt) => {
    if (s.t > 0 && (s.t -= dt) <= 0) {
      s.t = 0; if (s.state === 'freezing') { for (const h of [...s.holes]) shut(s, h, s.by); state(s, 'ice'); caught(s, s.by); I.freeze(s.rec); } else { s.holes.length = 0; for (const g of [...s.grit]) drop(g); I.melt(s.rec); state(s, 'water'); through(s, s.by); } emit('sheet:state', { platform: s.platform, sheet: s.id, state: s.state });
    } else if (!s.t && !s.held && s.state !== s.def.rest && (s.idle -= dt) <= 0) set(s, s.def.rest, s.def.rest === 'ice' ? ICE.set : ICE.thaw, 'rest');
    for (const h of [...s.holes]) { if ((h.t -= dt) > 0) continue; if (h.state === 'melt') { h.state = 'open'; h.t = h.seconds; I.cut(s.rec, h); emit('hole:open', { platform: s.platform, sheet: s.id, pos: middle(s, h), r: h.r ?? Math.min(h.rect[2] - h.rect[0], h.rect[3] - h.rect[1]) / 2, by: h.by }); through(s, h.by, h); } else if (h.state === 'open') { h.state = 'skin'; h.t = ICE.skin; } else shut(s, h, h.by); }
  };

  // ── cold plates
  const colds = Ps.flatMap((P) => P.def.colds.map((d) => ({ id: d.id, platform: P.id, sheet: d.sheet, state: 'ready', locked: false, /** Plates that do not answer just now, by marker name. */ dead: new Set(), t: 0, by: null, panels: [], def: d, P, s: sheetOf(P.id, d.sheet) }))), coldOf = (id, c) => colds.find((x) => x.platform === id && x.id === c) ?? null;
  for (const c of colds) for (const name of c.def.panels) { const m = c.P.marker(name); c.panels.push(mark(c.P, m, () => { emit('cold:ping', { platform: c.platform, cold: c.id, panel: name, by: 'player', pos: world(c.P, ...m.pos.toArray()) }); if (!c.dead.has(name)) api.colds.open(c.platform, c.id, 'player'); })); }
  const coldTick = (c, dt) => { if (c.state === 'warn') { if ((c.t -= dt) > 0) return; c.t = 0; c.state = 'setting'; if (!set(c.s, 'ice', ICE.set, c.by)) c.state = 'ready'; } else if (c.state !== 'setting' || c.s.state !== 'freezing') c.state = whole(c.s) ? 'spent' : 'ready'; };

  // ── hoppers
  const hoppers = Ps.flatMap((P) => P.def.hoppers.map((d) => { const c = P.collider(d.box); return { id: d.id, platform: P.id, state: 'full', locked: false, t: 0, by: null, /** The door, in the world. */ pos: world(P, d.fall[0], d.y, d.fall[1]), /** [x, z, r] on the platform; it moves with a hopper that travels. */ fall: [...d.fall], panels: [], def: d, P, c, /** Is the chain running? */ moving: false, s: 0, home: c.center.clone() }; })), hopperOf = (id, h) => hoppers.find((x) => x.platform === id && x.id === h) ?? null;
  for (const h of hoppers) for (const name of h.def.panels) { const m = h.P.marker(name); h.panels.push(mark(h.P, m, () => { emit('hopper:ping', { platform: h.platform, hopper: h.id, panel: name, by: 'player', pos: h.panels.find((t) => t.marker === m).root.getWorldPosition(new Vector3()) }); api.hoppers.drop(h.platform, h.id, 'player'); })); }
  /** A closed chain: metres along it to a point, and the nearest place on it to one. */
  const along = (R, s) => { let len = 0; const L = R.map((p, i) => { const q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); len += l; return l; }); s = ((s % len) + len) % len; for (let i = 0; i < R.length; i++) { if (s <= L[i]) { const p = R[i], q = R[(i + 1) % R.length], k = s / L[i]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, len]; } s -= L[i]; } return [...R[0], len]; };
  const start = (h) => { const [, , len] = along(h.def.rail, 0); let best = 0, d = 1e9; for (let s = 0; s < len; s += 0.05) { const [x, z] = along(h.def.rail, s), q = Math.hypot(x - h.def.fall[0], z - h.def.fall[1]); if (q < d) { d = q; best = s; } } return best; };
  const place = (h, x, z) => { const dx = x - h.def.fall[0], dz = z - h.def.fall[1]; h.fall[0] = x; h.fall[1] = z; world(h.P, x, h.def.y, z).toArray().forEach((v, i) => h.pos.setComponent(i, v)); h.c.center.set(h.home.x + dx, h.home.y, h.home.z + dz); h.c.refresh(); for (const t of h.panels) { t.root.position.set(t.marker.pos.x + dx, t.marker.pos.y, t.marker.pos.z + dz); t.root.updateWorldMatrix(true, false); } };
  const strike = (h, x, z, r, y) => { const at = world(h.P, x, y, z); for (const t of [...(ctx.combat?.targets ?? [])]) { if (!t.alive || (t.team !== 'enemy' && t.team !== 'player')) continue; if (t.aimPoint) t.aimPoint(_a); else _a.setFromMatrixPosition(t.root.matrixWorld); if (Math.hypot(_a.x - at.x, _a.z - at.z) > r || Math.abs(_a.y - at.y) > 3) continue; ctx.combat.damage(t, { amount: t.team === 'player' ? HOPPER.player : HOPPER.robots, point: _a.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(0, -1, 0), zone: 'body', weapon: 'salt', team: t.team === 'player' ? 'neutral' : teamOf(h.by), source: 'hopper', type: 'melee', impulse: 1 }); } };
  const land = (h) => {
    const [x, z, r] = h.fall, P = h.P, q = I.at(world(P, x, WD, z)), s = q ? sheetOf(P.id, q.sheet) : null, y = s ? s.def.level : WD; let what = 'ground'; if (s) { what = 'sheet'; stir(s); if (s.state !== 'water') { if (s.def.shallow || s.rec.block) lay(P, { x, z, r }, ICE.grit, s); else api.sheets.hole(P.id, s.id, { x, z, r }, { by: h.by }); } } else { const f = ctx.physics.raycast(world(P, x, WD + 3.5, z), DOWN, 8, { solidOnly: true, salt: false, platforms: [P] }); if (f && I.footing(f.point)) { what = 'glaze'; lay(P, { x, z, r }, ICE.grit); } }
    strike(h, x, z, r, y); emit('hopper:drop', { platform: h.platform, hopper: h.id, by: h.by, pos: world(P, x, y, z), fall: [x, z, r], on: what }); h.state = 'empty'; h.t = HOPPER.again;
  };
  const hopperTick = (h, dt) => { if (h.moving && h.def.rail && h.state !== 'falling') { h.s += HOPPER.speed * dt; const [x, z] = along(h.def.rail, h.s); place(h, x, z); } if (h.t <= 0 || (h.t -= dt) > 0) return; h.t = 0; if (h.state === 'warn') { h.state = 'falling'; h.t = HOPPER.fall; } else if (h.state === 'falling') land(h); else h.state = 'full'; };

  // ── the plant, the valve, the town under rime
  const plant = { cold: 0, active: false, to: 0, rate: 0, setCold(v, seconds = 0) { plant.to = Math.min(1, Math.max(0, v)); if (seconds > 0) plant.rate = Math.abs(plant.to - plant.cold) / seconds; else plant.cold = plant.to; }, setActive(v = true) { plant.active = !!v; }, clear() { plant.cold = plant.to = 0; plant.active = false; } };
  const stopvalve = { turned: false, turn() { if (stopvalve.turned) return 0; stopvalve.turned = true; for (const s of sheets) { s.held = true; set(s, 'water', ICE.valve, 'script'); } plant.setActive(false); emit('stopvalve:turn', { pos: C.get('pond').markerWorld('stop_valve'), seconds: ICE.valve }); return ICE.valve; } };
  const frost = Object.assign((v = 0) => { frost.v = Math.min(1, Math.max(0, v)); return 0; }, { v: 0 });
  /** What to keep out of, made once a tick. */ const lists = new Map(), dangers = (id) => { const out = []; for (const c of colds) if (c.platform === id && c.state === 'warn') out.push({ kind: 'freeze', id: c.sheet, rect: c.s.def.box, t: c.t + ICE.set, by: c.by }); for (const s of sheets) { if (s.platform !== id) continue; if (s.state === 'freezing') out.push({ kind: 'freeze', id: s.id, rect: s.def.box, t: s.t, by: s.by }); if (s.state === 'thawing') out.push({ kind: 'hole', id: s.id, rect: s.def.box, t: s.t, by: s.by }); for (const h of s.holes) out.push({ kind: 'hole', id: s.id, ...(h.rect ? { rect: h.rect } : { circle: [h.x, h.z, h.r] }), t: h.state === 'melt' ? h.t : 0, by: h.by }); } for (const h of hoppers) if (h.platform === id && (h.state === 'warn' || h.state === 'falling')) out.push({ kind: 'fall', id: h.id, circle: h.fall, t: h.t + (h.state === 'warn' ? HOPPER.fall : 0), by: h.by }); return out; };

  const api = {
    sheets: {
      list: sheets, get: sheetOf, /** Every patch of grit, on sheets and on glaze: [{platform, x, z, r, y, t}]. */ patches,
      set(id, sid, to, { seconds = to === 'ice' ? ICE.set : ICE.thaw, by = 'script' } = {}) { const s = sheetOf(id, sid); return !!s && on() && set(s, to, seconds, by); },
      /** It stays as it is. block: it is also one piece down to the bed: salt makes grit on it and no holes. */ hold(id, sid, v = true, { block = false } = {}) { const s = sheetOf(id, sid); if (!s) return; s.held = v; s.rec.block = v && block; stir(s); },
      /** A hole, {x, z, r} or {rect: [x0, z0, x1, z1]}: dark for `warn` seconds, open for `seconds`, then it skins over. Returns it, or null where there can be none. */
      hole(id, sid, { x, z, r, rect }, { seconds = ICE.open, by = 'script', warn = ICE.melt } = {}) { const s = sheetOf(id, sid); if (!s || !on() || s.def.shallow || s.rec.block || side(s) !== 'ice') return null; stir(s); const h = rect ? { rect: [...rect] } : { x, z, r }; Object.assign(h, { t: Math.max(0.001, warn), state: 'melt', seconds, by }); s.holes.push(h); return h; },
      /** Salt on glaze, on a shallow sheet or on one that is a block. */ grit(id, { x, z, r = HOPPER.r }, seconds = ICE.grit) { const P = C.get(id), q = P && I.at(world(P, x, WD, z)); return P && on() ? lay(P, { x, z, r }, seconds, q?.solid ? sheetOf(id, q.sheet) : null) : null; },
      /** Everything back as it rests, at once. */ clear() { for (const s of sheets) { s.held = false; s.rec.block = false; settle(s, s.def.rest); } for (const g of [...patches]) drop(g); },
    },
    colds: {
      list: colds, get: coldOf,
      open(id, cid, by = 'script', { warn = by === 'player' ? ICE.warn : ICE.warnBy } = {}) { const c = coldOf(id, cid); if (!c || !on() || (c.locked && by !== 'script') || c.state === 'warn' || c.state === 'setting' || whole(c.s)) return false; c.state = 'warn'; c.t = warn; c.by = by; emit('sheet:warn', { platform: id, sheet: c.sheet, time: warn, by }); return true; },
      /** All its plates, or only one (its marker). */ lock(id, cid, v = true, plate = null) { const c = coldOf(id, cid); if (!c) return; if (plate) v ? c.dead.add(plate) : c.dead.delete(plate); else c.locked = v; },
      clear() { for (const c of colds) { c.state = whole(c.s) ? 'spent' : 'ready'; c.t = 0; c.by = null; c.locked = false; c.dead.clear(); } },
    },
    hoppers: {
      list: hoppers, get: hopperOf,
      drop(id, hid, by = 'script', { warn = by === 'player' ? HOPPER.warn : HOPPER.warnBy } = {}) { const h = hopperOf(id, hid); if (!h || !on() || h.state !== 'full' || (h.locked && by !== 'script')) return false; h.state = 'warn'; h.t = Math.max(0.001, warn); h.by = by; emit('hopper:warn', { platform: id, hopper: hid, fall: h.fall, time: warn + HOPPER.fall, by }); return true; },
      lock(id, hid, v = true) { const h = hopperOf(id, hid); if (h) h.locked = v; },
      /** Set one going round its chain, or stop it where it is. */ move(id, hid, v = true) { const h = hopperOf(id, hid); if (h?.def.rail) h.moving = v; },
      clear() { for (const h of hoppers) { h.state = 'full'; h.t = 0; h.by = null; h.locked = h.moving = false; if (h.def.rail) { h.s = h.s0 ??= start(h); place(h, h.def.fall[0], h.def.fall[1]); } } },
    },
    /** What robots keep out of: [{kind: 'freeze' | 'fall' | 'hole', id, rect | circle: [x, z, r], t (seconds until it comes, 0: it is there), by}] on the platform; the same array until the next tick. */ danger(id) { let l = lists.get(id); if (!l) lists.set(id, (l = dangers(id))); return l; },
    plant, stopvalve, frost,
  };
  const reset = () => { api.sheets.clear(); api.colds.clear(); api.hoppers.clear(); plant.clear(); stopvalve.turned = false; frost.v = 0; lists.clear(); staff(on()); };
  C.onTick((dt) => { if (!on() || dt <= 0) return; lists.clear(); for (const h of hoppers) hopperTick(h, dt); for (const c of colds) coldTick(c, dt); for (const s of sheets) sheetTick(s, dt); for (const g of [...patches]) if ((g.t -= dt) <= 0) drop(g); letGo(dt); if (plant.cold !== plant.to) { const s = plant.rate * dt; plant.cold += Math.max(-s, Math.min(s, plant.to - plant.cold)); } });
  ctx.events.on('convoy:train', reset); reset();

  // ── something to look at
  const panes = [], discs = []; let show = () => {}; if (!ctx.headless) {
    const ice = ctx.render?.ice?.material({}), water = new MeshStandardMaterial({ name: 'M_hole', color: 0x04080a, roughness: 0.12 }), dark = new MeshStandardMaterial({ name: 'M_melt', color: 0x122028, roughness: 0.1 }), grit = new MeshStandardMaterial({ name: 'M_grit', color: 0x8a6458, roughness: 1 }), circle = new CircleGeometry(1, 28), square = new PlaneGeometry(1, 1);
    for (const s of sheets) { const [x0, z0, x1, z1] = s.def.box, m = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), ice); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, s.def.level, (z0 + z1) / 2); m.receiveShadow = true; m.name = `sheet_${s.id}`; s.P.object3D.add(m); panes.push([s, m]); }
    const disc = (i) => { let m = discs[i]; if (!m) { m = discs[i] = new Mesh(circle, water); m.rotation.x = -Math.PI / 2; } m.visible = true; return m; };
    show = () => { let n = 0; for (const [s, m] of panes) { m.material = s.state === 'water' || s.state === 'freezing' ? water : ice; m.position.y = s.def.level - (m.material === water ? 0.02 : 0); for (const h of s.holes) { const d = disc(n++); d.material = h.state === 'melt' ? dark : water; d.geometry = h.rect ? square : circle; d.scale.set(h.rect ? h.rect[2] - h.rect[0] : h.r, h.rect ? h.rect[3] - h.rect[1] : h.r, 1); d.position.set(h.rect ? (h.rect[0] + h.rect[2]) / 2 : h.x, s.def.level + 0.012, h.rect ? (h.rect[1] + h.rect[3]) / 2 : h.z); if (d.parent !== s.P.object3D) s.P.object3D.add(d); } } for (const g of patches) { const d = disc(n++), P = C.get(g.platform); d.material = grit; d.geometry = circle; d.scale.set(g.r, g.r, 1); d.position.set(g.x, g.y + 0.016, g.z); if (d.parent !== P.object3D) P.object3D.add(d); } for (; n < discs.length; n++) discs[n].visible = false; };
  }
  return { api, reset, update() { show(); } };
}
