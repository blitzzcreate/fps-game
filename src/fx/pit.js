// Part six: Number One Pit. The roof coming down, falls that slump and are cut, belts and breakers, lamps and mains, charges, cut salt thrown through the air, and what breaks off Number One.
// Templates and recipes (same signatures as effects.js). What plays by itself is in deep.js, the lamps that light all this in spots.js.
// It is dark down here. Dust is white salt and shows only where a lamp is on it, so whatever has to be seen with every lamp out brings its own fire: torn bolts and picks throw sparks, a flash of the pool lights the cloud from inside.
import { Vector3 } from 'three';
import { cone, disc, floorUnder, perp, ri, rnd, rr } from './util.js';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, HOT, K, LOOP, T, burst, every, explode, glow, puff, sparks } from './effects.js';
import { DECAL } from './marks.js';
import { LINE } from './lines.js';
import { dropLight, keepLight } from './foundry.js';
import { AMBER, clods, jets, plates, skirt } from './town.js';
import { TUNGSTEN } from './spots.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0);
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _s = new Vector3(), _x = new Vector3(), _l = new Vector3();
/** Banded salt: white, grey, rust-pink. */
const ROCK = [0.80, 0.77, 0.73], GREY = [0.50, 0.48, 0.46], ROSE = [0.66, 0.56, 0.51], LUMP = [[1.5, 1.46, 1.4], [0.95, 0.92, 0.9], [1.3, 1.0, 0.88]], TIMBER = [[0.36, 0.25, 0.15], [0.28, 0.2, 0.13], [0.45, 0.35, 0.24]], IRON = [[0.2, 0.19, 0.18], [0.32, 0.17, 0.1], [0.4, 0.38, 0.34]], RUBBER = [0.05, 0.048, 0.046];
const EMBER = [1, 0.36, 0.07], ALARM = [1, 0.13, 0.03], CARBIDE = [1, 1, 1];

Object.assign(T, {
  /** The wall of dust that rolls out along the floor when a bay is down. */
  wallDust: { sheet: S.dust, size: [0.55, 0.82], grow: [2.2, 2.9], ease: 2.4, life: [0.9, 1.7], alpha: 0.85, in: 0.03, out: 0.3, outPow: 1.35, tint: ROCK, vary: 0.1, drag: 2.1, rise: -0.5, wind: 0.4, turb: 1, erode: 0.6, spin: 0.4, soft: 0.6, framePow: 0.8 },
  /** The body over the heap. */
  roofCloud: { sheet: S.dust, size: [0.8, 1.15], grow: [1.9, 2.5], ease: 3, life: [0.9, 1.6], alpha: 0.95, in: 0.02, out: 0.35, outPow: 1.25, tint: ROCK, vary: 0.1, drag: 2.8, rise: -0.9, wind: 0.3, turb: 0.9, erode: 0.55, spin: 0.3, soft: 0.6, framePow: 0.75 },
  /** It hangs in the roads for seconds: what a lamp finds there later. */
  roofHang: { sheet: S.dust, size: [1.1, 1.6], grow: [1.6, 2], ease: 1.4, life: [2.8, 4.4], alpha: 0.2, in: 0.2, out: 0.4, outPow: 1.3, tint: ROCK, vary: 0.05, drag: 0.9, rise: 0.06, wind: 0.6, turb: 0.5, erode: 0.75, spin: 0.08, soft: 1, frame0: [10, 20], frames: 42, low: 1 },
  /** A thread of fines that lets go of the roof. */
  trickle: { sheet: S.dust, size: [0.09, 0.16], grow: [1.9, 2.7], ease: 1.3, life: [0.6, 1.1], alpha: 0.42, in: 0.1, out: 0.35, outPow: 1.3, tint: ROCK, vary: 0.12, drag: 0.7, rise: -6.5, wind: 0.2, turb: 0.25, erode: 0.8, soft: 0.5, mode: 1, aspect: 4, framePow: 0.8 },
  rockPuff: { sheet: S.dust, size: [0.12, 0.2], grow: [2.7, 3.7], ease: 2.6, life: [0.6, 1.2], alpha: 0.55, in: 0.03, out: 0.22, outPow: 1.5, tint: ROCK, vary: 0.1, drag: 3.2, rise: 0.05, wind: 0.5, turb: 0.7, erode: 0.7, spin: 0.5, soft: 0.8, framePow: 0.8 },
  rockJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.26, 0.44], grow: [1.9, 2.6], ease: 2.8, life: [0.26, 0.5], alpha: 0.95, out: 0.35, tint: ROCK, vary: 0.12, drag: 2.4, rise: -10, wind: 0.2, mode: 1, aspect: 1.6, floor: false, soft: 0.25 },
  rockGrit: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.13, 0.25], grow: [1.9, 2.7], life: [0.4, 0.8], alpha: 1, out: 0.55, tint: ROCK, vary: 0.2, drag: 1, rise: -14, wind: 0.2, floor: false, soft: 0.2 },
  rubberBits: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.05, 0.1], grow: [1.8, 2.5], life: [0.3, 0.6], alpha: 1, out: 0.5, tint: RUBBER, vary: 0.2, drag: 1.3, rise: -11, wind: 0.2, floor: false, soft: 0.15 },
  /** Dust in still air, one grain at a time. Lit like everything else: without a lamp there is none to see. */
  mote: { sheet: S.solid, cell: C.soft, size: [0.007, 0.014], life: [2.2, 4.2], alpha: 0.85, in: 0.2, out: 0.6, tint: [2.6, 2.5, 2.35], vary: 0.4, drag: 1.2, rise: -0.015, wind: 0.5, turb: 0.12, floor: false, soft: 0.5, low: 1 },
  /** A crystal face that catches the lamp for the blink of an eye. */
  glint: { sheet: S.glow, cell: C.star, size: [0.03, 0.055], life: [0.07, 0.2], alpha: 0, emit: [5, 13], in: 0.3, out: 0.5, tint: [1, 0.9, 0.76], drag: 9, wind: 0, floor: false, soft: 0.05, pop: 0.12, low: 1 },
  /** Glass of a lamp that goes out: the wire is the last to know. */
  filament: { sheet: S.glow, cell: C.soft, size: 0.2, grow: 0.6, life: [0.45, 0.75], alpha: 0, tint: EMBER, emit: 5, out: 0, outPow: 1.7, drag: 9, wind: 0, floor: false, soft: 0.1, pop: 0.2 },
  /** Picks that have run hot. */
  pick: { sheet: S.glow, cell: C.core, size: [0.17, 0.27], life: [0.16, 0.26], alpha: 0, tint: EMBER, emit: [9, 16], in: 0.25, out: 0.4, drag: 9, wind: 0, floor: false, soft: 0.1, pop: 0.3 },
  oilSmoke: { sheet: S.smoke, size: [0.3, 0.45], grow: [2.8, 3.8], ease: 1.8, life: [1, 1.7], alpha: 0.6, in: 0.08, out: 0.25, outPow: 1.4, tint: [0.13, 0.12, 0.115], vary: 0.2, drag: 1.6, rise: 1.5, wind: 0.6, turb: 1.3, erode: 0.8, spin: 0.6, soft: 0.8, framePow: 0.85, floor: false },
});
Object.assign(K, {
  /** Steel on salt and stone: short, orange, plenty. */
  picks: { life: [0.25, 0.75], color: [19, 7.6, 1.7], power: [0.4, 1.5], width: 0.0115, drag: 1, gravity: 13, bounce: 0.35 },
  /** Splinters of crystal with the light in them. */
  crystal: { life: [0.25, 0.6], color: [6.5, 5.6, 4.4], power: [0.3, 1.4], width: 0.0085, drag: 1.1, gravity: 16, bounce: 0.35 },
  red: { life: [0.12, 0.35], color: [18, 2.6, 0.5], power: [0.5, 1.4], width: 0.0085, drag: 1.6, gravity: 10, bounce: 0.4 },
});

