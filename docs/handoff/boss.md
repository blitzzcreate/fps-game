# Foreman, the moving weapons and the raiders

Modules `src/boss` and `src/turrets`, models `boss/foreman.glb` and `turrets/{battery,lance,harpoon,raider,raider_heavy}.glb`.

## Boss API (`ctx.boss`)
- `enter({seconds, horn, from:[x,z], to:[x,z]})`: walks out of the dust for the reveal, dragging the wheel; horn and lamps at `horn` seconds. Keeps pacing until `start()`.
- `start(phase = 1)`: 1 "Broadside", 2 "The Wheel", 3 "Furnace". Starting at 2 or 3 sets up what the earlier phases would have broken. `reset()` puts everything back.
- `active, phase, health` (0..1; a third per phase), `dying, dead, staggered`, `parts, targetParts` (HUD), `reached` (highest phase this session, survives reset).
- For cameras: `center`, `eyes` (live world Vector3s) and `rig.at(name, out)` with `hub, joint_r, furnace, horn, crown, muzzle_cannon, cells_l, cells_r` or any joint of `rig.json`.
- `tenderAfter` (seconds, default 42): if nobody has sent the harpoon tender by then, the boss drives it in itself. If the mission places it at x -12.8, z -82.4, the boss reacts to it as soon as it is on its way.
- Tuning and tests: `sandbox(phase)` stands there without attacking, `attack(name, opts)` runs one of `volley, cannon, strafe, high, low, thrust, slam, takeBattery, beam, fist`.

Events are the ones in ARCHITECTURE.md. `boss:attack` names: `missiles, cannon, strafe, guard, slam_battery, sweep_high, sweep_low, saw, slam, tug, topple, topple_slam, clamp, doors, beam_high, beam_low, fist_slam`. `boss:part` names: `plate_l_a .. plate_r_b, pod_l, pod_r, arm, core_1, core_2`, then body parts while it dies. The death takes about 12 s from `boss:dying` to `boss:dead`; the big explosion comes 2.6 s before the end.

## How each attack is beaten
| attack | way out | damage (normal) |
|---|---|---|
| missiles / cannon | leave the circle; the aim locks 0.34 s before the shot | 30 / 32 splash |
| machine gun | cross the line fast, cover, trench | 7 a round |
| wheel guard (phase 1) | shoot the other pod or slide the battery round it | - |
| high sweep (light wires at waist height) | slide, crouch, trench | 30 |
| low sweep (marked bay) | jump, trench plus crouch, leave the bay | 26 |
| saw run / slam / fist | step or dash out of the lane or circle; the fist's ring is jumped | 32 / 34 / 32 + 18 |
| high beam / low beam | crouch or trench / jump, bulwark, trench | 27 |

Hit volumes are tested against the pose that is drawn, after the player has moved. Dashing and spawn protection pass through. Knockback never pushes over the open left edge.

## Turrets API (`ctx.turrets`)
- `get(id)` -> `{id, active, mounted, use(), leave(), setActive(on), yaw, pitch}`; battery also `heat, overheated, z, v, remove(quiet), alarm(on)`; lance `charge, reload`; harpoon `latched, progress, reload, yank(), finish(), destroy()`. `turrets.mounted` is the gun in use.
- Events beyond the contract: `turret:latch {id, on, pos}`, `turret:winch {id, progress, pulling}`.
- `raiders.spawnWave({count, side, kind: 'light' | 'heavy' | 'mixed'})`, `alive`, `list`, `clear()`; `raider:death` carries `{raider, pos, info}`.
- Guns hang under the vehicle's `object3D`. The battery moves collider `battery_carriage`; the boss adds a dynamic collider `boss_grab` to the gun deck while it hangs on.

## Files
- `src/boss/rig.json` is the skeleton: pivots, rams, cables, locators. Blender and the game both read it; change it there, then rebuild.
- `rig.js` joints and motion, `arms.js` arm solvers, `phase1-3.js` patterns, `finale.js` death, `arena.js` hit volumes and telegraphs, `script.js` coroutine runner.
- Models: `tools/blender/run.sh tools/blender/boss/foreman.py` (`--fast` skips the occlusion bake), same for `tools/blender/turrets/*.py`. They use the mesh kit in `tools/blender/heavy`.
- Without the GLBs a box version with the same joints is used, so the fight still works.

## Tests
`npx vitest run tests/boss.dodge.test.js tests/boss.fight.test.js tests/turrets.test.js` (38 tests): every attack hits a player who stands still and misses the intended move; all phases won on all difficulties; restarts, resets, dawdling, leaving the tender, letting go of the winch.
