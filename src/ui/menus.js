// Title, pause, settings, controls, chapters, death and victory. Real buttons and real focus: mouse, keyboard and gamepad all work.
import { caps, clock, el, hover, toggle } from './dom.js'; import { schematic, mark, select } from './schematic.js'; import { markYard, yardPlan } from './yardplan.js'; import { townPlan, trackTown } from './townplan.js'; import { elevation, trackTower } from './elevation.js'; import { pitSection, trackPit } from './section.js'; import { shipPlan, trackShip } from './shipplan.js'; import { cutSection, trackCut } from './cutplan.js'; import { trackWorks, worksPlan } from './worksplan.js'; import { stationPlan, trackStation } from './stationplan.js'; import { CREDITS, causeOf } from './credits.js'; import { gamepad, keyboard } from './keyboard.js'; import { bestLine } from './run.js'; import { heldList, pickScreen, reportScreen } from './shift.js'; import { loadoutScreen, storeLine, storeScreen } from './store.js'; import { photoScreen } from './photo.js'; import { row } from './rows.js';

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
const CAR = { 1: 'tail', 2: 'refinery', 3: 'crane', 4: 'crane', 5: 'gundeck', 6: 'boss', 7: 'slagcar', 8: 'slagcar', 9: 'foundry', 10: 'auditor', 11: 'throat', 12: 'sorting', 13: 'depot', 14: 'tower', 15: 'halt', 16: 'rows', 17: 'works', 18: 'square', 19: 'lobby', 20: 'records', 21: 'counting', 22: 'boardroom', 23: 'landing', 24: 'beltroad', 25: 'rooms', 26: 'face', 27: 'skiff', 28: 'keel', 29: 'back', 30: 'bow', 31: 'wharf', 32: 'flight', 33: 'dock', 34: 'harbour', 35: 'mole', 36: 'tankroom', 37: 'coldstore', 38: 'pond', 39: 'panfield', 40: 'cellhouse', 41: 'switchyard', 42: 'beds' };
/** The first chapter on the Vesper. */
const PART_TWO = 7; /** And the first one in the yard. */ const PART_THREE = 11; /** In the town. */ const PART_FOUR = 15; /** In the tower. */ const PART_FIVE = 19; /** In the pit. */ const PART_SIX = 23; /** On the airship. */ const PART_SEVEN = 27; /** On the Cut. */ const PART_EIGHT = 31; /** In the ice works. */ const PART_NINE = 35; /** In the electric works. */ const PART_TEN = 39;

export class Menus {
  constructor(ctx, root, flow) { this.ctx = ctx; this.flow = flow; this.stack = []; this.el = el('div.menu.layer.off'); root.append(this.el); this.screen = null; this.pad = { t: 0, prev: {} }; this._keys(); }
  sound(n) { this.ctx.audio.play?.(n, { bus: 'ui' }); }

