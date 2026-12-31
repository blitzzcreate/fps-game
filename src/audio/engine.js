// The mixing desk. Voices run source -> gain -> low-pass -> panner -> bus, with a reverb send taken before the panner.
//   weapons, sfx, ambience -> world (slow-motion and hearing-loss filter) -.
//   music -> music filter ------------------------------------------------- > master compressor -> limiter -> soft clip -> speakers
//   voice, ui -----------------------------------------------------------'
import { Vector3 } from 'three';
import { clamp, clamp01, lerp, damp } from '../core/math.js';
import { defOf } from './defs.js';

const SOUND = 343, HRTF_VOICES = 7, dB = (x) => 10 ** (x / 20), toDb = (x) => 20 * Math.log10(Math.max(x, 1e-6));
const _p = new Vector3(), _f = new Vector3(), _u = new Vector3(), _a = new Vector3(), _b = new Vector3();
/** Chrome and the spec add make-up gain to DynamicsCompressor; this is what it adds, so it can be taken out again. */
const makeup = (thr, ratio) => dB(-thr * (1 - 1 / ratio) * 0.6);

/** One playing (or waiting, or out-of-earshot) sound. This is also the handle that play() returns. */
class Voice {
  constructor(eng, name, def) { this.eng = eng; this.name = name; this.def = def; this.state = 'wait'; this.volume = 1; this.rate = 1; this.pos = new Vector3(); this.local = null; this.platform = null; this.node = null; this.spatial = false; this.loop = false; this.bus = def.bus; this.gain = 0; this.dist = 0; this.occ = 0; this.occT = 0; this.low = 20000; this.dop = 1; this.age = 0; this.ch = null; this.src = null; this.buffer = null; this.prev = new Vector3(); this.moved = false; this.delay = 0; this.lvl = 1; this.when = 0; }
  get playing() { return this.state === 'play' || this.state === 'far'; }
  stop(fade = 0.06) { this.eng._stop(this, fade); }
  /** {volume, rate, pos, low (Hz low-pass)}; tc: smoothing in seconds. */
  set({ volume, rate, pos, low, node, platform } = {}, tc = 0.04) {
    if (this.state === 'done') return this; if (volume !== undefined) this.volume = Math.max(0, volume); if (rate !== undefined) this.rate = rate; if (low !== undefined) this.low = low; if (node !== undefined) this.node = node;
    if (platform !== undefined) this.platform = platform; if (pos) { this.pos.copy(pos); if (this.platform) (this.local ??= new Vector3()).copy(this.platform.toLocal(pos, _a)); } this.tc = tc; if (this.ch) this.eng._apply(this, tc); return this;
  }
}
export const INERT = Object.freeze({ stop() {}, set() { return INERT; }, playing: false });

export class Engine {
  constructor(ctx, bank) {
    this.ctx = ctx; this.bank = bank; this.ac = null; this.voices = []; this.last = new Map(); this.bags = new Map(); this.pool = { flat: [], pan: [], hrtf: [] };
    this.earPos = new Vector3(); this.earFwd = new Vector3(0, 0, -1); this.earRight = new Vector3(1, 0, 0); this.earVel = new Vector3(); this._earPrev = new Vector3(); this._rr = 0; this.paused = false; this.deaf = 0; this.deafHold = 0; this.deafNext = 0; this.scale = 1; this.muffle = 0;
    /** Momentary push-down of other buses, 0..1. */ this.push = 0; this.speech = 0; this.started = 0; this.dropped = 0; this.stolen = 0;
  }
  get live() { return !!this.ac && this.ac.state !== 'closed'; }
  get now() { return this.ac.currentTime; }

