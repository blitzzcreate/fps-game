// Which ground the convoy runs on: 'salt' (part one), 'char', the plain of black volcanic glass (part two), 'yard', the Terminus (part three), 'town', Basin Nine (part four), 'office', what Head Office looks down on (part five), 'pithead', the same place from the ground with the headframe standing beside the tower, 'pit', underground: no sky, no sun, no ground (part six), 'air', the town from the airship 400 m over it, 'flats', the open salt a kilometre beyond its last house (part seven), 'cut', the canal that goes down from the town to the sea, or 'harbour', its last basin with the open sea in front (part eight), 'mole' and 'pond', the ice works out on the frozen sea with all of that behind them (part nine), 'pans' and 'station', the electric works on the pan fields behind the town (part ten), 'minster', the hill in the same place with the flats flooding below it, 'mirror', the town with still water round it to the horizon (part eleven), and 'sea', the open sea round the Lodestar, where there is no ground at all (part twelve).
// Between salt and char a change is a place, not a fade: the new ground begins at a line across the world that comes up from the horizon, passes under the
// convoy at the convoy's own speed and is left behind. Everything on the ground asks on which side of that line it stands.
// The yard, the town and the office do not move, so no line can come to them: they lie on top of the other two and dissolve in or out over the given seconds (`yard`, `town`, `office`, `pit`, `pithead`, `air`, `flats`, `cut`, `harbour`, `mole`, `pond`, `pans`, `station`, `minster`, `mirror`, `sea`, 0..1).
// All but the yard stand on the salt, so what lies under it is always that; from one of the two to the other both dissolve at once and add up to 1.
import { clamp01, smoothstep } from '../core/math.js';

export const BIOMES = ['salt', 'char', 'yard', 'town', 'office', 'pit', 'pithead', 'air', 'flats', 'cut', 'harbour', 'mole', 'pond', 'pans', 'station', 'minster', 'mirror', 'sea'];
/** The ones that stand still, and the moving ground under each (null: whatever is there). */
const STILL = ['yard', 'town', 'office', 'pit', 'pithead', 'air', 'flats', 'cut', 'harbour', 'mole', 'pond', 'pans', 'station', 'minster', 'mirror', 'sea'], UNDER = { yard: null, town: 'salt', office: 'salt', pit: 'salt', pithead: 'salt', air: 'salt', flats: 'salt', cut: 'salt', harbour: 'salt', mole: 'salt', pond: 'salt', pans: 'salt', station: 'salt', minster: 'salt', mirror: 'salt', sea: 'salt' }, still = (n) => STILL.includes(n);
const FAR = 1e6, HORIZON = 6000, BEHIND = 1500;

export class Biome {
  /** emit(name, payload) */
  constructor(emit) { this.emit = emit; this.reset(); }
  reset() { /** What was asked for last. */ this.name = 'salt'; /** Moving ground ahead of the line ('salt' or 'char'), and behind it. */ this.front = 'salt'; this.behind = 'salt'; /** World z of the line; ground with z < edge is `front`. */ this.edge = FAR; /** Seconds until the line passes z = 0. */ this.eta = 0; this.total = 0; this.at = 0; /** Shares of the ones that stand still, 0..1. */ this.k = {}; this.goal = {}; for (const p of STILL) this[p] = this.k[p] = this.goal[p] = 0; this.rate = 0; }
  /** The line between salt and char is on its way. */
  get crossing() { return this.edge < FAR; }
  get moving() { return this.crossing || this.fading; }
  get fading() { return STILL.some((p) => this.k[p] !== this.goal[p]); }
  /** Share of ground that stands still, whichever it is. */
  get still() { return Math.min(1, this.yard + this.town + this.office + this.pit + this.pithead + this.air + this.flats + this.cut + this.harbour + this.mole + this.pond + this.pans + this.station + this.minster + this.mirror + this.sea); }
  /** The line reaches `z` (the camera) in `seconds`; 0 changes everything at once. */
  set(name, seconds = 0, z = 0) {
    if (!BIOMES.includes(name)) { console.warn('[environment] unknown biome', name); return; }
    const from = this.name; seconds = Math.max(0, seconds); this.name = name;
    if (still(name) || still(from)) {
      if (!still(name)) this._under(name); else if (UNDER[name] && still(from)) this._under(UNDER[name]); for (const p of STILL) this.goal[p] = name === p ? 1 : 0;
      if (seconds > 0) { if (name !== from) this.rate = 1 / seconds; } else { for (const p of STILL) this.k[p] = this[p] = this.goal[p]; if (still(name)) this._under(UNDER[name] ?? this.front); }
    } else {
      if (name !== from) { this.behind = from; this.front = name; this.total = this.eta = seconds; this.at = z; this.edge = seconds > 0 ? z - HORIZON : FAR; } else if (seconds <= 0) this.edge = FAR;
      if (seconds <= 0) for (const p of STILL) this.k[p] = this[p] = this.goal[p] = 0; if (!this.crossing) this.behind = name;
    }
    this.emit('biome', { name, seconds });
  }
  /** One kind of moving ground everywhere, no line. */
  _under(name) { this.front = this.behind = name; this.edge = FAR; }
  update(dt, speed) {
    if (!this.moving || dt <= 0) return;
    if (this.fading) for (const p of STILL) { let k = this.k[p]; const to = this.goal[p]; if (k === to) continue; k = clamp01(k + (to ? dt : -dt) * this.rate); if (Math.abs(k - to) < 1e-6) k = to; this.k[p] = k; this[p] = k * k * (3 - 2 * k); if (this[p] === 1) this._under(UNDER[p] ?? this.front); }
    if (!this.crossing) return; const prev = this.eta; this.eta -= dt;
    if (this.eta > 0) { // near the convoy the line moves exactly with the ground; far out it hurries, so that it can start on the horizon
      const t = this.eta, near = speed * t, k = t / this.total; this.edge = Math.max(this.edge, this.at - near - Math.max(0, HORIZON - speed * this.total) * k ** 6);
    } else this.edge = (prev > 0 ? this.at : this.edge) + speed * (prev > 0 ? -this.eta : dt);
    if (this.edge > this.at + BEHIND) { this.edge = FAR; this.behind = this.front; }
  }
  /** Name of the ground at a world z. */
  groundAt(z) { return this.sea >= 0.5 ? 'sea' : this.minster >= 0.5 ? 'minster' : this.mirror >= 0.5 ? 'mirror' : this.pans >= 0.5 ? 'pans' : this.station >= 0.5 ? 'station' : this.mole >= 0.5 ? 'mole' : this.pond >= 0.5 ? 'pond' : this.cut >= 0.5 ? 'cut' : this.harbour >= 0.5 ? 'harbour' : this.air >= 0.5 ? 'air' : this.flats >= 0.5 ? 'flats' : this.pit >= 0.5 ? 'pit' : this.pithead >= 0.5 ? 'pithead' : this.office >= 0.5 ? 'office' : this.town >= 0.5 ? 'town' : this.yard >= 0.5 ? 'yard' : z < this.edge ? this.front : this.behind; }
  /** Share of the char, 0..1, around a world z; `soft` metres to each side. */
  mix(z, soft = 180) { const a = this.front === 'char' ? 1 : 0; if (!this.crossing) return a * (1 - this.still); const b = this.behind === 'char' ? 1 : 0; return (b + (a - b) * smoothstep(-soft, soft, this.edge - z)) * (1 - this.still); }
}
