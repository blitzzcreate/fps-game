// The electric works from above, drawn from the level data like the ice works: four sections in a line across the pan fields. What counts is the state of the pans (dry, wet, live), the bars that join them, both kinds of plate, and what the motors have opened.
// The pipe track on the left, the beds on the right: ahead (-Z) is to the right, the player's right is down.
import { Vector3 } from 'three'; import { LAYOUT, SD } from '../world/layout.js'; import { svg } from './dom.js';
const r = (v) => Math.round(v * 100) / 100, _p = new Vector3(), _e = new Vector3(), cars = LAYOUT.cars10, Z0 = cars[0].at[2] + cars[0].size[2] / 2, Z1 = cars.at(-1).at[2] - cars.at(-1).size[2] / 2, HALF = Math.max(...cars.map((c) => c.size[0])) / 2;
/** World metres to the sheet. */
export const stationX = (z) => Z0 - z;
export const stationY = (x) => HALF + x;
/** The sheet, with the scale under it. */ export const SHEET = { x: -5, y: -8, w: stationX(Z1) + 10, h: HALF * 2 + 10, scale: 8 };
/** What is worth drawing from above, as what, and what lies on top of what. The boards and mats come after the pans, because they lie over them. */
const DRAW = { quay: ['floor', 0], bank: ['floor', 0], stage: ['stage', 1], stairs: ['steps', 1], wall: ['wall', 3], blastwall: ['wall', 3], transformer: ['mass', 2], windpump: ['mass', 2], rick: ['pile', 2], cell: ['mass', 2], board: ['mass', 3], kerb: ['bit', 2] }, OVER = { boards: 'boards', mat: 'boards', cell: 'mass' };
/** The ways out: what shuts each of them. The gate of a section leads to the next. */ export const DOORS = { panfield: ['gate'], cellhouse: ['gate'], switchyard: ['gate'] };
const cls = (n, c) => { if (n._k !== c) { n._k = c; n.setAttribute('class', c); } }, attr = (n, k, v) => { const q = `_a${k}`; if (n[q] !== v) { n[q] = v; n.setAttribute(k, String(v)); } }, show = (n, on) => { const v = on ? '' : 'none'; if (n.style.display !== v) n.style.display = v; };
/** Overhead, or the lintel of a door: not on a plan of the floor. */ const over = (c) => c.kind !== 'stage' && c.kind !== 'mat' && c.c[1] - (c.s?.[1] ?? c.h ?? 0) / 2 > SD + 2;
const rect = (car, [x0, z0, x1, z1], c) => svg('rect', { x: r(stationX(car.at[2] + z1)), y: r(stationY(car.at[0] + x0)), width: r(z1 - z0), height: r(x1 - x0), class: c }), boxOf = (c) => [c.c[0] - c.s[0] / 2, c.c[2] - c.s[2] / 2, c.c[0] + c.s[0] / 2, c.c[2] + c.s[2] / 2];
const at = (car, x, z) => `${r(stationX(car.at[2] + z))} ${r(stationY(car.at[0] + x))}`;

function section(car) {
  const [W, , L] = car.size, g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id }), list = [];
  for (const c of car.colliders) { const d = DRAW[c.kind]; if (d && c.s && !over(c)) list.push([d[1], rect(car, boxOf(c), d[0])]); }
  g.append(rect(car, [-W / 2, -L / 2, W / 2, L / 2], 'hull'), ...list.sort((a, b) => a[0] - b[0]).map((e) => e[1])); const door = (n, id, c) => { const d = car.colliders.find((k) => k.name === n); if (!d) return; const b = boxOf(d), t = Math.max(0, 1.6 - d.s[2]) / 2; b[1] -= t; b[3] += t; const q = rect(car, b, c); q.setAttribute('data-door', id); g.append(q); };
  for (const n of DOORS[car.id] ?? []) door(n, `${car.id}/${n}`, 'gate'); return g;
}
/** A bar as strokes: what lies on its insulators, and what goes overhead. */
function copper(car, d) { let low = '', up = ''; for (let i = 0; i + 1 < d.pts.length; i++) { const s = `M${at(car, ...d.pts[i])}L${at(car, ...d.pts[i + 1])}`; if (d.over?.includes(i)) up += s; else low += s; } return svg('g', { class: 'bar', 'data-bar': `${car.id}/${d.id}` }, svg('path', { d: low, class: 'edge' }), svg('path', { d: low, class: 'low' }), up ? svg('path', { d: up, class: 'up' }) : null); }
/** The Charge: a frame of jars twenty metres long, drawn with its face to the right. */
const battery = () => svg('g', { class: 'pm', 'data-car': 'charge' }, svg('rect', { x: -2.6, y: -10, width: 5.2, height: 20 }), svg('path', { d: 'M-2.600 -6H2.600M-2.600 -2H2.600M-2.600 2H2.600M-2.600 6H2.600', class: 'jars' }), svg('circle', { cx: 3, r: 2, class: 'lamp' }));

