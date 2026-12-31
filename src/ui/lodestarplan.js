// The Lodestar from above, drawn from the level data like the minster: four sections in a line inside the hull of a ship. What counts is which steel is on: every coil by its state with how far it reaches, the plating it makes a floor of, the lanes its loose steel comes along, and the heaps it leaves.
// The stern on the left, the bow on the right: ahead (-Z) is to the right, the player's right is down.
import { Vector3 } from 'three'; import { LAYOUT } from '../world/layout.js'; import { svg } from './dom.js';
const r = (v) => Math.round(v * 100) / 100, _p = new Vector3(), _u = new Vector3(), cars = LAYOUT.cars12, Z0 = cars[0].at[2] + cars[0].size[2] / 2, Z1 = cars.at(-1).at[2] - cars.at(-1).size[2] / 2, HALF = Math.max(...cars.map((c) => c.size[0])) / 2;
/** World metres to the sheet. */
export const shipX = (z) => Z0 - z;
export const shipY = (x) => HALF + x;
/** The sheet, with the scale under it. The hull goes on past the last section to the stem. */ export const SHEET = { x: -10, y: -8, w: shipX(Z1) + 34, h: HALF * 2 + 11, scale: 8 };
/** What is worth drawing from above, as what, and what lies on top of what. */
const DRAW = { landing: ['loft', 1], stage: ['stage', 2], dais: ['stage', 2], hatch: ['shade', 3], roof: ['shade', 3], stairs: ['steps', 4], wall: ['wall', 5], well: ['wall', 5], bulwark: ['wall', 5], container: ['mass', 4], cabledrum: ['mass', 4], coaming: ['edge', 4], buoy: ['buoy', 6], machinery: ['bit', 4], cover: ['bit', 4], pen: ['bit', 4], leg: ['bit', 4], ladder: ['rung', 6] };
/** The ways out: what shuts each of them. */ export const DOORS = { afterdeck: ['gate'], wreckhold: ['gate'], cabletier: ['gate'] };
const cls = (n, c) => { if (n._k !== c) { n._k = c; n.setAttribute('class', c); } }, attr = (n, k, v) => { const q = `_a${k}`; if (n[q] !== v) { n[q] = v; n.setAttribute(k, String(v)); } }, show = (n, on) => { const v = on ? '' : 'none'; if (n.style.display !== v) n.style.display = v; };
const rect = (car, [x0, z0, x1, z1], c) => svg('rect', { x: r(shipX(car.at[2] + z1)), y: r(shipY(car.at[0] + x0)), width: r(z1 - z0), height: r(x1 - x0), class: c }), at = (car, x, z) => `${r(shipX(car.at[2] + z))} ${r(shipY(car.at[0] + x))}`;
/** From above, and never thinner than one can see. */ const boxOf = (c, least = 0) => { const w = Math.max(c.s[0], least) / 2, d = Math.max(c.s[2], least) / 2; return [c.c[0] - w, c.c[2] - d, c.c[0] + w, c.c[2] + d]; };
/** The top of a doorway is not on a plan, nor is a wall that stands on something else. */ const over = (c) => /_top$|_\dt$/.test(c.name ?? '');
function shape(car, c, k) { if (c.r) return svg('circle', { cx: r(shipX(car.at[2] + c.c[2])), cy: r(shipY(car.at[0] + c.c[0])), r: r(c.r), class: k }); const n = rect(car, boxOf(c, k === 'edge' ? 0.7 : k === 'rung' ? 1.2 : 0), k); if (c.ry && Math.abs(Math.sin(c.ry * 2)) > 0.01) n.setAttribute('transform', `rotate(${r((-c.ry * 180) / Math.PI)} ${at(car, c.c[0], c.c[2])})`); return n; }
function section(car) {
  const [W, , L] = car.size, g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id }), list = []; for (const c of car.colliders) { const d = DRAW[c.kind]; if (d && (c.s || c.r) && !over(c)) list.push([d[1], shape(car, c, d[0])]); }
  g.append(rect(car, [-W / 2, -L / 2, W / 2, L / 2], `hull${car.hold ? ' deep' : ''}`), ...list.sort((a, b) => a[0] - b[0]).map((e) => e[1]));
  for (const n of DOORS[car.id] ?? []) { const d = car.colliders.find((k) => k.name === n); if (!d) continue; const q = rect(car, boxOf(d, 1.8), 'gate'); q.setAttribute('data-door', `${car.id}/${n}`); g.append(q); } return g;
}
/** The Lift from above: a round pot with four legs, and the gantry it travels on. */
const pot = () => svg('g', { class: 'pm', 'data-car': 'lift' }, svg('path', { d: 'M-5 -5L5 5M5 -5L-5 5', class: 'legs' }), svg('circle', { r: 4.6, class: 'back' }), svg('circle', { r: 2.7, class: 'face' }), svg('circle', { r: 1, class: 'core' }));
/** Bow and stern round the sections. */
const outline = () => { const w = shipX(Z1), m = HALF, a = 19, b = HALF + 0.8, k = shipX(cars.at(-1).at[2] + cars.at(-1).size[2] / 2); return `M4 ${m - a}C-4 ${m - a + 1} -8 ${m - 9} -8 ${m}S-4 ${m + a - 1} 4 ${m + a}L64 ${m + a + 2}H${r(k - 34)}C${r(k - 14)} ${m + a + 2} ${r(k - 10)} ${m + b} ${r(k)} ${m + b}H${r(w - 14)}C${r(w + 4)} ${m + b} ${r(w + 18)} ${m + 7} ${r(w + 22)} ${m}C${r(w + 18)} ${m - 7} ${r(w + 4)} ${m - b} ${r(w - 14)} ${m - b}H${r(k)}C${r(k - 10)} ${m - b} ${r(k - 14)} ${m - a - 2} ${r(k - 34)} ${m - a - 2}H64Z`; };

