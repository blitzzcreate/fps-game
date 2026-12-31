// Draws everything in ctx.combat.projectiles: glowing bolts, missile bodies with exhaust and smoke, grenades, plasma.
import { Vector3 } from 'three';
import { LINE } from './lines.js'; import { O } from './puffs.js'; import { T, K, burst, sparks, tongue } from './effects.js';
import { MORTAR_TRAIL } from './foundry.js';
import { rnd, rr } from './util.js'; import { INK } from './coin.js'; import { WAX, WAX_TRAIL } from './wax.js'; import { STARBOARD, TAG_TRAIL } from './tag.js'; import { PURPLE, STAMP_TRAIL } from './stamp.js'; import { VITRIOL } from './volt.js'; import { SOVEREIGN } from './crown.js';

const RED = [1, 0.2, 0.045], ORANGE = [1, 0.42, 0.1], GOLD = [1, 0.62, 0.26], CYAN = [0.3, 0.8, 1], MOLTEN = [1, 0.4, 0.07];
const STYLE = {
  bolt: { color: RED, width: 0.05, tail: 2.3, core: 11, halo: 0.42, glow: 2.4 }, heavybolt: { color: ORANGE, width: 0.11, tail: 3.6, core: 12, halo: 0.95, glow: 2.6, trail: { life: 0.35, step: 0.7, w0: 0.05, w1: 0.2, alpha: 0.3, hot: 0.12, color: [0.4, 0.36, 0.32] } },
  grenade: { body: 'grenade', spin: 9, size: 1.35, blink: ORANGE, trail: { life: 0.5, step: 0.28, w0: 0.02, w1: 0.12, alpha: 0.35, color: [0.6, 0.58, 0.55] } },
  rocket: { body: 'missile', size: 0.8, flame: 0.9, color: GOLD, trail: { life: 1.5, step: 0.7, w0: 0.1, w1: 0.62, alpha: 0.85, hot: 0.08, color: [0.62, 0.6, 0.57] } }, missile: { body: 'missile', size: 1.25, flame: 1.5, color: ORANGE, trail: { life: 1.9, step: 0.95, w0: 0.14, w1: 0.85, alpha: 0.9, hot: 0.09, color: [0.55, 0.52, 0.49] } },
  shell: { body: 'shell', size: 1.8, color: ORANGE, width: 0.15, tail: 7, core: 14, halo: 1.4, glow: 2.6, trail: { life: 0.8, step: 1.2, w0: 0.08, w1: 0.45, alpha: 0.5, hot: 0.05, color: [0.42, 0.4, 0.38] } },
  harpoon: { body: 'harpoon', size: 1, trail: { life: 0.55, step: 0.8, w0: 0.03, w1: 0.22, alpha: 0.35, color: [0.8, 0.78, 0.74] } },
  lance: { color: CYAN, width: 0.26, tail: 22, core: 26, halo: 1.9, glow: 2.6, trail: { life: 0.9, step: 1.6, w0: 0.1, w1: 0.6, alpha: 0.3, hot: 0, color: [0.6, 0.8, 0.95] } }, plasma: { color: ORANGE, width: 0.2, tail: 1.6, core: 11, halo: 1.2, glow: 3.4, arcs: true, trail: { life: 0.4, step: 0.6, w0: 0.1, w1: 0.3, alpha: 0.35, hot: 0.16, color: [0.3, 0.26, 0.24] } },
  mortar: { body: 'mortar', spin: 0, size: 2.1, color: ORANGE, core: 11, halo: 2.1, glow: 3.4, width: 0.2, tail: 2, ember: 30, trail: MORTAR_TRAIL },
  rivet: { body: 'rivet', size: 1.3, color: GOLD, width: 0.028, tail: 5, core: 13, halo: 0.35, glow: 1.6 },
  /** One gob in the ladle's stream. */ slag: { color: MOLTEN, width: 0.07, tail: 0.5, core: 7, halo: 0.42, glow: 1.5 },
  /** A token on edge in an ink-blue streak. No halo sprite: a pay-out has a hundred of them in the air. */ coin_slug: { body: 'token', spin: 0, size: 1.15, color: INK, width: 0.1, tail: 1.1, core: 7.5, halo: 0, glow: 2.4 },
  /** A message canister, lobbed end over end: brass, a window of ink. */ tube_canister: { body: 'canister', spin: 4, size: 1.5, color: INK, width: 0.13, tail: 1.7, core: 7.5, halo: 1.1, glow: 1.5, trail: { life: 0.55, step: 0.4, w0: 0.05, w1: 0.26, alpha: 0.5, color: [0.10, 0.16, 0.42] } },
  /** A blasting stick, thrown end over end: its red lamp is what one sees of it. */ stick: { body: 'stick', spin: 6, size: 1.35, blink: [1, 0.13, 0.03], color: [1, 0.2, 0.04], width: 0.045, tail: 1.2, core: 6, halo: 0.5, glow: 1.4, trail: { life: 0.5, step: 0.3, w0: 0.02, w1: 0.12, alpha: 0.35, color: [0.6, 0.57, 0.54] } },
  /** Cut salt off the shearer. The picks leave it hot along the cut, so it can be followed in the dark. */ block: { body: 'block', spin: 1.3, size: 1, ember: 26, trail: { life: 0.9, step: 0.5, w0: 0.16, w1: 0.45, alpha: 0.34, hot: 0.1, glow: 0.3, color: [0.76, 0.73, 0.69] } },
  /** What a hewer throws off its head. */ chip: { body: 'stone', spin: 7, size: 4.5, color: [1, 0.72, 0.42], width: 0.03, tail: 1.1, core: 4.5, halo: 0, glow: 0.9 },
  /** A gob of sealing wax, drawn out as it flies. It leaves a thread of red smoke, no sparks. */ wax: { color: WAX, width: 0.085, tail: 1.25, core: 9, halo: 0.8, glow: 2.1, trail: WAX_TRAIL },
  /** A block of ballast out of an adjuster's arms. */ saltblock: { body: 'block', spin: 0.9, size: 0.85, trail: { life: 0.8, step: 0.5, w0: 0.14, w1: 0.42, alpha: 0.4, color: [0.8, 0.78, 0.75] } },
  /** A rigger's rivet: short, thin, hot, and the red-orange of every robot. */ rivet_enemy: { body: 'rivet', size: 1.1, color: RED, width: 0.036, tail: 1.6, core: 11, halo: 0.3, glow: 2 },
  /** A legger's boat-hook dart: long, heavy, wet; a red streak behind it, because it has to be seen coming in the dark. */ dart: { body: 'dart', size: 1, color: RED, width: 0.045, tail: 2.6, core: 9, halo: 0.45, glow: 1.8, trail: { life: 0.4, step: 0.6, w0: 0.02, w1: 0.12, alpha: 0.35, color: [0.62, 0.7, 0.74] } },
  /** One of the Receiver's tickets on its way: starboard green and nothing else. */ tag: { body: 'ticket', spin: 0, size: 1, color: STARBOARD, width: 0.07, tail: 1.6, core: 2, halo: 0.6, glow: 0.9, trail: TAG_TRAIL },
  /** A seal of the Trustee's: a die, face first, in stamp purple. Its streak covers the snow behind it. */ stamp: { body: 'die', spin: 0, size: 1.6, color: PURPLE, width: 0.2, tail: 2.2, core: 1.1, halo: 1.15, glow: 0.5, trail: STAMP_TRAIL },
  /** A packer's rivets on the pass: thin, long, red-orange, with a dark thread behind them, or they would be lost on ice in the sun. */ burst: { color: RED, width: 0.05, tail: 2.1, core: 11, halo: 0.34, glow: 2.2, trail: { life: 0.22, step: 0.8, w0: 0.02, w1: 0.07, alpha: 0.4, color: [0.12, 0.05, 0.04] } },
  /** What a jumper's spark pistol fires: a short blue thread that crackles. */ spark: { color: VITRIOL, width: 0.055, tail: 1.5, core: 6, halo: 0.42, glow: 1.6, crackle: 1 },
  /** A charge thrown as one: a ball of it, for whoever does not draw a `bolt`. */ boltshot: { color: VITRIOL, width: 0.16, tail: 3.2, core: 6, halo: 1.3, glow: 1.8, crackle: 3 },
  /** A block a mason has pulled out of a wall: wet and white, it drags slush behind it. (Part six's `block` comes hot off the shearer.) */ sawn: { body: 'sawn', spin: 2.2, size: 1.7, drip: 26, trail: { life: 0.5, step: 0.35, w0: 0.10, w1: 0.26, alpha: 0.6, color: [0.96, 0.95, 0.9] } },
  /** A writ: a gold disc that skims flat and turns as it goes. */ writ: { body: 'writ', flat: 13, size: 1, color: SOVEREIGN, width: 0.10, tail: 2.6, core: 4.5, halo: 0.42, glow: 0.8, trail: { life: 0.28, step: 0.6, w0: 0.03, w1: 0.10, alpha: 0.5, color: [0.9, 0.55, 0.12] } },
  /** A brass hand's marlinspike: point first, brass, a red-orange streak behind it so that whoever hangs on a wall sees it coming. */ spike: { body: 'spike', size: 1.15, color: RED, width: 0.05, tail: 2.2, core: 10, halo: 0.5, glow: 2, trail: { life: 0.35, step: 0.5, w0: 0.02, w1: 0.09, alpha: 0.4, color: [0.5, 0.36, 0.2] } },
  debris: { body: 'lump', spin: 7, size: 1, trail: { life: 1.2, step: 0.5, w0: 0.08, w1: 0.4, alpha: 0.8, hot: 0.2, color: [0.13, 0.12, 0.11] } },
};
const _d = new Vector3(), _a = new Vector3(), _b = new Vector3();
export class Projectiles {
  constructor(ctx, fx) { this.ctx = ctx; this.fx = fx; this.open = new Set(); ctx.events.on('projectile:spawn', ({ p }) => this._begin(p)); ctx.events.on('projectile:end', ({ p }) => this._end(p)); }
  _begin(p) { if (p._fx) return p._fx; const st = p.kind === 'bolt' && p.source?.type === 'hewer' ? STYLE.chip : p.kind === 'block' && (this.ctx.convoy.train === 11 || p.source?.type === 'mason') ? STYLE.sawn : (p.kind === 'rivet' || p.kind === 'lift_rivet') && p.team === 'enemy' ? STYLE.rivet_enemy /* the store gun's are gold */ : STYLE[p.kind] ?? STYLE.bolt, f = (p._fx = { st, trail: null, start: p.pos.clone(), roll: rnd() * 6.28, acc: rnd(), last: 0 }); if (st.trail) { f.trail = this.fx.trails.open(p.pos, { ...st.trail, sun: 1 }); if (f.trail) this.open.add(f.trail); } return f; }
  _end(p) { const f = p._fx; if (f?.trail) { this.fx.trails.move(f.trail, p.pos); this.fx.trails.close(f.trail); this.open.delete(f.trail); f.trail = null; } }
  reset() { this.open.clear(); }
  update(dt) {
    for (const p of this.ctx.combat.projectiles) { const f = p._fx ?? this._begin(p); if (f.trail) { _a.copy(p.pos); if (f.st.body === 'missile') _a.addScaledVector(_d.copy(p.vel).normalize(), -0.62 * f.st.size); this.fx.trails.move(f.trail, _a); } f.roll += dt * (f.st.flat ?? f.st.spin ?? 3); }
  }
  _dot(p, size, emit, c) { const P = this.fx.puffs; const o = P.emit(T.glow, p.x, p.y, p.z, 0, 0, 0, this.fx.E.reset(), size); if (o >= 0) { const d = P.d; d[o + O.EMIT] = emit; d[o + O.LIFE] = 1e-4; d[o + O.TINT] = c[0]; d[o + O.TINT + 1] = c[1]; d[o + O.TINT + 2] = c[2]; P.ink(o, c); } }
  /** Streaks and glows; called between lines.begin() and lines.end(). */
  draw(dt) {
    const L = this.fx.lines, cam = this.ctx.camera.position, time = this.fx.uniforms.uTime.value;
    for (const p of this.ctx.combat.projectiles) {
      if (!p.alive) continue; const f = p._fx ?? this._begin(p), s = f.st, c = p.color ?? (p.team === 'player' && s.color === RED ? GOLD : s.color); _d.copy(p.vel); const sp = _d.length(); if (sp > 1e-4) _d.multiplyScalar(1 / sp); const big = p.scale ?? 1, dist = cam.distanceTo(p.pos), nf = Math.min(1, Math.max(0.08, (dist - 0.6) / 9)), nc = 0.3 + 0.7 * nf; // dim what passes right in front of the eyes
      if (s.width) { const fly = f.start.distanceTo(p.pos), near = Math.min(1, dist / 6), t = Math.min(s.tail * big * (1.6 - 0.6 * near), fly), w = s.width * big; _b.copy(p.pos).addScaledVector(_d, 0.12 * big); _a.copy(p.pos).addScaledVector(_d, -t); L.add(LINE.tracer, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, w * 0.4, w, c[0] * s.core * nc, c[1] * s.core * nc, c[2] * s.core * nc, 0, 0, 0, 0.03); _a.copy(p.pos).addScaledVector(_d, -t * 0.7); L.add(LINE.streak, _a.x, _a.y, _a.z, _b.x, _b.y, _b.z, w * 3, w * 4, c[0] * s.glow * 0.6 * nf, c[1] * s.glow * 0.6 * nf, c[2] * s.glow * 0.6 * nf, 0, 0, 0, 0.1); if (dt > 0 && s.halo) this._dot(p.pos, s.halo * big, nf * s.glow * (0.9 + 0.1 * Math.sin(time * 60 + f.roll)), c); }
      if (s.flame && dt > 0) { const k = s.flame * big; _a.copy(p.pos).addScaledVector(_d, -0.62 * s.size); _b.copy(_d).negate(); this.fx.E.reset(); tongue(this.fx, T.tongue, _a, _b, 0.12 * k, 0.75 * k * rr(0.8, 1.15), 30, 1e-4, c); this._dot(_a, 0.75 * k, 3.4 * rr(0.8, 1.1), c); this._dot(_a, 0.16 * k, 26, GOLD); }
      if (s.blink && dt > 0) { const b = (time * (p.fuse !== undefined ? 3 + 9 * Math.max(0, 1 - p.fuse) : 4)) % 1 < 0.4 ? 1 : 0.15; this._dot(p.pos, 0.17, 4 * b, s.blink); }
      if (s.arcs) for (let i = 0; i < 2; i++) { const a = time * 9 + i * 3; _a.set(Math.sin(a + i), Math.cos(a * 1.3), Math.sin(a * 0.7)).multiplyScalar(0.34 * big).add(p.pos); L.add(LINE.arc, p.pos.x, p.pos.y, p.pos.z, _a.x, _a.y, _a.z, 0.02, 0.008, 14, 7, 2, i * 7 + f.roll, time, 0.12, 0.02); }
      if (s.crackle && dist < 60) for (let i = 0; i < s.crackle; i++) { const a = time * 11 + i * 2.7 + f.roll; _a.set(Math.sin(a + i), Math.cos(a * 1.3), Math.sin(a * 0.7)).multiplyScalar((0.16 + 0.1 * s.crackle) * big).add(p.pos); L.add(LINE.arc, p.pos.x, p.pos.y, p.pos.z, _a.x, _a.y, _a.z, 0.014, 0.008, 0.16, 0.74, 6.4, i * 7 + f.roll, time, 0.08 * s.crackle, 0.02); }
      if (s.ember && dt > 0) { f.acc += dt * s.ember * this.fx.q; while (f.acc > 1) { f.acc -= 1; this.fx.E.reset(); sparks(this.fx, K.ember, 1, p.pos, _d, 2, 0.3, 1.6); } }
      if (s.drip && dt > 0) { f.acc += dt * s.drip * this.fx.q; while (f.acc > 1) { f.acc -= 1; this.fx.E.reset(); burst(this.fx, rnd() < 0.6 ? T.slushDrop : T.saltBits, 1, p.pos, _d, 2, 0.3, 1.4, 0.9, 0.15); } }
      if (p.kind === 'missile' && dt > 0 && rnd() < dt * 14) { this.fx.E.reset(); sparks(this.fx, K.fine, 1, _a, _b, 0.2, 4, 12); }
    }
  }
  /** Solid bodies; called between debris.begin() and debris.end(). */
  bodies() { for (const p of this.ctx.combat.projectiles) { const s = p._fx?.st; if (!p.alive || !s?.body) continue; _d.copy(p.vel); if (_d.lengthSq() < 1e-6) _d.set(0, 0, -1); else _d.normalize(); if (s.flat) { const a = p._fx.roll; this.fx.debris.put(s.body, p.pos, _d.set(Math.sin(a), 0, Math.cos(a)), s.size * (p.scale ?? 1)); continue; } if (s.spin && s.body !== 'missile' && s.body !== 'rivet') { const a = p._fx.roll * 1.7; _d.set(Math.sin(a) * Math.cos(a * 0.6), Math.cos(a), Math.sin(a * 0.6) + 0.01).normalize(); } this.fx.debris.put(s.body, p.pos, _d, s.size * (p.scale ?? 1), p._fx.roll); } }
}
