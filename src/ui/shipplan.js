// The Underwriter from the side, drawn from the level data: a ship is drawn as a general arrangement. The hull with its frames, the four sections with their walks, the gas cells (full: round, slack: hanging or in a heap), the skiff.
// Same sheet as the section of the pit: ahead (-Z) is to the right, so one looks at her right side, and what is on the left flank is dashed.
import { Vector3 } from 'three'; import { LAYOUT, SHIP, SKIFF, hullAt } from '../world/layout.js'; import { svg } from './dom.js';
const r = (v) => Math.round(v * 100) / 100, _p = new Vector3(), cars = LAYOUT.cars7;
/** Tail and nose are cloth and nothing else, and so is the air under her: drawn shorter than they are. */
const TAIL = 112, NOSE = -172, LOW = 397, ENDS = 0.36, UNDER = 0.5, X0 = TAIL + (SHIP.tail - TAIL) * ENDS, TOP = 465;
/** World metres to the sheet. */
export const shipX = (z) => X0 - (z > TAIL ? TAIL + (z - TAIL) * ENDS : z < NOSE ? NOSE + (z - NOSE) * ENDS : z);
export const shipY = (y) => TOP - (y < LOW ? LOW + (y - LOW) * UNDER : y);
/** width and height of the sheet */ export const SHEET = { x: -10, y: 0, w: shipX(SHIP.nose) + 16, h: shipY(376) };
const pt = (z, y) => `${r(shipX(z))} ${r(shipY(y))}`, box = (z0, z1, y0, y1, cls, rx = 0) => svg('rect', { x: r(shipX(z1)), y: r(shipY(y1)), width: r(shipX(z0) - shipX(z1)), height: r(shipY(y0) - shipY(y1)), rx: r(rx), class: cls });
const cls = (n, c) => { if (n._k !== c) { n._k = c; n.setAttribute('class', c); } };
/** The way out of each section. The last one has none. */
export const DOORS = { stern: 'gate', keel: 'side_door', back: 'gate' };
/** What is solid, as what. The big masses of the hull only stop bullets, the outline stands for them. */
const DRAW = { deck: 'walk', ledge: 'walk', ladder: 'steps', ring: 'ring', bulkhead: 'wall', mast: 'wall', rack: 'ring', cowl: 'bit', screen: 'bit', valvebox: 'bit' };

