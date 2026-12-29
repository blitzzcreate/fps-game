# Number One Pit (train 6): art handoff

**Requests**
- **hazards, render, numberone**: nothing open. The split below was agreed with the lead while we worked.
- **mission**: the falls, props and cage are drawn from `convoyArt` state, so a bay released by a script looks right by itself. In stills after `__game.step()` call `__game.draw()`, or you see the old frame.
- **credits**: nothing new to name. All pit textures are made in `pit_tex.py`; timber is the yard's.

**Who draws what.** `src/convoy/pitart.js` draws props and their kick, bays coming down, falls, belts, breakers, flaps, levers, the cage and its rope, bulbs and the bell wire. It only reads `convoyArt.props/belts/lights/cage/bell`. `src/convoy/pit/` has no meshes. `chock`, `cowl`, `shearer` and `pump` are Number One's own (`src/numberone`): no model and no grey box here. What stands behind them is a plain cut face of salt.

**What exists**
- `public/assets/models/convoy/pit_{landing,beltroad,rooms,face}.glb`: `tools/blender/run.sh tools/blender/pit/pit.py <district> [--fast]`, built from `cars6`. `pkit.py` is the kit (docstring first). A full build takes 1 to 3 minutes.
- `pit_parts.glb` (`parts.py`): `cage` 1.7k triangles, `heap_1|2` 1.6k each, `block` 2.4k (a road shut, scaled to its bay).
- `pit_headframe.glb` (`headframe.py`): 28k triangles, 18 draws, `WHEEL_1|2` about X, 39 m high, origin on the ground between the legs.
- `pit_tex.py [salt] [floor] [belt] [signs]`: `pit_*.webp`, and the atlas `pit_signs.webp`.
- `src/convoy/pitmat.js`: `M_p_salt, _floor, _wood, _belt`, `M_decal_p`; paints `M_p_*` fold into the palette (`room: 2`).

**Rock.** `Rock` takes all salt boxes of a district as one solid, keeps the faces that can be seen from inside (flood fill), cuts them into cells and moves each corner by up to about 10 cm. Floors stay level to 2 cm. Pillars lose their corners, robbed ones have a waist, always inwards. After a change to `cars6`: `npm run layout`, then rebuild that district.

**Light.** Masks: r occlusion, g lamps that burn by themselves, b the lighting main (square roots of a share of `LAMP`), a the variant. `uPitMain` follows `lights.mains[].level`; the main runs along the road from its box (`mainAt(z)`, the same sum as in `render/pit.js`). Baked surfaces set `hpLampsBaked`; g = 1 means nothing is baked (falls, cage), and the renderer lights them live. Props are baked where they stand and keep that light while they topple (0.75 s). `lamp_k` in `pit.py` is the strength of the main.

**Names**
- `DYN_<prop>` with `PLATE_<prop>` (lit) and `PLATEOFF_<prop>`; the plate goes dark when struck or locked. `DYN_gate`, `DYN_face_door`, `DYN_cage_gate`.
- `JOINT_bay_<id>` (the slab that falls; behind it is the hole it leaves), `JOINT_breaker_<belt>_1|2`, `JOINT_lever_<belt>|main`, `JOINT_flap_<door>_<1..8>`, `JOINT_bell_wire`.
- `BULB_<n>`, `BULB_own_<n>`; `LIGHT_main_<n>`, `LIGHT_own_<n>`, `LIGHT_plate_<prop>`, `LIGHT_switch_<belt>`.
- Bullet surfaces from the models: `rocksalt`, `belt`, `wood`, `metal`. Falls, props, slabs and flaps are not in the bullet mesh.

**Changes to shared files of the convoy**: `vehicle.js` (districts are halls; `foreign`), `deck.js`, `palette.js` (`room: 2`), `materials.js`, `index.js` (`PitArt`). The train 6 exception in `tests/convoy.test.js` is gone.

**Numbers** (quality high; convoy, render, environment real, no robots, no Number One). Calls / thousand triangles, shadows included.

| standing | whole frame | the district |
|---|---|---|
| landing, station | 72 / 88 | 37 / 66 |
| landing, low room | 63 / 61 | 28 / 39 |
| beltroad, ledge | 83 / 93 | 52 / 76 |
| beltroad, foot | 72 / 81 | 41 / 67 |
| rooms, floor | 66 / 73 | 39 / 64 |
| rooms, far bench | 80 / 94 | 45 / 74 |
| face, back | 71 / 89 | 44 / 80 |
| face, middle | 80 / 104 | 41 / 77 |

Exported at full detail: landing 77k, beltroad 88k, rooms 94k, face 96k (props and slabs included); 7 or 8 materials.

**Test**: `npx vitest run tests/convoy6.art.test.js` (12 tests, about 20 s). **Look**: `dev/play.html?shot&real=convoy,render,environment&at=rooms:cp_rooms`, then `setBiome('pit', 0)`, `setWeather('underground', 0)`, `__game.step(60)`, `__game.draw()`.

**Integration fix**: the shadow casters of the districts are simplified to 2 cm with hard edges kept (`strict` in `lodcore.js`); at 5 cm single long triangles spanned doorways and blacked out the middle of the cap lamp's beam. 24k to 33k triangles a district instead of 12k to 18k, in the shadow map only.

**Known gaps**
- Judged in software-rendered stills only: never on a real GPU or in motion. That goes for the glitter (it may shimmer), the kick of a prop, the flaps and the running belts.
- Light is per vertex, about a metre apart: no crisp shadows from the lamps of the main.
- One looks at a robbed pillar's waist up to 0.35 m inside its collider. Bullets follow the model, bodies the box.
- A belt's number picks its uniform (`a`..`e`), so ids have to stay unique over the whole pit.
- The headframe has 18 draws because its wheels are nodes of their own; it is only on in the two cutscenes.
