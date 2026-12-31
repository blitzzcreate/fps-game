# Render and environment

Real modules: `src/render/` (picture) and `src/environment/` (sky, sun, salt, weather). Both also run headless.

## Frame
sun shadows (2-tile atlas) → world, HDR half float, MSAA, depth texture → n8ao → FX layer (`uHasDepth = 1`) → light shafts, [depth of field] → first-person layer (own small shadow map, reuses the MSAA target) → eye adaptation, bloom → grade + AgX → SMAA → upscale, sharpen, grain.

## API beyond the contract
- `ctx.render`: `setQuality('auto'|level)`, `auto`, `tier`, `gpu` (name), `stats()` → `calls` (= `worldCalls` with shadows + `fxCalls` + `viewCalls` + `postCalls`), `triangles, ms, gpu, frame, scale, width, height, quality`. `pulse()` also takes `color` for flashes. Pulses, grade fades and eye adaptation run on the real time passed to `update()`, once per tick; `draw()` only shows the state, so stepping without drawing advances them.
- Events: `render:ready` (shaders compiled; the picture is black until then, 12 s at most), `render:quality {level, tier}`, `render:restored` after a lost WebGL context.
- **Warm-up** (`src/core/prewarm.js`, `compileThings` in `src/render/index.js`): shaders of what is on stage compile four at a time and each is drawn once, alone (`prime`), because ANGLE on Metal only builds the card's program at the first draw: thirteen first draws in one frame, the guns and hands, killed the context on an Apple M5. Then everything is drawn in portions of at most 24 MB of new data (or one larger thing), one a frame, each waiting for the card. `medium` and up go on with hidden things for a limited time (`AHEAD`, `BUDGET`); the shaders of the rest follow one at a time after loading (`trickle`). It used to be 220 programs in one frame, then 1.1 GB and 23 M triangles in another: enough for a browser to kill its graphics process.
- **Compact hands** (`src/render/lite.js`): with Apple's cards through Metal (`render.compact`) everything lit on the first-person layer uses a shader of 8 KB instead of 125. On an Apple M5 the first draw of `M_view_gun` with the full one lost the context every time, alone in its frame; why is not known. `?hands=lite` shows it anywhere, `?hands=full` turns it off. No pit lamps, room light, rime or crust on it. On the same cards flat values come from the first corner of a triangle (`WEBGL_provoking_vertex`), which saves rewriting every index buffer: keep them equal over a triangle.
- **Loading time** grew with the parts, the frame did not: the opening view takes as long with ten parts as with three. The build writes `assets.json` (a hash per file) and `core/net.js` keeps the files in the Cache API under it, so a later visit fetches only what changed. Bullet meshes (`bulletMeshLater`) of the trains that are not on stage are built when they come on. `trickle` stands still while somebody plays.
- **New areas**: after `convoy:train`, `run:start` and `run:respawn` the loop calls `render.prepare()`; while `render.holding` is true the game stands still and the new shaders are drawn one at a time.
- **Lost context** (`src/main.js`): a page with what was being done at the time, kept in `localStorage` `hardpan.crash`; the game then starts on `low` until a quality is picked in the settings. It never reloads by itself, because repeated crashes make the browser switch graphics off everywhere.
- `setDof({focus, aperture})` is applied exactly as given, no smoothing: animate it yourself, `null` cuts it off at once.
- `ctx.environment`: `sunDir` (moves: 26° by day, 17° in the storm, 9.5° at sunset, so do not cache `CONFIG.sunDir` for lighting), `lightning({near, dir})`, event `lightning {pos, strength}` (thunder is played already, from the strike and after its travel time), `ruts.add({on(), at(out), gauge, half})` for wheel or track marks behind anything that drives on the salt.
- **Storm staging:** `setWeather('storm', s)` with `s > 12` darkens and shows the front on the horizon; `dustWall({from, seconds})` brings it down, and it comes by itself 20 s after `s`. `s <= 12` is an instant storm.
- **Haze for custom shaders** (`src/render/atmosphere.js`): spread `atmoUniforms` by reference, include `ATMO_GLSL`, then `atmoApply(colour, ray)`, or `colour *= atmoTransmittance(ray)` for additive things; `ray = world - cameraPosition`. `FX_HAZE_GLSL` gives `vec4 fxHaze(world, eye)`. Built-in materials need nothing.
- **Shared light chunks** (`src/render/lighting.js`): every lit material gets the sun shadow and `hpBounce()`, which removes salt glow from below for points over a deck or in the convoy's shade.

## Rules for others
- Keep the number of lights constant; changing it recompiles every material. Only the sun casts shadows.
- Shadow maps draw both faces, so single-sided sheets cast too. Casters under 0.6 m radius are skipped in the wide tile. Meshes with `frustumCulled = false` are drawn into every tile, always.
- Everything opaque in `viewScene` casts and receives there, inside a 1.5 m box in front of the eye. Additive materials on that layer are patched so they do not punch holes when it is composited.
- `masks.r` (baked occlusion) has a floor of 0.17 in `WearMaterial`: a vertex baked black still gets some light.

