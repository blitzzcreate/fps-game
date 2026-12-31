# Audio: handoff

Everything the player hears: 938 effects, 595 lines (15 of them a second time without the radio), 245 music stems and cues, 20 reverbs, and the runtime that mixes them. 213.7 MB (3538 files), all rendered by scripts in `tools/audio`; no samples used. The second train, Night Shift, the armoury, the Terminus, Basin Nine (part four), Head Office (part five), Number One Pit (part six), the Underwriter (part seven), the Receiver (part eight), the Trustee (part nine), the Charge (part ten), the Crown (part eleven) and the Lodestar (part twelve) have their own sections at the end.

**Requests to the lead:** none that block. See "For others" in the Terminus section and "Requests" in part six.

## Runtime (`src/audio`)
- `index.js` API · `engine.js` voices, buses, master · `defs.js` **the mix table** · `reactions.js` events -> sounds · `beds.js` engine, tracks, wind, outriders, storm · `music.js` + `score.js` adaptive score · `dialogue.js` lines · `bank.js` files.
- **You rarely need to call it.** All events in section 5 of the contract already make their sound. Call `play()` only for things no event covers. The same name twice within its `gap` (usually 30 ms, longer for one-off boss sounds) is played once, so an event plus a direct call is harmless.
- `play(name, {pos|node|platform, volume, rate, loop, delay, bus, fade, low, offset, flat})` returns `{stop(fade), set({volume, rate, pos, low, node}, smoothing)}`. With `platform`, a `pos` rides along. `volume` 1 is the level in `defs.js`. Handles stay valid when a loop drops out of earshot; it comes back by itself. A `*_loop` sound loops only with `loop: true`; without it you hear one lap that fades out.
- Additions: `stopVoice()`, `musicState`, `deafen(0..1)`, `stats()`, `unlock(audioContext?, output?)`.
- Extra names: `kestrel_tail` (after a burst), `skiff_loop` (attached to the object named `skiff` while a cutscene runs), `brake_loop` (whenever the convoy loses speed). `generator_loop`, `pump_loop`, `hum_loop`, `rattle_loop` (small machines at fixed places, list in `beds.js`). Extra event used: `player:dodge`. Reload, melee and grenade handling is cued from `ctx.weapons.arsenal.action`, so it lands on the animation.
- **Levels:** `defs.js` holds the wanted loudness of each sound in dB; the manifest knows how loud each file measures, so re-rendering never upsets the mix. Too loud or quiet? Change one number there.
- Voices: up to 60 plus 7 HRTF ones for close threats; per-name limits, quietest and least important stolen first. Occlusion is a low-pass from `physics.clearLine` (3 checks a tick). Blasts and thunder arrive at the speed of sound. Slow motion bends pitch and filters the world; pause freezes sounds in place; close blasts muffle hearing for a second or two. Speech ducks music and effects and scoops 2 kHz out of them.
- Music: 96 BPM, bar = 2.5 s. A state change lands on the next bar (`leap`, `combat`, `victory` on the beat, `death` at once). In `explore`, `combat` and `boss_1` some layers follow a heat value fed by shots, hits and blasts.
- Voice durations: `public/assets/audio/voice/durations.json` (copy in `src/audio/voice-durations.json` for Node).

## Tools (`tools/audio`, run with `/home/user/.toolchain/voice/bin/python`)
```bash
export HP_AUDIO_TMP=<scratch>          # kernels, WAV masters, reports
python build.py [name or prefix* ...]  # effects; prints duration, crest, loudness, octave balance, decay; seconds for all
python voice.py <line id> ...          # lines from script.json (new lines work without changes; direction table on top). Always give ids: without any, all are rendered and the old ones come out as other takes
python music.py [stem ...]             # stems and cues, about 4 minutes for all
python ir.py                           # reverbs
python check.py                        # decodes every shipped file: clipping, DC, loop seams, late starts, size
python look.py out.png a.wav b.mp3     # contact sheet of spectrograms
```
Recipes: `sfx_*.py`, instruments `instruments.py`, building blocks `parts.py`, DSP `dsp.py` + `kernels.c` (built with gcc on demand). `voicing.py` is the tone target (octave balance) per sound. Every random choice is seeded by name, so rebuilds on the same machine are identical.

## Tests
`npx vitest run tests/audio` - `audio.test.js` (coverage of names, files, lines, states, size) and `audio.runtime.test.js` (the real mixer on a fake sound card, driven by the real game: fight, every event, music grid, occlusion, pause, leaks).

## Measured
- Whole campaign by the mission bot with live audio: no errors, at most 28 voices, nothing left playing.
- The real game captured in Chrome through an `OfflineAudioContext` (`unlock(ctx, node)`): moving about without a fight sits near -24 LUFS, fights come to -15 to -18 overall, single shots and blasts rise 4 to 12 dB out of the bed, peaks stay under -1.8 dBFS, no clipping.
- While someone speaks, the voice is a median 9 to 18 dB above everything else between 1 and 4 kHz. Intelligibility against the dry take (STOI, 0.75 and up is easy to follow): Lark 0.83, Foreman 0.88, Foreman in the excavator 0.75, PA 0.76.
- Every shipped file passes `check.py`. Chrome removes the MP3 encoder delay exactly, so attacks land at 0 ms.

## Known gaps
- **Nobody has listened to it.** Everything was judged by spectrograms and numbers. Listen first to: `kestrel_fire` in long bursts, Foreman's boss lines, `boss_horn`, the `combat` music with heat, footsteps over the engine bed. Levels are one number each in `defs.js` / `score.js`.
- Only tested in Chrome. Firefox and Safari have fallbacks for the listener; a browser without `AudioBufferSourceNode.detune` keeps normal pitch in slow motion and fades instead of freezing when paused.
- Decoded audio takes 160 to 250 MB of memory: effects 80 at the start and 150 from the crane car on (boss and turret sounds load when the player gets there), music 60 to 100 (stems far from the current state are dropped).
- `lightning` carries a position but the environment asks for `thunder` without one, so thunder is not directional.
- The stub renderer (`src/stubs/render.js`) threw once with `stub=render&cp=tail` ("reading 'matrixWorld'"); not audio, noted in passing.

## Part two
Added: 51 effects (130 files, 3.7 MB), 18 stems and cues (8.9 MB), 32 lines (1.1 MB). Together 13.7 MB; no file of part one was rendered again.

**Rendering.** `sfx_char.py` (fire, slag, hazards, the Char, stoker, thumper, mender), `sfx_auditor.py`, `music_char.py` (`python music_char.py [stem] [--jobs 2]`), all built with `/home/user/.toolchain/bpy/bin/python`. `voice.py` also needs `pyworld` (which wants `setuptools<81`): it flattens the Auditor's intonation.

**What sounds when** (`reactions.js`, `beds.js`; nobody has to call anything):
| event or state | sound |
|---|---|
| `biome` = char | `ash_wind_loop` for `wind_loop` and `storm_loop`; ground hits, steps and landings use `imp_char`, `step_char` |
| train 2 | `foundry_loop`, a deeper engine further forward, `fire_loop` at the kilns, `ember_crackle` over the troughs, `slag_loop` if the convoy art does not play it |
| `enemy:telegraph` flame / `enemy:fire` stoker / `enemy:flame {on:false}` | `stoker_ignite` / `stoker_flame_loop` until told to stop, or `burnT` runs out |
| `enemy:mend {on}` | `mender_beam_loop` |
| `enemy:spawn, alert, step, hurt, fire, death` | `mender_loop`, `mender_chirp`, `stoker_step`, `thumper_step`, `stoker_hurt`, `thumper_fire`, `*_die` |
| burning floor (`enemies.system.hazards.fires`), `ladle:pour` end | `fire_loop` |
| `ladle:pour` telegraph / start / end | a creak overhead / `ladle_pour` / `slag_sizzle` |
| `press:slam`; phases from `presses.state()` | `press_slam`; `press_warn`, `press_rise` |
| `player:damage` type `fire` | `burn_hurt` (never `hurt`), one per 0.45 s; `slag_sizzle` if the weapon is slag or a pour |
| `auditor:attack` by name | drop: `auditor_magnet, auditor_release, auditor_drop`; hook: `auditor_hook`; pour: `ladle_pour, auditor_pour`; curtain: `stoker_ignite, auditor_flame_loop`; crucible: `auditor_cable, auditor_crucible_fall`; charge, overheat, rage: `auditor_charge, auditor_overheat, auditor_horn`; anything else: `auditor_servo` |
| `auditor:start, phase, hurt, part, repair, stagger, dying` | `auditor_horn`, `auditor_servo`, `auditor_hurt`, `auditor_truck_break` / `auditor_ram_break` (rams, core) / `gantry_hit`, `warning`, ..., `auditor_die` |
| the crane is visible | `auditor_loop` |

Some modules start the same sound themselves, at the right joint. Equal one-shots within `gap` merge, and a loop is only filled in if nobody else has started it. `auditor_pour` is a loop. `auditor_die` is cut to `src/auditor/finale.js` (seizes at 1.8 s, trolley lands at 6.3 s) and `auditor_charge` to a 1.6 s wind-up: tell audio if those change. Played only by their owners: `ladle_move_loop`, `thumper_plant`, `thumper_incoming` (1.0 s, ends on the impact), `stoker_tank` (a leak, not a blast), `auditor_guns`, `auditor_travel_loop`, `brake_*`, `train_pass`.

**Music.** Same 96 BPM grid, but in D and mostly in half time; glass, furnace breath, struck steel and low brass instead of guitar. Foreman's motif climbs (E F Bb B). The Auditor's is a tally: four equal strokes and a fifth that falls a tritone (A A A A Eb). `aud_clock` plays it five sixteenths long straight through the 4/4; `char_glass` counts it slowly long before she appears; `auditor_horn` and `auditor_charge` use it too.

**Loading.** Part-two sounds are fetched when the `interlude` music, the char biome or train 2 comes up, and Foreman's are dropped then. A build puts them in `sfx-char.bin` and `voice-char.bin`. The name lists are in `defs.js` (`LATE`, `CHAR`) and again in `pack-audio.mjs`; a test compares them.

