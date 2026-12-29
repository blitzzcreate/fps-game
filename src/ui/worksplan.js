// The ice works from above, drawn from the level data like the town: four sections along the mole, all at one level, so a plan says more than a section would. What counts is the state of the sheets: white ice, black water, holes, grit, and both kinds of plate.
// Sea gate on the left, engine house on the right: ahead (-Z) is to the right, the player's right is down.
import { Vector3 } from 'three'; import { LAYOUT, WD } from '../world/layout.js'; import { svg } from './dom.js';
const r = (v) => Math.round(v * 100) / 100, _p = new Vector3(), _e = new Vector3(), cars = LAYOUT.cars9, Z0 = cars[0].at[2] + cars[0].size[2] / 2, Z1 = cars.at(-1).at[2] - cars.at(-1).size[2] / 2, HALF = Math.max(...cars.map((c) => c.size[0])) / 2;
/** World metres to the sheet. */
export const worksX = (z) => Z0 - z;
export const worksY = (x) => HALF + x;
/** The sheet with the scale under it. */ export const SHEET = { x: -5, y: -7, w: worksX(Z1) + 10, h: HALF * 2 + 9, scale: 8 };
/** What is worth drawing from above, as what, and what lies on top of what. */
const DRAW = { quay: ['floor', 0], bank: ['floor', 0], lid: ['lid', 1], glaze: ['glaze', 1], stairs: ['steps', 1], slip: ['slip', 1], stage: ['stage', 6], boat: ['boat', 2], cabin: ['mass', 3], kiosk: ['mass', 3], pillar: ['mass', 3], pumpcase: ['mass', 3], coldwall: ['wall', 3], blockstack: ['pile', 3], block: ['bit', 3], header: ['main', 4] };
/** The ways out: what shuts each of them, and the last one of a section leads to the next. */
export const DOORS = { mole: ['gate'], tankroom: ['gate'], coldstore: ['door_tunnel', 'door_plant', 'gate'] };
const cls = (n, c) => { if (n._k !== c) { n._k = c; n.setAttribute('class', c); } }, attr = (n, k, v) => { const q = `_a${k}`; if (n[q] !== v) { n[q] = v; n.setAttribute(k, String(v)); } }, show = (n, on) => { const v = on ? '' : 'none'; if (n.style.display !== v) n.style.display = v; };
/** Overhead, or the lintel of a door: not on a plan of the floor. */ const over = (c) => c.c[1] - (c.s?.[1] ?? c.h ?? 0) / 2 > WD + 2 && c.kind !== 'stage';

function section(car) {
  const [W, , L] = car.size, [cx, , cz] = car.at, X = (z) => r(worksX(cz + z)), Y = (x) => r(worksY(cx + x)), g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id }), list = [];
  for (const c of car.colliders) {
    const d = DRAW[c.kind]; if (!d || over(c)) continue; const [x, , z] = c.c, round = c.type === 'cyl', way = c.way || c.def?.way; if (round) { list.push([d[1], svg('circle', { cx: X(z), cy: Y(x), r: c.r, class: d[0] })]); continue; }
    if (!c.s) continue; list.push([d[1] + (way ? 0.5 : 0), svg('rect', { x: X(z + c.s[2] / 2), y: Y(x - c.s[0] / 2), width: r(c.s[2]), height: r(c.s[0]), class: way ? 'way' : c.sea ? 'sea' : d[0] })]);
  }
  /* where the salt comes along */ const T = car.colliders.find((c) => c.name === 'conveyor'); if (T) list.push([5, svg('rect', { x: X(T.c[2] + T.s[2] / 2), y: Y(T.c[0] - T.s[0] / 2), width: r(T.s[2]), height: r(T.s[0]), class: 'conv' })]);
  g.append(svg('rect', { x: X(L / 2), y: Y(-W / 2), width: L, height: W, class: 'hull' }), ...list.sort((a, b) => a[0] - b[0]).map((e) => e[1]));
  for (const n of DOORS[car.id] ?? []) { const d = car.colliders.find((c) => c.name === n); if (!d) continue; const t = Math.max(1.6, d.s[2]); g.append(svg('rect', { x: X(d.c[2] + t / 2), y: Y(d.c[0] - d.s[0] / 2), width: r(t), height: r(d.s[0]), class: 'gate', 'data-door': `${car.id}/${n}` })); }
  return g;
}
const rect = (car, [x0, z0, x1, z1], c) => svg('rect', { x: r(worksX(car.at[2] + z1)), y: r(worksY(car.at[0] + x0)), width: r(z1 - z0), height: r(x1 - x0), class: c });
/** The Trustee: a tank on four runners with its press at the front, drawn with the front to the right. */
const trustee = () => svg('g', { class: 'pm', 'data-car': 'trustee' }, svg('path', { d: 'M-5 -3H5M-5 3H5', class: 'run' }), svg('rect', { x: -6, y: -2, width: 11, height: 4, rx: 2 }), svg('path', { d: 'M5 -3L7.400 0L5 3Z' }), svg('circle', { cx: 3.4, r: 1.7, class: 'lamp' }));

