# The electric works (train 10): section art

**What exists**
- `public/assets/models/convoy/station_{panfield,cellhouse,switchyard,beds}.glb`: `tools/blender/run.sh tools/blender/station/station.py <section> [--fast | --nobake]`, built from `cars10`. `stkit.py` is the kit (docstring first); it is the kit of the ice works (`works/wkit.py`) with other stuff under the same names. One to five minutes each. `KIT_OUT=<folder>` keeps a trial out of the repo. After a change to `cars10`: `npm run layout`, then rebuild that section.
- `station_far.glb`: `station/far.py`, the whole works in one model for cutscenes, 32k triangles, no collision, world metres at the origin (`STATION.z` included), nodes `panfield`, `cellhouse`, `switchyard`, `beds`. Nobody loads it by itself. Pans at rest, sails still, no Charge.
- `station_tex.py [clay] [slate] [thatch] [signs]`: `public/assets/textures/station_{clay,slate,thatch}_{a,nr}.webp`, all from noise, and the atlas `station_signs.webp` with `station_signs.json`.
- `src/convoy/stationmat.js`: `M_station_clay, _board, _brick, _stone, _slate, _gravel, _concrete, _thatch, _iron, _lens, _glass`, `M_decal_e` (`M_decal_v` is the Vesper's). What the variants in `masks.a` mean stands over each; paints are `M_station_iron` in the order of `PAINTS` in `ckit.py`, with porcelain in the slot `blue`, copper in `sack`, transformer grey in `cream`, rubber in `tar`.
- `src/convoy/stationart.js`: see below. `rainfall` in it belongs to the crystal agent.

**Masonry.** `Hall` puts every `quay, bank, wall, stage, blastwall, roof` of a section on one grid and makes the faces between solid and air, so walls and floors are the colliders to the millimetre. `floor_*` makes no face. What is built by hand instead is in `OWN` in `station.py`.

**Bars.** Copper with its middle at 0.80 over the floor (radius 0.072), overhead at 3.36: that is where `current/glow.js` lays its light. Under it porcelain on a plinth 0.4 high (tarred timber in the pans and the beds, slate in the cell house, concrete in the yard). Between plinth and copper a bullet passes beside the insulators.

**`StationArt`**
- Bullet surfaces: `brick, stone, salt, timber, slate, gravel, concrete, canvas, glass`, else `metal`; one range of triangles per mesh.
- Culling: a section and what an open gate shows. What rises over the walls (cell house from 4 m up and its roof, gantries, ring gantry) are pieces of their own, `static_1<n>`. From inside the cell house nothing else is drawn unless a gate is open. Over 8.4 m everything is drawn.
- `stationGlobals.uLoad` (0..1) follows `station.active`, `station.charge` and the earthing switch: a breath of vitriol blue in the skirts of the porcelain and in the liquor of the cells. Nothing else in the models is blue.
- Three wind pumps turn, `FLY_mill_1..3`, faster with `environment.storm`.
- It takes away the grey boxes `vehicle.js` makes for `pillar`, `shutter`, `walkway`.

**Names.** `DYN_gate` (three sections), `static_<n>`, `static_1<n>`, `NS_detail_<n>`, `soft_<n>` (wire on the fences: no bullet stops on it), `LIGHT_lamp_<n>`, `FLY_mill_<n>`.

**Not in the models.** Hazards: floors of pans, rim of the trench, plates, knives, wheels on the standpipes, shutters with hoods and motors, walkway, earthing switch and its board, dial. Crystal: pillars, crust. The Charge. Environment: flats, pylons, the roof of the battery house.

**Changes to shared files.** The train 10 clause in `tests/convoy.test.js` is gone.

**Test**: `npx vitest run tests/convoy10.art.test.js` (13 tests, about 30 s): budget, floors, cover, copper, wire, open ground, view of every plate, surfaces, lamps, light in the cell house, culling, wind pumps, load. **Look**: `dev/play.html?shot&real=convoy,render,environment&at=panfield:cp_panfield`, then `setBiome('pans', 0)`, `setWeather('thunderhead', 0)`, `__game.step(20)`, `__game.draw()`.

**Numbers.** Exported triangles: panfield 141k, cellhouse 158k, switchyard 172k, beds 160k (part nine had 103k to 141k). Whole frame at 1120 x 630 (convoy, render, environment real; calls / thousand triangles, shadows included): panfield start 252 / 669, cell house 241 / 826, switchyard 201 / 813, beds 195 / 794.

**Known gaps**
- Judged in software-rendered stills only, never in motion, on a real GPU, with robots or the Charge in it, or in `downpour`.
- Lamp light is per vertex, about a metre apart: no crisp shadows from lamps.
- The near floor and the slate of the cell house are dark in the corners; seen before the grade `cellroom` was in. More light: `watt` in `LAMPS` at the end of the section in `station.py`.
- The tunnel floor is gravel, as its collider says.
- Drifts of salt look faceted from close by. The outer faces of the side walls of the cell house begin at 4 m.
- Leads and wires are straight tubes: they do not swing.

**Requests to the lead**
- `src/convoy/vehicle.js`: (1) `ICEWORKS` for train 10: skip dynamic colliders of kind `pillar`, `shutter`, `walkway`; (2) the options of train 9 in `buildLods` (`light: 0.22, shadowError: 0.02, strict: true`) for train 10 as well; (3) the train 10 surfaces in `EXTRA`. All three work now, patched in from `stationart.js` (`THEIRS`, the wrapped `_buildLods`, `SOUND`); moving them is tidiness only.
- **mission**: `station.setActive(true)` when the player enters, or the porcelain and the cells stay dark.
- **render**: `M_station_*` read `M.r` (sky) and `M.g` (worn edges) after `CutMaterial` has changed them; keep `float cav = 1.0 - M.r;` and `// Salt dust settles` where they are.
