// The minster from above, drawn from the level data like the electric works: four sections in a line up the hill. What counts is what still stands: every stone by its stage, the floor where it is gone, the rings under the spouts, the awnings that are out, and the crypt under the player when they are down there.
// The west door on the left, the high altar on the right: ahead (-Z) is to the right, the player's right is down.
import { Vector3 } from 'three'; import { KD, LAYOUT } from '../world/layout.js'; import { svg } from './dom.js';
const r = (v) => Math.round(v * 100) / 100, _p = new Vector3(), _e = new Vector3(), cars = LAYOUT.cars11, Z0 = cars[0].at[2] + cars[0].size[2] / 2, Z1 = cars.at(-1).at[2] - cars.at(-1).size[2] / 2, HALF = Math.max(...cars.map((c) => c.size[0])) / 2;
/** World metres to the sheet. */
export const minsterX = (z) => Z0 - z;
export const minsterY = (x) => HALF + x;
/** The sheet, with the scale under it. */ export const SHEET = { x: -5, y: -8, w: minsterX(Z1) + 10, h: HALF * 2 + 10, scale: 8 };
/** What is worth drawing from above, as what, and what lies on top of what. Stones are drawn from `stones`, the granite between the slabs from `rib`. */
const DRAW = { quay: ['floor', 0], bank: ['floor', 0], rib: ['rib', 1], dais: ['stage', 2], stage: ['stage', 2], stairs: ['steps', 2], wall: ['wall', 4], pillar: ['mass', 4], altar: ['mass', 4], gallery: ['loft', 5], pew: ['bit', 3], cover: ['bit', 3] };
/** The ways out: what shuts each of them. The gate of a section leads to the next. */ export const DOORS = { close: ['gate'], nave: ['gate'], chapter: ['gate'] };
const cls = (n, c) => { if (n._k !== c) { n._k = c; n.setAttribute('class', c); } }, attr = (n, k, v) => { const q = `_a${k}`; if (n[q] !== v) { n[q] = v; n.setAttribute(k, String(v)); } }, show = (n, on) => { const v = on ? '' : 'none'; if (n.style.display !== v) n.style.display = v; };
/** Overhead, the lintel of a door, or down in the crypt: not on a plan of the floor. */ const off = (c) => { const h = (c.s?.[1] ?? c.h ?? 0) / 2; return c.kind !== 'gallery' && c.kind !== 'stairs' && (c.c[1] - h > KD + 2 || c.c[1] + h < KD - 1); };
const rect = (car, [x0, z0, x1, z1], c) => svg('rect', { x: r(minsterX(car.at[2] + z1)), y: r(minsterY(car.at[0] + x0)), width: r(z1 - z0), height: r(x1 - x0), class: c }), boxOf = (c) => [c.c[0] - c.s[0] / 2, c.c[2] - c.s[2] / 2, c.c[0] + c.s[0] / 2, c.c[2] + c.s[2] / 2], planOf = (b) => [b[0], b[2], b[3], b[5]];
const at = (car, x, z) => `${r(minsterX(car.at[2] + z))} ${r(minsterY(car.at[0] + x))}`;

function section(car) {
  const [W, , L] = car.size, g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id }), list = [];
  for (const c of car.colliders) { const d = DRAW[c.kind]; if (d && c.s && !c.stone && !off(c)) list.push([d[1], rect(car, boxOf(c), d[0])]); }
  g.append(rect(car, [-W / 2, -L / 2, W / 2, L / 2], 'hull'), ...list.filter((e) => !e[0]).map((e) => e[1])); for (const b of car.pits ?? []) g.append(rect(car, b, 'pit')); if (car.drain) g.append(rect(car, car.drain.box, 'pit drain')); g.append(...list.filter((e) => e[0]).sort((a, b) => a[0] - b[0]).map((e) => e[1]));
  for (const n of DOORS[car.id] ?? []) { const d = car.colliders.find((k) => k.name === n); if (!d) continue; const b = boxOf(d), t = Math.max(0, 1.6 - d.s[2]) / 2; b[1] -= t; b[3] += t; const q = rect(car, b, 'gate'); q.setAttribute('data-door', `${car.id}/${n}`); g.append(q); } return g;
}
/** The Crown from above: eight arches round a ball. Twelve metres across. */
const regalia = () => { let d = ''; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, b = a + Math.PI / 4; d += `M0 0L${r(Math.cos(a) * 6)} ${r(Math.sin(a) * 6)}Q${r(Math.cos((a + b) / 2) * 5)} ${r(Math.sin((a + b) / 2) * 5)} ${r(Math.cos(b) * 6)} ${r(Math.sin(b) * 6)}`; } return svg('g', { class: 'pm', 'data-car': 'crown' }, svg('circle', { r: 6.4, class: 'back' }), svg('path', { d, class: 'arches' }), svg('circle', { r: 1.6, class: 'ball' })); };
/** Which kinds shut a way or stand up: drawn over the slabs. */ const ORDER = { slab: 0, tomb: 1, wall: 2, screen: 2, pier: 3, corbel: 4 };

