// Ice (part nine, section 21 of docs/ARCHITECTURE.md): what one stands on when water has set, and what it does to whoever stands on it. ctx.physics.ice. It sits on top of water.js: a sheet is a water of part eight with a lid on it.
//   - `Lid` is the collider of a sheet (kind 'ice' in layout.js): a floor at the level of the water, solid down to the bed, less its holes. So a hole is a well with walls, and nobody gets under the ice.
//   - `Ice` knows the sheets on stage, the glaze (ice on solid ground, kinds 'glaze' and 'slip') and the grit on both, and says what a pair of feet has under it.
//   - addFooting() is what the player does with that. Shared by the real player and its stand-in.
// Whoever runs the works (src/convoy/ice/, src/stubs/ice.js) freezes, melts, cuts and grits from convoy.onTick(), before the player moves.
import { Box3, Quaternion, Vector3 } from 'three'; import { ICE } from '../world/layout.js'; import { CONFIG } from './config.js';
const _l = new Vector3(), _n = new Vector3(), EPS = 0.02, FLAT = new Quaternion(), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Is a point (platform x, z) in a hole: {x, z, r} or {rect: [x0, z0, x1, z1]}? */
export const inHole = (h, x, z) => (h.rect ? x > h.rect[0] && x < h.rect[2] && z > h.rect[1] && z < h.rect[3] : (x - h.x) ** 2 + (z - h.z) ** 2 < h.r * h.r);

