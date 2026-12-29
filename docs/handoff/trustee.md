# The Trustee

Module `src/trustee` (`ctx.trustee`), model `trustee/trustee.glb` (118k triangles, 6 materials: frame and tank, four runners with boxes and lids, spiked wheel, share on two beams, spray bar, header, three coils and their rime, press, screw, lamp, charge drum behind two shutters, eight seals, and `WALL`, one length of rime wall, drawn 32 times as one instanced mesh). The boss of part nine, in `pond`. Same shape as the Receiver's API and tests, and as `stubs/trustee.js`. `game.js` already picks the module up; nothing to change there.

Files: `arena.js` (places, marks, blows), `drive.js` (how it runs, its round, keeps it off banks and kiosks), `rig.js`, `rig.json`, `materials.js`, `standin.js` (body), `walls.js` (rime walls, the keep), `attacks.js`, `phase1..3.js`, `finale.js`, `index.js`.

## The fight
1. **Stay.** Four axle boxes of 340. A figure of eight round the kiosks at 12 m/s, about 18 s a lap, under the conveyor by the two middle hoppers, next lap by the outer two. A runner that still has a box and comes to an open hole jams it: two boxes hang open 6 s, one on each side of it. After a charge into a bank it slews round until a side with a box left faces the player, and that side lifts for 3 s. After the first box one hopper is locked (the one used last), another after each box, and holes are shut after 6 s. It does not start a charge while its round takes it to salt that is down or coming down.
2. **Custody.** Drives home, pond is a block, two rings of wall (radius 8.7 and 12.1) with gaps turn round it. Snap after 9 s, then every 15 s or so (2.6 s of warning). Three coils of 700. Hoppers go round the chain; the coil under the load lies bare for 7 s. No way without the salt in this phase, as the contract has it.
3. **Discharge.** Drum 1080, a third at most per opening. Two patterns a round, then its tail comes round to the player and the drum is open 5 s. `defrost` staggers it at once: 6.5 s; dead for the first 5 s and 13 s after each use.
Death 10 s: last stamp 1.4, crack 6.0, sinks to 9.6, lamp out 8.8 (audio may be cut to this). The pond is `water` and held afterwards; its tank top is an island (`trustee_wreck`). After a death what is broken stays broken; `run:start` forgets that.

| attack (`name`) | way out | damage (normal), `info.weapon` |
|---|---|---|
| `charge` (lane, fixed 0.9 s before, comes 2.4 m up a bank) | out of the lane on foot; a dash 0.25 s before the start still does | 30 `trustee_plough` |
| on its round (marked 10 m ahead while somebody is on the ice there) | step aside | 15 `trustee_plough` |
| `seal` (circle, fixed 0.8 s before) | keep moving; a dash breaks the hold | 12 `trustee_seal`, type `cold`, held 3 s |
| `wall`, `glaze` (`rect`) | no damage; cover; 12 s of ice on the bank | |
| `snap` | anything solid between chest and its middle | 25 `trustee_snap`, type `cold`, held 3 s |
| `floe` (`cells`) | the nearest floe beside one's own always stays | none, one gets wet |
| `ring` with `gap` | the gap | 20 `trustee_seal`, held 1.5 s |
| `swing` (`low`, `dir`, `hub`, `inner` 7, `reach` 14.1, `speed`) | low: jump; high: slide or crouch; or out of reach. Stand clear of the circle under it | 26 `trustee_swing` |
| `crew`, `rage` | | |

