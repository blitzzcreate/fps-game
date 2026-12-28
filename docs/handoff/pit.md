# Number One Pit (train 6) as a place: foundation

What the ground job left for the modules: layout, core, stand-ins, lines, tests. Contract: section 18 of `docs/ARCHITECTURE.md`; where they disagree, **Differs** below counts.

**Frames.** Every district is written with its *lowest* floor at `PD` (0.4), levels of `ST` = 4 m upwards. `def.in` is the level one comes in on (landing 1, beltroad 2, rooms 2, face 0); everybody leaves at level 0. `at[1]` = `DEPTH` = 16, 8, 0, 0, so the bottom of the pit is above the salt and nothing is ever below world y 0. World height = local + `platform.position.y`. +x right, front is -z, positions are local x,z.

**The districts**
- `landing` 30 x 48. Shaft at 0,21.7 (`CAGE`); lamp room right (`lamp_room`), store left; hall with bay `n1`; road with `n2` (shuts it 12 s); ledge, steps down on the right. Low room (level 0) under a brow of salt nobody jumps across; `n3` (keep) leads up to `bench_up`, behind it the lower road, `n4`, `gate`.
- `beltroad` 30 x 72. Ledge, long road (level 1) with belt `a` down the middle, air door z 12, crosscut with belt `b` (4 m roof, `r5` shuts the left arm), air door z -6, breaker of `a` at z -24; `r7` (keep) leads to the bypass `bench_by` (level 2), then 8 m down to `gate`. `switch_a` is behind the second door, `switch_b` in the crosscut.
- `rooms` 40 x 72. Ledge, 8 m down into a chamber, neck (`m0`, two props), pillars 3 x 4 (`pillar_<col><row>`), belt `c` on the right. `bench_l` has steps; `bench_c`, `bench_m` and the far `bench_f` (lampbox) only heaps. `m5` (keep) and `m6` lead to `bench_f`. `face_door` is on the left at x -14.
- `face` 44 x 76, roof 10 m. In by a neck at x -14. Pillars `l1..3`, `r1..3`; bays in four lanes `f1..3 | f4..6 | f7..9 | f10..12` from the back; pumps under `p1` -9,-4, `p2` 9,-4, `p3` 9,10 (two props each); `f13`; `k` over the drum. `bench_r` has steps, `bench_l` a keep bay (`f2`). Belt `d` in the middle, `e` across the front (z -26). Machine: chocks z -33.5..-31.5, `cowl` and `shearer` z -30.6..-28.5.

**Data**
- `bays`: as in section 18 plus `floor`, `side` (where the bench lies), `bare` (leaves no fall: only `k`). `def.climb`: benches that only a heap gives. `def.main`: `{on, box}` at the start (rooms off; no box in the face).
- `belts`: `dir 1` runs from `pts[0]` to the last point, and **the breaker is always at the last point; robots ride in there, against it (dir -1)**. So `set(…, -1)` brings them, reversing feeds them to it. Only `e` has no breaker, its robots come in at `pts[0]` (dir 1). `b` starts at -1, the rest at 1. `portal_<belt>_in|_feed` and the `belt` markers carry the `dir` they need.
- Falls `fall_1..n`: 4 loose heaps (face 6), then one in place per keep bay, one block per road (`def.bay`, `def.road`). Loose ones are moved to the bay.
- Constants, also in `layout.json` (`pitY, depth, belt, roof, cage, cars6`): `BELT`, `ROOF` (all times, sizes and damages), `CAGE`.

**Core**
- Belt = collider with `def.along`; whoever drives it writes `collider.speed` (signed m/s) from `convoy.onTick`. `moveBody` carries bodies exactly at any frame rate; `body.vel` is relative to the belt, `body.belt` is the collider, `body.beltVel` its world velocity. **Robots do not use `moveBody`**: ask `platform.beltAt(localFeet)` and add `along * speed`.
- **Never enable a solid collider round a body**: push first, in the same tick. Lowering one is fine. `fall` is the only `dynamic` kind the player can climb.
- `src/core/lamp.js`: `player.lamp, setLamp, giveLamp, lastShot, dark`; reset takes the lamp away. D-pad down is also the second gun: with a lamp it is the lamp.
- `ctx.numberone` ticks after `chairman`. The districts are the last four of `physics.platforms` (55 to 58).

