// Ammunition and health: drops from destroyed robots that fly to the player when close, and the lockers fixed to every vehicle.
// Everything here is drawn by instanced sets (instanced.js): a handful of draws however many there are. Lockers cast one shadow mesh per kind, pickups none.
import { Vector3, Quaternion, Euler, Matrix4, Group, Mesh, BoxGeometry } from 'three';
import { damp, lerp } from '../core/math.js';
import { getMaterial } from '../render/materials.js';
import { DROP, GRENADE } from './defs.js';
import { PropSet, worthDrawing } from './instanced.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _c = new Vector3(), _q = new Quaternion(), _e = new Euler(), _m = new Matrix4(), _s = new Vector3(), DOWN = new Vector3(0, -1, 0), SOLID = { solidOnly: true };
const KINDS = ['ammo', 'health', 'grenade'];
export const LOCKER = { uses: 2, recharge: 40, hold: 0.35, health: 100 };
const MAGNET = 3.4, TAKE = 1.05, LIFE = 45, MAX = 24;

/** A plain box with library materials, for when a model is missing. */
const standIn = (w, h, d, paint, glow, z = 0) => { const g = new Group(), b = new Mesh(new BoxGeometry(w, h, d).translate(0, h / 2, z), getMaterial(paint)), l = new Mesh(new BoxGeometry(w * 0.7, h * 0.06, 0.02).translate(0, h * 0.85, z + d / 2 + 0.005), getMaterial(glow)); g.add(b, l); return g; };

export class Pickups {
  constructor(ctx, ar) { this.ctx = ctx; this.ar = ar; this.list = []; this.lockers = []; this.t = 0; this.streak = 0; }

  init() {
    const { ctx } = this, A = ctx.assets; ctx.events.on('enemy:death', (e) => this._loot(e)); const all = [...(ctx.convoy?.cars ?? []), ...(ctx.convoy?.outriders ?? [])]; for (const P of all) for (const kind of ['ammo', 'health']) for (const m of P.markersOf(kind)) this._locker(P, m, kind);
    const count = (k) => Math.max(1, this.lockers.filter((l) => l.kind === k).length), green = { ammo: ['M_paint_teal', 'M_glow_amber'], health: ['M_paint_white', 'M_glow_green'], grenade: ['M_paint_dark', 'M_glow_cyan'] };
    this.sets = { locker: {}, drop: {} }; for (const k of ['ammo', 'health']) this.sets.locker[k] = new PropSet(ctx.scene, A.scene(`weapons/locker_${k}`) ?? standIn(0.74, 1.1, 0.34, ...green[k], 0.17), { max: count(k), door: 'door', swing: -1.95, shadow: true }); for (const k of KINDS) this.sets.drop[k] = new PropSet(ctx.scene, A.scene(`weapons/pickup_${k}`) ?? standIn(0.26, 0.16, 0.16, ...green[k]), { max: MAX });
  }
  reset() { this.list.length = 0; for (const l of this.lockers) { l.uses = LOCKER.uses; l.cool = 0; l.open = l.target = 0; l.shut = 0; } this.streak = 0; }

  // ── drops
  /** opts: {kind:'ammo'|'health'|'grenade', platform (object or id), pos (world), vel?, amount?} */
  spawn({ kind = 'ammo', platform = null, pos, vel = null, amount = 1 }) {
    const { ctx } = this, P = typeof platform === 'string' ? ctx.convoy.get(platform) : platform; if (this.list.length >= MAX) this.list.shift();
    const p = { kind, amount, platform: P, pos: new Vector3(), vel: vel ? vel.clone() : new Vector3((Math.random() - 0.5) * 2.4, 3.2, (Math.random() - 0.5) * 2.4), rest: false, age: 0, spin: (Math.random() - 0.5) * 9, yaw: Math.random() * 6.28, tilt: Math.random() * 0.8, pull: 0, scale: 1 }; if (P) P.toLocal(pos, p.pos); else p.pos.copy(pos); this.list.push(p); return p;
  }
  /** Robots drop what the player is short of. */
  _loot(e) {
    const { ctx, ar } = this, P = ctx.player; if (!e?.pos || ctx.game.cinematic || e.info?.type === 'despawn') return; let low = 1; for (const id in ar.slots) { const s = ar.slots[id]; if (s.owned) low = Math.min(low, (s.mag + s.reserve) / (s.def.magSize + s.def.reserve)); } const hurt = 1 - P.health / P.maxHealth, big = e.type === 'bulwark' || e.type === 'lancer', r = ctx.rng; this.streak++;
    const at = e.pos.clone(); at.y += 0.4; const drop = (kind) => { this.streak = 0; this.spawn({ kind, platform: e.platform ?? null, pos: at, vel: new Vector3(r.range(-1.4, 1.4), r.range(2.6, 3.8), r.range(-1.4, 1.4)) }); };
    if (big || r.next() < 0.34 + 0.5 * (1 - low) + this.streak * 0.12) drop('ammo'); if (r.next() < (big ? 0.6 : 0.1) + 0.42 * hurt) drop('health'); if (ar.grenades < GRENADE.max && r.next() < (big ? 0.7 : 0.16)) drop('grenade');
  }
  _wants(kind) { const P = this.ctx.player; return kind === 'ammo' ? this.ar.needsAmmo : kind === 'health' ? P.health < P.maxHealth - 0.5 : this.ar.grenades < GRENADE.max; }
  _take(p, at) {
    const { ctx, ar } = this; let amount = 0; if (p.kind === 'ammo') { for (const id in DROP) amount += ar.addAmmo(id, Math.round(DROP[id] * p.amount * (id === ar.id ? 1.35 : 0.8))); if (!amount) return false; } else if (p.kind === 'health') { amount = 25 * p.amount; ctx.player.heal(amount, 'pickup'); } else { ar.grenades++; amount = 1; }
    ctx.events.emit('pickup', { kind: p.kind, amount, pos: at.clone() }); return true;
  }

