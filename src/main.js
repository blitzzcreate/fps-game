import { ImageLoader } from 'three'; import { Game } from './core/game.js'; import { install, net } from './core/net.js'; import { prewarm } from './core/prewarm.js';
const params = new URLSearchParams(location.search), shot = params.has('shot');
window.__booting = true; install(ImageLoader);
const canvas = document.getElementById('game'), uiRoot = document.getElementById('ui'), bar = document.getElementById('boot-bar'), boot = document.getElementById('boot');
/** Say what is wrong instead of leaving a frozen loading screen. */
const fail = (title, text) => { if (!boot) return; boot.classList.remove('done'); boot.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: text, className: 'fail' })); throw new Error(`${title}: ${text}`); };
if (!shot && !document.createElement('canvas').getContext('webgl2')) fail('No WebGL 2', 'HARDPAN needs a desktop browser with WebGL 2 and hardware acceleration switched on. A current Chrome, Edge or Firefox will do.');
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
