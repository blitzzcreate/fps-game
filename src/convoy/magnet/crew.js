// What a live coil does to steel robots that cannot look after themselves: light ones fly to the face and are held flat against it, heavy ones are drawn along the floor. Whoever sets `ctx.enemies.steel` does all of this itself, and then nothing here touches them.
import { Vector3 } from 'three'; import { MAGNET } from '../../world/layout.js';
/** Whom a coil only slows. Also for robots that say nothing of their weight. */ export const HEAVY = new Set(['bulwark', 'coupler', 'bailiff', 'registrar', 'hewer', 'adjuster', 'diver', 'sealer', 'condenser', 'mason', 'keeper']);
/** Brass is not steel. */ const brass = (e) => e.type === 'brasshand' || !!e.target?.brass;
/** m/s at which one is dragged, a light one and a heavy one; how near the face a heavy one gets. The stand-ins hang in the middle of their capsule. */ const DRAG = [9, 1.2], CLOSE = 1.6, HIP = 0.9;
const _a = new Vector3(), _d = new Vector3(), _l = new Vector3(), DOWN = new Vector3(0, -1, 0);

export class Crew {
  constructor(ctx, place) { this.ctx = ctx; this.place = place; /** robot -> {c, heavy, at (local place), spot (of the face), there}. */ this.pins = new Map(); }
  get mine() { return !this.ctx.enemies?.steel; }
  get real() { return this.ctx.game?.using?.enemies === 'real'; }
  _say(e, on, c) { this.place.emit('enemy:pinned', { enemy: e, on, pos: e.root.getWorldPosition(new Vector3()), coil: c.id, platform: c.platform }); }
  /** Where a robot is, for whoever moves it: the real ones keep their own place, and the feet are it. */
  _spot(e) { return this.real && e.pos ? e.pos : e.root.position; }
  _move(e, q) { const p = this._spot(e); p.copy(q.at); if (this.real) { e.vel?.set(0, 0, 0); e.vy = 0; e.stagger?.(0.3); } else e.root.updateWorldMatrix(true, false); }
  /** Has this coil got hold of this robot, on its face or on the way there? The real ones say so themselves (enemies/lodestar.js). */
  holds(e, c) { if (e.toss?.kind === 'pin') return e.toss.rec === c.rec; const q = this.pins.get(e); return !!q && q.c === c && !q.heavy; }
  drag(c, dt) {
    if (!this.mine) return; const { pins } = this, up = this.real ? HIP : 0; for (const e of this.ctx.enemies?.list ?? []) {
      if (!e.alive || !e.root || e.platform !== c.P || e.mode === 'wait' || brass(e)) continue; let q = pins.get(e); if (q && q.c !== c) continue; const p = this._spot(e);
      if (!q) { _l.copy(p); _l.y += up; if (_l.distanceTo(_d.fromArray(c.def.at)) > c.def.reach || !this.ctx.physics.clearLine(c.P.toWorld(_l, _a), c.rec.pos)) continue; let n = 0; for (const o of pins.values()) if (o.c === c && !o.heavy) n++; const heavy = HEAVY.has(e.type), f = c.def.face, spot = new Vector3().fromArray(c.def.at).addScaledVector(_d.fromArray(f), 0.6); if (n) { const a = n * 2.4; /* the next ones beside the first */ spot[f[0] ? 'z' : 'x'] += 0.55 * Math.cos(a); spot[f[1] ? 'z' : 'y'] += 0.55 * Math.sin(a); } spot.y -= up; pins.set(e, (q = { c, heavy, at: p.clone(), spot, there: false })); }
      _d.subVectors(q.spot, q.at); if (q.heavy) { _d.y = 0; const r = _d.length(); if (r <= CLOSE) continue; const way = _d.multiplyScalar(1 / r), go = DRAG[1] * dt; if (this.real) e.shove?.(way.x, way.z, go * 7); else { q.at.copy(p).addScaledVector(way, go); this._move(e, q); } continue; }
      const r = _d.length(), go = DRAG[0] * dt; if (r > go) q.at.addScaledVector(_d, go / r); else q.at.copy(q.spot); this._move(e, q); if (r <= go && !q.there) { q.there = true; e.vuln = MAGNET.pin; this._say(e, true, c); }
    }
  }
  /** It lets go: down they come, and are dazed. */
  release(c) {
    for (const [e, q] of this.pins) {
      if (q.c !== c) continue; this.pins.delete(e); e.vuln = 1; if (!e.alive || q.heavy) continue; const hip = this.real ? 0 : HIP; c.P.toWorld(_l.copy(q.at).setY(q.at.y + 0.3), _a); const h = this.ctx.physics.raycast(_a, DOWN, 40, { solidOnly: true, salt: false }); if (h) q.at.y = c.P.toLocal(h.point, _l).y + hip; this._move(e, q); if (this.real) e.stagger?.(MAGNET.loose); else e.dazed = MAGNET.loose; if (q.there) this._say(e, false, c);
    }
  }
  clear() { for (const [e] of this.pins) e.vuln = 1; this.pins.clear(); }
}
