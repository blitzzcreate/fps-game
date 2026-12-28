// The roof of the pit and what holds it up. A prop's yield plate lets its bay go: a warning, a fall on whatever stands there, and then a heap to climb or a block that shuts the road.
// Everything solid is switched from step(), inside the core's own tick and before the player moves; the player and the robots are always put aside first.
import { Vector3 } from 'three'; import { ROOF } from '../../world/layout.js'; import { playerOn, robotsOn } from '../harm.js'; import { footed, hurtPlayer, hurtRobot, outwards, robotOf } from '../office/strike.js'; import { exit, shift, within } from './place.js';
const UP = new Vector3(0, 1, 0), _l = new Vector3(), _w = new Vector3(), HAIR = 0.42 /* m kept free between a fall and the middle of the player */, STEP = 0.04;
/** Seconds the heavy ones reel under a fall. */ const REEL = { bulwark: 2, bailiff: 3, registrar: 3, hewer: 3 };

export class Roof {
  constructor(ctx, place) {
    this.ctx = ctx; this.place = place; this.list = [];
    this.bays = place.Ps.flatMap((P) => P.def.bays.map((d) => ({ id: d.id, platform: P.id, kind: d.kind, rect: d.rect, floor: d.floor, roof: d.roof, keep: !!d.keep, /** up, warn, falling, down, clearing */ state: 'up', /** The collider it has left. */ fall: null, P, def: d, /** Seconds left of warn, falling or clearing. */ t: 0, /** Seconds the fall has lain there. */ age: 0, by: null, locked: false, props: [], tele: null, owed: false })));
    for (const b of this.bays) for (const name of b.def.props) this._prop(b, name);
    const me = this; this.api = {
      list: this.list, bays: this.bays, get: (id, bay) => me.get(id, bay), release: (id, bay, by, o) => me.release(me.get(id, bay), by, o),
      lock: (id, bay, on = true) => { const b = me.get(id, bay); if (b) b.locked = !!on; }, set: (id, bay) => me.set(me.get(id, bay)),
      /** Somebody cuts through a fall: it slumps at once. True if there was one. */ cut: (id, bay, by = 'hewer') => me.cut(me.get(id, bay), by),
      over: (p) => { const P = place.district(p); if (!P) return null; P.toLocal(p, _l); return me.bays.find((b) => b.P === P && me._under(b, _l)) ?? null; },
      danger: (id) => me.bays.filter((b) => b.platform === id && (b.state === 'warn' || b.state === 'falling')), clear: () => me.clear(),
    };
  }
  get(id, bay) { return this.bays.find((b) => b.platform === id && b.id === bay) ?? null; }
  _prop(b, name) {
    const { P } = b, c = P.collider(name), q = { name, platform: b.platform, bay: b.id, pos: P.toWorld(new Vector3(c.center.x, b.floor, c.center.z), new Vector3()), state: 'set', get locked() { return b.locked; }, collider: c, node: null };
    q.node = this.place.plate(P, `plate_${name}`, P.marker(`plate_${name}`).pos, () => q.state === 'set', () => { this.place.emit('prop:ping', { platform: b.platform, bay: b.id, prop: name, by: 'player', pos: P.toWorld(q.node.position, new Vector3()) }); return this.release(b, 'player'); }, { prop: q }); this.list.push(q); b.props.push(q);
  }
  _under(b, l) { return within(b.rect, l) && l.y > b.floor - 0.6 && l.y < b.roof; }
  _mid(b) { return b.P.toWorld(new Vector3((b.rect[0] + b.rect[2]) / 2, b.floor, (b.rect[1] + b.rect[3]) / 2), new Vector3()); }

  // ── orders
  release(b, by = 'script', { warn = by === 'player' ? ROOF.warn : ROOF.warnBy } = {}) {
    if (!b || !this.place.on || b.state !== 'up' || (b.locked && by !== 'script')) return false; b.state = 'warn'; b.t = warn; b.by = by; for (const q of b.props) { q.state = 'going'; q.collider.enabled = false; } this.place.refresh();
    const [x0, z0, x1, z1] = b.rect, at = (z) => b.P.toWorld(new Vector3((x0 + x1) / 2, b.floor + 0.03, z), new Vector3()), time = warn + ROOF.drop; b.tele = this.ctx.fx?.spawn?.('telegraph_strip', { from: at(z0), to: at(z1), width: x1 - x0, time, life: time, normal: UP.clone(), platform: b.P }) ?? null;
    this.place.emit('roof:warn', { platform: b.platform, bay: b.id, rect: b.rect, time: warn, by }); return true;
  }
  set(b) { if (!b || b.state === 'up') return false; this._restore(b); this.place.refresh(); this.place.emit('roof:set', { platform: b.platform, bay: b.id }); return true; }
  cut(b, by) { if (!b?.fall || b.state !== 'down') return false; this._slump(b, by); return true; }