  update(dt) {
    if (dt <= 0) return; const { ctx } = this, P = ctx.player; this.t += dt; _c.copy(P.body?.pos ?? P.eyePos); _c.y += 0.9; let gone = false;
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
    if (gone) this.list = this.list.filter((p) => !p.dead); for (const l of this.lockers) this._lockerTick(l, dt);
  }
  /** Fill the instanced sets with whatever the camera can see. Runs after the camera is final. */
  draw() {
    if (!this.sets || this.ctx.headless) return; const cam = this.ctx.camera, { locker, drop } = this.sets; for (const k in locker) locker[k].begin(); for (const k in drop) drop[k].begin();
    for (const l of this.lockers) { if (!l.platform.enabled || !l.platform.object3D.visible) continue; _m.multiplyMatrices(l.platform.matrix, l.local); if (worthDrawing(cam, _m, 1.2, 75, 14)) locker[l.kind].push(_m, l.open, l.lit ? 1 : 0.02); }
    for (const p of this.list) { if (p.age > LIFE - 3 && Math.sin(p.age * 18) < 0) continue; _m.compose(p.pos, _q.setFromEuler(_e.set(p.tilt, p.yaw, p.tilt * 0.6)), _s.setScalar(p.scale)); if (p.platform) _m.premultiply(p.platform.matrix); if (worthDrawing(cam, _m, 0.4, 50)) drop[p.kind].push(_m, 0, 0.75 + 0.25 * Math.sin(this.t * 5 + p.yaw)); }
    for (const k in locker) locker[k].end(); for (const k in drop) drop[k].end();
  }

  // ── lockers
  _locker(P, m, kind) {
    const { ctx } = this, l = { kind, platform: P, marker: m, local: new Matrix4().makeRotationY(m.ry).setPosition(m.pos), uses: LOCKER.uses, cool: 0, open: 0, target: 0, shut: 0, lit: true, front: new Vector3() }; this.lockers.push(l);
    // Solid to walk around. It joins the platform's colliders like any other crate.
    const c = Math.cos(m.ry), s = Math.sin(m.ry), off = 0.17; P.addCollider({ name: `locker_${m.name}`, kind: 'locker', type: 'box', surface: 'metal', c: [m.pos.x + s * off, m.pos.y + 0.55, m.pos.z + c * off], s: Math.abs(c) > 0.7 ? [0.74, 1.1, 0.34] : [0.34, 1.1, 0.74] }); l.front.set(m.pos.x + s * 0.36, m.pos.y + 0.85, m.pos.z + c * 0.36);
    ctx.interact.add({ label: () => (kind === 'ammo' ? 'Restock ammunition' : 'Patch up'), hold: LOCKER.hold, radius: 2.1, dot: 0.45, pos: (o) => P.toWorld(l.front, o), enabled: () => P.enabled && l.uses > 0 && this._wants(kind), onUse: () => this._use(l) });
  }
  _use(l) {
    const { ctx, ar } = this; if (l.uses <= 0) return; let amount = 0; if (l.kind === 'ammo') { for (const s of Object.values(ar.slots)) if (s.owned) amount += ar.addAmmo(s.id, 999); if (ar.grenades < GRENADE.max) { ar.grenades = GRENADE.max; amount += 1; } } else amount = ctx.player.heal(LOCKER.health, 'locker');
    l.uses--; l.cool = LOCKER.recharge; l.target = 1; l.shut = 2.2; ctx.audio?.play?.('door_move', { pos: l.platform.toWorld(l.front), volume: 0.35, rate: 1.7 }); ctx.events.emit('pickup', { kind: l.kind, amount, pos: l.platform.toWorld(l.front), locker: true });
  }
  _lockerTick(l, dt) {
    if (l.uses < LOCKER.uses && (l.cool -= dt) <= 0) { l.uses++; l.cool = LOCKER.recharge; } if (l.shut > 0 && (l.shut -= dt) <= 0) l.target = 0; if (l.open !== l.target) { l.open = damp(l.open, l.target, l.target ? 9 : 5, dt); if (Math.abs(l.open - l.target) < 0.003) l.open = l.target; }
    l.lit = l.uses > 0 || (l.cool < 4 && Math.sin(this.t * 10) > 0);
  }
}
