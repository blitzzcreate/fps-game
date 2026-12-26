// Short screen reactions to hits, blasts and dashes: each value jumps up and falls off over its own time.
// Time passes in update(), once per game tick; drawing only reads `now`, so stepping the game without drawing fades them too.
const KEYS = ['flash', 'chroma', 'vignette', 'desat', 'blur'];
export class Pulse {
  constructor() { this.p = {}; /** Current strength of each reaction. */ this.now = {}; this.clear(); }
  /** Values 0..1, decaying over `time` seconds. A weaker call never cuts a stronger one short. */
  add({ time = 0.35, ...v } = {}) { for (const k of KEYS) if (v[k] > this.now[k]) { this.p[k] = { v: v[k], t: 0, d: Math.max(time, 0.02) }; this.now[k] = v[k]; } }
  update(dt) { for (const k of KEYS) { const p = this.p[k]; if (this.now[k] > 0) { p.t += dt; this.now[k] = p.t >= p.d ? 0 : p.v * (1 - p.t / p.d) ** 2; } } }
  clear() { for (const k of KEYS) { this.p[k] = { v: 0, t: 1, d: 1 }; this.now[k] = 0; } }
}
