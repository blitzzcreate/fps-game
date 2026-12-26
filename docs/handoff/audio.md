# Audio: handoff

Everything the player hears: 142 effects (412 files), 56 spoken lines, 22 music stems and cues, 3 reverbs, and the runtime that mixes them. 22 MB, all rendered by scripts in `tools/audio`; no samples used.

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
