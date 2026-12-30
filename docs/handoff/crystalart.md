# Crystal: pillars of salt, crust along the pans, Basin Nine under crystal and in the rain (part ten)

**What exists**
- `src/convoy/crystalart.js`: `CrystalArt` (built, updated and reset by `src/convoy/index.js`) with `Pillars`, `Edges`, `Crust`, `Rainfall`; `rainfallOf(ctx)`, which `rainfall` in `stationart.js` hands out. That is one import and one line there, the rest of the file is the section art's.
- `public/assets/models/convoy/crystal.glb`, made by `tools/blender/crystal/model.py`. How to run it is in its head. `decode.mjs` reads the shipped robots, `figures.py` makes the pillars, `crust.py` the town, the tufts, the stove, the handrail and the awning, `ckit.py` the cubes.
- Everything is made of pieces: a cube, or a stair of cubes. `uv` of a piece: u its number, v when it comes. The game moves pieces on the processor and writes only what moves, so `ctx.render.crystal.material()` is used as it is. The attribute `glow` is written for pillars: 1 as they grow, down to 0.3 in a few seconds, 0 as they fall.

**Pillars.** Two poses for each of the 24 robot types (`<type>_1`, `<type>_2`), three stands of crystal without an outline (`none_1..3`), 600 triangles at most. One mesh and one draw a section. The list `pans.pillars` is the truth: what is in it stands, what leaves it with a `pillar:fall` falls to pieces (1.7 s), what leaves it without one is gone at once. They grow in 0.62 s from the floor up and come loose for the last 2.2 s, so one sees which cover is about to go. A pillar looks where the robot looked (`enemy:shock` or `enemy:death` within 0.9 m and 0.6 s before it).
- `what`: a robot's type; `'light'` is a drudge, `'heavy'` a bulwark; anything else (`'fix'`, `'none'`) is a stand of crystal.

**Along the pans.** Tufts at the edges of every pan and round what stands in it. A sixth of them is there at the start, a third more comes each time the pan has been live, wet brine takes them down to 0.3 again. Looks only, a hand high, one draw a section, under 26k triangles.

**Light.** On train 10 this module writes `ctx.render.crystal.uLive`: 0.85 while any bar is live, else 0.10 to 0.24 with `station.charge`, 0 after the earthing switch. On train 4 it follows `crust`.

**The town**
- `crust(v, seconds)` -> seconds. Needs train 4, and is seen only while `breakfast` is on; writes `wearGlobals.uCrust`. It goes from the stove (0.02 to 0.35) over the table (0.25 to 0.6) to the chairs (to 0.8), along the handrail from its far end, and along the pipes of the brine works from the flats inwards. `crust.v` reads it.
- Basin Nine had neither a stove nor rails. The stove stands beside the table at (-3.72, 24.05) of `halt`, the handrail along the platform of the halt. Both appear with the first `crust(...)` after `breakfast(true)` and stay until breakfast is off, also at `crust(0)`. They are not solid.
- `rainfall(on)`: needs train 4 and `breakfast`. Puddles with rings, gutters along the houses, spouts, drips from every awning, a red and cream awning over the table. It wets in 7 s; before a cut to a wet town let it run, or put `downpour` on. `wearGlobals.uRain` is the environment's in `downpour`; this raises it only where the weather has not.

**Known gaps**
- Seen in stills on a software renderer, never in motion or on a real graphics card. The cost on the processor was not measured: a pillar that grows, loosens or falls writes about 1200 points a frame.
- The heads of the heavy ones stand up to 1.4 m over what is solid of a pillar (1.5 m): shots go through there.
- `halt` has 22k and `works` 41k triangles of crust, on top of the sections, and only while the cutscene shows them.
- Rubble of a pillar lies for less than a second and is not solid. Splashes on boards and brine in the works are fx's and render's, nothing of them is here.
- If a robot's model changes its outline, run `model.py` again.

**Requests**
- **mission**: cameras that were tried, in the world: the table and the stove from (-5.7, 1.95, 102.4) to (-4.6, 1.2, 99.4) at 50; the stove from (-3, 1.7, 101.6) to (-4.2, 1.15, 100.2) at 45; the pipes from (-5.5, 2.2, -45) to (-8.7, 3.3, -52) at 50; the handrail from (3.5, 1.9, 97.5) to (8, 1.8, 100) at 55; rain from (2, 2.2, 102) to (-4, 1.5, 92) at 65.
- **charge**: `pans.pillar(id, at, seconds, {what: 'fix'})` for what the Charge fixes, else it looks like a drudge. If you want the blue out of the works' crystal yourself, say so: `uLive` is written here every frame on train 10.
- **render**: in low sun a facet can flare into a large bloom (seen once, on a pillar in `thunderhead`).

**Test**: `npx vitest run tests/crystal.art.test.js` (11 tests, about 50 s).
**Look**: `dev/play.html?shot&real=convoy,environment,render`; pillars `convoy.setTrain(10)`, `convoyArt.pans.pillar('panfield', {x: -17, z: 22}, 99, {what: 'lancer'})`; town `convoy.setTrain(4)`, `convoyArt.breakfast(true, 0)`, `convoyArt.crust(1, 0)`, `convoyArt.rainfall(true)`.
