// Camera director: plays lists of shots with splines, handheld noise and focus, driven by simulation time only.
//
// Shot: {
//   dur,                          seconds
//   cam, look: [[x,y,z], ...]     spline keys (constant speed), a single point, or fn(u, t, out)
//   frame, lookFrame              'convoy' (default: moves with the train), 'ground' (fixed to the salt) or a platform id
//   fov: a | [a,b] | fn(t, u), roll: a|[a,b] degrees
//   ease                          name from core/math ease, default 'linear' (cuts land on motion)
//   hand                          handheld amount, default 0.4
//   dof: {focus: metres|'look'|[a,b], aperture} | null
//   cues: [[seconds, fn], ...]    called once each
//   on(t, u), start(), end()
//   wait: () => bool              hold the last frame while this is true (a line still being spoken), at most 6 s
// }
import { CatmullRomCurve3, Euler, Quaternion, Vector3 } from 'three';
import { DEG, clamp01, ease, lerp, noise1 } from '../core/math.js';

const _p = new Vector3(), _l = new Vector3(), _e = new Euler(0, 0, 0, 'YXZ'), _q = new Quaternion();
const track = (v) => { if (typeof v === 'function' || !v) return v; const pts = (Array.isArray(v[0]) ? v : [v]).map((p) => (p.isVector3 ? p : new Vector3(...p))); if (pts.length === 1) return (u, t, o) => o.copy(pts[0]); const c = new CatmullRomCurve3(pts, false, 'centripetal'); c.arcLengthDivisions = 120; return (u, t, o) => c.getPointAt(u, o); };
const range = (v, u) => (Array.isArray(v) ? lerp(v[0], v[1], u) : v);

export class Director {
  constructor(m) { this.m = m; this.ctx = m.ctx; this.shot = null; this.t = 0; this.seed = 1; this.pose = { pos: new Vector3(), quat: new Quaternion(), fov: 50 }; this.dof = { focus: 10, aperture: 0 }; this.skipped = false; this.playing = false; this.skippable = false; this._fn = (dt, o) => { o.pos.copy(this.pose.pos); o.quat.copy(this.pose.quat); o.fov = this.pose.fov; }; }

  /** Take the camera with a shot. The shot keeps running until cut() is called again or release(). */
  cut(shot) {
    this.shot?.end?.(); const s = (this.shot = { ...shot, _cam: track(shot.cam), _look: track(shot.look), done: false, cueAt: 0 }); this.t = 0; this.seed += 17; s.start?.(); s.cues?.sort((a, b) => a[0] - b[0]); this._eval(0); this._cues();
    if (!this.playing) { this.playing = true; this.ctx.cameraRig.override(this._fn); } return s;
  }
  /** Script helper: play shots back to back. Ends early when the player skips. */
  *play(shots) { for (const s of shots) { if (this.skipped) return; const h = this.cut(s); yield () => h.done || this.skipped; } }
  update(dt) { const s = this.shot; if (!s || dt <= 0) return; this.t += dt; if (this.t >= s.dur && !(this.t < s.dur + 6 && s.wait?.())) s.done = true; this._cues(); this._eval(Math.min(this.t, s.dur)); }
  _cues() { const s = this.shot; while (s.cues && s.cueAt < s.cues.length && this.t >= s.cues[s.cueAt][0]) { const fn = s.cues[s.cueAt++][1]; try { fn(); } catch (e) { console.error('[mission] shot cue failed', e); } if (this.shot !== s) return; } }
  _frame(name, v, t) { if (name === 'ground') { v.z += this.ctx.convoy.speed * t; } else if (name && name !== 'convoy') { const P = this.ctx.convoy.get(name); if (P) P.toWorld(v, v); } return v; }
  _eval(t) {
    const s = this.shot, o = this.pose, u = clamp01((ease[s.ease] ?? ease.linear)(clamp01(t / s.dur))); s.on?.(t, u);
    this._frame(s.frame, s._cam(u, t, _p), t); if (s._look) this._frame(s.lookFrame ?? s.frame, s._look(u, t, _l), t); o.pos.copy(_p); o.fov = typeof s.fov === 'function' ? s.fov(t, u) : range(s.fov ?? 45, u);
    const h = s.hand ?? 0.4, k = this.seed, T = this.ctx.time.now, tele = o.fov / 45; // long lenses exaggerate shake, so scale the angles down with the field of view
    if (h) { o.pos.x += noise1(T * 0.7, k) * 0.05 * h; o.pos.y += noise1(T * 0.8, k + 1) * 0.045 * h + noise1(T * 3.1, k + 2) * 0.008 * h; }
    if (s.quat) s.quat(o.quat, t, u); else { const dx = _l.x - _p.x, dy = _l.y - _p.y, dz = _l.z - _p.z; _e.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), range(s.roll ?? 0, u) * DEG); o.quat.setFromEuler(_e); }
    if (h) { _e.set((noise1(T * 0.55, k + 3) * 0.011 + noise1(T * 2.7, k + 4) * 0.0028) * h * tele, (noise1(T * 0.5, k + 5) * 0.013 + noise1(T * 2.3, k + 6) * 0.0026) * h * tele, noise1(T * 0.4, k + 7) * 0.007 * h); o.quat.multiply(_q.setFromEuler(_e)); }
    const r = this.ctx.render; if (r?.setDof) { if (s.dof) { const f = s.dof.focus; this.dof.focus = f === 'look' ? _l.distanceTo(_p) : typeof f === 'function' ? f(t, u) : range(f, u); this.dof.aperture = range(s.dof.aperture ?? 0.5, u); r.setDof(this.dof); this._hasDof = true; } else if (this._hasDof) { r.setDof(null); this._hasDof = false; } }
  }
  /** Give the camera back to the player. */
  release(blend = 0) { if (!this.playing) return; this.shot?.end?.(); this.shot = null; this.playing = false; this.ctx.cameraRig.release({ blend }); if (this._hasDof) { this.ctx.render.setDof?.(null); this._hasDof = false; } }

  /** Cutscene brackets: input off, letterbox on. Use in try/finally so a reset can never leave them on. */
  begin({ skippable = true, letterbox = true } = {}) { this.skipped = false; this.skippable = skippable; this.scene = true; this.ctx.game.setCinematic(true); if (letterbox) this.ctx.ui?.letterbox?.(true); this.ctx.ui?.skippable?.(skippable); }
  finish({ blend = 0 } = {}) { if (!this.scene) return; this.scene = false; this.skippable = false; this.release(blend); this.ctx.ui?.letterbox?.(false); this.ctx.ui?.skippable?.(false); this.ctx.game.setCinematic(false); }
  skip() { if (!this.scene || !this.skippable || this.skipped) return false; this.skipped = true; return true; }
  reset() { this.shot = null; this.playing = false; this.scene = false; this.skipped = false; this.skippable = false; if (this._hasDof) { this.ctx.render?.setDof?.(null); this._hasDof = false; } }
}
