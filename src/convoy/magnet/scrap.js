// Loose steel: where it lies, on its way to the face of its coil, held there, down in a heap at the foot, and winched back to where it lay. It strikes whoever is in its lane once while it runs and once when it drops, however many pieces there are. A heap is one box a coil, and cover for as long as something lies in it.
// Whoever hangs on the coil that calls it, or is on the way there, is spared by it, unless they stood in one of its lanes when the coil came on; and so is whoever comes down together with it: to be shot at while they hang there is what they are held for.
// Nobody is ever shut in: a box that would come to be where somebody stands waits until they have gone.
import { Vector3 } from 'three'; import { MAGNET } from '../../world/layout.js'; import { apart, teamOf } from './place.js';
/** How near a piece has to come to the middle of a body, besides half its size; round the middle of a heap; m/s² that it falls at. */ export const NEAR = 0.45, DROP = 1.4, G = 20;
/** Metres over the higher end that the winch lifts a piece on its way back. */ const LIFT = 2;
const _a = new Vector3(), _w = new Vector3(), ease = (k) => k * k * (3 - 2 * k);
/** So far round a piece it hits. */ export const reach = (s) => Math.max(...s.def.size) / 2 + NEAR;

export class Scrap {
  /** holds(enemy, coil): has this coil got hold of this robot? */
  constructor(ctx, place, coilOf, holds = () => false) {
    this.ctx = ctx; this.place = place; this.coilOf = coilOf; this.holds = holds;
    /** state: 'lying' | 'warn' (its coil is about to take it) | 'flying' | 'held' | 'falling' | 'heap' | 'back' (on the winch). at: its middle, on its platform, whatever the state. late: its box waits for somebody to step aside. */
    this.list = place.Ps.flatMap((P) => P.def.scrap.map((d) => ({ id: d.id, platform: P.id, kind: d.kind, state: 'lying', coil: d.coil, def: d, P, at: new Vector3(...d.at), v: 0, t: 0, by: null, from: new Vector3(), late: false, collider: P.collider(`scrap_${d.id}`) })));
    /** By coil: its pieces, its heap, is there something in it, and whom it has struck. */ this.piles = new Map(); for (const s of this.list) { const c = coilOf(s.platform, s.coil); this.pile(c).pieces.push(s); }
    this.api = { list: this.list, get: (id, n) => this.list.find((s) => s.platform === id && s.id === n) ?? null, /** Everything back where it lay. */ relay: (id = null) => { for (const s of this.list) if (!id || s.platform === id) this._lie(s); for (const q of this.piles.values()) if (!id || q.P.id === id) this._level(q); }, clear: () => this.clear() };
  }
  pile(c) { let q = this.piles.get(c); if (!q) this.piles.set(c, (q = { P: c.P, foot: c.def.foot, heap: c.P.collider(`heap_${c.id}`), pieces: [], full: false, had: new Set(), /** Who stood in a lane when it came on. */ lane: new Set() })); return q; }
  of(c) { return this.pile(c).pieces; }
  _level(q) { q.full = false; if (q.heap) q.heap.enabled = false; }
  _box(s, on) { if (!s.collider) return; s.collider.enabled = on && !this.place.busy(s.P, s.collider); s.late = on && !s.collider.enabled; }
  _lie(s) { s.state = 'lying'; s.at.fromArray(s.def.at); s.v = s.t = 0; s.by = null; this._box(s, true); }

  // ── what its coil does to it
  warn(c) { for (const s of this.of(c)) if (s.state === 'lying') s.state = 'warn'; }
  calm(c) { for (const s of this.of(c)) if (s.state === 'warn') s.state = 'lying'; }
  start(c) { const q = this.pile(c); q.had.clear(); q.lane.clear(); const F = this.place.folk(c.P), face = new Vector3(...c.def.at); for (const s of q.pieces) if (s.state !== 'falling') for (let i = 0; i < F.n; i++) if (apart(s.at, face, F[i].lo, F[i].hi) <= reach(s)) q.lane.add(F[i].key); for (const s of q.pieces) { if (s.state === 'falling') continue; s.state = 'flying'; s.by = c.by; s.from.copy(s.at); this._box(s, false); this.place.emit('scrap:fly', { platform: s.platform, scrap: s.id, coil: s.coil, by: c.by, pos: s.P.toWorld(s.at, new Vector3()), lane: [...s.at.toArray(), ...c.def.at] }); } this._level(q); }
  release(c) { const q = this.pile(c); q.had.clear(); for (const e of this.ctx.enemies?.list ?? []) if (e.alive && this.holds(e, c)) q.had.add(e); for (const s of q.pieces) if (s.state === 'held' || s.state === 'flying') { s.state = 'falling'; s.v = 0; s.by = c.by; } }

