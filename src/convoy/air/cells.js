// The gas cells. A rip panel lets one go: a whistle, a jet down its lane, then it hangs slack and what was a wall is a gap, and after a while it stands again.
// Everything solid and every draught is changed from step(), inside the core's own tick and before the player moves. A cell never fills where somebody stands ('up'); one that comes up from below ('down') lifts whoever stands on it.
import { Vector3 } from 'three'; import { TEAM } from '../../core/config.js'; import { GAS, SHIP } from '../../world/layout.js'; import { AMBER, UP, WAX, feetOf, putAt } from './place.js';
const _l = new Vector3(), _f = new Vector3(), _w = new Vector3();
/** Hits closer together than this are one burst: the panel says so once. */ const BURST = 0.45;
/** An interrupted cell lets go again this fast, fills a second. */ const LET = { up: 5, down: 1.25 };
/** Seconds before it tries again. */ const AGAIN = 0.8;
/** What no jet shifts, if the robot does not say so itself (`enemy.held`). */ const HELD = new Set(['rigger', 'adjuster']);

export class Cells {
  /** torn(cell): the jet of a cell has begun to blow. */
  constructor(ctx, place, torn) {
    this.ctx = ctx; this.place = place; this.torn = torn; const A = ctx.physics.draughts; this.hot = new Map(place.Ps.map((P) => [P.id, []]));
    this.list = place.Ps.flatMap((P) => P.def.cells.map((d) => ({
      id: d.id, platform: P.id, kind: d.kind, /** full, warn, venting, slack, filling */ state: 'full', /** 1 stands, 0 hangs slack. */ fill: 1, locked: false, by: null, /** Seconds left of the state. */ t: 0, P, def: d, lane: d.lane, side: d.side ?? null, seconds: d.seconds ?? GAS.jet,
      collider: d.collider ? P.collider(d.collider) : null, net: d.net ? P.collider(d.net) : null, base: d.box ? [d.box[1], d.box[4]] : null, panels: [], tele: null, pinged: -9, met: new Set(),
      draught: A.add({ name: `${P.id}/${d.id}`, kind: d.kind === 'riser' ? 'riser' : 'jet', platform: P, rect: d.lane.rect, y0: d.lane.y0, y1: d.lane.y1, dir: d.lane.dir }),
    })));
    for (const c of this.list) for (const name of c.def.panels) this._panel(c, name);
    const me = this; this.api = {
      list: this.list, get: (id, cid) => me.get(id, cid), vent: (id, cid, by, o) => me.vent(me.get(id, cid), by, o),
      /** A locked panel answers only to the script. */ lock(id, cid, on = true) { const c = me.get(id, cid); if (c) c.locked = !!on; },
      /** Stands again at once (the boss, a reset); not on top of the player or a robot. */ fill: (id, cid) => me.fill(me.get(id, cid)),
      /** Cells of a section that are about to blow or blowing. A new list only when that changes. */ danger: (id) => me.hot.get(id) ?? [], clear: () => me.clear(),
    };
  }
  get(id, cid) { return this.list.find((c) => c.platform === id && c.id === cid) ?? null; }
  emit(n, c, e) { this.place.emit(n, { platform: c.platform, cell: c.id, ...e }); }
  _panel(c, name) {
    const m = c.P.marker(name), at = new Vector3(-Math.sin(m.ry), 0, -Math.cos(m.ry)).multiplyScalar(0.12).add(m.pos); // a little off whatever it is mounted on
    c.panels.push(this.place.mark(c.P, name, at, 0.32, 'panel', () => {
      const now = this.ctx.time.now, went = this._ready(c, 'player'); if (went || now - c.pinged > BURST || now < c.pinged) this.emit('cell:ping', c, { panel: name, by: 'player', pos: c.P.toWorld(m.pos, new Vector3()) }); c.pinged = now;
      if (went) this.vent(c, 'player'); return { dealt: 0, killed: false, blocked: !went && c.locked && c.state === 'full' };
    }, { cell: c, panel: name }));
  }