/** opts: {boss: the Charge is in the beds (where it hangs comes from markStation), scale} */
export function stationPlan({ boss = false, scale = false } = {}) {
  const s = svg('svg.schem.station', { viewBox: `${SHEET.x} ${SHEET.y} ${r(SHEET.w)} ${r(SHEET.h + (scale ? SHEET.scale : 0))}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }); s.pans = new Map(); s.bars = new Map(); s.plates = new Map(); s.motors = new Map(); s.salt = [];
  for (const c of cars) s.append(section(c)); for (const c of cars) for (const d of c.pans) { const n = rect(c, d.box, `pan ${d.rest}`); n.setAttribute('data-pan', `${c.id}/${d.id}`); s.pans.set(`${c.id}/${d.id}`, n); s.append(n); }
  for (const c of cars) for (const k of c.colliders) if (OVER[k.kind] && k.s) s.append(rect(c, boxOf(k), OVER[k.kind])); s.stand = svg('g', { class: 'pillars' }); s.append(s.stand);
  /* what the motors move */ for (const c of cars) for (const m of c.motors) { const k = c.colliders.find((q) => q.name === m.collider), b = boxOf(k), t = Math.max(0, 1.6 - k.s[2]) / 2; b[1] -= t; b[3] += t; const n = rect(c, b, `motor ${m.kind}`); n.setAttribute('data-motor', `${c.id}/${m.id}`); s.motors.set(`${c.id}/${m.id}`, n); s.append(n); }
  for (const c of cars) for (const d of c.bars) { const n = copper(c, d); s.bars.set(`${c.id}/${d.id}`, n); s.append(n); }
  if (boss) { const c = cars.at(-1); s.append(svg('path', { class: 'ring', d: `M${c.charge.ring.pts.map(([x, z]) => at(c, x, z)).join('L')}Z` })); s.boss = battery(); attr(s.boss, 'transform', `translate(${at(c, ...c.charge.home)}) rotate(180)`); s.append(s.boss); }
  /* round ones on the bars, square ones on the standpipes */ for (const c of cars) for (const [key, list] of [['bar', c.bars], ['pipe', c.pipes]]) for (const d of list) { const g = svg('g', { class: `${key === 'bar' ? 'breaker' : 'standpipe'} ready`, [`data-${key === 'bar' ? 'breaker' : 'pipe'}`]: `${c.id}/${d.id}` }); for (const n of d.panels.filter((_, i) => key === 'bar' || !i)) { const p = c.markers.find((m) => m.name === n)?.p; if (!p) continue; const x = r(stationX(c.at[2] + p[2])), y = r(stationY(c.at[0] + p[0])); g.append(key === 'bar' ? svg('circle', { cx: x, cy: y, r: 1.5 }) : svg('rect', { x: r(x - 1.4), y: r(y - 1.4), width: 2.8, height: 2.8 })); } s.plates.set(`${c.id}/${d.id}`, g); s.append(g); }
  const t = svg('g.scale'); for (const c of cars) t.append(svg('text', { x: r(stationX(c.at[2] + c.size[2] / 2) + 1), y: r(stationY(-c.size[0] / 2) - 2), text: c.name, class: `nm nm-${c.id}`, 'data-name': c.id })); if (scale) { const y = HALF * 2 + 2.4, end = r(stationX(Z1)); for (let m = 0; m <= end; m += 20) t.append(svg('path', { d: `M${m} ${y}v${m % 100 ? 1 : 1.8}` })); t.append(svg('path', { d: `M0 ${y}H${end}` })); for (const m of [0, 100, 200]) t.append(svg('text', { x: m, y: y + 5, text: `${m} m`, class: 'num' })); } s.append(t);
  s.goal = svg('path', { class: 'goal', d: 'M0 -3.200L3.200 0L0 3.200L-3.200 0Z', style: 'display:none' }); s.you = svg('g', { class: 'you', style: 'display:none' }, svg('circle', { r: 3.4, class: 'halo' }), svg('path', { d: 'M0 -2.600L1.700 1.700L0 .8L-1.700 1.700Z' })); s.append(s.goal, s.you); return s;
}
const put = (n, p, turn = '') => { show(n, !!p); if (p) attr(n, 'transform', `translate(${r(stationX(p.z))} ${r(stationY(p.x))})${turn}`); };
/**
 * What moves, in world metres. pos: the player, null hides them; goal: where the objective is; pans, bars, pipes, motors, pillars: the lists of ctx.convoyArt; soon: 'section/pan' of those that are about to go live; boss: {pos, yaw} of the Charge;
 * section: the id of the one the player is in, drawn in orange; open: 'section/door' of those that stand open.
 */
export function markStation(s, { pos = null, yaw = 0, goal = null, pans = null, bars = null, pipes = null, motors = null, pillars = null, soon = null, boss = null, section: id = null, open = null } = {}) {
  /* turned by a quarter, as the plan is */ const turn = (a) => ` rotate(${r(90 - (a * 180) / Math.PI)})`; put(s.you, pos, turn(yaw)); put(s.goal, goal); if (s.boss && boss) put(s.boss, boss.pos, ` rotate(${r(-(boss.yaw * 180) / Math.PI)})`);
  for (const g of (s.halls ??= [...s.querySelectorAll('.car')])) cls(g, `car car-${g.dataset.car}${g.dataset.car === id ? ' on' : ''}`); for (const g of (s.names ??= [...s.querySelectorAll('.nm')])) cls(g, `nm nm-${g.dataset.name}${g.dataset.name === id ? ' here' : ''}`); for (const g of (s.gates ??= [...s.querySelectorAll('.gate')])) cls(g, `gate${open?.includes(g.dataset.door) ? ' open' : ''}${g.dataset.door.split('/')[0] === id ? ' next' : ''}`);
  for (const p of pans ?? []) { const k = `${p.platform}/${p.id}`, n = s.pans.get(k); if (n) cls(n, `pan ${p.state}${p.held ? ' held' : ''}${soon?.has(k) && p.state !== 'live' ? ' soon' : ''}`); }
  for (const b of bars ?? []) { const k = `${b.platform}/${b.id}`, n = s.bars.get(k), q = s.plates.get(k); if (n) cls(n, `bar ${b.state}`); if (q) cls(q, `breaker ${b.state}${b.locked ? ' locked' : ''}`); }
  for (const w of pipes ?? []) { const q = s.plates.get(`${w.platform}/${w.id}`); if (q) cls(q, `standpipe ${w.state}${w.locked ? ' locked' : ''}`); } for (const m of motors ?? []) { const n = s.motors.get(`${m.platform}/${m.id}`); if (n) cls(n, `motor ${m.kind} ${m.state}`); }
  if (pillars) { let i = 0; for (const q of pillars) { let n = s.salt[i]; if (!n) { n = s.salt[i] = svg('rect', { x: -1, y: -1, width: 2, height: 2 }); s.stand.append(n); } i++; put(n, q.pos); } for (; i < s.salt.length; i++) show(s.salt[i], false); }
}
const carOf = (id) => cars.find((c) => c.id === id);
/** The section the player is in: by the platform under them, or by how far across the fields they are. */
export function stationAt(ctx) { const b = ctx.player.body, id = b.platform?.id; return carOf(id)?.id ?? cars.find((c) => Math.abs(b.pos.z - c.at[2]) <= c.size[2] / 2)?.id ?? null; }
/** Where the Charge is and which way its face looks (as a turn on the plan, 0 ahead). */
export function chargeAt(B) { const c = B?.center; if (!c) return null; const e = B.eyes ? _e.copy(B.eyes).sub(c) : _e.set(0, 0, 1); return { pos: c, yaw: Math.hypot(e.x, e.z) > 0.3 ? Math.atan2(-e.x, -e.z) : Math.PI }; }
/** Read everything from the game. The objective is the mission's, not the marker's, which is gone while the game is paused. */
export function trackStation(s, ctx) {
  const p = ctx.player, A = ctx.convoyArt, g = ctx.mission.goal, P = g && g.show !== false ? ctx.convoy.get(g.platform) : null, open = Object.entries(DOORS).flatMap(([id, l]) => l.filter((n) => ctx.convoy.get(id)?.collider?.(n)?.enabled === false).map((n) => `${id}/${n}`)), soon = new Set(); for (const c of cars) for (const d of A.danger?.(c.id) ?? []) if (d.kind === 'live' && d.t > 0) soon.add(`${c.id}/${d.id}`);
  markStation(s, { pos: p.body.pos, yaw: p.yaw, goal: P && g.pos ? P.toWorld(g.pos, _p) : null, pans: A.pans?.list, bars: A.bars?.list, pipes: A.pipes?.list, motors: A.motors?.list, pillars: A.pans?.pillars, soon, boss: chargeAt(ctx.charge), section: stationAt(ctx), open });
}
