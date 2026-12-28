// Part five: Head Office. Falling cars, brakes, counterweights, rolling stacks, the ledger, message canisters and ink, the room that moves, what breaks off the Chairman, and what rounds do to marble, lino, carpet and files.
// Templates, recipes (same signatures as effects.js) and the ink that lies about (InkMarks). Loose sheets are paper.js, what plays by itself is in tower.js.
// It is all indoors: dust hangs and comes down, nothing blows away, and the only colour that glows is ink blue; brake plates are amber.
import { Vector3 } from 'three';
import { cone, disc, floorUnder, perp, ri, rnd, rr } from './util.js';
import { CELL as C, SHEET as S, O } from './puffs.js';
import { FX, HOT, K, LOOP, T, burst, every, glow, puff, sparks } from './effects.js';
import { DECAL } from './marks.js';
import { LINE } from './lines.js';
import { dropLight, keepLight } from './foundry.js';
import { AMBER, clods, jets, plates, skirt } from './town.js';
import { INK, INK_LIGHT, VAULT } from './coin.js';

const UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0);
const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _p = new Vector3(), _q = new Vector3(), _s = new Vector3(), _x = new Vector3(), _col = [0, 0, 0];
/** Plaster, concrete and forty years of nobody dusting. */
const HALL = [0.41, 0.38, 0.33], SHADE = [0.235, 0.22, 0.20], SHEET = [0.80, 0.765, 0.68], INKY = [0.012, 0.04, 0.33];
const BRASS = [[0.62, 0.40, 0.13], [0.50, 0.32, 0.10], [0.12, 0.10, 0.08]], STEEL = [[0.16, 0.19, 0.17], [0.3, 0.3, 0.29], [0.42, 0.40, 0.36]], LEDGER = [[0.10, 0.15, 0.12], [0.13, 0.18, 0.15], [0.45, 0.30, 0.1]], GLASS = [1.0, 1.12, 1.15], OAK = [[0.34, 0.2, 0.1], [0.42, 0.27, 0.14], [0.22, 0.13, 0.07]];

Object.assign(T, {
  /** Out flat over the floor when two tonnes arrive. */
  hallSkirt: { sheet: S.dust, size: [0.34, 0.55], grow: [2.8, 3.8], ease: 2.6, life: [0.42, 0.85], alpha: 0.8, in: 0.02, out: 0.25, outPow: 1.4, tint: HALL, vary: 0.1, drag: 3.2, rise: -0.4, wind: 0.4, turb: 0.9, erode: 0.65, spin: 0.5, soft: 0.6, framePow: 0.8 },
  hallCloud: { sheet: S.dust, size: [0.6, 0.9], grow: [2.1, 2.8], ease: 3.2, life: [0.5, 0.95], alpha: 0.95, in: 0.02, out: 0.3, outPow: 1.3, tint: HALL, vary: 0.1, drag: 3.2, rise: -0.6, wind: 0.4, turb: 0.9, erode: 0.6, spin: 0.35, soft: 0.6, framePow: 0.75 },
  /** What is still in the air long after. */
  hallHang: { sheet: S.dust, size: [0.9, 1.3], grow: [2, 2.7], ease: 1.6, life: [1.5, 2.6], alpha: 0.17, in: 0.15, out: 0.35, outPow: 1.3, tint: HALL, vary: 0.06, drag: 1.3, rise: 0.1, wind: 0.6, turb: 0.6, erode: 0.75, spin: 0.12, soft: 1, frame0: [8, 18], frames: 44, low: 1 },
  hallPuff: { sheet: S.dust, size: [0.12, 0.2], grow: [2.8, 3.8], ease: 2.6, life: [0.4, 0.85], alpha: 0.5, in: 0.03, out: 0.2, outPow: 1.5, tint: HALL, vary: 0.1, drag: 3.4, rise: 0.05, wind: 0.5, turb: 0.8, erode: 0.7, spin: 0.5, soft: 0.8, framePow: 0.8 },
  /** Trickles down from a girder or a cornice. */
  sift: { sheet: S.dust, size: [0.07, 0.13], grow: [2, 2.8], ease: 1.4, life: [0.55, 1.05], alpha: 0.3, in: 0.12, out: 0.35, outPow: 1.3, tint: HALL, vary: 0.12, drag: 0.8, rise: -4.2, wind: 0.3, turb: 0.3, erode: 0.8, soft: 0.6, mode: 1, aspect: 3.4, framePow: 0.8 },
  hallJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.3, 0.5], grow: [1.9, 2.6], ease: 2.8, life: [0.24, 0.45], alpha: 0.95, out: 0.35, tint: HALL, vary: 0.1, drag: 2.6, rise: -9, wind: 0.2, mode: 1, aspect: 1.6, floor: false, soft: 0.3 },
  hallGrit: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.14, 0.26], grow: [1.9, 2.7], life: [0.4, 0.75], alpha: 1, out: 0.55, tint: SHADE, vary: 0.15, drag: 1.2, rise: -14, wind: 0.2, floor: false, soft: 0.2 },
  /** Torn corners and punched-out dots: what paper does close up. */
  confetti: { sheet: S.solid, cell: C.chunks, cells: 4, size: [0.07, 0.14], grow: [1.7, 2.6], ease: 2.4, life: [0.7, 1.4], alpha: 1, out: 0.6, tint: SHEET, vary: 0.08, drag: 3.6, rise: -2.6, wind: 0.5, turb: 2.4, spin: 3, floor: false, soft: 0.15 },
  fluff: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.05, 0.1], grow: [1.7, 2.4], life: [0.4, 0.8], alpha: 0.9, out: 0.5, tint: [0.2, 0.075, 0.06], vary: 0.15, drag: 3.4, rise: -3, wind: 0.3, turb: 1.4, spin: 2, floor: false, soft: 0.15 },
  carpetDust: { sheet: S.dust, size: [0.1, 0.17], grow: [2.6, 3.6], ease: 2.4, life: [0.6, 1.2], alpha: 0.34, in: 0.04, out: 0.25, outPow: 1.5, tint: [0.38, 0.31, 0.27], vary: 0.1, drag: 3.4, rise: 0.04, wind: 0.5, turb: 0.7, erode: 0.75, spin: 0.5, soft: 0.8, framePow: 0.8 },
  // Ink: a body that covers, dark in the middle, blue where light gets through it.
  inkJet: { sheet: S.solid, cell: C.splash, cells: 4, size: [0.24, 0.42], grow: [1.9, 2.6], ease: 2.6, life: [0.3, 0.55], alpha: 1, out: 0.4, tint: INKY, vary: 0.25, emit: 0.9, drag: 2, rise: -11, wind: 0.1, mode: 1, aspect: 1.6, floor: false, soft: 0.2 },
  inkDrops: { sheet: S.solid, cell: C.drops, cells: 4, size: [0.12, 0.22], grow: [1.8, 2.6], life: [0.35, 0.65], alpha: 1, out: 0.5, tint: INKY, vary: 0.25, emit: 1.1, drag: 1.3, rise: -11, wind: 0.1, floor: false, soft: 0.2 },
  inkMist: { sheet: S.smoke, size: [0.3, 0.46], grow: [2.6, 3.6], ease: 2.4, life: [0.7, 1.3], alpha: 0.6, in: 0.05, out: 0.25, outPow: 1.4, tint: [0.10, 0.19, 0.62], vary: 0.12, drag: 2.8, rise: 0.4, wind: 0.5, turb: 1.1, erode: 0.8, spin: 0.6, soft: 0.8, frame0: [6, 16], frames: 46 },
});
Object.assign(K, {
  /** Brake shoes on a guide: fat, orange, they fall a long way. */
  guide: { life: [0.35, 0.95], color: [21, 9, 2.1], power: [0.5, 1.5], width: 0.0135, drag: 0.7, gravity: 13, bounce: 0.38 },
  glassy: { life: [0.3, 0.8], color: [5, 5.6, 6], power: [0.4, 1.3], width: 0.01, drag: 0.7, gravity: 16, bounce: 0.4 },
});