  // ── orders
  _ready(c, by) { return this.place.on && c.state === 'full' && (!c.locked || by === 'script'); }
  vent(c, by = 'script', { warn = by === 'player' ? GAS.warn : GAS.warnBy } = {}) {
    if (!c || !this._ready(c, by)) return false; this._go(c, 'warn', warn); c.by = by; this._strip(c, warn); this.emit('cell:warn', c, { kind: c.kind, lane: c.lane, time: warn, by }); return true;
  }
  fill(c) { if (!c || c.state === 'full' || this._blocked(c) || this._under(c, this.place.body)) return false; this._full(c); this.emit('cell:full', c); return true; }
  /** Everything stands, unlocked. No events. Whoever is where a cell was slack is put aside in the next step. */
  clear() { for (const c of this.list) { c.locked = false; c.by = null; c.pinged = -9; this._full(c); } }

  _go(c, state, t) {
    c.state = state; c.t = t; const there = state === 'full' || state === 'warn'; for (const p of c.panels) p.alive = there; // torn off it stops no bullets
    const hot = state === 'warn' || state === 'venting', L = this.hot.get(c.platform); if (hot !== L.includes(c)) this.hot.set(c.platform, hot ? [...L, c] : L.filter((x) => x !== c));
  }
  _full(c) { this._unmark(c); c.draught.speed = 0; this._go(c, 'full', 0); this._shape(c, 1); }
  _unmark(c) { c.tele?.stop?.(); c.tele = null; }
  _strip(c, time) {
    if (!(time > 0)) return; const { P, kind, lane: { rect: [x0, z0, x1, z1], y0, dir } } = c, color = c.by === 'player' ? AMBER : WAX, w = (x, y, z) => P.toWorld(new Vector3(x, y, z), new Vector3());
    if (kind === 'flank') { // there is no floor out here: it lies on the skin of the hull, where one sees it from the skiff
      const v = P.marker(c.def.valve).pos, n = P.toWorld(v, new Vector3()); n.set(n.x, n.y - SHIP.axis, 0).normalize(); const a = P.toWorld(v, new Vector3()).addScaledVector(n, 0.6); c.tele = this.place.strip(P, a, a.clone().setZ(P.position.z + (dir[2] < 0 ? z0 : z1)), 4, time, color, n); return;
    }
    const y = y0 + (kind === 'riser' ? 0.3 : 0.6) + 0.03, x = (x0 + x1) / 2, z = (z0 + z1) / 2, along = Math.abs(dir[0]) > 0.5, back = along ? dir[0] < 0 : dir[2] < 0;
    c.tele = along ? this.place.strip(P, w(back ? x1 : x0, y, z), w(back ? x0 : x1, y, z), z1 - z0, time, color) : this.place.strip(P, w(x, y, back ? z1 : z0), w(x, y, back ? z0 : z1), x1 - x0, time, color);
  }

