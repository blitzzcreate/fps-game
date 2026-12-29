// Beside the crosshair while the player looks at a plate of the ice works (train 9). Round, on a brine main: a cold plate, which shuts the water. Square, on a hopper: salt, which opens the ice.
// A tick when a robot would be caught, a cross when the player would, a bar when there is nothing to be had from it. The small print says what it will do; the sheet or the circle is framed in the picture.
import { Vector3 } from 'three'; import { HOPPER, ICE, WD } from '../world/layout.js'; import { inHole } from '../core/ice.js'; import { damp } from '../core/math.js'; import { setText, svg, toggle } from './dom.js'; import { aim } from './dropsign.js'; import { clip } from './pitsign.js';
const _q = new Vector3(), _e = new Vector3(), _w = new Vector3(), _v = new Vector3(), DOWN = new Vector3(0, -1, 0), /** How far the runners stand out from the middle of the Trustee, more or less. */ HULK = 1.6;
/** Whom no hole drowns. */ const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer']);
const nameOf = (o, i) => o.def?.panels?.[i] ?? o.panels?.[i]?.marker?.name ?? null;
/** A plate in world space. Those of a hopper on the chain move with it, so its own node goes before the marker. */
export function plateAt(ctx, o, i, out) { const n = o.panels?.[i]?.root; if (n) { n.updateWorldMatrix?.(true, false); return out.setFromMatrixPosition(n.matrixWorld); } const P = ctx.convoy.get(o.platform), m = P?.marker?.(nameOf(o, i)); if (!m) return null; P.toWorld(m.pos, out); if (o.def?.fall && o.fall) { out.x += o.fall[0] - o.def.fall[0]; out.z += o.fall[1] - o.def.fall[1]; } return out; }

/** {kind: 'cold' | 'salt', o} whose plate is in the crosshair, whether or not it would answer, or null. Not one that has been hit already and is about to act. out.panel: which of its plates; out.dist: how far off. */
export function icePlateInSight(ctx, eye, dir, out = {}) {
  out.panel = null; out.dist = Infinity; if (ctx.convoy.train !== 9) return null; const A = ctx.convoyArt; let kind = null, best = null, bs = 1;
  const look = (k, o) => { if (!ctx.convoy.get(o.platform)?.enabled) return; const n = o.def?.panels?.length ?? o.panels?.length ?? 0; for (let i = 0; i < n; i++) { const p = plateAt(ctx, o, i, _q); if (!p) continue; const s = aim(ctx, eye, dir, p, bs); if (s < bs) { bs = s; best = o; kind = k; out.panel = nameOf(o, i); out.dist = eye.distanceTo(p); } } };
  for (const c of A.colds?.list ?? []) if (c.state !== 'warn' && c.state !== 'setting' && sheetOf(ctx, c)?.state !== 'freezing') look('cold', c); for (const h of A.hoppers?.list ?? []) if (h.state !== 'warn' && h.state !== 'falling') look('salt', h); return best ? { kind, o: best } : null;
}
export const sheetOf = (ctx, c) => ctx.convoyArt.sheets?.get?.(c.platform, c.sheet ?? c.def?.sheet) ?? null;
const feet = (P, e, out) => { e.platform ? e.platform.toWorld(e.pos, out) : out.copy(e.pos); return P.toLocal(out, out); };
const alive = (ctx) => (ctx.enemies.list ?? []).filter((e) => e.alive !== false && e.pos);

/** In the water of a sheet that is about to set: anywhere in it, or in one of its holes if it is ice already. */
const inWater = (s, l) => { const [x0, z0, x1, z1] = s.def.box; if (l.x < x0 || l.x > x1 || l.z < z0 || l.z > z1 || l.y > s.def.level - 0.1 || l.y < s.def.bed - 0.6) return false; return s.state !== 'ice' || s.holes.some((h) => h.state !== 'melt' && inHole(h, l.x, l.z)); };
/** {state, why} of a cold plate. state: 'locked' or 'spent' (a bar), 'under' (the player would be held), 'hit' (a robot would), or ''. */
export function coldState(ctx, c, panel) {
  if (c.locked || c.dead?.has?.(panel)) return { state: 'locked', why: 'locked' }; if (c.state === 'spent') return { state: 'spent', why: 'frozen' }; const s = sheetOf(ctx, c), P = ctx.convoy.get(c.platform); if (!s) return { state: '', why: 'road' }; const me = inWater(s, P.toLocal(ctx.player.body.pos, _e));
  /* swimming does not cost anything: one is put on top */ if (me && s.def.shallow) return { state: 'under', why: 'wading' }; for (const e of alive(ctx)) if (inWater(s, feet(P, e, _e))) return { state: 'hit', why: s.def.shallow ? 'holds' : 'freezes' }; return { state: '', why: me ? 'lifts' : s.state === 'ice' ? 'shuts' : 'road' };
}

