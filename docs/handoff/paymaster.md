# The Paymaster

Module `src/paymaster`, model `boss/paymaster.glb` (106k triangles, 8 materials). The last boss, on foot, with the guns and the buckets. **The roof walk is in**, no fallback was needed.

## The fight
1. **Pay day.** Sealed. One bucket load breaks a seal: 4 s staggered, door ajar (shots through the gap wear the next seal down a little). Or the slow way: four brass rivets a seal (170 each) on the left, the right and the top of the back; nothing shows from ahead. After each load it stops both lines for 6 s, empties the full buckets nearest to it and keeps from under the cables; from then on it swats at buckets overhead (0.95 s: the plate can still be shot), calls bailiffs and uses both guns.
2. **Deductions.** Up the left arcade, tears line `e` down, leaps off, up the right arcade. There it takes buckets off line `f` at `pm_roof_r2` and throws them, about every 18 s. Knees (620): all open 4 s after a reach, their housings lift and they glow; a load cracks the nearest for good and takes half of it. Line `f` runs right beside that roof. Linemen on `f`. Four knees: it falls off the roof. After a death here broken knees stay broken, the others keep half their damage (`run:start` forgets that).
3. **Final notice.** Lame, door off. Beam, guns or stamp, pay-out, then 5 s dry with the drum open (1800, a third at most per opening). A load at any time it is not staggered: 6.5 s at once. After a death, thirds that are gone stay gone. Steam from round 2, bailiffs between rounds.
Death 10.2 s, on the audio's times: lamps 1.4, legs 5.0 / 5.7 / 6.3 / 6.8, belly 8.3, coin 9.3. The wreck is solid; the whistle stays reachable.

| attack (`name`) | way out | damage (normal), `info.weapon` |
|---|---|---|
| `strafe`, 1 or 2 lanes | step out of the lane, stand between them, cover; the aim locks 0.4 s before. A rider on a bucket is led by two blue lines: jump | 7 a slug, `coin_slug` |
| `stamp`: foreleg, then a ring to 17 m | leave the circle; jump the ring | 28 `paymaster_stamp`, 18 `paymaster_ring` |
| `stamp` with the player under the belly | get out, jump the ring | 30, then the ring |
| `stamp` from a roof onto the arcade below | keep moving | 18, `paymaster_plaster` |
| `charge` (marked lane, 0.9 s) | out of the lane, dash. Against an arcade: stuck 2 s | 34, `paymaster_charge` |
| `throw` | leave the circle (locks 0.4 s before) | 35, `salt` |
| `climb` off the roof | leave the circle | 26 (30 falling), `paymaster_stamp` |
| `payout`: three sweeps, marked lanes, one unmarked gap | stand in the gap, crouch behind a planter | 11 a slug, `coin_slug` |
| `beam` (marked lane) | step out, cover, dash | 26, `paymaster_beam`, type `fire` |
| on or in the vault, under a foot | | 6 `paymaster_shake`, 10 `paymaster_stamp` |

## API (`ctx.paymaster`), as section 16, plus
- Whenever the town is on stage it crouches dark at `paymaster_home`, solid, like part of the pay hall. `park()`, `enter({seconds, horn})`, `start(phase)`, `wreck()`, `reset()`, `awake`, `reached`.
- **`ownSounds = true`**: it plays `paymaster_step`, `_climb`, `_fall`, `_door_off` itself, so audio's fallbacks can go.
- `staggered` is `false` or the reason: `salt, pillar, dry, seals, fall, dying`.
- `rig.at(name, out)`: `eyes, lamps, horn, center, core, drum_c, payhatch, top, under, back, muzzle_l|r, kneep_*, sole_*` or any joint of `rig.json`.
- `walker` (graph position), `seals`, `knees`, `coreLeft`, `open`, `ajar`, `temper` 0..3, `targets`, `salted(pos)`, `edge(x, z)`.
- Tuning: `sandbox(phase, {at: 'roof_r2', yaw})`, then `attack('strafe'|'stamp'|'charge'|'swat'|'notice'|'climb'|'leap'|'tear'|'throw'|'payout'|'beam'|'dry'|'reel', opts)`. Hit points: `HP` in `index.js`.

## Events
`paymaster:start {}`, `phase {phase, name}`, `hurt {zone, amount, point}`, `stagger {on, reason}`, `dying {pos}`, `dead {}`, `attack {name, stage, time, pos}` (`payout` start has `gap`, the point to stand; tearing the line is `swat` with `line: 'e'`).
`paymaster:part {name, pos}`: `rivet_l1..top4`, `seal_l|r|top`, `knee_fl|fr|hl|hr`, `core_1`, `core_2`.
`paymaster:open {name, on, time, pos}` (new): `knee_*` or `vault` lies open: "shoot now".

## Files
`rig.json` is the skeleton, read by Blender and the game. `walk.js` the graph, `rig.js` body and gait, `attacks.js` + `phase1-3.js`, `finale.js`, `hazards.js` slugs, thrown tub, torn plates, scrip, `arena.js`, `materials.js`, `standin.js`.
Model: `tools/blender/run.sh tools/blender/boss/paymaster.py` (`--fast` skips the occlusion bake). Loose nodes `TUB`, `SCRIP`, `TOKEN`.

## Tests
`npx vitest run tests/paymaster.fight.test.js tests/paymaster.dodge.test.js` (43, 30 s). `HP_PILOT=normal HP_RUNS=3 npx vitest run tests/paymaster.balance.test.js --reporter=verbose` for the lengths.
A scripted player with real movement, 0.3 s reaction, carbine only, real robots; seconds in the phase, retries included:

| | phase 1 | phase 2 | phase 3 | all | deaths in runs |
|---|---|---|---|---|---|
| story, buckets | 45-70 | 76-109 | 57-94 | 184-256 | 0 in 5 |
| story, guns | 35-77 | 99-114 | 120-144 | 262-319 | 0 in 5 |
| normal, buckets | 76-137 | 100-137 | 96-128 | 296-385 | 0 in 5 |
| normal, guns | 48-125 | 121-140 | 154-183 | 343-431 | 4 in 5 |
| hard, buckets | 40-293 | 98-139 | 108-164 | 249-531 | 6 in 5 |
| hard, guns | 69-204 | 137-148 | 169-305 | 430-563 | 11 in 5 |

## Known gaps
- Never played by a person, never run on a GPU, sounds not listened to. The lengths come from a scripted player outside the mission.
- It does not go through the bandstand (section 16): that is a fixed collider and part of the merged art. It falls beside it.
- It keeps off `pm_roof_l5` and `pm_roof_r5`, under the lines. Its vault and legs pass through robots and the edges of awnings.
- In phase 2 a player deep in the left arcade is hit least (about 35 in 45 s).

## Requests
- **ui**: `targetParts` are `seal_*`, `knee_*`, `core`. **mission**: switch the square's ropeway on before `start()`; for a retry call `start(phase)` after `run:respawn`, not `run:start`.
- **fx**: `stomp_ring` gets `{pos, radius, speed, time, color, platform}`; the ring starts at 1.6 m and runs at 11 m/s. The hit test follows that.
