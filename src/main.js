import { Game } from './core/game.js';
const params = new URLSearchParams(location.search), shot = params.has('shot');
window.__booting = true;
const canvas = document.getElementById('game'), uiRoot = document.getElementById('ui'), bar = document.getElementById('boot-bar'), boot = document.getElementById('boot');
const game = (window.__game = new Game({ canvas, uiRoot, params })); game.ctx.input.attach(canvas);
await game.boot((f) => { if (bar) bar.style.transform = `scaleX(${f})`; });
boot?.classList.add('done'); setTimeout(() => boot?.remove(), 900);
// Dev shortcuts: ?play or ?at=<platform>:<marker>[&yaw=&pitch=] skip the menu; ?cp=<checkpoint> starts there.
if (params.has('play') || params.has('at') || params.has('cp')) { game.start(params.get('cp')); const at = params.get('at'); if (at) { const [p, m] = at.split(':'); game.teleport(p, m.includes(',') ? m.split(',').map(Number) : m, +(params.get('yaw') ?? 0), +(params.get('pitch') ?? 0)); } }
if (shot) { window.THREE = await import('three'); game.step(+(params.get('steps') ?? 30)); game.draw(); } else game.loop();
window.__booting = false; window.__ready = true;
