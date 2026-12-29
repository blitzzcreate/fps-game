// The sheets: water that sets and ice that goes, holes in it, and grit on it. The core (src/core/ice.js) knows what a body does with that; here is when it happens. Everything changes in step(), which convoy.onTick() calls before the player moves.
import { Vector3 } from 'three'; import { HOPPER, ICE, WD } from '../../world/layout.js';
const DOWN = new Vector3(0, -1, 0);
/** What a sheet is, or is about to be. */ export const side = (s) => (s.state === 'ice' || s.state === 'freezing' ? 'ice' : 'water');
/** Nothing to freeze: ice from bank to bank. */ export const whole = (s) => s.state === 'ice' && !s.holes.length;

export class Sheets {
  constructor(ctx, place, crew) {
    this.ctx = ctx; this.place = place; this.crew = crew; const I = ctx.physics.ice, W = ctx.physics.waters;
    /** state: 'ice' | 'water' | 'freezing' | 'thawing'; t of span: seconds left of a change; idle: seconds until it goes back to its rest by itself. holes: [{x, z, r | rect, t, state: 'melt' | 'open' | 'skin', seconds, warn, by}]; grit: [{x, z, r, y, t, span}]. */
    this.list = place.Ps.flatMap((P) => P.def.sheets.map((d) => { const water = W.add({ name: `${P.id}/${d.id}`, pound: d.id, platform: P, rects: [d.box], bed: d.bed, level: d.level }); return { id: d.id, platform: P.id, state: d.rest, t: 0, span: 0, held: false, by: null, idle: 0, holes: [], grit: [], water, P, def: d, rec: I.add({ platform: P, def: d, water }) }; }));
    /** Every patch of grit, on glaze too. */ this.patches = []; /** Told at every change: whoever keeps a list of dangers. */ this.changed = () => {};
    const me = this; this.api = {
      list: this.list, get: (id, sid) => me.get(id, sid), /** [{platform, x, z, r, y, t}], on sheets and on glaze. */ patches: this.patches,
      set(id, sid, to, { seconds = to === 'ice' ? ICE.set : ICE.thaw, by = 'script' } = {}) { const s = me.get(id, sid); return !!s && place.on && me.set(s, to, seconds, by); },
      /** It stays as it is. block: it is also one piece down to the bed: salt makes grit on it and no holes. */ hold(id, sid, on = true, { block = false } = {}) { const s = me.get(id, sid); if (!s) return; s.held = on; s.rec.block = on && block; me.stir(s); },
      /** A hole, {x, z, r} or {rect: [x0, z0, x1, z1]}: dark for `warn` seconds, open for `seconds`, then it skins over. Returns it, or null where there can be none. */ hole(id, sid, at, o) { const s = me.get(id, sid); return s && place.on ? me.hole(s, at, o) : null; },
      /** Let a hole skin over now, in so many seconds (a sealer, the spray bar). */ shut(id, sid, hole, { seconds = ICE.skin, by = hole?.by } = {}) { const s = me.get(id, sid); if (!s || hole?.state !== 'open' || !s.holes.includes(hole)) return false; hole.state = 'skin'; hole.t = hole.skin = Math.max(0.05, seconds); hole.by = by; return true; },
      /** Salt on glaze, on a shallow sheet or on one that is a block. */ grit(id, { x, z, r = HOPPER.r }, seconds = ICE.grit) { const P = ctx.convoy.get(id); if (!P || !place.on) return null; const q = I.at(place.world(P, x, WD, z)); return me.lay(P, { x, z, r }, seconds, q?.solid ? me.get(id, q.sheet) : null); },
      /** Everything back as it rests, at once. */ clear: () => me.clear(),
    };
  }
  get(id, sid) { return this.list.find((s) => s.platform === id && s.id === sid) ?? null; }
  stir(s) { s.idle = ICE.rest; }
  _state(s, v) { s.state = s.rec.state = v; this.changed(); }
  _middle(s, h) { return h.rect ? this.place.world(s.P, (h.rect[0] + h.rect[2]) / 2, s.def.level, (h.rect[1] + h.rect[3]) / 2) : this.place.world(s.P, h.x, s.def.level, h.z); }

