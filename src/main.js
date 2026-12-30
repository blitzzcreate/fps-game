import { ImageLoader } from 'three'; import { Game } from './core/game.js'; import { install, net } from './core/net.js'; import { prewarm, trickle } from './core/prewarm.js';
const params = new URLSearchParams(location.search), shot = params.has('shot');
window.__booting = true; install(ImageLoader);
const canvas = document.getElementById('game'), uiRoot = document.getElementById('ui'), bar = document.getElementById('boot-bar'), boot = document.getElementById('boot');
/** Say what is wrong instead of leaving a frozen loading screen. */
const fail = (title, text) => { if (!boot) return; boot.classList.remove('done'); boot.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), Object.assign(document.createElement('p'), { textContent: text, className: 'fail' })); throw new Error(`${title}: ${text}`); };
/** Set by a crash: from then on the game starts on low quality, until the player picks a quality in the settings. */
const CRASH = 'hardpan.crash', stored = (f) => { try { return f(localStorage); } catch { return null; } }, crash = shot ? null : stored((s) => s.getItem(CRASH)); if (crash && !params.has('q')) params.set('q', 'low');
let stage = 'loading'; const doing = (what) => (stage = what);
if (!shot && !document.createElement('canvas').getContext('webgl2')) fail('No WebGL 2', 'HARDPAN needs a desktop browser with WebGL 2 and hardware acceleration switched on. A current Chrome, Edge or Firefox will do. If the game ran here a moment ago, the browser has blocked graphics after a crash: quit the browser completely and open it again.' + (crash ? ` It stopped at: ${crash}` : ''));
// The browser takes the graphics context away when the card runs out of memory or is busy for too long; what is left is a white page with a sad face.
// Say so, and what was being done at the time. Never reload by itself: after a few crashes the browser switches graphics off for every page.
canvas.addEventListener('webglcontextlost', () => {
  if (shot) return; const at = `${stage}, ${Math.round(performance.now() / 1000)} s, ${params.get('q') ?? game.ctx.settings.quality}, ${game.ctx.render?.compact ? 'compact hands, ' : ''}${game.ctx.render?.gpu || 'unknown card'}`; stored((s) => s.setItem(CRASH, at)); game.pause(); document.exitPointerLock?.();
  const b = Object.assign(document.createElement('div'), { id: 'boot' }), again = Object.assign(document.createElement('button'), { textContent: 'Try again on low quality', onclick: () => location.reload() }); boot?.remove(); document.getElementById('boot')?.remove();
  b.append(Object.assign(document.createElement('b'), { textContent: 'Picture lost' }), Object.assign(document.createElement('p'), { className: 'fail', textContent: 'The graphics card stopped drawing the game. Close other tabs and games that use it before you try again. Your last save is kept.' }), Object.assign(document.createElement('p'), { className: 'fail', textContent: `Stopped at: ${at}` }), again); document.body.append(b);
});
/** The game stands still while a new part of the world is made ready for the card; say so if it takes more than a moment. */
const holdNote = Object.assign(document.createElement('div'), { id: 'hold' }); let holdAt = 0;
const game = (window.__game = new Game({ canvas, uiRoot, params })); game.ctx.input.attach(canvas); game.ctx.events.on('render:hold', ({ on, i, n, name }) => { if (!on) { holdAt = 0; holdNote.remove(); return doing('running'); } holdAt ||= performance.now(); if (name) doing(`next area, shader ${i + 1} of ${n}, ${name}`); if (performance.now() - holdAt > 300) { holdNote.textContent = `Getting the next area ready, ${Math.round((100 * i) / n)}%`; if (!holdNote.isConnected) document.body.append(holdNote); } }); game.ctx.events.on('settings:change', ({ key }) => { if (key === 'quality') stored((s) => s.removeItem(CRASH)); });
const note = document.getElementById('boot-note'), telling = setInterval(() => { if (!note?.isConnected) return clearInterval(telling); const mb = `${Math.round(net.bytes / 1e6)} MB loaded`; note.textContent = !net.waiting ? 'Getting ready' : performance.now() - net.last > 5000 ? `${mb}. The connection has gone quiet, still trying` : mb; }, 500);
const show = (f) => { if (bar) bar.style.transform = `scaleX(${f})`; };
await game.boot((f) => show(f * 0.6)).catch((e) => { console.error(e); fail('Stopped short', `Something did not load (${e.message}). Check the connection and reload the page.`); });
// A release never plays with grey blocks in place of a model that did not arrive.
const lost = [...game.ctx.assets.missing].filter((f) => f.startsWith('models/')); if (import.meta.env.PROD && lost.length) fail('Stopped short', `${lost.length === 1 ? 'A model' : `${lost.length} models`} could not be loaded (${lost[0]}). Check the connection and reload the page.`);
if (!shot || params.has('prewarm')) window.__warm = await prewarm(game, (f) => show(0.6 + 0.4 * f), doing).catch((e) => console.error('[prewarm]', e));
boot?.classList.add('done'); setTimeout(() => boot?.remove(), 900);
// Dev shortcuts: ?play or ?at=<platform>:<marker>[&yaw=&pitch=] skip the menu; ?cp=<checkpoint> starts there.
if (params.has('play') || params.has('at') || params.has('cp')) { game.start(params.get('cp')); const at = params.get('at'); if (at) { const [p, m] = at.split(':'); game.teleport(p, m.includes(',') ? m.split(',').map(Number) : m, +(params.get('yaw') ?? 0), +(params.get('pitch') ?? 0)); } }
if (!shot) game.ctx.events.emit('boot:done', {});
if (shot) { window.THREE = await import('three'); game.step(+(params.get('steps') ?? 30)); game.draw(); } else { doing('running'); game.loop(); trickle(game, doing).catch((e) => console.error('[trickle]', e)); }
window.__booting = false; window.__ready = true;
