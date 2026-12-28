// The cap lamp and what it means to be in the dark (part six, section 18 of docs/ARCHITECTURE.md). Shared by the real player and its stand-in, so that both mean the same by it. The light itself is the renderer's.
/** Seconds after a shot during which the muzzle flash still gives the player away. */ export const FLASH = 1.5;

/**
 * Gives a player p: `lamp {has, on}`, `setLamp(on)`, `giveLamp(has = true)` (it is handed over switched on), `lastShot` (ctx.time.now of the last round fired from a gun in the hand), `dark` (robots may lose them).
 * p must call lampKey() every tick and lampReset() on reset. Emits `player:lamp {on, has}` whenever either changes, but not on a reset (listen to `reset`).
 */
export function addLamp(ctx, p) {
  p.lamp = { has: false, on: false }; p.lastShot = -Infinity;
  const put = (has, on) => { if (has === p.lamp.has && on === p.lamp.on) return false; p.lamp.has = has; p.lamp.on = on; ctx.events.emit('player:lamp', { on, has }); return true; };
  p.setLamp = (on = true) => put(p.lamp.has, p.lamp.has && !!on); p.giveLamp = (has = true) => put(!!has, !!has);
  p.lampReset = () => { p.lamp.has = p.lamp.on = false; p.lastShot = -Infinity; };
  /** T, or d-pad down. On a pad that button is also the second gun: with a lamp on one's head it is the lamp. */
  p.lampKey = () => { const I = ctx.input; if (!p.lamp.has || !p.alive || !I.pressed('lamp')) return; I.consume('lamp'); if (I.usingPad) I.consume('weapon2'); p.setLamp(!p.lamp.on); };
  Object.defineProperty(p, 'dark', { enumerable: true, get: () => ctx.convoy.train === 6 && !p.lamp.on && ctx.time.now - p.lastShot > FLASH && !ctx.convoyArt?.lights?.lit?.(p.body.pos) });
  ctx.events.on('weapon:fire', (e) => { if (e.team === undefined || e.team === 'player') p.lastShot = ctx.time.now; });
  return p;
}