  // ── every tick
  step(dt) { for (const b of this.bays) if (b.state !== 'up') this._work(b, dt); }
  _work(b, dt) {
    if (b.state === 'warn') { if ((b.t -= dt) > 0) return; b.state = 'falling'; b.t += ROOF.drop; for (const q of b.props) q.state = 'gone'; dt = 0; }
    if (b.state === 'falling') { if ((b.t -= dt) <= 0) this._land(b); return; }
    if (b.state === 'clearing') { if ((b.t -= dt) <= 0) return this._gone(b); this._stand(b, b.fall, (this._tall(b.fall) * b.t) / ROOF.slump); return; }
    if (b.owed) return this._settle(b); // the heap that is the way on could not lie down because the player was wedged in: as soon as there is room
    if (!b.fall) return; b.age += dt; if (!b.keep && b.age >= (b.kind === 'road' ? ROOF.road : ROOF.heap[2])) this._slump(b, 'time');
  }
  _mark(b) { b.tele?.stop?.(); b.tele = null; }
  _land(b) {
    b.age = -b.t; b.t = 0; b.state = 'down'; this._mark(b); const hits = this._strike(b), pos = this._mid(b); if (b.state !== 'down') return; /* put back by somebody who heard of a hit */ this._settle(b); this.ctx.cameraRig?.shake?.(0.5, { pos, radius: 24 }); this.place.emit('roof:fall', { platform: b.platform, bay: b.id, pos, kind: b.kind, by: b.by, hits });
  }
  _strike(b) {
    const { ctx } = this, { P } = b, mid = new Vector3((b.rect[0] + b.rect[2]) / 2, b.roof, (b.rect[1] + b.rect[3]) / 2), hit = []; let hits = 0;
    robotsOn(ctx, P, (l, t) => { if (this._under(b, l) && robotOf(ctx, t)?.mode !== 'wait') hit.push([t, l.clone()]); }); // first find them all: whoever dies may take others along
    for (const [t, l] of hit) { if (!t.alive) continue; hits++; const e = hurtRobot(ctx, P, t, ROOF.robots, 'roof', outwards(mid, l), 3), s = t.alive && e && REEL[e.type]; if (s) e.stagger?.(s); }
    playerOn(ctx, P, (l) => { if (!this._under(b, l)) return; hits++; hurtPlayer(ctx, P, ROOF.player, 'roof', exit(ctx, P, b.rect, l.clone(), b.floor), mid, 5, 2); }); return hits;
  }

