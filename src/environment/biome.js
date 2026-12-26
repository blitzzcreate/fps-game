// Which ground the convoy runs on: 'salt' (part one) or 'char', the plain of black volcanic glass (part two).
// A change is a place, not a fade: the new ground begins at a line across the world that comes up from the horizon, passes under the convoy at
// the convoy's own speed and is left behind. Everything on the ground asks on which side of that line it stands.
import { smoothstep } from '../core/math.js';

export const BIOMES = ['salt', 'char'];
const FAR = 1e6, HORIZON = 6000, BEHIND = 1500;

export class Biome {
  /** emit(name, payload) */
  constructor(emit) { this.emit = emit; this.reset(); }
  reset() { /** Ground ahead of the line, and behind it. */ this.name = 'salt'; this.behind = 'salt'; /** World z of the line; ground with z < edge is `name`. */ this.edge = FAR; /** Seconds until the line passes z = 0. */ this.eta = 0; this.total = 0; this.at = 0; }
  get moving() { return this.edge < FAR; }
  /** The line reaches `z` (the camera) in `seconds`; 0 changes everything at once. */
  set(name, seconds = 0, z = 0) {
    if (!BIOMES.includes(name)) { console.warn('[environment] unknown biome', name); return; }
    if (name !== this.name) { this.behind = this.name; this.name = name; this.total = this.eta = Math.max(0, seconds); this.at = z; this.edge = seconds > 0 ? z - HORIZON : FAR; } else if (seconds <= 0) this.edge = FAR;
    if (!this.moving) this.behind = name; this.emit('biome', { name, seconds });
  }
  update(dt, speed) {
    if (!this.moving || dt <= 0) return; const prev = this.eta; this.eta -= dt;
    if (this.eta > 0) { // near the convoy the line moves exactly with the ground; far out it hurries, so that it can start on the horizon
      const t = this.eta, near = speed * t, k = t / this.total; this.edge = Math.max(this.edge, this.at - near - Math.max(0, HORIZON - speed * this.total) * k ** 6);
    } else this.edge = (prev > 0 ? this.at : this.edge) + speed * (prev > 0 ? -this.eta : dt);
    if (this.edge > this.at + BEHIND) { this.edge = FAR; this.behind = this.name; }
  }
  /** Name of the ground at a world z. */
  groundAt(z) { return z < this.edge ? this.name : this.behind; }
  /** 0 salt .. 1 char, around a world z; `soft` metres to each side. */
  mix(z, soft = 180) { const a = this.name === 'char' ? 1 : 0; if (!this.moving) return a; const b = this.behind === 'char' ? 1 : 0; return b + (a - b) * smoothstep(-soft, soft, this.edge - z); }
}
