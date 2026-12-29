// The score. Every stem is a loop of whole bars at one tempo, started on one shared grid, so any set of them stays in step and
// states cross-fade on the bar line. Some layers follow the intensity of the fight instead of being simply on or off.
import { clamp01, damp } from '../core/math.js';
import { STATES, STEMS, BAR, BEAT } from './score.js';

const dB = (x) => 10 ** (x / 20);
export class Music {
  constructor(eng, bank) { this.eng = eng; this.bank = bank; this.state = 'none'; this.want = 'none'; this.live = new Map(); this.t0 = 0; this.heat = 0; this.cue = null; this.kept = new Map(); /** states to keep ready besides the ones that usually follow */ this.also = []; /** the yard before its first bell: see rest() */ this.resting = false; /** layers with `when` are only heard as far as this says, 0..1 */ this.gates = {}; /** which way the score leans, -1 left .. 1 right: see tip() */ this.lean = 0; this.pan = null; }
  file(stem) { return this.bank.stems[stem]?.files?.[0] ?? null; }
  /** Bars since the grid started. */
  get bar() { return (this.eng.now - this.t0) / BAR; }

  /** Change state. seconds: cross-fade time; the change lands on the next bar, or the next beat for sudden moments. */
  set(state, seconds = 2) {
    if (!STATES[state] && state !== 'none') return; this.want = state; if (!this.eng.live) { this.pending = seconds; return; } if (state === this.state) return; const S = this.resting && state === 'yard_explore' ? { layers: {} } : STATES[state] ?? { layers: {} }, t = this.eng.now; this.state = state;
    if (this.live.size === 0 && !this.cue) this.t0 = t + 0.06; const grid = S.on === 'beat' ? BEAT : S.on === 'now' ? 0 : BAR; let at = grid ? this.t0 + Math.ceil((t + 0.04 - this.t0) / grid) * grid : t + 0.03; if (at - t > grid) at -= grid; if (S.top) this.t0 = at; /* a piece that tells something is heard from its first bar; whoever leaves does not care where the grid begins */ /** when the last change lands */ this.at = at;
    for (const [stem, L] of this.live) if (!(stem in S.layers)) this._fade(L, 0, at, S.cut ?? seconds, true);
    if (this.cue) { this._fade(this.cue, 0, at, S.cut ?? Math.min(seconds, 1.5), true); this.cue = null; }
    for (const stem in S.layers) this._bring(stem, S.layers[stem], at, seconds); if (S.cue) this._cue(S.cue, S.on === 'now' ? t + 0.03 : at);
    if (S.hit && t - (this.hitAt ?? -99) > 30) { this.hitAt = t; this._cue(S.hit, at, true); } this.preload();
  }
  /** While it rests, `yard_explore` is silence: the ground has stopped moving and that should be heard. The first bell ends it, and the score comes in under the bell. */
  rest(on) { if (on === this.resting) return; this.resting = on; if (this.state === 'yard_explore' && this.eng.live) { this.state = 'none'; this.set('yard_explore', on ? 1.5 : 5); } }
  /** How far a layer that asks for it (`when` in score.js) is open: brass on the skiff, high strings outside. */
  gate(name, x) { this.gates[name] = x; }
  /** The Underwriter's waltz hangs the way the ship hangs: lean it left (-1) or right (1). It rights itself in a few seconds, like the ship. */
  tip(side) { this.lean = side; }
  /** Where the layers of a state go: straight to the bus, or by way of something that can lean. */
  _out(tips) { if (!tips || !this.eng.ac.createStereoPanner) return this.eng.bus.music; if (!this.pan) { this.pan = this.eng.ac.createStereoPanner(); this.pan.connect(this.eng.bus.music); } return this.pan; }
  _cue(stem, at, hit = false) {
    const f = this.file(stem); if (!f) return; const L = { stem, level: STEMS[stem]?.level ?? -20, gain: 1, src: null, g: null, cue: true, dead: false }; if (!hit) this.cue = L;
    this.bank.load(f, 95).then((e) => { if (!e.buffer || L.dead) return; const ac = this.eng.ac, m = this.bank.stems[stem]; L.g = ac.createGain(); L.g.gain.value = this._gain(stem); L.g.connect(this.eng.bus.music); L.src = ac.createBufferSource(); L.src.buffer = e.buffer; L.src.connect(L.g); L.src.start(Math.max(at, this.eng.now + 0.01), this.bank.lead(e.buffer, m.dur[0])); L.src.onended = () => { L.g.disconnect(); if (this.cue === L) this.cue = null; }; });
  }
  _gain(stem, level) { const m = this.bank.stems[stem]; return dB((level ?? STEMS[stem]?.level ?? -20) - (m?.loud?.[0] ?? -14)); }
  _bring(stem, def, at, seconds) {
    let L = this.live.get(stem); const rel = typeof def === 'number' ? def : def.db ?? 0; const heat = typeof def === 'object' ? def.heat ?? null : null, when = typeof def === 'object' ? def.when ?? null : null, tips = !!STATES[this.state]?.tip; if (L && !L.dead) { L.rel = rel; L.heat = heat; if (L.when !== when) { L.when = when; if (!when && !heat && L.h) L.h.gain.setTargetAtTime(1, Math.max(at, this.eng.now), 0.3); L._g = -1; } L.leaving = false; this._fade(L, 1, at, seconds); return; }
    const f = this.file(stem); if (!f) return; L = { stem, rel, heat, when, level: STEMS[stem]?.level ?? -20, src: null, g: null, h: null, dead: false, leaving: false }; this.live.set(stem, L); const state = this.state;
    this.bank.load(f, 94).then((e) => {
      if (!e.buffer || L.dead || L.leaving) { if (this.live.get(stem) === L) this.live.delete(stem); return; } const ac = this.eng.ac, m = this.bank.stems[stem], len = m.loop[1], lead = this.bank.lead(e.buffer, len + m.loop[0] * 2); let t = Math.max(at, this.eng.now + 0.03); if (t > at + 0.02) t = this.t0 + Math.ceil((t - this.t0) / BEAT) * BEAT;
      L.g = ac.createGain(); L.h = ac.createGain(); L.h.gain.value = this._heatGain(L); L.g.gain.value = 0; L.h.connect(L.g); L.g.connect(this._out(tips)); const s = (L.src = ac.createBufferSource()); s.buffer = e.buffer; s.loop = true; s.loopStart = m.loop[0] + lead; s.loopEnd = s.loopStart + len; s.connect(L.h); const into = (((t - this.t0) % len) + len) % len; s.start(t, s.loopStart + into); this._fade(L, 1, t, this.state === state ? seconds : 1);
    });
  }
  _fade(L, to, at, seconds, leave = false) {
    if (leave) L.leaving = true; if (!L.g) { if (leave) { L.dead = true; this.live.delete(L.stem); } return; } const g = L.g.gain, t = Math.max(at, this.eng.now), v = to ? this._gain(L.stem, L.level + L.rel) : 0, s = Math.max(0.03, seconds); if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t);
    // Rising layers arrive quickly so the bar line is felt; leaving ones take the full time.
    g.setTargetAtTime(v, t, to ? Math.min(s, 1.6) / 4 : s / 4); if (leave) { L.dead = true; if (this.live.get(L.stem) === L) this.live.delete(L.stem); try { L.src.stop(t + s * 1.6 + 0.1); } catch { /* not started */ } const gn = L.g; L.src.onended = () => gn.disconnect(); }
  }
  _heatGain(L) { const k = L.when ? clamp01(this.gates[L.when] ?? 1) : 1; if (!L.heat) return k; const [a, b] = L.heat; return k * clamp01((this.heat - a) / (b - a)) ** 1.2; }
  /** Things happening raise the heat; it cools by itself. */
  stir(x) { this.heat = Math.min(1, this.heat + x); }
  /** Name states that may come next although the current one does not lead there. */
  expect(states = []) { this.also = states; if (this.eng.live) this.preload(); }
  /** Decode what this state may need next, forget what is far behind. */
  preload() { const s = STATES[this.state] ?? {}, ahead = [this.state, ...(s.next ?? []), ...this.also]; for (const n of ahead) { const S = STATES[n]; if (!S) continue; for (const k of [...Object.keys(S.layers), S.cue, S.hit]) { const f = k && this.file(k); if (f) this.bank.load(f, n === this.state ? 93 : 40); } } const near = new Set(ahead.flatMap((n) => { const S = STATES[n]; return S ? [...Object.keys(S.layers), S.cue, S.hit] : []; })); for (const k in this.bank.stems) if (!near.has(k) && !this.live.has(k)) { const f = this.file(k); if (this.kept.get(k)) this.bank.drop(f); this.kept.delete(k); } near.forEach((k) => k && this.kept.set(k, true)); }
  update(dt, realDt) { if (!this.eng.live) return; if (this.pending !== undefined) { const p = this.pending; delete this.pending; if (this.want !== 'none') this.set(this.want, p); } this.heat = damp(this.heat, 0, 0.11, dt); const t = this.eng.now; if (this.pan && Math.abs(this.lean - (this._lean ?? 0)) > 0.004) { this._lean = this.lean; this.pan.pan.setTargetAtTime(this.lean * 0.5, t, 0.35); } this.lean = Math.abs(this.lean) < 0.006 ? 0 : damp(this.lean, 0, 0.35, dt); for (const L of this.live.values()) if ((L.heat || L.when) && L.h) { const g = this._heatGain(L); if (Math.abs(g - (L._g ?? -1)) > 0.01) { L._g = g; L.h.gain.setTargetAtTime(g, t, g > (L._was ?? 0) ? 0.35 : 1.6); L._was = g; } } }
  silence() { for (const L of [...this.live.values()]) this._fade(L, 0, this.eng.now, 0.2, true); if (this.cue) { this._fade(this.cue, 0, this.eng.now, 0.2, true); this.cue = null; } this.state = this.want = 'none'; }
}
