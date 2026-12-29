// The salt hoppers: a shot, a warning with a circle under the door, half a second of salt in the air, and what it makes of the place it lands on. The four of the pond can be sent round on their chain.
import { Vector3 } from 'three'; import { HOPPER, ICE, WD } from '../../world/layout.js'; import { HEAP, Heaps } from '../town/heaps.js';
const DOWN = new Vector3(0, -1, 0);
/** Metres along a closed chain to a point on it; the third is its length. */
export function along(R, s) {
  const L = R.map((p, i) => { const q = R[(i + 1) % R.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }), len = L.reduce((a, b) => a + b, 0); s = ((s % len) + len) % len;
  for (let i = 0; i < R.length; i++) { if (s <= L[i]) { const p = R[i], q = R[(i + 1) % R.length], k = s / L[i]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, len]; } s -= L[i]; } return [...R[0], len];
}
/** The place on a chain nearest to a point. */
const nearest = (R, x, z) => { const len = along(R, 0)[2]; let best = 0, d = Infinity; for (let s = 0; s < len; s += 0.05) { const p = along(R, s), q = Math.hypot(p[0] - x, p[1] - z); if (q < d - 1e-9) { d = q; best = s; } } return best; };

export class Hoppers {
  constructor(ctx, place, sheets, crew) {
    this.ctx = ctx; this.place = place; this.sheets = sheets; this.crew = crew;
    // Heaps, for a load that lands on neither ice nor water: the same ones as in the town, two to a section. The layout has none, because no hopper of it hangs over plain ground.
    for (const P of place.Ps) for (const i of [1, 2]) P.addCollider({ name: `heap_${i}`, type: 'cyl', kind: 'heap', surface: 'salt', c: [0, WD + 0.55, 0], r: 1.3, h: 1.1, tags: ['dynamic'], enabled: false }); this.heaps = new Heaps(ctx, place.Ps);
    this.list = place.Ps.flatMap((P) => P.def.hoppers.map((d) => { const c = P.collider(d.box); return { id: d.id, platform: P.id, /** full, warn, falling, empty */ state: 'full', locked: false, t: 0, by: null, /** The door, in the world. */ pos: place.world(P, d.fall[0], d.y, d.fall[1]), /** [x, z, r] on the platform; it moves with a hopper that travels. */ fall: [...d.fall], panels: [], def: d, P, c, /** Is the chain running? */ moving: false, /** Metres along it. */ s: d.rail ? nearest(d.rail, d.fall[0], d.fall[1]) : 0, home: c.center.clone(), mark: null, /** Where its load comes down. */ y: WD }; }));
    for (const h of this.list) { h.s0 = h.s; for (const name of h.def.panels) { const m = h.P.marker(name), t = place.plate(h.P, m, 'salt', h, () => { place.emit('hopper:ping', { platform: h.platform, hopper: h.id, panel: name, by: 'player', pos: t.aimPoint() }); this.drop(h, 'player'); }); h.panels.push(t); } }
    const me = this; this.api = {
      list: this.list, get: (id, hid) => me.get(id, hid), drop: (id, hid, by = 'script', { warn } = {}) => me.drop(me.get(id, hid), by, warn), lock(id, hid, on = true) { const h = me.get(id, hid); if (h) h.locked = on; },
      /** Set one going round its chain, or stop it where it is. */ move(id, hid, on = true) { const h = me.get(id, hid); if (h?.def.rail) h.moving = on; }, /** Would a shot at it let the salt go? What its lamps say. */ lit: (h) => me.lit(h), /** Salt on plain ground: [{platform, base, collider, t}]. */ heaps: this.heaps.list, clear: () => me.clear(),
    };
  }
  get(id, hid) { return this.list.find((h) => h.platform === id && h.id === hid) ?? null; }
  lit(h) { return (h.state === 'full' || h.state === 'warn') && !h.locked; }

