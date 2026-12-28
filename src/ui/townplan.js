// Basin Nine from above, drawn from the level data like the yard: the blocks of houses with the streets left open between them, and the lines of the ropeway over the roofs.
// Station halt on the left, pay hall on the right. Same sheet and same scale as the plan of the yard.
import { Vector3 } from 'three'; import { LAYOUT } from '../world/layout.js'; import { svg } from './dom.js';
const Z0 = 104, HALF = 24 /* the lines start and end just outside the walls */, r = (v) => Math.round(v * 100) / 100, _p = new Vector3(), _q = new Vector3();
/** What is worth drawing from above, as what, and what lies on top of what. Walls and slabs of a hollow house are one block. */
const DRAW = { pan: ['pan', 0], dock: ['flat', 0], stairs: ['flat', 0], ladder: ['flat', 3], pipebridge: ['flat', 1], roof: ['shed', 1], house: ['block', 1], arcade: ['block', 1], front: ['block', 1], boiler: ['boiler', 2], barricade: ['solid', 2], bandstand: ['round', 2], stall: ['bit', 2], cover: ['bit', 2], machinery: ['bit', 2], tank: ['bit', 4], door: ['gate', 4], console: ['cord', 4] };
/** World metres to the sheet: up the town to the right, the player's right is down. */
export const townX = (worldZ) => Z0 - worldZ;
export const townY = (worldX) => HALF + worldX;

function section(car) {
  const [W, , L] = car.size, [cx, , cz] = car.at, X = (z) => r(townX(cz + z)), Y = (x) => r(townY(cx + x)), g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id }), list = [];
  for (const c of car.colliders) {
    const d = DRAW[c.kind]; if (!d || c.part === 'wall' || c.enabled === false) continue; const [x, , z] = c.c, round = c.type === 'cyl', w = round ? c.r * 2 : c.s[0], l = round ? c.r * 2 : c.s[2];
    if (c.kind === 'front' && (Math.max(w, l) > Math.max(20, W * 0.9) || Math.abs(x) > W / 2 - 0.5 || Math.abs(z) > L / 2 - 0.5)) continue; /* the walls round the section are its outline */
    const high = d[0] === 'block' && c.storeys === 2; list.push([d[1] + (high ? 1 : 0), round ? svg('circle', { cx: X(z), cy: Y(x), r: c.r, class: d[0] }) : svg('rect', { x: X(z + l / 2), y: Y(x - w / 2), width: r(l), height: r(w), class: high ? `${d[0]} high` : d[0] })]);
  }
  g.append(svg('rect', { x: X(L / 2), y: Y(-W / 2), width: L, height: W, class: 'hull' }), ...list.sort((a, b) => a[0] - b[0]).map((e) => e[1]));
  for (const l of car.lines) g.append(svg('path', { d: `M${l.pts.map(([x, , z]) => `${X(z)} ${Y(x)}`).join('L')}`, class: 'rope', 'data-line': `${car.id}/${l.id}` })); return g;
}