/** The hull: a round body, cut open over the trim deck. */
function hull() {
  const bow = cars.at(-1), z0 = bow.at[2] + bow.size[2] / 2, z1 = bow.at[2] - bow.size[2] / 2, floor = bow.at[1], top = [], low = [], open = (z) => z < z0 && z > z1; for (let z = SHIP.tail; z >= SHIP.nose; z -= 4) { top.push([z, open(z) ? floor : SHIP.axis + hullAt(z)]); low.push([z, SHIP.axis - hullAt(z)]); }
  const at = top.findIndex(([z]) => z < z0), to = top.findIndex(([z]) => z <= z1); top.splice(to, 0, [z1, floor], [z1, SHIP.axis + hullAt(z1)]); top.splice(at, 0, [z0, SHIP.axis + hullAt(z0)], [z0, floor]); const g = svg('g', { class: 'body' }), A = SHIP.axis;
  g.append(svg('path', { d: `M${pt(186, A + 6)}L${pt(196, A + 27)}L${pt(172, A + 27)}L${pt(142, A + 17)}M${pt(186, A - 6)}L${pt(196, A - 26)}L${pt(172, A - 26)}L${pt(142, A - 17)}`, class: 'fin' }), svg('path', { d: `M${[...top, ...low.reverse()].map(([z, y]) => pt(z, y)).join('L')}Z`, class: 'skin' }));
  /* frames and longitudinals, as a draughtsman puts them in */ let d = ''; for (let z = 176; z > SHIP.nose; z -= 16) { const h = hullAt(z); if (h > 4) d += `M${pt(z, A - h)}L${pt(z, open(z) ? floor : A + h)}`; } for (const k of [0.62, -0.62]) d += `M${Array.from({ length: 24 }, (_, i) => SHIP.tail - 8 - i * 18).filter((z) => k < 0 || z > z0).map((z) => pt(z, A + hullAt(z) * k)).join('L')}`; g.append(svg('path', { d, class: 'frame' }), svg('path', { d: `M${pt(SHIP.tail + 20, A)}L${pt(SHIP.nose - 20, A)}`, class: 'axis' })); return g;
}
const FAR = 2; /** Heights of the name and of the small print: names over the two that are open to the sky, inside the hull over the others. */ const NAME = { stern: [415.4, 387], keel: [415.4, 387], back: [451.5, 437], bow: [458.5, 425] };
function section(car) {
  const [, , L] = car.size, [, cy, cz] = car.at, g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id }), at = (z0, z1, y0, y1, c, rx) => box(cz + z0, cz + z1, cy + y0, cy + y1, c, rx), seen = new Set(), roof = { stern: 10.4, keel: 12.8, back: 3.6, bow: 16.4 }[car.id] ?? 10; g.append(at(-L / 2, L / 2, 0, roof, 'hull'));
  for (const c of car.colliders) { const k = DRAW[c.kind]; if (!k) continue; if (c.run) { g.append(svg('path', { d: `M${pt(cz + c.run[0], cy + c.run[1])}L${pt(cz + c.run[2], cy + c.run[3])}`, class: 'steps' })); continue; } const w = c.s ? c.s[2] / 2 : c.r, h = (c.s ? c.s[1] : c.h) / 2, y0 = Math.max(0, c.c[1] - h), s = [c.c[2] - w, c.c[2] + w, y0, c.c[1] + h].map(r), key = s.join(); if (!(s[3] > y0) || seen.has(key)) continue; /* what stands abreast is one thing from here */ seen.add(key); g.append(at(s[0], s[1], s[2], Math.max(s[3], s[2] + 0.5), k)); }
  const d = car.colliders.find((c) => c.name === DOORS[car.id]); if (d) { const n = at(d.c[2] - Math.max(0.9, d.s[2] / 2), d.c[2] + Math.max(0.9, d.s[2] / 2), d.c[1] - d.s[1] / 2, d.c[1] + d.s[1] / 2, 'gate'); n.setAttribute('data-door', car.id); g.append(n); }
  g.append(svg('text', { x: r(shipX(cz + L / 2) + (car.id === 'stern' ? -4 : 1.5)), y: r(shipY(NAME[car.id][0])), text: car.name, class: 'nm' })); return g;
}
/** A gas cell, twice: as it stands and as it hangs. One without a box is inside the hull and is drawn at its valve. */
function gas(car, d) {
  const [, cy, cz] = car.at, v = car.markers.find((m) => m.name === d.valve)?.p ?? [0, 0, 0], b = d.box ? [d.box[2], d.box[5], Math.max(-2, d.box[1]), d.box[4]] : [v[2] - 3, v[2] + 3, v[1] - 3, v[1] + 3], far = d.kind === 'flank' && v[0] < 0, z0 = cz + b[0] - (far ? FAR : 0), z1 = cz + b[1] - (far ? FAR : 0), y0 = cy + b[2], y1 = cy + b[3], w = z1 - z0, m = (z0 + z1) / 2, x0 = shipX(z1), x1 = shipX(z0), n = svg('g', { class: `gas full${far ? ' far' : ''}`, 'data-cell': `${car.id}/${d.id}` });
  n.append(box(z0, z1, y0, y1, 'round', Math.min(w, y1 - y0) / 2)); const down = d.slack === 'down', H = down ? Math.min(3, (y1 - y0) * 0.4) : Math.max(1.8, (y1 - y0) * 0.4), Y0 = shipY(y0), Y1 = shipY(y1), mid = shipX(m);
  /* a heap on the deck, or a bag that hangs in folds */ n.append(svg('path', { d: down ? `M${r(x0 - 0.6)} ${r(Y0)}Q${r(mid - w * 0.3)} ${r(Y0 - H * 1.5)} ${r(mid)} ${r(Y0 - H * 0.7)}T${r(x1 + 0.6)} ${r(Y0)}Z` : `M${r(x0)} ${r(Y1)}H${r(x1)}L${r(x1 - w * 0.12)} ${r(Y1 + H)}Q${r(mid + w * 0.2)} ${r(Y1 + H * 0.45)} ${r(mid)} ${r(Y1 + H * 1.15)}Q${r(mid - w * 0.2)} ${r(Y1 + H * 0.45)} ${r(x0 + w * 0.12)} ${r(Y1 + H)}Z`, class: 'hang' })); n._far = far; return n;
}
/** The Underwriter itself: the beam on its knife edge, two pans, the lantern. */
function balance() { const c = cars.at(-1), [, cy, cz] = c.at, p = c.markers.find((m) => m.name === 'beam_pivot')?.p ?? [0, 19.4, -4], z = cz + p[2], y = cy + p[1], x = shipX(z), Y = shipY(y); return svg('g', { class: 'pm', 'data-car': 'underwriter' }, svg('path', { d: `M${r(x - 11)} ${r(Y)}H${r(x + 11)}M${r(x - 10)} ${r(Y)}V${r(Y + 9)}M${r(x + 10)} ${r(Y)}V${r(Y + 9)}M${r(x)} ${r(Y)}L${pt(cz - 31, cy + 22)}`, class: 'beam' }), svg('path', { d: `M${r(x - 12.5)} ${r(Y + 9)}h5l-1 1.6h-3ZM${r(x + 7.5)} ${r(Y + 9)}h5l-1 1.6h-3Z` }), svg('circle', { cx: r(x), cy: r(Y + 2.6), r: 2.2 })); }
/** She keeps her head to the wind: the cabin is in front, the deck behind it. */
const boat = () => svg('g', { class: 'car skiff', 'data-car': 'skiff' }, svg('path', { d: 'M-5 -1.200H1.600V-3.600H4.200L5.400 -.4L4.200 1.400H-4.200Z' }), svg('path', { d: 'M-4.600 -2.800H-1M-2.800 -2.800V-1.200', class: 'fan' }));