/** opts: {boss: the Crown is in the crossing (where it is comes from markMinster), scale} */
export function minsterPlan({ boss = false, scale = false } = {}) {
  const s = svg('svg.schem.minster', { viewBox: `${SHEET.x} ${SHEET.y} ${r(SHEET.w)} ${r(SHEET.h + (scale ? SHEET.scale : 0))}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }); s.stones = new Map(); s.rings = new Map(); s.cloths = new Map(); s.loads = new Map();
  for (const c of cars) { const g = section(c); s.append(g); for (const d of [...c.stones].sort((a, b) => (ORDER[a.kind] ?? 1) - (ORDER[b.kind] ?? 1))) { const n = rect(c, planOf(d.box), `stone ${d.kind} ${d.rest ?? 'whole'}`); n.setAttribute('data-stone', `${c.id}/${d.id}`); s.stones.set(`${c.id}/${d.id}`, n); s.append(n); } }
  /* what lies below, only while one is there */ s.under = svg('g', { class: 'crypt', style: 'display:none' }); s.crypts = new Map(); for (const c of cars) if (c.crypt) { const g = svg('g', { 'data-crypt': c.id }, rect(c, c.crypt.box, 'vault'), ...c.crypt.stairs.map(([x, z]) => svg('path', { class: 'up', d: 'M0 -2.600L2.300 1.800H-2.300Z', transform: `translate(${at(c, x, z)})` }))); s.crypts.set(c.id, g); s.under.append(g); } s.append(s.under);
  for (const c of cars) for (const d of c.awnings) { const n = rect(c, d.box, 'cloth in'); s.cloths.set(`${c.id}/${d.id}`, n); s.append(n); }
  if (boss) { const c = cars.at(-1), h = c.crown?.home ?? [0, 0]; s.boss = regalia(); attr(s.boss, 'transform', `translate(${at(c, h[0], h[1])})`); s.append(s.boss); }
  /* a ring with an amber point in the middle for a spout, a cross for what hangs */ for (const c of cars) for (const d of c.spouts) { const [x, z, R] = d.ring, g = svg('g', { class: 'spout ready', 'data-spout': `${c.id}/${d.id}`, transform: `translate(${at(c, x, z)})` }, svg('circle', { r: R, class: 'ring' }), svg('circle', { r: 1.3, class: 'eye' })); s.rings.set(`${c.id}/${d.id}`, g); s.append(g); }
  for (const c of cars) for (const d of c.loads) { const g = svg('path', { class: 'load hung', d: 'M-1.500 -1.500L1.500 1.500M1.500 -1.500L-1.500 1.500', transform: `translate(${at(c, d.ring[0], d.ring[1])})` }); s.loads.set(`${c.id}/${d.id}`, g); s.append(g); }
  const t = svg('g.scale'); for (const c of cars) t.append(svg('text', { x: r(minsterX(c.at[2] + c.size[2] / 2) + 1), y: r(minsterY(-c.size[0] / 2) - 2), text: c.name, class: `nm nm-${c.id}`, 'data-name': c.id })); if (scale) { const y = HALF * 2 + 2.4, end = r(minsterX(Z1)); for (let m = 0; m <= end; m += 20) t.append(svg('path', { d: `M${m} ${y}v${m % 100 ? 1 : 1.8}` })); t.append(svg('path', { d: `M0 ${y}H${end}` })); for (const m of [0, 100, 200]) t.append(svg('text', { x: m, y: y + 5, text: `${m} m`, class: 'num' })); } s.append(t);
  s.goal = svg('path', { class: 'goal', d: 'M0 -3.200L3.200 0L0 3.200L-3.200 0Z', style: 'display:none' }); s.you = svg('g', { class: 'you', style: 'display:none' }, svg('circle', { r: 3.4, class: 'halo' }), svg('path', { d: 'M0 -2.600L1.700 1.700L0 .8L-1.700 1.700Z' })); s.append(s.goal, s.you); return s;
}
const put = (n, p, turn = '') => { show(n, !!p); if (p) attr(n, 'transform', `translate(${r(minsterX(p.z))} ${r(minsterY(p.x))})${turn}`); };
/**
 * What moves, in world metres. pos: the player, null hides them; goal: where the objective is; stones, spouts, awnings, loads: the lists of ctx.convoyArt; boss: {pos, yaw} of the Crown;
 * section: the id of the one the player is in, drawn in orange; crypt: the id of the one whose crypt they are in; open: 'section/door' of those that stand open.
 */
export function markMinster(s, { pos = null, yaw = 0, goal = null, stones = null, spouts = null, awnings = null, loads = null, boss = null, section: id = null, crypt = null, open = null } = {}) {
  put(s.you, pos, ` rotate(${r(90 - (yaw * 180) / Math.PI)})`); put(s.goal, goal); if (s.boss && boss) put(s.boss, boss.pos, ` rotate(${r(-(boss.yaw * 180) / Math.PI)})`); show(s.under, !!crypt); for (const [k, g] of s.crypts) show(g, k === crypt);
  for (const g of (s.halls ??= [...s.querySelectorAll('.car')])) cls(g, `car car-${g.dataset.car}${g.dataset.car === id ? ' on' : ''}`); for (const g of (s.names ??= [...s.querySelectorAll('.nm')])) cls(g, `nm nm-${g.dataset.name}${g.dataset.name === id ? ' here' : ''}`); for (const g of (s.gates ??= [...s.querySelectorAll('.gate')])) cls(g, `gate${open?.includes(g.dataset.door) ? ' open' : ''}${g.dataset.door.split('/')[0] === id ? ' next' : ''}`);
  for (const q of stones ?? []) { const n = s.stones.get(`${q.platform}/${q.id}`); if (n) cls(n, `stone ${q.kind} ${q.stage}${q.wet === 'stream' ? ' wet' : ''}`); } for (const q of spouts ?? []) { const n = s.rings.get(`${q.platform}/${q.id}`); if (n) cls(n, `spout ${q.state}${q.locked ? ' locked' : ''}`); }
  for (const q of awnings ?? []) { const n = s.cloths.get(`${q.platform}/${q.id}`); if (n) cls(n, `cloth ${q.state}`); } for (const q of loads ?? []) { const n = s.loads.get(`${q.platform}/${q.id}`); if (n) cls(n, `load ${q.state}`); }
}
const carOf = (id) => cars.find((c) => c.id === id);
/** The section the player is in: by the platform under them, or by how far up the hill they are. */
export function minsterAt(ctx) { const b = ctx.player.body, id = b.platform?.id; return carOf(id)?.id ?? cars.find((c) => Math.abs(b.pos.z - c.at[2]) <= c.size[2] / 2)?.id ?? null; }
/** Where the Crown is and which way it is turned (as a turn on the plan, 0 ahead). */
export function crownAt(B) { const c = B?.center; if (!c) return null; const e = B.eyes ? _e.copy(B.eyes).sub(c) : _e.set(0, 0, 1); return { pos: c, yaw: Math.hypot(e.x, e.z) > 0.3 ? Math.atan2(-e.x, -e.z) : Math.PI }; }
/** Read everything from the game. The objective is the mission's, not the marker's, which is gone while the game is paused. */
export function trackMinster(s, ctx) {
  const p = ctx.player, A = ctx.convoyArt, g = ctx.mission.goal, P = g && g.show !== false ? ctx.convoy.get(g.platform) : null, id = minsterAt(ctx), open = Object.entries(DOORS).flatMap(([k, l]) => l.filter((n) => ctx.convoy.get(k)?.collider?.(n)?.enabled === false).map((n) => `${k}/${n}`));
  markMinster(s, { pos: p.body.pos, yaw: p.yaw, goal: P && g.pos ? P.toWorld(g.pos, _p) : null, stones: A.stones?.list, spouts: A.spouts?.list, awnings: A.awnings?.list, loads: A.loads?.list, boss: crownAt(ctx.crown), section: id, crypt: p.inCrypt ? id : null, open });
}
