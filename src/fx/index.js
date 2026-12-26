// FX module: every transient visual effect. See docs/handoff/fx.md for the API and src/fx/effects.js for the look of each effect.
import { Color, Matrix4, Vector2, Vector3, Vector4 } from 'three';
import { CONFIG } from '../core/config.js'; import { LAYERS } from '../core/layers.js'; import { clamp } from '../core/math.js';
import { FX_HAZE_GLSL, atmoUniforms } from '../render/atmosphere.js'; import { Env, O, Puffs } from './puffs.js'; import { Sparks } from './sparks.js'; import { Lines, LINE } from './lines.js'; import { Trails } from './trails.js'; import { Lights } from './lights.js'; import { Decals, Telegraphs } from './marks.js'; import { Debris } from './debris.js'; import { loadTextures } from './textures.js';
import { FX, LOOP, T, K, explode, HOT, CYAN, sparks, burst, glow } from './effects.js'; import { ViewFx } from './view.js'; import { Projectiles } from './projectiles.js';
import { asPlatform, colorTo, floorUnder, inSun, perp, rnd, rr } from './util.js';

const UP = new Vector3(0, 1, 0), FWD = new Vector3(0, 0, -1), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _f = new Vector3(), _col = new Color(), _m = new Matrix4(), _rgb = [1, 1, 1];
/** q: emission multiplier, puffs: particle cap, motion: motion-vector blending, fill: overdraw budget in screens. */
const QUALITY = { low: { q: 0.45, puffs: 700, motion: false, fill: 2.2 }, medium: { q: 0.7, puffs: 1100, motion: true, fill: 3.5 }, high: { q: 1, puffs: 1600, motion: true, fill: 5 }, ultra: { q: 1.2, puffs: 2000, motion: true, fill: 8 } };
/** How much faster than the deck wind the open air is at p: 1 on the convoy, more beside it. */
let openAir = 1.7; const airAt = (p) => (Math.abs(p.x) > 10.5 || p.y < 4.5 ? openAir : 1);
const NOOP = Object.freeze({ stop() {}, set() { return this; }, alive: false });
const num = (...v) => { for (const x of v) if (typeof x === 'number' && isFinite(x)) return x; return undefined; };

