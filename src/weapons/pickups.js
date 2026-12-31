// Ammunition and health: open ammunition boxes and med kits standing on the deck of every car, taken by walking over them,
// and the smaller ones that destroyed robots drop, which fly to the player when close.
// Both are drawn by the same instanced sets (instanced.js): a handful of draws however many there are.
import { Vector3, Quaternion, Euler, Color, Matrix4, Group, Mesh, BoxGeometry } from 'three';
import { clamp01, damp, lerp } from '../core/math.js';
import { getMaterial } from '../render/materials.js';
import { DROP } from './defs.js';
import { mod } from '../perks/mod.js';
import { GlowSet, PropSet, worthDrawing } from './instanced.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _c = new Vector3(), _q = new Quaternion(), _e = new Euler(), _l = new Vector3(), _m = new Matrix4(), _s = new Vector3(), UP = new Vector3(0, 1, 0), DOWN = new Vector3(0, -1, 0), SOLID = { solidOnly: true };
const KINDS = ['ammo', 'health', 'grenade'];
/**
 * What stands at each `ammo` and `health` marker: `each` boxes side by side. One box fills every gun and the grenades, one kit heals `health`.
 * A used one comes back after `restock` seconds, one at a time at each marker. Its lamp brightens on the empty spot meanwhile.
 */
export const PLACED = { each: 2, health: 100, scale: 1.25, reach: 1.25, gap: 0.86, restock: { ammo: 30, health: 45 } };
/** Colour of the lamps: amber means usable, green means health. */ const LAMP = { ammo: new Color(1, 0.42, 0.06), health: new Color(0.2, 0.8, 0.32), grenade: new Color(0.1, 0.6, 1) };
/** Dropped ones are the same models, smaller. */ const DROP_SCALE = { ammo: 0.6, health: 0.62, grenade: 1 };
const MAGNET = 3.4, TAKE = 1.05, LIFE = 45, MAX = 24;

/** A plain box with library materials, for when a model is missing. */
const standIn = (w, h, d, paint, glow) => { const g = new Group(), b = new Mesh(new BoxGeometry(w, h, d).translate(0, h / 2, 0), getMaterial(paint)), l = new Mesh(new BoxGeometry(w * 0.7, h * 0.06, 0.02).translate(0, h * 0.85, d / 2 + 0.005), getMaterial(glow)); g.add(b, l); return g; };

export class Pickups {
  constructor(ctx, ar) { this.ctx = ctx; this.ar = ar; this.list = []; this.placed = []; this.t = 0; this.streak = 0; }

  init() {
    const { ctx } = this, A = ctx.assets; ctx.events.on('enemy:death', (e) => this._loot(e)); const all = [...(ctx.convoy?.cars ?? []), ...(ctx.convoy?.outriders ?? [])]; for (const P of all) for (const kind of ['ammo', 'health']) for (const m of P.markersOf(kind)) this._place(P, m, kind);
    const count = (k) => this.placed.filter((b) => b.kind === k).length, look = { ammo: ['M_paint_orange', 'M_glow_amber', 0.56, 0.22, 0.32], health: ['M_paint_white', 'M_glow_green', 0.5, 0.23, 0.34], grenade: ['M_paint_dark', 'M_glow_cyan', 0.26, 0.16, 0.16] };
    this.sets = {}; for (const k of KINDS) { const [paint, glow, w, h, d] = look[k]; this.sets[k] = new PropSet(ctx.scene, A.scene(`weapons/pickup_${k}`) ?? standIn(w, h, d, paint, glow), { max: MAX + count(k), shadow: k !== 'grenade' }); }
    this.glow = new GlowSet(ctx.scene, 2 * (MAX + this.placed.length));
  }
  reset() { this.list.length = 0; for (const b of this.placed) { b.taken = false; b.cool = b.wait = 0; b.fly = b.grow = 1; } this.streak = 0; }

