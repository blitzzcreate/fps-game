// Tiny DOM helpers. el('div.row.big', {onclick}, 'text', child) and svg('path', {d}).
const NS = 'http://www.w3.org/2000/svg';
function build(node, props, kids) {
  for (const k in props ?? {}) { const v = props[k]; if (v === undefined || v === null || v === false) continue; if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v); else if (k === 'text') node.textContent = v; else if (k in node && typeof v !== 'string' && node.namespaceURI !== NS) node[k] = v; else node.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) node.append(c); return node;
}
export function el(sel, props, ...kids) { if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; } const [tag, ...cls] = sel.split('.'); const n = document.createElement(tag || 'div'); if (cls.length) n.className = cls.join(' '); return build(n, props, kids); }
export function svg(tag, props, ...kids) { if (props && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; } const [t, ...cls] = tag.split('.'); const n = document.createElementNS(NS, t); if (cls.length) n.setAttribute('class', cls.join(' ')); return build(n, props, kids); }
/** Text that is only written when it changes. */
export const setText = (n, t) => { if (n._t !== t) { n._t = t; n.textContent = t; } };
export const toggle = (n, c, on) => { const k = `_c_${c}`; if (n[k] !== !!on) { n[k] = !!on; n.classList.toggle(c, !!on); } };
/** Style property that is only written when it changes. */
export const setStyle = (n, p, v) => { const k = `_s_${p}`; if (n[k] !== v) { n[k] = v; n.style[p] = v; } };
/** Restart a CSS animation class. */
export const replay = (n, c) => { n.classList.remove(c); void n.offsetWidth; n.classList.add(c); };
/** A key cap, or a mouse with one button lit for LMB / RMB. */
export function key(k) { if (k === 'LMB' || k === 'RMB' || k === 'MMB') return svg('svg.mouse', { viewBox: '0 0 18 26', 'aria-label': { LMB: 'Left mouse button', RMB: 'Right mouse button', MMB: 'Mouse wheel' }[k] }, svg('rect', { x: 1, y: 1, width: 16, height: 24, rx: 8, class: 'body' }), k === 'MMB' ? svg('rect', { x: 7.4, y: 5, width: 3.2, height: 7, rx: 1.6, class: 'hot' }) : svg('path', { d: k === 'LMB' ? 'M1 11V9a8 8 0 0 1 7.2-7.96V11Z' : 'M17 11V9A8 8 0 0 0 9.8 1.04V11Z', class: 'hot' }), svg('path', { d: 'M1 11h16M9 1v10', class: 'line' })); return el(k.length > 2 ? 'kbd.wide' : 'kbd', k); }
/** What a key is called on a standard gamepad (bindings in core/input.js). */
const PAD = { Space: 'A', C: 'B', R: 'X', F: 'Y', G: 'LB', Q: 'RB', RMB: 'LT', LMB: 'RT', Shift: 'L3', V: 'R3', E: 'D-pad ↑', 1: 'D-pad ←', 2: 'D-pad ↓', T: 'D-pad ↓', 3: 'D-pad →', Enter: 'A', Esc: 'B' };
/** Key names for a hint or legend, for whichever device is in use. */
export function names(keys, pad) { if (!pad) return keys; const s = keys.join(''); if (s === 'WASD' || s === 'AD') return ['Left stick']; if (s === '123') return ['D-pad']; if (/^[←→↑↓]+$/.test(s)) return ['Stick']; return keys.map((k) => PAD[k] ?? k); }
/** Key caps that follow the device in use. ui/index.js calls relabel() when the player changes from one to the other. */
let onPad = false; const fill = (n) => n.replaceChildren(...(onPad && n._pad ? n._pad : names(n._keys, onPad)).map(key));
/** pad: the gamepad's names, where a page does not use the bindings of the game. */
export function caps(keys, pad) { const n = el('span.caps'); n._keys = [].concat(keys); n._pad = pad; fill(n); return n; }
export function relabel(root, pad) { onPad = pad; root.classList.toggle('pad', pad); for (const n of root.querySelectorAll('.caps')) fill(n); }
/** Hovering takes the focus, but only a mouse that has moved: one that lies still where a button turns up must not steal the choice from the keyboard (the browser reports an "enter" there too). */
const still = { x: NaN, y: NaN, n: null }; globalThis.window?.addEventListener?.('mousemove', (e) => { const n = still.n; if (e.screenX === still.x && e.screenY === still.y) return; still.x = e.screenX; still.y = e.screenY; still.n = null; if (n?.isConnected && n.contains(e.target)) n.focus({ preventScroll: true }); }, true);
export const hover = (e, n = e.currentTarget) => { const moved = e.screenX !== still.x || e.screenY !== still.y; still.n = moved ? null : n; if (moved) n.focus({ preventScroll: true }); };
export const clock = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = (v) => String(v).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${m}:${p(s % 60)}`; };
