// What part four sets off by itself: the ropeway, panels, grates, the boilers and the whistle, the Paymaster, linemen and bailiffs, scalds and salt on the player, boots on paving, lime and wood.
// Everything here only listens and takes payloads as they come: missing fields are looked up or done without. Contract: docs/ARCHITECTURE.md section 16, docs/handoff/hazards.md "Part four".
import { Vector3 } from 'three';
import { HOT, K, T, burst, glow, sparks } from './effects.js';
import { INK, INK_LIGHT, VAULT, tokens } from './coin.js';
import { jets, plates } from './town.js';
import { BUCKET } from '../world/layout.js';
import { clamp } from '../core/math.js';
import { asPlatform, floorUnder, rnd, rr } from './util.js';

const GLINT = [1, 0.86, 0.62], UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), _p = new Vector3(), _q = new Vector3(), _d = new Vector3();
/** Zones of the Paymaster that are not vault plate. */ const SOFT = /core|drum|knee|lamp|eye/i;

export function townReactions(ctx, fx, on) {
  const later = (t, f) => fx.later(t, f), nodePos = (n, out) => { n.updateWorldMatrix(true, false); return out.setFromMatrixPosition(n.matrixWorld); }, near = (p, d) => ctx.camera.position.distanceToSquared(p) < d * d;
  /** One-shots whose owner may already have asked for them: look again a tick later. */
  const once = (name, o, d = 2) => { if (!o.pos) return; o.pos = o.pos.clone(); later(0.02, () => { if (!fx.recent(name, o.pos, d)) fx.spawn(name, o); }); };
  const running = (name, p, d) => { for (const e of fx.list) if (e.on && e.name === name && e.pos.distanceToSquared(p) < d * d) return e; return null; };
  const section = (b) => asPlatform(ctx, b?.platform), house = (b) => (b?.vehicle?.toWorld ? b.vehicle : null);

  // ── the ropeway
  let falling = new WeakSet(), sift = 0;
  on('bucket:enter', (e) => { const b = e.bucket; if (!b) return; if (house(b)) fx.decals.forget(b.vehicle); /* the pool hands the same platform out again */ if (b.pos && near(b.pos, 40)) { fx.env(b.pos, null); _p.copy(b.pos).setY(b.pos.y - BUCKET.drop); burst(fx, T.dustThin, 2, _p, UP, 1, 0.3, 1.2, 1.6, 0.4); } });
  on('bucket:release', (e) => {
    const b = e.bucket, pos = e.pos ?? b?.pos; if (!pos) return; if (e.by === 'player' || e.by === undefined) { _p.copy(pos).setY(pos.y - 0.3); _d.subVectors(ctx.camera.position, _p).normalize(); fx.spawn('plate_ping', { pos: _p.clone(), normal: _d.clone(), platform: b?.vehicle ?? null }); }
    fx.spawn('bucket_tip', { pos: pos.clone(), platform: house(b), life: 0.55 }); fx.spawn('salt_dump', { pos, at: e.at, time: e.time, platform: section(b), bucket: b });
  });
  on('bucket:land', (e) => { if (!e.pos) return; if (e.bucket && fx.columns.land(e.bucket, e.pos, !!e.caught)) return; if (!fx.recent('salt_land', e.pos, 1.5)) fx.spawn('salt_land', { pos: e.pos, platform: asPlatform(ctx, e.platform), caught: !!e.caught }); });
  on('bucket:fall', (e) => { const b = e.bucket; if (!b || !e.pos) return; falling.add(b); if (!near(e.pos, 70)) return; const P = house(b); fx.spawn('trolley_spark', { pos: e.pos, platform: P, scale: 1.4 }); if (b.full !== false) fx.spawn('bucket_tip', { pos: e.pos, platform: P, life: clamp(e.time ?? 0.9, 0.3, 2) }); });
  const crash = (e, pos) => { if (e.bucket) falling.delete(e.bucket); once('bucket_crash', { pos, platform: asPlatform(ctx, e.platform) ?? section(e.bucket) }, 2.5); };
  on('bucket:crash', (e) => { if (e.pos) crash(e, e.pos); });
  on('bucket:gone', (e) => { const b = e.bucket; if (!b || !falling.has(b)) return; falling.delete(b); if ((e.how ?? 'crash') !== 'crash' || !b.pos) return; const f = floorUnder(ctx.physics, _p.copy(b.pos).setY(b.pos.y - BUCKET.drop), 8); crash(e, _q.set(b.pos.x, f.y, b.pos.z)); });
  on('bucket:tippler', (e) => { if (e.pos && near(e.pos, 45)) { fx.spawn('bucket_tip', { pos: e.pos, platform: house(e.bucket), life: 0.5 }); fx.env(e.pos, null); burst(fx, T.shed, 6, _p.copy(e.pos).setY(e.pos.y - 3), DOWN, 0.4, 1, 4, 1.4, 0.5); } });
  /** Supports of a line, in the world. */
  const supports = (platform, id) => { const P = asPlatform(ctx, platform), L = (ctx.convoyArt?.ropeway?.lines ?? []).find((l) => l.platform === P?.id && l.id === id) ?? P?.def?.lines?.find((l) => l.id === id); return L ? L.pts.map((q) => P.toWorld(new Vector3(...q), new Vector3())) : []; };
  on('ropeway:hold', (e) => { for (const p of supports(e.platform, e.line)) { if (!near(p, 50)) continue; later(rr(0, 0.12), () => { fx.spawn('trolley_spark', { pos: p, scale: e.on ? 1 : 0.6 }); fx.env(p, null); burst(fx, T.rust, e.on ? 3 : 1, p, DOWN, 0.9, 0.4, 1.6, 1.2); }); } });
  on('ropeway:cut', (e) => { if (e.quiet) return;
    const P = asPlatform(ctx, e.platform), pts = supports(e.platform, e.line), pos = e.pos?.clone?.() ?? pts[e.at ?? 0]; if (!pos) return; let i = 0; pts.forEach((p, j) => { if (p.distanceToSquared(pos) < pts[i].distanceToSquared(pos)) i = j; }); const dir = new Vector3(0, 0, -1); if (pts.length > 1) dir.subVectors(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(0, i - 1)]);
    once('cable_snap', { pos, dir, platform: P }, 3); let far = 0; for (const way of [1, -1]) { far = 0; for (let j = i; j + way >= 0 && j + way < pts.length; j += way) { const a = pts[j], b = pts[j + way], wait = 0.12 + far / 45; far += a.distanceTo(b); fx.spawn('cable_fall', { from: a, to: b, platform: P, delay: wait }); if (near(b, 60)) later(far / 45 + 0.12, () => fx.spawn('trolley_spark', { pos: b, scale: 1.3 })); } }
  });

  // ── panels, grates, boilers, the whistle
  on('panel:breach', (e) => { const P = asPlatform(ctx, e.platform), c = e.name ? P?.collider?.(e.name) : null, pos = e.pos ?? (c ? P.toWorld(c.center, new Vector3()) : null); if (!pos) return; if (e.by === 'cutscene') return; once('panel_breach', { pos, dir: e.dir?.isVector3 ? e.dir.clone() : new Vector3(0, 0, -1), platform: P }, 1.5); });
  on('vent:burst', (e) => {
    const P = asPlatform(ctx, e.platform), pos = e.pos?.clone?.() ?? (P && e.marker ? P.markerWorld(e.marker) : null); if (!pos) return; const live = running('steam_column', pos, 1);
    if (e.stage === 'telegraph') { later(0.02, () => { for (const t of fx.teles) if (t.c.distanceToSquared(pos) < 1) return; fx.spawn('telegraph_circle', { pos, radius: 1.3, time: e.time ?? 1.2, platform: P }); }); if (!live) fx.spawn('steam_column', { pos, platform: P, rate: 0.35, life: (e.time ?? 1.2) + 0.15 }); }
    else if (e.stage === 'start') { if (live && live.rate >= 0.6) return; live?.finish(); fx.spawn('steam_column', { pos, platform: P, life: e.time ?? 1.6 }); } else if (e.stage === 'end') live?.finish();
  });
  /** The stacks answer through the hazards module (stack_vent) and the environment; if nobody does, the boilers do it here. */
  on('boilers:vent', (e) => { const P = asPlatform(ctx, 'works'), tops = (P?.colliders ?? []).filter((c) => c.kind === 'boiler').map((c) => P.toWorld(new Vector3(c.center.x, c.center.y + c.half.y + 4.6, c.center.z), new Vector3())); if (e?.pos && !tops.length) tops.push(e.pos.clone()); if (!tops.length) return; later(0.7, () => { for (const x of fx.list) if (x.name === 'stack_vent') return; for (let i = 0, n = Math.min(14, (e?.seconds ?? 8) * 1.6); i < n; i++) later(i * 0.6, () => fx.spawn('stack_vent', { pos: tops[(rnd() * tops.length) | 0], dir: UP, scale: 1.6 })); }); });
  on('whistle:blow', (e) => { const p = e?.at ?? e?.whistle; if (p?.isVector3) once('whistle_steam', { pos: p, dir: UP, life: e.seconds ?? 4, scale: 1.5 }); }); // the event only knows where the cord is: whoever knows the whistle says so, or spawns it

  // ── the Paymaster. Its own module places what breaks and what it fires; this adds the ring of hurt plate, coin, steam, and ten seconds of dying.
  const boss = () => ctx.paymaster, arena = () => ctx.convoy.get('square') ?? null, centre = (e) => e?.pos ?? boss()?.center ?? null; let bleed = 0, paying = 0;
  const some = (r, y0, y1, out) => { const c = centre(); return c ? out.set(c.x + rr(-r, r), c.y + rr(y0, y1), c.z + rr(-r, r)) : null; };
  on('paymaster:start', (e) => { const c = centre(e); if (!c) return; const pos = c.clone(); fx.env(pos, arena()); burst(fx, T.lime, 9, pos, UP, 1.6, 1.5, 4, 5, 2); burst(fx, T.billow, 4, pos, UP, 1, 1, 3, 1.5, 1.4); });
  on('paymaster:phase', (e) => { const c = centre(e); if (!c || (e.phase ?? 1) < 2) return; for (let i = 0; i < 5; i++) later(i * 0.13, () => { const p = some(2, -1.4, 1.6, _q); if (!p) return; fx.env(p, arena()); jets(fx, T.limeJet, 2, p, UP, 1.2, 4, 8, 2.4); burst(fx, T.billow, 2, p, UP, 1.2, 1.5, 4, 0.9); sparks(fx, K.flange, 14, p, UP, 1.6, 3, 10, 1.2); }); });
  on('paymaster:attack', (e) => { if (e.name === 'payout') paying = e.stage === 'start' ? (e.time ?? 3) : 0; if (e.name === 'charge' && e.stage === 'start') { const p = boss()?.pos ?? centre(e); if (!p) return; const c = _p.copy(p); c.y = floorUnder(ctx.physics, _q.copy(c).setY(c.y + 1.5), 8).y + 0.1; const pos = c.clone(); fx.env(pos, arena()); burst(fx, T.lime, 8, pos, UP, 0.95, 2, 6, 3.4, 1.8); sparks(fx, K.flange, 30, pos, UP, 1.05, 4, 12, 1.2); } });
  on('paymaster:hurt', (e) => {
    if (!e.point || (bleed -= e.amount ?? 10) > 0) return; bleed = 45; const soft = SOFT.test(e.zone ?? ''); fx.env(e.point, null); if (soft) { sparks(fx, K.ink, 12, e.point, UP, 2, 2, 9, 1.2); glow(fx, T.inkBurst, e.point, 0.55, 8, 0.08, INK); if (/core|drum/.test(e.zone ?? '')) { tokens(fx, 3, e.point, UP, 1, 2, 6, arena(), 6); sparks(fx, K.brass, 8, e.point, UP, 1.4, 2, 8, 1.1); } else jets(fx, T.grease, 1, e.point, UP, 1.2, 2, 5, 0.5); } else { sparks(fx, K.armor, 9, e.point, UP, 1.8, 3, 10, 1.1); sparks(fx, K.brass, 3, e.point, UP, 1.4, 2, 7); }
  });
  on('paymaster:part', (e) => {
    if (!e.pos) return; const P = arena(), pos = e.pos.clone(), name = e.name ?? '', c = centre(), out = c ? _d.subVectors(pos, c).normalize().clone() : UP.clone(); if (/^seal/.test(name)) return once('seal_burst', { pos, platform: P, normal: out }, 4); if (/^knee/.test(name)) return once('knee_burst', { pos, platform: P }, 3); fx.env(pos, P);
    if (/^rivet/.test(name)) { sparks(fx, K.brass, 16, pos, out, 0.8, 3, 11, 1.2); glow(fx, T.rays, pos, 0.6, 10, 0.06, HOT); burst(fx, T.billow, 1, pos, out, 0.3, 2, 4, 0.35); return; }
    sparks(fx, K.flange, 40, pos, UP, 1.6, 4, 14, 1.3); sparks(fx, K.ink, 30, pos, UP, 1.6, 4, 13, 1.4); glow(fx, T.inkBurst, pos, 1.9, 10, 0.16, INK); tokens(fx, /core|drum/.test(name) ? 26 : 8, pos, UP, 1.1, 3, 9, P); plates(fx, 5, pos, UP, 3, 9, 0.4, 0.9, P, VAULT); burst(fx, T.smokePuff, 5, pos, UP, 1, 1, 4, 3.4); fx.light(pos, { color: INK_LIGHT, peak: 240, radius: 18, life: 0.24 });
  });
  /** Something can be hurt now: it winks, white and warm, for as long as it lies open. */
  const openings = new Map(); on('paymaster:open', (e) => { const name = e.name ?? 'vault'; if (!e.on) { openings.delete(name); return; } const p = e.pos?.clone?.() ?? centre()?.clone?.(); if (p) openings.set(name, { p, left: e.time ?? 4, wait: 0 }); });
  for (const n of ['paymaster:dying', 'paymaster:start']) on(n, () => openings.clear());
  const wink = (o, name) => { const q = boss()?.rig?.at?.(name === 'vault' ? 'eyes' : name, _q); if (q?.isVector3) o.p.copy(q); fx.env(o.p, null); _d.subVectors(ctx.camera.position, o.p).normalize(); _p.copy(o.p).addScaledVector(_d, name === 'vault' ? 0.5 : 0.75); /* in front of the housing */ glow(fx, T.rays, _p, name === 'vault' ? 1.5 : 1, 9, 0.16, GLINT); glow(fx, T.core, _p, 0.34, 14, 0.14, GLINT); sparks(fx, K.brass, 4, _p, UP, 1.4, 1, 4); };
  on('paymaster:stagger', (e) => { if (!e.on || !centre()) return; for (let i = 0; i < 6; i++) later(i * rr(0.09, 0.2), () => { const p = some(2.1, -1.5, 1.8, _q); if (!p) return; fx.env(p, null); sparks(fx, K.ink, 6, p, UP, 1.6, 2, 8); sparks(fx, K.brass, 5, p, UP, 1.4, 2, 7); if (i % 2) burst(fx, T.billow, 2, p, UP, 1, 1.5, 4, 0.8); }); });
  on('paymaster:dying', (e) => {
    if (!centre(e)) return; for (let i = 0; i < 26; i++) later(0.4 + i * 0.32 + rr(0, 0.2), () => { const p = some(2.3, -1.9, 1.9, _q); if (!p) return; const P = arena(), pos = p.clone(); fx.env(pos, P); sparks(fx, K.flange, 14, pos, DOWN, 1.4, 1, 7, 1.2); sparks(fx, K.brass, 9, pos, DOWN, 1.4, 1, 6, 1.1); if (i % 2) burst(fx, T.billow, 2, pos, UP, 1.3, 1.5, 4.5, 0.9); if (i % 3 === 0) { sparks(fx, K.ink, 14, pos, UP, 1.6, 2, 8, 1.2); glow(fx, T.inkBurst, pos, 1, 8, 0.1, INK); fx.light(pos, { color: INK_LIGHT, peak: 130, radius: 14, life: 0.18 }); } if (i % 5 === 0) tokens(fx, 4, pos, DOWN, 1, 1, 4, P); if (i % 4 === 1) burst(fx, T.smokeBig, 1, pos, UP, 0.8, 0.6, 1.6, 1.2); });
  });
  on('paymaster:dead', (e) => {
    const c = centre(e)?.clone?.(); if (!c) return; const P = arena(); fx.spawn('smoke_column', { pos: c.clone().setY(c.y + 0.8), platform: P, scale: 0.7, life: 40, color: [0.3, 0.3, 0.3] }); later(0.3, () => { // its own module lets the scrip go; if it has not, the vault does it here
      if (fx.coins.n) return; const yaw = boss()?.yaw ?? 0, f = _d.set(-Math.sin(yaw), 0, -Math.cos(yaw)).clone(), p = c.clone().addScaledVector(f, 2.4); p.y = floorUnder(ctx.physics, p, 8).y + 0.6; fx.spawn('coin_spill', { pos: p, dir: f, platform: P, life: 4 }); });
  });

  // ── robots of the town
  on('enemy:telegraph', (e) => { if (e.kind !== 'breach' || !e.pos) return; const o = { pos: e.pos.clone(), dir: e.dir?.clone?.(), time: e.time ?? 0.6, platform: e.enemy?.platform }; later(0.02, () => { if (!running('breach_dust', o.pos, 1.5)) fx.spawn('breach_dust', o); }); });
  on('enemy:fire', (e) => {
    if (e.enemy?.type !== 'bailiff' || !e.muzzle) return; const pos = e.muzzle, dir = e.dir ?? UP, P = e.enemy.platform; if (e.weapon === 'ram') { fx.env(pos, P); sparks(fx, K.flange, 14, pos, dir, 0.9, 3, 9); burst(fx, T.lime, 3, pos, dir, 0.6, 2, 5, 1.6); return; }
    fx.spawn('muzzle_enemy', { pos, dir, scale: 1.9, platform: P }); fx.env(pos, P); burst(fx, T.smokePuff, 4, pos, dir, 0.3, 2, 7, 1.7); sparks(fx, K.enemy, 9, pos, dir, 0.4, 5, 15);
  });
  on('enemy:death', (e) => { if (!e.pos || (e.type !== 'lineman' && e.type !== 'bailiff')) return; const pos = e.pos.clone(); pos.y += e.type === 'bailiff' ? 1.2 : 0.9; fx.env(pos, e.platform); if (e.type === 'bailiff') { tokens(fx, 9, pos, UP, 0.9, 2, 6, asPlatform(ctx, e.platform)); sparks(fx, K.brass, 12, pos, UP, 1.2, 3, 9); burst(fx, T.lime, 4, _q.copy(pos).setY(e.pos.y + 0.1), UP, 0.95, 1.5, 4, 2); } else { sparks(fx, K.flange, 16, pos, UP, 1.4, 3, 9); if (e.info?.type === 'fall') { fx.spawn('plaster_puff', { pos: e.pos, scale: 2.6 }); fx.spawn('dust_land', { pos: e.pos, scale: 1.3 }); } } });
  on('projectile:hit', (e) => { if (e.p?.kind !== 'coin_slug' || !e.point) return; fx.spawn('impact_slug', { pos: e.point, normal: e.normal, platform: e.hit?.platform ?? null, scale: e.p.scale ?? 1 }); });

  // ── the player
  let wet = 0;
  on('player:damage', (e) => { const w = e.info?.weapon; if (w === 'salt' || w === 'bucket') { fx.view.salted(w === 'salt' ? 1.2 : 0.7); return; } if ((w === 'brine' || w === 'steam') && wet <= 0) { wet = 0.1; fx.view.scald(clamp((e.amount ?? 5) / (w === 'steam' ? 14 : 5), 0.4, 1.7)); } });
  const LIME = { plaster: 1, paving: 0.45, wood: 0 };
  on('player:step', (e) => { if (!e.pos || (e.speed ?? 5) < 4 || !(LIME[e.surface] > 0)) return; fx.env(e.pos, asPlatform(ctx, e.platform)); const k = LIME[e.surface]; burst(fx, T.lime, 1, e.pos, UP, 0.8, 0.3, 1.1, 0.5 + 0.6 * k); if (e.surface === 'plaster' && rnd() < 0.5) burst(fx, T.limeBits, 1, e.pos, UP, 0.7, 0.8, 2, 0.5); });
  on('player:land', (e) => { const k = LIME[e.surface]; if (!e.pos || !k) return; const v = clamp((e.speed ?? 5) / 9, 0.3, 1.7); fx.spawn('plaster_puff', { pos: e.pos, scale: v * (0.6 + k) }); });

  return {
    update(dt) {
      if (dt <= 0) return; wet -= dt; if (ctx.convoy.train !== 4) return;
      // full buckets sift: a thread of grains from one or two near the camera
      if ((sift -= dt) <= 0) { sift = 0.07; const L = ctx.convoyArt?.ropeway?.buckets; if (L?.length) { const b = L[(rnd() * L.length) | 0]; if (b.full && b.pos && b.state === 'riding' && near(b.pos, 26)) { fx.env(b.pos, null); fx.E.floor = -1e4; _p.set(b.pos.x + rr(-0.6, 0.6), b.pos.y - BUCKET.drop - BUCKET.h, b.pos.z + rr(-0.6, 0.6)); burst(fx, T.loadGrit, 1, _p, DOWN, 0.1, 0.2, 1, 0.35); if (rnd() < 0.3) burst(fx, T.dustThin, 1, _p, DOWN, 0.4, 0.2, 0.8, 0.9); } } }
      // a lineman under way: its trolley spits now and then
      const E = ctx.enemies?.list; if (E) for (const x of E) if (x.hanging && x.cable && Math.abs(x.v ?? 0) > 2 && rnd() < dt * 2.2 && x.platform?.toWorld) { x.platform.toWorld(x.cable, _p); if (near(_p, 40)) fx.spawn('trolley_spark', { pos: _p, scale: 0.55 }); }
      for (const [name, o] of openings) { if ((o.left -= dt) <= 0) { openings.delete(name); continue; } if ((o.wait -= dt) <= 0) { o.wait = o.left > 8 ? 1.5 : 0.8; if (near(o.p, 60)) wink(o, name); } }
      if (paying > 0) { paying -= dt; const c = boss()?.rig?.at?.('payhatch', _q) ?? boss()?.center; if (c && rnd() < dt * 9) { const P = arena(); fx.env(c, P); tokens(fx, 1, c, UP, 1, 1.5, 4, P, 5); } }
    },
    reset() { openings.clear(); falling = new WeakSet(); sift = bleed = paying = wet = 0; },
  };
}