  // ── every tick
  step(dt) { for (const c of this.list) { if (c.state !== 'full') this._work(c, dt); if (c.collider) this._guard(c); } }
  _work(c, dt) {
    c.t -= dt; const { kind } = c;
    if (c.state === 'warn') {
      if (c.t > 0) return; const over = c.t; this._unmark(c); this._go(c, 'venting', over + c.seconds); c.met.clear(); c.draught.by = c.by; c.draught.speed = kind === 'riser' ? GAS.up : GAS.speed;
      this.emit('cell:jet', c, { kind, by: c.by, on: true, pos: c.P.markerWorld(c.def.valve), dir: c.P.dirToWorld(new Vector3(...c.lane.dir)), time: c.seconds }); if (c.state !== 'venting') return; this.torn(c);
    }
    if (c.state === 'venting') {
      this._throw(c); if (c.state !== 'venting') return; /* somebody who heard of a death has put it back */ if (c.fill > 0) this._shape(c, Math.max(0, 1 - (c.seconds - c.t) / GAS.sag)); if (c.t > 0) return; c.draught.speed = 0; this._go(c, 'slack', c.t + GAS.slack);
      this.emit('cell:jet', c, { kind, by: c.by, on: false }); if (c.state === 'slack') this.emit('cell:slack', c, { kind, time: GAS.slack }); return;
    }
    if (c.state === 'slack') { if (c.fill > 0) this._shape(c, Math.max(0, c.fill - (LET[c.def.slack] ?? 5) * dt)); if (c.t > 0 || this._blocked(c)) return; this._go(c, 'filling', GAS.fill); this.emit('cell:fill', c, { kind, time: GAS.fill }); return; }
    if (c.state === 'filling') { if (this._blocked(c)) return this._hold(c); this._shape(c, Math.min(1, 1 - Math.max(0, c.t) / GAS.fill)); if (c.t <= 0) { this._go(c, 'full', 0); this.emit('cell:full', c); } }
  }
  /** Somebody has got in the way of one that is filling: it lets go again, and tries again in a moment. */
  _hold(c) { this._go(c, 'slack', AGAIN); this.emit('cell:slack', c, { kind: c.kind, time: AGAIN }); }

  /** The collider follows `fill`; the netting is there to walk on as soon as the cell is out of the way. */
  _shape(c, fill) {
    c.fill = fill; if (c.collider) { const { slack, to } = c.def; let [y0, y1] = c.base; if (slack === 'up') y0 = Math.min(y1 - 0.1, y0 + to * (1 - fill)); else y1 = y0 + to + (y1 - y0 - to) * fill; const k = c.collider; k.half.y = (y1 - y0) / 2; k.center.y = (y0 + y1) / 2; k.refresh(); c.P.refreshBounds(); }
    if (c.net) { const on = fill < 0.05; if (on && !c.net.enabled) this._net(c); else c.net.enabled = on; }
  }
  /** The netting comes down. Whoever has run in under the cell already stands on it, not in it. */
  _net(c) {
    c.net.enabled = true; const b = this.place.body; if (!b || !c.P.enabled || !this.ctx.physics.overlapsCapsule(b.pos, b.radius, b.height, 0.05)) return;
    c.P.toLocal(b.pos, _l); const { x, z } = _l, a = c.net.aabb; if (x < a.min.x - 0.4 || x > a.max.x + 0.4 || z < a.min.z - 0.4 || z > a.max.z + 0.4) return; const h = this.ctx.physics.raycast(c.P.toWorld(_w.set(x, a.max.y + 1, z), _w), _down, a.max.y - a.min.y + 2, { solidOnly: true, salt: false, platforms: [c.P] }), y = h ? h.point.y - c.P.position.y + b.radius * (1 / Math.max(0.5, h.normal.y) - 1) /* on a slope the round end of the capsule stands higher */ : a.max.y;
    putAt(this.ctx, b, c.P, [[x, y + 0.02, z], [x, _l.y, a.max.z + 0.5], [x, _l.y, a.min.z - 0.5]]);
  }