// ── building blocks
const flat = (fx, p, n, size, emit, life, color) => { const o = glow(fx, T.ring, p, size, emit, life, color); if (o >= 0) { fx.puffs.d[o + O.MODE] = 2; fx.puffs.axis(o, n.x, n.y, n.z); } };
/** A flat direction to go along: s.d without its height, or -Z. */
const level = (d, out) => { out.set(d.x, 0, d.z); return out.lengthSq() > 0.05 ? out.normalize() : out.set(0, 0, -1); };
const floorAt = (fx, p) => (fx.E.floor > -1e3 ? fx.E.floor : p.y);
const boards = (fx, n, p, dir, spread, v0, v1, k0, k1, P) => { for (let i = 0, m = fx.count(n); i < m; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); fx.debris.spawn(i % 3 ? 'splinter' : 'plank', p, _d, { platform: P, size: rr(k0, k1), spin: 13, color: OAK[ri(0, 2)], life: 9 }); } };
const cans = (fx, n, p, dir, spread, v0, v1, P) => { for (let i = 0; i < n; i++) { cone(dir, spread, _v); _d.copy(_v).multiplyScalar(rr(v0, v1)); fx.debris.spawn('canister', p, _d, { platform: P, size: 1.5, spin: 9, life: 14 }); } };
/** Dust that lets go of an edge from a to b, high up. */
const shed = (fx, a, b, n, k) => { for (let i = 0, m = fx.count(n); i < m; i++) { _w.lerpVectors(a, b, rnd()); _d.set(rr(-0.2, 0.2), -rr(0.2, 1.4), rr(-0.2, 0.2)); puff(fx, T.sift, _w, _d, k * rr(0.8, 1.3)); } };
const crown = (fx, p, k, n = 7) => { jets(fx, T.inkJet, n, p, UP, 0.75, 2.5, 6.5, 1.25 * k, 0.12); burst(fx, T.inkDrops, n + 1, p, UP, 0.95, 2.5, 7, 1.2 * k, 0.1 * k); };

