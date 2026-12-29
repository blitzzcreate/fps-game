// The Cut from the side, drawn from the level data: a canal is drawn as a long section. Four sections stepping down to the sea, the pounds with their water where it really stands, the leaves of the gates, the paddles, the barges.
// Same sheet as the section of the pit: ahead (-Z) is to the right. Heights are drawn larger than lengths, as on every long section: a flight of locks is long and low.
import { Vector3 } from 'three'; import { CUT, LAYOUT, LOCK } from '../world/layout.js'; import { svg } from './dom.js';
const r = (v) => Math.round(v * 100) / 100, _p = new Vector3(), cars = LAYOUT.cars8, Z0 = cars[0].at[2] + cars[0].size[2] / 2, Z1 = cars.at(-1).at[2] - cars.at(-1).size[2] / 2;
/** How much larger. */ export const TALL = 1.5; const TOP = 9, SEA = 13;
/** World metres to the sheet. */
export const cutX = (z) => Z0 - z;
export const cutY = (y) => (TOP - y) * TALL;
/** width and height of the sheet */ export const SHEET = { x: -5, y: 0, w: cutX(Z1) + SEA + 6, h: cutY(-29.5) };
const box = (z0, z1, y0, y1, cls) => svg('rect', { x: r(cutX(z1)), y: r(cutY(y1)), width: r(z1 - z0), height: r(cutY(y0) - cutY(y1)), class: cls });
const cls = (n, c) => { if (n._k !== c) { n._k = c; n.setAttribute('class', c); } }, attr = (n, k, v) => { const q = `_a${k}`; if (n[q] !== v) { n[q] = v; n.setAttribute(k, String(v)); } }, show = (n, on) => { const v = on ? '' : 'none'; if (n.style.display !== v) n.style.display = v; };
/** The way out of each section. The last one has the sea. */
export const DOORS = { wharf: 'gate', flight: 'gate', dock: 'gate' };
/** What stands on the masonry, as what. */ const DRAW = { cabin: 'bit', roof: 'roof', pumpcase: 'bit', pillar: 'post' };
/** A side pond lies behind the lock it feeds: another pound of its section covers it. */ const aside = (car, p) => car.pounds.some((q) => q !== p && q.big && q.box[1] <= p.box[1] + 6 && q.box[3] >= p.box[3] - 1);