**Measured.** `check.py`: 673 files, no remarks. Music states, all layers in: -16.8 to -20.6 LUFS (part one: -17.1 to -22.3). The real modules captured in Chrome (stoker, thumper and mender on the slag car; the Auditor's hook, pour, curtain and charge; 73 s): no page errors, at most 32 voices, peak -1.7 dBFS, no clipping, calm -23 LUFS, fights -13 to -20. Her horn, measured before it went down 2 dB, reached -10. Intelligibility (STOI): Auditor over the speakers 0.87, through the crane 0.75, `auditor_die` 0.66.

**Known gaps.** Nobody has listened to any of it. Start with `auditor_boss_1`, `aud_clock` under a fight, `stoker_flame_loop`, `press_slam` heard again and again, `ash_wind_loop`. The part-two effects take 67 MB decoded, about what Foreman's do.

## Night Shift
Added: 9 effects (12 files, 0.32 MB) in `sfx_run.py`, voiced in `voicing.py`; 12 lines (0.38 MB) with direction in `voice.py`. Nothing older was rendered again (checked with checksums).

**Loading.** All of it is in the first group (`sfx.bin`, `voice.bin`), because the mode starts from the title on either train. In run mode the part-two sounds load at once and stay (any car may have stokers or menders); the gun deck's still come and go with the car.

| event | sound |
|---|---|
| `shift:start` | `shift_start` (time clock, two klaxon blasts); kind `inspection`: `shift_inspection` instead |
| `shift:clear` | `shift_clear` (pressure off, E F# B from the theme) |
| `run:over` | `run_over`, or `run_record` instead when `record`; 0.6 s late, clear of `player_death` |
| `perk:offer`, `perk:add` | `perk_offer`, `perk_pick` |
| `mission.run.multiplier`, polled during a shift | `multiplier_up` at each whole step, `multiplier_break` at the first step down |

All play flat on the ui bus, so slow motion and the frozen world do not touch them. The screen plays `perk_offer` and `perk_pick` too; their gap is 1.5 s because `perk:add` follows the click by more than half a second. There is no `score_tick`: every kill already has `killconfirm`.

**State `choosing`.** The world freezes and falls silent like in a pause. The music keeps running behind a low-pass at 1.1 kHz (pause: 620 Hz), and Lark talks on, where a pause would hold the line.

**Music.** `next` in `score.js` only says what to decode ahead; any state may follow any other. `music.expect(states)` keeps more ready: from `run:start` and `shift:clear` until 12 s into the shift that is `RUN_NEXT` (combat on both trains, death).

**Measured.** `check.py`: 697 files, no remarks. Captured in Chrome with hand-fired events (36 s): peak -2.6 dBFS, no clipping. Intelligibility (STOI): Lark 0.79 to 0.90, PA 0.78.

**Integration**: `ropeway:cut` with `quiet` (the Paymaster's wreck set up for the ending) makes no sound. Run live in Chrome from the shaft to the credits without an error; no sound started twice for one event except `numberone_block` (leaves and lands, as meant).

**Known gaps.** Nobody has listened to it. Start with `shift_start`, heard every round, then `shift_inspection` and `run_record`. The capture did not use the real run script.

## Armoury
Added: 33 effects (110 files) in `sfx_armoury.py`, 10 more takes of older impacts, 9 lines with direction in `voice.py`: 1.2 MB, total 37.94 of 38 MB. **The budget is full**: anything more needs a higher limit or a cut. No older file was rendered again (checksums; only `voice/durations.json` grew).

**Who plays what.** `src/weapons` plays every `riveter_*`, `ladle_{start,loop,stop,tank_*}`, `notice_*`, `splicer_*` itself; `reactions.js` plays nothing for those guns on `weapon:fire`, `weapon:reload` or from the reload clock (only the shared last-round click, swap and aim sounds). The hit of each handling sound lies in its first 30 ms: play it on the frame, no lead. `src/fx` plays `casing_deck`, `casing_grate`, `part_off`, `near_miss`; the old timed `casing` is no longer triggered (the file stays).

| event | sound |
|---|---|
| `impact` on `brick`, `slag` | `imp_brick`, `imp_slag`; steps on brick are `step_salt`, lower and softer |
| `impact` from the splicer or a gob of slag | nothing; `projectile:hit` of a gob gives `imp_slag`, at most one per 0.22 s. Rivets: impact at half volume under `riveter_stick` |
| `explosion` right after `riveter_detonate` | no `exp_small`, no debris: six in a third of a second would be mush |
| pools of slag (`weapons.arsenal.special.pools`) | `fire_loop`, sharing the five places of the stokers' fires |
| `store:buy`, `store:deny`, `mastery:level` | `store_buy`, `store_deny`, `mastery_level` |
| `scrip` with an amount above 0 | `scrip_pay`; in run mode 2.2 s late, clear of `run_over`; stopped by `run:start` |
| `requisition:offer` | `requisition`, 0.45 s late, after the plates of `perk_offer` |

`store_open` has no event: the screen plays it. The screen may also play the others; their gaps (0.35 to 2.5 s) merge the two calls. Lines are spoken by the mission and the armoury.

**Loading.** Store, mastery, feel and the lines are in the first group. The guns are a group of their own (`STORE` in `defs.js`, `sfx-store.bin`, 0.53 MB), fetched as soon as the player owns, buys, is offered or carries one; somebody without one never downloads it. `ladle_move_loop` and `ladle_pour` stay with part two.

**More takes.** `python build.py --more` appends the takes in `MORE` behind the shipped ones and refuses to run twice. Salt was the most uniform impact (spectral distance between takes 4.4 dB, now 7.5; +4), armour 6.4 to 9.2 (+3), robot 7.2 to 8.4 (+3). Metal and grating were varied enough.

**Levels** (`defs.js`, dB): longbow -7, `notice_fire` -8, anvil -9.5, `riveter_fire` -11.5, kestrel -13.5, `riveter_detonate` -14; loops `ladle_loop` -17, `splicer_loop` -18.5; casings -34 (the old one -30). Fanned at 370 rpm the revolver still falls 16 dB between shots; six rivets 55 ms apart fall 19 dB.

**Known gaps.** Nobody has listened to it. Start with `ladle_loop` and `splicer_loop` held for ten seconds, `notice_fire` fanned, `riveter_detonate` in a string, `near_miss`. Not captured in Chrome. Intelligibility of the new lines alone, without the mix (STOI): Lark 0.84 to 0.88, PA 0.77.

## The Terminus
Added: 51 effects (`sfx_yard.py`, `sfx_dispatch.py`), 19 stems (`music_yard.py`, 8.5 MB), 33 lines (1.2 MB). 13.5 MB in all; the budget in the test is now 52 MB. No older file was rendered again (checksums). The new toolchain renders old effects and lines byte for byte. Installed into the voice venv: `setuptools<81` (`pyworld` needs it, for every AUDITOR and DISPATCH line) and `pystoi` (only for measuring).

**What sounds when** (`src/audio/yard.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| `convoy.still` | engine, tracks and wind go to zero within a second, `yard_amb_loop` comes up (quieter and duller in the shed, half as loud while Dispatch fights); every 11 to 27 s wagons knock somewhere beyond the wall |
| `wagon:warn` | `signal_clunk` and `wagon_bell` at the place where the road comes through the wall. Each road has its own pitch (table `PITCH`); rings again if the warning is longer than 1.9 s |
| `wagon:roll` / going by within 7.5 m | `wagon_roll_loop` on `wagon.node`, speed sets level and pitch / `wagon_pass`, started 0.42 s ahead so that its peak lands on the moment |
| `wagon:hit, crash, gone, halt` | `wagon_hit`; `wagon_crash`, with `tanker_blast` when `wagon.kind` is `tank`; `signal_clunk`; brakes and doors |
| `explosion` with `source` `wagon` or `dispatch` | the usual blast at 0.6 / 0.75, because a sound of its own comes on top |
| `points:throw` | `points_throw` (blades home at 0.33 s), softer by `script` |
| `live:phase` | warn: `live_hum_loop` rising; on: `live_on`, full hum, `live_zap` now and then; off: silence |
| `player:damage` type `shock` | `shock_hurt`, one per 0.4 s, never `hurt`; weapon `wagon`: `hurt` and `wagon_hit` |
| `player:tether` | `coupler_hook`, winch at `by`; off with reason dash, drum, sight, cut: `coupler_chain_break` |
| `enemy:*` for `pointsman`, `coupler` | steps, alert, telegraphs, fire, hurt, death |
| `dispatch:attack` by name | wagons and unknown names: `dispatch_lamps`; container, load: `dispatch_container_drop` at `end`; wire: `dispatch_wire_drop`, `dispatch_wire_loop`; arcs: `live_on`, `dispatch_arc`; grab: `dispatch_grab`; beam: `dispatch_beam_charge`, `dispatch_beam_loop`; overheat: `dispatch_overheat`; rage: `dispatch_horn` |
| `dispatch:part` | relay, feeder, shutter: their own; crane, cabin: `dispatch_container_drop` pitched down; core: a feeder and the horn |
| `dispatch:start, phase, hurt, stagger, vent, wire, dying` | `dispatch_horn`; `dispatch_hurt`; `signal_clunk`; `dispatch_wire_drop`; `dispatch_die` |
| the cabin moves in phase 3 | `dispatch_descend`, once, stretched to the way it still has to go |
| `matins:depart, derail`; state `departing` | `matins_horn`, `matins_derail`; `matins_loop` on its node |
| steps, landings, slides, hits on `gravel`, `concrete` | their own. `concrete` was mapped to salt before; no train uses it |

`dispatch_die` is cut to `src/dispatch/finale.js` (climbs until 4.0 s, pinions strip, runs down from 4.7 s); the bang, shutters and blasts are not in it. Tell audio if those times change. Played only by their owners: `points_deny`, `gate_move`, `master_lever`, `dispatch_crane_loop`. `door_move` asked for on train 3 becomes `gate_move`.

**The silence.** `music.rest(true)` at `convoy:train` 3: while it rests, `yard_explore` has no layers. The first `wagon:warn` ends it and the score fades in under the bell; so do leaving the first metres of the throat, starting anywhere else, or 50 s without a bell. Fight music is never held back.

**Music.** 96 BPM, in G: the relative major of the first train's E minor, because the company thinks everything is fine. The timetable is a station gong, four even strokes, D B G A; it stays in G major while the fights under it are in G minor. `yard_clock` ticks real seconds, five to two bars. The gong comes apart by phases: a wrong last stroke in `yard_bells`, flat thirds in `disp2_top`, and in `disp3_top` three roads at once, the same notes in quarters, dotted quarters and halves. `terminus` walks towards the E major of `victory`. `python music_yard.py [stem] [--jobs 2]`.

**Dispatch's voice.** `bm_fable` and `bm_daniel`, 3.6 semitones up, melody flattened, one take per sentence with even gaps, cut syllable ends, over several horns that do not agree on the time. From `dispatch_boss_1` on: close, gong bars on B and G ringing with it, relays in the gaps. `dispatch_die` runs down.

**Loading.** `YARD` in `defs.js` and in `tools/pack-audio.mjs` (changed there: that pattern, `YARD_VOICE`, and the packs `sfx-yard.bin`, `voice-yard.bin`; a test compares them). Nothing outside `src/audio` needs to know. Fetched at the `dawn` music, the yard biome or train 3, together with the second train's robots; Foreman's and the Auditor's sounds are dropped then. The yard's effects take 65 MB decoded, its music up to 93.

**For others.** Night Shift: nothing is decoded ahead for the yard. If `sorting` and `depot` join the bag, add `yard_combat` to `RUN_NEXT` in `score.js` and `run ||` to the `toYard` condition in `index.js`, or the first bell of a shift may come late.

**Measured.** `check.py`: 1011 files, no remarks. Tests: `npx vitest run tests/audio`, 26 pass (new: names, groups and packs, every event with thin payloads, the silence). Captured in Chrome with the real yard, robots and Dispatch, without the mission's own lines and music (88 s): no page errors, at most 24 voices, peak -1.8 dBFS, no clipping. The silence sits at -30 to -37 LUFS, the first bell 14 dB above it, the yard fight at -16, Dispatch at -17.8, -16.6 and -13.9 by phase. `dispatch_descend` and `dispatch_die` were timed against the real module. Music states with all layers: -16.9 to -18.2 LUFS in fights, `yard_explore` -23 to -26. Intelligibility (STOI): Dispatch over the horns 0.72 to 0.76 (PA 0.76), as the tower 0.68 to 0.73; Lark's calm lines 0.86 to 0.88.

**Known gaps.** Nobody has listened to any of it. Start with `wagon_bell`, heard more than anything else in the chapter; `yard_amb_loop` alone for a minute; `dispatch_p1` and `dispatch_die` (the least clear lines); `yard_hi` over a long fight; `dispatch_lamps`, once per order of wagons. The mission's cutscenes were not captured with sound.

## Part four: Basin Nine
Added: 60 effects (`sfx_town.py`, `sfx_paymaster.py`; 163 files, 4.2 MB), 19 stems (`music_town.py`, 8.1 MB), 34 lines (1.6 MB), 2 reverbs (`ir.py street house`). 13.95 MB; total 65.4, budget in the test now 66. No older file was rendered again (checksums).

**What sounds when** (`src/audio/town.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| train 4 | `town_amb_loop`, half as loud indoors and during the boss; now and then a `shutter_rattle` somewhere near. Reverb: `street` between walls (less on roofs and in the square), `house` in rooms, `steel` in the boiler house |
| `ropeway.lines`, `buckets` (polled) | `ropeway_loop` at the 3 nearest supports within 45 m while the line is `running` and has buckets; `bucket_pass` as a bucket crosses a support (`s` passes it) |
| `bucket:release` / `land` / `crash` / `tippler` | `plate_ping` (only `by` player), `bucket_tip`, `salt_fall` from 0.28 s until it lands / `salt_land`, `bailiff_stagger` if one is in `targets` / `bucket_crash` / a small tip and fall. Cut buckets that land beyond the walls crash on `gone` |
| `ropeway:hold`, `ropeway:cut`; the player stands on `bucket_*` | `ropeway_hold`; `cable_snap`; `bucket_creak_loop` |
| `panel:breach`; `vent:burst` | `panel_breach`, `bailiff_stagger` if one did it; a knock and a hiss, then `steam_column` |
| `boilers.pressure` | `boiler_loop` louder and faster; `boiler_strain_loop` from 0.35; `safety_valve` now and then above 0.55, a string of them on `boilers:vent` |
| `whistle:pull` / `whistle:blow` | `whistle_cord` / `works_whistle` (15.7 s; let go at 10.2). `whistle.pulled` is only polled for a stand-in without events |
| `player:damage` weapon `brine`, `steam` / `salt` | `scald_hurt`, one per 0.45 s, never `hurt` / `hurt` and a dull thump |
| `lineman`, `bailiff` | trolley loop by speed while `hanging`; then `lineman_fall`, or a servo if `why` is `end`; telegraph `breach`: two `panel_thud`; fire `melee` or `ram`: `bailiff_ram` |
| `paymaster:attack` by name | beam; payout, fan (`paymaster_dry` comes with the attack `dry`); strafe, gun (one `paymaster_coin_guns` per `coin_slug` projectile between start and end); stamp; charge; pillar; swat; climb; throw (end: crash and salt at `pos`); fall; door; notice, call: horn; anything else: `paymaster_servo` |
| `paymaster:part` | `seal*`, `knee*`, `door*`, `rivet*`, `core`/`drum`; others count as a seal |
| `paymaster:phase` | horn; `paymaster_climb` 1.2 s into phase 2, `paymaster_fall` 0.8 s and `paymaster_door_off` 3.2 s into phase 3, all three only for a stand-in: the real one has `ownSounds` and plays them and its steps itself |
| `paymaster:open` with a knee | a clunk, high when it opens, low when it shuts |
| `paymaster:dying` / 9.6 s later or `dead` | `paymaster_die` (lamps from 1.4, legs 5.0, 5.7, 6.3, 6.8, belly 8.3, bolts 9.3) / `coin_spill_loop` for 9 s |

`paymaster_charge` winds up for 0.9 s and is stretched to the telegraph. `voice('office_notice')` rings `curfew_chime` first if nobody has in the last 6 s, and returns 1.7 s more. `door_move` becomes `gate_move` here too.

**How it differs.** The trains are steel under wind, the yard gravel under a sky; here plaster, timber and salt take the ring out of everything and every sound has two walls to come back from. The Paymaster is hollow iron and steam with money in it.
**Music.** 96 BPM, in C without a third, because the announcement chime (G, D) is neither sad nor glad over it. Harmonium, zither, plucked bass, frame drums, shutters and doors, on the ropeway's 3 + 3 + 2. The Paymaster walks on four feet, one late, with the chime in the brass and a counter in tens. The whistle moves the G to G sharp: E major, the key of `victory`. `python music_town.py [stem] [--jobs 2]`.
**Head Office.** The PA's voice (`bf_emma`), no chime, wider and nearer; from `office_boss_1` in a steel room with coin running through a counter that steps back under the words. `office_die` runs down; in `office_closed` a few last coins drop.

**Loading.** `TOWN` in `defs.js` and `tools/pack-audio.mjs` (`sfx-town.bin`, `voice-town.bin`), fetched at train 4, the town biome or the `curfew` music. Night Shift: if `rows` and `works` join the bag, add `town_combat` to `RUN_NEXT`.

**Measured.** `check.py`: 1229 files, no remarks. In Chrome with hand-fired events and stubs (104 s): no errors, 16 voices, peak -2.3 dBFS; calm street -29 LUFS (`town_reed` went up 2 dB after that), fights -19, a load of salt -18, the boss -18 to -20, the whistle -15. Intelligibility (STOI): Head Office on the horns 0.76 to 0.79 (PA 0.76, Dispatch 0.72), in the vault 0.72 to 0.79, Lark 0.80 to 0.90.

**Known gaps.** Nobody has listened to it. Start with `works_whistle` over `whistle`, `salt_land`, `office_p1`, `ropeway_loop` for a minute. A headless test runs it against the real ropeway, boilers, whistle, lineman and Paymaster (each sound once); the mission's cutscenes were not captured with sound.
**Requests.** Enemies: a lineman can have NaN in `root.position` for its first tick (`pose0` in `drudge.js`, `arms.l.S`); audio now ignores a joint without a position, others may not.

## Part five: Head Office
Added: 59 effects (`sfx_office.py`, `sfx_chairman.py`; 163 files, 3.9 MB), 20 stems (`music_office.py`, 9.0 MB), 40 lines (2.3 MB), 2 reverbs (`ir.py hall board`). 15.3 MB; total 80.7, budget in the test now 81. No older file was rendered again (checksums).

**What sounds when** (`src/audio/office.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| train 5 | reverb `hall` (2.5 s, bright) in three halls, `board` (0.6 s, dull) in the boardroom, by where the camera is; `office_amb_loop`; `clock_tick_loop` at `clock_<hall>`; now and then `tube_whoosh` and `tube_thunk` under the ceiling; `revolving_door` once, at the first step into the lobby |
| `hoists.list` (polled, the hall one is in) | `hoist_motor_loop` at `motor_<id>`, `hoist_car_loop` on a moving car (louder when ridden), `hoist_wind_loop` while `winding`, `paternoster_loop` at the listener's height |
| `lift:stop`, `leave`, `release`, `land`, `wind` | `hoist_stop` and `hoist_gate`; `hoist_gate`; `brake_ping` (only `by` player), `brake_release`, `lift_fall` until it lands; `lift_crash`; a soft `brake_release` |
| `weight:launch`, `top`, `land`; `hoist:hold`, `kill` | `weight_launch` on the weight, `weight_top`, a small `lift_crash`; `hoist_hold`; `cable_snap` and `lift_fall` |
| `stack:warn`, `stack:shut`; phases `close`, `part` | `stack_bell`, `stack_shut`; `stack_roll` |
| `enemy:ride`, `enemy:ledger` | `usher_bell`; `registrar_plant`, `registrar_ledger_break`, a clatter for `take` |
| `bay:move`, `drawer:fire` | servo, `chairman_bay`; a low `stack_bell`, `chairman_drawer`, `tube_thunk`. The attacks `bays`, `drawers`, `aisles` add nothing |
| `chairman:attack` by name | canisters, carpet; press; pen (stretched to `time`); reach; beam; out_of_order; rage: horn; anything else: `chairman_servo` |
| `chairman:lock`, `open`, `part` | `chairman_lock`; `tube_thunk`, high when it opens; `chairman_governor_break`, `_housing_break`, `_hands_dead` when both joints of a hand are gone |
| `chairman:dying` | `chairman_die`, cut to `src/chairman/finale.js` (lamps from 1.4, clockwork 2.65, leans back 6.6, settles 8.3): tell audio if those change |
| `clocks_stop`, whoever plays it | after it no clock ticks and the bed is gone, until a reset |
| `blinds:set`, `gavel:blow` | `blinds_move` stretched to `seconds`, `gavel` |

What a module plays itself merges within the gap or is only filled in if missing. `door_move` and `gate_move` become `hall_door` here, `door_slam` becomes `weight_top` (oak, not steel). `voice('office_meeting')` rings `curfew_chime` first, like `office_notice`. Steps on `paper` are `step_wood`.

**Music.** 96 BPM, everything on B, the dominant of `victory`'s E: a meeting that is never adjourned never resolves. One tune, "the minute" (B F# G F#), rendered once per stem and laid in again as the same recording; in `chair3_top` it sticks. Clocks on the beat, a typist in lines of seven beats, an adding machine, stamps, ledgers for a backbeat, message tubes as an organ, an upright piano, the division bell on F sharp. `adjourned` is the cadence. `python music_office.py [stem] [--jobs 2]`.

**Voices.** `voice.py`: `VAULT` ends at `office_closed`. `office_meeting` is on the town's horns, `office_hq_lobby`, `records`, `counting` on the hall's own speakers (`tower_pa`), from `office_hq_board` on she sits in the room (`at_table`) and types a few words after each of the minutes. `CHAIR` (`chairman`) is made sentence by sentence, each seeded by its own words, so a repeated sentence is the same recording: correlation 0.99 for the repeat in `chair_governor_2`, 1.00 with `chair_governor_1`, 0.99 for all three "There being none". `chair_die` runs down.

**Loading.** `OFFICE` in `defs.js` and `tools/pack-audio.mjs` (`sfx-office.bin` 3.9 MB, `voice-office.bin` 2.3 MB; `OFFICE_VOICE` is asked before `TOWN_VOICE`). Fetched at the `meeting` music, the office biome or train 5; the town's sounds go only when train 5 is on stage. 68 MB decoded. Night Shift: `office_combat` is in `RUN_NEXT`, since `records` and `counting` are in the bag.

**Measured.** `check.py`: 1454 files, no remarks. Music with all layers: explore -21 LUFS, fights -17, the Chairman -17.6 to -18.0 (part four: -21.7, -17, -17.6 to -18.0). Intelligibility of the lines alone (STOI): the hall speakers 0.87 to 0.88, the secretary in the room 0.96, `office_meeting` 0.79, the Chairman against his own dry voice 0.93 and up. Headless tests run it against the real hoists, stacks, doors and Chairman, each sound once.

**Known gaps.** Nobody has listened to it, and it was not captured in Chrome this time. Start with `lift_crash`, `hoist_motor_loop` for a minute, `office_type` under a fight, `stack_bell`, the first words of `chair_boss_1`. His short sentences ("Falls.", "New.", "Item.") are single words to the voice model, which is where it is weakest. `chair_boss_1` and `chair_boss_3` last 14 s.

## Part six: Number One Pit
Added: 64 effects (`sfx_pit.py`, `sfx_numberone.py`), 20 stems (`music_pit.py`), 44 lines (37 spoken, 7 bell signals), 2 reverbs (`ir.py road cavern`). 15.6 MB; total 96.3, budget in the test now 97. No older file was rendered again (checksums; only `voice/durations.json` grew).

**What sounds when** (`src/audio/pit.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| train 6 | `pit_amb_loop`, coloured per district; reverb `road` or `cavern` by the height of the roof over the camera; every 5 to 17 s a `roof_tick`, sometimes a far `roof_creak`; `shaft_wind_loop` at the shaft |
| `prop:ping`; `roof:warn`; `roof:fall` | `prop_ping`; `prop_kick` at each prop and `roof_warn` under the roof (cut off by the fall), `roof_creak` too if there is more than a second; `roof_fall` |
| `fall:clear`; `roof:set`; `subside` | `fall_slump`; `numberone_lock` (or a soft `prop_kick`); `subside`, by strength and seconds, then ticks |
| `belts.list` (polled), `belt:set`, `belt:state` | `belt_loop` at the nearest place on each belt, `breaker_loop` at its mouth; `belt_switch`; `belt_start`, `belt_stop`. On a belt `belt_ride_loop`; `flaps` when the player or a robot comes through an air door |
| `cage:move`, `cage:stop` | `cage_gate`, `cage_loop` by speed; `cage_stop`, `cage_gate` |
| `lights:set`; `player:lamp` | `main_on`, `main_off` at the box; `lamp_click` |
| `shotfirer`, `hewer` | telegraph `charge`, throw, step, death; `enemy:blast` `blow`, `dud` and a stick's explosion: `stick_burst` instead of `exp_small`. Tracks by speed, head, `enemy:cut`: `hewer_cut_loop` and `fall_cut_loop`. Beeps, swing and the lamp are played by `src/enemies` |
| `numberone:attack` by name | block (lands with the sound it left with, lower); strike (blow 0.1 s after `start`); sweep; rob; row, fan; choke; anything else: `numberone_servo` |
| `numberone:part`, `lock`, `open`, `hurt`, `phase` 3 | pump, housing, all four joints: `numberone_booms_dead`; collar; a clunk; `numberone_cowl_off`, then `numberone_drum_loop` while it is not staggered |
| `numberone:dying` | `numberone_die`, cut to `src/numberone/finale.js` (drum down by 4.7 s, chocks 3.0 to 4.6, lamps 5.6, 6.6, 8.7): tell audio if those change |
| `bell:pull` or `bell.pulled` | `bell_wire`, and `pit_bell` on the beat on which `one_bell` starts |

**Signals.** `numberone:bells`: if the mission speaks the `id` as a line, the line is heard, with `numberone_horn` under the first stroke of the three `pit_boss_*`. Everything else (`raise`, `lower`, `rage`, a line already said, Night Shift) is rung stroke by stroke with `pit_bell`. In `voice.py` the lines are struck from `bells`: 0.62 s between strokes, 1.3 s between groups, `count: false` uneven, `slow` 2.7 s with a weak last one.

**Music.** 96 BPM on A: the bell is an E all through the chapter and no bass agrees until `one_bell` (A to E, an amen). Men humming, picks, sledge, tubs, chain; the hymn stops a bar short. Phase one rings three, phase two two and two, phase three just rings. New in `score.js`: `top: true` starts a state at its first bar. `subsidence` and `one_bell` have it.

**Voices.** Head Office below ground is on an old loudspeaker (`tannoy`), a shade lower; `office_pit`, `office_pit_order` and `office_pit_last` in the room, as in the tower.

**Loading.** `PIT` in `defs.js`, fetched at the `subsidence` music, the pit biome or train 6; the tower's sounds go on train 6, its robots and the town's stay. `pit_combat` is in `RUN_NEXT`.

**Measured.** `check.py`: 1690 files, no remarks. Length and loudness of steps, impacts, loops, deaths, breaks and beds lie in or within 2 dB of the range of the older ones of their class; steps on rubble are 0.06 s longer. Music, all layers: explore -22.6 LUFS, fights -17.7 and -16.9, Number One -17.7 to -18.0, `one_bell` -20.0 (part five: -21.0, -17.2, -17.6 to -18.0, -20.5). Intelligibility (an own STOI script, since pystoi is not installed; 19 of the 37 spoken lines): Lark 0.82 to 0.86, the loudspeaker 0.80 to 0.82, the room 0.96; the same script gives part five's hall speakers 0.87.

**Requests.** Lead: `tools/pack-audio.mjs` does not know the pit yet, so a build puts its effects in `sfx.bin` and its lines in `voice.bin` and `voice-town.bin`: everything works, but the first download is larger. Copy `PIT` there, add `PIT_VOICE = /^(pit_|office_pit|lark_(pit_|numberone|win6_|bell|hurt_roof|hurt_breaker|respawn_6))/` asked before the others, and the packs `sfx-pit.bin` (after `sfx-office.bin`) and `voice-pit.bin` (last). `tests/audio.test.js` accepts both states.

**Known gaps.** Nobody has listened to it, and it was not captured in Chrome. Start with `pit_bell` and `pit_boss_1`, `roof_warn` into `roof_fall`, `pit_hymn`, `belt_loop` for a minute, `hewer_cut_loop`. `adjourned`, `whistle` and `terminus` tell a story from bar one as well, but start wherever the grid happens to be; `top: true` would mend that, and is left to the lead because it changes parts that are done.

## Part seven: the Underwriter
Added: 79 effects (`sfx_air.py`, `sfx_writer.py`), 21 stems (`music_air.py`), 52 lines and 15 of Lark's a second time without the radio, 1 reverb (`ir.py hull`). 18.6 MB; total 114.9, budget in the test now 116. No older file was rendered again (checksums; only `voice/durations.json` grew).

**What sounds when** (`src/audio/air.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| train 7 | outside `air_amb_loop` and `wires_loop`, louder and higher with `gusts.gauge()`, thinner at an edge; in the keel `keel_amb_loop` and reverb `hull`; now and then `hull_creak`. On the skiff `skiff_deck_loop` by her speed; from a landing her `skiff_loop`. Weather `lamplight`: `supper_amb_loop` instead of the town's bed |
| `skiff:dock, leave, go` | `skiff_dock` and `skiff_gate`; `skiff_gate` and `skiff_leave`; a soft `skiff_leave` |
| `player:overboard, caught, aboard` | `overboard`, `fall_air_loop` until caught (never `fall_wind`); `skiff_catch`; nothing |
| `cell:ping, warn, jet, slack, fill, full` | `panel_ping`; `gas_whistle` at the valve, stretched to the warning, and `panel_tear` by the player; `gas_jet_loop` or `riser_loop` along the lane, `cell_sag`, and at `on: false` it stops within 12 ms on `gas_jet_end`; `net_down` for a net; `cell_fill_loop`; `cell_full` |
| `gust:warn`, `blow` | `gust_warn` from the side it comes from, `streamer_flap_loop` at the nearest streamer; `gust_loop` |
| `ballast:warn, fall, hit, land` | `ballast_doors`; `ballast_drop`, `ballast_whistle` on the block; `ballast_hit`; `ballast_land_far` after the 1.17 s it takes to come up |
| `blister:*`, `settle:pull` | open, fire, shut, burst; `settle_valve`, then `settle_gas_loop` until `ship_settle` is played |
| `rigger`, `adjuster` | `enemy:line` clip, swing, cut; `enemy:block` lift, throw, break; steps, fire, death. Over the edge: `robot_overboard` once, and no death sound |
| `underwriter:attack` by name | block (as it lands); sweep and beam; stamp (with `ring` four of them); doors; fan (repeated over `time`); `vents` and `open` say so themselves; anything else: `writer_servo` |
| `underwriter:tip, lock, open, part, hurt, phase` | `writer_tip`, and the score leans to that side; `writer_lock`; `writer_open` for the seal, a drawn bolt for links and doors; `writer_link_break`, `writer_door_break`; `writer_seal_hit` or `writer_hurt`; the bell |
| `underwriter:dying` | `writer_die`, cut to `src/underwriter/finale.js` (swings 0.9, 2.3, 3.9, 5.5; lamps 0.8 to 7.8; last drop 8.5): tell audio if those change |

Played by `src/underwriter`: `writer_loop, _servo, _wax_hiss, _pan_slam, _pan_fall, _lantern_down, _horn, _level, _beam_loop`; audio only fills in what is missing. It also asks for `writer_block` as a block leaves the pan: through `audio.play` that becomes `ballast_drop`, so the same bang is not heard twice. Doors: `door_move` and `gate_move` become `ship_door` in the keel and `ship_gate` elsewhere.

**The two warnings.** The whistle is one hard climbing note (strongest octave 2 kHz, nothing below 500 Hz) at one point; the gust is noise and flapping (strongest at 125 Hz, 11 dB down at 2 kHz) from a whole side.

**Music.** F sharp minor, 96 BPM, and no bass plays the F sharp: every chord hangs. The boss has a waltz, one bar of it to one bar of the grid, whose eighth bar is missing until `settlement` (F sharp, B, E: the way to `victory`). New in `score.js`: a layer with `when: 'skiff'` or `'open'` is only heard on Lark's deck, or outside (`music.gate`); a state with `tip: true` leans left and right (`music.tip`, through a StereoPanner). The keel has the wires and little else. `python music_air.py [stem] [--jobs 2]`.

**Voices.** `WRITER`: `am_michael` and `am_echo`, half a tone down, melody a little flatter; `loudhailer` before `writer_boss_1`, `lantern` from there on, `writer_die` sentence by sentence with pauses of 1, 1.6 and 2.1 s. `LARK`: the files `<id>_deck` have no radio; `dialogue.js` takes one when she is on the same deck as the player and puts her at the marker `pilot`. Lines that have one are listed in `DECK` in `voice.py`; the others stay on the set wherever one stands. The mission need not know: both takes are one length. `OFFICE` is on a trunk line (`trunk`), not in the room, except `office_sign` (a pen) and `office_settled`.

**Loading.** `AIR` in `defs.js` and `tools/pack-audio.mjs` (`sfx-air.bin`, `voice-air.bin`), fetched at the `shadow` music, the air biome or train 7; the pit's, the tower's and the town's sounds go on train 7, their robots stay. `TOWN` now says `panel_(breach|thud)`, since `panel_ping` and `panel_tear` are the ship's. `air_combat` is in `RUN_NEXT`.

**Tests.** `tests/audio.test.js` (names, group, packs, lines, both takes of Lark). `tests/audio.runtime.test.js`: every event with the stand-ins; a skiff ride, a vented cell, a gust, a block and a fall with a catch, counted; the real cells, adjuster and Underwriter. The runtime file takes about 6 minutes on a busy machine, so two timeouts are longer.

**Measured.** Music, all layers: explore -21.7 LUFS, fights -16.7 and -15.9 on the skiff with the brass in, the Underwriter -17.7 to -17.8, `shadow` -22.5, `settlement` -20.5 (part six: -22.6, -17.7 and -16.9, -17.7 to -18.0). Intelligibility without the mix (own STOI script): the loudhailer 0.78 to 0.81, the lantern 0.91 to 0.92, the trunk line 0.88. The script gives 0.65 to 0.84 for Lark without the radio, which says little: her pitch is raised, and the measure takes that for damage. `check.py`: 1983 files, no remarks (nine slow swells are now excused from its rule about late starts).

**Differs from the contract.** The second takes of Lark are files, not a runtime effect: a radio cannot be taken off again. The size is 3 MB more than part six.

**Known gaps.** Nobody has listened to it and it was not captured in Chrome, so the mix of jet, wind and speech is judged by numbers only. Start with `gas_whistle` against `gust_warn`, `gas_jet_loop`, `ballast_land_far` over the wind, `writer_notice`, `writer_boss_1`, `lark_skiff_1` on the deck, `writer1_top` for a minute, `supper_amb_loop` (its murmurs are synthetic). The mission's cutscenes were not run with sound.

**Requests.** Mission: nothing to do for sound; if a line that is not in `DECK` is moved on to the skiff, tell audio. `convoyArt.supper.on` is there now; the weather still counts as well.

## Part eight: the Receiver
Added: 84 effects (`sfx_cut.py`, `sfx_receiver.py`), 21 stems (`music_cut.py`), 50 lines, 2 reverbs (`ir.py lock graving`). 18.0 MB; total 132.9, budget in the test now 135. No older file was rendered again (checksums; only `voice/durations.json` grew).

**What sounds when** (`src/audio/cut.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| train 8 | `cut_amb_loop` on the wharf and the flight, `dock_amb_loop` under the roof, `harbour_amb_loop` at the basin; reverb `lock` or `graving`; now and then a `barge_creak` or `gate_creak`. `weir_loop` at the nearest by-wash (`def.bywash`), `gate_leak_loop` at a valve with a full pound behind it. Capstan pulled: `tide_loop` |
| `convoyArt.breakfast.on`, or weather `firstlight` in the town | `breakfast_amb_loop` instead of the town's bed |
| `paddle:ping`; `gate:warn`; `gate:race` | `paddle_ping` (a B); `paddle_rattle` at the valve, stretched to the warning; `paddle_gush`, `race_loop` along the lane, `race_end` |
| `pound:move`, `pound:level` | `pound_fall_loop` or `pound_rise_loop` from the nearest edge of the water, `pound_level`; `gate_creak` at a leaf that this lets go or shuts |
| `barge:ground`, `barge:float`; `pumps.active` (polled) | `barge_ground`, `barge_float`; three `cut_pump_loop` at `pumpcase_1..3`, and three `pump_stop` |
| `player:water`, `player.wading`, `swimming`, `under` | `water_in` by speed, `water_out`; `wade_loop`, `swim_loop`, a `swim_stroke` about once a second and for a dash; `under_loop` and dull ears. Steps in more than 12 cm are `step_water`, landings in more than 25 cm `water_in`, never `land_*` |
| `player:washed`, `overboard`, `caught`, `aboard` | `washed` (once for both), nothing more, `boathook`, `water_out` |
| `legger`, `diver` | steps by `enemy.afloat`; `enemy:afloat {on: false}` after it has stood on water: `legger_strand`. `diver_bubbles_loop` at the float while `under`, louder and faster as it boils; `diver_surface`. `enemy:hook`: `diver_heave`, `diver_chain_loop`, `diver_chain_snap`; the coupler's chain keeps quiet |
| `enemy:washed`; death by `washed`, `drowned` | `robot_washed`, `robot_drown`: once, and no death sound |
| `receiver:attack` by name | lot (as it lands); sweep (heard coming); tag, ring (`receiver_tag_burn`); grab: `receiver_grab_open`, then the slam, or a sweep if it is swung (`time` over 0.5); flood; crew; rage; anything else: `receiver_servo` |
| `receiver:tag, lift, lock, open, part, hurt, tank, phase` | the printer; `receiver_lift`; `receiver_lock`; `receiver_governor` for an engine, `receiver_house_open` for the drum, water running off a cock; `receiver_cock_break`, `receiver_pump_break`; `receiver_drum_hit` or `receiver_hurt`; `receiver_tank`; the printer |
| `receiver:dying` | `receiver_die`, cut to `src/receiver/finale.js` (drum bare at 3.0, labels 2 to 7, lantern 8.2). `receiver_jib_down` lies down 5.95 s after it starts. Tell audio if those change |
| `capstan:pull` | `capstan_pawl`, `capstan_loop` for `seconds`, `sea_gate_open` at 0.9, `flight_run_loop` from 3.4 for 26 s |

Played by `src/receiver`: horn, servo, ticket (on entering and at the end), lift, slewing, tag as it leaves, flood, scupper, tank, doors, drum, suction, jib; audio only fills in what is missing. On train 8 `door_move` and `gate_move` become `cut_gate`, `door_slam` a pawl, `pump_loop` becomes `cut_pump_loop`.

**Music.** E minor, 96 BPM. The bass is a staircase, B A G F sharp, and never takes the step to the E. When nobody shoots there are low strings, a harmonium and four tolling notes. The Receiver has a patter on one B that gathers for seven bars; in the eighth there are two knocks of a hammer. The third is the first beat of `ebb`, where the staircase reaches the E and the guitar of `guitar` (part one) plays its sixteen bars with G, D, F and C raised: E major, the key of `victory`. `rec2_rise` has `when: 'basin'` and is heard as far as the basin is full. `receiver_1` starts on its first bar. `python music_cut.py [stem] [--jobs 2]`.

**Voices.** `RECEIVER`: `bm_daniel` and `am_liam`, a little down, melody at 0.42, sentence by sentence with even gaps; `harbour` (tannoy over water) before `receiver_boss_1`, `wheelhouse` (near, printer in the gaps) from there on. `receiver_die` ends on the printer alone. `OFFICE` is on the trunk line, `office_lot` and `office_last` in the room; in the last one she shuts the book. None of Lark's lines needs a second take: she is on the set all the way.

**Loading.** `CUT` in `defs.js` and `tools/pack-audio.mjs` (`sfx-cut.bin`, `voice-cut.bin`), fetched at the `midnight` music, the biomes `cut` and `harbour` or train 8; the ship's, the pit's, the tower's and the town's sounds go on train 8, their robots stay. `cut_combat` is in `RUN_NEXT`.

**Tests.** `npx vitest run tests/audio.test.js` (names, group, packs, lines) and `tests/audio.runtime.test.js` (three new: every event with the stand-ins; a paddle, a swim, a weir and the pumps, counted; the real locks and the real Receiver to its end).

**Measured, not heard.** Music, all layers: explore -22.9 LUFS, fights -17.7 and -17.0, the Receiver -18.4, -17.6 and -17.9, `midnight` -23.0, `ebb` -20.0 (part seven: -21.7, -16.7, -17.7 to -17.8, -22.5, -20.5). Intelligibility without the mix (pystoi): the tannoy 0.71 to 0.76, the wheelhouse 0.88 to 0.91, `receiver_die` 0.84, Lark 0.78 to 0.88, the trunk line 0.89, the room 0.96. His pitch sits at 120 Hz with a spread of about 5 semitones (the Underwriter: 9). `check.py`: 2289 files, no remarks (slow creaks and the jib are excused from its rule about late starts).

**Known gaps.** Nobody has listened to it and it was not captured in Chrome, so the mix of race, pounds and speech is judged by numbers only. Start with `race_loop` and `pound_fall_loop`, `swim_stroke` for half a minute, `receiver_notice` (the least clear voice), `receiver_boss_1` with its printer, `rec1_top`, `receiver_horn`, `ebb`, `breakfast_amb_loop` (its murmurs are synthetic). The mission's cutscenes were not run with sound.

**Requests.** Mission: nothing to call; `capstan_pawl` is free for more strokes of the capstan. Lead: section 20 says `pump_loop`, which is the small pump of the first train; the big ones are `cut_pump_loop`.

## Part nine: the Trustee
Added: 83 effects (`sfx_works.py`, `sfx_trustee.py`), 21 stems (`music_works.py`), 53 lines, 3 reverbs (`ir.py floe vat cork`). 19.1 MB; total 152.0, budget in the test now 153. No older file changed (checksums; only `voice/durations.json` grew).

**Two names.** `salt_fall` is a bucket of the town's and `imp_brick` is as old as the armoury: neither was made again. Two tonnes from a hopper are `hopper_load`, and whoever asks for `salt_fall` on train 9 gets that. There `door_move` and `gate_move` become `store_door`, `door_slam` a `block_hit`, and `step_brick` is only heard there.

**What sounds when** (`src/audio/works.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| train 9 | one bed a section: `mole_amb_loop`, `tank_amb_loop`, `store_amb_loop`, `pond_amb_loop`; reverb `floe`, `vat`, `cork` (and `vat` again past `door_plant`); now and then `ice_tick`, `icicle`, `ice_boom`. Valve shut, or weather `thaw` anywhere: `thaw_loop`. `convoyArt.frost.v` on train 4: the breakfast goes down and `mole_amb_loop` comes over it |
| `cold:ping`; `sheet:warn`; `sheet:set` ice, `sheet:state` | `cold_ping` (an A, stopped short); `cold_creak` at the nearest plate of that main, stretched to the warning; `freeze_run`, `freeze_set`. To water: `ice_tick`, then `hole_break` |
| `hopper:ping`; `hopper:warn`; `hopper:drop`; `hole:open` | `hopper_ping` (a G sharp, rings out); a clank if it was not the player, `hopper_door` 0.5 s before the load; `hopper_load`, `salt_hiss`; `hole_break`. `hole_skin` when a hole says `skin` (polled), `freeze_set` when a plate shuts it |
| `player.onIce` | sliding: `slide_ice_loop`, on a collider of kind `slip` `slip_loop`, and the slide of stone is silent; upright and coasting: `skid_loop` |
| `player:held`; damage of type `cold` | `held_in`, or `trustee_seal_hold` by a seal, which stops when it lets go; `held_break`; `imp_rime` with the grunt |
| `packer`, `sealer` | `packer_run_loop` by speed and `packer_kick` at every stroke (polled from `phase`, `drive`), `packer_scrape` off the ice; `sealer_pump_loop`; `enemy:spray`, `enemy:rime` |
| `enemy:held`, `skid`, `through`; deaths | `robot_frozen` (heavy: `held_in`), `robot_skid`, `water_in`. Whoever dies while held: `shatter`, and light ones make no other sound. `frozen`: `robot_frozen`; `drowned`: `robot_drown` |
| `plant.active` (polled); `stopvalve:turn` | `plant_loop`, `plant_stop`; `valve_wheel_loop`, `valve_shut`, three `ice_boom` |
| `trustee:attack` and the rest | charge, wall, glaze, floe, swing, seal, ring only where `src/trustee` has not played them. `trustee:snap`: `trustee_snap_warn` stretched to its `time`, `trustee_snap`. `trustee:open`: a hasp for a box, `trustee_coil_strip`, `trustee_recharge`. `trustee:seal` on the floor: a small `trustee_stamp`. `trustee:wall`: `freeze_set`, `shatter` |
| `trustee_horn`, whoever plays it | one `trustee_stamp` 4.6 s later, unless somebody else has let it fall or the real machine is still on its way in |
| `trustee:dying` | `trustee_die`, cut to `src/trustee/finale.js` (seals from 1.0, stroke 1.52, crack and `trustee_settle` 6.0, lamp 8.8); it plays the last three itself, audio fills in for a stand-in. Tell audio if those times change |

Water on this train is `cut.js`: wading, swimming and splashes work as on the Cut. Played by nobody yet: `block_slide_loop`, `block_hit` (but for doors). `frost_creep` is the mission's.

**Music.** One chord, B E F sharp A, held from breakfast to noon over a B that never moves; the E leans towards the D sharp and is put back, further each time. Bowed plates, celesta, glass, wood. The press falls on the first beat of every bar of all three phases. `tru2_ring` has `when: 'snap'` and rises as the next cold snap comes. In `thaw` the E gets there, four bars later the bass goes home to E, and the tune of the first car runs in quavers. `python music_works.py [stem] [--jobs 2]`.

**Voices.** `TRUSTEE`: `bm_lewis`, `am_santa`, `bm_george`, down 1.2 semitones, melody at 0.62; `works_horn` (tannoy, the sea answers in chirps) before `trustee_boss_1`, `presshead` (near, the screw turns in the gaps) from there on. `OFFICE` is on the trunk line; in `office_thaw` she is in the room and one hears her chair. Directions: `KEPT`, `LARK`, `OFF` in `voice.py`.

**A trap, closed.** Rendering `lark_store` deleted `lark_store_1.mp3`, a line of the armoury, because the takes of a sound are numbered like that. It is back, byte for byte, and `voice.py` now leaves such neighbours alone.

**Loading.** `WORKS` in `defs.js`, `MOLE` in `tools/pack-audio.mjs` (`sfx-mole.bin`, `voice-mole.bin`), fetched at the `frost` music, the biomes `mole` and `pond` or train 9; then the canal goes and its water, legger and diver stay. `mole_combat` is in `RUN_NEXT`.

**Tests.** `npx vitest run tests/audio.test.js tests/audio.runtime.test.js` (three new: every event with the stand-ins; a sheet, a hopper and a slide, counted; the real ice and the real Trustee to its end).

**Measured, not heard.** Music, all layers: explore -22.9 LUFS, fights -18.2 and -17.4, the Trustee -17.8, -17.1 (with the ring; less without) and -17.9, `frost` -23.0, `thaw` -20.0 (part eight, same tool: -22.9, -17.8, -18.4, -18.0, `ebb` -20.0). Intelligibility without the mix (STOI, own implementation, as pystoi is not in the toolchain): the tannoy 0.71 to 0.73, close by 0.87 to 0.91, the trunk line 0.87 to 0.91, the room 0.96, Lark 0.82 to 0.88 where her pitch is not pushed; her urgent lines cannot be compared that way. His pitch is at 120 Hz, spread about 11 semitones. `check.py`: 2599 files, no remarks (three sounds that swell by design are excused from its rule about late starts).

**Known gaps.** Nobody has listened to it and it was not captured in Chrome. Start with `trustee_notice` (the least clear voice, 18 s), `packer_run_loop` coming round, `slide_ice_loop` for ten seconds, `freeze_run`, `hopper_door` into `hopper_load`, `trustee_run_loop`, `trustee_snap_warn`, `mole_hold`, `thaw`. The mission's cutscenes were not run with sound.

**Requests.** Convoy, mission: if a block of ice is ever moved, play `block_slide_loop` and `block_hit`. Lead: section 21 lists `salt_fall` and `imp_brick`, see above.

**After integration.** `frost_creep` is played by the mission at the pot. `block_slide_loop` stays unused: no block of ice moves, and one that did would have to be solid. Section 21 names `hopper_load` now. Nobody has listened to it yet.

## Part ten: the Charge
Added: 91 effects (`sfx_station.py`, `sfx_charge.py`; 273 files, 9.0 MB), 21 stems (`music_station.py`, 9.1 MB), 57 lines (4.0 MB), 1 reverb (`ir.py cells`). 22.0 MB; total 174.0, budget in the test now 175. No older file changed (checksums; only `voice/durations.json` grew). `unspoken` is gone from `tests/audio.test.js`.

**Lines rendered**: the 57 from `lark_demand_1` to `lark_respawn_10`, once, and no others. If one of them is reworded: `voice.py <id>`, always with the id.

**What sounds when** (`src/audio/station.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| train 10 | a bed a section: `pans_amb_loop`, `cell_amb_loop`, `yard_hum_loop`, `beds_amb_loop`; now and then `pan_dry`, or a spit overhead. `station.active`: `station_loop`, louder with `station.charge`. Reverb `cells` in the cell house and the bus tunnel. `convoyArt.crust.v` on train 4: `yard_hum_loop`, dull |
| `breaker:ping`; `bar:warn`; `bar:live` | `breaker_ping` (a D); `breaker_buzz` at the nearest board, started as far in as leaves `time`, so its end is the strike; `breaker_throw` for the bar whose breaker it was, `bar_live` at the nearest point of every bar until it is off |
| `pan:live`; `pan:state` | `pan_live`, `pan_boil` 0.45 s later; dry: `pan_dry`; wet by its own drain: a soft `pan_flood` |
| `pipe:ping`; a pipe that says `warn` (polled); `pipe:run` | `pipe_ping` (a B); `pipe_wheel`; `pipe_gush`, `pan_flood` |
| `pillar:stand`, `fall`; `motor:run` | `pillar_grow`, `pillar_break`; `shutter_up`, `shutter_down`, `walkway_out` both ways, `motor_loop` between on and off |
| `player:shock`; damage of type `shock` on train 10 or from `charge_*`, `condenser`, `jumper` | `shock_hit`, never `shock_hurt`; `charge_fix`: `imp_crystal`. `player:held` by `fix`: `charge_fix_hold` until it lets go, then `pillar_break`, small |
| `enemy:shock`; death by `shock` | `robot_shock`; light ones make no other sound, the pillar follows |
| `enemy:lead` clamp, lay, part | `jumper_clamp` and `jumper_reel_loop`; `jumper_lead_loop`; `jumper_snap` |
| `enemy:drink`, `earthed`, `bolt`; `enemy.charged` (polled) | `condenser_drink`, `condenser_earthed`, `condenser_bolt_charge`, `condenser_bolt`; `condenser_jars_loop`. Fire of a condenser is `condenser_rod` |
| `charge:attack` and the rest | bolt, ring, fix, wall, sweep, strike only where `src/charge` has not played them; the second and later circles of a strike get their own `charge_strike_warn`. `charge:surge`: `charge_surge_warn` (ends on the blow), `charge_surge`, and the breakers in it stay quiet. `charge:sweep`: each breaker is a `charge_sweep`. `charge:open`: a high `breaker_ping` for a string, `charge_tier_crack`, `charge_recharge` and `charge_fuse_loop` |
| `charge:dying` | `charge_die`, cut to `TIMES` in `src/charge/finale.js` (needle 2.2, rows 2.6 to 7.4, lamps 8.6). `charge_dark` is played there, each a tone under the last. Tell audio if those times change |
| `interact:progress` with a label that says "earth"; `earthswitch:throw` | `earth_switch_loop`; `earth_switch_home` at 0.28 s (the blade in `gear.js`), `earth_stroke`, `station_stop`. After that nothing hums |
| `lightning` with `cloud: true` | `thunder_near` under 700 m, `thunder_far` beyond or for a `sheet`, from its bearing, late by its distance (5 s at most) |
| weather `downpour`, or `pans.raining` on train 10 | `rain_start` once, `rain_loop`, `rain_on_brine_loop`; on train 4 `gutter_loop`. Dull under the roof |

**Names.** All 91 names of section 22 have files and a level. Surfaces `pan`, `brine`, `board`, `crystal`, `slate` have `step_*` and `imp_*`; `rubber` steps, `porcelain` is hit (`imp_porcelain`, step as slate). On train 10 `door_move` and `gate_move` become `station_gate`, `door_slam` a `shutter_down`. `thunder` under a sky of part ten becomes one of the two. `charge_strike` is `lightning_strike` (see Requests). Rubber is a mat only on train 10; elsewhere it steps like salt, as before. Played only by their owners: `condenser_foot_break`, `condenser_jar_burst`, `charge_chain_arc`, `charge_drop`, `charge_meter` in cutscenes.

**Music.** Everything is tuned to fifty cycles (`mains_`), a G a third of a semitone sharp, in whole-number ratios, with the fifth a hair wide. The tune goes up the overtones and leaves out the octave. The needle is the pulse of the three phases, on G, A and B. `ch2_surge` has `when: 'surge'`. `earth` is at normal pitch: a bar of nothing, then the tune of the first car on a piano. `demand` has its shock 8 s in, to meet the stove in `cinematics10.js`. `python music_station.py [stem] [--jobs 2]`.

**Voices.** `CHARGE`: `af_bella` 0.6 and `am_michael` 0.4, down 0.6 semitones, melody at 0.8; `switchboard` (telephone bells, hum, a crackle on every s) before `charge_boss_1`, `jars` (near, the needle ticks in the gaps) from there on; in `charge_die` the hum stops behind it. It is in `voice.py`, where the other officers are; `voicing.py` holds only the tone of effects. `OFFICE` is in the room for `office_demand` (the telephone rings behind her), `office_demand_2` and `office_rain` (rain, and the chair), otherwise on the trunk line. Directions: `HOLD10`, `LARK`, `OFF`.

**Loading.** `STATION` in `defs.js` and `tools/pack-audio.mjs` (`sfx-station.bin`, `voice-station.bin`), fetched at the `demand` music, the biomes `pans` and `station` or train 10. The patterns `LATE`, `YARD`, `TOWN`, `PIT` and `AIR` now leave out the names of part ten that began like theirs. `pans_combat` is in `RUN_NEXT`.

**Tests.** `npx vitest run tests/audio.test.js tests/audio.runtime.test.js` (four new: names, groups and packs; every event with the stand-ins; a pan, a bar and a motor, counted; the real current and the real Charge to its end).

**Measured, not heard.** Music, all layers: explore -22.4 LUFS, fights -18.2 and -17.4, the Charge -17.8, -17.1 (with the surge; less without) and -17.9, `demand` -23.0, `earth` -21.5. Intelligibility without the mix (STOI, own implementation): the Charge on the bells 0.82 to 0.85, close by 0.90 to 0.92, `charge_die` 0.73, Lark 0.85 to 0.87, Office 0.88 to 0.96 (4 of 9, 3 of 36 of Lark's, 9 of 12 of the Charge's were measured). `check.py`: 2951 files, 174.0 MB, no remarks (`pan_boil` and `condenser_drink`, which swell by design, are excused from its rule about late starts).

**Known gaps.** Nobody has listened to any of it, and it was not captured in Chrome. Start with `charge_notice`, `breaker_buzz` into `breaker_throw` at the player's 0.35 s (it starts in the middle of the file), `pan_live` with `pan_boil`, `cell_amb_loop` and `station_loop` together for a minute, `charge_surge` with five bars in it, `pans_reeds` and `ch1_top` (pure ratios, meant to be a little off), `earth`. The mission's cutscenes were not run with sound.

**Requests.**
- Charge: `src/charge/attacks.js` line 54 plays `charge_strike`, which is no name in section 22. Audio answers it with `lightning_strike`; please write that.
- Lead: `tools/pack-audio.mjs` was changed for the two packs, as in part nine.

## Part eleven: the Crown
Added: 72 effects (`sfx_minster.py`, `sfx_crown.py`), 21 stems (`music_minster.py`), 57 lines, 2 reverbs (`ir.py nave crypt`). 20.4 MB in 299 files; total 194.4, budget in the test now 196. No older file changed (checksums; only `voice/durations.json` grew), and no older manifest entry either.

**Lines rendered**: the 57 from `lark_letter_1` to `lark_respawn_11`, and no others. **One id changed**: the script had `lark_hurt_seal` twice (part nine's and this one); part eleven's is `lark_hurt_great_seal`, for weapon `crown_seal`. If a line is reworded: `voice.py <id>`, always with the id.

**What sounds when** (`src/audio/minster.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| train 11 | a bed a section: `close_amb_loop`, `nave_amb_loop`, `chapter_amb_loop`, `crossing_amb_loop`; `crypt_amb_loop` instead while `player.inCrypt` (or the camera is under the floor). Reverb `nave` and `crypt`. `minster.active`: `gutters_loop`. `rain_loop` of part ten outside, far off inside. Now and then a soft `stone_slump` or `load_creak` |
| weather `steady` or `downpour` on train 4 | `rain_loop`, `gutter_loop` |
| `convoyArt.mirror`, biome `mirror`, weather `clear_evening` | `mirror_amb_loop` instead of the town's bed |
| `spout:ping`; `spout:warn`; `spout:run` | `spout_ping` (a C); `spout_open`, started so that its water lands when `time` is up; `spout_loop` while it runs, `spout_shut` |
| `stone:stage`; `stone:gone`; `stone:laid`; a stone with `wet: 'stream'` (polled) | `stone_slump`; `stone_gone`; `stone_lay`, unless a mason says it; `stone_fizz_loop` at the nearest one |
| `floor:crack`; `floor:gone` | `floor_crack`; `floor_gone`, never `stone_gone` |
| `awning:ping`; an awning that says `warn` (polled); `awning:out`; `awning:tear` | `awning_ping` (an F, short); `awning_out`, snapping tight as it is out; `awning_rain_loop`, then `awning_in`; `awning_tear` instead of `awning_in` |
| `load:warn`, `fall`, `land` | `load_creak`, `load_fall`, `bell_land` if the def says `bell`, else `load_land` |
| `player:wet` stream; `player:crypt` | `water_in` and dull ears; a splash. Weapons `spout`, `load`, `mason`, `crown_seal`, `_sweep`, `_tribute` add a blow to the grunt |
| `verger`, `mason` | `enemy:umbrella`, `coat`, `block` (the adjuster's `enemy:block` is still `air.js`), `verger_bell` for its fire, `mason_maul` for a `mason` fire that was no throw, `mason_block_land` for projectile kind `block` |
| `enemy:drenched`, `enemy:fell` | `robot_drenched`, `robot_fall_crypt`; light ones that die of `fall` make no other sound |
| `crown:*` | the Crown plays its own fanfare, writs, seal, tribute, sweep, steps, gilt, canopy, ribs, plates and loops; audio fills in what is missing, and stretches `crown_seal_warn` (1.9 s), `crown_sweep` (run-up 1.9 s) and `crown_tribute` (breath 1.0 s) to the `time` of the last `crown:attack` telegraph |
| `crown:dying` | `crown_die`, cut to `TIMES` in `src/crown/finale.js` (home 2.4, arches 3.0 to 6.6, ring 6.8 to 8.6, lamp 9). Tell audio if those change |
| `altar:pay` | `penny_dish`; about a second later `rain_stop` (14 s), the streams, the gutters and the rain go. After that nothing falls |

On train 11 `door_move` and `gate_move` become `minster_gate`, `door_slam` a dull `stone_lay`. Surfaces `saltstone`, `saltwet`, `granite`, `lead`, `oak`, `puddle` have a `step_*`; a shot puddle is `imp_water`, `gilt` is hit as `imp_gilt` and walked on as granite.

**Music.** One hymn tune in F minor, in a slow four. The organ has water in its pipes: late, gurgling, a little flat on every long note. The brass band is a trumpet short, and where the third trumpet had the tune there is a hole. For the Crown it is a coronation march: two trumpets in phase one (`cr1_trumpets`), none in two, no brass at all in three. `disclaim` holds the last F while the water runs out of it and it sinks to E; a bar and a half of nothing; then the first car's tune, sixteen bars in the major, handed from guitar to glass, gong, zither, telephone bell, men, fiddle, beam, bowed plate, piano and dry organ; then its second half with all of them and three trumpets. It is 80 s long and begins with that chord, so start it as the Crown is dead or the penny falls. `python music_minster.py [stem] [--jobs 2]`.

**Voices.** `CROWN`: `bf_alice` 0.6 and `bf_lily` 0.4, down 2.5 semitones, melody at 0.66, every sentence let down at the end; an octave under it the same take again, very quietly, so that it is a "we". `proclaimed` (two trumpets, open air, the town answers) for `crown_notice` and `crown_notice_2`; `enthroned` in the wet nave for `crown_nave` and `crown_chapter`, nearer and with hoops and chains round it from `crown_boss_1` on. In `crown_die` the lower voice is gone, the room fades out from under it, and there is one drop. `OFFICE`: at the table in the rain for the two letters (the seal; a penny put down), on the trunk line up the hill, and an egg in `office_mirror`.

**Loading.** `MINSTER` in `defs.js` and `tools/pack-audio.mjs` (`sfx-minster.bin`, `voice-minster.bin`), fetched at the `dissolved` music, the biomes `minster` and `mirror` or train 11. `STATION` now leaves out `rain_stop`; its rain and gutter stay loaded. `minster_combat` is in `RUN_NEXT`.

**Tests.** `npx vitest run tests/audio.test.js tests/audio.runtime.test.js` (four new: names, groups and packs; every event with the stand-ins; a wall, a floor, a bell and an awning, counted; the real rain and the real Crown to its end).

**Measured, not heard.** Music, all layers: explore -22.1 LUFS, fights -18.0 and -17.3, the Crown -17.4, -17.6 and -17.9, `dissolved` -21.5, `disclaim` -19.3. Intelligibility without the mix (STOI, own implementation): the proclamation 0.91, the nave 0.84, close by 0.87 to 0.89, `crown_die` 0.90, Office 0.87 to 0.95, Lark 0.86 to 0.87 (9 of 12 of the Crown's lines, 4 of 9, 3 of 36). `check.py` on the new files: no remarks (three sounds that swell by design are excused from its rule about late starts).

**Known gaps.** Nobody has listened to any of it, and it was not captured in Chrome. Start with `crown_notice` (is the second voice a "we" or a fault?), `min_organ` for two minutes, `spout_open` at the player's 0.4 s (it starts in the middle of the file), `floor_gone` with three bays in it, `nave_amb_loop` under `rain_loop`, `disclaim`. The mission's cutscenes were not run with sound.

**Requests.**
- Hazards: nothing open. Three sounds hang on things section 23 does not name and `src/convoy/rain` has: `floor:crack`, `wet: 'stream'` on the stones, `state: 'warn'` with `t` on the awnings.
- Mission: `crown_seal` damage plays `lark_hurt_great_seal`. Nothing else has to be called; `rain_stop` comes with `altar:pay`.

## Part twelve: the Lodestar
Added: 60 effects (`sfx_lodestar.py`, `sfx_lift.py`), 22 stems (`music_lodestar.py`), 66 lines, 2 reverbs (`ir.py wreck tank`). 19.3 MB in 288 files; total 213.7, budget in the test now 216. No older file or manifest entry changed (checksums; only `voice/durations.json` grew).

**Careful with patterns.** `build.py '*_amb_loop'` renders every part's ambience, not only this one's. Give names. The recipes are deterministic, so a mistake costs time and nothing else; `voice.py` without ids does not forgive.

**One name.** Office's group used to take everything called `lift_*`. It is `lift_(crash|fall)` now, in `defs.js` and in `pack-audio.mjs`; every other `lift_*` is the Lift.

**What sounds when** (`src/audio/lodestar.js`, called from `reactions.js`; `beds.js`, `index.js`):
| event or state | sound |
|---|---|
| train 12 | a bed a section (`afterdeck_`, `wreckhold_`, `cabletier_`, `magnethouse_amb_loop`), `sea_loop` outside, dull below decks; reverb `wreck` in the hold, `tank` in the cable tank. `biome` sea on any train: `sea_loop`. After `lift.dead` the beds go down to 15 % and the sea stays |
| `coil:ping` | `coil_ping`, a G; `plate: 'cut'` a fourth lower |
| `coil:warn`; `coil:on` | `coil_on`: a contactor chatters, the hum climbs, and it closes 1.2 s into the file, so it is started as late as leaves `time`. Without a warning only the end of it |
| `physics.magnet.lit` (polled) | `coil_hum_loop` at each; it stutters for the last 1.2 s of `coils.get().t` |
| `coil:on {on: false}`; `coil:cut` | `coil_off`; `coil_cut`, never both |
| `coil:eat`; `tracer {bent}` of the player | `coil_eat`; `shot_bend` at the middle of its path, six a second at most |
| `scrap:fly`, `held`, `land`, `back` | `scrap_lift`, one `scrap_fly_loop` a coil, `scrap_clang`, `scrap_drop` once a heap, a quiet `scrap_lift` |
| weapon `scrap` on anybody | `scrap_hit` |
| `plating:on`; `player:plate {on}` | `plating_on`, `plating_off` once a coil; a loud `step_plating` |
| `brasshand`, `keeper` | through the tables, and `enemy:spike`, `eat` (rises as it fills), `return`, `keeper`, `pinned` |
| `lodestar.dev` (polled), the binnacle | `compass_swing` when it has moved by 0.14, and now and then beside it |
| the buoy on the after deck | `buoy_bell`, faint, every 9 to 21 s within 34 m, until the Lift is dead |
| `lift:*` | the Lift plays most itself; audio fills in what is missing. `lift_drop_warn` (1.7 s), `lift_chain` (1.7), `lift_sweep` (1.9), `lift_salvage` (1.0) are stretched to the `time` of its telegraph, whichever comes first. `lift_drop` starts as it lets go and lands 0.55 s in (`DROP.fall`). `lift:plating` warn: three low pings |
| `lift:dying` | `lift_die`, cut to `TIMES` and `JUNK` in `src/lift/finale.js` (14 pieces from 2.6 to 6.0, on the bed 8.2, dark 8.8 to 10); its own `scrap_drop` is turned down meanwhile. Tell audio if those change |
| `player:overboard`, `caught`, `aboard` | the Cut's `washed`, `boathook`, `water_out` |

On train 12 `door_move` and `gate_move` are `lodestar_gate`, `door_slam` a low `scrap_clang`. `brass` is walked on as `steel`.

**Music.** Six-eight on the old grid: a beat is three quavers, a bar of the game two of theirs. `lod_hum` (97 Hz: a G, 18 cents flat, from a dynamo at 48.5) is in every state from `lodestar_explore` to `lift_3`, and everybody plays over it at the right pitch. One tune, on a concertina in the major, by a ship's band in the minor. `adrift` has it going off course line by line until the hum pulls it down: 80 s, starts at its first bar. `lift_1..3` are a capstan song: `lf_voice1` (one man, a concertina answers), `lf_voice2` (a few answer), `lf_voice3` (all), and nobody leaves again. `letgo`: a buoy's bell in D, the tune on a concertina, once more whistled, no chords; start it when the Lift is dead. `python music_lodestar.py [stem] [--jobs 2]`.

**Voices.** `LIFT`: `am_fenrir` 0.55 and `am_puck` 0.45, a third more melody than they have, every syllable pulled on to the nearest note of the hum's scale (`hearty`); pot, hum and a contactor round the words (`field`). Hailer over the water (`lift_hail`, `_2`), in the plates (`lift_hold`, `lift_tier`), overhead from `lift_boss_1` on. In `lift_die` the pull lets go sentence by sentence and the hum runs down. `OFFICE` is on the trunk line; in `office_letgo` in the room, with a penny and an envelope. If a line is reworded: `voice.py <id>`.

**Loading.** `LODESTAR` in `defs.js` and `pack-audio.mjs` (`sfx-lodestar.bin`, `voice-lodestar.bin`), fetched at `adrift`, biome `sea` or train 12; everything ashore is dropped once the ship is on stage. In a Night Shift the robots of the other parts stay. `lodestar_combat` is in `RUN_NEXT`.

**Tests.** `npx vitest run tests/audio.test.js tests/audio.runtime.test.js --maxWorkers=1`: names, groups, packs, lines; every event with the stand-ins; the real coils and the real Lift to its end. `unspoken` is gone.

**Measured, not heard.** Music, all layers: `adrift` -22.5 LUFS, explore -22.9, fights -18.0 and -17.2, the Lift -17.7, -17.2 and -16.7, `letgo` -21.5; peaks under -1.5. Intelligibility without the mix (STOI, own implementation): the Lift over the water 0.81 to 0.83, in the plates 0.85 to 0.88, overhead 0.82 to 0.87, `lift_die` 0.89 (13 of his 19 lines); Lark 0.78 to 0.86 (3 of 41), the trunk line 0.88 (one line). Where his pitch stands still it is on a note 81 to 86 % of the time (two lines; the same takes before the magnet: 33 to 48 %, which is chance). `check.py`: no remarks on the new files (`lift_salvage` swells by design and is excused from its rule about late starts).

**Known gaps.** Nobody has listened to any of it, and it was not captured in Chrome. Start with `lift_boss_1` (is he singing or broken?), `lf_voice1` (synthetic vowels, no words), `coil_on` at the player's 0.4 s, `lod_band` for two minutes, `adrift` bars 9 to 17, `shot_bend` under a burst. The chain and the sweep pass the player where the script says on average, not where the arm is. The cutscenes were not run with sound: the bell of `cinematics12.js` and the bell in `letgo` have the same note and may come close together.

**Requests.** Mission: call `m.music('adrift', 1)` at the start of `cine.buoy` (nobody does; until then `lodestar.js` starts it 0.3 s into the beat `buoy`). Lift: say so if `DROP.fall`, `CHAIN`, `SWEEP` or `TIMES` change. Hazards: `scrap.list[].at`, `coils.get().t` and `magnet.lit` are read every tick.
