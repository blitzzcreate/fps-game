# FX: every transient effect
`src/fx/` draws muzzle flashes, tracers, impacts, sparks, smoke, dust, steam, fire, explosions, beams, decals, brass, wreckage and all projectiles.
Everything in section 8 of the contract works through `ctx.fx.spawn(name, opts)`. Most of it happens by itself from events, so **emit the events** and only call `spawn` for the rest.
## Requests
- **Environment:** expose the sky's light as a colour (now recovered from `sky.u.uGround`; a rename there would silently fall back to fixed values).
- **Enemies:** `coupler`: call `chain.set({sag: 0})` while it drags (taut, trembles once) and `chain.snap()` when 60 damage breaks it; a dash already snaps it from here.
## Calling it
- `spawn(name, {pos|from, normal, dir, scale, platform, node, offset, color, life})` returns `{stop(), set({...}), alive}`. `platform` may be an id or a Platform. Vectors are world space and are copied. Defaults: normal up, dir = normal, scale 1.
- With `node` the effect follows the object (`pos`, `dir` given in world space at spawn are kept relative to it; without `dir` it points along the node's local +Y). It stops by itself when the node leaves the scene and pauses while it is hidden. With `platform` it rides along, also when the car is cut loose.
- **Until stopped, or for `life` seconds:** `smoke_column`, `smoke_trail` (follow a node), `fire`, `steam_jet`, `spark_shower`, `dust_plume`. `set({scale, rate, color, pos, dir, life})`. `dust_plume {node, scale, vehicle: id, rate}`: put it at ground level behind a track. The last coupled car adds the big wake by itself, nodes with `plough` in their name throw a bow wave. All plumes share one particle budget, most of it near the camera.
- `beam {from|node, to|dir+length, width (metres), color (linear, HDR above 1.5), hit: false, life}`, `laser_sight {from, to}`, `electric_arc {from, to, life}` (no `to`: crackles around `from`; default life 0.16 s). `to` may be an Object3D. Move them with `set({from, to})` every tick.
- `telegraph_circle {pos, radius, time, platform}`, `telegraph_strip {from, to | dir + length, width, time, platform}`: fills up over `time`, then goes. `set({progress, pos, radius, color})`, `stop()` cancels.
- `impact_*`: pass `decal: true` for a mark on static surfaces. `explosion_*` scale 1 has a visible fireball radius of 1.25 / 2.7 / 5 / 10 m (small, medium, large, boss), 1.9 grenade, 3.1 barrel. `debris_* {color: [r,g,b]}` tints the wreckage. `casing_* {dir | vel}`.
- `fx.light(pos, {color, peak, radius, life})` flashes a light from the fixed pool of five. Never add lights at runtime. `fx.view.toWorld(p, out)` maps a point on the first-person layer to the same pixel in the world. `fx.stats`: `puffs, lines, emitters, fill` (estimated overdraw in screens), `nearK`.
## Reactions to events
`tracer, impact, explosion, projectile:*, weapon:fire` (flash on `viewMuzzle`, view light, barrel smoke, brass on `weapon:casing`, world light at `muzzle`), `enemy:fire, raider:fire, turret:fire, enemy:death, enemy:step` (weight > 0.35), `player:step/land/slide/dash/leap/salt, convoy:bump`.
Explosions shake the camera and pulse the screen when close. A blocked shot shows through its `impact` with surface `shield`. Decals are skipped on targets and on `dynamic` colliders. `raider:death`, `boss:*` do nothing here: call `combat.explode` or `spawn`. Projectiles: `bolt, heavybolt, grenade, rocket, missile, shell, harpoon, lance, plasma, debris`; optional `p.scale`, `p.color`. The harpoon's cable is not drawn.
## How it works
Files: `effects.js` (templates `T`, sparks `K`, recipes: tune looks here), `foundry.js` + `reactions.js` (part two), `terminus.js` + `yard.js` (part three), `town.js` + `coin.js` + `square.js` (part four), `office.js` + `paper.js` + `tower.js` (part five), `pit.js` + `deep.js` + `spots.js` (part six), `air.js` + `wax.js` + `loft.js` (part seven), `water.js` + `watergl.js` + `tag.js` + `cut.js` (part eight), `frost.js` + `icegl.js` + `stamp.js` + `works.js` (part nine), `feel.js` (store guns);
`puffs.js` (lit sprites, glows and flashes in one sorted draw call, simulated on the CPU), `sparks.js`, `lines.js`, `trails.js`, `marks.js` (decals, telegraphs), `debris.js`, `casings.js`, `riders.js`, `lights.js`;
`view.js` (first-person side), `projectiles.js`, `index.js` (API, events), `shaders.js`, `textures.js`.
- Smoke, blast, dust, fire and steam are real fluid simulations (`tools/blender/fx/fluid.cpp`, driven by `tools/textures/fx_flipbooks.py`; Mantaflow is broken in this Blender wheel). Each sheet stores light arriving from six directions, opacity, heat and motion vectors, so sprites take the sun, sky and muzzle flashes correctly in every weather and blend between frames. `fx_misc.py` and `fx_decals.py` make the rest. Total about 7 MB. Nothing third-party.
- Wind comes from `environment.wind`; air beside the convoy runs back faster than on the deck. Sun colour from `environment.sun`; sky and salt light are recovered from `environment.sky.u.uGround`. FX layer: 5 draw calls at most (telegraphs, ribbons, sprites, sparks, lines), plus decals, one call per debris shape in use (4 cast shadows), and 1 on the first-person layer. All shaders compile during the first drawn frame.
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
- **Biome:** `environment.biome === 'char'` or the `biome` event recolours all ground effects (`tintGround`); plumes shrink by a third. `fx.char` 0..1. **Night:** `uHot` scales everything that glows by the exposure of the current grade (1 by day, about 0.58 at night), and fire lights with it. Tune colours at night and by day, never by raising one emission.
- Slag streams and tethers are new line types, puddles and burning floors new telegraph types, hot air is a sprite that reads the opaque scene through `tDepth.renderTarget` (off on low quality and with the stub renderer). So all of part two adds **no FX draw call**, except one for mortar bodies in flight, plus their shadow. Fires share the five pooled lights: one lamp per 3 m, weakest gives way.
- Look at it: `/dev/fx.html?night&train=2&place=casthouse:0,7,4` (add `shot`, `fx`, `t` as above).
## Part three: the yard
Recipes, `Arcs` and `Chains` in `terminus.js`; reactions in `yard.js`. Violet-white is Dispatch's current and nothing else.

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `telegraph_strip` | `{path: [Vector3...], width 3, time}` (`points` is the same) for a road: chevrons run from the first point to the last, a bright front fills it. `set({path})` moves it without starting the time again. At most 320 lengths of road and circles at once |
| `wagon_dust` | `node` on the ground at the middle of the wagon; finds speed and direction itself, a sheet of sparks in bends |
| `wagon_crash` | `dir` of travel, `kind` box, hopper, flat. `explosion_tanker`: scale 1 is a 5 m fireball |
| `chain` | `from`/`node`, `to`; hangs by `slack` 0..1, by `sag` (metres per metre) or by `length`; 0 is taut and trembles. `stop()` drops it, `snap()` breaks it into links |
| `live_arc` | `length` along `dir`, `width`; `rate` below 0.6 is the warning |
| `wire_arc` | like `beam`: `from, to, power, amp, sag, life`. Lives until stopped; with `life` under 0.25 s it takes no light |
| `arc_strike` | `radius`, `from` (else 8.5 m above). `wire_fall`: `from` the end that holds, `to` where the other lands |
| `relay_burst` (`normal`: where the vents face), `feeder_burst`, `container_drop_dust` (`width, length`), `lamp_die` (`color`), `signal_flare` (until stopped); plain: `points_throw, hook_impact, gravel_puff, impact_gravel, impact_concrete` | |
| `sand_plume` | nose of the engine at ground level, `width`, `life`; `set({rate})` as it slows |

- **Reacts to** `wagon:*`, `points:throw`, `live:phase`, `dispatch:hurt / part / stagger / dying / dead`, `matins:*`, `player:tether` (dust while dragged; a chain broken by the player snaps), telegraphs, fire and death of `pointsman` and `coupler`, `player:damage` type `shock` (`fx.view.shock(k)`). An `explosion` with `source: 'wagon'` becomes the crash or the tanker.
- **Nothing is drawn twice:** reactions wait a tick and look (`fx.recent(name, pos, metres)`, live emitters, strips on the road). Owners may spawn at the exact place; the event then adds nothing.
- **Still world** (`convoy.still`): wind is capped at 3 m/s, smoke and dust last 1.5 times as long, dust sinks, the convoy's side shadow is off. `setTrain` to the yard clears sprites and sparks. `tintGround(char, yard)` makes ground effects grey; steps, slides, landings and brass follow surface `gravel`.
- New draw calls only while in use: one each for planks, splinters, stones, links. Arcs are lines, live floors and roads are telegraphs. Look at it: `/dev/fx.html?shot&train=3&real=fx,render,environment&place=throat:0,0.6,8`, then `fxg.c.environment.setBiome('yard', 0)`. Tests: `tests/fx.yard.test.js`.
## Part four: Basin Nine
Files: `town.js` (salt, steam, rope, doors, impacts; `Columns`), `coin.js` (the Paymaster's set, `Coins`), `square.js` (what plays by itself). Everything white is shaped by shaded cores, ragged edges and the shadow it throws on the ground, not by brightness. **Ink blue** (`INK` in `coin.js`) covers what is behind it, in glows, lines, beams and telegraphs alike: any colour whose blue is more than about 3.5 times its red and green is treated so. Pass such a colour and it stays blue on white plaster; the coil's cyan and Dispatch's violet are far outside.

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `salt_dump` | `pos` where the hanger holds the cable (or `top`: height the salt leaves from), `at` where it lands, `time` seconds from the shot; both worked out when missing. `salt_land {caught}` is the arrival alone; caught: on something in the air |
| `steam_column` | scale 1 is 1.3 m wide, 6 m high (`length`); `rate` below 0.6 is the warning |
| `brine_steam` | `extent` (half sizes) or `width, length` or `radius`; several pans share one budget |
| `steam_drift` | `radius`; only on request, the weather `steam` has its own |
| `stack_vent`, `whistle_steam`, `bucket_tip`, `breach_dust` (`time`) | end by themselves after 1.5, 6, 0.6, 0.6 s unless given `life` |
| `panel_breach` | `dir` the way through; the size of the panel is looked up (else `width, height`). Works for walls, pillars and ceilings (dir down) |
| `cable_snap` (`dir` along the cable), `cable_fall` (`from, to, delay`) | the art hides a line that is down, so the rope is drawn here: 14 lines a span, lies for 16 s |
| `stomp_ring` | `radius` 17, `speed` 11; starts at 1.6 m. The blue line is what has to be jumped |
| `coin_spill` | `pos` at the mouth, `dir` outwards, `life` 4: 420 tokens slide or roll, then lie until a reset or the next stage |
| plain | `salt_puff, plaster_puff, plate_ping, bucket_crash, brine_splash, trolley_spark, impact_plaster, impact_paving, impact_wood, impact_slug, muzzle_coin, seal_burst, knee_burst, lamp_blue_die` |

- **Reacts to** `bucket:*` (also `crash`, `tippler`), `ropeway:hold / cut`, `panel:breach` (not `by: 'cutscene'`), `vent:burst`, `boilers:vent` (only if no `stack_vent` runs), `whistle:blow` (only with `at`), `paymaster:*` (`open` makes the place wink), `lineman`, `bailiff`, slugs that hit, `player:damage` by brine, steam (`fx.view.scald`) and salt (`fx.view.salted`), steps, landings and slides on `paving`, `plaster`, `wood`. `bucket:land` decides the moment of the burst; without it the clock does.
- **`Columns`**: a falling load, a standing jet and a rope are one to eight instances of the line mesh (types 9 to 11, lit in the shader), their shadows one quad of the telegraph mesh (type 6; the ring is type 7). No draw call of their own.
- **Riders** have 56 slots (0 is the ground, then every platform). `decals.forget(P)` clears a platform: done when a bucket comes round again.

| costs (quality high) | sprites | lines | draws |
|---|---|---|---|
| a dump | 85 thrown, 75 at most at once, gone after 2 s | 1 | 1 (stones), its shadow |
| a vent burst | 30 far, 60 near, for 1.6 s | 2 | none |
| pay-out | 90 at most, none for a slug in flight | 2 a slug, 130 to 260 | 1 (tokens), its shadow |
| the spill | under 20 | 0 | 1, its shadow; 40k triangles, nothing once it lies |
| a breach | 45 | 0 | 5 (leaf, plank, splinter, stone; shadows) for 12 s |

Worst case (three dumps a second, four grates, ring, pay-out, drift): about 800 sprites of 1600, 275 lines of 560, 200 bodies; a test keeps it there.
- **Requests.** Whistle: `whistle:blow` should carry `at`, the mouth of the works whistle (its `pos` is the cord), or spawn `whistle_steam` there. Layout or art: nothing. Paymaster: `coin_spill` is drawn together with your 420 tokens; together they read as one heap (yours have no hole and are larger); if the triangles are needed, drop yours outside 3 m.
- **Known gaps.** Marks on a tub do not turn with it while it tips. The fallen rope is a drawing: it goes through stalls. The shadow quads lie flat at the height of the landing and do not climb walls.
- Tests: `tests/fx.town.test.js`. Look at it: `play.html?shot&real=render,environment,convoy,player,fx&at=square:0,0.5,30`, `setTrain(4)`, biome `town`, weather `noon`, then `convoyArt.ropeway.setActive('square', true)` and `release(bucket, 'player')`.
## Part five: Head Office
Files: `office.js` (recipes, `InkMarks`), `paper.js` (`Paper`: loose sheets), `tower.js` (what plays by itself). `dust_shaft*` is not here: the environment owns sunbeams and motes. The floor marks of bays, drawers, stacks and falls belong to `src/convoy/office`, the Chairman's to his module; nothing here lays one.

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `lift_crash` | `height`: metres of hoistway above the pit. `lift_fall`, `weight_launch`: spawn on the platform of the car or weight, they end by themselves when it stops. `weight_top`, `brake_ping`, `brake_sparks {size}` |
| `cable_whip` | `dir` the end flies, `length`. `hoist_dust` `length, radius` |
| `paper_burst` | `count` 18, `speed` 5, `spread`. `paper_drift` `radius` or `extent`. Direct: `fx.paper.burst / stir(pos, r, v) / lay / spawn` |
| `stack_shut` | `dir` along the aisle, `length, height` |
| `ledger_plant {width}`, `ledger_break`, `tube_cough {can, count}` | |
| `canister_burst`, `ink_splash`, `ink_pool {radius, life, length}`, `seal_stamp {radius}` | pools of a canister and of its owner in one place become one |
| `pen_sweep` | `from, to, time`, or `node` |
| `drawer_slam` | `stage: 'start'` at the slot, without it at the front when it stops, `length` out. `bay_dust` `width, length, up, end` |
| `seal_open` | `dir` out; `rate` below 0.6 is ajar. Plain: `governor_burst, housing_burst, glass_crack, impact_marble / lino / carpet / paper` |

- **Paper**: 560 sheets, one instanced mesh (one draw, plus shadow). A sheet costs time only in the air; one that lies is not written again. Crashes, blasts, landings, running boots, bays and drawers stir what lies near. A hall gets 16 or 44 lying sheets when the camera first enters it, and a few drift down near the camera all the time.
- **Reacts to** `lift:* weight:* hoist:* stack:warn/shut bay:move drawer:fire gavel:blow blinds:set`, `chairman:*`, `enemy:ledger` (`plant, break, take`), fire and death of `usher` and `registrar`, projectile `tube_canister` (its splash draws no fireball), steps and landings on `lino, marble` (nothing) and `carpet`. During `chairman:dying` lamps are put out here only if his module does not do it.
- Ink pools, the seal's print and the ring are telegraph types 7 to 9: no draw call. Riders have 56 slots. `inSun()` lets light through `window`, not through `part: 'screen'`. Biome `office`: indoor dust colour, no wind; weather `blackout` turns the light on smoke and dust blue.
- **Costs** (Node, quality high): the test's worst case in the boardroom is 440 sprites, 6 lines, 48 marks, 480 sheets, 240 bodies; the real Chairman's third phase reached about 1200 sprites of 1600. On this machine about 0.05 ms a tick idle, about 2 ms with 360 sheets in the air.
- **Known gaps.** Sheets go through walls and cabinets (they only stay inside the hall and land on colliders). Never seen on a GPU. The part-five looks were tuned mostly over grey boxes, before the halls had their art; check dust brightness once more against the finished ones.
- **Requests.** None. Not measured: draw calls of a full frame with everything on. New draws while in use: sheets and canister bodies, one each, plus shadow.
- Tests: `tests/fx.office.test.js`. Look at it: `/dev/fx.html?shot&train=5&biome=office&weather=afternoon&real=fx,render,environment,convoy&place=lobby:0,0.4,-8&fx=lift_crash` (`biome` and `weather` are new; all names of parts three to five are on the buttons).
## Part six: Number One Pit
Files: `pit.js` (recipes, `drawBeams`), `deep.js` (what plays by itself), `spots.js` (beams that light dust). **Dust is lit point by point** by `hpPitAir()` of `src/render/pit.js` (what the salt carries, mains, cap lamp, machines' lamps); no sun below. So a cloud is only a shape in the dark, and whatever must be seen with every lamp out brings its own fire: sparks, and a flash from the pool of five lights.

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `roof_dust` (loop, `life` = the warning), `roof_drop` (the 0.3 s), `roof_fall`, `roof_settle`, `fall_slump` | `pos` the middle of the bay on its floor, `width, length, height`, `kind` room or road; `roof_fall` also `bare`. Dust goes where eight rays find room |
| `prop_kick` | `pos` its foot, `height, hydraulic`. `prop_ping`: `pos` the plate |
| `subside_dust {strength, seconds}`, `roof_trickle {radius}` | round the camera |
| `belt_dust {to, speed, rate}`, `belt_reverse {to}`, `breaker_dust`, `breaker_feed {what: robot, player, salt}` | belts: from and to in the way they run |
| `main_on / main_off {seconds}` with `platform` | the lamps in a run away from `pos`; `lamp_catch`, `lamp_fade` for one |
| `lamp_beam` | `length` 20, `angle` = half of it in radians or all of it in degrees (above 1.6), `color`, `rate`. Without `dir`: the way of the lamp that `render.pit` has on that node, else its -Z. Ends at whatever stands in it, one line each, no draw call; lights no walls |
| `fall_cut` | `dir` into the fall or `normal` out of it; 0.5 s, or `life` |
| `drum_sparks` (`length` 1.5), `drum_choke` (3.4) | loops; `along` the axis, `radius` 0.8; without `dir` along +Z |
| `charge_blink` (`life` 1.6), `charge_burst {dud}`, `chip_spray`, `muzzle_hewer {length}`, `bell_ring`, `cage_sparks`, `cage_land`, `switch_spark`, `salt_scuff` | |
| plain | `stick_burst, block_land, pump_burst, lamp_break (color), impact_rocksalt / rubble / belt / timber` (= wood) |

- Projectiles `stick`, `block`, `chip`; a hewer's `bolt` is drawn as a chip. `housing_burst` has no ink in biome `pit`.
- **Reacts to** `prop:ping roof:warn/fall/set fall:clear subside belt:set/state breaker:feed lights:set cage:* bell:pull player:lamp`, `enemy:blast / lamp / telegraph / fire / death` of `shotfirer`, `hewer`, `numberone:start/phase/attack (strike, rob)/hurt/part/open/lock/stagger/bells/dying/dead`. An owner may spawn the same thing: it is drawn once. By itself: motes and glitter where there is light, dust on belts that run within 26 m, a trickle now and then.
- **Leaving train 6** ends every effect and voids everything planned (`leave()` in `deep.js`); a test goes in and out three times.
- `SLOTS` is 60. New draws while in use: slabs, blocks, sticks, one each plus shadow for the first two.
- **Costs** (Node, quality high): worst case at the face (four bays every 0.7 s, blocks, three beams, pump) about 1200 sprites of 1600, 3 lines, 260 bodies. Bays that fall within the same second share the dust of about two. Overdraw estimate peaks at 10 screens there, budget 5: `nearK` then thins what is near the camera.
- **Differs**: new names `roof_drop, switch_spark, lamp_catch, lamp_fade, cage_land, salt_scuff, roof_trickle, housing_burst_pit`; `lights.lamps()` entries with `own` are never switched.
- Look at it: `/dev/fx.html?shot&real=fx,render,environment&train=6&biome=pit&weather=underground&place=landing:0,4.4,9.9`, then `fxg.c.convoyArt.props.release('landing', 'n1', 'player')`. The cap lamp sits on the player: teleport them to the camera. Tests: `tests/fx.pit.test.js`.
- **Requests.** enemies: spit chips as kind `chip` (then they also burst as salt). dev: the gallery's buttons in `dev/fx.js` lack the names of this part.
- **Known gaps.** See Known gaps below: never on a GPU. Dust is not shaded by pillars from the cap lamp. Dust goes through thin things.
- **Integration fixes** (seen in the finished game): in the pit every light of the pool is 0.55 of `uHot` (a muzzle beside a salt wall made a white screen at each shot); `puffs.drop` leaves out up to nine tenths of the big soft sprites when `nearK` is not enough (a stoker or a fall in one's face came to 15 to 22 screens, now about 6 to 9 for a few frames); `floorUnder()` knows that a heap is a mound, so slabs do not hang in the air beside it; `ropeway:cut` with `quiet` shows nothing.
## Part seven: the Underwriter
Files: `air.js` (recipes, `breeze()`, `Gas`, `drawAir`), `wax.js` (wax recipes, `WaxMarks`), `loft.js` (what plays by itself). **Up here dust does not hang**: `breeze(p)` is the share of `environment.wind` at a point, 1 outside, 0.03 in the keel, between them in the freight mouth and on the trim deck. Every burst gets it as `E.air`; sparks, ribbons and wreckage take it at the camera (`fx.here`).

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `gas_jet` | `to`, or `dir` and `length` 14; `width` 3.4, `seconds` 1.8. Ends at anything solid in its way. `riser_jet`: up, 4 s, `length` 12, `width` 3. `gas_whistle`: 0.35 s |
| `settle_gas` | until stopped; `length` 26, `width` 3.6 |
| `cell_sag`, `cell_fill` (2.5 s) | `pos` the middle of the cell, `width, height, length` its size. `gas_haze {to}` |
| `gust_streak` | `pos` the middle of the lane on its floor, `dir`, `length` along it, `width` across, `height` 3.2, `seconds` 1.8; `rate` below 0.6 is the warning |
| `ballast_land` | `pos` in the street. No shake, no fire; the lamps under it stay dark for 45 s |
| `wax_stamp` | `radius` 2.4, `time` 3: as long as it burns it glows. `wax_pool {radius, time, life}`: where a stamp has just landed it only sets how long that one stays hot |
| `lantern_open` | `dir`, `radius`; ends after 5 s unless given `life` |
| `beam_wake` (1.2 s) | `node` or `pos`, `length`, `along`. `rigger_swing`: `node`, or `pos` and `to` |
| `ship_settle` (9 s) | `pos` under her middle, `dir` along the keel, `length` 380, `width` 26 |
| until stopped | `overboard_wind`, `cloud_wisp {radius}`, `wax_simmer`. `skiff_wash`: 2 s |
| plain | `panel_ping, panel_tear, streamer_dust, ballast_drop, ballast_hit, block_burst, hull_spark, canvas_tear, wax_slug, wax_splat, wax_drip, muzzle_blister, blister_burst, door_burst, pan_slam (radius), link_burst, lamp_wax_die, line_cut, impact_canvas / rope / saltblock` |

- Projectiles `wax`, `saltblock` (its explosion becomes `block_burst`), `rivet_enemy`.
- **Slots**: `riders.slot(P)` is given out on the first question to whatever is on stage (a platform of the train being played, or any that is enabled), -1 for the rest. 40 slots, the fullest stage (Head Office) uses 22. `convoy:train` takes back the slots of those that left, with their marks and brass; the others keep theirs. This replaces what the older sections say about 56 and 60.
- **Nothing under the ship**: `floorUnder()` more than 250 m over the ground finds no salt: `floorHit.open`, `y` -1e4. Brass and wreckage fall past and are dropped.
- **Wax** (`WAX`, #d4145a): the line, telegraph and mark shaders know the ratio (green under 5 %, blue over 8 % of red) and keep its heart pink. Pass such a colour to a `telegraph_*` and it stays crimson. Keep emission low: above about 1 it burns out to pink.
- **Gas and cloth** are line types 13 and 14, wax is telegraph types 10 and 11: no draw call of their own. Gas is lit, thin and shines against the light.
- **Reacts to** all events of section 19 (`cell gust ballast blister settle skiff`, `player:overboard / caught / aboard / blown`, `enemy:line / block / overboard`, `underwriter:*`), only on train 7. Owners may spawn the same thing at the same place: it is drawn once. An attack `stamp` with `ring` or `gap` draws nothing (its `pos` is the safe place); lamps, drop and sighs of the end are left to the boss if he puts out the first lamp himself. No reaction lays a telegraph.
- **Differs**: new names `wax_splat, wax_simmer`; `enemy:death` with weapon `overboard` draws no explosion; steps on the ship raise no dust, except on rock salt.
- **Light**: the environment's at the camera. In the keel `LAMPS` in `loft.js` is added for the baked lamps, a value set by eye.
- **Costs** (Node, high): the test's worst case (two jets, stamps, slugs, wasps) is printed by the test. The real boss, a minute a phase with nobody dodging: 180, 120 and 490 sprites at most, 38 lines, 55 marks. Overdraw estimate peaks at 16 screens for some 25 frames of a minute, when a block bursts in one's face.
- Test: `tests/fx.air.test.js`. Look: `/dev/fx.html?shot&real=fx,convoy,environment,render&train=7&biome=air&weather=nightfall&place=bow:0,0.4,11`, then `fxg.c.convoyArt.cells.vent('bow', 'c1', 'player')`.
- **Known gaps.** Never on a GPU, never played by hand. Gusts are white on a white deck by moonlight: the strip and the streamers carry them, the streaks only show over the dark. The dark spot in the town is a disc over the roofs, not switched-off windows. Cold wax shimmers at a grazing angle in small pictures. Riggers, adjusters, the skiff's wash, `link_burst`, `door_burst`, `line_cut`, `beam_wake` were tested, not looked at.
- **After integration.** The names of part seven are buttons in `dev/fx.js`, the seal on the trim deck is duller, and the boss spawns `beam_wake` for his hooks over the skiff and across the deck. The chevrons of a plain `telegraph_strip` were left as they have been since part one.
## Part eight: the Receiver
Files: `water.js` (splashes, wakes, races, falls, mist, rounds; `Surface`: what lies on the water; `drawWater`), `watergl.js` (their GLSL), `tag.js` (starboard green, the Receiver's effects), `cut.js` (what plays by itself). Everything that floats finds the surface itself (`levelAt(fx, p)`, `physics.waters`) and follows it while the pound moves; give `pos` near it.

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `race_foam` | `to`, or `dir` and `length` 16; `width` 4, `seconds` 2.2, `height` 0.45 over its bed or water. Its head runs at 14 m/s and its foam lasts 1.4 s after the end, as in `src/convoy/water/surface.js` (`WASH.front`, `WASH.foam`) |
| `paddle_gush` (2.2 s) | mouth: `width` 2.4, `height` 1, `length` 4. `paddle_rattle` 0.35 s; `gate_spray {normal}` one-shot |
| `weir_fall` (2.4 s) | `pos` the middle of the lip, `dir` over it, `width` 4, `height` 6. `scupper_race`: a thinner race plus a fall at its end, `length`, `width` |
| `pound_swirl` (3 s) | `width` (x), `length` (z); `rate` -1 it falls; `mouth: [x0, x1]` no wall there at the -z end (from the def's `channel` or `culvert` by itself). `suction_swirl` (4 s) `radius` 3 |
| `barge_wash` | `dir` along her, `width` 5, `length` 18, `ground: true` brings up mud |
| `bubbles` | `pos` or `node` the diver's helmet, also far under water; `set({boil: true})`. `rate` below 0.75: without the lamp |
| `legger_skate` | `node` the robot on the water, `radius` 0.75. `wade_wake`, `swim_wake`: `node`, or `set({pos})` every tick |
| `water_drip` (3 s) | `node` or `pos` of the feet, `height` 1.5 |
| `tag_label` (8 s) | `normal`, or it turns to the viewer; `scale` (0.9 m high), `id` or `number` (its digits are printed), `life`. `stop()` tears it off |
| `tag_burn` (3 s) | `radius` 1, `normal`. `tag_slug {length}`, `tag_splat`, `muzzle_tag` |
| `grab_slam` | `radius` 2; a splash if there is water. `lot_lift` (2.5 s) `radius` 1. `jib_wake` (4 s): `along` and `length`, or `width` across its way. `drum_sparks`: until stopped |
| `capstan_chain` (6 s) `to`; `sea_gate_rush` (6 s) `to` or `dir` and `length` 60, `width` 10 |  |
| until stopped | `gate_leak {width, height, normal}`, `wet_line {width, height, normal}`, `mist_low {width, length}`, `lamp_halo {color, radius}`, `tide_shine {width, length, color}` |
| `grapnel_chain` | a `chain` (part three): `node`, `to`; its handle has `snap()`. `hook_snap` is for whoever has no handle |
| plain | `paddle_ping, splash_small, splash_big, float_bob, mud_splat, drowned_arc, washed_off, cock_burst, pump_burst, lamp_green_die, impact_water / stone / timber / mud` |

- Projectiles `dart`, `tag`. A `tag` that hits something solid leaves `tag_splat` and a `tag_burn` (off a wall: at its foot) unless its owner has laid one there. Light and marks: `STARBOARD`, `STAR_LIGHT` in `tag.js`; pass #00d68f to a `telegraph_*` and it stays green. What one looks at for longer than a flash is kept at a radiance of about 1.
- **Reacts to**, only on train 8: all names in section 20. A race, its gush and its fall come from `gate:race`; a locked or spent plate gives a dull ring. Whoever is in the water gets a wake, leggers with `afloat` rings, divers with `under` bubbles, from `enemies.list`. `enemy:death` by `'drowned'` or `'washed'` draws no explosion. `receiver:lock` hangs a label over the plate until it is unlocked. An attack `tag` with `pos` is where one lands. No reaction lays a telegraph. Owners may spawn the same thing at the same place: it is drawn once.
- **Water is a floor for effects**: over it `fx.env()` gives `surface: 'water'`, no decals, no dust; brass and wreckage go under with a ring.
- **Foam** (`uFoam`): at night it keeps a share of white of its own, or a race would be grey on black. Set in `light()` in `cut.js` from the light at the camera; 0 on the other trains, and by day.
- **Costs**: marks are telegraph types 12 to 20, falling water is line type 15: no draw call of their own. Two instanced meshes (`dart`, `ticket`) only while one flies. The worst case is printed by the test.
- **Differs**: new names `tag_splat, muzzle_tag, washed_off`; `pump_burst`, `impact_timber` and `drum_sparks` are part six's and look different on train 8 only.
- Test: `npx vitest run tests/fx.cut.test.js`. Look: `/dev/fx.html?shot&real=fx,convoy,environment,render&train=8&biome=harbour&weather=midnight&place=harbour:20,5.6,16`, then `fxg.c.convoyArt.gates.open('flight', 'f1', 'player')`.
- **Race on real water**: `race_foam {swell}` rides the torrent the hazards draw in a by-wash (`gate.top`), otherwise the hump of their sheet; `topOf()` in `water.js` repeats their formula, so change both.
- **Known gaps.** Never on a GPU, never played by hand; robots in the first pictures were coloured capsules; since then races, wakes, labels, burns and the marks of the Receiver were seen with everything real. From under water the marks are seen from below as a white ceiling. `gate_leak`, `wet_line`, `tide_shine`, `capstan_chain`, `cock_burst`, `lamp_green_die`, `jib_wake`, `lot_lift`, `suction_swirl`, `scupper_race` were tested, not looked at. Nothing spawns `gate_leak`, `wet_line`, `lamp_halo` or `tide_shine` by itself.
- **Requests.** hazards: tell me if `FRONT`, `ENDS` or the heights in `surface.js` change. `lamp_halo` and `mist_low` are thin extras for whoever wants one: the environment draws the mist and the glow of the lamps; `tide_shine` is its to place. `dev/fx.js` has the buttons now; every one was clicked once without an error.
## Part nine: the Trustee
Files: `frost.js` (ice, rime, salt, rounds, what holds and shatters, breath, thaw; `Frost`: the marks on ice and walls), `icegl.js` (their GLSL, telegraph types 21 to 29), `stamp.js` (stamp purple, the Trustee's effects), `works.js` (what plays by itself). Texture `frost.webp` (grown ferns, a star of cracks, long cracks; the green channel says when a line arrives, so a shader can let it grow) out of `tools/textures/fx_frost.py`, 3 s to build.

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `freeze_front` (0.6 s) | `from`, `to`, `width` 10, `seconds`: ice runs from one edge to the other; its web of white goes clear 2 s later. `freeze_crack {radius 2.5}` |
| `header_frost` (0.35 s) | `from`, `to`, `radius` 0.45 of the pipe |
| `salt_column` (0.5 s) | `pos` the door, `to` where it lands, `radius` of the circle, `seconds` until it is there. The arrival is `grit_scatter {radius}`; on open water that is a splash |
| `salt_hiss`, `melt_dark` (0.8 s) | `radius` 2.4; `melt_dark {width, length}` a rectangle |
| `hole_break`, `hole_skin` | `radius` 2.4 |
| `ice_hold` | `node` or `pos` of the feet, `radius` 0.42, `height` 0.5; until stopped, and then it breaks (`ice_break`). `set({rate: 0})` first: it just goes |
| `seal_hold` (3 s) | the same with a purple ring that runs out; `radius` 0.95 of the ring |
| `slide_score`, `skid_spray` (0.45 s), `block_slide`, `runner_sparks`, `plough_wake {width 4.4}` | `node`, or `set({pos})` every tick. They find direction and speed themselves. Lines are cut only where `ice.footing()` says ice; `slide_score {width: 0}` is a single line |
| `spray_fan` (1 s) | nozzle; `length` 8, `spread` 0.42 rad half angle. `rime_coat` (1 s) `radius`, `height` |
| `vent_steam`, `sea_smoke {width, length}`, `diamond_dust {radius, follow}` | until stopped |
| `thaw_drip {width, height}`, `thaw_run {width, height, normal}` | until stopped; `along` the edge if it is not across `dir` |
| `frost_creep` | `normal`, `radius` 0.5, `seconds` 3 to cover it; stays until stopped, then goes in half a second |
| `valve_wheel` (6 s) | `normal`, `radius` 0.8 |
| `stamp_mark` (12 s) | `radius` 0.95, `normal`, `seconds`. FROZEN reads away from whoever sees it land. `purple_die` at the same place takes it away |
| `press_stamp` | `radius` 1.4; `warm: true`, or a Trustee that is dying: it leaves nothing |
| `wall_grow` (0.8 s), `wall_break` | `pos` one end, `to` the other, `height` 1.6 |
| `cold_snap` (1.1 s) | `radius` 30. A line on the floor with frost behind it, nothing above the knee |
| `floe_dark` (1.2 s), `floe_crack`, `floe_tip` | `width` 11.5, `length` 10.8 |
| `pond_let_go` | `dir` of the crack, `length` 54, `width` 46 |
| `swing_wake` (1.4 s), `drum_frost` (5 s, `radius`), `header_lower` (2.4 s), `defrost_steam` (2.6 s) | |
| plain | `cold_ping, hopper_ping, hopper_door, ice_break, shatter, icicle_fall, rime_puff, breath, rime_shed, tank_burst_cold, stamp_slug, muzzle_stamp, bank_slam {dir}, box_burst {normal}, coil_strip, coil_burst, block_burst, impact_ice / rime / brick / cork / grit / stamp` |

- **Projectiles** `stamp` (a die, face first) and `burst` (a packer's rivets). A `stamp` that meets a floor or a wall lays `stamp_mark`; if its owner lays one there it is drawn once.
- **Purple**: `PURPLE` in `stamp.js`, #b041ff. `isStamp()` in `puffs.js` and `pen` in the shaders know the ratio: it covers what is behind it instead of adding to it. Pass that colour to a `telegraph_*`, a beam or a tracer and it stays purple on snow.
- **White on white**: rime has a blue shade in it, cracks a dark side, every big burst throws its shadow, and the salt is brown-pink (`SALT9`). On train 9 the white ground dust of the older effects turns to rime (`tint()` in `works.js`) and back.
- **Reacts to**, only on train 9: all names in section 21, and `trustee:defrost`. The ways ice runs are read from the mains (`waysOf()`), in step with `run` in `src/convoy/ice/surface.js`: change both. `trustee:wall`: `pos` is the middle, `to` one end. `trustee:floe` takes rectangles, `[i, j]` or numbers. A robot that dies while held, or of `type: 'cold'`, shatters; `'frozen'` shuts it in; `'drowned'` is part eight's.
- **Water in the works** is part eight's: `waterNear()` and what hangs on it (splashes, wakes, drips, blasts, brass that sinks) now hold for train 9 too. `physics.waters` knows the lids, so under ice there is none.
- **Marks go with the ice**: `hole:open` and `sheet:state` 'water' call `wipe()`: bullet marks (`decals.wipe(P, gone)`), scores, frost, seals and fires in the hole or on the sheet. The lid is `dynamic` and takes marks all the same (`moving()` in `index.js`). Lay a mark of your own with `fx.frost.lay(type, pos, {P, r | hw, hl, life, grow, ice})`; `ice: false` stays.
- **Owners may spawn the same thing at the same place**: it is drawn once. The hazards draw the sheet, the holes, the grit and the lumps of the load; the salt here is the body of dust round them.
- **Costs**: no draw call of its own but the four new solid shapes (`ice`, `pane`, `icicle`, `die`), each only while in use. Marks: 72 and 96 cuts, all in the telegraph call. The worst case is printed by the test.
- **Differs, added:** new names `impact_grit`, `impact_stamp`, `muzzle_stamp`. `impact_brick` and `block_burst` are older and look different on train 9 only (whitewash first, then red; ice for ballast). `set({pos})` on any loop now counts as movement (`e.was` in `index.js`), so wakes and trails that are moved by hand know their speed.
- **Test:** `npx vitest run tests/fx.works.test.js`. **Look:** `/dev/fx.html?shot&real=fx,convoy,environment,render&train=9&biome=pond&weather=frost&place=pond:0,5.62,14` (mole: `biome=mole&place=mole:2,6.02,26`; indoors `place=coldstore:0,5.62,-10`), then `fxg.c.convoyArt.colds.open('coldstore', 'c_k1', 'player')`.
- **Known gaps.** Never on a GPU, never played by hand. Every name was looked at with the real works, in the sun or in the cold store, but `frost_creep` on a real pot; the Trustee's own attacks with the real module only as it fires a seal, its charge and its end only in Node. Nothing here spawns `vent_steam`, `diamond_dust`, `thaw_*`, `frost_creep`, `icicle_fall`, `block_slide` or `block_burst` by itself. A crack that crosses a bank is drawn over the bank.
- **Requests.** hazards: `hoppers.list[].pos` of the four on the pond is wrong until they have moved once (it is set before the section has its place): effects here work it out from `fall` and `def.y`, others may read it. `frost.webp` is there for whoever wants grown frost. mission: `thaw_drip`, `thaw_run`, `vent_steam` and `frost_creep` are yours to place in the opening and the thaw.
- **After integration.** Stamp purple is emitted at 1 at most. `salt_column` leaves the falling body to the hazards when they are real and keeps dust and shadow. The plates of `rime_shed` are a third of what they were. A packer that skates in comes out of a puff of rime. `vent_steam`, `thaw_drip`, `thaw_run` and `icicle_fall` are placed by `convoy/worksart.js`, the drips of the street by `mission/cinematics9.js`. `frost_creep` was tried on the breakfast table and taken out again: its star lies across pot and plates, and the ferns of `frost.glb` do it better. `diamond_dust` stays with the environment, and `block_slide` has nothing to follow: no block moves.
## Part ten: the current
Files: `volt.js` (bars, pans, pipes, pillars, rounds, leads, jars; vitriol blue), `voltgl.js` (marks on the floor, telegraph types 30 to 36), `charge.js` (the Charge, lightning, rain), `station.js` (what plays by itself). No texture and no draw call of its own but two solid shapes (`crystal`, `shed`: a bell of an insulator), each only while in use.

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `bar_hum` (0.35 s), `bar_run` (1.6 s) | `pts`, `over`, `y` as in `layout.js` with `platform`; or `pos` and `to`. `seconds` |
| `bar_arc` (0.4 s), `chain_arc` (0.9 s) | `pos`, `to` |
| `pan_hum` (0.35 s), `pan_live`, `pan_boil` (1.6 s), `pan_frame`, `sweep_frame` (1.2 s), `brine_rain` | `rect: [x0, z0, x1, z1]` with `platform` (and `y`, else 0.6), or `pos`, `width`, `length`. `seconds` |
| `pan_flood` (0.8 s), `surge_front` (0.9 s) | the same, and `from`: the foot of the pipe, the middle of the Charge (may lie outside) |
| `pipe_gush` (0.8 s) | `dir`, `height` |
| `shock_body` (0.7 s) | `node` or `pos` of the feet, `radius` 0.4, `height` 1.7 |
| `pillar_grow` (0.5 s), `pillar_break` | `pos` the foot, `height` 1.5 |
| `lead_cable` | `pos`/`node`, `to`, `sag` 0.35, `power` 0.35 lying, 1 live (`set({power})`); `pts`: a cable its owner draws, then only the light on it; until stopped |
| `jar_fill`, `bolt_charge` (0.8 s) | `node` or `pos` of the jars; `radius` 3 of the brine; `height` 0.8 |
| `bolt` (0.32 s) | `from`, `to` (or `dir`, `length` 22), `width` 0.2, `seconds` |
| `fix_circle` (1 s), `fix_crust` | `radius` 1.6; the crust stays `seconds` 12 |
| `blue_die` | takes the blue out of every crystal mark within 1.5 m |
| `wall_grow`, `wall_break` | part nine's, with `kind: 'crystal'` |
| `strike` | `radius` 2.2, `height` 70 |
| `sky_bolt` (0.6 s) | `height` 210; `forks: false` leaves out the stroke itself |
| `string_glow {height 3}`, `fuse_arc {radius 0.8}`, `corona`, `motor_whirr`, `rain_sheet {rate}`, `rain_splash {rate}`, `dust_devil`, `heat_shimmer` | until stopped |
| `charge_drop {width 20, length 4.4, dir}`, `tier_crack / tier_burst {width 5, dir}`, `string_break {height 3}`, `shutter_dust {width, along}` | |
| `earth_stroke` (5 s) | `pos` the switch, `to` what held the charge. `meter_fall` (8 s) `radius` 1 |
| plain | `breaker_ping, breaker_throw {normal}, pipe_ping, brine_step, crystal_chip, lead_snap, jar_burst, foot_break, earthed_arc, link_earth {normal}, muzzle_spark, spark_slug, impact_pan / brine / board / crystal / slate / porcelain / spark` |

- **Projectiles** `spark` and `boltshot`.
- **Vitriol**: `VITRIOL` in `volt.js`, #2a5cff. It covers what is behind it, like ink: pass that colour to a `telegraph_*`, a beam or an `electric_arc` and it stays blue on salt. Lightning is white (`WHITE` in `charge.js`).
- **Listens to**, only on train 10: `breaker:ping`, `bar:warn`, `bar:live`, `pan:live`, `pan:state`, `pipe:ping`, `pipe:run`, `pillar:stand`, `pillar:fall`, `motor:run`, `earthswitch:throw`, `player:shock`, `player:pan`, `enemy:shock`, `enemy:lead`, `enemy:drink`, `enemy:bolt`, `enemy:earthed`, `charge:start / phase / open / lock / fix / wall / surge / sweep / hurt / part / stagger / attack / dying / dead`; and, as the older parts do, `impact`, `explosion`, `enemy:death`, `enemy:fire`, `enemy:step`, `player:step / land / slide`, `convoy:train`. On any train: `lightning` (there only in `sultry`, `thunderhead`, `downpour`). Read every tick, no event: `pans.raining` and the weather `downpour` (rain), `station.active` (corona), `enemy.lead`.
- **Never lays a telegraph.** Frames round pans, circles and lanes belong to their owners. `charge:sweep` only makes the Charge crackle.
- **Owners may spawn the same thing at the same place**: it is drawn once.
- **Deaths**: `info.weapon: 'shock'` on a light robot draws no explosion, the pillar comes with `pillar:stand`. A condenser with `charged` bursts its jars. Blasts with a weapon `charge_strike | _fix | _bolt` or from a condenser are drawn as such.
- **The player's shock**: `view.shock(k, true)` in blue, chroma and arcs round the boots from `player:shock` on to off. Part three's violet one is off on train 10 (`yard.js`).
- **Differs, added**: `bar_hum`, `pan_hum`, `pan_frame`, `impact_spark`, `muzzle_spark`, `sky_bolt`. Brine takes no scorch marks and no dust from explosions (`effects.js`).
- **Steps back for the real modules** (`game.using`): with real convoy and render `pan_live` is the flash of the strike and a fifth of the crawl (`floorLit()` in `volt.js`), since the brine crawls itself; bars keep one strand over the hazards' light; rings of drops and boots are the renderer's; with the real environment there are about half as many threads of rain. A cloud that draws its stroke (`env_bolt`) gets only the branches from here, one with `sheet: true` or further off than 1200 m nothing.
- **The real Charge** spawns its bolts, `bolt_charge`, strikes, `chain_arc`, `charge_drop`, `meter_fall` and the dark tiers itself; from `charge:attack` and for those things this module acts only for the stand-in (`standin: true`). Strings, tiers, fuse, locks, walls, surges and hurts are drawn here for both.
- **Costs**: up to 74 lines for rain. The worst case in the beds with the stand-ins is 377 sprites of 1600, 439 lines of 560, 126 marks, fill 3.2. A minute of each phase against the real Charge, works and robots in Node: 163 lines, 611 sprites at most, no error.
- **Test**: `npx vitest run tests/fx.station.test.js`. **Look**: `/dev/fx.html?shot&real=fx,render,environment,convoy&train=10&biome=pans&weather=sultry&place=panfield:-2,0.62,20`, then `fxg.c.convoyArt.bars.fire('panfield', 'b_p1', 'player')`. Every name has a button in `dev/fx.js`; `shock_view`, `crystal_wall_*` and `sky_forks` are buttons only.
- **Known gaps.** Never on a GPU, never played by hand. Seen with the real works, render and environment: a breaker to dry pan, a standpipe, a pillar, a fix, the bare strings and the fuse of the real Charge. The other names against flat stand-ins. Tested, not looked at: `corona`, `tier_crack`, `link_earth`, `blue_die`, `meter_fall`, `earthed_arc`, `foot_break`, `muzzle_spark`, `bolt_charge`, `brine_rain`, `heat_shimmer`, `impact_board`, `impact_slate`, the projectiles, and leads and jars on the real robots. The new buttons of `dev/fx.js` were not clicked. `dust_devil` hangs over the ground more than it stands on it; the environment has better ones. Nothing here spawns `pan_frame`, `sweep_frame`, `fix_circle`, `brine_rain`, `dust_devil`, `heat_shimmer`, `crystal_chip` or `foot_break` by itself.
- **Requests.** environment: keep the name `env_bolt`, or tell me. Lead: `lightning` now carries `far`, `sheet` and `cloud`; section 22 does not say so.
## Part eleven: the Crown
Files: `melt.js` (streams, stones, floors, awnings, loads, robots, rounds), `crown.js` (gold, the Crown, the penny), `meltgl.js` (marks on the floor, telegraph types 40 to 46, and the stream, line type 16), `minster.js` (what plays by itself). No texture, no file and no draw call of its own but three solid shapes (`sawn`, `gilt`, `writ`), each only while in use.

**Who draws what.** Here: the falling water from the mouth to wherever it ends, its foot, the wet floor, drips, everything that flies, the mark of the seal. The hazards: stones, plates, gargoyles, cloth, loads **and the ring under a spout** (a telegraph). Please draw no column of water: it would stand in this one. The Crown: its body and its other telegraphs. The environment: rain from a few metres off and through the holes.

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `spout_run` (4 s, or until stopped) | `from`/`pos` the mouth, `to` the middle of the ring, `radius` of the ring. It finds what stops it by itself: floor, awning, `physics.melt.covers`, the crypt when the floor has gone. After `stop()` its tail comes down |
| `spout_ring` (0.4 s), `spout_splash {soft}` | `radius` 1.6 |
| `stone_worn / _thin / _gone / _lay`, `stone_drip {rate}` | `pos` the middle, `size: [x, y, z]` in metres |
| `floor_crack {seconds 0.6}`, `floor_gone`, `awning_out / _tear / _run {rate}` | `rect: [x0, z0, x1, z1]` with `pos`, or `width`, `length` |
| `load_creak` (1.2 s), `load_fall {size}`, `load_land {radius, kind: 'bell'}` | |
| `bell_wave` | `radius` 7, `who` 0 a fallen bell, 1 a verger, 2 the Crown |
| `rain_shaft {width, length, height}`: the splashes at its foot, the real environment draws the shaft. `rain_stop {radius 12, seconds 7}` | |
| `seal_mark` (1.2 s), `seal_land` | `radius` 4.2 |
| `tribute_line` (1 s) | `pos` who pays, `to` the Crown, `width` 3 |
| `corona_sweep` (2.4 s) | `pos` at the height it sweeps, `radius` 7, `from` 0.35 (how far in it begins), `angle` of the gap in radians (0 = +x, towards +z), `set({angle})` every tick or `spin` rad/s. The gap is 0.42 rad to either side |
| `rib_glow {dir, length 3}`, `vacancy_glow {radius 1}`, `plate_melt {dir, radius 0.8}` (8 s) | until stopped |
| `canopy_sag / _tear {radius 6}`, `crown_die`, `crown_run_off` (9 s) `{radius 5, height 6}` | |
| plain | `spout_ping, awning_ping, umbrella_full, umbrella_break, block_take {normal}, block_throw {dir}, block_land {radius 2}, coat_wash, robot_drench, robot_fall, impact_saltstone / granite / lead / oak / gilt, writ {dir}, writ_cut, rib_break {dir}, gild_flake {normal}, gild_on, plate_break {normal}, penny_drop` |

- **Projectiles** `writ`, and `block` on train 11 (white and wet; part six's comes hot off the shearer).
- **Sovereign**: `SOVEREIGN` in `crown.js`, #ffb400. Pass that colour (blue at 0) to a `telegraph_*`, a beam or a tracer: it covers what is behind it and has a pale yellow heart. Plate amber keeps its orange one.
- **Listens to**, only on train 11: every event of section 23 and `floor:crack`; `crown:gild {part, on: false}` starts `plate_melt` by itself, `crown:open` `rib_glow` and `vacancy_glow`. `stone:laid` without a `stone` shows nothing. Anywhere: the weather `steady` (rain at the eye). Read every tick: `stones.list[].wet` (the nearest six drip), awnings that are out.
- **Owners may spawn the same thing at the same place**: it is drawn once. `corona_sweep` is spawned here only for the stand-in: the real Crown has to.
- **Light**: in a `roofed` section sprites, marks and water lose the sun and get an even light instead (`light()` in `minster.js`).
- **Twenty stones at once share** one amount (`share()` in `melt.js`), streams near the camera another (`fx.streamShare`).
- **Costs**: see the line `worst case in the crossing` of the test (eight streams, a bay every half second, the sweep, the seal, rain).
- **Test**: `npx vitest run tests/fx.minster.test.js` (one case also with the real rain). **Look**: `/dev/fx.html?shot&real=fx,render,environment,convoy&train=11&biome=minster&weather=steady&place=nave:0,0.62,12`, then `fxg.c.convoyArt.spouts.run('nave', 'g_n2', 'player')`. Every name has a button in `dev/fx.js`.
- **Known gaps.** Never on a GPU, never played by hand. Seen with the real sections, rain, render, environment and Crown: a stream over two bays of the nave and the floor going, from above and from the crypt, `robot_drench`, `umbrella_break`, `block_take`, the block in flight, `canopy_sag`, `stone_lay`, the vacancy and tribute in phase three. The rest against the white boxes of the stand-ins. `gild_on` is faint against a bright wall. Tested, not looked at: `robot_fall`, `block_throw`, `rain_stop`, `stone_drip`, `load_creak` close up, steps and slides, and all of vergers and masons on the real robots. Nothing spawns `corona_sweep` in the real fight: the Crown throws chains instead.
## Part twelve: the Lodestar
Files: `magnet.js` (coils, bent shots, scrap, plating, robots, rounds, spray), `lift.js` (the Lift), `lodegl.js` (marks, telegraph types 47 to 52, and the curve, line type 17), `lodestar.js` (what plays by itself). No texture, no file and no draw call of its own but one solid shape (`spike`), only while in use. The shaders are the house's shared ones, so nothing new has to be prewarmed.

**Who draws what.** The hazards: coils, plates, plating, scrap and heaps. The renderer: the field lines that stand round a live coil, the sea. The Lift: its body, chain and scrap. Here: everything that happens in a moment, and the marks of the Lift (drop, salvage lanes, sweep, the frame round plating it is about to switch off). Where an owner has laid a telegraph of its own, as the real Lift does, these marks stay away and only what flies is added.

| name | options (besides pos, dir, normal, node, platform, scale) |
|---|---|
| `coil_warn` (0.4 s), `coil_on` (until stopped) | `pos` the face, `normal` out of it, `radius` 0.9. `coil_on`: `set({left: seconds})`, it blinks for the last `MAGNET.blink` |
| `coil_ping, coil_off, coil_cut`, `coil_eat {what: 'grenade'}`, `field_lines {seconds}` | `normal` out of the face |
| `shot_bend` | `points` (world), `weapon`, `team`, `life` 0.5; without points a sample |
| `scrap_lift`, `scrap_fly` (3 s, `set({pos})` every tick) | `size: [x, y, z]`, `dir` its way |
| `scrap_hit {dir}`, `scrap_held {normal}`, `scrap_drop`, `scrap_land {radius 1.8}` | |
| `plating_on / _off` | `normal`, `along` (which way the field runs), `width` across it, `length` along it |
| `plating_step`, `boots_hold`, `boots_free` | `normal`: the player's up |
| `robot_pin {normal, height}`, `robot_unpin`, `robot_drop` | |
| `keeper_eat {what}`, `keeper_return` (0.8 s, the warning), `keeper_volley` (the burst), `keeper_break`, `keeper_turn` | `dir` out in front; for `keeper_turn` to the coil |
| `spike_hit, impact_steel / brass / teak / chain` | |
| `sea_spray {width 4, along, rate}`, `wake {width 2}` | `sea_spray` is one sheet of water; with `rate` it goes on until stopped. `wake` until stopped, and it needs to move |
| `lift_drop_mark` (1.2 s), `lift_drop_land` | `radius` 3 |
| `lift_salvage_line` (1 s) | `pos` the piece, `to` the Lift, `width` 2.4 |
| `lift_sweep` (2.4 s) | `pos`, `radius` 9, `from` 0.3, `angle` of the gap (0 = +x, towards +z) with `set({angle})` every tick or `spin` rad/s, `spread` 0.45 (half the gap), `heights: [0.7, 2.3]` |
| `lift_chain` (2.5 s) | `pos`, `to`, both with `set()` every tick: sparks and spray, no links |
| `lift_strip {dir to the coil}`, `lift_plate_break {normal}`, `lift_foot_hold {radius 1.4}` (5 s), `lift_foot_break`, `lift_bare`, `lift_core_glow {radius 0.9}` (until stopped), `lift_die`, `lift_run_down` (9 s) `{radius 3}`, `lift_dark` | |

- **Projectiles** `spike`, and `rivet` / `lift_rivet` of an enemy (red-orange; the store gun's stay gold).
- **Lodestone**: `LODESTONE` in `magnet.js`, #7a5cff. Pass that colour to a `telegraph_*`, a beam or a tracer: it covers what is behind it. The marks drawn here for the Lift are red-orange (its own telegraphs are lodestone), what can be shot on it glows orange-white: never violet.
- **Listens to**, only on train 12: every event of section 24; `tracer` with `points` and `bent` on any train. `coil:eat` is limited to one every 45 ms, grenades excepted. Read every tick: `coils.get().t` (the blink) and `scrap.list[].at` (local) or `.pos` (world); without either the piece is taken to fly its `lane` at `MAGNET.fly`.
- **The player's up**: boots, steps, slides and dashes use `player.up`, on a wall and a deckhead alike. Sparks and dust still fall to the real floor.
- **`lift:salvage`** draws a lane from every loose piece on the foredeck, or only from `lanes: [{from}]` / `from` (world) if given. `lift:drop` takes `radius` and `time`. From the event that is done only for the stand-in; the real one spawns its own. `lift_sweep` and `lift_chain` are spawned here only for the stand-in, too; given a `node` they follow `ctx.lift.arms` (`{x, z, dir, arms: [{low, angle}]}`) until stopped.
- **Owners may spawn the same thing at the same place**: it is drawn once. Several pieces at once share one amount (`shared()`).
- **The sea**: `levelAt()` in `water.js` knows it, so what goes over the side splashes and is gone; inside the hull there is none.
- **Costs**: the test prints the worst case in the hold (four coils, twelve pieces, a barrage round the corner). Bent shots take 170 threads of the 560 lines at most.
- **Differs, added:** `boots_hold`, `boots_free`, `robot_drop`, `keeper_volley`, `lift_bare`, `lift_plate_break`, `lift_run_down`.
- **Test**: `npx vitest run tests/fx.lodestar.test.js`. **Look**: `/dev/fx.html?shot&real=fx,render,environment&train=12&biome=sea&weather=seamorning&place=afterdeck:0,0.62,18`, then `fxg.c.convoyArt.coils.fire('afterdeck', 'a_bend', 'player')`. Every name has a button in `dev/fx.js`.
- **Known gaps.** Never on a GPU, never played by hand. Seen with the real ship, coils, render and environment: a coil coming on and cut, its plating, the flight and the arrival of a piece, bent shots and boots on the wall, on the after deck and in the hold. Against the boxes of the stand-ins: heaps, robots pinned and let go (a capsule for a robot), the keeper's effects, rounds, spikes, and everything of `lift.js`. Tested, not looked at: `scrap_hit`, `robot_drop`, `lift_plate_break`, `keeper_turn`, `sea_spray`, `wake`, slides on plating, and the arms of the real Lift. The new buttons of `dev/fx.js` were not clicked. A bent shot is drawn a little inside the corners of its path.
- **Black blotch** on the superstructure, gone: at the rim of a triangle an MSAA sample lies outside of it, a mask became negative there and a power of it no number. `M` is clamped in `render/materials.js`.
- `coil:blink`, `scrap:back`, `lift:cut`: a few sparks at the face, rust off the piece, sparks at the leg.
- **Requests.** Lift: `ctx.lift.arms` is read here, keep its shape.
## Feel pass
Tests: `tests/fx.feel.test.js`, `tests/enemies.parts.test.js`, `feel` in `tests/player.test.js`. No number that decides a fight is read or written here.
- **Store guns:** `slag_stream {from, dir, speed 22, gravity 9, life, width}` (`set({from, dir})` every tick, ends 0.3 s after the last call), `slag_pool {radius, seconds}`, `arc_beam {from, to, power, link}` (link 0 main arc, 1.. jumps), `rivet {pos, dir, node}` (until `stop()`, at most 64), `muzzle_riveter / ladle / notice / splicer` (from `weapon:fire`; `stream: true` means no flash), `casing_notice {count}`, `impact_brick`, `slag_splat`, `splice`, `part_off {robot}`, `punch`. Every `casing_*` takes `view`.
- **Brass** (`casings.js`): thrown on `weapon:casing`, bounces, rings, rolls, sleeps until its slot is needed (150 / 48 / 48 / 36). Explosions, bumps and heavy steps wake at most 40. **`riders.js`**: matrices in the car's space, the vertex shader multiplies by the car (slot 0 is the ground). `riders.patch(shader)` does it for any instanced material with an `aSlot` attribute.
- **Marks**: 320, 90 s (14 s on the ground), written once; `decals.add(..., {heat 0..1, tint, life, alpha})`.
- **Impacts**: `hitMetal` in `effects.js` is plate; `dim` keeps nine pellets from adding up to a white screen. The view layer runs at 60% during hitstop. **Robots** (`src/enemies/parts.js`): `PLATES` lists what comes off a standing robot; `plates.off(i, info)` takes one off; `wrecks.add({fling})`; `look.bore()` cuts the coil rifle's hole. No plate carries a hitbox or a weapon.
- **Player**: `feel.shot(up)` tips the head but never turns the view; `nearMiss.js` emits `player:nearmiss {pos, distance}`.
## Known gaps
- Never seen on a real GPU: cost is estimated from `fx.stats.fill` (2 to 5 screens in normal play) and about 1 to 3 ms of CPU per frame in a heavy fight on this loaded machine.
- Sprites are lit by the sun with one shadow test per burst, refreshed for ten sprites a frame; they do not receive shadow maps. Hot air shows the scene without ambient occlusion and without other sprites behind it.
- Parts of standing robots fall with the wreck code and are gone after 14 s. Brass goes through walls when thrown right beside one, and rolls on collider floors, not on the modelled ones. Lancer and thumper would need separate plates in their models.
- Decals do not wrap around corners. In `?shot` captures `render.pulse` decays per drawn frame, so blur after a close blast lasts longer there.
## Testing
- `npx vitest run tests/fx.test.js`: every name, resets, pausing, severed cars, constant light count.
- Gallery: `/dev/fx.html` (click a name) or `node tools/shot.mjs page "/dev/fx.html?shot&real=fx,render,environment,convoy&fx=explosion_medium&t=0.05,0.2,0.5,1" out.png --w 1920 --h 270`. More in the header of `dev/fx.js`; `fxg.sheet({...})` and `fxg.rows([...])` from `--eval` stage anything.
