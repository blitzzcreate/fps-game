// Gamepad comforts: rumble on impacts, and a view that slows a little when the crosshair passes over a robot. Mouse players never touch this.
import { Vector3 } from 'three';
const _a = new Vector3(), _d = new Vector3();

export function attachRumble(ctx) {
  const buzz = (strong, weak, ms) => { if (!ctx.input.usingPad || !(ctx.settings.shake > 0)) return; const p = globalThis.navigator?.getGamepads?.()?.find?.((g) => g && g.connected); try { p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch { /* not supported */ } }, on = (n, f) => ctx.events.on(n, f);
  on('weapon:fire', (e) => (e.weapon === 'kestrel' ? buzz(0.12, 0.3, 60) : e.weapon === 'anvil' ? buzz(0.75, 0.6, 170) : buzz(0.9, 0.8, 240))); on('player:damage', (e) => buzz(0.35 + e.amount / 50, 0.5, 180)); on('player:land', (e) => { if (e.speed > 6) buzz(Math.min(0.7, e.speed / 18), 0.1, 110); }); on('player:dash', () => buzz(0.2, 0.5, 90)); on('player:plate', (e) => (e.on ? buzz(0.55, 0.35, 90) : e.by === 'off' || e.by === 'knock' ? buzz(0.15, 0.6, 160) : 0)); on('weapon:melee', (e) => { if (e.hit) buzz(0.8, 0.4, 130); });
  on('explosion', (e) => { const d = ctx.player.eyePos.distanceTo(e.pos), k = 1 - d / (e.radius * 5 + 10); if (k > 0) buzz(k, k * 0.6, 260); });
}
/** 0.55..1: multiply the stick sensitivity with this. */
export function friction(ctx) {
  if (!ctx.input.usingPad) return 1; const P = ctx.player; let best = 1; for (const t of ctx.combat.targets) { if (!t.alive || t.team !== 'enemy') continue; if (t.aimPoint) t.aimPoint(_a); else _a.setFromMatrixPosition(t.root.matrixWorld); _d.subVectors(_a, P.eyePos); const L = _d.length(); if (L > 70 || L < 0.5) continue; const miss = Math.acos(Math.min(1, _d.dot(P.forward) / L)) * L; if (miss < 0.9) best = Math.min(best, 0.55 + 0.5 * (miss / 0.9)); } return Math.min(1, best);
}
