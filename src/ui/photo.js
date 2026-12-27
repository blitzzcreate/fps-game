// The photo page: a small panel in the corner, one line of keys, and nothing else over the picture. The camera, the controls and the file belong to ctx.photo;
// flying (W A S D, Space, C, Shift, sticks, triggers) is read there too, so those keys are only kept away from the menu here. M is the Menus instance.
import { caps, el, replay, toggle } from './dom.js'; import { row } from './rows.js';

/** Seconds that a message stays, and how long a mouse at rest is shown while the interface is hidden. */
const STAY = 2;
const FLY = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyC', 'Space', 'ShiftLeft', 'ShiftRight']);
/** A value as text, with as many decimals as its step has. */
export const amount = (v, step, unit = '') => `${(+v).toFixed(Math.min(3, (String(step).split('.')[1] ?? '').length))}${unit && !/^[°%]/.test(unit) ? ' ' : ''}${unit}`;
/** The engine's description of a control, in the words of rows.js. */
const describe = (c) => (c.kind === 'range' ? { type: 'range', label: c.label, min: c.min, max: c.max, step: c.step || 0.01, show: (v) => amount(v, c.step || 0.01, c.unit) } : c.kind === 'choice' ? { type: 'choice', label: c.label, options: c.options.map((o) => [o.value, o.label]) } : c.kind === 'toggle' ? { type: 'switch', label: c.label } : null);