/** Same surface as Collider (physics.js), which it is used as. holes: whoever owns the sheet writes them (Ice.cut, Ice.shut). */
export class Lid {
  constructor(def) {
    this.def = def; this.name = def.name; this.type = 'box'; this.kind = def.kind; this.surface = def.surface ?? 'ice'; this.tags = def.tags ?? []; this.enabled = def.enabled ?? true; this.solid = true; this.rotated = false; this.along = null; this.speed = 0;
    this.center = new Vector3(...def.c); this.half = new Vector3(def.s[0] / 2, def.s[1] / 2, def.s[2] / 2); this.quat = new Quaternion(); this.inv = new Quaternion(); this.aabb = new Box3(); this.bed = def.bed; /** Open holes, in platform space. Those with `pocket` are where somebody is stuck in the ice: they are holes for that body only as far as the collision goes. */ this.holes = []; this.refresh();
  }
  refresh() { this.aabb.min.copy(this.center).sub(this.half); this.aabb.max.copy(this.center).add(this.half); this.aabb.min.y = Math.min(this.aabb.min.y, this.bed); return this; }
  hole(x, z) { for (const h of this.holes) if (inHole(h, x, z)) return h; return null; }
  /** Is there ice under this point (platform x, z)? Also round somebody who is stuck in it. */
  covers(x, z) { if (!this.enabled) return false; for (const h of this.holes) if (!h.pocket && inHole(h, x, z)) return false; return true; }
  /** Nearest ice seen from inside a hole: calls near(x, z) with every point of a rim behind which there is ice. */
  _rims(x, z, near) {
    const { min, max } = this.aabb, H = this.holes, see = (px, pz) => { if (px < min.x + 1e-4 || px > max.x - 1e-4 || pz < min.z + 1e-4 || pz > max.z - 1e-4) return; const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz) || 1; if (!this.hole(px + (dx / d) * EPS, pz + (dz / d) * EPS)) near(px, pz, dx, dz, d); };
    for (let i = 0; i < H.length; i++) { const h = H[i]; if (h.rect) { const [x0, z0, x1, z1] = h.rect, cx = clamp(x, x0, x1), cz = clamp(z, z0, z1); see(x0, cz); see(x1, cz); see(cx, z0); see(cx, z1); see(x0, z0); see(x1, z0); see(x0, z1); see(x1, z1); continue; }
      const dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); see(h.x + (d > 1e-6 ? dx / d : 1) * h.r, h.z + (d > 1e-6 ? dz / d : 0) * h.r);
      for (let k = i + 1; k < H.length; k++) { const o = H[k]; if (o.rect) continue; const ex = o.x - h.x, ez = o.z - h.z, e = Math.hypot(ex, ez); if (e < 1e-6 || e >= h.r + o.r || e <= Math.abs(h.r - o.r)) continue; const a = (e * e + h.r * h.r - o.r * o.r) / (2 * e), b = Math.sqrt(Math.max(0, h.r * h.r - a * a)), mx = h.x + (ex * a) / e, mz = h.z + (ez * a) / e; see(mx - (ez * b) / e, mz + (ex * b) / e); see(mx + (ez * b) / e, mz - (ex * b) / e); } }
  }
  /** Signed distance from a platform-local point; writes the outward normal to outN. */
  distance(p, outN) {
    const { min, max } = this.aabb, up = p.y - max.y;
    if (this.holes.length && this.hole(p.x, p.z)) { let best = 1e9; const v = Math.max(up, 0); outN.set(0, 1, 0); this._rims(p.x, p.z, (px, pz, dx, dz, d) => { const s = Math.hypot(d, v); if (s < best) { best = s; if (s > 1e-6) outN.set(-dx / s, v / s, -dz / s); } }); return best; }
    const qx = clamp(p.x, min.x, max.x), qy = clamp(p.y, min.y, max.y), qz = clamp(p.z, min.z, max.z), dx = p.x - qx, dy = p.y - qy, dz = p.z - qz, d = Math.hypot(dx, dy, dz); if (d > 1e-6) { outN.set(dx / d, dy / d, dz / d); return d; }
    let sd = -up; outN.set(0, 1, 0); for (const h of this.holes) { let w, nx = 0, nz = 0; if (h.rect) { const cx = clamp(p.x, h.rect[0], h.rect[2]), cz = clamp(p.z, h.rect[1], h.rect[3]); nx = cx - p.x; nz = cz - p.z; w = Math.hypot(nx, nz); } else { nx = h.x - p.x; nz = h.z - p.z; w = Math.hypot(nx, nz) - h.r; } if (w < sd) { sd = w; const l = Math.hypot(nx, nz) || 1; outN.set(nx / l, 0, nz / l); } } return -sd;
  }
  /** Platform-local ray: distance or -1; the normal goes to outN. A ray that starts in the ice returns -1, one that goes down a hole meets its wall. */
  ray(o, d, max, outN) {
    const A = this.aabb.min, B = this.aabb.max; let t0 = -Infinity, t1 = Infinity, ax = 1; for (let i = 0; i < 3; i++) { const oi = o.getComponent(i), di = d.getComponent(i), lo = A.getComponent(i), hi = B.getComponent(i); if (Math.abs(di) < 1e-9) { if (oi < lo || oi > hi) return -1; continue; } let a = (lo - oi) / di, b = (hi - oi) / di; if (a > b) { const s = a; a = b; b = s; } if (a > t0) { t0 = a; ax = i; } if (b < t1) t1 = b; if (t0 > t1) return -1; }
    if (t1 < 0 || t0 > max) return -1; let t = Math.max(t0, 0); outN.set(0, 0, 0).setComponent(ax, d.getComponent(ax) > 0 ? -1 : 1);
    for (let n = 0; n < 24; n++) {
      const x = o.x + d.x * (t + 1e-4), z = o.z + d.z * (t + 1e-4), h = this.holes.length ? this.hole(x, z) : null; if (!h) return n === 0 && t0 < 0 ? -1 : t <= max ? t : -1; let out = Infinity;
      if (h.rect) { const ex = Math.abs(d.x) < 1e-9 ? Infinity : ((d.x > 0 ? h.rect[2] : h.rect[0]) - o.x) / d.x, ez = Math.abs(d.z) < 1e-9 ? Infinity : ((d.z > 0 ? h.rect[3] : h.rect[1]) - o.z) / d.z; out = Math.min(ex, ez); if (ex < ez) outN.set(d.x > 0 ? -1 : 1, 0, 0); else outN.set(0, 0, d.z > 0 ? -1 : 1); }
      else { const a = d.x * d.x + d.z * d.z; if (a > 1e-12) { const fx = o.x - h.x, fz = o.z - h.z, b = fx * d.x + fz * d.z, c = fx * fx + fz * fz - h.r * h.r; out = (-b + Math.sqrt(Math.max(0, b * b - a * c))) / a; outN.set(-(fx + d.x * out) / h.r, 0, -(fz + d.z * out) / h.r); } }
      if (out >= t1 || out > max) return -1; t = Math.max(out, t + 1e-4);
    } return -1;
  }
}

