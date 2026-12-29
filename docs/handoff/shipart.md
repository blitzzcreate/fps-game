# The Underwriter (train 7): art handoff

**What exists**
- `public/assets/models/convoy/ship_{stern,keel,back,bow}.glb`: `tools/blender/run.sh tools/blender/ship/ship.py <section> [--fast | --nobake]`, built from `cars7`. `skit.py` is the kit (docstring first). One to four minutes each. After a change to `cars7`: `npm run layout`, then rebuild that section, `far.py` too if the outline changed.
- `ship_tail.glb`, `ship_nose.glb` (`ends.py`): in the frames of `stern` and `bow`, no collision. `shipart.js` hangs them on those platforms.
- `ship_parts.glb` (`parts.py`): panel (`frame, lit, dark, torn`), blister (`collar, leaf_u|d, gun, wreck`), ballast leaves, block, gauge, needle.
- `ship_far.glb` (`far.py`): node `ship` (19k triangles) with its origin on the axis at the world's z 0, so at y 421 it lies over the sections; node `settled` (12k) with its origin **on the ground** under the axis. Show one of the two. `LANTERN`, `LIGHT_*` under `ship`, `LIGHT_s_*` under `settled`. Mast, beam and pans are in it as an outline.
- `ship_tex.py [skin] [cell] [net] [girder] [signs]`: textures and the atlas `ship_signs.webp` (57 signs).
- `src/convoy/shipmat.js`: `M_a_skin, _lining, _cell, _net, _girder, _grateglass, _plate, _salt`, `M_decal_a`, `M_glow_wax`, `BagMaterial`; paints `M_a_*` fold into the palette (`room: 3`).
- `src/convoy/shipart.js`: everything that moves. It only reads `convoyArt.cells/gusts/ballast/blisters/settle/isOpen`; the stand-in will do as well.

**Light.** Masks: r how much sky gets there, b the working lamps (square roots of a share), g edge wear (on cloth: how loose it hangs), a the variant. Moon, dusk and sky stay live and are multiplied by r. Lamps are the markers `light`. The lining asks the sun and the sky on its outer face (`uShipThrough`). What moves gets its lamp light from `lampAt()` in `shipart.js`: same lamps, no shadows. All of it: `shipGlobals`.

**The hull** follows `hullAt(z)`, with a keel fairing under it from the freight mouth to the bow (`fair()` in `skit.py`): `cross_1` is wider than the round body is at that height. At its corners it stands 2.5 m outside the circle, inside the boxes that the skiff's routes were checked against.

**The grating** is worked out per pixel: from above one looks through the bars, along the walk one sees only bars. It is a transparent material that is in the bullet mesh; `glass` in its name does that (`core/geometry.js`), `vehicle.js` says `grate`.

**Names**
- `DYN_gate`, `DYN_side_door`, `JOINT_step` (comes up when the side door opens), `JOINT_settle` (turns in 4 s after `settle.pull()`), `JOINT_rudder`, `JOINT_elevator_l|r`, `LIGHT_lamp_<n>`.
- Nodes `static_1<n>` are the hull of a section, `static_<n>` what is inside. `VehicleArt._inside()` hides what cannot be seen from where the camera is.
- In the scene: `bag:<cell>`, `net:k2`, `ship:panel_*`, `streamers`, `blister:<id>`, `ship:block`, `ship:tail|nose`.
- Lamps (`convoyArt.lamps`): `lamp_<n>`, `ship_panel_<cell>`, `ship_blister_<n>`, `ship_ballast_<n>`.
- Bullet surfaces: `grate, canvas, rope, rocksalt, metal`. Cells that move are not in the bullet mesh: their colliders stop the shot.

**For the boss** (`src/underwriter`): the plinth ends at y 1.4 (x -2.8..2.8, z -36.8..-31.2). The belly doors are holes 5.33 m along z and 2.68 m round the hull, middle at `door_1..4`, in a frame, 2 m deep and black behind. The leaves are yours.

**Changes to shared files of the convoy**: `vehicle.js` (`ship`, shell pieces, `_inside`, surfaces), `deck.js`, `palette.js` (`room: 3`). 185 of 224 paints and 14 of 16 glow colours are taken, with every module loaded.

**Numbers** (quality high; convoy, render, environment real, no robots, no boss). Calls / thousand triangles, shadows included.

| standing | whole frame | all of the ship |
|---|---|---|
| stern, `cp_stern` | 243 / 319 | 197 / 223 |
| stern, `stern_lane_1` | 242 / 316 | 196 / 220 |
| keel, `cp_keel` | 187 / 296 | 142 / 200 |
| keel, `cp_keel_mid` | 158 / 285 | 114 / 191 |
| keel, `cp_keel_big` | 133 / 249 | 90 / 164 |
| back, `cp_back` | 236 / 319 | 198 / 247 |
| back, `cp_back_big` | 190 / 284 | 151 / 207 |
| bow, `cp_bow` | 173 / 270 | 134 / 193 |
| bow, `cp_underwriter` | 164 / 267 | 125 / 190 |
| skiff at the hold, `blister_1` | 177 / 329 | 127 / 177 |
| skiff at the hold, `belly` | 218 / 356 | 168 / 205 |
| skiff at the hold, `blister_3` | 212 / 377 | 159 / 203 |

Exported at full detail, without what moves: stern 48k, keel 89k, back 56k, bow 84k; with it 68k to 117k. 9 or 10 materials. Tail and nose 17k together. A slack cell up to 2.9k.

**Test**: `npx vitest run tests/convoy7.art.test.js` (15 tests, about 20 s). **Look**: `dev/play.html?shot&real=convoy,render,environment&at=back:cp_back`, then `setBiome('air', 0)`, `setWeather('nightfall', 0)`, `__game.step(60)`, `__game.draw()`.

**Differs from the contract**
- `gauge_1` looks at whoever comes up the walk; its marker looks out over the side.
- Walls end where the hull ends. The colliders of the bow's end walls are full rectangles, so in their upper corners a bullet flies through what a body does not.
- A cell without a box (`k4`, `b2`, flank cells) shows only its panel, its valve and the jet.

**After integration.** Views of all six older trains were drawn with the code from before part seven and with this one: they differ by nothing but film grain and moving steam, once the pit had its timber back (see the note on the skiff). The lettering at `h2` and at the belly doors reads the right way round. The seal painted on the trim deck is duller now (`WORN` in `shipmat.js`: red paint on anything one walks on), so it is not taken for a stamp of the boss. `M_glow_wax` is at 2.2, a radiance of 1.45.

**Known gaps**
- Judged in software-rendered stills only: never on a real GPU, never in motion. That goes for the breathing cloth, the streamers, the flutter of a cell while it blows, the bars of the grating (they may shimmer) and the rags in the gap.
- Light is per vertex, about a metre apart: no crisp shadows from lamps. Cells throw no lamp shadow, and those of stern and keel no sun shadow either.
- Slack cells hang as a bundle with folds painted into the shading; the outline is coarse.
- The boss's deck was looked at without the boss.
- Two gratings one over the other are sorted by piece, not by pixel.

**Requests**
- **lead**: nothing in core. `glowTable` in `palette.js` has two places left.
- **mission**: `ship_far` comes as separate meshes; `palettize()` and `mergeStatic()` on it save draws if a shot needs them.
- **fx**: `ship_ballast_<n>` lamps are on while a bay is open; no second glare needed.
