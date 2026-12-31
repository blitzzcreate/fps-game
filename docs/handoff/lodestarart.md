# The Lodestar (train 12): section art and scrap

**What exists**
- `public/assets/models/convoy/lodestar_{afterdeck,wreckhold,cabletier,magnethouse}.glb`: `tools/blender/run.sh tools/blender/lodestar/lodestar.py <section> [--fast | --nobake]`, built from `cars12`. `lkit.py` is the kit (docstring first), the electric works' kit with other stuff under the same names. `KIT_OUT=<folder>` keeps a trial out of the repo. After a change to `CARS12`: `npm run layout`, then rebuild that section.
- `convoy/scrap.glb` (`tools/blender/scrap/scrap.py`): `crate_1|2, chain, plate, anchor, heap`, each as big as its collider.
- `tools/blender/lodestar/lodestar_tex.py [plate] [teak] [signs]`: `textures/lodestar_{plate,teak}_{a,nr}.webp` (the `_a` are three masks, no colours) and the atlas `lodestar_signs.webp` with `lodestar_signs.json`. All from noise and drawing.
- `src/convoy/lodestarmat.js`: `M_lodestar_steel` (every plate; its coat by `masks.a`, `COATS` in the order of `lkit.py`), `_steelwork` (rails, ladders, winches; paints of `ckit.py`), `_teak, _chain, _brass, _rubber, _lens`, `M_decal_l`.
- `src/convoy/lodestarart.js`, `src/convoy/scrapart.js`: below.

**`LodestarArt`**
- Culling: on a deck that section, the next one through an open gate, and what rises over the walls of the others (`static_1<n>`); inside the tank the tank only; from its top everything astern; from the water or high up everything.
- `uLode`: the four nearest coils that are on (or waking) throw blue-violet light on whatever has a `M_lodestar_*` material. A sum in the shader, no light of three.js. `lodeGlobals` and `LODE_GLSL` are exported for others who want to be lit by it: `hpLode(worldPos, worldNormal)`.
- `NEEDLE` on the binnacle follows `convoyArt.lodestar.dev`, and goes to the strongest coil that is on. At `dev` 0 it rests at `NORTH`.
- `convoyArt.harbourBuoy(on)`: is the buoy lashed down on the after deck? A reset puts it back. Its collider stays. Its lamp is the lamp `buoy`.
- Lamps are sodium, baked at the vertices; the twelve nearest glint in wet steel.

**`ScrapArt`** (`convoyArt.drawsScrap` is true): one material, six instanced meshes, so six draws and as many shadows. It reads `scrap.list` (`state, at, def, from`) and `coils.list`. A piece shivers while its coil wakes, tumbles in its lane, claps flat on the face beside the others, lies askew in the heap, sways on the winch. The heap's own shape is there while a piece of that coil is in state `heap`. Sky and lamp light are lent from the plates round the place (`lightAt`).

**Names.** `DYN_gate` (three sections), `static_<n>`, `static_1<n>` hull, island, derricks, tower, bow, `static_2<n>` what stands on top of the tank, `static_4<n>` the buoy, `NS_detail_<n>`, `soft_<n>` (bars, wires, lashings, the cable up the tank), `LIGHT_lamp_<n>`.

**Not in the models.** Coils, plating, both kinds of plates (`src/convoy/magnet`), scrap, the Lift and the **travelling beam** it hangs on (`src/lift`: the rails lie on the girders at y 19.1, x +-22.9). Stanchions are plain cores to stop a bullet; `magnet/gear.js` draws them a hair fatter. The horizon that rolls is the environment's.

**Beyond where one can stand**: the counter stern with its gallows, the boats, the forecastle and the bow, the sponsons, the island over the hold, everything on the hatch. They are seen, not solid. Whoever jumps the bulwark into them goes overboard as before.

**Test**: `npx vitest run tests/convoy12.art.test.js tests/scrap.art.test.js` (floors, cover, flat plating, open lanes, surfaces, light at every marker, culling, needle, buoy, scrap in every state). **Look**: `dev/play.html?shot&real=convoy,render,environment&at=wreckhold:cp_wreckhold`, then `setBiome('sea', 0)`, `setWeather('seamorning', 0)`, `__game.step(20)`, `__game.draw()`.

**Numbers.** Exported triangles: afterdeck 110k, wreckhold 174k, cabletier 116k, magnethouse 125k; 8 materials each. Models and textures 13.9 MB. Frames with convoy, render and environment real, no robots, effects or Lift (calls / thousand triangles, shadows included): after deck 300 / 560 to 650, hold 250 to 280 / 740, tank and foredeck 145 / 460 to 520.

**What came out different**
- The island (accommodation, bridge, funnel) stands over the rear of the hold, not on the foredeck: from the after deck it rises behind the brow.
- The portals of the gantry are at y 21.4, over the travelling beam, so that the arena can be seen from the stage.
- Gates are in the models (`DYN_gate`), as in the minster.

**Known gaps**
- Judged in software-rendered stills only: never in motion, on a real GPU, on `low`, nor with robots or the Lift in the picture. The scrap in flight was tested, not watched.
- The hold is at 173.5k of 175k triangles: whoever adds to it has to take something away.
- Lamp light and coil light have no shadows of their own; the coil's goes through walls within 14 m.
- Through an open gate back to a section two further on one sees nothing of it.
- `harbourBuoy(false)` takes the buoy from sight only: collider, bullet mesh and lashings stay.

**Requests**
- **mission**: call `convoyArt.harbourBuoy(false)` in `letgo` when the buoy goes over the side.
- **lift**: the travelling beam is yours; keep it under y 20.4 between z -18.5 and 23.5.