export class Ice {
  constructor(physics) { this.physics = physics; /** Platforms with ice on them, and what of them is glaze or gritted for good. */ this.sections = []; /** Sheets, as add() returned them. */ this.sheets = []; /** Salt that lies on ice: [{platform, x, z, r, y}]. */ this.grit = []; }
  /** Called by addPlatform for every platform whose def has `sheets`. */
  section(P) { this.sections.push({ P, skins: P.colliders.filter((c) => c.kind === 'glaze' || c.kind === 'slip'), ways: P.colliders.filter((c) => c.def.way) }); }
  /** Is there any ice on stage? On trains 1 to 8 nothing below this line ever runs. */
  get any() { for (const s of this.sections) if (s.P.enabled) return true; return false; }
  /**
   * A sheet. o: {platform, def (of `sheets` in layout.js), water (of physics.waters: it gets this lid)}. Returns {sheet (id), platform, def, lid, water, state, block}: `state` ('ice' | 'water' | 'freezing' | 'thawing') is the owner's to write and changes nothing here; freeze() and melt() do.
   * block: one piece down to the bed: salt makes no holes in it, only grit (as on a shallow one).
   */
  add({ platform, def, water = null }) { const s = { sheet: def.id, platform, def, lid: platform.collider(`ice_${def.id}`), water, state: def.rest, block: false }; if (water) water.lid = s.lid; this.sheets.push(s); return s; }
  remove(s) { const i = this.sheets.indexOf(s); if (i >= 0) this.sheets.splice(i, 1); if (s.water?.lid === s.lid) s.water.lid = null; }
  /** The lid is there, from bank to bank: what holes there were are shut. */
  freeze(s) { s.lid.enabled = true; for (let i = s.lid.holes.length - 1; i >= 0; i--) if (!s.lid.holes[i].pocket) s.lid.holes.splice(i, 1); }
  /** It is gone. */
  melt(s) { s.lid.enabled = false; s.lid.holes.length = 0; }
  /** Open a hole, {x, z, r} or {rect: [x0, z0, x1, z1]} on the platform; the same object shuts it again. */
  cut(s, hole) { if (!s.lid.holes.includes(hole)) s.lid.holes.push(hole); return hole; }
  shut(s, hole) { const i = s.lid.holes.indexOf(hole); if (i >= 0) s.lid.holes.splice(i, 1); }
  /** Salt on ice that does not melt through. Returns the patch; lift(patch) takes it away. */
  lay({ platform, x, z, r, y }) { const g = { platform, x, z, r, y }; this.grit.push(g); return g; }
  lift(g) { const i = this.grit.indexOf(g); if (i >= 0) this.grit.splice(i, 1); }
  /** As the layout has it (a reset, a change of train). */
  still() { this.grit.length = 0; for (const { P } of this.sections) for (const c of P.colliders) if (c.kind === 'ice') { c.enabled = c.def.enabled; c.holes.length = 0; } }