  /** The sheet under a hopper, or what floor there is: {s, y (platform), hit}. */
  _below(h) { const { ctx, place, sheets } = this, [x, z] = h.fall, q = ctx.physics.ice.at(place.world(h.P, x, WD, z)), s = q ? sheets.get(h.platform, q.sheet) : null; if (s) return { s, y: s.def.level, hit: null }; const hit = this.heaps.without(h.P, () => ctx.physics.raycast(place.world(h.P, x, WD + 3.5, z), DOWN, 8, { solidOnly: true, salt: false, platforms: [h.P] })); return { s: null, y: hit ? hit.point.y - h.P.position.y : WD, hit }; }
  drop(h, by, warn = by === 'player' ? HOPPER.warn : HOPPER.warnBy) {
    if (!h || !this.place.on || h.state !== 'full' || (h.locked && by !== 'script')) return false; h.state = 'warn'; h.t = Math.max(0.001, warn); h.by = by; h.y = this._below(h).y; this.sheets.changed(); this._hush(h);
    h.mark = this.place.circle(h.P, h.fall[0], h.y, h.fall[1], h.fall[2], h.t + HOPPER.fall, by); this.place.emit('hopper:warn', { platform: h.platform, hopper: h.id, fall: h.fall, time: warn + HOPPER.fall, by }); return true;
  }
  _hush(h) { h.mark?.stop?.(); h.mark = null; }

  step(dt) { if (!this.placed) { this.placed = true; this._settle(); } for (const h of this.list) this._hopper(h, dt); this.heaps.update(dt); }
  _hopper(h, dt) {
    if (h.moving && h.state !== 'falling') { h.s += HOPPER.speed * dt; const [x, z] = along(h.def.rail, h.s); this._put(h, x, z); if (h.state === 'warn') { h.y = this._below(h).y; h.mark?.set?.({ pos: this.place.world(h.P, x, h.y, z) }); } }
    if (h.t <= 0 || (h.t -= dt) > 0) return; h.t = 0; if (h.state === 'warn') { h.state = 'falling'; h.t = HOPPER.fall; } else if (h.state === 'falling') this._land(h); else h.state = 'full';
  }
  /** The sections get their places after this is built, and again with every change of trains. */ _settle() { for (const h of this.list) h.P.toWorld(h.pos.set(h.fall[0], h.def.y, h.fall[1])); }
  /** Hopper, door, collider and plates, all by as much as the circle has moved. */
  _put(h, x, z) { const dx = x - h.def.fall[0], dz = z - h.def.fall[1]; h.fall[0] = x; h.fall[1] = z; h.P.toWorld(h.pos.set(x, h.def.y, z)); h.c.center.set(h.home.x + dx, h.home.y, h.home.z + dz); h.c.refresh(); for (const t of h.panels) { t.root.position.set(t.marker.pos.x + dx, t.marker.pos.y, t.marker.pos.z + dz); t.root.updateWorldMatrix(true, false); } }
  _land(h) {
    const { sheets, place } = this, { P } = h, [x, z, r] = h.fall, { s, hit } = this._below(h), y = s ? s.def.level : WD; let on = 'ground', heap = null; this._hush(h);
    if (s) { on = 'sheet'; sheets.stir(s); if (s.state !== 'water') { if (s.def.shallow || s.rec.block) sheets.lay(P, { x, z, r }, ICE.grit, s); else sheets.hole(s, { x, z, r }, { by: h.by }); } }
    else if (hit && this.ctx.physics.ice.footing(hit.point)) { on = 'glaze'; sheets.lay(P, { x, z, r }, ICE.grit); } else if (hit) heap = P.toLocal(hit.point, new Vector3());
    this.crew.strike(P, x, y, z, r, h.by); place.emit('hopper:drop', { platform: h.platform, hopper: h.id, by: h.by, pos: place.world(P, x, y, z), fall: [x, z, r], on }); if (heap) this.heaps.add(P, heap, HEAP.life); h.state = 'empty'; h.t = HOPPER.again; sheets.changed();
  }
  clear() { this.heaps.clear(); for (const h of this.list) { this._hush(h); h.state = 'full'; h.t = 0; h.by = null; h.locked = h.moving = false; if (h.def.rail) { h.s = h.s0; this._put(h, h.def.fall[0], h.def.fall[1]); } } this._settle(); this.placed = false; }
}
