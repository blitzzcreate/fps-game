# The ice works (train 9): section art

**What exists**
- `public/assets/models/convoy/works_{mole,tankroom,coldstore,pond}.glb`: `tools/blender/run.sh tools/blender/works/works.py <section> [--fast | --nobake]`, built from `cars9`. `wkit.py` is the kit (docstring first); it is the kit of the Cut (`cut/ckit.py`) with other stuff under the same names. Two to four minutes each. `KIT_OUT=<folder>` keeps a trial out of the repo. After a change to `cars9`: `npm run layout`, then rebuild that section.
- `works_tex.py [brick] [cork] [grit] [signs]`: `public/assets/textures/works_{brick,cork,grit}_{a,nr}.webp`, all made from noise, no scans, and the atlas `works_signs.webp` with `works_signs.json`.
- `src/convoy/worksmat.js`: `M_works_brick, _ashlar, _flag, _cork, _timber, _hoar, _icicle, _grit, _iron, _lens, _glass`, `M_decal_w`. They extend `CutMaterial`; paints are `M_works_iron`, looked up by `masks.a` in the order of `PAINTS` in `ckit.py`.
- `src/convoy/worksart.js`: see below. `frost` in it belongs to the far art.

**Masonry.** `Hall` puts every `quay, bank, wall, coldwall, roof, bed, pillar, stairs` of a section on one grid and makes the faces between solid and air, so walls and floors are the colliders to the millimetre. What is built by hand instead is listed in `own=` of each section.

**Ice underfoot.** `glaze`, `slip` and the frozen sea are bare sheets in the models (`M_works_glaze`, `M_works_sea`); `worksart.js` gives those meshes the shared materials of `ctx.render.ice` when it builds. Gritted ways are `M_works_grit`. Glaze and grit are spilt up to 0.3 m over the edge of their collider: that is looks only.

**Light.** Masks: r how much sky gets there, b the working lamps (square roots of a share), g worn edges (rime grows there), a the variant. Lamps are the markers `light`, baked with their shadows. Where no sky gets in, the sun is switched off in the shader, whatever the shadow map says; muzzle flashes are not. Low lamplight turns blue, pools stay warm (`coldLamp`).

**`WorksArt`**
- Bullet surfaces: `brick, stone, cork, timber, rime, ice, grit, glass, metal`, one range of triangles per mesh. BlockArt adds its blocks and boats afterwards, so it has to build after this one.
- Culling: a section and what an open door shows. The outside of the tank room (over the front of the mole) and of the cold store (over the rear wall of the pond) are pieces of their own, `static_1<n>`. Over 13.4 m everything is drawn.
- Flywheels `FLY_wheel_1|2` follow `convoyArt.plant.active`: 4 s up, 11 s down. The fans of the blast tunnel `FLY_fan_l|r` turn until the stop valve is shut.
- Icicles: every fringe of eight or more has a locator `DRIP_<n>`. `hopper:drop` shakes up to three of them within 7 m, `stopvalve:turn` keeps them falling for 20 s (`icicle_fall`, `icicle`). The icicles of the model stay where they are.
- It takes away the grey boxes `vehicle.js` makes for dynamic colliders of kind `ice` and `hopper`.

**Names.** Nodes: `DYN_gate` (three sections), `DYN_door_tunnel`, `DYN_door_plant`, `static_<n>`, `static_1<n>`, `NS_detail_<n>`, `soft_<n>` (icicles, fish on lines, the railings of the pond: no bullet stops on them), `LIGHT_lamp_<n>`, `FLY_*`, `DRIP_*`.

**Not in the models.** Hazards: sheets, holes, mains with their posts and plates, hoppers and their chain (only its two rails are here), the stop wheel, the dial. Far art: blocks, piles, boats, `mole_far`, the town under rime. The Trustee.

**Changes to shared files.** The train 9 line in `tests/convoy.test.js` is gone. `vehicle.js` is untouched: what it would need for train 9 is done from `worksart.js` (see the last request).

**Test**: `npx vitest run tests/convoy9.art.test.js` (12 tests, about 30 s): budget, floors, cover, railings, open ground and the runs, surfaces, lamps, light and sky in the cold store, culling, flywheels, icicles. **Look**: `dev/play.html?shot&real=convoy,render,environment&at=mole:cp_mole`, then `setBiome('mole', 0)`, `setWeather('frost', 0)`, `__game.step(20)`, `__game.draw()`.

**Numbers.** Exported triangles: mole 108k, tankroom 103k, coldstore 141k, pond 134k; 11, 11, 12 and 9 materials. Whole frame at 1120 x 630 (convoy, render, environment real; calls / thousand triangles, shadows included): mole at the sea gate 231 / 585, cold store 216 / 688.

**Known gaps**
- Judged in software-rendered stills only, never in motion, on a real GPU, or with robots in it.
- Lamp light is per vertex, about a metre apart: no crisp shadows from lamps.
- The frozen falls down the walls look a little like curtains from close by.
- Glaze and grit patches are still long rectangles; the spilt edges only soften them.
- Icicles do not disappear when they fall, nor at noon. The scene cuts away from the works soon after the valve.
- The outer faces of the side walls are not made, except the top of the tank room's: only a camera beside the mole could see that. `mole_far` is for those.
- The gate boards have a slit of a centimetre between them, as on the Cut.

**Requests**
- **mission**: `plant.setActive(true)` before the engine house comes into view, or the flywheels stand still.
- **fx, audio**: `icicle_fall` gets `{pos, platform}`, `icicle` a position. All new surfaces come from the models as well as from the colliders.
- **render**: `M_works_*` read `M.r` (sky) and `M.g` (worn edges) after `CutMaterial` has changed them; keep `float cav = 1.0 - M.r;` and `// Salt dust settles` where they are.

**Requests to the lead**
- `src/convoy/vehicle.js`: (1) skip dynamic colliders of kind `ice` and `hopper` in the fallback boxes, (2) `light: 0.22` for train 9 in `buildLods`, (3) the train 9 surfaces in `EXTRA`. All three work now, patched in from `worksart.js` (`THEIRS`, the wrapped `_buildLods`, `SOUND`); moving them is tidiness only.
- `src/convoy/index.js`: keep `worksArt.build()` before `blockArt.build()`.

**After integration.** The three things patched in from here are in `vehicle.js` (`ICEWORKS`, the train 9 options of `_buildLods`, `EXTRA`), with `shadowError: 0.02, strict: true`: the false shadow beside `cp_mole` is gone. `M_works_hoar` goes to grey slush in patches as `uFrost` falls. Frozen falls are bluer, because under a warm lamp they looked like green curtains. After the stop valve up to ten fringes of icicles near the camera drip (`thaw_drip`, or `thaw_run` where a wall stands under them), and the two engines give off `vent_steam` while they run. The icicles themselves still stay.
