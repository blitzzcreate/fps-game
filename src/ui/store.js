// Two pages for menus.js: the company store on the title screen, and the choice of the gun a Night Shift starts with. M is the Menus instance.
import { damp } from '../core/math.js';
import { caps, el, replay, setStyle, setText, toggle } from './dom.js'; import { TOP, fitted, forSale, gunIcon, gunName, gunText, mastery, ownedGuns, owns, pips, shortName } from './guns.js'; import { points } from './run.js';

const scrip = (ctx) => Math.max(0, Math.floor(+ctx.armoury?.scrip || 0));
const painted = (ctx, id) => !!ctx.armoury?.skin?.(id);
/** The dearest gun not owned yet that the player can pay for now, or null. */
export const affordable = (ctx) => forSale(ctx).filter((c) => !owns(ctx, c.id) && c.price <= scrip(ctx)).sort((a, b) => b.price - a.price)[0] ?? null;
/** One line under "Company store" on the title. */
export function storeLine(ctx) { const c = affordable(ctx), n = scrip(ctx); return [`${points(n)} scrip`, c ? el('b', `Enough for the ${shortName(ctx, c.id)}`) : null]; }

/**
 * A list of guns on the left, the sheet for the selected one on the right. Up and down go through the list, right or Enter steps onto the sheet
 * (buy, or the paint switch), left steps back. So buying always takes two presses, and a mouse only buys on the button itself.
 */
export function storeScreen(M) {
  const { ctx } = M, A = ctx.armoury ?? {}, sale = forSale(ctx), said = (M.said ??= new Set()), rows = new Map(); let sel = null, action = null, shown = scrip(ctx);
  const say = (id) => { if (said.has(id)) return; said.add(id); ctx.mission?.say?.(id, { priority: 'banter', delay: 0.25 }); };
  const money = el('b', points(shown)), purse = el('div.purse', el('span.tag', 'Your scrip'), money), sheet = el('aside.sheet');
  const end = (id) => { const c = sale.find((x) => x.id === id); return owns(ctx, id) ? pips(mastery(ctx, id).level) : el(`span.cost${c.price > scrip(ctx) ? '.poor' : ''}`, points(c.price)); };
  const fill = (id) => { const n = rows.get(id); n.classList.toggle('mine', owns(ctx, id)); n.classList.toggle('painted', painted(ctx, id)); n.lastChild.replaceChildren(end(id)); };
  const row = (id) => {
    const n = el('button.sr', { type: 'button', 'data-nav': '', 'data-gun': id, onfocus: () => { if (!M._quiet && sel !== id) M.sound('ui_hover'); show(id); }, /* a mouse click selects; a key or the gamepad's A goes on to the sheet */ onclick: (e) => { n.focus({ preventScroll: true }); if (!(e.detail > 0)) step(); } }, el('span.ic', gunIcon(id)), el('span.wh', el('b', gunName(ctx, id)), /* one line of it; the form has the rest */ el('span', gunText(ctx, id).replace(/^(.{24,}?[.!?])\s.*$/s, '$1'))), el('span.en'));
    n._adjust = (d) => { if (d > 0) step(); }; rows.set(id, n); return n;
  };
  const step = () => { if (action) { action.focus({ preventScroll: true }); M.sound('ui_hover'); } };

  const buy = (id) => {
    if (owns(ctx, id)) return; const c = sale.find((x) => x.id === id), poor = c.price > scrip(ctx);
    if (!A.buy?.(id)) { M.sound('store_deny'); replay(sheet, 'no'); replay(purse, 'no'); if (poor) say('lark_store_poor'); return; }
    M.sound('store_buy'); for (const k of rows.keys()) fill(k); show(id, true); rows.get(id).focus({ preventScroll: true }); replay(rows.get(id), 'got'); replay(sheet, 'got'); say(said.has('lark_store_buy_1') ? 'lark_store_buy_2' : 'lark_store_buy_1');
  };
  const paint = (id, on) => { A.setSkin?.(id, on); M.sound('ui_click'); fill(id); show(id, true); action?.focus({ preventScroll: true }); };
  const act = (cls, props, ...kids) => { const n = el(`button.act.${cls}`, { type: 'button', 'data-nav': '', onfocus: () => !M._quiet && M.sound('ui_hover'), ...props }, ...kids); n._adjust = (d) => { if (d < 0) rows.get(sel).focus({ preventScroll: true }); }; return n; };
  const show = (id, again) => {
    if (sel === id && !again) return; sel = id; for (const [k, n] of rows) n.classList.toggle('sel', k === id); const mine = owns(ctx, id), c = sale.find((x) => x.id === id), m = mastery(ctx, id), have = scrip(ctx), short = c ? c.price - have : 0; action = null; let top;
    if (!mine) {
      action = short > 0 ? act('buy.poor', { 'aria-disabled': 'true', onclick: () => buy(id) }, el('b', `${points(short)} scrip short`), el('span', `Costs ${points(c.price)}`)) : act('buy', { onclick: () => buy(id) }, el('b', `Buy for ${points(c.price)}`), el('span', `Leaves ${points(-short)} scrip`)); top = [action];
    } else {
      top = [el('div.ms-line', pips(m.level), el('b', `Mastery ${m.level}`), el('span', m.next ? `${points(m.next.xp)} of ${points(m.next.need)}` : m.level >= TOP ? 'Complete' : '')), el('div.xp', el('i', { style: `transform:scaleX(${m.f.toFixed(3)})` }))];
      if (m.level >= TOP) { const on = painted(ctx, id); action = act(`skin${on ? '.on' : ''}`, { role: 'switch', 'aria-checked': String(on), onclick: () => paint(id, !painted(ctx, id)) }, el('b', 'Paint'), el('span.sw', el('i')), el('span', on ? 'On' : 'Off')); top.push(action); }
    }
    sheet.replaceChildren(el('div.no', el('span', mine ? (c ? 'Issued from stores' : 'Service issue') : 'Requisition form 7-C'), el('span', `Item ${String([...rows.keys()].indexOf(id) + 1).padStart(2, '0')}`)), el(`div.big${painted(ctx, id) ? '.painted' : ''}`, gunIcon(id), mine && c ? el('span.stamp', 'Issued') : null), el('h2', gunName(ctx, id)), el('p', gunText(ctx, id)), el('div.do', top),
      m.rewards.length ? el('ul.fits', el('li.hd', mine ? 'Fitted by mastery' : 'Comes with mastery'), m.rewards.map((r) => el(`li${r.got ? '.got' : ''}`, el('i', String(r.level)), el('b', r.name ?? r.id), el('span', r.text ?? '')))) : null);
  };

  const mine = ownedGuns(ctx).filter((id) => !sale.some((c) => c.id === id)); const list = el('nav.stock', sale.length ? el('h3', 'From stores') : null, sale.map((c) => row(c.id)), el('h3', 'Service issue'), mine.map(row)); for (const id of rows.keys()) fill(id); show(rows.keys().next().value);
  const want = sale.find((c) => !owns(ctx, c.id) && c.price <= scrip(ctx)); if (want) rows.get(want.id).dataset.first = '';
  const s = M._screen('page.store', el('header', el('div', el('span.tag', 'Meridian line, crew stores'), el('h1', 'Company store')), purse), el('div.counter', list, sheet), M._foot([['↑', '↓'], 'Choose'], [['→'], 'To the form'], ['Enter', 'Select'], ['Esc', 'Back']));
  s._move = (d) => { const ids = [...rows.keys()], n = rows.get(ids[(ids.indexOf(sel) + d + ids.length) % ids.length]); n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'nearest' }); return true; };
  /** A held Enter must not run on from the title into a purchase. */ s._code = (e) => e.repeat && /^(Enter|NumpadEnter|Space)$/.test(e.code);
  s._enter = () => { M.sound('store_open'); if (!sale.some((c) => owns(ctx, c.id))) say('lark_store_1'); };
  s._tick = (dt) => { const v = scrip(ctx); shown = Math.abs(v - shown) < 1 ? v : damp(shown, v, 7, dt); setText(money, points(shown)); }; setText(money, points(shown)); return s;
}

