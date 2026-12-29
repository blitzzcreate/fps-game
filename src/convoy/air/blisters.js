// The gun blisters on the flank of the hull. Shut they are armour; they open, a crimson lamp for 0.9 s, six slugs of wax, and shut. The gun follows with a lag that one can see, so whoever moves is missed and whoever stands still is not.
import { Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { damp } from '../../core/math.js'; import { hullAt, SHIP } from '../../world/layout.js'; import { live } from './place.js';
export const GUN = { health: 160, shut: 2, tell: 0.9, slugs: 6, gap: 0.16, damage: 6, speed: 26, range: 45, /** 1/s: how fast it follows. */ follow: 3, /** rad: spread, and how far off a burst begins. */ spread: 0.017, walk: 0.035, /** Of the ship's own speed that it leads by. */ lead: 1, /** rad: how far it swings to the side of straight out, and down. */ arc: 1.25, dip: 0.3, rise: 0.9, barrel: 1.5 };
const _t = new Vector3(), _m = new Vector3(), _q = new Vector3(), _d = new Vector3();

export class Blisters {
  constructor(ctx, place) {
    this.ctx = ctx; this.place = place;
    this.list = place.Ps.flatMap((P) => P.def.blisters.map((d) => {
      const at = new Vector3(...d.at), b = { id: d.id, platform: P.id, cell: d.cell, side: d.side, pos: P.toWorld(at, new Vector3()), P, def: d, alive: true, hp: GUN.health, max: GUN.health, /** shut, open, firing, dead */ state: 'shut', t: 0, active: false,
        /** For the art: which way the gun points (world, rad, like everybody: yaw 0 is -z, 90 degrees is -x; pitch up is positive), how far the leaves stand open (0..1), and the kick of the last shot (1 falling to 0). */ yaw: 0, pitch: 0, open: 0, kick: 0, home: (-d.side * Math.PI) / 2, slugs: 0, aim: new Vector3(), seen: false, target: null };
      b.yaw = b.home; b.target = place.mark(P, d.id, at.clone().add(new Vector3(d.side * 0.8, 0, 0)), 1.1, 'blister', (i) => this._hurt(b, i), { blister: b, kind: 'blister' }); return b;
    }));
    const me = this; this.api = { list: this.list, get: (id) => me.get(id), setActive: (id, on) => me.setActive(me.get(id), on), clear: () => me.clear() };
  }
  get(id) { return this.list.find((b) => b.id === id) ?? null; }
  _go(b, state, t) { b.state = state; b.t = t; this.place.emit('blister:state', { platform: b.platform, blister: b.id, state, time: t, pos: b.pos.clone() }); }
  setActive(b, on = true) { if (!b || !b.alive || b.active === !!on) return; b.active = !!on; if (b.state !== 'shut') this._go(b, 'shut', 1); else b.t = 1; }
  _hurt(b, i) { if (!b.alive) return null; if (b.state === 'shut') return { dealt: 0, killed: false, blocked: true }; b.hp -= i.amount; if (b.hp <= 0) this.kill(b, 'player'); return { dealt: i.amount, killed: !b.alive }; }
  kill(b, by) { if (!b.alive) return; b.alive = b.target.alive = b.active = false; b.state = 'dead'; b.hp = b.t = 0; this.place.emit('blister:dead', { platform: b.platform, blister: b.id, by, pos: b.pos.clone() }); }
  /** The jet of the flank cell aft of it. */
  torn(c) { if (c.kind === 'flank') for (const b of this.list) if (b.cell === c.id && b.platform === c.platform) this.kill(b, 'jet'); }
  clear() { for (const b of this.list) { b.alive = b.target.alive = true; b.hp = b.max; b.active = b.seen = false; b.state = 'shut'; b.t = b.slugs = b.open = b.kick = b.pitch = 0; b.yaw = b.home; } }

  /** The player, if there is something to shoot at: on the skiff, not over the side, within range. Their chest goes to out, in the frame of her deck. */
  _prey(b, out) {
    const { ctx } = this, S = ctx.convoy.skiff, D = S.platform, p = this.place.body; if (!p || !D.enabled || !live(ctx) || ctx.game.state !== 'playing' || D.position.distanceTo(b.pos) > GUN.range) return false;
    D.toLocal(p.pos, out); if (Math.abs(out.x) > 2.2 || Math.abs(out.z) > 3.7 || out.y < -0.5 || out.y > 4) return false; out.y += p.height * 0.75; return true;
  }
  _muzzle(b, out) { const c = Math.cos(b.pitch); return out.set(b.pos.x - Math.sin(b.yaw) * c * GUN.barrel, b.pos.y + Math.sin(b.pitch) * GUN.barrel, b.pos.z - Math.cos(b.yaw) * c * GUN.barrel); }
  /** Does the round of the hull stay out of the way? The boxes inside it are smaller than it looks. */
  _clear(a, to) { for (let i = 1; i <= 8; i++) { _q.lerpVectors(a, to, i / 8); if (Math.hypot(_q.x, _q.y - SHIP.axis) < hullAt(_q.z) - 0.1) return false; } return true; }

  step(dt) { for (const b of this.list) this._work(b, dt); }
  _work(b, dt) {
    b.kick = Math.max(0, b.kick - dt * 6); const out = b.state === 'open' || b.state === 'firing'; b.open = Math.min(1, Math.max(0, b.open + (out ? dt / 0.35 : -dt / 0.3))); if (!b.alive || !b.active) return;
    const prey = this._prey(b, _t); if (prey && out) { if (!b.seen) b.aim.copy(_t); else { const { follow } = GUN; b.aim.set(damp(b.aim.x, _t.x, follow, dt), damp(b.aim.y, _t.y, follow, dt), damp(b.aim.z, _t.z, follow, dt)); } b.seen = true; } else if (!prey) b.seen = false; this._turn(b, dt, out && b.seen); b.t -= dt;
    if (b.state === 'shut') { if (b.t > 0 || this.place.over) return; this._go(b, 'open', GUN.tell); return; }
    if (this.place.over) return this._go(b, 'shut', GUN.shut); // nobody is shot at while Lark has them
    if (b.state === 'open') { if (b.t > 0) return; if (!prey) return this._go(b, 'shut', GUN.shut); b.slugs = GUN.slugs; this._go(b, 'firing', GUN.slugs * GUN.gap + 0.2); b.next = 0; b.off = this.ctx.rng.sign(); }
    if (b.state !== 'firing') return; b.next -= dt; while (b.slugs > 0 && b.next <= 0 && b.alive && b.state === 'firing') { b.next += GUN.gap; b.slugs--; if (prey) this._fire(b); } if (b.t <= 0 && b.state === 'firing') this._go(b, 'shut', GUN.shut);
  }
  /** Where the gun ought to point: at the lagging mark on her deck, led by the way she flies. False if that is out of its arc. */
  _turn(b, dt, on) {
    let yaw = b.home, pitch = 0; b.free = false; if (on) {
      const S = this.ctx.convoy.skiff, D = S.platform; _q.copy(b.aim); D.toWorld(_q, _q); const time = Math.max(0, _q.distanceTo(b.pos) - GUN.barrel) / GUN.speed; _q.addScaledVector(S.vel, time * GUN.lead); b.at = (b.at ?? new Vector3()).copy(_q); _d.subVectors(_q, b.pos); yaw = Math.atan2(-_d.x, -_d.z); pitch = Math.atan2(_d.y, Math.hypot(_d.x, _d.z));
      let off = yaw - b.home; off -= Math.round(off / (Math.PI * 2)) * Math.PI * 2; b.free = Math.abs(off) < GUN.arc && pitch > -GUN.dip && pitch < GUN.rise; yaw = b.home + Math.min(GUN.arc, Math.max(-GUN.arc, off)); pitch = Math.min(GUN.rise, Math.max(-GUN.dip, pitch));
    }
    b.yaw = damp(b.yaw, yaw, 9, dt); b.pitch = damp(b.pitch, pitch, 9, dt);
  }
  _fire(b) {
    if (!b.free) return; const { ctx } = this, { rng } = ctx, pos = this._muzzle(b, _m).clone(); if (!this._clear(pos, b.at)) return; const g = () => rng.next() + rng.next() - 1, wide = GUN.spread / Math.max(0.4, ctx.difficulty?.accuracy ?? 1), yaw = b.yaw + g() * wide * 1.6 + b.off * GUN.walk * (b.slugs / (GUN.slugs - 1)) ** 2, pitch = b.pitch + g() * wide, c = Math.cos(pitch), dir = new Vector3(-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c); b.kick = 1;
    ctx.combat.spawnProjectile({ kind: 'wax', pos, vel: dir.clone().multiplyScalar(GUN.speed), team: TEAM.ENEMY, damage: 0 /* onHit does it, under the name of the blister */, radius: 0.09, life: (GUN.range + 20) / GUN.speed, source: b, ignore: b.target, data: { damage: GUN.damage, weapon: 'blister' }, onHit: (h, p) => this._struck(b, h, p) });
    this.place.emit('blister:fire', { platform: b.platform, blister: b.id, pos: pos.clone(), dir });
  }
  _struck(b, h, p) { if (!h?.target || h.target !== this.ctx.player?.target) return; const dir = p.vel.clone().normalize(); this.ctx.combat.damage(h.target, { amount: GUN.damage, point: h.point.clone(), normal: h.normal.clone(), dir, zone: h.zone ?? 'body', weapon: 'blister', team: TEAM.ENEMY, source: b, type: 'bullet', impulse: 1, origin: b.pos.clone() }); }
}