  /** Build the graph. ac may be an OfflineAudioContext (tests render the game to a file that way); out is where the finished mix goes. */
  start(ac, out = ac.destination) {
    this.ac = ac; this.bank.decoder = ac; const G = (v = 1, to = null) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const clip = ac.createWaveShaper(), n = 2049, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x) * 1.5, k = 0.8; c[i] = Math.sign(x) * (a < k ? a : k + (0.985 - k) * Math.tanh((a - k) / (0.985 - k))); } clip.curve = c; clip.connect(out);
    const toClip = G(1 / 1.5, clip); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.09; lim.connect(G(1 / makeup(-3, 20), toClip));
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -11; comp.knee.value = 8; comp.ratio.value = 1.5; comp.attack.value = 0.035; comp.release.value = 0.22; this.comp = comp; this.lim = lim; const post = G(1 / makeup(-11, 1.5), lim); // gentle glue: big shots must stand out of the bed, not be ironed into it
    comp.connect(post);
    this.master = G(1, comp); this.world = ac.createBiquadFilter(); this.world.type = 'lowpass'; this.world.frequency.value = 20000; this.world.Q.value = 0.3; this.worldGain = G(1, this.master);
    // While someone speaks, the band that carries consonants is scooped out of everything else.
    const hole = () => { const f = ac.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = 2100; f.Q.value = 0.5; f.gain.value = 0; return f; }; this.holeW = hole(); this.holeM = hole(); this.world.connect(this.holeW); this.holeW.connect(this.worldGain);
    this.bus = { sfx: G(1), weapons: G(1), ambience: G(1), music: G(1), voice: G(1), ui: G(1, this.master) }; this.duck = { sfx: G(1, this.world), weapons: G(1, this.world), ambience: G(1, this.world), music: G(1) }; for (const k of ['sfx', 'weapons', 'ambience', 'music']) this.bus[k].connect(this.duck[k]);
    this.musicLow = ac.createBiquadFilter(); this.musicLow.type = 'lowpass'; this.musicLow.frequency.value = 20000; this.musicLow.Q.value = 0.4; this.duck.music.connect(this.musicLow); this.musicLow.connect(this.holeM); this.holeM.connect(this.master); this.bus.voice.connect(this.master);
    // One knob bends the pitch of every world sound: slow motion is a detune, a pause is a detune so deep that sources stand still.
    this.bend = ac.createConstantSource(); this.bend.offset.value = 0; this.bend.start();
    // Ear ringing after a close blast.
    this.ringG = G(0, this.master); for (const [f, g] of [[6120, 1], [6187, 0.7], [3950, 0.25]]) { const o = ac.createOscillator(); o.frequency.value = f; o.connect(G(g, this.ringG)); o.start(); }
    // Three places to be: open salt, between steel, down in the trench. Sends go to all, the returns are cross-faded by `surround`.
    this.send = G(1); this.rooms = {}; for (const [k, file] of Object.entries({ open: 'ir/open.mp3', steel: 'ir/steel.mp3', trench: 'ir/trench.mp3' })) { const cv = ac.createConvolver(), inp = G(k === 'open' ? 1 : 0); this.send.connect(inp); inp.connect(cv); cv.connect(G(k === 'open' ? 0.9 : 0.8, this.world)); this.rooms[k] = { inp, cv, w: k === 'open' ? 1 : 0 }; this.bank.load(file, 60).then((e) => { if (e.buffer) cv.buffer = e.buffer; }); }
    for (let i = 0; i < HRTF_VOICES; i++) this.pool.hrtf.push(this._channel('hrtf')); this.applySettings(); return this;
  }
  /** One more place to be, made when somebody first gets there: `surround` fades between whatever rooms exist. */
  addRoom(k, file, level = 0.9) { if (!this.ac || this.rooms[k]) return; const ac = this.ac, cv = ac.createConvolver(), inp = ac.createGain(), out = ac.createGain(); inp.gain.value = 0; out.gain.value = level; this.send.connect(inp); inp.connect(cv); cv.connect(out); out.connect(this.world); this.rooms[k] = { inp, cv, w: 0 }; this.bank.load(file, 60).then((e) => { if (e.buffer) cv.buffer = e.buffer; }); }
  _channel(kind) {
    const ac = this.ac, gain = ac.createGain(), low = ac.createBiquadFilter(), send = ac.createGain(); low.type = 'lowpass'; low.Q.value = 0.25; low.frequency.value = 20000; gain.gain.value = 0; send.gain.value = 0; gain.connect(low); low.connect(send); send.connect(this.send); let out = low;
    if (kind !== 'flat') { const p = (out = ac.createPanner()); p.panningModel = kind === 'hrtf' ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.maxDistance = 4000; low.connect(p); } return { kind, gain, low, send, out, bus: null };
  }
  applySettings() { if (!this.ac) return; const s = this.ctx.settings, v = (x) => clamp01(x ?? 1) ** 1.7, t = this.now; const to = (g, x) => g.gain.setTargetAtTime(x, t, 0.03); to(this.master, v(s.master)); to(this.bus.music, v(s.music) * 1.5); to(this.bus.voice, v(s.voice)); for (const k of ['sfx', 'weapons']) to(this.bus[k], v(s.sfx)); to(this.bus.ambience, v(s.sfx) * 1.1); to(this.bus.ui, v(s.sfx)); }

  // ── playing
  /** Next variation, never the same twice in a row. */
  _take(name, n) { if (n < 2) return 0; let b = this.bags.get(name); if (!b) this.bags.set(name, (b = { left: [], last: -1 })); if (!b.left.length) { for (let i = 0; i < n; i++) b.left.push(i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b.left[i], b.left[j]] = [b.left[j], b.left[i]]; } if (b.left[n - 1] === b.last) b.left.unshift(b.left.pop()); } return (b.last = b.left.pop()); }
  play(name, o = {}) {
    const m = this.bank.sfx[name], def = defOf(name); if (!m || !this.ac) return INERT; const t = this.now, tag = `${name}`; const loop = !!o.loop, was = this.last.get(tag) ?? -9; const at = t + (o.delay ?? 0);
    if (!loop && Math.abs(at - was) < def.gap) { this.dropped++; return INERT; }
    const v = new Voice(this, name, def); v.volume = o.volume ?? 1; v.rate = (o.rate ?? 1) * (1 + (Math.random() * 2 - 1) * def.jit * (loop ? 0.4 : 1)); v.loop = loop; v.bus = this.bus?.[o.bus] ? o.bus : def.bus; v.low = o.low ?? 20000; v.fade = o.fade ?? (loop || m.loop ? 0.12 : 0); v.offset = o.offset ?? 0;
    let P = o.platform ?? null; if (typeof P === 'string') P = this.ctx.convoy?.get?.(P) ?? null; v.node = o.node ?? null; v.platform = P; if (o.pos) { v.pos.copy(o.pos); v.spatial = true; if (P) v.local = P.toLocal(v.pos, new Vector3()); } else if (v.node) v.spatial = true; else if (P) { v.pos.copy(P.position); v.local = new Vector3(0, P.size?.[1] ?? 6, 0); v.spatial = true; } if (o.flat) v.spatial = false;
    this._place(v); v.prev.copy(v.pos); const i = this._take(name, m.files.length); v.file = m.files[i]; v.dur = m.dur[i]; v.loopAt = m.loop ?? null; v.lvl = dB(def.level - m.loud[i] + (Math.random() * 2 - 1) * def.vj); v.delay = o.delay ?? 0; if (def.late && v.spatial) v.delay += Math.min(0.9, Math.max(0, v.dist - 12) / SOUND);
    if (!loop && this._heard(v) < def.floor) return INERT; this.last.set(tag, at); if (def.duck && !loop) this._pushFrom(v, def.duck);
    if (def.solo || loop || def.max) { let n = 0, old = null; for (const w of this.voices) if (w.name === name && w.state !== 'done' && w.state !== 'far') { n++; if (!old || this._heard(w) + (w.loop ? 0 : -w.age * 14) < this._heard(old) + (old.loop ? 0 : -old.age * 14)) old = w; } const cap = def.solo ? 1 : def.max; if (n >= cap && old) { if (loop && this._heard(v) < this._heard(old) && !def.solo) { v.state = 'far'; this.voices.push(v); return v; } if (old.loop && !def.solo) this._park(old); else this._stop(old, 0.03); } }
    this.voices.push(v); const buf = this.bank.ready(v.file);
    if (buf) this._begin(v, buf); else { const asked = t; this.bank.load(v.file, 100).then((e) => { if (v.state !== 'wait') return; if (!e.buffer || (!loop && this.now - asked > 0.16)) { v.state = 'done'; return; } this._begin(v, e.buffer); }); }
    return v;
  }
  _begin(v, buffer) {
    const kind = !v.spatial ? 'flat' : v.def.hrtf && v.dist < 30 && this.pool.hrtf.length ? 'hrtf' : 'pan'; const ch = this._grab(kind, v); if (!ch) { if (v.loop) v.state = 'far'; else v.state = 'done'; this.dropped++; return; }
    const ac = this.ac, src = ac.createBufferSource(); src.buffer = buffer; v.buffer = buffer; v.ch = ch; v.src = src; v.state = 'play'; if (ch.bus !== v.bus) { if (ch.bus) ch.out.disconnect(this.bus[ch.bus]); ch.out.connect(this.bus[v.bus]); ch.bus = v.bus; }
    if (ch.out !== ch.low) { ch.out.refDistance = v.def.reach; ch.out.rolloffFactor = v.def.roll; } src.playbackRate.value = v.rate * v.dop; if (v.bus !== 'ui' && src.detune) this.bend.connect(src.detune); src.connect(ch.gain);
    const lead = this.bank.lead(buffer, v.dur + (v.loopAt ? 0.2 : 0)); let off = lead + v.offset; if (v.loopAt && v.loop) { src.loop = true; src.loopStart = v.loopAt[0] + lead; src.loopEnd = v.loopAt[0] + v.loopAt[1] + lead; off = src.loopStart + Math.random() * v.loopAt[1]; } else if (v.loop) { src.loop = true; } else if (v.loopAt) off += v.loopAt[0];
    const t = this.now + v.delay; v.when = t; const g = ch.gain.gain; g.cancelScheduledValues(0); ch.send.gain.cancelScheduledValues(0); ch.low.frequency.cancelScheduledValues(0); this._mute = false; this._level(v); if (v.fade > 0) { g.setValueAtTime(0, this.now); g.setTargetAtTime(v.gain, t, v.fade / 3); } else g.setValueAtTime(v.gain, this.now); ch.send.gain.setValueAtTime(v.wet, this.now); ch.low.frequency.setValueAtTime(v.cut, this.now); this._move(v);
    src.onended = () => { if (v.src === src) this._free(v); }; if (!v.loop && v.loopAt) { src.start(t, off, v.loopAt[1]); g.setTargetAtTime(0, t + Math.max(0.1, v.loopAt[1] - 0.6), 0.15); v.once = true; /* one lap, then gone */ } else src.start(t, off); v.delay = 0; this.started++;
  }
  _grab(kind, v) {
    const p = this.pool[kind]; if (p.length) return p.pop(); const used = this.voices.reduce((n, w) => n + (w.ch ? 1 : 0), 0); if (kind !== 'hrtf' && used < 60) return this._channel(kind);
    // Desk full: take the channel of the least important, least audible sound, if this one matters more.
    let worst = null, ws = v.def.prio * 6 + this._heard(v); for (const w of this.voices) if (w.ch && w.ch.kind === kind) { const s = w.def.prio * 6 + this._heard(w) - (w.loop ? 0 : w.age * 10); if (s < ws) { ws = s; worst = w; } }
    if (!worst) return kind === 'hrtf' ? this._grab('pan', v) : null; this.stolen++; if (worst.loop) this._park(worst); else this._kill(worst); return this.pool[kind].pop() ?? this._channel(kind);
  }
  _free(v) { const c = v.ch; if (v.src) { v.src.onended = null; try { v.src.stop(); } catch { /* never started */ } v.src.disconnect(); if (v.src.detune) try { this.bend.disconnect(v.src.detune); } catch { /* not connected */ } v.src = null; } if (c) { c.gain.gain.cancelScheduledValues(0); c.gain.gain.setValueAtTime(0, this.now); this.pool[c.kind].push(c); v.ch = null; } if (v.state !== 'far') v.state = 'done'; }
  _kill(v) { this._free(v); }
  /** Loop out of earshot: give the channel back, keep the handle alive, resume when it matters again. */
  _park(v) { v.state = 'far'; this._free(v); v.state = 'far'; }
  _stop(v, fade) {
    if (v.state === 'done') return; if (!v.ch) { v.state = 'done'; return; } if (v.state === 'end') return; v.state = 'end'; const t = this.now, g = v.ch.gain.gain; g.cancelScheduledValues(t); if (fade > 0.004) { g.setTargetAtTime(0, t, fade / 4); v.ch.send.gain.setTargetAtTime(0, t, fade / 4); } v.endAt = t + fade * 1.15 + 0.01; try { v.src.stop(v.endAt); } catch { /* already stopped */ }
  }
  stopAll(filter = () => true, fade = 0.15) { for (const v of this.voices) if (filter(v)) this._stop(v, fade); }

  // ── where things are and how loud
  _place(v) { if (v.node) { const e = v.node.matrixWorld?.elements; if (e && Number.isFinite(e[12] + e[13] + e[14])) v.pos.set(e[12], e[13], e[14]); /* a joint without a pose yet (NaN) keeps the last place: Web Audio throws on it */ if (v.local && !v.platform) v.pos.add(v.local); } else if (v.platform && v.local) v.platform.toWorld(v.local, v.pos); v.dist = v.spatial ? v.pos.distanceTo(this.earPos) : 0; }
  _heard(v) { const a = v.spatial ? v.def.reach / (v.def.reach + v.def.roll * Math.max(0, v.dist - v.def.reach)) : 1; return v.def.level + toDb(v.volume * a); }
  /** Gain before the panner (which applies distance itself), low-pass from air and walls, reverb send. */
  _level(v) { const wall = v.occ * v.def.occ; v.gain = v.lvl * v.volume * (1 - 0.42 * wall); const air = v.spatial ? 21000 * Math.exp(-v.dist / 165) : 21000; v.cut = clamp(Math.min(v.low, air, lerp(21000, 1050, wall ** 0.35)), 60, 21000); const a = v.spatial ? v.def.reach / (v.def.reach + v.def.roll * Math.max(0, v.dist - v.def.reach)) : 1; v.wet = v.def.verb * a ** 0.62; }
  _apply(v, tc) { this._level(v); const t = this.now, c = v.ch; if (v.state === 'end') return; if (!v.once && Math.abs(v.gain - (v.g0 ?? -1)) > 0.002) { v.g0 = v.gain; c.gain.gain.setTargetAtTime(v.gain, Math.max(t, v.when), tc); } if (Math.abs(v.cut - (v.c0 ?? 0)) > v.cut * 0.03) { v.c0 = v.cut; c.low.frequency.setTargetAtTime(v.cut, t, tc); } if (Math.abs(v.wet - (v.w0 ?? -1)) > 0.004) { v.w0 = v.wet; c.send.gain.setTargetAtTime(v.wet, t, 0.05); } const r = v.rate * v.dop; if (Math.abs(r - (v.r0 ?? v.rate)) > 0.0015) { v.r0 = r; v.src.playbackRate.setTargetAtTime(r, t, 0.04); } }
  _move(v) { if (v.ch.out === v.ch.low) return; const p = v.ch.out; if (p.positionX) { p.positionX.value = v.pos.x; p.positionY.value = v.pos.y; p.positionZ.value = v.pos.z; } else p.setPosition(v.pos.x, v.pos.y, v.pos.z); }
  _listen() {
    const e = this.ctx.camera.matrixWorld.elements, L = this.ac.listener; _p.set(e[12], e[13], e[14]); _f.set(-e[8], -e[9], -e[10]).normalize(); _u.set(e[4], e[5], e[6]).normalize(); this.earPos.copy(_p); this.earFwd.copy(_f); this.earRight.crossVectors(_f, _u);
    if (L.positionX) { L.positionX.value = _p.x; L.positionY.value = _p.y; L.positionZ.value = _p.z; L.forwardX.value = _f.x; L.forwardY.value = _f.y; L.forwardZ.value = _f.z; L.upX.value = _u.x; L.upY.value = _u.y; L.upZ.value = _u.z; } else { L.setPosition(_p.x, _p.y, _p.z); L.setOrientation(_f.x, _f.y, _f.z, _u.x, _u.y, _u.z); }
  }

  // ── effects on the whole mix
  _pushFrom(v, k) { this.push = Math.max(this.push, k * clamp01(dB(this._heard(v) - v.def.level) * 1.4)); }
  /** Muffled hearing and a thin ringing, 0..1. Starts a moment after the bang, so the bang itself stays sharp. */
  deafen(amount) { if (amount > this.deaf && amount > (this.deafNext ?? 0)) { this.deafNext = clamp01(amount); this.deafIn = 0.09; } }
  setPaused(on) { if (on === this.paused || !this.ac) return; this.paused = on; const t = this.now, b = this.bend.offset; b.cancelScheduledValues(t); this.worldGain.gain.cancelScheduledValues(t); if (on) { this.worldGain.gain.setTargetAtTime(0, t, 0.02); b.setValueAtTime(-60000, t + 0.1); } else { b.setValueAtTime(this._bendFor(this.scale), t); this.worldGain.gain.setTargetAtTime(1, t + 0.01, 0.05); this._g0 = 1; this._b0 = undefined; } }
  _bendFor(s) { return 1200 * Math.log2(clamp(s ** 0.55, 0.3, 1.2)); }

  update(dt, realDt) {
    if (!this.ac) return; this._listen(); const t = this.now; this.speech = damp(this.speech, this.speaking ? 1 : 0, this.speaking ? 14 : 3.2, realDt); this.push = damp(this.push, 0, 2.6, realDt);
    // Desk moves
    const D = this.duck, sp = this.speech, pu = this.push; if (Math.abs(sp - (this._s0 ?? -1)) + Math.abs(pu - (this._p0 ?? -1)) > 0.01) { this._s0 = sp; this._p0 = pu; D.music.gain.setTargetAtTime(dB(-5.5 * sp - 7 * pu), t, 0.02); D.ambience.gain.setTargetAtTime(dB(-3.5 * sp - 9 * pu), t, 0.02); D.sfx.gain.setTargetAtTime(dB(-4.2 * sp), t, 0.05); D.weapons.gain.setTargetAtTime(dB(-3.5 * sp), t, 0.05); this.holeW.gain.setTargetAtTime(-6.5 * sp, t, 0.05); this.holeM.gain.setTargetAtTime(-5 * sp, t, 0.06); }
    const s = this.ctx.time.scale, st = this.ctx.game.state; if (!this.paused) {
      this.scale = s; const b = this._bendFor(s); if (Math.abs(b - (this._b0 ?? 1e9)) > 4) { this._b0 = b; this.bend.offset.setTargetAtTime(b, t, 0.03); }
      if (this.deafNext && (this.deafIn -= realDt) <= 0) { this.deaf = Math.max(this.deaf, this.deafNext); this.deafHold = 0.15 + this.deafNext * 0.5; this.deafNext = 0; }
      if (this.deafHold > 0) this.deafHold -= realDt; else this.deaf = damp(this.deaf, 0, 0.95, realDt); const slow = clamp01((1 - s) * 1.25), dead = st === 'dead' ? 0.85 : 0, m = Math.max(slow * 0.62, this.deaf * 0.95, dead, this.muffle), f = 20000 * (420 / 20000) ** (m ** 0.8);
      if (Math.abs(f - (this._f0 ?? 0)) > f * 0.02) { this._f0 = f; this.world.frequency.setTargetAtTime(f, t, this.deafHold > 0 ? 0.008 : 0.05); } const g = 1 - 0.38 * this.deaf - (dead ? 0.35 : 0); if (Math.abs(g - (this._g0 ?? 0)) > 0.01) { this._g0 = g; this.worldGain.gain.setTargetAtTime(g, t, 0.03); } const rg = 0.012 * this.deaf ** 1.5; if (Math.abs(rg - (this._r0 ?? -1)) > 0.0002) { this._r0 = rg; this.ringG.gain.setTargetAtTime(rg, t, 0.05); }
    }
    const mf = st === 'paused' ? 620 : st === 'choosing' ? 1100 : 20000 * (900 / 20000) ** Math.max(clamp01((1 - s) * 1.1) * 0.8, this.deaf * 0.7), mg = st === 'paused' ? 0.6 : 1; if (Math.abs(mf - (this._m0 ?? 0)) > mf * 0.03) { this._m0 = mf; this.musicLow.frequency.setTargetAtTime(mf, t, 0.12); } if (mg !== this._mg) { this._mg = mg; }
    // Voices
    let checks = 3; const V = this.voices, n = V.length; let dead = 0; if (this.paused) return;
    for (let i = 0; i < n; i++) {
      const v = V[i]; if (v.state === 'done') { dead++; continue; } v.age += realDt; if (v.state === 'end') { if (t > v.endAt + 0.05) this._free(v); continue; }
      if (v.spatial) {
        this._place(v); if (v.def.dop && v.ch && dt > 0) { _a.subVectors(v.pos, v.prev).divideScalar(dt); if (v.node?.userData?.audioVel) _a.copy(v.node.userData.audioVel); _b.subVectors(v.pos, this.earPos); const d = _b.length() || 1, vr = clamp((_a.dot(_b) - this.earVel.dot(_b)) / d, -160, 160); v.dop = damp(v.dop, clamp(SOUND / (SOUND + vr * v.def.dop), 0.55, 1.9), 9, realDt); } v.prev.copy(v.pos);
        if (v.loop) { const h = this._heard(v); if (v.state === 'far') { if (h > v.def.floor + 4 && this._room(v)) { v.state = 'wait'; v.delay = 0; v.fade = 0.25; v.occT = v.occ = 0; const b = this.bank.ready(v.file); if (b) this._begin(v, b); else { v.state = 'far'; this.bank.load(v.file, 90); } } continue; } if (h < v.def.floor && v.ch) { v.quiet = (v.quiet ?? 0) + realDt; if (v.quiet > 0.6) { v.quiet = 0; this._park(v); continue; } } else v.quiet = 0; }
        if (v.ch && v.def.occ > 0 && checks > 0 && v.dist > 2.5 && (i + this._rr) % 7 === 0) { checks--; v.occT = this._blocked(v) ? 1 : 0; }
      } else if (v.state === 'far') { if (v.volume > 0.001 && this._room(v)) { v.state = 'wait'; const b = this.bank.ready(v.file); if (b) this._begin(v, b); else v.state = 'far'; } continue; }
      else if (v.loop && v.ch) { if (v.volume < 0.002) { v.quiet = (v.quiet ?? 0) + realDt; if (v.quiet > 0.8) { v.quiet = 0; this._park(v); continue; } } else v.quiet = 0; }
      if (!v.ch) continue; if (v.occ !== v.occT) v.occ = Math.abs(v.occ - v.occT) < 0.02 ? v.occT : damp(v.occ, v.occT, 9, realDt); if (v.loop || v.age < 0.5 || this._rr % 3 === 0) { this._apply(v, v.tc ?? 0.05); if (v.spatial) this._move(v); }
    }
    this._rr++; if (dead > 12 || (dead && this._rr % 30 === 0)) this.voices = V.filter((v) => v.state !== 'done'); if (realDt > 0) { this.earVel.subVectors(this.earPos, this._earPrev).divideScalar(realDt); if (this.earVel.lengthSq() > 3600) this.earVel.set(0, 0, 0); this._earPrev.copy(this.earPos); }
  }
  _room(v) { let n = 0; for (const w of this.voices) if (w !== v && w.name === v.name && w.ch) n++; return n < (v.def.solo ? 1 : v.def.max); }
  _blocked(v) { _a.subVectors(this.earPos, v.pos); const d = _a.length(); if (d < 1) return false; _b.copy(v.pos).addScaledVector(_a, 0.35 / d); _b.y += 0.25; return !this.ctx.physics.clearLine(_b, this.earPos); }
  /** One-shots are judged once, at birth, if it matters (called by play for loud or lasting sounds). */
  judge(v) { if (v.spatial && v.def.occ > 0 && v.dist > 2.5) v.occ = v.occT = this._blocked(v) ? 1 : 0; }
  surround(open, steel, trench, street = 0, house = 0, hall = 0, board = 0, road = 0, cavern = 0, hull = 0, lock = 0, graving = 0, floe = 0, vat = 0, cork = 0, cells = 0, nave = 0, crypt = 0, wreck = 0, tank = 0) { const t = this.now; for (const [k, w] of [['open', open], ['steel', steel], ['trench', trench], ['street', street], ['house', house], ['hall', hall], ['board', board], ['road', road], ['cavern', cavern], ['hull', hull], ['lock', lock], ['graving', graving], ['floe', floe], ['vat', vat], ['cork', cork], ['cells', cells], ['nave', nave], ['crypt', crypt], ['wreck', wreck], ['tank', tank]]) { const r = this.rooms[k]; if (r && Math.abs(r.w - w) > 0.03) { r.w = w; r.inp.gain.setTargetAtTime(w, t, 0.25); } } }
  stats() { return { voices: this.voices.filter((v) => v.ch).length, tracked: this.voices.length, started: this.started, dropped: this.dropped, stolen: this.stolen, decodedMB: Math.round(this.bank.bytes / 1e5) / 10, queue: this.bank.queue.length, reduction: this.comp ? [Math.round(this.comp.reduction * 10) / 10, Math.round(this.lim.reduction * 10) / 10] : null, state: this.ac?.state }; }
}