/** Where a load would come down if its plate were shot now: [x, z, r] on its platform. A hopper on the chain goes on for as long as the warning lasts. */
export function landing(h, out = []) {
  const [x, z, R] = h.fall, L = h.def?.rail; out[0] = x; out[1] = z; out[2] = R; if (!L || !h.moving) return out; let best = Infinity, at = 0, k = 0; const seg = (i) => { const p = L[i % L.length], q = L[(i + 1) % L.length]; return [p, q, Math.hypot(q[0] - p[0], q[1] - p[1])]; };
  for (let i = 0; i < L.length; i++) { const [p, q, l] = seg(i), t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / (l * l))), d = Math.hypot(p[0] + (q[0] - p[0]) * t - x, p[1] + (q[1] - p[1]) * t - z); if (d < best - 1e-6) { best = d; at = i; k = t * l; } }
  let go = HOPPER.speed * HOPPER.warn + k; for (let n = 0; n < 9; n++) { const [p, q, l] = seg(at); if (go <= l) { out[0] = p[0] + ((q[0] - p[0]) * go) / l; out[1] = p[1] + ((q[1] - p[1]) * go) / l; return out; } go -= l; at++; } return out;
}
/** What lies under a circle: 'ice' (it goes through), 'grit' (it stays on top: glaze, a shallow sheet, a pond that is one block), 'water' or 'ground', and at what height on the platform. */
export function floorUnder(ctx, P, x, z) {
  const I = ctx.physics.ice, q = I?.at(P.toWorld(_w.set(x, WD, z), _w), {}); if (q) return { what: q.state === 'water' || q.hole ? 'water' : q.rec.def.shallow || q.rec.block ? 'grit' : 'ice', y: q.rec.def.level };
  const f = ctx.physics.raycast(P.toWorld(_w.set(x, WD + 3.5, z), _w), DOWN, 8, { solidOnly: true, salt: false, platforms: [P] }); return { what: f && I?.footing(f.point) ? 'grit' : 'ground', y: f ? f.point.y - P.position.y : WD };
}
/** From the plate to a hole in the ice, and how long after that something on the move still counts as caught, s. */ const LAND = HOPPER.warn + HOPPER.fall, OPENS = LAND + ICE.melt, AHEAD = 1.6;
/**
 * The Trustee under a hopper. Sitting in the middle: a coil that is still caked, right under the load. On its runners: it comes over the circle just after the ice has gone. vel: how fast it goes, in the world, or null.
 */
export function trusteeUnder(ctx, P, [x, z, R], vel = null) {
  const B = ctx.trustee; if (!B?.active || B.dying || P.id !== 'pond') return ''; if (B.phase === 2) { for (const n of ['coil_1', 'coil_2', 'coil_3']) { const q = partOf(B, n); if (q?.alive === false || q?.open) continue; const at = B.rig?.at?.(n, _v); if (at && Math.hypot(P.toLocal(at, _v).x - x, _v.z - z) <= R) return 'strips'; } return ''; }
  if (B.phase !== 1 || !B.center) return ''; const c = P.toLocal(B.center, _v), vx = vel?.x ?? 0, vz = vel?.z ?? 0, vv = vx * vx + vz * vz, t = vv > 0.01 ? Math.max(OPENS, Math.min(OPENS + AHEAD, ((x - c.x) * vx + (z - c.z) * vz) / vv)) : OPENS; return Math.hypot(c.x + vx * t - x, c.z + vz * t - z) <= R + HULK ? 'jams' : '';
}
const partOf = (B, n) => B.targets?.[n] ?? (Array.isArray(B.parts) ? B.parts.find((p) => p?.name === n) : null) ?? null;
/** {state, why} of a hopper's plate. state as above; 'spent' while the conveyor fills it up. */
export function saltState(ctx, h, vel = null, at = landing(h)) {
  if (h.locked) return { state: 'locked', why: 'locked' }; if (h.state !== 'full') return { state: 'spent', why: 'empty' }; const P = ctx.convoy.get(h.platform), [x, z, R] = at, f = floorUnder(ctx, P, x, z), under = (l) => Math.hypot(l.x - x, l.z - z) <= R && l.y > f.y - 2.5 && l.y < f.y + 2.5;
  if (under(P.toLocal(ctx.player.body.pos, _e))) return { state: 'under', why: 'under' }; const boss = trusteeUnder(ctx, P, at, vel); if (boss) return { state: 'hit', why: boss }; let hit = ''; for (const e of alive(ctx)) { if (!under(feet(P, e, _e))) continue; if (e.rimed) hit = 'coat'; else if (hit !== 'coat') hit = f.what === 'ice' && !HEAVY.has(e.type) ? 'through' : hit || 'robot'; }
  return hit ? { state: 'hit', why: hit } : { state: '', why: { ice: 'hole', grit: 'grit', water: 'sinks', ground: 'heap' }[f.what] };
}

