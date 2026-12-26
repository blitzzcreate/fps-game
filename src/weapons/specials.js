// What the store guns leave in the world: planted rivets, flying slag, burning robots and floor, and the splicer's arcs.
// Rules only; the looks are asked for with ctx.fx.spawn. Everything that hurts carries the gun's id and team 'player'.
import { Vector3, Matrix4 } from 'three';
import { TEAM } from '../core/config.js';
import { DEG, clamp01 } from '../core/math.js';
import { WEAPONS } from './defs.js';
import { mod } from '../perks/mod.js';

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _d = new Vector3(), _m = new Matrix4(), UP = new Vector3(0, 1, 0), BURN_EVERY = 0.35, POOL_EVERY = 0.25;
const mid = (t, out) => (t.aimPoint ? t.aimPoint(out) : out.setFromMatrixPosition(t.root.matrixWorld));

export class Specials {
  constructor(ctx, ar) { this.ctx = ctx; this.ar = ar; /** {node|platform, local, normal, target, t, due, fx, pos} */ this.rivets = []; /** {P, at, r, t, fx} */ this.pools = []; /** target -> {left, dps, acc} */ this.fires = new Map(); this.links = []; this.beam = null; this.stream = null; this.poolT = 0; this.selfT = 0; this.power = 0; this.hold = null; this.grow = 0; this.far = 0; this.n = 0; this.end_ = new Vector3(); this.from = new Vector3(); }
  reset() { this.end(); for (const r of this.rivets) r.fx?.stop?.(); for (const p of this.pools) p.fx?.stop?.(); this.rivets.length = this.pools.length = 0; this.fires.clear(); this.poolT = this.selfT = 0; }
  fx(name, o) { return this.ctx.fx?.spawn?.(name, o) ?? null; }

  update(dt) { if (this.rivets.length) this._rivets(dt); if (this.pools.length) this._pools(dt); if (this.fires.size) this._burn(dt); }

  /** Where a shot from the muzzle has to go to land where the middle of the screen points. Writes the start into from. */
  _converge(dir, muzzle, from, reach) {
    const { ctx } = this, eye = ctx.player.eyePos, w = ctx.physics.raycast(eye, dir, reach, { visual: true }), h = ctx.combat.raycastTargets(eye, dir, w ? w.distance : reach, { team: TEAM.PLAYER }), d = h ? h.distance : w ? w.distance : reach;
    from.copy(muzzle); _c.copy(eye).addScaledVector(dir, d); if (d < 1.4 || !ctx.physics.clearLine(eye, from)) { from.copy(eye).addScaledVector(dir, Math.min(0.2, d * 0.3)); return dir.clone(); } return _c.sub(from).normalize().clone();
  }

  // ── riveter
  rivet(D, dir, muzzle, damage) {
    const from = new Vector3(), v = this._converge(dir, muzzle, from, D.range).multiplyScalar(D.shell.speed);
    this.ctx.combat.spawnProjectile({ kind: 'rivet', pos: from, vel: v, team: TEAM.PLAYER, damage: 0, radius: 0.03, gravity: D.shell.gravity, life: D.range / D.shell.speed, source: this.ctx.player, onHit: (h, p) => this._stick(D, h, p, damage) });
  }
  _stick(D, h, p, damage) {
    if (!h) return; const { ctx } = this, dir = p.vel.clone().normalize(), point = h.point.clone(), normal = h.normal.clone(), t = h.target ?? null;
    if (t) { const r = ctx.combat.damage(t, { amount: damage * h.mult, point, normal, dir, zone: h.zone, hitbox: h.hitbox, weapon: D.id, team: TEAM.PLAYER, source: ctx.player, type: 'bullet', impulse: D.impulse }); if (r.killed) ctx.game.hitstop?.(D.kill); } else if (!h.platform) return;
    const node = h.hitbox?.node ?? null, platform = h.platform ?? null, max = Math.max(1, Math.round(mod(ctx, 'riveter.planted', D.planted))); while (this.rivets.filter((r) => r.due === null).length >= max) this._drop(this.rivets.findIndex((r) => r.due === null)); // the first ones fall out
    const r = { node, platform, target: t, local: point.clone(), pos: point.clone(), t: D.hold, due: null, fx: null }; this._anchor(r); r.fx = this.fx('rivet', { pos: point, normal, dir, platform, node }); this.rivets.push(r); ctx.audio?.play?.('riveter_stick', { pos: point, platform }); ctx.events.emit('rivet:plant', { pos: point.clone(), normal, platform, node, target: t });
  }
  _anchor(r) { if (r.node) r.local.copy(r.pos).applyMatrix4(_m.copy(r.node.matrixWorld).invert()); else r.platform?.toLocal(r.pos, r.local); }
  _drop(i) { const [r] = this.rivets.splice(i, 1); r?.fx?.stop?.(); }
  /** Planted and not yet going off. */ get planted() { let n = 0; for (const r of this.rivets) if (r.due === null) n++; return n; }
  /** Light the fuses, one after the other in the order they were planted. */
  detonate() { const B = WEAPONS.riveter.blast; let n = 0; for (const r of this.rivets) if (r.due === null) r.due = B.delay + B.gap * n++; if (n) this.ctx.events.emit('rivet:detonate', { n }); return n > 0; }
  _rivets(dt) {
    const { ctx } = this, D = WEAPONS.riveter, B = D.blast;
    for (let i = this.rivets.length - 1; i >= 0; i--) { // follow what they are stuck in
      const r = this.rivets[i]; if (r.node) { _a.copy(r.local).applyMatrix4(r.node.matrixWorld); if (!r.target?.alive && (_a.distanceTo(r.pos) > 1.5 || !r.target?.root?.parent)) { r.node = null; this._anchor(r); } else r.pos.copy(_a); } else if (r.platform) r.platform.toWorld(r.local, r.pos);
      if ((r.platform && !r.platform.enabled) || (r.due === null && (r.t -= dt) <= 0)) this._drop(i);
    }
    let boom = null; for (const r of this.rivets) if (r.due !== null && (r.due -= dt) <= 0) (boom ??= []).push(r); if (!boom) return;
    for (const r of boom) { this.rivets.splice(this.rivets.indexOf(r), 1); r.fx?.stop?.(); ctx.audio?.play?.('riveter_detonate', { pos: r.pos.clone(), platform: r.platform }); ctx.combat.explode({ pos: r.pos.clone(), radius: mod(ctx, 'riveter.blastRadius', B.radius), damage: mod(ctx, 'weapon.damage', mod(ctx, 'riveter.blastDamage', B.damage)), team: TEAM.PLAYER, source: ctx.player, selfDamage: B.self, kind: 'small', weapon: D.id, platform: r.platform, impulse: 7 }); }
  }

