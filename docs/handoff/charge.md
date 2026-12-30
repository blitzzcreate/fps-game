# The Charge

Module `src/charge` (`ctx.charge`), model `charge/charge.glb` (142k triangles, 8 materials). The boss of part ten, in `beds`. Same shape as the Trustee's API and tests, and as `stubs/charge.js` (every name it has, `auto` too). `game.js` already lists and ticks it after `trustee` and finds `src/charge/index.js` by itself: **no line is needed there**. The module file has to exist in a build for the glob to take it, nothing more.

Files: `arena.js` (places, marks, blows), `drive.js` (the ring, up and down), `rig.js`, `rig.json`, `materials.js`, `standin.js` (body), `crystal.js` (walls, the lumps over the standpipes), `attacks.js`, `phase1..3.js`, `finale.js`, `index.js`.

## The fight
1. **Floating.** Round the ring at 7 m/s, keel 9 m. Four strings of 340. A pan the *player* has made live under a chain that is let down staggers it: keel 4 m, one string on each side (those nearest to the player) bare for 6 s. Every bar it fires itself bares the string nearest to that bar for 3 s. After the first string: one breaker locked (the one used last), and the chains lift over a pan whose brine is older than 3 s.
2. **Crystallised.** It swings in and stands across n4, n5, n6. Three tiers of 700 under crust; **any** current in the pan below takes it off for 7 s, also its own (wet n4 before the demand and `b_n7` does it). A ring of crystal every 15 s, three rings; a lump of 80 over `w_n4` and `w_n6`; n4 and n6 are dried 5 s after they were wetted. The demand comes at 9 s and every 15 s after, through every bar that is ready but `b_n5`: that would take its own crust off.
3. **Enforcement.** `pans.rain(true)`. Fuse 1080, a third at most per opening. Two patterns a round, then the board on the player's side opens and the fuse slides out, 5 s. `link_1|2` stagger it at once: 6.5 s; dead for the first 5 s and 13 s after each use.
Death 10 s: needle on the stop 2.2, rows of jars dark 2.6 to 7.4 from the top, lamps out 8.6 (`TIMES` in `finale.js`; audio is cut to them, they have not changed since). It goes on raining: whoever wants it to stop says so (`reset()` does). The wreck stands there as a collider. After a death what is broken stays broken; `run:start` forgets that.

| attack (`name`) | way out | damage (normal), `info.weapon` |
|---|---|---|
| `fire` (`bar` or `pipe`), `surge` (`pans`), `sweep` (`kind`, `pans`) | boards, bank, a jump | the works' own: 30 and 30 a second, `shock`, `by: 'charge'` |
| `bolt` (`from, to, width, still, joint`) | off the boards, or out of the lane; 0.8 s still, a dash 0.25 s before does; off the boards cover helps | 26 `charge_bolt` |
| `fix` (circle, fixed 0.8 s before; every second one ahead of whoever runs) | keep moving, and turn; a dash breaks the hold | 12 `charge_fix`, held 2.5 s |
| `ring` with `gap` | the gap | 18 `charge_bolt` |
| `strike` (circles) | keep moving | 24 `charge_strike` |
| `wall`, `crew`, `rage` | | |

## API, as section 22, plus
- `parts`, `targetParts`: `{name, phase, hp, max, alive, open, left, side, pan, ...combat target}`. `awake`, `reached`, `plate` (`'ready' | 'dead'`), `locked` (bar id), `build` (0..1 while a demand builds up), `drive` (`x, z, yaw, keel`), `crystal.up`, `stands` (its pillars).
- `over(pan, seconds)`: will a chain hang over that pan then? `stood(pan)`: seconds the brine has stood there. Both for a hint.
- `rig.at(name)`: parts, locators (`eyes, center, lamp, horn, fuse_c, keel_c, bogie, chain_1..4` (tips), `link_1|2`), any joint, any marker of `beds`; null otherwise. The markers that go with it answer with where they are now; `eyes`, `lamp`, `fuse` with the side that is turned to the player.
- `sandbox(phase)`, then `attack(name, opts)`: `fire, bolt, fix, surge, sweep, ring, strike, open, jolt, wall, crew`. Hit points: `HP` in `index.js`.
- Extra events: `charge:link {pos, link}`; `charge:part` also `fuse_1`, `fuse_2`; `charge:open.cause` is `earth | fire | pan | own | pattern | link`; `charge:fix.what` is `player | pillar | floor`; `charge:wall.guard` (a pipe) for the lumps, ids 101 and 102.
- Sounds played here: `charge_loop, _travel_loop, _fuse_loop, _horn, _servo, _meter, _bolt, _fix, _fix_hold, _chain_arc, _string_break, _drop, _wall, _tier_crack, _tier_break, _sweep, _strike_warn, _recharge, _link, _dark`, and `lightning_strike`. Not played here: `_lock`, `_surge_warn`, `_surge`, `_fuse_hit`, `_hurt`, `_die`: for audio, on the events.
- Colliders added to `beds`: `charge_hull` (kind `charge`, dynamic, goes with it), 20 `charge_wall_*` (kind `crystalwall`, surface `crystal`, dynamic).