/** opts: {boss: the Lift is on the foredeck (where it is comes from markLodestar), scale: with metres under it} */
export function lodestarPlan({ boss = false, scale = false } = {}) {
  const s = svg('svg.schem.minster.lodestar', { viewBox: `${SHEET.x} ${SHEET.y} ${r(SHEET.w)} ${r(SHEET.h + (scale ? SHEET.scale : 0))}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }); s.coils = new Map(); s.steel = new Map(); s.lanes = new Map(); s.scrap = new Map(); s.append(svg('path', { class: 'ship', d: outline() })); for (const c of cars) s.append(section(c));
  /* a ring as far as a coil pulls, drawn under everything else that moves */ const rings = svg('g'), lanes = svg('g'), steel = svg('g'), loose = svg('g'), eyes = svg('g');
  for (const c of cars) {
    for (const q of c.plating) { const [x0, , z0, x1, , z1] = q.box, over_ = !!q.normal[1], t = over_ ? 0 : 1.5, n = rect(c, [Math.min(x0, (x0 + x1 - t) / 2), Math.min(z0, (z0 + z1 - t) / 2), Math.max(x1, (x0 + x1 + t) / 2), Math.max(z1, (z0 + z1 + t) / 2)], `plating off${over_ ? ' over' : ''}`); n._over = over_; s.steel.set(`${c.id}/${q.id}`, n); steel.append(n); }
    for (const d of c.coils) { const p = at(c, d.at[0], d.at[2]), ring = svg('circle', { r: d.reach, class: 'reach off', transform: `translate(${p})` }), eye = svg('g', { class: 'coil off', 'data-coil': `${c.id}/${d.id}`, transform: `translate(${p})` }, svg('circle', { r: 2.1 }), svg('path', { d: 'M-1.300 -1.300L1.300 1.300M1.300 -1.300L-1.300 1.300' })); s.coils.set(`${c.id}/${d.id}`, { ring, eye }); rings.append(ring); eyes.append(eye); }
    for (const d of c.scrap) { const o = c.coils.find((q) => q.id === d.coil), k = `${c.id}/${d.id}`, l = svg('path', { class: 'lane off', d: `M${at(c, d.at[0], d.at[2])}L${at(c, o.at[0], o.at[2])}` }), n = svg('path', { class: 'steel lying', d: 'M-1.100 -1.100H1.100V1.100H-1.100Z', transform: `translate(${at(c, d.at[0], d.at[2])})` }); s.lanes.set(k, l); s.scrap.set(k, n); lanes.append(l); loose.append(n); }
  }
  s.append(rings, steel, lanes, loose, eyes); if (boss) { const c = cars.at(-1), [x, z] = c.mainmagnet.home; s.boss = pot(); attr(s.boss, 'transform', `translate(${at(c, x, z)})`); s.append(s.boss); }
  const t = svg('g.scale'); for (const c of cars) t.append(svg('text', { x: r(shipX(c.at[2] + c.size[2] / 2) + 1), y: r(shipY(-HALF) - 3), text: c.name, class: `nm nm-${c.id}`, 'data-name': c.id })); if (scale) { const y = HALF * 2 + 3.4, end = r(shipX(Z1)); for (let m = 0; m <= end; m += 20) t.append(svg('path', { d: `M${m} ${y}v${m % 100 ? 1 : 1.8}` })); t.append(svg('path', { d: `M0 ${y}H${end}` })); for (const m of [0, 100, 200]) t.append(svg('text', { x: m, y: y + 5, text: `${m} m`, class: 'num' })); } s.append(t);
  s.goal = svg('path', { class: 'goal', d: 'M0 -3.200L3.200 0L0 3.200L-3.200 0Z', style: 'display:none' }); s.you = svg('g', { class: 'you', style: 'display:none' }, svg('circle', { r: 3.4, class: 'halo' }), svg('path', { d: 'M0 -2.600L1.700 1.700L0 .8L-1.700 1.700Z' })); s.append(s.goal, s.you); return s;
}
const put = (n, p, turn = '') => { show(n, !!p); if (p) attr(n, 'transform', `translate(${r(shipX(p.z))} ${r(shipY(p.x))})${turn}`); };
/**
 * What moves, in world metres. pos: the player, null hides them; ahead: which way they look, a direction; goal: where the objective is; coils, scrap: the lists of ctx.convoyArt; boss: where the Lift is;
 * section: the id of the one the player is in, drawn in orange; open: 'section/door' of those that stand open.
 */
export function markLodestar(s, { pos = null, ahead = null, goal = null, coils = null, scrap = null, boss = null, section: id = null, open = null } = {}) {
  put(s.you, pos, ahead ? ` rotate(${r((Math.atan2(ahead.x, -ahead.z) * 180) / Math.PI + 90)})` : ''); put(s.goal, goal); if (s.boss && boss) put(s.boss, boss);
  for (const g of (s.halls ??= [...s.querySelectorAll('.car')])) cls(g, `car car-${g.dataset.car}${g.dataset.car === id ? ' on' : ''}`); for (const g of (s.names ??= [...s.querySelectorAll('.nm')])) cls(g, `nm nm-${g.dataset.name}${g.dataset.name === id ? ' here' : ''}`); for (const g of (s.gates ??= [...s.querySelectorAll('.gate')])) cls(g, `gate${open?.includes(g.dataset.door) ? ' open' : ''}${g.dataset.door.split('/')[0] === id ? ' next' : ''}`);
  for (const c of coils ?? []) { const n = s.coils.get(`${c.platform}/${c.id}`); if (!n) continue; const k = `${c.state}${c.locked ? ' locked' : ''}${c.platform === id ? ' here' : ''}`; cls(n.eye, `coil ${k}`); cls(n.ring, `reach ${k}`); for (const q of cars.find((x) => x.id === c.platform).plating) if (q.coil === c.id) { const m = s.steel.get(`${c.platform}/${q.id}`); cls(m, `plating ${c.state}${m._over ? ' over' : ''}`); } }
  for (const q of scrap ?? []) { const k = `${q.platform}/${q.id}`, n = s.scrap.get(k), D = cars.find((x) => x.id === q.platform), c = D?.coils.find((x) => x.id === q.coil); if (!n || !c) continue; const st = coils?.find((x) => x.platform === q.platform && x.id === q.coil)?.state; cls(n, `steel ${q.state}`); cls(s.lanes.get(k), `lane ${q.state === 'flying' || (st === 'warn' && q.state !== 'held') ? 'on' : 'off'}`); const p = q.state === 'held' || q.state === 'falling' ? c.at : q.state === 'heap' ? c.foot : q.at?.isVector3 ? q.at.toArray() : D.scrap.find((x) => x.id === q.id).at; attr(n, 'transform', `translate(${at(D, p[0], p[2])})`); }
}
const carOf = (id) => cars.find((c) => c.id === id);
/** The section the player is in: by the platform under them, or by how far forward they are. */
export function shipAt(ctx) { const b = ctx.player.body, id = b.platform?.id; return carOf(id)?.id ?? cars.find((c) => Math.abs(b.pos.z - c.at[2]) <= c.size[2] / 2)?.id ?? null; }
/** Which way somebody looks, seen from above, also when they stand on a wall: whoever looks up it has the wall in front of them. */
export function headOf(p, out = _u) { const f = p.forward; if (Math.hypot(f.x, f.z) > 0.25 || !p.up || p.up.y > 0.9) return out.copy(f); return out.copy(p.up).multiplyScalar(f.y > 0 ? -1 : 1); }
/** Read everything from the game. The objective is the mission's, not the marker's, which is gone while the game is paused. */
export function trackLodestar(s, ctx) {
  const p = ctx.player, A = ctx.convoyArt, g = ctx.mission.goal, P = g && g.show !== false ? ctx.convoy.get(g.platform) : null, on = ctx.convoy.train === 12, open = Object.entries(DOORS).flatMap(([k, l]) => l.filter((n) => ctx.convoy.get(k)?.collider?.(n)?.enabled === false).map((n) => `${k}/${n}`));
  markLodestar(s, { pos: on ? p.body.pos : null, ahead: headOf(p), goal: P && g.pos ? P.toWorld(g.pos, _p) : null, coils: A.coils?.list, scrap: A.scrap?.list, boss: ctx.lift?.center ?? null, section: on ? shipAt(ctx) : null, open });
}