  // ── streams
  begin(D) { this.hold = null; this.grow = 0; this.n = 0; this.power = 0; this.kind = D.mode; }
  end() { this.stream?.stop?.(); this.stream = null; this.beam?.stop?.(); this.beam = null; for (const l of this.links) l.fx?.stop?.(); this.links.length = 0; this.hold = null; this.grow = 0; }
  /** Every tick while the stream runs: point it. */
  aim(dt, D) { D.mode === 'beam' ? this._arc(dt, D) : this._pour(D); }
  /** One unit of ammunition has been used. */
  unit(D, dir, damage) { this.n++; D.mode === 'beam' ? this._shock(D, damage) : this._gob(D, dir, damage); }

  // ── ladle
  _speed(D) { return (mod(this.ctx, 'ladle.range', D.range) * this.ar.num('range', 1)) / D.flight; }
  _pour(D) { const { ctx, ar } = this, v = this._converge(ar.aim(_d), ar.muzzle(_b), this.from, D.range), o = { from: this.from, dir: v, speed: this._speed(D), gravity: D.gravity, life: D.flight * Math.min(1, ar.streamT / D.flight + 0.1) }; if (this.stream) this.stream.set?.(o); else this.stream = this.fx('slag_stream', o); }
  _gob(D, dir, damage) {
    const { ctx, ar } = this, r = ctx.rng, cone = Math.tan(ar.spreadDeg * DEG), from = new Vector3(), v = this._converge(dir, ar.muzzle(_b), from, D.range); v.x += r.range(-1, 1) * cone; v.y += r.range(-1, 1) * cone * 0.6; v.z += r.range(-1, 1) * cone; v.normalize().multiplyScalar(this._speed(D));
    ctx.combat.spawnProjectile({ kind: 'slag', pos: from, vel: v, team: TEAM.PLAYER, damage: 0, radius: 0.12, gravity: D.gravity, life: D.flight * 1.5, scale: r.range(0.8, 1.2), source: ctx.player, onHit: (h) => this._splash(D, h, damage, v) });
  }
  _splash(D, h, damage, v) {
    if (!h) return; const { ctx } = this; if (h.target) { ctx.combat.damage(h.target, { amount: damage * Math.min(h.mult, 1.5), point: h.point.clone(), normal: h.normal, dir: v.clone().normalize(), zone: h.zone, hitbox: h.hitbox, weapon: D.id, team: TEAM.PLAYER, source: ctx.player, type: 'fire', impulse: D.impulse }); this.ignite(h.target); return; }
    if (h.platform && h.normal.y > 0.6) this._pool(D, h.platform, h.point);
  }
  /** Set a robot alight, or keep it burning. */
  ignite(t) { if (!t.alive || t.team !== TEAM.ENEMY) return; const B = WEAPONS.ladle.burn, left = mod(this.ctx, 'ladle.burnTime', B.time), f = this.fires.get(t); if (f) f.left = left; else this.fires.set(t, { left, acc: 0 }); if (t.enemy) this.ctx.fx?.ignite?.(t.enemy, left); }
  _hurt(t, amount) { // without the 'hit' event, so that the hit marker does not tick; a kill is announced
    const info = { amount, point: mid(t, new Vector3()), zone: 'body', weapon: 'ladle', team: TEAM.PLAYER, source: this.ctx.player, type: 'fire', impulse: 0.4 }, r = t.onDamage?.(info); if (r?.killed) this.ctx.events.emit('hit', { target: t, zone: 'body', amount: r.dealt ?? amount, killed: true, blocked: false, point: info.point, weapon: 'ladle', team: TEAM.PLAYER, type: 'fire' });
  }
  _burn(dt) {
    const dps = mod(this.ctx, 'weapon.damage', mod(this.ctx, 'ladle.burn', WEAPONS.ladle.burn.dps)); for (const [t, f] of [...this.fires]) { if (!t.alive) { this.fires.delete(t); continue; } f.acc += Math.min(dt, Math.max(0, f.left)); f.left -= dt; if (f.acc < BURN_EVERY && f.left > 0) continue; this._hurt(t, dps * f.acc); f.acc = 0; if (!t.alive || f.left <= 0) this.fires.delete(t); }
  }
  /** Slag on the floor: more of it in the same place makes one bigger patch. */
  _pool(D, P, point) {
    const K = D.pool, at = P.toLocal(point, new Vector3()), life = mod(this.ctx, 'ladle.poolTime', K.time); let p = null; for (const q of this.pools) if (q.P === P && Math.abs(q.at.y - at.y) < 0.4 && Math.hypot(q.at.x - at.x, q.at.z - at.z) < q.r + 0.25) { p = q; break; }
    if (p) { p.t = life; p.r = Math.min(K.most, p.r + 0.09); p.fx?.set?.({ radius: p.r, seconds: life }); return; } if (this.pools.length >= K.max) this.pools.shift().fx?.stop?.();
    p = { P, at, r: K.radius, t: life, fx: this.fx('slag_pool', { pos: point.clone(), normal: UP.clone(), platform: P, radius: K.radius, seconds: life }) }; this.pools.push(p);
  }
  _in(p, w, up = 0.5) { p.P.toLocal(w, _a); return Math.abs(_a.y - p.at.y) < up && Math.hypot(_a.x - p.at.x, _a.z - p.at.z) < p.r; }
  _pools(dt) {
    const { ctx } = this, K = WEAPONS.ladle.pool, pl = ctx.player; for (let i = this.pools.length - 1; i >= 0; i--) { const p = this.pools[i]; if ((p.t -= dt) <= 0 || !p.P.enabled) { p.fx?.stop?.(); this.pools.splice(i, 1); } }
    this.selfT -= dt; if (this.selfT <= 0 && pl.alive && !pl.mounted && this.pools.some((p) => this._in(p, pl.body.pos, 0.35))) { this.selfT = 0.3; pl.damage(K.self * 0.3, { weapon: 'ladle', type: 'fire', point: pl.body.pos.clone() }); }
    if ((this.poolT -= dt) > 0) return; this.poolT = POOL_EVERY; const dps = mod(ctx, 'weapon.damage', K.dps);
    for (const t of [...ctx.combat.targets]) { if (!t.alive || t.team !== TEAM.ENEMY || !t.enemy?.pos || !t.platform) continue; const f = t.enemy.pos; for (const p of this.pools) if (p.P === t.platform && Math.abs(f.y - p.at.y) < 0.6 && Math.hypot(f.x - p.at.x, f.z - p.at.z) < p.r + 0.25) { this.ignite(t); this._hurt(t, dps * POOL_EVERY); break; } }
  }