## Look
- `src/render/grade.js` `GRADES` and `src/environment/weather.js` `WEATHER` are plain numbers that cross-fade; almost all art direction happens there. `key` is the mean log2 luminance a grade was tuned for (eye adaptation leans on it, -0.28..+0.5 stops). `anti` lights the clouds across the sky from a low sun (sunset only).
- Ground: `src/environment/ground.js`, one shader. Lanes match the crawler tracks at |x| 7.05 (8.05 under the gun deck). Below 3.2 m camera height a displaced mesh replaces the inner 14 m. Motion blur follows the ground's speed relative to the camera.
- Textures: `tools/textures/env_salt.py`, `env_dust.py`, `env_sky.py` (run with the shared bpy Python). Skies are a 512x128 HDR base plus a 4096x1024 detail layer, about 0.4 MB each.

## Quality
`src/render/quality.js`. low 720p-class without MSAA, AO or weapon shadows; medium 1080p, MSAA 2; high 1440p, MSAA 4; ultra 4K, full-size AO, 4096 shadows. `auto` guesses from the GPU name, then steps the 3D resolution (100..50%) and finally the tier. It uses GPU timer queries where the browser offers them.

Draw calls at `high`, all modules real, both shadow tiles every frame: tail 158, refinery 302-318, crane car 274-302, outriders 298, gun deck 190-239, boss 187-213; 0.7 to 1.6 M triangles. 24-29 of the calls are post-processing.

## Testing
- `npx vitest run tests/render.test.js`
- `&q=low|medium|high|ultra` on any `play.html` shot; `shot` never scales resolution and defaults to high.
- In the page: `__game.ctx.environment.setWeather('storm', 0)`, `__game.ctx.render.stats()`. After a jump from day to storm, step about two seconds before the shot so the exposure settles.
- To see the ending: start at `cp=boss_3`, then `const b = __game.ctx.boss; b.script.stop(); b.script.run(b._die())`.

## Known gaps
- **Never run on a real GPU.** Frame rate, the tier guesses and the look on a real screen are unverified; only draw calls, passes and software-rendered stills were checked, in Chromium only.
- Reflections in brine show the sky and boxes for the vehicles, not robots or effects.
- Point lights light the salt but cast no shadows. The boss's crawlers leave no ruts (`ruts.add` is there for it).

## Requests
- **Turrets:** `toSkinned` without `radius` turns culling off, so all three turrets are drawn from everywhere: 48 of 145 calls when standing on the tail car. Pass `{ radius }`.
- **Convoy:** `DYN_shutter_1` and `DYN_blast_door` have about 70% of their front vertices baked black (panel corners sit under the frame bars). The floor above hides the worst; subdividing the panels and baking again would fix it.
- **Audio:** `thunder` is not marked `late`, so `storm.js` passes the travel time as `delay`. If you mark it, remove that `delay` or it counts twice.
- **Mission:** `cp=ending` opened directly fails, because no weapon is owned yet and `Arsenal.loadout([])` selects `undefined`. Not reachable in play.

## Part two
- **Grades** `night`, `ember`, `dawn` (`src/render/grade.js`). Night weathers carry their own `grade`, so `setWeather` is normally enough. Night is open about 0.7 stops more than the day, with lifted blue shadows and bloom at 0.6: lamps and slag keep the radiance they have by day and read as much hotter. Emissives above about 6 turn to flat white at night; if molten things should stay orange, author them at 2 to 5.
- `environment.sun` is the key light in every weather: at night it is the moon, behind-right, 21 degrees up. `sunVisibility`, shadows and the weapon's own light follow it with no special cases. During a change between sunset and night (or night and dawn) its intensity passes through zero halfway and it changes sides there.
- `uAtmo` slot 6 is now the glow of far fires along the horizon (`atmosphere.rim`, `rimFall`), part of `atmoInscatter`, so everything hazy gets it. Zero in part one.
- The ground shader and its shadow boxes take the vehicles of the train on stage (`convoy.train`) plus the outriders; the crushed lanes follow the Vesper too.
- Light shafts turn cool with the moon. Lightning is scaled down by 72% at night because the eye is wide open.
- Draw calls at `high` with convoy, fx, player and weapons real: slag car 190-215, foundry 187, cast house 150-195; 250 beside the Meridian during the crossing.
- Known gaps: nothing here has run on a real GPU either. In ashfall the horizon is red, and enemy eyes are red too; the deck lamps and moon carry the contrast.

