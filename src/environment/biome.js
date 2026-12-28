// Which ground the convoy runs on: 'salt' (part one), 'char', the plain of black volcanic glass (part two), 'yard', the Terminus (part three), or 'town', Basin Nine (part four).
// Between salt and char a change is a place, not a fade: the new ground begins at a line across the world that comes up from the horizon, passes under the
// convoy at the convoy's own speed and is left behind. Everything on the ground asks on which side of that line it stands.
// The yard and the town do not move, so no line can come to them: they lie on top of the other two and dissolve in or out over the given seconds (`yard`, `town`, 0..1).
// The town stands on the salt, so what lies under it is always that; from one of the two to the other both dissolve at once and add up to 1.
import { clamp01, smoothstep } from '../core/math.js';

export const BIOMES = ['salt', 'char', 'yard', 'town'];
const FAR = 1e6, HORIZON = 6000, BEHIND = 1500;

export class Biome {
  /** emit(name, payload) */
  constructor(emit) { this.emit = emit; this.reset(); }
  reset() { /** What was asked for last. */ this.name = 'salt'; /** Moving ground ahead of the line ('salt' or 'char'), and behind it. */ this.front = 'salt'; this.behind = 'salt'; /** World z of the line; ground with z < edge is `front`. */ this.edge = FAR; /** Seconds until the line passes z = 0. */ this.eta = 0; this.total = 0; this.at = 0; /** Shares of the yard and the town, 0..1. */ this.yard = 0; this.town = 0; this.k = { yard: 0, town: 0 }; this.goal = { yard: 0, town: 0 }; this.rate = 0; }
  /** The line between salt and char is on its way. */
  get crossing() { return this.edge < FAR; }
  get moving() { return this.crossing || this.fading; }
  get fading() { return this.k.yard !== this.goal.yard || this.k.town !== this.goal.town; }
  /** Share of ground that stands still, whichever it is. */
  get still() { return Math.min(1, this.yard + this.town); }
  /** The line reaches `z` (the camera) in `seconds`; 0 changes everything at once. */
  set(name, seconds = 0, z = 0) {
    if (!BIOMES.includes(name)) { console.warn('[environment] unknown biome', name); return; }
    const from = this.name; seconds = Math.max(0, seconds); this.name = name;
    const still = (n) => n === 'yard' || n === 'town'; if (still(name) || still(from)) {
      if (!still(name)) this._under(name); else if (name === 'town' && still(from)) this._under('salt'); for (const p of ['yard', 'town']) this.goal[p] = name === p ? 1 : 0;
      if (seconds > 0) { if (name !== from) this.rate = 1 / seconds; } else { for (const p of ['yard', 'town']) this.k[p] = this[p] = this.goal[p]; if (still(name)) this._under(name === 'town' ? 'salt' : this.front); }
    } else {
      if (name !== from) { this.behind = from; this.front = name; this.total = this.eta = seconds; this.at = z; this.edge = seconds > 0 ? z - HORIZON : FAR; } else if (seconds <= 0) this.edge = FAR;
      if (seconds <= 0) for (const p of ['yard', 'town']) this.k[p] = this[p] = this.goal[p] = 0; if (!this.crossing) this.behind = name;
    }
    this.emit('biome', { name, seconds });
  }
  /** One kind of moving ground everywhere, no line. */
  _under(name) { this.front = this.behind = name; this.edge = FAR; }
  update(dt, speed) {
    if (!this.moving || dt <= 0) return;
    if (this.fading) for (const p of ['yard', 'town']) { let k = this.k[p]; const to = this.goal[p]; if (k === to) continue; k = clamp01(k + (to ? dt : -dt) * this.rate); if (Math.abs(k - to) < 1e-6) k = to; this.k[p] = k; this[p] = k * k * (3 - 2 * k); if (this[p] === 1) this._under(p === 'town' ? 'salt' : this.front); }
    if (!this.crossing) return; const prev = this.eta; this.eta -= dt;
    if (this.eta > 0) { // near the convoy the line moves exactly with the ground; far out it hurries, so that it can start on the horizon
      const t = this.eta, near = speed * t, k = t / this.total; this.edge = Math.max(this.edge, this.at - near - Math.max(0, HORIZON - speed * this.total) * k ** 6);
    } else this.edge = (prev > 0 ? this.at : this.edge) + speed * (prev > 0 ? -this.eta : dt);
    if (this.edge > this.at + BEHIND) { this.edge = FAR; this.behind = this.front; }
  }
  /** Name of the ground at a world z. */
  groundAt(z) { return this.town >= 0.5 ? 'town' : this.yard >= 0.5 ? 'yard' : z < this.edge ? this.front : this.behind; }
  /** Share of the char, 0..1, around a world z; `soft` metres to each side. */
  mix(z, soft = 180) { const a = this.front === 'char' ? 1 : 0; if (!this.crossing) return a * (1 - this.still); const b = this.behind === 'char' ? 1 : 0; return (b + (a - b) * smoothstep(-soft, soft, this.edge - z)) * (1 - this.still); }
}