Object.assign(FX, {
  // ── the hoists
  /** The amber plate is struck: a hard amber star, the plate rings, the shoes let go. */
  brake_ping: (fx, s) => { FX.plate_ping(fx, s); const k = s.k; sparks(fx, K.guide, 12, s.pos, s.n, 1, 3, 9, k); flat(fx, s.pos, s.n, 0.3 * k, 3.2, 0.34, AMBER); burst(fx, T.grease, 1, s.pos, DOWN, 0.7, 1, 3, 0.5 * k); },
  /** The shoes on all four guides at once, for a moment. pos: middle of the car's floor; size: half its width. */
  brake_sparks: (fx, s) => { const k = s.k, r = s.o?.size ?? 1.3, p = _p.copy(s.pos); for (let i = 0; i < 4; i++) { _q.set(p.x + (i & 1 ? r : -r), p.y + rr(0, 0.15), p.z + (i & 2 ? r : -r)); sparks(fx, K.guide, 11 * k, _q, DOWN, 0.55, 2, 9); glow(fx, T.rays, _q, 0.55 * k * rr(0.7, 1.2), 11, 0.07, HOT); if (i % 2) burst(fx, T.rust, 1, _q, DOWN, 0.6, 0.4, 1.4, 0.8 * k); } fx.light(p, { color: HOT, peak: 22 * k, radius: 8, life: 0.12 }); },
  /**
   * Two tonnes of car arrive in the pit: the blow under the floor, dust shot out flat in two waves, the frame that jumps and falls back, planks and iron, dirt shaken out of the whole hoistway, and every sheet of
   * paper within ten metres in the air. height: metres of hoistway above it. The hoists shake the camera as well.
   */
  lift_crash: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, r = 1.3 * k, cam = fx.ctx.camera.position.distanceTo(p); p.y += 0.06; fx.E.slow = 1.15; _q.copy(p).setY(p.y + 0.35);
    skirt(fx, T.hallSkirt, p, 28, r, 21, 0.95 * k, 0.05); skirt(fx, T.hallSkirt, p, 14, r * 0.9, 9, 1.4 * k, 0.4); for (let i = 0, m = fx.count(8); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _d.set(Math.cos(a) * rr(2, 5.5), rr(1.2, 5), Math.sin(a) * rr(2, 5.5)); _w.set(p.x + Math.cos(a) * r, p.y + rr(0.1, 0.6), p.z + Math.sin(a) * r); const o = puff(fx, T.hallCloud, _w, _d, k * rr(0.85, 1.25)); if (o >= 0 && i % 2) fx.tint(o, SHADE); }
    for (let i = 0; i < 4; i++) { const c = i < 2 ? (i ? 1 : -1) : 0, d = i < 2 ? 0 : i === 2 ? 1 : -1; _s.set(c, 0.16, d).normalize(); _x.set(p.x + c * r, p.y + 0.06, p.z + d * r); sparks(fx, K.flange, 24 * k, _x, _s, 0.5, 8, 26, 1.6); sparks(fx, K.chip, 4 * k, _x, _s, 0.6, 3, 9, 1.4); jets(fx, T.hallJet, 3, _x, _s, 0.22, 7, 14, 1.5 * k, 0.1); glow(fx, T.rays, _x, 1.1 * k, 9, 0.06, HOT); }
    burst(fx, T.hallGrit, 12, _q, UP, 0.95, 4, 11, 1.3 * k, 0.8); burst(fx, T.hallHang, 5, _q, UP, 0.9, 0.8, 2.4, 1.4 * k, 1); plates(fx, 6, _q, UP, 3, 8.5, 0.35, 0.85, P, STEEL); boards(fx, 8, _q, UP, 0.95, 3, 8, 0.6, 1.1, P); clods(fx, 9, _q, UP, 0.95, 3, 8, 1.2, 3, P, [0.9, 0.86, 0.78], 8); fx.E.slow = 1;
    fx.light(_q.setY(p.y + 0.8), { color: [1, 0.66, 0.36], peak: 120 * k, radius: 13, life: 0.13 }); fx.ctx.cameraRig.shake(0.5 * k, { pos: p, radius: 36 }); if (cam < 14) fx.ctx.render.pulse?.({ blur: 0.42 * (1 - cam / 14), chroma: 0.55 * (1 - cam / 14), time: 0.28 });
    if (fx.E.near) { fx.decals.add(DECAL.soot, 2, s.pos, UP, 4.2 * k, fx.E.ground, { alpha: 0.75, life: 60 }); fx.decals.add(DECAL.salt, 2, s.pos, UP, 3.4 * k, fx.E.ground, { alpha: 0.8, life: 60, tint: [0.55, 0.52, 0.47] }); } fx.paper.stir(p, 10 * k, 7.5); fx.paper.burst(18 * k, _q, UP, 0.7, 4, 12, 1);
    // it jumps, and comes down again
    fx.later(0.21, () => { fx.env(p, P); skirt(fx, T.hallSkirt, p, 12, r, 6.5, 1.1 * k, 0.12); sparks(fx, K.flange, 16, _w.set(p.x + rr(-1, 1), p.y + 0.05, p.z + rr(-1, 1)).clone(), UP, 1.05, 3, 9); fx.ctx.cameraRig.shake(0.34 * k, { pos: p, radius: 24 }); });
    // dirt out of the guides, all the way up, and the slack of the rope on top of it
    const H = s.o?.height ?? 9, top = p.clone().setY(p.y + H); fx.later(0.07, () => fx.columns.whip(_q.copy(p).setY(p.y + Math.min(H, 7)).clone(), DOWN, 5 * k, P)); for (let i = 0; i < 7; i++) fx.later(0.1 + i * 0.13, () => { fx.env(p, P); const u = 1 - i / 8; for (let j = 0; j < 2; j++) { const c = rnd() < 0.5 ? 1.35 : -1.35, d = rnd() < 0.5 ? 1.35 : -1.35; _x.set(p.x + c, p.y + 1 + (top.y - p.y - 1) * u, p.z + d); _q.copy(_x).setY(_x.y - 1.5); shed(fx, _x, _q, 5, 1.7 * k); } });
  },
  /** The weight stops dead at the top: the buffers ring, everything loose on it carries on. */
  weight_top: (fx, s) => { const k = s.k, p = s.pos; for (const q of [0.75, -0.75]) { _w.set(p.x + q * k, p.y - 0.3, p.z); sparks(fx, K.flange, 18, _w, UP, 1.2, 3, 11, 1.2 * k); glow(fx, T.rays, _w, 0.8 * k, 10, 0.06, HOT); } burst(fx, T.hallPuff, 7, p, UP, 1, 1.5, 4.5, 1.7 * k, 0.4); burst(fx, T.hallGrit, 4, p, UP, 0.6, 3, 7, 0.7 * k, 0.3); fx.light(p, { color: HOT, peak: 34 * k, radius: 8, life: 0.1 }); fx.ctx.cameraRig.shake(0.4 * k, { pos: p, radius: 9 }); },
  /** A rope lets go under load: dir is the way the end flies. */
  cable_whip: (fx, s) => { const k = s.k, p = s.pos.clone(), L = s.o?.length ?? 4.5; fx.columns.whip(p, s.d, L * k, s.platform); if (s.d.y < 0.9) fx.columns.whip(p, _s.copy(s.d).negate().addScaledVector(UP, 0.4).normalize(), L * 0.55 * k, s.platform); sparks(fx, K.flange, 40, p, s.d, 1.2, 4, 15, 1.3 * k); sparks(fx, K.chip, 6, p, UP, 1.6, 3, 8, k); glow(fx, T.rays, p, 1.7 * k, 12, 0.08, HOT); glow(fx, T.glow, p, 2 * k, 1, 0.12, HOT); burst(fx, T.rust, 5, p, UP, 2, 1, 4, 1.7 * k, 0.2); burst(fx, T.grease, 2, p, s.d, 0.8, 2, 6, 0.6 * k); fx.light(p, { color: [1, 0.7, 0.42], peak: 110 * k, radius: 13, life: 0.14 }); fx.ctx.cameraRig.shake(0.25 * k, { pos: p, radius: 22 }); },

  // ── paper
  /** count sheets (18) and their scraps out of pos along dir (up). speed: metres a second. */
  paper_burst: (fx, s) => { const k = s.k, v = s.o?.speed ?? 5, n = s.o?.count ?? 18 * k; fx.paper.burst(n, s.pos, s.d, s.o?.spread ?? 0.9, v * 0.35, v * 1.25, 0.25 * k); burst(fx, T.confetti, 3 + n * 0.3, s.pos, s.d, 0.9, v * 0.3, v, 1.1, 0.2 * k); burst(fx, T.hallPuff, 2 + 2 * k, s.pos, s.d, 0.8, 0.6, 2.4, 1.2 * k, 0.15); },
  /** A rolling stack closes its aisle. pos: middle of the aisle on the floor, dir: along the aisle, length (6 m), height (3). The air goes out of both ends and takes the loose files with it. */
  stack_shut: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform, L = (s.o?.length ?? 6) / 2, H = s.o?.height ?? 3, a = level(s.d, new Vector3());
    for (const q of [1, -1]) { _s.copy(a).multiplyScalar(q); const m = p.clone().addScaledVector(_s, L * 0.85), out = _s.clone().addScaledVector(UP, 0.12).normalize(); for (let i = 0, n = fx.count(9); i < n; i++) { _w.copy(m).setY(p.y + 0.15 + (H - 0.4) * (i + rnd()) / n); cone(out, 0.1, _v); _d.copy(_v).multiplyScalar(rr(5, 15)); puff(fx, T.hallSkirt, _w, _d, k * rr(0.7, 1.05)); } burst(fx, T.confetti, 7, _w.copy(m).setY(p.y + 1.3).clone(), out, 0.3, 4, 9, 1.2, 0.5); burst(fx, T.hallHang, 1, _w, out, 0.3, 1, 2.5, 0.9 * k); for (let i = 0; i < 3; i++) fx.paper.burst(3 * k, _x.copy(m).setY(p.y + 0.6 + i * 0.8), out, 0.22, 3.5, 9, 0.35); sparks(fx, K.metal, 7, _w.copy(m).setY(p.y + 0.05), out, 0.3, 3, 9); }
    for (let i = 0, n = fx.count(7); i < n; i++) { _w.copy(p).addScaledVector(a, rr(-L, L)).setY(p.y + H); _d.set(rr(-0.5, 0.5), rr(1, 3), rr(-0.5, 0.5)); puff(fx, T.hallPuff, _w, _d, 2.1 * k); } fx.paper.burst(5 * k, _q.copy(p).setY(p.y + H + 0.1), UP, 0.5, 2, 4.5, 0.5); fx.paper.stir(p, 7, 3.5);
  },

  // ── the registrar's ledger. dir: the way it faces, width 2 m
  ledger_plant: (fx, s) => {
    const k = s.k, p = s.pos.clone(), w = (s.o?.width ?? 2) / 2, f = level(s.d, new Vector3()); _x.set(-f.z, 0, f.x); for (let i = 0, m = fx.count(16); i < m; i++) { const q = i % 2 ? 1 : -1; _w.copy(p).addScaledVector(_x, rr(-w, w)).setY(p.y + 0.08); _d.copy(f).multiplyScalar(q * rr(2.5, 6.5)).addScaledVector(_x, rr(-1, 1)); _d.y = rr(0.1, 0.9); puff(fx, T.hallSkirt, _w, _d, 0.75 * k); }
    for (const q of [1, -1]) { _w.copy(p).addScaledVector(_x, q * w * 0.9).setY(p.y + 0.05); sparks(fx, K.flange, 15, _w, UP, 1.05, 3, 10, 1.1 * k); glow(fx, T.rays, _w, 0.7 * k, 9, 0.06, HOT); } burst(fx, T.hallGrit, 5, p, UP, 0.9, 2, 5, 0.8 * k, 0.6); clods(fx, 4, p, UP, 0.9, 1.5, 4, 0.6, 1.4, s.platform, [0.8, 0.78, 0.7], 5); fx.paper.burst(3, _q.copy(p).setY(p.y + 1.2), f, 0.8, 1, 3, 0.4); fx.paper.stir(p, 3.5, 3);
    if (fx.E.near) fx.decals.add(DECAL.salt, 2, p, UP, 1.5 * k, fx.E.ground, { alpha: 0.8, life: 40, tint: [0.45, 0.43, 0.4], aspect: 1.5, rot: Math.atan2(_x.z, _x.x) }); fx.ctx.cameraRig.shake(0.3 * k, { pos: p, radius: 14 });
  },
  /** It gives: covers bent off, the spine sprung, a year of entries in the air. pos: its middle. */
  ledger_break: (fx, s) => { const k = s.k, p = s.pos.clone(), n = s.n; glow(fx, T.core, p, 0.6 * k, 24, 0.06, HOT); glow(fx, T.rays, p, 1.5 * k, 10, 0.08, HOT); sparks(fx, K.flange, 34, p, n, 1.4, 4, 13, 1.2 * k); sparks(fx, K.brass, 14, p, n, 1.3, 3, 9, 1.1); plates(fx, 8, p, n, 3, 8.5, 0.45, 1, s.platform, LEDGER); burst(fx, T.hallPuff, 7, p, n, 1.4, 1, 4, 2.2 * k, 0.4); burst(fx, T.confetti, 16, p, n, 1.4, 3, 8, 1.2, 0.4); fx.paper.burst(30 * k, p, n, 1.3, 2, 8, 0.6); fx.light(p, { color: HOT, peak: 60 * k, radius: 10, life: 0.12 }); fx.ctx.cameraRig.shake(0.3 * k, { pos: p, radius: 16 }); },
  /** A tube spits: a breath of old dust, a scrap or two. With `can` a canister falls out of it. dir: out of the mouth. */
  tube_cough: (fx, s) => { const k = s.k; burst(fx, T.hallPuff, 4, s.pos, s.d, 0.25, 2, 8, 0.95 * k); burst(fx, T.confetti, 3, s.pos, s.d, 0.4, 2, 5, 1); glow(fx, T.inkBurst, s.pos, 0.5 * k, 6, 0.09, INK); sparks(fx, K.brass, 3, s.pos, s.d, 0.5, 2, 6); if (s.o?.can) { cans(fx, 1, s.pos, s.d, 0.25, 2, 6, s.platform); fx.paper.burst(s.o.count ?? 5, s.pos, s.d, 0.5, 2, 5, 0.1); } },

  // ── ink
  ink_pool: (fx, s) => { const R = s.o?.radius ?? 1.1 * s.k; fx.ink.add(8, _w.copy(s.pos).setY(floorAt(fx, s.pos)), fx.E.ground ?? s.platform, R, { life: s.o?.life ?? 14, dir: s.o?.length ? s.d : null, hl: (s.o?.length ?? 0) / 2 }); },
  ink_splash: (fx, s) => { const k = s.k; crown(fx, s.pos, k); burst(fx, T.inkMist, 2, s.pos, s.n, 0.8, 0.6, 2, 0.8 * k); sparks(fx, K.ink, 8, s.pos, s.n, 0.9, 2, 7, k); if (fx.E.near) FX.ink_pool(fx, s); },
  /** A canister goes off on its circle. scale 1: 2 m across the splash. */
  canister_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform; _q.copy(p).addScaledVector(s.n, 0.25); const c = _q.clone(); glow(fx, T.core, c, 0.8 * k, 22, 0.06, [0.55, 0.7, 1]); glow(fx, T.inkBurst, c, 2.1 * k, 9, 0.15, INK); glow(fx, T.glow, c, 2.7 * k, 1.5, 0.2, INK); flat(fx, _w.copy(p).addScaledVector(s.n, 0.08), s.n, 0.42 * k, 5, 0.26, INK);
    crown(fx, p, 1.45 * k, 11); for (let i = 0, m = fx.count(12); i < m; i++) { const a = ((i + rnd()) / m) * 6.283; _d.set(Math.cos(a) * rr(5, 10), rr(0.6, 2.2), Math.sin(a) * rr(5, 10)); const o = puff(fx, T.inkJet, _w.copy(p).addScaledVector(_d, 0.05), _d, 1.1 * k); const l = _d.length(); fx.puffs.axis(o, _d.x / l, _d.y / l, _d.z / l); }
    burst(fx, T.inkMist, 6, c, UP, 1, 1.5, 4.5, 1.7 * k, 0.3); sparks(fx, K.ink, 34, c, UP, 1.1, 4, 14, 1.3 * k); sparks(fx, K.brass, 12, c, UP, 1.1, 3, 10, 1.1); plates(fx, 4, c, UP, 3, 8, 0.18, 0.34, P, BRASS); clods(fx, 4, c, UP, 1, 2, 6, 0.4, 0.9, P, GLASS, 5); fx.paper.burst(12 * k, c, UP, 0.8, 2.5, 7.5, 0.2); burst(fx, T.confetti, 8, c, UP, 0.95, 3, 8, 1.1); fx.paper.stir(p, 4.5 * k, 4);
    fx.light(c, { color: INK_LIGHT, peak: 150 * k, radius: 12, life: 0.22 }); fx.ctx.cameraRig.shake(0.28 * k, { pos: p, radius: 15 }); if (fx.E.near) fx.ink.add(8, _w.set(p.x, fx.E.floor, p.z), fx.E.ground, 1.75 * k, { life: 12 });
  },

  // ── the room that moves
  /** The press lands: the floor jumps, ink is squeezed out from under it, and the seal of the company stays printed on the carpet. radius 2. */
  seal_stamp: (fx, s) => {
    const p = s.pos.clone(), P = s.platform, R = s.o?.radius ?? 2 * s.k, f = floorAt(fx, p); p.y = f + 0.05; skirt(fx, T.hallSkirt, p, 24, R, 14, 0.62 * Math.sqrt(R), 0.08); for (let i = 0, m = fx.count(20); i < m; i++) { const a = ((i + rnd() * 0.6) / m) * 6.283; _s.set(Math.cos(a), rr(0.25, 0.8), Math.sin(a)).normalize(); _w.set(p.x + Math.cos(a) * R, p.y + 0.05, p.z + Math.sin(a) * R); _d.copy(_s).multiplyScalar(rr(3, 8)); fx.puffs.axis(puff(fx, T.inkJet, _w, _d, rr(0.9, 1.5)), _s.x, _s.y, _s.z); if (i % 2) sparks(fx, K.ink, 3, _w, _s, 0.4, 3, 9, 1.2); if (i % 5 === 0) sparks(fx, K.flange, 8, _w, _s, 0.6, 4, 12, 1.2); }
    fx.ink.add(9, p, fx.E.ground ?? P, R, { life: 16, grow: 0.01 }); fx.ink.add(7, p, fx.E.ground ?? P, R, { life: 0.42, r1: R * 2.6 }); burst(fx, T.hallHang, 3, _q.copy(p).setY(p.y + 0.5), UP, 0.95, 1, 2.5, R * 0.7, R * 0.5); fx.light(_q.setY(p.y + 0.6), { color: INK_LIGHT, peak: 130, radius: 6 + 3 * R, life: 0.24 }); fx.paper.stir(p, R * 3.5, 6.5); fx.ctx.cameraRig.shake(0.7, { pos: p, radius: 26 }); clods(fx, 6, _q, UP, 0.95, 2, 6, 0.6, 1.6, P, [0.8, 0.76, 0.68], 6);
  },
  /** A wall drawer. dir: out of the wall. As it leaves (`stage: 'start'`): the slot blows. When it stops dead (default): the files carry on. length: how far it has come out, pos: its front. */
  drawer_slam: (fx, s) => {
    const k = s.k, d = level(s.d, new Vector3()), p = s.pos.clone(), P = s.platform; _x.set(-d.z, 0, d.x); const x = _x.clone(); if (s.o?.stage === 'start') { for (let i = 0, m = fx.count(12); i < m; i++) { _w.copy(p).addScaledVector(x, rr(-1, 1)); _w.y += rr(-0.9, 1); _d.copy(d).multiplyScalar(rr(3, 9)).addScaledVector(x, rr(-1.5, 1.5)); puff(fx, T.hallSkirt, _w, _d, 0.85 * k); } sparks(fx, K.flange, 22, _w.copy(p).setY(p.y - 0.95), d, 0.4, 5, 14); fx.paper.burst(5, p, d, 0.3, 4, 10, 0.6); fx.ctx.cameraRig.shake(0.22 * k, { pos: p, radius: 16 }); return; }
    const L = s.o?.length ?? 5, top = p.y + 0.9; for (let i = 0; i < 6; i++) { const u = i / 6, q = _q.copy(p).addScaledVector(d, -0.3 - u * L * 0.8).setY(top); _s.copy(d).addScaledVector(UP, 0.5).normalize(); fx.paper.burst((i ? 3 : 7) * k, q, _s, 0.25, 3.5, 10 * (1 - 0.4 * u), 0.4); if (i < 3) burst(fx, T.confetti, 4, q, _s, 0.4, 3, 8, 1.1, 0.3); }
    skirt(fx, T.hallPuff, _w.copy(p).setY(floorAt(fx, p)), 9, 0.7, 5, 1.7 * k); for (let i = 0, m = fx.count(7); i < m; i++) { _w.copy(p).addScaledVector(x, rr(-1, 1)); _w.y += rr(-0.9, 0.9); _d.copy(d).multiplyScalar(rr(1.5, 5)); puff(fx, T.hallPuff, _w, _d, 1.9 * k); } sparks(fx, K.flange, 26, _w.copy(p).setY(p.y - 0.9), d, 0.7, 4, 13, 1.1); glow(fx, T.rays, _w, 1 * k, 9, 0.07, HOT); fx.paper.stir(p, 5, 4); fx.ctx.cameraRig.shake(0.42 * k, { pos: p, radius: 18 });
  },
  /** The seams of a bay as it moves: width, length; `up` false sucks the dust down. `end: true` when it has arrived. */
  bay_dust: (fx, s) => {
    const k = s.k, hw = (s.o?.width ?? 4.6) / 2, hl = (s.o?.length ?? 6) / 2, up = s.o?.up !== false, end = !!s.o?.end, p = s.pos; for (let i = 0, m = fx.count(end ? 16 : 26); i < m; i++) { const u = rr(-1, 1), side = i % 4, x = side < 2 ? (side ? hw : -hw) : u * hw, z = side < 2 ? u * hl : side === 2 ? hl : -hl, ox = side < 2 ? Math.sign(x) : 0, oz = side < 2 ? 0 : Math.sign(z); _w.set(p.x + x, p.y + 0.06, p.z + z); if (end) _d.set(ox * rr(1.5, 4.5), rr(0.1, 0.6), oz * rr(1.5, 4.5)); else _d.set(ox * rr(0, 1), up ? rr(1.4, 4) : -rr(0.4, 1.5), oz * rr(0, 1)); puff(fx, end || i % 3 ? T.hallPuff : T.sift, _w, _d, k * (end ? 1.3 : rr(1, 1.6))); if (i % 6 === 0) sparks(fx, K.metal, 5, _w, UP, 0.8, 2, 7); }
    fx.paper.stir(p, Math.hypot(hw, hl) + 0.8, end ? 1.8 : 3.4, 1.2); fx.ctx.cameraRig.shake((end ? 0.24 : 0.16) * k, { pos: p, radius: 12 });
  },

  // ── what breaks
  /** A flyball governor bursts under its glass: the balls let go, the glass, oil, and the blue light that ran it. */
  governor_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform; p.y += 0.9 * k; glow(fx, T.core, p, 1.3 * k, 28, 0.07, [0.7, 0.8, 1]); glow(fx, T.inkBurst, p, 2.6 * k, 10, 0.18, INK); glow(fx, T.rays, p, 2 * k, 9, 0.08, HOT); flat(fx, p, UP, 0.6 * k, 7, 0.32, INK); sparks(fx, K.ink, 44, p, UP, 1.5, 4, 15, 1.5 * k); sparks(fx, K.brass, 34, p, UP, 1.4, 4, 13, 1.4 * k); sparks(fx, K.glassy, 40, p, UP, 1.3, 3, 11, 1.2 * k); sparks(fx, K.flange, 24, p, UP, 1.5, 4, 13, 1.3 * k);
    clods(fx, 16, p, UP, 1.4, 3, 9, 0.4, 1.3, P, GLASS, 9); for (let i = 0; i < 4; i++) { const a = i * 1.571 + rr(0, 0.6); _d.set(Math.cos(a) * rr(6, 11), rr(2, 5), Math.sin(a) * rr(6, 11)); const it = fx.debris.spawn('lump', p, _d, { platform: P, size: 0.75 * k, spin: 20, color: BRASS[0] }); fx.smokeBehind(it, 0.8); } plates(fx, 7, p, UP, 3, 9, 0.3, 0.75, P, BRASS); jets(fx, T.grease, 6, p, UP, 1.2, 3, 7, k, 0.2); burst(fx, T.inkMist, 6, p, UP, 1.4, 1, 4, 2 * k, 0.4); burst(fx, T.smokePuff, 5, p, UP, 1, 1, 4, 3 * k);
    fx.light(p, { color: INK_LIGHT, peak: 260 * k, radius: 17, life: 0.3 }); fx.ctx.cameraRig.shake(0.55 * k, { pos: p, radius: 30 }); fx.paper.stir(p, 7, 5); if (fx.E.near) fx.ink.add(8, _w.set(p.x, fx.E.floor, p.z), fx.E.ground, 1.9 * k, { life: 30, grow: 1.4 }); for (let i = 1; i < 9; i++) fx.later(i * rr(0.12, 0.22), () => { fx.env(p, P); sparks(fx, K.ink, 9, p, UP, 1.1, 2, 8); sparks(fx, K.brass, 3, p, UP, 1.1, 2, 6); if (i % 2) glow(fx, T.inkBurst, p, 0.9 * k, 7, 0.08, INK); if (i % 3 === 0) burst(fx, T.smokePuff, 2, p, UP, 0.5, 0.6, 2, 2 * k); });
  },
  /** A wrist or an elbow of the Chairman's hands: the brass cap goes, ink runs out of it like blood out of a pen. */
  housing_burst: (fx, s) => {
    const k = s.k, p = s.pos.clone(), P = s.platform; glow(fx, T.core, p, 1.1 * k, 30, 0.07, HOT); glow(fx, T.rays, p, 2.2 * k, 11, 0.09, HOT); glow(fx, T.inkBurst, p, 2 * k, 9, 0.16, INK); sparks(fx, K.flange, 46, p, UP, 1.7, 4, 14, 1.4 * k); sparks(fx, K.brass, 26, p, UP, 1.7, 3, 12, 1.3 * k); sparks(fx, K.ink, 26, p, UP, 1.7, 3, 12, 1.4 * k); jets(fx, T.inkJet, 8, p, UP, 1.6, 3, 8, 1.6 * k, 0.2); burst(fx, T.inkDrops, 9, p, UP, 1.6, 3, 8, 1.6 * k); jets(fx, T.grease, 4, p, UP, 1.4, 3, 7, k, 0.2);
    plates(fx, 8, p, UP, 3, 9, 0.35, 0.85, P, BRASS); plates(fx, 3, p, UP, 2, 6, 0.3, 0.6, P, VAULT); burst(fx, T.smokePuff, 5, p, UP, 1.2, 1, 4, 2.8 * k); fx.light(p, { color: INK_LIGHT, peak: 200 * k, radius: 16, life: 0.26 }); fx.ctx.cameraRig.shake(0.45 * k, { pos: p, radius: 30 }); const g = floorUnder(fx.ctx.physics, p, 20).y; for (let i = 0; i < 12; i++) fx.later(0.1 + i * 0.13, () => { fx.env(p, P); burst(fx, T.inkDrops, 2, p, DOWN, 0.5, 1, 4, 1.1 * k); if (i % 3 === 0) { sparks(fx, K.flange, 6, p, DOWN, 1.2, 1, 6); sparks(fx, K.ink, 5, p, DOWN, 1, 1, 6); } }); fx.later(Math.sqrt(Math.max(0.1, p.y - g) / 6), () => fx.spawn('ink_splash', { pos: _q.set(p.x, g + 0.03, p.z), scale: 1.2 * k, platform: P }));
  },
  /** A window or a frosted partition takes a round: a white star with a hole in it, dust off the back. Nothing falls. */
  glass_crack: (fx, s) => { const k = s.k; glow(fx, T.core, s.pos, 0.1 * k, 14, 0.04, [0.9, 0.96, 1]); sparks(fx, K.glassy, 8, s.pos, s.n, 0.8, 1.5, 6, 0.8 * k); burst(fx, T.paveDust, 1, s.pos, s.n, 0.35, 0.8, 2.6, 0.5 * k); burst(fx, T.limeBits, 3, s.pos, s.n, 0.6, 1.5, 4, 0.55 * k); if (s.stamp) { fx.decals.add(DECAL.glass, 2, s.pos, s.n, rr(0.34, 0.5) * k, s.platform, {}); /* against the day outside a crack is dark */ fx.decals.add(DECAL.glass, 2, s.pos, s.n, rr(0.3, 0.42) * k, s.platform, { tint: [0.1, 0.1, 0.1] }); } },

  // ── rounds. Marble chips white and hard, lino puffs and tears, carpet gives a tuft, a cabinet gives up its files.
  impact_marble: (fx, s) => { const k = s.k; glow(fx, T.core, s.pos, 0.1 * k, 16, 0.04, HOT); sparks(fx, K.fine, 4, s.pos, s.n, 0.8, 2, 8, 0.8 * k); jets(fx, T.limeJet, 2, s.pos, s.n, 0.18, 2.5, 5, k); burst(fx, T.lime, 1, s.pos, s.n, 0.35, 1, 3.4, 0.55 * k); burst(fx, T.limeBits, 4, s.pos, s.n, 0.6, 2, 6, 0.9 * k); if (rnd() < 0.4) clods(fx, 1, s.pos, s.n, 0.7, 2, 5, 0.35, 0.8, s.platform, [1.5, 1.48, 1.42], 6); if (s.stamp) fx.decals.add(DECAL.salt, 2, s.pos, s.n, rr(0.2, 0.3) * k, s.platform, { tint: [0.92, 0.9, 0.86] }); },
  impact_lino: (fx, s) => { const k = s.k; burst(fx, T.hallPuff, 1, s.pos, s.n, 0.35, 0.9, 3, 0.5 * k); burst(fx, T.hallGrit, 3, s.pos, s.n, 0.6, 2, 5, 0.55 * k); sparks(fx, K.fine, 2, s.pos, s.n, 0.8, 2, 6, 0.7 * k); if (s.stamp) fx.decals.add(DECAL.metal, 4, s.pos, s.n, rr(0.17, 0.23) * k, s.platform, { tint: [0.6, 0.52, 0.4] }); },
  impact_carpet: (fx, s) => { const k = s.k; burst(fx, T.fluff, 6, s.pos, s.n, 0.55, 1.5, 4, 1.4 * k); burst(fx, T.carpetDust, 1, s.pos, s.n, 0.4, 0.8, 2.6, 0.75 * k); if (s.stamp) fx.decals.add(DECAL.soot, 2, s.pos, s.n, rr(0.2, 0.28) * k, s.platform, { alpha: 0.85, tint: [0.7, 0.55, 0.5] }); },
  impact_paper: (fx, s) => { const k = s.k; burst(fx, T.confetti, 4, s.pos, s.n, 0.5, 1.8, 5, 0.85 * k); burst(fx, T.hallPuff, 1, s.pos, s.n, 0.35, 1, 3, 0.5 * k); sparks(fx, K.fine, 4, s.pos, s.n, 0.8, 2, 7, 0.8 * k); if (rnd() < 0.5 * k) { _s.copy(s.n).addScaledVector(UP, 0.35).normalize(); fx.paper.burst(k > 1.5 ? 5 : 1, _q.copy(s.pos).addScaledVector(s.n, 0.15), _s, 0.4, 1.5, 4.5 * Math.min(1.6, k), 0.03); } if (s.stamp) fx.decals.add(DECAL.metal, 4, s.pos, s.n, rr(0.18, 0.24) * k, s.platform, { tint: [0.85, 0.75, 0.6] }); },
});