  /** Every coil has gone off at once: what is up comes down. */
  loose() { for (const s of this.list) if (s.state === 'warn') s.state = 'lying'; else if (s.state === 'held' || s.state === 'flying') { s.state = 'falling'; s.v = 0; } }

  /** Whoever a piece touches on its way from `was` to where it is now. */
  _strike(s, was, r) {
    const { ctx, place } = this, c = this.coilOf(s.platform, s.coil), { had, lane } = this.pile(c), F = place.folk(s.P); let hit = null; for (let i = 0; i < F.n; i++) { const f = F[i]; if (had.has(f.key) || apart(was, s.at, f.lo, f.hi) > r || (f.enemy && !lane.has(f.key) && this.holds(f.enemy, c))) continue; had.add(f.key); (hit ??= []).push([f.enemy, new Vector3().addVectors(f.lo, f.hi).multiplyScalar(0.5)]); } if (!hit) return;
    /* only now: they may die of it */ for (const [e, at] of hit) { const point = s.P.toWorld(at, at), dir = s.P.dirToWorld(_w.subVectors(s.at, s.from).lengthSq() > 1e-6 ? _w.normalize() : _w.set(0, -1, 0), new Vector3()), info = { type: 'scrap', weapon: 'scrap', by: s.by, on: s.id, source: 'scrap', point, normal: dir.clone().negate(), dir, zone: 'body', impulse: 6 }; if (e) ctx.combat.damage(e.target, { ...info, amount: MAGNET.scrapRobots, team: teamOf(s.by) }); else ctx.player.damage(MAGNET.scrap, { ...info, amount: MAGNET.scrap, team: 'neutral' }); }
  }
  step(dt) { for (const q of this.piles.values()) this._pile(q); for (const s of this.list) this._piece(s, dt); }
  _pile(q) { if (!q.full) return; if (!q.pieces.some((s) => s.state === 'heap')) return void this._level(q); if (q.heap && !q.heap.enabled && !this.place.busy(q.P, q.heap)) q.heap.enabled = true; }
  _piece(s, dt) {
    const { place } = this, c = this.coilOf(s.platform, s.coil); if (s.state === 'lying' || s.state === 'warn' || s.state === 'held') { if (s.late && !place.busy(s.P, s.collider)) this._box(s, true); return; } const was = _a.copy(s.at);
    if (s.state === 'flying') { _w.fromArray(c.def.at).sub(s.at); const left = _w.length(), go = MAGNET.fly * dt, there = go >= left; if (there) s.at.fromArray(c.def.at); else s.at.addScaledVector(_w, go / left); this._strike(s, was, reach(s)); if (there) { s.state = 'held'; place.emit('scrap:held', { platform: s.platform, scrap: s.id, coil: s.coil, pos: c.rec.pos.clone() }); } return; }
    if (s.state === 'falling') { const [x, y, z] = c.def.foot, k = Math.min(1, 6 * dt); s.v += G * dt; s.at.set(s.at.x + (x - s.at.x) * k, s.at.y - s.v * dt, s.at.z + (z - s.at.z) * k); if (s.at.y > y + 0.5) return; s.at.set(x, y + 0.5, z); s.state = 'heap'; s.t = MAGNET.heap; this._strike(s, s.at, DROP); this.pile(c).full = true; place.emit('scrap:land', { platform: s.platform, scrap: s.id, by: s.by, pos: s.P.toWorld(s.at, new Vector3()) }); return; }
    if (s.state === 'heap') { if ((s.t -= dt) > 0) return; s.state = 'back'; s.t = MAGNET.back; s.by = null; s.from.copy(s.at); place.emit('scrap:back', { platform: s.platform, scrap: s.id, time: MAGNET.back, pos: s.P.toWorld(s.at, new Vector3()) }); return; }
    // On the winch: up, across, down, and it hangs over the place until nobody stands there.
    s.t -= dt; const home = _w.fromArray(s.def.at), top = Math.max(home.y, s.from.y) + LIFT, k = 1 - Math.max(0, s.t) / MAGNET.back, up = ease(Math.min(1, k / 0.25)), over = ease(Math.min(1, Math.max(0, (k - 0.2) / 0.5))), down = ease(Math.max(0, (k - 0.7) / 0.3)); if (down > 0 && s.collider && place.busy(s.P, s.collider, 0.8)) { s.t += dt; return; }
    s.at.set(s.from.x + (home.x - s.from.x) * over, down > 0 ? top + (home.y - top) * down : s.from.y + (top - s.from.y) * up, s.from.z + (home.z - s.from.z) * over); if (s.t <= 0) this._lie(s);
  }
  clear() { for (const s of this.list) { this._lie(s); if (s.collider) { s.collider.enabled = true; s.late = false; } } for (const q of this.piles.values()) { this._level(q); q.had.clear(); } }
}
