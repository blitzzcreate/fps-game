# The Crown

Module `src/crown` (`ctx.crown`), model `crown/crown.glb` (149k triangles, 8 materials, 3.1 MB). The boss of part eleven, in `crossing`. Same shape as the Charge's API and tests, and as `stubs/crown.js`. It loads and is built on demand (`BOSSES.crown` in `parts.js`): `create()` only notes the file, the model is touched in `init()`.

Files: `arena.js` (places, what is floor, marks, blows), `drive.js` (on its chains, on its feet), `rig.js`, `rig.json`, `materials.js`, `standin.js` (body), `attacks.js`, `phase1..3.js`, `finale.js`, `index.js`.

## The fight
1. **In state.** Feet 6.5 m up, from place to place on its rail, mostly the four corners, where two gutters reach. Four ribs of 340. A spout of the *player's* into the canopy: it sags, comes down to 3.4 m, every rib bare for 7 s. After each stamp of the seal: the two nearest ribs, 3 s. From the first rib on the spout used last is locked. After it has been full it keeps to places without a gutter for 5 s. It tears cloth it wants to hang over.
2. **In person.** Walks at 2.9 m/s, 10 m from the player. Eight plates of 1020, x3, five have to go. Bare: 8 s where a stream runs over an arch that has no cloth over it, or a load lands (two plates, and 40 % off them); 5.5 s for the nearest plate after each stamp. It goes under an awning the player has let out and stands there 4 s; got twice like that, it tears the next one. A mason within 10 m closes one bare plate every 6 s.
3. **In abeyance.** `stones.deluge('crossing', 6)`: the last slab is gone after 16 s. Two patterns, then back to the altar: vacancy (1080, a third at most per opening) open 5 s. `dais_1|2`: open at once, wherever it is, 6.5 s; dead for the first 5 s and 14 s after each use.

| attack (`crown:attack.name`) | what one sees | the way out | costs |
|---|---|---|---|
| `drench` | the spout's own frame, 1.2 s | out of the ring | 10 `spout`, `by: 'crown'` |
| `writ` | five thin strips, still for 0.6 s | between two lines, a jump, cover | 16 `crown_writ` |
| `seal` | `seal_mark`, radius 6.4, 1.9 s | run | 34 `crown_seal`, the slab goes |
| `tribute` | a strip to the player, 1 s, then the pull | a dash, or anything solid between | 14 `crown_tribute` |
| `coronation` | a thin strip (ankles) and a wide one (head), opposite each other | jump the thin, crouch under the wide; a pier; the crypt | 28 `crown_sweep` |
| `hail` | circles and one gap | into the gap; in the crypt under a slab | 18 `crown_writ` |
| `shelter`, `rip`, `patch`, `home`, `crew`, `rage` | | | |

It never runs a gutter over itself, nor one that would bring a hanging saint down. Dying to dead 10 s, always over the altar. What stays: an iron ring on the lower step at 0.4,-26.7 with a chair in it, no collider; the dish on the altar is free.

## API, as section 23, plus
- `parts`, `targetParts`: `{name, phase, hp, max, alive, open, left, ...combat target}`. `broken` (plates gone), `plate` (`'ready' | 'dead'`, the dais plates), `plates` (their two targets), `locked` (spout id), `sheltered` (awning), `fooled`, `drive` (`x, z, yaw, keel`), `awake`, `reached`.
- `rig.at(name)`: parts, locators (`eyes, center, orb, horn, vacancy, seat, keel_c, foot_1..8, dais_1|2`), any joint, any marker of `crossing`; null otherwise.
- `sandbox(phase, {altar})`, then `attack(name, opts)`: `drench {spout}, writ, seal {bay}, stamp {bay}, tribute, coronation {dir}, hail {seed}, open, full, crew {type}`. Hit points: `HP` in `index.js`.
- Events beyond the contract: `crown:cloth {pos, dais}`; `crown:part` also `vacancy_1|2`; `crown:open.cause` is `stream | seal | load | altar | cloth`; `crown:canopy.state` `sag | up | torn`; `crown:gild.cause` also `mason | time`; `coronation` carries `dir, omega, arms: [{low, angle}]`.
- Its canopy is in `melt.covers` until it tears.
- Sounds played here: `crown_horn, _loop, _chain_loop, _step, _writ, _seal_warn, _seal, _canopy_sag, _canopy_tear, _rib_break, _gild, _plate_break, _tribute, _sweep, _vacancy_loop`, `awning_ping` (dais). Not here, for audio on the events: `_hurt`, `_die`.
- Effects spawned here: `seal_mark, seal_land, writ_cut, canopy_sag, canopy_tear, rib_glow, rib_break, gild_flake, gild_on, plate_melt, plate_break, tribute_line, vacancy_glow, crown_die, crown_run_off`.
- Colliders: `crown_hull_1|2` (kind `crown`, not solid, dynamic): they stop bullets only. Whoever stands where it comes down is moved out by `_aside()`.

