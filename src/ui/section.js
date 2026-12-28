// Number One Pit from the side, drawn from the level data: a mine is drawn as a section. Four districts, each standing lower than the last, the shaft with its cage on the left, the belts, the props, the way out of each.
// Same sheet as the elevation of the tower: ahead (-Z) is to the right.
import { Vector3 } from 'three'; import { CAGE, LAYOUT, PD, ST } from '../world/layout.js'; import { svg } from './dom.js';
const Z0 = 104, TOP = 40, SQUASH = [30, 0.22] /* above the shaft station there is nothing but shaft: it is drawn shorter than it is */, r = (v) => Math.round(v * 100) / 100, _p = new Vector3();
/** World metres to the sheet. */
export const pitX = (worldZ) => Z0 - worldZ;
export const pitY = (worldY) => TOP - (worldY > SQUASH[0] ? SQUASH[0] + (worldY - SQUASH[0]) * SQUASH[1] : worldY);
const box = (z0, z1, y0, y1, cls) => svg('rect', { x: r(pitX(z1)), y: r(pitY(y1)), width: r(z1 - z0), height: r(pitY(y0) - pitY(y1)), class: cls });
/** What is solid and lies between the player and the next thing, as what. */
const DRAW = { deck: 'mass', bench: 'mass', roof: 'mass', pillar: 'pillar', bulkhead: 'airdoor' };
/** The way out of each district. The last one has none but the cage. */
export const GATES = { landing: 'gate', beltroad: 'gate', rooms: 'face_door' };
const cls = (n, c) => { if (n._k !== c) { n._k = c; n.setAttribute('class', c); } };
const LANDING = LAYOUT.cars6[0], TOP_OF_SHAFT = LANDING.at[1] + PD + ST * CAGE.level + CAGE.rise;
/** How far below the head of the shaft one comes into a district, in metres. */
export const depthOf = (car) => Math.round(TOP_OF_SHAFT - (car.at[1] + PD + ST * car.in));