export function photoScreen(M) {
  const { ctx } = M, P = () => ctx.photo, root = M.el.parentNode; let rows = new Map(), dials, bare = false, busy = false, gone = false, note = 0, tip = 0, still = 0, last = null, turned = 0;
  const value = (c) => P()?.get?.(c.id) ?? c.value;
  // One control can move another, so every row reads its value again after a change.
  const put = (id, v) => { P()?.set?.(id, v); for (const r of rows.values()) r._paint?.(); };
  const build = () => { const l = (P()?.controls ?? []).map((c) => [c, describe(c)]).filter(([, d]) => d); rows = new Map(l.map(([c, d]) => { const n = row(M, d, { get: () => value(c), set: (v) => put(c.id, v) }); n.dataset.id = c.id; return [c.id, n]; })); return [...rows.values()]; };

  const act = (label, fn, k, pad, first) => { const b = M._btn(label, fn, { first, cls: 'small' }); b.append(caps([k], [pad])); b.dataset.row = ''; return b; };
  const shoot = async () => {
    if (busy) return; busy = true; let name = null; try { name = await P()?.save?.(); } catch (e) { console.warn('[photo]', e); } busy = false; if (gone) return;
    /* only now: the picture is already taken */ if (name) { M.sound('dry_fire'); replay(flash, 'go'); } said.lastChild.textContent = name ? `Saved ${name}` : 'Could not save the photo'; toggle(said, 'off', false); note = STAY;
  };
  const reset = () => { const at = document.activeElement?.dataset?.id; P()?.resetView?.(); dials.replaceChildren(...build()); if (at) rows.get(at)?.focus({ preventScroll: true }); };
  const hide = (on) => { if (on === bare) return; bare = on; if (on) last = document.activeElement; toggle(s, 'bare', on); toggle(back, 'off', !on); tip = on ? STAY : 0; still = 0; toggle(s, 'still', false); if (!on) { M._quiet = true; (last?.isConnected && s.contains(last) ? last : take).focus({ preventScroll: true }); M._quiet = false; } };
  const leave = () => { P()?.exit?.(); M.photo(false); };

  const take = act('Take photo', shoot, 'F', 'A', true); dials = el('div.dials', build());
  const fold = el('button.fold', { type: 'button', 'data-nav': '', onclick: () => { M.folded = !M.folded; M.sound('ui_click'); tuck(); }, onfocus: () => !M._quiet && M.sound('ui_hover'), onmouseenter: () => fold.focus({ preventScroll: true }) }, el('b', 'Photo mode'), el('span.tag'));
  const acts = el('div.acts', take, act('Reset view', reset, 'R', 'X'), act('Hide interface', () => hide(true), 'H', 'Y'), act('Back', leave, 'Esc', 'B'));
  /** Folded, the controls leave the page, so that up and down do not stop at them. */
  const tuck = () => { if (M.folded) dials.remove(); else fold.after(dials); fold.lastChild.textContent = M.folded ? 'Unfold' : 'Fold'; fold.setAttribute('aria-expanded', !M.folded); };
  const panel = el('aside.lens', fold, dials, acts); tuck();
  // A button that the mouse only passed over must not be the one that Enter presses later.
  panel.addEventListener('mouseleave', () => { if (!bare && panel.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON') { M._quiet = true; take.focus({ preventScroll: true }); M._quiet = false; } });

  // Looking: hold the left button on the picture and drag. Captured, so that it also ends when the button comes up outside the window.
  const view = el('div.view'); let from = null; const end = () => { from = null; toggle(s, 'held', false); };
  view.addEventListener('mousedown', (e) => e.preventDefault()); /* keeps the focus where it is */
  view.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; try { view.setPointerCapture(e.pointerId); } catch { /* already up again */ } from = { id: e.pointerId, x: e.clientX, y: e.clientY }; toggle(s, 'held', true); });
  view.addEventListener('pointermove', (e) => { still = 0; toggle(s, 'still', false); if (!from || e.pointerId !== from.id) return; if (!(e.buttons & 1)) return end(); /* let go while the window was not looking */ const dx = e.clientX - from.x, dy = e.clientY - from.y; from.x = e.clientX; from.y = e.clientY; if (dx || dy) P()?.look?.(dx, dy); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(n, (e) => { if (e.type !== 'pointerup' || e.button === 0) end(); });
  /** Three degrees for one notch of a wheel. A touchpad sends many small steps, which add up. */
  view.addEventListener('wheel', (e) => {
    e.preventDefault(); const c = P()?.controls?.find((x) => x.id === 'fov' && x.kind === 'range'); if (!c) return; turned += e.deltaY * [1, 33, 400][e.deltaMode]; const st = c.step || 1, n = Math.trunc((turned * 0.03) / st + Math.sign(turned) * 1e-6); if (!n) return; turned -= (n * st) / 0.03; const was = value(c), v = Math.min(c.max, Math.max(c.min, +(was + n * st).toFixed(3))); if (v !== was) put('fov', v);
  }, { passive: false });

  const line = el('div.keys', el('span', caps(['LMB'], ['Right stick']), el('i.mk-only', 'Drag to look'), el('i.pad-only', 'Look')), el('span', caps(['W', 'A', 'S', 'D']), 'Fly'), el('span', caps(['Space', 'C'], ['RT', 'LT']), 'Up, down'), el('span.mk-only', caps(['Shift']), 'Faster'), el('span.mk-only', caps(['MMB']), 'Zoom'));
  const back = el('div.unhide.off', caps(['H'], ['Y']), 'Show the interface'), said = el('div.toast.said.off', { role: 'status' }, el('span.tag', 'Photo'), el('span')), flash = el('div.shutter');
  const s = M._screen('photo', view, panel, line, back, said, flash); s.addEventListener('contextmenu', (e) => e.preventDefault());
  s.addEventListener('keyup', (e) => { if (e.code === 'Space') e.preventDefault(); }); /* Firefox presses a focused button here */

  const pressed = () => { const a = document.activeElement; return !bare && a !== take && a?.tagName === 'BUTTON' && panel.contains(a) ? a : null; }, main = () => { const b = pressed(); if (b) b.click(); else shoot(); };
  s._fly = true; s._exit = () => { if (bare) hide(false); else { M.sound('ui_back'); leave(); } };
  s._code = (e) => {
    const k = e.code; if (FLY.has(k)) return true; if (/^Arrow/.test(k)) return bare; const fn = { KeyF: shoot, Enter: main, NumpadEnter: main, KeyH: () => { M.sound('ui_click'); hide(!bare); }, KeyR: () => { M.sound('ui_click'); reset(); }, KeyP: () => s._exit() }[k]; if (!fn) return false; if (!e.repeat) fn(); return true;
  };
  s._key = () => { main(); return true; }; s._pad = (b) => { M.sound('ui_click'); if (b === 'y') hide(!bare); else reset(); }; s._move = s._side = () => bare;
  s._tick = (dt) => { if (note > 0 && (note -= dt) <= 0) toggle(said, 'off', true); if (tip > 0 && (tip -= dt) <= 0) toggle(back, 'off', true); if (bare && !from && (still += dt) > STAY) toggle(s, 'still', true); };
  s._leave = () => { gone = true; toggle(root, 'photo', false); }; toggle(root, 'photo', true); return s;
}
