# Environment

**Requests (part three)**
- Mission: hide the outriders (`stage.hide`), or they stand at x 60 to 70 beside the yard.
- Whoever shows the stalled trains: the main line leads there, x 34 to 40, z beyond 700.

Part one (sky, storm, salt, ruts, far haulers) is described in `render.md`.

## Part two
**API**
- `setBiome('salt'|'char', seconds)`, `biome`, event `biome {name, seconds}`. It is not a fade: the new ground starts at a torn line that comes from the horizon, runs with the ground at `convoy.speed`, **passes under the camera after `seconds`** and stays behind (about a minute until it is gone). `biome` and the event change at once, like `weather`. `seconds = 0` changes everything immediately, also in the middle of a switch. `reset()` goes back to salt.
- `groundAt(z)`: biome at a world z while both exist. Use it for dust and footsteps, not `biome`, or black grit flies off white salt before the line arrives. `land.edge` is the z of the line, `land.moving` whether it is on its way, `land.mix(z)` 0 salt .. 1 char, soft.
- `setWeather('night'|'ashfall'|'dawn', seconds)`. `dark` 0..1 says how much night there is. `storm` stays 0 in all three.
- `lightning()` works everywhere; ashfall also strikes by itself while playing, every 15 to 35 s or so.
- `ash` falls and sparks fly on the wind (`src/environment/ash.js`, one draw on the FX layer); `ashfall` is full, `night` a trace.

**Staging the crossing.** What looks best: `setWeather('night', 20)` and `setBiome('char', 12)` together, seen from an outrider. The sun is down by the time the line passes and the moon rises over the salt left behind.

**Where things are**
- `biome.js`: the line. `weather.js`: all numbers, including `az` (bearing of the key light), `night`, `stars`, `moon`, `rim` (glow on the horizon), `fire` (cracks, fissures and lava on the ridges), `ash`, `embers`, `bolts`. Two weathers with a different `az` never swing the light across the sky: `mixWeather` sets one and raises the other.
- `ground.js`: `charGround()`. Cracks glow in hot patches (`heatOf`), fissures wander at |x| > 13, ash lies in long drifts and in the crushed lanes.
- `scatter.js`: every kind has a biome. The Char has basalt columns, glass blades, vents, rubble and the lamps of the Vesper's line every 42 m at |x| 32.6. `Ranges(..., 'char')` are the ridges and spires.
- `sky.js`: night sky as a third picture; stars and moon are drawn in the shader.
- White salt dust on every worn material turns to grey ash with the biome (`wearGlobals.uSaltColor`).
- `sky.u.uGround` is still the light a *white* floor would send up, because the effects recover the sky's light from it. What the ground really sends up is `sky.u.uGroundEnv`.

**Textures**: `tools/textures/env_char.py` (char_glass.webp), `env_sky.py night` (sky_night_*). Run with the shared bpy Python.

**Testing**: `npx vitest run tests/environment.test.js`. In the page: `const e = __game.ctx.environment; e.setBiome('char', 0); e.setWeather('night', 0)`.

**Known gaps**
- The far haulers and their dust disappear when the line reaches them, without a fade.
- Fissures are light only: nothing burns or slows you there.
- The line has no raised lip; it is a change of surface.

**Requests**
- Convoy: `lamps.js` scales glare by `storm`; use `max(storm, 0.6 * environment.dark)` or so at night.
- FX and audio: `groundAt(z)` for dust, spray and steps.

## Part three: the Terminus
**API**
- `setBiome('yard', seconds)`. Nothing moves there, so it is no line on the ground: it dissolves in (or out) over `seconds`, scenery rising piece by piece; `0` is a cut. `biome` and the event change at once, `groundAt()` answers `'yard'` from halfway, `land.yard` is the share 0..1. `land.mix(z)` is still the share of char. Going from the yard to salt or char dissolves too.
- `setWeather('morning')`: clear, sun 18 degrees up behind-left, mist on the ground far away. `setWeather('smoke', s)`: same sun, orange through smoke, dark columns round the yard, a few flakes and sparks. They cross-fade without moving the light. From `dawn` (sun ahead) to `morning` the light sets and rises again, so do that behind a cut.
- `wind` is now what is felt where the player is: the numbers in `weather.js` are for a train at full speed, and up to `AIRSTREAM` (13 m/s of z) goes as `convoy.speed` drops. About 1 m/s on a still morning. Dust on the ground, dust in the air, clouds of dust and ash follow it, for parts one and two as well when a train stops.
- **`skyLight`** (THREE.Color, always the same object): irradiance of the open sky on flat ground, linear, sun not included, following every weather and cross-fade. The biome does not change it (what the ground sends up is `sky.u.uGroundEnv`), nor does the roof of the shed (`shelterAt()` in `render/lighting.js`). FX can read this instead of recovering it from `sky.u.uGround`, which stays as it was.
- With `convoy.still` nothing scrolls. Yard scenery and roads ignore `convoy.distance` altogether.

