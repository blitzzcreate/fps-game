# The minster (train 11): section art

**What exists**
- `public/assets/models/convoy/minster_{close,nave,chapter,crossing}.glb`: `tools/blender/run.sh tools/blender/minster/minster.py <section> [--fast | --nobake]`, built from `cars11`. `mkit.py` is the kit (docstring first); it is the electric works' kit with other stuff under the same names. `KIT_OUT=<folder>` keeps a trial out of the repo. After a change to `cars11`: `npm run layout`, then rebuild that section.
- `minster_tex.py [granite] [flag] [glass] [signs]`: `public/assets/textures/minster_{granite,flag}_{a,nr}.webp`, `minster_glass.webp` (four lancets), the atlas `minster_signs.webp` with `minster_signs.json`. All from noise and drawing, nothing scanned. (`minster_salt.webp` is render's.)
- `src/convoy/minstermat.js`: `M_minster_granite, _lead, _oak, _iron, _glass, _lens`, `M_decal_m`. What the variants in `masks.a` mean stands over each; paints are `M_minster_iron` in the order of `PAINTS` in `ckit.py`.
- `src/convoy/minsterart.js`: see below.

**White goes, dark stays.** There is no static salt in the models at all, because the layout has none. Granite, lead, oak and iron are all kept dark, tallow and enamel included, so that whatever is white can melt.

**Masonry.** `Hall_` puts every `quay, wall, crypt, drain, rib, pillar, beam, roof, altar, dais` on one grid and makes the faces between solid and air: walls and floors are the colliders to the millimetre. Benches turned by `ry`, stairs, pews, tombs, gallery and posts are built by hand inside their boxes.

**Iron in the piers.** Every pier has a lattice core that is only seen once the salt has gone. The arches rest on it. It is in `soft_<n>`: no bullet stops on it, nobody bumps into it.

**`MinsterArt`**
- Culling: a hall shows itself and what an open gate shows; from the churchyard one also sees what rises over the west wall. Above the roofs or outside, everything is drawn.
- The crypt is drawn when the camera is in it, within 15 m of its stairs, or a slab of the section is `thin` or `gone`.
- `uBays`: an 8 x 8 map of which slabs have gone; light falls through onto the crypt floor. It reads `ctx.physics.melt`.
- `uOpen`: the roof of the crossing. It follows `environment.unroof('crossing')` or, failing that, `melt.sky()`. Over half way the roof pieces and their shadow are gone; the iron ring, the trusses under the tower and the tower stay.
- Lamps glint in wet stone (the twelve nearest); candles are extra lamps `candle_<section>_<n>` that flicker.

**Light.** The sky mask is baked with holes, doors and windows; it replaces `hpShelter()` for these materials. Slabs are in the bake as shadows only. Lamps are baked at the vertices.

**Names.** `DYN_gate` (three sections), `static_<n>`, `static_1<n>` over the walls and outside, `static_2<n>` crypt, `static_3<n>` roof of the crossing, `NS_detail_<n>`, `soft_<n>`, `LIGHT_lamp_<n>`, `CANDLE_<n>`.

**Not in the models.** Stones, slabs, corbels, loads, gargoyles, plates, cloths, water, rain dial (only the ring round it), penny dish, the Crown. Posts 13 and 14 of the crossing are bare on the side to the floor: `src/crown/rig.js` hangs the plates of the dais there.

**Test**: `npx vitest run tests/convoy11.art.test.js`. **Look**: `dev/play.html?shot&real=convoy,render,environment&at=nave:cp_nave`, then `setBiome('minster', 0)`, `setWeather('steady', 0)`, `__game.step(20)`, `__game.draw()`.

**Numbers.** Exported triangles: close 83k, nave 173k, chapter 126k, crossing 164k; 7 materials each. Models and textures together 14 MB, `minster_salt.webp` included. Whole frame with convoy, render and environment real, no robots, effects or Crown (calls / thousand triangles, shadows included): churchyard 251 to 270 / 720 to 1000, nave 162 to 193 / 900 to 980, chapter 157 to 174 / 870 to 920, crossing 132 to 224 / 575 to 930.

**Known gaps**
- Judged in software-rendered stills only: never in motion, on a real GPU, on `low`, or with robots, effects or the Crown in the picture.
- With the stones gone: looked at in the churchyard, the crossing and its crypt; in the nave and its crypt with an earlier build of the model only; in the chapter house not at all.
- There is no `minster_far.glb`: no shot asks for one.
- The nave is close to the budget of 175k triangles.
- Lamp light is per vertex, about a metre apart: no crisp shadows from lamps. Stones cast no baked shadow on the granite, for they go.
- The roof of the crossing disappears at half way, it does not fall. Its collider and its bullet mesh stay.
- Gutters are empty troughs: nothing in here answers to `minster.setActive`.
- Ropes and candles do not swing.

**Requests**: none.
