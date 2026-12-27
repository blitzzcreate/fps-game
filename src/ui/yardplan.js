// The yard from above, drawn from the level data like the trains: walls, gates, roads, and which way each set of points lies. Rear wall on the left, tower on the right.
import { LAYOUT } from '../world/layout.js'; import { svg } from './dom.js';
const Z0 = 104, HALF = 20, r = (v) => Math.round(v * 100) / 100;
/** What is worth drawing from above, and as what. */
const DRAW = { hut: 'solid', cabin: 'solid', parked: 'solid', towerleg: 'solid', relay: 'relay', buffer: 'buffer', dock: 'flat', catwalk: 'flat', stairs: 'flat', live: 'live', door: 'gate', sleepers: 'bit', railstack: 'bit', cabledrum: 'bit', crate: 'bit', console: 'relay', mast: 'bit' };
/** World metres to the sheet: along the yard to the right, the player's right is down. */
export const planX = (worldZ) => Z0 - worldZ;
export const planY = (worldX) => HALF + worldX;

function section(car) {
  const [W, , L] = car.size, [cx, , cz] = car.at, X = (z) => r(planX(cz + z)), Y = (x) => r(planY(cx + x)), g = svg('g', { class: `car car-${car.id}`, 'data-car': car.id });
  g.append(svg('rect', { x: X(L / 2), y: Y(-W / 2), width: L, height: W, class: 'hull' }));
  for (const c of car.colliders) { const cls = DRAW[c.kind]; if (!cls) continue; const [x, , z] = c.c; if (c.type === 'cyl') { g.append(svg('circle', { cx: X(z), cy: Y(x), r: c.r, class: cls })); continue; } const [w, , d] = c.s; g.append(svg('rect', { x: X(z + d / 2), y: Y(x - w / 2), width: r(d), height: r(w), class: cls })); }
  const line = (pts) => `M${pts.map(([x, z]) => `${X(z)} ${Y(x)}`).join('L')}`; for (const t of car.tracks) g.append(svg('path', { d: line(t.pts), class: 'road', 'data-track': `${car.id}/${t.id}` })); return g;
}

/** opts: {points: ctx.convoyArt.points, to show how they lie now (default: as they were built), scale, boss: mark the tower} */
export function yardPlan({ points = null, boss = false, scale = false } = {}) {
  const cars = LAYOUT.cars3, end = Z0 - (cars.at(-1).at[2] - cars.at(-1).size[2] / 2), s = svg('svg.schem.yard', { viewBox: `-21 -1 290 ${HALF * 2 + (scale ? 9 : 2)}`, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' });
  for (const c of cars) s.append(section(c));
  for (const c of cars) for (const p of c.points) {
    // The way that is set is drawn over the road in amber, and the set itself is a dot.
    const state = points?.state?.(c.id, p.id) ?? p.set ?? 0, t = c.tracks.find((q) => q.id === p.routes[state]), at = (q) => `${r(planX(c.at[2] + q[1]))} ${r(planY(q[0]))}`, [x, y] = at(p.at).split(' '); s.append(svg('g', { class: 'pts', 'data-points': `${c.id}/${p.id}`, 'data-state': String(state) }, svg('path', { d: `M${t.pts.map(at).join('L')}`, class: 'set' }), svg('circle', { cx: x, cy: y, r: 1.1, class: 'dot' })));
  }
  if (boss) { const t = cars.at(-1), x = planX(t.at[2] - 30.4), y = planY(0); s.append(svg('g', { class: 'car car-dispatch', 'data-car': 'dispatch' }, svg('circle', { cx: x, cy: y, r: 6.4 }), svg('circle', { cx: x, cy: y, r: 4.6 }), svg('path', { d: `M${x - 6.4} ${y}h-3M${x + 6.4} ${y}h1.200M${x} ${y - 6.4}v-3M${x} ${y + 6.4}v3` }))); }
  if (scale) { const g = svg('g.scale'), y = HALF * 2 + 2.4; for (let m = 0; m <= end; m += 20) g.append(svg('path', { d: `M${m} ${y}v${m % 100 ? 1 : 1.8}` })); g.append(svg('path', { d: `M0 ${y}H${end}` })); for (const m of [0, 100, 200]) g.append(svg('text', { x: m, y: y + 4.2, text: `${m} m` })); s.append(g); }
  const you = svg('g', { class: 'you', style: 'display:none' }, svg('path', { d: 'M0 -3.4L2.200 2.200L0 1L-2.200 2.200Z' })); s.append(you); s.you = you; return s;
}
/** Where the player stands and looks. pos null hides it. */
export function markYard(s, pos, yaw = 0) { if (!pos) { s.you.style.display = 'none'; return; } s.you.style.display = ''; /* the plan is the yard turned by a quarter: ahead (-Z) is to the right */ s.you.setAttribute('transform', `translate(${r(planX(pos.z))} ${r(planY(pos.x))}) rotate(${r(90 - (yaw * 180) / Math.PI)})`); }
