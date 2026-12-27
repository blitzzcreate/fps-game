# The yard (train 3) as a place: handoff
**Requests**
- Environment: its yard scenery is 600k triangles in every view of the yard, about a third of the frame and more than all four sections together (`environment` group, 27 calls). It is the next thing to cut.
- Whoever starts train 3 without the mission: hide the outriders (the mission does), otherwise they stand at x 60 to 70 beside the yard and cost 10 to 30 calls.

**What exists**
- Models `public/assets/models/convoy/yard_{throat,sorting,depot,tower}.glb`, one per section, no chassis. Built from `layout.json` by `tools/blender/convoy/yard.py <section> [--fast]` with `ykit.py` (kit.py in the company's colours, roads, walls, portals, wagons, signs).
- `matins.glb`, `mainline.glb` (`matins.py engine|line`). Textures `yard_*.webp` in the same folder: `yard_tex.py` (scans, enamel signs; `yard_signs.json` holds the rects), `yard_ballast.py` (crushed stone, modelled and rendered by us).
- Rails follow `yard/path.js` exactly (a test drives along every road). The stretch from 1.9 m before to 1.5 m after each set of points is free for the blades. Not modelled here: `lever`, `live`, `wagon`, `towerleg`.
- Surfaces: ballast answers `gravel`; concrete and sleepers `concrete`.

**API** (`ctx.convoyArt`)
- `door('throat'|'sorting', 'gate')`, `door('depot', 'shed_door')`. Sound `gate_move`. They stand 6.6 m high when open, in their own frame.
- `matins`: `show(on)`, `depart(seconds = 90)` (comes up to the turnout and waits), `derail(seconds = 11)` -> seconds until it lies still. If it is further back it starts 34 m short of the turnout, so call it at a cut. State is `departing` until the buffer beam meets the sand; then `derailed`, and `matins:derail {pos, dir}` is sent. Also `node`, `nose` (world position of the buffer beam).
  It is so wide that it runs on both roads of the main line: `node.x` is 36.8, not 34, and 54.8 in the sand. Beside the arena the line stands on a 2.6 m bank, otherwise the wall would hide it.
- `master.pull()` -> seconds (0 if thrown already), `master.pulled`: the lever of the master console. Lamp `master`, node `JOINT_master` (rotation.x).
- `portals`: the rubber strips; they lift by themselves for anything in `wagons.list` that is `rolling`.
- `node('tower', 'relay_1..3')`: a cabinet as a group of its own (hide it, move it). Inside: `JOINT_relay_<n>_door_a/b`, `JOINT_relay_<n>_vent_a/b`, locator `relay_<n>_core`. `cabinets.js` opens the vents on `dispatch:vent {name, on}`. Lamp `relay_<n>`.
- Extras `own: 1` on a node keeps it out of the merged section, for things that somebody else animates.
- `shafts.js`: sunbeams in the shed, one draw; they follow `environment.sunDir` and the colour and strength of `environment.sun`.

**How it stays cheap** (`vehicle.js`, `_lodYard`)
- A section is cut into 2 or 3 pieces along Z, each with its own detail level (full within 6 m, coarse from 40 m), box culling and shadow mesh. Shadow meshes leave out all that is flat on the ground.
- While a gate between you and a section is shut and you are on the ground, that section is drawn at the coarsest level, without its floor, timber and small parts, and without shadows if it lies ahead.
- The Matins and its line are never drawn in full. The couplings' cables are off on train 3.
- `[convoy] palette full` came from 96 slots for the paints of three trains. The table has 224 now; the index fits one byte (255 at most).

**Numbers**: quality high, render, environment, convoy, player, weapons and FX real, no robots, no boss. Calls / thousand triangles. "This section" and "other sections" include their shadows.

| standing in | whole frame | this section | of it shadows | other sections | Matins and line |
|---|---|---|---|---|---|
| throat | 495 / 1612 | 34 / 142 | 9 / 22 | 73 / 113 | 15 / 53 |
| sorting | 505 / 1764 | 47 / 196 | 12 / 37 | 70 / 114 | 15 / 54 |
| footbridge | 550 / 1900 | 47 / 250 | 12 / 36 | 104 / 184 | 16 / 53 |
| depot | 450 / 1942 | 47 / 260 | 9 / 42 | 58 / 111 | 16 / 56 |
| tower | 364 / 1568 | 67 / 227 | 12 / 30 | 27 / 68 | 15 / 57 |

Exported triangles at full detail: throat 135k, sorting 237k, depot 200k, tower 214k. Three are above the 150k of section 9, like the hauler cars; 10 or 11 materials each.

**Testing**: `npx vitest run tests/convoy3.test.js`. Picture: `dev/play.html?shot&real=render,environment,convoy,fx`, then `convoy.setTrain(3)`, `environment.setBiome('yard', 0)`, `setWeather('morning', 0)`. Rebuild: `tools/blender/run.sh tools/blender/convoy/yard.py depot`.

**Known gaps**
- The sand does not deform when the Matins ploughs in; the bank is simply high enough to bury the buffer beam. FX hides the moment.
- The strips in a portal do not stop bullets, and the wall behind them stops the player.
- A gate shuts out detail by its collider: standing right at a gate while it closes, you may see the section beyond change its level.
- Only looked at in still pictures; frame time on a real GPU is not measured.