## Part three
- **Grades** `morning` (crisp, open blue shade, little bloom and grain) and `smoke`. The weathers carry them.
- **Halls:** `setShelter({x, half, z0, z1, top}, {deep, mouth})` in `lighting.js` takes most of the sky's light away under one roof; every lit material asks `hpShelter()`, the weapon asks `shelterAt()`. The environment sets it from the `roof` collider of `depot` while train 3 is on stage. The sun is left to the shadow map, so the roof must cast. `deep` 0.46 is the light left in the middle: the one number to turn if the shed is too dark or too bright. The eye adds up to half a stop, lamps come on top.
- On train 3 `hpBounce()` is 1 everywhere: the ground is all round, not below a deck.
- Fixed: under a low sun the wide shadow tile reached further along the ground than its far plane, which drew a big false shadow for high cameras (also possible at sunset and dawn).
- `uHpLight` has 9 slots now.

## Part four
- **Grades** `noon` and `steam`; the weathers carry them. `noon` is a stop below `morning`, with contrast in the middle and a long shoulder: radiance 1.6 (weathered roof in the sun) shows at 0.91 of white, 2.0 at 0.95. `tests/render.test.js` ("white houses at noon") holds roofs below 0.95 and keeps a dark robot apart from a shaded street.
- **For whoever paints the town:** keep lime and plaster at a linear albedo of 0.65 to 0.75, 0.80 at most. Above that roofs lose their grain; the blockout's plain white already looks blank.
- Exposure and eye adaptation work as before, no code changed; only `key` differs (-0.7 noon, -0.8 steam).
- `hpBounce()` is 1 wherever `convoy.still`. The shelter of the transfer shed is used for the boiler house too, taken from the `roof` collider of `works`. The hollow houses in the rows are not covered: there is one shelter slot.
- Known gap: not seen on a real GPU or a real screen.


## Part five: indoors
- **`interior.js`**: the light of the halls, for every lit material, from the layout (`HALLS`). Inside, the environment map is replaced by `hpRoomLight()` (sky through both rows of windows, the sun thrown up by the floor, fill, ink-blue emergency lamps with the blinds) and `hpRoomMirror()` (reflections: bright windows where they really stand). Materials with baked room light (`convoy/officemat.js`) take only part of it. `setRoom(null)` switches all of it off; the environment calls it.
- **Sun**: only the shadow map lets it in. In a hall the near tile follows the camera up and the wide one is fitted to the hall and stands still (4 to 5 cm a texel). Where the map knows nothing, a point inside the tower is dark. Blinds are cut in the shader (`hpBlinds()`, slats every 0.42 m).
- **`beams.js`**: dust in the sun, marched through the shadow map at half size (a quarter on low), three passes, only while the camera is in a hall. `ctx.render.beams.strength` is light per metre.
- `atmoGlass()` in `atmosphere.js` dims what stands outside, or the windows would burn out.
- `sunVisibility` looks through window glass; `shelterAt()` answers for the halls, so the hands match the room.
- **Grades** `office` and `blackout`.
- **For the art**: outer walls and ceilings must cast shadows, glass and blinds must not.
- Known gaps: windows out of step with the rest (last one in Records and in the Counting House) are missing from reflections. Reflections do not know galleries or furniture. Never seen on a real GPU.

## Part six: underground
- **`pit.js`** is all the light of the pit, for every lit material (`lighting.js` puts it in the chunks). Nothing in it is a three.js light: no recompiling when a lamp comes on, one branch on a uniform above ground. The environment sets `ctx.render.pit.share`; numbers are in `PIT_LOOK`.
  - *What the salt carries*: a dim even light, a little different on every side of a block. With every lamp out the eye opens 1.5 stops in two seconds (`pit.night`, `grade.night`) and closes in a third of a second. Turn `dim` and `open` if it is too dark or too bright.
  - *Mains and lamps that burn by themselves*: a 3D texture (36 x 18 x 204, 1 MB) worked out from the layout with the salt in the way, 40 to 220 ms a district, one district a tick, right after the cut into the pit. It lights what moves and what has no baked light. A shader with the lamps baked in says `hpLampsBaked = 1.0;` before the lights (`convoy/pitmat.js` does).
  - *Cap lamp*: on the player's head (it stays there in cutscenes and photo mode), a full cone of about 32 degrees with a soft edge, dim spill to 72 degrees, half strength at 7 m, ends at 38 m, a small lag. On `high` and `ultra` it casts shadows: it borrows the first tile of the sun's map (`SunShadow.lamp`), from 1.6 m on: nearer, the simplified casters of the districts would cut into the beam. The gun gets the same light in its own space.
  - *Lamps of machines*: `const h = ctx.render.pit.add({node, dir, length, angle, color, power})`, or `pos` in place of `node`; `h.level` 0..1, `h.off()`. `dir` is in the node's frame (default -Z), `angle` the full cone in degrees, `power` irradiance close by (cap lamp 5.2). The four that matter most are lit, pillars stop them. A reset takes all down; a level above 0 hangs one up again. Standing in a beam closes the eye again. **Do not add SpotLights or PointLights.**
