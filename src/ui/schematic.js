// Side elevation of a train as a hairline drawing, generated from the level data: 1 the Meridian, 2 the Vesper. Tail on the left, engine on the right.
import { LAYOUT } from '../world/layout.js'; import { svg } from './dom.js';
const Z0 = 104, H = 27; // rear bumper; sheet height in metres
const SKIP = new Set(['rail', 'pit', 'curb', 'saltfill', 'path', 'catwalk', 'stairs', 'ramp', 'plinth', 'bulwark', 'slag', 'track', 'press', 'ingot']);
export const sheetX = (worldZ) => Z0 - worldZ;
const r = (v) => Math.round(v * 100) / 100;

function vehicle(car, id) {
  const g = svg('g', { class: `car car-${id}`, 'data-car': id }), L = car.size[2], y = (v) => H - 1 - v, at = car.at[2], box = (z0, z1, y0, y1, cls = '', rx = 0) => svg('rect', { x: r(sheetX(at + z1)), y: r(y(y1)), width: r(z1 - z0), height: r(y1 - y0), rx, class: cls });
  const n = L > 20 ? Math.round(L / 15) : 2, w = (L - 3) / n; for (let i = 0; i < n; i++) { const c = -L / 2 + 1.5 + w * (i + 0.5); g.append(box(c - w * 0.42, c + w * 0.42, 0, 2.5, 'track', 1.2)); for (let k = -2; k <= 2; k++) g.append(svg('circle', { cx: r(sheetX(at + c + (k * w * 0.72) / 5)), cy: r(y(1.2)), r: 0.62, class: 'wheel' })); }
  const deck = car.size[1]; g.append(box(-L / 2, L / 2, 2.6, deck, 'hull')); for (let k = 1; k < L / 4; k++) g.append(svg('path', { d: `M${r(sheetX(at + L / 2 - k * 4))} ${y(3)}V${y(deck - 0.6)}`, class: 'rib' }));
  const seen = new Set(); for (const c of car.colliders) { if (SKIP.has(c.kind) || c.kind === 'deck' || c.kind === 'hull') continue; const [, cy, cz] = c.c, d = c.type === 'cyl' ? c.r * 2 : c.s[2], h = c.type === 'cyl' ? c.h : c.s[1]; if (cy - h / 2 < deck - 0.3 || h < 0.6) continue; const k = `${r(cz)}|${r(cy)}|${r(h)}`; if (seen.has(k)) continue; seen.add(k); g.append(box(cz - d / 2, cz + d / 2, cy - h / 2, cy + h / 2, c.kind, c.type === 'cyl' && c.kind === 'tank' ? 0.8 : 0)); }
  g.append(svg('path', { d: `M${r(sheetX(at + L / 2))} ${y(deck)}H${r(sheetX(at - L / 2))}`, class: 'deck' })); return g;
}
/** Outline of the excavator, drawn from memory: nobody has a plan of it. */
const machine = () => svg('g', { class: 'car car-boss', 'data-car': 'boss' }, svg('path', { d: 'M176 25.6h30v-3h-30zM181 22.6v-9h18v9M184 13.6l4-10 5 0 3 10M190 3.6L170 .8M192 3.6L214 9M199 17l17 2.5' }), svg('circle', { cx: 167, cy: 8, r: 6.4 }), svg('circle', { cx: 167, cy: 8, r: 4.4 }));

/** The Auditor's crane, standing on its rails over the cast house. */
const crane = () => { const x = sheetX(-41), y = H - 1 - 7; return svg('g', { class: 'car car-auditor', 'data-car': 'auditor' }, svg('path', { d: `M${x - 5} ${y}v-1.5h3v1.500M${x + 2} ${y}v-1.5h3v1.500M${x - 3.6} ${y - 1.5}L${x - 2.6} ${y - 6}M${x + 3.6} ${y - 1.5}L${x + 2.6} ${y - 6}M${x - 4.4} ${y - 6}h8.800v-2.200h-8.800zM${x - 1.8} ${y - 8.2}v-2h3.600v2M${x - 1.6} ${y - 6}v2.200h3.200v-2.200` })); };

/** opts: {train: 1 or 2, boss: draw the machine that guards it, scale: show the metre scale} */
export function schematic({ train = 1, boss = false, scale = false } = {}) {
  const cars = train === 2 ? LAYOUT.cars2 : LAYOUT.cars;
  const s = svg('svg.schem', { viewBox: `-4 -2 290 ${H + (scale ? 8 : 3)}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' });
  s.append(svg('path', { d: `M-4 ${H - 1}H286`, class: 'salt' })); for (const c of [...cars].reverse()) s.append(vehicle(c, c.id)); for (let i = 1; i < cars.length; i++) { const c = cars[i], x = sheetX(c.at[2] + c.size[2] / 2); s.append(svg('path', { d: `M${r(x - 3.5)} ${H - 1 - 4.4}H${r(x)}`, class: 'coupling' })); }
  if (boss) s.append(train === 2 ? crane() : machine()); if (scale) { const g = svg('g.scale'); for (let m = 0; m <= 280; m += 20) g.append(svg('path', { d: `M${m} ${H + 1.4}v${m % 100 ? 1 : 1.8}` })); g.append(svg('path', { d: `M0 ${H + 1.4}H280` })); for (const m of [0, 100, 200]) g.append(svg('text', { x: m, y: H + 5.6, text: `${m} m` })); s.append(g); }
  const you = svg('g', { class: 'you', style: 'display:none' }, svg('path', { d: 'M0 0l-1.8-3.4h3.6z' }), svg('path', { d: 'M0 0V7', class: 'stem' })); s.append(you); s.you = you; return s;
}
/** Move the "you are here" pointer. worldZ null hides it. */
export function mark(s, worldZ, deckY = 7) { if (worldZ === null) { s.you.style.display = 'none'; return; } s.you.style.display = ''; s.you.setAttribute('transform', `translate(${r(sheetX(worldZ))} ${r(H - 1 - deckY - 9)})`); }
/** Highlight one car (or 'boss', or null). */
export function select(s, id) { for (const g of s.querySelectorAll('.car')) g.classList.toggle('on', g.dataset.car === id); }
