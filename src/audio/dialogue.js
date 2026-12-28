// Radio, Foreman, the Auditor, Dispatch, Head Office, the Chairman, deck announcements and the shaft bell: one line at a time, everything else steps back while someone talks.
import durations from './voice-durations.json';
const ORDER = Object.keys(durations);
export class Speech {
  constructor(eng, bank) { this.eng = eng; this.bank = bank; this.cur = null; }
  duration(id) { return durations[id] ?? 0; }
  file(id) { return this.bank.voices[id]?.files?.[0] ?? null; }
  prefetch(from = 0, n = 7) { for (let i = from; i < Math.min(ORDER.length, from + n); i++) { const f = this.file(ORDER[i]); if (f) this.bank.load(f, 45); } }
  /** Have the lines of the Night Shift ready. */
  prefetchRun() { for (const id of ORDER) if (/_shift(_|$)|^lark_(requisition|mastery_)|^pa_scrip/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 45); } }
  /** The company store is on the title screen: its lines must not wait for a download. */
  prefetchStore() { for (const id of ORDER) if (/^lark_(store_|loadout)/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 40); } }
  /** Things Lark says in the yard when something has just gone wrong. */
  prefetchYard() { for (const id of ORDER) if (/^lark_(hurt_wagon|hurt_live|hooked|respawn_4|points_hit|wagons|points)$/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** The same for the town. */
  prefetchTown() { for (const id of ORDER) if (/^lark_(hurt_brine|hurt_steam|hurt_salt|respawn_5|drop_hit|drop_self|buckets|linemen|bailiffs|boilers)$/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** Head Office: what Lark says when something happens, and everything the Chairman has to say, since nobody knows when a governor falls. */
  prefetchOffice() { for (const id of ORDER) if (/^(chair_|office_hq_minutes|lark_hq_(ride|drop|ushers|stacks|weight|paternoster|registrars)$|lark_chairman)/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** The pit: what Lark says when a roof does something, and every signal of the bell, since nobody knows when a pump goes. */
  prefetchPit() { for (const id of ORDER) if (/^(pit_|lark_numberone|lark_(hurt_roof|hurt_breaker|respawn_6)$|lark_pit_(roof|road|fall|reverse|shotfirers|hewers|dark))/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** Start a line; returns its length in seconds even when there is no sound yet. wait: seconds before the first word (a chime), counted in. */
  say(id, wait = 0) {
    if (this.eng.live) { this.eng.line = id; this.eng.lineAt = this.eng.now; } const d = this.duration(id) + wait, f = this.file(id); if (!this.eng.live || !f) return d; this.stop(0.05); const c = (this.cur = { id, left: d + 0.05, src: null, g: null, at: 0 });
    const at = this.eng.now; this.bank.load(f, 99).then((e) => { if (this.cur !== c || !e.buffer) return; const ac = this.eng.ac; c.g = ac.createGain(); const m = this.bank.voices[id]; c.g.gain.value = 10 ** ((LEVEL[id.split('_')[0]] ?? -15.5) / 20 - (m.loud?.[0] ?? -8) / 20); c.g.connect(this.eng.bus.voice); c.src = ac.createBufferSource(); c.src.buffer = e.buffer; c.src.connect(c.g); if (LEVEL_VERB[id.split('_')[0]]) { c.s = ac.createGain(); c.s.gain.value = LEVEL_VERB[id.split('_')[0]]; c.src.connect(c.s); c.s.connect(this.eng.send); } c.src.start(wait ? Math.max(0, at + wait) : 0, this.bank.lead(e.buffer, m.dur[0])); c.src.onended = () => { c.g.disconnect(); c.s?.disconnect(); }; });
    this.prefetch(ORDER.indexOf(id) + 1); return d;
  }
  stop(fade = 0.08) { const c = this.cur; this.cur = null; if (!c?.src) return; const t = this.eng.now; c.g.gain.setTargetAtTime(0, t, fade / 3); c.s?.gain.setTargetAtTime(0, t, fade / 3); try { c.src.stop(t + fade * 1.5); } catch { /* ended */ } }
  /** A paused game holds the line where it is. */
  pause(on) { const c = this.cur; if (c?.src) c.src.playbackRate.setValueAtTime(on ? 0 : 1, this.eng.now); if (c?.g) { if (on) c.lvl = c.g.gain.value; c.g.gain.setTargetAtTime(on ? 0 : c.lvl, this.eng.now, 0.015); } this.held = on; }
  update(dt, realDt) { const c = this.cur; if (c && !this.held) { c.left -= realDt; if (c.left <= 0) this.cur = null; } this.eng.speaking = !!this.cur; }
}
const LEVEL = { lark: -12.5, foreman: -12, auditor: -12.5, dispatch: -12.5, pa: -14, office: -12.5, chair: -12.5, /* not a voice but a bell: it may be louder than one, and rings in the room */ pit: -11.5 }, LEVEL_VERB = { office: 0.06, foreman: 0.05, auditor: 0.06, dispatch: 0.05, pa: 0.10, chair: 0.05, pit: 0.12 };
