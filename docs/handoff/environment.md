# Environment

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