**Where things are**
- `sidings.js`: data. `KEEP` (|x| < 80, z 164..-204) belongs to the yard's own art, nothing of mine stands there. `SIDINGS` are bundles of roads; the last two are the main line (x 34 and 39.6, rails at +-0.75) outside `KEEP`, to the stalled trains and into the town. The ground shader draws ballast, sleepers and rails from this list, flat, and `yard.js` puts wagons on it.
- `yard.js`: `YardScene`: wagons, masts, gantries with red and amber lamps, silos, works, gasholder, coaling tower, water towers, power line, the town at z -1100 to -1500, smoke. Matrices are written while the biome changes.
- `ground.js` `yardGround()`; `sky.js` has a fourth picture (`early`, `skyD`).
- **Cost** (`YardScene.view(eye)`, once a frame): 75k triangles, 13 draws for the whole environment with the eye below the wall tops inside the yard; 159k, 28 draws above them. Below y 5.0 inside the walls everything lower than the walls (`under: true`: wagons) and every flat shadow is off. That needs no fade: a line of sight that clears the wall climbs, so none of it could be seen (checked, same camera on and off: 1 pixel in 230,000 at most). **If a wall gets lower than 5.1, or gets a hole you can see out of, change `WALL` or `INSIDE`.** Anything new that is lower than the walls should be `under`; the test fails if something `under` is taller than 5 m.
- Wagons dissolve from the full to the simple model between 50 and 64 m (`NEAR`), never closer than 68 from inside the yard, so only photo mode and cutscenes see it.
- Horizon behind (+Z) is open between the sidings: only the main line runs there, for the ghosts of the two trains.

**Textures**: `env_yard.py` (yard_ground.webp), `env_sky.py morning` (sky_morning_*).

**Testing**: `__game.ctx.convoy.setTrain(3); const e = __game.ctx.environment; e.setBiome('yard', 0); e.setWeather('morning', 0)`; then step about two seconds.

**Known gaps**
- Flat shadows of the scenery fall on the ground only, not on wagons beside it. Dispatch and the crane cast no shadow beyond the shadow map (about 130 m).
- Rails outside `KEEP` are painted on the ground: fine from 2 m up, not for a camera lying beside them.
- Leaving the yard for salt or char swaps the ground underneath at once if the yard is not fully in yet.

## Part four: Basin Nine
**API**
- `setBiome('town', seconds)` dissolves in or out like the yard, `0` is a cut. `land.town` is its share; yard to town cross-fades and the two shares always add up to 1 (`land.still`). `groundAt()` says `'town'` from halfway.
- `setWeather('noon')`: sun 56 degrees up, front-right. `setWeather('steam')`: same sun, dimmed now and then by passing steam, drifts across the square. `morning` to `noon`: the light sets and rises again, so use a cut (a 4 s fade was looked at and works).
- Stacks, safety valves and frames steam by `ctx.convoyArt.boilers?.pressure` (0.2 if missing), smoothed. The event `boilers:vent {seconds?}` or `steamVent(seconds = 16)` lets everything go; allow about 7 s before the plumes stand at full height. `reset()` forgets both.

**Where things are**
- `town.js`: `TownScene`. Houses are 26-triangle boxes; shutters, doors, blocks and plaster are cells of `town.webp`, dealt out in the shader by hash. `CELL` names the cells, and `parts()` lays them on any geometry in metres. `works()`, `frame()`, `stack()`, `behind()` (yard and trains) are one mesh.
- `routes()` reads the sections' `lines` from the layout and carries every cable on outside, so a changed line moves the trestles, buckets and houses with it. `free()` says where houses may stand: 5 m or more behind the fronts, off the railway, the works and the trestles.
- `ground.js` `townGround()`: streets, rails at x 34 and 39.6 behind z 56, salt pans from |x| 290, `mirage()` for the shimmer. No new texture unit: the shader is at the limit of 16.
- `sky.js`: noon is a fifth picture that takes the day's slot (`useNoon`). It loads in the background when the yard or the town is set. It is swapped only while that slot is out of sight or between two lights.
- **Cost**, whole environment with sky, ground, ranges and shadows, sections hidden: street 62k triangles, 22 draws; high roof (eye 8.9) and bucket (eye 9.9) 139k, 24 draws; one draw more in `steam`. The 139k does not depend on where you look.
- From the street (eye under `STREET` 3.4, between the fronts) only what `peeks()` over a 7 m front is drawn. **If a front is visibly lower than 7 m, or has a hole, change `WALL`.**

