# The Receiver

Module `src/receiver` (`ctx.receiver`), model `receiver/receiver.glb` (154k triangles, 7 materials: pontoon with legs, spuds, rails and stage; engines, tank and pipes; house with folding doors; drum; four cocks, three governors, suction pipe; slewing crane with cab, lantern, jib that runs out, fly, grab; six crates). The boss of part eight, in `harbour`. Same shape as the Underwriter's API and tests, and as `stubs/receiver.js`. The colliders in the layout have not moved; only the house doors are switched.

## The fight
1. **Inventory.** Four cocks of 420. A cock is open whenever it is in the air: basin low, or its rack hauled up. Basin back after 9 s, 6 s once a cock is gone (`idle` of `h1`), plus 3 s to rise. After the first cock the plate used last is dead until the next cock (`gates.lock` with a plate; there are three plates). By guns: it always takes a crate from the side away from the player, and for 3 s the cocks on the player's side come up. Leggers while the basin is full, a diver when it is dry, drudges.
2. **Realisation.** Three engines of 480, open while the basin rises and 1.2 s longer. Clock: 6.5 s up, 1.2 s warning, 3 s down, 2.8 s low, 3 s up. **A paddle still answers**: shot while the basin is full it goes down at once and stays down only 0.9 s; from the second engine on one plate at a time is dead. From the deck only `plate_h_sea_3` can be seen, from the left rail. A grab that lands within 2.9 m of an engine knocks its governor open for 2.6 s.
3. **Winding up.** Drum 1440, a third at most per opening. Two patterns a round, then 5 s open. The `tank` plate staggers it at once: 6.5 s; dead for the first 5 s and 13 s after each use. Basin held high, all three plates dead. The mast stands in front of the drum: shoot from one side. Whoever is in the house when it shuts is thrown out, unhurt.
Death 10.1 s: jib starts at 0.9, ticket at 4.9, jib down at 6.9, lantern out at 8.2 (audio is cut to this). The fly then lies from beside `barge_8` to the right quay and can be walked on. After a death what is broken stays broken and the rest keeps its damage; `run:start` forgets that.

| attack (`name`) | way out | damage (normal), `info.weapon` |
|---|---|---|
| `lot` (circle, fixed 0.9 s before) | keep moving; the crate stays as cover if there is room | 28 `receiver_lot` |
| `sweep` (two edge lines along the quay, over at 1.2 m) | slide or crouch, leave the lane, down the steps | 26 `receiver_sweep` |
| `tag` (circles, then burns 3 s; not in water) | keep moving | 14, then 5 every 0.5 s: `receiver_tag`, type `fire` |
| `grab` (circle, fixed 0.9 s before) | keep moving | 26 `receiver_grab` |
| `grab` with `swing: true, low` (filled lane: low, jump; edge lines: high, duck) | as said, or step off | 26 `receiver_grab` |
| `ring` with `gap` | the gap, in front of the player where there is room | 22 `receiver_tag` |
| `flood` with `lane: 'l' \| 'r', rect` | the other half of the deck, then back; or right behind an engine | 20 `receiver_flood`, type `water` |
| `crew`, `open` (`cause: 'pattern' \| 'tank' \| 'grab'`), `rage` | | |

Whoever has just been put back by Lark cannot be hurt by it for 2.5 s.