  // ── navigation ──
  open(name, arg) { this.stack = [[name, arg]]; this._show(); }
  push(name, arg) { this.stack.push([name, arg]); this._show(); this.sound('ui_click'); }
  back() { const s = this.screen; if (s?._exit) { s._exit(); return true; } if (this.stack.length > 1) { this.stack.pop(); this._show(s?.dataset.name); this.sound('ui_back'); return true; } if (s?._back) { s._back(); return true; } return false; }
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
      if (!this.isOpen || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.code; if (this.screen?._code?.(e)) { e.preventDefault(); return; } const act = { ArrowDown: () => this.move(1), KeyS: () => this.move(1), ArrowUp: () => this.move(-1), KeyW: () => this.move(-1), ArrowRight: () => this.adjust(1), KeyD: () => this.adjust(1), ArrowLeft: () => this.adjust(-1), KeyA: () => this.adjust(-1), Escape: () => e.repeat || this.back(), Backspace: () => e.repeat || this.back() }[k]; /* one step for each press: a held key must not fall through to Resume */
      if (act) { act(); e.preventDefault(); } else if ((k === 'Enter' || k === 'Space') && !e.repeat) { if (this.screen?._key?.(k)) { e.preventDefault(); return; } if (document.activeElement?.dataset?.nav === undefined) { this.items()[0]?.focus(); this.press(); e.preventDefault(); } }
    });
  }
  /** Gamepad: d-pad or stick moves, A chooses, B goes back. A page can take X and Y (_pad), and keep the sticks out of it (_fly). */
  updatePad(dt) {
    const p = globalThis.navigator?.getGamepads?.()?.find?.((g) => g && g.connected && g.mapping === 'standard'); if (!p || !this.isOpen) return; const b = (i) => !!p.buttons[i]?.pressed, fly = !!this.screen?._fly /* the sticks move the camera there */, s = (i) => (fly ? 0 : p.axes[i]), now = { u: b(12) || s(1) < -0.6, d: b(13) || s(1) > 0.6, l: b(14) || s(0) < -0.6, r: b(15) || s(0) > 0.6, a: b(0), b: b(1), x: b(2), y: b(3) }, was = this.pad.prev, any = now.u || now.d || now.l || now.r; this.pad.t = any ? this.pad.t + dt : 0; let rep = false; if (this.pad.t > 0.42) { this.pad.t -= 0.11; rep = true; }
    const hit = (k) => now[k] && (!was[k] || rep); if (any || now.a || now.b || (fly && (p.axes.some((v) => Math.abs(v) > 0.3) || p.buttons.some((x) => x.pressed)))) this.ctx.input.usingPad = true; if (hit('u')) this.move(-1); if (hit('d')) this.move(1); if (hit('l')) this.adjust(-1); if (hit('r')) this.adjust(1); if (now.a && !was.a) { if (!this.screen?._key?.('Space')) this.press(); } for (const k of ['x', 'y']) if (now[k] && !was[k]) this.screen?._pad?.(k); if (now.b && !was.b) this.back(); this.pad.prev = now;
  }

  // ── pieces ──
  _screen(cls, ...kids) { return el(`section.scr.${cls}`, ...kids); }
  _btn(label, fn, { sub, goes, first, disabled, cls = '' } = {}) { return el(`button.btn${cls ? '.' + cls : ''}`, { type: 'button', 'data-nav': '', 'data-goes': goes, 'data-first': first ? '' : undefined, disabled, onclick: () => { if (goes) this.push(goes); else { this.sound('ui_click'); fn(); } }, onfocus: () => !this._quiet && this.sound('ui_hover'), onmouseenter: (e) => hover(e) }, el('span.l', label), sub ? el('span.s', sub) : null); }
  _head(title, small) { return el('header', small ? el('span.tag', small) : null, el('h1', title)); }
  /** Key legend. "Back" is a button too, for people who only use the mouse. */
  _foot(...hints) { return el('footer', hints.map(([ks, t]) => (t === 'Back' ? el('button.esc', { type: 'button', onclick: () => this.back() }, caps(ks), t) : el('span', caps(ks), t)))); }
  get _nav() { return this._foot([['↑', '↓'], 'Choose'], ['Enter', 'Select'], ['Esc', 'Back']); }
  _cp(id) { return this.ctx.mission.checkpoints?.find((c) => c.id === id); }
  _chapter(id) { const c = this._cp(id); return c ? this.ctx.mission.checkpoints.find((x) => x.chapter === c.chapter) : null; }
  _play(fn) { this.flow.enter(() => { this.close(); fn(); }); }

  /** Offered only while the engine says so, and never over the upgrade cards. The page itself follows the 'photo' event (ui/index.js). */
  _photoBtn() { const P = this.ctx.photo; if (P?.available !== true || this.ctx.game.state !== 'paused') return null; const b = this._btn('Photo mode', () => this.ctx.photo?.enter?.()); b.dataset.goes = 'photo'; /* focus comes back here */ return b; }
  /** Put the photo page on top of the pause menu, or take it away again, whoever asked for it. */
  photo(on) {
    const open = this.stack.some(([n]) => n === 'photo'); if (on === open) return; if (on) { this.stack.push(['photo']); this._show(); return; }
    this.stack = this.stack.filter(([n]) => n !== 'photo'); if (this.ctx.game.state !== 'paused') return this.close(); /* the new state opens its own page */ if (!this.stack.length) this.stack.push(['pause']); this._show('photo');
  }

  // ── screens ──
  _title() {
    const P = this.ctx.mission.progress ?? {}, last = P.last, ch = last ? this._chapter(last) : null; const run = P.run ?? {};
    const best = bestLine(this.ctx.mission.run?.best);
    const items = el('nav.list', last ? this._btn('Continue', () => this._play(() => this.ctx.game.start(last)), { sub: `${ch?.name ?? ''}, ${clock(run.time ?? 0)}`, first: true }) : null, this._btn(last || P.finished ? 'New run' : 'Start', null, { goes: 'level', first: !last }), this._btn('Night Shift', null, { goes: 'loadout', sub: ['Endless shifts, one life, an upgrade after each.', best ? el('b', best) : null], cls: 'night' }), this._btn('Company store', null, { goes: 'store', sub: storeLine(this.ctx), cls: 'shop' }), this._btn('Chapters', null, { goes: 'chapters', disabled: !(P.furthest || P.finished) }), this._btn('Settings', null, { goes: 'settings' }), this._btn('Controls', null, { goes: 'controls' }), this._btn('Credits', null, { goes: 'credits' }), this._btn('Reset game', null, { goes: 'wipe' }));
    return this._screen('title', el('div.brand', el('h1.logo', 'HARDPAN'), el('p.tag', el('i'), 'Basin line. Three trains, one yard, one town, one tower, one pit, one airship, one canal, two works.')), items, el('footer', [[['↑', '↓'], 'Choose'], [['Enter'], 'Select']].map(([k, t]) => el('span', caps(k), t)), el('button.link', { type: 'button', onclick: () => this.flow.fullscreen() }, 'Full screen')));
  }
  /** Asks first: this can not be undone. Opens the title itself, because from the title the game state does not change. */
  _wipe() { return this._screen('page', this._head('Reset game', 'This can not be undone'), el('p.warn', 'Your current run, the chapters you have reached, your best time and all your settings will be erased. The game goes back to how it was the first time you opened it.'), el('nav.list', this._btn('Keep my progress', () => this.back(), { first: true }), this._btn('Erase everything', () => { this.ctx.game.wipe(); this.open('title'); })), this._nav); }
  _level() { const s = this._screen('page', this._head('New run', 'How hard should it be?'), el('nav.list.wide', LEVELS.map(([id, name, note]) => this._btn(name, () => { this.ctx.settings.set('difficulty', id); this._play(() => this.ctx.game.start(null)); }, { sub: note, first: id === this.ctx.settings.difficulty }))), el('div.plan', schematic({ scale: true })), this._nav); return s; }
  _chapters() {
    const m = this.ctx.mission, P = m.progress, seen = new Set(), entry = (m.checkpoints ?? []).filter((c) => !seen.has(c.chapter) && seen.add(c.chapter)); const plans = [schematic({ boss: P.unlocked('boss'), scale: true }), schematic({ train: 2, boss: P.unlocked('auditor'), scale: true }), yardPlan({ boss: P.unlocked('dispatch'), scale: true }), townPlan({ boss: P.unlocked('paymaster'), scale: true }), elevation({ boss: P.unlocked('chairman'), scale: true }), pitSection({ boss: P.unlocked('numberone'), scale: true }), shipPlan({ boss: P.unlocked('underwriter'), scale: true }), cutSection({ boss: P.unlocked('receiver'), scale: true }), worksPlan({ boss: P.unlocked('trustee'), scale: true }), stationPlan({ boss: P.unlocked('charge'), scale: true })]; const pick = (c) => { const part = +(c.chapter >= PART_TWO) + +(c.chapter >= PART_THREE) + +(c.chapter >= PART_FOUR) + +(c.chapter >= PART_FIVE) + +(c.chapter >= PART_SIX) + +(c.chapter >= PART_SEVEN) + +(c.chapter >= PART_EIGHT) + +(c.chapter >= PART_NINE) + +(c.chapter >= PART_TEN); plans.forEach((s, i) => { s.style.display = i === part ? '' : 'none'; }); select(plans[part], CAR[c.chapter]); }; pick(entry[0]); const list = el(`nav.list.chapters.two${entry.length > 30 ? '.three' : ''}`, { style: `--rows:${Math.ceil(entry.length / (entry.length > 30 ? 3 : 2))}` }, entry.map((c) => { const open = P.unlocked(c.id); const b = this._btn(open ? c.name : 'Not reached yet', () => this._play(() => this.ctx.game.start(c.id)), { sub: open ? c.line : '', disabled: !open }); b.prepend(el('span.n', String(c.chapter))); b.addEventListener('focus', () => pick(c)); return b; }));
    return this._screen('page', this._head('Chapters', 'Start again from any place you have reached'), list, el('div.plan', plans), this._nav);
  }
  /** Night Shift: pick an upgrade, and the report when the run is over (shift.js). */
  _perk(pick) { return pickScreen(this, pick); }
  _report(o) { return reportScreen(this, o); }
  /** The gun a shift starts with, and the store (store.js). */
  _loadout() { return loadoutScreen(this); }
  _store() { return storeScreen(this); }
  _photo() { return photoScreen(this); }
  _pauseRun() {
    const g = this.ctx.game, run = this.ctx.mission.run ?? {}, resume = () => (g.state === 'choosing' ? this.back() : this._play(() => g.resume()));
    const s = this._screen('page.pause.shiftpause', this._head('Paused', run.round ? `Night Shift, shift ${run.round}` : 'Night Shift'), el('div.cols', el('nav.list', this._btn('Resume', resume, { first: true }), this._photoBtn(), this._btn('Settings', null, { goes: 'settings' }), this._btn('Controls', null, { goes: 'controls' }), this._btn('Abandon shift', null, { goes: 'abandon' })), heldList(this.ctx)), this._foot([['↑', '↓'], 'Choose'], [['→'], 'Upgrades'], ['Enter', 'Select'], ['Esc', 'Back'])); s._back = resume; this._scroller(s, s.querySelector('.kit .rows')); return s;
  }
  /** Asks first: a shift that is dropped can not be taken up again. */
  _abandon() { const run = this.ctx.mission.run ?? {}; return this._screen('page', this._head('Abandon shift', run.round ? `Night Shift, shift ${run.round}` : 'Night Shift'), el('p.warn', 'The run ends here, without a report and without pay. Your best shift and score so far are kept.'), el('nav.list', this._btn('Keep working', () => this.back(), { first: true }), this._btn('Abandon shift', () => this.ctx.game.toMenu())), this._nav); }
  /** Let a list be read by keyboard and gamepad when it is longer than the page: right steps onto it, up and down scroll, left steps back. */
  _scroller(s, list) {
    let from = null; const over = () => !!list && list.scrollHeight > list.clientHeight + 1, on = () => !!list && document.activeElement === list; list?.setAttribute('tabindex', '-1'); s._enter = () => toggle(s, 'long', over());
    s._side = (d) => { if (d > 0 && !on() && over()) { from = document.activeElement; list.focus({ preventScroll: true }); this.sound('ui_hover'); return true; } if (d < 0 && on()) { (from ?? this.items()[0])?.focus({ preventScroll: true }); return true; } return on(); };
    s._move = (d) => { if (!on()) return false; list.scrollTop += d * Math.max(40, (list.firstElementChild?.offsetHeight ?? 60) * 1.1); return true; }; s._key = () => on(); /* nothing to press there */
  }
  /** The train that is on stage, or the yard, the town, the tower, the pit, the airship, the Cut, the ice works or the electric works, with the player on it. */
  _plan() {
    const { ctx } = this, p = ctx.player, train = ctx.convoy.train; if (train === 10) { const s = stationPlan({ boss: !!(ctx.charge?.active || ctx.charge?.dead), scale: true }); trackStation(s, ctx); s.live = () => trackStation(s, ctx); return s; } if (train === 9) { const s = worksPlan({ boss: !!(ctx.trustee?.active || ctx.trustee?.dead), scale: true }); trackWorks(s, ctx); s.live = () => trackWorks(s, ctx); return s; } if (train === 8) { const s = cutSection({ boss: !!(ctx.receiver?.active || ctx.receiver?.dead), scale: true }); trackCut(s, ctx); s.live = () => trackCut(s, ctx); return s; } if (train === 7) { const s = shipPlan({ boss: !!ctx.underwriter?.active, scale: true }); trackShip(s, ctx); s.live = () => trackShip(s, ctx); return s; } if (train === 6) { const s = pitSection({ boss: !!ctx.numberone?.active, scale: true }); trackPit(s, ctx); s.live = () => trackPit(s, ctx); return s; } if (train === 5) { const s = elevation({ boss: !!ctx.chairman?.active, scale: true }); trackTower(s, ctx); s.live = () => trackTower(s, ctx); return s; } if (train === 4) { const s = townPlan({ boss: !!ctx.paymaster?.active, scale: true }); trackTown(s, ctx); s.live = () => trackTown(s, ctx); return s; } if (train === 3) { const s = yardPlan({ points: ctx.convoyArt.points, boss: !!ctx.dispatch?.active, scale: true }); markYard(s, p.body.pos, p.yaw); return s; }
    const two = train === 2, s = schematic({ train: two ? 2 : 1, boss: two ? !!ctx.auditor?.active : !!ctx.boss.active, scale: true }); mark(s, Math.max(two ? -132 : -178, Math.min(104, p.body.pos.z))); return s;
  }
  _pause() {
    if (this.ctx.game.mode === 'run' || this.ctx.game.state === 'choosing') return this._pauseRun(); const m = this.ctx.mission, plan = this._plan(); const resume = () => this._play(() => this.ctx.game.resume());
    const s = this._screen('page.pause', this._head('Paused', m.objective || null), el('nav.list', this._btn('Resume', resume, { first: true }), this._btn('Restart from checkpoint', () => this._play(() => this.ctx.game.respawn())), this._photoBtn(), this._btn('Settings', null, { goes: 'settings' }), this._btn('Controls', null, { goes: 'controls' }), this._btn('Quit to title', () => this.ctx.game.toMenu()), this._btn('Reset game', null, { goes: 'wipe' })), el('div.plan', plan), this._nav); s._back = resume; if (plan.live) s._tick = plan.live; return s;
  }
  _settings() {
    const note = el('p.note'), S = this.ctx.settings, one = (d) => row(this, d, { get: () => S[d.k], set: (v) => S.set(d.k, v), focus: () => { note.textContent = d.note ?? ''; } });
    const rows = []; const groups = el('div.groups', SETTINGS.map(([name, list]) => el('div.group', el('h2', name), list.map((d) => { const r = one(d); rows.push(r); return r; })))); const reset = this._btn('Reset to defaults', () => { S.reset(); for (const r of rows) r._paint(); }, { cls: 'small' });
    return this._screen('page.settings', this._head('Settings'), groups, el('div.under', reset, note), this._foot([['↑', '↓'], 'Choose'], [['←', '→'], 'Change'], ['Esc', 'Back']));
  }
  _controls() { return this._screen('page.controls', this._head('Controls'), keyboard(), gamepad(), this._foot(['Esc', 'Back'])); }
  _creditList() { return el('dl.credits', CREDITS.map(([t, l]) => [el('dt', t), el('dd', l.map((x) => el('span', x)))])); }
  _credits() { return this._screen('page', this._head('Credits'), this._creditList(), this._foot(['Esc', 'Back'])); }
  _dead({ info, n } = {}) {
    const m = this.ctx.mission, P = this.ctx.player.lastSafe?.platform ?? this.ctx.player.body.platform, again = () => { if (performance.now() - t0 < 350) return; this.sound('ui_click'); this._play(() => this.ctx.game.respawn()); }; const t0 = performance.now(), cause = causeOf(info, this.ctx.convoy.train);
    const s = this._screen('dead', el('div.report', el('span.tag', `Incident report ${String(n ?? 1).padStart(3, '0')}`), el('h1', cause), el('dl.facts', el('dt', 'Where'), el('dd', P?.def?.skiff ? 'On the skiff' : P?.def?.barge ? 'On a barge' : P?.def?.bucket ? 'On the ropeway' : P?.def?.lift ? (this.ctx.convoy.train === 6 ? 'In the cage' : 'In a hoistway') : P?.def?.name ?? ({ 3: 'The yard', 4: 'The town', 5: 'Head Office', 6: 'Number One Pit', 7: 'The airship', 8: 'The Cut', 9: 'The ice works', 10: 'The electric works' }[this.ctx.convoy.train] ?? 'Between cars')), el('dt', 'When'), el('dd', clock(m.stats?.time ?? 0)), el('dt', 'Lost time'), el('dd', { 3: 'None. The yard is running to time.', 4: 'None. It has been added to your account.', 5: 'None. It has been entered in the minutes.', 6: 'None. The shift has not ended.', 7: 'None. It has been added to the claim.', 8: 'None. It has been entered in the inventory.', 9: 'None. It is being held for you.', 10: 'None. It has been charged.' }[this.ctx.convoy.train] ?? 'None. The train did not stop.')), el('nav.list.row', this._btn('Get up', again, { first: true }), this._btn('Quit to title', () => this.ctx.game.toMenu(), { cls: 'small' }))), this._foot(['Space', 'Get up'])); s._key = () => { if (document.activeElement?.classList.contains('small')) return false; again(); return true; }; s._click = again; return s;
  }
  _victory(st) {
    const acc = st.shots ? Math.round((st.hits / st.shots) * 100) : 0, best = this.ctx.mission.progress?.best, /* out of the air, and out of the water */ lark = (st.caught ?? 0) + (st.fished ?? 0); const cell = (t, v, extra) => el('div.cell', el('span.tag', t), el('b', v), extra ? el('span.s', extra) : null);
    return this._screen('page.victory', this._head(st.breakers !== undefined ? 'Satisfied' : st.plates !== undefined ? 'Discharged' : st.paddles !== undefined ? 'Wound up' : st.vents === undefined ? 'End of the shift' : 'Claim settled', 'Shift report'), el('div.stats', cell('Time', clock(st.time), best && best.time < st.time - 1 ? `Best ${clock(best.time)}` : 'Your best so far'), cell('Machines scrapped', String(st.kills)), cell('Shots on target', `${acc}%`, `${st.hits} of ${st.shots}`), cell('Precision kills', String(st.headshots)), cell('Incidents', String(st.deaths), st.deaths ? null : 'Not a scratch on the record'), st.roofs > 0 ? cell('Roofs brought down', String(st.roofs), st.buried > 0 ? `${st.buried} ${st.buried === 1 ? 'machine' : 'machines'} under them` : 'Nobody under them') : null, st.fed > 0 ? cell('Sent to the breaker', String(st.fed), 'On their own belt') : null, st.vents > 0 ? cell('Cells vented', String(st.vents), st.overboard > 0 ? `${st.overboard} ${st.overboard === 1 ? 'machine' : 'machines'} over the side` : 'Nobody in the way') : null, st.paddles > 0 ? cell('Paddles opened', String(st.paddles), st.washed > 0 ? `${st.washed} ${st.washed === 1 ? 'machine' : 'machines'} washed away` : 'Nobody in the way') : null, st.plates > 0 ? cell('Plates shot', String(st.plates), st.held > 0 ? `${st.held} ${st.held === 1 ? 'machine' : 'machines'} held in the ice` : 'Nobody held') : null, st.dropped > 0 ? cell('Through the ice', String(st.dropped), 'Salt under their feet') : null, st.slid >= 1 ? cell('Distance slid', `${Math.round(st.slid)} m`, 'Mostly sitting down') : null, st.breakers > 0 ? cell('Plates thrown', String(st.breakers), st.shocked > 0 ? `${st.shocked} ${st.shocked === 1 ? 'machine' : 'machines'} in the circuit` : 'Nobody in the circuit') : null, st.pillars > 0 ? cell('Left standing', String(st.pillars), st.pillars === 1 ? 'A pillar of salt' : 'Pillars of salt') : null, st.ran > 0 ? cell('Longest run', `${st.ran} ${st.ran === 1 ? 'pan' : 'pans'}`, 'On one shot') : null, lark > 0 ? cell('Caught by Lark', String(lark), st.fished > 0 ? `${st.fished === lark ? 'All' : st.fished} with the boathook` : lark === 1 ? 'Once. She will mention it' : 'She keeps count') : null, cell('Difficulty', LEVELS.find((l) => l[0] === this.ctx.settings.difficulty)?.[1] ?? '')), this._creditList(), el('nav.list.row', this._btn('Back to title', () => this.ctx.game.toMenu(), { first: true })));
  }
  /** Shown when the browser would not give the pointer back yet. */
  _relock(fn) { const s = this._screen('relock', el('button.btn.big', { type: 'button', 'data-nav': '', onclick: () => this._play(fn) }, el('span.l', 'Click to carry on'), el('span.s', 'The browser is holding on to your mouse'))); return s; }
}