  // ── drops
  /**
   * opts: {kind:'ammo'|'health'|'grenade', platform (object or id), pos (world), vel?, amount?, look?}. Returns the pickup ({pos, rest, dead, pull, ...}).
   * amount multiplies what an ordinary drop gives (25 health). look: 'charge' means that the caller draws it; no model is shown.
   */
  spawn({ kind = 'ammo', platform = null, pos, vel = null, amount = 1, look = null }) {
    const { ctx } = this, P = typeof platform === 'string' ? ctx.convoy.get(platform) : platform; if (this.list.length >= MAX) this.list.shift();
    const p = { kind, amount, look, dead: false, platform: P, pos: new Vector3(), vel: vel ? vel.clone() : new Vector3((Math.random() - 0.5) * 2.4, 3.2, (Math.random() - 0.5) * 2.4), rest: false, age: 0, spin: (Math.random() - 0.5) * 9, yaw: Math.random() * 6.28, tilt: Math.random() * 0.8, pull: 0, scale: 1 }; if (P) P.toLocal(pos, p.pos); else p.pos.copy(pos); this.list.push(p); return p;
  }
  /** Robots drop what the player is short of. Menders are left out: src/enemies gives them a drop of their own. */
  _loot(e) {
    const { ctx, ar } = this, P = ctx.player; if (!e?.pos || ctx.game.cinematic || e.info?.type === 'despawn' || e.type === 'mender') return; let low = 1; for (const id in ar.slots) { const s = ar.slots[id]; if (s.owned) low = Math.min(low, (s.mag + s.reserve) / (s.def.magSize + s.def.reserve)); } const hurt = 1 - P.health / P.maxHealth, big = e.type === 'bulwark' || e.type === 'lancer', r = ctx.rng; this.streak++;
    const at = e.pos.clone(); at.y += 0.4; const drop = (kind) => { this.streak = 0; this.spawn({ kind, platform: e.platform ?? null, pos: at, vel: new Vector3(r.range(-1.4, 1.4), r.range(2.6, 3.8), r.range(-1.4, 1.4)) }); };
    const luck = (p) => mod(ctx, 'loot.chance', p); if (big || r.next() < luck(0.34 + 0.5 * (1 - low) + this.streak * 0.12)) drop('ammo'); if (r.next() < luck((big ? 0.6 : 0.1) + 0.42 * hurt)) drop('health'); if (ar.grenades < ar.maxGrenades && r.next() < luck(big ? 0.7 : 0.16)) drop('grenade');
  }
  _wants(kind) { const P = this.ctx.player; return kind === 'ammo' ? this.ar.needsRounds : kind === 'health' ? P.health < P.maxHealth - 0.5 || P.shieldMax - P.shield > 0.5 : this.ar.grenades < this.ar.maxGrenades; }
  _take(p, at) {
    const { ctx, ar } = this; let amount = 0; if (p.kind === 'ammo') { for (const id in DROP) amount += ar.addAmmo(id, Math.round(mod(ctx, 'pickup.ammo', DROP[id] * p.amount * (id === ar.id ? 1.35 : 0.8)))); if (!amount) return false; } else if (p.kind === 'health') { amount = mod(ctx, 'pickup.heal', 25 * p.amount); ctx.player.heal(amount, 'pickup'); } else { ar.grenades++; amount = 1; }
    ctx.events.emit('pickup', p.look ? { kind: p.kind, amount, pos: at.clone(), look: p.look } : { kind: p.kind, amount, pos: at.clone() }); return true;
  }