/** opts: {boss: the Underwriter is on its mast, scale: how high each section hangs} */
export function shipPlan({ boss = false, scale = false } = {}) {
  const s = svg('svg.schem.ship', { viewBox: `${SHEET.x} ${SHEET.y} ${r(SHEET.w)} ${r(SHEET.h)}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }); s.append(hull()); for (const c of cars) s.append(section(c));
  s.cells = new Map(); for (const c of cars) for (const d of c.cells) { const n = gas(c, d); s.cells.set(`${c.id}/${d.id}`, n); s.append(n); } if (boss) s.append((s.boss = balance()));
  if (scale) { const g = svg('g.scale'); for (const c of cars) g.append(svg('text', { x: r(shipX(c.at[2] + c.size[2] / 2) + (c.id === 'stern' ? -4 : 1.5)), y: r(shipY(NAME[c.id][1])), text: `${c.at[1]} m up` })); g.append(svg('text', { x: 0, y: r(shipY(456)), text: `General arrangement. ${SHIP.tail - SHIP.nose} m, ends shortened` })); s.append(g); }
  s.skiff = boat(); s.goal = svg('path', { class: 'goal', d: 'M0 -3.800L3.800 0L0 3.800L-3.800 0Z', style: 'display:none' }); s.you = svg('g', { class: 'you', style: 'display:none' }, svg('circle', { r: 3.6, class: 'halo' }), svg('path', { d: 'M-1.500 -2.200L2.500 0L-1.500 2.200Z' })); s.append(s.skiff, s.goal, s.you);
  /* where she waits until somebody says otherwise */ markShip(s, { skiff: { x: 1, y: SKIFF.stations[0].at[1], z: SKIFF.stations[0].at[2] } }); return s;
}
const put = (n, p, turn = '') => { n.style.display = p ? '' : 'none'; if (p) n.setAttribute('transform', `translate(${r(Math.max(SHEET.x + 5, shipX(p.z)))} ${r(Math.min(SHEET.h - 3, Math.max(4, shipY(p.y))))})${turn}`); };
const STATE = { full: 'full', warn: 'going', venting: 'going', slack: 'slack', filling: 'filling' };
/**
 * What moves, in world metres. pos: the player's feet, null hides them; goal: where the objective is; skiff: where she is, or null while she is not to be seen; cells: ctx.convoyArt.cells.list;
 * section: the id of the one the player is in, or 'skiff', drawn in orange; open: ids of the sections whose way out stands open.
 */
export function markShip(s, { pos = null, yaw = 0, goal = null, skiff = null, cells = null, section: id = null, open = null } = {}) {
  put(s.you, pos && { z: pos.z, y: pos.y + (id === 'skiff' ? 7 : 3.4) }, Math.cos(yaw) < 0 ? ' scale(-1 1)' : ''); put(s.goal, goal); put(s.skiff, skiff && { z: skiff.z, y: skiff.y }, ' scale(1.35)'); cls(s.skiff, `car skiff${id === 'skiff' ? ' on' : ''}${skiff && skiff.x < -SHIP.r / 2 ? ' far' : ''}`);
  for (const g of (s.halls ??= [...s.querySelectorAll('.car')].filter((n) => n.dataset.car !== 'skiff'))) cls(g, `car car-${g.dataset.car}${g.dataset.car === id ? ' on' : ''}`); for (const g of (s.gates ??= [...s.querySelectorAll('.gate')])) cls(g, `gate${open?.includes(g.dataset.door) ? ' open' : ''}${g.dataset.door === id ? ' next' : ''}`);
  for (const c of cells ?? []) { const g = s.cells.get(`${c.platform}/${c.id}`); if (g) cls(g, `gas ${STATE[c.state] ?? 'full'}${c.locked ? ' locked' : ''}${g._far ? ' far' : ''}`); }
}
/** The section the player is in: by the platform under them, else by how far along the ship they are. */
export function sectionOf(ctx) { const b = ctx.player.body, P = b.platform; if (P?.def?.skiff) return 'skiff'; return cars.find((c) => c.id === P?.id)?.id ?? cars.find((c) => Math.abs(b.pos.z - c.at[2]) <= c.size[2] / 2)?.id ?? null; }
/** Read everything from the game. The objective is the mission's, not the marker's, which is gone while the game is paused. */
export function trackShip(s, ctx) {
  const p = ctx.player, g = ctx.mission.goal, P = g && g.show !== false ? ctx.convoy.get(g.platform) : null, K = ctx.convoy.skiff, open = Object.entries(DOORS).filter(([id, n]) => ctx.convoy.get(id)?.collider?.(n)?.enabled === false).map(([id]) => id), goal = P && g.pos ? P.toWorld(g.pos, _p) : null; if (goal) goal.y += 1.6;
  markShip(s, { pos: p.body.pos, yaw: p.yaw, goal, skiff: K && K.state !== 'hidden' ? K.pos : null, cells: ctx.convoyArt.cells?.list, section: sectionOf(ctx), open });
}