/** Loops that make sense for a moment only end by themselves unless told how long. */
const brief = (e, t) => { if (!isFinite(e.life)) e.life = e.t + t; };
/** Metres a second a platform goes up. Cars and weights are moved by hand, so ask the platform and not its vehicle. */
const climb = (e, dt) => (e.platform && dt > 0 ? e.platform.delta.elements[13] / dt : 0);
Object.assign(LOOP, {
  /** A car on its way down: the shoes scream on all four guides, sparks stand over it, dirt comes out of the rails, and the air it pushes breaks out of the pit. On the car's platform; ends when the car stops. */
  lift_fall: {
    setup(fx, e) { brief(e, 4); e.r = 1.33 * e.k; e.push = false; e.deep = floorUnder(fx.ctx.physics, _p.copy(e.pos).setY(e.pos.y - 0.8), 40).y; },
    tick(fx, e, dt) {
      const v = -climb(e, dt); if (e.platform && e.t > 0.2 && v < 0.5) { e.life = 0; return; } const hot = Math.min(1, 0.35 + Math.max(v, e.t * 6) / 11), E = fx.E; E.vel.set(0, -Math.max(0, v) * 0.35, 0);
      for (let n = every(e, dt, 95 * fx.q * hot); n > 0; n--) { const i = ri(0, 3), up = rnd() < 0.3; _w.set(e.pos.x + (i & 1 ? e.r : -e.r), e.pos.y + (up ? 2.5 : 0.05), e.pos.z + (i & 2 ? e.r : -e.r)); _s.set(i & 1 ? 0.35 : -0.35, 1, i & 2 ? 0.35 : -0.35).normalize(); sparks(fx, K.guide, 2, _w, _s, 0.3, 2, 8, 1.1); if (rnd() < 0.34) glow(fx, T.rays, _w, rr(0.35, 0.8), 10, 0.05, HOT); if (rnd() < 0.3) { E.vel.set(0, 0, 0); _d.set(rr(-0.4, 0.4), rr(-0.6, 0.4), rr(-0.4, 0.4)); puff(fx, T.sift, _w, _d, 1.4); E.vel.set(0, -Math.max(0, v) * 0.35, 0); } }
      if (rnd() < dt * 26) fx.light(_p.copy(e.pos).setY(e.pos.y + 0.6), { color: HOT, peak: 26 * hot, radius: 9, life: 0.09 }); if (!e.push && v > 3 && e.pos.y - e.deep < Math.max(2.4, v * 0.22)) { e.push = true; E.reset(); E.floor = e.deep; _p.copy(e.pos).setY(e.deep + 0.05); skirt(fx, T.hallSkirt, _p, 16, 1.1, 8, 0.5, 0.12); fx.paper.stir(_p, 5, 3.4, 0.5); }
    } },
  /** A counterweight let go, straight up: the kick at the foot, then its shoes spit and it drags the dust of the shaft after it. On the weight's platform; ends when it stops. rider: the player is on it. */
  weight_launch: {
    setup(fx, e) { brief(e, 2.4); const p = _q.copy(e.pos).setY(e.pos.y - 1.15); fx.E.vel.set(0, 0, 0); fx.E.floor = floorUnder(fx.ctx.physics, p, 6).y; skirt(fx, T.hallSkirt, p, 9, 0.5, 5.5, 0.95 * e.k); for (const q of [0.72, -0.72]) { _w.set(e.pos.x + q, e.pos.y - 0.6, e.pos.z); sparks(fx, K.guide, 20, _w, DOWN, 0.7, 3, 11, 1.2); glow(fx, T.rays, _w, 0.9, 11, 0.07, HOT); } fx.light(p, { color: HOT, peak: 40, radius: 8, life: 0.12 }); fx.ctx.cameraRig.shake(0.3 * e.k, { pos: e.pos, radius: 8 }); },
    tick(fx, e, dt) { if (e.platform && e.t > 0.15 && climb(e, dt) < 1) { e.life = 0; return; } fx.E.vel.set(0, 0, 0); for (let n = every(e, dt, 70 * fx.q); n > 0; n--) { _w.set(e.pos.x + (rnd() < 0.5 ? 0.72 : -0.72), e.pos.y - rr(0.1, 1.2), e.pos.z + rr(-0.2, 0.2)); sparks(fx, K.guide, 2, _w, DOWN, 0.35, 1, 7); if (rnd() < 0.3) glow(fx, T.rays, _w, rr(0.3, 0.6), 9, 0.05, HOT); if (rnd() < 0.5) { _w.y -= 0.7; _w.x = e.pos.x + rr(-0.6, 0.6); _d.set(rr(-0.3, 0.3), rr(2, 5), rr(-0.3, 0.3)); puff(fx, T.sift, _w, _d, 1.8); } } } },
  /** Dirt that sifts down a hoistway from pos. length: how far, radius: half the width of the shaft. */
  hoist_dust: { tick(fx, e, dt) { const r = e.radius ?? 1.35 * e.k; for (let n = every(e, dt, 7 * fx.q * e.lod); n > 0; n--) { const i = ri(0, 3); _w.set(e.pos.x + (i & 1 ? r : -r) + rr(-0.1, 0.1), e.pos.y - rnd() * (e.len ?? 3), e.pos.z + (i & 2 ? r : -r) + rr(-0.1, 0.1)); _d.set(0, -rr(0.3, 1.2), 0); puff(fx, T.sift, _w, _d, rr(0.7, 1.2)); } } },
  /** Sheets on the air: extent (half sizes) or radius round pos, they start at that height. rate 1: one in 0.7 s. */
  paper_drift: { tick(fx, e, dt) { const w = e.width ? e.width / 2 : e.radius ?? 4 * e.k, l = e.len ? e.len / 2 : w; for (let n = every(e, dt, 1.4 * fx.q * e.lod); n > 0; n--) { _w.set(e.pos.x + rr(-w, w), e.pos.y + rr(-0.5, 0.5), e.pos.z + rr(-l, l)); fx.paper.spawn(_w, _d.set(rr(-0.5, 0.5), 0, rr(-0.5, 0.5))); } } },
  /** The nib crosses the floor. from, to, time (or node, and it follows): a furrow of ink, spray thrown off the leading side, sparks where it finds a nail. */
  pen_sweep: {
    setup(fx, e) { brief(e, 0.9); e.a = (e.a ?? new Vector3()).copy(e.pos); e.last = (e.last ?? new Vector3()).copy(e.pos); if (!e.node && !e.given) e.to.copy(e.pos).addScaledVector(level(e.dir, _s), 10); },
    tick(fx, e, dt) {
      const k = e.k, nib = _p; if (e.node) nib.copy(e.pos); else nib.lerpVectors(e.a, e.to, Math.min(1, e.t / e.life)); _s.subVectors(nib, e.last); _s.y = 0; const go = _s.length(), y = floorUnder(fx.ctx.physics, _q.copy(nib).setY(nib.y + 0.4), 3).y; if (go > 1.5e-3) _s.multiplyScalar(1 / go); else level(e.dir, _s); const v = dt > 0 ? Math.min(24, go / dt) : 0; nib.y = y + 0.05; fx.E.floor = y;
      if (go > 0.85) { fx.ink.add(8, _q.lerpVectors(e.last, nib, 0.5).setY(y), fx.E.ground ?? e.platform, 0.3 * k, { dir: _s, hl: go * 0.5 + 0.35, life: 9, grow: 0.12 }); e.last.copy(nib); } _x.set(-_s.z, 0, _s.x);
      for (let n = every(e, dt, 42 * fx.q); n > 0; n--) { const q = rnd() < 0.5 ? 1 : -1; _d.copy(_s).multiplyScalar(v * rr(0.15, 0.55)).addScaledVector(_x, q * rr(1, 4)); _d.y = rr(2, 5.5); const l = _d.length(); fx.puffs.axis(puff(fx, T.inkJet, nib, _d, rr(0.9, 1.6) * k), _d.x / l, _d.y / l, _d.z / l); if (rnd() < 0.5) puff(fx, T.inkDrops, nib, _d, 1.2 * k); if (rnd() < 0.5) sparks(fx, rnd() < 0.5 ? K.flange : K.ink, 3, nib, _s, 0.7, 3, 10, 1.1); if (rnd() < 0.35) { _d.multiplyScalar(0.4); puff(fx, T.hallPuff, nib, _d, 1.8 * k); } }
      if (rnd() < dt * 20) glow(fx, T.inkBurst, nib, rr(0.4, 0.8) * k, 7, 0.07, INK); keepLight(fx, e, _q.copy(nib).setY(y + 0.5), INK_LIGHT, 22 * k, 8, 0.4);
    }, end(fx, e) { dropLight(fx, e, 0.2); } },
  /** The back of the Chair stands open: light that turns with the seal, ink mist rolling over the sill, motes. dir: out of the opening. rate below 0.6: ajar. */
  seal_open: {
    setup(fx, e) { burst(fx, T.hallSkirt, 10, e.pos, e.dir, 0.9, 2, 6, 2 * e.k, 0.8 * e.k); burst(fx, T.inkMist, 6, e.pos, e.dir, 0.8, 1, 3, 2 * e.k, 0.6 * e.k); sparks(fx, K.brass, 16, e.pos, e.dir, 1, 3, 9); },
    tick(fx, e, dt) { const k = e.k, f = e.rate < 0.6 ? 0.45 : 1; for (let n = every(e, dt, 9 * fx.q * f); n > 0; n--) { disc(e.dir, _v).multiplyScalar(1.1 * k * Math.sqrt(rnd())); _w.copy(e.pos).add(_v); _d.copy(e.dir).multiplyScalar(rr(0.6, 2)).addScaledVector(_v, 0.5); _d.y -= 0.7; puff(fx, T.inkMist, _w, _d, rr(0.9, 1.4) * k); } if (rnd() < dt * 16 * f) sparks(fx, K.ink, 2, _w.copy(e.pos).addScaledVector(disc(e.dir, _v), 0.9 * k), e.dir, 0.9, 1, 5, 1.2); if (rnd() < dt * 2 * f) fx.paper.burst(1, e.pos, e.dir, 0.6, 2, 5, 0.6); keepLight(fx, e, _q.copy(e.pos).addScaledVector(e.dir, 1.4 * k), INK_LIGHT, 70 * f * k, 15, 0.25); },
    end(fx, e) { dropLight(fx, e, 0.4); } },
});