  update(dt) {
    if (dt <= 0) return; const { ctx } = this, P = ctx.player; this.t += dt; _c.copy(P.body?.pos ?? P.eyePos).addScaledVector(P.up ?? UP, 0.9); let gone = false;
    for (const p of this.list) {
      p.age += dt; const F = p.platform; if ((F && !F.enabled) || p.age > LIFE) { p.dead = gone = true; continue; } const w = F ? F.toWorld(p.pos, _w) : _w.copy(p.pos), dist = w.distanceTo(_c);
      if (P.alive && !P.mounted && dist < MAGNET && p.age > 0.45 && this._wants(p.kind)) { // drawn to the player, faster and faster
        p.pull = Math.min(1, p.pull + dt * 2.6); if (dist < TAKE && this._take(p, w)) { p.dead = gone = true; continue; } _d.subVectors(_c, w).normalize(); w.addScaledVector(_d, Math.min(lerp(2, 15, p.pull * p.pull) * dt, dist)); if (F) F.toLocal(w, p.pos); else p.pos.copy(w); p.rest = false; p.vel.set(0, 0, 0); p.yaw += dt * 9 * p.pull;
      } else if (!p.rest) { // toss, bounce, settle
        p.pull = 0; p.vel.y -= 17 * dt; p.yaw += p.spin * dt; const fall = Math.max(0.02, -p.vel.y * dt); _v.copy(w); _v.y += 0.15; const g = p.vel.y <= 0 ? ctx.physics.raycast(_v, DOWN, 0.16 + fall, SOLID) : null; w.addScaledVector(p.vel, dt);
        if (g) { w.y = g.point.y; if (g.surface === 'salt') { p.dead = gone = true; continue; } if (p.vel.y < -1.6) { p.vel.y *= -0.32; p.vel.x *= 0.55; p.vel.z *= 0.55; p.spin *= 0.4; } else p.rest = true; } if (F) F.toLocal(w, p.pos); else p.pos.copy(w);
      }
      p.tilt = damp(p.tilt, p.pull > 0.05 ? 0.5 : 0, 7, dt); p.scale = p.pull > 0.4 ? lerp(1, 0.55, (p.pull - 0.4) / 0.6) : 1;
    }
    if (gone) this.list = this.list.filter((p) => !p.dead); this._walk(dt);
  }
  /** Fill the instanced sets with whatever the camera can see. Runs after the camera is final. */
  draw() {
    if (!this.sets || this.ctx.headless) return; const cam = this.ctx.camera, { sets } = this; for (const k in sets) sets[k].begin(); this.glow?.begin();
    for (const b of this.placed) {
      const gone = b.taken && b.fly >= 1; if ((gone && !(b.cool > 0)) || !b.platform.enabled || !b.platform.object3D.visible) continue; _m.multiplyMatrices(b.platform.matrix, b.local);
      if (gone) { const k = 1 - Math.min(1, b.cool / PLACED.restock[b.kind]); if (worthDrawing(cam, _m, 1.2, 40, 14)) this.glow?.push(_m, cam, 0.1, LAMP[b.kind], 0.03 + 0.14 * k * k, 0.7); continue; }
      if (b.taken) { const k = b.fly * b.fly; _m.decompose(_w, _q, _s); _w.lerp(_c, k); _w.y += Math.sin(b.fly * Math.PI) * 0.25; _m.compose(_w, _q, _s.multiplyScalar(1 - 0.75 * k)); }
      else if (b.grow < 1) _m.scale(_s.setScalar(0.15 + 0.85 * b.grow * (2 - b.grow)));
      if (!worthDrawing(cam, _m, 1.2, 75, 14)) continue; const pulse = 0.8 + 0.2 * Math.sin(this.t * 2.6 + b.phase); sets[b.kind].push(_m, pulse); if (!b.taken) this.glow?.push(_m, cam, 0.35, LAMP[b.kind], (0.3 + 0.5 * (1 - b.grow)) * pulse);
    }
    for (const p of this.list) { if (p.look === 'charge' || (p.age > LIFE - 3 && Math.sin(p.age * 18) < 0)) continue; _m.compose(p.pos, _q.setFromEuler(_e.set(p.tilt, p.yaw, p.tilt * 0.6)), _s.setScalar(p.scale * DROP_SCALE[p.kind])); if (p.platform) _m.premultiply(p.platform.matrix); if (!worthDrawing(cam, _m, 0.7, 50)) continue; const pulse = 0.75 + 0.25 * Math.sin(this.t * 5 + p.yaw); sets[p.kind].push(_m, pulse); this.glow?.push(_m, cam, 0.2, LAMP[p.kind], 0.24 * pulse, 0.6); }
    for (const k in sets) sets[k].end(); this.glow?.end();
  }

