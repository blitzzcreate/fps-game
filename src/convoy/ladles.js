// Overhead ladles. Each rolls along its rail, slides across on its boom, stops over a `pour` marker, warns, and tips slag onto the deck.
// Audio plays the pour from the `ladle:pour` events; only the rolling of the ladle is started here.
// A fixed spout (locator `spout_<marker>`) serves markers no ladle can reach.
import { Object3D, Vector3 } from 'three'; import { D } from '../world/layout.js'; import { approach, clamp01, ease } from '../core/math.js'; import { burnPlayer, burnRobot, playerOn, robotsOn } from './harm.js';
export const TELEGRAPH = 1.4, STREAM = 1.2, PATCH = 4; const CONTACT = 32, PATCH_DPS = 10, PATCH_R = 0.8 /* of the marker's radius */, ROBOT_CONTACT = 70, ROBOT_DPS = 25, TICK = 0.25;
const TILT = 1.28 /* rad */, SPEED = 5.2, ACC = 4.5, CROSS = 3.2, REST = [2.6, 4.6], REACH = 5.0, _v = new Vector3(), _w = new Vector3(), _l = new Vector3();
export class Ladles {
  constructor(ctx, arts) {
    this.ctx = ctx; this.arts = arts; this.list = []; this.pours = []; this.active = new Map(); this.patches = []; this.wait = 0; this.tick = 0;
    for (const a of arts) if (a.platform.markers.has('ladle_rail_a')) this.active.set(a.id, true); ctx.events.on('convoy:train', () => this.reset());
  }
  build() {
    for (const a of this.arts) {
      const P = a.platform; if (!P.markers.has('ladle_rail_a')) continue; const zs = [P.marker('ladle_rail_a').pos.z, P.marker('ladle_rail_b').pos.z], lo = Math.min(...zs), hi = Math.max(...zs), y = P.marker('ladle_rail_a').pos.y, marks = P.markersOf('pour'), cars = [];
      for (let i = 1; i <= 4; i++) { const car = a.node(`JOINT_ladle${i}`); if (car) cars.push({ car, x: a.node(`JOINT_ladle${i}_x`), tip: a.node(`JOINT_ladle${i}_tip`), lip: a.node(`ladle${i}_lip`), z0: car.position.z }); } if (!cars.length) cars.push({ z0: (lo + hi) / 2 }); cars.sort((p, q) => q.z0 - p.z0);
      const cut = cars.map((c, i) => (i + 1 < cars.length ? (c.z0 + cars[i + 1].z0) / 2 : lo)); // neighbours on one rail share it out
      cars.forEach((c, i) => {
        const node = new Object3D(); P.object3D.add(node); const top = i ? cut[i - 1] - 1.4 : hi, bottom = i + 1 < cars.length ? cut[i] + 1.4 : lo; const L = { id: i + 1, art: a, platform: P, ...c, node, y, lo: bottom, hi: top, z: c.z0, xx: 0, vz: 0, vx: 0, tilt: 0, state: 'rest', wait: 0, target: null, lamps: a.lamps.list.filter((l) => l.platform === P && l.name?.startsWith(`ladle${i + 1}_warn`)), snd: null, last: null, asked: null };
        // How far in front of its own axis the pot pours when it is tipped.
        L.ahead = 0.95; L.marks = marks.filter((m) => m.pos.z - L.ahead >= bottom - 0.2 && m.pos.z - L.ahead <= top + 0.2 && Math.abs(m.pos.x) <= REACH); this.list.push(L);
      });
      for (const m of marks) { const spout = a.node(`spout_${m.name}`); if (spout || !this.list.some((L) => L.platform === P && L.marks.includes(m))) this.list.push({ id: m.name, art: a, platform: P, fixed: true, spout, marks: [m], state: 'rest', wait: 0, tilt: 0, lamps: a.lamps.list.filter((l) => l.platform === P && l.name === `spout_${m.name}`), node: null, target: null, asked: null, snd: null }); }
    }
    this.reset();
  }
  setActive(id, on = true) { if (this.active.has(id)) this.active.set(id, !!on); }
  /** Order a pour on a marker. The ladle that serves it goes there first. Returns false if nothing can pour there. */
  pour(id, marker) { const L = this.list.find((l) => l.platform.id === id && l.marks.some((m) => m.name === marker)); if (!L) { console.warn(`[convoy] no ladle for ${id}/${marker}`); return false; } const m = L.marks.find((k) => k.name === marker); if (L.state === 'rest' || L.state === 'move') this._go(L, m); else L.asked = m; return true; }
  /** Markers a car's ladles can pour on. */
  markers(id) { return this.list.filter((l) => l.platform.id === id).flatMap((l) => l.marks.map((m) => m.name)); }
  _go(L, m) { L.target = m; L.state = L.fixed ? 'aim' : 'move'; if (!L.fixed && this._near(L)) L.snd ??= this.ctx.audio?.play?.('ladle_move_loop', { node: L.node, loop: true, volume: 0 }); }
  _near(L) { return L.platform.toWorld(_v.set(0, D, L.fixed ? L.marks[0].pos.z : L.z), _w).distanceToSquared(this.ctx.camera.position) < 60 * 60; }
  _event(L, stage, time) { const P = L.platform, m = L.target; this.ctx.events.emit('ladle:pour', { platform: P, marker: m.name, pos: P.toWorld(m.pos, new Vector3()), stage, time }); }
  _from(L, out) { if (L.lip) { L.lip.updateWorldMatrix(true, false); return out.setFromMatrixPosition(L.lip.matrixWorld); } if (L.spout) { L.spout.updateWorldMatrix(true, false); return out.setFromMatrixPosition(L.spout.matrixWorld); } return L.platform.toWorld(out.set(L.target.pos.x, (L.y ?? D + 5) - 2, L.target.pos.z), out); }
  /** Where to pour next: on the player's side of the car more often than not, never the same place twice in a row. */
  _choose(L) { const { ctx } = this; let best = null, bs = -1e9; L.platform.toLocal(ctx.player.body.pos, _l); for (const m of L.marks) { const d = Math.hypot(m.pos.x - _l.x, m.pos.z - _l.z), s = -Math.abs(d - 2.2) * 0.3 + ctx.rng.range(0, 3) - (m === L.last && L.marks.length > 1 ? 9 : 0); if (s > bs) { bs = s; best = m; } } return best; }
  _alarm(L, on) { for (const l of L.lamps) l.on = on; }
  update(dt) {
    const { ctx } = this; if (dt <= 0 || ctx.convoy.train !== 2) return; const body = ctx.player?.body;
    for (const L of this.list) {
      const P = L.platform; if (!P.enabled) continue; const near = this._near(L); L.wait -= dt;
      if (L.state === 'rest') { if (L.asked) { this._go(L, L.asked); L.asked = null; } else if (this.active.get(P.id) && L.wait <= 0 && ctx.player.alive && !ctx.game.cinematic && body && Math.abs(P.toLocal(body.pos, _l).x) < P.size[0] / 2 + 1 && Math.abs(_l.z) < P.size[2] / 2 && _l.y > D - 1) { if (L.fixed && Math.abs(_l.z - L.marks[0].pos.z) > 7) L.wait = 1; else this._go(L, this._choose(L)); } }
      else if (L.state === 'move') {
        const m = L.target, dz = m.pos.z - L.ahead - L.z, dx = m.pos.x - L.xx; const far = Math.abs(dz) > 2.5; L.vz = approach(L.vz, Math.sign(dz) * Math.min(SPEED, Math.sqrt(2 * ACC * 0.7 * Math.max(0, Math.abs(dz) - 0.01))), ACC * dt); const goal = far ? 0 : dx; /* cross over the lane only close to the target, clear of the furnaces */ const gx = far ? -L.xx * 0.8 : goal; L.vx = approach(L.vx, Math.sign(gx) * Math.min(CROSS, Math.sqrt(2 * ACC * 0.7 * Math.abs(gx))), ACC * dt); L.z += L.vz * dt; L.xx += L.vx * dt;
        if (Math.abs(dz) < 0.05 && Math.abs(dx) < 0.05 && Math.abs(L.vz) < 0.6 && Math.abs(L.vx) < 0.6) { L.z = m.pos.z - L.ahead; L.xx = m.pos.x; L.vz = L.vx = 0; L.state = 'aim'; }
        L.snd?.set?.({ volume: 0.25 + 0.55 * Math.min(1, Math.hypot(L.vz, L.vx) / SPEED), rate: 0.85 + 0.3 * Math.min(1, Math.abs(L.vz) / SPEED) });
      }
      if (L.state === 'aim') {
        L.snd?.stop?.(0.3); L.snd = null; L.state = 'telegraph'; L.wait = TELEGRAPH; L.last = L.target; this._alarm(L, true); const pos = P.toWorld(L.target.pos, new Vector3());
        ctx.fx?.spawn?.('telegraph_circle', { pos, platform: P, normal: new Vector3(0, 1, 0), radius: L.target.r ?? 1.5, life: TELEGRAPH + 0.25, time: TELEGRAPH, color: [1, 0.35, 0.05] }); this._event(L, 'telegraph', TELEGRAPH); if (near) ctx.audio?.play?.('warning', { pos: pos.clone().setY(pos.y + 2), platform: P, volume: 0.5 });
      } else if (L.state === 'telegraph') { L.tilt = TILT * 0.62 * ease.inOutCubic(clamp01(1 - L.wait / TELEGRAPH)); if (L.wait <= 0) this._start(L, near); }
      else if (L.state === 'pour') {
        const k = clamp01(1 - L.wait / STREAM); L.tilt = TILT * (0.62 + 0.38 * Math.min(1, k * 3)); if (near && L.pourFx?.set) L.pourFx.set({ from: this._from(L, L.p0), to: P.toWorld(L.target.pos, L.p1) }); this._contact(L);
        if (L.wait <= 0) { L.pourFx?.stop?.(); L.pourFx = null; this._alarm(L, false); this._event(L, 'end', 0); const pos = P.toWorld(L.target.pos, new Vector3()); this.patches.push({ L, platform: P, pos: L.target.pos.clone(), r: (L.target.r ?? 1.5) * PATCH_R, t: PATCH, fx: ctx.fx?.spawn?.('fire_patch', { pos, platform: P, normal: new Vector3(0, 1, 0), radius: L.target.r ?? 1.5, life: PATCH }) }); L.state = 'back'; L.wait = 0.9; L.tilt0 = L.tilt; }
      } else if (L.state === 'back') { L.tilt = L.tilt0 * (1 - ease.inOutCubic(clamp01(1 - L.wait / 0.9))); if (L.wait <= 0) { L.tilt = 0; L.state = 'rest'; L.wait = ctx.rng.range(...REST) / (ctx.difficulty?.tempo ?? 1); L.target = null; } }
      this._pose(L);
    }
    this._burn(dt);
  }
  _start(L, near) {
    const { ctx } = this, P = L.platform; L.state = 'pour'; L.wait += STREAM; L.hit = false; L.hits = new Set(); this._event(L, 'start', STREAM); L.p0 = this._from(L, new Vector3()); L.p1 = P.toWorld(L.target.pos, new Vector3());
    if (near) { L.pourFx = ctx.fx?.spawn?.('molten_pour', { from: L.p0.clone(), to: L.p1.clone(), pos: L.p0.clone(), platform: P, life: STREAM + 0.3 }); ctx.cameraRig?.shake?.(0.2, { pos: L.p1, radius: 14 }); }
  }
  _contact(L) {
    const { ctx } = this, P = L.platform, m = L.target, r = m.r ?? 1.5; if (!L.hit) playerOn(ctx, P, (l) => { if (Math.hypot(l.x - m.pos.x, l.z - m.pos.z) > r || l.y > D + 2.2 || l.y < D - 0.6) return; L.hit = true; const dir = burnPlayer(ctx, P, CONTACT, 'pour', m.pos); ctx.player.knockback?.(dir.clone().multiplyScalar(4).setY(2)); });
    robotsOn(ctx, P, (l, t) => { if (L.hits.has(t) || Math.hypot(l.x - m.pos.x, l.z - m.pos.z) > r || l.y > D + 2.2) return; L.hits.add(t); burnRobot(ctx, t, ROBOT_CONTACT, 'pour'); });
  }
  /** What a pour leaves behind burns for a few seconds. */
  _burn(dt) {
    const { ctx } = this; this.wait -= dt; const beat = (this.tick -= dt) <= 0; if (beat) this.tick = TICK; for (let i = this.patches.length - 1; i >= 0; i--) {
      const p = this.patches[i]; p.t -= dt; if (p.t <= 0) { this.patches.splice(i, 1); continue; } const inside = (l) => Math.hypot(l.x - p.pos.x, l.z - p.pos.z) < p.r && l.y < D + 0.5 && l.y > D - 0.6;
      if (this.wait <= 0) playerOn(ctx, p.platform, (l) => { if (inside(l)) { this.wait = TICK; burnPlayer(ctx, p.platform, PATCH_DPS * TICK, 'pour', p.pos); } }); if (beat) robotsOn(ctx, p.platform, (l, t) => { if (inside(l)) burnRobot(ctx, t, ROBOT_DPS * TICK, 'pour'); });
    }
  }
  _pose(L) { if (L.fixed) return; L.node.position.set(L.xx, L.y - 1, L.z); if (!L.car) return; L.car.position.z = L.z; if (L.x) L.x.position.x = L.xx; if (L.tip) L.tip.rotation.x = L.tilt; }
  reset() {
    for (const id of this.active.keys()) this.active.set(id, true); for (const p of this.patches) p.fx?.stop?.(); this.patches.length = 0; this.wait = this.tick = 0;
    this.list.forEach((L, i) => { L.snd?.stop?.(0.1); L.pourFx?.stop?.(); L.snd = L.pourFx = null; L.state = 'rest'; L.wait = 2 + i * 1.7; L.target = L.asked = L.last = null; L.tilt = 0; if (!L.fixed) { L.z = L.z0; L.xx = L.vx = L.vz = 0; } this._alarm(L, false); this._pose(L); });
  }
}
