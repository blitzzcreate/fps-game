// What part three sets off by itself: wagons, points, live rail, Dispatch, the Matins, the yard's robots, shocks. Everything here only listens and takes
// payloads as they come: missing fields are looked up or done without. Contract: docs/ARCHITECTURE.md section 15, docs/handoff/hazards.md, dispatch.md.
import { Vector3 } from 'three';
import { K, T, burst, glow, sparks, HOT } from './effects.js';
import { VIOLET, VIOLET_LIGHT, fork, stones } from './terminus.js';
import { YD } from '../world/layout.js';
import { CHUNKS } from './debris.js';
import { clamp } from '../core/math.js';
import { asPlatform, cone, floorUnder, ri, rnd, rr } from './util.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), _p = new Vector3(), _q = new Vector3(), _d = new Vector3();
/** Zones of Dispatch that carry current, and what of it is steel. */
const CHARGED = /core|feeder|lamp|relay|vent/i, IRON = [0.24, 0.27, 0.27];

export function yardReactions(ctx, fx, on) {
  const later = (t, f) => fx.later(t, f), nodePos = (n, out) => { n.updateWorldMatrix(true, false); return out.setFromMatrixPosition(n.matrixWorld); };
  const list = () => ctx.convoyArt?.wagons?.list ?? [];
  /** Middle of a wagon in the world, or null. */
  const wagonAt = (w, out) => { if (!w) return null; if (w.node?.isObject3D && w.node.parent) return nodePos(w.node, out); const P = asPlatform(ctx, w.platform); if (P && w.pos) return P.toWorld(out.copy(w.pos), out); return null; };
  const wagonDir = (w) => { if (w?.node?.isObject3D && w.node.parent) { w.node.updateWorldMatrix(true, false); return new Vector3(0, 0, -1).transformDirection(w.node.matrixWorld).setY(0); } const P = asPlatform(ctx, w?.platform); return P && w.dir?.isVector3 ? P.dirToWorld(w.dir, new Vector3()).setY(0) : null; };
  /** One-shots whose owner may already have asked for them: look again a tick later. */
  const once = (name, o, d = 2) => { if (!o.pos) return; o.pos = o.pos.clone(); later(0.02, () => { if (!fx.recent(name, o.pos, d)) fx.spawn(name, o); }); };

  // ── wagons
  const dust = new Map(), strips = []; let clock = 0, crashed = new WeakMap();
  const strew = (w, pos, radius) => {
    if (w) { if (clock - (crashed.get(w) ?? -9) < 1) return; crashed.set(w, clock); } const P = asPlatform(ctx, w?.platform) ?? null; stopDust(w);
    if (w?.kind === 'tank') { if (!fx.recent('explosion_tanker', pos, 6)) fx.spawn('explosion_tanker', { pos, platform: P, scale: clamp((radius ?? 7) / 7, 0.75, 1.4) }); } else if (!fx.recent('wagon_crash', pos, 5)) fx.spawn('wagon_crash', { pos, platform: P, dir: wagonDir(w) ?? undefined, kind: w?.kind ?? 'box' });
  };
  function stopDust(w) { const h = dust.get(w); if (h) { h.stop(); dust.delete(w); } }
  /** The explosion of a wagon is drawn as what it is: burning fuel for a tank, timber and dust for the others. True when it was one. */
  function blast(e) {
    const src = e.source, L = list(); if (!e.pos || (src !== 'wagon' && !L.includes(src))) return false; let w = src === 'wagon' ? null : src, best = 36; if (!w) for (const x of L) { if (x.state === 'gone' || x.state === 'warn') continue; const p = wagonAt(x, _p); if (!p) continue; const d = (p.x - e.pos.x) ** 2 + (p.z - e.pos.z) ** 2; if (d < best) { best = d; w = x; } }
    strew(w ?? { kind: e.kind === 'large' ? 'tank' : 'box', platform: e.platform }, e.pos, e.radius); return true;
  }
  const roadOf = (platform, track, route) => { const P = asPlatform(ctx, platform), D = P?.def; if (!D?.tracks) return null; const get = (id) => D.tracks.find((t) => t.id === id), a = get(track); if (!a) return null; const pt = D.points?.find((p) => p.from === track); let next = typeof route === 'string' ? route : null; if (pt && !get(next)) next = pt.routes[typeof route === 'number' ? route : ctx.convoyArt?.points?.state?.(P.id, pt.id) ?? 0]; const pts = [...a.pts, ...(next && next !== track ? get(next)?.pts.slice(1) ?? [] : [])]; return pts.map(([x, z]) => P.toWorld(new Vector3(x, YD, z))); };
  /** Is there already a strip along this road? */
  const marked = (road) => { for (const t of fx.teles) { if (!t.path || t.dead) continue; for (let i = 0; i < t.path.n; i++) if (t.path.w[i].distanceToSquared(road[1]) < 9 || t.path.w[i].distanceToSquared(road[0]) < 9) return true; } return false; };
  on('wagon:warn', (e) => { const platform = e.platform ?? e.wagon?.platform, track = e.track ?? e.wagon?.track, road = roadOf(platform, track, e.route); if (!road) return; later(0.05, () => { if (marked(road)) return; const time = e.time ?? 1.6; strips.push({ platform, track, h: fx.spawn('telegraph_strip', { path: road, width: 3, time, platform }) }); }); });
  on('wagon:roll', (e) => { const w = e.wagon, n = w?.node; if (!n?.isObject3D || dust.get(w)?.alive) return; crashed.delete(w); for (const x of fx.list) if (x.on && x.name === 'wagon_dust' && x.node === n) return; dust.set(w, fx.spawn('wagon_dust', { node: n })); });
  on('wagon:hit', (e) => { const p = e.pos ?? wagonAt(e.wagon, _p); if (!p) return; _q.copy(p); const P = asPlatform(ctx, e.wagon?.platform), pos = _q.clone(); fx.env(pos, P); sparks(fx, K.flange, 26, pos, UP, 1, 4, 13, 1.2); sparks(fx, K.chip, 5, pos, UP, 1, 2.5, 7); glow(fx, T.rays, pos, 1.1, 11, 0.07, HOT); burst(fx, T.dust, 5, pos, UP, 0.9, 1.5, 4.5, 1.6); if (e.enemy) burst(fx, T.oil, 5, pos, UP, 0.9, 3, 7, 2); stones(fx, 5, pos, UP, 0.8, 3, 7, 0.6, 1.3, P); fx.light(pos, { color: HOT, peak: 50, radius: 9, life: 0.1 }); });
  on('wagon:crash', (e) => { const p = e.pos ?? wagonAt(e.wagon, _p); if (p) { const pos = p.clone(); later(0.02, () => strew(e.wagon, pos)); } });
  on('wagon:gone', (e) => { stopDust(e.wagon); crashed.delete(e.wagon); });
  /** A cargo wagon stands: brake dust, and its doors drop. */
  on('wagon:halt', (e) => { stopDust(e.wagon); const p = wagonAt(e.wagon, _p)?.clone(); if (!p) return; fx.env(p, null); burst(fx, T.dust, 7, p, UP, 1, 1, 3, 1.8, 1.4); sparks(fx, K.flange, 22, p, UP, 1.1, 3, 9); for (const d of Array.isArray(e.doors) ? e.doors : []) if (d?.isVector3) fx.spawn('gravel_puff', { pos: d, scale: 2 }); });

  on('points:throw', (e) => {
    const P = asPlatform(ctx, e.platform); let pos = e.pos?.clone?.() ?? null; if (!pos && P) { const at = P.def.points?.find((p) => p.id === e.id)?.at; if (at) pos = P.toWorld(new Vector3(at[0], YD, at[1])); } if (pos) once('points_throw', { pos, platform: P }, 2.5);
    for (const s of strips) if (s.h.alive && asPlatform(ctx, s.platform) === P) { const road = roadOf(s.platform, s.track); if (road) s.h.set({ path: road }); }
  });

  // ── live rail
  const rails = new Map();
  on('live:phase', (e) => {
    const P = asPlatform(ctx, e.platform), key = `${P?.id ?? ''}/${e.name}`; let h = rails.get(key); if (e.phase !== 'warn' && e.phase !== 'on') { h?.stop(); rails.delete(key); return; } const rate = e.phase === 'on' ? 1 : 0.35; if (h?.alive) { h.set({ rate }); return; }
    const c = e.name ? P?.collider?.(e.name) : null; if (!c && !e.pos) return; const o = { platform: P, rate, length: 4, width: 2, dir: new Vector3(0, 0, -1), pos: e.pos }; if (c) { const a = c.aabb, x = a.max.x - a.min.x, z = a.max.z - a.min.z; o.length = Math.max(x, z); o.width = Math.min(x, z); if (x > z) o.dir.set(1, 0, 0); P.dirToWorld(o.dir, o.dir); o.pos = P.toWorld(new Vector3((a.min.x + a.max.x) / 2, a.min.y, (a.min.z + a.max.z) / 2)); }
    for (const x of fx.list) if (x.on && x.name === 'live_arc' && x.pos.distanceToSquared(o.pos) < 4) return; /* its owner draws it */ rails.set(key, fx.spawn('live_arc', o));
  });

  // ── Dispatch. Its own module places bursts, strikes and wires where they belong; this adds hurt sparks, what tears off, and ten seconds of dying.
  const arena = () => ctx.convoy.get('tower') ?? null, centre = (e) => e?.pos ?? ctx.dispatch?.center ?? null; let bleed = 0;
  const wreckage = (pos, P, n, v, size) => { for (let i = 0, m = fx.count(n); i < m; i++) { cone(UP, 1.1, _d).multiplyScalar(rr(0.5, 1) * v); const it = fx.debris.spawn(CHUNKS[ri(0, 3)], pos, _d, { platform: P, size: size * rr(0.6, 1.3), spin: 12, color: IRON }); if (i % 3 === 0) fx.smokeBehind(it, 1.8); } };
  on('dispatch:hurt', (e) => {
    if (!e.point || (bleed -= e.amount ?? 10) > 0) return; bleed = 45; const live = CHARGED.test(e.zone ?? ''); fx.env(e.point, null); if (live) { sparks(fx, K.violet, 14, e.point, UP, 2, 2, 9, 1.2); fork(fx, e.point, 2, 0.7, false, null, 0.09, 0.022); glow(fx, T.knot, e.point, 0.55, 11, 0.08); glow(fx, T.glow, e.point, 1.1, 1.1, 0.12, VIOLET); } else sparks(fx, K.armor, 9, e.point, UP, 1.8, 3, 10, 1.1); sparks(fx, K.fine, 6, e.point, DOWN, 1, 1, 4);
  });
  on('dispatch:part', (e) => {
    if (!e.pos) return; const P = arena(), pos = e.pos.clone(), name = e.name ?? ''; if (/^relay/.test(name)) return once('relay_burst', { pos, platform: P, normal: _d.set(pos.x > 0 ? -1 : 1, 0, 0).clone() }, 6); if (/^feeder/.test(name)) return once('feeder_burst', { pos, platform: P }, 6);
    const big = /cabin|crane/.test(name) ? 1.7 : /core/.test(name) ? 1.3 : 1; fx.env(pos, P); wreckage(pos, P, 8 * big, 8, 0.9 * big); sparks(fx, K.flange, 44 * big, pos, UP, 1.6, 4, 14, 1.4); glow(fx, T.core, pos, big, 34, 0.07, HOT); glow(fx, T.rays, pos, 2.2 * big, 10, 0.09, HOT); burst(fx, T.pop, 4 * big, pos, UP, 1.5, 1, 4, 1.7 * big, 0.5); burst(fx, T.smokeBig, 4 * big, pos, UP, 1, 0.8, 2.6, 1.6 * big, 0.6); fx.light(pos, { color: [1, 0.66, 0.4], peak: 320 * big, radius: 20, life: 0.22 }); if (/core|crane|cabin/.test(name)) { sparks(fx, K.violet, 40, pos, UP, 2, 3, 13, 1.5); fork(fx, pos, 6, 3, false, P, 0.16, 0.05); }
    if (name === 'cabin') { const g = floorUnder(ctx.physics, pos, 30).y; if (pos.y - g < 7) fx.spawn('container_drop_dust', { pos: pos.clone().setY(g), platform: P, scale: 1.9, width: 7, length: 7 }); }
  });
  on('dispatch:stagger', (e) => { const c = e.on && centre(); if (!c) return; for (let i = 0; i < 8; i++) later(i * rr(0.09, 0.2), () => { const at = centre(); if (!at) return; _q.set(rr(-3, 3), rr(-1.5, 1.5), rr(-3, 3)).add(at); fx.env(_q, null); fork(fx, _q, 2, 2.4, false, null, 0.12, 0.04); sparks(fx, K.violet, 8, _q, UP, 1.6, 2, 8); if (i % 2) burst(fx, T.smokePuff, 2, _q, UP, 0.8, 0.5, 1.6, 2.4); }); });
  on('dispatch:dying', (e) => {
    const P = arena(), at = centre(e)?.clone?.(); if (!at) return; const g = floorUnder(ctx.physics, _p.copy(at).setY(YD + 3), 6).y;
    for (let i = 0; i < 34; i++) later(0.3 + i * 0.28 + rr(0, 0.2), () => { // the current looks for ways out: down the legs, round the cabin, into the ground
      const c = centre() ?? at, sx = rnd() < 0.5 ? 1 : -1, sz = rnd() < 0.5 ? 1 : -1; if (i % 3) { _q.set(c.x + sx * 3.4, g + rr(1, 9), c.z + sz * 3.2); _p.set(_q.x + rr(-0.4, 0.4), Math.max(g, _q.y - rr(2, 4)), _q.z + rr(-0.4, 0.4)); } else { _q.set(c.x + sx * rr(1, 3.6), c.y + rr(-1.4, 1.6), c.z + sz * rr(1, 3.6)); _p.set(_q.x + sx * rr(1, 2.4), _q.y + rr(-1.5, 1), _q.z + sz * rr(0, 2)); }
      const pos = _q.clone(), end = _p.clone(); fx.env(pos, P); fx.arcs.add(pos, end, P, 0.16, 0.055, 0.5, undefined, 3); sparks(fx, K.violet, 16, end, UP, 1.4, 2, 8, 1.3); sparks(fx, K.flange, 18, pos, DOWN, 1, 1, 6, 1.3); glow(fx, T.knot, pos, 1, 13, 0.1); glow(fx, T.glow, pos, 2, 1.4, 0.13, VIOLET); if (i % 4 === 0) { burst(fx, T.pop, 2, pos, UP, 1.4, 0.8, 3, 1.6); wreckage(pos, P, 2, 5, 0.6); } if (i % 2) burst(fx, T.smokeBig, 1, pos, UP, 0.9, 0.8, 2, 1.5); if (i % 3 === 0) fx.light(pos, { color: VIOLET_LIGHT, peak: 190, radius: 17, life: 0.2 });
    });
  });
  on('dispatch:dead', () => { const P = arena(), c = centre()?.clone?.(); if (!c) return; fx.env(c, P); sparks(fx, K.flange, 70, c, UP, 1.8, 3, 12, 1.6); sparks(fx, K.fine, 30, c, UP, 1.8, 2, 7); burst(fx, T.smokeBig, 8, c, UP, 1.4, 1, 3, 2, 1.5); fx.spawn('smoke_column', { pos: c, platform: P, scale: 1.5, life: 45, color: [0.13, 0.125, 0.12] }); });

  // ── the Matins
  const matins = () => { const n = ctx.convoyArt?.matins?.node; return n?.isObject3D && n.parent ? n : null; };
  on('matins:depart', (e) => { const n = matins(), base = n ? nodePos(n, new Vector3()) : e.pos?.clone?.(); if (!base) return; for (let i = 0; i < 14; i++) later(i * 0.32, () => { const p = new Vector3((i % 2 ? 1 : -1) * 2.1, 0.5, rr(-9, 9)); if (n) p.applyMatrix4(n.matrixWorld); else p.add(base); fx.env(p, null); sparks(fx, K.flange, 30, p, UP, 1.1, 3, 10, 1.6); burst(fx, T.hang, 2, p, UP, 1, 0.8, 2.6, 1.6); if (i % 3 === 0) fx.spawn('steam_burst', { pos: p, dir: _d.set(p.x > base.x ? 1 : -1, 0.25, 0).clone(), scale: 2.4 }); }); });
  on('matins:derail', (e) => {
    const n = matins(), base = e.pos?.clone?.() ?? (n ? nodePos(n, new Vector3()) : null); if (!base) return; const dir = e.dir?.isVector3 ? e.dir.clone() : new Vector3(0.35, 0, 1).normalize(), o = { pos: base.clone(), dir, life: e.time ?? 7.5, scale: 1.5, width: 6 }; if (n && !e.fixed) o.node = n; const front = fx.spawn('sand_plume', o);
    for (let i = 1; i < 5; i++) later(i * 1.2, () => front.set({ rate: 1 - i * 0.16 })); fx.env(base, null); sparks(fx, K.blast, 60, base, UP, 1, 6, 18, 2); for (let i = 0; i < 9; i++) later(1 + i * 0.8, () => { const c = (n ? nodePos(n, new Vector3()) : base.clone()); c.x += rr(-5, 5); c.z += rr(-14, 14); fx.env(c, null); burst(fx, T.sandVeil, 3, c, UP, 1, 1, 4, 1.7, 3); burst(fx, T.sand, 2, c, UP, 1, 3, 8, 1.4, 2); });
  });

  // ── robots of the yard
  const nodeOf = (enemy, ...names) => { for (const n of names) { const o = enemy?.rig?.node?.(n) ?? enemy?.root?.getObjectByName?.(n); if (o?.isObject3D) return o; } return enemy?.muzzleNode ?? null; };
  const from = (enemy, out, ...names) => { const n = nodeOf(enemy, ...names); if (n) return nodePos(n, out); if (!enemy?.root) return null; return nodePos(enemy.root, out).setY(out.y + 1); };
  const crackle = (enemy, time) => { for (let t = 0; t < time; t += 0.05) later(t, () => { if (enemy?.alive === false) return; const p = from(enemy, _q, 'baton', 'muzzle'); if (!p) return; fork(fx, p, 1, 0.28, false, null, 0.05, 0.014); if (rnd() < 0.5) glow(fx, T.knot, p, rr(0.12, 0.24), 10, 0.05); if (rnd() < 0.4) { fx.env(p, null); sparks(fx, K.violet, 2, p, UP, 1.6, 1, 4, 0.8); } }); };
  const winch = (enemy, time) => { for (let t = 0; t < time; t += 0.06) later(t, () => { if (enemy?.alive === false) return; const p = from(enemy, _q, 'drum', 'winch'); if (!p) return; fx.env(p, null); sparks(fx, K.flange, 4, p, UP, 0.9, 2, 7); if (rnd() < 0.4) burst(fx, T.rust, 1, p, UP, 0.8, 0.5, 1.6, 0.8); }); };
  on('enemy:telegraph', (e) => { if (e.kind === 'baton') crackle(e.enemy, Math.min(1, e.time ?? 0.35)); else if (e.kind === 'hook') winch(e.enemy, Math.min(1.5, e.time ?? 0.7)); });
  on('enemy:fire', (e) => {
    const type = e.enemy?.type; if (type !== 'pointsman' && type !== 'coupler') return; const p = e.muzzle ?? from(e.enemy, _p, 'muzzle'); if (!p) return; const pos = p.clone(), dir = e.dir ?? UP; fx.env(pos, e.enemy.platform);
    if (type === 'pointsman') { fork(fx, pos, 3, 0.6, false, null, 0.1, 0.026); glow(fx, T.knot, pos, 0.42, 13, 0.09); glow(fx, T.glow, pos, 0.8, 1.4, 0.1, VIOLET); sparks(fx, K.violet, 12, pos, dir, 0.9, 2, 8); fx.light(pos, { color: VIOLET_LIGHT, peak: 40, radius: 7, life: 0.12 }); } else { sparks(fx, K.flange, 18, pos, dir, 0.4, 4, 13); burst(fx, T.rust, 4, pos, dir, 0.5, 1.5, 5, 1.2); burst(fx, T.steam, 4, pos, dir, 0.4, 2, 6, 1.1); glow(fx, T.rays, pos, 0.6, 10, 0.06, HOT); }
  });
  on('enemy:death', (e) => {
    if (e.type !== 'pointsman' && e.type !== 'coupler') return; const pos = e.pos.clone(); if (e.type === 'pointsman') { const h = from(e.enemy, _q, 'lamp', 'head') ?? _q.copy(pos).setY(pos.y + 1.5); fx.spawn('lamp_die', { pos: h.clone(), platform: e.platform, scale: 0.8 }); fx.env(pos, e.platform); fork(fx, _q.copy(pos).setY(pos.y + 0.8), 4, 0.9, false, null, 0.14, 0.03); return; }
    pos.y += 1.1; fx.env(pos, e.platform); for (let i = 0; i < 16; i++) { cone(UP, 0.9, _d).multiplyScalar(rr(3, 8)); fx.debris.spawn('link', pos, _d, { platform: e.platform, size: 1.1, spin: 24, life: 9 }); } sparks(fx, K.flange, 40, pos, UP, 1.4, 3, 12, 1.2);
  });

  // ── the player on the chain, the player in the current
  on('player:tether', (e) => {
    const b = ctx.player?.body; if (!b) return; _p.copy(b.pos).setY(b.pos.y + 1); if (e.on) { const pos = _p.clone(); fx.env(b.pos, b.platform); burst(fx, T.dust, 3, _q.copy(b.pos).setY(b.pos.y + 0.1), UP, 0.9, 1, 2.6, 0.9); once('hook_impact', { pos: pos.addScaledVector(ctx.player.forward ?? UP, 0.5), scale: 0.6 }, 3); return; }
    if (e.reason === undefined || /^(release|gone|time|replaced)$/.test(e.reason)) return; const c = fx.chains.near(_p, 3); if (c) { fx.chains._snap(c); fx.chains._drop(c); }
  });
  let drag = 0, zap = 0;
  on('player:damage', (e) => { if (e.info?.type !== 'shock' || zap > 0 || ctx.convoy.train === 10 /* blue there: station.js */) return; zap = 0.07; const k = clamp((e.amount ?? 8) / 14, 0.45, 1.6); fx.view.shock(k); if (k > 0.9) ctx.render?.pulse?.({ flash: 0.04 * k, chroma: 0.45 * k, time: 0.2 }); });

  return {
    blast,
    update(dt) {
      clock += dt; zap -= dt; for (let i = strips.length - 1; i >= 0; i--) if (!strips[i].h.alive) strips.splice(i, 1); const p = ctx.player, b = p?.body; if (!p?.tethered || !b?.grounded || !p.alive) return; const v = Math.hypot(b.vel.x, b.vel.z); if (v < 1) return; drag += dt * 34 * fx.q; if (drag < 1) return; // heels ploughing through ballast
      _d.set(b.vel.x / v, 0, b.vel.z / v); _q.copy(b.pos).addScaledVector(_d, 0.35).setY(b.pos.y + 0.05); const pos = _p.copy(_q); fx.env(pos, b.platform); _d.addScaledVector(UP, 0.8).normalize(); while (drag > 1) { drag -= 1; if (fx.E.surface === 'gravel') { const q = rnd(); if (q < 0.5) burst(fx, T.dust, 1, pos, _d, 0.5, 1, 3, 0.8); else if (q < 0.8) burst(fx, T.grit, 1, pos, _d, 0.4, 1.5, 4, 0.9); else stones(fx, 1, pos, _d, 0.4, 2, 4.5, 0.45, 0.9, b.platform, 4); } else if (rnd() < 0.5) burst(fx, T.dustThin, 1, pos, _d, 0.6, 0.6, 2, 1.4); }
    },
    reset() { dust.clear(); crashed = new WeakMap(); strips.length = 0; rails.clear(); bleed = 0; drag = zap = clock = 0; },
  };
}
