# Audio: handoff

Everything the player hears: 235 effects (674 files), 109 spoken lines, 40 music stems and cues, 3 reverbs, and the runtime that mixes them. 37.9 MB, all rendered by scripts in `tools/audio`; no samples used. The second train, Night Shift and the armoury have their own sections at the end.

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
python voice.py [line id ...]          # lines from script.json (new lines work without changes; direction table on top)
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
