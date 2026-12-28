// The interface: wires game state and events to the HUD, the menus and the overlays used by cutscenes.
import './style.css';
import { clamp01 } from '../core/math.js';
import { schematicBoot } from './boot.js'; import { caps, el, relabel, setStyle, toggle } from './dom.js'; import { Flow } from './flow.js'; import { Hud } from './hud.js'; import { Menus } from './menus.js';

/** Same surface without a screen, for tests. Remembers what was asked for. */
export function headlessUi() { const log = { subtitle: null, objective: '', marker: null, hint: null, boss: false, cine: false, fade: 0 }; return { headless: true, log, subtitle: (who, text, s) => { log.subtitle = who ? { who, text, s } : null; }, objective: (t) => { log.objective = t; }, banner() {}, caption() {}, prompt() {}, choosePerk: async (offers) => offers?.[0]?.id ?? null, fade: async (to) => { log.fade = to; }, veil() {}, letterbox: (on) => { log.cine = on; }, skippable() {}, bossBar: ({ show = true } = {}) => { log.boss = show; }, marker: (g) => { log.marker = g; }, hint: (h) => { log.hint = h; }, toast() {}, update() {}, reset() { log.marker = log.hint = log.subtitle = null; log.boss = log.cine = false; } }; }

export function create(ctx) {
  if (ctx.headless || !ctx.uiRoot || typeof document === 'undefined') return headlessUi();
  schematicBoot(ctx); const root = el('div.hp'); ctx.uiRoot.append(root); const hud = new Hud(ctx, root);
  const veil = el('div.layer.veil'), bars = el('div.layer.bars', el('i'), el('i')), fadeEl = el('div.layer.fade'), cap = el('div.cap', { style: 'opacity:0' }, el('b'), el('span')), card = el('div.card', el('h2'), el('div.rule'), el('p')), skipBar = el('i'), skip = el('div.skip', { style: 'opacity:0' }, el('span', 'Hold'), caps('Space'), el('span', 'to skip'), el('div.t', skipBar));
  root.prepend(veil); root.insertBefore(cap, hud.subs); root.insertBefore(card, hud.subs); root.insertBefore(fadeEl, hud.subs); root.insertBefore(bars, hud.subs); /* bars stay black over a white fade */ root.append(skip);
  const wait = el('div.waiting', { style: 'display:none' }, 'One moment, the browser is handing the mouse back'); let pending = null; const flow = new Flow(ctx, { waiting: (on) => { wait.style.display = on ? '' : 'none'; }, blocked: () => { if (pending) menus.open('relock', pending); } }); const menus = new Menus(ctx, root, flow); root.append(wait);
  const play = menus._play.bind(menus); menus._play = (fn) => { pending = fn; play(fn); };

  // Fades run on real time so that they also work while the game is paused or dead.
  const fade = { v: 0, to: 0, rate: 0, done: null }, veilS = { v: 0, to: 0, rate: 0 }; const step = (f, dt) => { if (f.v === f.to) return; const d = f.rate > 0 ? f.rate * dt : 1; f.v = f.v < f.to ? Math.min(f.to, f.v + d) : Math.max(f.to, f.v - d); if (f.v === f.to) { f.done?.(); f.done = null; } };
  const to = (f, v, s) => { f.done?.(); f.done = null; f.to = clamp01(v); f.rate = s > 0 ? Math.abs(f.to - f.v) / s : 0; if (!(s > 0)) f.v = f.to; }; let banner = 0, capT = 0, hold = 0, skippable = false, held = false, skipSeen = 0, deaths = 0, onPad = false, viewWas = false, /** The upgrade screen, while one is open or waiting. */ pick = null, /** How the last run ended. */ over = null, /** What it paid. */ paid = null;

  const api = {
    hud, menus, flow, root,
    subtitle: (who, text, s) => hud.subtitle(who, text, s), objective: (t) => hud.objective(t), marker: (g) => hud.marker(g), hint: (h, o) => hud.hint(h, o), bossBar: (o) => hud.bossBar(o), toast: (t, s) => hud.toast(t, s),
    /** Interaction prompt from outside the interact system. prompt(null) hides it. */
    prompt: (label, k = 'E') => hud._prompt(label ? { label, key: k, hold: 0 } : null),
    /** Title card, lower left. Stays for `seconds`. */
    banner(title, sub = '', seconds = 2.6) { card.children[0].textContent = title; card.children[2].textContent = sub; card.classList.remove('on', 'out'); void card.offsetWidth; card.classList.add('on'); banner = seconds; ctx.events.emit('banner', { title, sub }); },
    /** Place and time in the corner of a cutscene. */
    caption(title, sub = '', seconds = 4, light = false) { cap.firstChild.textContent = title; cap.lastChild.textContent = sub; toggle(cap, 'light', light); cap.style.opacity = 1; capT = seconds; },
    /** Fade the picture: to 1 covers it, 0 clears it. colour: 'black' or 'white'. */
    fade(v, seconds = 0.5, colour) { if (colour) fadeEl.style.background = colour === 'white' ? '#f4efe5' : '#060504'; else if (fade.v === 0) fadeEl.style.background = '#060504'; to(fade, v, seconds); return fade.v === fade.to ? Promise.resolve() : new Promise((r) => { fade.done = r; }); },
    /** Dip between the shots behind the title menu. */ veil(v, seconds) { to(veilS, v, seconds); },
    /**
     * Night Shift: show the upgrades on offer and resolve with the id of the one taken. The world stands still meanwhile (state 'choosing').
     * If play is not running at this moment (paused in the same frame), the cards come up when it is. If the run is dropped from here, it never resolves.
     */
    choosePerk(offers) { const list = (offers ?? []).filter(Boolean).slice(0, 3); if (!list.length) return Promise.resolve(null); return new Promise((resolve) => { pick = { offers: list, open: false, chosen: null, resolve }; if (ctx.game.state === 'playing') openPick(); }); },
    letterbox(on) { toggle(root, 'cine', on); }, skippable(on) { skippable = on; hold = 0; skipSeen = 0; },
    update(dt, realDt) {
      step(fade, realDt); step(veilS, realDt); setStyle(fadeEl, 'opacity', fade.v.toFixed(3)); setStyle(veil, 'opacity', veilS.v.toFixed(3)); hud.update(dt, realDt); flow.update(); menus.update(realDt); if (pick && !pick.open && ctx.game.state === 'playing') openPick();
      const st = ctx.game.state; if (st !== 'paused') { if (banner > 0 && (banner -= realDt) <= 0) card.classList.replace('on', 'out'); if (capT > 0 && (capT -= realDt) <= 0) cap.style.opacity = 0; }
      const pad = !!ctx.input.usingPad; if (pad !== onPad) { onPad = pad; relabel(root, pad); } const view = pad && !!globalThis.navigator?.getGamepads?.()?.find?.((g) => g?.connected)?.buttons[8]?.pressed; if (view && !viewWas && st === 'playing') hud.recall(); viewWas = view;
      if (st === 'playing' && pad && ctx.input.pressed('pause')) pause();
      if (skippable && st === 'playing') { const a = globalThis.navigator?.getGamepads?.()?.find?.((g) => g?.connected)?.buttons[0]?.pressed; if (held || a) { hold += realDt; skipSeen = 2.5; } else hold = Math.max(0, hold - realDt * 3); skipSeen -= realDt; if (hold > 0.65) { hold = 0; held = false; ctx.mission.skip?.(); } } else { hold = 0; skipSeen = 0; }
      setStyle(skip, 'opacity', skipSeen > 0 ? '1' : '0'); setStyle(skipBar, 'transform', `scaleX(${clamp01(hold / 0.65).toFixed(2)})`);
    },
    reset() { pick = over = paid = null; toggle(root, 'choosing', false); to(veilS, 0, 0.2); banner = 0; card.classList.remove('on', 'out'); cap.style.opacity = 0; skippable = false; toggle(root, 'cine', false); if (fade.to > 0) to(fade, 0, 0.3); },
  };

  // Picking an upgrade. The state changes before the pointer is let go, so that flow.js does not take it for a pause.
  const openPick = () => {
    const mine = pick; mine.open = true; ctx.game.choose(); flow.release(); hud.run.hush(); toggle(root, 'choosing', true); mine.done = (id) => { if (pick !== mine) return; menus._play(() => { if (pick !== mine) return; pick = null; toggle(root, 'choosing', false); for (const k of ['Digit1', 'Digit2', 'Digit3', 'Space']) ctx.input.keys?.delete(k); /* the key that chose must not also change weapon or jump */ ctx.game.chosen(); mine.resolve(id); }); };
    menus.open('perk', mine); menus.sound('perk_offer');
  };
  ctx.events.on('run:start', () => hud.tally.clear()); ctx.events.on('run:over', (r) => { over = r; }); ctx.events.on('scrip', (p) => { paid = p; });
  const pause = () => { ctx.game.pause(); flow.release(); };
  // Listened to directly, so that a quick tap between two slow frames still counts. Escape itself belongs to the browser: it ends the pointer lock, and flow.js pauses then.
  document.addEventListener('keydown', (e) => { if (ctx.game.state === 'playing' && !e.repeat && !e.ctrlKey && !e.metaKey && (e.code === 'KeyP' || e.code === 'Escape')) { e.preventDefault(); e.stopImmediatePropagation(); pause(); } }, { capture: true });
  // Keys that work outside the game's own input: skipping cutscenes, recalling the objective, taking the mouse back.
  const isSkip = (e) => e.code === 'Space' || e.code === 'Enter' || e.type === 'mousedown'; for (const n of ['keydown', 'mousedown']) document.addEventListener(n, (e) => { if (ctx.game.state === 'playing' && ctx.game.cinematic) { if (isSkip(e)) held = true; else if (!e.repeat) skipSeen = 2; } if (e.code === 'Tab') { e.preventDefault(); if (ctx.game.state === 'playing') hud.recall(); } }); for (const n of ['keyup', 'mouseup', 'blur']) window.addEventListener(n, () => { held = false; });
  document.addEventListener('mousedown', (e) => { const g = ctx.game; if (g.state === 'dead' && ctx.input.locked && e.button === 0) menus.screen?._click?.(); if (g.state === 'playing' && !ctx.input.locked && !flow.busy && !flow.free) ctx.input.requestLock(); });
  document.addEventListener('pointerdown', () => ctx.audio.unlock?.(), { capture: true }); document.addEventListener('keydown', () => ctx.audio.unlock?.(), { capture: true });

  // In a menu the mouse takes over from the gamepad at once, so that clicking Resume also takes the pointer. (Layout changes send moves of zero length.)
  for (const n of ['mousemove', 'mousedown']) document.addEventListener(n, (e) => { if (menus.isOpen && (n === 'mousedown' || e.movementX || e.movementY)) ctx.input.usingPad = false; }, { capture: true });

  // Photo mode lies on top of the state 'paused' and can end from outside, so only the event counts.
  ctx.events.on('photo', ({ on }) => menus.photo(!!on));

  let info = null; ctx.events.on('player:death', (p) => { info = p.info; deaths = ctx.mission.stats?.deaths ?? deaths + 1; }); let deadTimer = 0;
  ctx.events.on('state', ({ state }) => { clearTimeout(deadTimer); if (state === 'menu') { flow.release(); menus.open('title'); } else if (state === 'playing') menus.close(); else if (state === 'paused') menus.open('pause'); else if (state === 'dead') deadTimer = setTimeout(() => { if (ctx.game.state !== 'dead') return; if (ctx.game.mode === 'run') { flow.release(); menus.open('report', { r: over, info, paid }); } else menus.open('dead', { info, n: ctx.mission.stats?.deaths ?? deaths }); }, 900); else if (state === 'victory') { flow.release(); menus.open('victory', { roofs: hud.tally.roofs, buried: hud.tally.buried, fed: hud.tally.fed, ...ctx.mission.stats }); toggle(root, 'cine', false); } });
  return api;
}
