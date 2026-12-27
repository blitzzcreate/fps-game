// Live rail: strips of conductor rails across the floor of the shed. Off, a short warning, on. The boards along them tell the phase.
import { BoxGeometry, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three'; import { mergeStatic } from '../../core/geometry.js'; import { palettize } from '../palette.js'; import { burnPlayer, playerOn, robotsOn } from '../harm.js';
import { TEAM } from '../../core/config.js'; import { DARK, glare, Lenses, plainBox, RED, YELLOW } from './models.js';
/** Seconds of each phase, in order. */
export const CYCLE = { off: 2.6, warn: 0.6, on: 1.4 }; const ORDER = Object.keys(CYCLE), TOTAL = ORDER.reduce((n, k) => n + CYCLE[k], 0);
const SHOCK = 22, DPS = 30, ROBOT = 80, TICK = 0.25, HIGH = 0.2 /* feet higher than this above the floor are clear of the rails */, EDGE = 0.1, SEG = 1.1, _v = new Vector3(), UP = new Vector3(0, 1, 0);
export class LiveRail {
  constructor(ctx, arts, lamps) {
    this.ctx = ctx; this.lamps = lamps; this.list = []; this.active = new Map(); ctx.assets.loadModel('yard/live');
    for (const a of arts) { const P = a.platform, cs = P.colliders.filter((c) => c.kind === 'live'); if (cs.length) this.active.set(P.id, false); cs.forEach((c, i) => this.list.push({ name: c.name, platform: P, collider: c, phase: 'off', t: 0, offset: (i / cs.length) * TOTAL, running: false, floor: c.aabb.min.y, center: new Vector3(c.center.x, c.aabb.min.y, c.center.z), tick: 0, inside: false, lens: null, ids: [], glares: [] })); }
    const find = (id, name) => this.list.find((z) => z.platform.id === id && z.name === name);
    this.api = { zones: (id) => (id ? this.list.filter((z) => z.platform.id === id) : this.list), /** t: seconds left in this phase (0 while switched off). */ state: (id, name) => { const z = find(id, name); return z ? { phase: z.phase, t: Math.max(0, z.t) } : { phase: 'off', t: 0 }; }, setActive: (id, on = true) => this._active(id, on),
      /** The strip that holds a point in platform space (feet), or null. */ at: (P, l) => this.list.find((z) => z.platform === P && this._in(z, l)) ?? null };
  }
  _in(z, l, pad = -EDGE) { const c = z.collider; return Math.abs(l.x - c.center.x) < c.half.x + pad && Math.abs(l.z - c.center.z) < c.half.z + pad && l.y < z.floor + HIGH && l.y > z.floor - 0.3; }
  _active(id, on) { if (!this.active.has(id) || this.active.get(id) === !!on) return; this.active.set(id, !!on); for (const z of this.list) if (z.platform.id === id) { if (on) this._start(z); else this._stop(z); } }
  /** The strips of a section run one after the other. Each begins dead, however soon its turn is. */
  _start(z) { z.running = true; z.phase = 'off'; z.t = CYCLE.off * 0.4 + z.offset; z.inside = false; this._show(z); }
  _stop(z) { const was = z.phase; z.running = false; z.phase = 'off'; z.t = 0; z.inside = false; this._show(z); if (was !== 'off') this._emit(z); }
  _emit(z) { this.ctx.events.emit('live:phase', { platform: z.platform.id, name: z.name, phase: z.phase, pos: z.platform.toWorld(z.center, new Vector3()) }); }
  _show(z) { const c = z.phase === 'on' ? RED : z.phase === 'warn' ? YELLOW : DARK; for (const i of z.ids) z.lens.set(i, c); z.glares.forEach((g) => { g.on = z.phase === (g.which ?? 'on'); }); }
  build() {
    const by = new Map(); for (const z of this.list) by.set(z.platform, [...(by.get(z.platform) ?? []), z]);
    for (const [P, zs] of by) {
      const boards = new Lenses(P, zs.reduce((n, z) => n + 2 * Math.ceil(z.collider.half.x * 2 / SEG + 1), 0), new BoxGeometry(1, 1, 1)), all = new Group(); all.name = 'live_rail'; const src = this.ctx.assets.scene('yard/live'), seg = src?.getObjectByName('SEGMENT'), end = src?.getObjectByName('END');
      const mats = []; for (const z of zs) {
        const c = z.collider, len = c.half.x * 2, n = Math.max(1, Math.round(len / SEG)), k = len / (n * SEG), y = z.floor; z.lens = boards;
        for (let i = 0; i < n; i++) { const x = c.center.x - c.half.x + (i + 0.5) * SEG * k; mats.push(new Matrix4().compose(new Vector3(x, y, c.center.z), new Quaternion(), new Vector3(k, 1, 1))); for (const s of [-1, 1]) z.ids.push(boards.add(new Vector3(x, y + 0.145, c.center.z + s * (c.half.z - 0.07)), new Vector3(SEG * k * 0.8, 0.02, 0.07))); }
        for (const s of [-1, 1]) { const at = new Vector3(c.center.x + s * (c.half.x - 0.14), y, c.center.z - c.half.z + 0.12); if (end) { const e = end.clone(true); e.position.copy(at); if (s < 0) e.rotation.y = Math.PI; all.add(e); } const g = at.clone(); g.y += 1.12; for (const [color, which] of [['amber', 'warn'], ['red', 'on']]) { const l = glare(this.lamps, P, g, { name: z.name, color, intensity: 1.3, size: 1.7 }); if (l) { l.which = which; z.glares.push(l); } } z.ids.push(boards.add(g, new Vector3(0.16, 0.16, 0.16))); }
        if (!seg) for (const s of [-0.5, 0.5]) { const r = plainBox(len, 0.1, 0.08, 0x9a9890); r.position.set(c.center.x, y + 0.07, c.center.z + s * c.half.z); all.add(r); }
      }
      if (seg) { const g = new Group(), s = seg.clone(true); s.position.set(0, 0, 0); g.add(s); palettize(g); for (const m of mergeStatic(g).meshes) { const I = new InstancedMesh(m.geometry, m.material, mats.length); mats.forEach((x, i) => I.setMatrixAt(i, x)); I.castShadow = I.receiveShadow = true; I.name = 'live_segments'; I.computeBoundingSphere(); P.object3D.add(I); } }
      palettize(all); mergeStatic(all); P.object3D.add(all);
    }
  }
  update(dt) {
    for (const z of this.list) { if (!z.running || !z.platform.enabled) continue; let left = dt; while (left > 0) { const h = Math.min(left, z.t); if (z.phase === 'on') this._bite(z, h); z.t -= h; left -= h; if (z.t <= 1e-9) { z.phase = ORDER[(ORDER.indexOf(z.phase) + 1) % 3]; z.t = CYCLE[z.phase]; z.tick = 0; z.inside = false; z.robots = 0; this._show(z); this._emit(z); if (z.phase === 'on') this._bite(z, 0); } } }
  }
  /** h seconds of current through whoever stands on it. The first touch hurts at once, once per pulse. */
  _bite(z, h) {
    const { ctx } = this, P = z.platform; playerOn(ctx, P, (l, p) => { if (!this._in(z, l)) return; if (!z.inside) { z.inside = true; z.tick = 0; this._zap(z, SHOCK, p); } z.tick += h; while (z.tick >= TICK - 1e-9 && p.alive) { z.tick -= TICK; this._zap(z, DPS * TICK, p); } });
    const first = h === 0; z.robots = (z.robots ?? 0) + h; if (!first && z.robots < TICK - 1e-9) return; if (!first) z.robots -= TICK;
    robotsOn(ctx, P, (l, t) => { if (!this._in(z, l, 0.1)) return; const point = t.aimPoint ? t.aimPoint(new Vector3()) : P.toWorld(l, new Vector3()); ctx.combat.damage(t, { amount: ROBOT * TICK, point, normal: UP.clone(), dir: UP.clone(), zone: 'body', weapon: 'live', team: TEAM.NEUTRAL, source: 'live', type: 'shock', impulse: 0.5 }); });
  }
  _zap(z, amount) { const { ctx } = this, at = ctx.player.body.pos; burnPlayer(ctx, z.platform, amount, 'live', _v.set(z.platform.toLocal(at, _v).x, z.floor, z.collider.center.z).clone(), 'shock'); }
  reset() { for (const id of this.active.keys()) this.active.set(id, false); for (const z of this.list) { z.running = z.inside = false; z.phase = 'off'; z.t = z.tick = 0; this._show(z); } }
}
