// Head Office from the side, drawn from the level data: it is a tower, so what counts is how high one stands. Four halls stepping up from the street on the left to the boardroom on the right,
// their galleries, the hoistways with car and weight, the way out of each. Seen from the right-hand side of somebody who walks in, so ahead (-Z) is to the right, as on every other sheet.
import { Vector3 } from 'three'; import { LAYOUT, LIFT } from '../world/layout.js'; import { svg } from './dom.js';
const Z0 = 104, TOP = 56 /* just above the roof of the boardroom */, r = (v) => Math.round(v * 100) / 100, _p = new Vector3(), BESIDE = 2.4 /* a weight is drawn this far from the middle of its car, whichever side of it it really hangs */;
/** What stands in a hall and is worth drawing, as what. The rest would only be in the way of the storeys. */
const DRAW = { stack: 'bit', table: 'bit', dais: 'bit', chair: 'seat' };
/** World metres to the sheet. */
export const towerX = (worldZ) => Z0 - worldZ;
export const towerY = (worldY) => TOP - worldY;
const box = (z0, z1, y0, y1, cls) => svg('rect', { x: r(towerX(z1)), y: r(towerY(y1)), width: r(z1 - z0), height: r(y1 - y0), class: cls });

/** The storeys of a hall as [height of the walking surface, z from, z to]: what lies at the same height on either side is one line. */
export function storeys(car) {
  const out = []; for (const c of [...car.colliders].filter((q) => q.kind === 'gallery').sort((a, b) => a.c[2] - a.s[2] / 2 - (b.c[2] - b.s[2] / 2))) { const y = r(c.c[1] + c.s[1] / 2), a = c.c[2] - c.s[2] / 2, b = c.c[2] + c.s[2] / 2, on = out.find((q) => q[0] === y && a <= q[2] + 0.1); if (on) on[2] = Math.max(on[2], b); else out.push([y, a, b]); }
  return out.map(([y, a, b]) => [y, r(a), r(b)]);
}
/** Where a hoist is drawn: two that stand abreast would cover each other, so they are moved apart, the left one back. */
const shift = (car, h) => { const l = car.hoists.filter((q) => Math.abs(q.z - h.z) < 4).sort((a, b) => a.x - b.x); return (l.indexOf(h) - (l.length - 1) / 2) * -8; };