function district(car, last) {
  const [, , L] = car.size, [, cy, cz] = car.at, g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id }), at = (z0, z1, y0, y1, c) => box(cz + z0, cz + z1, cy + y0, cy + y1, c);
  const solid = car.colliders.filter((c) => DRAW[c.kind] && c.name !== 'shaft_top'), top = Math.max(...solid.filter((c) => c.kind === 'roof').map((c) => c.c[1] + c.s[1] / 2)); g.append(at(-L / 2, L / 2, 0, top, 'hull')); const seen = new Set();
  for (const c of [...solid, ...car.colliders.filter((q) => q.name === 'brow')]) { const s = [c.c[2] - c.s[2] / 2, c.c[2] + c.s[2] / 2, c.c[1] - c.s[1] / 2, c.c[1] + c.s[1] / 2].map(r), k = s.join(); if (seen.has(k)) continue; /* what stands abreast is one thing from here */ seen.add(k); g.append(at(...s, DRAW[c.kind] ?? 'mass')); }
  for (const c of car.colliders) if (c.run) g.append(svg('path', { d: `M${r(pitX(cz + c.run[0]))} ${r(pitY(cy + c.run[1]))}L${r(pitX(cz + c.run[2]))} ${r(pitY(cy + c.run[3]))}`, class: 'steps' }));
  const d = car.colliders.find((c) => c.name === GATES[car.id]); if (d) { const n = at(d.c[2] - 0.8, d.c[2] + 0.8, d.c[1] - d.s[1] / 2, d.c[1] + d.s[1] / 2, 'gate'); n.setAttribute('data-door', car.id); g.append(n); }
  g.append(svg('text', { x: r(pitX(cz + L / 2) + (car === LANDING ? 6 : 1)), y: r(pitY(cy + top) - 1.6), text: last ? 'The Face' : car.name, class: 'nm' })); return g;
}
/** A belt: a line with chevrons that show which way it runs, or, for one that runs across the picture, its end. */
function belt(car, b) {
  const [, cy, cz] = car.at, y = pitY(cy + b.y), za = cz + b.pts[0][1], zb = cz + b.pts.at(-1)[1], x0 = pitX(za), x1 = pitX(zb), across = Math.abs(x1 - x0) < 1, g = svg('g', { class: 'strap', 'data-belt': `${car.id}/${b.id}` }), o = { g, across, def: b };
  if (across) g.append(svg('path', { d: `M${r(x0 - 1.4)} ${r(y)}H${r(x0 + 1.4)}`, class: 'line' }), svg('circle', { cx: r(x0), cy: r(y - 1.3), r: 0.8, class: 'chev' }));
  else { g.append(svg('path', { d: `M${r(x0)} ${r(y)}H${r(x1)}`, class: 'line' })); o.ways = [1, -1].map((s) => { const n = Math.max(2, Math.round((x1 - x0) / 14)); let q = ''; for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) * (x1 - x0)) / n; q += `M${r(x - 0.9 * s)} ${r(y - 2.7)}L${r(x + 0.9 * s)} ${r(y - 1.6)}L${r(x - 0.9 * s)} ${r(y - 0.5)}`; } return svg('path', { d: q, class: 'chev', style: s < 0 ? 'display:none' : '' }); }); g.append(...o.ways); if (b.end === 'breaker') g.append(svg('path', { d: `M${r(x1 - 1.2)} ${r(y - 1.6)}l1.200 1.600l1.200 -1.600V${r(y + 1.4)}h-2.400Z`, class: 'jaw' })); }
  return o;
}
/** A bay: the props that hold it, and the heap when it is down. */
function bay(car, b) {
  const [, cy, cz] = car.at, g = svg('g', { class: 'bay up', 'data-bay': `${car.id}/${b.id}` }), y0 = pitY(cy + b.floor), za = cz + b.rect[1], zb = cz + b.rect[3], m = (pitX(za) + pitX(zb)) / 2, road = b.kind === 'road';
  for (const n of b.props) { const c = car.colliders.find((q) => q.name === n), x = r(pitX(cz + c.c[2])); g.append(svg('path', { d: `M${x} ${r(y0)}V${r(pitY(cy + b.roof))}`, class: 'prop' })); }
  if (!b.bare) g.append(road ? box(za, zb, cy + b.floor, cy + b.roof, 'fallen') : svg('path', { d: `M${r(m - 2.6)} ${r(y0)}L${r(m - 1.2)} ${r(y0 - 1.9)}H${r(m + 1)}L${r(m + 2.6)} ${r(y0)}Z`, class: 'fallen' })); return g;
}

