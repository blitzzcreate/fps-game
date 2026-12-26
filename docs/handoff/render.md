# Render and environment

Real modules: `src/render/` (picture) and `src/environment/` (sky, sun, salt, weather). Both also run headless.

## Frame
sun shadows (2-tile atlas) → world, HDR half float, MSAA, depth texture → n8ao → FX layer (`uHasDepth = 1`) → first-person layer (own MSAA target, composited) → eye adaptation, bloom, light shafts → [depth of field] → grade + AgX → SMAA → upscale, sharpen, grain.

## API beyond the contract
- `ctx.render`: `setQuality('auto'|level)`, `auto`, `tier`, `gpu` (name), `stats()` → `calls` (= `worldCalls` with shadows + `fxCalls` + `viewCalls` + `postCalls`), `triangles, ms, gpu, frame, scale, width, height, quality`. `pulse()` also takes `color` for flashes. Event `render:quality {level, tier}` on every tier change, `render:restored` after a lost WebGL context.
- `setDof({focus, aperture})` is applied exactly as given, no smoothing: animate it yourself, `null` cuts it off at once.
- `ctx.environment`: `sunDir` (moves: 26° by day, 17° in the storm, 9.5° at sunset, so do not cache `CONFIG.sunDir` for lighting), `lightning({near, dir})`, event `lightning {pos, strength}` (thunder is played already), `ruts.add({on(), at(out), gauge, half})` for wheel or track marks behind anything that drives on the salt.
- **Storm staging:** `setWeather('storm', s)` with `s > 12` darkens and shows the front on the horizon; `dustWall({from, seconds})` brings it down, and it comes by itself 20 s after `s`. `s <= 12` is an instant storm.
- **Haze for custom shaders** (`src/render/atmosphere.js`): spread `atmoUniforms` by reference, include `ATMO_GLSL`, then `atmoApply(colour, ray)`, or `colour *= atmoTransmittance(ray)` for additive things; `ray = world - cameraPosition`. `FX_HAZE_GLSL` gives `vec4 fxHaze(world, eye)`. Built-in materials need nothing.
- **Shared light chunks** (`src/render/lighting.js`): every lit material gets the two-tile shadow and `hpBounce()`, which removes salt glow from below for points over a deck or in the convoy's shade.

## Rules for others
- Keep the number of lights constant; changing it recompiles every material. Only the sun casts shadows.
- Shadow maps draw both faces, so single-sided sheets cast too. Casters under 0.6 m radius are skipped in the wide tile.
- Additive materials on `viewScene` are patched so they do not punch holes when that layer is composited.

## Look
- `src/render/grade.js` `GRADES` and `src/environment/weather.js` `WEATHER` are plain numbers that cross-fade; almost all art direction happens there. `key` is the mean log2 luminance a grade was tuned for (eye adaptation leans on it, -0.28..+0.5 stops).
- Ground: `src/environment/ground.js`, one shader. Lanes match the crawler tracks at |x| 7.05 (8.05 under the gun deck). Below 3.2 m camera height a displaced mesh replaces the inner 14 m. Motion blur follows the ground's speed relative to the camera.
- Textures: `tools/textures/env_salt.py`, `env_dust.py`, `env_sky.py` (run with the shared bpy Python). Skies are a 512x128 HDR base plus a 4096x1024 detail layer, about 0.4 MB each.

## Quality
`src/render/quality.js`. low 720p-class without MSAA or AO; medium 1080p, MSAA 2; high 1440p, MSAA 4; ultra 4K, full-size AO, 4096 shadows. `auto` guesses from the GPU name, then steps the 3D resolution (100..50%) and finally the tier. It uses GPU timer queries where the browser offers them.

## Testing
- `npx vitest run tests/render.test.js`
- `&q=low|medium|high|ultra` on any `play.html` shot; `shot` never scales resolution and defaults to high.
- In the page: `__game.ctx.environment.setWeather('storm', 0)`, `__game.ctx.render.stats()`.

## Known gaps
- Frame rate was never measured on a real GPU, only draw calls and passes. See the final report for the numbers.
- Reflections in brine show the sky and boxes for the vehicles, not robots or effects.
- Point lights light the salt but cast no shadows.
