# The Chairman

Module `src/chairman`, model `chairman/chairman.glb` (111k triangles, 8 materials: Chair, two hands, rails, spare governors). The last boss, on foot, with the guns and the hoists. **The bays really move**; the fall-back of section 17 is not used.

## The fight
1. **Apologies for absence.** Shutters up. Drawers, canisters, press and bays take turns; the pen takes the minutes on the end of the table. Governors: one dropped car each, or 600 hit points while the glass is up, 3 s after every arrival of the car at its lower stop. After the first he locks the plates of the hoists that are left (14 s, after the second 18 s) and lets them go one at a time for 6.5 s. An usher from 9 s on, a registrar after the second.
2. **Restructuring.** Inner bays sink to a pit, table halves slide out 1.1 m, outer bays rise; a new layout every fifth attack. Pen and press take turns, each sticks 4 s with both housings of that hand open (580 each); one or two canisters meanwhile. Whoever steps on a car or weight interrupts that: he stops the hoist, reaches into the hoistway, knocks the rider off after 1.9 s and stays 5 s. The car dropped on the hand: 60 % off both housings, open for good.
3. **Any other business.** Two items a round out of carpet, beam and aisles, then 5 s out of order with the seal open (2000, a third at most per opening). Hoist `j` dropped while he is not staggered: 6.5 s at once.
Death 10.2 s: lamps 1.4 to 4.4 (`clocks_stop` at 2.9), canisters 4.4, bays level row by row, blinds from 6.6, he sinks back at 8.3. The wreck stays; the way to the gavel is free (tested).
After a death everything broken stays broken and the rest keeps its damage; `run:start` forgets that.

| attack (`name`) | way out | damage (normal), `info.weapon` |
|---|---|---|
| `drawers` | step out of the lane | 40, `drawer` (hazards) |
| `canisters` (circles, lock 0.7 s before) | keep moving. On a moving car: he stops it first | 18, `chairman_canister` |
| `press` (circle, locks 0.9 s before) | leave the circle | 21-30, `chairman_press` |
| `bays` | they hurt nobody; two canisters follow | |
| `pen` (marked line, wave 0.55 m) | jump, step off, other level | 24, `chairman_pen` |
| `reach` (circle on the car or weight) | jump off, or drop the car on the hand | 22, `chairman_reach` |
| `rearrange` | | |
| `carpet` (circles, one hole; `gap` in the event) | stand in the hole | 20, `chairman_canister` |
| `aisles`: all drawers of a side, then the other | between the lanes | 40, `drawer` |
| `beam` (bar at 1.35 m over one level) | duck, a sunk bay, other level | 26, `chairman_beam`, type `fire` |

## API (`ctx.chairman`), as section 17, plus
- He sits dark whenever the tower is on stage. `park()`, `enter({seconds, horn})`, `start(phase)`, `wreck()`, `reset()`, `awake`, `reached`. `start` switches the boardroom's hoists on and shuts the blinds; a reset opens them.
- Parts: `governor_g|h|j`, `wrist_l`, `elbow_l` (pen), `wrist_r`, `elbow_r` (press), `seal`. `rig.at(name, out)` takes all of them and `eyes, center, horn, under, top, nib, die, seal_c, tube_l|r` or any joint of `rig.json`.
- `governors[h]`, `housings[k]` `{hp, max, alive, open (seconds left), free}`, `sealLeft`, `open`, `locks`, `inShaft {id, hand}`, `temper` 0..3, `arena` (frame, levels, `where()`, `riding()`), `floor`.
- Tuning: `sandbox(phase)`, then `attack(name | 'outOfOrder', opts)`. Hit points: `HP` in `index.js`.

## Events
`chairman:start {}`, `phase {phase, name}`, `hurt {zone, amount, point}`, `stagger {on}`, `dying {pos}`, `dead {}`, `part {name, pos}` (the parts above, and `seal_1`, `seal_2`), `attack {name, stage, time, pos, ...}`: the names above, `out_of_order` (`cause: 'pattern' | 'hoist'`) and `rage`. `pen` has `from, to, run`; `reach` has `hoist, hand`; `beam` has `level`.
New: `chairman:open {name, on, time, pos}` "shoot now" (`time` Infinity: for good), `chairman:lock {hoist, on, pos}`.
Effects spawned here: marks (circles, strips; not those of bays and drawers), `pen_sweep`, `seal_stamp`, `ink_splash`, `governor_burst`, `housing_burst`, `seal_open`, `beam`, `lamp_blue_die`, `paper_burst`. Sounds played here: `chairman_loop`, `_beam_loop`, `_beam_charge`, `_servo`, `_open`, `_horn` (in `enter`), `_hands_dead`, `tube_whoosh`, `clocks_stop`. The rest is for audio to answer.

## Files
`rig.json` is the skeleton, read by Blender and the game. `rig.js` body and arms, `arena.js`, `floor.js` bays and table, `phase1.js` drawers, canisters, bays, `hands.js` pen, press, reach, `phase2.js`, `phase3.js`, `finale.js`, `materials.js`, `standin.js`.
Model: `tools/blender/run.sh tools/blender/chairman/chairman.py` (`--fast` skips the occlusion bake).

## Tests
`npx vitest run tests/chairman.fight.test.js tests/chairman.dodge.test.js` (26, about 40 s). `HP_PILOT=normal HP_RUNS=3 npx vitest run tests/chairman.balance.test.js --reporter=verbose` for the lengths; player in `tests/chairman.player.js`.
Real movement, 0.3 s reaction, carbine only, real robots and room; seconds in the phase, retries included, five runs each:

| | phase 1 | phase 2 | phase 3 | all | deaths in runs |
|---|---|---|---|---|---|
| story, hoists / guns | 29 / 54-81 | 58-73 / 55-114 | 48-77 / 106-110 | 138-179 / 215-304 | 0 / 0 |
| normal, hoists / guns | 42-52 / 72-86 | 74-105 / 64-89 | 81-93 / 104-110 | 201-238 / 255-277 | 3 / 5 |
| hard, hoists / guns | 45 / 79-141 | 66-131 / 80-104 | 85-98 / 132-160 | 202-263 / 297-405 | 10 / 20 |

## Differs from section 17
- Without `chairman:lock` nobody could know: a new event. The plates lock as soon as the first car falls, not when it lands.
- `chair` is one block in the layout; here it becomes a seat with a back behind it, so that the seal can be shot.
- `hoists.kill` is not used: the weights are the only way up. Registrars come by `hoists.send` (g, h) once that governor is scrap, or from a marker after 9 s.
- Ushers and registrars fall back to drudge and bulwark if their type cannot be spawned.

## Known gaps
- Never played by a person, never run on a GPU, sounds not listened to. The scripted player always jumps and ducks in time.
- The arms pass through hoist steel and columns; bays go up through the hand if it is there.

## Requests
- **dev/model.js**: add `chairman` to its list of material modules, or the model looks grey in the viewer.
- **art**: the ink-blue light of a governor (`s.light(..., name='governor_j')`) stays on after it is broken; let it go out with `chairman:part {name: 'governor_*'}`.
- **ui**: `chairman:lock` for the drop marker. **mission**: `start(phase)` after `run:respawn`, not `run:start`; it shuts the blinds itself.