/** Ink on the floor: pools (8), prints of the seal (9) and the ring that runs out from under the press (7). Drawn with the telegraphs, no draw call of their own. */
export class InkMarks {
  constructor(fx) { this.fx = fx; this.list = Array.from({ length: 48 }, () => ({ on: false, type: 8, P: null, c: new Vector3(), lc: new Vector3(), y: new Vector3(), ly: new Vector3(), r: 1, r1: 0, hl: 0, t: 0, life: 1, grow: 0.3, seed: 0 })); }
  get live() { let n = 0; for (const s of this.list) if (s.on) n++; return n; }
  clear() { for (const s of this.list) { s.on = false; s.P = null; } }
  add(type, p, P, r, { life = 12, grow = 0.35, dir = null, hl = 0, r1 = 0 } = {}) { if (type === 8 && !dir) for (const q of this.list) if (q.on && q.type === 8 && !q.hl && q.t < 0.3 && q.c.distanceToSquared(p) < 0.6) { q.r = Math.max(q.r, r); return q; } /* the canister and its owner both spill it */ let s = this.list[0]; for (const q of this.list) { if (!q.on) { s = q; break; } if (q.t / q.life > s.t / s.life) s = q; } s.on = true; s.type = type; s.P = P ?? null; s.r = r; s.r1 = r1; s.hl = Math.max(hl, dir ? r : 0); s.t = 0; s.life = life; s.grow = grow; s.seed = rnd() * 9; s.c.copy(p); s.c.y += 0.018 + rnd() * 0.012; if (dir) s.y.set(dir.x, 0, dir.z).normalize(); else { const a = rnd() * 6.283; s.y.set(Math.sin(a), 0, Math.cos(a)); } if (P) { P.toLocal(s.c, s.lc); P.dirToLocal(s.y, s.ly); } return s; }
  /** The floor moves under it: gone in a moment. */
  lift(p, hw, hl) { for (const s of this.list) if (s.on && Math.abs(s.c.x - p.x) < hw + s.r * 0.5 && Math.abs(s.c.z - p.z) < hl + s.r * 0.5) s.life = Math.min(s.life, s.t + 0.35); }
  update(dt) { for (const s of this.list) if (s.on && ((s.t += dt) > s.life || (s.P && !s.P.enabled))) s.on = false; }
  draw(tele) {
    for (const s of this.list) {
      if (!s.on) continue; if (s.P) { s.P.toWorld(s.lc, s.c); s.P.dirToWorld(s.ly, s.y); } _x.set(s.y.z, 0, -s.y.x); if (s.type === 7) { const u = s.t / s.life, r = s.r + (s.r1 - s.r) * (1 - (1 - u) * (1 - u)); _col[0] = r; _col[1] = (1 - u) ** 1.3; _col[2] = 0; tele.add(7, s.c, _x, s.y, r + 0.8, r + 0.8, _col, 0); continue; }
      const g = Math.min(1, s.t / s.grow), e = 1 - (1 - g) * (1 - g), r = s.r * (0.35 + 0.65 * e); _col[0] = Math.min(1, (s.life - s.t) / 1.6, s.t / 0.03); _col[1] = s.seed; _col[2] = Math.exp(-s.t * (s.type === 9 ? 1.1 : 1.8)); tele.add(s.type, s.c, _x, s.y, s.type === 9 ? s.r : r, s.type === 9 ? s.r : s.hl > s.r ? s.hl : r, _col, 0);
    }
  }
}

