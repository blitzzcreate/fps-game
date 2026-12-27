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
