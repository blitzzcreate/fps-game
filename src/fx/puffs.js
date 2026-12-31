// Sprites: smoke, fire, dust, flashes and glows in one depth-sorted, premultiplied draw call. Simulated on the CPU in one flat array.
import { AddEquation, BufferAttribute, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector3 } from 'three';
import { DEPTH, PUFF_VERT, PUFF_FRAG } from './shaders.js';
import { inSun, pick, rnd } from './util.js';

export const SHEET = { smoke: 0, blast: 1, dust: 2, fire: 3, jet: 4, glow: 5, solid: 6, /** Hot air: bends the scene behind it. emit = strength. */ haze: 7 };
/** Cells of the misc sheet: cell + 16 * channel. */
export const CELL = { soft: 0, core: 1, star: 2, ring: 3, muzzle: 4, tongue: 8, burst: 12, bolt: 16, rays: 20, strand: 24, lick: 28, splash: 32, chunks: 36, drops: 40, haze: 44, spray: 46 };
const S = 44; // floats per particle
/** Offsets into a particle record, for recipes that tweak what emit() returned. */
export const O = { AGE: 6, LIFE: 7, S0: 8, S1: 9, FRAMES: 15, TINT: 17, ALPHA: 20, EMIT: 23, COOL: 24, WIND: 28, ASPECT: 30, MODE: 31, PLAT: 37, HEATCOOL: 41 };
const VX = 3, AGE = 6, LIFE = 7, S0 = 8, S1 = 9, SP = 10, ROT = 11, ROTV = 12, SH = 13, F0 = 14, FR = 15, FP = 16, TR = 17, AL = 20, FI = 21, FO = 22, EM = 23, EK = 24, HT = 25, DR = 26, BU = 27, WK = 28, TU = 29, AS = 30, MO = 31, AX = 32, SO = 35, ER = 36, PL = 37, FL = 38, SU = 39, SD = 40, ES = 41, AP = 42, OP = 43;

/** Environment for a burst: what the particles are attached to and how they are lit. Reused, never allocated in effects. */
export class Env { constructor() { this.platform = -1; this.floor = -1e4; /** Platform under the burst (null: salt), distance to its edge, and whether it is close below. */ this.ground = null; this.edge = 99; this.near = false; /** Name of what is underneath. */ this.surface = 'salt'; this.sun = 1; this.tint = [1, 1, 1]; this.scale = 1; this.vel = new Vector3(); this.ride = 0; /** Multiplies the wind: air beside the convoy runs back faster than on the sheltered deck. */ this.air = 1; /** Stretches lifetimes: big explosions are slow. */ this.slow = 1; } reset() { this.platform = -1; this.floor = -1e4; this.sun = 1; this.tint[0] = this.tint[1] = this.tint[2] = 1; this.scale = 1; this.vel.set(0, 0, 0); this.ride = 0; this.air = this.slow = 1; this.surface = ''; return this; } }