  // ── what lies there afterwards
  _tall(c) { return c.type === 'cyl' ? c.def.h : c.def.s[1]; }
  _stand(b, c, h) { c.half.y = Math.max(0.02, h) / 2; c.center.y = b.floor + c.half.y; c.refresh(); }
  /** Its own fall, a loose one that is free, or the loose one that has lain longest (one that is slumping already goes first). */
  _take(b) {
    const { P } = b, own = P.colliders.find((c) => c.kind === 'fall' && c.def.bay === b.id); if (own) return own; const free = P.colliders.find((c) => c.kind === 'fall' && !c.def.bay && !c.enabled); if (free) return free;
    const old = this.bays.filter((q) => q !== b && q.P === P && q.fall && !q.fall.def.bay).sort((p, q) => (q.state === 'clearing') - (p.state === 'clearing') || q.age - p.age)[0]; if (!old) return null; const c = old.fall, tell = old.state !== 'clearing'; this._gone(old); if (tell) this._tell(old, 'time'); return c;
  }
  /** Lay the fall: push whoever is in its way, then switch it on. Never the other way round. If there is no room for the player anywhere it does not come; one that has to stay is tried again. */
  _settle(b) {
    b.owed = false; if (b.def.bare) return; const { ctx } = this, { P, rect, floor } = b, x = (rect[0] + rect[2]) / 2, z = (rect[1] + rect[3]) / 2, body = footed(ctx), road = b.kind === 'road', r = ROOF.heap[0], top = road ? b.roof : floor + ROOF.heap[1];
    if (body && P.enabled) {
      const l = P.toLocal(body.pos, _l).clone(), g = HAIR + STEP, [x0, z0, x1, z1] = rect; let spots = null; if (l.y > floor - 1.5 && l.y < top) {
        if (road) { if (within(rect, l, HAIR)) spots = [[l.x, z1 + g], [l.x, z0 - g], [x, z1 + g], [x, z0 - g], [x1 + g, l.z], [x0 - g, l.z], [x1 + g, z], [x0 - g, z]]; }
        else if (Math.hypot(l.x - x, l.z - z) < r + HAIR) { const a0 = Math.atan2(l.z - z, l.x - x); spots = Array.from({ length: 24 }, (_, i) => [x + Math.cos(a0 + (i * Math.PI) / 12) * (r + g), z + Math.sin(a0 + (i * Math.PI) / 12) * (r + g)]); }
      }
      if (spots && !shift(ctx, P, spots, floor)) { b.owed = b.keep; return; }
    }
    const c = this._take(b); if (!c) return; this._robots(b, x, z, road); if (!c.def.bay) { c.center.x = x; c.center.z = z; } this._stand(b, c, this._tall(c)); c.enabled = true; P.refreshBounds(); b.fall = c;
  }
  /** The robots that have come through it are thrown clear, to where there is room for them. */
  _robots(b, x, z, road) {
    const { ctx } = this, { P, rect, floor } = b, R = 0.55, far = ROOF.heap[0] + R, top = road ? b.roof : floor + ROOF.heap[1]; robotsOn(ctx, P, (l, t) => {
      const e = robotOf(ctx, t); if (!e?.pos?.isVector3 || e.airborne || l.y < floor - 0.6 || l.y > top - 0.1) return; let spots;
      if (road) { if (!within(rect, l, R)) return; spots = this._alongZ(b) ? [[l.x, rect[3] + R], [l.x, rect[1] - R]] : [[rect[2] + R, l.z], [rect[0] - R, l.z]]; spots.sort((p, q) => Math.hypot(p[0] - l.x, p[1] - l.z) - Math.hypot(q[0] - l.x, q[1] - l.z)); }
      else { if (Math.hypot(l.x - x, l.z - z) >= far) return; const a0 = Math.atan2(l.z - z, l.x - x); spots = Array.from({ length: 16 }, (_, i) => a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8)).map((a) => [x + Math.cos(a) * far, z + Math.sin(a) * far]); }
      const s = spots.find(([a, c]) => !ctx.physics.overlapsCapsule(P.toWorld(_w.set(a, floor + 0.05, c), _w), R - 0.1, 1.5, 0.05)) ?? (road ? spots[0] : null); if (s) { e.pos.x = s[0]; e.pos.z = s[1]; }
    });
  }
  /** Does a road run along z? Then there is salt beyond its x sides. */
  _alongZ(b) { const [, z0, x1, z1] = b.rect, z = (z0 + z1) / 2; return b.P.colliders.some((c) => c.kind === 'rib' && c.aabb.min.x < x1 + 0.1 && c.aabb.max.x > x1 + 0.1 && c.aabb.min.z < z && c.aabb.max.z > z && c.aabb.max.y > b.floor + 2 && c.aabb.min.y < b.floor + 1); }
  _tell(b, by) { this.place.emit('fall:clear', { platform: b.platform, bay: b.id, by }); }
  /** From now on it slumps. The event comes at the beginning. */
  _slump(b, by) { b.state = 'clearing'; b.t = ROOF.slump; this._tell(b, by); }
  /** The fall is gone. A bay stays down until it is set, with or without one. */
  _gone(b) { if (b.fall) b.fall.enabled = false; b.fall = null; b.state = 'down'; b.t = 0; }

  _restore(b) {
    this._mark(b); this._gone(b); b.state = 'up'; b.age = 0; b.owed = false; const body = footed(this.ctx);
    for (const q of b.props) { const c = q.collider; if (body && b.P.enabled && !c.enabled) { const l = b.P.toLocal(body.pos, _l), { x, z } = l; if (Math.abs(x - c.center.x) < 0.52 && Math.abs(z - c.center.z) < 0.52 && l.y > b.floor - 1.8 && l.y < b.roof) shift(this.ctx, b.P, [[c.center.x + 0.6, z], [c.center.x - 0.6, z], [x, c.center.z + 0.6], [x, c.center.z - 0.6]], b.floor); } c.enabled = true; q.state = 'set'; }
  }
  /** Everything up, whole and unlocked. No events. */
  clear() { for (const b of this.bays) { b.locked = false; b.by = null; this._restore(b); } this.place.refresh(); }
}