/** opts: {boss: mark the Paymaster (where it stands comes from markTown, at first the middle of the square), scale} */
export function townPlan({ boss = false, scale = false } = {}) {
  const cars = LAYOUT.cars4, last = cars.at(-1), end = r(townX(last.at[2] - last.size[2] / 2)), s = svg('svg.schem.town', { viewBox: `-13 -1 290 ${HALF * 2 + (scale ? 9 : 2)}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' });
  for (const c of cars) s.append(section(c)); s.dots = svg('g', { class: 'buckets' }); s.salt = svg('g', { class: 'heaps' }); s.append(s.salt, s.dots); s.dot = []; s.heap = [];
  if (boss) { s.boss = svg('g', { class: 'pm', 'data-car': 'paymaster', transform: `translate(${townX(last.at[2])} ${townY(0)})` }, svg('path', { d: 'M-1.8 -1.800L-4 -3.400M1.800 -1.800L4 -3.400M-1.800 1.800L-4 3.400M1.800 1.800L4 3.400' }), svg('rect', { x: -2.2, y: -2.2, width: 4.4, height: 4.4 }), svg('circle', { cx: 0, cy: 0, r: 1.1 })); s.append(s.boss); }
  if (scale) { const g = svg('g.scale'), y = HALF * 2 + 2.4; for (let m = 0; m <= end; m += 20) g.append(svg('path', { d: `M${m} ${y}v${m % 100 ? 1 : 1.8}` })); g.append(svg('path', { d: `M0 ${y}H${end}` })); for (const m of [0, 100, 200]) g.append(svg('text', { x: m, y: y + 4.2, text: `${m} m` })); s.append(g); }
  s.goal = svg('path', { class: 'goal', d: 'M0 -3.200L3.200 0L0 3.200L-3.200 0Z', style: 'display:none' }); s.you = svg('g', { class: 'you', style: 'display:none' }, svg('path', { d: 'M0 -3.4L2.200 2.200L0 1L-2.200 2.200Z' })); s.append(s.goal, s.you); return s;
}
const put = (n, p, turn = '') => { n.style.display = p ? '' : 'none'; if (p) n.setAttribute('transform', `translate(${r(townX(p.z))} ${r(townY(p.x))})${turn}`); };
/** What moves, in world metres. pos: the player, null hides them; goal: where the objective is, or null; buckets: ropeway.buckets, of which those of one section are drawn; boss: where the Paymaster stands. */
export function markTown(s, { pos = null, yaw = 0, goal = null, buckets = null, lines = null, heaps = null, section: id = null, boss = null } = {}) {
  /* the plan is the town turned by a quarter: ahead (-Z) is to the right */ put(s.you, pos, ` rotate(${r(90 - (yaw * 180) / Math.PI)})`); put(s.goal, goal); if (s.boss && boss) put(s.boss, boss);
  /* a line that has come down is a broken one */ for (const l of lines ?? []) { const n = (s.rope ??= new Map([...s.querySelectorAll('.rope')].map((q) => [q.dataset.line, q]))).get(`${l.platform}/${l.id}`), c = `rope ${l.state}${l.lamp === 'dark' ? ' dark' : ''}`; if (n && n._k !== c) { n._k = c; n.setAttribute('class', c); } }
  while (s.heap.length < (heaps?.length ?? 0)) { const c = svg('circle', { r: 1.3 }); s.heap.push(c); s.salt.append(c); } s.heap.forEach((c, i) => { const h = heaps?.[i]; c.style.display = h ? '' : 'none'; if (h) { h.P.toWorld(h.base, _q); c.setAttribute('cx', String(r(townX(_q.z)))); c.setAttribute('cy', String(r(townY(_q.x)))); } });
  let n = 0; for (const b of buckets ?? []) { if ((id && b.platform !== id) || b.state === 'gone') continue; let d = s.dot[n++]; if (!d) { d = svg('circle', { r: 1.25 }); s.dot.push(d); s.dots.append(d); } d.setAttribute('cx', String(r(townX(b.pos.z)))); d.setAttribute('cy', String(r(townY(b.pos.x)))); d.setAttribute('class', b.full ? 'full' : 'empty'); d.style.display = ''; }
  for (let i = n; i < s.dot.length; i++) s.dot[i].style.display = 'none';
}
/** The section the player is in: by the platform under them, or on a bucket by the way they have come. */
export function sectionAt(ctx) { const p = ctx.player.body; if (p.platform?.def.train === 4 && ctx.convoy.vehicle(p.platform.id)?.isCar) return p.platform.id; return LAYOUT.cars4.find((c) => Math.abs(p.pos.z - c.at[2]) <= c.size[2] / 2)?.id ?? null; }
/** Read everything from the game. The objective is the mission's, not the marker's, which is gone while the game is paused. */
export function trackTown(s, ctx) {
  const p = ctx.player, R = ctx.convoyArt.ropeway, g = ctx.mission.goal, P = g && g.show !== false ? ctx.convoy.get(g.platform) : null, B = ctx.paymaster; markTown(s, { pos: p.body.pos, yaw: p.yaw, goal: P && g.pos ? P.toWorld(g.pos, _p) : null, buckets: R?.buckets, lines: R?.lines, heaps: R?.heaps, section: sectionAt(ctx), boss: B?.center ?? B?.pos ?? null });
}