const WHY = { locked: 'Not now', frozen: 'Frozen over already', empty: 'The conveyor is filling it', wading: 'You are standing in it', holds: 'Holds them fast', freezes: 'Freezes them in', lifts: 'Puts you on top', shuts: 'Shuts the hole', road: 'Ice to walk on', under: 'You are under it', strips: 'Strips the coil', jams: 'In its way', coat: 'Takes its coat off', through: 'Drops them through', robot: 'On target', hole: 'Opens a hole', grit: 'Lays grit to stand on', sinks: 'Nothing but water', heap: 'Nobody under it' };
/** Title and small print. */
export const icePlateWords = (kind, { state, why }) => [state === 'locked' ? 'LOCKED' : state === 'spent' ? (kind === 'cold' ? 'SPENT' : 'EMPTY') : kind === 'cold' ? 'FREEZE THE WATER' : 'DROP THE SALT', WHY[why] ?? ''];

/** What the plate would change, as a frame over the picture: a sheet from bank to bank, or the circle. Same look as the bays of the pit (BayFrame), which knows no circles. */
export class PlateFrame {
  constructor(root) { this.floor = svg('path.floor'); this.el = svg('svg.bayframe.iceframe', { 'aria-hidden': 'true', style: 'display:none' }, this.floor); root.append(this.el); this.on = false; }
  hide() { if (this.on) { this.on = false; this.el.style.display = 'none'; } }
  /** pts: [x, z] on the platform, y: how high. red: the player would be caught; bare: only the line, for one that fills the picture. */
  show(ctx, P, pts, y, w, h, { red = false, bare = false } = {}) {
    if (!P || !(w > 0)) return this.hide(); const cam = ctx.camera, f = h / 2 / Math.tan((cam.fov * Math.PI) / 360), c = clip(pts.map(([x, z]) => P.toWorld(new Vector3(x, y, z)).applyMatrix4(cam.matrixWorldInverse))); this.floor.setAttribute('d', c.length > 2 ? `M${c.map((v) => `${(w / 2 + (v.x * f) / -v.z).toFixed(1)} ${(h / 2 - (v.y * f) / -v.z).toFixed(1)}`).join('L')}Z` : '');
    toggle(this.el, 'red', red); toggle(this.el, 'bare', bare); if (!this.on) { this.on = true; this.el.style.display = ''; }
  }
}
const RING = Array.from({ length: 36 }, (_, i) => [Math.cos((i / 36) * Math.PI * 2), Math.sin((i / 36) * Math.PI * 2)]);

