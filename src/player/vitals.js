// Health in four segments: damage, slow regeneration inside the current segment, healing, death.
import { Vector3 } from 'three';
import { clamp } from '../core/math.js';
import { TUNE as T } from './tuning.js';
import { mod } from '../perks/mod.js';

const _d = new Vector3();
/** Fire and live rail come as a little damage every tick. They are announced to everyone else in portions, this many seconds apart, and never kick the view like a bullet. */
const seeps = (info) => info?.type === 'fire' || info?.type === 'shock';
const BURN_EVERY = 0.35;

export class Vitals {
  constructor(ctx, p) { this.ctx = ctx; this.p = p; this.reset(); }
  reset() { const p = this.p; p.health = p.maxHealth; p.shield = 0; p.alive = p.target.alive = true; p.invuln = 0; this.calm = 99; this.deadT = 0; this.dodgeT = 0; this.burn = 0; this.burnT = 0; this.burnInfo = null; }
  /** Health the player can regenerate to: the top of the current segment. */
  get cap() { const p = this.p, s = p.maxHealth / T.segments; return Math.min(p.maxHealth, mod(this.ctx, 'player.regenCap', Math.ceil(Math.max(p.health, 0.01) / s - 1e-6) * s)); }

  damage(amount, info = {}) {
    const { ctx, p } = this; if (!p.alive || p.god || ctx.game.cinematic || !(amount > 0)) return 0;
    if (p.invuln > 0 && !info?.unavoidable) { if (this.dodgeT <= 0) { this.dodgeT = 0.4; ctx.events.emit('player:dodge', { info }); } return 0; }
    let a = mod(ctx, 'player.damageTaken', amount * (ctx.difficulty?.damage ?? 1)); if (info?.type === 'fire') a = mod(ctx, 'player.fireTaken', a); if (info?.unavoidable) a = clamp(a, amount * 0.6, amount * 1.2);
    if (p.shield > 0) { const s = Math.min(p.shield, a); p.shield -= s; a -= s; this.calm = 0; if (!seeps(info) || p.shield <= 0) ctx.events.emit('player:shield', { amount: -s, shield: p.shield, info }); if (a <= 0) { if (!seeps(info)) this._flinch(s * 0.5, info); return s; } }
    if (info?.spare !== undefined) { a = Math.min(a, Math.max(0, p.health - info.spare)); if (a <= 0) return 0; } // over the side: it never takes the last of it
    // A healthy player is never killed by a single hit.
    if (p.health >= 60 && a >= p.health && !info?.lethal) a = p.health - 6;
    p.health = Math.max(0, p.health - a); this.calm = 0; if (p.health <= 0) p.health = p.maxHealth * (ctx.perks?.catchDeath?.(info) || 0); if (seeps(info)) { this._burn(a, info); return a; } this._flinch(a, info); ctx.events.emit('player:damage', { amount: a, info, health: p.health });
    if (p.health <= 0) this.die(info); return a;
  }
  /** On fire, or on live rail: no flinch, only a light tremble with each portion. A single jolt (a baton) is a portion of its own. */
  _burn(a, info) { if (this.burn > 0 && this.burnInfo?.type !== info.type) this._burnOut(); if (info.type === 'shock' && a > 8) this.burnT = 0; this.burn += a; this.burnInfo = info; if (this.p.health <= 0) { this._burnOut(); this.die(info); } else if (this.burnT <= 0) this._burnOut(); }
  _burnOut() { const { ctx, p } = this, a = this.burn; if (!(a > 0)) return; this.burn = 0; this.burnT = BURN_EVERY; ctx.cameraRig.shake(0.05 + Math.min(0.12, a / 220)); ctx.events.emit('player:damage', { amount: a, info: this.burnInfo, health: p.health }); }
  /** Kick the camera away from the direction the hit came from. */
  _flinch(a, info) {
    const { ctx, p } = this, k = clamp(a / 26, 0.25, 1.5) * (ctx.settings.shake ?? 1); let side = 0, front = 0.4;
    if (info?.dir) _d.copy(info.dir); else if (info?.origin) _d.subVectors(p.eyePos, info.origin); else _d.set(0, 0, 0);
    if (_d.lengthSq() > 1e-6) { _d.normalize(); const s = Math.sin(p.yaw), c = Math.cos(p.yaw); side = _d.x * c - _d.z * s; front = _d.x * s + _d.z * c; }
    ctx.cameraRig.kick(0.55 * k * (0.35 + 0.65 * front), -0.5 * k * side, -0.9 * k * side); ctx.cameraRig.kickPos.kick(_d.x * 0.5 * k, -0.18 * k, _d.z * 0.5 * k); ctx.cameraRig.shake(0.12 * k);
    ctx.render?.pulse?.({ vignette: 0.35 * Math.min(1.2, k), chroma: 0.3 * Math.min(1.2, k), time: 0.35 });
  }
  heal(amount, source = 'heal') { const { p, ctx } = this; if (!p.alive) return 0; const a = Math.min(p.maxHealth - p.health, amount), over = amount - Math.max(0, a), extra = over > 0 && p.shieldMax > 0 ? this.addShield(over) : 0; if (a <= 0) return extra; p.health += a; ctx.events.emit('player:heal', { amount: a, source }); return a + extra; }
  /** Shield on top of health, up to player.shieldMax. Returns what was added. */
  addShield(amount) { const { p, ctx } = this, a = Math.min(p.shieldMax - p.shield, amount); if (!p.alive || !(a > 0)) return 0; p.shield += a; ctx.events.emit('player:shield', { amount: a, shield: p.shield }); return a; }
  die(info = {}) { const { p, ctx } = this; if (!p.alive) return; p.health = 0; p.alive = p.target.alive = false; this.deadT = 0; ctx.events.emit('player:death', { info }); ctx.game.slowmo?.(0.35, 0.55, 14); ctx.game.setState('dead'); }
  tick(dt) {
    const p = this.p; if (p.invuln > 0) p.invuln -= dt; if (this.dodgeT > 0) this.dodgeT -= dt; if (this.burnT > 0) this.burnT -= dt; else if (this.burn > 0 && p.alive) this._burnOut(); if (!p.alive) { this.deadT += dt; return; }
    this.calm += dt; p.regenerating = false; if (this.calm > T.regenDelay) { const cap = this.cap; if (p.health < cap - 0.01) { p.health = Math.min(cap, p.health + T.regenRate * dt); p.regenerating = true; } }
  }
}