**Textures**: `env_town.py` (town.webp), `env_sky.py noon` (sky_noon_*).

**Testing**: `__game.ctx.convoy.setTrain(4); const e = __game.ctx.environment; e.setBiome('town', 0); e.setWeather('noon', 0)`, then step two seconds.

**Known gaps**
- Only judged against the grey blockout, in software rendering. Look again when the sections have their art.
- Far houses throw flat shadows on the ground and nothing on each other. Buckets outside do not stop when a line is held or cut.
- `clear` straight after `noon` without a cut swaps the sky picture halfway through.

**Requests**
- Layout: the square is 44 m wide and joins the works, 34 m wide, with no rear wall. At z -84, |x| 17 to 22, there is a hole in the fronts on both sides: you see out, and a player may be able to walk out.
- Convoy art: the front colliders are 11 m high. Drawn that high they hide the whole town from every roof. Let many crowns stop at 7 to 8.5 m and leave the collider above them invisible.


## Part five: Head Office
**API**
- `setBiome('office', seconds)`: what is seen through the windows. Dissolves like the town, `0` is a cut; `land.office` is its share. Town and office are one `TownScene` put down in two places: on the way from one to the other it goes down here and comes up there. Use a cut.
- `setWeather('afternoon')`: sun on the **left**, a little ahead, 41 degrees up; direction to it (-0.679, 0.656, -0.329). `'blackout'`: the same sun through shut blinds. On train 5 the weather also sends the blinds there (`convoyArt.blinds.set`), unless they are already on their way; the light always follows `blinds.p`, so nothing is out of step.
- Indoors `skyLight` and `sky.u.uGround` speak of the hall at the camera, not of the open sky, so effects light their smoke correctly. Beams and motes belong to the environment: FX needs no `dust_shaft*`.
- New numbers in every weather: `roomSky, roomFill, roomBounce, roomInk` (light of the halls), `blind`, `beams`, `motes`, `glass` (how much the panes take from what is outside).

**Where things are**
- `office.js`: `TOWN` (where Basin Nine lies: right-hand windows, the yard, the trains and the Matins ahead of it on the right), sidings, station, goods shed, salt, wind pumps (left), the building's mass under the raised halls. `inView()`: the town is not drawn when the camera looks the other way.
- `town.js`: `put(place)`, `placement()`, `HOME`; simpler tanks, trestles and buckets from afar (`slim`), plain shapes for the sections.
- `sidings.js` `OFFICE_ROADS`, `ground.js` `officeOf()` and `uPlace`: the ground knows the turned town.
- `motes.js`: motes that look themselves up in the shadow map.
- **Cost**: under 100k triangles from any window (test), usually 60 to 90k; the tower's own art comes on top.

**Known gaps**
- From outside the tower is `office_tower.glb` (`near` before the camera, `far` on the horizon of the town, `towerMesh()` in `office.js`), only for cutscenes: it has no collision. The plain blocks under the raised halls are what one sees from their windows. Its clocks say 11:52 while the town is played, like the pay hall's (`NOON` in `town.js`, `town.py`).
- The far town throws no shadow on itself.

**Requests**
- FX: `inSun()` in `fx/util.js` should let rays through colliders of kind `window` unless `part === 'screen'`; now everything indoors counts as shade.


