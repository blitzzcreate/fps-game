// Steam vents in the refinery floor: idle, a hissing warning, then a jet that scalds anything standing in it.
import { Vector3, Object3D } from 'three'; import { TEAM } from '../core/config.js';
const IDLE = 2.6, WARN = 1.0, JET = 1.7, TICK = 0.25, R = 0.72, H = 3.2, _l = new Vector3(), _w = new Vector3();
export class Vents {
  constructor(ctx, arts) {
    this.ctx = ctx; this.list = []; this.active = new Map(); for (const art of arts) { const P = art.platform, ms = P.markersOf('vent'); if (ms.length) this.active.set(P.id, true); ms.forEach((m, i) => { const node = new Object3D(); node.position.copy(m.pos); node.position.y += 0.06; P.object3D.add(node); this.list.push({ name: m.name, art, platform: P, pos: m.pos.clone(), node, offset: i * 1.35, state: 'idle', t: 0, tick: 0, fx: null, snd: null, hits: new Map() }); }); }
  }
  build(mine = () => true) { for (const v of this.list) { if (!mine(v.platform)) continue; v.lamps = v.art.lamps.find(v.name, v.platform); for (const l of v.lamps) l.idle = 0.18; this._rest(v); } }
  _rest(v) { this._stop(v); v.t = 0.6 + v.offset; }
  setActive(id, on) { this.active.set(id, on); if (!on) for (const v of this.list) if (v.platform.id === id) this._stop(v); }
  _stop(v) { v.fx?.stop?.(); v.snd?.stop?.(0.25); v.fx = v.snd = null; v.state = 'idle'; v.t = IDLE; for (const l of v.lamps ?? []) l.on = false; }
  update(dt) {
    if (dt <= 0) return; const { ctx } = this, cam = ctx.camera.position;
    for (const v of this.list) {
      if (!this.active.get(v.platform.id) || !v.platform.enabled) continue; v.t -= dt; const near = v.node.getWorldPosition(_w).distanceToSquared(cam) < 45 * 45;
      if (v.t <= 0) {
        if (v.state === 'idle') { v.state = 'warn'; v.t = WARN; for (const l of v.lamps) l.on = true; if (near) { ctx.audio?.play?.('steam_vent', { node: v.node, volume: 0.9 }); v.fx = ctx.fx?.spawn?.('steam_jet', { node: v.node, pos: _w.clone(), dir: new Vector3(0, 1, 0), scale: 0.28, life: WARN }); } }
        else if (v.state === 'warn') { v.fx?.stop?.(); v.fx = null; v.state = 'jet'; v.t = JET; v.tick = 0; if (near) { v.fx = ctx.fx?.spawn?.('steam_jet', { node: v.node, pos: _w.clone(), dir: new Vector3(0, 1, 0), scale: 1, life: JET }); v.snd = ctx.audio?.play?.('steam_loop', { node: v.node, loop: true, volume: 0.9 }); } }
        else { this._stop(v); v.t = IDLE + ctx.rng.range(0, 0.7); }
      }
      if (v.state === 'jet' && (v.tick -= dt) <= 0) { v.tick = TICK; this._scald(v); }
    }
  }
  _scald(v) {
    const { ctx } = this, P = v.platform; const test = (w, h) => { P.toLocal(w, _l); return Math.hypot(_l.x - v.pos.x, _l.z - v.pos.z) < R && _l.y > v.pos.y - 0.4 && _l.y - h < v.pos.y + H; };
    const hurt = (t, amount, w) => { const pt = w.clone(), dir = new Vector3(_l.x - v.pos.x, 0, _l.z - v.pos.z); if (dir.lengthSq() < 1e-4) dir.set(0, 0, 1); dir.normalize().transformDirection(P.matrix); ctx.combat.damage(t, { amount, point: pt, normal: new Vector3(0, 1, 0), dir, zone: 'body', weapon: 'steam', team: TEAM.NEUTRAL, source: 'steam', type: 'steam', impulse: 0.5 }); };
    const p = ctx.player; if (p?.alive && !p.mounted && test(_w.copy(p.body.pos).setY(p.body.pos.y + 0.3), 0.3)) hurt(p.target, 5, _w); for (const t of ctx.combat.targets) if (t.alive && t.team === TEAM.ENEMY && t.platform === P) { t.aimPoint ? t.aimPoint(_w) : _w.setFromMatrixPosition(t.root.matrixWorld); if (test(_w, 1.2)) hurt(t, 9, _w); }
  }
  reset() { for (const v of this.list) this._rest(v); for (const id of this.active.keys()) this.active.set(id, true); }
}