- **Integration fix**: the field is worked out during the cutscene at the headframe (biome `pithead`), so the cut into the shaft waits for nothing; starting at a checkpoint it is done under the black (150 to 410 ms in the first tick).
- **For effects**: `PIT_GLSL` and `pitUniforms`: `hpPitAir(world)` is the light on a grain of dust; `ctx.render.pit.light` the same at the camera, `airAt(p)` anywhere on the CPU.
- **`lampdust.js`**: the cap lamp's beam in the dust, one full-screen pass (`pitDust` in the weather). Other beams are FX's `lamp_beam`.
- **Muzzle flashes** are the point lights FX has always had; they work in the pit unchanged.
- **Grades** `pit` and `evening`.
- **Cost**, `rooms`, software WebGL, 960x540 on `high`, best of nine frames on a busy machine, in ms: the same view under the old sun path 823, pit dark 799, main on 987, lamp and main 1245, with the lamp's shadow map 1337 (43 more draws), four machine lamps on top no measurable difference. `low`: 788, 502, 718, 942. Only good for comparing with each other.
- **Differs from section 18**: a main is not six real lights near the camera but the field above plus pit art's bake, and there is no shadow from single lamps of a main on robots. Field and bake are two sums for the same lamps: change a lamp in the layout and only the field follows by itself.
- **Known gaps**: falls and dropped props do not stand in the light of a main, and a road fall lets machine lamps through (only `pillar`s stop them). The simplified casters sometimes throw a lumpy shadow along a wall close beside the player. Never seen on a real GPU.
- **Testing**: `tests/render.pit.test.js`. In the page: `const c = __game.ctx; c.environment.setBiome('pit', 0); c.environment.setWeather('underground', 0); c.player.giveLamp(); c.convoyArt.lights.set('rooms', true, 0)`, then step two seconds.

## Part seven: the airship
- **Grades** `dusk`, `nightfall`, `lamplight`; the weathers carry them.
- **`ship.js`**: light inside the hull, for every lit material, on while the biome is `air`. `hpShipIn(p)` knows the round body from the layout (`hullAt`), the squarer keel (`INSIDE.keel`), the open bow and the half-open tail. Inside, the sky is replaced by an even fill (`hullFill`) and the glow of the cloth, stronger on the side of the light (`cover`); sun and moon come in only where the shadow map says so. A surface asks 0.7 m along its normal, so one skin is bright outside and dim inside. `shelterAt()`, `skyLight` and `sky.u.uGround` follow.
- **For ship art**: `hpCover(world, inward)` gives the glow of the cloth from inside to any standard material. `getIBLIrradiance(outer)` with an outward normal still answers with the open sky, which is what `M_a_lining` does already. `hullFill` stands in for the sky inside, so what `masks.r` leaves of the sky there is a share of that.
- **Belly of the hull**: `under` in the weather lights things from below on the side of the sun, `below` evenly. Both go into the environment map; no lights were added.
- **Shadows**: above y 200 both tiles follow the camera's height. Points beyond the map's depth (the town) are lit.
- **Crimson and eyes**: `#d4145a` stays bluer than it is green in both grades and the eyes never do (`tests/render.air.test.js`, and by eye at 25 m). That holds up to a radiance of about 2. From about 4 on, both turn to white in the middle and only the halo tells them apart. `M_glow_wax` was at 5 then and is at 2.2 now.
- **Older parts**: the shared shader chunks changed, so five views (Foundry at `night`, Halt at `noon`, Lobby at `afternoon`, Landing, Depot in `smoke`) were drawn with the old and the new code: not one pixel differs. The same view for `clear` on the salt timed out and was not compared; a test holds the numbers of every older weather and grade.
- **Testing**: `tests/render.air.test.js`
- **Known gaps**: never seen on a real GPU. In `dusk` the middle of the belly is still more slate than copper; turn `under` up for more. `low`, `medium` and `ultra` were not looked at in part seven, nor was a frame rate measured.

**Requests**
- Underwriter, hazards, ship art, enemies (the adjuster's and rigger's lamps): keep crimson at a radiance of 1 to 2 (`emissiveIntensity` about 2 for `0xd4145a`) wherever it has to be told from an eye.

## Part eight: the Cut
- **Grades** `midnight`, `smallhours`, `firstlight`; the weathers carry them.
- **`water.js`**, `ctx.render.water`: `material({tint, foam, sea})`, one shared material a kind. No reflection pass: environment look-up for the sky (closed under the dock's roof), streaks worked out for the moon, muzzle flashes (FX's point lights) and the 24 lamps nearest to the camera, foam lit by the same lamps, a skin of salt along stone, and a depth from the layout (`BASINS`), so that a hand's breadth of water shows the mud. `u` holds the shared uniforms; the renderer calls `update()`.
  - Geometry: `position`, `normal`, `foam` vec4 (x foam 0..1, y metres to stone / 4, z, w flow / 12 m/s), as the hazards write it. Everything but `position` may be missing. `foam: 0..1` in `material()` is how much of the mask shows. `sea: true` wants `bed` (height of the ground, world y) instead.
  - `setLamps(list)`: `[{pos, color, power}]`. Until it is called the lamps are those of the layout. The list is read every frame: change `power` to switch a lamp, 0 is out. Glow (environment) and reflections follow; `canal.js` and baked light do not. `outside` is the environment's (moles).