// ── building blocks
const flat = (fx, p, n, size, emit, life, color) => { const o = glow(fx, T.ring, p, size, emit, life, color); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, n.x, n.y, n.z); } };
const slabs = (fx, n, p, dir, spread, v0, v1, k0, k1, P, r = 0) => { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); _w.copy(p); if (r) { _w.x += rr(-r, r); _w.z += rr(-r, r); } fx.debris.spawn('slab', _w, _d, { platform: P, size: rr(k0, k1), spin: 6, color: LUMP[ri(0, 2)], life: rr(5, 9) }); } };
const lumps = (fx, n, p, dir, spread, v0, v1, k0, k1, P) => clods(fx, n, p, dir, spread, v0, v1, k0, k1, P, LUMP[ri(0, 2)], 6);
const tinted = (fx, o, i) => { if (o >= 0 && i % 3) fx.tint(o, i % 3 === 1 ? GREY : ROSE); };
/** How much of an effect is worth drawing at this distance. */
const far = (fx, p) => { const d = fx.ctx.camera.position.distanceTo(p); return d < 16 ? 1 : d < 32 ? 0.65 : 0.38; };
/** Several bays may come down in the same second: together they get what two would. */
const share = (fx) => { const t = fx.uniforms.uTime.value, F = (fx.falls ??= { t: -9, n: 0 }); if (t < F.t) { F.t = t; F.n = 0; } F.n = Math.max(0, F.n - (t - F.t) * 1.6) + 1; F.t = t; return Math.min(1, 1.6 / F.n); };
const box = (o, k) => { const w = (o?.width ?? 5 * k) / 2, l = (o?.length ?? 5 * k) / 2; return [w, l, o?.height ?? 4]; };
/** How far the way is open in eight directions from the edge of a bay: dust goes where there is room. */
const OPEN = new Float32Array(8);
function ways(fx, p, w, l, P) { const only = P ? { solidOnly: true, platforms: [P] } : { solidOnly: true }; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; _s.set(Math.cos(a), 0, Math.sin(a)); const q = Math.min(w / Math.max(1e-3, Math.abs(_s.x)), l / Math.max(1e-3, Math.abs(_s.z))) - 0.15; _x.copy(p).addScaledVector(_s, q); _x.y += 1.1; const h = fx.ctx.physics.raycast(_x, _s, 9, only); OPEN[i] = h ? Math.max(0, h.distance - 0.15) : 9; } return OPEN; }

