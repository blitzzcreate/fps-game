# Render and environment

Real modules: `src/render/` (picture) and `src/environment/` (sky, sun, salt, weather). Both also run headless.

## Frame
sun shadows (2-tile atlas) → world, HDR half float, MSAA, depth texture → n8ao → FX layer (`uHasDepth = 1`) → light shafts, [depth of field] → first-person layer (own small shadow map, reuses the MSAA target) → eye adaptation, bloom → grade + AgX → SMAA → upscale, sharpen, grain.

## API beyond the contract
- `ctx.render`: `setQuality('auto'|level)`, `auto`, `tier`, `gpu` (name), `stats()` → `calls` (= `worldCalls` with shadows + `fxCalls` + `viewCalls` + `postCalls`), `triangles, ms, gpu, frame, scale, width, height, quality`. `pulse()` also takes `color` for flashes. Pulses, grade fades and eye adaptation run on the real time passed to `update()`, once per tick; `draw()` only shows the state, so stepping without drawing advances them.
- Events: `render:ready` (shaders compiled; the picture is black until then, 12 s at most), `render:quality {level, tier}`, `render:restored` after a lost WebGL context.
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