## API, as section 21, plus
- `parts`, `targetParts`: `{name, phase, hp, max, alive, open, left, ...combat target}`. `awake`, `reached`, `plate` (`'ready' | 'dead'`), `locked` (hopper id), `chill` (0..1 while a snap builds up), `drive` (`x, z, yaw, speed, eta(x, z)`), `walls.up`, `seals`.
- `sees(local?)`: would a snap have the player there now? For a hint.
- `rig.at(name)`: parts, locators (`eyes, center, horn, die, press_c, share, nozzle, drum_c, defrost, defrost_2, header_c, wheel_c`), any joint, any marker of `pond`; null otherwise. The markers that go with it answer with where they are now.
- `sandbox(phase)`, then `attack(name, opts)`: `charge, seal, wall, glaze, snap, floe, ring, swing, open, jam, crew`. Hit points: `HP` in `index.js`.
- Extra: `trustee:defrost {pos}`; `trustee:part` also `drum_1`, `drum_2`; `trustee:open.cause` is `salt | bank | pattern | defrost`; `trustee:stagger.time`.
- Sounds played here: `trustee_loop, _run_loop, _header_loop, _drum_loop, _servo, _horn, _stamp, _seal_fire, _charge, _bank, _wall, _glaze, _sit, _coil_strip, _floe, _swing, _recharge, _defrost, _settle` and `pond_let_go`.
- Colliders added to `pond`: `trustee_hull`, `trustee_head` (kind `trustee`, dynamic, go with it), 32 `trustee_wall_*` (kind `rimewall`, not dynamic, so that they can be climbed), `trustee_wreck` (`stage`), `trustee_glaze` (`glaze`, entered in `physics.ice.sections[].skins`).

## Tests
`npx vitest run tests/trustee.fight.test.js tests/trustee.dodge.test.js` (39, 1 to 2 minutes). `HP_PILOT=normal HP_RUNS=2 npx vitest run tests/trustee.balance.test.js --reporter=verbose` for the lengths; player in `tests/trustee.player.js`.
Real movement, 0.3 s reaction, carbine only, ice and robots as they were that day, four runs each; seconds in the phase:

| | phase 1 | phase 2 | phase 3 | all | deaths in 4 |
|---|---|---|---|---|---|
| story, salt / guns | 51-68 / 61-64 | 31-32 / 25-48 | 52-55 / 53-70 | 134-151 / 153-180 | 0 / 0 |
| normal, salt / guns | 65-78 / 88 | 41-42 / 41-54 | 39-54 / 58-65 | 145-174 / 187-207 | 0 / 1 |
| hard, salt / guns | 73-82 / 82-84 | 42-52 / 39-45 | 42-64 / 57-102 | 161-189 / 182-228 | 1 / 0 |

Most of what hurts this player comes from sealers and packers, not from the Trustee.
Look: `dev/play.html?shot&real=trustee,render,environment,convoy,player,fx&at=pond:cp_trustee`, then `__game.ctx.trustee.sandbox(2)`.
Model: `tools/blender/run.sh tools/blender/trustee/trustee.py` (`--fast` skips the occlusion bake). The lamp material tells its parts apart by rest position: move a lamp and its rule in `materials.js` has to move too.

## Differs from section 21
- Two boxes open in a jam, but not always the two that are in the hole: one on each side, so that one of them can be seen.
- The defrost valve has a plate on either flank; the marker is only one of them.
- In phase 3 it stays in the middle. Whoever stands out of reach of the share gets seals instead of the swing.
- `floe` hurts nobody. A `trustee:snap` with `warn` has no `blow` after it if the last coil breaks meanwhile: `trustee:phase` ends it.

## Gaps
- Never played by a person, never run on a GPU, sounds not listened to.
- The beams of the share have no collider in the swing: they hit by a test of their own (player and robots) and go through anything else.
- Seen with the real render, environment, convoy, player and fx; not with the real ui, audio or mission.

## Requests
- **mission**: `start(phase)` after `run:respawn`, not `run:start`. Leave sheet `p1` and the hoppers of `pond` alone during the fight, and do not melt `p1` after it: it is water already.
- **enemies**: `rimewall` and `trustee` are not floors, they move.

## Requests to the lead
None.

**After integration.** Its purple keeps to a radiance of about 1 (lens, die, small lamps, open boxes, coils, drum); only a hit goes over that. Seen with every module real in all three phases, in its death and in both cutscenes. In the campaign it takes the pilot 25 to 80 s a phase, with a death in about every second run on hard and hardly ever on normal.
