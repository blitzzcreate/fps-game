// What part six sets off by itself: props and falls, belts and breakers, the mains, the cage, the bell, tremors, shotfirers and hewers, Number One, the cap lamp, boots on rock salt, and what always hangs in the air down there.
// Everything here only listens and takes payloads as they come: missing fields are looked up or done without. Contract: docs/ARCHITECTURE.md section 18, stand-ins in src/stubs (pit.js, numberone.js).
import { Vector3 } from 'three';
import { HOT, K, T, burst, glow, sparks } from './effects.js';
import { AMBER, jets, plates } from './town.js';
import { ALARM, CARBIDE, IRON, lumps } from './pit.js';
import { TUNGSTEN } from './spots.js';
import { clamp } from '../core/math.js';
import { asPlatform, floorUnder, rnd, rr } from './util.js';

const TRAIN = 6, UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), OUT = new Vector3(0, 0, 1), GLINT = [1, 0.88, 0.68], _p = new Vector3(), _q = new Vector3(), _d = new Vector3(), _w = new Vector3();
/** Zones of Number One that are not armour. */ const SOFT = /drum|core|pump|works|slew|knuckle|housing|lamp|eye/i;

export function pitReactions(ctx, fx, on) {
  let gen = 0, last = 0; const six = () => ctx.convoy.train === TRAIN, art = () => ctx.convoyArt, near = (p, d) => ctx.camera.position.distanceToSquared(p) < d * d, hall = (id) => asPlatform(ctx, id);
  /** Runs only if the pit is still on stage by then, and nothing has been reset. */
  const later = (t, f) => { const g = gen; fx.later(t, () => { if (g === gen) f(); }); };
  const once = (name, o, d = 2, wait = 0.02) => { if (!o.pos) return; o.pos = o.pos.clone(); later(wait, () => { if (!fx.recent(name, o.pos, d)) fx.spawn(name, o); }); };
  const running = (name, p, d) => { for (const e of fx.list) if (e.on && e.name === name && e.pos.distanceToSquared(p) < d * d) return e; return null; };
  const here = () => { if (!six()) return null; const c = ctx.camera.position; return ctx.convoy.trainCars(TRAIN).find((P) => P.enabled && Math.abs(c.z - P.position.z) <= P.size[2] / 2) ?? null; };
  const toCam = (p, out) => out.subVectors(ctx.camera.position, p).normalize();

  // ── props and the roof
  /** A bay in the world: middle of its floor and its size, as the recipes want them. */
  const bay = (id, name) => { const P = hall(id), b = art()?.props?.get?.(id, name) ?? P?.def?.bays?.find((x) => x.id === name), r = b?.rect; if (!P || !r) return null; const roof = b.roof ?? 4.4, floor = b.floor ?? 0.4; return { pos: P.toWorld(new Vector3((r[0] + r[2]) / 2, floor, (r[1] + r[3]) / 2), new Vector3()), platform: P, width: r[2] - r[0], length: r[3] - r[1], height: roof - floor, kind: b.kind, bare: !!(b.def ?? b).bare }; };
  const propsOf = (id, name) => art()?.props?.list?.filter((q) => q.platform === id && q.bay === name) ?? [];
  /** The old districts stand on timber, the face and the pumps on hydraulics. */ const steel = (id) => id === 'face';
  on('prop:ping', (e) => { if (!e.pos) return; once('prop_ping', { pos: e.pos, normal: toCam(e.pos, _d).clone(), platform: hall(e.platform) }, 1); });
  on('roof:warn', (e) => {
    const b = bay(e.platform, e.bay); if (!b) return; const time = e.time ?? 0.7; for (const q of propsOf(e.platform, e.bay)) if (q.pos && near(q.pos, 60)) once('prop_kick', { pos: q.pos, dir: _d.subVectors(q.pos, b.pos).setY(0).normalize().clone(), height: b.height, platform: b.platform, hydraulic: steel(e.platform) }, 1);
    later(0.02, () => { if (!running('roof_dust', b.pos, 1.5)) fx.spawn('roof_dust', { ...b, life: time }); }); later(time, () => { const s = art()?.props?.get?.(e.platform, e.bay)?.state; if ((s === undefined || s === 'falling' || s === 'warn') && !fx.recent('roof_drop', b.pos, 1.5)) fx.spawn('roof_drop', b); });
  });
  on('roof:fall', (e) => { const b = bay(e.platform, e.bay) ?? (e.pos ? { pos: e.pos, platform: hall(e.platform), kind: e.kind } : null); if (b) once('roof_fall', b, 2); });
  on('fall:clear', (e) => { const b = bay(e.platform, e.bay); if (b && near(b.pos, 70)) once('fall_slump', { ...b, by: e.by }, 2); });
  /** The roof is jacked back and the prop set. */
  on('roof:set', (e) => { const b = bay(e.platform, e.bay); if (!b || !near(b.pos, 50)) return; for (const e of fx.list) if (e.on && e.name === 'roof_settle' && e.pos.distanceToSquared(b.pos) < 1) e.finish(); for (const q of propsOf(e.platform, e.bay)) { fx.env(q.pos, b.platform); for (const y of [0.1, b.height - 0.2]) { _p.copy(q.pos).setY(q.pos.y + y); sparks(fx, K.flange, 10, _p, y < 1 ? UP : DOWN, 1, 2, 7, 1.1); burst(fx, T.rockPuff, 3, _p, y < 1 ? UP : DOWN, 1, 0.8, 2.6, 1.4, 0.1); } } });
  on('subside', (e) => { if (!six()) return; const c = ctx.camera.position, k = e.strength ?? 0.5; fx.spawn('subside_dust', { pos: c.clone(), platform: here(), strength: k, seconds: e.seconds ?? 2 }); if (k > 0.6) { fx.env(c, null); burst(fx, T.trickle, 3, _p.copy(c).setY(c.y + 1.8), DOWN, 0.3, 0.3, 1, 1, 1.2); } });

  // ── belts and breakers
  const beltOf = (e) => art()?.belts?.get?.(e.platform, e.id) ?? null;
  /** Ends of a belt in the world, in the order of its points. */
  const ends = (b) => { const P = hall(b.platform), m = b.pts; return P && m ? [new Vector3(m[0][0], b.y, m[0][1]), new Vector3(m.at(-1)[0], b.y, m.at(-1)[1])].map((v) => P.toWorld(v, v)) : null; };
  const across = (a, b) => { const c = ctx.camera.position, l = _w.subVectors(b, a), t = clamp(_q.subVectors(c, a).dot(l) / Math.max(1e-3, l.lengthSq()), 0, 1); return _q.copy(a).addScaledVector(l, t).distanceTo(c); };
  on('belt:set', (e) => { if (!e.pos || !near(e.pos, 55)) return; const P = hall(e.platform), box = P?.collider?.(P.def?.belts?.find((x) => x.id === e.id)?.switch), pos = box ? P.toWorld(box.center, new Vector3()) : e.pos.clone().setY(e.pos.y + 1.3), n = e.pos.clone().sub(pos).setY(0); if (n.lengthSq() < 0.01) n.copy(OUT); n.normalize(); if (box) pos.addScaledVector(n, 0.25); fx.spawn('switch_spark', { pos, normal: n, platform: P }); });
  on('belt:state', (e) => { if (e.state !== 'stopping' && e.state !== 'starting') return; const b = beltOf(e), E = b && ends(b); if (!E || across(E[0], E[1]) > 40) return; if (e.state === 'stopping') once('belt_reverse', { pos: E[0], to: E[1], platform: hall(e.platform) }, 1); });
  on('breaker:feed', (e) => { const b = beltOf(e), E = b && ends(b), pos = e.pos ?? E?.[1]; if (!pos || !near(pos, 60)) return; const dir = E ? _d.subVectors(E[1], E[0]).setY(0).normalize().clone() : OUT; once('breaker_feed', { pos: pos.clone().setY((b?.y ?? pos.y - 1) + 0.3 + (b ? hall(b.platform)?.position.y ?? 0 : 0)), dir, platform: hall(e.platform), what: e.enemy ? 'robot' : e.player ? 'player' : 'salt', scale: e.player && !e.enemy ? 0.7 : 1 }, 1.5); });

  // ── the mains and the lamps
  on('lights:set', (e) => { const P = hall(e.platform); if (!P || !six()) return; const box = P.collider?.('main_box') ?? null, pos = box ? P.toWorld(box.center, new Vector3()) : P.position.clone(); if (box && near(pos, 45)) fx.spawn('switch_spark', { pos: _p.copy(pos).addScaledVector(toCam(pos, _d), 0.3).clone(), normal: toCam(pos, _d).clone(), platform: P, scale: 1.2 }); if (Math.abs(ctx.camera.position.z - P.position.z) > P.size[2] / 2 + 25) return; once(e.on ? 'main_on' : 'main_off', { pos, platform: P, seconds: e.seconds }, 200); });
  /** The cap lamp: seen from under its own brim. On, the dust in front jumps out of the dark; off, the wire is still red for a moment. */
  on('player:lamp', (e) => { const cam = ctx.camera; if (e.has === false && !e.on) return; _d.set(0, 0, -1).applyQuaternion(cam.quaternion); _w.set(0, 1, 0).applyQuaternion(cam.quaternion); _p.copy(cam.position).addScaledVector(_d, 0.75).addScaledVector(_w, 0.42); fx.E.reset(); if (e.on) { glow(fx, T.glow, _p, 0.55, 1, 0.1, TUNGSTEN); if (fx.pit > 0) for (let i = fx.count(26); i > 0; i--) { _q.set(rr(-0.32, 0.32), rr(-0.24, 0.24), -1).applyQuaternion(cam.quaternion).multiplyScalar(rr(1, 6)).add(cam.position); fx.puffs.emit(T.mote, _q.x, _q.y, _q.z, rr(-0.1, 0.1), rr(-0.05, 0.05), rr(-0.1, 0.1), fx.E, 1); } } else glow(fx, T.filament, _p, 0.34, 0.8, 0.3); });

  // ── the cage, the bell
  let cage = null; const deck = () => { const v = art()?.cage?.vehicle; return v?.toWorld ? v : v?.platform ?? null; };
  on('cage:move', (e) => { const P = deck(); cage?.stop(); cage = null; if (!P) return; const pos = P.position.clone(); fx.env(pos, null); for (const q of [1.25, -1.25]) { _p.set(pos.x + q, pos.y + 0.1, pos.z); sparks(fx, K.guide, 10, _p, UP, 0.9, 1.5, 7); } burst(fx, T.rust, 3, pos, UP, 1, 0.4, 1.6, 1.6, 1); cage = fx.spawn('cage_sparks', { pos, platform: P, dir: UP, life: (e.seconds ?? 14) + 0.5 }); });
  on('cage:stop', () => { cage?.stop(); cage = null; const P = deck(); if (P) once('cage_land', { pos: P.position, platform: P }, 2); });
  on('bell:pull', (e) => { const p = e.pos?.clone(); if (!p) return; const o = spot(['horn', 'bell'], null, new Vector3()) ?? p.setY(p.y + 2.1); fx.spawn('bell_ring', { pos: o, platform: hall('face'), scale: 2 }); });

  // ── shotfirers and hewers
  const at = (e, names, y, out) => { for (const n of names) { const o = e.enemy?.rig?.node?.(n) ?? e.enemy?.root?.getObjectByName?.(n); if (o?.isObject3D) { o.updateWorldMatrix(true, false); return out.setFromMatrixPosition(o.matrixWorld); } } const r = e.enemy?.root; if (!r) return null; r.updateWorldMatrix(true, false); return out.setFromMatrixPosition(r.matrixWorld).setY(r.getWorldPosition(_w).y + y); };
  const facing = (x, out) => { const r = x?.root; if (!r) return out.copy(OUT); r.updateWorldMatrix(true, false); return out.set(0, 0, -1).transformDirection(r.matrixWorld); };
  on('enemy:telegraph', (e) => {
    const type = e.enemy?.type; if (type === 'shotfirer' && e.kind === 'charge') { const p = e.pos ?? at(e, ['charge', 'hand_r', 'muzzle'], 1.1, _p); if (!p) return; const pos = p.clone(), P = e.enemy.platform, n = Math.ceil((e.time ?? 0.8) / 0.16); for (let i = 0; i < n; i++) later(i * 0.16, () => { if (e.enemy.alive === false) return; fx.env(pos, P); sparks(fx, K.flange, 5, pos, UP, 1.4, 1, 5); glow(fx, T.rays, pos, 0.35, 8, 0.06, ALARM); }); }
    if (type === 'hewer' && e.kind === 'fire') { const n = Math.ceil((e.time ?? 0.4) / 0.05); for (let i = 0; i < n; i++) later(i * 0.05, () => { const p = at(e, ['head', 'muzzle'], 1.2, _p); if (!p || e.enemy.alive === false) return; fx.env(p, e.enemy.platform); sparks(fx, K.picks, 6, p, UP, 1.6, 2, 7, 1.1); glow(fx, T.rays, p, 0.4 + 0.08 * i, 9, 0.06, HOT); if (i % 3 === 0) fx.light(p, { color: HOT, peak: 12 + 6 * i, radius: 8, life: 0.12 }); }); }
  });
  /** A charge on a prop: stage plant, off (shot off, it falls), dud (and goes off on the floor), blow. Its owner draws the blink and the burst as well: whoever is first. */
  on('enemy:blast', (e) => { if (!e.pos) return; const P = asPlatform(ctx, e.platform) ?? e.enemy?.platform, s = e.stage ?? ''; if (s === 'plant') { const pos = e.pos.clone(); later(0.02, () => { if (!running('charge_blink', pos, 1)) fx.spawn('charge_blink', { pos, platform: P, life: e.time ?? 1.6 }); }); return; } running('charge_blink', e.pos, 1.2)?.finish(); if (s === 'off') { fx.env(e.pos, P); sparks(fx, K.flange, 14, e.pos, UP, 1.4, 2, 7); glow(fx, T.rays, e.pos, 0.7, 9, 0.07, HOT); } else if (s === 'dud' || s === 'blow') once('charge_burst', { pos: e.pos, normal: UP, platform: P, dud: s === 'dud' }, 1.2); });
  on('enemy:fire', (e) => { if (!e.muzzle) return; const type = e.enemy?.type, dir = e.dir ?? OUT, P = e.enemy?.platform; if (type === 'hewer') { if (/melee|swing|cutter/.test(e.weapon ?? '')) { fx.env(e.muzzle, P); sparks(fx, K.picks, 22, e.muzzle, dir, 0.9, 4, 12, 1.3); return; } once('muzzle_hewer', { pos: e.muzzle, dir: dir.clone(), platform: P }, 1.5); } else if (type === 'shotfirer') { fx.env(e.muzzle, P); sparks(fx, K.red, 8, e.muzzle, dir, 0.6, 2, 7); burst(fx, T.smokeThin, 2, e.muzzle, dir, 0.4, 0.6, 2, 1.6); } });
  /** The floodlight of a hewer goes out. */
  const lampOut = (e) => { const p = e.pos ?? e.point ?? at(e, ['lamp', 'flood', 'eye'], 2, _p); if (p) once('lamp_break', { pos: p, normal: facing(e.enemy, _d).clone(), platform: e.enemy?.platform }, 1.2); };
  on('enemy:part', (e) => { if (e.enemy?.type === 'hewer' && /lamp|flood/.test(e.name ?? e.part ?? '')) lampOut(e); }); on('enemy:lamp', (e) => { if (e.on === false || e.broken) lampOut(e); });
  on('enemy:death', (e) => {
    if (!e.pos || (e.type !== 'shotfirer' && e.type !== 'hewer')) return; const P = asPlatform(ctx, e.platform), pos = e.pos.clone(), heavy = e.type === 'hewer'; pos.y += heavy ? 1 : 0.8; fx.env(pos, P); const c = running('charge_blink', pos, 1); if (c) c.finish();
    burst(fx, T.rockPuff, heavy ? 7 : 3, _q.copy(e.pos).setY(e.pos.y + 0.1), UP, 0.95, 1, 3.4, 1.8); if (!heavy) { sparks(fx, K.red, 16, pos, UP, 1.4, 2, 8, 1.1); plates(fx, 2, pos, UP, 2, 6, 0.15, 0.3, P, IRON); return; }
    plates(fx, 6, pos, UP, 3, 8, 0.35, 0.8, P, IRON); jets(fx, T.grease, 6, pos, UP, 1.1, 3, 8, 1.4, 0.2); burst(fx, T.oilSmoke, 5, pos, UP, 1, 1, 3, 1.9, 0.4); fx.light(pos, { color: [1, 0.62, 0.3], peak: 180, radius: 15, life: 0.34 });
    // the head runs on for a moment, then only drips
    const f = facing(e.enemy, new Vector3()), h = pos.clone().addScaledVector(f, 1.5); for (let i = 0; i < 14; i++) later(0.1 + i * 0.11, () => { fx.env(h, P); const u = 1 - i / 15; sparks(fx, K.picks, 16 * u, h, UP, 1.5, 2, 4 + 9 * u, 1.3); if (i % 3 === 0) { glow(fx, T.rays, h, 1.1 * u, 9, 0.07, HOT); fx.light(h, { color: HOT, peak: 44 * u, radius: 10, life: 0.16 }); } }); fx.spawn('smoke_column', { pos, platform: P, scale: 0.4, life: 7, color: [0.1, 0.1, 0.1] });
  });

  // ── sticks. A stick that lands says so twice (projectile and explosion): one burst.
  const landed = { p: new Vector3(), t: -9, k: 1 }; on('projectile:hit', (e) => { if (!e.point) return; const kind = e.p?.kind; if (kind === 'stick') { landed.p.copy(e.point); landed.t = fx.uniforms.uTime.value; once('stick_burst', { pos: e.point, normal: (e.normal?.y ?? 1) > 0.5 ? UP : e.normal.clone(), platform: e.hit?.platform ?? null, scale: clamp((e.p.splash?.radius ?? 3) / 3, 0.6, 1.5) }, 1.2); } else if (kind === 'block') once('block_land', { pos: e.point, normal: UP, platform: e.hit?.platform ?? null, scale: clamp(e.p.scale ?? 1, 0.5, 1.6) }, 1.6, 0.05); else if (kind === 'chip' && near(e.point, 30)) { fx.env(e.point, e.hit?.platform ?? null); const n = e.normal ?? UP; burst(fx, T.rockGrit, 3, e.point, n, 0.7, 1.5, 5, 0.5); burst(fx, T.rockPuff, 1, e.point, n, 0.6, 0.8, 2.6, 1); sparks(fx, K.crystal, 4, e.point, n, 0.9, 2, 7); } });
  /** An explosion that is a stick's or a charge's: true, and the plain fireball stays away. */
  const blast = (e) => { const s = `${e.kind ?? ''} ${typeof e.source === 'string' ? e.source : ''} ${e.weapon ?? ''}`, mine = /\bstick\b|charge/.test(s); if (!mine && !(e.pos && fx.uniforms.uTime.value - landed.t < 0.05 && landed.p.distanceToSquared(e.pos) < 0.3)) return false; if (e.pos) once(/charge/.test(s) ? 'charge_burst' : 'stick_burst', { pos: e.pos, normal: UP, platform: asPlatform(ctx, e.platform), scale: clamp((e.radius ?? 3) / 3, 0.6, 1.5) }, 1.2); return true; };

  // ── Number One. His own module places what he throws and hits; this adds hurt iron, bursting pumps and housings, the choked drum, and ten seconds of a machine running down.
  const boss = () => ctx.numberone, stage = () => hall('face'), spot = (names, marker, out) => { const r = boss()?.rig; for (const n of names) { const v = (r?.loc && !r.loc[n] && !r.get?.(n)) ? null : r?.at?.(n, out); if (v?.isVector3 && isFinite(v.x)) return v === out ? out : out.copy(v); } const P = stage(), m = marker && P?.def?.markers?.some((x) => x.name === marker); return m ? P.toWorld(P.marker(marker).pos, out) : null; };
  const drum = (out) => spot(['drum_c', 'drum'], 'numberone_drum', out), eye = (out) => spot(['eyes'], 'numberone_eye', out), centre = (e) => e?.pos ?? boss()?.center ?? eye(new Vector3());
  /** Somewhere on the front of the face. */ const front = (out) => { const P = stage(); return P ? P.toWorld(out.set(rr(-19, 19), rr(1, 9.4), -28.2 + rr(0, 0.5)), out) : null; };
  let bleed = 0, choke = null, death = null;
  const stopChoke = () => { choke?.stop(); choke = null; }, startChoke = () => { const p = drum(new Vector3()); if (!p || (boss()?.phase ?? 3) < 3) return; if (running('drum_choke', p, 3) || choke?.alive) return; choke = fx.spawn('drum_choke', { pos: p.clone(), dir: OUT, platform: stage(), length: 3.4, radius: 1, life: 30 }); };
  const shiver = (n, k) => { for (let i = 0; i < n; i++) later(i * 0.07, () => { const p = front(_p); if (!p) return; fx.env(p, stage()); burst(fx, T.trickle, 3, p, DOWN, 0.5, 0.4, 2, 1.8 * k, 0.4); burst(fx, T.wallDust, 1, p, OUT, 0.9, 1, 3.4, 0.8 * k); if (i % 2) sparks(fx, K.picks, 9, p, OUT, 1.1, 2, 9, 1.2); }); };
  on('numberone:start', () => { stopChoke(); death = null; shiver(16, 1.2); const p = drum(_q)?.clone(); if (p) later(0.4, () => fx.spawn('drum_sparks', { pos: p, dir: OUT, platform: stage(), length: 3.4, life: 1.4 })); });
  on('numberone:phase', (e) => { const n = e.phase ?? 1; stopChoke(); openings.clear(); if (n < 2) return; shiver(20, 1.4); const p = drum(_q)?.clone(); if (n >= 3 && p) { fx.env(p, stage()); jets(fx, T.grease, 6, p, OUT, 1, 3, 8, 1.6, 0.5); later(0.3, () => fx.spawn('drum_sparks', { pos: p, dir: OUT, platform: stage(), length: 3.4, life: 1.8 })); } });
  /** A pump, a housing: it can be hurt now, and winks for as long as it can. The drum has its own fire. */
  const openings = new Map(), wink = (o) => { if (!near(o.p, 60)) return; fx.env(o.p, null); toCam(o.p, _d); _w.copy(o.p).addScaledVector(_d, 0.8); glow(fx, T.rays, _w, 1, 9, 0.16, GLINT); glow(fx, T.core, _w, 0.32, 13, 0.14, GLINT); sparks(fx, K.brass, 4, _w, UP, 1.4, 1, 4); };
  on('numberone:open', (e) => { const name = e.name; if (!name || name === 'drum') return; if (e.on === false) openings.delete(name); else if (e.pos) openings.set(name, { p: e.pos.clone(), left: e.time ?? 3, wait: 0 }); });
  /** It holds a prop so that nobody can drop it: clamps bite, or let go. */
  on('numberone:lock', (e) => { if (!e.pos || !near(e.pos, 45)) return; for (const q of propsOf('face', e.bay)) { _p.copy(q.pos).setY(q.pos.y + 1.3); fx.env(_p, stage()); sparks(fx, K.flange, e.on ? 14 : 6, _p, UP, 1.5, 1.5, 6); glow(fx, T.rays, _p, e.on ? 0.7 : 0.4, 8, 0.07, e.on ? ALARM : AMBER); } });
  on('numberone:hurt', (e) => {
    if (!e.point || (bleed -= e.amount ?? 10) > 0) return; bleed = 40; const n = toCam(e.point, _d); fx.env(e.point, null); if (SOFT.test(e.zone ?? '')) { sparks(fx, K.flange, 16, e.point, n, 1.2, 3, 11, 1.2); sparks(fx, K.brass, 6, e.point, n, 1.2, 2, 8); glow(fx, T.rays, e.point, 0.8, 9, 0.07, HOT); burst(fx, T.oil, 3, e.point, n, 0.8, 2, 5, 1.4); fx.light(e.point, { color: HOT, peak: 14, radius: 7, life: 0.1 }); } else { sparks(fx, K.armor, 9, e.point, n, 1.2, 3, 10, 1.1); burst(fx, T.chips, 2, e.point, n, 0.7, 2, 5, 0.9); }
  });
  on('numberone:part', (e) => {
    const name = e.name ?? ''; openings.delete(name); const pos = (e.pos ?? spot([name], name, new Vector3()))?.clone(); if (!pos) return; const P = stage(); if (/pump|works/.test(name)) { pos.y = floorUnder(ctx.physics, _q.copy(pos).setY(pos.y + 0.3), 6).y; return once('pump_burst', { pos, platform: P }, 3); } if (/lamp|crown/.test(name)) return once('lamp_break', { pos, normal: OUT, platform: P, color: CARBIDE, scale: /crown|big/.test(name) ? 1.8 : 1.3 }, 2); once('housing_burst', { pos, platform: P }, 2.5);
  });
  on('numberone:stagger', (e) => { if (!e.on) return stopChoke(); shiver(8, 1); later(0.03, startChoke); });
  /** Boom heads. A strike comes down at one end of its lane and is dragged along it (`from`, `to` in the telegraph); robbing, it goes into a pillar. The rest of an attack is drawn by its owner. */
  const lanes = new Map(), bite = (pos, k, n) => { const P = stage(); fx.env(pos, P); jets(fx, T.rockJet, 7 * k, pos, n, 0.9, 4, 10, 1.6 * k, 0.2); burst(fx, T.wallDust, 6 * k, pos, n, 1, 1.5, 6, k, 0.4); burst(fx, T.rockGrit, 7 * k, pos, n, 0.9, 3, 9, 1.2 * k, 0.3); lumps(fx, 7 * k, pos, n, 1, 3, 8, 1.4, 3.6, P); sparks(fx, K.picks, 38 * k, pos, n, 1.1, 4, 14, 1.5); glow(fx, T.rays, pos, 1.8 * k, 10, 0.09, HOT); fx.light(pos, { color: HOT, peak: 85 * k, radius: 13, life: 0.24 }); };
  on('numberone:attack', (e) => {
    const name = e.name ?? '', key = e.boom ?? 'l'; if (name === 'strike' && e.stage === 'telegraph') { if (e.from && e.to) lanes.set(key, [e.from.clone(), e.to.clone()]); return; } if (e.stage !== 'start' || !e.pos) return;
    if (name === 'rob') { const pos = e.pos.clone(); bite(pos, 1, toCam(pos, _d).clone()); } else if (name === 'strike') { const L = lanes.get(key) ?? [e.pos.clone(), e.pos.clone()], T0 = e.time ?? 0.36; lanes.delete(key); for (let i = 0; i < 5; i++) later(0.1 + (T0 - 0.1) * i / 4, () => { _q.lerpVectors(L[0], L[1], i / 4); bite(_q.clone(), i ? 0.5 : 0.9, UP); }); }
  });
  /** Its bell: dust off it with every stroke. */
  on('numberone:bells', (e) => { const p = e.pos?.clone() ?? spot(['horn', 'bell'], null, new Vector3()) ?? spot([], 'signal', new Vector3())?.setY((stage()?.position.y ?? 0) + 3); if (!p) return; const g = Array.isArray(e.pattern) ? e.pattern : [e.count ?? 1]; let t = 0; for (const n of g) { for (let i = 0; i < Math.min(9, n); i++) { later(t, () => fx.spawn('bell_ring', { pos: p, platform: stage(), scale: 2 })); t += 0.55; } t += 0.6; } });
  on('numberone:dying', () => { stopChoke(); openings.clear(); death = { t: 0, next: 0, dust: 0, sparks: drum(new Vector3()) }; shiver(22, 1.5); });
  on('numberone:dead', () => { death = null; stopChoke(); const p = drum(_q)?.clone(); if (!p) return; const P = stage(); fx.env(p, P); burst(fx, T.roofHang, 7, p, OUT, 1.2, 0.5, 2, 1.6, 4); fx.spawn('smoke_column', { pos: p.setY(p.y + 1), platform: P, scale: 0.4, life: 24, color: [0.14, 0.14, 0.14] }); });
  /** The drum runs down: a sheet of sparks that gets thinner, slower and redder; dust out of every chock as it settles. */
  function dying(dt) { const D = death, t = (D.t += dt), u = clamp(1 - t / 6.5, 0, 1), P = stage(); if (t > 11 || !P) { death = null; return; } if (D.sparks && u > 0 && t > D.next) { D.next = t + 0.05 + 0.16 * (1 - u); _p.copy(D.sparks); _p.x += rr(-1.7, 1.7); _p.y += rr(-0.3, 0.9); fx.env(_p, P); _d.set(rr(-0.2, 0.2), rr(0.2, 0.8), 1).normalize(); sparks(fx, K.picks, 5 + 15 * u, _p, _d, 0.5, 1, 3 + 11 * u, 1.3); if (rnd() < 0.3) { glow(fx, T.rays, _p, 0.5 + 0.8 * u, 9, 0.06, HOT); fx.light(_p, { color: HOT, peak: 12 + 60 * u, radius: 12, life: 0.16 }); } if (rnd() < 0.3) burst(fx, T.oilSmoke, 1, _p, UP, 0.8, 0.6, 1.8, 1.6); } if (t > D.dust && t < 9) { D.dust = t + 0.13; const p = front(_p); if (p) { fx.env(p, P); burst(fx, T.trickle, 3, p, DOWN, 0.4, 0.4, 2, 2, 0.5); if (rnd() < 0.25) burst(fx, T.rockPuff, 2, p, OUT, 0.9, 0.6, 2, 2); } } }

  // ── boots
  on('player:step', (e) => { if (!e.pos || (e.surface !== 'rocksalt' && e.surface !== 'rubble') || (e.speed ?? 5) < 2.5) return; fx.env(e.pos, asPlatform(ctx, e.platform)); fx.spawn('salt_scuff', { pos: e.pos, scale: e.surface === 'rubble' ? 1.2 : 0.75 }); });
  on('player:land', (e) => { if (!e.pos || (e.surface !== 'rocksalt' && e.surface !== 'rubble')) return; const v = clamp((e.speed ?? 5) / 9, 0.3, 1.7); fx.spawn('salt_scuff', { pos: e.pos, scale: 2.2 * v }); if (v > 0.8) { fx.env(e.pos, asPlatform(ctx, e.platform)); burst(fx, T.roofHang, 1, _p.copy(e.pos).setY(e.pos.y + 0.3), UP, 1, 0.2, 0.6, 0.5 * v); } });

  // ── always: motes and glitter where the light is, dust along the belts that run, the breakers, a thread of fines now and then
  let motes = null, glitter = null, scan = 0, tick = 0; const lines = new Map(), off = (h) => { h?.stop(); return null; };
  const hush = () => { motes = off(motes); glitter = off(glitter); for (const L of lines.values()) { L.dust?.stop(); L.mouth?.stop(); } lines.clear(); };
  function belts() {
    const list = art()?.belts?.list; if (!list) return; for (const b of list) {
      const key = `${b.platform}:${b.id}`, P = hall(b.platform), v = art().belts.speedAt?.(b.platform, b.id) ?? 0, L = lines.get(key), E = P?.enabled && Math.abs(v) > 0.3 ? ends(b) : null, d = E ? across(E[0], E[1]) : 1e9; if (!E || d > 26) { if (L) { L.dust?.stop(); L.mouth?.stop(); lines.delete(key); } continue; }
      const dir = Math.sign(v), rate = Math.min(1.3, Math.abs(v) / 5); if (L && L.dir === dir) { L.dust?.set({ rate }); L.mouth?.set({ rate }); continue; } if (L) { L.dust?.stop(); L.mouth?.stop(); } const [a, z] = dir > 0 ? E : [E[1], E[0]], n = _d.subVectors(z, a).setY(0).normalize().clone(), feeds = dir > 0 && (b.def?.end ?? 'breaker') === 'breaker';
      lines.set(key, { dir, dust: fx.spawn('belt_dust', { pos: a, to: z, platform: P, rate, speed: Math.abs(b.speed ?? 5) }), mouth: feeds && near(z, 34) ? fx.spawn('breaker_dust', { pos: z.clone().addScaledVector(n, -0.8).setY(z.y + 0.25), dir: n, platform: P, rate }) : null });
    }
  }
  function ambient(dt) {
    const P = here(), quiet = fx.pit < 0.5 || !P; if ((scan -= dt) <= 0) { scan = 0.3; belts(); } if (quiet) { motes = off(motes); glitter = off(glitter); return; } const lamp = !!ctx.player?.lamp?.on, main = level() > 0.2;
    if (lamp || main) { if (!motes?.alive) motes = fx.spawn('dust_motes', { pos: ctx.camera.position }); motes.set({ rate: lamp ? 1 : 0.6 }); } else motes = off(motes); if (lamp || main) { if (!glitter?.alive) glitter = fx.spawn('salt_glitter', { pos: ctx.camera.position }); glitter.set({ rate: lamp ? 1 : 0.5 }); } else glitter = off(glitter);
    if ((tick -= dt) <= 0) { tick = rr(1.6, 5); fx.spawn('roof_trickle', { pos: ctx.camera.position, life: 0.45, rate: 0.7, radius: 12 }); } // the salt works all the time
  }
  /** How far the main of the district with the camera in it is on, 0..1. */
  function level() { const P = here(), m = P && art()?.lights?.mains?.find((x) => x.platform === P.id); return m ? m.level ?? +m.on : 0; }
  const reset = () => { gen++; hush(); cage?.stop(); cage = null; stopChoke(); openings.clear(); lanes.clear(); death = null; bleed = 0; landed.t = -9; scan = tick = 0; };
  return { blast, level, /** The stage changes: nothing planned down here may play on the next one. */ leave: () => { reset(); if (last === TRAIN) { for (const q of fx.queue) q.fn = () => {}; for (const e of fx.list) if (e.on && !e.platform?.enabled) e.finish(); } last = ctx.convoy.train; }, update(dt) { if (dt <= 0 || !six()) return; if (fx.auto) ambient(dt); else if (motes || glitter || lines.size) hush(); if (death) dying(dt); for (const [name, o] of openings) { const q = spot([name], null, _q); if (q) o.p.copy(q); if ((o.left -= dt) <= 0) openings.delete(name); else if ((o.wait -= dt) <= 0) { o.wait = o.left > 9 ? 1.5 : 0.8; wink(o); } } }, reset };
}
