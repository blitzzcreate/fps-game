// Night Shift pages for menus.js: picking an upgrade, the report at the end of a run, and what the pause menu shows of it. M is the Menus instance.
import { caps, clock, el } from './dom.js'; import { TIERS, bestLine, chip, held, icon, isGun, points, tierOf } from './run.js'; import { causeOf } from './credits.js'; import { carried, fitted, gunIcon, mastery, pips, shortName } from './guns.js'; import { affordable } from './store.js';

/** Presses this soon after the cards appear are left over from the fight. Seconds of drawn time, so a slow frame does not use it up. */
export const GUARD = 0.4;
/** How long the chosen card is shown before play goes on. */
export const CONFIRM = 0.55;

/** pick: {offers, done(id), chosen, seen}. The same object comes back when the pause menu was opened on top. */
export function pickScreen(M, pick) {
  const { ctx } = M; let age = 0, left = 0, armed = null; const ready = () => age >= GUARD && !pick.chosen;
  const take = (i) => { const def = pick.offers[i]; if (!def || !ready()) return; pick.chosen = def.id; left = CONFIRM; cards.forEach((c, k) => c.classList.add(k === i ? 'taken' : 'passed')); s.classList.add('decided'); M.sound('perk_pick'); };
  const cards = pick.offers.map((def, i) => {
    const n = ctx.perks?.stacks?.(def.id) ?? 0, max = Number.isFinite(def.max) ? def.max : 0, tier = tierOf(def);
    return el(`button.pc.t-${tier}${isGun(def) ? '.req' : ''}`, {
      type: 'button', 'data-nav': '', 'data-id': def.id, style: `--i:${i}`, onfocus: () => !M._quiet && M.sound('ui_hover'), onmouseenter: (e) => !pick.chosen && e.currentTarget.focus({ preventScroll: true }), onpointerdown: () => { armed = ready() ? i : null; },
      // A mouse click counts only if it also began here in time. Keys are handled in _code: a held Space or Enter must not press the button.
      onclick: (e) => { if (!e.isTrusted) take(i); else if (e.detail > 0 && armed === i) take(i); },
    }, el('span.pt', el('span.k', caps(String(i + 1))), el('span.tier', TIERS[tier])), el('span.pic', icon(def)), el('b.nm', def.name ?? def.id), el('span.tx', def.text ?? ''),
    el('span.st', max > 1 && max <= 8 ? el('span.boxes', Array.from({ length: max }, (_, k) => el(`i${k < n ? '.on' : k === n ? '.next' : ''}`))) : null, el('span', isGun(def) ? `New gun, slot ${carried(ctx).length + 1}` : n ? `Held: ${n}${max ? ` of ${max}` : ''}` : max > 1 ? `New, up to ${max}` : 'New')));
  });
  const run = ctx.mission.run, s = M._screen(`pick${pick.seen ? '.seen' : ''}`, M._head('Take one', run?.round ? `Shift ${run.round} done` : 'Upgrade'), el('nav.cards', { 'data-n': cards.length }, cards), M._foot([['←', '→'], 'Choose'], ['Enter', 'Take it'], ['Esc', 'Pause'])); pick.seen = true; s._row = true;
  s._back = () => { if (ready()) M.push('pause'); };
  s._code = (e) => {
    const c = e.code, d = /^(?:Digit|Numpad)([1-9])$/.exec(c); if (c === 'KeyP') { if (!e.repeat) s._back(); return true; } if (d) { if (!e.repeat) take(d[1] - 1); return true; }
    if (c === 'Enter' || c === 'NumpadEnter' || c === 'Space') { if (!e.repeat) { const i = cards.indexOf(document.activeElement); if (i >= 0) take(i); else if (ready()) cards[0].focus(); } return true; } return !!pick.chosen;
  };
  s._tick = (dt) => { age += dt; if (left > 0 && (left -= dt) <= 0) pick.done(pick.chosen); }; return s;
}

/** r: the payload of run:over, or null if it never came. info: what killed the player. paid: the last scrip event, in case r does not say. */
export function reportScreen(M, { r, info, paid } = {}) {
  const { ctx } = M, run = ctx.mission.run ?? {}; r = { round: run.round ?? 0, score: run.score ?? 0, kills: run.kills ?? 0, time: run.time ?? 0, best: run.best, perks: ctx.perks?.list, ...r }; let age = 0;
  const cell = (t, v, extra, cls = '') => el(`div.cell${cls}`, el('span.tag', t), el('b', v), extra ? el('span.s', extra) : null), pay = r.scrip?.amount ?? r.scrip ?? paid?.amount, rich = affordable(ctx), total = ctx.armoury?.scrip ?? paid?.total ?? 0, gun = ctx.armoury?.start, got = held(ctx, r.perks), again = () => { if (age < GUARD) return; M.sound('ui_click'); M._play(() => ctx.game.respawn()); };
  const change = M._btn('Change gun', () => { if (age >= GUARD) M.push('loadout'); }, { cls: 'small' }); change.dataset.goes = 'loadout';
  const s = M._screen('page.over', el('header', el('span.tag', 'Shift report'), el('h1', `Shift ${r.round}`, r.record ? el('span.stamp', 'New best') : null), el('p.cause', causeOf(info ?? undefined, ctx.convoy.train))),
    el('div.stats', cell('Score', points(r.score), r.record ? 'The highest so far' : bestLine(r.best)), cell('Machines scrapped', points(r.kills)), cell('Time on shift', clock(r.time ?? 0)), Number.isFinite(pay) ? cell('Shift pay', `+${points(pay)}`, [`${points(total)} scrip in all`, rich ? el('em', `Enough for the ${shortName(ctx, rich.id)}`) : null], '.pay') : null),
    el('div.took', el('span.tag', got.length ? 'Upgrades taken' : 'No upgrades taken'), el('div.chips', got.map((p) => el(`span.tk.t-${tierOf(p.def)}`, chip(p), p.def.name)))),
    el('nav.list.row', { 'data-row': '' }, M._btn('Another shift', again, { first: true, sub: gun ? `With the ${shortName(ctx, gun)}` : null }), change, M._btn('Title', () => { if (age >= GUARD) ctx.game.toMenu(); }, { cls: 'small' })), M._foot(['Space', 'Another shift']));
  s._row = true; s._tick = (dt) => { age += dt; }; s._key = () => { if (document.activeElement?.classList.contains('small')) return false; again(); return true; }; return s;
}

/** The guns in hand with what mastery has fitted to them. */
const gunList = (ctx) => { const l = carried(ctx); return l.length ? [el('h2', l.length > 1 ? 'Guns carried' : 'Gun carried'), el('div.arms', l.map((id) => { const m = mastery(ctx, id), f = fitted(ctx, id); return el('div.arm', { 'data-gun': id }, gunIcon(id), el('div', el('b', shortName(ctx, id)), pips(m.level), el('span', f.length ? f.map((r) => r.name).join(', ') : 'Nothing fitted yet'))); }))] : null; };
/** Everything held, with what it does, for the pause menu. */
export const heldList = (ctx) => { const l = held(ctx); return el('div.kit', gunList(ctx), el('h2', l.length ? 'Upgrades held' : 'No upgrades yet'), l.length ? el('div.rows', l.map((p) => el(`div.kr.t-${tierOf(p.def)}`, chip(p), el('div', el('b', p.def.name), el('span', p.def.text))))) : el('p', 'Clear the car to pick your first.')); };