/** Rays that turn in the open back of the Chair. Called between lines.begin() and lines.end(). */
export function drawSeals(fx, L) {
  for (const e of fx.list) { if (!e.on || e.name !== 'seal_open') continue; const f = (e.rate < 0.6 ? 0.4 : 1) * Math.min(1, e.t / 0.5), t = fx.uniforms.uTime.value; perp(e.dir, _x); _s.crossVectors(e.dir, _x); for (let i = 0; i < 9; i++) { const a = t * 0.55 + i * 0.698, l = e.k * (2.6 + 0.9 * Math.sin(i * 2.7 + t * 1.3)) * (0.6 + 0.4 * f), c = Math.cos(a), d = Math.sin(a), g = f * (0.3 + 0.14 * Math.sin(t * 2.1 + i * 1.9)); _p.copy(e.pos).addScaledVector(_x, c * 0.55 * e.k).addScaledVector(_s, d * 0.55 * e.k); _q.copy(e.pos).addScaledVector(_x, c * l).addScaledVector(_s, d * l).addScaledVector(e.dir, 1.6 * e.k); L.add(LINE.streak, _p.x, _p.y, _p.z, _q.x, _q.y, _q.z, 0.1 * e.k, 0.62 * e.k, 0.35 * g, 1.1 * g, 7.4 * g, i, 0, 0, 0.5); } }
}
export { BRASS, HALL, cans, level, shed };