/** The masonry of a section as one outline: at every point along it as high as the highest quay there, on whichever side of the water. */
export function profile(car) {
  const L = car.size[2] / 2, q = car.colliders.filter((c) => c.s && c.kind === 'quay' && c.c[1] + c.s[1] / 2 > 0).map((c) => [c.c[2] - c.s[2] / 2, c.c[2] + c.s[2] / 2, c.c[1] + c.s[1] / 2]), cuts = [...new Set([-L, L, ...q.flatMap(([a, b]) => [a, b])].map(r))].filter((z) => z >= -L && z <= L).sort((a, b) => b - a), out = [];
  for (let i = 1; i < cuts.length; i++) { if (cuts[i - 1] - cuts[i] < 0.25) continue; const m = (cuts[i - 1] + cuts[i]) / 2, h = Math.max(0.4, ...q.filter(([a, b]) => a <= m && b >= m).map((x) => x[2])), last = out.at(-1); if (last && Math.abs(last[2] - h) < 0.05) last[1] = cuts[i]; else out.push([last ? last[1] : cuts[i - 1], cuts[i], h]); } return out;
}
function section(car) {
  const [, , L] = car.size, [, cy, cz] = car.at, g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id }), at = (z0, z1, y0, y1, c) => box(cz + z0, cz + z1, cy + y0, cy + y1, c), P = profile(car), seen = new Set(), x = (z) => r(cutX(cz + z)), y = (v) => r(cutY(cy + v));
  g.append(svg('path', { d: `M${x(L / 2)} ${y(-1.4)}${P.map(([a, b, h]) => `L${x(a)} ${y(h)}L${x(b)} ${y(h)}`).join('')}L${x(-L / 2)} ${y(-1.4)}Z`, class: 'hull' }));
  for (const c of car.colliders) { const k = DRAW[c.kind]; if (!k || !c.s) continue; const s = [c.c[2] - c.s[2] / 2, c.c[2] + c.s[2] / 2, c.c[1] - c.s[1] / 2, c.c[1] + c.s[1] / 2].map(r), key = s.join(); if (seen.has(key)) continue; /* what stands abreast is one thing from here */ seen.add(key); g.append(at(...s, k)); }
  const d = car.colliders.find((c) => c.name === DOORS[car.id]); if (d) { const n = at(d.c[2] - 0.9, d.c[2] + 0.9, d.c[1] - d.s[1] / 2, d.c[1] + d.s[1] / 2, 'gate'); n.setAttribute('data-door', car.id); g.append(n); } return g;
}
/** A pound: the hole in the stone, the water in it, and which way it is going. */
function pound(car, p) {
  const [, cy, cz] = car.at, far = aside(car, p), g = svg('g', { class: `pound ${p.rest}${far ? ' far' : ''}`, 'data-pound': `${car.id}/${p.id}` }), o = { g, p, cy, far, water: [], id: `${car.id}/${p.id}` };
  for (const [q, top] of [[p.box, p.high + LOCK.free], [p.culvert, p.roof], [p.channel, p.high + LOCK.free]]) { if (!q) continue; if (!far) g.append(box(cz + q[1], cz + q[3], cy + p.bed, cy + top, 'void')); const w = box(cz + q[1], cz + q[3], cy + p.bed, cy + p.high, 'water'), f = svg('path', { class: 'top' }); o.water.push({ w, f, top: cy + top, x0: r(cutX(cz + q[3])), x1: r(cutX(cz + q[1])) }); g.append(w, f); }
  const m = cutX(cz + (p.box[1] + p.box[3]) / 2); o.way = svg('path', { class: 'way', d: 'M-2.600 -1.300L0 1.300L2.600 -1.300' }); o.x = r(m); show(o.way, false); g.append(o.way); return o;
}
function level(o, y, state) {
  cls(o.g, `pound ${state}${o.far ? ' far' : ''}`); const bed = o.cy + o.p.bed; for (const q of o.water) { const v = r(cutY(Math.max(bed, Math.min(y, q.top)))); attr(q.w, 'y', v); attr(q.w, 'height', r(cutY(bed) - v)); attr(q.f, 'd', `M${q.x0} ${v}H${q.x1}`); show(q.f, y < q.top); }
  const go = state === 'falling' || state === 'rising'; show(o.way, go); if (go) attr(o.way, 'transform', `translate(${o.x} ${r(cutY(y) + (state === 'falling' ? 3 : -3))})${state === 'rising' ? ' scale(1 -1)' : ''}`);
}
/** A paddle: its plate where it hangs, and while it runs an arrow at the mouth of the race. One that runs across the picture is a ring. */
function paddle(car, d) {
  const [, cy, cz] = car.at, at = (n) => car.markers.find((m) => m.name === n)?.p ?? [0, 0, 0], p = at(d.panels[0]), v = at(d.valve), along = d.lane.dir[1] < -0.5, x = r(cutX(cz + v[2])), y = r(cutY(cy + v[1])), g = svg('g', { class: 'paddle shut', 'data-gate': `${car.id}/${d.id}` });
  g.append(svg('path', { d: `M${r(cutX(cz + p[2]))} ${r(cutY(cy + p[1] + 1.2))}v3.600`, class: 'rod' }), svg('circle', { cx: r(cutX(cz + p[2])), cy: r(cutY(cy + p[1] + 1.2)), r: 1.7, class: 'plate' }), along ? svg('path', { d: `M${x} ${y}h9m-3.200 -2.600l3.200 2.600l-3.200 2.600`, class: 'race' }) : svg('path', { d: `M${r(x - 2.6)} ${y}a2.600 2.600 0 1 0 5.200 0a2.600 2.600 0 1 0 -5.200 0M${r(x - 0.7)} ${y}h1.400`, class: 'race' })); return g;
}
function leaf(car, d) { const [, cy, cz] = car.at, c = car.colliders.find((q) => q.name === d.id), n = box(cz + c.c[2] - 0.7, cz + c.c[2] + 0.7, cy + c.c[1] - c.s[1] / 2, cy + c.c[1] + c.s[1] / 2, 'leaf'); n.setAttribute('data-leaf', `${car.id}/${d.id}`); return n; }
/** A barge from the side, or end on where she lies across. Its deck is at 0. */
function barge(id) { const K = LAYOUT.barges.find((b) => b.id === id), h = 1.2 * TALL, hull = (l) => `M${r(-l)} 0H${r(l)}L${r(l * 0.86)} ${h}H${r(-l * 0.86)}Z`, n = svg('path', { class: 'barge', 'data-barge': id }); n._d = [hull(K.size[2] / 2), hull(K.size[0] / 2)]; return n; }
/** The Receiver on its legs, with the jib up and its lamp. */
function receiver(car) {
  const [, cy, cz] = car.at, D = car.receiver, X = (z) => r(cutX(cz + z)), Y = (y) => r(cutY(cy + y)); if (!D) return null; const mz = car.markers.find((m) => m.name === 'jib_pivot')?.p[2] ?? 1;
  return svg('g', { class: 'pm', 'data-car': 'receiver' }, svg('path', { d: `M${X(11)} ${Y(5)}V${Y(0.4)}M${X(-11)} ${Y(5)}V${Y(0.4)}`, class: 'leg' }), svg('path', { d: `M${X(mz)} ${Y(8)}L${X(mz + 14)} ${Y(16)}M${X(mz)} ${Y(12.4)}L${X(mz + 14)} ${Y(16)}V${Y(12)}`, class: 'jib' }), svg('path', { d: `M${X(15)} ${Y(5.6)}H${X(-15)}V${Y(3.2)}H${X(14)}ZM${X(-4)} ${Y(5.6)}H${X(-12)}V${Y(10)}H${X(-4)}ZM${X(mz + 1.2)} ${Y(5.6)}H${X(mz - 1.2)}V${Y(12.4)}H${X(mz + 1.2)}Z` }), svg('circle', { cx: X(mz), cy: Y(11), r: 1.5, class: 'lamp' }));
}
/** Heights of the names: over whatever stands highest in the rear of each section. */ const NAME = { wharf: 6.4, flight: 4.8, dock: -0.9, harbour: -11.4 };