  // ── splicer
  _reach(D) { return D.range * this.ar.num('range', 1); }
  _sees(eye, dir, t, reach, cone) { mid(t, _a); _b.subVectors(_a, eye); const d = _b.length(); if (d > reach || d < 1e-3) return -1; const a = Math.acos(Math.min(1, _b.dot(dir) / d)); /* close ones fill more of the view */ if (a > cone * DEG + Math.atan(0.3 / d)) return -1; return this.ctx.physics.clearLine(eye, _a) ? a : -1; }
  _arc(dt, D) {
    const { ctx, ar } = this, B = D.beam, eye = ctx.player.eyePos, dir = ar.aim(_d).clone(), reach = this._reach(D); let t = this.hold; ar.muzzle(this.from); this.point = null;
    if (t && (!t.alive || this._sees(eye, dir, t, reach + 1.5, B.keep) < 0)) { this.grow *= t.alive ? 0 : 0.5; t = null; } // a kill hands on half of the heat
    const w = ctx.physics.raycast(eye, dir, reach, { visual: true }), h = ctx.combat.raycastTargets(eye, dir, w ? w.distance : reach, { team: TEAM.PLAYER }); if (h && h.target !== t) { if (t) this.grow = 0; t = h.target; } if (h) this.point = h.point;
    if (!t) { let best = 9; for (const x of ctx.combat.targets) { if (!x.alive || x.team !== TEAM.ENEMY) continue; const a = this._sees(eye, dir, x, reach, B.grab); if (a >= 0 && a < best) { best = a; t = x; } } }
    this.hold = t; this.grow = t ? Math.min(1, this.grow + dt / B.rise) : Math.max(0, this.grow - dt * 2); this.power = this.grow; this.wall = !t && w ? w : null; if (t) this.point ? this.end_.copy(this.point) : mid(t, this.end_); else if (w) this.end_.copy(w.point); else this.end_.copy(eye).addScaledVector(dir, reach);
    const o = { from: this.from, to: this.end_, power: 0.25 + 0.75 * this.power, link: 0 }; if (this.beam) this.beam.set?.(o); else this.beam = this.fx('arc_beam', o);
    let a = this.end_; this.links.forEach((l, i) => { if (!l.t.alive || !t) return; l.a.copy(a); mid(l.t, l.b); const q = { from: l.a, to: l.b, power: 0.2 + 0.6 * this.power, link: i + 1 }; if (l.fx) l.fx.set?.(q); else l.fx = this.fx('arc_beam', q); a = l.b; }); if (!t) this._unlink(0);
  }
  _unlink(n) { while (this.links.length > n) this.links.pop().fx?.stop?.(); }
  _shock(D, damage) {
    const { ctx } = this, B = D.beam, t = this.hold, eye = ctx.player.eyePos, k = 1 + (mod(ctx, 'splicer.ramp', B.ramp) - 1) * clamp01(this.grow);
    if (!t) { if (this.wall && this.n % 3 === 1) { const w = this.wall; ctx.events.emit('impact', { point: w.point.clone(), normal: w.normal.clone(), dir: _d.subVectors(w.point, eye).normalize().clone(), surface: w.surface, team: TEAM.PLAYER, weapon: D.id, platform: w.platform, node: null, target: null }); } return; }
    if (!t.alive) return; const dir = this.end_.clone().sub(eye), far = dir.length(); dir.normalize(); const h = ctx.combat.raycastTargets(eye, dir, far + 1, { team: TEAM.PLAYER }); const v = h ?? { target: t, zone: 'body', mult: 1, point: this.end_.clone(), normal: dir.clone().negate(), hitbox: null, surface: 'robot' }, hit = v.target; // someone, or a shield, may be in the way
    const r = this._zap(D, hit, damage * k * Math.min(v.mult, 1.5), v, dir); if (this.n % 2) ctx.events.emit('impact', { point: v.point, normal: v.normal, dir, surface: r.blocked ? 'shield' : v.surface, team: TEAM.PLAYER, weapon: D.id, platform: hit.platform ?? null, node: v.hitbox?.node ?? null, target: hit, zone: v.zone }); if (r.blocked || hit !== t) return this._unlink(0);
    // On to the next ones: nearest first, each from the one before.
    const max = Math.round(mod(ctx, 'splicer.jumps', B.jumps)), range = mod(ctx, 'splicer.jumpRange', B.jumpRange), seen = new Set([t]), at = this.end_.clone(); let n = 0;
    for (; n < max; n++) { let best = null, bd = range; for (const x of ctx.combat.targets) { if (!x.alive || x.team !== TEAM.ENEMY || seen.has(x)) continue; const d = mid(x, _a).distanceTo(at); if (d < bd && ctx.physics.clearLine(at, _a)) { bd = d; best = x; } } if (!best) break; seen.add(best); const l = this.links[n]; if (!l || l.t !== best) { this._unlink(n); this.links.push({ t: best, fx: null, a: at.clone(), b: mid(best, new Vector3()) }); ctx.audio?.play?.('splicer_arc', { pos: at.clone() }); } mid(best, at); }
    this._unlink(n); if (this.n % 2 === 0) for (const l of [...this.links]) { const d = l.b.clone().sub(l.a).normalize(); this._zap(D, l.t, damage * k * B.share * 2, { point: mid(l.t, new Vector3()), normal: d.clone().negate(), zone: 'body', hitbox: null }, d); }
  }
  _zap(D, t, amount, v, dir) { return this.ctx.combat.damage(t, { amount, point: v.point, normal: v.normal, dir, zone: v.zone, hitbox: v.hitbox, weapon: D.id, team: TEAM.PLAYER, source: this.ctx.player, type: 'beam', impulse: D.impulse }); }
}
