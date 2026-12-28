// Everything the player hears. Other modules may call play(), music() and voice(); most sounds follow from events by themselves.
//   defs.js the mix table    engine.js voices, buses, master    bank.js files    reactions.js events -> sounds
//   beds.js ambience         music.js + score.js adaptive score    dialogue.js spoken lines
// Files are rendered by tools/audio (see docs/handoff/audio.md).
import { Vector3 } from 'three';
import { Bank } from './bank.js';
import { CHAR, LATE, OFFICE, PIT, TOWN, YARD } from './defs.js';
import { Engine, INERT } from './engine.js';
import { Beds } from './beds.js';
import { Music } from './music.js';
import { Speech } from './dialogue.js';
import { wire } from './reactions.js';
import durations from './voice-durations.json';

const HERS = /^(auditor_|press_|foundry_|ladle_move|brake_squeal|train_pass|ash_wind)/, ROBOTS = /^(stoker_|thumper_|mender_|fire_loop|burn_hurt|slag_sizzle)/, /** what of the yard the town has no use for */ RAILS = /^(wagon_|tanker_|points_|live_|shock_|yard_|dispatch_|matins_|master_lever|pointsman_|coupler_)/, /** and what it has */ SHARED = /^(step_concrete|imp_concrete|gate_move|signal_clunk)/, /** and Head Office of the town */ TIMBER = /^(step_wood|imp_wood|cable_snap)/, /** what works underground as well: the pit has robots of every shift */ CREW = /^(usher_|registrar_|lineman_|bailiff_)/, /** and what of Head Office does not */ STAFF = new RegExp(`^(?!usher_|registrar_)${OFFICE.source.slice(1)}`), OUTDOORS = new RegExp(`^(?!step_wood|imp_wood|cable_snap)${TOWN.source.slice(1)}`), _l = new Vector3();
const STORE_GUNS = ['riveter', 'ladle', 'notice', 'splicer'];

