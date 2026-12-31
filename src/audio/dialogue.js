// Radio, Foreman, the Auditor, Dispatch, Head Office, the Chairman, the Underwriter, the Receiver, the Trustee, the Charge, the Crown, the Lift, deck announcements and the shaft bell: one line at a time, everything else steps back while someone talks.
import { Vector3 } from 'three';
import durations from './voice-durations.json';
const ORDER = Object.keys(durations), _m = new Vector3(), _f = new Vector3();
/** Lines that can fall while the player stands on the skiff ship twice: the radio, and `<id>_deck`, the same words with only the wind in between (tools/audio/voice.py). */ const LIVE = '_deck';
export class Speech {
  constructor(eng, bank) { this.eng = eng; this.bank = bank; this.cur = null; }
  duration(id) { return durations[id] ?? 0; }
  file(id) { return this.bank.voices[id]?.files?.[0] ?? null; }
  prefetch(from = 0, n = 7) { for (let i = from; i < Math.min(ORDER.length, from + n); i++) { const f = this.file(ORDER[i]); if (f) this.bank.load(f, 45); } }
  /** Have the lines of the Night Shift ready. */
  prefetchRun() { for (const id of ORDER) if (/_shift(_|$)|^lark_(requisition|mastery_)|^pa_scrip/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 45); } }
  /** The company store is on the title screen: its lines must not wait for a download. */
  prefetchStore() { for (const id of ORDER) if (/^lark_(store_(1|buy|poor)|loadout)/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 40); } }
  /** Things Lark says in the yard when something has just gone wrong. */
  prefetchYard() { for (const id of ORDER) if (/^lark_(hurt_wagon|hurt_live|hooked|respawn_4|points_hit|wagons|points)$/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** The same for the town. */
  prefetchTown() { for (const id of ORDER) if (/^lark_(hurt_brine|hurt_steam|hurt_salt|respawn_5|drop_hit|drop_self|buckets|linemen|bailiffs|boilers)$/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** Head Office: what Lark says when something happens, and everything the Chairman has to say, since nobody knows when a governor falls. */
  prefetchOffice() { for (const id of ORDER) if (/^(chair_|office_hq_minutes|lark_hq_(ride|drop|ushers|stacks|weight|paternoster|registrars)$|lark_chairman)/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** The pit: what Lark says when a roof does something, and every signal of the bell, since nobody knows when a pump goes. */
  prefetchPit() { for (const id of ORDER) if (/^(pit_|lark_numberone|lark_(hurt_roof|hurt_breaker|respawn_6)$|lark_pit_(roof|road|fall|reverse|shotfirers|hewers|dark))/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** The Underwriter: what Lark says when something happens, both ways she can say it, and everything that has been said about the claim. */
  prefetchAir() { for (const id of ORDER) if (/^(writer_|lark_(skiff_|over_|hurt_ballast|hurt_wind|respawn_7|stern_|keel_(net|riser|riggers)|back|writer_)|office_writer)/.test(id)) for (const k of [id, id + LIVE]) { const f = this.file(k); if (f) this.bank.load(f, 42); } }
  /** The Cut: what Lark says when something happens, and everything the Receiver may have to say, since nobody knows when a cock goes. */
  prefetchCut() { for (const id of ORDER) if (/^(receiver_|lark_(fished_|hurt_race|hurt_tag|respawn_8|wharf_|flight|dock_|receiver_)|office_receiver)/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** The ice works: what Lark says when something happens, and everything the Trustee may have to say, since nobody knows when a box goes. */
  prefetchWorks() { for (const id of ORDER) if (/^(trustee_|lark_(held_|hurt_hopper|hurt_seal|respawn_9|mole|tank_|store_(sealers|sump|lid)|trustee_)|office_trustee)/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** The electric works: what Lark says when something happens, and everything the Charge may have to say, since nobody knows when a string goes. */
  prefetchStation() { for (const id of ORDER) if (/^(charge_|lark_(shock_|hurt_bolt|hurt_fix|hurt_strike|respawn_10|pans|cell_|yard_(condenser|feet|run)|charge_)|office_charge)/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** The Lodestar: what Lark says when something happens, and everything the Lift may have to say: it says it while it does it. */
  prefetchLodestar() { for (const id of ORDER) if (/^(lift_|lark_(after|hold_|tier_|lift_|lane_|hurt_(drop|return)|respawn_12)|office_lift_)/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** The minster: what Lark says when something happens, and everything the Crown may have to say, since nobody knows when a rib goes. */
  prefetchMinster() { for (const id of ORDER) if (/^(crown_|lark_(spout_|hurt_load|hurt_great_seal|hurt_writ|respawn_11|close_|nave_|chapter_|crown_)|office_crown)/.test(id)) { const f = this.file(id); if (f) this.bank.load(f, 42); } }
  /** Is Lark three metres away rather than on the set? A jump on her deck does not put her back on the radio. */
  aboard() { const K = this.eng.ctx.convoy?.skiff; if (!K || this.eng.ctx.convoy.train !== 7) return false; const t = this.eng.now; if (K.aboard) this.seen = t; return K.state !== 'hidden' && K.state !== 'catching' && t - (this.seen ?? -9) < 1.2; }
  /** Her mouth: at the controls, in front; for a camera that is somewhere else, just ahead of it. */
  _pilot(out) { const K = this.eng.ctx.convoy?.skiff, m = K?.platform?.markers?.get?.('pilot'); if (m) K.platform.toWorld(m.pos, out); if (!m || out.distanceTo(this.eng.earPos) > 9) out.copy(this.eng.earPos).add(_f.copy(this.eng.earFwd).multiplyScalar(3)); return out; }
  _face(p) { const q = this._pilot(_m); if (p.positionX) { p.positionX.value = q.x; p.positionY.value = q.y; p.positionZ.value = q.z; } else p.setPosition(q.x, q.y, q.z); }
  /** Start a line; returns its length in seconds even when there is no sound yet. wait: seconds before the first word (a chime), counted in. */
  say(id, wait = 0) {
    if (this.eng.live) { this.eng.line = id; this.eng.lineAt = this.eng.now; } const d = this.duration(id) + wait; if (!this.eng.live) return d; const live = !!this.file(id + LIVE) && this.aboard(), key = live ? id + LIVE : id, f = this.file(key); if (!f) return d; this.stop(0.05); const c = (this.cur = { id, left: d + 0.05, src: null, g: null, at: 0 });
    const at = this.eng.now; this.bank.load(f, 99).then((e) => { if (this.cur !== c || !e.buffer) return; const ac = this.eng.ac; c.g = ac.createGain(); const m = this.bank.voices[key]; c.g.gain.value = 10 ** ((LEVEL[id.split('_')[0]] ?? -15.5) / 20 - (m.loud?.[0] ?? -8) / 20); if (live) { const p = (c.p = ac.createPanner()); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 4; p.rolloffFactor = 0.4; this._face(p); c.g.connect(p); p.connect(this.eng.bus.voice); } else c.g.connect(this.eng.bus.voice); c.src = ac.createBufferSource(); c.src.buffer = e.buffer; c.src.connect(c.g); if (LEVEL_VERB[id.split('_')[0]]) { c.s = ac.createGain(); c.s.gain.value = LEVEL_VERB[id.split('_')[0]]; c.src.connect(c.s); c.s.connect(this.eng.send); } c.src.start(wait ? Math.max(0, at + wait) : 0, this.bank.lead(e.buffer, m.dur[0])); c.src.onended = () => { c.g.disconnect(); c.p?.disconnect(); c.s?.disconnect(); }; });
    this.prefetch(ORDER.indexOf(id) + 1); return d;
  }
  stop(fade = 0.08) { const c = this.cur; this.cur = null; if (!c?.src) return; const t = this.eng.now; c.g.gain.setTargetAtTime(0, t, fade / 3); c.s?.gain.setTargetAtTime(0, t, fade / 3); try { c.src.stop(t + fade * 1.5); } catch { /* ended */ } }
  /** A paused game holds the line where it is. */
  pause(on) { const c = this.cur; if (c?.src) c.src.playbackRate.setValueAtTime(on ? 0 : 1, this.eng.now); if (c?.g) { if (on) c.lvl = c.g.gain.value; c.g.gain.setTargetAtTime(on ? 0 : c.lvl, this.eng.now, 0.015); } this.held = on; }
  update(dt, realDt) { const c = this.cur; if (this.eng.live) this.aboard(); if (c?.p) this._face(c.p); if (c && !this.held) { c.left -= realDt; if (c.left <= 0) this.cur = null; } this.eng.speaking = !!this.cur; }
}
const LEVEL = { lark: -12.5, foreman: -12, auditor: -12.5, dispatch: -12.5, pa: -14, office: -12.5, chair: -12.5, /* always near */ writer: -12, receiver: -12.5, trustee: -12.5, charge: -12.5, crown: -12.5, lift: -12.5, /* not a voice but a bell: it may be louder than one, and rings in the room */ pit: -11.5 }, LEVEL_VERB = { office: 0.06, foreman: 0.05, auditor: 0.06, dispatch: 0.05, pa: 0.10, chair: 0.05, pit: 0.12, writer: 0.03, receiver: 0.05, trustee: 0.04, charge: 0.03, crown: 0.03, lift: 0.03 };