const _p = new Vector3();
export class Puffs {
  constructor({ cap = 1600, uniforms, haze, lights = 4, mvScale = 0.25, motion = true, view = false }) {
    this.cap = cap; this.n = 0; this.d = new Float32Array(cap * S); this.live = 0; this.view = view;
    const g = (this.geometry = new InstancedBufferGeometry()); const k = Math.SQRT2 - 1; // octagon: 17% less overdraw than a quad
    g.setAttribute('position', new BufferAttribute(new Float32Array([-k, -1, 0, k, -1, 0, 1, -k, 0, 1, k, 0, k, 1, 0, -k, 1, 0, -1, k, 0, -1, -k, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7]);
    this.ib = new InstancedInterleavedBuffer(new Float32Array(cap * 20), 20); this.ib.setUsage(DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.ib, 4, i * 4))); g.instanceCount = 0;
    this.material = new ShaderMaterial({ name: view ? 'fx_puffs_view' : 'fx_puffs', uniforms, vertexShader: haze + PUFF_VERT, fragmentShader: DEPTH + PUFF_FRAG, defines: { NL: lights, MV_SCALE: mvScale.toFixed(4), ...(motion ? { MOTION: '' } : {}) }, transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.name = this.material.name; this.mesh.frustumCulled = false; this.mesh.visible = false;
    this.key = new Uint16Array(cap); this.idx = new Uint16Array(cap); this.tmp = new Uint16Array(cap); this.keep = new Float32Array(cap); this.cnt = new Uint32Array(256); this.t = 0; /** (point) -> true where no sun gets to, set by the airship; else null. */ this.dark = null; /** The world stands still (train 3): smoke and dust stay where they are made, so they last longer and dust comes down. */ this.still = false; this.sunCursor = 0; this.limit = cap; this.fill = 0; this.near = uniforms.uNear.value * 0.25; /** Overdraw budget in screens. When a cloud reaches the camera, sprites start to fade earlier (nearK) until the large ones fit. */ this.budget = 5; this.nearK = 1; /** Where that is not enough: the share of the big soft sprites that is left out, 0..0.9. The others cover a little more. */ this.drop = 0; this.uNearK = uniforms.uNearK; /** Side shadow of the convoy, for dust beside it: half width, height, z range, slope of the sunlight. */ this.shade = { w: 7, y: 7.5, z0: -178, z1: 104, side: 1, slope: 0.7 };
  }
  clear() { this.n = 0; this.live = 0; this.drop = 0; this.geometry.instanceCount = 0; this.mesh.visible = false; }
  /**
   * T is a template (see effects.js). Position and velocity are world space; e is the shared Env; k scales size and speed-independent things.
   * Returns the record offset so special cases can tweak it, or -1 when full.
   */
  emit(T, x, y, z, vx, vy, vz, e, k = 1) {
    let i; if (this.n >= this.limit) { if (T.low) return -1; i = (rnd() * this.n) | 0; } else i = this.n++; const d = this.d, o = i * S, s = k * e.scale;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + VX] = vx + e.vel.x; d[o + VX + 1] = vy + e.vel.y; d[o + VX + 2] = vz + e.vel.z; d[o + AGE] = T.delay ? -pick(T.delay) : 0; const hang = this.still && (T.sheet === 0 || T.sheet === 2) && T.wind !== 0; d[o + LIFE] = pick(T.life) * e.slow * (hang ? 1.5 : 1);
    const sz = pick(T.size) * s; d[o + S0] = sz; d[o + S1] = sz * pick(T.grow ?? 1); d[o + SP] = T.ease ?? 2; d[o + ROT] = T.rot === undefined ? rnd() * 6.2832 : T.rot === 0 ? 0 : (rnd() * 2 - 1) * T.rot; d[o + ROTV] = T.spin ? (rnd() * 2 - 1) * T.spin : 0;
    d[o + SH] = T.sheet; d[o + F0] = T.cells ? T.cell + ((rnd() * T.cells) | 0) : T.cell ?? (T.frame0 ? pick(T.frame0) : 0); d[o + FR] = T.sheet > 4.5 ? 0 : T.frames ?? 63; d[o + FP] = T.framePow ?? 1;
    const c = T.tint ?? WHITE, q = T.vary ? 1 + (rnd() * 2 - 1) * T.vary : 1; d[o + TR] = c[0] * e.tint[0] * q; d[o + TR + 1] = c[1] * e.tint[1] * q; d[o + TR + 2] = c[2] * e.tint[2] * q; d[o + AL] = pick(T.alpha ?? 1); d[o + FI] = T.in ?? 0; d[o + FO] = T.out ?? 0.5; d[o + AP] = T.outPow ?? 1;
    d[o + EM] = T.emit ? pick(T.emit) : 0; d[o + EK] = T.cool ?? 0; d[o + ES] = T.heatCool ?? 0; d[o + HT] = T.heat ? pick(T.heat) : 1; d[o + DR] = T.drag ?? 1; d[o + BU] = hang && T.sheet === 2 && T.rise > 0 ? T.rise * 0.25 - 0.13 * (T.drag ?? 1) : T.rise ?? 0; d[o + WK] = (T.wind ?? 1) * e.air; d[o + TU] = T.turb ?? 0; d[o + AS] = (T.aspect ? pick(T.aspect) : 1) * (T.sheet < 4.5 && rnd() < 0.5 ? -1 : 1); d[o + MO] = T.mode ?? 0; d[o + AX] = 0; d[o + AX + 1] = 1; d[o + AX + 2] = 0;
    d[o + SO] = (T.soft ?? 0.35) * Math.max(0.15, sz); d[o + ER] = T.erode ?? 0; d[o + PL] = e.ride || T.ride ? e.platform : -1; d[o + FL] = T.floor === false ? -1e4 : e.floor; d[o + SU] = T.shade && !this.still ? 2 : e.sun; /* 2: shaded by the convoy's outline, see write() */ d[o + SD] = rnd() * 100; d[o + OP] = T.pop ?? 0; return o;
  }
  /** What glows blue on white has to cover it, or it burns out to white. c: the colour it was given. */
  ink(o, c) { if (o >= 0) { if (isLode(c)) this.d[o + AL] = 0.72 * Math.min(1, this.d[o + EM] / 1.1); /* lodestone covers only as much as it shines: a faint halo must not be a dark spot in the sky */ else if (c[2] > 3 * Math.max(c[0], c[1])) this.d[o + AL] = 0.72; else if (isStamp(c)) this.d[o + AL] = 0.85; else if (c[2] < 0.03 * c[0] && c[1] > 0.4 * c[0]) this.d[o + AL] = 0.6; /* the Crown's gold */ } return o; }
  /** Set the axis of the record just emitted (stretched or flat sprites). */
  axis(o, x, y, z) { if (o >= 0) { this.d[o + AX] = x; this.d[o + AX + 1] = y; this.d[o + AX + 2] = z; } }
  update(dt, wind, platforms) {
    if (dt <= 0 || !this.n) return; const d = this.d; this.t += dt; const T = this.t, wx = wind.x, wy = wind.y, wz = wind.z;
    for (let i = 0; i < this.n; i++) {
      let o = i * S; const age = (d[o + AGE] += dt); if (age >= d[o + LIFE]) { const l = --this.n * S; if (l !== o) d.copyWithin(o, l, l + S); i--; continue; } if (age < 0) continue;
      const k = 1 - Math.exp(-d[o + DR] * dt), w = d[o + WK]; let vx = d[o + VX], vy = d[o + VX + 1], vz = d[o + VX + 2]; vx += (wx * w - vx) * k; vy += (wy * w - vy) * k + d[o + BU] * dt; vz += (wz * w - vz) * k;
      const tu = d[o + TU]; if (tu) { const s = d[o + SD], x = d[o] * 0.55 + s, y = d[o + 1] * 0.55 - s, z = d[o + 2] * 0.55; vx += (Math.sin(y * 1.7 + T * 1.9) + Math.sin(z * 2.3 - T * 1.3 + s)) * tu * dt; vy += (Math.sin(z * 1.9 + T * 1.7) + Math.sin(x * 2.1 + T * 1.1)) * tu * 0.7 * dt; vz += (Math.sin(x * 1.8 - T * 1.5 + s) + Math.sin(y * 2.2 + T)) * tu * dt; }
      let px = d[o] + vx * dt, py = d[o + 1] + vy * dt, pz = d[o + 2] + vz * dt; const pl = d[o + PL];
      if (pl >= 0) { const P = platforms[pl]; if (P) { const m = P.delta.elements, X = px, Y = py, Z = pz; px = m[0] * X + m[4] * Y + m[8] * Z + m[12]; py = m[1] * X + m[5] * Y + m[9] * Z + m[13]; pz = m[2] * X + m[6] * Y + m[10] * Z + m[14]; } }
      const fl = d[o + FL]; if (fl > -1e3) { const t = age / d[o + LIFE], sz = d[o + S0] + (d[o + S1] - d[o + S0]) * (1 - Math.pow(1 - t, d[o + SP])), lo = fl + sz * 0.3; if (py < lo) { py += (lo - py) * Math.min(1, dt * 14); if (vy < 0) vy *= 0.6; } }
      if (d[o + SU] > 1.5) { const H = this.shade, ax = px < 0 ? -px : px; if (ax < H.w && pz > H.z0 && pz < H.z1) { // dust under the cars stays under them until it finds the side
        const t = age / d[o + LIFE], top = Math.max(1.6, 6.7 - 0.85 * (d[o + S0] + (d[o + S1] - d[o + S0]) * (1 - Math.pow(1 - t, d[o + SP])))); if (py > top) { py += (top - py) * Math.min(1, dt * 8); if (vy > 0) vy *= 0.8; } vx += (px < 0 ? -1 : 1) * (2 + 5 * (1 - ax / H.w)) * dt; } }
      d[o] = px; d[o + 1] = py; d[o + 2] = pz; d[o + VX] = vx; d[o + VX + 1] = vy; d[o + VX + 2] = vz; d[o + ROT] += d[o + ROTV] * dt * Math.max(0.25, 1 - age / d[o + LIFE]);
    }
  }
  /** Re-test a few particles per frame for sunlight, so smoke that rises out of a shadow lights up. */
  relight(physics, sunDir, dt, n = 10) {
    if (!this.n) return; const d = this.d; for (let j = 0; j < n; j++) { this.sunCursor = (this.sunCursor + 1) % this.n; const o = this.sunCursor * S; if (d[o + SH] === SHEET.glow || d[o + LIFE] < 0.5 || d[o + SU] > 1.5) continue; _p.set(d[o], d[o + 1], d[o + 2]); const t = this.dark?.(_p) ? 0 : inSun(physics, _p, sunDir) ? 1 : 0.12; d[o + SU] += (t - d[o + SU]) * 0.5; }
  }
  /** Squared distance below which the shader's near fade is zero (uNear * 0.25 + size * 0.42 * uNearK). */
  cull(d, o) { const t = 1 - d[o + AGE] / d[o + LIFE], h = d[o + S0] + (d[o + S1] - d[o + S0]) * (1 - Math.pow(t, d[o + SP])), q = this.near + h * 0.42 * this.nearK; return q * q; }
  /** Sort by distance and write the instance buffer. fwd is the camera's forward vector. */
  write(cam, fwd, far = 900, px = 0.0013, pixels = 921600) {
    const n = this.n, d = this.d, key = this.key, idx = this.idx, keep = this.keep, drop = this.drop; let m = 0, fill = 0, big = 0, all = 0, rest = 0; const pa = 3.1416 / (px * px * pixels), cx = cam.x, cy = cam.y, cz = cam.z, fx = fwd.x, fy = fwd.y, fz = fwd.z;
    for (let i = 0; i < n; i++) { const o = i * S; if (d[o + AGE] < 0) continue; const x = d[o] - cx, y = d[o + 1] - cy, z = d[o + 2] - cz, v = x * fx + y * fy + z * fz, r = Math.max(d[o + S0], d[o + S1]) * Math.max(1, Math.abs(d[o + AS])); if (v < -r || v > far) continue; const D = x * x + y * y + z * z; if (d[o + MO] < 1.5 && D < this.cull(d, o)) continue; let q = Math.sqrt(D) - d[o + OP]; if (q < 0) q = 0; keep[i] = 1; { const t = d[o + AGE] / d[o + LIFE], h = d[o + S0] + (d[o + S1] - d[o + S0]) * (1 - (1 - t) * (1 - t)); if (D > h * h * 0.6) { const a = Math.min(1.2, (pa * h * h) / D); let f = 1; if (a > 0.04 && d[o + SH] < 4.5) { all += a; if (drop > 0) { const u = d[o + SD] * 7.13, w = Math.min(1, (a - 0.04) * 25); f = 1 - w * (1 - Math.min(1, Math.max(0, ((u - Math.floor(u)) * 0.94 + 0.06 - drop) / 0.06))); if (f <= 0) continue; keep[i] = f; } } else rest += a; fill += a; if (a > 0.08) big += a; } } key[i] = 65535 - Math.min(65535, Math.log2(1 + q) * 6400); idx[m++] = i; }
    /** Estimated overdraw of the sprites in whole screens. */ this.fill = fill; { const t = Math.min(2.6, Math.max(1, 1 + (big - this.budget) * 0.3 + (this.nearK - 1) * 0.85)); this.big = big; this.rest = rest; this.all = all; this.nearK += (t - this.nearK) * 0.2; this.uNearK.value = this.nearK; const o = Math.min(0.9, Math.max(0, 1 - Math.max(1, this.budget - rest) / Math.max(0.01, all))); this.drop += (o - this.drop) * (o > this.drop ? 0.6 : 0.06); if (this.drop < 0.004) this.drop = 0; } if (!m) { this.geometry.instanceCount = 0; this.mesh.visible = false; this.live = 0; return; }
    // Two-pass radix sort on 16-bit depth keys, far to near.
    let a = idx, b = this.tmp; const c = this.cnt; for (let sh = 0; sh < 16; sh += 8) { c.fill(0); for (let i = 0; i < m; i++) c[(key[a[i]] >> sh) & 255]++; let s = 0; for (let i = 0; i < 256; i++) { const t = c[i]; c[i] = s; s += t; } for (let i = 0; i < m; i++) { const v = a[i]; b[c[(key[v] >> sh) & 255]++] = v; } const t = a; a = b; b = t; }
    const w = this.ib.array; let q = 0;
    for (let j = 0; j < m; j++) {
      const o = a[j] * S, life = d[o + LIFE], age = d[o + AGE], t = age / life, sz = d[o + S0] + (d[o + S1] - d[o + S0]) * (1 - Math.pow(1 - t, d[o + SP])); let al = d[o + AL]; const fi = d[o + FI], fo = d[o + FO]; if (fi > 0 && t < fi) al *= t / fi; let fd = 1; if (t > fo) { fd = Math.pow(1 - (t - fo) / (1 - fo), d[o + AP]); al *= fd; }
      if (drop > 0 && d[o + SH] < 4.5) al = keep[a[j]] * (1 - Math.pow(1 - Math.min(1, al), 1 + drop)); let em = d[o + EM] * keep[a[j]]; if (em) { em *= d[o + EK] ? Math.max(0.28, Math.exp(-d[o + EK] * age)) : 1; if (d[o + SH] > 4.5) em *= fd * (fi > 0 && t < fi ? t / fi : 1); else em *= 1 - t * 0.35; if (d[o + SH] > 6.5) em = d[o + EM]; }
      w[q] = d[o]; w[q + 1] = d[o + 1]; w[q + 2] = d[o + 2]; w[q + 3] = sz; w[q + 4] = d[o + ROT]; w[q + 5] = d[o + AS]; w[q + 6] = d[o + F0] + (d[o + FR] ? d[o + FR] * Math.pow(t, d[o + FP]) : 0); w[q + 7] = d[o + SH]; w[q + 8] = d[o + TR]; w[q + 9] = d[o + TR + 1]; w[q + 10] = d[o + TR + 2]; w[q + 11] = al;
      w[q + 12] = em; w[q + 13] = d[o + HT] * (d[o + ES] ? Math.exp(-d[o + ES] * age) : 1); w[q + 14] = d[o + SO]; w[q + 15] = d[o + ER] < 0 ? d[o + ER] : d[o + ER] * t; w[q + 16] = d[o + AX]; w[q + 17] = d[o + AX + 1]; w[q + 18] = d[o + AX + 2]; let su = d[o + SU]; if (su > 1.5) { const H = this.shade, off = d[o] * H.side - H.w; su = 1; if (off > -1 && d[o + 2] > H.z0 - 6 && d[o + 2] < H.z1 + 8) { const k = (d[o + 1] + Math.max(0, off) * H.slope - H.y + 1.6) / 4; su = k <= 0 ? 0.1 : k >= 1 ? 1 : 0.1 + 0.9 * k * k * (3 - 2 * k); } }
      w[q + 19] = d[o + MO] + Math.min(1, su) * 0.9; q += 20;
    }
    this.live = m; this.ib.clearUpdateRanges(); this.ib.addUpdateRange(0, m * 20); this.ib.needsUpdate = true; this.geometry.instanceCount = m; this.mesh.visible = true;
  }
}
const WHITE = [1, 1, 1];
/** The Trustee's purple (stamp.js), at any strength: hardly any green, a good third as much red as blue. */ export const isStamp = (c) => c[1] < 0.13 * c[2] && c[0] > 0.3 * c[2] && c[0] < 0.6 * c[2];
/** Lodestone blue-violet (magnet.js), at any strength; the same test as in shaders.js and marks.js. */ export const isLode = (c) => c[0] <= 0.3 * c[2] && c[0] >= 0.14 * c[2] && c[1] <= 0.14 * c[2];
