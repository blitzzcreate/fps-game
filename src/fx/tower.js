// What part five sets off by itself: the hoists, the rolling stacks, bays and drawers, the Chairman, ushers and registrars, boots on lino and carpet, and the sheets that are always on the air in the halls.
// Everything here only listens and takes payloads as they come: missing fields are looked up or done without. Contract: docs/ARCHITECTURE.md section 17, stand-ins in src/stubs (hoists.js, office.js, chairman.js).
import { Vector3 } from 'three';
import { K, T, burst, glow, sparks } from './effects.js';
import { INK, INK_LIGHT } from './coin.js';
import { AMBER, jets, plates } from './town.js';
import { BRASS } from './office.js';
import { clamp } from '../core/math.js';
import { asPlatform, floorUnder, rnd, rr } from './util.js';

const GLINT = [1, 0.86, 0.62], UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), OUT = new Vector3(0, 0, 1), _p = new Vector3(), _q = new Vector3(), _d = new Vector3(), _w = new Vector3();
/** Zones of the Chairman that bleed ink and not sparks. */ const SOFT = /seal|core|governor|gov_|housing|wrist|elbow|lamp|eye/i;
/** A canister that lands says so three times (projectile, explosion, its owner): one burst. */ const CAN = /canister/i;

export function towerReactions(ctx, fx, on) {
  const later = (t, f) => fx.later(t, f), near = (p, d) => ctx.camera.position.distanceToSquared(p) < d * d, five = () => ctx.convoy.train === 5;
  const once = (name, o, d = 2) => { if (!o.pos) return; o.pos = o.pos.clone(); later(0.02, () => { if (!fx.recent(name, o.pos, d)) fx.spawn(name, o); }); };
  const running = (name, p, d) => { for (const e of fx.list) if (e.on && e.name === name && e.pos.distanceToSquared(p) < d * d) return e; return null; };
  const plat = (o) => (o?.vehicle?.toWorld ? o.vehicle : o?.vehicle?.platform?.toWorld ? o.vehicle.platform : null), hall = (id) => asPlatform(ctx, id), stage = () => hall('boardroom');
  const hoistOf = (o) => (o?.hoist && typeof o.hoist === 'object' ? o.hoist : ctx.convoyArt?.hoists?.list?.find((h) => h.platform === o?.platform && h.id === o?.hoist) ?? null), defOf = (h) => h?.def ?? hall(h?.platform)?.def?.hoists?.find((d) => d.id === h?.id) ?? null;
  /** The head of a hoistway in the world: where its sheave hangs. */
  const head = (h, out) => { const d = defOf(h), P = hall(h?.platform); return d && P ? P.toWorld(out.set(d.x, d.y1 + 3.2, d.z)) : null; };

  // ── hoists
  const used = new Set();
  /** Everything that comes with a car being let go, but the crash. */
  const fall = (car, pos) => { const P = plat(car); if (!P) return; if (!running('lift_fall', pos, 2)) fx.spawn('lift_fall', { pos: P.position.clone(), platform: P, dir: UP }); };
  on('lift:release', (e) => {
    const car = e.car, pos = e.pos ?? car?.pos; if (!pos) return; const P = plat(car), n = car?.node;
    if (e.by === 'player' || e.by === undefined) { if (n?.isObject3D) { n.updateWorldMatrix(true, false); _p.setFromMatrixPosition(n.matrixWorld); } else _p.copy(pos).setY(pos.y - 0.55); _d.subVectors(ctx.camera.position, _p).normalize(); fx.spawn('brake_ping', { pos: _p.clone(), normal: _d.clone(), platform: P }); }
    fx.spawn('brake_sparks', { pos, platform: P, scale: 1.2 }); fall(car, pos); const h = head(hoistOf(car), _q); if (h && near(h, 45)) { fx.env(h, null); sparks(fx, K.guide, 14, h, DOWN, 1.1, 2, 9); burst(fx, T.rust, 4, h, DOWN, 0.9, 0.5, 2, 1.6, 0.4); }
  });
  on('lift:land', (e) => { const pos = e.pos ?? e.car?.pos; if (!pos) return; const d = defOf(hoistOf(e.car)); once('lift_crash', { pos, platform: hall(e.platform ?? e.car?.platform), height: d ? d.y1 - d.y0 + 3 : undefined }, 2.5); });
  on('weight:land', (e) => { const pos = e.pos ?? e.weight?.pos; if (pos) once('lift_crash', { pos, platform: hall(e.platform ?? e.weight?.platform), scale: 0.55, height: 5 }, 1); });
  on('lift:stop', (e) => { const p = e.car?.pos; if (!p || !near(p, 22)) return; fx.env(p, null); for (let i = 0; i < 2; i++) { _p.set(p.x + (i ? 1.3 : -1.3), p.y, p.z + rr(-1.2, 1.2)); sparks(fx, K.guide, 4, _p, DOWN, 0.5, 1, 4, 0.8); burst(fx, T.sift, 1, _p, DOWN, 0.5, 0.2, 0.8, 0.9); } });
  on('lift:wind', (e) => { const p = e.car?.pos; if (!p) return; const pos = p.clone(); fx.env(pos, null); for (const q of [1.2, -1.2]) sparks(fx, K.metal, 8, _p.set(pos.x + q, pos.y + 0.1, pos.z), UP, 0.9, 1, 5); burst(fx, T.hallPuff, 8, pos, UP, 1, 0.6, 2.4, 1.6, 1); fx.spawn('hoist_dust', { pos: pos.setY(pos.y + 2), life: 2, length: 2 }); });
  on('weight:launch', (e) => { const w = e.weight, P = plat(w); if (!P) return; fx.spawn('weight_launch', { pos: P.position.clone(), platform: P, dir: UP }); if (e.rider) fx.spawn('speed_lines', { life: 0.7, scale: 0.7 }); });
  on('weight:top', (e) => { const p = e.pos ?? e.weight?.pos; if (p) fx.spawn('weight_top', { pos: p, platform: null }); });
  on('hoist:hold', (e) => { const h = ctx.convoyArt?.hoists?.list?.find((x) => x.platform === (e.platform?.id ?? e.platform) && x.id === e.hoist), c = h?.car?.pos; if (!c || !near(c, 45)) return; fx.spawn('brake_sparks', { pos: c, platform: plat(h.car), scale: e.on ? 1 : 0.5 }); if (e.on) { _p.copy(c).setY(c.y - 0.55); fx.env(_p, null); glow(fx, T.glow, _p, 1.6, 1.4, 0.3, AMBER); } });
  on('hoist:kill', (e) => {
    const h = ctx.convoyArt?.hoists?.list?.find((x) => x.platform === (e.platform?.id ?? e.platform) && x.id === e.hoist), pos = e.pos ?? head(h, _q)?.clone(); if (!pos) return; once('cable_whip', { pos, dir: _d.set(rr(-0.4, 0.4), -1, rr(-0.4, 0.4)).normalize().clone(), platform: hall(e.platform), length: 7, scale: 1.3 }, 3); fx.spawn('hoist_dust', { pos, life: 3, length: 6 });
    if (!h) return; const car = h.car, w = h.weight; if (car && plat(car)) later(0.03, () => { if (car.state === 'falling') fall(car, plat(car).position); }); const W = plat(w); if (W) later(0.03, () => { if (w.state === 'falling') fx.spawn('lift_fall', { pos: W.position.clone(), platform: W, dir: UP, scale: 0.55 }); });
  });

  // ── what else moves in the halls
  on('stack:shut', (e) => { const P = hall(e.platform), c = P?.collider?.(e.name), pos = e.pos ?? (c ? P.toWorld(c.center, new Vector3()) : null); if (!pos || !near(pos, 60)) return; fx.spawn('stack_shut', { pos: _p.copy(pos).setY(floorUnder(ctx.physics, _q.copy(pos).setY(pos.y + 0.6), 4).y).clone(), dir: OUT, platform: P, length: c ? c.half.z * 2 : 6, height: c ? c.half.y * 2 : 3 }); });
  /** The marks on the floor (aisles, bays, drawer lanes, falls) are laid by src/convoy/office; here only dust gives warning. */
  on('stack:warn', (e) => { const P = hall(e.platform), c = P?.collider?.(e.name); if (!e.pos || !near(e.pos, 45)) return; fx.env(e.pos, P); const L = c?.half.z ?? 3; for (const q of [1, -1]) burst(fx, T.sift, 4, _p.set(e.pos.x, e.pos.y + 2.9, e.pos.z + q * L * 0.6), DOWN, 0.4, 0.2, 1, 1.4, 0.8); });
  on('bay:move', (e) => {
    const P = stage(), c = P?.collider?.(e.name); if (!c) return; const pos = P.toWorld(_p.set(c.center.x, c.center.y + c.half.y, c.center.z), new Vector3()), hw = c.half.x, hl = c.half.z, was = levels.get(e.name) ?? 0, to = e.level ?? 0;
    if (e.stage === 'telegraph') { if (near(pos, 40)) { fx.env(pos, P); burst(fx, T.carpetDust, 5, pos, UP, 0.9, 0.4, 1.4, 1.6, hw * 0.8); } }
    else if (e.stage === 'start') { fx.ink.lift(pos, hw, hl); fx.spawn('bay_dust', { pos, platform: P, width: hw * 2, length: hl * 2, up: to >= was }); } else if (e.stage === 'end') { levels.set(e.name, to); fx.spawn('bay_dust', { pos, platform: P, width: hw * 2, length: hl * 2, end: true }); }
  }); const levels = new Map(), stopped = new Set();
  on('drawer:fire', (e) => {
    const P = stage(), c = P?.collider?.(e.name); if (!c) return; const side = Math.sign(c.center.x) || 1, wall = side * (Math.abs(c.center.x) + c.half.x), dir = new Vector3(-side, 0, 0), at = (x, y) => P.toWorld(_p.set(x, y, c.center.z), new Vector3()), stop = () => { const x = c.center.x - side * c.half.x; stopped.add(e.name); fx.spawn('drawer_slam', { pos: at(x, c.center.y), dir, platform: P, length: Math.abs(wall - x) }); };
    if (e.stage === 'telegraph') { const m = at(wall, c.center.y + 0.8); fx.env(m, P); burst(fx, T.hallPuff, 5, m, dir, 0.7, 0.5, 2, 1.3, 0.6); fx.paper.burst(2, m, dir, 0.5, 1, 3, 0.5); }
    else if (e.stage === 'start') { fx.spawn('drawer_slam', { pos: at(wall - side * 0.4, c.center.y), dir, platform: P, stage: 'start' }); stopped.delete(e.name); later(0.4, () => { if (!stopped.has(e.name)) stop(); }); } else if (e.stage === 'out' && !stopped.has(e.name)) stop();
  });

  on('gavel:blow', (e) => { if (!e.pos) return; fx.env(e.pos, stage()); burst(fx, T.hallPuff, 6, e.pos, UP, 0.95, 1, 3.4, 0.8, 0.1); burst(fx, T.chip, 3, e.pos, UP, 0.8, 1.5, 4, 0.8); fx.paper.stir(e.pos, 3.5, 3); });
  /** The blinds run: forty years of dust off the slats of the windows near by. */
  on('blinds:set', () => { const P = stage(); if (!P || !five()) return; let n = 0; for (const c of P.colliders) { if (c.kind !== 'window' || n > 11) continue; const p = P.toWorld(c.center, new Vector3()); if (!near(p, 32)) continue; p.y += c.half.y * 0.8; p.x -= Math.sign(c.center.x) * 0.5; const hz = c.half.z; later(n++ * 0.05, () => { fx.env(p, P); for (let i = 0; i < 4; i++) burst(fx, T.sift, 1, _p.copy(p).setZ(p.z + rr(-hz, hz)), DOWN, 0.3, 0.3, 1.2, 1.9); }); } });

  // ── the Chairman. His own module places what he throws; this adds hurt brass, bursting governors and housings, the opened back and ten seconds of dying.
  const boss = () => ctx.chairman, spot = (name, marker, out) => { const b = boss(), known = b?.rig?.loc?.[name] ?? b?.rig?.nodes?.get?.(name) ?? !b?.rig?.loc, r = known ? b?.rig?.at?.(name, out) : null; if (r?.isVector3) return out.copy(r); const P = stage(); return marker && P?.marker?.(marker) ? P.toWorld(P.marker(marker).pos, out) : null; };
  const centre = (e) => e?.pos ?? boss()?.center ?? spot('chair', 'chairman_eye', new Vector3()), face = (out) => spot('eyes', 'chairman_eye', out) ?? (centre() ? out.copy(centre()) : null), sealAt = (out) => spot('seal', 'chairman_seal', out);
  let bleed = 0, seal = null, death = null;
  /** Somewhere on the Chair. */
  const some = (r, y0, y1, out) => { const c = centre(); return c ? out.set(c.x + rr(-r, r), c.y + rr(y0, y1), c.z + rr(0.5, 1.4)) : null; };
  /** He opens it himself (phase3.js); if he has not, it is done here. The rate is ours: ajar, or open to fire. */
  const openBack = (rate, make = false) => { for (const e of fx.list) if (e.on && e.name === 'seal_open') { e.rate = rate; return; } if (!make) return; const p = sealAt(new Vector3()); if (p) seal = fx.spawn('seal_open', { pos: p, dir: OUT, platform: stage(), scale: 1.3, rate }); }, closeBack = () => { seal?.stop(); seal = null; };
  on('chairman:start', () => { closeBack(); death = null; const c = face(_q); if (!c) return; const pos = c.clone(), P = stage(); /* the shutters come down */ for (let i = 0; i < 4; i++) later(i * 0.12, () => { _p.set(pos.x + rr(-2, 2), pos.y - i * 1.8, pos.z + 0.8); fx.env(_p, P); burst(fx, T.hallSkirt, 5, _p, OUT, 0.9, 1, 4, 1.6, 0.8); sparks(fx, K.flange, 14, _p, OUT, 1, 3, 9, 1.2); }); });
  on('chairman:phase', (e) => {
    const n = e.phase ?? 1; if (n < 2) return; const P = stage(); for (let i = 0; i < 7; i++) later(i * 0.13, () => { const p = some(2, -2.5, 3, _q); if (!p) return; fx.env(p, P); burst(fx, T.hallSkirt, 3, p, OUT, 1, 1.5, 4.5, 1.7, 0.4); sparks(fx, K.brass, 8, p, OUT, 1.2, 2, 8, 1.2); sparks(fx, K.flange, 9, p, OUT, 1.2, 3, 10, 1.2); fx.paper.burst(5, p, OUT, 1, 3, 8, 0.4); }); if (n >= 3) later(1.5, () => { if (boss()?.dying || boss()?.dead) return; openBack(boss()?.staggered ? 1 : 0.4, true); }); else closeBack();
  });
  /** A governor or a housing can be hurt now: it winks, white and warm, for as long as it lies open. */
  const openings = new Map(), wink = (o) => { if (!near(o.p, 60)) return; fx.env(o.p, null); _d.subVectors(ctx.camera.position, o.p).normalize(); _p.copy(o.p).addScaledVector(_d, 0.7); glow(fx, T.rays, _p, 1.1, 9, 0.16, GLINT); glow(fx, T.core, _p, 0.34, 14, 0.14, GLINT); sparks(fx, K.brass, 4, _p, UP, 1.4, 1, 4); };
  on('chairman:open', (e) => { const name = e.name ?? 'seal'; if (!/^seal/.test(name)) { if (e.on === false) openings.delete(name); else if (e.pos) openings.set(name, { p: e.pos.clone(), left: e.time ?? 4, wait: 0 }); return; } if (e.on === false) { if ((boss()?.phase ?? 0) >= 3) openBack(0.4); else closeBack(); } else openBack(1); });
  on('chairman:attack', (e) => {
    const name = e.name ?? '', P = stage(); if (/beam/.test(name) && e.stage === 'telegraph') { const n = Math.ceil((e.time ?? 0.8) / 0.08); for (let i = 0; i < Math.min(n, 24); i++) later(i * 0.08, () => { const c = face(_q); if (!c) return; const a = rnd() * 6.283; _p.set(c.x + Math.cos(a) * 1.7, c.y + Math.sin(a) * 1.7, c.z + 0.4); fx.env(_p, P); glow(fx, T.inkBurst, _p, 0.5 + i * 0.03, 7, 0.1, INK); _d.subVectors(c, _p).normalize(); sparks(fx, K.ink, 3, _p, _d, 0.2, 5, 9); }); }
    else if (/press|stamp|seal_/.test(name) && /^(hit|land|impact)$/.test(e.stage ?? '') && e.pos) once('seal_stamp', { pos: e.pos, platform: P, radius: e.radius ?? 2 }, 2);
  });
  on('chairman:hurt', (e) => {
    if (!e.point || (bleed -= e.amount ?? 10) > 0) return; bleed = 40; const soft = SOFT.test(e.zone ?? ''); fx.env(e.point, null); _d.subVectors(ctx.camera.position, e.point).normalize(); const n = _d;
    if (soft) { sparks(fx, K.ink, 13, e.point, n, 1.2, 2, 9, 1.2); glow(fx, T.inkBurst, e.point, 0.55, 8, 0.08, INK); jets(fx, T.inkJet, 2, e.point, n, 0.6, 2, 6, 0.8); burst(fx, T.inkDrops, 2, e.point, n, 0.8, 2, 5, 0.8); sparks(fx, K.brass, 5, e.point, n, 1.2, 2, 8); } else { sparks(fx, K.armor, 9, e.point, n, 1.2, 3, 10, 1.1); sparks(fx, K.brass, 5, e.point, n, 1.2, 2, 8); burst(fx, T.chip, 2, e.point, n, 0.7, 2, 5, 0.9); }
  });
  on('chairman:part', (e) => {
    if (!e.pos) return; const P = stage(), pos = e.pos.clone(), name = e.name ?? ''; if (/^gov/.test(name)) { pos.y = floorUnder(ctx.physics, _q.copy(pos).setY(pos.y + 0.3), 6).y; return once('governor_burst', { pos, platform: P }, 3); } if (/housing|wrist|elbow|hand/.test(name)) return once('housing_burst', { pos, platform: P }, 3);
    fx.env(pos, P); sparks(fx, K.flange, 40, pos, OUT, 1.4, 4, 14, 1.3); sparks(fx, K.ink, 34, pos, OUT, 1.4, 4, 13, 1.4); glow(fx, T.inkBurst, pos, 2, 10, 0.16, INK); jets(fx, T.inkJet, 7, pos, OUT, 1, 3, 9, 1.7); plates(fx, 6, pos, OUT, 3, 9, 0.4, 0.9, P, BRASS); burst(fx, T.smokePuff, 5, pos, UP, 1, 1, 4, 3.4); fx.paper.burst(12, pos, OUT, 1, 3, 9, 0.4); fx.light(pos, { color: INK_LIGHT, peak: 240, radius: 18, life: 0.24 });
  });
  on('chairman:stagger', (e) => { const b = boss(); if ((b?.phase ?? e.phase ?? 0) >= 3) { if (e.on) openBack(1); else openBack(0.4); } if (!e.on || !centre()) return; const P = stage(); for (let i = 0; i < 6; i++) later(i * rr(0.09, 0.2), () => { const p = some(1.9, -2.5, 3, _q); if (!p) return; fx.env(p, P); sparks(fx, K.ink, 6, p, OUT, 1.4, 2, 8); sparks(fx, K.brass, 6, p, OUT, 1.4, 2, 7); if (i % 2) { burst(fx, T.smokePuff, 2, p, UP, 0.8, 0.6, 2, 2); fx.paper.burst(2, p, OUT, 1, 2, 6, 0.3); } }); });
  on('chairman:dying', () => { if (seal?.alive) { const p = sealAt(_q); if (p) { fx.env(p, stage()); glow(fx, T.inkBurst, p, 3, 10, 0.3, INK); burst(fx, T.inkMist, 8, p, OUT, 1, 2, 5, 2.6, 0.6); } } closeBack(); openings.clear(); death = { t: 0, lamp: 0, cough: 0, sheet: 0, spark: 0, out: fx.tally.lamp_blue_die ?? 0 }; });
  on('chairman:dead', () => { const c = centre()?.clone?.(); death = null; closeBack(); if (!c) return; const P = stage(); fx.env(c, P); burst(fx, T.hallCloud, 10, _q.copy(c).setZ(c.z + 1.4), OUT, 1.2, 2, 9, 1.7, 2.8); for (let i = 0; i < 6; i++) later(0.1 + i * 0.16, () => { const p = some(2.4, -4.5, 3.5, _p); if (!p) return; fx.env(p, P); burst(fx, T.sift, 5, p, DOWN, 0.4, 1, 3, 2.6, 0.7); burst(fx, T.hallPuff, 2, p, OUT, 1, 1, 4, 2.4, 0.4); }); burst(fx, T.hallHang, 6, _q, OUT, 1, 0.8, 2.6, 2.2, 2); sparks(fx, K.brass, 40, _q, OUT, 1.2, 3, 11, 1.3); fx.paper.burst(70, _q, _d.set(0, 0.6, 0.8).normalize(), 0.8, 3, 11, 1.6); fx.paper.stir(c, 18, 5); fx.spawn('smoke_column', { pos: c.clone().setY(c.y + 1.4), platform: P, scale: 0.45, life: 25, color: [0.24, 0.24, 0.26] }); });
  /** The ten seconds: lamps go out round the ring, the tubes empty themselves, sparks under the brass, and every file in the building comes down. */
  function dying(dt) {
    const D = death, P = stage(), t = (D.t += dt); if (t > 13 || !P) { death = null; return; }
    if ((fx.tally.lamp_blue_die ?? 0) !== D.out) D.lamp = 12; // he puts them out himself
    while (D.lamp < 12 && t > 1.8 + D.lamp * 0.6) { const c = face(_q), a = 1.571 - D.lamp * 0.5236; D.lamp++; if (!c) continue; _p.set(c.x + Math.cos(a) * 1.15, c.y + Math.sin(a) * 1.15, c.z + 0.35); fx.spawn('lamp_blue_die', { pos: _p.clone(), normal: OUT, platform: P, scale: 1.2 }); D.out++; }
    while (D.cough < 16 && t > 1.2 + D.cough * 0.52) { D.cough++; const s = P.def.size, side = rnd() < 0.5 ? 1 : -1; P.toWorld(_p.set(side * (s[0] / 2 - rr(3.4, 6)), 11.6, rr(-s[2] / 2 + 8, s[2] / 2 - 18)), _q); _d.set(-side * 0.5, -1, rr(-0.3, 0.3)).normalize(); fx.spawn('tube_cough', { pos: _q.clone(), dir: _d.clone(), platform: P, can: true, count: 6, scale: 1.2 }); }
    if (t > D.spark) { D.spark = t + rr(0.18, 0.4); const p = some(2, -3, 3, _q); if (p) { fx.env(p, P); sparks(fx, K.flange, 12, p, DOWN, 1.4, 1, 7, 1.2); sparks(fx, K.brass, 7, p, DOWN, 1.4, 1, 6); if (rnd() < 0.4) { sparks(fx, K.ink, 12, p, OUT, 1.4, 2, 8, 1.2); glow(fx, T.inkBurst, p, 1, 8, 0.1, INK); burst(fx, T.inkDrops, 4, p, DOWN, 0.9, 1, 4, 1.3); fx.light(p, { color: INK_LIGHT, peak: 110, radius: 14, life: 0.18 }); } if (rnd() < 0.35) burst(fx, T.smokePuff, 3, p, UP, 0.8, 0.6, 2, 2.6); } }
    if (t > 2.5 && t > D.sheet) { D.sheet = t + 0.12; const s = P.def.size; for (let i = fx.count(3); i > 0; i--) { P.toWorld(_p.set(rr(-0.36, 0.36) * s[0], rr(10, 12.6), rr(-0.42, 0.3) * s[2]), _q); fx.paper.spawn(_q, _d.set(rr(-1, 1), rr(-1, 0), rr(-1, 1))); } }
  }

  // ── message canisters
  on('projectile:spawn', (e) => { const p = e.p; if (!CAN.test(p?.kind ?? '') || !near(p.pos, 70)) return; fx.spawn('tube_cough', { pos: p.pos, dir: _d.copy(p.vel).lengthSq() > 0.01 ? _d.normalize().clone() : DOWN }); });
  const landed = { p: new Vector3(), t: -9 }; on('projectile:hit', (e) => { if (!CAN.test(e.p?.kind ?? '') || !e.point) return; landed.p.copy(e.point); landed.t = fx.uniforms.uTime.value; const flat = (e.normal?.y ?? 1) > 0.5; once('canister_burst', { pos: e.point, normal: flat ? UP : e.normal.clone(), platform: e.hit?.platform ?? null, scale: clamp((e.p.splash?.radius ?? 2) / 2, 0.6, 1.6) }, 1.2); });
  /** An explosion that is a canister's (the event does not name its weapon, but it comes right after the hit): true, and the plain fireball stays away. */
  const blast = (e) => { if (!CAN.test(`${e.kind ?? ''} ${typeof e.source === 'string' ? e.source : ''} ${e.weapon ?? ''}`) && !(e.pos && fx.uniforms.uTime.value - landed.t < 0.05 && landed.p.distanceToSquared(e.pos) < 0.25)) return false; if (e.pos) once('canister_burst', { pos: e.pos, normal: UP, platform: asPlatform(ctx, e.platform), scale: clamp((e.radius ?? 2) / 2, 0.6, 1.6) }, 1.2); return true; };
  /** Anything else that goes off takes the paper with it. */
  on('explosion', (e) => { if (five() && e.pos) fx.paper.stir(e.pos, Math.min(14, 3 + (e.radius ?? 4) * 1.6), 7); });

  // ── ushers and registrars
  const ledger = (x, out) => { const n = x?.rig?.node?.('ledger') ?? x?.root?.getObjectByName?.('ledger'); if (n?.isObject3D) { n.updateWorldMatrix(true, false); return out.setFromMatrixPosition(n.matrixWorld); } const r = x?.root; if (!r) return null; r.updateWorldMatrix(true, false); _w.set(0, 0, -1).transformDirection(r.matrixWorld); return out.setFromMatrixPosition(r.matrixWorld).addScaledVector(_w, 0.9); };
  const facing = (x, out) => { const r = x?.root; if (!r) return out.copy(OUT); return out.set(0, 0, -1).transformDirection(r.matrixWorld); }, foot = (p) => p.setY(floorUnder(ctx.physics, _w.copy(p).setY(p.y + 0.5), 4).y + 0.02);
  const plant = (e) => { const x = e.enemy, pos = e.pos?.clone?.() ?? ledger(x, new Vector3()); if (pos) once('ledger_plant', { pos: foot(pos), dir: e.dir?.clone?.() ?? facing(x, new Vector3()), platform: asPlatform(ctx, e.platform) ?? x?.platform }, 2.5); }, broken = (e) => { const pos = e.pos?.clone?.() ?? ledger(e.enemy, new Vector3()); if (pos) once('ledger_break', { pos: pos.setY(Math.max(pos.y, floorUnder(ctx.physics, _w.copy(pos).setY(pos.y + 0.5), 4).y + 0.8)), normal: UP, platform: asPlatform(ctx, e.platform) ?? e.enemy?.platform }, 2.5); };
  on('enemy:ledger', (e) => { if (e.stage === 'plant') plant(e); else if (e.stage === 'break') broken(e); else if (e.stage === 'take' && e.pos) { fx.env(e.pos, asPlatform(ctx, e.platform)); burst(fx, T.hallPuff, 5, foot(_q.copy(e.pos)), UP, 0.95, 0.8, 2.6, 1.1, 0.5); } });
  on('enemy:fire', (e) => {
    const type = e.enemy?.type; if (!e.muzzle || (type !== 'registrar' && type !== 'usher')) return; const dir = e.dir ?? OUT, P = e.enemy.platform; fx.env(e.muzzle, P);
    if (type === 'usher') { if (rnd() < 0.5) sparks(fx, K.brass, 2, e.muzzle, dir, 0.6, 2, 7); return; } /* a punch gun: every round leaves a hole's worth of paper in the air */ burst(fx, T.confetti, 6, e.muzzle, dir, 0.5, 2, 7, 0.8); burst(fx, T.smokePuff, 3, e.muzzle, dir, 0.3, 2, 6, 1.4); sparks(fx, K.enemy, 7, e.muzzle, dir, 0.4, 5, 14);
  });
  on('enemy:death', (e) => {
    if (!e.pos || (e.type !== 'usher' && e.type !== 'registrar')) return; const heavy = e.type === 'registrar', pos = e.pos.clone(); pos.y += heavy ? 1.3 : 0.95; fx.env(pos, asPlatform(ctx, e.platform)); sparks(fx, K.brass, heavy ? 18 : 10, pos, UP, 1.3, 3, 9, 1.1); burst(fx, T.confetti, heavy ? 12 : 4, pos, UP, 1, 2, 6, 1.1, 0.3); fx.paper.burst(heavy ? 26 : 6, pos, UP, 0.9, 2, heavy ? 7.5 : 5, 0.3);
    if (heavy) { plates(fx, 4, pos, UP, 3, 7, 0.3, 0.7, asPlatform(ctx, e.platform), BRASS); burst(fx, T.hallPuff, 6, _q.copy(pos).setY(e.pos.y + 0.1), UP, 0.95, 1.5, 4, 1.8); fx.paper.stir(e.pos, 4, 3); }
  });

  // ── boots. Nothing on lino and marble: only what already lies there gets out of the way.
  on('player:step', (e) => { if (!e.pos) return; if (e.surface === 'carpet' && (e.speed ?? 5) >= 4) { fx.env(e.pos, asPlatform(ctx, e.platform)); burst(fx, T.carpetDust, 1, e.pos, UP, 0.8, 0.2, 0.8, 0.9); } if (five() && (e.speed ?? 5) > 5.5) fx.paper.stir(e.pos, 1.1, 1.5, 0.6); });
  on('player:land', (e) => { if (!e.pos || !five()) return; const v = clamp((e.speed ?? 5) / 9, 0.3, 1.7); fx.paper.stir(e.pos, 1.2 + v, 2.4 * v); if (e.surface === 'carpet') { fx.env(e.pos, asPlatform(ctx, e.platform)); burst(fx, T.carpetDust, 4, e.pos, UP, 0.9, 0.6, 2, 1.4 * v, 0.2); } });

  // ── always
  let drift = 0, dressed = null;
  /** What was dropped before anybody came: it lies there until something stirs it. */
  function litter(P) { const s = P.def.size, o = P.position; for (let i = fx.count(P.id === 'lobby' ? 16 : 44); i > 0; i--) { _p.set(o.x + rr(-0.44, 0.44) * s[0], o.y + rr(1.5, 13), o.z + rr(-0.46, 0.46) * s[2]); fx.paper.lay(_p); } }
  /** A sheet that has come off a gallery somewhere above: near the camera, in the open, high up. */
  function ambient(dt) {
    if ((drift -= dt) > 0) return; const cam = ctx.camera.position, P = fx.paper.hallAt(cam); drift = P?.id === 'lobby' ? 1 : 0.36; if (P && P !== dressed) { dressed = P; litter(P); } if (!P || fx.paper.air > 70 * fx.q) return; const s = P.def.size, o = P.position; _p.set(clamp(cam.x + rr(-13, 13), o.x - s[0] / 2 + 2, o.x + s[0] / 2 - 2), 0, clamp(cam.z + rr(-17, 13), o.z - s[2] / 2 + 2, o.z + s[2] / 2 - 2)); _p.y = Math.min(P.bounds.max.y + o.y - 2.2, cam.y + rr(4, 9)); const f = floorUnder(ctx.physics, _p, 30).y; if (_p.y - f < 3 || Math.hypot(_p.x - cam.x, _p.z - cam.z) < 2) return; fx.paper.spawn(_p, _d.set(rr(-0.4, 0.4), 0, rr(-0.4, 0.4)));
  }
  return {
    blast,
    update(dt) {
      if (dt <= 0 || !five()) return;
      for (const v of ctx.convoy.lifts ?? []) { const P = v.platform ?? v; if (P.enabled) { if (!used.has(P)) { used.add(P); fx.decals.forget(P); } } else used.delete(P); } // the pool hands the same platform out again
      for (const [name, o] of openings) { const q = spot(name, null, _q); if (q) o.p.copy(q); if ((o.left -= dt) <= 0) openings.delete(name); else if ((o.wait -= dt) <= 0) { o.wait = 0.8; wink(o); } }
      if (death) dying(dt); ambient(dt);
    },
    reset() { landed.t = -9; closeBack(); death = null; bleed = drift = 0; dressed = null; levels.clear(); stopped.clear(); openings.clear(); used.clear(); },
  };
}
