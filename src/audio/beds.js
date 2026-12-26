// The sound of being on a moving machine: engine, tracks, wind, outriders alongside, storm, and the odd groan from the frame.
import { Vector3 } from 'three';
import { clamp, clamp01, damp, lerp, smoothstep } from '../core/math.js';
import { CONFIG } from '../core/config.js';

const _l = new Vector3(), _d = new Vector3(), _w = new Vector3();
const RAYS = []; for (let i = 0; i < 8; i++) RAYS.push(new Vector3(Math.sin((i * Math.PI) / 4), 0.06, Math.cos((i * Math.PI) / 4)).normalize()); RAYS.push(new Vector3(0, 1, 0), new Vector3(0.35, 0.93, 0.1).normalize());
/** Small machines at their place in layout.js: [platform, collider, sound, volume, rate]. Out of earshot they cost nothing. */
const SPOTS = [['tail', 'generator_1', 'generator_loop', 1, 1], ['tail', 'cont_1', 'rattle_loop', 1, 1], ['tail', 'cont_6', 'rattle_loop', 0.9, 0.9], ['refinery', 'pump_1', 'pump_loop', 1, 1], ['refinery', 'pump_2', 'pump_loop', 0.9, 1.13], ['refinery', 'pump_3', 'pump_loop', 1, 0.88], ['crane', 'cont_k1', 'rattle_loop', 1, 1.08], ['gundeck', 'capacitor_1', 'hum_loop', 1, 1], ['gundeck', 'capacitor_2', 'hum_loop', 1, 1.004], ['gundeck', 'hut', 'hum_loop', 0.7, 0.5]];
export class Beds {
  constructor(ctx, eng) { this.ctx = ctx; this.eng = eng; this.loops = {}; this.lv = {}; this.near = new Float32Array(RAYS.length).fill(20); this.ray = 0; this.edge = 0; this.air = 0; this.nextGroan = 6; this.riders = new Map(); this.enclosed = 0; this.trench = 0; this.fall = 0; }
  _bed(name, vol, { rate, low, tc = 0.25 } = {}) {
    let h = this.loops[name]; if (!h || h.state === 'done') { if (vol < 0.004) return; h = this.loops[name] = this.eng.play(name, { loop: true, volume: 0, fade: 0.05, bus: 'ambience' }); if (!h.set) return; } h.set({ volume: vol, rate, low }, tc);
  }
  /** How boxed in the listener is, one or two rays a tick. */
  _surroundings() {
    const { ctx, eng } = this, n = RAYS.length; for (let k = 0; k < 2; k++) { const i = (this.ray = (this.ray + 1) % n), h = ctx.physics.raycast(eng.earPos, RAYS[i], 16, { salt: false, solidOnly: true }); this.near[i] = h ? h.distance : 16; }
    let e = 0; for (let i = 0; i < 8; i++) e += clamp01(1 - this.near[i] / 9); const up = Math.max(clamp01(1 - this.near[8] / 8), clamp01(1 - this.near[9] / 8)); return clamp01(e / 8 * 1.5 + up * 0.35);
  }
  update(dt, realDt) {
    const { ctx, eng } = this, st = ctx.game.state; if (st === 'loading' || !eng.live) return; const cam = eng.earPos, C = ctx.convoy, body = ctx.player?.body, k = clamp(C.speed / CONFIG.speed, 0, 1.3), cine = ctx.cameraRig.overridden;
    const P = body?.platform && !cine ? body.platform : null, V = P ? C.vehicle(P.id) : null, onRider = V && !V.isCar; const inPlay = st === 'playing' || st === 'dead' || st === 'paused' || st === 'victory';
    // Distance to the edge of whatever is underfoot
    let edge = 0; if (P) { P.toLocal(cam, _l); edge = smoothstep(2.6, 0.5, Math.min(P.size[0] / 2 - Math.abs(_l.x), P.size[2] / 2 - Math.abs(_l.z))); } else edge = 1; this.edge = damp(this.edge, edge, 4, realDt);
    const flying = body && !body.grounded && !ctx.player.mounted && !cine; this.air = damp(this.air, flying ? clamp01(body.airTime * 1.8) : 0, flying ? 6 : 5, realDt); const sp = body && !cine ? Math.hypot(body.vel.x, body.vel.z) : 0;
    if ((this.tick = (this.tick ?? 0) + 1) % 2 === 0) { const e = this._surroundings(); this.enclosed = damp(this.enclosed, e, 3, realDt * 2); const tr = P?.id === 'gundeck' && cam.y < 7.9 && Math.abs(_l.x - 2.7) < 1.2 ? 1 : 0; this.trench = damp(this.trench, tr, 6, realDt * 2); eng.surround(1 - 0.55 * this.enclosed, smoothstep(0.15, 0.75, this.enclosed) * (1 - this.trench), this.trench); }
    // The prime mover sits at the front: the walk forward is a walk into its noise
    const ez = -132, de = Math.max(0, Math.hypot(cam.x, cam.z - ez) - 14), eng_ = clamp01(46 / (46 + de)); const hush = 1 - 0.25 * this.enclosed; const menu = st === 'menu' ? 0.55 : 1;
    this._bed('engine_loop', (0.16 + 1.35 * eng_ ** 1.5) * menu * k ** 0.5, { rate: 0.82 + 0.18 * k, low: lerp(260, 9000, eng_ ** 1.6), tc: 0.4 });
    const carNear = this._carBelow(cam), h = clamp01(1.25 - (cam.y - 7) / 9); this._bed('tracks_loop', carNear * (onRider ? 0.55 : 0.75 + 0.75 * this.edge + 0.35 * this.air) * (0.45 + 0.55 * h) * menu * k, { rate: 0.55 + 0.45 * k, low: lerp(1500, 14000, clamp01(this.edge * 0.9 + (onRider ? 0.35 : 0.12))), tc: 0.18 });
    this._bed('wind_loop', (0.42 + 0.5 * this.edge + 0.85 * this.air + 0.055 * Math.max(0, sp - 5) + (onRider ? 0.35 : 0) + 0.22 * (ctx.environment?.storm ?? 0)) * (1 - 0.5 * this.enclosed) * (0.35 + 0.65 * k) * menu, { rate: 0.94 + 0.14 * this.air + 0.008 * sp, low: lerp(3200, 16000, clamp01(this.edge * 0.6 + this.air + 0.2)), tc: 0.15 });
    const long = flying && (body.airTime > 0.45 || body.vel.y < -11) ? clamp01((body.airTime - 0.35) * 1.2 + Math.max(0, -body.vel.y - 9) * 0.05) : 0; this.fall = damp(this.fall, long, long > this.fall ? 5 : 9, realDt); this._bed('fall_wind', this.fall < 0.02 ? 0 : this.fall, { rate: 0.9 + 0.25 * this.fall, tc: 0.08 });
    this._bed('storm_loop', inPlay ? (ctx.environment?.storm ?? 0) * 1.1 * hush : 0, { low: lerp(1200, 15000, ctx.environment?.storm ?? 0), tc: 0.6 });
    const slowing = clamp01((this.v0 ?? C.speed) - C.speed > 0 && dt > 0 ? ((this.v0 - C.speed) / dt) * 0.8 : 0); this.v0 = C.speed; this.brake = damp(this.brake ?? 0, slowing * smoothstep(1, 7, C.speed), 2.5, realDt); this._bed('brake_loop', inPlay && this.brake > 0.02 ? this.brake : 0, { rate: 0.75 + 0.25 * k, tc: 0.3 });
    this._riders(P); this._spots(inPlay); if (inPlay && st !== 'paused') this._incidents(realDt, cam); this._battery(dt);
  }
  /** 1 above or beside a running car, falling off with distance; severed cars go quiet as they slow down. */
  _carBelow(cam) { let best = 0; for (const v of this.ctx.convoy.vehicles.values()) { if (!v.isCar || v.hidden) continue; const s = v.platform.size, dx = Math.max(0, Math.abs(cam.x - v.platform.position.x) - s[0] / 2), dz = Math.max(0, Math.abs(cam.z - v.platform.position.z) - s[2] / 2), d = Math.hypot(dx, dz), run = v.severed ? clamp01(1 - v.fallV / this.ctx.convoy.speed) : 1; best = Math.max(best, run * 14 / (14 + d)); } return best; }
  _riders(P) {
    for (const v of this.ctx.convoy.vehicles.values()) { if (v.isCar) continue; let h = this.riders.get(v.id); const on = !v.hidden && v.platform.enabled; if (!on) { h?.stop?.(0.4); this.riders.delete(v.id); continue; } const mine = P === v.platform; if (!h || h.state === 'done') { h = this.eng.play('outrider_loop', { platform: v.platform, pos: _w.copy(v.platform.position).setY(2.6), loop: true, bus: 'ambience' }); if (!h.set) continue; this.riders.set(v.id, h); } const push = 1 + clamp((this.ctx.convoy.speed - v.vel.z) / CONFIG.speed - 1, -0.4, 0.5) * 0.9; h.set({ volume: mine ? 0.8 : 1, rate: push }, 0.2); }
  }
  _spots(on) {
    this.spots ??= []; SPOTS.forEach(([id, col, name, volume, rate], i) => { const P = this.ctx.convoy.get(id), h = this.spots[i]; if (!on || !P?.enabled) { h?.stop?.(0.4); this.spots[i] = null; return; } if (h && h.state !== 'done') return; const c = P.collider(col); if (c) { const v = this.eng.play(name, { platform: P, pos: P.toWorld(_w.copy(c.center)), loop: true, volume, rate, fade: 0.4 }); this.spots[i] = v.set && v.state ? v : null; } });
  }
  /** Couplings knocking and steel complaining. Thunder belongs to the lightning in the environment module. */
  _incidents(dt, cam) {
    if ((this.nextGroan -= dt) <= 0) {
      this.nextGroan = 5 + Math.random() * 11; const cars = this.ctx.convoy.cars.filter((p) => p.enabled && Math.abs(p.position.z - cam.z) < 60 && !p.vehicle?.severed); const p = cars[Math.floor(Math.random() * cars.length)];
      if (p) { const end = Math.random() < 0.5 ? 1 : -1, clank = Math.random() < 0.6; _w.set(p.position.x + (Math.random() - 0.5) * 8, 4.2, p.position.z + end * (p.size[2] / 2 + (clank ? 1.5 : -Math.random() * 14))); this.eng.play(clank ? 'coupler_clank' : 'metal_groan', { pos: _w, platform: p, volume: 0.5 + Math.random() * 0.6, rate: 0.85 + Math.random() * 0.25 }); }
    }
  }
  /** The battery carriage growls along its rail when it moves, whoever moves it. */
  _battery(dt) {
    const c = (this._car ??= this.ctx.convoy.get('gundeck')?.collider('battery_carriage')); if (!c || dt <= 0) return; const z = c.center.z, v = Math.abs(z - (this._cz ?? z)) / dt; this._cz = z; this.cv = damp(this.cv ?? 0, Math.min(v, 14), 10, dt); let h = this.loops.battery; if (this.cv < 0.15) { if (h) { h.stop(0.25); this.loops.battery = null; } return; }
    if (!h || h.state === 'done') h = this.loops.battery = this.eng.play('battery_slide_loop', { platform: 'gundeck', pos: this.ctx.convoy.get('gundeck').toWorld(c.center, _w), loop: true, volume: 0 }); h.set?.({ volume: clamp01(this.cv / 6) ** 0.7, rate: 0.6 + this.cv * 0.055, pos: this.ctx.convoy.get('gundeck').toWorld(c.center, _w) }, 0.06);
  }
  reset() { this.fall = this.air = 0; this.nextGroan = 6; for (const h of this.riders.values()) h.stop?.(0.2); this.riders.clear(); for (const h of this.spots ?? []) h?.stop?.(0.2); this.spots = []; this._cz = undefined; this.cv = 0; }
}