/** opts: {boss: the Trustee is on the pond (where it stands comes from markWorks), scale} */
export function worksPlan({ boss = false, scale = false } = {}) {
  const s = svg('svg.schem.works', { viewBox: `${SHEET.x} ${SHEET.y} ${r(SHEET.w)} ${r(SHEET.h + (scale ? SHEET.scale : 0))}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }); s.sheets = new Map(); s.plates = new Map(); s.pool = { hole: [], grit: [] };
  for (const c of cars) s.append(section(c)); for (const c of cars) for (const d of c.sheets) { const n = rect(c, d.box, `sheet ${d.rest}`); n.setAttribute('data-sheet', `${c.id}/${d.id}`); s.sheets.set(`${c.id}/${d.id}`, n); s.append(n); } s.holes = svg('g', { class: 'holes' }); s.grits = svg('g', { class: 'grits' }); s.append(s.holes, s.grits);
  /* what stands in a sheet or over it lies on top of it again */ for (const c of cars) for (const k of c.colliders) { if (!/^(kiosk|pillar)$/.test(k.kind) && !/^plinth_/.test(k.name ?? '')) continue; s.append(rect(c, [k.c[0] - k.s[0] / 2, k.c[2] - k.s[2] / 2, k.c[0] + k.s[0] / 2, k.c[2] + k.s[2] / 2], /^plinth_/.test(k.name) ? 'plinth' : 'mass')); }
  if (boss) { s.boss = trustee(); s.append(s.boss); }
  /* round ones on the mains, square ones on the hoppers */ for (const c of cars) { for (const d of c.colds) { const g = svg('g', { class: 'cold ready', 'data-cold': `${c.id}/${d.id}` }); for (const n of d.panels) { const p = c.markers.find((m) => m.name === n)?.p; if (p) g.append(svg('circle', { cx: r(worksX(c.at[2] + p[2])), cy: r(worksY(c.at[0] + p[0])), r: 1.5 })); } s.plates.set(`${c.id}/${d.id}`, g); s.append(g); }
    for (const h of c.hoppers) { const g = svg('g', { class: 'salt full', 'data-salt': `${c.id}/${h.id}` }, svg('circle', { r: h.fall[2], class: 'fall' }), svg('rect', { x: -1.4, y: -1.4, width: 2.8, height: 2.8 })); g._c = c; place(g, h.fall); s.plates.set(`${c.id}/${h.id}`, g); s.append(g); } }
  const t = svg('g.scale'); for (const c of cars) t.append(svg('text', { x: r(worksX(c.at[2] + c.size[2] / 2) + 1), y: r(worksY(-c.size[0] / 2) - 2), text: c.name, class: `nm nm-${c.id}`, 'data-name': c.id })); if (scale) { const y = HALF * 2 + 2.4, end = r(worksX(Z1)); for (let m = 0; m <= end; m += 20) t.append(svg('path', { d: `M${m} ${y}v${m % 100 ? 1 : 1.8}` })); t.append(svg('path', { d: `M0 ${y}H${end}` })); for (const m of [0, 100, 200]) t.append(svg('text', { x: m, y: y + 5, text: `${m} m`, class: 'num' })); } s.append(t);
  s.goal = svg('path', { class: 'goal', d: 'M0 -3.200L3.200 0L0 3.200L-3.200 0Z', style: 'display:none' }); s.you = svg('g', { class: 'you', style: 'display:none' }, svg('circle', { r: 3.4, class: 'halo' }), svg('path', { d: 'M0 -2.600L1.700 1.700L0 .8L-1.700 1.700Z' })); s.append(s.goal, s.you); return s;
}
function place(g, [x, z]) { attr(g, 'transform', `translate(${r(worksX(g._c.at[2] + z))} ${r(worksY(g._c.at[0] + x))})`); }
const put = (n, p, turn = '') => { show(n, !!p); if (p) attr(n, 'transform', `translate(${r(worksX(p.z))} ${r(worksY(p.x))})${turn}`); };
/** One mark for every hole or patch there is, taken from those already drawn. A floe is square. */
function marks(s, kind, layer, list) {
  const pool = s.pool[kind]; let n = 0; for (const { car, o, state = '' } of list) { let g = pool[n]; if (!g) { const c = svg('circle'), q = svg('rect'); g = pool[n] = svg('g', c, q); g.c = c; g.q = q; layer.append(g); } n++; show(g, true); cls(g, `${kind}${state ? ` ${state}` : ''}`); show(g.c, !o.rect); show(g.q, !!o.rect);
    if (o.rect) { const [x0, z0, x1, z1] = o.rect; attr(g.q, 'x', r(worksX(car.at[2] + z1))); attr(g.q, 'y', r(worksY(car.at[0] + x0))); attr(g.q, 'width', r(z1 - z0)); attr(g.q, 'height', r(x1 - x0)); } else { attr(g.c, 'cx', r(worksX(car.at[2] + o.z))); attr(g.c, 'cy', r(worksY(car.at[0] + o.x))); attr(g.c, 'r', r(o.r)); } } for (; n < pool.length; n++) show(pool[n], false);
}
const carOf = (id) => cars.find((c) => c.id === id), GOING = /^(warn|setting|falling)$/;
/**
 * What moves, in world metres. pos: the player, null hides them; goal: where the objective is; sheets, patches, colds, hoppers: the lists of ctx.convoyArt; boss: {pos, yaw} of the Trustee;
 * section: the id of the one the player is in, drawn in orange; open: 'section/door' of those that stand open.
 */
export function markWorks(s, { pos = null, yaw = 0, goal = null, sheets = null, patches = null, colds = null, hoppers = null, boss = null, section: id = null, open = null } = {}) {
  /* turned by a quarter, as the plan is */ const turn = (a) => ` rotate(${r(90 - (a * 180) / Math.PI)})`; put(s.you, pos, turn(yaw)); put(s.goal, goal); if (s.boss && boss) put(s.boss, boss.pos, ` rotate(${r(-(boss.yaw * 180) / Math.PI)})`);
  for (const g of (s.halls ??= [...s.querySelectorAll('.car')])) cls(g, `car car-${g.dataset.car}${g.dataset.car === id ? ' on' : ''}`); for (const g of (s.names ??= [...s.querySelectorAll('.nm')])) cls(g, `nm nm-${g.dataset.name}${g.dataset.name === id ? ' here' : ''}`); for (const g of (s.gates ??= [...s.querySelectorAll('.gate')])) cls(g, `gate${open?.includes(g.dataset.door) ? ' open' : ''}${g.dataset.door.split('/')[0] === id ? ' next' : ''}`);
  if (sheets) { const holes = []; for (const q of sheets) { const n = s.sheets.get(`${q.platform}/${q.id}`), car = carOf(q.platform); if (!n) continue; cls(n, `sheet ${q.state}${q.held ? ' held' : ''}`); for (const o of q.holes ?? []) holes.push({ car, o, state: o.state }); } marks(s, 'hole', s.holes, holes); }
  if (patches) marks(s, 'grit', s.grits, patches.map((o) => ({ car: carOf(o.platform), o })));
  for (const c of colds ?? []) { const n = s.plates.get(`${c.platform}/${c.id}`); if (n) cls(n, `cold ${GOING.test(c.state) ? 'going' : c.state}${c.locked ? ' locked' : ''}`); } for (const h of hoppers ?? []) { const n = s.plates.get(`${h.platform}/${h.id}`); if (!n) continue; cls(n, `salt ${GOING.test(h.state) ? 'going' : h.state}${h.locked ? ' locked' : ''}`); if (h.fall) place(n, h.fall); }
}
/** The section the player is in: by the platform under them, or by how far along the mole they are. */
export function worksAt(ctx) { const b = ctx.player.body, id = b.platform?.id; return carOf(id)?.id ?? cars.find((c) => Math.abs(b.pos.z - c.at[2]) <= c.size[2] / 2)?.id ?? null; }
/** Where the Trustee is and which way it faces (as a turn on the plan, 0 ahead): its eyes are at the front of it. */
export function trusteeAt(B) { const c = B?.center; if (!c) return null; const e = B.eyes ? _e.copy(B.eyes).sub(c) : _e.set(0, 0, -1); return { pos: c, yaw: Math.hypot(e.x, e.z) > 0.3 ? Math.atan2(-e.x, -e.z) : 0 }; }
/** Read everything from the game. The objective is the mission's, not the marker's, which is gone while the game is paused. */
export function trackWorks(s, ctx) {
  const p = ctx.player, A = ctx.convoyArt, g = ctx.mission.goal, P = g && g.show !== false ? ctx.convoy.get(g.platform) : null, open = Object.entries(DOORS).flatMap(([id, l]) => l.filter((n) => ctx.convoy.get(id)?.collider?.(n)?.enabled === false).map((n) => `${id}/${n}`));
  markWorks(s, { pos: p.body.pos, yaw: p.yaw, goal: P && g.pos ? P.toWorld(g.pos, _p) : null, sheets: A.sheets?.list, patches: A.sheets?.patches, colds: A.colds?.list, hoppers: A.hoppers?.list, boss: trusteeAt(ctx.trustee), section: worksAt(ctx), open });
}
