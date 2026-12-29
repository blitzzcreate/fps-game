// What part seven sets off by itself: cells, gusts, ballast, blisters, the settling valve, the skiff, whoever goes over the side, riggers and adjusters, the Underwriter, and the air that is always on its way past the ship.
// Everything here only listens and takes payloads as they come: missing fields are looked up or done without. Contract: docs/ARCHITECTURE.md section 19; stand-ins in src/stubs (air.js, underwriter.js).
// Who draws what: the hazards lay the marks on the deck, the ship art moves cloth, blocks and guns, the boss his own body and lamps; the rest is here. Owners may spawn the same thing at the same place: it is drawn once.
import { Vector3 } from 'three';
import { HOT, K, T, burst, glow, sparks } from './effects.js';
import { AMBER, plates } from './town.js';
import { lumps } from './pit.js';
import { ENAMEL, WAX, WAX_LIGHT } from './wax.js';
import { breeze, drawAir } from './air.js';
import { clamp } from '../core/math.js';
import { hullAt, SHIP } from '../world/layout.js';
import { asPlatform, rnd, rr } from './util.js';

const TRAIN = 7, UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), AFT = new Vector3(0, 0, 1), _p = new Vector3(), _q = new Vector3(), _d = new Vector3(), _w = new Vector3(), _l = new Vector3();
/** The working lamps along the walks are baked into the ship and light no sprite: in the keel this stands for them, or gas in there would be blue. */ const LAMPS = [0.075, 0.052, 0.028];
/** What of him is not armour. */ const SOFT = /seal|core|link|lantern|kettle|door/i;