- **`canal.js`**, `ctx.render.canal`: lamplight for all that moves, on while train 8 is on stage. A field worked out once from the lamp markers with quays, walls and roofs in the way, looked up in one 3D texture; it borrows the pit's (same size) and gives it back, so no texture unit was added. Numbers in `CANAL_LOOK`; the weather's `lamps` scales it. `canal.add({node | pos, dir, length, angle, color, power})` hangs a real lamp on a machine, same handle as `pit.add`, four at once, no shadows.
  - **A material with the lamps baked in must say `hpLampsBaked = 1.0;` before the lights**, as pit art does, or it is lit twice.
  - Lamps that hang high in the dock are 2.2 times as strong (`lampPower()` in `water.js`): bake them the same.
- **Starboard green** (`#00d68f`) reads as mint beside the green cross and the blue-white coil at 25 m up to a radiance of about 1. At 2 it burns to near white in the night grades and only a hue of mint is left; there it is hard to tell from the coil. **Keep it at `emissiveIntensity` 0.8 to 1** and let the size and the halo do the rest.
- **Testing**: `tests/render.cut.test.js`.
- **Older parts**: the shared shader chunks changed, so six views (Halt `noon`, Keel `nightfall`, Lobby `afternoon`, Foundry `night`, Tail `clear`, Rooms `underground`), blockout, were drawn with the old and the new code: not one pixel differs.
- **Known gaps**: never seen on a real GPU or in motion, no frame rate measured. Foam of a race is soft and flat from 15 m on, where its fine bubbles are smaller than a pixel. A tide that stands higher than the basin was not looked at. Water mirrors no walls, barges or robots, only sky and lights; a lamp behind a wall can still show in the water. The field knows no barges, lot crates or leaves. `low` was looked at once, `medium` and `ultra` not.

**After integration**
- The stand-in renderer calls `water.update()`. Lantern and diver's lamp hang on `canal.add()`; the Receiver and the floats say `hpLampsBaked`, because they work the lamps out themselves.
- Under the dock's roof the water mirrored nothing but the lamps and was a black hole in the picture. It has a dim warm band low down now, for the lit walls.
- New: grade `breakfast` (the last two shots), `wearGlobals.uDeep` (1 while `canal` is on: no salt on what stands far below the street).

## Part nine: the ice works
- **`ice.js`**, `ctx.render.ice`: `material({tint, glaze})`, one shared material a kind. A standard material with a surface of its own, so sun, shadows, sky, flashes and haze are everybody's. Dark clear ice: cracks looked up at four depths along the bent line of sight, bubbles, a little of what is really below shines through. `glaze`: milky, for solid ground.
  - Geometry: `position`, `normal`, `ice` vec4 (x 1 ice .. 0 open water, y dark and wet, z grit, w metres to the bank / 4), as the hazards write it. Everything but `position` may be missing. The edge of a hole is where x is 0.5. The pattern lies in world metres on the plane a face looks along, so the sides of a block and a slope work too, but it swims on things that move.
  - What is dark mirrors less than it should (`iDull`), or it would be as bright as the sky at a flat angle. In the cold store the ten nearest lamps stand in it.
- **`rime.js`**: `wearGlobals.uFrost`, 0..1. Every `WearMaterial` has rime; its parameter `frost` scales it (1, 0 for never), and whatever is `emissive` has none, nor has what is in the player's hands. It grows on what looks up or into the wind (`RIME_WIND`: from the right, a little from behind) and on worn edges (`masks.g`). Blue-white, in feathers, with facets that glitter up to about 40 m.
  - `withRime(material, k, metres)` for other lit materials with a uv; `RIME_PARS` with `hpRime()`, `hpRimeColor()`, `hpSparkle()` for shaders, `rimeUniforms` go with it. `frostTexture()`: r cracks, g clouds, b bubbles, a feathers; worked out at the first use, half a second on a slow core.
  - `ctx.render.rime.set(v, seconds)`. It goes to 1 with train 9, down to `THAW.left` in `THAW.seconds` after `stopvalve:turn`, to 0 on any other train. In between it writes nothing, so `convoyArt.frost` may write `uFrost` itself.