## Part six: the pit and the pithead
**API**
- `setBiome('pit', seconds)`: no sky, sun, ground or scenery; whatever weather is set, the pit has its own (`below()` in `index.js`), so the order of `setBiome` and `setWeather` does not matter. `setWeather('underground')` goes with it, for the grade.
- `setBiome('pithead', seconds)`: the biome `office` with the headframe standing at x -37, z 62 (`PITHEAD`), 34 m high. The goods sidings run between its legs. The tower itself is still the mission's (`facade.js`). By day use `afternoon`, for the end `evening`: a low red sun on the left, a little behind (7.5 degrees), the town on the right full in its light. `evening` also works in the biome `town`.
- `headframe(turnsPerSecond, now)` and `ropeway(0..1, now)`: the winding wheels and the far buckets coast to what they are asked for, or jump there. `ropeTime` is how many seconds the far buckets have run; the ones that hang from the near tower follow `ctx.time.now` in `facade.js`. `reset()` sets everything going again.
- In the pit `skyLight` and `sky.u.uGround` speak of the light at the camera, lamps included.

**Where things are**: `pithead.js` (`use(scene)` takes the model: nodes `WHEEL_*` turn about their thinnest axis; a plain headframe stands in while `convoy/pit_headframe.glb` is missing), `halos.js` (glow in the dust at all lamps, one draw). The light itself is `src/render/pit.js`, see `render.md`.

**Integration fix**: `pithead.js` imports `convoy/materials.js`: the headframe was loaded before the yard's materials existed and came out all grey.

**Testing**: `tests/environment.pit.test.js`. The outside stays under 100k triangles with the headframe (28k): while that is in the picture the small things of the town, the goods on the right and the pylons are not drawn (`fromBelow()`).


## Part seven: from the airship
**API**
- `setBiome('air', seconds)`: Basin Nine from the Underwriter, 400 m up, at true size and place: town, works, yard and trains (+Z), Head Office with the headframe at world x 269, z -230 (ahead on the right), pans, salt, the Char from z 3900. `setBiome('flats', seconds)`: at the origin on open salt; the town is `FLATS` = 1400 m behind (+Z), its last house 1030 m off, Head Office a little left of the middle for whoever looks at it (+X is on the left then). Lay the settled ship round the origin. Use cuts.
- `setAltitude(metres, seconds)`, `altitude`: the ground is drawn at world y `400 - altitude`, haze and thin cloud with it. Only `air` listens. The belly of the round hull is at y 398, so `altitude` 2 puts it on the ground.
- `townLights(0..1, seconds)`, `lit`: windows of the far houses, street lamps and their pools, from the square outwards. `mast(on, seconds)`: lamp on Head Office's mast, one beat in six seconds; it is in the biomes `town`, `office` and `pithead` too, on the tower one sees there. All off by default and after a reset.
- `setWeather('dusk' | 'nightfall' | 'lamplight')`. `evening` to `dusk` has the sun jump: cut. `dusk` to `nightfall` may fade: the sun sets, then the moon rises.
- `wind` is `ALOFT` = 6 m/s stronger on train 7 in `air`.
- `LAMP_WARM`, `WINDOW_GLOW`, `LAMP_GLOW`, `LIT` in `townlights.js`: use them for `supper`.
- The town creeps along z under the ship and back, 95 m each way, 0.3 m/s at most.

**Where things are**: `townlights.js` (lamps, mast, `Tween`), `wisps.js` (thin cloud at 235 to 362 m), `index.js` `Aloft` (state for the real and the headless module) and `settle()` (puts `field`, everything on the ground, and `seat`, which holds Head Office in its own metres). `town.js` `put(place, slim)`, `uLit`, `dim()`. New numbers in every weather: `under`, `below`, `hullFill`, `cover`, `wisps`, `west`, `land`; older weathers have the neutral value.
- `land` takes light off the town and the salt seen from the ship: the moon is made for the deck, and under all of it the town lay in snow.
- The ground shader takes no shadow map in `air`, and its disc then reaches 40 km.

**Differs from section 19**: `below` is an even light from under everything instead of a true bounce off the deck. The Char is a dark plain on the horizon behind; its fire is hardly seen. End walls of the houses get lit windows after dark which they have not got by day.

**Testing**: `tests/environment.air.test.js` (older weathers by checksum, order of calls, reset, wind, under 120k triangles from decks, skiff and flats). In the page: `const e = __game.ctx.environment; e.setBiome('air', 0); e.setWeather('nightfall', 0); e.townLights(1, 0)`, then step two seconds.

**Known gaps**: the middle of the town is plain blocks with lamps when train 4 is hidden. The ship throws no shadow on the ground. Ten-tonne blocks that land leave no mark in the town.