## Tests
`npx vitest run tests/crown.fight.test.js tests/crown.dodge.test.js` (46, under a minute). `HP_PILOT=normal HP_RUNS=3 npx vitest run tests/crown.balance.test.js --reporter=verbose` for the lengths; player in `tests/crown.player.js`.
Real movement, water and robots as they were that day, 0.3 s reaction, carbine only, three runs each; seconds:

| | phase 1 | phase 2 | phase 3 | all | lowest health | deaths in 3 |
|---|---|---|---|---|---|---|
| story, rain / guns | 28-30 / 49-50 | 32-48 / 47-74 | 50-58 / 71 | 112-135 / 168-195 | 93 / 81 | 0 / 0 |
| normal, rain / guns | 30-37 / 64-66 | 35-84 / 67-91 | 49-51 / 69-70 | 123-165 / 200-227 | 44 / 20 | 0 / 0 |
| hard, rain / guns | 36-39 / 61-79 | 39-45 / 84-104 | 51-63 / 69-70 | 126-142 / 214-253 | died / died | 2 / 2 |

The way with the rain is about 20 s quicker than the Charge's with the brine, the one with the guns about as long. On hard most of the damage that kills is its robots', not its own.
Look: `dev/play.html?shot&real=crown,render,environment,convoy,player,fx&at=crossing:cp_crown`, then `__game.ctx.crown.sandbox(2)`, `__game.step(60)`, `__game.draw()`.
Model: `tools/blender/run.sh tools/blender/crown/crown.py` (`--fast` skips the occlusion bake; `--preview x.png --state in|full|salt|iron|ring --cam x,y,z`). Glow and salt tell their parts apart by rest position: move one and its rule in `materials.js` has to move too.

## Differs from what was asked
- It hangs 6.5 m up, not 7: at 7 its cross would stand in the corbels of the saints.
- The coronation is two chains thrown out to the walls, half a turn apart, not the arches themselves: with those it would only reach 6 m. The "gap" is the half turn behind each. fx `corona_sweep` is therefore not used.
- The seal also comes down on a crossing of the granite when the player stands on one; the four slabs round it are then one stage nearer to going.
- The canopy hangs out over the arches as well, so the band with its shields is seen best from phase two on.
- Two hull colliders that are not solid instead of one that is: it comes down on people, and a solid one would throw them.

## Gaps
- Never played by a person, never run on a GPU, sounds not listened to. Not run with the real ui, audio or mission. The way with the canopy full, the bare iron, the open vacancy, the death at two moments and the wreck were looked at; the entrance, the descent into phase two and the cloth of the dais plates coming down were only run in tests.
- Its feet do not look for granite: where a slab has gone, some of them stand on air for a moment.
- In the aisles only writs, tribute, the coronation and its robots reach the player.

## Requests
- **minsterart**: the two square amber plates `dais_1|2` on posts 13 and 14 are drawn here (`rig.js`, `dais()`): leave the posts bare on the side to the floor.
- **mission**: `start(phase)` after `run:respawn`, not `run:start`. Leave `stones.deluge` and the spouts of `crossing` alone during the fight; after `crown:dead` the roof stays off until a reset.
- **enemies**: `crown` is a kind of collider that moves and is no floor.
- **audio**: `crown_chain_loop`, `crown_loop` and `crown_vacancy_loop` are started and stopped here.
