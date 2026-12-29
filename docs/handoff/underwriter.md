# The Underwriter

Module `src/underwriter` (`ctx.underwriter`), model `underwriter/underwriter.glb` (130k triangles, 7 materials: mast and jib, beam with ends that run out, rods, yokes, links, pans, lantern, seal, works and leaves of the four belly doors, eight blocks). The boss of part seven, on the trim deck and once from Lark's skiff. Same shape as Number One's API and tests. The deck and the platforms never tilt.

## The fight
1. **Assessment.** The pans set blocks down (they stay as cover, eight at most, never in a jet's lane or a landing), sweep lanes, and wax falls from the kettle. Four links of 500. A jet of `c1`/`c3` brings the left pan down, `c2`/`c4` the right one: 0.8 s, then it lies on its mark for 5 s with both links open while the other goes up. By guns: 3 s after every block. After the first link it locks the panels of one side for 12 s, then of the other; with one pan left that side is locked 11 s and free 8 s. Drudges, then riggers, then an adjuster.
2. **Deductions.** Lark comes up at `bow_r`, waits, and flies `orbit` once the player has stood on her for 0.7 s. She slows to 4.2 m/s where a door can be seen, 10 elsewhere. A door (600) opens for 3.5 s when she is in sight of it, again after 2.2 s if she still is; the jet of its flank cell takes the leaves off for good and a quarter of its health. Nobody aboard for 20 s: the beam goes right across the deck, again every 8 s or so. Left behind on the deck: after 2 s she comes back. At the end she puts in at the nearer landing, and leaves when the player is off.
3. **Settlement.** The lantern comes down to the front. Two patterns a round, then the seal (2100, a third at most per opening) is open for 5 s. A jet of `c3` or `c4` by the player staggers it at once: 6.5 s. Those two are locked for the first 5 s, while it is staggered, and 13 s after such a jet.
Death 10.2 s: beam swings, lamps out one a second from 0.8, level at 7.6 (`writer_level`), last drop at 8.5. After a death what is broken stays broken and the rest keeps its damage; `run:start` forgets that.

| attack (`name`) | way out | damage (normal), `info.weapon` |
|---|---|---|
| `block` (circle, fixed 0.7 s before) | keep moving | 28, `underwriter_block` |
| `sweep` (lane down the line of sight, from in front, fixed 0.9 s before; two edge lines: goes over at 1.2 m) | slide or crouch, step off, other level | 26, `underwriter_sweep` |
| `beam`, phase 3 (two in turn; filled lane: low, jump it; edge lines: high, get under it) | as said, or step off | 26, `underwriter_beam` |
| `stamp` (circles, then hot 3 s) | keep moving | 18, then 6 every 0.5 s: `underwriter_stamp`, `_wax`, type `fire` |
| `stamp` with `ring: true, gap` | the one gap, in front of the player where there is room | 24, `underwriter_stamp` |
| `fan` (five lines from the lantern) | between two lines, or cover | 9 a slug, `underwriter_wax` |
| `vents` (`cell`, `rect`; one lane at a time, 1.2 s) | leave the lane | over the side |
| `fan` with `skiff: true, gap` | the gap; down behind the plates if it is not too steep | 8 a slug |
| `beam` with `skiff: true, half` | the other half of her deck | 24, `underwriter_beam` |
| `beam` with `rake: true` | on board | 30 |
| `doors`, `crew`, `open` (`cause: 'pattern' \| 'gas'`), `rage` | | |

Whoever has just been put back by Lark cannot be hurt by it for 2.5 s, and no lane is let out at them. It never vents `c3`, and `c4` only at somebody who stands in its lane.

## API, as section 19, plus
- `awake`, `reached`, `links`, `doors` (`{hp, max, alive, open, free}`), `sealLeft`, `tipping` (`'l' | 'r' | null`), `locks`, `temper` 0..3, `left` (seconds Lark has waited).
- `rig.at(name)`: the parts, `eyes, center, horn, top, under, wax, tip_l|r, hook_l|r, pan_l|r`, or any joint of `rig.json`.
- `sandbox(phase)`, then `attack(name, opts)`: `block, sweep, stamp, fan, vents, beam, ring, open, doors, tip, broadside, deckBeam, rake, crew`. Hit points: `HP` in `index.js`.

## Events
As section 19; parts `link_l1|l2|r1|r2`, `door_1..4`, `seal_1`, `seal_2`. `open` has time Infinity for a door that has lost its leaves. `tip` is sent as the pan starts to fall. In phase 2 it also sends `skiff:dock` at the two landings.
Spawned here: marks (wax crimson), `ballast_drop, pan_slam, block_burst, wax_stamp, wax_pool, wax_drip, beam_wake, muzzle_blister, link_burst, door_burst, lantern_open, lamp_wax_die, cell_sag, spark_shower, smoke_column`, projectiles `saltblock` and `wax`.
**Sounds played here**: `writer_loop, _beam_loop, _servo, _block` (as it leaves the pan), `_wax_hiss, _pan_slam, _pan_fall, _lantern_down, _horn` (in `enter`), `_level`. The rest is for audio to answer.

## Tests
`npx vitest run tests/underwriter.fight.test.js tests/underwriter.dodge.test.js` (47, under a minute). `HP_PILOT=normal HP_RUNS=3 npx vitest run tests/underwriter.balance.test.js --reporter=verbose` for the lengths; player in `tests/underwriter.player.js`.
Real movement, 0.3 s reaction, carbine only, real ship and robots as they were that day; seconds in the phase, three runs each:

| | phase 1 | phase 2 | phase 3 | all | deaths in runs |
|---|---|---|---|---|---|
| story, gas / guns | 38 / 52 | 46-48 / 69 | 63-67 / 99 | 148-151 / 219 | 0 / 0 |
| normal, gas / guns | 33 / 72-79 | 55-59 / 74 | 81-84 / 99 | 169-175 / 245-252 | 0 / 0 |
| hard, gas / guns | 39-40 / 79-83 | 61-63 / 109 | 83-86 / 98 | 185-187 / 286-290 | 0 / 1 |

Look: `dev/play.html?shot&stub=mission,ui,enemies,audio&at=bow:cp_underwriter`, then `__game.ctx.underwriter.sandbox(3).attack('open')`.
Model: `tools/blender/run.sh tools/blender/underwriter/underwriter.py` (`--fast` skips the occlusion bake). The lamp material tells its parts apart by rest position: move a lamp and its rule in `materials.js` has to move too.

## Differs from section 19
- **`skiff.fly('orbit')` from a landing jumps** and leaves the player in the air. So `ferry.js` flies her between landing and orbit itself (state `holding`, writing `skiff.pos`), round the hull.
- In phase 3 the low and high sweeps are made by the bare hooks along a lane, not by the beam itself: a rigid beam at knee height would go through the blocks of the layout.
- No gusts on the deck. Under a gallery wax drips through the grating instead of a block.
- Slugs aimed at the skiff move with her, so that what is marked on her deck is what is hit.

## Gaps
- Never played by a person, never run on a GPU, sounds not listened to. The scripted player always jumps and ducks in time and never went over the side by itself.
- Rods pass through galleries, drums and robots. Fans leave out stretches of the orbit where nothing it has can see her from above.
- The crimson was looked at beside a drudge at about 20 m in `nightfall` only, where the two are easy to tell apart; not in `dusk`.
- `writer_open` for the shutter in phase 3, and what fx does with a `wax` projectile of `data.blob`, were not looked at.

## After integration
`beam_wake` hangs on the bare hook in `deckBeam` and `rake` too. The interface's bar was run against the real module: links, doors, seal, the lean on `tip` and the amber while open are right. Crimson beside drudges was looked at in `dusk` and `nightfall`, at 7 and at 25 m: clearly apart. `h2` reads the right way round.

## Requests
- **lead**: a way for `fly()` to start from a landing without a jump would let `ferry.js` shrink.
- **mission**: `start(phase)` after `run:respawn`, not `run:start`. For `underwriter_2` either put the player on the skiff first (any landing) or on the deck; both work. Do not give the skiff orders during phase 2.
