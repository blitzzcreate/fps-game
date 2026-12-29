# The Underwriter (train 7) as a place: foundation

What the ground job left for the modules: layout, core, stand-ins, lines, tests. Contract: section 19 of `docs/ARCHITECTURE.md`; for places and numbers this note and `layout.js` count.

**Frames.** Every section is written with its lowest floor at `AD` (0.4), levels of `ST` = 4 m. `at[1]` = `LOFT` = 400, 400, 444, 432: true height over the town, whose street is world y 0. +x right, front (nose) is -z, positions here are local x,z. World = local + `platform.position` (z 80, 20, -52, -126). `ry` as everywhere: 0 looks to -z, 90 to -x. A `deck` is a grating 0.3 m thick with nothing under it.

**The sections**
- `stern` 44 x 48. `stage` x -8..8, z 10..23.4, skiff on the right at z 16. `bridge` 4 m wide to z -6, lane of `s1` z -4..4 towards +x (panel on the face towards the stage). `porch` x -9..9 to z -23.4, lane of `s2` z -15..-11 towards +x; `s2` fills the ring at z -21.4..-18. Gate at z -24.
- `keel` 44 x 72, shell inside at x +-15.2, height 12.8. `walk_1`, `cross_1` (lane of `k1` z 12..16 towards -x), ring with `k1` z 5..9, `floor_b` x -9..9, z -10..3 (lane of `k2` z -4..0.2 towards +x). Netting `net_k2` x -7.5, z 0.4 to -4.5, up to `gallery_l` (level 1, x -13..-6, z -4.5..-25); its ring with `k3` z -16..-12, lane of `k3` z -11.6..-7.8 towards -x. `ladder_1` down to `floor_c` x -10..10, z -24..-35.4. Riser `k4` x 4.6..7.8, z -31..-27.8 up to `gallery_r` (x 9..15.2); its panel is on `post_k4`, to be shot from the grating. `side_door` at x 15.4, z -30, `landing_out` x 15.6..19.4.
- `back` 52 x 72. `spine_1` x -4..4, z 36..-8, `wing_in` on the right z 26..34 (skiff at z 30), `wing_a` right and `wing_l` left z -8..0 (skiff at z -4), nothing from z -8 to -24, `deck_c` x -13..13, z -24..-35.4 (skiff at z -28). Gusts `w1` z 18..23, `w2` z -7..-1, `w3` over the gap, `w4` z -26.6..-24.4 (from the right, the others from the left). `b1` z 2..7 right across, lane z 9..13 towards -x; `b2` has no collider, lane z -34.6..-31 towards +x. Canvas from x 4 outwards, falling away; overboard from about x 11.5.
- `bow` 52 x 76. `ledge` (level 3) z 31..37.4, floor x -20.2..20.2. Drums of 3 m radius, 7 m high: `c1` -13,14, `c2` 13,22, `c3` -13,-26, `c4` 13,-17; slack they are heaps of 1.2 m. Lanes 4 m wide along x at the drum's z, away from the drum and out over the far edge. Galleries level 1 z -8..4, x +-14.6..20.2, steps behind them. Mast z -37..-31, `settle_valve` 7,-36.4. Head comes down at 0,-21.5; `c3` and `c4` blow across it. Openings in the coaming: at the four lanes and at z 6.5..10.5 (skiff `bow_r`, `bow_l`).

**Skiff** (`src/world/skiff.js`, `SKIFF`). Routes are in the world. `approach` is about 640 m long, 75 s without the holds; holds at 12 to 17 m from the blisters. She brakes and pulls away by herself; `go()` after every hold. `serve()` puts her at the landing nearer the player at once, so call it out of sight or on arrival. Resolving `false` means another order came.
**Overboard** (`src/core/overboard.js`). `p.fallLine(pos)` is the height that counts. Over the skiff's deck nobody is ever lost. A teleport, a respawn or a mount drops it cleanly. In a cutscene nobody goes over.
**Draughts** (`src/core/draught.js`). `add()` once at boot, then write `speed` and `by`. Shelter: something solid within `reach` upwind at 62 % of the body's height (so a rail or a 0.8 m block shelters only who crouches), for a jet anything between body and valve.

**Markers**
- `stern_start`, `cp_stern(_mid)`, `cp_keel(_mid|_big)`, `cp_back(_mid|_big)`, `cp_bow`, `cp_underwriter`, `gate_<section>` (three; the keel's is the side door), `dock_<station>`, `settle`, `panel_<cell>(_2)`, `valve_<cell>`, `cam_<section>(_2)`; on the skiff `skiff_start`, `catch`, `pilot`, `skiff_ammo`, `skiff_health`.
- Enemies: `stern_1..7, _lane_1..4 (s1), _porch_1..4 (s2), _heavy(_2)`; `keel_1..8, _lane_1..4 (k1), _lane_k2_1..4, _up_1..6 (galleries), _big_1..7, _heavy(_2|_3)`; `back_1..9, _lane_1..4 (b1), _gust_1..4 (w1), _big_1..8, _heavy(_2|_3)`; `bow_1..11, _up_1..4, _heavy(_2|_3)`. `_hatch_n` is `climb`, `_drop_n` `drop` (`from`), `_air_n`.
- `anchor_n`, `rack_n`, `streamer_n`, `gauge_n`, `ballast_1..4` (`back`), `lamp_n`; `underwriter_home|_eye|_head`, `beam_pivot`, `pan_l|r`, `door_1..4` (type `governor`).

**Stand-ins.** `stubs/air.js` does `cells, gusts, ballast, blisters, settle` for real, except that its blisters do not shoot and nothing is drawn. The real convoy module runs it too for now (`src/convoy/air/index.js` is a placeholder), so the ship can be played with real modules from the first day. `shipart.js`, `skiffart.js` are empty shells that `src/convoy/index.js` already builds, updates and resets.

**Look**: `dev/play.html?shot&stub=convoy,environment,render&at=keel:cp_keel` (`&yaw= &pitch=`). **Test**: `npx vitest run tests/air.layout.test.js tests/convoy7.test.js` (10 s), after any change to `layout.js` also `npm run layout`.

**Known gaps.** Never played by hand: a scripted walker with the real player module goes from the skiff to the valve. The skiff passes the hull at 6 m or more, checked against boxes and the round body, not against art. `body.push` moves only the player.

**After integration.** A teleport forgets `lastDeck`, so whoever is put off the skiff while she is hidden in the same tick is not overboard. `fly()` still puts her at the beginning of the route at once; the boss's way round that (`ferry.js`, writing `skiff.pos` while she is `holding`) was measured with the real player on her: carried without a gap, 0.36 m a tick at most. The requests below have been met.

**Requests**
- **hazards**: replace what is behind `Air` shape for shape; keep the rule that a cell never fills where the player stands, and its tests. Do not touch robots when `ctx.enemies.drifts`.
- **ship art**: delete the train 7 line in `tests/convoy.test.js`. Leave cells, nets, panels, blisters, doors and gates out of the static mesh. The boxes `hull_*` only stop bullets; the hull one sees is yours, out to tail and nose.
- **enemies**: `NO_FLOOR` wants `cell, net, ring, hull, canvas, rack, screen, coaming, valvebox, cowl`; `net` is walkable while enabled. The grid already covers every marker.
- **fx**: slots in `riders.js` (section 19), then undo the subtraction in `tests/fx.office.test.js`.
- **audio**: voice the 52 lines, then delete `unspoken` in `tests/audio.test.js`.
- **environment, render**: the biomes, weathers and grades of section 19 must exist before the mission asks.
- **mission**: doors start shut; the skiff is hidden after every `setTrain` and reset.