**Markers**
- `pit_start` (on the cage), `cp_landing(_mid)`, `cp_beltroad(_mid|_big)`, `cp_rooms(_mid|_big)`, `cp_face`, `cp_numberone`, `gate_<district>` (three), `lamp_room`, `main_<district>`, `switch_<belt>`, `signal`, `cage_top|bottom`.
- `plate_<prop>`, `heap_<bay>`, `ride_<belt>_<on|off><n>`, `lamp_n` (main), `lamp_own_n` (burn by themselves), `cam_<district>(_2)`.
- Enemies: `landing_1..6, _under_1..4 (n1), _low_1..6, _up_1..2, _big_1..5, _under_n4_, _heavy`; `beltroad_1..6, _under_ (r1), _cross_1..7, _under_r4_, _foot_1..5, _up_1..3, _big_1..6, _under_r8_, _heavy(_2)`; `rooms_1..12, _under_ (m1), _under_m4_, _up_1..8, _big_1..12, _under_m6_, _heavy(_2)`; `face_1..10, _up_1..6, _heavy(_2)`. `_hatch_n` is `climb`, `_drop_n` `drop` (`from`), `_air_n`, `_belt_n` type `belt` (beltroad a, b; rooms c; face d, d, e).
- `numberone_home|_eye|_drum`, `shearer_rail_a|b`, `boom_l|r`, `pump_1..3` (type `governor`), `king_prop`.

**Stand-ins.** `stubs/pit.js` does `props, belts, lights, cage, bell, subside` for real, damage and events included. `stubs/enemies.js` takes `{belt}` (steps off after 6 m). More than section 18 asks: `props.cut(platform, bay, by)` (hewer), `belts.reset()`, `cage.hide()`, event `subside {strength, seconds}`. `fall:clear` comes when the slump begins; the bay is then `clearing` for 2 s.

**Look**: `dev/play.html?shot&stub=convoy,environment,render&at=rooms:cp_rooms` (`&yaw= &pitch=`). **Test**: `npx vitest run tests/pit.layout.test.js tests/convoy6.test.js` (seconds), after any change to `layout.js` also `npm run layout`.

**Differs from section 18**
- Floors: `PD` is the lowest floor of each frame, not the landing's; steps between districts are as written. Under an air door there are 2.1 m over the belt (1.5 would mean crouching). `face_door` is at x -14. The left bench of the face can be reached from a pump too.
- One breaker per belt (`b`, `c` have one as well). `k` leaves no heap. The lamp's pad button is shared.
- 44 new lines (37 spoken, 7 signals). `PIT` lines have `bells: [3]` or `[2, 2]` (strokes per group), `count: false` (uneven), `slow: true`.

**Known gaps.** Never played by hand: scripted walkers, the real player module under script, a few grey screenshots. Belts split the road for heavies (beltroad); in the face they go round the front end of `d`.

**Requests**
- **hazards** (`src/convoy/pit`): replace `stubs/pit.js` shape for shape; keep `settle`'s order (push, then enable) and its test. Only `cage` may use `lift_1`.
- **pit art**: `arch`, `duct`, `flaps`, `breaker` are not solid, for you to dress. Delete the train 6 line in `tests/convoy.test.js`. Leave props, falls, `cowl`, `shearer`, pumps, doors out of the static mesh (`dynamic`).
- **enemies**: the grid already covers every marker, but it walks on belts and through air doors: forbid that. `NO_FLOOR` wants `rib, prop, fall, bulkhead, chock, lamprack, switchbox, lampbox, cagegate, pump`. Treat enabled `fall`s as obstacles.
- **numberone**: switch `cowl` off and `shearer` on yourself (push the player out first). Pumps are `dynamic`: switch them off when broken.
- **environment, render**: unknown biome, weather and grade names must exist before the mission asks. `lights.lamps(id)` gives positions; `lamp_own_*` always burn.
- **fx**: `SLOTS` in `riders.js` must be at least 59 (56 now); then undo the subtraction in `tests/fx.office.test.js`.
- **audio**: voice the 44 lines, then delete `unspoken` in `tests/audio.test.js`.
- **ui**: label action `lamp` (T, d-pad down) in `keyboard.js`, `dom.js`; then take `lamp` out of the two exceptions in `tests/ui.test.js`.
- **mission**: doors start shut; `giveLamp()` at `lamp_room` and again on every respawn past it; `belts.setActive` per district; run belts at -1 before spawning with `{belt}`.