**Requests**
- Mission: cut into `air` and `flats`; bring `townLights` up slowly (60 s and more) during `back`. (Both done, and `evening` to `dusk` is a cut.)
- Skiff art: light `supper` with `LAMP_WARM` and `WINDOW_GLOW`.

## Part eight: down to the sea
**API**
- `setBiome('cut', seconds)` and `setBiome('harbour', seconds)`: the same land, one name for each half of the way. Basin Nine behind the wharf (windows lit and the mast burning, whatever `townLights` says), the tower on the left with the headframe, the trench with its bluffs, the Underwriter on the salt ahead on the left, moles, foreshore, open sea. Use cuts.
- `tide(0..1, seconds)`, `sea`: level of the sea outside the gate, world y (`CUT.sea`). **0 (low) at the start and after a reset**, so that the basin has somewhere to run to. At low water the foreshore lies bare and wet.
- `setWeather('midnight' | 'smallhours' | 'firstlight')`. `midnight` to `smallhours` may fade: the moon goes down where it stands. `smallhours` to `firstlight` too. `firstlight` works in the biome `town`.
- New numbers in every weather: `mist` (on the open pounds, at their level now), `halo` (glow round lamps), `bank` (fog standing out at sea), `moonR`, `lamps`, `skyCap`. Older weathers have the neutral value.
- `skyLight` and `sky.u.uGround` include the lamps round the camera on train 8.

**Where things are**
- `cut.js`: `landAt(x, z)` is the one truth about the ground (heights along the axis in `FALL`); the plain of `ground.js` leaves a hole where `plateau()` is below 1 (`HOLE_GLSL`, the same sum: change both, the test looks). `GULLIES` are washed out where a race leaves the masonry sideways. Sea, props and moles are one draw each.
- `cutair.js`: `LampGlow` (all lamps of `render.water`), `Mist`, `Bank`, one draw each.
- `CUT_TOWN`: the town is turned a quarter, so that wharf and canal lie where its right-hand edge is. The sidings and sheds round Head Office are left out from here.
- The Underwriter is the node `settled` of `convoy/ship_far.glb`; without the model she is missing and nothing else.

**Testing**: `tests/environment.cut.test.js`. In the page: `const e = __game.ctx.environment; e.setBiome('harbour', 0); e.setWeather('firstlight', 0); e.tide(1, 0)`, then step two seconds.

**Known gaps**: judged mostly on the grey blockout, later in a dozen stills with the canal and barge art of that day. From the quays the walls hide most of the land; one sees it from the wharf over the front wall, from the flight and in cutscenes. The land throws no shadow on itself. The buoy and the wrecks on the mud have no collision, nor has anything else out there.

**Requests**
- FX: `lamp_halo*` and `mist_low*` are drawn here already; keep yours for lamps that are not in `setLamps()` and for puffs at the eye.
- Mission: `tide(1, 0)` for the prologue if the sea should stand high at midnight, `tide(0, …)` before the harbour; `firstlight` with `townLights` falling for breakfast.

## Part nine: the ice works
**API**
- `setBiome('mole', seconds)` and `setBiome('pond', seconds)`: the same land, one name for each half of the way, like `cut` and `harbour`. The sea is ice to the horizon with the swell held in it, ridges and smoking leads; behind stand the Cut (`convoy/cut_far`, with the Receiver in Basin One), the town, the tower, the headframe; the Underwriter lies on the left; beyond the pond the engine house, its stack and the light. Use cuts.
- `frostline(0..1, seconds)`: how far up the Cut the white has got. `frost` is where it is, `frostZ` the world z of its edge. `FRONT` in `rime.js` has the places: 0.10 the sea gate, 0.25 the dock, 0.40 the flight, 0.60 the wharf from below, 0.70 its rear, 0.85 the brine works, 1 the last house. Until somebody calls it, it is 1 in `mole` and `pond` and 0 elsewhere; after a reset too. It works in the biomes `mole`, `pond`, `cut`, `harbour` and `town`.
- On train 8 a called `frostline` also sets `wearGlobals.uFrost` from the place of the camera, so the real sections turn white as the front passes the viewer. From 0.08 on the open sea there is ice. On trains 9 and 4 `uFrost` is left to `render.rime` and `convoyArt.frost`.
- `setWeather('frost' | 'seasmoke' | 'thaw')`. All three have the light ahead on the left, so any of them fades into any other; `firstlight` to `frost` may fade too. `thaw` works in the biome `town`.
- `sea` is `WORKS.sea` in `mole` and `pond`, whatever `tide` says.
- New numbers in every weather: `dogs` (ring and mock suns), `crystals` (diamond dust), `smoulder` (smoke on the leads), `melt` (rime gone and standing about as water). Older weathers have 0.
- `stopvalve:turn` lets the smoke of the stack die in about half a minute; a reset lights the boilers again.