- **Grades** `frost`, `coldroom`, `thaw`. Under the roof of the cold store the renderer changes `frost` and `thaw` to `coldroom` by itself, and back. Any other grade is left alone.
- **`canal.js`** now has two sites: `render.canal.site` is `SITES[9]` on train 9, `SITES[8]` else; the renderer sets it. The field covers the cold store only, `canal.share` need not be set. `inStore(p, margin)`, `COLDSTORE`, `lampsOf(COLDSTORE)`. Baked materials say `hpLampsBaked = 1.0;` as before; hanging lamps count 2.2 (`lampPower()`).
- **Stamp purple** (`#b041ff`): keep it at a radiance of 0.5 to 1. At 2 it still holds in `frost`, in `coldroom` it burns to near white.
- **Testing**: `tests/render.works.test.js`.
- **Seen** on `mole`, `pond` and in `coldstore` with real environment, section art, hazards and robots, 960x540, `high`, and `thaw` once on the pond.
- **Older parts**: the shared chunks changed (the field's z range is a uniform now, rime behind a uniform). Wharf `midnight` and Tail `clear` were drawn with the old and the new code: nothing differs but film grain and the sway of the gun.
- **Known gaps**: never on a real GPU or in motion, no frame rate measured; `low`, `medium` and `ultra` not looked at. Ice mirrors sky and lamps, no walls or robots. Grit in the mask (`z`) was only looked at as the hazards draw it on glaze. Glitter on rime in the shade is a little too lively close by.

**Requests, part nine**
- **section art / convoy** (`src/convoy/vehicle.js`, `_buildLods`): train 9 needs `{ shadowError: 0.02, strict: true }`, as train 6 has. The simplified shadow casters of `mole` have long false triangles (one of 276 m2 across the channel, one of 64 m2 from the sea gate to the first trestle): a false shadow with a straight edge right of `cp_mole`.
- **section art**: `M_works_hoar` stays white in the thaw; scale it with `uFrost`.
- **hazards**: a cold plate that is spent gets rime over its face: give plates `frost: 0`. The rime on the headers has a hard edge, black against white; `hpRime()` has a grey veil round its patches now.
- **enemies**: a light frosting is `hpRime(n, uv, open, edge, 0.3, bump, rough)` in `RobotMaterial`, before the emissive parts, never on eyes, lamps, plates.
- **mission**: `setGrade('coldroom')` is not needed. A scene in the store that wants another look sets any grade but `frost` and `thaw`.

- **After integration.** All four requests are done. The grey veil at the edge of rime is made of small crystals close together: single needles on bare stone looked like scratches from close by. Nobody saw black wear materials again in some eighty stills with every module real; the cause of the one early picture is not known.

## Part ten: the electric works
- **`brine.js`**, `ctx.render.brine`: `material({tint})`, one opaque standard material for the floor of every pan, so sun, shadows, sky, flashes and haze are everybody's. Attribute `brine` (vec4) as the comment at the top of the file says; **the layout is the ground job's, unchanged**. New in that comment: what `y` means on the way up (0.25: 2 m round the bar, 0.5: 7 m, 0.75: everywhere). Without the attribute a pan is dry.
  - `x` between 0 and 1 is brine in the low places with a white rim, so flooding and drying need nothing else. The mirror is the environment map: no walls, no robots. Under the roof of the cell house the six nearest lamps stand in it.
  - Rings: rain by `wearGlobals.uRain`; `brine.ring(pos, power)` for a foot, called by the renderer for `player:step`, `player:land`, `enemy:step` with surface `brine`. Six at once.
  - Its texture (`panTexture()`: cracks, plates, branches, swell) is worked out at the first use, no file.
- **`crystal.js`**, `ctx.render.crystal`: `material({tint, own})`. Needs only `position`: facets come from the triangles, the pattern from the metres of the thing itself. `uLive` (0..1) lights all of them; `own: true` gives a copy with a `userData.uLive` of its own (the brighter counts). Float attribute `glow` (may be instanced, 1 where missing): 0 is a crystal whose blue has gone out, dull salt.
- **`crust.js`**: `wearGlobals.uCrust`, `uRain`, both 0..1, on every `WearMaterial`. Crust is scaled by the parameter `frost`, like rime, and is never on what is `emissive` nor in the player's hands. Rain: darker, glossy, running; nothing under the one roof `hpShelter()` knows. `withCrust(material, k, metres)` for other lit materials with a uv; `CRUST_PARS` with `hpCrust()`, `hpWet()` for shaders, with `crustUniforms`. **The renderer writes neither number and does not reset them**: `uCrust` is `crystalart.js`'s, `uRain` the weather's and `rainfall()`'s.
- **`flash.js`**, `ctx.render.flash(power 0..1.3, from)`: lends the sun lamp to the cloud for up to 0.32 s (two strokes), white, a little over twice the light the sun throws on level ground, with real shadows; the picture opens by a quarter of a stop at most. `from`: a direction, a bearing in radians, or nothing (then the last `lightning` event, or over the works). At least a second between two, and no flash is lost on a slow frame.
- **`ctx.render.storm.set(v, seconds)`**: grey-green and 0.3 stops down at 1, on top of any grade and the same for ground, works and sky (`STORM`). It does not touch sun or sky: that is the weather's.
- **Grades** `sultry`, `thunderhead`, `cellroom`, `downpour`. Under the roof of the cell house the renderer changes the other three to `cellroom` by itself, and back (`ROOMS` in `index.js`, which holds the cold store too). Any other grade is left alone.
- **`canal.js`**: `SITES[10]`, the cell house, `inHouse(p, margin)`, `CELLHOUSE`. Same field and rules as the cold store: **materials with baked lamps must say `hpLampsBaked = 1.0;`**. `canal.mains` is 0.4, 1 while `convoyArt.station.active`; the renderer sets it.
- **`beams.js`** has a second kind of room (`house`): dust in the sun under the sawtooth roof, wherever the shadow map lets it in.
- **Vitriol blue** (`#2a5cff`): keep it at a radiance of 0.5 to 1, in the cell house 0.4 to 0.8. Above that its red comes up and it goes pale towards the coil.
- **Testing**: `tests/render.station.test.js`.
- **Seen** at 960x540 on `high`, software WebGL, real convoy and environment: `panfield` (wet, warning, live, drying, pillars, one flash), `cellhouse` with lamps, `beds` in `downpour`, crust and rain on the street of `halt`. `sultry`, the dry clay and `storm` at 1 only on the blockout.
- **Older parts**: `halt`, `mole` and `tail` (cp=), drawn with the old and the new `src/render`, are the same to the last bit (grain off).
- **Cost**, ms a frame, least/middle of 8 to 10 on a busy machine; good only for comparing. `panfield` blockout: plain material in the pans 320/395 and 357/402, dry 366/465 and 391/454, wet 467/488 and 453/475, live 441/525 and 508/526, rain 428/478 and 406/495; the frame of a flash about 930 (the wide shadow tile is redrawn). Street of `halt`: without crust and rain in the shader 1469 to 1654, with them switched off 1495 to 1703, on: no difference beyond the noise. Old against new code: `halt` 1502 / 1781, `mole` 1485 / 1577, `tail` 1475 / 1769 (least). Software WebGL works out both sides of an `if`; a graphics card skips them.
- **Known gaps**: never on a real GPU or in motion; `low`, `medium`, `ultra` not looked at. The shiver before a strike is corrugated at a flat angle. The dust beams of the cell house were not looked at on their own. Rings under feet were tested, not seen. Crust covers whole fields of smooth wall, painted signs with them; `frost` below 1 keeps it off.
- **Requests**: none open. Whoever calls `flash()` more than once a second gets one flash.

## Part eleven: the minster
**The attributes of saltstone and of still water (fixed; build against this).** Both work before they are loaded and without a screen.
- `ctx.render.saltstone.material({tint, own}) -> Material`: one shared opaque standard material for every stone. In a GLB call it `M_saltstone` and the loader puts it in. Merge or instance as you like.
  - `position` in metres, `normal` as you model it (sharp when whole, round when worn or thin). No uv needed: the pattern lies in the metres of the thing itself (instance scale is taken into account), y 0 is the foot of a wall.
  - `masks` (vec4, what Blender's `COLOR_0` becomes; missing = 1, 0, 0, 1): **R** occlusion, 1 open. **G** worn edge, paler and rounder. **B thinness**: 0 is half a metre of salt or more, 1 is two centimetres, linear in between; bake it as `1 - thickness / 0.5`. Light comes through where it is high. **A** joints: 1 lets the shader draw the sawn blocks (courses of 0.45 m, flags of 1.5 m on floors) while the stone is whole, 0 if you have modelled them or it is a carving.
  - `melt` (vec4, per instance or per vertex; missing = 0, 0, 0, 0.5): **x wear** 0 whole .. 1/3 worn .. 2/3 thin .. 1 gone, the same number as `stones.list[].wear`. It fades the tooling and the joints, deepens the runnels and lets more light through; the shape is yours, changed at the stages. From 0.9 to 1 the stone slumps towards its own y 0: the last half second. **y wetness** 0 dry, 0.5 rain, 1 under a stream: sheen, slush, water running down. Rain in the open (`uRain`) is added by itself where there is sky. **z light behind** 0..1: more warm light through the thin parts than the lamps give, for the moment you want it read. 0 is right nearly always, lamps are found by themselves. **w seed** 0..1, constant over a stone, so that no two look the same.
- `ctx.render.mirror.material({kind}) -> Material`: still water. `kind: 'sheet'` (default) lies over a floor a hand deep, `'puddle'` has an edge. Level geometry facing up. `flood` (float, per vertex or instance, missing = 1): 0 dry, between the two it stands in the low places first, 1 covers everything. Whoever draws it needs nothing else; the picture in it is the renderer's business. `mirror.ring(pos, power)` for a foot, by itself on the surface `puddle`.
- Files: `saltstone.js`, `mirror.js`, `holes.js`; the picture `minster_salt.webp` (`tools/textures/minster_salt.py`, 0.5 MB) is asked for when part eleven is (`part:wait`), never at the start; until it is there the stone is plain.
- **Light through salt** is worked out, not traced: sun, sky and the nearest `SALT_LAMPS` lamps on the far side of a face; honey-coloured when it is thick, white when it is thin. The lamps are the `light` markers of the sections (the environment calls `saltstone.setLamps`). A lamp that goes out: set its `power` to 0.
- **Holes in roofs**: `holes.js`, cold light from above under every hole, in saltstone by itself; `withHoles(material)` puts it on any other lit material (granite, oak: once, before it is drawn), `HOLE_LIGHT_GLSL` is for shaders.
- **Lamps**: `SITES[11]` in `canal.js`, one field for all four sections and the crypt. Salt does not stand in its light, because it goes. Materials with baked lamps say `hpLampsBaked = 1.0;` as before.
- **Under the roofs** (`MINSTER_ROOM`: nave, chapter house, crossing) `vesperal` becomes `minster` by itself, and the sky is shut out to 17%. With the roof of the crossing gone (`environment.unroof('crossing', 1, s)`) that is outdoors.
- **The second look** (`mirror.planar`, set by the biome `mirror`): the world once more from under the water, before the picture itself, 0.4 / 0.5 / 0.6 of its size each way on medium / high / ultra; things under 0.006 of the distance, effects and hands are left out (`userData.once = true` leaves out more). It reads last frame's shadow maps. On `low` none: sky from the environment map and the sun. `stats().mirrorCalls`. `mirror.level` follows the camera: street or flats.
- **Testing**: `npx vitest run tests/render.test.js` (the last two groups), `tests/environment.minster.test.js`.
- **Seen** at 960x540 and 1280x720 on `high` and `low`, software WebGL, with the real sections where they stood already: churchyard, nave, chapter house, crossing with and without its roof, the hill, the street under water, the ending from four sides. `medium` only in the churchyard; `ultra` not looked at.
- **Cost** of the second look, ms a frame on a busy machine with software WebGL, `high`, from the flats: 709 and 820 with, 546 and 640 without, so 22 to 23% of the frame, 146 draw calls.
- **On `low`** a row of plain fronts, worked out in the shader (`uTown`), stands in the water for the town, or the sun would shine through it.
- **Known gaps**: never on a real GPU, nor in motion. The water knows one level at a time. A lamp shines through every stone between it and a face, not only the first. Holes in roofs light what stands behind a pier as well. Smoke, lamps' halos and rain do not stand in the water.
- **Requests**: none open.

## Part twelve: the Lodestar
- **`sea.js`**, `ctx.render.sea`: `material()` (one opaque shader, `M_sea`), `level`, `heightAt(x, z)` (world y of the water now, swell and roll: for spray, wreckage, the skiff), `sway` 0..1 (how much of the roll there is; 0 for a camera that lies in something that rolls itself; a reset puts it back to 1), `tick(time)` (the environment calls it), `turn`, `back` (the roll as quaternions). `toHull(x, z)`: metres to her side.
  - No second look at the world, on any quality. The sky comes from the environment map; the ship stands in the water, and throws her shadow on it, as five boxes (`HULL`); on `low` only the shadow. **Section art that reaches outside `sides` is not in the boxes**, and the water is cut away 0.6 m inside `sides`: the hull has to cover that.
  - The horizon rolls 1.5 degrees about the keel (`ROLL`), with sky, sun disc, glitter, coast and mooring; deck, sunlight and shadows stand still. At her side the water goes up and down by half a metre more than the swell.
- **`field.js`**, `ctx.render.field`: the renderer draws the lines by itself for every coil that `ctx.physics.magnet` says is `warn` or `on`: one draw for up to 8 coils, on the FX layer. **Nobody else has to draw them.** `material()` and `geometry()` are there for anybody who wants more (attribute `uCoil`: how much 0..1, seconds on, reach, seed; FX layer only). `near` 0..1: how close a live coil is.
  - The three nearest live coils light what is round them, through the lamps of machines (`canal.add`), of which there are four: one is left on this ship.
- **Grades** `lodestar` and `tween`. Below decks (hold, cable tank: `BELOW12`, `belowAt`, `inBelow` in `canal.js`) `lodestar` becomes `tween` by itself and back again, so a script need only ask for `lodestar`; whoever asks for `tween` keeps it on deck too. A live coil close by lifts violet in the shade of any grade (`grade.coil`, `COIL_TINT`).
- **`canal.js`**: `SITES[12]`, the hold and the tank, sodium lamps from the `light` markers. Materials with baked lamps say `hpLampsBaked = 1.0;`. A site may now have a `lamp` colour, a reach a list `solid` of more kinds that stand in the light.
- **Prewarming**: the lines are built at `part:ready {12}` or `convoy:train {12}` and are visible with nothing in them from then on; the sea comes on stage with `environment:stage`. Both are therefore in `render.prepare()` before the first picture.
- **Testing**: `npx vitest run tests/render.lodestar.test.js`.
- **Cost**, ms a frame, software WebGL, busy machine, 960x540 `high`, sea over two thirds of the picture: 615 to 696 with the water, 349 to 372 without. That is the shading of the sheet itself; `stats().mirrorCalls` is 0.
- **Known gaps**: never on a real GPU, nor in motion. Whatever is not in the boxes (robots, the gantry, the Lift) does not stand in the water. Lamps are not mirrored in it.