Object.assign(FX, {
  // ── props and the roof
  /** The yield plate is struck: amber, loud, and the first dust out of the head of the prop. pos: the plate. */
  prop_ping: (fx, s) => { FX.plate_ping(fx, s); const k = s.k; flat(fx, s.pos, s.n, 0.2 * k, 3.4, 0.3, AMBER); sparks(fx, K.guide, 8, s.pos, s.n, 1, 3, 9, k); for (let i = 0; i < 3; i++) { _w.set(s.pos.x + rr(-0.2, 0.2), s.pos.y + rr(1, 2), s.pos.z + rr(-0.2, 0.2)); puff(fx, T.trickle, _w, _d.set(0, -rr(0.3, 1), 0), k); } fx.light(s.pos, { color: AMBER, peak: 55 * k, radius: 10, life: 0.26 }); },
  /** The prop goes: a timber bursts at the waist, a hydraulic one spits its oil. pos: its foot, dir: where it is thrown, height, hydraulic. */
  prop_kick: (fx, s) => {
    const k = s.k, P = s.platform, H = s.o?.height ?? 4, p = s.pos.clone(), mid = _q.set(p.x, p.y + Math.min(1.3, H * 0.4), p.z).clone(), dir = _s.set(s.d.x, 0.35, s.d.z).normalize().clone();
    if (s.o?.hydraulic) { jets(fx, T.grease, 6, mid, dir, 0.7, 3, 8, 1.1 * k, 0.1); sparks(fx, K.flange, 26, mid, dir, 1.1, 4, 13, 1.2 * k); burst(fx, T.steam, 4, mid, dir, 0.5, 3, 7, 1.4 * k); plates(fx, 2, mid, dir, 2, 6, 0.2, 0.4, P, IRON); }
    else { for (let i = 0, m = fx.count(9); i < m; i++) { cone(dir, 0.8, _v); _d.copy(_v).multiplyScalar(rr(3, 9)); fx.debris.spawn(i % 4 ? 'splinter' : 'plank', mid, _d, { platform: P, size: rr(0.6, 1.1), spin: 14, color: TIMBER[ri(0, 2)], life: 8 }); } burst(fx, T.slivers, 6, mid, dir, 0.8, 3, 8, 0.8 * k); burst(fx, T.sawdust, 5, mid, dir, 0.9, 1, 4, 2 * k, 0.2); sparks(fx, K.flange, 14, mid, dir, 1, 3, 11, 1.1 * k); }
    glow(fx, T.rays, mid, 1 * k, 10, 0.07, HOT); fx.light(mid, { color: HOT, peak: 32 * k, radius: 8, life: 0.14 }); _w.set(p.x, p.y + H - 0.15, p.z); burst(fx, T.rockPuff, 5, _w, DOWN, 1, 1, 3.5, 1.7 * k, 0.2); burst(fx, T.rockGrit, 4, _w, DOWN, 0.6, 1, 4, 0.8 * k, 0.2); fx.ctx.cameraRig.shake(0.12 * k, { pos: p, radius: 12 });
  },
  /** The slab lets go of the roof, for the 0.3 s until it lands. pos: middle of the bay on its floor; width, length, height of the bay. */
  roof_drop: (fx, s) => {
    const [w, l, H] = box(s.o, s.k), p = s.pos.clone(), P = s.platform, f = far(fx, p), v = Math.max(3, (H - 0.9) / 0.3 - 2.4), top = p.y + H - 0.35; for (let i = 0, m = fx.count(7 * f); i < m; i++) { _w.set(p.x + rr(-0.7, 0.7) * w, top, p.z + rr(-0.7, 0.7) * l); fx.debris.spawn('slab', _w, _d.set(rr(-0.6, 0.6), -v * rr(0.85, 1), rr(-0.6, 0.6)), { platform: P, size: rr(0.9, 1.9), spin: 3, color: LUMP[ri(0, 2)], life: rr(4, 7) }); }
    for (let i = 0, m = fx.count(12 * f); i < m; i++) { const e = i % 2, u = rr(-1, 1), q = i % 4 < 2 ? 1 : -1; _w.set(p.x + (e ? q : u) * w, top, p.z + (e ? u : q) * l); _d.set(0, -v * rr(0.3, 0.8), 0); puff(fx, T.trickle, _w, _d, rr(2, 3)); } // the edges tear first
    for (let i = 0; i < 2; i++) { _w.set(p.x + rr(-0.8, 0.8) * w, top, p.z + rr(-0.8, 0.8) * l); sparks(fx, K.flange, 18 * f, _w, DOWN, 1, 3, 12, 1.3); glow(fx, T.rays, _w, 0.9, 10, 0.08, HOT); } fx.light(_w.set(p.x, top - 0.5, p.z), { color: HOT, peak: 46, radius: 11, life: 0.24 }); // roof bolts part
  },
  /**
   * The bay is down. pos: its middle on the floor; width, length, height; kind 'room' or 'road'; bare: it leaves nothing lying (the bay over the drum).
   * Slabs jump, a wall of salt dust runs out along the floor wherever there is room, and hangs.
   */
  roof_fall: (fx, s) => {
    const k = s.k, [w, l, H] = box(s.o, k), p = s.pos.clone(), P = s.platform, road = s.o?.kind === 'road', f = far(fx, p) * share(fx), A = ways(fx, p, w, l, P), cam = fx.ctx.camera.position.distanceTo(p); p.y += 0.06; fx.E.slow = 1.1; let sum = 0; for (let i = 0; i < 8; i++) sum += Math.min(4, A[i]);
    for (let i = 0; i < 8; i++) { const room = Math.min(4, A[i]); if (room < 0.8) continue; const l0 = A[(i + 7) % 8] < 0.8 ? -0.1 : -0.5, l1 = A[(i + 1) % 8] < 0.8 ? 0.1 : 0.5; const n = fx.count((34 * f * room) / Math.max(8, sum)); for (let j = 0; j < n; j++) { const a = ((i + rr(l0, l1)) * Math.PI) / 4, c = Math.cos(a), d = Math.sin(a), q = Math.min(w / Math.max(1e-3, Math.abs(c)), l / Math.max(1e-3, Math.abs(d))) * 0.92, v = rr(3.5, 11) * Math.min(1, 0.3 + A[i] / 6) * k; _w.set(p.x + c * q, p.y + (road ? rr(0.1, H * 0.85) : rr(0.05, 0.6)), p.z + d * q); _d.set(c * v, rr(0, road ? 0.6 : 1.4), d * v); tinted(fx, puff(fx, T.wallDust, _w, _d, k * rr(0.85, 1.3)), j); } }
    for (let i = 0, m = fx.count(6 * f); i < m; i++) { disc(UP, _v).multiplyScalar(Math.sqrt(rnd())); _w.set(p.x + _v.x * w * 0.7, p.y + rr(0.3, road ? H * 0.7 : 1.4), p.z + _v.z * l * 0.7); _d.set(_v.x * 2, rr(1.2, 4.5), _v.z * 2); tinted(fx, puff(fx, T.roofCloud, _w, _d, k * rr(1, 1.5)), i); }
    burst(fx, T.roofHang, 2 * f, _q.copy(p).setY(p.y + 1.3), UP, 1, 0.5, 2, 1.3 * k, w * 0.8); jets(fx, T.rockJet, 9 * f, _q.setY(p.y + 0.4), UP, 0.95, 5, 11, 1.7 * k, w * 0.3); burst(fx, T.rockGrit, 12 * f, _q, UP, 0.95, 4, 10, 1.3 * k, w * 0.6); fx.E.slow = 1;
    slabs(fx, 5 * f, _q, UP, 0.9, 2.5, 6, 0.5, 1.2, P, w * 0.6); lumps(fx, 14 * f, _q, UP, 0.95, 3, 8.5, 1.8, 4.5, P);
    // torn bolts and mesh: the only light it has of its own, enough to see the cloud by
    for (let i = 0; i < 3; i++) { _w.set(p.x + rr(-0.7, 0.7) * w, p.y + rr(0.3, 1.2), p.z + rr(-0.7, 0.7) * l); sparks(fx, K.picks, 16 * f, _w, UP, 1.1, 3, 11, 1.4); sparks(fx, K.crystal, 9 * f, _w, UP, 1, 3, 9, 1.3); if (i < 2) glow(fx, T.rays, _w, 1.1 * k, 8, 0.08, HOT); } fx.light(_q.setY(p.y + 1.5), { color: [1, 0.62, 0.32], peak: 120 * k, radius: 15, life: 0.42, pow: 1.6 });
    if (fx.E.near) fx.decals.add(DECAL.salt, 2, s.pos, UP, 1.9 * Math.max(w, l), fx.E.ground, { alpha: 0.9, life: 60, tint: ROCK }); fx.casings.stir(p, 6, 0.8); fx.ctx.cameraRig.shake(0.3 * k, { pos: p, radius: 30 }); if (cam < 13) fx.ctx.render.pulse?.({ blur: 0.4 * (1 - cam / 13), chroma: 0.35 * (1 - cam / 13), time: 0.3 });
    if (!s.o?.bare) fx.start('roof_settle', { pos: s.pos, platform: P, life: 3.2, width: w * 2, length: l * 2, radius: road ? H * 0.8 : 1.7, height: H });
  },
  /** A fall gives way: it runs out over the floor for two seconds. width, length, height as the bay; kind; by. */
  fall_slump: (fx, s) => {
    const [w, l, H] = box(s.o, s.k), p = s.pos.clone(), P = s.platform, road = s.o?.kind === 'road', h = road ? H : 1.7, f = far(fx, p) * (road ? 1 : 0.6), A = Array.from(ways(fx, p, w, l, P));
    for (let i = 0; i < 9; i++) fx.later(i * 0.2, () => { fx.env(p, P); const y = h * (1 - i / 9); for (let j = 0, m = fx.count(4 * f); j < m; j++) { const q = ri(0, 7); if (A[q] < 0.5) continue; const a = ((q + rr(-0.5, 0.5)) * Math.PI) / 4, c = Math.cos(a), d = Math.sin(a), e = Math.min(w / Math.max(1e-3, Math.abs(c)), l / Math.max(1e-3, Math.abs(d))) * (road ? 0.95 : 0.6); _w.set(p.x + c * e, p.y + rr(0, y), p.z + d * e); _d.set(c * rr(1, 4), -rr(0, 1.5), d * rr(1, 4)); tinted(fx, puff(fx, T.wallDust, _w, _d, rr(0.6, 1)), j); if (j < 2) { _x.set(c, 0.35, d).normalize(); lumps(fx, 1.4, _w, _x, 0.4, 1, 4, 1.4, 3.4, P); } } if (i === 3 || i === 8) burst(fx, T.roofHang, 2 * f, _q.set(p.x, p.y + 1, p.z), UP, 1, 0.3, 1.2, 1.1, w * 0.6); });
    fx.ctx.cameraRig.shake(road ? 0.26 : 0.12, { pos: p, radius: 16 });
  },
  /** The roof of the whole district works: dust out of the joints near the camera. strength 0..1, seconds. */
  subside_dust: (fx, s) => { const k = s.o?.strength ?? 0.5 * s.k; fx.start('roof_trickle', { pos: s.pos, platform: s.platform, life: s.o?.seconds ?? s.o?.life ?? 2, rate: 0.5 + 1.8 * k, radius: 13 }); burst(fx, T.roofHang, 3 * k, _q.copy(s.pos).setY(s.pos.y + 1), UP, 1, 0.3, 1, 1.4, 6); },

  // ── belts, breakers
  /** The belt is thrown over: a jerk of dust off the whole length. from/pos, to: its ends. */
  belt_reverse: (fx, s) => { const a = s.pos.clone(), b = s.o?.to?.isVector3 ? s.o.to : a.clone().addScaledVector(s.d, s.o?.length ?? 10), L = a.distanceTo(b), n = fx.count(Math.min(46, L * 1.5)); _s.subVectors(b, a).normalize(); _x.set(-_s.z, 0, _s.x); for (let i = 0; i < n; i++) { _w.lerpVectors(a, b, (i + rnd()) / n); if (_w.distanceToSquared(fx.ctx.camera.position) > 900) continue; const q = rnd() < 0.5 ? 1 : -1; _w.addScaledVector(_x, q * rr(0, 0.85)); _w.y += 0.06; _d.copy(_s).multiplyScalar(rr(-1, 1)).addScaledVector(_x, q * rr(0, 0.8)); _d.y = rr(1, 2.8); puff(fx, i % 3 ? T.rockPuff : T.rockGrit, _w, _d, i % 3 ? rr(1.1, 1.8) : 0.7); } for (const e of [a, b]) { fx.E.floor = e.y - 0.6; sparks(fx, K.flange, 14, e, UP, 1.1, 2, 8, 1.1); glow(fx, T.rays, e, 0.7, 9, 0.07, HOT); } fx.light(a, { color: HOT, peak: 16, radius: 7, life: 0.14 }); },
  /** The contacts of a switch box: amber-white, with a snap of blue-hot copper in it. No new colour: the arc is white and gone in a frame or two. */
  switch_spark: (fx, s) => { const k = s.k, c = s.color ?? AMBER; glow(fx, T.core, s.pos, 0.35 * k, 30, 0.06, HOT); glow(fx, T.rays, s.pos, 1 * k, 12, 0.09, c); flat(fx, s.pos, s.n, 0.22 * k, 4, 0.26, c); sparks(fx, K.amber, 16, s.pos, s.n, 0.9, 2, 9, 1.1 * k); sparks(fx, K.chip, 4, s.pos, s.n, 0.9, 1.5, 5, k); burst(fx, T.smokeThin, 3, s.pos, UP, 0.5, 0.3, 1.2, 2 * k); fx.light(s.pos, { color: c, peak: 34 * k, radius: 8, life: 0.2 }); for (let i = 1; i < 3; i++) { const p = s.pos.clone(), n = s.n.clone(), P = s.platform; fx.later(i * rr(0.07, 0.15), () => { fx.env(p, P); sparks(fx, K.amber, 5, p, n, 1, 1.5, 6, k); glow(fx, T.rays, p, 0.5 * k, 9, 0.05, c); }); } },
  /** The breaker takes something. pos: its mouth, dir: the way the belt runs; what: 'robot' | 'player' | 'salt'. */
  breaker_feed: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, robot = s.o?.what !== 'salt', back = _s.set(-s.d.x, 0.9, -s.d.z).normalize().clone(), color = s.color ? [[...s.color]] : IRON; fx.ctx.cameraRig.shake(0.3 * k, { pos: p, radius: 16 });
    for (let i = 0; i < 6; i++) fx.later(i * 0.13, () => { fx.env(p, P); const q = 1 - i / 8; _q.set(p.x + rr(-0.5, 0.5), p.y + rr(-0.2, 0.3), p.z + rr(-0.5, 0.5)); if (robot) { sparks(fx, K.picks, 26 * q, _q, back, 0.8, 4, 12, 1.4 * k); sparks(fx, K.flange, 12 * q, _q, back, 0.9, 3, 10, 1.2 * k); glow(fx, T.rays, _q, 1.5 * k * q, 11, 0.08, HOT); fx.light(_q, { color: HOT, peak: 70 * q, radius: 11, life: 0.13 }); if (i % 2 === 0) { plates(fx, 2, _q, back, 2.5, 6, 0.2, 0.5, P, color); jets(fx, T.grease, 2, _q, back, 0.7, 3, 7, 0.8 * k, 0.1); } if (i === 1) burst(fx, T.oilSmoke, 3, _q, UP, 0.7, 0.8, 2, 1.4 * k); } jets(fx, T.rockJet, 3 * q, _q, back, 0.6, 3, 8, k, 0.2); burst(fx, T.rockGrit, 4 * q, _q, back, 0.7, 2.5, 7, k, 0.3); burst(fx, T.rockPuff, 3 * q, _q, back, 0.8, 1, 3.4, 2.2 * k, 0.4); });
  },

  // ── light
  /** A lamp of the main catches. */
  lamp_catch: (fx, s) => { const k = s.k; glow(fx, T.glow, s.pos, 0.9 * k, 2.2, 0.16, TUNGSTEN); glow(fx, T.core, s.pos, 0.3 * k, 20, 0.1, TUNGSTEN); puff(fx, T.trickle, _w.set(s.pos.x, s.pos.y - 0.15, s.pos.z), _d.set(0, -0.3, 0), 0.8); if (s.o?.light !== false) fx.light(_q.copy(s.pos).setY(s.pos.y - 0.3), { color: TUNGSTEN, peak: 34 * k, radius: 9, life: 0.2 }); },
  /** And dies: the wire glows red after the light has gone; one in three spits. */
  lamp_fade: (fx, s) => { const k = s.k; puff(fx, T.filament, s.pos, _d.set(0, 0, 0), k); if (s.o?.spit) { sparks(fx, K.fine, 9, s.pos, DOWN, 1, 1, 4.5, 1.1); glow(fx, T.rays, s.pos, 0.6 * k, 9, 0.06, HOT); fx.light(s.pos, { color: EMBER, peak: 9 * k, radius: 7, life: 0.5, pow: 1.5 }); } },
  /** The lighting main comes on: the lamps of a district in a run away from the box. pos: the box; platform; seconds. */
  main_on: (fx, s) => run(fx, s, 'lamp_catch'), main_off: (fx, s) => run(fx, s, 'lamp_fade'),
  /** A lamp is shot out: its light in its glass, then nothing. color: of the lamp. */
  lamp_break: (fx, s) => { const k = s.k, c = s.color ?? TUNGSTEN, p = s.pos.clone(), n = s.n.clone(), P = s.platform; glow(fx, T.core, p, 0.9 * k, 30, 0.07, c); glow(fx, T.rays, p, 1.9 * k, 12, 0.1, c); glow(fx, T.glow, p, 2.2 * k, 1.8, 0.24, c); sparks(fx, K.glassy, 34, p, n, 1.2, 3, 10, 1.2 * k); sparks(fx, K.flange, 18, p, n, 1.3, 3, 10, 1.1 * k); clods(fx, 7, p, n, 1.1, 2, 6, 0.3, 0.8, P, [1.1, 1.12, 1.1], 5); burst(fx, T.smokePuff, 3, p, UP, 0.8, 0.5, 1.8, 1.9 * k); fx.light(p, { color: c, peak: 130 * k, radius: 15, life: 0.3 }); for (let i = 1; i < 6; i++) fx.later(i * rr(0.1, 0.22), () => { fx.env(p, P); sparks(fx, K.flange, 6, p, DOWN, 1.2, 1, 5); glow(fx, T.rays, p, 0.5 * k, 8, 0.05, HOT); if (i === 1) puff(fx, T.filament, p, _d.set(0, 0, 0), 1.6 * k); }); },

  // ── charges, sticks, cut salt
  /** A charge goes: sharp, short, more dust than fire. Shot off its prop (`dud`) it is a bang on the floor and no more. */
  charge_burst: (fx, s) => { const k = s.k * (s.o?.dud ? 0.6 : 1), p = s.pos; explode(fx, s, { R: 1.1 * k, balls: 4, smoke: 2, spark: 30, ember: 5, chunks: 0, dust: 6, light: 150, shake: 0.25, shakeR: 14 }); fx.E.slow = 1; jets(fx, T.rockJet, 6, p, s.n, 1, 4, 10, 1.1 * k, 0.1); lumps(fx, 6, p, s.n, 1.1, 3, 8, 0.8, 1.8, s.platform); burst(fx, T.rockPuff, 5, p, s.n, 1, 1.5, 4.5, 2.4 * k, 0.2); },
  /** A stick lands. scale 1: 3 m. */
  stick_burst: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; explode(fx, s, { R: 1.75 * k, balls: 7, smoke: 4, spark: 44, ember: 8, chunks: 0, dust: 0, light: 260, shake: 0.42, shakeR: 22, flashK: 1.15 }); fx.E.slow = 1; skirt(fx, T.wallDust, p, 14, 0.5 * k, 8, 0.62 * k); jets(fx, T.rockJet, 9, p, s.n, 0.9, 5, 12, 1.5 * k, 0.2); burst(fx, T.rockGrit, 8, p, s.n, 0.95, 4, 10, k, 0.3); lumps(fx, 9, p, s.n, 0.95, 4, 10, 1, 2.8, P); burst(fx, T.roofHang, 2, _q.copy(p).setY(p.y + 0.8), UP, 1, 0.5, 1.5, 0.9 * k, 0.6); },
  /** The head throws what it cut: a cone of salt. pos: the head, dir, length 12. */
  chip_spray: (fx, s) => { const k = s.k, v = (s.o?.length ?? 12) * 1.7; jets(fx, T.rockJet, 9, s.pos, s.d, 0.09, v * 0.6, v * 1.1, 1.5 * k, 0.2); burst(fx, T.rockGrit, 9, s.pos, s.d, 0.12, v * 0.5, v, 0.9 * k, 0.15); burst(fx, T.wallDust, 6, s.pos, s.d, 0.16, v * 0.3, v * 0.7, 0.5 * k, 0.2); sparks(fx, K.crystal, 22, s.pos, s.d, 0.12, v * 0.7, v * 1.3, 1.3 * k); lumps(fx, 5, s.pos, s.d, 0.12, v * 0.5, v * 0.9, 0.8, 1.9, s.platform); },
  muzzle_hewer: (fx, s) => { const k = s.k; glow(fx, T.rays, s.pos, 1.5 * k, 10, 0.08, HOT); glow(fx, T.glow, s.pos, 1.7 * k, 1.5, 0.12, HOT); sparks(fx, K.picks, 34, s.pos, s.d, 0.7, 5, 16, 1.4 * k); fx.light(s.pos, { color: HOT, peak: 85 * k, radius: 12, life: 0.15 }); FX.chip_spray(fx, s); },
  /** A block of cut salt lands on its circle and bursts at the corners. scale 1: about a metre of block. */
  block_land: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; p.y += 0.05; skirt(fx, T.wallDust, p, 13, 0.6 * k, 6.5, 0.6 * k); burst(fx, T.roofCloud, 3, _q.copy(p).setY(p.y + 0.5), UP, 0.9, 1, 3, 0.75 * k, 0.4 * k); jets(fx, T.rockJet, 8, p, UP, 0.9, 4, 9, 1.4 * k, 0.4 * k); burst(fx, T.rockGrit, 8, p, UP, 0.9, 3, 8, 1.1 * k, 0.4); slabs(fx, 3, _q, UP, 0.9, 2.5, 6, 0.4, 0.8, P, 0.4); lumps(fx, 8, _q, UP, 0.95, 3, 8, 1.4, 3.4, P); sparks(fx, K.crystal, 20, _q, UP, 1.1, 3, 10, 1.3); sparks(fx, K.picks, 8, p, UP, 1, 3, 9, 1.1); fx.light(_q, { color: [1, 0.8, 0.6], peak: 42 * k, radius: 9, life: 0.18 }); if (fx.E.near) fx.decals.add(DECAL.salt, 2, s.pos, UP, 2.4 * k, fx.E.ground, { alpha: 0.9, life: 45, tint: ROCK }); fx.ctx.cameraRig.shake(0.34 * k, { pos: p, radius: 20 }); },

  // ── what breaks
  /** A pump station goes under its bay or under fire: the accumulator lets go, oil, steam and iron, then it bleeds. */
  pump_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform; p.y += 0.9 * k; glow(fx, T.core, p, 1.4 * k, 32, 0.08, HOT); glow(fx, T.rays, p, 2.7 * k, 12, 0.1, HOT); glow(fx, T.glow, p, 3.4 * k, 1.5, 0.2, HOT); sparks(fx, K.flange, 60, p, UP, 1.4, 4, 16, 1.5 * k); sparks(fx, K.brass, 24, p, UP, 1.3, 3, 11, 1.3 * k); jets(fx, T.grease, 11, p, UP, 1.1, 4, 11, 1.7 * k, 0.3); plates(fx, 11, p, UP, 3.5, 10, 0.4, 1, P, IRON); burst(fx, T.billow, 7, p, UP, 1.1, 2, 7, 1.5 * k, 0.3); burst(fx, T.oilSmoke, 6, p, UP, 0.9, 1, 4, 2 * k, 0.4); skirt(fx, T.wallDust, _q.copy(p).setY(s.pos.y + 0.05), 14, 0.9 * k, 7, 0.75 * k);
    fx.light(p, { color: [1, 0.62, 0.3], peak: 420 * k, radius: 22, life: 0.42 }); fx.ctx.cameraRig.shake(0.6 * k, { pos: p, radius: 34 }); if (fx.E.near) fx.decals.add(DECAL.scorch, 2, s.pos, UP, 3.4 * k, fx.E.ground, { alpha: 0.9, life: 60 });
    for (let i = 1; i < 13; i++) fx.later(i * rr(0.12, 0.2), () => { fx.env(p, P); const q = 1 - i / 16; cone(UP, 0.8, _s); jets(fx, T.grease, 2, p, _s, 0.12, 5 * q, 9 * q, 1.1 * k, 0.2); if (i % 2) { sparks(fx, K.flange, 12 * q, p, UP, 1.2, 2, 9, 1.2); glow(fx, T.rays, p, 0.9 * k * q, 9, 0.06, HOT); fx.light(p, { color: HOT, peak: 40 * q, radius: 9, life: 0.12 }); } else burst(fx, T.billow, 1, p, _s, 0.2, 3, 6, 0.8 * k); }); fx.start('smoke_column', { pos: p, platform: P, scale: 0.42 * k, life: 9, color: [0.1, 0.1, 0.1] });
  },
  /** A slew or knuckle housing of a boom: bolts, oil, a shower of hot iron. In the pit `housing_burst` is this one. */
  housing_burst_pit: (fx, s) => { const k = s.k, p = s.pos.clone(), P = s.platform; glow(fx, T.core, p, 1.2 * k, 32, 0.08, HOT); glow(fx, T.rays, p, 2.6 * k, 12, 0.1, HOT); glow(fx, T.glow, p, 3 * k, 1.4, 0.18, HOT); sparks(fx, K.flange, 64, p, UP, 1.8, 4, 16, 1.5 * k); sparks(fx, K.brass, 16, p, UP, 1.7, 3, 11, 1.3 * k); jets(fx, T.grease, 8, p, UP, 1.6, 3, 9, 1.6 * k, 0.2); plates(fx, 9, p, UP, 3, 10, 0.4, 0.95, P, IRON); burst(fx, T.oilSmoke, 6, p, UP, 1.3, 1, 4, 1.9 * k, 0.3); fx.light(p, { color: [1, 0.62, 0.3], peak: 330 * k, radius: 20, life: 0.36 }); fx.ctx.cameraRig.shake(0.45 * k, { pos: p, radius: 32 }); for (let i = 0; i < 11; i++) fx.later(0.12 + i * 0.15, () => { fx.env(p, P); burst(fx, T.oil, 3, p, DOWN, 0.5, 1, 4, 1.7 * k); if (i % 2) sparks(fx, K.flange, 9, p, DOWN, 1.1, 1, 7, 1.2); if (i % 4 === 0) fx.light(p, { color: HOT, peak: 26, radius: 8, life: 0.1 }); }); },

  // ── the cage and the bell
  /** The cage stops: chairs under the deck, dust out of the pit bottom. pos: middle of the deck. */
  cage_land: (fx, s) => { const k = s.k, p = s.pos.clone(); for (let i = 0; i < 4; i++) { _w.set(p.x + (i & 1 ? 1.25 : -1.25), p.y + 0.05, p.z + (i & 2 ? 1.25 : -1.25)); sparks(fx, K.guide, 14, _w, UP, 1.1, 2, 9, 1.1 * k); glow(fx, T.rays, _w, 0.6 * k, 9, 0.07, HOT); } skirt(fx, T.rockPuff, p, 14, 1.2, 4, 2.2 * k); burst(fx, T.rust, 4, p, UP, 1, 0.5, 2, 1.8 * k, 1); fx.light(p, { color: HOT, peak: 40 * k, radius: 9, life: 0.16 }); fx.ctx.cameraRig.shake(0.3 * k, { pos: p, radius: 7 }); },
  /** One stroke: the dust of years jumps off the bell in a ring. pos: the bell. */
  bell_ring: (fx, s) => { const k = s.k, p = s.pos; for (let i = 0, m = fx.count(12); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _s.set(Math.cos(a), rr(-0.2, 0.15), Math.sin(a)); _w.copy(p).addScaledVector(_s, 0.16 * k); _d.copy(_s).multiplyScalar(rr(0.8, 1.7)); puff(fx, T.rockPuff, _w, _d, 0.6 * k); } flat(fx, p, UP, 0.13 * k, 2.2, 0.3, [1, 0.78, 0.45]); glow(fx, T.glow, p, 0.5 * k, 0.9, 0.16, [1, 0.78, 0.45]); sparks(fx, K.brass, 3, p, DOWN, 1, 0.5, 2, 0.8); },

  // ── rounds. Rock salt is hard and glassy: chips with light in them, a white crater. Belts are rubber: next to nothing.
  impact_rocksalt: (fx, s) => { const k = s.k; glow(fx, T.core, s.pos, 0.12 * k, 18, 0.045, HOT); glow(fx, T.glow, s.pos, 0.42 * k, 0.9, 0.06, HOT); sparks(fx, K.crystal, 9, s.pos, s.n, 0.75, 2, 9, k); sparks(fx, K.fine, 2, s.pos, s.n, 0.8, 2, 7, 0.8 * k); jets(fx, T.rockJet, 2, s.pos, s.n, 0.2, 2.5, 5.5, 0.5 * k); burst(fx, T.rockPuff, 2, s.pos, s.n, 0.35, 1, 3.6, 0.95 * k); burst(fx, T.rockGrit, 4, s.pos, s.n, 0.6, 2, 6, 0.42 * k); if (rnd() < 0.4 * k) lumps(fx, 1, s.pos, s.n, 0.7, 2, 5, 0.4, 0.9, s.platform); fx.light(s.pos, { color: HOT, peak: 5 * k, radius: 4.5, life: 0.07 }); if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.22, 0.34) * k, s.platform, { tint: [1, 0.97, 0.93] }); },
  impact_rubble: (fx, s) => { const k = s.k; burst(fx, T.rockPuff, 3, s.pos, s.n, 0.45, 1, 3.4, 1.1 * k); burst(fx, T.rockGrit, 6, s.pos, s.n, 0.75, 2, 6, 0.5 * k); sparks(fx, K.crystal, 5, s.pos, s.n, 0.9, 2, 7, k); glow(fx, T.core, s.pos, 0.09 * k, 14, 0.04, HOT); if (rnd() < 0.7) lumps(fx, 2, s.pos, s.n, 0.8, 1.5, 4.5, 0.5, 1.3, s.platform); },
  impact_belt: (fx, s) => { const k = s.k; burst(fx, T.rubberBits, 4, s.pos, s.n, 0.6, 1.5, 4.5, k); burst(fx, T.rockPuff, 1, s.pos, s.n, 0.4, 0.8, 2.6, 0.7 * k); burst(fx, T.rockGrit, 2, s.pos, s.n, 0.6, 1.5, 4, 0.35 * k); glow(fx, T.core, s.pos, 0.07 * k, 11, 0.04, HOT); },
  impact_timber: (fx, s) => FX.impact_wood(fx, s),
  /** A boot, a slide, a landing on rock salt: a little white that hangs. */
  salt_scuff: (fx, s) => { const k = s.k; burst(fx, T.rockPuff, 1 + k, s.pos, UP, 0.85, 0.3, 1.1, 0.7 * k, 0.1 * k); if (rnd() < 0.4 * k) burst(fx, T.rockGrit, 1, s.pos, UP, 0.7, 0.8, 2.2, 0.28 * k); },
});
/** The Chairman's housings bleed ink; down here there is none. */
{ const ink = FX.housing_burst; FX.housing_burst = (fx, s) => (fx.pit > 0.5 ? FX.housing_burst_pit : ink)(fx, s); }