/** Which gun to go in with. The last one is already chosen, so Enter, A or a click is all it takes. */
export function loadoutScreen(M) {
  const { ctx } = M, ids = ownedGuns(ctx), start = ids.includes(ctx.armoury?.start) ? ctx.armoury.start : ids[0], line = el('p.about');
  const go = (id) => { M.sound('ui_click'); M._play(() => { ctx.armoury?.setStart?.(id); ctx.game.startRun(); }); };
  const about = (id) => { const f = fitted(ctx, id); line.replaceChildren(el('span', gunText(ctx, id)), f.length ? el('span.f', `Fitted: ${f.map((r) => r.name).join(', ')}`) : null); };
  const cards = ids.map((id) => { const m = mastery(ctx, id); return el(`button.lc${painted(ctx, id) ? '.painted' : ''}`, { type: 'button', 'data-nav': '', 'data-gun': id, 'data-first': id === start ? '' : undefined, onfocus: () => { if (!M._quiet) M.sound('ui_hover'); about(id); }, onmouseenter: (e) => e.currentTarget.focus({ preventScroll: true }), /* the second half of a double click on the title is not a choice */ onclick: (e) => { if (!(e.detail > 1)) go(id); } }, gunIcon(id), el('b', gunName(ctx, id)), el('span.m', pips(m.level), `Mastery ${m.level}`), id === start && ctx.mission?.run?.best ? el('span.last', 'Last used') : null); });
  const s = M._screen('page.loadout', M._head('Pick your gun', 'Night Shift: you go in with one'), el('nav.guns', { 'data-n': cards.length, style: `--n:${cards.length > 4 ? 4 : cards.length}` }, cards), line, M._foot([['←', '→'], 'Choose'], ['Enter', 'Start the shift'], ['Esc', 'Back'])); about(start); s._row = true;
  s._move = (d) => { const i = cards.indexOf(document.activeElement); if (i < 0) return false; const cols = cards.filter((c) => c.offsetTop === cards[0].offsetTop).length; if (cards.length > cols) { const j = i + d * cols; cards[j < 0 ? i : j >= cards.length ? (Math.floor(i / cols) < Math.floor((cards.length - 1) / cols) ? cards.length - 1 : i) : j].focus({ preventScroll: true }); } return true; };
  s._side = (d) => { const i = cards.indexOf(document.activeElement); cards[(Math.max(0, i) + d + cards.length) % cards.length].focus({ preventScroll: true }); return true; };
  s._code = (e) => { if (!/^(Enter|NumpadEnter|Space)$/.test(e.code)) return false; if (e.repeat) return true; const i = cards.indexOf(document.activeElement); if (i < 0) return false; go(ids[i]); return true; }; return s;
}
