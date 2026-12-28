# Head Office (train 5) as a place: foundation

What the ground job left for the modules: layout, core, stand-ins, tests. Contract: section 17 of `docs/ARCHITECTURE.md`; where the data differs, **Differs** below counts.

**Frames.** Every hall is written with its floor at `HD` (0.4); the platform itself is lifted: `at[1]` = `RISE` = lobby 0, records 12, counting 24, boardroom 40. World height = local + `platform.position.y`. Never assume `position.y` is 0. Levels below are storeys (`ST` = 4 m): F (floor), G1..G4. +x right, front is -z, positions are local x,z.

**Requests**
- **enemies**: `LV = 4` in `nav.js` is too few floors: counting has five plus desk tops. With 4 there is no grid on its G4 (6 of 12 `counting_big` markers and `counting_heavy_3` have no floor); with 7 every marker is on the grid. `NO_FLOOR` wants `hallwall, window, ceiling, balustrade, stack, hoistframe, chair, drawer, wreck`. Bays are `dynamic`, so the grid sees no floor there: count them as floor when near level 0. Make grids for `trainCars(5)`, none for `noNav`.
- **fx**: `riders.js` has 34 slots by order in `physics.platforms`. Buckets are 21-32, the halls 33-36, cars and weights 37-54: it needs 55.
- **convoy**: `vehicle.js` looks for `convoy/yard_<hall>` (only train 4 is told apart). In `tests/convoy.test.js` delete the line that skips train 5 once the models exist. `hoists`, `stacks`, `bays`, `drawers`, `gavel`, `blinds` are not in the real module yet.
- **environment, ui, audio**: anything that asks `train === 4` or `>= 3` meets 5 now. All modules boot for real beside the tower without an error (tested), but they treat it as nothing in particular.

**The halls**
- `lobby` 30 x 48. Enquiries desk in the middle of the floor (z 8), hoist `a` at 0,-8, front gallery behind it on G1 and G3. G1 on three sides; steps F-G1 back left, G1-G2 on the right. G2: both sides, a strip along the front wall and a bare bridge out to the hoist. G3 only by car `a` or its weight (left of it): door in the front wall. Lesson: ride to G1 or G2, `lobby_under_*` gather at the pit, drop the car on them, then ride to the top.
- `records` 30 x 64. Back: reading room, `b` at -8.9,18 (F, G1, G2). Middle: two banks of three rolling stacks (z 4.5..10.5 and -10.5..-4.5) with a safe lane between; way round under the left gallery past the first bank and under the right past the second. Front: the big floor fight, `c` at 1.4,-20.5. Steps F-G1 back right and front right (x 7.5), G1-G2 on the right. G2 front is behind glass. Lesson at `c`: from G1 step onto its weight while the car hangs one storey up, shoot the plate, arrive on G3.
- `counting` 34 x 64, G1..G4 round a well. Paternoster `d` in the middle (up at x -1, down at x 1) calls at bridges on G1, G2, G3. `e` right front 9,-17 (all levels), `f` left back -9,12 (F, G1, G2, G4). Steps F-G1 back, G1-G2 right, G2-G3 left. G4 (door) only by `e`, `f` or their weights; both weights go F to G4.
- `boardroom` 44 x 76, ceiling 14. Table z -17..20.6, dais from z -24.6, Chair z -35.6..-30.4. Galleries on G1 both sides, a box on each side at G2 (z -2..8). No steps at all. `g`, `h` at ∓14.5,2; `j` at 0,-21.5. Governors stand in the pits, so those cars stay above (G1, G2). Way up from the floor: the **weight**. It is down when its car is at the top; it rises to G1 by itself, to G2 when the car is dropped.

**Hoist data** `{id, kind, x, z, y0, y1, stops, speed, dwell, weight: [dx, dz], weightTop, open}`. `y0` is the pit where a dropped car lands. Service runs from `stops[0]` to `stops.at(-1)` (= `y1`). **Top of the weight = `weightTop - (y - y0)`, always** (`weightY` in `stubs/hoists.js`). `open`: sides of the car without a rail.

**Constants** (`layout.js`, in `layout.json` as `officeY, storey, rise, lift, bay, cars5, lifts`)
- `LIFT`: car 2.4, floor 0.3, pater 1.6, weight [1.4 x, 1.2 high, 0.8 z], clear 0.3, weightClear 0.4, speed 3, dwell 2.5, launch 14, wind 2, lie 12, strike 1.9, wreck 1.4, paternoster 1.2 m/s every 4 m, turning 1 m above the last floor. Pool 12 cars, 6 weights; counting uses 10 and 2.
- `BAY`: min -1, max 1.1 (more could not be jumped), thick 2. Bays `bay_<l|r><1..6 from the back><a inner|b outer>`, 4.6 x 6 m; `def.bays`, `def.lanes`.
- `drawer_<l|r><1..4>` at z 19, 11, -6, -12; `lane` is the x it reaches. **Lengthen the box from the wall**, then nothing is ever behind it.
- `stack_<a|b><1..3>`: `aisle`, `dir`, `stroke` (2.15). Fixed gables, back and roof close the gap behind a stack.
- Heights: balustrade 1.0, desk/counter 1.15, slab 0.4, cabinets 3.6, towers 12, stacks 3.16, doors 4.4 x 3.2 in the middle.