## Tests
`npx vitest run tests/charge.fight.test.js tests/charge.dodge.test.js` (37, about a minute). `HP_PILOT=normal HP_RUNS=2 npx vitest run tests/charge.balance.test.js --reporter=verbose` for the lengths; player in `tests/charge.player.js`.
Real movement, current and robots as they were that day, 0.3 s reaction, carbine only, four runs each; seconds:

| | phase 1 | phase 2 | phase 3 | all | health at the end / lowest on the way | deaths in 4 |
|---|---|---|---|---|---|---|
| story, brine / guns | 35-60 / 51 | 36-46 / 40-55 | 49-52 / 60-62 | 122-149 / 153-166 | 100 / 77 | 0 / 0 |
| normal, brine / guns | 37-47 / 63-86 | 49-67 / 54-90 | 50-53 / 58-60 | 145-158 / 191-213 | 75-100 / 55 (brine) | 0 / 1 |
| hard, brine / guns | 44-49 / 76-96 | 57-89 / 68-84 | 44-54 / 58-60 | 149-184 / 217-237 | 75-100 / 36 | 0 / 0 |

Health comes back by itself and with the kits, so the lowest tells more than the end. It stands on the banks and gets out of every mark: a person will lose more.
Look: `dev/play.html?shot&real=charge,render,environment,convoy,player,fx&at=beds:cp_charge`, then `__game.ctx.charge.sandbox(2)`, `__game.step(60)`, `__game.draw()`.
Model: `tools/blender/run.sh tools/blender/charge/charge.py` (`--fast` skips the occlusion bake). Glass and lamps tell their parts apart by rest position: move one and its rule in `materials.js` has to move too. The crystal is `ctx.render.crystal`.

## Differs from what was asked
- **It stands (keel 0.4) in phase two as well.** The brief gave 4 m for it. Section 22, the note in `layout.js` and the markers have 4 m as the height of a stagger in phase one, and with its strings gone nothing holds it up there.
- The sweep goes by bars, two pans at a time (three at `b_n9`), as a spiral either way or crosswise, not in rows and columns: the works can only be fired by the bar.
- The surge does not go through `b_n5`. `surge` and `sweep` hurt as `shock`, `by: 'charge'`; there is no `charge_surge`.
- The board and the meter are there twice, one on each face: a frame twenty metres long cannot turn round on the ground.
- Crystal walls go when the rain comes.

## Gaps
- Never played by a person, never run on a GPU, sounds not listened to. Not run with the real ui, audio or mission. Seen in clear weather only: not in `thunderhead` or `downpour`. The death, the entrance and the swing down were run in tests, not looked at.
- Pillars that stand where it comes down are ended by setting their `t`.

## Requests
- **fx**: `station.js` spawns `charge_drop` as soon as phase 2 begins. It lands 3.2 s later, and this module spawns it there: leave it out.
- **convoy** (`src/convoy/vehicle.js`, `foreign`): count the kinds `charge` and `crystalwall` as foreign on train 10. Worked round by adding the colliders in `init()`, after the convoy has been built.
- **enemies**: `charge` and `crystalwall` are no floors, they move.
- **mission**: `start(phase)` after `run:respawn`, not `run:start`. Leave `pans.rain` and the breakers of `beds` alone during the fight.

## Requests to the lead
None: no line is needed in `game.js`.