/** The lamps of a district one after the other, nearest the box first. */
function run(fx, s, name) {
  const P = s.platform, L = P && fx.ctx.convoyArt?.lights?.lamps?.(P.id); if (!L?.length) { FX[name](fx, s); return; } const cam = fx.ctx.camera.position, from = s.pos.clone(), list = []; let most = 1; for (const l of L) if (!l.own && l.pos) { const d = l.pos.distanceTo(from); most = Math.max(most, d); list.push({ p: l.pos, d, c: l.pos.distanceTo(cam) }); }
  list.sort((a, b) => a.c - b.c); const T1 = Math.max(0.3, s.o?.seconds ?? 0.6); list.slice(0, 16).forEach((l, i) => fx.later((l.d / most) * T1 + rr(0, 0.04), () => { fx.spawn(name, { pos: l.p, platform: P, light: i < 4, spit: i < 9 && rnd() < 0.35 }); if (name === 'lamp_catch' && i < 6) fx.later(rr(0.07, 0.12), () => { fx.env(l.p, P); glow(fx, T.glow, l.p, 0.8, 1.6, 0.12, TUNGSTEN); }); }));
}

const brief = (e, t) => { if (!isFinite(e.life)) e.life = e.t + t; };
const some = (e, w, l, out) => out.set(e.pos.x + rr(-w, w), e.pos.y, e.pos.z + rr(-l, l));
Object.assign(LOOP, {
  /**
   * A bay has let go of its prop: it creaks for `life` seconds and lets small stuff fall, more and more, from the edges first. pos: its middle on the floor; width, length, height.
   * The wrenched bolts glow, so the falling dust can be seen with every lamp out: this is where not to stand.
   */
  roof_dust: {
    setup(fx, e) { brief(e, 0.7); e.h ??= 4; },
    tick(fx, e, dt) {
      const w = (e.width ?? 5 * e.k) / 2, l = (e.len ?? 5 * e.k) / 2, u = Math.min(1, e.t / e.life), top = e.pos.y + e.h - 0.2, f = far(fx, e.pos); for (let n = every(e, dt, (26 + 60 * u) * fx.q * f); n > 0; n--) { some(e, w, l, _w).setY(top); if (rnd() < 0.5) { if (rnd() < 0.5) _w.x = e.pos.x + (rnd() < 0.5 ? w : -w); else _w.z = e.pos.z + (rnd() < 0.5 ? l : -l); } _d.set(rr(-0.2, 0.2), -rr(0.5, 2.5), rr(-0.2, 0.2)); puff(fx, rnd() < 0.72 ? T.trickle : T.rockGrit, _w, _d, rr(1, 2.1) * (0.8 + 0.6 * u)); }
      e.acc2 += dt * (5 + 14 * u) * fx.q * f; while (e.acc2 > 1) { e.acc2 -= 1; some(e, w, l, _w).setY(e.pos.y + 0.08); puff(fx, T.rockPuff, _w, _d.set(rr(-0.6, 0.6), 0.3, rr(-0.6, 0.6)), 1.3); if (rnd() < 0.5) { some(e, w, l, _w).setY(top); lumps(fx, 1, _w, DOWN, 0.2, 0.5, 2, 0.6, 1.7, e.platform); } }
      if (rnd() < dt * (7 + 16 * u)) { some(e, w, l, _w).setY(top); sparks(fx, K.flange, 5, _w, DOWN, 1, 1, 6, 1.1); glow(fx, T.rays, _w, rr(0.4, 0.8), 9, 0.06, HOT); } keepLight(fx, e, _p.set(e.pos.x, top - 0.7, e.pos.z), AMBER, (14 + 34 * u) * Math.min(1.3, e.k), 5 + e.h * 0.8, 0.6);
    }, end(fx, e) { dropLight(fx, e, 0.12); },
  },
  /** After it: pebbles find their way down, dust sinks, the hole in the roof goes on dribbling. radius: how high the heap is. */
  roof_settle: { setup(fx, e) { brief(e, 3); e.h ??= 4; }, tick(fx, e, dt) { const w = (e.width ?? 4) / 2, l = (e.len ?? 4) / 2, H = e.radius ?? 1.7, u = 1 - Math.min(1, e.t / e.life), f = far(fx, e.pos); for (let n = every(e, dt, 13 * u * fx.q * f * e.lod); n > 0; n--) { disc(UP, _v); const r = rr(0.15, 0.7); _w.set(e.pos.x + _v.x * w * r, e.pos.y + H * (1 - r) + 0.1, e.pos.z + _v.z * l * r); _x.set(_v.x, 0.25, _v.z).normalize(); if (rnd() < 0.55) lumps(fx, 1, _w, _x, 0.3, 0.6, 2.4, 0.8, 2.4, e.platform); else puff(fx, T.rockPuff, _w, _d.set(_v.x * 0.8, 0.2, _v.z * 0.8), rr(1, 1.7)); if (rnd() < 0.45) { some(e, w * 0.8, l * 0.8, _w).setY(e.pos.y + e.h - 0.1); puff(fx, T.trickle, _w, _d.set(0, -rr(0.3, 1.2), 0), rr(0.9, 1.6)); } } } },
  /** Fines out of the joints of the roof within `radius` of the camera (or of pos, when it is given a node). The roof is looked for, so it works in every district. */
  roof_trickle: { setup(fx, e) { brief(e, 2); }, tick(fx, e, dt) { const c = e.node ? e.pos : fx.ctx.camera.position, R = e.radius ?? 11, fade = Math.min(1, (e.life - e.t) / 0.7); for (let n = every(e, dt, 9 * fx.q * e.rate * fade); n > 0; n--) { const a = rnd() * 6.283, r = 1.5 + (R - 1.5) * Math.sqrt(rnd()); _w.set(c.x + Math.cos(a) * r, c.y, c.z + Math.sin(a) * r); const h = fx.ctx.physics.raycast(_w, UP, 14, { solidOnly: true, salt: false }); if (!h || h.distance < 0.5 || h.collider?.kind === 'belt') continue; _q.copy(h.point); _q.y -= 0.05; fx.E.floor = -1e4; for (let i = 0, m = ri(2, 4); i < m; i++) { _w.set(_q.x + rr(-0.12, 0.12), _q.y, _q.z + rr(-0.12, 0.12)); puff(fx, T.trickle, _w, _d.set(0, -rr(0.3, 1.8), 0), rr(0.8, 1.7)); } if (rnd() < 0.5) burst(fx, T.rockGrit, 1, _q, DOWN, 0.3, 0.5, 2, 0.45); if (rnd() < 0.3 * e.rate) lumps(fx, 1, _q, DOWN, 0.3, 0.3, 1, 0.5, 1.3, e.platform); } } },
  /** A hewer's head in a fall: picks against salt. pos/node: the head, dir: into the fall (or normal: out of it). Half a second, or for `life`. */
  fall_cut: { setup(fx, e) { brief(e, 0.5); if (e.out) { e.dir.negate(); e.ldir.negate(); } else if (!e.aimed) { e.dir.copy(DOWN); if (!e.node) e.ldir.copy(DOWN); } }, tick(fx, e, dt) { const k = e.k; _s.copy(e.dir).negate().addScaledVector(UP, 0.45).normalize(); for (let n = every(e, dt, 30 * fx.q * e.lod); n > 0; n--) { disc(e.dir, _v); _w.copy(e.pos).addScaledVector(_v, 0.45 * k); if (n % 2) sparks(fx, K.picks, 4, _w, _s, 0.7, 3, 10, 1.2); cone(_s, 0.5, _v); const v = rr(3, 7); _d.copy(_v).multiplyScalar(v); if (rnd() < 0.5) fx.puffs.axis(puff(fx, T.rockJet, _w, _d, k * rr(0.6, 1)), _v.x, _v.y, _v.z); else puff(fx, T.rockGrit, _w, _d, 0.8 * k); if (rnd() < 0.45) puff(fx, T.wallDust, _w, _d.multiplyScalar(0.45), 0.55 * k); if (rnd() < 0.12) lumps(fx, 1, _w, _s, 0.5, 2, 5, 0.8, 2, e.platform); } if (rnd() < dt * 22) glow(fx, T.rays, _w.copy(e.pos).addScaledVector(_s, 0.3), rr(0.5, 1) * k, 9, 0.06, HOT); keepLight(fx, e, _p.copy(e.pos).addScaledVector(_s, 0.7), HOT, 30 * k, 8, 0.75); }, end(fx, e) { dropLight(fx, e, 0.15); } },
  /** Along a running belt: fines jump over the joints and crumbs spill over the edge. from/pos, to: its ends, in the way it runs; speed 5 m/s; rate: share of it. Only what is near the camera is made. */
  belt_dust: { setup(fx, e) { if (!e.given) e.shape({ to: _p.copy(e.pos).addScaledVector(_s.set(e.dir.x, 0, e.dir.z).lengthSq() > 0.05 ? _s.normalize() : _s.set(0, 0, -1), 6) }); }, tick(fx, e, dt) { const c = fx.ctx.camera.position, R = e.rate; _l.subVectors(e.to, e.pos); const L = _l.length(); if (L < 0.5) return; _l.multiplyScalar(1 / L); _x.set(-_l.z, 0, _l.x); const at = (c.x - e.pos.x) * _l.x + (c.z - e.pos.z) * _l.z, a = Math.max(0, at - 15), b = Math.min(L, at + 15); if (b <= a) return; const v = (e.v0 ?? 5) * R; fx.E.vel.set(0, 0, 0);
    for (let n = every(e, dt, 11 * fx.q * R * ((b - a) / 30)); n > 0; n--) { const q = rnd() < 0.5 ? 1 : -1, spill = rnd() < 0.55; _w.copy(e.pos).addScaledVector(_l, rr(a, b)).addScaledVector(_x, spill ? q * 0.9 : rr(-0.8, 0.8)); _w.y += 0.05; if (spill) { _d.copy(_l).multiplyScalar(v * rr(0.3, 0.7)).addScaledVector(_x, q * rr(0.3, 1)); _d.y = rr(0, 0.6); fx.E.floor = _w.y - 0.65; if (rnd() < 0.3 && _w.distanceToSquared(c) < 100) { _s.copy(_d).normalize(); lumps(fx, 1, _w, _s, 0.1, 0.8, 1.6, 0.4, 1, e.platform); } else puff(fx, T.rockGrit, _w, _d, 0.3); } else { _d.copy(_l).multiplyScalar(v * 0.75); _d.y = rr(0.2, 0.7); puff(fx, T.rockPuff, _w, _d, rr(0.7, 1.2)); } } } },
  /** Round the mouth of a breaker that runs: what the drum breaks jumps, now and then a pick finds iron. pos: the mouth, dir: the way the belt runs. */
  breaker_dust: { tick(fx, e, dt) { const k = e.k; _s.copy(e.dir).multiplyScalar(-0.25).addScaledVector(UP, 1).normalize(); for (let n = every(e, dt, 8 * fx.q * e.lod); n > 0; n--) { _w.set(e.pos.x + rr(-0.7, 0.7), e.pos.y + rr(-0.3, 0.1), e.pos.z + rr(-0.5, 0.5)); cone(_s, 0.5, _v); _d.copy(_v).multiplyScalar(rr(1, 3)); if (rnd() < 0.55) puff(fx, T.rockPuff, _w, _d, 1.8 * k); else puff(fx, T.rockGrit, _w, _d.multiplyScalar(1.4), 0.6 * k); } if (rnd() < dt * 2.6 * e.rate) { _w.set(e.pos.x + rr(-0.6, 0.6), e.pos.y, e.pos.z + rr(-0.4, 0.4)); sparks(fx, K.picks, 9, _w, _s, 0.8, 2, 8, 1.1); glow(fx, T.rays, _w, 0.7, 8, 0.07, HOT); fx.light(_w, { color: HOT, peak: 14, radius: 7, life: 0.13 }); } } },
  /** The shoes of the cage on its guides, and what comes off the shaft. On the cage's platform. */
  cage_sparks: { tick(fx, e, dt) { const r = e.radius ?? 1.33; fx.E.vel.set(0, 0, 0); fx.E.floor = -1e4; for (let n = every(e, dt, 16 * fx.q * e.rate); n > 0; n--) { const i = ri(0, 3); _w.set(e.pos.x + (i & 1 ? r : -r), e.pos.y + (rnd() < 0.5 ? 0.1 : 2.6), e.pos.z + (i & 2 ? r : -r)); if (rnd() < 0.6) sparks(fx, K.guide, 1, _w, UP, 0.8, 1, 5, 0.9); else puff(fx, T.trickle, _w.setY(_w.y + rr(1, 3)), _d.set(0, -1, 0), 1.1); } if (rnd() < dt * 1.7 * e.rate) { const i = ri(0, 3); _w.set(e.pos.x + (i & 1 ? r : -r), e.pos.y + 0.1, e.pos.z + (i & 2 ? r : -r)); sparks(fx, K.guide, 12, _w, UP, 0.7, 2, 8, 1.1); glow(fx, T.rays, _w, 0.7, 10, 0.08, HOT); fx.light(_w, { color: HOT, peak: 18, radius: 7, life: 0.15 }); } } },
  /**
   * The visible beam of a lamp. Follows `node` (or pos) along dir; length 20 m, angle: half the opening in radians, or the whole of it in degrees (anything above 1.6); without dir it shines the way of the lamp the renderer has on that node, else along the node's -Z. color: warm unless told, white for Number One only; rate: brightness.
   * It ends at whatever stands in it and lights the dust it crosses (spots.js). It lights no walls: that takes a light of its owner's.
   */
  lamp_beam: { setup(fx, e) { aim(fx, e); e.len ??= 20; e.cut = undefined; e.rayT = 0; e.seed = rnd() * 9; }, tick(fx, e, dt) { if (aim(fx, e)) e.track(); e.seen = fx.uniforms.uTime.value; e.lit = true; if ((e.rayT -= dt) <= 0) { e.rayT = 0.09 + rnd() * 0.03; _p.copy(e.pos).addScaledVector(e.dir, 0.4); const h = fx.ctx.physics.raycast(_p, e.dir, e.len, { solidOnly: true }); e.goal = h ? h.distance + 0.4 : e.len; if (e.cut === undefined) e.cut = e.goal; } e.cut += (e.goal - e.cut) * Math.min(1, dt * 14); }, end(fx, e) { e.lit = false; } },
  /** Glitter of dust in the light in front of the camera. It draws nothing that is not lit. */
  dust_motes: { tick(fx, e, dt) { const cam = fx.ctx.camera; _s.set(0, 0, -1).applyQuaternion(cam.quaternion); fx.E.reset(); fx.E.sun = 0; const turn = e.look ? Math.min(1, e.look.distanceTo(_s) / Math.max(1e-3, dt) / 3) : 0; (e.look ??= new Vector3()).copy(_s); for (let n = every(e, dt, (15 + 45 * turn) * fx.q * e.rate); n > 0; n--) { cone(_s, 0.1, _v); const r = rr(0.9, 6.5); _w.copy(cam.position).addScaledVector(_v, r); puff(fx, T.mote, _w, _d.set(rr(-0.08, 0.08), rr(-0.05, 0.04), rr(-0.08, 0.08)), 0.6 + r * 0.13); } } },
  /** Crystal faces in the walls that catch the cap lamp as the view moves over them. */
  salt_glitter: { tick(fx, e, dt) { const cam = fx.ctx.camera, p = cam.position; _s.set(0, 0, -1).applyQuaternion(cam.quaternion); e.at0 ??= new Vector3().copy(p); e.look ??= new Vector3().copy(_s); const move = dt > 0 ? Math.min(1, (e.look.distanceTo(_s) * 3 + e.at0.distanceTo(p)) / dt / 4) : 0; e.at0.copy(p); e.look.copy(_s); for (let n = Math.min(3, every(e, dt, (1.5 + 24 * move) * fx.q * e.rate)); n > 0; n--) { cone(_s, 0.07, _v); const h = fx.ctx.physics.raycast(p, _v, 17, { solidOnly: true, salt: false }); if (!h || (h.surface !== 'rocksalt' && h.surface !== 'rubble')) continue; perp(h.normal, _x); _q.crossVectors(h.normal, _x); fx.E.reset(); for (let i = 0, m = ri(2, 4); i < m; i++) { const a = rnd() * 6.283, r = rr(0.05, 0.5); _w.copy(h.point).addScaledVector(_x, Math.cos(a) * r).addScaledVector(_q, Math.sin(a) * r).addScaledVector(h.normal, 0.03); puff(fx, T.glint, _w, _d.set(0, 0, 0), 0.4 + 0.09 * h.distance); } } } },
  /** A charge clamped to a prop. It blinks faster and faster over `life` (1.6 s). */
  charge_blink: { setup(fx, e) { brief(e, 1.6); }, tick(fx, e, dt) { const u = Math.min(1, e.t / e.life), k = e.k, on = Math.sin(e.t * (e.life - e.t > 0.7 ? 20 : 40)) > -0.1; /* in step with the lamp on the charge itself (enemies/blasts.js) */ if (on) { fx.dot(e.pos, 0.75 * k, 1.9, ALARM); fx.dot(e.pos, 0.17 * k, 22, ALARM); } if (rnd() < dt * 9 * u) sparks(fx, K.red, 2, e.pos, UP, 1.4, 1, 4); keepLight(fx, e, _p.copy(e.pos).addScaledVector(UP, 0.1), ALARM, on ? 17 * k : 0.4, 6.5, 0); }, end(fx, e) { dropLight(fx, e, 0.06); } },
  /** The cutting drum at work: sparks the whole length of it. pos: its middle, dir: where they fly, along: its axis (across dir), length 1.5 (a boom's head; 3.4 is the drum), radius 0.8. Without dir they fly along +Z, the way Number One looks. */
  drum_sparks: { setup: ahead, tick(fx, e, dt) { const L = (e.len ?? 1.5) / 2, R = e.radius ?? 0.8, k = e.k; axis(e, _x); for (let n = every(e, dt, 46 * fx.q * e.lod); n > 0; n--) { const u = rr(-L, L), a = rr(-0.6, 0.6); _s.copy(e.dir).multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)); _w.copy(e.pos).addScaledVector(_x, u).addScaledVector(_s, R); _v.copy(e.dir).multiplyScalar(0.7).addScaledVector(UP, rr(0.3, 1.1)).normalize(); sparks(fx, K.picks, 3, _w, _v, 0.3, 4, 13, 1.4 * k); if (rnd() < 0.3) puff(fx, T.rockJet, _w, _d.copy(_v).multiplyScalar(rr(3, 7)), k); if (rnd() < 0.22) puff(fx, T.wallDust, _w, _d.copy(_v).multiplyScalar(rr(1, 3)), 0.6 * k); if (rnd() < 0.12) glow(fx, T.rays, _w, rr(0.5, 1.1), 9, 0.06, HOT); } keepLight(fx, e, _p.copy(e.pos).addScaledVector(e.dir, R + 0.8), HOT, 55 * Math.min(1.4, e.rate) * k, 13, 0.55); }, end(fx, e) { dropLight(fx, e, 0.3); } },
  /** It has choked: the picks glow, it smokes, it stands there and can be shot. Same options as drum_sparks. */
  drum_choke: { setup(fx, e) { ahead(fx, e); axis(e, _x); burst(fx, T.oilSmoke, 8, e.pos, UP, 1, 1.5, 5, 2.4 * e.k, e.radius ?? 1); sparks(fx, K.flange, 40, e.pos, e.dir, 1.2, 3, 12, 1.4); }, tick(fx, e, dt) { const L = (e.len ?? 3.4) / 2, R = e.radius ?? 0.8, k = e.k, beat = 0.75 + 0.25 * Math.sin(e.t * 7); axis(e, _x); for (let n = every(e, dt, 150 * fx.q); n > 0; n--) { const u = Math.round(rr(-L, L) * 2.5) / 2.5, a = Math.round(rr(-3, 5)) * 0.32 + u * 0.9; _s.copy(e.dir).multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)); if (Math.cos(a) < -0.2) continue; _w.copy(e.pos).addScaledVector(_x, u).addScaledVector(_s, R + 0.06); const o = puff(fx, T.pick, _w, _d.set(0, 0, 0), k); if (o >= 0) fx.puffs.d[o + O.EMIT] *= beat; } e.acc2 += dt * 9 * fx.q; while (e.acc2 > 1) { e.acc2 -= 1; _w.copy(e.pos).addScaledVector(_x, rr(-L, L)).addScaledVector(UP, R * 0.7); puff(fx, T.oilSmoke, _w, _d.set(rr(-0.4, 0.4), rr(0.8, 2.2), rr(-0.4, 0.4)), 1.7 * k); } if (rnd() < dt * 11) { _w.copy(e.pos).addScaledVector(_x, rr(-L, L)).addScaledVector(e.dir, R); sparks(fx, K.flange, 6, _w, DOWN, 1.1, 1, 6, 1.2); } keepLight(fx, e, _p.copy(e.pos).addScaledVector(e.dir, R + 1), EMBER, 85 * beat * k, 15, 0.12); }, end(fx, e) { dropLight(fx, e, 0.6); } },
});
/** The way a lamp on a node shines when nobody has said: as the renderer has it. True if that has just changed. */
function aim(fx, e) { if (!e.node || e.aimed) return false; const l = fx.ctx.render?.pit?.lamps?.find((x) => x.node === e.node); if (l?.dir) _s.copy(l.dir).normalize(); else _s.set(0, 0, -1); if (e.ldir.distanceToSquared(_s) < 1e-6) return false; e.ldir.copy(_s); return true; }
function ahead(fx, e) { if (e.aimed) return; e.dir.set(0, 0, 1); e.ldir.set(0, 0, 1); }
/** The axis of a drum: `along`, or level across its dir. */
function axis(e, out) { if (e.along) return out.copy(e.along); out.set(-e.dir.z, 0, e.dir.x); return out.lengthSq() > 0.01 ? out.normalize() : out.set(1, 0, 0); }