**Where things are**
- `works.js`: `OFF` (`rime.js`) puts the sea gate of part eight where the first section begins. `swell()`, `LEADS` and `RIDGES` are data; the shader says swell and leads a second time, made from the same lists. `FOOT9` is left out of the ice: **what is inside a section, its frozen sea included, is drawn by the section or the hazards.** My ice meets it at `WORKS.sea`, 12 mm lower.
- `rime.js`: `rimed(material)` puts rime on any standard material, behind the front only. `rimeAll(scene)` does it to copies.
- `worksair.js`: `SeaSmoke`, `Plume`, `DiamondDust`, one draw each.
- Small hooks elsewhere: `CutScene.freeze()`, `sinkAt()` (the mud before the gate lies lower under the ice), `TownScene.fromSea()` (only the houses on the side of the sea), the ground shader's hole moves with the Cut.
- On train 9 the salt plain has its hole over the works, the older ground is gone from there, and `coldstore` is a shelter like the dock. Its lamps get their glow here, only while the camera is in it.
- **Cost**: at most 114k triangles (120k allowed) in any view (test), and that is from the top of the stack looking back at everything.

**Texture**: `tools/textures/env_ice.py` (sea_ice.webp), all made by script.

**Testing**: `npx vitest run tests/environment.works.test.js`. In the page: `const e = __game.ctx.environment; e.setBiome('mole', 0); e.setWeather('frost', 0)`, then step two seconds.

**Known gaps**
- Judged on the grey blockout of the sections, in software rendering, in about twenty stills. Look again when their art is in.
- From the quay the walls hide the near ice: one sees far ice, ridges, boats, smoke and the bluffs. All of it shows from the loft, the stages of the pond and in cutscenes.
- Nothing out there has collision. The ridges are thin from close by, and the heaps under them look like a path from high up.
- The older ground does not thaw into anything: in `thaw` four tenths of the rime goes everywhere at once, the rest goes with `frostline(0)`. The sea does not break up.
- In `cut` and `harbour` the ice of the open sea is flat and has neither smoke nor ridges.

**Requests**
- Mission: call `frostline(0, 0)` before the first shot of `frost` and move it from there. At noon, `frostline(0, seconds)` together with `convoyArt.frost(0, seconds)`. If you set `render.rime` yourself on train 8, do not call `frostline` there as well.
- Section art: draw the sea ice inside `mole` (`sea_l`, `sea_gap`) and the outside faces of the walls. Mine begins at the footprint. The facade of the engine house at z -184 is yours, everything behind it is mine.
- Whoever shows `convoy/mole_far`: engine house, stack and light stand here already, in `mole` and `pond`.
- FX: `sea_smoke*` over the leads and `diamond_dust*` round the camera are drawn here already. Keep yours for holes in the sheets and for puffs at the eye.
- Render: in `harbour` with `frost` the sun makes a very bright patch on the water of the basin (`water.js`).

**Requests to the lead**: none.

**After integration.** The mission calls `frostline(0, 0)` before the first shot, 0.85 when it goes over the roofs in `frost`, so the far houses and Head Office are white there too, then from 0 to 1 over the Cut and back to 0 at noon. On train 8 only `frostline` writes `uFrost`. The bright patch on the basin in `harbour` with `frost` is left: no shot goes there.

