// What part two sets off by itself: ladles, presses, robots that burn, the Auditor, fire on the player. Everything here only listens.
import { Vector3 } from 'three';
import { K, T, burst, glow, sparks } from './effects.js';
import { SLAG, flameChunks } from './foundry.js';
import { clamp } from '../core/math.js';
import { asPlatform, floorUnder, rr } from './util.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), _p = new Vector3(), _q = new Vector3(), _l = new Vector3();
/** Body size of what can burn: radius, height. */
const BODY = { drudge: [0.4, 1.7], skitter: [0.45, 0.7], bulwark: [0.75, 2.3], wasp: [0.4, 0.5], lancer: [0.4, 1.9], stoker: [0.65, 2.1], thumper: [0.6, 1.3], mender: [0.35, 0.4], lineman: [0.4, 1.7], bailiff: [0.7, 2.1], usher: [0.38, 1.7], registrar: [0.7, 2.1], rigger: [0.38, 1.7], adjuster: [0.7, 2.1] };
const HOT_WEAPON = /^(slag|pour|flame|fire|crucible|curtain|auditor_flame|auditor_pour)$/;

export function reactions(ctx, fx, on) {
  const fires = new Map(), slag = new Map(), later = (t, f) => fx.later(t, f);
  /** Is this world point in a trough of slag? */
  function inSlag(P, p, up = 0.6) { if (!P?.colliders) return false; let L = slag.get(P); if (!L) slag.set(P, (L = P.colliders.filter((c) => c.kind === 'slag' || c.def?.kind === 'slag'))); if (!L.length) return false; P.toLocal(p, _l); for (const c of L) { const a = c.aabb; if (_l.x > a.min.x && _l.x < a.max.x && _l.z > a.min.z && _l.z < a.max.z && _l.y > a.min.y - 0.3 && _l.y < a.min.y + up) return true; } return false; }
  /** Set a machine on fire for `seconds`; calling it again keeps it burning. Works with anything that has a `root` in the scene. */
  function ignite(enemy, seconds = 2) {
    const root = enemy?.root; if (!root?.parent) return null; const f = fires.get(enemy); if (f?.alive) { f.set({ life: seconds }); return f; } if (fires.size > 40) for (const [k, h] of fires) if (!h.alive) fires.delete(k);
    root.updateWorldMatrix(true, false); const [r, h] = BODY[enemy.type] ?? [0.5, 1.5]; const n = fx.spawn('burning', { node: root, radius: r, length: h, life: seconds }); fires.set(enemy, n); return n;
  }
  const near = (list, p, get, d) => { for (const x of list) { const c = get(x); if (c && Math.abs(c.x - p.x) < d && Math.abs(c.z - p.z) < d && Math.abs(c.y - p.y) < 2) return x; } return null; };
  const looping = (name) => (e) => (e.on && e.name === name ? (name === 'molten_pour' ? e.to : e.pos) : null);
  const isPour = looping('molten_pour'), isPatch = looping('fire_patch');
  /** Does it stand in something that burns? */
  const standsInFire = (enemy, p) => enemy.type !== 'stoker' && (inSlag(enemy.platform, p) || !!near(fx.streams.list, p, (s) => s.b, 1.6) || !!near(fx.list, p, isPatch, 1.5));

  // Whoever moves the ladle may draw the stream itself: a moment later this looks whether something is already there.
  on('ladle:pour', (e) => {
    const P = asPlatform(ctx, e.platform), pos = e.pos?.clone?.() ?? (P && e.marker ? P.markerWorld(e.marker) : null); if (!pos) return; const r = P?.marker?.(e.marker)?.r ?? 1.5;
    if (e.stage === 'telegraph') later(0.02, () => { if (!near(fx.teles, pos, (t) => t.c, 1)) fx.spawn('telegraph_circle', { pos, radius: r, time: e.time ?? 1.4, platform: P }); });
    else if (e.stage === 'start') later(0.02, () => { if (near(fx.list, pos, isPour, 1)) return; const from = e.from?.clone?.() ?? pos.clone().setY(pos.y + 5); fx.spawn('molten_pour', { from, to: pos, platform: P, life: e.time ?? 1.2, scale: r / 1.5 }); });
    else if (e.stage === 'end') later(0.02, () => { if (!near(fx.list, pos, isPatch, 1)) fx.spawn('fire_patch', { pos, platform: P, radius: r * 0.9, life: 4 }); });
  });
  on('press:slam', (e) => { const P = asPlatform(ctx, e.platform); if (!e.pos) return; const c = e.name ? P?.collider?.(e.name) : null; fx.spawn('press_slam', { pos: e.pos, platform: P, width: c?.def?.size?.[0] ?? 5.2, length: c?.def?.size?.[2] ?? 2.6 }); });

  // ── robots
  const nodeOf = (enemy, ...names) => { for (const n of names) { const o = enemy?.rig?.node?.(n) ?? enemy?.root?.getObjectByName?.(n); if (o?.isObject3D) return o; } return null; };
  on('enemy:telegraph', (e) => { if (e.kind !== 'flame') return; const m = e.enemy?.muzzleNode ?? nodeOf(e.enemy, 'muzzle'); if (m) { m.updateWorldMatrix(true, false); fx.spawn('pilot_flare', { node: m, dir: _q.set(0, 0, -1).transformDirection(m.matrixWorld), life: e.time ?? 0.5 }); } });
  on('hit', (e) => { if (e.target?.enemy && (e.type === 'fire' || HOT_WEAPON.test(e.weapon ?? '')) && !e.killed) ignite(e.target.enemy, 1.8); });
  on('enemy:hurt', (e) => { const p = e.enemy?.root; if (!p) return; _p.setFromMatrixPosition(p.matrixWorld); if (e.type === 'fire' || e.info?.type === 'fire' || standsInFire(e.enemy, _p)) ignite(e.enemy, 1.8); });
  on('enemy:death', (e) => { if (e.info?.type === 'fire' || fires.get(e.enemy)?.alive || (e.enemy?.root && standsInFire(e.enemy, _p.copy(e.pos)))) ignite(e.enemy, 4); });

  // ── the Auditor. Its own module places the big blasts; this adds what tears off, burns and drips.
  const deckAt = () => ctx.convoy.get('casthouse') ?? null; let bleed = 0;
  on('auditor:hurt', (e) => { if (!e.point || (bleed -= e.amount ?? 10) > 0) return; bleed = 55; fx.env(e.point, null); const core = /core/.test(e.zone ?? ''); sparks(fx, core ? K.molten : K.scale, core ? 16 : 9, e.point, DOWN, 0.9, 2, 7, 1.1); if (core) { burst(fx, T.gobs, 2, e.point, UP, 1.6, 1.5, 4, 1.3); glow(fx, T.glow, e.point, 1.1, 1.3, 0.14, SLAG); } else sparks(fx, K.metal, 6, e.point, UP, 1.6, 3, 9, 1.1); });
  on('auditor:part', (e) => { if (!e.pos) return; const P = deckAt(); fx.env(e.pos, P); flameChunks(fx, e.pos, P, 7, 8, 1.1); sparks(fx, K.fuel, 44, e.pos, UP, 1.6, 3, 11, 1.5); burst(fx, T.gobs, 5, e.pos, UP, 1.4, 2.5, 6, 2); fx.spawn('ember_drift', { pos: e.pos, platform: P, radius: 1.6, rate: 2.2, life: 5 }); });
  on('auditor:stagger', (e) => { const c = e.on && ctx.auditor?.center; if (c) for (let i = 0; i < 6; i++) later(i * rr(0.1, 0.2), () => { _q.copy(ctx.auditor.center); fx.spawn('electric_arc', { pos: _q.add(_p.set(rr(-5, 5), rr(-1, 1.5), rr(-1, 1))).clone(), scale: 1.6, life: 0.12, width: 0.03, color: [16, 8, 3] }); }); });
  // Ten seconds: fuel runs down the legs, burning rain under the bridge, one last wave of fire when it lies still.
  on('auditor:dying', (e) => {
    const P = deckAt(), at = e.pos?.clone?.() ?? null; if (!at || !P) return; const floor = floorUnder(ctx.physics, at, 20).y; fx.spawn('ember_drift', { pos: _q.copy(at).setY(floor + 1).clone(), platform: P, radius: 6, rate: 3.5, life: 14 });
    for (let i = 0; i < 26; i++) later(0.5 + i * 0.34 + rr(0, 0.2), () => { const a = ctx.auditor; if (!a) return; const s = i % 2 ? 1 : -1, leg = i % 3; _q.copy(a.center); _q.x += leg ? s * rr(5.8, 7.4) : rr(-5, 5); _q.y = leg ? floor + rr(1, 5) : _q.y - 0.6; fx.env(_q, P); sparks(fx, K.fuel, 26, _q, DOWN, 1, 1, 5, 1.5); burst(fx, T.pop, 2, _q, UP, 1.2, 0.5, 2, 1.8); burst(fx, T.smokeBig, 1, _q, UP, 0.8, 1, 2, 1.4); if (i % 4 === 3) { _q.y = floor + 0.02; if (floorUnder(ctx.physics, _p.copy(_q).setY(floor + 1), 4).platform) fx.spawn('fire_patch', { pos: _q.clone(), platform: P, radius: rr(0.8, 1.4), life: rr(5, 8) }); } });
  });
  on('auditor:dead', () => { const P = deckAt(), a = ctx.auditor; if (!P || !a?.center) return; _q.copy(a.center); const floor = floorUnder(ctx.physics, _q, 20).y; fx.env(_q, P); sparks(fx, K.fuel, 90, _q, UP, 1.6, 4, 14, 1.8); sparks(fx, K.drift, 40, _q, UP, 1.6, 2, 7, 1.2); fx.spawn('ember_drift', { pos: _q.clone().setY(floor + 0.6), platform: P, radius: 5, rate: 1.6, life: 40 }); });

  on('player:damage', (e) => { if (e.info?.type === 'fire' && !/^(brine|steam)$/.test(e.info.weapon ?? '')) fx.view.scorch(clamp((e.amount ?? 8) / 12, 0.4, 1.6)); });

  return { ignite, inSlag, reset() { fires.clear(); bleed = 0; } };
}