  // ── who is where
  /** Is l (platform space) over the ground plan of a cell, give or take pad? */
  _plan(c, l, pad) { const B = c.def.box; if (c.def.round) return Math.hypot(l.x - (B[0] + B[3]) / 2, l.z - (B[2] + B[5]) / 2) < (B[3] - B[0]) / 2 + pad; return l.x > B[0] - pad && l.x < B[3] + pad && l.z > B[2] - pad && l.z < B[5] + pad; }
  /** May it not fill just now? The player, where one comes down; a robot, where any of them goes. */
  _blocked(c) {
    const B = c.def.box; if (!B || !c.P.enabled) return false; const b = this.place.body; if (b && c.def.slack === 'up') { c.P.toLocal(b.pos, _l); if (this._plan(c, _l, 0.4) && _l.y > B[1] - 1 && _l.y < B[4]) return true; }
    for (const e of this.ctx.enemies?.list ?? []) { if (!e.alive || e.platform !== c.P || !e.root) continue; feetOf(e, _f); if (this._plan(c, _f, 0.3) && _f.y > B[1] - 1 && _f.y < B[4] - 0.3) return true; } return false;
  }
  /** Would the player be inside of it if it stood? */
  _under(c, b) { const B = c.def.box; if (!b || !B || !c.P.enabled) return false; c.P.toLocal(b.pos, _l); return this._plan(c, _l, 0.4) && _l.y > B[1] - 1.8 && _l.y < B[4] - 0.05; }
  /** The last net: a teleport, a reset or a script can put the player where a cell is solid. The collider alone would press them through the grating, so they are set beside it, or it gives way. */
  _guard(c) {
    const b = this.place.body; if (!b || !c.P.enabled) return; const k = c.collider, y0 = k.center.y - k.half.y, y1 = k.center.y + k.half.y; c.P.toLocal(b.pos, _l); if (!this._plan(c, _l, 0) || _l.y > y1 - 0.45 || _l.y + b.height < y0 + 0.1) return;
    if (c.def.slack === 'up' && (c.state === 'slack' || c.state === 'venting')) return this._shape(c, 0); // on its way up: at once, then
    const { x, y, z } = _l, B = c.def.box, g = b.radius + 0.06, ys = [y, Math.max(B[1], c.lane.y0 + 0.6)], spots = []; if (c.def.round) { const cx = (B[0] + B[3]) / 2, cz = (B[2] + B[5]) / 2, r = (B[3] - B[0]) / 2 + g, a0 = Math.atan2(z - cz, x - cx); for (let i = 0; i < 16; i++) for (const h of ys) spots.push([cx + Math.cos(a0 + (i * Math.PI) / 8) * r, h, cz + Math.sin(a0 + (i * Math.PI) / 8) * r]); }
    else for (const h of ys) for (const u of [x, (B[0] + B[3]) / 2]) spots.push([u, h, B[5] + g], [u, h, B[2] - g]);
    if (c.def.slack === 'down') spots.push([x, y1, z]); if (putAt(this.ctx, b, c.P, spots)) return; if (c.def.slack === 'up') { this._unmark(c); c.draught.speed = 0; this._go(c, 'slack', AGAIN); this._shape(c, 0); this.emit('cell:slack', c, { kind: c.kind, time: AGAIN }); }
    else { c.P.toWorld(_w.set(x, y1 + 0.03, z), b.pos); b.vel.y = 0; }
  }

  // ── what the jet does to robots that do not feel the air themselves (the stand-ins). The real ones do, and nobody helps them.
  _throw(c) {
    const { ctx } = this, E = ctx.enemies; if (c.kind === 'riser' || !E || E.drifts) return; let hit = null;
    for (const e of E.list) { if (!e.alive || (e.held ?? HELD.has(e.type)) || !e.root || e.platform !== c.P || c.met.has(e)) continue; feetOf(e, _f); const [x0, z0, x1, z1] = c.lane.rect; if (_f.x > x0 && _f.x < x1 && _f.z > z0 && _f.z < z1 && _f.y > c.lane.y0 && _f.y < c.lane.y1) (hit ??= []).push(e); }
    if (!hit) return; const dir = c.P.dirToWorld(new Vector3(...c.lane.dir)), team = c.by === 'player' ? TEAM.PLAYER : TEAM.NEUTRAL;
    for (const e of hit) { if (!e.alive) continue; c.met.add(e); if (c.lane.open) E.kill?.(e, { weapon: 'overboard', type: 'gust', team, dir }); else ctx.combat.damage(e.target, { amount: GAS.robots, point: new Vector3().setFromMatrixPosition(e.root.matrixWorld), normal: dir.clone().negate(), dir, zone: 'body', weapon: 'jet', team, source: 'jet', type: 'gust' }); }
  }
}
const _down = UP.clone().negate();
