# The Lift

Module `src/lift` (`ctx.lift`), model `lift/lift.glb` (100k triangles, 7 materials). The boss of part twelve, in `magnethouse`. Same shape as the Crown's API and tests, and as `stubs/lift.js`. It loads and is built on demand (`BOSSES.lift` in `parts.js`): `create()` only notes the file, the model is touched in `init()`; `update` and `reset` are methods of the class.

Files: `arena.js` (places, marks, blows), `drive.js` (on its falls, on its feet), `rig.js`, `rig.json`, `materials.js`, `standin.js` (body), `attacks.js`, `phase1..3.js`, `finale.js`, `index.js`.

## The fight
1. **On the hook.** Face 6.5 m up, from corner to corner. Six plates of 700, x2 while bare, four have to go. A coil that is on with the Lift in its reach (18 m to its middle: about 15 m on the deck) pulls off the plate nearest to that coil, once each time a coil runs, and holds it off **while it is on and 7 s more**. It keeps away from that coil for 5 s. After each drop the plate nearest to the player hangs loose for 4 s.
2. **Under way.** The rest goes over the side; it walks at 3.4 m/s from coil to coil and stands on each for 5.5 s, one foot on the plate. Four feet of 860, x3, three have to go. That coil fired: held 5 s. After each salvage the foot nearest to the player is stuck for 3 s.
3. **No cure.** Up again, everything loose hanging on it; its keepers go with the rest. The coils fire by themselves every 5 s, not while it is open. Two patterns, then the face comes up: core (1080, a third at most per opening) open 5 s. `leg_1|2`: open at once, 6.5 s; dead for the first 5 s and 14 s after each use.

| attack (`lift:attack.name`) | what one sees | the way out | costs |
|---|---|---|---|
| `rivet` | five thin strips, still for 0.6 s (on plating they lie on the wall) | between two lines, cover | 14 `lift_rivet` |
| `drop` | a ring, radius 3.5, 1.7 s | run | 34 `lift_drop` |
| `chain` | a strip from it to the bulwark, 1.7 s, then it goes round | jump; anything solid between | 26 `lift_chain` |
| `salvage` | five lanes, 1 s; steel comes up over the side | out of the lane | 35 `lift_salvage` |
| `plating` | a frame round the plate one stands on, 1 s; else a coil near the player goes on (1.2 s) | step off; the ship's own lanes (35 `scrap`, `by: 'lift'`) | nothing |
| `sweep` | two strips, thin and wide; the wide one 143 degrees behind | jump, crouch, a long gap | 28 `lift_sweep` |
| `crew`, `rage` | | | |

Dying to dead 10 s (`TIMES` in `finale.js`; audio is cut to them). What stays: the Lift on the bed at 0,-27.6 with its cab lamp on, and a row of fourteen pieces at z -11.2 with a way through at x 0 (colliders `lift_left_1..3`, solid).

## API, as section 24, plus
- `parts`, `targetParts`: `{name, phase, hp, max, alive, open, left, held (coil id while a coil holds it off), cause, ...combat target}`. `gone(phase)`, `plate` (`'ready' | 'dead'`), `plates` (the two targets), `goal` (the coil it is on its way to in phase two), `arms` (`{x, z, dir, omega, v, arms: [{low, angle}]}` while something goes round), `drive` (`x, z, yaw, keel, feet`), `awake`, `reached`.
- `rig.at(name)`: parts, locators (`eyes, lamp, gun, cab, center, core, keel_c, horn, hook, anchor, fall_1..4, leg_1|2`), any joint, any marker of `magnethouse`; null otherwise. `lift_eye|lamp|cab|home` go with it.
- `sandbox(phase)`, then `attack(name, opts)`: `rivet, drop, stamp, chain {dir}, salvage, haul, plating, sweep {dir}, open, crew {type}`. Hit points: `HP` in `index.js`.
- Events beyond the contract: `lift:cut {pos, leg}`; `lift:part` also `core_1|2`; `lift:open.cause` is `coil | drop | salvage | overload | cut`; `lift:plating.stage` `warn | off | on`; `lift:salvage.stage` `warn | fly | held`.
- Only the targets of the phase that is on can be hit: the folded feet hang before the coat.
- Colliders: `lift_hull_1|2` (kind `mainmagnet`, not solid, dynamic): they stop bullets only. Whoever stands where it comes down is moved out by `_aside()`.

