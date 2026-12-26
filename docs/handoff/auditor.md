# The Auditor

Module `src/auditor`, model `boss/auditor.glb` (87k triangles, 8 materials). A straddle crane on the cast house's crane rails, fought on foot.

## The fight
1. **Inventory.** It patrols past the player. Ingot drops, twin guns, the lifting beam at head height. Shoot the glowing vents of the drive trucks (inner side and both ends); two broken ones end the phase.
2. **Write-off.** It crawls. Slag pours, the flame curtain, guns. Menders come for the broken trucks: about 13 s for one drone and one truck; a mended truck speeds it up and can be shot again. Targets: the two tilt rams; the longbow always works, the rest only while it pours (10 % otherwise). Then the crucible drops where it hangs.
3. **Final account.** One charge, then two per round, then 8 s overheated with the core open. One opening takes at most a third. In between a stoker, guns and drops.
It dies in about 10 s and stays as a wreck, never across the whole width (tested).

## API (`ctx.auditor`)
As in ARCHITECTURE section 12, plus:
- `park()`: stands dark at the front of the car. `enter({seconds, horn, to})` starts from there: lamps at 12 % of the time, moves off at 36 %, horn at `horn`; it waits, watching, until `start()`.
- `wreck(z = -8)`: the end state at once, for starting behind the fight. `dead` is true, `active` false.
- `rig.at(name, out)`: `eyes, horn, center, core_c, melt, hook_tip, muzzle_l/r, vent_fl..br, burn_0..6, smoke_l/r` or any joint of `rig.json`.
- `trucks, rams, coreLeft` (state), `gapX` (centre of the safe gap while the curtain is up, else null), `embers.list` (burning patches), `open` (core can be hurt), `pouring`, `temper` 0..3.
- Tuning: `sandbox(phase, z)` stands without attacking; `attack(name, opts)` runs one of `drop, guns, hook, pour, curtain, charge, overheat`. Hit points: `HP` in `index.js`.
- Extra event `auditor:repair {name, pos}`. `auditor:attack` names: `drop, guns, hook, pour, curtain, crucible, charge, overheat, rage`. `auditor:part`: `truck_*, ram_l/r, crucible, core_1, core_2`, then `hoist, trolley` while it dies. HUD `parts`: `truck_fl/fr/bl/br, ram_l, ram_r, core`.
- **Splash screens** (3.4 m) close both ends of the car from `start()` until `auditor:dead`: without them the player could sit the fight out on the foundry.

| attack | way out | damage (normal), `info.weapon` |
|---|---|---|
| ingot drop | leave the circle; the aim locks 0.35 s before release. The bundle is cover for 26 s | 32, `auditor_drop` |
| guns, 1 or 2 lanes | stand between the lanes, cover | 7 a round, `auditor_guns` |
| lifting beam (marked lane) | slide, crouch (1.32 m clear), leave the lane | 28, `auditor_hook` |
| pour (marked lane), then fire for 3.6 s | leave the lane, stand on a mould or bundle, jump the front | 28, then 6 every 0.4 s, `auditor_pour`, type `fire` |
| flame curtain (everything marked but the gap) | stand in the 4 m gap, dash through | 22, `auditor_flame`, type `fire` |
| crucible falling | leave the circle | 34, `auditor_pour`, type `fire` |
| charge | between the core's lane and the edges; crouch under the core (1.4 m clear) | core 34, legs 30, `auditor_charge` |
| trolley falling as it dies | leave the circle | 26, `auditor_drop` |

Hits are tested against the pose that is drawn. Dashing and spawn protection pass through. Knockback is turned inwards near the edges. The legs run over the rails only (|x| > 7.1) and ease anyone standing there back onto the deck. Robots in the way get hurt too.
Nobody shooting: every 32 s without damage `temper` goes up (shorter pauses, extra attacks, up to two wasps). Low ammunition: a drop every 9 s; every broken part drops some as well.

## Files
`rig.json` is the skeleton, read by Blender and the game: change it there, then rebuild. `rig.js` motion, `phase1-3.js` attacks, `finale.js` death and wreck, `hazards.js` fire patches, bundles, screens, `arena.js` hit volumes and telegraphs, `materials.js` lamps, vents, slag, `standin.js` boxes with the same joints. From `src/boss` it uses `script, cables, links (pointAt), debris, blaze`.
Model: `tools/blender/run.sh tools/blender/boss/auditor.py` (`--fast` skips the occlusion bake). Loose nodes `BUNDLE` and `SCREEN` are copied by `hazards.js`.
Sound: the audio module answers the events; this module only plays what no event covers.

## Tests
`npx vitest run tests/auditor.dodge.test.js tests/auditor.fight.test.js` (44): every attack hits a player who stands still and misses the intended move; all phases won on all difficulties; restarts, reset, dawdling, corners and moulds, menders real, stubbed and missing, screens, wreck.

Length, from `tests/mission.pilot.js` with the real guns and robots, outside the mission, start to `auditor:dead`: story 3.5 to 4.2 min, no deaths (5 runs); normal 4.2 to 5.5 min, no deaths (5); hard 5.7 to 7.2 min, 0 or 1 death (6).

## Known gaps
- Never played by a person, never run on a GPU, sounds not listened to.
- The hook, burner bar and core pass through a bundle of ingots without moving it.
- Slag and flames ignore moulds: they run past them, they are not stopped.
- The legs' columns have no collider (nobody can get up there); shots are stopped by their hit boxes.
- At the very front of the car (z below -25) the hoist does not reach; it comes and shoots from overhead instead, and pours.

## Requests
- **UI, mission**: `auditor:repair` means a truck is back in `targetParts`.
- **Mission pilot** reads `gapX`, `embers.list`, `targets`, `rig.trolley.goal`: keep those names.