export function loftReactions(ctx, fx, on) {
  let gen = 0, last = 0; const seven = () => ctx.convoy.train === TRAIN, art = () => ctx.convoyArt, near = (p, d) => ctx.camera.position.distanceToSquared(p) < d * d, sect = (id) => asPlatform(ctx, id), vec = (p) => (p?.isVector3 ? p : null);
  const later = (t, f) => { const g = gen; fx.later(t, () => { if (g === gen) f(); }); };
  const once = (name, o, d = 2, wait = 0.02) => { if (!vec(o.pos)) return; o.pos = o.pos.clone(); later(wait, () => { if (!fx.recent(name, o.pos, d)) fx.spawn(name, o); }); };
  const running = (name, p, d) => { for (const e of fx.list) if (e.on && e.name === name && e.pos.distanceToSquared(p) < d * d) return e; return null; };
  /** A loop that its owner may have started already. */
  const run = (name, o, d = 1.5, then = null) => { o.pos = o.pos.clone(); later(0.02, () => { if (running(name, o.pos, d)) return; const h = fx.spawn(name, o); then?.(h); }); };
  const toCam = (p, out) => out.subVectors(ctx.camera.position, p).normalize(), outward = (p, out) => { out.set(p.x, p.y - SHIP.axis, 0); return out.lengthSq() > 1 ? out.normalize() : out.copy(DOWN); };
  /** Only on the ship: none of these events means anything on an older stage. */
  const up = (n, f) => on(n, (e) => { if (seven()) f(e ?? {}); });

  // ── cells
  const cellOf = (e) => art()?.cells?.get?.(e.platform, e.cell) ?? null, defOf = (e, c) => c?.def ?? sect(e.platform)?.def?.cells?.find((x) => x.id === e.cell) ?? null;
  const valveOf = (e, P, d) => vec(e.pos)?.clone() ?? (P && d?.valve && P.markers?.has?.(d.valve) ? P.markerWorld(d.valve) : null);
  /** The lane from the valve to its end, in the world: {dir, length, width, open}, or null. */
  const laneOf = (P, lane, from) => { if (!P || !lane?.rect || !lane.dir) return null; const l = P.toLocal(from, _l), [x0, z0, x1, z1] = lane.rect, [dx, dy, dz] = lane.dir, length = dy > 0.5 ? lane.y1 - l.y : Math.abs(dx) > 0.5 ? (dx > 0 ? x1 - l.x : l.x - x0) : dz > 0 ? z1 - l.z : l.z - z0; return { dir: P.dirToWorld(new Vector3(dx, dy, dz)), length: Math.max(3, length) + (lane.open ? 7 : 0), width: dy > 0.5 ? Math.min(x1 - x0, z1 - z0) : Math.abs(dx) > 0.5 ? z1 - z0 : x1 - x0, open: !!lane.open }; };
  /** Middle and size of a cell that one can see. */
  const boxOf = (P, d) => { const b = d?.box; return P && b ? { pos: P.toWorld(new Vector3((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2)), width: b[3] - b[0], height: b[4] - b[1], length: b[5] - b[2], platform: P } : null; };
  const pinged = new Map(), jets = new Map(), fills = new Map(), key = (e) => `${e.platform}/${e.cell}`;
  up('cell:ping', (e) => { const p = vec(e.pos); if (!p) return; pinged.set(key(e), p.clone()); const c = cellOf(e); if (c?.locked) { fx.env(p, sect(e.platform)); sparks(fx, K.metal, 9, p, toCam(p, _d), 1, 2, 8); glow(fx, T.rays, p, 0.5, 9, 0.06, HOT); return; } /* it does not answer */ once('panel_ping', { pos: p, normal: toCam(p, _d).clone(), platform: sect(e.platform) }, 1); });
  up('cell:warn', (e) => {
    const P = sect(e.platform), c = cellOf(e), d = defOf(e, c); if (!P) return; let torn = pinged.get(key(e)); pinged.delete(key(e)); if (!torn && d?.panels?.[0] && P.markers?.has?.(d.panels[0])) torn = P.markerWorld(d.panels[0]); if (torn && near(torn, 70)) once('panel_tear', { pos: torn, normal: toCam(torn, _d).clone(), platform: P }, 1, 0.05);
    const v = valveOf({}, P, d), L = v && laneOf(P, e.lane ?? c?.lane ?? d?.lane, v); if (v && near(v, 90)) run('gas_whistle', { pos: v, dir: L?.dir ?? AFT, platform: P, seconds: e.time ?? 0.35, scale: e.kind === 'riser' ? 1.4 : 1 }, 1);
  });
  up('cell:jet', (e) => {
    const P = sect(e.platform), k = key(e), c = cellOf(e), d = defOf(e, c); if (!P) return; if (e.on === false) { const j = jets.get(k); jets.delete(k); j?.h?.stop(); if (j && near(j.pos, 60) && !j.riser) fx.spawn('gas_haze', { pos: j.pos, to: _w.copy(j.pos).addScaledVector(j.dir, j.length * 0.7), platform: null }); return; }
    const v = valveOf(e, P, d); if (!v || !near(v, 170)) return; const L = laneOf(P, c?.lane ?? d?.lane, v), dir = vec(e.dir)?.clone() ?? L?.dir ?? AFT.clone(), riser = e.kind === 'riser' || dir.y > 0.7, o = { pos: v, dir, platform: P, length: L?.length ?? 14, width: (L?.width ?? 4) * 0.86, seconds: e.time ?? (riser ? 4 : 1.8) }, j = { h: null, pos: v, dir, length: o.length, riser }; jets.set(k, j); run(riser ? 'riser_jet' : 'gas_jet', o, 1.2, (h) => { if (jets.get(k) === j) j.h = h; else h.stop(); });
    const b = boxOf(P, d); if (b && near(b.pos, 50)) once('cell_sag', b, 2, 0.12);
  });
  up('cell:slack', (e) => { const P = sect(e.platform), v = valveOf({}, P, defOf(e, cellOf(e))); if (!v || !near(v, 50)) return; fx.env(v, P); burst(fx, T.gasSpit, 5, v, UP, 1, 0.8, 3, 1.3); burst(fx, T.seam, 2, v, DOWN, 0.7, 0.4, 1.2); });
  up('cell:fill', (e) => { const P = sect(e.platform), b = boxOf(P, defOf(e, cellOf(e))), v = b?.pos ?? valveOf({}, P, defOf(e, cellOf(e))); if (!v || !near(v, 45)) return; run('cell_fill', { ...(b ?? { width: 1, height: 1, length: 1, platform: P }), pos: v, seconds: e.time ?? 2.5 }, 1.5, (h) => fills.set(key(e), h)); });
  up('cell:full', (e) => { fills.get(key(e))?.stop(); fills.delete(key(e)); const P = sect(e.platform), b = boxOf(P, defOf(e, cellOf(e))), v = b?.pos ?? valveOf({}, P, defOf(e, cellOf(e))); if (!v || !near(v, 45)) return; fx.env(v, P); burst(fx, T.seam, 6, v, UP, 1.3, 1, 3, 1.4, b ? Math.min(3, b.width / 3) : 0.4); });

  // ── wind
  const gusts = new Map(); const gustDef = (e) => art()?.gusts?.get?.(e.platform, e.gust)?.def ?? sect(e.platform)?.def?.gusts?.find((x) => x.id === e.gust) ?? null;
  const gustOf = (e, rate, seconds) => { const P = sect(e.platform), d = gustDef(e), r = e.rect ?? d?.rect; if (!P || !r) return null; const dir = vec(e.dir)?.clone() ?? P.dirToWorld(new Vector3(d?.dir?.[0] ?? 0, 0, d?.dir?.[1] ?? 1)), x = Math.abs(dir.x) > Math.abs(dir.z), y0 = d?.y0 ?? 0.4; return { pos: P.toWorld(new Vector3((r[0] + r[2]) / 2, y0, (r[1] + r[3]) / 2)), dir, platform: P, length: x ? r[2] - r[0] : r[3] - r[1], width: x ? r[3] - r[1] : r[2] - r[0], height: Math.min(4.5, (d?.y1 ?? y0 + 3.4) - y0), rate, seconds }; };
  const blow = (e, rate, seconds) => { const o = gustOf(e, rate, seconds), k = `${e.platform}/${e.gust}`; gusts.get(k)?.stop(); gusts.delete(k); if (o && near(o.pos, 75)) gusts.set(k, fx.spawn('gust_streak', o)); return o; };
  up('gust:warn', (e) => { const o = blow(e, 0.4, e.time ?? 1.4); if (!o) return; for (const m of o.platform.markersOf?.('streamer') ?? []) { o.platform.toWorld(m.pos, _p); const a = Math.abs(o.dir.x) > 0.5 ? Math.abs(_p.z - o.pos.z) : Math.abs(_p.x - o.pos.x); if (a < o.width / 2 + 2 && near(_p, 40)) once('streamer_dust', { pos: _p, dir: o.dir, platform: o.platform }, 0.5, 0.15); } });
  up('gust:blow', (e) => { if (e.on === false) { const k = `${e.platform}/${e.gust}`; gusts.get(k)?.stop(); gusts.delete(k); return; } blow(e, 1, e.time ?? 1.8); });

  // ── ballast
  /** Blocks on their way down: a thread of salt that the wind takes. */ const falls = [];
  up('ballast:warn', (e) => { const p = vec(e.pos)?.clone(); if (!p || !near(p, 90)) return; const n = Math.ceil((e.time ?? 1.5) / 0.22); for (let i = 0; i < n; i++) later(i * 0.22, () => { fx.env(p, null); if (i % 2 === 0) { glow(fx, T.glow, _w.copy(p).setY(p.y - 0.9), 2.4, 1.3, 0.16, WAX); fx.light(_w, { color: WAX_LIGHT, peak: 26, radius: 10, life: 0.2 }); } burst(fx, T.saltHaze, 2, p, DOWN, 0.5, 1, 3, 0.8, 0.8); if (i % 3 === 0) lumps(fx, 1, p, DOWN, 0.4, 0.5, 2, 1, 2.4, null); }); });
  up('ballast:fall', (e) => { const p = vec(e.pos) ?? vec(e.block?.pos); if (!p) return; if (near(p, 130)) once('ballast_drop', { pos: p }, 2.5); if (e.block?.pos && falls.length < 8) falls.push({ block: e.block, t: 0, trail: fx.trails.open(p, { life: 1.5, step: 1.4, w0: 0.5, w1: 1.7, color: [0.86, 0.84, 0.81], alpha: 0.5, wind: 0.7, rise: 0, sun: 1 }) }); });
  up('ballast:hit', (e) => { if (vec(e.pos)) once('ballast_hit', { pos: e.pos, platform: e.what === 'skiff' ? sect('skiff') : asPlatform(ctx, e.platform) }, 2, 0); });
  up('ballast:land', (e) => { if (vec(e.pos)) once('ballast_land', { pos: e.pos }, 8, 0); });
  const drop = (i) => { fx.trails.close(falls[i].trail); falls.splice(i, 1); };

  // ── blisters
  up('blister:state', (e) => { const p = vec(e.pos)?.clone(); if (!p || !near(p, 90)) return; const n = outward(p, new Vector3()); _q.copy(p).addScaledVector(n, 1); fx.env(_q, sect(e.platform)); if (e.state === 'open') { glow(fx, T.glow, _q, 2.6, 1.8, 0.35, WAX); glow(fx, T.rays, _q, 1.3, 8, 0.16, WAX); fx.light(_q, { color: WAX_LIGHT, peak: 70, radius: 15, life: 0.7 }); sparks(fx, K.guide, 8, _q, n, 1, 1, 5); } else if (e.state === 'shut') { sparks(fx, K.flange, 7, _q, n, 1, 1, 5); burst(fx, T.seam, 2, _q, n, 0.8, 0.5, 1.5); } else if (e.state === 'firing') glow(fx, T.rays, _q, 1.6, 9, 0.12, WAX); });
  up('blister:fire', (e) => { const p = vec(e.pos); if (p) once('muzzle_blister', { pos: p, dir: vec(e.dir)?.clone() ?? toCam(p, _d).clone(), platform: sect(e.platform) }, 0.8, 0); });
  up('blister:dead', (e) => { const p = vec(e.pos); if (p) once('blister_burst', { pos: p, normal: outward(p, _d).clone(), platform: sect(e.platform) }, 2); });

  // ── the valve
  let settle = null; up('settle:pull', (e) => { const p = vec(e.pos)?.clone() ?? sect('bow')?.markerWorld?.('settle'); if (!p) return; const P = sect('bow'); once('panel_tear', { pos: p.clone().setY(p.y + 1.2), normal: UP, platform: P }, 1); run('settle_gas', { pos: p.clone().setY(p.y + 1.6), dir: UP, platform: P, seconds: (e.seconds ?? 4) + 9 }, 4, (h) => { settle = h; }); });

  // ── the skiff
  const deck = () => { const P = sect('skiff'); return P?.enabled ? P : null; }, wash = (scale, seconds) => { const P = deck(); if (P && near(P.position, 45)) run('skiff_wash', { pos: P.position, platform: P, scale, seconds }, 2); };
  up('skiff:dock', (e) => { wash(1, 2.2); const P = deck(); if (!P || !near(P.position, 45)) return; const side = ctx.convoy.skiff?.stations?.get?.(e.station)?.side === 'r' ? 1 : -1; for (const z of [-1.2, 1.2]) once('hull_spark', { pos: P.toWorld(new Vector3(side * 2, 0, z)), dir: UP, platform: P }, 0.4); });
  up('skiff:leave', () => wash(0.8, 1.4)); up('skiff:go', () => wash(0.7, 0.9)); up('skiff:hold', () => wash(0.7, 1.1)); up('skiff:end', () => wash(0.6, 0.8));

  // ── over the side
  let falling = null; const belly = (p) => { const R = hullAt(p.z), x = Math.abs(p.x); return x < R - 1 && p.y < SHIP.axis ? SHIP.axis - Math.sqrt(R * R - x * x) : null; };
  /** Whoever goes down inside the hull goes out through the cover. */
  const through = (p, wait) => { const y = belly(p); if (y !== null && y < p.y + 3 && breeze(p) < 0.6) once('canvas_tear', { pos: _w.set(p.x, Math.min(p.y, y), p.z), dir: DOWN }, 2, wait); };
  const land = () => { falling?.stop(); falling = null; };
  up('player:overboard', (e) => { land(); blown.on = false; falling = fx.spawn('overboard_wind', { pos: vec(e.pos) ?? ctx.camera.position, life: 2.5 }); if (vec(e.pos)) through(e.pos, 0.04); });
  up('player:caught', (e) => { land(); const p = vec(e.pos)?.clone(); if (!p) return; const P = deck(); fx.env(p, P); burst(fx, T.seam, 9, p, UP, 0.95, 1.5, 4, 1.2, 0.2); fx.spawn('hull_spark', { pos: p, dir: UP, platform: P, scale: 1.2 }); fx.spawn('speed_lines', { life: 0.2, scale: 0.5 }); });
  up('player:aboard', (e) => { land(); const p = vec(e.pos); if (p) { fx.env(p, sect(e.platform)); burst(fx, T.seam, 4, p, UP, 0.95, 0.6, 1.8, 0.9, 0.2); } });
  /** What blows at the player now: threads round the view, see drawAir. */
  const blown = { on: false, dir: new Vector3(0, 0, 1), speed: 6, kind: 'gust' };
  up('player:blown', (e) => { blown.on = e.on !== false && !!e.kind; if (!blown.on) return; blown.kind = e.kind; blown.speed = e.speed ?? 8; if (e.kind === 'riser') blown.dir.copy(UP); else if (vec(e.dir) && e.dir.lengthSq() > 0.01) blown.dir.copy(e.dir).normalize(); });

  // ── riggers, adjusters, and everybody who goes over
  up('enemy:line', (e) => { const p = vec(e.pos)?.clone(), P = e.enemy?.platform ?? null; if (!p || !near(p, 60)) return; const to = vec(e.to); if (e.stage === 'cut') once('line_cut', { pos: p, dir: to ? _d.subVectors(to, p).normalize().clone() : UP, platform: P }, 1); else if (e.stage === 'swing') { if (e.enemy?.root?.parent) run('rigger_swing', { pos: p, node: e.enemy.root, seconds: 0.6 }, 1); else if (to) run('rigger_swing', { pos: p, to, seconds: 0.6 }, 1); } else { fx.env(p, P); sparks(fx, K.guide, 6, p, UP, 1.6, 1, 5); glow(fx, T.rays, p, 0.4, 8, 0.07, HOT); } });
  up('enemy:block', (e) => { const p = vec(e.pos)?.clone(), P = e.enemy?.platform ?? null; if (!p || !near(p, 60)) return; if (e.stage === 'break') once('block_burst', { pos: p, normal: toCam(p, _d).clone(), platform: P }, 1.2); else { fx.env(p, P); burst(fx, T.saltHaze, e.stage === 'throw' ? 4 : 3, p, e.stage === 'throw' ? UP : DOWN, 0.9, 0.8, 2.6, 0.7, 0.3); burst(fx, T.rockGrit, 2, p, DOWN, 0.5, 0.5, 2, 0.35, 0.3); } });
  up('enemy:overboard', (e) => { const p = vec(e.pos)?.clone(); if (!p || !near(p, 70)) return; p.y += 0.8; fx.env(p, null); fx.E.floor = -1e4; sparks(fx, K.flange, 14, p, UP, 1.6, 2, 9, 1.1); burst(fx, T.scrap, 5, p, UP, 1.3, 1, 4); burst(fx, T.oil, 3, p, DOWN, 0.8, 1, 4, 1.4); plates(fx, 1, p, UP, 1, 4, 0.15, 0.3, null, ENAMEL); through(p, 0.3); });
  up('enemy:telegraph', (e) => { const type = e.enemy?.type; if (type !== 'rigger' && type !== 'adjuster') return; const r = e.enemy.root; if (!r) return; r.updateWorldMatrix(true, false); _p.setFromMatrixPosition(r.matrixWorld); _p.y += type === 'rigger' ? 1.3 : 1.7; if (!near(_p, 45)) return; fx.env(_p, e.enemy.platform); if (e.kind === 'swing') { sparks(fx, K.guide, 9, _p, UP, 1.4, 1, 6); burst(fx, T.smokeThin, 2, _p, UP, 0.7, 0.4, 1.4, 1.6); } else if (type === 'adjuster') { burst(fx, T.saltHaze, 3, _p, DOWN, 0.8, 0.6, 2, 0.6, 0.4); burst(fx, T.rockGrit, 3, _p, DOWN, 0.6, 0.5, 2, 0.4, 0.4); } });
  up('enemy:death', (e) => { const p = vec(e.pos)?.clone(); if (!p || e.info?.weapon === 'overboard') return; const P = asPlatform(ctx, e.platform); p.y += 1; if (e.type === 'rigger') { fx.env(p, P); sparks(fx, K.guide, 12, p, UP, 1.4, 2, 8); fx.columns.whip(p, UP, 1.8, P); } else if (e.type === 'adjuster') { fx.env(p, P); plates(fx, 5, p, UP, 3, 8, 0.3, 0.75, P, ENAMEL); burst(fx, T.saltHaze, 6, p, UP, 1, 1, 3.4, 1.4, 0.3); fx.light(p, { color: [1, 0.62, 0.3], peak: 150, radius: 14, life: 0.3 }); } });

  // ── the thrown block. It says so twice, as a stick does (projectile and explosion): one burst.
  const landed = { p: new Vector3(), t: -9 }; up('projectile:hit', (e) => { const p = vec(e.point); if (!p || e.p?.kind !== 'saltblock') return; landed.p.copy(p); landed.t = fx.uniforms.uTime.value; once('block_burst', { pos: p, normal: UP, platform: e.hit?.platform ?? null, scale: 1.3 }, 1.2, 0); });
  const blast = (e) => { if (!seven()) return false; const s = `${e.kind ?? ''} ${typeof e.source === 'string' ? e.source : ''} ${e.weapon ?? ''}`; if (!/saltblock|heave/.test(s) && !(vec(e.pos) && fx.uniforms.uTime.value - landed.t < 0.05 && landed.p.distanceToSquared(e.pos) < 0.3)) return false; if (vec(e.pos)) once('block_burst', { pos: e.pos, normal: UP, platform: asPlatform(ctx, e.platform), scale: 1.3 }, 1.2, 0); return true; };

  // ── the Underwriter. His module moves him and throws what he throws; this adds what a blow, a break and the end look like.
  const boss = () => ctx.underwriter, bow = () => sect('bow'), rig = (names, out) => { const r = boss()?.rig; for (const n of names) { const v = r?.at?.(n, out); if (vec(v) && isFinite(v.x) && !(bow() && v.distanceToSquared(bow().position) < 1e-4) /* his way of saying that he has no such thing */) return v === out ? out : out.copy(v); } return null; }, spot = (name, out) => { const P = bow(); return P?.markers?.has?.(name) ? P.markerWorld(name, out) : null; };
  const lantern = (out) => { const c = vec(boss()?.center); return rig(['lantern', 'head', 'eyes'], out) ?? (c ? out.copy(c) : null) ?? spot('underwriter_eye', out) ?? spot('beam_pivot', out); }, seal = (out) => rig(['seal', 'core'], out) ?? lantern(out);
  let bleed = 0, death = null; const openings = new Map(), shut = (n) => { const o = openings.get(n); o?.h?.stop(); openings.delete(n); }, shutAll = () => { for (const n of [...openings.keys()]) shut(n); for (const q of fx.list) if (q.on && q.name === 'lantern_open') q.finish(); };
  const shiver = (n) => { for (let i = 0; i < n; i++) later(i * 0.08, () => { const p = spot(i % 3 ? (i % 2 ? 'pan_l' : 'pan_r') : 'beam_pivot', _p); if (!p) return; p.x += rr(-3, 3); p.y += rr(-1, 2); fx.env(p, bow()); burst(fx, T.seam, 3, p, DOWN, 0.6, 0.4, 2, 1.8, 0.8); if (i % 2) sparks(fx, K.flange, 7, p, DOWN, 1, 1, 6, 1.2); }); };
  on('underwriter:start', () => { shutAll(); death = null; if (seven()) shiver(16); });
  on('underwriter:phase', (e) => { shutAll(); if (seven() && (e?.phase ?? 1) > 1) shiver(20); });
  up('underwriter:open', (e) => { const n = e.name; if (!n) return; shut(n); if (e.on === false) return; const p = vec(e.pos)?.clone() ?? rig([n], new Vector3()) ?? seal(new Vector3()); if (!p) return; const o = { p, left: e.time ?? 3, wait: 0, h: null, big: /seal|lantern|core|head/i.test(n) }; openings.set(n, o); if (o.big) { const g = gen; later(0.02, () => { if (g !== gen || openings.get(n) !== o || running('lantern_open', p, 5)) return; o.h = fx.spawn('lantern_open', { pos: p, dir: _d.set(0, -0.3, 1).normalize(), radius: 1, life: o.left }); }); } });
  up('underwriter:lock', (e) => { const p = vec(e.pos); if (!p || !near(p, 60)) return; fx.env(p, bow()); sparks(fx, K.flange, e.on === false ? 6 : 14, p, toCam(p, _d), 1.2, 1.5, 6); glow(fx, T.rays, p, e.on === false ? 0.5 : 0.8, 9, 0.09, e.on === false ? AMBER : WAX); });
  up('underwriter:tip', (e) => { const p = vec(e.pos)?.clone() ?? spot(/^l/i.test(e.side ?? '') || e.side < 0 ? 'pan_l' : 'pan_r', new Vector3()); if (!p) return; const P = bow(); if (P) p.y = Math.min(p.y, P.position.y + 0.4 + 0.1); once('pan_slam', { pos: p, platform: P, radius: 2 }, 3); });
  up('underwriter:hurt', (e) => { const p = vec(e.point); if (!p || (bleed -= e.amount ?? 10) > 0) return; bleed = 40; const n = toCam(p, _d); fx.env(p, null); if (SOFT.test(e.zone ?? '')) { sparks(fx, K.flange, 14, p, n, 1.2, 3, 11, 1.2); sparks(fx, K.wax, 12, p, n, 1.2, 2, 8, 1.1); glow(fx, T.waxBurst, p, 0.8, 7, 0.09, WAX); burst(fx, T.waxDrop, 3, p, n, 0.8, 2, 5, 1.2); fx.light(p, { color: WAX_LIGHT, peak: 16, radius: 7, life: 0.1 }); } else { sparks(fx, K.armor, 9, p, n, 1.2, 3, 10, 1.1); burst(fx, T.chips, 2, p, n, 0.7, 2, 5, 0.9); } });
  up('underwriter:part', (e) => { const n = e.name ?? ''; shut(n); const p = (vec(e.pos) ?? rig([n], new Vector3()) ?? spot(n, new Vector3()))?.clone(); if (!p) return; const P = bow(); if (/door/.test(n)) return once('door_burst', { pos: p, normal: outward(p, _d).clone(), platform: P }, 3); if (/lamp/.test(n)) return once('lamp_wax_die', { pos: p, platform: P }, 1); once('link_burst', { pos: p, platform: P, scale: /pan/.test(n) ? 1.6 : 1 }, 2); });
  up('underwriter:stagger', (e) => { if (!e.on) return; shiver(8); const p = seal(new Vector3()); if (p) for (let i = 0; i < 7; i++) later(i * rr(0.1, 0.2), () => { fx.env(p, bow()); _q.copy(p); _q.x += rr(-1, 1); _q.y += rr(-0.6, 0.6); sparks(fx, K.wax, 12, _q, DOWN, 1.4, 1, 6, 1.2); sparks(fx, K.flange, 7, _q, UP, 1.6, 2, 8, 1.1); glow(fx, T.rays, _q, 0.9, 9, 0.07, i % 2 ? HOT : WAX); }); });
  up('underwriter:attack', (e) => {
    if (e.stage !== 'start' && e.stage !== 'hit') return; const p = vec(e.pos), P = e.platform ? sect(e.platform) : bow(); switch (e.name) {
      case 'stamp': if (p && !e.ring && !e.gap) /* with these `pos` is the one place that is safe */ once('wax_stamp', { pos: p, platform: P, radius: e.radius ?? 1.9, time: e.time ?? 3 }, 1.5, 0.05); break; case 'block': if (p) once('pan_slam', { pos: p, platform: P, radius: e.radius ?? 1.4, scale: 0.7 }, 2, 0.05); break;
      case 'sweep': case 'beam': { const a = vec(e.from), b = vec(e.to); if (a && b && e.run > 0) { for (let i = 0; i < 9; i++) later((e.run * i) / 8, () => { _q.lerpVectors(a, b, i / 8); _q.y += rr(0.3, 1.6); _d.subVectors(b, a).normalize(); fx.env(_q, P); burst(fx, T.gasSpit, 4, _q, _d, 0.6, 3, 9, 1.8, 0.9); burst(fx, T.seam, 2, _q, _d, 0.6, 2, 6, 1.4, 0.9); }); } /* a pan runs down it */ else if (a && b) { const o = { pos: a.clone().lerp(b, 0.5), dir: b.clone().sub(a).normalize(), length: a.distanceTo(b), seconds: e.time ?? 1.2 }; run('beam_wake', o, 3); } else { const q = p ?? rig(['pan_l', 'beam_l', 'beam'], _q); if (q && near(q, 60)) { fx.env(q, P); burst(fx, T.gasSpit, 6, q, UP, 1.5, 2, 6, 1.8, 0.8); } } break; }
      case 'fan': { const q = seal(_q) ?? p; if (q) once('muzzle_blister', { pos: q, dir: vec(e.dir)?.clone() ?? toCam(q, _d).clone(), scale: 1.5, platform: P }, 4, 0.05); break; } /* `pos` is where it goes, or the gap in it */ case 'doors': if (p && near(p, 110)) { fx.env(p, P); burst(fx, T.saltHaze, 8, p, DOWN, 0.7, 1, 5, 1.8, 1); glow(fx, T.glow, p, 3, 1.4, 0.3, WAX); } break;
      case 'crew': case 'vents': { const q = p ?? lantern(_q); if (q) { fx.env(q, P); glow(fx, T.glow, q, 2, 1.4, 0.3, WAX); sparks(fx, K.wax, 6, q, UP, 2, 1, 5); fx.light(q, { color: WAX_LIGHT, peak: 40, radius: 14, life: 0.4 }); } break; } default: } });
  up('underwriter:dying', (e) => { shutAll(); death = { t: 0, lamp: 0, next: 0, /** Lamps put out so far, by us and by all: if he does it himself, the end is his. */ mine: 0, was: fx.tally.lamp_wax_die ?? 0, at: vec(e.pos)?.clone() ?? lantern(new Vector3()) }; shiver(18); });
  up('underwriter:dead', (e) => { death = null; shutAll(); const p = vec(e.pos)?.clone() ?? lantern(new Vector3()); if (!p) return; fx.env(p, bow()); burst(fx, T.gasHang, 7, p, UP, 1.2, 0.4, 1.4, 1.4, 2); burst(fx, T.seam, 6, p, DOWN, 0.9, 0.3, 1.2, 1.6, 2); });
  /** Ten seconds: a lamp of the ring a second, wax that runs more and more slowly, then one drop; every cell on the deck lets out a hand's breadth. */
  function dying(dt) {
    const D = death, t = (D.t += dt); if (t > 11 || !D.at) { death = null; return; } const c = lantern(_q) ?? D.at, P = bow(); D.at.copy(c);
    const own = (fx.tally.lamp_wax_die ?? 0) - D.was > D.mine; if (t > D.lamp + 1 && D.lamp < 8 && !own) { D.lamp++; const a = D.lamp * 0.785, p = rig([`lamp_${D.lamp}`], new Vector3()) ?? new Vector3(D.at.x + Math.sin(a) * 1.3, D.at.y, D.at.z + Math.cos(a) * 1.3); D.mine++; fx.spawn('lamp_wax_die', { pos: p, platform: P }); }
    if (t > D.next && t < 7) { D.next = t + 0.18 + t * 0.09; const p = seal(_p) ?? D.at; fx.env(p, P); sparks(fx, K.wax, 9 - t, p, DOWN, 1, 0.5, 4); if (rnd() < 0.6) sparks(fx, K.flange, 5, _w.copy(D.at).setY(D.at.y + rr(0, 2)), DOWN, 1.2, 1, 6); }
    if (t > 8.6 && !D.drop && !own) { D.drop = true; const p = seal(new Vector3()); if (p) fx.spawn('wax_drip', { pos: p.clone(), platform: P, scale: 1.8 }); for (const d of P?.def?.cells ?? []) { const b = d.kind !== 'flank' && boxOf(P, d); if (b) { fx.spawn('cell_sag', { ...b, scale: 0.8 }); const v = valveOf({}, P, d); if (v) fx.spawn('gas_haze', { pos: v, dir: UP, length: 1.5, scale: 0.8 }); } } }
  }

  // ── always: cloud outside, dust in the keel
  let wisps = null, motes = null; const hush = () => { wisps?.stop(); motes?.stop(); wisps = motes = null; };
  function ambient() { const c = ctx.camera.position, b = c.y > 300 ? breeze(c) : -1; if (b > 0.6) { motes?.stop(); motes = null; if (!wisps?.alive) wisps = fx.spawn('cloud_wisp', { pos: c }); } else if (b >= 0) { wisps?.stop(); wisps = null; if (!motes?.alive) motes = fx.spawn('dust_motes', { pos: c, rate: 0.5 }); } else hush(); }
  /** Light and wind at the camera. The environment says what the light is (uGround and skyLight speak of the place the camera is in); this only keeps gas and streaks from drowning where there is next to none. */
  function light(U) { if (!seven()) { fx.airLum = 0.3; fx.gasGain = 1; return; } const m = U.uAmbM.value, s = U.uSunCol.value, c = ctx.camera.position, k = c.y > 300 ? clamp(1.1 - breeze(c) * 2, 0, 1) : 0; if (k > 0) { m.x += LAMPS[0] * k; m.y += LAMPS[1] * k; m.z += LAMPS[2] * k; } const sky = m.x * 0.21 + m.y * 0.72 + m.z * 0.07, sun = (s.x * 0.21 + s.y * 0.72 + s.z * 0.07) * (1 - k), l = sky + 0.25 * sun; fx.airLum = clamp(l * 1.1, 0.07, 0.6); fx.gasGain = clamp((0.42 * U.uHot.value) / Math.max(0.01, l), 1, 3); } // uHot: how far the eye is open
  const reset = () => { gen++; hush(); land(); shutAll(); blown.on = false; death = null; settle?.stop(); settle = null; for (let i = falls.length - 1; i >= 0; i--) drop(i); for (const j of jets.values()) j.h?.stop(); for (const h of gusts.values()) h.stop(); jets.clear(); gusts.clear(); fills.clear(); pinged.clear(); landed.t = -9; bleed = 0; };
  return {
    blast, light, blown, draw: (L) => drawAir(fx, L, blown), /** Another stage: nothing of the ship plays on it. */ leave: () => { reset(); if (last === TRAIN) { for (const q of fx.queue) q.fn = () => {}; for (const e of fx.list) if (e.on && !e.platform?.enabled) e.finish(); } last = ctx.convoy.train; },
    update(dt) {
      if (dt <= 0 || !seven()) return; if (fx.auto) ambient(); else hush(); if (blown.on && !ctx.player?.blown && 'blown' in (ctx.player ?? {})) blown.on = false; if (falling && !ctx.player?.overboard && falling.alive && 'overboard' in (ctx.player ?? {}) && ctx.player.overboard === null) land();
      for (let i = falls.length - 1; i >= 0; i--) { const f = falls[i]; f.t += dt; if (f.block.gone || f.t > 6 || !vec(f.block.pos)) drop(i); else fx.trails.move(f.trail, f.block.pos); }
      for (const [n, o] of openings) { if ((o.left -= dt) <= 0) { shut(n); continue; } if (o.big) continue; const q = rig([n], _q); if (q) o.p.copy(q); if ((o.wait -= dt) <= 0 && near(o.p, 70)) { o.wait = 0.8; fx.env(o.p, null); toCam(o.p, _d); _w.copy(o.p).addScaledVector(_d, 1); glow(fx, T.rays, _w, 1.1, 8, 0.16, WAX); glow(fx, T.glow, _w, 1.7, 1.2, 0.3, WAX); sparks(fx, K.wax, 4, _w, UP, 1.6, 1, 4); } }
      if (death) dying(dt);
    }, reset,
  };
}
