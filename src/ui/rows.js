// One adjustable line: a slider, a switch or a row of choices. Used by the settings and by photo mode. M is the Menus instance.
import { el } from './dom.js';

/**
 * d: {label, type: 'range' | 'switch' | 'choice', min, max, step, show(v), options: [[value, label]]}; io: {get(), set(v), focus()}.
 * Left and right (and the gamepad) go through _adjust, _paint() reads the value again.
 */
export function row(M, d, { get, set: put, focus }) {
  const val = el('span.val'), n = el('div.set', { tabindex: 0, 'data-nav': '', role: d.type === 'switch' ? 'switch' : d.type === 'range' ? 'slider' : 'listbox', 'aria-label': d.label }, el('span.l', d.label)); const paint = () => { const v = get(); if (d.type === 'range') { fill.style.width = `${((v - d.min) / (d.max - d.min)) * 100}%`; val.textContent = d.show(v); n.setAttribute('aria-valuenow', v); } else if (d.type === 'switch') { n.setAttribute('aria-checked', v); sw.classList.toggle('on', v); val.textContent = v ? 'On' : 'Off'; } else { [...opts.children].forEach((o, i) => o.classList.toggle('on', d.options[i][0] === v)); } };
  let fill, sw, opts; const set = (v) => { put(v); paint(); }, snap = (v) => +Math.min(d.max, Math.max(d.min, d.min + Math.round((v - d.min) / d.step) * d.step)).toFixed(3);
  if (d.type === 'range') {
    fill = el('i'); const track = el('div.track', fill); n.append(track, val); const at = (e) => { const r = track.getBoundingClientRect(), t = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); set(snap(d.min + t * (d.max - d.min))); };
    track.addEventListener('pointerdown', (e) => { n.focus(); track.setPointerCapture(e.pointerId); at(e); }); track.addEventListener('pointermove', (e) => { if (track.hasPointerCapture(e.pointerId)) at(e); }); track.addEventListener('pointerup', () => M.sound('ui_click')); n._adjust = (k) => { set(snap(get() + k * d.step)); M.sound('ui_hover'); };
  } else if (d.type === 'switch') { sw = el('div.sw', el('i')); n.append(sw, val); n._adjust = (k) => { set(k > 0); M.sound('ui_click'); }; n.addEventListener('click', () => { set(!get()); M.sound('ui_click'); }); }
  else { opts = el('div.opts', d.options.map(([v, t]) => el('span', { 'data-v': String(v), onclick: (e) => { e.stopPropagation(); n.focus(); set(v); M.sound('ui_click'); } }, t))); n.append(opts); n._adjust = (k) => { const i = d.options.findIndex((o) => o[0] === get()); set(d.options[(i + k + d.options.length) % d.options.length][0]); M.sound('ui_click'); }; n.addEventListener('click', () => n._adjust(1)); }
  n.addEventListener('focus', () => { focus?.(); if (!M._quiet) M.sound('ui_hover'); }); n.addEventListener('mouseenter', () => n.focus({ preventScroll: true })); n._paint = paint; paint(); return n;
}