/** The beams. Called between lines.begin() and lines.end(). Looking into a lamp one sees the lamp and not its beam. */
export function drawBeams(fx, L) {
  const now = fx.uniforms.uTime.value, cam = fx.ctx.camera.position; for (const e of fx.list) {
    if (!e.on || e.name !== 'lamp_beam') continue; e.lit = e.seen !== undefined && now - e.seen < 0.05; if (!e.lit) continue; const c = e.color ?? TUNGSTEN, h = e.spread ?? 0.25, k = e.k, g = e.rate, r0 = (e.width ?? 0.22) * k, len = Math.max(0.6, Math.min(e.len, e.cut ?? e.len)); _p.copy(e.pos).addScaledVector(e.dir, len); _q.subVectors(cam, e.pos); const D = Math.max(0.01, _q.length()), look = _q.dot(e.dir) / D, inside = look > Math.cos(h) ? 0.35 : 1;
    L.add(LINE.beamlight, e.pos.x, e.pos.y, e.pos.z, _p.x, _p.y, _p.z, r0, r0 + Math.tan(h) * len, c[0] * 0.85 * g * inside, c[1] * 0.85 * g * inside, c[2] * 0.85 * g * inside, e.seed, 0, 13 * k, 0.9); const f = Math.max(0, (look - 0.2) / 0.8); fx.dot(e.pos, (0.32 + 0.85 * f * f * f) * k * Math.min(1.5, 0.5 + D / 16), (0.35 + 1.1 * f * f) * g, c); if (f > 0) fx.dot(e.pos, 0.2 * k, 14 * f * g, c);
  }
}
export { ALARM, CARBIDE, IRON, LUMP, lumps, slabs };