  /** The sheet a world point lies over (or in), at any height above its bed, or null: {sheet (id), platform (id), state, hole (the open one there, or null), solid (is there ice), level (world y), rec}. Without `out` the answer is overwritten by the next one. */
  at(p, out = _at) {
    for (const s of this.sheets) { const P = s.platform; if (!P.enabled) continue; P.toLocal(p, _l); const [x0, z0, x1, z1] = s.def.box; if (_l.x < x0 || _l.x > x1 || _l.z < z0 || _l.z > z1 || _l.y < s.def.bed - 0.6) continue; out.sheet = s.sheet; out.platform = P.id; out.state = s.state; const h = s.lid.enabled ? s.lid.hole(_l.x, _l.z) : null; out.hole = h?.pocket ? null : h; out.solid = s.lid.covers(_l.x, _l.z); out.level = P.position.y + s.def.level; out.rec = s; return out; } return null;
  }
  /** What a body with its feet at p (world) stands on: 'ice' (a sheet, glaze, a slip), 'grit' (salt on any of them, or a gritted way), or null (anything else, or nothing). */
  footing(p) {
    for (const { P, skins, ways } of this.sections) {
      if (!P.enabled) continue; P.toLocal(p, _l); const { min, max } = P.bounds; if (_l.x < min.x || _l.x > max.x || _l.z < min.z || _l.z > max.z) continue; const top = (c) => c.enabled && _l.x > c.aabb.min.x && _l.x < c.aabb.max.x && _l.z > c.aabb.min.z && _l.z < c.aabb.max.z;
      for (const c of ways) if (top(c) && Math.abs(_l.y - c.aabb.max.y) < 0.1) return 'grit'; let ice = false; for (const s of this.sheets) if (s.platform === P && Math.abs(_l.y - s.def.level) < 0.1 && top(s.lid) && s.lid.covers(_l.x, _l.z)) { ice = true; break; }
      if (!ice) for (const c of skins) if (top(c)) { const d = c.distance(_l, _n); if (Math.abs(d) < 0.1 && _n.y > 0.6) { ice = true; break; } } if (!ice) continue;
      for (const g of this.grit) if (g.platform === P && Math.abs(g.y - _l.y) < 0.5 && (g.x - _l.x) ** 2 + (g.z - _l.z) ** 2 < g.r * g.r) return 'grit'; return 'ice';
    } return null;
  }
  /** The sheet whose ice a world point (feet) is in, deeper than a hand's breadth: whoever is there was in the water when it set. */
  within(p) { for (const s of this.sheets) { if (!s.lid.enabled || !s.platform.enabled) continue; s.platform.toLocal(p, _l); const [x0, z0, x1, z1] = s.def.box; if (_l.x > x0 && _l.x < x1 && _l.z > z0 && _l.z < z1 && _l.y < s.def.level - 0.05 && _l.y > s.def.bed - 0.6 && !s.lid.hole(_l.x, _l.z)) return s; } return null; }
}
const _at = { sheet: null, platform: null, state: null, hole: null, solid: false, level: 0, rec: null };

/**
 * Gives a player p: `footing` ('ice' | 'grit' | null: what they stand on, or last stood on while in the air), `onIce` (standing on ice now), `slid` (metres slid on ice, since the last reset), `held` (null, or {by, seconds, left}), hold({seconds, by, onBreak(reason)}) -> {release()},
 * freeHold(reason) (a dash: 'dash'), iceTick(dt) (once a tick, before waterTick), iceSlope(dt, top speed) (after running, before gravity), iceDrop() (a teleport, a mount, a reset). lift(dy): the body has been put up by so much at once, for the camera.
 * Whoever wades when a shallow sheet sets is held in it (`by: 'ice'`) and stands on top when it lets go; whoever swims, or stands under a hole that shuts, is put on top at once.
 * onBreak is told 'time', 'dash', 'gone' or 'replaced', and nothing after release(). Emits `player:footing {on, pos}` and `player:held {on, by, pos, seconds | reason}`.
 */
