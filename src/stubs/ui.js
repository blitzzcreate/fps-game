// Bare text HUD; click to start.
export function create(ctx) {
  if (ctx.headless || !ctx.uiRoot) return { subtitle() {}, objective() {}, prompt() {}, banner() {}, fade: async () => {} }; const el = document.createElement('div'); el.style.cssText = 'position:absolute;left:16px;bottom:12px;font:14px monospace;text-shadow:0 0 4px #000;white-space:pre'; const x = document.createElement('div'); x.style.cssText = 'position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:#fff;border-radius:50%'; ctx.uiRoot.append(el, x);
  ctx.canvas.addEventListener('click', () => { if (ctx.game.state === 'menu') ctx.game.start(); if (ctx.game.state === 'dead') ctx.game.respawn(); ctx.input.requestLock(); });
  return { subtitle(s, t) { console.log(`[${s}] ${t}`); }, objective() {}, prompt() {}, banner() {}, fade: async () => {}, update() { const p = ctx.player, w = ctx.weapons.current; el.textContent = `${ctx.game.state}  hp ${Math.round(p.health)}  ${w?.name} ${w?.mag}/${w?.reserve}  ${p.body.platform?.id ?? (p.body.onSalt ? 'salt' : 'air')}  v ${Math.hypot(p.body.vel.x, p.body.vel.z).toFixed(1)}`; } };
}
