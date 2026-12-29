# The Cut (train 8): art handoff

**What exists**
- `public/assets/models/convoy/cut_{wharf,flight,dock,harbour}.glb`: `tools/blender/run.sh tools/blender/cut/cut.py <section> [--fast | --nobake]`, built from `cars8`. `ckit.py` is the kit (docstring first). One to four minutes each. `KIT_OUT=<folder>` keeps a trial out of the repo. After a change to `cars8`: `npm run layout`, then rebuild that section.
- `cut_tex.py [stone] [mud] [signs]`: `public/assets/textures/cut_{ashlar,flag,mud}_{a,nr}.webp` (blocks laid here out of three Poly Haven scans) and the atlas `cut_signs.webp` with `cut_signs.json`.
- `src/convoy/canalmat.js`: `M_cut_ashlar, _flag, _mud, _oak, _wall, _slates, _salt, _iron, _lens`, `M_decal_c`. Nothing of it goes through the palette (whose glow table is nearly full): all paints are `M_cut_iron`, looked up by `masks.a`; `PAINTS` there and in `ckit.py` have the same order.
- `src/convoy/canalart.js`: what is drawn from where, glints of the lamps, `convoyArt.cutLamps`.

**Masonry.** `Shell` puts every `quay, wall, culvert, bed` of a section on one grid and makes the faces between stone and air. So the walls are the colliders to the millimetre, and nothing is modelled where stone touches stone. Beds roll by 5 cm.

**Light.** Masks: r how much sky gets there, b the working lamps (square roots of a share), g height over the high water beside it (0.5 at the line, 1/12 a metre, 0: no water comes here), a the variant. The tide mask draws the salt line, weed and wetness, whatever the pound does just now. Lamps are the markers `light`, baked with their shadows; moon and sky stay live and are multiplied by r. The materials say `hpLampsBaked`, so `render/canal.js` leaves them alone. Wet stone and silt also show the twelve nearest lamps as highlights (`uCutSpot`).

**API**
- `convoyArt.cutLamps(k, seconds = 0)`: lamps are lit from the rear of `wharf` as far as share `k` of the way down to the harbour, the rest are out: pools, lenses, lit windows, glare, and their images in the water. 1 after a reset. Things that move get their lamp light from `render/canal.js`, which does not know about it: keep them small in those shots.
- `cutGlobals` in `canalmat.js`: `uCutLamp`, `uCutFill`, `uCutFrom`, `uCutSpot`.

**Names**
- Nodes: `DYN_gate` (three sections), `static_<n>`, `NS_detail_<n>`, `soft_<n>` (the railings: no bullet stops on them), `static_1<n>` (dock: roof and end walls, all one sees of it from outside), `LIGHT_lamp_<n>`.
- Bullet surfaces: `stone, timber, mud, plaster, salt, metal`.

**Not in the models.** By `src/convoy/water` (hazards): leaves, all of the paddle gear, plates, pumps, dials, the capstan with its motion, water, by-washes, falls. Only a stone socket lies under the capstan; `canalart.js` does not react to `capstan:pull`. By the receiver agent: everything of the Receiver, and `lamp_13..16` of the harbour: they are neither baked nor glaring here, so its lamps throw no light on the masonry.

**Changes to shared files** (agreed with the lead): `vehicle.js` knows the three surfaces and keeps the lamp light in the distant detail levels (`light: 0.22`), train 8 only. The train 8 line in `tests/convoy.test.js` is gone.

**What is drawn from where** (`CanalArt._cull`): from the dock itself and what an open door shows; from the harbour itself and the end of the dock; from the wharf and the flight each other and the dock's outside; over world y 6, outside the trench, or over the dock's roof everything.

**Test**: `npx vitest run tests/convoy8.art.test.js` (10 tests, about 25 s): budget, floors, cover, railings, races kept clear, surfaces, light at every ladder, plate, lane, door and quay edge, `cutLamps`, culling. **Look**: `dev/play.html?shot&real=convoy,render,environment&at=dock:cp_dock_big`, then `setBiome('cut', 0)`, `setWeather('smallhours', 0)`, `__game.step(40)`, `__game.draw()`.

**Numbers.** Exported triangles: wharf 90k, flight 121k, dock 148k, harbour 101k; 10 materials each. Whole frame (convoy, render, environment real; calls / thousand triangles, shadows included): `cp_wharf` 289 / 600, `cp_flight` 284 / 633, `cp_flight_big` 241 / 580, `cp_dock_big` 200 / 539, `cp_harbour` 186 / 431. Of that at most 173k in 123 meshes are ours before the view culls them.

**Known gaps**
- Judged in software-rendered stills only, never in motion or on a real GPU, and without robots or the Receiver.
- Lamp light is per vertex, about 0.9 m apart: no crisp shadows from lamps. The upper walls of an empty `w2` are nearly black; the lit doorway leads out of it.
- The dock has 2k triangles left in its budget.
- Glints in wet stone know no shadows; they are held back by the baked light of the place.
- The bed of `d2` and its sluice is a paved floor and sounds of `stone`, though the collider says `mud`: a dry dock has a floor.
- Outer faces of the side walls are not made: nobody but a camera beside the trench could see that.

**Requests**
- **receiver**: bring the lamps `lamp_13..16`. Glare: a `LIGHT_` locator or `convoyArt.lamps.add`.
- **fx, audio**: `stone`, `timber`, `mud` and `plaster` come from the models as well as from the colliders.
- **render, mission**: `cutLamps` sets `power` of the entries in `render.water.lamps`; call `setLamps` before it, not after.

**After integration.** The harbour's `lamp_13..16` stay out of the masonry's bake: they stand on the Receiver's deck, 12 m and more from the nearest quay, and by the numbers would add a few hundredths of what a quay's own lamps give on top of it, a little more on the walls below. Not baked, not measured. The high lamps of the dock are baked hotter than the others (`hung` in `cut.py`); robots, masonry and water agree by eye. Everything on the Cut that is `WearMaterial` was caked in salt down to the lowest bed: the library now leaves that out below world y -4 to -9 while train 8 is on (`uDeep`).