const pic = (d, w, cls = '') => svg(`g.way.on${cls}`, svg('path.o', { d, 'stroke-width': w + 3.4 }), svg('path.l', { d, 'stroke-width': w }));
export class PlateSign {
  constructor(ctx, root) {
    this.ctx = ctx; this.title = svg('text', { y: -3 }); this.sub = svg('text.sub', { y: 17 }); this.words = svg('g', this.title, this.sub); this.found = {}; this.fall = []; this.vel = new Vector3(); this.was = new Vector3(); this.wasT = -1;
    /* a bar closing over the line of the water, on a round plate */ this.cold = svg('g.cold', svg('circle.rim', { r: 27 }), svg('path.head', { d: 'M-17 -13H17V-5H-17ZM-6 -2H6L0 6Z' }), svg('path.line', { d: 'M-18 13C-12 9 -6 17 0 13S12 9 18 13' }));
    /* the circle the load comes down on, on a square one */ this.salt = svg('g.salt', svg('rect.rim', { x: -26, y: -26, width: 52, height: 52 }), svg('path.head', { d: 'M-8 -19H8L3 -10H-3ZM-6 -6H6L0 3Z' }), svg('ellipse.line', { cy: 12, rx: 18, ry: 7 }));
    this.tick = pic('M-11 1L-3 10L12 -10', 5.4, '.tick'); this.cross = pic('M-10 -10L10 10M10 -10L-10 10', 5.4, '.cross'); this.bar = pic('M-13 0H13', 7, '.bar'); this.mark = svg('g', { transform: 'translate(55 0)' }, this.tick, this.cross, this.bar);
    this.el = svg('g.road.icep', { transform: 'translate(86 54) scale(1.18)', opacity: '0' }, (this.plate = svg('rect.plate', { x: -37, y: -35, width: 270, height: 70 })), this.cold, this.salt, this.mark, this.words); root.append(this.el); this.clear(); for (const n of ['trustee:lock', 'sheet:state', 'sheet:warn', 'hopper:warn', 'hopper:drop', 'hole:open', 'hole:shut']) ctx.events.on(n, () => (this.t = 0));
  }
  clear() { this.t = 0; this.a = 0; /** {kind, o} whose plate is in the crosshair, and which plate. */ this.at = null; this.panel = null; this.state = ''; this.wasT = -1; this.vel.set(0, 0, 0); this._o = '0'; this.el.setAttribute('opacity', '0'); }
  /** How fast the Trustee goes, from where it was at the last look. */
  _track() { const B = this.ctx.trustee, t = this.ctx.time.now; if (!B?.active || !B.center) { this.wasT = -1; this.vel.set(0, 0, 0); return; } const dt = t - this.wasT; if (this.wasT >= 0 && dt < 1e-4) return; if (this.wasT >= 0 && dt < 0.5) this.vel.copy(B.center).sub(this.was).divideScalar(dt); else this.vel.set(0, 0, 0); this.was.copy(B.center); this.wasT = t; }
  _look(p) { const { ctx } = this; this.at = icePlateInSight(ctx, p.eyePos, p.forward, this.found); if (!this.at) return; const { kind, o } = this.at; this.panel = this.found.panel; this.dist = this.found.dist; const s = kind === 'cold' ? coldState(ctx, o, this.panel) : saltState(ctx, o, this.vel, landing(o, this.fall)); this.state = s.state; this.why = s.why; if (kind === 'salt') this.floor = floorUnder(ctx, ctx.convoy.get(o.platform), this.fall[0], this.fall[1]).y; }
  update(dt) {
    const { ctx } = this, p = ctx.player, live = ctx.convoy.train === 9 && p.alive && !p.mounted && !p.swimming && ctx.game.state === 'playing' && !ctx.game.cinematic; if (!live) this.at = null; else if ((this.t -= dt) <= 0) { this.t = 0.08; this._track(); this._look(p); }
    this.a = damp(this.a, this.at ? 1 : 0, this.at ? 26 : 12, dt); const o = this.a < 0.02 ? '0' : this.a.toFixed(2); if (o !== this._o) { this._o = o; this.el.setAttribute('opacity', o); } if (!this.at) return;
    const { state, why } = this, { kind } = this.at; if (kind === this._kind && state === this._state && why === this._why) return; this._kind = kind; this._state = state; this._why = why; toggle(this.el, 'saltp', kind === 'salt'); for (const k of ['hit', 'under', 'locked', 'spent']) toggle(this.el, k, state === k); const [t, s] = icePlateWords(kind, this), x = state ? 80 : 40; setText(this.title, t); setText(this.sub, s); this.words.setAttribute('transform', `translate(${x} 0)`); this.plate.setAttribute('width', String(x + 37 + 176));
  }
  /** Draw what it would change. Returns whether there was anything. */
  frame(F, w, h) {
    if (!this.at || this.state === 'locked' || this.state === 'spent') { F.hide(); return false; } const { ctx } = this, { kind, o } = this.at, P = ctx.convoy.get(o.platform), red = this.state === 'under'; if (kind === 'salt') { const [x, z, R] = landing(o, this.fall); F.show(ctx, P, RING.map(([c, s]) => [x + c * R, z + s * R]), (this.floor ?? WD) + 0.04, w, h, { red }); return true; }
    const s = sheetOf(ctx, o); if (!s) { F.hide(); return false; } const [x0, z0, x1, z1] = s.def.box; F.show(ctx, P, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], s.def.level + 0.04, w, h, { red, bare: !!s.def.big }); return true;
  }
}