export function create(ctx) {
  const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext; const quiet = { state: 'none' };
  if (ctx.headless || !Ctx) return { play: () => INERT, music(s) { quiet.state = s; }, get musicState() { return quiet.state; }, voice: (id) => durations[id] ?? 0, stopVoice() {}, unlock() {}, stats: () => ({}), update() {}, lateUpdate() {}, reset() {} };
  const bank = new Bank(), eng = new Engine(ctx, bank), music = new Music(eng, bank), beds = new Beds(ctx, eng), speech = new Speech(eng, bank), react = wire(ctx, eng, music, beds); let held = false, hush = false, /** which later sounds have been asked for: the gun deck and Foreman, the second train, the store guns */ far = false, store = false, look = 0, char = false, back = 0;
  let yard = false, gone = 0, landed = false; /** The yard's own sounds, and those of the second train's robots, which work there too; the Auditor and the foundry can go. */
  const toYard = () => { if (yard || !eng.live) return; yard = true; if (town) { town = false; bank.forget(TOWN); } if (office) { office = false; bank.forget(OFFICE); } if (pit) { pit = false; bank.forget(PIT); } bank.preloadSounds('yard'); bank.preloadSounds('char', ROBOTS); speech.prefetchYard(); if (char) { char = false; bank.forget(HERS); } if (far) { far = false; bank.forget(LATE); } };
  let town = false; /** Basin Nine: its own sounds, a few of the yard's. Robots of the second train may work there, so they stay; the yard's go. */
  const toTown = () => { if (town || !eng.live) return; town = true; bank.preloadSounds('town'); bank.preloadSounds('yard', SHARED); bank.preloadSounds('char', ROBOTS); speech.prefetchTown(); if (office) { office = false; bank.forget(OFFICE); } if (pit) { pit = false; bank.forget(PIT); } eng.addRoom('street', 'ir/street.mp3'); eng.addRoom('house', 'ir/house.mp3'); if (char) { char = false; bank.forget(HERS); } if (yard) { yard = false; bank.forget(RAILS); } if (far) { far = false; bank.forget(LATE); } };
  let office = false, moved = false; /** The tower. It is asked for while the shutters of the town are still going up, so the town only goes once the front door is shut. */
  const toOffice = () => { if (office || !eng.live) return; office = true; moved = false; bank.preloadSounds('office'); bank.preloadSounds('yard', SHARED); bank.preloadSounds('char', ROBOTS); speech.prefetchOffice(); eng.addRoom('hall', 'ir/hall.mp3', 1.5); eng.addRoom('board', 'ir/board.mp3', 0.8); };
  const inside = () => { moved = true; if (pit && music.want !== 'subsidence') { pit = false; bank.forget(PIT); } if (town) { town = false; bank.forget(OUTDOORS); } bank.preloadSounds('town', TIMBER); if (yard) { yard = false; bank.forget(RAILS); } if (char) { char = false; bank.forget(HERS); } if (far) { far = false; bank.forget(LATE); } };
  let pit = false, below = false; /** Number One Pit. Asked for while the blinds of the boardroom are up and the buckets are still running; the tower goes once the cage has. */
  const toPit = () => { if (pit || !eng.live) return; pit = true; below = false; bank.preloadSounds('pit'); bank.preloadSounds('yard', SHARED); bank.preloadSounds('town', TIMBER); speech.prefetchPit(); eng.addRoom('road', 'ir/road.mp3', 0.9); eng.addRoom('cavern', 'ir/cavern.mp3', 1.2); };
  const under = () => { below = true; if (office) { office = false; bank.forget(STAFF); } for (const [k, re] of [['town', CREW], ['town', TIMBER], ['office', CREW], ['char', ROBOTS]]) bank.preloadSounds(k, re); if (yard) { yard = false; bank.forget(RAILS); } if (char) { char = false; bank.forget(HERS); } if (far) { far = false; bank.forget(LATE); } };
  /** The first silence: from landing in the throat until the first bell. Anywhere else, or if nothing happens for long, there is music. */
  const arrive = (dt) => { if (ctx.convoy.train !== 3) { landed = false; music.rest(false); return; } if (landed || !music.resting) return; const P = ctx.player?.body?.platform; gone += dt; if (ctx.game.cinematic) return; if (gone > 50 || (P && (P.id !== 'throat' || P.toLocal(ctx.player.body.pos, _l).z < 6))) { landed = true; music.rest(false); } };
  const toChar = () => { if (char || !eng.live) return; char = true; bank.preloadSounds('char'); };
  /** Sounds of the store guns: with the first sign that the player has one or is about to. A gun can only be carried after it was bought, so this is minutes ahead. */
  const toStore = () => { if (!store) { store = true; bank.preloadSounds('store'); } }, armed = () => { const has = (id) => { try { return !!ctx.armoury?.owned?.(id); } catch { return false; } }; return STORE_GUNS.some((id) => ctx.weapons?.carried?.includes?.(id) || has(id)); };
  const api = {
    /** play(name, {pos | node | platform, volume, rate, loop, delay, bus, fade, low, offset}) -> {stop(fade), set({volume, rate, pos, low}, smoothing)} */
    play(name, o) { if (!eng.live) return INERT; const train = ctx.convoy.train; if (train === 5 && (name === 'door_move' || name === 'gate_move')) name = 'hall_door'; else if (train === 5 && name === 'door_slam') { name = 'weight_top'; o = { ...o, volume: (o?.volume ?? 1) * 0.7 }; } else if (name === 'door_move' && train >= 3) name = 'gate_move'; /* the same doors, other makers; those of the tower end against oak */ if (name === 'boss_horn') react.S.hornAt = eng.now; const v = eng.play(name, o); if (v !== INERT && v.spatial && v.dist < 60) eng.judge(v); return v; },
    music(state, seconds = 2) { music.set(state, seconds); }, get musicState() { return music.want; },
    /** Speak a line of src/mission/script.json. Returns its length in seconds. */ voice(id) { // Head Office is announced by the chime, whoever forgets to ring it
      if ((id === 'office_notice' || id === 'office_meeting') && eng.live && eng.now - (eng.last.get('curfew_chime') ?? -99) > 6) { api.play('curfew_chime'); return speech.say(id, 1.7); } return speech.say(id); }, stopVoice() { speech.stop(0.08); },
    /** Call from any user gesture; safe to call often. An AudioContext may be passed in (tests use an OfflineAudioContext). */
    unlock(given, out) {
      if (!eng.ac) { try { eng.start(given ?? new Ctx({ latencyHint: 'interactive' }), out); } catch (e) { console.warn('[audio] no sound:', e.message); return; } bank.preloadSounds(); speech.prefetch(0, 6); speech.prefetchStore(); if (armed()) toStore(); } // loading twice is harmless: the bank knows what it has
      if (eng.ac.state === 'suspended' && eng.ac.resume && !given) eng.ac.resume().catch(() => {});
    },
    /** Muffled hearing after a blast, 0..1. */ deafen(k) { eng.deafen(k); }, stats: () => eng.stats(), engine: eng, bank, score: music,
    update(dt, realDt) { if (!eng.live) return; const st = ctx.game.state, run = ctx.game.mode === 'run', p = st === 'paused' || st === 'choosing'; if (p !== held) { held = p; eng.setPaused(p); } if ((st === 'paused') !== hush) { hush = !hush; speech.pause(hush); } /* while an upgrade is picked the world stands still, but Lark talks on */ eng.update(dt, realDt); beds.update(dt, realDt); react.update(dt, realDt); music.update(dt, realDt); speech.update(dt, realDt); if (!store && (look -= realDt) <= 0) { look = 0.5; if (armed()) toStore(); } if (!far && ctx.convoy.train === 1 && ctx.player?.body && ctx.player.body.pos.z < 12) { far = true; bank.preloadSounds('late'); } if (!yard && (ctx.convoy.train === 3 || ctx.environment?.biome === 'yard' || music.want === 'dawn')) toYard(); if (!town && ctx.convoy.train !== 5 && (ctx.convoy.train === 4 || ctx.environment?.biome === 'town' || music.want === 'curfew')) toTown(); if (!office && ctx.convoy.train !== 6 && (ctx.convoy.train === 5 || ctx.environment?.biome === 'office' || music.want === 'meeting')) toOffice(); if (office && !moved && ctx.convoy.train === 5) inside(); if (!pit && (ctx.convoy.train === 6 || ctx.environment?.biome === 'pit' || music.want === 'subsidence')) toPit(); if (pit && !below && ctx.convoy.train === 6) under(); arrive(realDt); if (!char && ctx.convoy.train < 3 && ctx.environment?.biome !== 'yard' && (run || ctx.convoy.train === 2 || ctx.environment?.biome === 'char' || music.want === 'interlude')) toChar(); if (char && ctx.convoy.train === 2 && far) { far = false; bank.forget(LATE); } // a new run on the first train: let the second one's sounds go, once it is clear that this is no respawn
      back = (char || yard || town || office || pit) && !run && ctx.convoy.train === 1 && ctx.game.state === 'playing' && ctx.environment?.biome !== 'char' && !['yard', 'town', 'office', 'pit', 'pithead'].includes(ctx.environment?.biome) && !['interlude', 'dawn', 'curfew', 'meeting', 'subsidence', 'one_bell'].includes(music.want) ? back + realDt : 0; if (back > 6) { back = 0; char = yard = town = office = pit = false; bank.forget(PIT); bank.forget(CHAR); bank.forget(YARD); bank.forget(TOWN); bank.forget(OFFICE); } },
    reset() { react.reset(); beds.reset(); eng.stopAll((v) => v.bus !== 'ui' && !Object.values(beds.loops).includes(v), 0.25); eng.deaf = eng.deafNext = 0; speech.stop(); music.heat = 0; },
  };
  for (const n of ['store:buy', 'requisition:offer', 'requisition']) ctx.events.on(n, () => eng.live && toStore());
  ctx.events.on('convoy:train', ({ train }) => { if (train === 3) { gone = 0; landed = false; music.rest(true); } });
  ctx.events.on('run:start', ({ mode } = {}) => { if (mode === 'run' && eng.live) speech.prefetchRun(); });
  // Fetch and decode while the title screen is up, so the first shot after the first click already has its sound. Screenshots skip it.
  ctx.events.on('ready', () => { if (!ctx.params?.has('shot')) { bank.preloadSounds(); if (armed()) toStore(); for (const k of ['drone', 'guitar']) { const f = music.file(k); if (f) bank.load(f, 60); } } });
  const wake = () => { api.unlock(); if (eng.ac?.state === 'running') for (const n of ['pointerdown', 'keydown', 'mousedown', 'touchend']) removeEventListener(n, wake, true); }; for (const n of ['pointerdown', 'keydown', 'mousedown', 'touchend']) addEventListener(n, wake, true);
  document.addEventListener('visibilitychange', () => { if (!eng.ac?.suspend) return; if (document.hidden) eng.ac.suspend().catch(() => {}); else eng.ac.resume().catch(() => {}); });
  return api;
}
