// Files on demand: fetch and decode in the background, a few at a time, most wanted first. Nothing here ever throws into the game;
// a missing file is a silent sound and one warning.
import manifest from './manifest.json';
import { FIRST, LATE, CHAR, STORE, YARD, TOWN, OFFICE, PIT, AIR, CUT, WORKS, STATION, MINSTER, LODESTAR } from './defs.js';

const BASE = 'assets/audio/';
const LANES = 4;

export class Bank {
  constructor() {
    this.sfx = manifest.sfx ?? {}; this.voices = manifest.voice ?? {}; this.stems = manifest.music ?? {}; this.irs = manifest.ir ?? {};
    /** file -> {buffer, promise, uses, last} */ this.files = new Map(); this.queue = []; this.busy = 0; this.decoder = null; this.failed = new Set(); this.bytes = 0;
  }
  /** Decode with the running context, or with a throwaway offline one before the first click (no autoplay warnings). */
  get dec() { return this.decoder ?? (this._off ??= new OfflineAudioContext(1, 1, 48000)); }
  ready(file) { const e = this.files.get(file); return e?.buffer ?? null; }
  /** Resolves to an entry with .buffer (null if the file cannot be used). prio: higher first. */
  load(file, prio = 0) {
    let e = this.files.get(file); if (e) { if (!e.buffer && e.prio < prio) { e.prio = prio; this.queue.sort(byPrio); } return e.promise; }
    e = { file, prio, buffer: null, skip: 0 }; e.promise = new Promise((r) => (e.done = r)); this.files.set(file, e); this.queue.push(e); this.queue.sort(byPrio); this._pump(); return e.promise;
  }
  _pump() { while (this.busy < LANES && this.queue.length) { const e = this.queue.shift(); this.busy++; this._fetch(e).finally(() => { this.busy--; e.done(e); this._pump(); }); } }
  /** The bytes of one file. A build joins the small ones into packs (tools/pack-audio.mjs) and says where each is in packs.json. */
  async _raw(file) {
    const get = async (f) => { const r = await fetch(BASE + f); if (!r.ok) throw new Error(`${r.status}`); return r; }; this._index ??= import.meta.env?.PROD ? get('packs.json').then((r) => r.json()).catch(() => null) : Promise.resolve(null);
    const ix = await this._index, at = ix?.files[file]; if (!at) return (await get(file)).arrayBuffer(); const all = await ((this._packs ??= {})[at[0]] ??= get(ix.packs[at[0]]).then((r) => r.arrayBuffer())); return all.slice(at[1], at[1] + at[2]);
  }
  async _fetch(e) {
    try { const raw = await this._raw(e.file); const b = await this.dec.decodeAudioData(raw); e.buffer = b; this.bytes += b.length * b.numberOfChannels * 4; }
    catch (err) { this.failed.add(e.file); console.warn(`[audio] ${e.file} unavailable: ${err.message ?? err}`); }
  }
  /** Forget a decoded file (long music stems that are not coming back soon). */
  drop(file) { const e = this.files.get(file); if (!e?.buffer) return; this.bytes -= e.buffer.length * e.buffer.numberOfChannels * 4; this.files.delete(file); }
  /** Forget every decoded effect a pattern names; whoever still plays one keeps it, and it loads again if it is asked for. */
  forget(re) { for (const n in this.sfx) if (re.test(n)) for (const f of this.sfx[n].files) this.drop(f); }
  /** Seconds to skip at the start when a decoder leaves the MP3 encoder's delay in place. */
  lead(buffer, seconds) { return buffer.duration - seconds > 0.018 ? Math.min(0.0251, buffer.duration - seconds) : 0; }
  /** Everything the first cars need; 'late' adds the gun deck and Foreman, 'char' the second train, 'store' the bought guns, 'yard' the Terminus, 'town' Basin Nine, 'office' Head Office, 'pit' Number One Pit, 'air' the Underwriter, 'cut' the Cut, 'works' the ice works, 'station' the electric works, 'minster' the minster, 'lodestar' the Lodestar. only: a pattern, for a part of a group. Each follows once the player gets near it. */
  preloadSounds(act = 'first', only = null) {
    const names = Object.keys(this.sfx), seen = new Set(), order = []; const take = (n) => { if (!seen.has(n)) { seen.add(n); order.push(n); } };
    for (const p of FIRST) { if (p.endsWith('*')) { const k = p.slice(0, -1); for (const n of names) if (n.startsWith(k)) take(n); } else if (this.sfx[p]) take(p); }
    names.forEach(take); order.forEach((n, i) => { if (only && !only.test(n)) return; if ((LODESTAR.test(n) ? 'lodestar' : MINSTER.test(n) ? 'minster' : STATION.test(n) ? 'station' : WORKS.test(n) ? 'works' : CUT.test(n) ? 'cut' : AIR.test(n) ? 'air' : PIT.test(n) ? 'pit' : OFFICE.test(n) ? 'office' : TOWN.test(n) ? 'town' : YARD.test(n) ? 'yard' : CHAR.test(n) ? 'char' : LATE.test(n) ? 'late' : STORE.test(n) ? 'store' : 'first') !== act) return; for (const f of this.sfx[n].files) this.load(f, 50 - i * 0.1); });
  }
}
const byPrio = (a, b) => b.prio - a.prio;