## API, as section 20, plus
- `parts`: `{name, phase, hp, max, alive, open, left, ...combat target}`; `targetParts`: those of this phase that still stand. `awake`, `reached`, `lots`, `tank` (`'ready' | 'dead'`), `awash` (metres of water on the deck), `locked`.
- `rig.at(name)`: parts, locators (`eyes, center, horn, tip, knuckle, printer, grab_c, drum_c, house_mouth, suction_c, tank`), any joint of `rig.json`, any marker of `harbour`; null otherwise. `receiver_lamp` and `receiver_eye` answer with the lantern, which stands at y 15.6 on the axis of the crane, not at the marker (y 14).
- `sandbox(phase)`, then `attack(name, opts)`: `lot, sweep, tag, grab, swing, ring, flood, open, crew`. Hit points: `HP` in `index.js`.
- Extra events and fields: `receiver:tank {pos}`; `receiver:part` also `drum_1`, `drum_2`; `receiver:cycle` has `by: 'player'` when a paddle did it; `receiver:lock` has `panel`; `receiver:attack` of `sweep` and swings has `from, to, run, low, height, still`.
- Sounds played here: `receiver_loop, _slew_loop, _suction_loop, _drum_loop, _servo, _tag, _lift, _flood, _scupper, _house_open, _tank, _horn` and `_ticket` (`enter`, death), `_jib_down`.
- The flood adds a water and two races to `physics.waters` (gate id `scuppers`) and takes them away again.

## Tests
`npx vitest run tests/receiver.fight.test.js tests/receiver.dodge.test.js` (36, about 2 minutes). `HP_PILOT=normal HP_RUNS=2 npx vitest run tests/receiver.balance.test.js --reporter=verbose` for the lengths; player in `tests/receiver.player.js`.
Real movement, 0.3 s reaction, carbine only, locks and robots as they were that day; seconds in the phase, two runs each on one day (first figure of a pair) and one run later on normal and hard:

| | phase 1 | phase 2 | phase 3 | all | deaths |
|---|---|---|---|---|---|
| story, water / guns | 41 / 67 | 42-43 / 45 | 54-55 / 58 | 136-139 / 171 | 0 / 0 |
| normal, water / guns | 47-54 / 78-87 | 44-52 / 56 | 67-75 / 97-98 | 166-173 / 231-241 | 0 / 0 |
| hard, water / guns | 62-66 / 88-105 | 52-56 / 55 | 71-84 / 94-96 | 186-205 / 238-256 | 1 in 3 / 0 in 3 |

Look: `dev/play.html?shot&real=receiver,render,environment,player,fx&at=harbour:cp_receiver_3`, then `__game.ctx.receiver.sandbox(3).attack('open')`.
Model: `tools/blender/run.sh tools/blender/receiver/receiver.py` (`--fast` skips the occlusion bake). The lamp material tells its parts apart by rest position: move a lamp and its rule in `materials.js` has to move too.

## Differs from section 20
- The hull does not heel when it lifts: the cocks go up their racks instead.
- It tags crates of its own (six, dynamic colliders, `LOT 114`..`119`), not the crates of the layout or the lighter, which are drawn by the section's art.
- The jib reaches the quays by running out, and a fly at its end lies level for the sweep. It passes through the 1.6 m paddle gear.
- The player's paddle works in phase 2 (see above).

## Gaps
- Never played by a person, never run on a GPU, sounds not listened to. 
- Grab, ropes and jib have no colliders in the fight and pass through cover, barges and robots.
- Under the keel, in the dry, nothing it has can reach the player for the 6 to 9 s until the basin comes back; then the water lets them out on the nearer side.

## After integration
- The lantern is a real lamp as well (`_beam`, `render.canal.add`, power 1.5; at 3.4 the quay looked as if it had grown moss). `HarbourLit` says `hpLampsBaked`: until then it had the lamps of the quays twice.
- `IN LIQUIDATION` on the back of the house had no Q, because the stroke alphabet in `receiver.py` had none.
- It stays up 6.5 s instead of 4 in phase 2. A paddle shot while it is full does not wait for that. Seconds in phase 2 since then, normal and hard, two runs each: with the water 48, 61, 56, 59, by guns 66, 66, 63, 63. The whole fight: 172 to 190 with the water, 246 to 254 by guns.
- Looked at in the browser with every module real: all three phases, the fall, the wreck. The green stands clear of the cross on a med kit beside it and of the amber plates.

## Requests
- **mission**: `start(phase)` after `run:respawn`, not `run:start`. Leave `h1` alone during the fight.
