// Plain working hazards of the electric works (train 10) for the convoy stand-in, the real convoy module until its own are written, and the tests: pans that are wetted, go live and boil dry, bars and their breakers, standpipes, shutters and a walkway on motors, pillars, rain, the station, the main earthing switch. A flat pane a pan and a lit plate are all one sees.
// The real ones live in src/convoy/current/ (section 22 of docs/ARCHITECTURE.md, docs/handoff/current.md). What matters in both: every pan, bar, motor and pillar is changed from convoy.onTick(), before the player moves, and only through ctx.physics.current; where it runs is worked out there (Run, reach), and what it does to the player is the core's business too.
import { BoxGeometry, CircleGeometry, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Vector3 } from 'three'; import { SD, VOLT } from '../world/layout.js'; import { Run } from '../core/current.js';
const TRAIN = 10, _a = new Vector3(), _l = new Vector3(), clamp01 = (v) => Math.min(1, Math.max(0, v));
/** Whom a live pan only staggers. In here the type is enough. */
const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer', 'condenser']);

export function createCurrent(ctx) {
  const C = ctx.convoy, I = ctx.physics.current, Ps = C.trainCars(TRAIN), emit = (n, e) => ctx.events.emit(n, e), on = () => C.train === TRAIN, own = () => !ctx.enemies?.grounds;
  const targets = []; let taken = false, raining = false; const staff = (v) => { if (v === taken) return; taken = v; for (const t of targets) v ? ctx.combat?.register(t) : ctx.combat?.unregister(t); };
  /** A plate: 0.3 m round a point on a platform; any hit from the player trips it. */
  const mark = (P, m, plate, of, fn) => { const n = new Object3D(); n.name = m.name; n.position.copy(m.pos); n.rotation.y = m.ry; P.object3D.add(n); n.updateWorldMatrix(true, false); const t = { team: 'neutral', alive: true, root: n, platform: P, radius: 0.5, marker: m, plate, of, panel: m.name, hitboxes: [{ node: n, type: 'sphere', c: [0, 0, 0], r: 0.3, zone: 'plate', mult: 1, surface: 'metal' }], onDamage: (i) => { if (i.team === 'player') fn(); return { dealt: 0, killed: false }; } }; targets.push(t); return t; };
  const world = (P, x, y, z) => P.toWorld(new Vector3(x, y, z)), teamOf = (by) => (by === 'player' ? 'player' : 'neutral'), middle = (p) => world(p.P, (p.def.box[0] + p.def.box[2]) / 2, p.def.y, (p.def.box[1] + p.def.box[3]) / 2);

  // ── pans
  /** state: 'dry' | 'wet' | 'flooding' | 'live' | 'draining'; t: seconds left of it (wet: 0 is for good); idle: seconds until its own drain or the rain fills a dry one. */
  const pans = Ps.flatMap((P) => P.def.pans.map((d) => ({ id: d.id, platform: P.id, state: d.rest, t: 0, idle: 0, held: false, by: null, /** Of those standing, the ones that stand in it. */ pillars: [], def: d, P, rec: I.pan(P.id, d.id) }))), panOf = (id, p) => pans.find((x) => x.platform === id && x.id === p) ?? null, panBy = new Map(pans.map((p) => [p.rec, p]));
  const stays = (p) => p.held || p.def.rest === 'wet' || (raining && !p.def.roof), fills = (p) => (p.held || api.earthswitch.thrown ? 0 : raining && !p.def.roof ? VOLT.rain : p.def.rest === 'wet' ? VOLT.rest : 0);
  const arrive = (p, state) => { p.state = state; I.set(p.rec, state, p.by); emit('pan:state', { platform: p.platform, pan: p.id, state, by: p.by }); };
  const dry = (p, by, idle = fills(p)) => { const was = p.state; p.by = by; p.t = 0; p.idle = idle; if (was === 'live') emit('pan:live', { platform: p.platform, pan: p.id, on: false, by, pos: middle(p), rect: p.def.box }); if (was !== 'dry') arrive(p, 'dry'); };
  const wet = (p, by, seconds = VOLT.wet) => { if (p.state === 'live') return false; p.by = by; p.idle = 0; p.seconds = seconds; if (p.state === 'flooding') return true; if (p.state !== 'dry') { p.state = 'wet'; p.t = stays(p) ? 0 : seconds; return true; } p.state = 'flooding'; p.t = VOLT.flood; return true; };
  const panTick = (p, dt) => {
    if (p.state === 'dry') { if (p.idle > 0 && !p.held && (p.idle -= dt) <= 0) wet(p, 'rest'); return; } if (p.state === 'wet' && p.t <= 0) { if (!stays(p)) p.t = VOLT.wet; return; } if (p.state === 'wet' && p.held) return;
    if ((p.t -= dt) > 0) return; if (p.state === 'flooding') { p.t = stays(p) ? 0 : p.seconds; arrive(p, 'wet'); } else if (p.state === 'wet') { if (stays(p)) p.t = 0; else { p.state = 'draining'; p.t = VOLT.soak; } } else if (p.state === 'draining' && stays(p)) { p.state = 'wet'; p.t = 0; } else dry(p, p.by);
  };

  // ── pillars: a pool of boxes a section
  const pool = new Map(Ps.map((P) => [P.id, P.colliders.filter((c) => /^pillar_\d+$/.test(c.name))])), pillars = [], lies = (c) => { c.enabled = false; };
  const nobody = (P, x, z, r) => { P.toLocal(ctx.player?.body?.pos ?? _a.set(0, -99, 0), _l); return Math.hypot(_l.x - x, _l.z - z) > r || _l.y > SD + VOLT.tall + 0.1; };
  const fall = (q, quiet) => { const i = pillars.indexOf(q); if (i < 0) return; pillars.splice(i, 1); for (const p of pans) { const k = p.pillars.indexOf(q); if (k >= 0) p.pillars.splice(k, 1); } lies(q.collider); if (!quiet) emit('pillar:fall', { platform: q.platform, pos: q.pos.clone() }); };
  const stand = (id, x, z, seconds, what, by) => { const P = C.get(id), list = pool.get(id); if (!list || !on()) return null; const c = list.find((k) => !pillars.some((q) => q.collider === k)) ?? (fall(pillars.find((q) => q.platform === id)), list.find((k) => !pillars.some((q) => q.collider === k))); const p = pans.find((k) => k.platform === id && x > k.def.box[0] && x < k.def.box[2] && z > k.def.box[1] && z < k.def.box[3]), y = p && !p.def.trench ? p.def.y : SD; c.center.set(x, y + c.half.y, z); c.refresh(); const q = { platform: id, pos: world(P, x, y, z), t: seconds, collider: c, what, by, x, z }; c.enabled = nobody(P, x, z, 0.95); pillars.push(q); p?.pillars.push(q); emit('pillar:stand', { platform: id, pos: q.pos.clone(), what, by }); return q; };

  // ── robots. Only while they do not look after themselves (`enemies.grounds`).
  const robots = (dt) => {
    if (!own()) return; const lift = ctx.game?.using?.enemies === 'real' ? 0 : 0.9; for (const e of [...(ctx.enemies?.list ?? [])]) {
      if (!e.alive || !e.root || e.platform?.def?.train !== TRAIN) continue; if (e.dazed > 0 && (e.dazed -= dt) <= 0) { e.vuln = 1; e.staggered = false; } if (e.jolt > 0) e.jolt -= dt; e.root.getWorldPosition(_a); _a.y -= lift; const s = I.strikes(_a); if (!s || e.jolt > 0) continue; const by = s.by, pos = _a.clone(), P = e.platform;
      emit('enemy:shock', { enemy: e, pos, by }); if (!HEAVY.has(e.type)) { const l = P.toLocal(pos, new Vector3()); ctx.enemies.kill?.(e, { weapon: 'shock', type: 'shock', team: teamOf(by) }); stand(P.id, l.x, l.z, VOLT.pillar, e.type, by); continue; }
      e.jolt = VOLT.live + 0.4; e.dazed = VOLT.stun; e.vuln = 1; e.staggered = true; ctx.combat.damage(e.target, { amount: VOLT.robots, point: pos, normal: new Vector3(0, 1, 0), dir: new Vector3(0, 1, 0), zone: 'body', weapon: 'shock', team: teamOf(by), source: 'current', type: 'shock', impulse: 0.5 }); e.vuln = VOLT.hurt;
    }
  };

  // ── bars and their breakers
  const bars = Ps.flatMap((P) => P.def.bars.map((d) => ({ id: d.id, platform: P.id, state: 'ready', locked: false, /** Plates that do not answer just now, by marker name. */ dead: new Set(), t: 0, by: null, pans: d.pans, panels: [], motors: d.motors ?? [], def: d, P, rec: I.bar(P.id, d.id) }))), barOf = (id, b) => bars.find((x) => x.platform === id && x.id === b) ?? null, barBy = new Map(bars.map((b) => [b.rec, b])), runs = [];
  const at = (b) => world(b.P, b.def.pts[0][0], b.def.y, b.def.pts[0][1]);
  const wave = { bar(rec, by) { const b = barBy.get(rec); b.state = 'live'; b.t = VOLT.live; b.by = by; I.power(rec, true, by); emit('bar:live', { platform: b.platform, bar: b.id, on: true, by, pos: at(b) }); }, pan(rec, by) { const p = panBy.get(rec); p.state = 'live'; p.t = VOLT.live; p.by = by; I.set(rec, 'live', by); emit('pan:live', { platform: p.platform, pan: p.id, on: true, by, pos: middle(p), rect: p.def.box }); } };
  const off = (b) => { if (b.state === 'live') { I.power(b.rec, false); emit('bar:live', { platform: b.platform, bar: b.id, on: false, by: b.by, pos: at(b) }); } };
  const barTick = (b, dt) => { if (b.state === 'ready' || (b.t -= dt) > 0) return; if (b.state === 'warn') runs.push(new Run(b.rec, b.by, wave)); else if (b.state === 'live') { off(b); b.state = 'spent'; b.t = VOLT.again; } else { b.state = 'ready'; b.t = 0; b.by = null; } };
  for (const b of bars) for (const name of b.def.panels) { const m = b.P.marker(name); b.panels.push(mark(b.P, m, 'breaker', b.id, () => { emit('breaker:ping', { platform: b.platform, bar: b.id, panel: name, by: 'player', pos: world(b.P, ...m.pos.toArray()) }); if (!b.dead.has(name)) api.bars.fire(b.platform, b.id, 'player'); })); }

  // ── standpipes
  const pipes = Ps.flatMap((P) => P.def.pipes.map((d) => ({ id: d.id, platform: P.id, pan: d.pan, state: 'ready', locked: false, t: 0, by: null, panels: [], def: d, P, p: panOf(P.id, d.pan) }))), pipeOf = (id, w) => pipes.find((x) => x.platform === id && x.id === w) ?? null, spout = (w) => world(w.P, w.def.at[0], SD, w.def.at[1]), full = (p) => p.state !== 'dry' && p.state !== 'draining';
  for (const w of pipes) for (const name of w.def.panels) { const m = w.P.marker(name); w.panels.push(mark(w.P, m, 'pipe', w.id, () => { emit('pipe:ping', { platform: w.platform, pipe: w.id, panel: name, by: 'player', pos: world(w.P, ...m.pos.toArray()) }); api.pipes.open(w.platform, w.id, 'player'); })); }
  const pipeTick = (w, dt) => { if (w.state === 'warn') { if ((w.t -= dt) > 0) return; w.t = 0; if (wet(w.p, w.by)) { w.state = 'running'; emit('pipe:run', { platform: w.platform, pipe: w.id, pan: w.pan, by: w.by, pos: spout(w), time: VOLT.flood }); } else w.state = 'spent'; } else if (w.p.state !== 'flooding' || w.state !== 'running') w.state = full(w.p) ? 'spent' : 'ready'; };

  // ── motors
  /** state: 'shut' | 'opening' | 'open' | 'shutting'; t: seconds it still runs; k: how far it has come, 0..1. */
  const motors = Ps.flatMap((P) => P.def.motors.map((d) => { const c = P.collider(d.collider); return { id: d.id, platform: P.id, bar: d.bar, kind: d.kind, state: 'shut', t: 0, k: 0, collider: c, def: d, P, home: c.center.y, b: barOf(P.id, d.bar) }; })), motorOf = (id, m) => motors.find((x) => x.platform === id && x.id === m) ?? null;
  const pose = (m) => { const c = m.collider, up = m.kind === 'shutter'; if (up) c.center.y = m.home + c.half.y * 2 * m.k; c.enabled = up ? m.k < 1 : m.k >= 1; c.refresh(); };
  /** Is anybody in the way of it, or on it? */
  const taken_ = (m) => { const c = m.collider, x = c.half.x + 0.5, z = c.half.z + 0.6, y0 = (m.kind === 'shutter' ? m.home - c.half.y : c.center.y) - 0.3, y1 = y0 + (m.kind === 'shutter' ? c.half.y * 2 : 1.6), is = (p) => { m.P.toLocal(p, _l); return Math.abs(_l.x - c.center.x) < x && Math.abs(_l.z - c.center.z) < z && _l.y > y0 - 0.2 && _l.y < y1; }; if (ctx.player?.body && is(ctx.player.body.pos)) return true; for (const e of ctx.enemies?.list ?? []) if (e.alive && e.root && e.platform === m.P && is(e.root.getWorldPosition(_a))) return true; return false; };
  const tell = (m, v) => emit('motor:run', { platform: m.platform, motor: m.id, kind: m.kind, on: v, pos: m.P.toWorld(_l.copy(m.collider.center).setY(m.home), new Vector3()) });
  const motorTick = (m, dt) => {
    if (m.b.state === 'live') m.t = VOLT.run; else if (m.t > 0) m.t = Math.max(0, m.t - dt); const go = m.t > 0;
    if (go && (m.state === 'shut' || m.state === 'shutting')) { m.state = 'opening'; tell(m, true); } else if (!go && m.state === 'open' && !taken_(m)) { m.state = 'shutting'; tell(m, false); } else if (m.state === 'shutting' && taken_(m)) { m.state = 'opening'; }
    if (m.state === 'opening') { m.k = Math.min(1, m.k + dt / VOLT.shift); if (m.k >= 1) m.state = 'open'; pose(m); } else if (m.state === 'shutting') { m.k = Math.max(0, m.k - dt / VOLT.shift); if (m.k <= 0) m.state = 'shut'; pose(m); }
  };

  // ── the station, the switch, the town
  const station = { charge: 0, active: false, to: 0, rate: 0, setCharge(v, seconds = 0) { station.to = clamp01(v); if (seconds > 0) station.rate = Math.abs(station.to - station.charge) / seconds; else station.charge = station.to; }, setActive(v = true) { station.active = !!v; }, clear() { station.charge = station.to = 0; station.active = false; } };
  const dial = (name) => { const f = Object.assign((v = 0) => { f.v = clamp01(+v); return 0; }, { v: 0 }); return f; }, crust = dial('crust'), rainfall = dial('rainfall');
  const earthswitch = { thrown: false, throw() { if (earthswitch.thrown) return 0; earthswitch.thrown = true; runs.length = 0; for (const b of bars) { off(b); b.state = 'spent'; b.t = Infinity; } for (const p of pans) { p.held = true; dry(p, 'script', 0); } pillars.forEach((q, i) => { q.t = Math.min(q.t, 0.4 + (i * (VOLT.earth - 1)) / Math.max(1, pillars.length)); }); station.setActive(false); emit('earthswitch:throw', { pos: C.get('beds').markerWorld('earth_switch'), seconds: VOLT.earth }); return VOLT.earth; } };
  /** What to keep out of, made once a tick. */ const lists = new Map(), line = (b) => b.def.pts;
  const dangers = (id) => { const out = [], put = (kind, k, t, by) => { const o = out.find((q) => q.kind === kind && q.id === k); if (o) { if (t < o.t) { o.t = t; o.by = by; } return; } const rec = kind === 'live' ? panOf(id, k) : barOf(id, k); if (!rec) return; /* a jumper's lead is no pan of ours */ const x = kind === 'live' ? { rect: rec.def.box } : { line: line(rec) }; out.push({ kind, id: k, ...x, t, by }); }; for (const p of pans) if (p.platform === id && p.state === 'live') put('live', p.id, 0, p.by); for (const b of bars) { if (b.platform !== id) continue; if (b.state === 'live') put('bar', b.id, 0, b.by); if (b.state === 'warn') for (const q of I.reach(id, b.id)) put(q.kind === 'pan' ? 'live' : 'bar', q.id, b.t + q.t, b.by); } for (const r of runs) if (r.nodes[0].rec.platform.id === id) r.ahead((kind, rec, t) => put(kind === 'pan' ? 'live' : 'bar', kind === 'pan' ? rec.pan : rec.bar, t, r.by)); return out; };

  const api = {
    pans: {
      list: pans, get: panOf, /** All that stand: [{platform, pos, t, collider, what, by}]. */ pillars, get raining() { return raining; },
      /** 'wet' runs in as from a standpipe and stays for `seconds`; 'dry' is at once, for `seconds` before its own drain fills it again (if it rests wet). */
      set(id, pid, to, { seconds, by = 'script' } = {}) { const p = panOf(id, pid); if (!p || !on() || earthswitch.thrown) return false; if (to === 'wet') return wet(p, by, seconds ?? VOLT.wet); dry(p, by); if (seconds !== undefined && p.idle > 0) p.idle = seconds; return true; },
      /** It stays as it is (what is live still goes dry). */ hold(id, pid, v = true) { const p = panOf(id, pid); if (!p) return; p.held = v; if (!v && p.state === 'dry') p.idle = fills(p); },
      /** Every pan that is not under a roof is wet, and comes back wet. */ rain(v = true) { raining = !!v; if (!on() || earthswitch.thrown) return; for (const p of pans) if (!p.def.roof && !p.held) { if (raining) { if (p.state === 'dry') wet(p, 'rain'); else if (p.state !== 'live' && p.state !== 'flooding') { p.state = 'wet'; p.t = 0; } } else if (p.state === 'dry') p.idle = fills(p); } },
      pillar: (id, { x, z }, seconds = VOLT.pillar, { what = 'light', by = 'script' } = {}) => stand(id, x, z, seconds, what, by),
      /** Everything back as it rests, at once, and the rain over. */ clear() { raining = false; runs.length = 0; for (const p of pans) { p.held = false; p.t = p.idle = 0; p.by = null; p.state = p.def.rest; I.set(p.rec, p.def.rest); } for (const q of [...pillars]) fall(q, true); },
    },
    bars: {
      list: bars, get: barOf,
      fire(id, bid, by = 'script', { warn = by === 'player' ? VOLT.warn : VOLT.warnBy } = {}) { const b = barOf(id, bid); if (!b || !on() || earthswitch.thrown || b.state !== 'ready' || (b.locked && by !== 'script')) return false; b.state = 'warn'; b.t = Math.max(0.001, warn); b.by = by; emit('bar:warn', { platform: id, bar: bid, reach: I.reach(id, bid, []), time: warn, by }); return true; },
      /** All its plates, or only one (its marker). */ lock(id, bid, v = true, panel = null) { const b = barOf(id, bid); if (!b) return; if (panel) v ? b.dead.add(panel) : b.dead.delete(panel); else b.locked = v; },
      /** Would a shot do anything? */ lit: (b, panel = null) => !earthswitch.thrown && b.state === 'ready' && !b.locked && !(panel && b.dead.has(panel)),
      clear() { runs.length = 0; for (const b of bars) { I.power(b.rec, false); b.state = 'ready'; b.t = 0; b.by = null; b.locked = false; b.dead.clear(); } },
    },
    pipes: {
      list: pipes, get: pipeOf,
      open(id, wid, by = 'script', { warn = by === 'player' ? VOLT.warn : VOLT.warnBy } = {}) { const w = pipeOf(id, wid); if (!w || !on() || earthswitch.thrown || w.state === 'warn' || w.state === 'running' || w.p.held || full(w.p) || (w.locked && by !== 'script')) return false; w.state = 'warn'; w.t = Math.max(0.001, warn); w.by = by; return true; },
      lock(id, wid, v = true) { const w = pipeOf(id, wid); if (w) w.locked = v; }, lit: (w) => !earthswitch.thrown && !w.locked && !w.p.held && w.state === 'ready', clear() { for (const w of pipes) { w.t = 0; w.by = null; w.locked = false; w.state = full(w.p) ? 'spent' : 'ready'; } },
    },
    motors: { list: motors, get: motorOf, /** Without its bar, for so long. */ run(id, mid, seconds = VOLT.run) { const m = motorOf(id, mid); if (!m || !on()) return false; m.t = Math.max(m.t, seconds); return true; }, clear() { for (const m of motors) { m.t = m.k = 0; m.state = 'shut'; pose(m); } } },
    /** What robots keep out of: [{kind: 'live' | 'bar', id, rect: [x0, z0, x1, z1] | line: [[x, z], ...], t (seconds until it comes, 0: it is there), by}] on the platform; the same array until the next tick. */ danger(id) { let l = lists.get(id); if (!l) lists.set(id, (l = dangers(id))); return l; },
    station, earthswitch, crust, rainfall,
  };
  const reset = () => { earthswitch.thrown = false; api.pans.clear(); api.bars.clear(); api.pipes.clear(); api.motors.clear(); station.clear(); crust.v = rainfall.v = 0; lists.clear(); staff(on()); };
  C.onTick((dt) => {
    if (!on() || dt <= 0) return; lists.clear(); for (const b of bars) barTick(b, dt); for (const p of pans) panTick(p, dt); for (let i = runs.length - 1; i >= 0; i--) if (!runs[i].step(dt)) runs.splice(i, 1); for (const w of pipes) pipeTick(w, dt); for (const m of motors) motorTick(m, dt); robots(dt);
    for (let i = pillars.length - 1; i >= 0; i--) { const q = pillars[i]; if ((q.t -= dt) <= 0) fall(q); else if (!q.collider.enabled && nobody(C.get(q.platform), q.x, q.z, 0.95)) q.collider.enabled = true; } if (station.charge !== station.to) { const s = station.rate * dt; station.charge += Math.max(-s, Math.min(s, station.to - station.charge)); }
  });
  ctx.events.on('convoy:train', reset); reset();

  // ── something to look at
  let show = () => {}; if (!ctx.headless) {
    const mat = (name, color, roughness, emissive = 0) => new MeshStandardMaterial({ name, color, roughness, emissive, emissiveIntensity: emissive ? 1.6 : 0 }), M = { dry: mat('M_pan_dry', 0xb8a890, 1), wet: mat('M_pan_wet', 0x33434c, 0.06), soon: mat('M_pan_soon', 0x3a5a8a, 0.2, 0x10204a), live: mat('M_pan_live', 0x1a3a9a, 0.2, 0x2a5cff), lit: mat('M_plate', 0xffa020, 0.4, 0xffa020), out: mat('M_plate_out', 0x3a3026, 0.8) }, disc = new CircleGeometry(0.3, 24), square = new BoxGeometry(0.52, 0.52, 0.04);
    const panes = pans.map((p) => { const [x0, z0, x1, z1] = p.def.box, m = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), M.dry); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, p.def.y + 0.012, (z0 + z1) / 2); m.receiveShadow = true; m.name = `pan_${p.id}`; p.P.object3D.add(m); return [p, m]; }), plates = [...bars.flatMap((b) => b.panels.map((t) => [t, () => api.bars.lit(b, t.panel), disc])), ...pipes.flatMap((w) => w.panels.map((t) => [t, () => api.pipes.lit(w), square]))].map(([t, lit, g]) => { const m = new Mesh(g, M.lit); m.rotation.y = Math.PI; t.root.add(m); return [m, lit]; });
    show = () => { if (!on()) return; for (const [p, m] of panes) m.material = p.state === 'live' ? M.live : api.danger(p.platform).some((d) => d.kind === 'live' && d.id === p.id) ? M.soon : p.state === 'dry' || p.state === 'flooding' ? M.dry : M.wet; for (const [m, lit] of plates) m.material = lit() ? M.lit : M.out; };
  }
  return { api, reset, update() { show(); } };
}
