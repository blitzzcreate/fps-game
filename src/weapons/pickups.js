// Ammunition and health: drops from destroyed robots that fly to the player when close, and the lockers fixed to every vehicle.
import { Vector3, Quaternion, Euler, Group, Mesh, BoxGeometry, MeshStandardMaterial, Color } from 'three';
import { clamp, clamp01, damp, ease, lerp } from '../core/math.js';
import { mergeStatic } from '../core/geometry.js';
import { DROP, GRENADE } from './defs.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), _q = new Quaternion(), _e = new Euler(), DOWN = new Vector3(0, -1, 0), UP = new Vector3(0, 1, 0);
const KINDS = { ammo: 'pickup_ammo', health: 'pickup_health', grenade: 'pickup_grenade' };
export const LOCKER = { uses: 2, recharge: 40, hold: 0.35, health: 100 };
const MAGNET = 3.4, TAKE = 1.05, LIFE = 45, MAX = 24;

export class Pickups {
  constructor(ctx, ar) { this.ctx = ctx; this.ar = ar; this.list = []; this.pool = { ammo: [], health: [], grenade: [] }; this.lockers = []; this.t = 0; }

  init() {
    const { ctx } = this; ctx.events.on('enemy:death', (e) => this._loot(e)); const all = [...(ctx.convoy?.cars ?? []), ...(ctx.convoy?.outriders ?? [])];
    for (const P of all) for (const kind of ['ammo', 'health']) for (const m of P.markersOf(kind)) this._locker(P, m, kind);
  }
  reset() { for (const p of this.list) this._free(p); this.list.length = 0; for (const l of this.lockers) { l.uses = LOCKER.uses; l.cool = 0; l.open = l.target = 0; l.shut = 0; } this.streak = 0; }

  // ── drops
  _mesh(kind) { const free = this.pool[kind].pop(); if (free) { free.visible = true; return free; } const g = new Group(), m = this.ctx.assets.instance(`weapons/${KINDS[kind]}`); if (m) { g.add(m); mergeStatic(g); } else g.add(new Mesh(new BoxGeometry(0.26, 0.16, 0.16).translate(0, 0.08, 0), new MeshStandardMaterial({ color: kind === 'health' ? 0xb3aa97 : 0xb8480e, emissive: new Color(kind === 'health' ? 0x1c5a28 : 0x5a3408) }))); g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }
  _free(p) { p.node.removeFromParent(); p.node.visible = false; this.pool[p.kind].push(p.node); }
  /** opts: {kind:'ammo'|'health'|'grenade', platform (object or id), pos (world), vel?, amount?} */
  spawn({ kind = 'ammo', platform = null, pos, vel = null, amount = 1 }) {
    const { ctx } = this, P = typeof platform === 'string' ? ctx.convoy.get(platform) : platform; if (this.list.length >= MAX) { const old = this.list.shift(); this._free(old); }
    const p = { kind, amount, platform: P, node: this._mesh(kind), pos: new Vector3(), vel: vel ? vel.clone() : new Vector3((Math.random() - 0.5) * 2.4, 3.2, (Math.random() - 0.5) * 2.4), rest: false, age: 0, spin: (Math.random() - 0.5) * 9, yaw: Math.random() * 6.28, tilt: Math.random() * 0.8, pull: 0 };
    if (P) P.toLocal(pos, p.pos); else p.pos.copy(pos); (P ? P.object3D : ctx.scene).add(p.node); p.node.position.copy(p.pos); this.list.push(p); return p;
  }
  /** Robots drop what the player is short of. */
  _loot(e) {
    const { ctx, ar } = this, P = ctx.player; if (!e?.pos || ctx.game.cinematic || e.info?.type === 'despawn') return; const S = ar.slots, low = Object.values(S).filter((s) => s.owned).reduce((a, s) => Math.min(a, (s.mag + s.reserve) / (s.def.magSize + s.def.reserve)), 1), hurt = 1 - P.health / P.maxHealth, big = e.type === 'bulwark' || e.type === 'lancer'; this.streak = (this.streak ?? 0) + 1; const r = ctx.rng.next();
    const at = e.pos.clone(); at.y += 0.4; const drop = (kind) => { this.streak = 0; this.spawn({ kind, platform: e.platform ?? null, pos: at, vel: new Vector3(ctx.rng.range(-1.4, 1.4), ctx.rng.range(2.6, 3.8), ctx.rng.range(-1.4, 1.4)) }); };
    if (big || r < 0.34 + 0.5 * (1 - low) + this.streak * 0.12) drop('ammo'); if (ctx.rng.next() < (big ? 0.6 : 0.1) + 0.42 * hurt) drop('health'); if (ar.grenades < GRENADE.max && ctx.rng.next() < (big ? 0.7 : 0.16)) drop('grenade');
  }
  _take(p) {
    const { ctx, ar } = this, P = ctx.player; let amount = 0;
    if (p.kind === 'ammo') { for (const id in DROP) amount += ar.addAmmo(id, Math.round(DROP[id] * p.amount * (id === ar.id ? 1.35 : 0.8))); if (!amount) return false; } else if (p.kind === 'health') { if (P.health >= P.maxHealth - 0.5) return false; amount = 25 * p.amount; P.heal(amount, 'pickup'); } else { if (ar.grenades >= GRENADE.max) return false; ar.grenades++; amount = 1; }
    ctx.events.emit('pickup', { kind: p.kind, amount, pos: p.node.getWorldPosition(new Vector3()) }); return true;
  }

