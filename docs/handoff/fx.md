# FX: every transient effect

`src/fx/` draws muzzle flashes, tracers, impacts, sparks, smoke, dust, steam, fire, explosions, beams, decals, brass, wreckage and all projectiles.
Everything in section 8 of the contract works through `ctx.fx.spawn(name, opts)`. Most of it happens by itself from events, so **emit the events** and only call `spawn` for the rest.

## Calling it
- `spawn(name, {pos|from, normal, dir, scale, platform, node, offset, color, life})` returns `{stop(), set({...}), alive}`. `platform` may be an id or a Platform. Vectors are world space and are copied. Defaults: normal up, dir = normal, scale 1.
- With `node` the effect follows the object (`pos`, `dir` given in world space at spawn are kept relative to it; without `dir` it points along the node's local +Y). It stops by itself when the node leaves the scene and pauses while it is hidden. With `platform` it rides along, also when the car is cut loose.
- **Until stopped, or for `life` seconds:** `smoke_column`, `smoke_trail` (follow a node), `fire`, `steam_jet`, `spark_shower`, `dust_plume`. `set({scale, rate, color, pos, dir, life})`.
- `dust_plume {node, scale, vehicle: id, rate}`: put it at ground level behind a track. The last coupled car adds the big wake by itself, nodes with `plough` in their name throw a bow wave. All plumes share one particle budget, most of it near the camera.
- `beam {from|node, to|dir+length, width (metres), color (linear, HDR above 1.5), hit: false, life}`, `laser_sight {from, to}`, `electric_arc {from, to, life}` (no `to`: crackles around `from`; default life 0.16 s). `to` may be an Object3D. Move them with `set({from, to})` every tick.
- `telegraph_circle {pos, radius, time, platform}`, `telegraph_strip {from, to | dir + length, width, time, platform}`: fills up over `time`, then goes. `set({progress, pos, radius, color})`, `stop()` cancels.
- `impact_*`: pass `decal: true` for a mark on static surfaces. `explosion_*` scale 1 has a visible fireball radius of 1.25 / 2.7 / 5 / 10 m (small, medium, large, boss), 1.9 grenade, 3.1 barrel. `debris_* {color: [r,g,b]}` tints the wreckage. `casing_* {dir | vel}`.
- `fx.light(pos, {color, peak, radius, life})` flashes a light from the fixed pool of five. Never add lights at runtime. `fx.view.toWorld(p, out)` maps a point on the first-person layer to the same pixel in the world.
- `fx.stats`: `puffs, lines, emitters, fill` (estimated overdraw in screens), `nearK`.

## Reactions to events
`tracer, impact, explosion, projectile:*, weapon:fire` (flash on `viewMuzzle`, view light, barrel smoke, brass on `weapon:casing`, world light at `muzzle`), `enemy:fire, raider:fire, turret:fire, enemy:death, enemy:step` (weight > 0.35), `player:step/land/slide/dash/leap/salt, convoy:bump`.
Explosions shake the camera and pulse the screen when close. A blocked shot shows through its `impact` with surface `shield`. Decals are skipped on targets and on `dynamic` colliders. `raider:death`, `boss:*` do nothing here: call `combat.explode` or `spawn`.
Projectiles: `bolt, heavybolt, grenade, rocket, missile, shell, harpoon, lance, plasma, debris`; optional `p.scale`, `p.color`. The harpoon's cable is not drawn.

## How it works
| file | what |
|---|---|
| `effects.js` | templates `T` (sprites), `K` (sparks) and all recipes: tune looks here |
| `puffs.js` | lit sprites, glows and flashes in one sorted draw call, simulated on the CPU |
| `sparks.js`, `lines.js`, `trails.js` | sparks with deck bounces in the vertex shader; streaks and beams; smoke ribbons |
| `marks.js`, `debris.js`, `lights.js` | decals and telegraphs; wreckage, projectile bodies; light pool |
| `casings.js`, `riders.js`, `feel.js` | brass; things that lie on a car without a cost per frame; store guns, rivets, parts |
| `foundry.js`, `reactions.js` | part two: recipes, slag streams, floors, ground colours; its events |
| `view.js`, `projectiles.js`, `index.js`, `shaders.js`, `textures.js` | first-person side; projectile looks; API and events; GLSL; sheets |

- Smoke, blast, dust, fire and steam are real fluid simulations (`tools/blender/fx/fluid.cpp`, driven by `tools/textures/fx_flipbooks.py`; Mantaflow is broken in this Blender wheel). Each sheet stores light arriving from six directions, opacity, heat and motion vectors, so sprites take the sun, sky and muzzle flashes correctly in every weather and blend between frames. `fx_misc.py` and `fx_decals.py` make the rest. Total about 7 MB. Nothing third-party.
- Wind comes from `environment.wind`; air beside the convoy runs back faster than on the deck. Sun colour from `environment.sun`; sky and salt light are recovered from `environment.sky.u.uGround`.
- FX layer: 5 draw calls at most (telegraphs, ribbons, sprites, sparks, lines), plus decals, one call per debris shape in use (4 cast shadows), and 1 on the first-person layer. All shaders compile during the first drawn frame.
- Quality: low / medium / high / ultra scale emission (0.45 / 0.7 / 1 / 1.2), the particle cap and an overdraw budget (2.2 / 3.5 / 5 / 8 screens). When smoke reaches the camera, near sprites fade earlier until it fits.

## Part two: fire, slag and the Char
Recipes and templates in `foundry.js`, automatic reactions in `reactions.js`. Everything follows `node` or `platform` like the rest. Fire that runs until stopped can also take `life`.

| name | options (besides pos, dir, node, platform, scale) |
|---|---|
| `flame_stream` | `length` 8 m, `spread` 0.15 rad half angle (above 1.6 = degrees), `width` + `along` for a curtain from one bar. Shortened by a ray against colliders ten times a second, spreads over what it hits |
| `fire_patch` | `radius` 1.2, `life`; `length` + `dir` make a strip. Dies over the last third of `life` |
| `molten_pour` | `from`, `to` (points or `to` an Object3D), `width` 0.34 m; move with `set({from, to})`, it leaves a chain of puddles. Takes about 0.4 s to fall 5 m; after `stop()` the tail still lands |
| `molten_splash`, `impact_slag` | one-shot; a splash leaves a puddle that cools over `life` 5 s (none inside a trough) |
| `ember_drift` | `radius`, `rate`; with `extent` (half sizes) or `width` + `length` it is `slag_surface`: bubbles, licks of flame, embers, shimmer over a trough |
| `heal_beam` | like `beam`: `node`/`from`, `to` (point or Object3D). Always `stop()` it |
| `press_slam` | `width` 5.2, `length` 2.6 of the anvil; `pos` in its middle, at deck height |
| `burning`, `pilot_flare` | flames on a body (`radius`, `length` = height); a flamethrower about to fire. `fx.ignite(enemy, seconds)` does the first |
| `explosion_tank`, `muzzle_thumper` (`dir` up the barrel), `magnet_drop_dust`, `mortar_trail`, `ash_fall` (`radius` of the box), `heat_haze` | `explosion_tank` scale 1 is a 3.4 m fireball that burns on for about a second and leaves four fires |

- **Reacts to:** `ladle:pour` (circle, stream, fire; whatever its owner already drew within a metre is not drawn twice; optional `from` in the payload), `press:slam`, `enemy:telegraph` kind `flame`, `enemy:fire` / `enemy:death` of `stoker, thumper, mender`, `explosion` whose `source.type` is `stoker` (tank), `hit` or death with `type: 'fire'` and being hurt while standing in slag or fire (the robot burns), `player:damage` with `info.type` `'fire'` (embers in the view layer, `fx.view.scorch(k)`), shots into a `slag` collider, `auditor:hurt / part / stagger / dying / dead` (molten drips, flaming wreckage, about ten seconds of burning fuel; the big blasts stay with the auditor module), projectile kind `mortar`.
- **Biome:** `environment.biome === 'char'` or the `biome` event recolours all ground effects (`tintGround`); plumes shrink by a third. `fx.char` 0..1.
- **Night:** `uHot` scales everything that glows by the exposure of the current grade (1 by day, about 0.58 at night), and fire lights with it. Tune colours at night and by day, never by raising one emission.
- Slag streams and tethers are new line types, puddles and burning floors new telegraph types, hot air is a sprite that reads the opaque scene through `tDepth.renderTarget` (off on low quality and with the stub renderer). So all of part two adds **no FX draw call**, except one for mortar bodies in flight, plus their shadow.
- Fires share the five pooled lights: one lamp per 3 m, weakest gives way.
- Look at it: `/dev/fx.html?night&train=2&place=casthouse:0,7,4` (add `shot`, `fx`, `t` as above).

## Feel pass
No number that decides a fight is read or written here. Tests: `tests/fx.feel.test.js`, `tests/enemies.parts.test.js`, `feel` in `tests/player.test.js`.

**Effects of the store guns** (all world space, vectors copied; handles have `stop()`, `set()`, `alive`):

| name | options |
|---|---|
| `slag_stream` | `from, dir, speed 22, gravity 9, life` (longest flight, s), `width`. Call `set({from, dir})` every tick; it ends by itself 0.3 s after the last call. What is in the air still lands after `stop()` |
| `slag_pool` | `pos, platform, radius, seconds`; `set({radius, seconds})` feeds it and starts the time again |
| `arc_beam` | `from, to, power 0..1, link` (0 main arc, 1.. jumps, which carry no light); `set()` every tick |
| `rivet` | `pos, dir, platform, node`; stays until `stop()` (also `remove()`, `detonate()`), or its joint or car goes. At most 64 |
| `muzzle_riveter, muzzle_ladle, muzzle_notice, muzzle_splicer` | from `weapon:fire`; with `stream: true` there is a glow at the muzzle but no flash and no light |
| `casing_notice {count}` | every `casing_*` also takes `view` (an object of the view layer) |
| `impact_brick`, `impact_slag`, `slag_splat`, `splice` | by surface `brick`, `slag`, and by weapon `slag`/`ladle`, `splicer` |
| `part_off {pos, dir, scale, robot}`, `punch {pos, dir}` | a part leaves a robot; the coil rifle comes out at the back |

Projectile kinds `rivet`, `slag`.

- **Brass** (`casings.js`): thrown on `weapon:casing` (on `weapon:fire` until that event has been seen once). Bounces, rings (`casing_deck`, `casing_grate`), rolls with the lean of the car, then sleeps until its slot is needed: 150 carbine, 48 shotgun, 48 revolver, 36 battery. Explosions, bumps and heavy steps wake at most 40.
- **`riders.js`**: matrices are stored in the car's space, the vertex shader multiplies by the car (slot 0 is the ground). `riders.patch(shader)` does it for any instanced material with an `aSlot` attribute. Brass at rest and marks are uploaded once.
- **Marks**: 320, 90 s (14 s on the ground), written once; fade and glow run in the shader. `decals.add(..., {heat 0..1, tint, life, alpha})`.
- **Impacts**: `hitMetal` in `effects.js` is plate; grating lets sparks through, armour glances a streak off, brick bursts red. `dim` keeps nine pellets from adding up to a white screen.
- **Flash during hitstop**: the view layer runs on at 60% of real time, so a frozen hit is not hidden behind the flash.

**Robots** (`src/enemies/parts.js`): `PLATES` lists what comes off a standing robot; no entry carries a hitbox or a weapon. Damage near a plate adds up by distance and impulse; `plates.off(i, info)` takes one off.

| robot | standing | dying |
|---|---|---|
| drudge | both shoulder plates; arms (as before) | head, limbs |
| stoker | both shoulder plates; lance arm (as before) | drum, arms, head |
| bulwark | both shoulder plates, both lids of the cell | shield, arms |
| skitter | jaws, tail | legs, head |
| wasp | side fans; it then hangs to that side | all |
| mender | three arms | all |
| lancer, thumper | nothing: every joint carries a hitbox or the gun | legs, gun or tube |

Leg hits add a limp (`body.limp`, pose only). `force(info)` scales the flinch by the gun's `impulse`. `wrecks.add({fling})`: a shotgun within 9 m throws the lighter ones. `look.bore()` cuts the coil rifle's hole.

**Player**: `feel.shot(up)` is fed by `addRecoil` only: the head goes back, the view opens (up to about 2 degrees), both settle. It never turns the view, because shots follow the view and `kickRot` pitch and yaw. `nearMiss.js`: rounds within 1.15 m play `near_miss` and nudge the head; event `player:nearmiss {pos, distance}`. All of it scales with the `shake` setting.

## Known gaps
- Never seen on a real GPU: cost is estimated from `fx.stats.fill` (2 to 5 screens in normal play) and about 1 to 3 ms of CPU per frame in a heavy fight on this loaded machine.
- Sprites are lit by the sun with one shadow test per burst, refreshed for ten sprites a frame; they do not receive shadow maps. Hot air shows the scene without ambient occlusion and without other sprites behind it.
- Parts of standing robots fall with the wreck code and are gone after 14 s. Brass goes through walls when thrown right beside one, and rolls on collider floors, not on the modelled ones. Lancer and thumper would need separate plates in their models.
- Decals are flat quads: scorch marks shrink near edges but do not wrap around corners.
- In `?shot` captures `render.pulse` only decays per drawn frame, so blur after a close blast lasts longer there than in the game.

## Requests
- **Environment:** expose the sky's light as a colour (now recovered from `sky.u.uGround`; a rename there would silently fall back to fixed values).

## Testing
- `npx vitest run tests/fx.test.js`: every name, resets, pausing, severed cars, constant light count.
- Gallery: `/dev/fx.html` (click a name) or `node tools/shot.mjs page "/dev/fx.html?shot&real=fx,render,environment,convoy&fx=explosion_medium&t=0.05,0.2,0.5,1" out.png --w 1920 --h 270`. More in the header of `dev/fx.js`; `fxg.sheet({...})` and `fxg.rows([...])` from `--eval` stage anything.
