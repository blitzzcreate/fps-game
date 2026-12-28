// What the player looks at in the pit, and what is about to come down on them.
// The yield plate of a prop: which bay it lets down (drawn as a frame in the picture) and who stands under it. The amber plate on a belt's switch box: what turning the belt round would do.
// And the warning when the roof over the player has begun to give, with an arrow to the nearest way out.
import { Vector3 } from 'three'; import { bearing } from './geometry.js'; import { setText, svg, toggle } from './dom.js';
const _l = new Vector3(), _e = new Vector3(), _q = new Vector3(), _a = new Vector3(), _d = new Vector3(), _o = new Vector3();
const GIVING = /^(warn|falling)$/;

/** The plate of a prop in world space: its marker, or chest height at the prop. */
const plateAt = (ctx, q, out) => { const P = ctx.convoy.get(q.platform), m = P?.marker?.(`plate_${q.name}`)?.pos; return m ? P.toWorld(out.copy(m), out) : out.copy(q.pos).setY(q.pos.y + 1.3); };
/** The amber plate on a switch box: on the side of the box that faces whoever uses it. */
const boxAt = (ctx, b, out) => { const P = ctx.convoy.get(b.platform), n = b.def?.switch ?? P?.def?.belts?.find((d) => d.id === b.id)?.switch, m = P?.marker?.(n)?.pos, c = P?.collider?.(n)?.center; if (!m || !c) return null; _d.subVectors(m, c).setY(0).normalize().multiplyScalar(0.25); return P.toWorld(out.copy(c).add(_d), out); };
/**
 * {bay, prop} or {belt} whose plate is in the crosshair and could be shot now, or null. aim(ctx, eye, dir, at, limit) says how far off the crosshair a point is (dropsign.js).
 * A prop that has already let go does not count, nor does a belt that is not in use.
 */
export function pitInSight(ctx, eye, dir, aim) {
  if (ctx.convoy.train !== 6) return null; const A = ctx.convoyArt; let best = null, bs = 1;
  for (const q of A.props?.list ?? []) { if (q.state !== 'set') continue; const s = aim(ctx, eye, dir, plateAt(ctx, q, _q), bs); if (s < bs) { const bay = A.props.get(q.platform, q.bay); if (bay?.state === 'up') { bs = s; best = { bay, prop: q }; } } }
  for (const b of A.belts?.list ?? []) { if (b.state === 'stopped' && !b.locked) continue; const at = boxAt(ctx, b, _q); if (!at) continue; const s = aim(ctx, eye, dir, at, bs); if (s < bs) { bs = s; best = { belt: b }; } }
  return best;
}
const local = (ctx, e, P, out) => { e.platform ? e.platform.toWorld(e.pos, out) : out.copy(e.pos); return P.toLocal(out, out); };
/** Is a point in the frame of its district under a bay? */
const under = (b, floor, l) => l.x > b.rect[0] && l.x < b.rect[2] && l.z > b.rect[1] && l.z < b.rect[3] && l.y > floor - 0.6 && l.y < b.roof;
/** Everything section 18 says about a bay that the modules do not carry along: its floor, its bench. */
export const bayDef = (ctx, b) => ctx.convoy.get(b.platform)?.def?.bays?.find((d) => d.id === b.id) ?? b;
/** Is the player under this bay? */
export const overMe = (ctx, b) => { const o = ctx.convoyArt.props?.over?.(ctx.player.body.pos); return !!o && o.id === b.id && o.platform === b.platform; };
/** Number One is too big to be one of the robots: a pump under its bay, a boom stuck beside one, and in the last phase the drum under the king prop. */
function boss(ctx, b, floor, P) {
  const B = ctx.numberone; if (!B?.active || B.dying || b.platform !== 'face') return false; const l = B.targetParts ?? [], n = /^p(\d)$/.exec(b.id)?.[1]; if (n) return partUp(B, `pump_${n}`); if (b.id === 'k') return B.phase === 3 && !B.staggered;
  if (B.phase === 2) for (const k of l) { const q = B.rig?.at?.(k, _e); if (q && under(b, floor, P.toLocal(q, _e))) return true; } return false;
}
/** A pump can be buried whether or not its cover is open, as long as it runs. */
const partUp = (B, n) => B.phase === 1 && B.targets?.[n]?.alive !== false;
/** 'locked', 'under' (the player would be hit), 'hit' (something hostile is), or ''. */
export function bayState(ctx, b, prop) {
  if (prop?.locked) return 'locked'; if (overMe(ctx, b)) return 'under'; const P = ctx.convoy.get(b.platform), floor = bayDef(ctx, b).floor ?? 0; if (boss(ctx, b, floor, P)) return 'hit';
  for (const e of ctx.enemies.list ?? []) if (e.alive !== false && e.pos && under(b, floor, local(ctx, e, P, _e))) return 'hit'; return '';
}
/** Turning a belt round: 'locked', 'under' (the player rides it and would go into the breaker), 'hit' (it takes something hostile there), or ''. The breaker is always at the last point. */
export function beltState(ctx, b) {
  if (b.locked) return 'locked'; const P = ctx.convoy.get(b.platform), jaws = (b.want ?? b.dir) < 0 && !!P.collider?.(`breaker_${b.id}`); if (!jaws) return ''; if (ctx.player.body.belt?.def?.belt === b.id && ctx.player.body.platform === P) return 'under';
  for (const e of ctx.enemies.list ?? []) if (e.alive !== false && e.pos && P.beltAt?.(local(ctx, e, P, _e))?.def?.belt === b.id) return 'hit'; return '';
}
export const pitState = (ctx, at) => (at.belt ? beltState(ctx, at.belt) : bayState(ctx, at.bay, at.prop));
/** Title and small print. */
export function pitWords(ctx, at, state) {
  if (at.belt) { const b = at.belt, jaws = !!ctx.convoy.get(b.platform).collider?.(`breaker_${b.id}`); return state === 'locked' ? ['LOCKED', 'Not now'] : ['REVERSE THE BELT', state === 'under' ? 'Takes you to the breaker' : state === 'hit' ? 'Sends them to the breaker' : !jaws ? 'Runs the other way' : (b.want ?? b.dir) < 0 ? 'Towards the breaker' : 'Away from the breaker']; }
  const d = bayDef(ctx, at.bay); return state === 'locked' ? ['LOCKED', 'Not now'] : [d.kind === 'road' ? 'SHUT THE ROAD' : 'DROP THE ROOF', state === 'under' ? 'You are under it' : state === 'hit' ? 'On target' : d.bench ? 'Leaves a way up' : 'Nobody under it'];
}

