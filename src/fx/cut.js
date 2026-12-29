// What part eight sets off by itself: paddles, races and what they do to the pounds, barges, the capstan, whoever is in the water, leggers and divers, the Receiver. Mist and the glow of lamps are the environment's.
// Everything here only listens and takes payloads as they come: missing fields are looked up or done without. Contract: docs/ARCHITECTURE.md section 20; places: docs/handoff/canal.md; stand-ins in src/stubs (water.js, receiver.js).
// Who draws what: the hazards draw the water itself, its wet line, the leaves, the gear and the strip on the lane; the Receiver moves its own body and lays its own telegraphs; the rest is here. Owners may spawn the same thing at the same place: it is drawn once.
import { Vector3 } from 'three';
import { HOT, K, T, burst, glow, sparks } from './effects.js';
import { AMBER } from './town.js';
import { clamp } from '../core/math.js';
import { asPlatform, floorUnder, rnd, rr } from './util.js';
import { crown, drawWater, levelAt, levelOf, waterNear, wetLight } from './water.js';
import { STARBOARD, STAR_LIGHT, drawTags, shed } from './tag.js';

const TRAIN = 8, UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), _p = new Vector3(), _q = new Vector3(), _d = new Vector3(), _w = new Vector3(), _l = new Vector3();
/** Robots that stand in water rather than lie in it, and how big a hole they make. */ const BULK = { bulwark: 1.7, coupler: 1.7, bailiff: 1.6, registrar: 1.6, hewer: 1.9, adjuster: 1.7, diver: 1.6, skitter: 0.6, wasp: 0.5, legger: 0.8, sealer: 1.8 };
/** Nothing dry flies up from these. */ const WET = new Set(['stone', 'timber', 'mud', 'water', 'bed']);