/** opts: {boss: the Receiver stands in the basin, scale: how far down each section lies} */
export function cutSection({ boss = false, scale = false } = {}) {
  const s = svg('svg.schem.cut', { viewBox: `${SHEET.x} ${SHEET.y} ${r(SHEET.w)} ${r(SHEET.h)}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }); s.pounds = new Map(); s.paddles = new Map(); s.barges = new Map(); s.leaves = new Map(); const y0 = cars.at(-1).at[1];
  /* the sea bed outside the gate, and the tide */ s.append(svg('path', { d: `M${r(cutX(Z1))} ${r(cutY(y0 - 1.4))}V${r(cutY(y0 + 0.4))}h${SEA}V${r(cutY(y0 - 1.4))}Z`, class: 'mud' })); s.sea = svg('rect', { x: r(cutX(Z1)), width: SEA, class: 'sea' }); s.append(s.sea); for (const c of cars) s.append(section(c));
  for (const c of cars) { for (const p of [...c.pounds].sort((a, b) => aside(c, a) - aside(c, b))) { const o = pound(c, p); s.pounds.set(o.id, o); s.append(o.g); } for (const d of c.leaves) { const n = leaf(c, d); s.leaves.set(`${c.id}/${d.id}`, n); s.append(n); } }
  if (boss && (s.boss = receiver(cars.at(-1)))) s.append(s.boss); for (const c of cars) for (const p of c.pounds) for (const f of p.floats) { const n = barge(f.id); s.barges.set(f.id, n); s.append(n); } for (const c of cars) for (const d of c.gates) { const g = paddle(c, d); s.paddles.set(`${c.id}/${d.id}`, g); s.append(g); }
  const t = svg('g.scale'); for (const c of cars) { const x = r(cutX(c.at[2] + c.size[2] / 2) + 1); t.append(svg('text', { x, y: r(cutY(NAME[c.id])), text: c.name, class: `nm nm-${c.id}`, 'data-name': c.id })); if (scale) t.append(svg('text', { x, y: r(cutY(NAME[c.id]) + 5), text: `${-Math.round(c.at[1])} m down` })); } if (scale) t.append(svg('text', { x: 0, y: r(SHEET.h - 2), text: 'Long section to the sea. Heights enlarged' })); s.append(t);
  s.goal = svg('path', { class: 'goal', d: 'M0 -3.200L3.200 0L0 3.200L-3.200 0Z', style: 'display:none' }); s.you = svg('g', { class: 'you', style: 'display:none' }, svg('circle', { r: 3.2, class: 'halo' }), svg('path', { d: 'M-1.300 -1.900L2.200 0L-1.300 1.900Z' })); s.append(s.goal, s.you);
  /* at rest until somebody says otherwise */ for (const c of cars) for (const p of c.pounds) { level(s.pounds.get(`${c.id}/${p.id}`), c.at[1] + p[p.rest], p.rest); for (const f of p.floats) float(s, f.id, c.at[2] + f.z, c.at[1] + p[p.rest] + LOCK.free, (f.ry * Math.PI) / 180); } tide(s, CUT.sea.high); return s;
}
const tide = (s, y) => { attr(s.sea, 'y', r(cutY(y))); attr(s.sea, 'height', r(Math.max(0, cutY(cars.at(-1).at[1] + 0.4) - cutY(y)))); };
function float(s, id, z, y, ry) { const n = s.barges.get(id); if (!n) return; attr(n, 'd', n._d[Math.abs(Math.sin(ry)) > 0.7 ? 1 : 0]); attr(n, 'transform', `translate(${r(cutX(z))} ${r(cutY(y))})`); }
const put = (n, p, turn = '') => { show(n, !!p); if (p) attr(n, 'transform', `translate(${r(Math.max(SHEET.x + 4, Math.min(SHEET.x + SHEET.w - 4, cutX(p.z))))} ${r(Math.max(4, Math.min(SHEET.h - 4, cutY(p.y))))})${turn}`); };
const GOING = { warn: 'going', running: 'going', spent: 'spent' };
/**
 * What moves, in world metres. pos: the player's feet, null hides them; goal: where the objective is; pounds, gates: the lists of ctx.convoyArt; barges: platforms; sea: its level;
 * section: the id of the one the player is in, drawn in orange; open: ids of the sections whose way out stands open; leaves: 'section/leaf' of the gates that stand open.
 */
export function markCut(s, { pos = null, yaw = 0, goal = null, pounds = null, gates = null, barges = null, sea = null, section: id = null, open = null, leaves = null } = {}) {
  put(s.you, pos && { z: pos.z, y: pos.y + 1.8 }, Math.cos(yaw) < 0 ? ' scale(-1 1)' : ''); put(s.goal, goal); if (Number.isFinite(sea)) tide(s, sea);
  for (const g of (s.halls ??= [...s.querySelectorAll('.car')])) cls(g, `car car-${g.dataset.car}${g.dataset.car === id ? ' on' : ''}`); for (const g of (s.names ??= [...s.querySelectorAll('.nm')])) cls(g, `nm nm-${g.dataset.name}${g.dataset.name === id ? ' here' : ''}`); for (const g of (s.gates ??= [...s.querySelectorAll('.gate')])) cls(g, `gate${open?.includes(g.dataset.door) ? ' open' : ''}${g.dataset.door === id ? ' next' : ''}`);
  for (const p of pounds ?? []) { const o = s.pounds.get(`${p.platform}/${p.id}`); if (o) level(o, o.cy + p.level, p.state); } for (const g of gates ?? []) { const n = s.paddles.get(`${g.platform}/${g.id}`); if (n) cls(n, `paddle ${GOING[g.state] ?? 'shut'}${g.locked ? ' locked' : ''}`); }
  for (const b of barges ?? []) { const n = s.barges.get(b.id); if (!n) continue; show(n, b.enabled !== false); if (b.enabled !== false) float(s, b.id, b.position.z, b.position.y, 2 * Math.atan2(b.quaternion.y, b.quaternion.w)); } if (leaves) for (const [k, n] of s.leaves) cls(n, `leaf${leaves.includes(k) ? ' open' : ''}`);
}
/** The section the player is in: by the platform under them, on a barge or in the water by how far along the Cut they are. */
export function cutAt(ctx) { const b = ctx.player.body, id = b.platform?.id; return cars.find((c) => c.id === id)?.id ?? cars.find((c) => Math.abs(b.pos.z - c.at[2]) <= c.size[2] / 2)?.id ?? null; }
/** Read everything from the game. The objective is the mission's, not the marker's, which is gone while the game is paused. */
export function trackCut(s, ctx) {
  const p = ctx.player, A = ctx.convoyArt, g = ctx.mission.goal, P = g && g.show !== false ? ctx.convoy.get(g.platform) : null, goal = P && g.pos ? P.toWorld(g.pos, _p) : null, shut = (id, n) => ctx.convoy.get(id)?.collider?.(n)?.enabled !== false; if (goal) goal.y += 1.6;
  markCut(s, { pos: p.body.pos, yaw: p.yaw, goal, pounds: A.pounds?.list, gates: A.gates?.list, barges: BOATS.map((id) => ctx.convoy.get(id)).filter(Boolean), sea: ctx.environment?.sea, section: cutAt(ctx), open: Object.entries(DOORS).filter(([id, n]) => !shut(id, n)).map(([id]) => id), leaves: cars.flatMap((c) => c.leaves.filter((d) => !shut(c.id, d.id)).map((d) => `${c.id}/${d.id}`)) });
}
const BOATS = LAYOUT.barges.map((b) => b.id);