function hall(car) {
  const [, floor, L] = car.size, [, cy, cz] = car.at, g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id }), roof = car.colliders.find((c) => c.kind === 'ceiling'), at = (z0, z1, y0, y1, cls) => box(cz + z0, cz + z1, cy + y0, cy + y1, cls);
  g.append(at(-L / 2, L / 2, floor, roof.c[1] - roof.s[1] / 2, 'hull'));
  for (const c of car.colliders) { const cls = DRAW[c.kind]; if (cls) g.append(at(c.c[2] - c.s[2] / 2, c.c[2] + c.s[2] / 2, c.c[1] - c.s[1] / 2, c.c[1] + c.s[1] / 2, cls)); else if (c.run) g.append(svg('path', { d: `M${r(towerX(cz + c.run[0]))} ${r(towerY(cy + c.run[1]))}L${r(towerX(cz + c.run[2]))} ${r(towerY(cy + c.run[3]))}`, class: 'steps' })); }
  for (const [y, a, b] of storeys(car)) g.append(at(a, b, y - 0.7, y, 'storey'));
  g.append(svg('path', { d: `M${r(towerX(cz + L / 2))} ${r(towerY(cy + floor))}H${r(towerX(cz - L / 2))}`, class: 'ground' })); const d = car.colliders.find((c) => /^(hall|board)_door$/.test(c.name)); if (d) { const n = at(d.c[2] - 1, d.c[2] + 1, d.c[1] - d.s[1] / 2, d.c[1] + d.s[1] / 2, 'gate'); n.setAttribute('data-door', car.id); g.append(n); }
  g.append(svg('text', { x: r(towerX(cz + L / 2) + 1), y: r(towerY(cy) + 4.2), text: car.id === 'boardroom' ? 'Boardroom' : car.name, class: 'nm' })); return g;
}
/** A hoistway with its car and weight at rest, or the two shafts of a paternoster. */
function way(car, h) {
  const [, cy, cz] = car.at, z = cz + h.z + shift(car, h), chain = h.kind === 'paternoster', g = svg('g', { class: `way${chain ? ' chain' : ''}`, 'data-hoist': `${car.id}/${h.id}` }), side = (h.weight?.[1] ?? 0) > 0 ? 1 : -1, up = cy + h.y1 + (chain ? LIFT.paterOver : 2.8);
  const o = { g, z, cz: car.at[0] + h.x, chain, cars: [], hoist: h, cy, wz: z + side * BESIDE }; g.append(box(z - 1.6, z + 1.6, cy + h.y0, up, 'shaft')); if (chain) { g.append(svg('path', { d: `M${r(towerX(z))} ${r(towerY(up))}V${r(towerY(cy + h.y0))}`, class: 'rope' })); return o; }
  g.append(svg('path', { d: `M${r(towerX(z))} ${r(towerY(up))}H${r(towerX(o.wz))}V${r(towerY(cy + h.y0))}`, class: 'rope' })); o.w = svg('rect', { width: LIFT.weight[0], height: 2.2, class: 'weight' }); o.c = svg('rect', { width: LIFT.car, height: 2.6, class: 'lift' }); g.append(o.w, o.c); rest(o); return o;
}
const place = (n, z, y, w, below = 0) => { n.setAttribute('x', String(r(towerX(z) - w / 2))); n.setAttribute('y', String(r(towerY(y) - (below ? 0 : +n.getAttribute('height'))))); };
const rest = (o) => { const h = o.hoist, y = h.stops[0]; place(o.c, o.z, o.cy + y, LIFT.car); place(o.w, o.wz, o.cy + h.weightTop - (y - h.y0), LIFT.weight[0], 1); };
const cls = (n, c) => { if (n._k !== c) { n._k = c; n.setAttribute('class', c); } };

