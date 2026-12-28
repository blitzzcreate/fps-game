# Basin Nine (train 4) as a place: art handoff

**Requests**
- **hazards**: when a line is cut the whole cable disappears at once (`ropes.js`). If the slack should be seen running out, say where it has got to (`line.cutAt`), and I can draw it.
- **mission**: keep cameras off the far side of the fronts: there are roofs 4 m deep and then blank backs.

**What exists**
- `public/assets/models/convoy/town_{halt,rows,works,square}.glb`: `tools/blender/convoy/town.py <section> [--fast]`, built from `cars4`. `tkit.py` is the kit (docstring first): `Face` (a wall that collects openings), `House` (block or hollow, finds its neighbours by itself), `fronts`, `block`, `rear`, `stall`, `canopy`, `planter`, `sacks`, `packing`, `flight`, `washing`, `pylon`, `bracket`, `hoods`, `town_gate`, `panel`, `heaps`.
- `town_bucket.glb` (`town_bucket.py`, 1.8k triangles): `JOINT_tub` (local X, top towards +Z), `load`, `plate`, `plate_box` (the amber housing; folded away while the player rides that bucket, it hangs at eye height). Under the salt is a grating at the old height.
- `town_tex.py`: `town_{block,plaster,sett,flag,brick}_*.webp` (Poly Haven, CC0) and the atlas `town_signs.webp` with `town_signs.json`. The timber texture is the yard's.
- `src/convoy/townmat.js`: materials. `M_t_wall` (salt block or limewash, painted dado), `M_t_paving` (setts or flagstones, salt in the joints, damp), `M_t_canvas` (striped or plain, swings), `M_t_brine`, `M_t_brick`, `M_t_wood`, paints. `townGlobals`: time, wind, `uBoil` (follows `boilers.pressure`).
- `src/convoy/ropes.js`: cables (drawn from the layout's `lines`, strands move with `line.v`), sheaves, pylon and portal lamps (`line.lamp`), the buckets' model.
- `src/convoy/shutters.js`: on `boilers:vent` the shutters of square, halt and rows go up in that order (2 to 6 s, 7 to 12 s, 8.6 to 18.5 s), timed to `steamGoes`; a reset or another train puts them down. When is baked into the models (`WAVE` in `tkit.py`: changing it means a rebuild), the lifting is done by `M_t_shutter`. Pay hall, works and doors stay shut. Also `convoyArt.shutters.open()`, `.time`.

**Names**
- `DYN_gate`, `DYN_works_door`, `DYN_heap_1..3` follow their colliders. `panel_*` (extras `own: 1`) is visible while its collider is enabled.
- `JOINT_cord`, `whistle_top` (locator), `LIGHT_whistle`, `LIGHT_hall_l/r`, `LIGHT_gate_l/r`, `LIGHT_pylon_<line>_<i>`, `LIGHT_portal_<line>_in|out`, `LIGHT_vent_*`. Lamp colour `ink` is Head Office's blue; the other door lamps are `LIGHT_l<n>`.
- `EMIT_steam_*` at pans, valves and boiler stacks; `EMIT_smoke_*` at stovepipes.
- Nodes `soft_<n>` (leaves, washing) are not in the bullet mesh. Surfaces `plaster`, `paving`, `wood`, `brick` come from the models.

**Shape**
- Fronts are drawn 7.05 to 8.3 m above the street (7.9 between sections, higher where a line goes through); the collider goes on to 11 m unseen. A test holds them above 7 m and without gaps.
- The wall between two sections is modelled from both sides: its front by its own section, its back by the next one (`rear`).
- Nothing without a collider is thicker than a hand below head height, except things against a wall (up to 0.3 m: benches, pots, frames). Portal mouths are dark for 3.6 m.

**How it stays cheap**: as the yard. Cut in 2 or 3 pieces along Z; full within 6 m, coarse from 40 m, small parts from 14 m. With a gate shut and the camera below 7.9 m the section behind it is coarsest, without floor, timber and canvas.

**Numbers** (taken before the shutters, which add one draw a piece): quality high; render, environment (with its far scenery), convoy, player and FX real, ropeway running, no robots. Calls / thousand triangles; "this" and "others" include shadows.

| standing | whole frame | this section | of it shadows | other sections | rope and buckets | environment |
|---|---|---|---|---|---|---|
| halt, street | 216 / 368 | 37 / 124 | 13 / 44 | 72 / 90 | 40 / 40 | 18 / 57 |
| halt, roof | 218 / 457 | 36 / 128 | 13 / 44 | 72 / 90 | 39 / 40 | 20 / 133 |
| halt, bucket | 220 / 474 | 35 / 145 | 14 / 47 | 74 / 91 | 40 / 40 | 20 / 133 |
| rows, street | 224 / 448 | 69 / 207 | 32 / 85 | 45 / 85 | 46 / 45 | 19 / 57 |
| rows, high roof | 272 / 581 | 70 / 208 | 31 / 84 | 87 / 134 | 47 / 47 | 21 / 133 |
| rows, bucket | 265 / 538 | 61 / 163 | 33 / 83 | 89 / 137 | 49 / 50 | 21 / 133 |
| works, street | 187 / 372 | 53 / 151 | 13 / 56 | 38 / 80 | 35 / 31 | 19 / 57 |
| works, walkway | 174 / 457 | 53 / 176 | 12 / 55 | 29 / 67 | 29 / 27 | 21 / 133 |
| works, bucket | 163 / 405 | 48 / 143 | 12 / 55 | 25 / 58 | 29 / 27 | 21 / 133 |
| square, street | 153 / 332 | 42 / 142 | 14 / 56 | 16 / 58 | 41 / 44 | 19 / 57 |
| square, arcade roof | 141 / 400 | 44 / 157 | 14 / 56 | 7 / 48 | 36 / 38 | 21 / 133 |
| square, bucket | 139 / 394 | 44 / 161 | 15 / 61 | 6 / 39 | 35 / 38 | 21 / 133 |

Exported at full detail: halt 100k, rows 147k, works 143k, square 127k (moving parts included). 12 materials at most.

**Test**: `npx vitest run tests/convoy4.art.test.js` (8 s): budgets, names, "what you see is what you stand on" (thousands of probes), cover, surfaces, fronts, detail, cable. Picture: `dev/play.html?shot&real=render,environment,convoy,player,fx`, then `convoy.setTrain(4)`, `setBiome('town', 0)`, `setWeather('noon', 0)`, `convoyArt.ropeway.setActive('rows', true)`.

**Known gaps**
- Not seen on a real GPU or in motion: cloth, brine and cable were judged in stills.
- The rows are at 147k of 150k triangles: whoever adds there must take something away.
- Buckets clip the canvas strips at the tippler and the edge of a portal's hood by a few centimetres on a bend.
- The bandstand does not break when the Paymaster comes through it.
