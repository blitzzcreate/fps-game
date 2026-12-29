# The floats, breakfast, and the whole Cut from afar (part eight)

**Requests**
- **mission**: `convoyArt.breakfast(true, 0)` needs train 4 on stage first, else it returns 0; it ends supper by itself, and supper ends it. Weather `firstlight`. Cameras that were tried, world metres: from (-5.2, 1.76, 101.8) to (-4.9, 1.1, 99.2) at 50 degrees, the table and the street (in `halt`: z - 76); (-1, 1.8, 102) to (-7.4, 1.2, 97) at 62, the canteen; (-57.5, 5.2, -53.2) to (-92, 0, -62.5) at 58, the full pound behind the works, which one sees only from there: from the street the fronts hide it. Keep 2 m from a face. The player's chair stands at `halt` (-5, 25.7), its back 0.9 m high.
- **mission**: `cinematics8.js` says it does not use `cut_far`. If it ever does: `assets.instance('convoy/cut_far')` is complete (lamps, their light and glare, water). It belongs into biome `cut` at the origin, with the sections and the floats hidden: under the town's ground (y 0) one sees nothing of it. Good from (-24, 22, 118) to (4, -22, -60) at 55 degrees, all of it, and from (-30, 6, -90) to (6, -16, -134) at 50, the Receiver. `JIB` turns about local y, `LANTERN` is a child of it.
- **hazards, render**: the lantern of every float is added to `render.water.lamps` (power 0.22) so that the water mirrors it, again whenever somebody calls `setLamps`.
- **lead**: `barge_signs.webp` lies beside the models (same name pattern, but not in the brief's list of paths).

**What exists**
- `convoy/barge_{barge,lighter,pontoon}.glb` (`tools/blender/barge/floats.py [barge|lighter|pontoon] [preview <dir>]`): 5.9k, 2.9k and 1.5k triangles, 4 draws each. Built from `BARGE_KINDS` through `layout.json`. Nodes `hull`, `LOT`, `NAME` (signs the game moves on to each float's own cell of the atlas), `LAMP`, `CLEAT_1..4`.
- `convoy/breakfast.glb` (`breakfast.py`): `street` in the frame of `halt`, `wharf` with its origin at `WHARF.at`.
- `convoy/cut_far.glb` (`far.py [--fast]`): nodes `wharf, flight, dock, harbour, FLOATS, WATER_<section>_<pound>, RECEIVER > JIB > LANTERN`. All from `cars8`: after a change to the layout run it again, and `floats.py` if a barge has changed.
- `bkit.py`: the small kit of all three (planks with the grain along them, boards, tubes, signs). `barge_tex.py`: `barge_signs.webp` and `barge_signs.json` (lots 118 to 129, eight names, draught marks, the board, enamel).
- `src/convoy/bargeart.js`: `BargeArt`, `floatModel()`, `berth()` (where a float is made fast), `Moorings`, `WHARF`, `MOVED`, `MORNING`, `Breakfast`.
- `src/convoy/bargemat.js`: paints `M_b_*` (palette), `FloatWood`, `FloatPaint`, `FloatSigns`, `SteamMaterial`, and `M_bf_*` for the far model.

**The floats**
- A float moves, so no lamp can be baked into it. Its three materials work out the six nearest lamps of its berth and its own lantern, with the strength the water uses (`POWER`, 7 / (1.2 + d²)). A lamp that is put out in a section still lights the floats. Under the roof of the dock they get 12% of the sky.
- Below 0.86 m under the deck the wood is wet and green, with a line of salt over it: that is the water line, and what shows when she sits on the bed.
- Ropes run from the cleats to a bollard or to the edge of the quay, at most one forward and one aft, if there is a quay within 5.4 m. They are drawn anew only when the barge moves. A float in the middle of a basin has none.
- Nothing without a collider is thicker than a hand, except the lantern, the stove pipe and the shovel.

**Breakfast**
- The table is the one that has stood laid outside the canteen since part four (`table_1`): now with two chairs, eggs, a pan and hot coffee. Lark's chair is the one with her scarf over its back and her helmet on the corner. Lark herself is not modelled there.
- The people are the ones of `supper`, taken out of the meshes `skiffart.js` has built, so they wear the same clothes; `MOVED` says who stands somewhere else, all others are where they were. If `supper` changes its people, breakfast follows; if a group in `PEOPLE` is renamed, a test says so.
- The pound behind the works stands in the yard between the two graduation frames. The town's ground is at y 0, so its water is at 0.15 and its quay at 0.9. It is scenery and does not lie where the real wharf lies.
- The blue lamps over the doors are out.

**Test**: `npx vitest run tests/barge.art.test.js` (10 tests, about 30 s): budgets, model against colliders, numbers, ropes, light, breakfast on and off in every way, people clear of everything solid, the far model against the heights of the real quays.
**Look**: `dev/play.html?shot&real=render,environment,convoy,player`, then `convoy.setTrain(8)`, `setBiome('cut', 0)`, `setWeather('midnight', 0)`; or `convoy.setTrain(4)`, `setBiome('town', 0)`, `setWeather('firstlight', 0)`, `convoyArt.breakfast(true, 0)`.

**Known gaps**
- Judged in stills on a software renderer, never in motion, never ridden by hand. Draw calls and frame time were not measured in the browser.
- In the middle of the harbour in `smallhours` a barge is dark but for her lantern, the whitened corners of her deck and her salt. If that is too little to jump at, raise `OWN` in `bargeart.js`.
- `cut_far` has 32k triangles, half of what it may have. Its Receiver was made from section 20 and not from the real model: the outline agrees, details do not. Under the roof of its dock there is nothing to see from outside.
- The rooms of the canteen are the painted ones of `supper`: a lamp, a dado and a picture, nobody in them.

**After integration.** The floats said nothing about `hpLampsBaked`, so they had the lamps twice, once from `floatLight()` and once from the field in `render/canal.js`; the field leaves them alone now. The last two shots of the ending have a grade of their own (`breakfast`), because in plain `firstlight` the people and the table were nearly black.