**Core**
- `convoy.lifts`, `get('lift_3')`, `put(id, x, y, z, {w: LIFT.pater})`, `move`, `hide`, `onTick`. `convoy.pooled` = buckets + lifts. Origin of car and weight: the middle of the surface one stands on. Plate: marker `plate`, 0.55 below it.
- Rules in `physics.js` for platforms with `def.lift`: a rider goes along exactly at any speed and frame rate; one that shoots up from below picks people up; one that settles on somebody slides them out sideways (6 m/s); one that falls faster than 4 m/s goes *through* people (`_through`), so **the hazard must hurt and knock aside**; leaning out under a gallery edge slides one back in.
- **Never enable a solid collider round a body**: it can be pushed through the floor. The stand-in makes the `wreck` solid only when the player is out of the pit.
- When a weight stops dead its rider stops with it. Jumping while it rises gives 14 + 7.2 m/s, about 11 m: the ceilings hold (tested).
- `game.teleport` (and `&at=`) brings the right train on stage by itself. `ctx.chairman` ticks after `paymaster`. New `SURFACES`: marble, lino, carpet, and `paper` for cabinets, stacks, drawers.

**Markers**
- `office_start`, `cp_lobby`, `_mid` (G2), `cp_records`, `_mid`, `cp_counting`, `_mid` (G2), `_big` (G3), `cp_boardroom`, `cp_chairman`; `gate_<hall>` (three halls), `gavel`.
- `stop_<hoist>_<on|off><level>` for cars, `stop_<hoist>_w<on|off><level>` for weights, `stop_d_down3|down0`. `hoist_*`, `motor_*`, `aisle_*`.
- Enemies: `lobby_1..8`, `_under_1..4`, `_up_1..7`, `_top_1..5`, `_heavy(_2)`; `records_1..10`, `_up_1..8`, `_big_1..11`, `_under_1..4` (hoist c), `_top_1..5`, `_heavy(_2,_3)`; `counting_1..12`, `_up_1..11`, `_big_1..12` (G3, G4), `_under_1..4` (e), `_under_f_1..4`, `_heavy(_2,_3)`; `board_1..10`, `_up_1..8`, `_heavy(_2)`. `<id>_hatch_n` is `climb`, `<id>_drop_n` is `drop` (`from`: hatch height), `<id>_air_n`.
- `chairman_home`, `_eye`, `_seal`, `hand_rail_<l|r>_<a|b>`, `governor_<g|h|j>`, `clock_<hall>`, `lamp_n` (type `light`), `cam_<hall>`, `cam_<hall>_2` (with `look`).

**Stand-ins.** `stubs/hoists.js` does the whole hoists API, damage included; `send` only carries `cargo`. In all objects `hoist` is the entry of `list` (like `bucket.line`). A wound-back car returns to its *top* stop. `stubs/office.js`: stacks roll, squeeze and hurt; bays and drawers move, hit and send events; gavel, blinds. `stubs/enemies.js` takes `{hoist}`.

**Look at it**: `dev/play.html?shot&stub=convoy&at=lobby:cp_lobby` (`&yaw= &pitch=`; also `records:cp_records`, `counting:cp_counting`, `boardroom:cp_boardroom`). Overview, as `--eval` of `tools/shot.mjs page`:
`const g=__game,P=g.ctx.convoy.get('lobby'),m=P.marker('cam_lobby'),w=(a)=>P.toWorld(new THREE.Vector3(...a)),R=g.ctx.cameraRig;R.override((d,o)=>{R.lookAt(o,w(m.p),w(m.look));o.fov=70});g.ctx.convoyArt.hoists.setActive('lobby');g.step(60);g.draw()`
**Test it**: `npx vitest run tests/office.layout.test.js tests/convoy5.test.js` (seconds). After any change to `layout.js` these, then `npm run layout`.

**Differs from section 17**
- `weightTop` is new, and `c`, `g`, `h`, `j` do not serve the pit. Otherwise the top of Records could be ridden to, and a car would stand on its governor. `c` runs at 2 m/s with 3 s dwell: a jump off a car rising at 3 m/s reaches 4.45 m, a whole storey. The weight of `c` is ridden from G1, not from the floor.
- `f` does not stop on G3 (no gallery there). `j` has no landing: one jumps down. The boardroom has boxes at +8, two bare bridges have no balustrade, some G2/G3 edges have glass screens (`window`, `part: 'screen'`) instead.
- The table halves are `dynamic`; `table_head` with `gavel_block` stays put.

**Known gaps**
- A wreck (1.4 m) lets one climb from F to G1 for 12 s. It is the hoist's doing; left in.
- Never looked at in a browser and not played by hand: judged by scripted walkers, the real player module under script, and the layout tests.