  update(dt) {
    if (dt <= 0) return; const { ctx } = this, P = ctx.player; this.t += dt; const chest = _w.copy(P.body?.pos ?? P.eyePos); chest.y += 0.9; let gone = false;
    for (const p of this.list) {
      p.age += dt; const F = p.platform; if (F && !F.enabled) { p.dead = true; gone = true; continue; } const w = F ? F.toWorld(p.pos, _v) : _v.copy(p.pos); const dist = w.distanceTo(chest), want = P.alive && !P.mounted && dist < MAGNET && p.age > 0.45 && (p.kind === 'ammo' ? this.ar.needsAmmo : p.kind === 'health' ? P.health < P.maxHealth - 0.5 : this.ar.grenades < GRENADE.max);
      if (want) { // drawn to the player, faster and faster
        p.pull = Math.min(1, p.pull + dt * 2.6); _d.subVectors(chest, w); const sp = lerp(2, 15, p.pull * p.pull); w.addScaledVector(_d.normalize(), Math.min(sp * dt, dist)); if (F) F.toLocal(w, p.pos); else p.pos.copy(w); p.rest = false; p.vel.set(0, 0, 0); p.yaw += dt * 9 * p.pull; if (dist < TAKE && this._take(p)) { p.dead = true; gone = true; continue; }
      } else if (!p.rest) {
        p.pull = 0; p.vel.y -= 17 * dt; p.yaw += p.spin * dt; const step = _d.copy(p.vel).multiplyScalar(dt), start = F ? w : _v; const g = ctx.physics.raycast(_w.copy(start).setY(start.y + 0.15), DOWN, 0.15 + Math.max(0.02, -step.y) + 0.01, { solidOnly: true }); p.pos.add(step);
        if (g && p.vel.y <= 0) { if (F) F.toLocal(_w.copy(p.pos).applyMatrix4(F.matrix).setY(g.point.y), p.pos); else p.pos.y = g.point.y; if (p.vel.y < -1.6) { p.vel.y *= -0.32; p.vel.x *= 0.55; p.vel.z *= 0.55; p.spin *= 0.4; } else { p.rest = true; p.tiltTo = 0; } if (g.surface === 'salt') { p.dead = true; gone = true; } } chest.copy(P.body?.pos ?? P.eyePos).setY((P.body?.pos.y ?? 0) + 0.9);
      }
      if (p.age > LIFE) { p.dead = true; gone = true; } p.tilt = damp(p.tilt, p.pull > 0.05 ? 0.5 : 0, 7, dt); p.node.position.copy(p.pos); p.node.quaternion.setFromEuler(_e.set(p.tilt, p.yaw, p.tilt * 0.6)); const s = p.pull > 0.4 ? lerp(1, 0.55, (p.pull - 0.4) / 0.6) : 1; p.node.scale.setScalar(s * (p.age > LIFE - 3 && Math.sin(p.age * 18) < 0 ? 0.001 : 1));
    }
    if (gone) { for (const p of this.list) if (p.dead) this._free(p); this.list = this.list.filter((p) => !p.dead); }
    for (const l of this.lockers) this._lockerTick(l, dt);
  }

