# Foreman, the moving weapons and the raiders

Modules `src/boss` and `src/turrets`; models `boss/foreman.glb` (146k triangles, 8 materials) and `turrets/{battery,lance,harpoon,raider,raider_heavy}.glb`.

## The fight
1. **Broadside.** Rail battery against two armoured missile pods. The wheel shields whichever pod is under fire. When the first pod goes, it falls back into the storm, three raiders attack, then it charges back in.
2. **The Wheel.** It takes the battery off its rail and works the deck with the arm. The tender arrives; the harpoon has to bite twice, because half way it is ripped out again and the tender comes under fire. The arm falls on the tender: about 10 s to leap back.
3. **Furnace.** Doors open: beams, and the rail lance can hit, once per opening, three times in all. In between it follows the player along the deck with fists, claw rakes, shells and skitters. The lance trips when it lets go, throws its gunner off and is dark until the doors open again.

## Boss API (`ctx.boss`)
- `enter({seconds, horn, from:[x,z], to:[x,z]})`: walks out of the dust for the reveal. `start(phase = 1)`: 2 and 3 set up what earlier phases would have broken. `reset()` puts everything back.
- `active, phase, health` (0..1, a third per phase), `dying, dead, staggered`, `parts, targetParts` (HUD), `reached` (highest phase, survives reset).
- For cameras: `center`, `eyes`, `rig.at(name, out)` with `hub, joint_r, furnace, horn, crown, muzzle_cannon, cells_l, cells_r` or any joint of `rig.json`. From `boss:dying` to `boss:dead` takes about 13 s, slow motion included; the big explosion comes 2.6 s before the end.
- `tenderAfter` (42 s): if nobody has sent the tender by then, the boss drives it in. Station: x -12.8, z -82.4.
- Tuning: `sandbox(phase)` stands there without attacking; `attack(name, opts)` runs one of `volley, cannon, strafe, high, low, thrust, slam, takeBattery, beam, fist, rake, rage`.
- `boss:attack` names: `missiles, cannon, strafe, guard, slam_battery, sweep_high, sweep_low, saw, slam, tug, topple, topple_slam, clamp, doors, beam_high, beam_low, fist_slam, rake_slam`. `boss:part`: `plate_l_a .. plate_r_b, pod_l, pod_r, arm, core_1, core_2`, then body parts while it dies.

| attack | way out | damage (normal) |
|---|---|---|
| missiles / cannon | leave the circle; the cannon's aim locks 0.34 s before the shot | 30 / 32 splash |
| machine gun | cross the line fast, cover, trench | 7 a round |
| high sweep (wires at waist height) | slide, crouch, trench | 30 |
| low sweep (marked bay) | jump, trench plus crouch, leave the bay | 26 |
| saw run / slam | step or dash out of the lane or circle | 32 / 34 |
| fist / its shock ring | leave the circle / jump the ring | 32 / 18 |
| rake (marked lane) | step out of the lane, trench, right-hand side, beside a bulwark | 28 |
| high beam / low beam | crouch or trench / jump, bulwark, trench | 27 |

Hits are tested against the pose that is drawn. Dashing and spawn protection pass through. Knockback never pushes over the open left edge. Shells and bullets aim at the height the player stands at, so crates are no shelter.

## Turrets API (`ctx.turrets`)
- `get(id)` -> `{id, active, mounted, use(), leave(), setActive(on), yaw, pitch}`; battery also `heat, overheated, z, v, remove(quiet), alarm(on)`; lance `charge, reload`; harpoon `latched, progress, reload, yank(), tearOut(), finish(), destroy()`.
- Events beyond the contract: `turret:latch {id, on, pos}`, `turret:winch {id, progress, pulling}`, `turret:active {id, on}`.
- `raiders.spawnWave({count, side, kind: 'light' | 'heavy' | 'mixed'})`, `alive`, `list`, `clear()`; `raider:death` carries `{raider, pos, info}`.

## Files
- `src/boss/rig.json` is the skeleton (pivots, rams, cables, locators), read by Blender and the game: change it there, then rebuild. `rig.js` motion, `arms.js` solvers, `phase1-3.js` attacks, `finale.js` death, `arena.js` hit volumes and telegraphs, `script.js` coroutines, `blaze.js` fire on moving wreckage.
- Models: `tools/blender/run.sh tools/blender/boss/foreman.py` (`--fast` skips the occlusion bake), same for `tools/blender/turrets/*.py`. They import the mesh kit in `tools/blender/heavy`, so changes there alter these models on the next build.
- Without the GLBs a box version with the same joints is used.

## Tests
`npx vitest run tests/boss.dodge.test.js tests/boss.fight.test.js tests/boss.blaze.test.js tests/turrets.test.js` (53): every attack hits a player who stands still and misses the intended move; all phases won on all difficulties; restarts, dawdling, hiding, leaving the tender, letting go of the winch.

Length and difficulty, from `tests/mission.pilot.js` in the real mission (`boss` to the end, 10 runs, all won): story 5 min, no deaths; normal 5.7 to 7.3 min, 0 or 1 death; hard 9 to 17 min, 3 to 6 deaths.

## Known gaps
- Never played by a person, never run on a GPU (frame rate unknown), sounds not listened to. Foreman adds about 36 draw calls and 0.48 M triangles over all passes at high quality, four raiders 52 and 0.18 M.
- Arms do not collide with deck props: wheel and claw can pass through lamp posts and crates.
- To make the fight longer or shorter without touching health: the 30 s before the tender comes (`boss_2` in the mission), `BITES` in `phase2.js`, the attack lists in `pattern()` and `rage()`.

## Requests
- **`tests/mission.bot.js`** never dodges, so with the real boss it now dies until the time limit and 21 campaign tests fail. Not a lock: with this line before `g.step(1, dt)` in `playBot` all 32 pass on real modules (checked on a copy): `ctx.player.god = !!ctx.boss.active && !(dieIn.has(m.beat) && !died.has(m.beat));`
- **FX**: `fire` on a fast `node` leaves its flames hanging behind it (31 m at 26 m/s). `blaze.js` works around that by passing a stand-in platform; if node emitters inherited the node's velocity, it could go. Until then `asPlatform` must keep accepting objects with `matrix` and `inv` (tested).
