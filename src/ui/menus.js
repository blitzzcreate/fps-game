// Title, pause, settings, controls, chapters, death and victory. Real buttons and real focus: mouse, keyboard and gamepad all work.
import { caps, clock, el, toggle } from './dom.js'; import { schematic, mark, select } from './schematic.js'; import { CREDITS, causeOf } from './credits.js'; import { gamepad, keyboard } from './keyboard.js'; import { bestLine } from './run.js'; import { heldList, pickScreen, reportScreen } from './shift.js'; import { loadoutScreen, storeLine, storeScreen } from './store.js';

const pct = (v) => `${Math.round(v * 100)}%`;
/** Every key of core/settings.js, in the order it is shown. */
export const SETTINGS = [
  ['Picture', [
    { k: 'quality', label: 'Detail', type: 'choice', options: [['auto', 'Automatic'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High'], ['ultra', 'Ultra']], note: 'Automatic lowers detail when the frame rate drops.' },
    { k: 'fov', label: 'Field of view', type: 'range', min: 50, max: 90, step: 1, show: (v) => `${v}°`, note: 'Vertical degrees. 68 is about 100 across on a wide screen.' },
    { k: 'motionBlur', label: 'Motion blur', type: 'switch', note: 'Smears fast movement a little.' }, { k: 'filmGrain', label: 'Film grain', type: 'switch', note: 'A fine grain over the picture.' },
    { k: 'shake', label: 'Camera shake', type: 'range', min: 0, max: 1.5, step: 0.05, show: pct, note: 'Explosions, recoil and heavy machinery.' }, { k: 'headBob', label: 'Head bob', type: 'range', min: 0, max: 1.5, step: 0.05, show: pct, note: 'Set to zero if walking makes you queasy.' }]],
  ['Sound', [
    { k: 'master', label: 'Overall', type: 'range', min: 0, max: 1, step: 0.05, show: pct }, { k: 'music', label: 'Music', type: 'range', min: 0, max: 1, step: 0.05, show: pct }, { k: 'sfx', label: 'Effects', type: 'range', min: 0, max: 1, step: 0.05, show: pct }, { k: 'voice', label: 'Radio voices', type: 'range', min: 0, max: 1, step: 0.05, show: pct },
    { k: 'subtitles', label: 'Subtitles', type: 'switch', note: 'Everything said on the radio, in writing.' }]],
  ['Play', [
    { k: 'sensitivity', label: 'Mouse speed', type: 'range', min: 0.1, max: 4, step: 0.05, show: (v) => v.toFixed(2) }, { k: 'adsSensitivity', label: 'Speed while aiming', type: 'range', min: 0.1, max: 2, step: 0.05, show: (v) => v.toFixed(2), note: 'Multiplies the mouse speed while you aim down the sights.' },
    { k: 'invertY', label: 'Invert vertical look', type: 'switch' }, { k: 'difficulty', label: 'Difficulty', type: 'choice', options: [['story', 'Story'], ['normal', 'Normal'], ['hard', 'Hard']], note: 'Takes effect right away.' }]],
];
const LEVELS = [['story', 'Story', 'They aim badly and you can take a beating. Good for the view.'], ['normal', 'Normal', 'The way it is meant to be played.'], ['hard', 'Hard', 'They hit harder, shoot straighter and bring friends.']];
const CAR = { 1: 'tail', 2: 'refinery', 3: 'crane', 4: 'crane', 5: 'gundeck', 6: 'boss', 7: 'slagcar', 8: 'slagcar', 9: 'foundry', 10: 'auditor' };
/** The first chapter on the Vesper. */
const PART_TWO = 7;

export class Menus {
  constructor(ctx, root, flow) { this.ctx = ctx; this.flow = flow; this.stack = []; this.el = el('div.menu.layer.off'); root.append(this.el); this.screen = null; this.pad = { t: 0, prev: {} }; this._keys(); }
  sound(n) { this.ctx.audio.play?.(n, { bus: 'ui' }); }

  // ── navigation ──
  open(name, arg) { this.stack = [[name, arg]]; this._show(); }
  push(name, arg) { this.stack.push([name, arg]); this._show(); this.sound('ui_click'); }
  back() { const s = this.screen; if (this.stack.length > 1) { this.stack.pop(); this._show(s?.dataset.name); this.sound('ui_back'); return true; } if (s?._back) { s._back(); return true; } return false; }
  close() { this.stack.length = 0; this.screen?._leave?.(); this.screen = null; this.el.replaceChildren(); toggle(this.el, 'off', true); }
  get isOpen() { return this.stack.length > 0; }
  _show(from) {
    const [name, arg] = this.stack.at(-1); this.screen?._leave?.(); const s = (this.screen = this[`_${name}`](arg)); s.dataset.name = name; this.el.replaceChildren(s); toggle(this.el, 'off', false); this.el.dataset.page = name; void s.offsetWidth; s.classList.add('in');
    const items = this.items(); const first = items.find((n) => from && n.dataset.goes === from) ?? items.find((n) => n.dataset.first !== undefined) ?? items[0]; this._quiet = true; (first ?? s.querySelector('.esc'))?.focus({ preventScroll: true }); this._quiet = false; s._enter?.(first);
  }
  items() { return this.screen ? [...this.screen.querySelectorAll('[data-nav]:not([disabled])')] : []; }
  move(d) { if (this.screen?._move?.(d)) return; const l = this.items(); if (!l.length) return; const i = l.indexOf(document.activeElement); const n = l[(i + d + l.length) % l.length] ?? l[0]; n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'nearest' }); }
  adjust(d) { const a = document.activeElement; if (a?._adjust) a._adjust(d); else if (this.screen?._side?.(d)) return; else if (this.screen?._row || a?.closest?.('[data-row]')) this.move(d); }
  /** Once per frame, in real seconds. Pages that wait for something count here. */
  update(dt) { this.updatePad(dt); this.screen?._tick?.(dt); }
  press() { document.activeElement?.click?.(); }
  _keys() {
    document.addEventListener('keydown', (e) => {
      if (!this.isOpen || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (this.screen?._code?.(e)) { e.preventDefault(); return; } const act = { ArrowDown: () => this.move(1), KeyS: () => this.move(1), ArrowUp: () => this.move(-1), KeyW: () => this.move(-1), ArrowRight: () => this.adjust(1), KeyD: () => this.adjust(1), ArrowLeft: () => this.adjust(-1), KeyA: () => this.adjust(-1), Escape: () => this.back(), Backspace: () => this.back() }[k];
      if (act) { act(); e.preventDefault(); } else if ((k === 'Enter' || k === 'Space') && !e.repeat) { if (this.screen?._key?.(k)) { e.preventDefault(); return; } if (document.activeElement?.dataset?.nav === undefined) { this.items()[0]?.focus(); this.press(); e.preventDefault(); } }
    });
  }
  /** Gamepad: d-pad or stick moves, A chooses, B goes back. */
  updatePad(dt) {
    const p = globalThis.navigator?.getGamepads?.()?.find?.((g) => g && g.connected && g.mapping === 'standard'); if (!p || !this.isOpen) return; const b = (i) => !!p.buttons[i]?.pressed, now = { u: b(12) || p.axes[1] < -0.6, d: b(13) || p.axes[1] > 0.6, l: b(14) || p.axes[0] < -0.6, r: b(15) || p.axes[0] > 0.6, a: b(0), b: b(1) }, was = this.pad.prev, any = now.u || now.d || now.l || now.r; this.pad.t = any ? this.pad.t + dt : 0; let rep = false; if (this.pad.t > 0.42) { this.pad.t -= 0.11; rep = true; }
    const hit = (k) => now[k] && (!was[k] || rep); if (any || now.a || now.b) this.ctx.input.usingPad = true; if (hit('u')) this.move(-1); if (hit('d')) this.move(1); if (hit('l')) this.adjust(-1); if (hit('r')) this.adjust(1); if (now.a && !was.a) { if (!this.screen?._key?.('Space')) this.press(); } if (now.b && !was.b) this.back(); this.pad.prev = now;
  }

  // ── pieces ──
  _screen(cls, ...kids) { return el(`section.scr.${cls}`, ...kids); }
  _btn(label, fn, { sub, goes, first, disabled, cls = '' } = {}) { return el(`button.btn${cls ? '.' + cls : ''}`, { type: 'button', 'data-nav': '', 'data-goes': goes, 'data-first': first ? '' : undefined, disabled, onclick: () => { if (goes) this.push(goes); else { this.sound('ui_click'); fn(); } }, onfocus: () => !this._quiet && this.sound('ui_hover'), onmouseenter: (e) => e.currentTarget.focus({ preventScroll: true }) }, el('span.l', label), sub ? el('span.s', sub) : null); }
  _head(title, small) { return el('header', small ? el('span.tag', small) : null, el('h1', title)); }
  /** Key legend. "Back" is a button too, for people who only use the mouse. */
  _foot(...hints) { return el('footer', hints.map(([ks, t]) => (t === 'Back' ? el('button.esc', { type: 'button', onclick: () => this.back() }, caps(ks), t) : el('span', caps(ks), t)))); }
  get _nav() { return this._foot([['↑', '↓'], 'Choose'], ['Enter', 'Select'], ['Esc', 'Back']); }
  _cp(id) { return this.ctx.mission.checkpoints?.find((c) => c.id === id); }
  _chapter(id) { const c = this._cp(id); return c ? this.ctx.mission.checkpoints.find((x) => x.chapter === c.chapter) : null; }
  _play(fn) { this.flow.enter(() => { this.close(); fn(); }); }

  // ── screens ──
  _title() {
    const P = this.ctx.mission.progress ?? {}, last = P.last, ch = last ? this._chapter(last) : null; const run = P.run ?? {};
    const best = bestLine(this.ctx.mission.run?.best);
    const items = el('nav.list', last ? this._btn('Continue', () => this._play(() => this.ctx.game.start(last)), { sub: `${ch?.name ?? ''}, ${clock(run.time ?? 0)}`, first: true }) : null, this._btn(last || P.finished ? 'New run' : 'Start', null, { goes: 'level', first: !last }), this._btn('Night Shift', null, { goes: 'loadout', sub: ['Endless shifts, one life, an upgrade after each.', best ? el('b', best) : null], cls: 'night' }), this._btn('Company store', null, { goes: 'store', sub: storeLine(this.ctx), cls: 'shop' }), this._btn('Chapters', null, { goes: 'chapters', disabled: !(P.furthest || P.finished) }), this._btn('Settings', null, { goes: 'settings' }), this._btn('Controls', null, { goes: 'controls' }), this._btn('Credits', null, { goes: 'credits' }), this._btn('Reset game', null, { goes: 'wipe' }));
    return this._screen('title', el('div.brand', el('h1.logo', 'HARDPAN'), el('p.tag', el('i'), 'Meridian land-train. Basin line. Eleven thousand tonnes.')), items, el('footer', [[['↑', '↓'], 'Choose'], [['Enter'], 'Select']].map(([k, t]) => el('span', caps(k), t)), el('button.link', { type: 'button', onclick: () => this.flow.fullscreen() }, 'Full screen')));
  }
  /** Asks first: this can not be undone. Opens the title itself, because from the title the game state does not change. */
  _wipe() { return this._screen('page', this._head('Reset game', 'This can not be undone'), el('p.warn', 'Your current run, the chapters you have reached, your best time and all your settings will be erased. The game goes back to how it was the first time you opened it.'), el('nav.list', this._btn('Keep my progress', () => this.back(), { first: true }), this._btn('Erase everything', () => { this.ctx.game.wipe(); this.open('title'); })), this._nav); }
  _level() { const s = this._screen('page', this._head('New run', 'How hard should it be?'), el('nav.list.wide', LEVELS.map(([id, name, note]) => this._btn(name, () => { this.ctx.settings.set('difficulty', id); this._play(() => this.ctx.game.start(null)); }, { sub: note, first: id === this.ctx.settings.difficulty }))), el('div.plan', schematic({ scale: true })), this._nav); return s; }
  _chapters() {
    const m = this.ctx.mission, P = m.progress, seen = new Set(), entry = (m.checkpoints ?? []).filter((c) => !seen.has(c.chapter) && seen.add(c.chapter)); const plans = [schematic({ boss: P.unlocked('boss'), scale: true }), schematic({ train: 2, boss: P.unlocked('auditor'), scale: true })]; const pick = (c) => { const two = c.chapter >= PART_TWO; plans.forEach((s, i) => { s.style.display = !!i === two ? '' : 'none'; }); select(plans[+two], CAR[c.chapter]); }; pick(entry[0]); const list = el('nav.list.chapters.two', entry.map((c) => { const open = P.unlocked(c.id); const b = this._btn(open ? c.name : 'Not reached yet', () => this._play(() => this.ctx.game.start(c.id)), { sub: open ? c.line : '', disabled: !open }); b.prepend(el('span.n', String(c.chapter))); b.addEventListener('focus', () => pick(c)); return b; }));
    return this._screen('page', this._head('Chapters', 'Start again from any car you have reached'), list, el('div.plan', plans), this._nav);
  }
  /** Night Shift: pick an upgrade, and the report when the run is over (shift.js). */
  _perk(pick) { return pickScreen(this, pick); }
  _report(o) { return reportScreen(this, o); }
  /** The gun a shift starts with, and the store (store.js). */
  _loadout() { return loadoutScreen(this); }
  _store() { return storeScreen(this); }
  _pauseRun() {
    const g = this.ctx.game, run = this.ctx.mission.run ?? {}, resume = () => (g.state === 'choosing' ? this.back() : this._play(() => g.resume()));
    const s = this._screen('page.pause.shiftpause', this._head('Paused', run.round ? `Night Shift, shift ${run.round}` : 'Night Shift'), el('div.cols', el('nav.list', this._btn('Resume', resume, { first: true }), this._btn('Settings', null, { goes: 'settings' }), this._btn('Controls', null, { goes: 'controls' }), this._btn('Abandon shift', () => g.toMenu())), heldList(this.ctx)), this._nav); s._back = resume; return s;
  }
  _pause() {
    if (this.ctx.game.mode === 'run' || this.ctx.game.state === 'choosing') return this._pauseRun(); const m = this.ctx.mission, p = this.ctx.player, two = this.ctx.convoy.train === 2, plan = schematic({ train: two ? 2 : 1, boss: two ? !!this.ctx.auditor?.active : !!this.ctx.boss.active, scale: true }), z = p.body.pos.z; mark(plan, Math.max(two ? -132 : -178, Math.min(104, z))); const resume = () => this._play(() => this.ctx.game.resume());
    const s = this._screen('page.pause', this._head('Paused', m.objective || null), el('nav.list', this._btn('Resume', resume, { first: true }), this._btn('Restart from checkpoint', () => this._play(() => this.ctx.game.respawn())), this._btn('Settings', null, { goes: 'settings' }), this._btn('Controls', null, { goes: 'controls' }), this._btn('Quit to title', () => this.ctx.game.toMenu()), this._btn('Reset game', null, { goes: 'wipe' })), el('div.plan', plan), this._nav); s._back = resume; return s;
  }
  _settings() {
    const note = el('p.note'), S = this.ctx.settings; const row = (d) => {
      const val = el('span.val'), n = el('div.set', { tabindex: 0, 'data-nav': '', role: d.type === 'switch' ? 'switch' : d.type === 'range' ? 'slider' : 'listbox', 'aria-label': d.label }, el('span.l', d.label)); const paint = () => { const v = S[d.k]; if (d.type === 'range') { fill.style.width = `${((v - d.min) / (d.max - d.min)) * 100}%`; val.textContent = d.show(v); n.setAttribute('aria-valuenow', v); } else if (d.type === 'switch') { n.setAttribute('aria-checked', v); sw.classList.toggle('on', v); val.textContent = v ? 'On' : 'Off'; } else { for (const o of opts.children) o.classList.toggle('on', o.dataset.v === v); } };
      let fill, sw, opts; const set = (v) => { S.set(d.k, v); paint(); };
      if (d.type === 'range') {
        fill = el('i'); const track = el('div.track', fill); n.append(track, val); const at = (e) => { const r = track.getBoundingClientRect(), t = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); set(+(Math.round((d.min + t * (d.max - d.min)) / d.step) * d.step).toFixed(3)); };
        track.addEventListener('pointerdown', (e) => { n.focus(); track.setPointerCapture(e.pointerId); at(e); }); track.addEventListener('pointermove', (e) => { if (track.hasPointerCapture(e.pointerId)) at(e); }); track.addEventListener('pointerup', () => this.sound('ui_click')); n._adjust = (k) => { set(+Math.min(d.max, Math.max(d.min, Math.round((S[d.k] + k * d.step) / d.step) * d.step)).toFixed(3)); this.sound('ui_hover'); };
      } else if (d.type === 'switch') { sw = el('div.sw', el('i')); n.append(sw, val); n._adjust = (k) => { set(k > 0); this.sound('ui_click'); }; n.addEventListener('click', () => { set(!S[d.k]); this.sound('ui_click'); }); }
      else { opts = el('div.opts', d.options.map(([v, t]) => el('span', { 'data-v': v, onclick: (e) => { e.stopPropagation(); n.focus(); set(v); this.sound('ui_click'); } }, t))); n.append(opts); n._adjust = (k) => { const i = d.options.findIndex((o) => o[0] === S[d.k]); set(d.options[(i + k + d.options.length) % d.options.length][0]); this.sound('ui_click'); }; n.addEventListener('click', () => n._adjust(1)); }
      n.addEventListener('focus', () => { note.textContent = d.note ?? ''; if (!this._quiet) this.sound('ui_hover'); }); n.addEventListener('mouseenter', () => n.focus({ preventScroll: true })); n._paint = paint; paint(); return n;
    };
    const rows = []; const groups = el('div.groups', SETTINGS.map(([name, list]) => el('div.group', el('h2', name), list.map((d) => { const r = row(d); rows.push(r); return r; })))); const reset = this._btn('Reset to defaults', () => { S.reset(); for (const r of rows) r._paint(); }, { cls: 'small' });
    return this._screen('page.settings', this._head('Settings'), groups, el('div.under', reset, note), this._foot([['↑', '↓'], 'Choose'], [['←', '→'], 'Change'], ['Esc', 'Back']));
  }
  _controls() { return this._screen('page.controls', this._head('Controls'), keyboard(), gamepad(), this._foot(['Esc', 'Back'])); }
  _creditList() { return el('dl.credits', CREDITS.map(([t, l]) => [el('dt', t), el('dd', l.map((x) => el('span', x)))])); }
  _credits() { return this._screen('page', this._head('Credits'), this._creditList(), this._foot(['Esc', 'Back'])); }
  _dead({ info, n } = {}) {
    const m = this.ctx.mission, P = this.ctx.player.lastSafe?.platform ?? this.ctx.player.body.platform, again = () => { if (performance.now() - t0 < 350) return; this.sound('ui_click'); this._play(() => this.ctx.game.respawn()); }; const t0 = performance.now(), cause = causeOf(info, this.ctx.convoy.train);
    const s = this._screen('dead', el('div.report', el('span.tag', `Incident report ${String(n ?? 1).padStart(3, '0')}`), el('h1', cause), el('dl.facts', el('dt', 'Where'), el('dd', P?.def?.name ?? 'Between cars'), el('dt', 'When'), el('dd', clock(m.stats?.time ?? 0)), el('dt', 'Lost time'), el('dd', 'None. The train did not stop.')), el('nav.list.row', this._btn('Get up', again, { first: true }), this._btn('Quit to title', () => this.ctx.game.toMenu(), { cls: 'small' }))), this._foot(['Space', 'Get up'])); s._key = () => { if (document.activeElement?.classList.contains('small')) return false; again(); return true; }; s._click = again; return s;
  }
  _victory(st) {
    const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0, best = this.ctx.mission.progress?.best; const cell = (t, v, extra) => el('div.cell', el('span.tag', t), el('b', v), extra ? el('span.s', extra) : null);
    return this._screen('page.victory', this._head('Both trains stopped', 'Shift report'), el('div.stats', cell('Time', clock(st.time), best && best.time < st.time - 1 ? `Best ${clock(best.time)}` : 'Your best so far'), cell('Machines scrapped', String(st.kills)), cell('Shots on target', `${acc}%`, `${st.hits} of ${st.shots}`), cell('Precision kills', String(st.headshots)), cell('Incidents', String(st.deaths), st.deaths ? null : 'Not a scratch on the record'), cell('Difficulty', LEVELS.find((l) => l[0] === this.ctx.settings.difficulty)?.[1] ?? '')), this._creditList(), el('nav.list.row', this._btn('Back to title', () => this.ctx.game.toMenu(), { first: true })));
  }
  /** Shown when the browser would not give the pointer back yet. */
  _relock(fn) { const s = this._screen('relock', el('button.btn.big', { type: 'button', 'data-nav': '', onclick: () => this._play(fn) }, el('span.l', 'Click to carry on'), el('span.s', 'The browser is holding on to your mouse'))); return s; }
}
