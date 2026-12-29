import { ImageLoader } from 'three'; import { Game } from './core/game.js'; import { install, net } from './core/net.js'; import { prewarm } from './core/prewarm.js';
const params = new URLSearchParams(location.search), shot = params.has('shot');
window.__booting = true; install(ImageLoader);
const canvas = document.getElementById('game'), uiRoot = document.getElementById('ui'), bar = document.getElementById('boot-bar'), boot = document.getElementById('boot');
/** Say what is wrong instead of leaving a frozen loading screen. */
const fail = (title, text) => { if (!boot) return; boot.classList.remove('done'); boot.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: text, className: 'fail' })); throw new Error(`${title}: ${text}`); };
if (!shot && !document.createElement('canvas').getContext('webgl2')) fail('No WebGL 2', 'HARDPAN needs a desktop browser with WebGL 2 and hardware acceleration switched on. A current Chrome, Edge or Firefox will do. If the game ran here a moment ago, the browser has blocked graphics after a crash: restart the browser.');
// The browser takes the graphics context away when the card runs out of memory or is busy for too long; what is left is a white page with a sad face.
// The first time, start again by itself on low quality. After that, say so.
const SAFE = 'hardpan.safe', stored = (f) => { try { return f(sessionStorage); } catch { return null; } }, safe = !shot && !params.has('q') && stored((s) => s.getItem(SAFE)) === '1'; if (safe) params.set('q', 'low');
canvas.addEventListener('webglcontextlost', () => setTimeout(() => {
  if (shot) return; if (!safe && stored((s) => { s.setItem(SAFE, '1'); return s.getItem(SAFE); }) === '1') return location.reload();
  game.pause(); const b = Object.assign(document.createElement('div'), { id: 'boot', style: 'cursor:default' }), again = Object.assign(document.createElement('button'), { textContent: 'Reload', onclick: () => location.reload() }); document.exitPointerLock?.(); boot?.remove(); document.getElementById('boot')?.remove();
  b.append(Object.assign(document.createElement('b'), { textContent: 'Picture lost' }), Object.assign(document.createElement('p'), { className: 'fail', textContent: 'The graphics card stopped drawing the game. Close other tabs and games that use it, then reload. If it keeps happening, update the graphics driver, check that hardware acceleration is on in the browser settings, and restart the browser. Your last save is kept.' }), again); document.body.append(b);
}, 0));
const game = (window.__game = new Game({ canvas, uiRoot, params })); game.ctx.input.attach(canvas);
const note = document.getElementById('boot-note'), telling = setInterval(() => { if (!note?.isConnected) return clearInterval(telling); const mb = `${Math.round(net.bytes / 1e6)} MB loaded`; note.textContent = !net.waiting ? 'Getting ready' : performance.now() - net.last > 5000 ? `${mb}. The connection has gone quiet, still trying` : mb; }, 500);
const show = (f) => { if (bar) bar.style.transform = `scaleX(${f})`; };
await game.boot((f) => show(f * 0.86)).catch((e) => { console.error(e); fail('Stopped short', `Something did not load (${e.message}). Check the connection and reload the page.`); });
// A release never plays with grey blocks in place of a model that did not arrive.
const lost = [...game.ctx.assets.missing].filter((f) => f.startsWith('models/')); if (import.meta.env.PROD && lost.length) fail('Stopped short', `${lost.length === 1 ? 'A model' : `${lost.length} models`} could not be loaded (${lost[0]}). Check the connection and reload the page.`);
if (!shot || params.has('prewarm')) window.__warm = await prewarm(game, (f) => show(0.86 + 0.14 * f)).catch((e) => console.error('[prewarm]', e));
boot?.classList.add('done'); setTimeout(() => boot?.remove(), 900);
// Dev shortcuts: ?play or ?at=<platform>:<marker>[&yaw=&pitch=] skip the menu; ?cp=<checkpoint> starts there.
if (params.has('play') || params.has('at') || params.has('cp')) { game.start(params.get('cp')); const at = params.get('at'); if (at) { const [p, m] = at.split(':'); game.teleport(p, m.includes(',') ? m.split(',').map(Number) : m, +(params.get('yaw') ?? 0), +(params.get('pitch') ?? 0)); } }
if (!shot) game.ctx.events.emit('boot:done', {});
if (shot) { window.THREE = await import('three'); game.step(+(params.get('steps') ?? 30)); game.draw(); } else game.loop();
window.__booting = false; window.__ready = true;