## Tests
`npx vitest run tests/lift.fight.test.js tests/lift.dodge.test.js tests/lift.balance.test.js` (44 tests, about a minute). Player in `tests/lift.player.js`. The balance test always makes one run each way on normal with the stand-in's coils and holds it to 90..200 s (coils) and 120..270 s (guns); `HP_PILOT=normal,hard HP_RUNS=2 HP_REAL=lift,player,convoy,enemies` for more, with real coils and robots (slow).
Real movement, coils and robots as they were that day, 0.3 s reaction, carbine only, two runs each; seconds (story and hard measured with 760 to a plate of wreck, before that went down to 700):

| | phase 1 | phase 2 | phase 3 | all | lowest health | deaths in 2 |
|---|---|---|---|---|---|---|
| story, coils / guns | 29 / 58 | 33-50 / 52-66 | 34-51 / 60 | 95-130 / 170-184 | 82 / 71 | 0 / 0 |
| normal, coils / guns | 23-32 / 55-65 | 38-65 / 60-91 | 36-48 / 58 | 97-145 / 183-205 | 45 / 20 | 0 / 0 |
| hard, coils / guns | 36-43 / 91-117 | 51-54 / 85 | 37-38 / 58 | 124-135 / 233-259 | 1 / 11 | 0 / 1 |

As long as the Crown's. Most of what hurts is its keepers' and the ship's scrap, less its own: a person will lose more.
Look: `dev/play.html?shot&real=lift,render,environment,convoy,player,fx&at=magnethouse:cp_lift`, then `__game.ctx.lift.sandbox(2)`, `__game.step(60)`, `__game.draw()`.
Model: `tools/blender/run.sh tools/blender/lift/lift.py` (`--fast` skips the occlusion bake; `--preview x.png --cam x,y,z --at x,y,z --hide wreck,junk`). The glow tells its parts apart by rest position: move one and its rule in `materials.js` has to move too.

## Differs from what was asked
- The seven seconds begin when the coil lets go. With the coil on, shots at what is bared are carried off towards it, from most places too far to correct; so one cuts it and shoots straight, or uses the bend from the far side.
- "Its own field eats shots from in front" is what covered plates do with them. A bared plate can always be hit, also from in front.
- Each phase has a slower way without a coil (after the drop, after the salvage, after the patterns).
- What may be shot glows orange-white, its idle winding and its marks lodestone (agreed with fx by what each found in the other's files).
- Salvage comes up out of the sea behind the player (off the tower, if that is behind them): the scrap in the pens belongs to the hazards and stays there.
- The cab turns by itself and looks at the player; the pot does not have to.
- The high arm of the sweep is not opposite the low one: that leaves the one gap.

## Gaps
- Never played by a person, never run on a GPU, sounds not listened to, not run with the real ui, audio or mission.
- Seen in screenshots with the real section, renderer, player and fx: every phase, every attack, a plate off, a foot held, the core open, the plates on the gantry, the death half way, what is left. Only run in tests: the entrance, the walk, the high arm of the sweep from near by.
- Its rivets come out of the cab, which has the bow of the steamer before it in phase one: they go through that.
- `tests/parts.test.js` was killed for memory after 27 of its 32 tests on a full machine (none had failed); `buoy`, `lift` and the list of models were run by themselves and pass.
- Its bridge runs on the rails of the section; over the bed it is as far forward as it can go, and the falls lean.

## Requests
- **mission**: `start(phase)` after `run:respawn`, not `run:start`. Leave the coils of `magnethouse` alone during the fight.
- **audio**: `lift_gantry_loop`, `lift_loop` and `lift_core_loop` are started and stopped here. `DROP.fall`, `TIMES` and the number of pieces have not changed.