  set(s, to, seconds, by) {
    this.stir(s); if (side(s) === to && !(to === 'ice' && s.holes.length)) return false; s.t = s.span = Math.max(0.05, seconds); s.by = by; this._state(s, to === 'ice' ? 'freezing' : 'thawing'); this.place.emit('sheet:set', { platform: s.platform, sheet: s.id, to, time: s.t, by }); return true;
  }
  hole(s, { x, z, r, rect }, { seconds = ICE.open, by = 'script', warn = ICE.melt } = {}) {
    if (s.def.shallow || s.rec.block || side(s) !== 'ice') return null; this.stir(s); const h = Object.assign(rect ? { rect: [...rect] } : { x, z, r }, { t: Math.max(0.001, warn), warn: Math.max(0.001, warn), state: 'melt', seconds, by }); s.holes.push(h); this.changed(); return h;
  }
  lay(P, { x, z, r }, seconds, s = null) {
    const { ctx, place } = this, y = s ? s.def.level : ctx.physics.raycast(place.world(P, x, WD + 3.5, z), DOWN, 8, { solidOnly: true, salt: false, platforms: [P] })?.point.y - P.position.y; if (!Number.isFinite(y)) return null;
    const g = { platform: P.id, x, z, r, y, t: seconds, span: seconds, sheet: s, rec: ctx.physics.ice.lay({ platform: P, x, z, r, y }) }; this.patches.push(g); s?.grit.push(g); place.emit('grit:lay', { platform: P.id, pos: place.world(P, x, y, z), r, time: seconds }); return g;
  }
  lift(g) { this.ctx.physics.ice.lift(g.rec); const i = this.patches.indexOf(g); if (i >= 0) this.patches.splice(i, 1); const k = g.sheet?.grit.indexOf(g) ?? -1; if (k >= 0) g.sheet.grit.splice(k, 1); }
  _close(s, h, by) { const i = s.holes.indexOf(h); if (i >= 0) s.holes.splice(i, 1); this.changed(); if (h.state === 'melt') return; this.crew.caught(s, by, h); this.ctx.physics.ice.shut(s.rec, h); this.place.emit('hole:shut', { platform: s.platform, sheet: s.id, pos: this._middle(s, h) }); }

  step(dt) {
    for (const s of this.list) this._sheet(s, dt); for (const g of [...this.patches]) if ((g.t -= dt) <= 0) this.lift(g);
  }
  _sheet(s, dt) {
    if (s.t > 0) { if ((s.t -= dt) <= 0) { s.t = 0; this._arrive(s); } } else if (!s.held && s.state !== s.def.rest && (s.idle -= dt) <= 0) this.set(s, s.def.rest, s.def.rest === 'ice' ? ICE.set : ICE.thaw, 'rest');
    for (const h of [...s.holes]) {
      if ((h.t -= dt) > 0) continue; if (h.state === 'open') { h.state = 'skin'; h.t = h.skin = ICE.skin; } else if (h.state === 'skin') this._close(s, h, h.by);
      else { h.state = 'open'; h.t = h.seconds; this.ctx.physics.ice.cut(s.rec, h); this.changed(); this.place.emit('hole:open', { platform: s.platform, sheet: s.id, pos: this._middle(s, h), r: h.r ?? Math.min(h.rect[2] - h.rect[0], h.rect[3] - h.rect[1]) / 2, by: h.by }); this.crew.through(s, h.by, h); }
    }
  }
  _arrive(s) {
    const I = this.ctx.physics.ice; if (s.state === 'freezing') { for (const h of [...s.holes]) this._close(s, h, s.by); this._state(s, 'ice'); this.crew.caught(s, s.by); I.freeze(s.rec); }
    else { s.holes.length = 0; for (const g of [...s.grit]) this.lift(g); I.melt(s.rec); this._state(s, 'water'); this.crew.through(s, s.by); }
    this.place.emit('sheet:state', { platform: s.platform, sheet: s.id, state: s.state });
  }
  clear() {
    const I = this.ctx.physics.ice; for (const s of this.list) { s.held = s.rec.block = false; for (const h of s.holes) I.shut(s.rec, h); s.holes.length = 0; for (const g of [...s.grit]) this.lift(g); this._state(s, s.def.rest); s.t = s.span = s.idle = 0; s.by = null; s.def.rest === 'ice' ? I.freeze(s.rec) : I.melt(s.rec); } for (const g of [...this.patches]) this.lift(g);
  }
}