/** Cut a loop of points in view space off at the near plane, so that a corner behind the player does not turn the picture inside out. */
export function clip(pts, near = 0.12) { const out = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length], ia = a.z < -near, ib = b.z < -near; if (ia) out.push(a); if (ia !== ib) out.push(a.clone().lerp(b, (-near - a.z) / (b.z - a.z))); }); return out; }
/** The bay as a frame over the picture: its floor filled, its roof a line. */
export class BayFrame {
  constructor(root) { this.floor = svg('path.floor'); this.roof = svg('path.top'); this.posts = svg('path.posts'); this.el = svg('svg.bayframe', { 'aria-hidden': 'true', style: 'display:none' }, this.posts, this.roof, this.floor); root.append(this.el); this.on = false; }
  hide() { if (this.on) { this.on = false; this.el.style.display = 'none'; } }
  /** red: the player is the one who would be hit; going: it is coming down now. */
  show(ctx, b, w, h, { red = false, going = false } = {}) {
    const P = ctx.convoy.get(b.platform), cam = ctx.camera, floor = bayDef(ctx, b).floor ?? 0; if (!P || !(w > 0)) return this.hide(); const f = h / 2 / Math.tan((cam.fov * Math.PI) / 360), [x0, z0, x1, z1] = b.rect, view = (x, y, z) => P.toWorld(new Vector3(x, y, z)).applyMatrix4(cam.matrixWorldInverse), at = (v) => `${(w / 2 + (v.x * f) / -v.z).toFixed(1)} ${(h / 2 - (v.y * f) / -v.z).toFixed(1)}`;
    const ring = (y) => [view(x0, y, z0), view(x1, y, z0), view(x1, y, z1), view(x0, y, z1)], lo = ring(floor + 0.04), hi = ring(b.roof - 0.04), loop = (l) => { const c = clip(l); return c.length > 2 ? `M${c.map(at).join('L')}Z` : ''; };
    this.floor.setAttribute('d', loop(lo)); this.roof.setAttribute('d', loop(hi)); this.posts.setAttribute('d', lo.map((a, i) => { const c = clip([a, hi[i]]); return c.length > 1 ? `M${at(c[0])}L${at(c[1])}` : ''; }).join('')); toggle(this.el, 'red', red); toggle(this.el, 'going', going); if (!this.on) { this.on = true; this.el.style.display = ''; }
  }
}

/** The nearest side of a bay that one can walk out of: {dx, dz} in the world, the direction to go. A side that is a wall does not count, unless they all are. */
export function wayOut(ctx, b) {
  const P = ctx.convoy.get(b.platform), p = ctx.player.body.pos, l = P.toLocal(p, _l), [x0, z0, x1, z1] = b.rect, sides = [[-1, 0, l.x - x0], [1, 0, x1 - l.x], [0, -1, l.z - z0], [0, 1, z1 - l.z]].sort((q, w) => q[2] - w[2]), from = _o.copy(p).setY(p.y + 0.9);
  const free = sides.find(([dx, dz, d]) => !ctx.physics.raycast(from, _a.set(dx, 0, dz), Math.max(0, d) + 0.8, { solidOnly: true })) ?? sides[0]; return { dx: free[0], dz: free[1] };
}
/** In the reticle: the roof over the player is coming down. */
export class RoofWarning {
  constructor(ctx, root) { this.ctx = ctx; this.arrow = svg('path.w', { d: 'M0 -176L30 -138H12V-116H-12V-138H-30Z' }); this.text = svg('text', { y: -196 }); this.el = svg('g.roofwarn', { style: 'display:none' }, svg('rect.plate', { x: -132, y: -222, width: 264, height: 36 }), this.arrow, this.text); root.append(this.el); this.bay = null; this.t = 0; }
  clear() { this.bay = null; this.t = 0; this.el.style.display = 'none'; }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = ctx.convoy.train === 6 && p.alive && ctx.game.state === 'playing' && !ctx.game.cinematic, b = live ? ctx.convoyArt.props?.over?.(p.body.pos) : null, on = !!b && GIVING.test(b.state); if (!on) { if (this.bay) this.clear(); return; }
    if (this.bay !== b) { this.bay = b; this.t = 0; this.el.style.display = ''; setText(this.text, 'THE ROOF IS COMING DOWN'); } if ((this.t -= dt) <= 0) { this.t = 0.08; this.way = wayOut(ctx, b); }
    this.arrow.setAttribute('transform', `rotate(${((bearing(this.way.dx, this.way.dz, p.viewYaw ?? p.yaw) * 180) / Math.PI).toFixed(1)})`);
  }
}
