# Blocks of ice, the drifters, frost on Basin Nine, the mole from afar (part nine)

**Requests**
- **section art**: colliders of kind `block`, `blockstack` and `boat`, and the two `boat_<n>_house`, are drawn here. Leave them out of `works_<section>.glb`. My meshes hang under the `root` of each section, so your culling hides them, and they are added to your bullet mesh after your `build()`.
- **mission**: `convoyArt.frost(v, seconds)` needs train 4 on stage, else it returns 0, and is seen only while `breakfast` is on. From 0.35 the coffee does not steam. The pound behind the works freezes between 0.12 and 0.8. Cameras that were tried, in `halt`: from (-5.7, 1.95, 26.4) to (-4.9, 1.2, 23.4) at 50 degrees, the table; from (-57.5, 5.2, -129.2) to (-92, 0, -138.5) at 58, the pound. Weather `frost`; in `firstlight` it is blue and dim but reads.
- **mission**: `assets.loadModel('convoy/mole_far')`, then `scene.add(assets.instance('convoy/mole_far'))` at the origin, sections hidden. Nobody loads it by itself. Good from world (24, 15, 193) to (2, -15, 38) at 60 degrees in biome `mole`. Behind the wall of the engine house there is nothing: house, stack and light are the environment's.
- **render**: `blockGlobals.uBlockWet` (blockmat.js, 0..1) takes the rime off the blocks at noon. Nobody sets it yet; `uFrost` already does most of it.

**What exists**
- `convoy/blocks.glb` (`tools/blender/blocks/blocks.py`): 13 single blocks (160 triangles), 6 piles (196 to 1376): `block_<thing>`, `stack_legger|chair|axle|a|b|c`. Only skins and battens. Which stands where: `HELD` in `src/convoy/blockart.js`.
- `convoy/blocks_a.webp`, `convoy/blocks_nd.webp`, `blocks_things.json` (`bake.py`): what is inside, drawn from five sides with normal and depth. The things are in `things.py`: wheel, bucket, crate LOT 114, lamp, typewriter, fish, clock, coffee pot, bell, safe, sacks, skitter, legger, the Chairman's chair, an axle. The typewriter and the sacks come from the kits of parts four and five by import. The robots' scripts have no functions to import, so `decode.mjs` reads their shipped models. The rest is made new.
- `convoy/boats.glb` (`boats.py`): `boat_1`, `boat_2`, under 5k triangles each, origin in the middle of the deck.
- `convoy/frost.glb` (`frost.py`): `street` in the frame of `halt`, `wharf` at `WHARF.at`.
- `convoy/mole_far.glb` (`far.py [--fast]`), 53k triangles. All from `cars9`: run it again after a change to the layout.
- `src/convoy/blockart.js`: `BlockArt` (blocks, boats, bullets), `Frost`, `frostOf(ctx)`, which is what `frost` in `worksart.js` calls. `src/convoy/blockmat.js`: the ice, paints `M_bl_*`, `STAMP`.
- `BlockArt.build()` cannot stop the convoy: a section that fails gives one warning.

**Clear ice without a refraction pass**
- A block is one opaque skin with a box known to its shader. The ray of the eye is bent at the surface (n 1.31) and marched through the depth picture of the face it entered by. Inside ice it never leans more than 50 degrees, which is why a picture for each face is enough. Then come cracks, air, the far side of the box with its edges, and absorption. The stamp lies on the two long sides.
- One draw a section for the ice, one for the battens. 40 steps under 7 m, 26 to 18 m, 12 beyond.
- It does not show what is really behind the block. The far side is painted.
- Depth lies in alpha as 0.5 + 0.5 d: a browser multiplies by alpha when it decodes, and small alphas eat the other channels.

**New thing in a block**: a function and a line in `THINGS` (15 cells are the most, the sixteenth is the stamp), then `decode.mjs`, `bake.py`, `blocks.py` as their heads say, then `HELD`.

**Test**: `npx vitest run tests/blocks.art.test.js` (9 tests, about 30 s).
**Look**: `dev/play.html?shot&at=mole:cp_mole`; for frost `convoy.setTrain(4)`, `convoyArt.breakfast(true, 0)`, `convoyArt.frost(1, 0)`.

**Known gaps**
- Seen in stills on a software renderer, never in motion. The cost of the march on a real graphics card was not measured. If it is too much, lower the steps (`eye > 18.0 ? ...`) in `blockmat.js`.
- A thing jumps where two faces of a block meet, as in real ice, but it is not lit by lamps from its own side.
- The people at breakfast wear no frost. The graduation frames and the houses at the wharf are not `WearMaterial` and stay brown.
- The Trustee in `mole_far` was made from section 21 and the markers, not from the real model.

**Requests to the lead**: `blocks_a.webp` and `blocks_nd.webp` lie beside the models. Nothing else.

**After integration.** `uBlockWet` rises after the stop valve. The coffee steams less from 0.03 on and not at all from 0.22 (it was cut off at 0.35, which was after the shot of the pot). `mole_far` is not used by anybody.
