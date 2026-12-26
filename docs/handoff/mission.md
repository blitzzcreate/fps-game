# Mission, cutscenes and interface

`src/mission/**`, `src/ui/**`, `public/assets/fonts`, `tests/mission*`, `tests/ui.test.js`.

## Mission (`ctx.mission`)
- **Scripts are generators** driven by simulation time only (`runner.js`), so they behave the same at any step size, in slow motion, paused and headless. A script may `yield` seconds, a condition, a handle with `done`, or a list. Whatever a script starts with `m.go()` ends with it; `start()`, `reset()` and death stop everything.
- **Campaign:** `sections/index.js` lists the beats in order: `tail, tail_mid, refinery, refinery_mid, refinery_big, sever, outriders, crane, crane_mid, crane_big, gundeck, battery, boss, boss_2, boss_3, ending`. Each beat is a checkpoint: `setup()` rebuilds the world for a fresh start there, `play()` is the script. `?cp=<id>` starts at one. An error in a beat is logged and the next beat runs.
- Vocabulary for scripts is in `index.js` (`say, wave, cleared, past, on, near, aim, aimGun, offer, music, door, weather, put, lose`). `aim()` sets the objective line, the HUD marker and `mission.goal`, which the test bots follow.
- `encounters.js`: waves by tag; `min` picks the lowest difficulty that gets a unit. At most 12 alive, nobody spawns in the player's face, lost stragglers get a marker and are finally removed.
- `stage.js`: trucks keep station beside something that moves, are wrecked or cut loose. `dialogue.js`: one line at a time, four priorities, length from `audio.voice()`. `hints.js`: shown until the player has done the thing. `progress.js`: last and furthest checkpoint, best run, in localStorage. `props.js`: the open weapon cases.
- Also: `stats, checkpoint, checkpoints, objective, goal, progress, skip()` (cutscenes). If the boss module is missing, `standin.js` plays its events so the game can still be finished.

## Cutscenes
`director.js` plays shots: splines for camera and target, frames `convoy`, `ground` (carried past by the salt) or a vehicle, field of view, handheld noise, focus, cues. `cinematics.js` holds the opening (35 s, hands over during the fall without a cut), Foreman's entrance (13 s), the wheel (3 s), the ending (38 s) and six title shots. Tests check that no camera ever comes near geometry. Film them with `?shot&intro` and `__game.step()`.

## Interface (`ctx.ui`)
- Contract calls plus `hint({keys, text})`, `marker({platform, pos, kind, gap} | {at(out), kind})`, `toast`, `caption`, `fade(to, seconds, 'white')`, `veil`, `skippable`. Headless it returns the same surface with a `log`.
- `hud.js` and `reticle.js` (one SVG in units of 1/1080 of the height), `menus.js` (real buttons and focus: mouse, keyboard, gamepad), `flow.js` (pointer lock), `schematic.js` (the train drawn from `layout.js`), `boot.js` (loading screen), `style.css` (everything sized from the window height; the HUD stays inside a 2:1 frame on ultrawide).
- **Pointer lock:** play starts only once the lock is held. After Escape Chrome refuses for about a second, so it keeps asking for two; then a "Click to carry on" page; after a second refusal the game runs with the free mouse and turns at the window edge.
- Every key of `core/settings.js` is on the settings page and applies live (a test fails if a new one is missing). Prompts show pad buttons when a pad is in use.

## Tests and tools
- `npx vitest run tests/mission.test.js tests/mission.cinematics.test.js tests/mission.runner.test.js tests/ui.test.js` on stubs. `HP_REAL=mission,ui,player,convoy,weapons,environment,boss,fx,enemies,turrets` in front runs the campaign tests against real modules (slow).
- `tests/mission.bot.js`: `playBot(g, opts)` teleports through the campaign and kills what spawns. Used for every difficulty, every checkpoint and a death in every section.
- `tests/mission.pilot.js`: `fly(g, opts)` plays with the real controls and never teleports: walks, slides, leaps between trucks, aims with human error, takes cover, uses lockers and all three guns. It returns time, damage and deaths per beat; use it for balance.
- Last mortal runs of the pilot (good aim, poor tactics, knows the way, skips cutscenes): story 9 min, no deaths; normal 16:45, 7 deaths; hard is beaten section by section with 1 to 6 deaths each, not in one go. People will be slower and explore.

## Lines and wording
No line ids were changed or added in `script.json`.

## Known gaps
- Never played by a person or on a real GPU. Pacing and difficulty come from the pilot. Try first: the two bulwark fights, the first fight on hard, how long the raider waves feel.
- Fullscreen with the Keyboard Lock API (Escape pauses instead of leaving full screen) is Chrome only and was not testable here.
- Gamepad menus were tested with a simulated pad only.

## Requests
- `src/core/input.js`: a key tapped and released between two frames is lost. Remember presses until the next `poll()`; it matters below 30 fps.
- `index.html`: until the interface loads, the title uses the system font. `<link rel="preload" as="font" type="font/woff2" crossorigin href="./assets/fonts/saira-stencil-one-400.woff2">` and the same face in the inline style would avoid the switch.