export function create(ctx) {
  const NL = 4, U = { uTime: { value: 0 }, uPx: { value: 0.0013 }, uShutter: { value: 1 / 55 }, uNear: { value: 0.35 }, uNearK: { value: 1 }, uWind: { value: new Vector3(0, 0, 14) }, uSunDir: { value: CONFIG.sunDir.clone() }, uSunCol: { value: new Vector3(1.75, 1.47, 1.16) }, uAmbM: { value: new Vector3(0.5, 0.52, 0.55) }, uAmbG: { value: new Vector3(-0.05, 0.02, 0.14) }, uLP: { value: Array.from({ length: NL }, () => new Vector4(0, -999, 0, 1)) }, uLC: { value: Array.from({ length: NL }, () => new Vector3()) } };
  const fu = ctx.render?.fxUniforms ?? { tDepth: { value: null }, uHasDepth: { value: 0 }, uResolution: { value: new Vector2(1280, 720) }, uNearFar: { value: new Vector2(0.05, 6000) } };
  const tex = loadTextures(ctx), uniforms = { ...U, ...atmoUniforms, ...fu, ...tex.uniforms }, Q0 = QUALITY[ctx.render?.quality] ?? QUALITY.high, haze = FX_HAZE_GLSL;
  const puffs = new Puffs({ cap: 2000, uniforms, haze, lights: NL, motion: Q0.motion }), spk = new Sparks({ cap: 3072, uniforms }), lines = new Lines({ cap: 384, uniforms, haze }), trails = new Trails({ cap: 40, uniforms, haze }), decals = new Decals({ cap: 192, map: null, nrm: null }), tele = new Telegraphs({ uniforms, haze }), debris = new Debris(ctx), lights = new Lights(ctx.scene, 5);
  tele.mesh.renderOrder = 10; trails.mesh.renderOrder = 20; puffs.mesh.renderOrder = 30; spk.mesh.renderOrder = 40; lines.mesh.renderOrder = 50; for (const s of [tele, trails, puffs, spk, lines]) { s.mesh.layers.set(LAYERS.FX); ctx.scene.add(s.mesh); } ctx.scene.add(decals.mesh, ...debris.group);

  const fx = {
    ctx, puffs, sparks: spk, lines, trails, lights, decals, tele, debris, T, K, uniforms, /** Emission multiplier from the quality level. */ q: 1, E: new Env(), wind: new Vector3(0, 0, 14), plumeLoad: 1, dustK: 1, sunDir: CONFIG.sunDir.clone(), /** Set false to silence automatic reactions to events (used by the gallery). */ auto: true,
    list: [], beams: new Set(), teles: new Set(), stats: { puffs: 0, sparks: 0, lines: 0, emitters: 0, calls: 0 },
    count(n) { const x = n * fx.q; return n <= 0 ? 0 : Math.max(1, Math.floor(x + rnd())); },
    light(p, o) { return lights.flash(p, o, ctx.camera.position); },
    tint(o, c) { const d = puffs.d; d[o + O.TINT] = c[0]; d[o + O.TINT + 1] = c[1]; d[o + O.TINT + 2] = c[2]; },
    /** How fast the ground runs back under something. */ groundSpeed(e) { const v = e.vehicle; return v ? Math.max(0, ctx.convoy.speed - (v.vel?.z ?? 0)) : ctx.convoy.speed; }, /** z of the stern of the last car still coupled; the wake builds up behind it. */ stern: 104,
    /** Run fn(fx) after t seconds of game time. */ later(t, fn) { fx.queue.push({ t, fn }); }, queue: [],
    smokeBehind(it, R) { if (!it) return; it.trail = trails.open(it.p, { life: 0.9 + R * 0.12, step: 0.35 + R * 0.05, w0: 0.035 + R * 0.008, w1: 0.2 + R * 0.08, color: [0.16, 0.15, 0.14], alpha: 0.7, hot: 0.05, sun: fx.E.sun }); },
    eject(kind, s, speed) { _b.copy(s.o?.vel ?? _c.copy(s.d).multiplyScalar(speed * rr(2.2, 3.4)).addScaledVector(UP, rr(1.4, 2.4))); return debris.spawn(kind, s.pos, _b, { platform: s.platform, size: s.k * 1.25, spin: 24 }); },
    /** Fill the shared environment (floor, sun, platform motion) for a burst at p. */
    env(p, platform, { still = false } = {}) {
      const E = fx.E.reset(), f = floorUnder(ctx.physics, p, 12); E.floor = f.platform || p.y < 4 ? f.y : -1e4; E.edge = f.edge; E.ground = f.platform; E.near = p.y - f.y < 3; const P = platform ?? null; E.sun = inSun(ctx.physics, _a.copy(p).setY(p.y + 0.3), fx.sunDir) ? 1 : 0.12; if (P) { E.platform = ctx.physics.platforms.indexOf(P); if (!still) P.velocityAt(p, E.vel); } else E.air = airAt(p); return E;
    },
  };
  const S = { pos: new Vector3(), n: new Vector3(0, 1, 0), d: new Vector3(0, 0, -1), k: 1, platform: null, color: null, o: null, stamp: false };
  const cbuf = [1, 1, 1];
  function setup(o) {
    const s = S; s.o = o; s.platform = asPlatform(ctx, o.platform); const node = o.node; if (o.pos ?? o.from) s.pos.copy(o.pos ?? o.from); else if (node) { node.updateWorldMatrix(true, false); s.pos.setFromMatrixPosition(node.matrixWorld); } if (node && (o.pos ?? o.from) === undefined && o.offset) s.pos.copy(o.offset).applyMatrix4(node.matrixWorld);
    if (o.normal) s.n.copy(o.normal).normalize(); else if (o.dir) s.n.copy(o.dir).normalize(); else s.n.copy(UP); if (o.dir) s.d.copy(o.dir).normalize(); else if (o.normal) s.d.copy(s.n); else if (node) s.d.set(0, 1, 0).transformDirection(node.matrixWorld); else s.d.copy(UP); if (!isFinite(s.n.x + s.d.x) || s.n.lengthSq() < 0.5) s.n.copy(UP); if (s.d.lengthSq() < 0.5) s.d.copy(UP);
    s.k = num(o.scale, o.size) ?? 1; s.color = o.color !== undefined && o.color !== null ? colorTo(o.color, cbuf, _col) : null; s.stamp = o.decal ?? false; return s;
  }
  /** Play a one-shot recipe with the current S. */
  function run(name, s) { fx.env(s.pos, s.platform); FX[name](fx, s); }

  /** An explosion with explicit parameters, used for secondary detonations. */
  fx.blast = (pos, normal, platform, cfg) => { const s = setup({ pos, normal, platform }); fx.env(s.pos, s.platform); explode(fx, s, cfg); };

  // ── continuous effects
  const pool = [];
  class Emitter {
    constructor() { this.pos = new Vector3(); this.prev = new Vector3(); this.dir = new Vector3(); this.off = new Vector3(); this.ldir = new Vector3(); this.gen = 0; this.col = [1, 1, 1]; }
    begin(name, s, o) { this.name = name; this.def = LOOP[name]; this.node = o.node ?? null; this.platform = s.platform; this.k = s.k; this.life = num(o.life, o.time, o.seconds) ?? Infinity; this.t = 0; this.acc = rnd(); this.acc2 = rnd(); this.acc3 = rnd(); this.on = true; this.lod = 1; this.light = null; this.lightT = 0; this.trail = null; this.color = s.color ? (this.col[0] = s.color[0], this.col[1] = s.color[1], this.col[2] = s.color[2], this.col) : null; this.rate = o.rate ?? 1; this.vehicle = o.vehicle ? ctx.convoy.vehicle(o.vehicle) ?? null : s.platform?.vehicle ?? null; this.pos.copy(s.pos); this.prev.copy(s.pos); this.dir.copy(s.d); this.gen++; this.sunT = 0; this.sun = 1; this.share = 1;
      if (this.node) { const inv = _m.copy(this.node.matrixWorld).invert(); this.off.copy(s.pos).applyMatrix4(inv); this.ldir.copy(s.d).transformDirection(inv); } else if (this.platform) { this.platform.toLocal(s.pos, this.off); this.platform.dirToLocal(s.d, this.ldir); } return this; }
    track() { this.prev.copy(this.pos); if (this.node) { this.node.updateWorldMatrix(true, false); this.pos.copy(this.off).applyMatrix4(this.node.matrixWorld); this.dir.copy(this.ldir).transformDirection(this.node.matrixWorld); } else if (this.platform) { this.platform.toWorld(this.off, this.pos); this.platform.dirToWorld(this.ldir, this.dir); } }
    tick(dt) {
      this.t += dt; if (this.t >= this.life) return this.finish(); this.track(); if (this.node && !attached(this.node)) return this.finish(); if (this.platform && !this.platform.enabled) return this.finish(); if (this.node && !shown(this.node)) return;
      const d = ctx.camera.position.distanceTo(this.pos); this.lod = this.rate * clamp(1.25 - d / 260, 0.35, 1); const E = fx.E.reset(); if ((this.sunT -= dt) <= 0) { this.sunT = 0.35 + rnd() * 0.3; this.sun = inSun(ctx.physics, _a.copy(this.pos).setY(this.pos.y + 0.4), fx.sunDir) ? 1 : 0.12; const f = floorUnder(ctx.physics, this.pos, 14); this.floor = f.platform || this.pos.y < 4 ? f.y : -1e4; } E.sun = this.sun; E.floor = this.floor; if (this.platform) { E.platform = ctx.physics.platforms.indexOf(this.platform); if (this.name !== 'dust_plume') this.platform.velocityAt(this.pos, E.vel); } else if (this.name !== 'dust_plume') E.air = airAt(this.pos); this.def.tick(fx, this, dt);
    }
    finish() { if (!this.on) return; this.on = false; this.def.end?.(fx, this); }
  }
  const attached = (n) => { let o = n; while (o.parent) o = o.parent; return o === ctx.scene || o === ctx.viewScene || o.isScene; }, shown = (n) => { for (let o = n; o; o = o.parent) if (!o.visible) return false; return true; };
  function startLoop(name, s, o) { const e = (pool.pop() ?? new Emitter()).begin(name, s, o); fx.env(s.pos, s.platform); e.floor = fx.E.floor; e.sun = fx.E.sun; e.def.setup?.(fx, e); fx.list.push(e); const g = e.gen; return { get alive() { return e.on && e.gen === g; }, stop() { if (e.gen === g) e.finish(); }, set(v = {}) { if (e.gen !== g) return this; if (v.scale !== undefined) e.k = v.scale; if (v.rate !== undefined) e.rate = v.rate; if (v.color) { colorTo(v.color, e.col, _col); e.color = e.col; } if (v.life !== undefined) { e.life = e.t + v.life; } if (v.pos) { if (e.node) e.off.copy(v.pos).applyMatrix4(_m.copy(e.node.matrixWorld).invert()); else if (e.platform) e.platform.toLocal(v.pos, e.off); else e.pos.copy(v.pos); } if (v.dir) { if (e.node) e.ldir.copy(v.dir).transformDirection(_m.copy(e.node.matrixWorld).invert()); else if (e.platform) e.platform.dirToLocal(v.dir, e.ldir); e.dir.copy(v.dir).normalize(); } return this; } }; }
  fx.start = (name, o) => { const keep = { ...S, pos: _keepP.copy(S.pos), n: _keepN.copy(S.n), d: _keepD.copy(S.d) }, env = _keepE; copyEnv(fx.E, env); const h = startLoop(name, setup(o), o); S.pos.copy(keep.pos); S.n.copy(keep.n); S.d.copy(keep.d); S.k = keep.k; S.platform = keep.platform; S.color = keep.color; S.o = keep.o; S.stamp = keep.stamp; copyEnv(env, fx.E); return h; };
  const _keepP = new Vector3(), _keepN = new Vector3(), _keepD = new Vector3(), _keepE = new Env(), copyEnv = (a, b) => { b.platform = a.platform; b.floor = a.floor; b.sun = a.sun; b.scale = a.scale; b.ride = a.ride; b.air = a.air; b.slow = a.slow; b.vel.copy(a.vel); b.edge = a.edge; b.near = a.near; b.ground = a.ground; for (let i = 0; i < 3; i++) b.tint[i] = a.tint[i]; };

  // ── beams, lasers, arcs: objects that redraw themselves until stopped
  class Beam {
    constructor(kind, o) { this.kind = kind; this.a = new Vector3(); this.b = new Vector3(); this.dir = new Vector3(0, 0, -1); this.len = 60; this.node = null; this.platform = null; this.la = new Vector3(); this.lb = new Vector3(); this.ldir = new Vector3(); this.color = kind === 'electric_arc' ? [6, 13, 20] : kind === 'laser_sight' ? [12, 0.5, 0.15] : [16, 5.4, 1.4]; this.w = kind === 'laser_sight' ? 0.02 : kind === 'electric_arc' ? 0.03 : 0.22; this.k = 1; this.t = 0; this.life = Infinity; this.seed = rnd() * 10; this.fade = 0; this.dead = false; this.acc = 0; this.hit = true; this.toNode = null; this.set(o); }
    set(o = {}) {
      if (o.node !== undefined) this.node = o.node; if (o.platform !== undefined) this.platform = asPlatform(ctx, o.platform); if (o.scale !== undefined) this.k = o.scale; if (o.width !== undefined) this.w = o.width; if (o.color !== undefined) { colorTo(o.color, _rgb, _col); const e = this.kind === 'laser_sight' ? 9 : 16, m = Math.max(_rgb[0], _rgb[1], _rgb[2], 1e-3), g = m > 1.5 ? 1 : e / m; for (let i = 0; i < 3; i++) this.color[i] = _rgb[i] * g; } if (o.hit !== undefined) this.hit = o.hit; if (o.life !== undefined) this.life = this.t + o.life; if (o.intensity !== undefined) this.gain = o.intensity;
      const from = o.from ?? o.pos, to = o.to ?? o.target ?? o.end; if (from) { this.a.copy(from); if (this.node) this.la.copy(from).applyMatrix4(_m.copy(this.node.matrixWorld).invert()); else if (this.platform) this.platform.toLocal(from, this.la); } else if (this.node && o.node) { this.la.set(0, 0, 0); }
      if (to?.isObject3D) this.toNode = to; else if (to) { this.toNode = null; this.b.copy(to); this.hasTo = true; if (this.platform) this.platform.toLocal(to, this.lb); } if (o.dir) { this.dir.copy(o.dir).normalize(); this.hasTo = false; if (this.node) this.ldir.copy(this.dir).transformDirection(_m.copy(this.node.matrixWorld).invert()); } if (o.length !== undefined) this.len = o.length; return this;
    }
    stop(t = 0.12) { if (!this.dead) { this.dead = true; this.fadeT = t || 0.001; this.fadeL = this.fadeT; } }
    get alive() { return !this.dead; }
    draw(dt) {
      this.t += dt; if (this.t > this.life) this.stop(); let g = Math.min(1, this.t / 0.05 + 0.3) * (this.gain ?? 1); if (this.dead) { this.fadeT -= dt; if (this.fadeT <= 0) return false; g *= this.fadeT / this.fadeL; }
      if (this.node) { this.node.updateWorldMatrix(true, false); this.a.copy(this.la).applyMatrix4(this.node.matrixWorld); if (!this.hasTo && !this.toNode && this.ldir.lengthSq() > 0) this.dir.copy(this.ldir).transformDirection(this.node.matrixWorld); } else if (this.platform) { this.platform.toWorld(this.la, this.a); if (this.hasTo) this.platform.toWorld(this.lb, this.b); } if (this.toNode) { this.toNode.updateWorldMatrix(true, false); this.b.setFromMatrixPosition(this.toNode.matrixWorld); } else if (!this.hasTo) this.b.copy(this.a).addScaledVector(this.dir, this.len);
      if (this.kind === 'electric_arc' && !this.hasTo && !this.toNode) { if (!this.off || (this.reT -= dt) < 0) { this.reT = 0.05 + rnd() * 0.06; (this.off ??= new Vector3()).set(rr(-1, 1), rr(-0.5, 1), rr(-1, 1)).normalize().multiplyScalar(rr(0.6, 1.5) * this.k); } this.b.copy(this.a).add(this.off); }
      const { a, b, k } = this, c = this.color, w = this.w * k; if (!isFinite(a.x + b.x)) return true;
      if (this.kind === 'laser_sight') { const f = g * (0.75 + 0.25 * Math.sin(U.uTime.value * 47 + this.seed)); lines.add(LINE.laser, a.x, a.y, a.z, b.x, b.y, b.z, w, w, c[0] * f, c[1] * f, c[2] * f, this.seed, 0, 0, 0.02); this.dot(b, 0.09 * k, 5 * f, c); this.dot(a, 0.07 * k, 3 * f, c); return true; }
      if (this.kind === 'electric_arc') { const L = a.distanceTo(b), n = Math.max(2, Math.round(3 * Math.min(2, k))), time = U.uTime.value; for (let i = 0; i < n; i++) { const f = g * (i ? 0.45 : 1) * (0.6 + 0.4 * Math.sin(time * 71 + i * 9 + this.seed)); lines.add(LINE.arc, a.x, a.y, a.z, b.x, b.y, b.z, w * (i ? 0.6 : 1), w * (i ? 0.5 : 0.8), c[0] * f, c[1] * f, c[2] * f, this.seed + i * 3.7, time, L * (0.1 + 0.05 * i), 0.03); } this.dot(a, 0.22 * k, 1.6 * g, c); this.dot(b, 0.3 * k, 2.2 * g, c); this.acc += dt * 22; while (this.acc > 1) { this.acc -= 1; fx.env(b, this.platform); sparks(fx, K.cyan, 2, b, UP, 1, 1.5, 6); } return true; }
      // width is the diameter of the solid part in metres
      const pulse = 0.92 + 0.08 * Math.sin(U.uTime.value * 60 + this.seed), h = w * 0.62 * pulse, A = (k1, k2, layer) => lines.add(LINE.beam, a.x, a.y, a.z, b.x, b.y, b.z, h * k1, h * k1 * 1.15, c[0] * k2 * g, c[1] * k2 * g, c[2] * k2 * g, this.seed + layer, 0, layer, layer ? 0.5 : 0.1); A(1, 0.3, 0); A(2.7, 0.16, 1); A(8, 0.012, 2); this.dot(a, w * 3, 1.1 * g, c);
      if (dt > 0 && !this.dead && k * w > 0.15) { const L = a.distanceTo(b); this.acc2 = (this.acc2 ?? 0) + dt * Math.min(60, L * 1.4) * fx.q; while (this.acc2 > 1) { this.acc2 -= 1; _f.lerpVectors(a, b, rnd()); fx.E.reset(); fx.E.tint[0] = c[0] / 16; fx.E.tint[1] = c[1] / 6; fx.E.tint[2] = c[2] / 1.4; sparks(fx, K.ember, 1, _f, UP, 2, 0.5, 2.5, 1); fx.E.reset(); } }
      if (this.hit && dt > 0 && !this.dead) { this.dot(b, w * 5, 1.6 * g, c); this.acc += dt * 60; _f.subVectors(a, b).normalize(); while (this.acc > 1) { this.acc -= 1; fx.env(b, this.platform); const s = rnd(); if (s < 0.6) sparks(fx, K.blast, 1, b, UP, 0.8, 4, 13, k); else if (s < 0.85) burst(fx, T.smokePuff, 1, b, UP, 0.5, 1, 4, 2.2 * k); else glow(fx, T.rays, b, 0.7 * k, 7, 0, HOT); } if (rnd() < dt * 18) lights.flash(b, { color: [c[0] / 16, c[1] / 16, c[2] / 16], peak: 120 * k, radius: 14, life: 0.14 }, ctx.camera.position); }
      return true;
    }
    dot(p, size, emit, c) { if (fx.frozen) return; /* paused: last frame's sprites are still there */ const m = Math.max(c[0], c[1], c[2]); fx.E.reset(); const o = puffs.emit(T.glow, p.x, p.y, p.z, 0, 0, 0, fx.E, size); if (o >= 0) { const d = puffs.d; d[o + O.EMIT] = emit; d[o + O.LIFE] = 1e-4; d[o + O.TINT] = c[0] / m; d[o + O.TINT + 1] = c[1] / m; d[o + O.TINT + 2] = c[2] / m; } }
  }
  // ── telegraphs
  class Tele {
    constructor(kind, s, o) { this.strip = kind === 'telegraph_strip'; this.c = new Vector3(); this.x = new Vector3(); this.y = new Vector3(); this.lc = new Vector3(); this.lx = new Vector3(); this.ly = new Vector3(); this.platform = s.platform; this.color = s.color ? [...s.color] : [1, 0.085, 0.012]; this.t = 0; this.time = num(o.time, o.life, o.duration) ?? 1.2; this.p = null; this.dead = false; this.out = 1; this.place(s, o); }
    place(s, o) {
      const n = o.normal ? _a.copy(o.normal).normalize() : _a.copy(UP); if (this.strip) { const from = o.from ?? o.pos ?? s.pos, to = o.to ?? o.end; let L; if (to) { _b.subVectors(to, from); L = _b.length(); this.c.copy(from).addScaledVector(_b, 0.5); } else { L = num(o.length) ?? 10 * s.k; _b.copy(o.dir ?? FWD).normalize(); this.c.copy(from).addScaledVector(_b, o.centered ? 0 : L / 2); } this.y.copy(_b).addScaledVector(n, -_b.dot(n)).normalize(); this.x.crossVectors(this.y, n).normalize(); this.hw = (num(o.width) ?? 2) / 2; this.hl = L / 2; } else { this.c.copy(o.pos ?? s.pos); perp(n, this.x); this.y.crossVectors(n, this.x); this.hw = this.hl = num(o.radius) ?? 2 * s.k; }
      this.c.addScaledVector(n, 0.035); if (this.platform) { const P = this.platform; P.toLocal(this.c, this.lc); P.dirToLocal(this.x, this.lx); P.dirToLocal(this.y, this.ly); }
    }
    get alive() { return !this.dead; }
    set(o = {}) { if (o.progress !== undefined) this.p = o.progress; if (o.color) colorTo(o.color, this.color, _col); if (o.time !== undefined) { this.time = o.time; this.t = 0; } if (o.radius !== undefined) this.hw = this.hl = o.radius; if (o.width !== undefined) this.hw = o.width / 2; if (o.pos || o.from || o.to) this.place(setup({ platform: this.platform, ...o }), { radius: this.strip ? undefined : this.hw, width: this.hw * 2, length: this.hl * 2, dir: o.dir ?? this.y.clone(), ...o }); return this; }
    stop() { this.dead = true; }
    draw(dt) { this.t += dt; const t = this.p ?? this.t / this.time; if (this.p === null && this.t > this.time) this.dead = true; if (this.dead) { this.out -= dt * 7; if (this.out <= 0) return false; } if (this.platform) { const P = this.platform; if (!P.enabled) return false; P.toWorld(this.lc, this.c); P.dirToWorld(this.lx, this.x); P.dirToWorld(this.ly, this.y); } _rgb[0] = this.color[0] * this.out; _rgb[1] = this.color[1] * this.out; _rgb[2] = this.color[2] * this.out; tele.add(this.strip ? 1 : 0, this.c, this.x, this.y, this.hw, this.hl, _rgb, t); return true; }
  }

  const view = new ViewFx(ctx, fx, { uniforms, haze, lights: NL }), projectiles = new Projectiles(ctx, fx);
  /** Spawn an effect by name. Continuous effects return a live handle; one-shots return an inert one. */
  function spawn(name, o = {}) {
    try {
      if (LOOP[name]) return startLoop(name, setup(o), o); if (FX[name]) { run(name, setup(o)); return NOOP; }
      if (name === 'beam' || name === 'laser_sight' || name === 'electric_arc') { const b = new Beam(name, o); if (name === 'electric_arc' && o.life === undefined) b.life = 0.16; fx.beams.add(b); return b; }
      if (name === 'telegraph_circle' || name === 'telegraph_strip') { const t = new Tele(name, setup(o), o); fx.teles.add(t); return t; } if (name === 'speed_lines') return speedLines(o);
      if (!warned.has(name)) { warned.add(name); console.warn(`[fx] unknown effect "${name}"`); }
    } catch (e) { console.error(`[fx] spawn("${name}") failed`, e); } return NOOP;
  }
  const warned = new Set();
  // Streaks rushing past the camera during a dash or a leap.
  const speed = { on: 0, level: 0, acc: 0 }; function speedLines(o) { const life = num(o.life, o.time) ?? 0.35; speed.on = Math.max(speed.on, life); speed.level = Math.max(speed.level, num(o.scale) ?? 1); return { alive: true, stop() { speed.on = 0; }, set(v = {}) { if (v.scale !== undefined) speed.level = v.scale; return this; } }; }

  // ── reactions to game events
  const on = (n, f) => ctx.events.on(n, (e) => { if (fx.auto) f(e); });
  const TRACE = { kestrel: { color: [18, 9.5, 3.6], width: 0.017, tail: 9, speed: 460 }, anvil: { color: [15, 7.5, 2.6], width: 0.012, tail: 5, speed: 320 }, battery: { color: [24, 11, 3.6], width: 0.055, tail: 16, speed: 520 }, enemy: { color: [22, 4.2, 0.9], width: 0.024, tail: 11, speed: 300 } };
  on('tracer', ({ from, to, team, weapon }) => {
    if (weapon === 'longbow') { lines.tracer(from, to, { color: [10, 22, 30], width: 0.05, tail: 40, speed: 1400 }); lines.ion(from, to, { life: 0.75, width: 0.035, width1: 0.16, color: [2.2, 6.5, 9] }); return; } if (weapon === 'lance') { lines.tracer(from, to, { color: [30, 60, 80], width: 0.35, tail: 90, speed: 2200 }); lines.ion(from, to, { life: 1.5, width: 0.3, width1: 1.3, color: [4, 11, 15] }); return; }
    const t = team === 'enemy' ? TRACE.enemy : TRACE[weapon] ?? TRACE.kestrel; if (weapon === 'lancer') { lines.tracer(from, to, { color: [34, 6, 1.4], width: 0.06, tail: 50, speed: 1200 }); lines.ion(from, to, { life: 0.6, width: 0.04, width1: 0.16, color: [9, 1.3, 0.3] }); return; } lines.tracer(from, to, t);
  });
  const SURF = { metal: 'impact_metal', grate: 'impact_grate', salt: 'impact_salt', rubber: 'dust_puff', glass: 'impact_glass', robot: 'impact_robot', armor: 'impact_armor', shield: 'impact_shield', concrete: 'impact_metal' }; const io = { pos: null, normal: null, dir: null, platform: null, scale: 1, decal: true }; const BIG = { battery: 2.6, heavybolt: 1.7, shell: 2.6, lance: 3.5, longbow: 1.7, lancer: 1.6, anvil: 0.8, harpoon: 2.4 };
  /** Doors, carriages and hanging loads move against their car, so they take no decals. */
  const moving = (P, p) => { if (!P) return false; P.toLocal(p, _c); for (const c of P.colliders) if (c.enabled && c.tags.length && c.tags.includes('dynamic') && c.aabb.distanceToPoint(_c) < 0.04) return true; return false; };
  on('impact', (e) => { io.pos = e.point; io.normal = e.normal; io.dir = e.dir ?? null; io.platform = e.platform; io.scale = BIG[e.weapon] ?? 1; io.decal = !e.target && e.surface !== 'salt' && !moving(e.platform, e.point); if (e.surface === 'salt') { io.decal = false; if (ctx.camera.position.distanceTo(e.point) > 160) return; } spawn(SURF[e.surface] ?? 'impact_metal', io); if (e.weapon === 'longbow' || e.weapon === 'lance') { fx.env(e.point, e.platform); sparks(fx, K.cyan, 12, e.point, e.normal, 0.8, 4, 16, 1.2); glow(fx, T.burst, e.point, 0.6 * io.scale, 14, 0.12, CYAN); fx.light(e.point, { color: [0.4, 0.85, 1], peak: 60, radius: 9, life: 0.14 }); } });
  const refR = { small: 2.5, medium: 5, large: 8, boss: 14, grenade: 5.5, barrel: 6 };
  on('explosion', (e) => { const kind = refR[e.kind] ? e.kind : 'medium'; spawn(`explosion_${kind}`, { pos: e.pos, normal: e.normal, platform: e.platform, scale: clamp((e.radius ?? refR[kind]) / refR[kind], 0.6, 1.8), decal: true }); });
  on('weapon:fire', (e) => { const flashAt = e.muzzle ?? e.origin; if (e.viewMuzzle) view.fire(e); else spawn(`muzzle_${FX[`muzzle_${e.weapon}`] ? e.weapon : 'kestrel'}`, { pos: flashAt, dir: e.dir }); if (e.viewMuzzle && flashAt) { const c = e.weapon === 'longbow' ? CYAN : [1, 0.6, 0.28], pk = e.weapon === 'anvil' ? 130 : e.weapon === 'longbow' ? 150 : 60; fx.light(flashAt, { color: c, peak: pk, radius: 14, life: 0.075 }); } });
  on('enemy:fire', (e) => { const big = e.weapon === 'heavybolt' || e.enemy?.type === 'bulwark'; spawn('muzzle_enemy', { pos: e.muzzle, dir: e.dir, scale: big ? 1.7 : e.enemy?.type === 'lancer' ? 1.5 : 1, platform: e.enemy?.platform }); });
  on('raider:fire', (e) => spawn('muzzle_enemy', { pos: e.muzzle, dir: e.dir, scale: 1.8 }));
  on('turret:fire', (e) => { if (!e.muzzle) return; if (e.id === 'lance') { spawn('muzzle_lance', { pos: e.muzzle, dir: e.dir, platform: 'gundeck' }); return; } spawn('muzzle_battery', { pos: e.muzzle, dir: e.dir, scale: e.id === 'harpoon' ? 0.8 : 1, platform: e.id === 'harpoon' ? 'outrider_c' : 'gundeck' }); });
  const DEATH = { drudge: 1, skitter: 0.8, bulwark: 1.8, wasp: 0.9, lancer: 1.2 };
  on('enemy:death', (e) => {
    const k = DEATH[e.type] ?? 1, pos = _c.copy(e.pos).clone(); pos.y += e.type === 'wasp' || e.type === 'skitter' ? 0.2 : 0.4 * k; const o = { pos, normal: UP, platform: e.platform, scale: k }; spawn('debris_robot', o); spawn('sparks', { ...o, scale: 1.5 * k }); setup(o); fx.env(pos, S.platform);
    // something inside lets go: one hot puff, dark smoke, an electric crackle
    burst(fx, T.pop, 2, pos, UP, 0.8, 0.4, 1.4, 0.85 * k); burst(fx, T.smokePuff, 3, pos, UP, 1, 0.8, 2.4, 1.7 * k); burst(fx, T.fireSmoke, 3, pos, UP, 0.5, 0.8, 1.8, 0.9 * k); sparks(fx, K.fine, 16 * k, pos, UP, 1.2, 2, 9); glow(fx, T.core, pos, 0.6 * k, 34, 0.06, HOT); glow(fx, T.burst, pos, 0.75 * k, 10, 0.12, CYAN);
    fx.light(pos, { color: HOT, peak: 80 * k, radius: 8 + 3 * k, life: 0.14 }); const arc = pos.clone(); for (let i = 1; i < 4; i++) fx.later(i * rr(0.09, 0.16), () => spawn('electric_arc', { pos: arc, scale: 0.42 * k, life: 0.07, width: 0.016 }));
    if (e.type === 'wasp') spawn('explosion_small', { ...o, scale: 0.6 }); if (k > 1.5) spawn('explosion_small', { ...o, scale: 1.1 });
  });
  on('enemy:step', (e) => { if (e.weight > 0.35 && e.surface !== 'robot' && ctx.camera.position.distanceTo(e.pos) < 45) { spawn('dust_puff', { pos: e.pos, scale: 0.6 + e.weight * 1.4, platform: e.enemy?.platform }); } });
  on('player:step', (e) => { if (!e.pos || (e.speed ?? 5) < 4) return; setup({ pos: e.pos, platform: e.platform }); fx.env(S.pos, S.platform); burst(fx, T.dustThin, 1, S.pos, UP, 0.8, 0.3, 0.9, e.surface === 'salt' ? 1.6 : 0.75); });
  on('player:land', (e) => { if (!e.pos) return; const k = clamp((e.speed ?? 5) / 9, 0.3, 1.7); spawn('dust_land', { pos: e.pos, scale: k * 0.65 }); if (k > 1 && e.surface !== 'salt') spawn('sparks', { pos: e.pos, scale: 0.4 }); });
  on('player:salt', (e) => { if (e.pos) { spawn('salt_spray', { pos: e.pos, scale: 1.4 }); spawn('dust_land', { pos: e.pos, scale: 1.6 }); } });
  on('player:dash', (e) => { const p = ctx.player?.body?.pos; if (p && e.dir) spawn('dash', { pos: _c.copy(p).setY(p.y + 0.12).clone(), dir: e.dir }); speedLines({ life: 0.22, scale: 0.8 }); });
  on('player:leap', () => speedLines({ life: 0.9, scale: 1 }));
  on('player:slide', (e) => { slide.on = !!e.on; if (e.on) { slide.surface = e.surface; slide.t = 0; if (e.dir) slide.dir.copy(e.dir); } });
  const slide = { on: false, surface: 'metal', t: 0, dir: new Vector3(0, 0, -1), acc: 0 };
  function slideTick(dt) {
    const b = ctx.player?.body; if (!slide.on || !b || !ctx.player.alive || !b.grounded) return; slide.t += dt; slide.acc += dt * 60 * fx.q; if (slide.acc < 1) return; const v = Math.hypot(b.vel.x, b.vel.z), power = clamp(v / 7, 0.2, 1.3); if (v > 1) slide.dir.set(b.vel.x / v, 0, b.vel.z / v);
    // thrown up by the leading boot, a metre in front of the eyes and to the left, so it shows at the bottom of the view
    _c.copy(b.pos).addScaledVector(slide.dir, 1.05); _c.x += slide.dir.z * 0.2; _c.z -= slide.dir.x * 0.2; _c.y += 0.03; fx.env(_c, b.platform); fx.E.vel.addScaledVector(b.vel, 0.85); const hard = slide.surface !== 'salt' && slide.surface !== 'rubber'; let first = true;
    while (slide.acc > 1) {
      slide.acc -= 1; _b.copy(_c).addScaledVector(slide.dir, rr(-0.2, 0.2)); _b.x += rr(-0.09, 0.09);
      if (hard && rnd() < power) { const sd = rnd() < 0.5 ? -1 : 1; _f.copy(slide.dir).multiplyScalar(rr(-0.7, 0.1)).addScaledVector(UP, rr(0.35, 1)); _f.x += sd * slide.dir.z * rr(0.3, 1); _f.z -= sd * slide.dir.x * rr(0.3, 1); _f.normalize(); sparks(fx, rnd() < 0.4 ? K.metal : K.fine, 3, _b, _f, 0.12, 2.5, 7, 1.1); if (first) { first = false; glow(fx, T.rays, _b, 0.16 * rr(0.6, 1.2), 8, 0.03, HOT); glow(fx, T.glow, _b, 0.35, 0.9, 0.04, HOT); if (rnd() < 0.4) fx.light(_f.copy(_b).setY(_b.y + 0.15), { color: HOT, peak: 5, radius: 3.5, life: 0.07 }); } }
      if (rnd() < 0.35) { _f.copy(slide.dir).multiplyScalar(-0.4).addScaledVector(UP, 0.6).normalize(); burst(fx, T.dustThin, 1, _b, _f, 0.6, 0.6, 2.2, 1.9); }
    }
  }
  on('projectile:bounce', (e) => { fx.env(e.point, null); if (e.surface === 'salt') burst(fx, T.dust, 2, e.point, UP, 0.5, 0.5, 2, 0.5); else { sparks(fx, K.fine, 4, e.point, e.normal, 0.8, 1, 4); burst(fx, T.dustThin, 1, e.point, UP, 0.6, 0.3, 1, 0.7); } });
  on('convoy:bump', (e) => { if (!e.pos) return; const k = 0.6 + (e.strength ?? 0.5); spawn('sparks', { pos: e.pos, scale: 1.5 * k }); spawn('dust_puff', { pos: e.pos, scale: 1.4 * k }); });

  // ── per tick
  /** Sky and salt light for particles, recovered from what the environment module computes for its ground: salt = (sun * height + sky) * 0.74 / PI, tinted. */
  function ambient(L) {
    const g = ctx.environment.sky?.u?.uGround?.value; if (!g?.isColor) return; const h = Math.max(fx.sunDir.y, 0) * L.intensity, k = Math.PI / 0.74, sr = Math.max(0.02, g.r * k - L.color.r * h) / Math.PI, sg = Math.max(0.02, (g.g / 0.975) * k - L.color.g * h) / Math.PI, sb = Math.max(0.02, (g.b / 0.93) * k - L.color.b * h) / Math.PI; const q = 0.62; // the deck and the convoy's shadow keep part of the salt's light away
    U.uAmbM.value.set((sr + g.r * q) / 2, (sg + g.g * q) / 2, (sb + g.b * q) / 2); U.uAmbG.value.set((sr - g.r * q) / 2, (sg - g.g * q) / 2, (sb - g.b * q) / 2);
  }
  function sun() {
    const L = ctx.environment?.sun; if (L?.isDirectionalLight) { _a.subVectors(L.position, L.target.position); if (_a.lengthSq() > 1e-6) fx.sunDir.copy(_a).normalize(); const k = L.intensity / Math.PI; U.uSunCol.value.set(L.color.r * k, L.color.g * k, L.color.b * k); ambient(L); } U.uSunDir.value.copy(fx.sunDir); const H = puffs.shade; H.side = fx.sunDir.x < 0 ? 1 : -1; H.slope = fx.sunDir.y / Math.max(0.05, Math.abs(fx.sunDir.x)); const w = ctx.environment?.wind; if (w) fx.wind.copy(w); openAir = clamp(ctx.convoy.speed / Math.max(6, Math.abs(fx.wind.z)), 1, 1.9); U.uWind.value.copy(fx.wind);
  }
  Object.assign(fx, {
    spawn, attach: (name, node, o = {}) => spawn(name, { ...o, node }), view, projectiles, seed: null, textures: tex,
    async init() { await tex.ready; decals.material.map = tex.uniforms.decalA.value; decals.material.normalMap = tex.uniforms.decalN.value; decals.material.needsUpdate = true; },
    setQuality(level) { const Q = QUALITY[level] ?? QUALITY.high; fx.q = Q.q; puffs.limit = Q.puffs; puffs.budget = Q.fill; if (Q.motion !== !!puffs.material.defines.MOTION) { if (Q.motion) puffs.material.defines.MOTION = ''; else delete puffs.material.defines.MOTION; puffs.material.needsUpdate = true; } fx.level = level; },
    update(dt) {
      if (ctx.render?.quality && ctx.render.quality !== fx.level) fx.setQuality(ctx.render.quality); if (dt <= 0) return; U.uTime.value += dt; U.uShutter.value = Math.max(0.004, (ctx.time.scale || 1) / 55); sun(); debris.wind = fx.wind;
      const P = ctx.physics.platforms; puffs.update(dt, fx.wind, P); puffs.relight(ctx.physics, fx.sunDir, dt); lines.update(dt); trails.update(dt, fx.wind); lights.update(dt, U.uTime.value); debris.update(dt); for (const it of debris.items) if (it.trail) { if (it.on && !it.rest && it.t < 1.1) trails.move(it.trail, it.p); else { trails.close(it.trail); it.trail = null; } }
      const p0 = ctx.camera.position; let plumes = 0; for (let i = fx.list.length - 1; i >= 0; i--) { const e = fx.list[i]; if (e.on) e.tick(dt); if (!e.on) { fx.list[i] = fx.list[fx.list.length - 1]; fx.list.pop(); pool.push(e); } else if (e.name === 'dust_plume') { e.share = clamp(1.25 - p0.distanceTo(e.pos) / 130, 0.18, 1); plumes += Math.max(0.5, e.k) * e.share; } } fx.dustK = clamp(fx.dustK + clamp(puffs.budget * 0.8 - puffs.fill, -1, 1) * dt * 0.5, 0.35, 1); fx.plumeLoad = Math.min(1, (13 * fx.dustK) / Math.max(1, plumes)); /* a fixed amount of dust, most of it near the camera, less when the screen is full of it */ for (let i = fx.queue.length - 1; i >= 0; i--) { const q = fx.queue[i]; if ((q.t -= dt) <= 0) { fx.queue.splice(i, 1); q.fn(fx); } } let st = -1e9; for (const v of ctx.convoy.vehicles.values()) if (v.isCar && !v.severed && !v.hidden) st = Math.max(st, v.base.z + v.def.size[2] / 2); fx.stern = st; puffs.shade.z1 = st; slideTick(dt); projectiles.update(dt); decals.update(dt, ctx.convoy.distance);
    },
    lateUpdate(dt, realDt) {
      fx.frozen = dt <= 0; const cam = ctx.camera, p = cam.position; _f.set(0, 0, -1).applyQuaternion(cam.quaternion); U.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / Math.max(1, fu.uResolution.value.y);
      lines.begin(); lines.addTracers(); for (const b of fx.beams) if (!b.draw(dt)) fx.beams.delete(b); projectiles.draw(dt); streaks(dt, p); lines.end(); tele.begin(); for (const t of fx.teles) if (!t.draw(dt)) fx.teles.delete(t); tele.end(); debris.begin(); projectiles.bodies(); debris.end();
      lights.toUniforms(U.uLP.value, U.uLC.value); puffs.write(p, _f, 900, U.uPx.value, fu.uResolution.value.x * fu.uResolution.value.y); spk.flush(); trails.write(p, fx.sunDir); view.update(dt, realDt); if (cold.size && !ctx.headless) warm(); const st = fx.stats; st.puffs = puffs.live; st.fill = +puffs.fill.toFixed(2); st.nearK = +puffs.nearK.toFixed(2); st.lines = lines.n; st.emitters = fx.list.length;
    },
    reset() { puffs.clear(); spk.clear(); lines.clear(); trails.clear(); decals.clear(); debris.clear(); lights.clear(); fx.queue.length = 0; for (const e of fx.list) { e.on = false; e.gen++; e.light = e.trail = null; pool.push(e); } fx.list.length = 0; for (const b of fx.beams) b.dead = true; fx.beams.clear(); for (const t of fx.teles) t.dead = true; fx.teles.clear(); tele.begin(); tele.end(); view.reset(); projectiles.reset(); slide.on = false; speed.on = 0; },
  });
  /** Draw every FX material once, with nothing in it, so no shader compiles in the middle of a fight. */
  const cold = new Set(); for (const m of [tele.mesh, trails.mesh, puffs.mesh, spk.mesh, lines.mesh, decals.mesh, ...debris.group, view.puffs.mesh]) { cold.add(m); m.onAfterRender = () => { cold.delete(m); m.onAfterRender = () => {}; }; }
  function warm() { for (const m of cold) { if (m.visible) continue; m.visible = true; if (m.isInstancedMesh) { m.count = 1; m.instanceMatrix.array.fill(0, 0, 16); m.instanceMatrix.needsUpdate = true; } else if (m.geometry.isInstancedBufferGeometry) { const a = m.geometry.attributes.iA.data; if (m !== spk.mesh) m.geometry.instanceCount = 1; a.array.fill(0, 0, a.stride); a.needsUpdate = true; } else m.geometry.setDrawRange(0, 3); } }
  function streaks(dt, p) { if (speed.on <= 0) { speed.level = 0; return; } speed.on -= dt; const n = 34 * speed.level, z = U.uTime.value; for (let i = 0; i < n; i++) { const h = (i * 0.61803 + 0.13) % 1, a = i * 2.39996, r = 1.6 + h * 4.5, ph = (z * (2.2 + h * 2) + h * 7) % 1; _a.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(ctx.camera.quaternion).add(p).addScaledVector(_f, 11 - ph * 15); const f = 1.5 * speed.level * Math.min(1, speed.on * 6) * Math.sin(ph * 3.14); lines.add(LINE.streak, _a.x, _a.y, _a.z, _a.x - _f.x * 3.4, _a.y - _f.y * 3.4, _a.z - _f.z * 3.4, 0.004, 0.009, f, f * 0.95, f * 0.88, h, 0, 0, 0.05); } }
  fx.setQuality(ctx.render?.quality ?? 'high'); return fx;
}