## Part ten: the electric works
**API**
- `setBiome('pans', seconds)` and `setBiome('station', seconds)`: the same land under two names, like `mole` and `pond`. Pan fields to the horizon at world y 0 round the works (z -536..-824). Basin Nine, the tower and the headframe stand at their own place behind (+Z), the Underwriter on the flats at x 1136, z -470. Use cuts.
- `setWeather('sultry' | 'thunderhead' | 'cellroom' | 'downpour')`, each with the grade of its name. All have the light behind on the left, so any of them fades into any other. `cellroom` is `thunderhead` with the grade of the cell house; the renderer changes the grade there by itself, so nobody has to ask for it. `sultry` and `downpour` work in the biome `town`.
- `thunder(0..1, seconds)`: how far over the cloud has come, `over` is where it is. Below 0.4 the tower stands ahead; at 0.5 the roof is overhead; from about 0.7 it takes the sun; at 1 there is no other sky. Until somebody calls it, it goes with the weather (0.18, 0.55, 1); after a reset too. No cloud in any older weather.
- `lightning({near, dir, at, power})` returns the bearing in radians, `atan2(x, z)`: `(sin, 0, cos)` is the way there, as `render.flash(power, from)` takes it. `at` (world) strikes a place, for marked circles.
- The event `lightning {pos, strength}` as in part one. Under the cloud also `bearing`, `far` (m), `sheet` (inside the cloud, no bolt), `cloud: true`.
- Under the cloud it also speaks by itself while the game is being played, every 34 s at 0 to every 6 s at 1, from 5 km down to 260 m. For those it calls `render.flash` itself; for a `lightning()` on demand the caller does.
- New numbers in every weather: `cloud`, `over`, `rain`, `devils`. Older weathers have 0. `rain` is written to `wearGlobals.uRain` when it changes.

**Where things are**
- `pans.js`: the plan of the fields (`PLAN`, `TRACK`, `panAt`), once for the ground shader and once in JS from the same numbers. `flats.js`: banks under the sections, pipe track, battery house behind the switch wall, ricks, heaps, sheds, wind pumps, pylons, wires. `flatsair.js`: dust devils, rain. `thunder.js`: the cloud for dome, environment map and the brine on the ground.
- `FOOT10` is the sections' own: **what is inside, floors and outer walls included, is theirs.** My clay bank begins at the footprint, 3 cm under the floor. The front of the battery house (z -818 to -824) is the section's, the house behind it is mine.
- Small hooks elsewhere: `TownScene.fromPans()` (the 400 houses on that side), `stationBoxes()` (shadows of the works on the flats), `uRime.w` (rain on everything that is `rimed`), `Storm.cloudburst()`.
- On train 10 `cellhouse` is a shelter (0.15 in the middle, 0.34 at the doors, as `render` has it).
- **Texture**: `tools/textures/env_cloud.py` (thunderhead.webp, 245 KB), a volume marched in numpy, nothing scanned. No models: `tools/blender/flats/` was not needed.
- **Cost**: under 120k triangles in every view of the test; the most is from 30 m up behind the battery house, looking back at everything.

**Testing**: `npx vitest run tests/environment.station.test.js`. In the page: `const e = __game.ctx.environment; e.setBiome('pans', 0); e.setWeather('thunderhead', 0); e.thunder(0.5, 0)`, then step two seconds.

**Known gaps**
- The town's last houses are at z -372, 164 m from the first fence, not 350 m as `current.md` says.
- From the middle of a section the walls hide the near pans; one sees the far ones over the fence.
- The brine on the flats mirrors the cloud as an outline, without its billows (no texture unit left in that shader).
- In the biome `town` the works are not drawn on the horizon.
- Nothing out there has collision.

**Requests**
- **Audio**: `thunder` is not played for strikes under the cloud; `src/audio/station.js` answers the event itself (`cloud`, `far`, `sheet`) and has to keep doing so, or they are silent. In every other weather `storm.js` still plays `thunder`.
- **FX**: dust devils on the flats and rain from 5 m outwards are drawn here. Keep `dust_devil*` for close ones and `rain_sheet*` for drops and splashes at the eye. The heat over far ground is here too.
- **Section art**: outer faces of fences and walls are seen from the high cameras.

## Part eleven: the hill and the still water
**API**
- `setBiome('minster', s)`: the four sections stand on a hill 8 m (`HILL`) over the flats, which are drawn lower for it; Basin Nine, the tower, the headframe behind (+Z), the works on the horizon in the west, the airship in the east (if `convoy/ship_far` is loaded: part eleven has to be in its row in `parts.js`). Physics knows nothing of the hill. Use cuts.
- `setBiome('mirror', s)`: the biome `town` with the flats, and the streets outside the sections, a hand under water to the horizon. The renderer looks at the world twice while it is on, so use it for the ending only.
- `setWeather('steady')` (grade `vesperal`; indoors the renderer makes it `minster`) and `'clear_evening'` (grade `mirror`). The same low sun in the west for both, so one fades into the other: rain thins, the last drops fall wide apart for 26 s, the water rises to cover everything (`flood`). 20 to 30 s is right for that. Both work in `town` too.
- `unroof(sectionId, 0..1, seconds)`: a roof goes: rain, light and grade follow. Undone by a reset. `roofed(worldPoint)`: `'roof'`, `'hole'` or null, as the rain sees it. `WATER` in `minster.js`: levels of the water, flats 0.13, street `TD + 0.06`.
- New number in every weather: `flood`. New event `environment:stage`: land came on stage without a change of train; the main loop has its shaders drawn one at a time first.