export function addFooting(ctx, p, { lift = () => {} } = {}) {
  const I = ctx.physics.ice, emit = (n, e) => ctx.events.emit(n, e); let hold = null; p.footing = null; p.onIce = false; p.held = null; p.slid = 0;
  const foot = (on) => { if (on === p.footing) return; p.footing = on; emit('player:footing', { on, pos: p.body.pos.clone() }); };
  const up = (s) => { const b = p.body, y = s.platform.position.y + s.def.level + 0.005, dy = y - b.pos.y; if (dy <= 0) return; b.pos.y = y; b.vel.y = 0; b.platform = s.platform; b.grounded = true; b.airTime = 0; lift(dy); };
  const off = (reason, quiet) => { const h = hold; if (!h) return; hold = null; p.held = null; if (h.pocket) { const { s, hole } = h.pocket; I.shut(s, hole); if (reason !== 'gone' && s.lid.enabled) up(s); } emit('player:held', { on: false, by: h.by, pos: p.body.pos.clone(), reason }); if (!quiet) h.onBreak?.(reason); };
  p.hold = ({ seconds = 2, by = null, onBreak = null } = {}, pocket = null) => { let h = null; const api = { release: () => { if (hold && hold === h) off('release', true); } }; if (!p.alive || p.mounted || p.tumbling) { onBreak?.('gone'); return api; } off('replaced'); h = hold = { by, onBreak, pocket }; p.held = { by, seconds, left: seconds }; emit('player:held', { on: true, by, pos: p.body.pos.clone(), seconds }); return api; };
  p.freeHold = (reason = 'dash') => off(reason);
  p.iceDrop = () => { off('gone'); p.onIce = false; foot(null); };
  p.iceTick = (dt) => {
    if (!I.any) { if (hold && (p.held.left -= dt) <= 0) off('time'); if (p.footing) foot(null); p.onIce = false; return; }
    const b = p.body, s = !p.mantling && !hold?.pocket ? I.within(b.pos) : null; if (s) { const depth = s.platform.position.y + s.def.level - b.pos.y; if (s.def.shallow && depth > 0.3 && p.alive && !ctx.game.cinematic) { s.platform.toLocal(b.pos, _l); const hole = I.cut(s, { x: _l.x, z: _l.z, r: b.radius + 0.12, pocket: true }); p.hold({ seconds: ICE.grip, by: 'ice' }, { s, hole }); } else up(s); }
    if (hold?.pocket && !hold.pocket.s.lid.holes.includes(hold.pocket.hole)) off('release', true); /* it has melted */ if (hold && (!p.alive || (p.held.left -= dt) <= 0)) off(p.alive ? 'time' : 'gone');
    const on = b.grounded && b.platform && !hold?.pocket ? I.footing(b.pos) : null; if (b.grounded || p.swimming) foot(on); p.onIce = on === 'ice'; if (p.onIce && p.sliding) p.slid += Math.hypot(b.vel.x, b.vel.z) * dt;
  };
  /** After the way along has been decided and before gravity: down a slip one goes with the slope and it carries, up a lip it throws. moveBody would only set the feet back on it, so the pull is worked out here, but for a small share that keeps the feet on the ground. */
  let was = null, pace = 0; p.iceSlope = (dt, top) => {
    const b = p.body, c = b.groundCollider; if (!p.onIce || !b.grounded || p.held || !b.platform) { was = null; return; } const slip = c?.kind === 'slip' ? c : null, n = b.platform.dirToWorld(_n.set(0, 1, 0).applyQuaternion(slip?.quat ?? FLAT), _n) /* its own tilt, not that of the last contact: at a seam that is the edge of a plank */, fall = () => -(n.x * b.vel.x + n.z * b.vel.z) / n.y;
    /* From the slope onto the level, and from the level up the lip, whoever slides loses nothing at the bend. */ if (slip !== was && was !== null && p.sliding) { const k = clamp(pace / (Math.hypot(b.vel.x, fall(), b.vel.z) || 1), 1, 1.2); b.vel.x *= k; b.vel.z *= k; }
    const g = CONFIG.gravity * dt * 0.85; if (slip) { b.vel.x += n.x * n.y * g; b.vel.z += n.z * n.y * g; } const v = Math.hypot(b.vel.x, b.vel.z); if (v > top) { b.vel.x *= top / v; b.vel.z *= top / v; }
    if (slip) { b.vel.y = fall() + g; pace = Math.hypot(b.vel.x, b.vel.y - g, b.vel.z); } else pace = Math.hypot(b.vel.x, b.vel.z); was = slip ?? false;
  };
  return p;
}
