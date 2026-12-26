// A fixed pool of point lights for muzzle flashes and explosions. Lights are never added or removed at runtime: that would recompile every material.
import { Color, PointLight, Vector3 } from 'three';
export class Lights {
  constructor(scene, n = 5) {
    this.slots = Array.from({ length: n }, (_, i) => { const l = new PointLight(0xffffff, 0, 10, 2); l.name = `fx_light_${i}`; l.position.set(0, -50, 0); l.castShadow = false; scene?.add(l); return { l, on: false, t: 0, life: 1, peak: 0, r: 10, pow: 2, flick: 0, hold: false, c: new Color(), node: null, platform: null, local: new Vector3(), score: 0, id: 0 }; }); this.uid = 0; /** Exposure compensation, see fx.hot. */ this.gain = 1;
  }
  clear() { for (const s of this.slots) { s.on = false; s.node = s.platform = null; s.hold = false; s.l.intensity = 0; } }
  /** Flash a light. Peak is in candela; the sun is about 5.5 at the surface, so 60 cd at 2 m is a strong flash in daylight. */
  flash(pos, { color = [1, 0.62, 0.3], peak = 60, radius = 14, life = 0.09, pow = 2, flick = 0, platform = null, hold = false } = {}, cam = null) {
    const d = cam ? cam.distanceTo(pos) : 10, score = (peak * radius) / (20 + d * d); let best = null, bs = Infinity; for (const s of this.slots) { const v = s.on ? s.score * (s.hold ? 1.6 : Math.max(0, 1 - s.t / s.life)) : -1; if (v < bs) { bs = v; best = s; } } if (!best || bs > score) return null;
    const s = best; s.id = ++this.uid; s.on = true; s.t = 0; s.life = life; s.peak = peak; s.r = radius; s.pow = pow; s.flick = flick; s.hold = hold; s.score = score; s.platform = platform; s.l.position.copy(pos); if (platform) platform.toLocal(pos, s.local); s.c.setRGB(color[0], color[1], color[2]); s.l.color.copy(s.c); s.l.distance = radius; s.l.intensity = peak * this.gain; return s;
  }
  /** Is the light that flash() returned with this id still ours, or has a stronger flash taken the slot? */
  owns(s, id) { return !!s && s.on && s.id === id; }
  /** Carry a held light along with its source. */
  move(s, id, pos) { if (!this.owns(s, id)) return; if (s.platform) s.platform.toLocal(pos, s.local); s.l.position.copy(pos); }
  /** Let a held light go; it fades over `t` seconds. */
  release(s, id, t = 0.4) { if (this.owns(s, id)) { s.hold = false; s.t = 0; s.life = t; } }
  update(dt, time) {
    for (const s of this.slots) { if (!s.on) continue; s.t += dt; if (!s.hold && s.t >= s.life) { s.on = false; s.l.intensity = 0; continue; } if (s.platform) s.platform.toWorld(s.local, s.l.position); const k = s.hold ? 1 : Math.pow(1 - s.t / s.life, s.pow), f = s.flick ? 1 - s.flick * (0.5 + 0.5 * Math.sin(time * 37 + s.r) * Math.sin(time * 23.7)) : 1; s.l.intensity = s.peak * this.gain * k * f; }
  }
  /** Copy the brightest lights into uniforms so particles are lit by them too. */
  toUniforms(lp, lc) { for (let i = 0; i < lp.length; i++) { const s = this.slots[i]; if (s?.on) { const p = s.l.position, k = s.l.intensity * 0.22; lp[i].set(p.x, p.y, p.z, s.r); lc[i].set(s.c.r * k, s.c.g * k, s.c.b * k); } else { lp[i].set(0, -999, 0, 1); lc[i].set(0, 0, 0); } } }
}