  // ── lockers
  _locker(P, m, kind) {
    const { ctx } = this, node = new Group(); node.name = `locker:${m.name}`; node.position.copy(m.pos); node.rotation.y = m.ry; P.object3D.add(node); const l = { kind, platform: P, node, marker: m, uses: LOCKER.uses, cool: 0, open: 0, target: 0, shut: 0, lamps: [], door: null, on: -1 }; this.lockers.push(l);
    const src = ctx.assets.instance(`weapons/locker_${kind}`); if (src) { node.add(src); src.updateMatrixWorld(true); l.door = src.getObjectByName('door'); if (l.door) mergeStatic(l.door); mergeStatic(src, { skip: (o) => o === l.door }); src.traverse((o) => { if (o.isMesh && /glow/i.test(o.material.name)) l.lamps.push(o); }); this._mats(l); } else { const b = new Mesh(new BoxGeometry(0.74, 1.1, 0.34).translate(0, 0.55, 0.17), new MeshStandardMaterial({ color: kind === 'health' ? 0xb8b2a4 : 0x2f5d5c, roughness: 0.6 })); b.castShadow = b.receiveShadow = true; node.add(b); }
    // Solid to walk around. It joins the platform's colliders like any other crate.
    const c = Math.cos(m.ry), s = Math.sin(m.ry), off = 0.17; P.addCollider({ name: `locker_${m.name}`, kind: 'locker', type: 'box', surface: 'metal', c: [m.pos.x + s * off, m.pos.y + 0.55, m.pos.z + c * off], s: Math.abs(c) > 0.7 ? [0.74, 1.1, 0.34] : [0.34, 1.1, 0.74] }); l.front = new Vector3(m.pos.x + s * 0.36, m.pos.y + 0.85, m.pos.z + c * 0.36);
    ctx.interact.add({ label: () => (kind === 'ammo' ? 'Restock ammunition' : 'Patch up'), hold: LOCKER.hold, radius: 2.1, dot: 0.45, pos: (o) => P.toWorld(l.front, o), enabled: () => P.enabled && l.uses > 0 && (kind === 'ammo' ? this.ar.needsAmmo : ctx.player.health < ctx.player.maxHealth - 0.5), onUse: () => this._use(l) });
  }
  /** Two shared lamp materials per kind: lit and spent. No light sources, so nothing recompiles. */
  _mats(l) { if (!l.lamps.length) return; const k = l.kind; if (!this.lampMats?.[k]) { const on = l.lamps[0].material, off = on.clone(); off.name = on.name + '_off'; off.emissiveIntensity = 0.12; (this.lampMats ??= {})[k] = { on, off }; } l.mats = this.lampMats[k]; }
  _use(l) {
    const { ctx, ar } = this; if (l.uses <= 0) return; let amount = 0; if (l.kind === 'ammo') { for (const s of Object.values(ar.slots)) if (s.owned) amount += ar.addAmmo(s.id, 999); if (ar.grenades < GRENADE.max) { ar.grenades = GRENADE.max; amount += 1; } } else amount = ctx.player.heal(LOCKER.health, 'locker');
    l.uses--; l.cool = LOCKER.recharge; l.target = 1; l.shut = 2.2; ctx.audio?.play?.('door_move', { pos: l.platform.toWorld(l.front), volume: 0.35, rate: 1.7 }); ctx.events.emit('pickup', { kind: l.kind, amount, pos: l.platform.toWorld(l.front), locker: true });
  }
  _lockerTick(l, dt) {
    if (l.uses < LOCKER.uses && (l.cool -= dt) <= 0) { l.uses++; l.cool = LOCKER.recharge; } if (l.shut > 0 && (l.shut -= dt) <= 0) l.target = 0; if (l.open !== l.target) { l.open = damp(l.open, l.target, l.target ? 9 : 5, dt); if (Math.abs(l.open - l.target) < 0.003) l.open = l.target; if (l.door) l.door.rotation.y = -1.95 * l.open; }
    const on = l.uses > 0 ? 1 : l.cool < 4 && Math.sin(this.t * 10) > 0 ? 1 : 0; if (on !== l.on && l.mats) { l.on = on; for (const m of l.lamps) m.material = on ? l.mats.on : l.mats.off; }
  }
}