  // ── standing on the deck
  /** Put the boxes of one marker on the deck in front of it. */
  _place(P, m, kind) {
    const spots = spotsFor(P, m), n = this.placed.length; spots.forEach((pos, i) => { const h = Math.sin((n + i) * 12.9898) * 43758.5453, r = h - Math.floor(h); this.placed.push({ kind, platform: P, marker: m, pos, local: new Matrix4().makeRotationY(m.ry + (r - 0.5) * 0.7).scale(_s.setScalar(PLACED.scale)).setPosition(pos), phase: r * 6.28, /** used up */ taken: false, /** until a new one, s */ cool: 0, /** its neighbour was just used, s */ wait: 0, /** 0..1 on its way to the player */ fly: 1, /** 0..1 coming back */ grow: 1 }); });
  }
  /** Walking over them, and new ones in place of those used. */
  _walk(dt) {
    const { ctx } = this, P = ctx.player, feet = P.body?.pos ?? P.eyePos, can = P.alive && !P.mounted && !ctx.game.cinematic;
    for (const b of this.placed) {
      const F = b.platform; if (b.fly < 1) b.fly = Math.min(1, b.fly + dt * 5); if (b.grow < 1) b.grow = Math.min(1, b.grow + dt * 2.5); if (!F.enabled) continue; F.toWorld(b.pos, _w); /* on plating: anything within reach of the body, which lies out over it */ const wall = P.plate ? clamp01(_d.subVectors(_w, feet).dot(P.up) / 1.8) * 1.8 : 0, dist = P.plate ? _d.addScaledVector(P.up, -wall).length() : Math.hypot(_w.x - feet.x, _w.z - feet.z);
      if (b.taken) { if (b.cool > 0 && (b.cool -= dt) <= 0) { b.taken = false; b.cool = b.wait = b.grow = 0; } continue; }
      if (b.wait > 0) b.wait = dist > 2.4 ? 0 : b.wait - dt; else if (can && dist < PLACED.reach && (P.plate || Math.abs(_w.y - feet.y) < 1.2) && this._useful(b.kind)) this._use(b);
    }
  }
  /** A whole box is not spent on a scratch: 10 health missing (the top quarter comes back by itself), a magazine's worth of room, or a grenade. */
  _useful(kind) { const P = this.ctx.player; return kind === 'ammo' ? this.ar.needsMagazine : P.health <= P.maxHealth - 10 || P.shieldMax - P.shield >= 10; }
  _use(b) {
    const { ctx, ar } = this; let amount = 0; if (b.kind === 'ammo') { for (const s of Object.values(ar.slots)) if (s.owned) amount += ar.addAmmo(s.id, 999); if (ar.grenades < ar.maxGrenades) { amount ||= ar.maxGrenades - ar.grenades; ar.grenades = ar.maxGrenades; } } else amount = ctx.player.heal(mod(ctx, 'pickup.heal', PLACED.health), 'medkit');
    b.taken = true; b.fly = 0; let due = 0; for (const o of this.placed) if (o.marker === b.marker && o !== b) { if (o.taken) due = Math.max(due, o.cool); else o.wait = 4; } /* the one beside it is for later */
    b.cool = due + PLACED.restock[b.kind]; ctx.events.emit('pickup', { kind: b.kind, amount, pos: b.platform.toWorld(b.pos), placed: true });
  }
}

const HALF = 0.42, IN = [1, 0.8, 1.2, 0.6, 1.5, 1.8, 2.2], ALONG = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6];
/** Is there flat, solid deck under a box here, and nothing in the way, molten or about to fall on it? Platform-local. */
export function clearDeck(P, x, y, z) {
  for (const c of P.colliders) { const a = c.aabb; if ((c.solid || c.kind === 'slag' || c.kind === 'press') && a.max.x > x - HALF && a.min.x < x + HALF && a.max.z > z - HALF && a.min.z < z + HALF && a.max.y > y + 0.04 && a.min.y < y + (c.kind === 'press' ? 9 : 1)) return false; }
  for (const [i, j] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { _l.set(x + i * 0.36, y + 0.3, z + j * 0.36); if (!P.colliders.some((c) => { if (!c.solid) return false; const t = c.ray(_l, DOWN, 1, _v); return t >= 0 && Math.abs(t - 0.3) < 0.04; })) return false; }
  return true;
}
/** Markers hug a wall or a rail and face away from it: step in from there, side by side, to the first place where all of them fit. */
function spotsFor(P, m) {
  const s = Math.sin(m.ry), c = Math.cos(m.ry), at = (inn, along) => Array.from({ length: PLACED.each }, (_, i) => { const k = along + (i - (PLACED.each - 1) / 2) * PLACED.gap; return new Vector3(m.pos.x + s * inn + c * k, m.pos.y, m.pos.z + c * inn - s * k); });
  for (const inn of IN) for (const k of ALONG) { const o = at(inn, k); if (o.every((p) => clearDeck(P, p.x, p.y, p.z))) return o; } console.warn(`[pickups] no clear deck at ${P.id}:${m.name}`); return at(0.6, 0);
}
