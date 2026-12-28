# The town (train 4) as a place: foundation

What the lead's share left for the modules: layout, buckets in the core, stand-ins, tests. Contract: section 16 of `docs/ARCHITECTURE.md` (its numbers are the real ones now).

**Requests**
- **enemies**: make grids for `trainCars(4)` (until then `nav(P)` builds one when a robot first stands there). Never build one for a platform with `def.noNav` (buckets; the player's platform can be one). `NO_FLOOR` in `nav.js` wants `front`, `barricade`, `pylon`, `boiler`, `cord`, `panel`; `pan` is non-solid ground to keep out of, like `slag`. Roofs that robots cannot reach on foot (look-outs): `house_l1` and `cafe` in halt, `house_l0`, `house_r0..r2`, `house_l1`, `house_l3`, `house_l4` in rows. Past the barricade halt is cut off from its rear.
- **convoy** (art and hazards): models are looked for as `convoy/town_<section>.glb`. `vehicle.js` treats train 4 like the yard (`isYard`), `YD + 0.085` in `buildLods` and the 4.5 m wall in `_shut` are still the yard's numbers. `convoy/index.js` hangs a grey box on every bucket: replace that line. `vents.js` picks up the `vent` markers of works and square and switches them on at every reset. In `tests/convoy.test.js` delete the line that skips train 4 once the models exist.
- **fx**: `riders.js` has 20 slots, one per platform in order. The square is platform 20 and the buckets 21 to 32, so it needs 33; otherwise nothing sticks to them.
- **player**: `movement.js` `_markSafe` skips slag; it should skip `pan` and buckets too.

**What exists**
- `src/world/layout.js`: `TD`, `BUCKET`, `CARS4` (`halt, rows, works, square`), `BUCKETS`; helpers `house`, `hollow` (a house to walk through), `parapet`, `street`, `line`, `ropes`. In `tools/blender/layout.json`: `cars4`, `buckets`, `bucket`, `townY`.
- `convoySim.js`: `setTrain(4)`, `buckets`, `put`, `move`, `onTick`.
- `src/stubs/ropeway.js`: buckets that travel, can be ridden, shot, held, cut; `Cable` (`at(s)`, `nearest(p)`). `src/stubs/convoy.js` adds `panels, pans, boilers, whistle, vents.burst` (events only, no damage). `src/stubs/paymaster.js`.

**Numbers** (metres above the street, which is `TD` = 0.4)

| what | value |
|---|---|
| low roof, high roof, parapet | 3.6, 6.8, 0.45 (arcade roofs: none) |
| awning, stall counter, crate, planter | 2.3, 1.15, 1.3, 1.15 |
| fronts, barricade, boiler house roof | 11, 5, 9 |
| doorway, panel | 1.4 x 2.4, 2.2 x 2.7 (closes the opening flush) |
| bucket tub | 1.7 x 1.0 x 1.7; top of the load 2.1 under the cable |
| cable | 5.7 to 9.9; free 1.3 either side |
| speed, spacing | 3 m/s, 12 m (square 15 m) |
| load at a `step` | exactly level with the roof, 0.45 m gap |
| buckets needed | halt 7, rows 10, works 6, square 12 (the whole pool): one section at a time |

Lines: `a` 77 m (down to 3.6 at the first roof, 6.4 over the barricade, 3.6 at the second), `b` 80 m (3.6, 6.8, 7.2 over `c`, 3.6), `c` 34 m (3.6 all the way), `d` 67 m (6.8 over the causeway, 3.6 into the boiler house, tippler), `e` and `f` 75 m (3.6 along an arcade, 7.8 across the square). Rides from step to step: `a` 9.5 s, `b` 7 s twice, `c` 4 s twice, `d` 4 to 5.5 s, `e` and `f` 18 s.

**Markers**
- `town_start`, `cp_*` (spec) and `cp_paymaster`; `gate_halt|rows|works` in front of the gates, `whistle` at the console, `skiff_halt` where the skiff comes down.
- `halt_1..13` (9 to 13 beyond the barricade), `halt_under_1..4` (the group right under line `a`: the first drop); `rows_1..20`, `rows_big_1..8` (pump square), `rows_heavy` (under line `b`), `rows_heavy_2`, `rows_sniper`, `rows_sniper_2` (high roofs); `works_1..12` (pans), `works_in_1..11` (boiler house), `works_heavy`, `_2`; `sq_1..14`, `sq_heavy`, `_2`. `<section>_wall_n`: `climb`, `<section>_air_n`: `air`.
- `breach_a1, a2, l1, c1, c2, r2` (rows), `w1, w2` (works): where a bailiff waits; `panel` is the collider, `ry` looks through it. `l1`, `r2`, `w1`, `w2` are closed rooms with no other way out.
- `cable_<line>_<i>`, `portal_<line>_in|out`, `step_<line>_on|off<n>`, `tippler_d`.
- `vent_w1..8` (3 on the causeway, 5 in the boiler house), `vent_s1..10` (a ring round the square, on the graph).
- `pm_a1..e3` floor, `pm_step_1..4` floor points where it steps up, `pm_roof_l1..5`, `pm_roof_r1..5`. `paymaster_home`, `paymaster_eye`, `hall_clock`.
- `barrel_*`, `ammo_*`, `health_*`. No barrels on the square: they would stand in the boss's way.

**Look at it**: `dev/play.html?shot&real=render,environment,convoy,player&at=halt:town_start`, then `convoy.setTrain(4)`. The real convoy module has no ropeway yet; `(await import('/src/stubs/ropeway.js')).createRopeway(ctx)` in `--eval` gives one. With `stub=convoy` it is there by itself.
**Test it**: `npx vitest run tests/town.layout.test.js tests/convoy4.test.js tests/traverse.test.js` (seconds). After any change to `layout.js`: these, then `npm run layout`.

**Known gaps**
- Pylons and fronts are the only things a rider can hit: whoever stays on a bucket to the end of a line is scraped off at the wall. That is harmless.
- When the Paymaster stands on the right arcade roof under line `e` (z 19) or the left one under `f` (z -19), it is taller than the line. It has to duck or keep off.
- Lines `e` and `f` are level with a roof only at the start; one jumps off at the far side (4.2 m, no fall damage).
- A player on the low roofs can jump onto stalls and awnings and skip parts of the rows. Meant that way.
- Not played by hand; judged by a scripted walker, a scripted real player and still pictures.