/** opts: {boss: the Chairman is in the chair, scale: the heights} */
export function elevation({ boss = false, scale = false } = {}) {
  const cars = LAYOUT.cars5, last = cars.at(-1), end = towerX(last.at[2] - last.size[2] / 2), s = svg('svg.schem.tower', { viewBox: `-13 -2 278 ${TOP + 8}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' });
  s.append(svg('path', { d: `M-13 ${towerY(0)}H265`, class: 'salt' })); for (const c of cars) if (c.at[1] > 0) s.append(box(c.at[2] - c.size[2] / 2, c.at[2] + c.size[2] / 2, 0, c.at[1] + c.size[1], 'mass')); /* what the higher halls stand on */ for (const c of cars) s.append(hall(c));
  s.ways = new Map(); for (const c of cars) for (const h of c.hoists) { const o = way(c, h); s.ways.set(`${c.id}/${h.id}`, o); s.append(o.g); }
  if (boss) { const x = towerX(last.at[2] - 33), y = towerY(last.at[1]); s.boss = svg('g', { class: 'pm', 'data-car': 'chairman' }, svg('path', { d: `M${r(x + 2.6)} ${r(y - 1.4)}V${r(y - 10.4)}H${r(x + 0.2)}V${r(y - 5)}H${r(x - 2.6)}V${r(y - 1.4)}Z` }), svg('circle', { cx: r(x + 1.4), cy: r(y - 8.8), r: 0.7 })); s.append(s.boss); }
  if (scale) { const g = svg('g.scale'); for (const c of cars) if (c.at[1] > 0) g.append(svg('text', { x: r(towerX(c.at[2] + c.size[2] / 2) + 1), y: r(towerY(c.at[1]) + 8), text: `${c.at[1]} m up` })); s.append(g); }
  s.goal = svg('path', { class: 'goal', d: 'M0 -3.200L3.200 0L0 3.200L-3.200 0Z', style: 'display:none' }); s.you = svg('g', { class: 'you', style: 'display:none' }, svg('circle', { r: 3.2, class: 'halo' }), svg('path', { d: 'M-1.300 -1.900L2.200 0L-1.300 1.900Z' })); s.append(s.goal, s.you); return s;
}
const put = (n, p, turn = '') => { n.style.display = p ? '' : 'none'; if (p) n.setAttribute('transform', `translate(${r(towerX(p.z))} ${r(towerY(p.y))})${turn}`); };
/** A hoist by its key: the modules hang the entry of `list` on a car, an id would do as well. */
const keyOf = (o) => `${o.platform?.id ?? o.platform}/${o.hoist?.id ?? o.hoist}`;
/**
 * What moves, in world metres. pos: the player's feet, null hides them; goal: where the objective is, or null; cars, weights: those of ctx.convoyArt.hoists; hall: the one the player is in, drawn in orange;
 * open: ids of the halls whose way out stands open.
 */
export function markTower(s, { pos = null, yaw = 0, goal = null, cars = null, weights = null, hall: id = null, open = null } = {}) {
  /* the ring stands on the floor they stand on; seen from the side one only faces ahead or back */ put(s.you, pos && { z: pos.z, y: pos.y + 3.2 }, Math.cos(yaw) < 0 ? ' scale(-1 1)' : ''); put(s.goal, goal);
  for (const g of (s.halls ??= [...s.querySelectorAll('.car')])) cls(g, `car car-${g.dataset.car}${g.dataset.car === id ? ' on' : ''}`); for (const g of (s.gates ??= [...s.querySelectorAll('.gate')])) cls(g, `gate${open?.includes(g.dataset.door) ? ' open' : ''}${g.dataset.door === id ? ' next' : ''}`);
  const at = new Map(), wt = new Map(); for (const c of cars ?? []) { if (c.state === 'gone') continue; const k = keyOf(c); at.has(k) ? at.get(k).push(c) : at.set(k, [c]); } for (const w of weights ?? []) if (w.state !== 'gone') wt.set(keyOf(w), w);
  for (const [k, o] of s.ways) {
    const l = at.get(k) ?? [], w = wt.get(k); if (o.chain) { while (o.cars.length < l.length) { const n = svg('rect', { width: 1.5, height: 2, class: 'lift' }); o.cars.push(n); o.g.append(n); } o.cars.forEach((n, i) => { const c = l[i]; n.style.display = c ? '' : 'none'; /* up at the back, down in front */ if (c) place(n, o.z + (c.pos.x > o.cz + LIFT.paterAcross / 2 ? -0.8 : 0.8), c.pos.y, 1.5); }); continue; }
    const c = l[0]; if (!c) { cls(o.c, 'lift idle'); cls(o.w, 'weight idle'); rest(o); continue; }
    const h = c.hoist, dead = h?.state === 'dead'; cls(o.c, `lift ${dead ? 'dead' : h?.locked ? 'locked' : c.state}`); place(o.c, o.z, c.pos.y, LIFT.car); if (w) { cls(o.w, `weight${dead ? ' dead' : ''}`); place(o.w, o.wz, w.pos.y, LIFT.weight[0], 1); }
  }
}
/** The hall the player is in: by the platform under them, or on a car or a weight by how far they have come. */
export function hallAt(ctx) { const b = ctx.player.body, id = b.platform?.id; return LAYOUT.cars5.find((c) => c.id === id)?.id ?? LAYOUT.cars5.find((c) => Math.abs(b.pos.z - c.at[2]) <= c.size[2] / 2)?.id ?? null; }
/** Read everything from the game. The objective is the mission's, not the marker's, which is gone while the game is paused. */
export function trackTower(s, ctx) {
  const p = ctx.player, H = ctx.convoyArt.hoists, g = ctx.mission.goal, P = g && g.show !== false ? ctx.convoy.get(g.platform) : null, open = LAYOUT.cars5.filter((c) => { const d = ctx.convoy.get(c.id)?.collider?.(c.id === 'counting' ? 'board_door' : 'hall_door'); return d && d.enabled === false; }).map((c) => c.id);
  const goal = P && g.pos ? P.toWorld(g.pos, _p) : null; if (goal) goal.y += 1.6; markTower(s, { pos: p.body.pos, yaw: p.yaw, goal, cars: H?.cars, weights: H?.weights, hall: hallAt(ctx), open });
}