/** opts: {boss: Number One is at the face, scale: how deep each district lies} */
export function pitSection({ boss = false, scale = false } = {}) {
  const cars = LAYOUT.cars6, end = cars.at(-1), s = svg('svg.schem.pit', { viewBox: `-5 0 278 ${TOP + 7}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' }); for (const c of cars) s.append(district(c, c === end));
  s.straps = new Map(); s.bays = new Map(); for (const c of cars) { for (const b of c.bays) { const g = bay(c, b); s.bays.set(`${c.id}/${b.id}`, g); s.append(g); } for (const b of c.belts) { const o = belt(c, b); s.straps.set(`${c.id}/${b.id}`, o); s.append(o.g); } }
  /* the shaft goes up through everything */ const sz = LANDING.at[2] + CAGE.z, sy = LANDING.at[1] + PD + ST * CAGE.level; s.append(box(sz - 1.7, sz + 1.7, sy, TOP_OF_SHAFT + 6, 'shaft'), svg('path', { d: `M${r(pitX(sz))} ${r(pitY(TOP_OF_SHAFT + 6))}V${r(pitY(sy))}`, class: 'rope' })); s.cage = svg('rect', { x: r(pitX(sz) - 1.3), width: 2.6, height: 3, class: 'cage idle' }); s.cage.setAttribute('y', String(r(pitY(sy) - 3))); s.append(s.cage);
  if (boss) { const [, cy, cz] = end.at; s.boss = svg('g', { class: 'pm', 'data-car': 'numberone' }, box(cz - 33.5, cz - 31.5, cy + PD, cy + 10.4, 'face'), svg('circle', { cx: r(pitX(cz - 29.5)), cy: r(pitY(cy + 1.6)), r: 1.2 }), svg('path', { d: `M${r(pitX(cz - 31.5))} ${r(pitY(cy + 8.6))}l-6 1.600v-3.200Z`, class: 'beam' })); s.append(s.boss); }
  if (scale) { const g = svg('g.scale'); for (const c of cars) g.append(svg('text', { x: r(pitX(c.at[2] + c.size[2] / 2) + 1), y: r(pitY(c.at[1]) + 4.6), text: `${depthOf(c)} m down` })); s.append(g); }
  s.goal = svg('path', { class: 'goal', d: 'M0 -3.200L3.200 0L0 3.200L-3.200 0Z', style: 'display:none' }); s.you = svg('g', { class: 'you', style: 'display:none' }, svg('circle', { r: 3.2, class: 'halo' }), svg('path', { d: 'M-1.300 -1.900L2.200 0L-1.300 1.900Z' })); s.append(s.goal, s.you); return s;
}
const put = (n, p, turn = '') => { n.style.display = p ? '' : 'none'; if (p) n.setAttribute('transform', `translate(${r(pitX(p.z))} ${r(pitY(p.y))})${turn}`); };
/**
 * What moves, in world metres. pos: the player's feet, null hides them; goal: where the objective is, or null; cage: {y, state} or null; bays, belts, mains: the lists of ctx.convoyArt.props, belts and lights;
 * district: the one the player is in, drawn in orange; open: ids of the districts whose way out stands open.
 */
export function markPit(s, { pos = null, yaw = 0, goal = null, cage = null, bays = null, belts = null, mains = null, district: id = null, open = null } = {}) {
  put(s.you, pos && { z: pos.z, y: pos.y + 3.2 }, Math.cos(yaw) < 0 ? ' scale(-1 1)' : ''); put(s.goal, goal);
  const dark = new Set((mains ?? []).filter((m) => !m.on).map((m) => m.platform)); for (const g of (s.halls ??= [...s.querySelectorAll('.car')])) cls(g, `car car-${g.dataset.car}${g.dataset.car === id ? ' on' : ''}${dark.has(g.dataset.car) ? ' dark' : ''}`);
  for (const g of (s.gates ??= [...s.querySelectorAll('.gate')])) cls(g, `gate${open?.includes(g.dataset.door) ? ' open' : ''}${g.dataset.door === id ? ' next' : ''}`);
  const up = cage && cage.state !== 'hidden'; cls(s.cage, `cage${up ? '' : ' idle'}`); if (up) s.cage.setAttribute('y', String(r(pitY(cage.y) - 3)));
  for (const b of bays ?? []) { const g = s.bays.get(`${b.platform}/${b.id}`); if (g) cls(g, `bay ${b.state === 'warn' || b.state === 'falling' ? 'going' : b.state === 'up' ? 'up' : b.fall ? 'down' : 'bare'}`); }
  for (const b of belts ?? []) { const o = s.straps.get(`${b.platform}/${b.id}`); if (!o) continue; const run = b.state !== 'stopped' && b.dir ? Math.sign(b.dir) : 0; cls(o.g, `strap${run ? '' : ' still'}`); o.ways?.forEach((n, i) => { n.style.display = run === (i ? -1 : 1) ? '' : 'none'; }); }
}
/** The district the player is in: by the platform under them, or in the cage by how far they have come. */
export function districtAt(ctx) { const b = ctx.player.body, id = b.platform?.id; return LAYOUT.cars6.find((c) => c.id === id)?.id ?? LAYOUT.cars6.find((c) => Math.abs(b.pos.z - c.at[2]) <= c.size[2] / 2)?.id ?? null; }
/** Read everything from the game. The objective is the mission's, not the marker's, which is gone while the game is paused. */
export function trackPit(s, ctx) {
  const p = ctx.player, A = ctx.convoyArt, g = ctx.mission.goal, P = g && g.show !== false ? ctx.convoy.get(g.platform) : null, open = Object.entries(GATES).filter(([id, n]) => ctx.convoy.get(id)?.collider?.(n)?.enabled === false).map(([id]) => id), C = A.cage;
  const goal = P && g.pos ? P.toWorld(g.pos, _p) : null; if (goal) goal.y += 1.6; markPit(s, { pos: p.body.pos, yaw: p.yaw, goal, cage: C?.vehicle ? { y: C.vehicle.position.y, state: C.state } : null, bays: A.props?.bays, belts: A.belts?.list, mains: A.lights?.mains, district: districtAt(ctx), open });
}