**Where things are**: `minster.js` (hill, graves, path, far works, `Flood`), `minsterair.js` (rain and shafts, from the sections' `roofs`). All of it is built by `environment.part11()`: at `part:ready` of part eleven, or when a script first asks for one of the two biomes. Nothing at the start, no pictures of its own.
- The rain never falls under a roof, seen from anywhere; through each hole comes a shaft down to the floor, or to the crypt where the floor has gone.
- The street of the town under water is the hazards' (`convoyArt.mirror`): a level sheet at `WATER.street` with `render.mirror.material({kind: 'puddle'})`.

**The last picture**: from the flats in the east, `(330, 1.7, -60)` towards `(0, 6, -60)`: the sun goes down behind the roofs, all of it twice. From behind the town, `(-210, 2.2, -420)` towards `(0, 14, -60)`: the tower and the white houses in the light, blue sky. Keep the camera under 3 m: the lower, the more mirror.

**Cost**: under 60k triangles and 12 draws for the hill, two more for the rain, one for the water. Worked out in 0.05 s; the lamps of the four sections in 0.17 s, once, when train 11 comes on.

**Testing**: `npx vitest run tests/environment.minster.test.js`. In the page: `const e = __game.ctx.environment; e.setBiome('mirror', 0); e.setWeather('clear_evening', 0)`, then step a second.

**Known gaps**
- The hill ends in the water without a shore of its own; from inside the churchyard its walls hide nearly all of it and of the town.
- The way up the hill (`pathAt(z)`) has no collision; it is for the camera.
- With wet lead under the low sun the roof of the cloister can flare.

**Requests**
- **Hazards, crown**: whoever takes the roof off the crossing calls `environment.unroof('crossing', 1, seconds)`; it also happens by itself at `crown:phase` 3.
- **Mission**: `setWeather('clear_evening', 25)` when the penny is paid; `setBiome('mirror', 0)` with `convoyArt.mirror(true)` behind the cut to the town.
- **FX**: shafts of rain in the holes and rain from 5 m outwards are drawn here; keep `rain_shaft*` for splashes at their feet.

## Part twelve: the open sea
- `setBiome('sea', s)`: water to the horizon, the coast as a line astern (+Z), what is left of the mooring of the bar buoy, eighteen gulls. The ground and all that ever stood on it are put away, so there is nothing at y 0. It comes and goes at half time without dissolving: use cuts. `ctx.environment.sea` is `LODESTAR.sea` in it.
- `setWeather('seamorning')` (grade `lodestar`): the sun 11 degrees up off the port bow (-x, -z), so the gold road on the water lies ahead on the left and the starboard side is cold.
- **`sea.js`**: `SeaScene` (`environment.openSea`), five draws; `MOORING` (world: 54 m to port, 118 m astern; the drum rides the swell, height by `render.sea.heightAt`), `COAST`, `GULLS`. The water is `render/sea.js`.
- Built by `environment.part12()`: at `part:ready {12}`, or when a script first asks for the biome. No files.
- The sky picture of the morning now turns to the sun of whichever early weather is on; `uRoll` in `sky.js` rolls the visible sky, never the environment map.
- **Below decks** the sky is shut out by where the camera is: the hold keeps 26 to 40% (the hatch is thirty metres wide), the tank 17 to 34%. The halos of the lamps are drawn here, as on the Cut.
- **Good places for a camera**: from the mooring, `(-48, 3, -2165)` towards `(-6, 1, -2310)`; against the light, `(70, 3, -2230)` towards `(10, 2, -2330)`; the wake, `(0, 3, -2300)` towards `(-6, -1, -2200)`.
- **Testing**: `npx vitest run tests/environment.lodestar.test.js`; in the page `e.setBiome('sea', 0); e.setWeather('seamorning', 0)`.
- **Known gaps**: the ship makes no way, the tide runs past her at 2.1 m/s (so wake and mooring can both be there). Gulls fly through the gantry if somebody moves it. No spray: that is the effects' (`sea_spray*`, `wake*`).