export function cutReactions(ctx, fx, on) {
  let gen = 0, last = 0, time = 0; const eight = () => ctx.convoy.train === TRAIN, art = () => ctx.convoyArt, near = (p, d) => ctx.camera.position.distanceToSquared(p) < d * d, sect = (id) => asPlatform(ctx, id), vec = (p) => (p?.isVector3 ? p : null);
  const later = (t, f) => { const g = gen; fx.later(t, () => { if (g === gen) f(); }); };
  const once = (name, o, d = 2, wait = 0.02) => { if (!vec(o.pos)) return; o.pos = o.pos.clone(); later(wait, () => { if (!fx.recent(name, o.pos, d)) fx.spawn(name, o); }); };
  const running = (name, p, d) => { for (const e of fx.list) if (e.on && e.name === name && e.pos.distanceToSquared(p) < d * d) return e; return null; };
  /** A loop that its owner may have started already. */
  const run = (name, o, d = 1.5, then = null) => { o.pos = o.pos.clone(); later(0.02, () => { if (running(name, o.pos, d)) return; const h = fx.spawn(name, o); then?.(h); }); };
  const toCam = (p, out) => out.subVectors(ctx.camera.position, p).normalize(), feet = () => ctx.player?.body?.pos ?? null;
  /** Only on the Cut. */ const up = (n, f) => on(n, (e) => { if (eight()) f(e ?? {}); }); /** Wherever there is water: here, and in the holes and channels of the ice works (part nine). */ const deepWater = () => eight() || ctx.convoy.train === 9;
  const markerAt = (P, name, out = new Vector3()) => (P?.markers?.has?.(name) ? P.markerWorld(name, out) : null);

  // ── gates
  const gateOf = (e) => art()?.gates?.get?.(e.platform, e.gate) ?? null, defOf = (e, g) => g?.def ?? sect(e.platform)?.def?.gates?.find((x) => x.id === e.gate) ?? null, key = (e) => `${e.platform}/${e.gate}`;
  /** A lane in the world: {pos (where it starts, on its floor), dir, length, width, open, end}. */
  const laneOf = (P, l) => { if (!P || !l?.rect) return null; const [x0, z0, x1, z1] = l.rect, [dx, dz] = l.dir, x = Math.abs(dx) > 0.5, y = (l.y0 ?? 0.1) + 0.3, a = new Vector3(x ? (dx > 0 ? x0 : x1) : (x0 + x1) / 2, y, x ? (z0 + z1) / 2 : dz > 0 ? z0 : z1), length = x ? x1 - x0 : z1 - z0; return { pos: P.toWorld(a), dir: P.dirToWorld(new Vector3(dx, 0, dz)), length, width: x ? z1 - z0 : x1 - x0, open: !!l.open, platform: P }; };
  /** How the hazards let a race stand: a torrent as deep as its channel in a by-wash, a hump over the pound it falls into, hardly anything over the pound it comes out of. */
  const swell = (P, d, g) => { const w = P.def?.bywash?.find((q) => q.gate === d?.id); if (w && w.floor !== null && g?.top != null) return { swell: Math.max(0.4, g.top - w.floor + (d.lane.y1 > 5 ? 0.35 : 0)), height: 0.45 }; return { height: d?.to === 'weir' && !w?.floor ? 0.12 : 0.45 }; };
  const pinged = new Map(), races = new Map();
  up('paddle:ping', (e) => {
    const p = vec(e.pos)?.clone(); if (!p) return; pinged.set(key(e), p); const g = gateOf(e), P = sect(e.platform); if (g && (g.locked || g.dead?.has?.(e.panel) || g.state === 'spent')) { fx.env(p, P); sparks(fx, K.metal, 8, p, toCam(p, _d), 1, 2, 8); glow(fx, T.rays, p, 0.45, 9, 0.06, HOT); if (g.locked || g.dead?.has?.(e.panel)) { glow(fx, T.glow, p, 0.9, 0.8, 0.16, STARBOARD); sparks(fx, K.star, 4, p, toCam(p, _d), 1, 1, 4); } return; } /* it does not answer */
    once('paddle_ping', { pos: p, normal: toCam(p, _d).clone(), platform: P }, 1, 0);
  });
  up('gate:warn', (e) => {
    const P = sect(e.platform), d = defOf(e, gateOf(e)); if (!P) return; const at = pinged.get(key(e)) ?? markerAt(P, d?.panels?.[0]); pinged.delete(key(e)); if (at && near(at, 60)) run('paddle_rattle', { pos: at, platform: P, seconds: e.time ?? 0.35 }, 1); const v = markerAt(P, d?.valve), L = laneOf(P, e.lane ?? d?.lane); if (!v || !near(v, 80)) return;
    const n = Math.max(1, Math.round((e.time ?? 0.35) / 0.3)); for (let i = 0; i < n; i++) later(i * 0.3, () => fx.spawn('gate_spray', { pos: v, normal: L?.dir ?? UP, platform: P, scale: 0.45 + (0.4 * i) / n })); // it spits before it blows
  });
  up('gate:race', (e) => {
    const P = sect(e.platform), k = key(e), g = gateOf(e), d = defOf(e, g); if (!P) return; if (e.on === false) { const r = races.get(k); races.delete(k); for (const h of r?.hs ?? []) h.stop(); return; } const L = laneOf(P, g?.lane ?? d?.lane), v = vec(e.pos)?.clone() ?? markerAt(P, d?.valve) ?? L?.pos; if (!L || !near(_p.copy(L.pos).addScaledVector(L.dir, L.length / 2), 60 + L.length)) return;
    const seconds = e.time ?? d?.seconds ?? 2.2, r = { hs: [] }, keep = (h) => { if (races.get(k) === r) r.hs.push(h); else h.stop(); }; races.set(k, r); const S = swell(P, d, g); run('race_foam', { ...L, ...S, seconds, normal: undefined }, 3, keep); run('paddle_gush', { pos: v, dir: L.dir, platform: P, width: Math.min(3.4, L.width * 0.6), length: 4, seconds }, 2, keep);
    if (L.open) { const end = L.pos.clone().addScaledVector(L.dir, L.length); if (near(end, 70)) run('weir_fall', { pos: end.setY(end.y + (S.swell ? S.swell * 0.84 : 0.35)), dir: L.dir, platform: P, width: L.width, height: 7, seconds: seconds + 0.6 }, 3); }
  });

  // ── pounds
  /** Where a channel or a culvert leaves a pound at its -z end there is no wall. */ const mouthOf = (d) => { const b = d.box, m = [d.channel, d.culvert].find((r) => r && Math.abs(r[3] - b[1]) < 0.6), c = (b[0] + b[2]) / 2; return m ? [m[0] - c, m[2] - c] : null; };
  const poundOf = (e) => art()?.pounds?.get?.(e.platform, e.pound) ?? null, boxOf = (P, d) => { const b = d?.box; return P && b ? { pos: P.toWorld(new Vector3((b[0] + b[2]) / 2, d.high, (b[1] + b[3]) / 2)), width: b[2] - b[0], length: b[3] - b[1], platform: P, mouth: mouthOf(d) } : null; };
  const inReach = (b, d) => { const c = ctx.camera.position; return Math.abs(c.x - b.pos.x) < b.width / 2 + d && Math.abs(c.z - b.pos.z) < b.length / 2 + d; };
  up('pound:move', (e) => { const P = sect(e.platform), b = boxOf(P, poundOf(e)?.def ?? P?.def?.pounds?.find((x) => x.id === e.pound)); if (!b || !inReach(b, 40)) return; run('pound_swirl', { ...b, seconds: (e.time ?? 3) + 0.8, rate: e.to === 'low' ? -1 : 1 }, 1.5); });
  up('pound:level', (e) => { // it arrives: a slap round the walls
    const P = sect(e.platform), q = poundOf(e), b = boxOf(P, q?.def); if (!b || !q.water || !inReach(b, 14)) return; const c = ctx.camera.position, W = b.width / 2 - 0.1, L = b.length / 2 - 0.1; for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; if (i < 3) _w.set(b.pos.x + s * W, 0, clamp(c.z + rr(-7, 7), b.pos.z - L, b.pos.z + L)); else _w.set(clamp(c.x + rr(-7, 7), b.pos.x - W, b.pos.x + W), 0, b.pos.z + s * L); if (s < 0 && i > 2 && b.mouth && _w.x - b.pos.x > b.mouth[0] && _w.x - b.pos.x < b.mouth[1]) continue; _w.y = levelOf(q.water); once('splash_small', { pos: _w, scale: e.state === 'low' ? 0.7 : 1, platform: P }, 0.4, i * 0.05); }
  });
  const barge = (e, ground) => { const P = sect(e.barge), p = vec(e.pos)?.clone() ?? P?.position.clone(); if (!p || !near(p, 45)) return; const s = P?.def?.size ?? [5, 0, 18], w = waterNear(fx, p); if (w) p.y = levelOf(w); once('barge_wash', { pos: p, dir: P ? P.dirToWorld(new Vector3(0, 0, 1)) : new Vector3(0, 0, 1), width: s[0], length: s[2], ground }, 3); if (ground && near(p, 25)) { fx.env(p, P); ctx.cameraRig.shake(0.16, { pos: p, radius: 16 }); } };
  up('barge:ground', (e) => barge(e, true)); up('barge:float', (e) => barge(e, false));
  up('capstan:pull', (e) => {
    const P = sect('harbour'), p = vec(e.pos)?.clone() ?? markerAt(P, 'sea_gate'), seconds = e.seconds ?? 6; if (!P || !p) return; const L = laneOf(P, defOf({ platform: 'harbour', gate: 'h_sea' })?.lane); if (!L) return; const end = L.pos.clone().addScaledVector(L.dir, L.length); run('capstan_chain', { pos: p, to: end.clone().setY(p.y - 0.3).lerp(p, 0.25), platform: P, seconds }, 3);
    later(0.5, () => { fx.spawn('gate_spray', { pos: end.clone().setY(end.y + 2), normal: L.dir, platform: P, scale: 2 }); run('sea_gate_rush', { ...L, width: L.width + 2, seconds: seconds + 3 }, 6); run('weir_fall', { pos: end, dir: L.dir, platform: P, width: L.width + 2, height: 3, seconds: seconds + 3 }, 3); });
  });

  // ── the player
  let mine = null, mineIs = '', drip = null, carried = false; const drops = (seconds) => { drip?.stop(); const p = feet(); drip = p ? fx.spawn('water_drip', { pos: p, seconds, height: 1.3 }) : null; };
  const wakeOff = () => { mine?.stop(); mine = null; mineIs = ''; };
  on('player:water', (e) => { if (!deepWater()) return;
    const p = vec(e.pos)?.clone() ?? feet()?.clone(); if (!p) return; const y = levelAt(fx, p), fall = Math.max(0, -(ctx.player?.body?.vel?.y ?? 0)), was = mineIs; wakeOff(); if (e.state === 'dry') { mineIs = ''; if (was) drops(was === 'swim' ? 3.4 : 1.8); return; } drip?.stop(); drip = null; mineIs = e.state; if (y > -1e6) p.y = y;
    if (e.state === 'swim' && was !== 'wade' || fall > 5) once('splash_big', { pos: p, scale: clamp(0.55 + fall * 0.06, 0.6, 1.35) }, 1, 0); else once('splash_small', { pos: p, scale: 1.3 }, 1, 0); mine = fx.spawn(e.state === 'swim' ? 'swim_wake' : 'wade_wake', { pos: p });
  });
  up('player:washed', (e) => { carried = !!e.on; const p = feet(); if (!carried || !p) return; const y = levelAt(fx, p); once('splash_big', { pos: _p.copy(p).setY(Math.max(p.y + 0.3, y)), scale: 0.8 }, 1, 0); fx.spawn('speed_lines', { life: 0.5, scale: 0.5 }); });
  up('player:overboard', (e) => { wakeOff(); const p = vec(e.pos); if (!p) return; once('splash_big', { pos: p, scale: 1.1 }, 1.5, 0); fx.spawn('speed_lines', { life: 0.8, scale: 0.8 }); });
  up('player:caught', (e) => { const p = vec(e.pos)?.clone(); if (!p) return; fx.env(p, sect('skiff')); crown(fx, T.spray, 7, p, 0.35, 2.6, 0.9, 0.9); burst(fx, T.drops, 8, p, UP, 0.9, 1.5, 4, 0.8, 0.2); fx.spawn('water_drip', { pos: p, seconds: 1.5, platform: 'skiff' }); });
  up('player:aboard', (e) => { carried = false; if (vec(e.pos)) { crown(fx, T.spray, 4, e.pos, 0.2, 1.5, 1, 0.5); drops(3); } });
  /** Carried by a race: water past the eyes. */
  function rush(dt) { const p = feet(), d = ctx.player?.lastWashed?.dir; if (!p || !d) return; const c = ctx.camera.position; fx.E.reset(); for (let n = Math.ceil(dt * 60 * fx.q * rr(0.4, 1.2)); n > 0; n--) { const a = rnd() * 6.283, r = rr(0.5, 1.6); _w.set(c.x + Math.cos(a) * r, c.y + rr(-0.7, 0.35), c.z + Math.sin(a) * r).addScaledVector(d, -1.4); _q.copy(d).multiplyScalar(rr(13, 19)); _q.y = rr(0, 3); fx.puffs.axis(fx.puffs.emit(rnd() < 0.6 ? T.spray : T.drops, _w.x, _w.y, _w.z, _q.x, _q.y, _q.z, fx.E, rr(0.5, 1)), d.x, 0.15, d.z); } }
  let stepAt = -9; /** A foot goes down: true if this part has seen to it. */
  const step = (p, surface, weight = 0.4, platform = null, speed = 5) => {
    if (!deepWater() || !vec(p)) return false; const y = levelAt(fx, p), deep = y - p.y; if (deep > 0.06) { if (deep < 0.75 && time - stepAt > 0.05 && near(p, 30)) { stepAt = time; fx.spawn('splash_small', { pos: _p.copy(p).setY(y), scale: clamp(0.35 + weight * 0.7, 0.4, 1.5) * (speed < 4 ? 0.6 : 1), platform }); } return true; } if (!eight()) return false;
    if (surface === 'mud' && near(p, 25)) { fx.spawn('mud_splat', { pos: p, scale: 0.3 + 0.35 * weight, platform }); return true; } if (surface === 'rocksalt' || surface === 'salt' || surface === 'rubble') return false; if (weight > 0.9 && near(p, 25)) { fx.env(p, platform); burst(fx, T.crust, 3, p, UP, 0.9, 0.4, 1.4, 1.5, 0.3); } return true;
  };
  /** Sliding: water, mud, or wet stone that says nothing. True if there is nothing to add. */
  const slide = (p, dir, v, n, platform, surface) => { if (!deepWater()) return false; const y = levelAt(fx, p), wet = y > p.y - 0.12, mud = surface === 'mud'; if (!eight() && !wet) return false; if (!WET.has(surface) && !wet) return false; const t = mud ? T.mudJet : T.spray; for (; n > 0; n--) { if (rnd() > (wet || mud ? 0.8 : 0.28) * Math.min(1, v / 6)) continue; const s = rnd() < 0.5 ? -1 : 1; _d.set(dir.x * 0.6 + s * dir.z * rr(0.3, 0.9), rr(0.35, 0.8), dir.z * 0.6 - s * dir.x * rr(0.3, 0.9)).normalize(); _w.copy(p); if (wet) _w.y = y; _q.copy(_d).multiplyScalar(rr(2, 5)); fx.puffs.axis(fx.puffs.emit(rnd() < 0.7 ? t : mud ? T.mudDrop : T.drops, _w.x, _w.y, _w.z, _q.x, _q.y, _q.z, fx.E, wet || mud ? rr(0.6, 1.1) : 0.35), _d.x, _d.y, _d.z); } return true; };

  // ── robots
  const wet = new Map(), rootAt = (e, out) => { const r = e?.root; if (!r) return null; r.updateWorldMatrix(true, false); return out.setFromMatrixPosition(r.matrixWorld); };
  const helmet = (e, out) => { for (const n of ['lamp', 'helmet', 'head']) { const o = e.rig?.node?.(n) ?? e.root?.getObjectByName?.(n); if (o) { o.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.matrixWorld); } } const p = rootAt(e, out); if (p) p.y += 1.9; return p; };
  const open = (q, name, o) => { if (q.is === name && q.h?.alive) return; q.h?.stop(); q.is = name; q.h = null; if (name && !running(name, o.pos, 1.2)) q.h = fx.spawn(name, o); };
  /** Whoever is in the water: a splash when they go in, a wake while they are in it, rings, bubbles. */
  function robots() {
    for (const e of ctx.enemies?.list ?? []) {
      if (!e.root) continue; let q = wet.get(e); if (!e.alive || !deepWater()) { if (q) { q.h?.stop(); wet.delete(e); } continue; } const p = rootAt(e, _p); if (!p || !near(p, 48)) { if (q) open(q, ''); continue; } const y = levelAt(fx, p), deep = y - p.y; if (!q && deep < 0.06 && e.type !== 'legger') continue; if (!q) wet.set(e, (q = { is: '', h: null, deep: -1, seen: -9, boil: 0 })); const was = q.deep; q.deep = deep; const k = BULK[e.type] ?? 1;
      if (e.type === 'legger') { open(q, e.afloat || (e.afloat === undefined && Math.abs(deep) < 0.3) ? 'legger_skate' : '', { pos: p, node: e.root }); continue; }
      if (e.type === 'diver' && (e.under || deep > 2)) { const h = helmet(e, _q); open(q, 'bubbles', { pos: h, scale: 1.1 }); if (q.h?.alive) { q.h.set({ pos: h }); if (q.boil > 0 && (q.boil -= 1 / 60) <= 0) q.h.set({ boil: false }); } continue; }
      if (deep > 0.4 && was >= -0.5 && was < 0.4 && q.seen < time - 0.8) { q.seen = time; const v = (deep - was) * 60; once(v > 4 || deep > 1 ? 'splash_big' : 'splash_small', { pos: _q.copy(p).setY(y), scale: (v > 4 || deep > 1 ? 0.75 : 1.4) * k, platform: null }, 0.8, 0); }
      if (deep > 0.35) { open(q, 'wade_wake', { pos: p, node: e.root, scale: 0.8 + 0.35 * k }); } else { if (q.is === 'wade_wake' && deep < 0.05 && near(p, 25)) fx.spawn('water_drip', { node: e.root, seconds: 2.2, height: 1.5 * k }); open(q, ''); if (deep < 0.05) wet.delete(e); }
    }
    for (const [e, q] of wet) if (!e.alive || !e.root?.parent) { q.h?.stop(); wet.delete(e); }
  }
  up('enemy:afloat', (e) => { const p = vec(e.pos) ?? rootAt(e.enemy, _p); if (!p || !near(p, 50)) return; if (e.on !== false) once('splash_small', { pos: p, scale: 0.9 }, 0.6, 0); else { fx.env(p, e.enemy?.platform ?? null); burst(fx, T.drops, 5, p, UP, 1, 1, 3, 0.6, 0.4); } });
  up('enemy:dive', (e) => {
    const p = (vec(e.pos) ?? rootAt(e.enemy, _p))?.clone(); if (!p || !near(p, 55)) return; const w = waterNear(fx, p); if (w) p.y = levelOf(w) + 0.02; if (e.stage === 'down') once('splash_big', { pos: p, scale: 0.9 }, 1.2, 0); else if (e.stage === 'up') { once('splash_big', { pos: p, scale: 1.35 }, 1.2, 0); if (e.enemy?.root) fx.spawn('water_drip', { node: e.enemy.root, seconds: 3.5, height: 2.1, scale: 1.4 }); }
    else { const q = e.enemy && wet.get(e.enemy); if (q?.is === 'bubbles' && q.h?.alive) { q.h.set({ boil: true }); q.boil = e.time ?? 1; } else run('bubbles', { pos: p, boil: true, life: e.time ?? 1, scale: 1.1 }, 1); }
  });
  up('enemy:hook', (e) => { const p = vec(e.pos)?.clone(); if (!p || !near(p, 55)) return; if (e.stage === 'snap') once('hook_snap', { pos: p, normal: UP }, 1.5); else { fx.env(p, e.enemy?.platform ?? null); sparks(fx, K.metal, e.stage === 'haul' ? 12 : 6, p, UP, 1.6, 1.5, 7); burst(fx, T.drops, 6, p, UP, 1.4, 1, 4, 0.6, 0.2); if (e.stage === 'haul') burst(fx, T.crust, 2, p, UP, 1, 0.6, 2, 1); } });
  up('enemy:washed', (e) => { const p = (vec(e.pos) ?? rootAt(e.enemy, _p))?.clone(); if (!p || !near(p, 70)) return; const y = levelAt(fx, p); if (y > p.y) p.y = y; else p.y += 0.4; once('washed_off', { pos: p, scale: 0.9 * (BULK[e.enemy?.type] ?? 1) }, 1, 0); });
  /** How it goes when water has done it: true if there is no more to it than this. */
  const death = (e) => {
    if (!deepWater()) return false; const w = e.info?.weapon, p = vec(e.pos)?.clone(); if (w !== 'washed' && w !== 'drowned') { if (p && near(p, 45)) { const y = levelAt(fx, p); if (y > p.y + 0.3) once('splash_big', { pos: p.setY(y), scale: 0.7 * (BULK[e.type] ?? 1) }, 0.8, 0.05); if (e.type === 'diver') { fx.env(p, null); sparks(fx, K.brass, 26, p, UP, 1.4, 3, 11, 1.2); burst(fx, T.steam, 7, p, UP, 0.8, 2, 6, 1.6); } } return false; }
    if (!p || !near(p, 70)) return true; if (w === 'drowned') once('drowned_arc', { pos: p, scale: BULK[e.type] ?? 1 }, 0.8, 0); else { const y = levelAt(fx, p); once('washed_off', { pos: p.setY(Math.max(y, p.y + 0.3)), scale: 0.9 * (BULK[e.type] ?? 1) }, 2.5, 0.03); } return true;
  };

  // ── tags and blasts
  up('projectile:hit', (e) => { const p = vec(e.point); if (!p || e.p?.kind !== 'tag') return; const n = vec(e.normal ?? e.hit?.normal)?.clone() ?? UP.clone(); if (levelAt(fx, p) > p.y + 0.15 || e.hit?.target) return; const at = p.clone(); if (n.y < 0.5) { const f = floorUnder(ctx.physics, _w.copy(p).addScaledVector(n, 0.25), 3); if (p.y - f.y < 1.3) { at.addScaledVector(n, 0.25).setY(f.y); n.copy(UP); } } /* off a wall it slides down and burns at the foot of it */ run('tag_burn', { pos: at, normal: n, platform: e.hit?.platform ?? null, radius: e.p?.burn?.radius ?? e.p?.splash?.radius ?? 1, seconds: e.p?.burn?.seconds ?? 3 }, 0.6); });
  const blast = (e) => { if (!deepWater() || !vec(e.pos)) return false; const p = _p.copy(e.pos), y = levelAt(fx, p), R = e.radius ?? 4, deep = y - p.y; if (/^tag$|receiver_tag/.test(`${e.weapon ?? ''}`)) return true; if (deep < -R * 0.45) return false; p.y = y; once('splash_big', { pos: p, scale: clamp(R / 2.6, 0.8, 2.4) }, 1, 0); if (deep < 0.9) return false; glow(fx, T.glow, p, R * 0.7, 2.2, 0.12, HOT); fx.light(p, { color: HOT, peak: 120, radius: 12, life: 0.16 }); ctx.cameraRig.shake(0.35, { pos: p, radius: 26 }); return true; };

  // ── the Receiver. Its module moves it and fires what it fires; this adds what a blow, a break and the end look like.
  const boss = () => ctx.receiver, home = () => sect('harbour'), rig = (names, out) => { const r = boss()?.rig; for (const n of names) { const v = r?.at?.(n, out); if (vec(v) && isFinite(v.x)) return v === out ? out : out.copy(v); const m = markerAt(home(), n, out); if (m) return m; } return null; };
  const lamp = (out) => rig(['LANTERN', 'lamp', 'receiver_lamp', 'receiver_eye'], out) ?? (vec(boss()?.center) ? out.copy(boss().center) : null), outward = (p, out) => { const h = rig(['receiver_home'], _l); return h ? out.subVectors(p, h).setY(0).normalize() : out.copy(UP); };
  const openings = new Map(), labels = new Map(), locks = new Map(); let bleeds = 0, end = null; const shut = (n) => { const o = openings.get(n); o?.h?.stop(); openings.delete(n); }, shutAll = () => { for (const n of [...openings.keys()]) shut(n); }, peel = (id) => { labels.get(id)?.h?.stop(); labels.delete(id); }, unlock = () => { for (const h of locks.values()) h?.stop(); locks.clear(); };
  const shiver = (n) => { for (let i = 0; i < n; i++) later(i * 0.09, () => { const p = rig([i % 3 ? 'jib_pivot' : 'drum'], _p); if (!p) return; p.x += rr(-3, 3); p.y += rr(-1, 2.5); p.z += rr(-3, 3); fx.env(p, home()); shed(fx, p, 2, 1.2, 0.8); if (i % 2) sparks(fx, K.flange, 6, p, DOWN, 1, 1, 6, 1.2); burst(fx, T.drops, 3, p, DOWN, 0.8, 0.4, 2, 0.7, 0.6); }); };
  const peelAll = () => { for (const id of [...labels.keys()]) peel(id); };
  on('receiver:start', () => { shutAll(); peelAll(); unlock(); end = null; if (eight()) shiver(14); }); on('receiver:phase', (e) => { shutAll(); peelAll(); if (eight() && (e?.phase ?? 1) > 1) { unlock(); shiver(18); } });
  up('receiver:open', (e) => { const n = e.name; if (!n) return; shut(n); if (e.on === false) return; const p = vec(e.pos)?.clone() ?? rig([n], new Vector3()); if (!p) return; const o = { p, left: e.time ?? 4, wait: 0, h: null, cock: /cock/.test(n) }; openings.set(n, o); if (/drum|core/.test(n)) o.h = fx.spawn('drum_sparks', { pos: p, seconds: o.left, rate: 0.55 }); });
  up('receiver:lock', (e) => { const p = vec(e.pos)?.clone(), k = e.panel ?? e.gate; if (!p) return; locks.get(k)?.stop(); locks.delete(k); fx.env(p, home()); if (e.on === false) { sparks(fx, K.amber, 8, p, toCam(p, _d), 1.2, 1, 4); glow(fx, T.glow, p, 0.9, 1.2, 0.2, AMBER); return; } sparks(fx, K.star, 12, p, toCam(p, _d), 1.2, 1.5, 6); glow(fx, T.starBurst, p, 0.7, 2.4, 0.12, STARBOARD); const o = { pos: p.setY(p.y + 0.95), platform: home(), scale: 0.7, life: 90 }; later(0.03, () => { if (!running('tag_label', o.pos, 1.5)) locks.set(k, fx.spawn('tag_label', o)); }); });
  up('receiver:tag', (e) => {
    const w = e.what, node = w?.isObject3D ? w : w?.root?.isObject3D ? w.root : w?.object3D?.isObject3D ? w.object3D : null, p = vec(e.pos)?.clone() ?? (node ? node.getWorldPosition(new Vector3()) : null); if (!p) return; const id = e.id ?? 'lot'; peel(id); const from = lamp(new Vector3()); if (from && near(from, 90)) { fx.env(from, home()); glow(fx, T.starBurst, from, 1.1, 2.4, 0.12, STARBOARD); fx.lines.tracer(from, p, { speed: 160, tail: 5, width: 0.035, color: [0, 2, 0.818] }); }
    later(0.03, () => { if (running('tag_label', p, 0.8)) return; const h = fx.spawn('tag_label', { pos: p, node: node?.parent ? node : undefined, id: e.id, life: e.time ?? 12, scale: 1.2 }); labels.set(id, { h, p }); });
  });
  up('receiver:lift', (e) => { const w = e.what, node = w?.isObject3D && w.parent ? w : null, p = vec(e.pos)?.clone(); if (!p) return; run('lot_lift', { pos: p, node: node ?? undefined, radius: 1.3 }, 1.5); let best = null; for (const [id, l] of labels) if (l.p.distanceToSquared(p) < 9) best = id; if (best !== null) later(0.8, () => peel(best)); });
  up('receiver:cycle', (e) => { if (e.to !== 'low') return; const p = rig(['suction'], new Vector3()); if (!p || !near(p, 70)) return; const w = waterNear(fx, p); if (w) p.y = levelOf(w); run('suction_swirl', { pos: p, platform: null, radius: 3.4, seconds: (e.time ?? 3) + 1 }, 3); });
  up('receiver:hurt', (e) => { const p = vec(e.point); if (!p || (bleeds -= e.amount ?? 10) > 0) return; bleeds = 40; const n = toCam(p, _d); fx.env(p, null); sparks(fx, K.flange, 12, p, n, 1.2, 3, 11, 1.2); sparks(fx, K.star, 9, p, n, 1.2, 2, 8, 1.1); glow(fx, T.starBurst, p, 0.7, 2.0, 0.09, STARBOARD); if (/cock|pump/.test(e.zone ?? '')) burst(fx, T.drops, 5, p, n, 0.8, 2, 6, 0.9); fx.light(p, { color: STAR_LIGHT, peak: 14, radius: 7, life: 0.1 }); });
  up('receiver:part', (e) => { const n = e.name ?? ''; shut(n); const p = (vec(e.pos) ?? rig([n], new Vector3()))?.clone(); if (!p) return; const P = home(); if (/pump/.test(n)) once('pump_burst', { pos: p.setY(p.y - 0.9), platform: P }, 3); else if (/lamp|lantern/i.test(n)) once('lamp_green_die', { pos: p, platform: P }, 1.5); else once('cock_burst', { pos: p, normal: outward(p, _d).clone(), platform: P }, 2); if (/cock/.test(n)) shiver(10); });
  up('receiver:tank', (e) => { const p = vec(e.pos); if (p) once('paddle_ping', { pos: p, normal: toCam(p, _d).clone(), platform: home() }, 1); });
  up('receiver:stagger', (e) => { if (!e.on) return; shiver(8); const p = rig(['drum'], new Vector3()); if (p) run('drum_sparks', { pos: p, seconds: 1.4, scale: 1.4 }, 0.1); });
  up('receiver:attack', (e) => {
    if (e.stage !== 'start' && e.stage !== 'hit') return; const p = vec(e.pos), P = e.platform ? sect(e.platform) : home(), c = vec(boss()?.center), own = p && c && p.distanceToSquared(c) < 0.01; /* the stand-in's way of not saying where */ switch (e.name) {
      case 'grab': case 'lot': if (p && !own) once('grab_slam', { pos: p, platform: P, radius: e.radius ?? 2 }, 2.5, 0.04); break;
      case 'sweep': { const a = vec(e.from), b = vec(e.to), node = e.node?.isObject3D ? e.node : null; if (node || (a && b)) run('jib_wake', node ? { pos: node.getWorldPosition(new Vector3()), node, seconds: e.time ?? 1.4 } : { pos: a.clone().lerp(b, 0.5), along: b.clone().sub(a).normalize(), length: a.distanceTo(b), seconds: e.time ?? 1.4 }, 3); break; }
      case 'tag': if (p && !own) { once('tag_splat', { pos: p, normal: UP, platform: P }, 0.8, 0.02); break; } /* where one lands */ // falls through
      case 'ring': { const q = p && !own ? p : lamp(_q); if (q) once('muzzle_tag', { pos: q, dir: vec(e.dir)?.clone() ?? toCam(q, _d).clone(), scale: e.name === 'ring' ? 2.2 : 1.3, platform: P }, 1, 0.03); break; }
      case 'flood': { const a = vec(e.from), b = vec(e.to); if (a && b) run('scupper_race', { pos: a, to: b, width: e.width ?? 5, platform: P, seconds: e.time ?? 2.2 }, 3); break; } case 'crew': { const q = p && !own ? p : null; if (q && near(q, 60)) { const y = levelAt(fx, q); if (y > -1e6) once('splash_small', { pos: q.clone().setY(y), scale: 1.5 }, 1); } break; } default: } });
  up('receiver:dying', (e) => { shutAll(); unlock(); end = { t: 0, next: 0, peeled: 0, was: fx.tally.lamp_green_die ?? 0, at: vec(e.pos)?.clone() ?? lamp(new Vector3()) }; shiver(20); });
  up('receiver:dead', () => { const own = end && (fx.tally.lamp_green_die ?? 0) > end.was; if (end && !own) { const p = lamp(new Vector3()) ?? end.at; if (p) fx.spawn('lamp_green_die', { pos: p, platform: home() }); } end = null; shutAll(); peelAll(); });
  /** Ten seconds: the drum runs out, slower and slower; the labels go out one a second; the lamp last (unless it sees to that itself). */
  function dying(dt) { const t = (end.t += dt); if (t > 11) { end = null; return; } const p = rig(['drum'], _q) ?? end.at; if (p && t > end.next && t < 8) { end.next = t + 0.16 + t * 0.08; fx.env(p, home()); sparks(fx, K.flange, 12 - t, p, UP, 1.3, 2, 9, 1.2); if (rnd() < 0.5) burst(fx, T.smokeThin, 1, p, UP, 0.5, 0.4, 1.4, 2.5); if (rnd() < 0.3) shiver(1); } if (t > end.peeled + 1) { end.peeled++; const id = labels.keys().next().value; if (id !== undefined) peel(id); } }

  /** What the eye adds at night: foam and wet things keep a share of white however dark it is; mist is lifted a little, never to white. */
  function light(U) { if (!deepWater()) { U.uFoam.value = 0; wetLight(0, 1); return; } const m = U.uAmbM.value, s = U.uSunCol.value, l = m.x * 0.21 + m.y * 0.72 + m.z * 0.07 + 0.25 * (s.x * 0.21 + s.y * 0.72 + s.z * 0.07), want = 0.34 * U.uHot.value; U.uFoam.value = clamp(want - l, 0, 0.4); fx.foam = U.uFoam.value; wetLight(clamp((want * 0.85 - l) / Math.max(0.05, U.uHot.value), 0, 0.4), clamp(want / Math.max(0.01, l), 1, 6)); }
  const plop = (p, k) => { if (!near(p, 22)) return; if (k > 0.25) fx.spawn('splash_small', { pos: p, scale: clamp(k, 0.35, 1.2) }); else { fx.surf.ring(p, { r: 0.4, life: 0.8, alpha: 0.7, n: 1 }); } };
  const reset = () => { gen++; wakeOff(); drip?.stop(); drip = null; carried = false; shutAll(); peelAll(); unlock(); end = null; for (const q of wet.values()) q.h?.stop(); wet.clear(); for (const r of races.values()) for (const h of r.hs) h.stop(); races.clear(); pinged.clear(); bleeds = 0; const yes = deepWater(), at = yes ? (p) => levelAt(fx, p) : null; for (const s of [fx.debris, fx.casings]) { s.waterAt = at; s.onSplash = yes ? plop : null; } };
  return {
    blast, death, light, slide, step, draw: (L, tele) => { if (!deepWater()) return; drawWater(fx, L); fx.surf.draw(tele); drawTags(fx, tele); }, /** Another stage: nothing of the Cut plays on it. */ leave: () => { reset(); if (last === TRAIN) { for (const q of fx.queue) q.fn = () => {}; for (const e of fx.list) if (e.on && !e.platform?.enabled) e.finish(); } last = ctx.convoy.train; },
    update(dt) {
      if (dt <= 0 || !deepWater()) return; time += dt; if (fx.auto) robots();
      const p = feet(); if (p) { if (mine) mine.set({ pos: p }); if (drip?.alive) drip.set({ pos: p }); } if (carried) { if (ctx.player?.washed || !('washed' in (ctx.player ?? {}))) rush(dt); else carried = false; } if (mine && ctx.player && !ctx.player.wading && !ctx.player.swimming) wakeOff();
      for (const [n, o] of openings) { if ((o.left -= dt) <= 0) { shut(n); continue; } const q = rig([n], _q); if (q) o.p.copy(q); if ((o.wait -= dt) <= 0 && near(o.p, 70)) { o.wait = 0.7; if (levelAt(fx, o.p) > o.p.y + 0.3) continue; fx.env(o.p, null); toCam(o.p, _d); _w.copy(o.p).addScaledVector(_d, 0.7); glow(fx, T.starBurst, _w, 0.9, 2.0, 0.18, STARBOARD); glow(fx, T.glow, _w, 1.6, 0.9, 0.35, STARBOARD); if (o.cock) burst(fx, T.drops, 5, o.p, DOWN, 0.7, 0.5, 2, 0.8, 0.3); else sparks(fx, K.star, 3, _w, UP, 1.6, 1, 4); } }
      if (end) dying(dt);
    }, reset,
  };
}
