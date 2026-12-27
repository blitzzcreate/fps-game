# HARDPAN: architecture and contracts

A cinematic first-person shooter in the browser (Three.js, WebGL2, desktop keyboard and mouse). You are the Breaker: dropped on the
tail of the **Meridian**, a runaway land-train crossing a salt desert, you fight forward car by car, leap between moving
trucks when the rear cars are cut loose, then bring down **Foreman**, a machine the size of a building, using guns that ride on rails.

This file is the contract between modules. If code and this file disagree, tell the lead.

## 1. Look and feel

- **Reference points:** the convoy chases of modern action cinema, NASA's crawler-transporter, bucket-wheel excavators, salt flats like Uyuni. Near future, heavy industry, everything repaired too often. Nothing sleek, nothing neon.
- **Light:** low late-afternoon sun from the front-left (`CONFIG.sunDir`), warm sun against cool sky fill, long shadows, blinding white ground bouncing light upwards. Boss fight: a dust storm turns the world orange-brown, then a blood-orange sunset breaks through.
- **Palette:** bone-white salt; hull in faded white, warm grey and oxide; hazard yellow and safety orange for machines; charcoal steel. Red-orange eyes and muzzle glows mean *enemy*. Amber lights mean *usable*. Cyan-white is reserved for the player's coil weapons and the rail lance.
- **Shape language:** big simple silhouettes, dense mid-size detail (panels, ribs, pipes, hydraulics, cables), small honest detail where the player stands (bolts, stencils, stains). Every machine must look as if it could work: load paths, pivots, hoses that go somewhere.
- **Scale:** the hauler deck is 7 m up, cars are 14-16 m wide and 46-64 m long. Sell it with ladders, handrails, hatches and stencils at human size.
- **Feel:** fast, physical, loud. Everything reacts: decks shudder, lamps swing, dust jumps, brass rolls. Hits land with sound, sparks, recoil and a few frames of hitstop.

## 2. World frame

Metres, seconds, radians. **+X right (starboard), +Y up, -Z forward.** The convoy does not move through world space: it stands still and the desert
scrolls towards +Z at `ctx.convoy.speed` (26 m/s), distance in `ctx.convoy.distance`. Anything that leaves the convoy is swept away towards +Z.

Level geometry lives in `src/world/layout.js` (data only). It drives game collision *and* the art. Cars from rear to front:

| platform id | what | z range (world) | deck |
|---|---|---|---|
| `tail` | cargo car, containers, broken deck | 104 .. 58 | 7.0 |
| `refinery` | tanks, pipes, steam, catwalk at +3.4 | 54.5 .. 2.5 | 7.0 |
| `crane` | ore bins, travelling gantry, towers | -1 .. -51 | 7.0 |
| `gundeck` | boss arena, 16 m wide, service trench, rail battery, rail lance | -54.5 .. -118.5 | 7.0 |
| `engine` | prime mover, stacks, bridge tower (scenery plus a rear balcony) | -122 .. -178 | 7.0 |
| `outrider_a/b/c` | 5.2 x 15 m flatbed crawlers that move freely; `c` carries the harpoon | set at runtime | 6.0 |

Colliders have a `kind` (deck, hull, container, crate, cover, tank, rail, stairs, ...) that says what to model there. Markers are named points with a type
(`spawn, enemy, climb, air, barrel, ammo, health, vent, mount, path, checkpoint, objective, fx, smoke, camera`).
`tools/blender/layout.json` is the same data for Blender (`npm run layout` refreshes it).

## 3. Runtime

`src/core/game.js` creates `ctx`, loads the modules, runs the loop. Every module lives in `src/<name>/index.js` and exports:

```js
export function create(ctx) {            // may be async; start asset loads here: ctx.assets.loadModel('robots/drudge')
  return {
    async init() {},                     // after all modules are created and all assets are in
    update(dt, realDt) {},               // simulation tick. dt is scaled by slow motion and is 0 while paused
    lateUpdate(dt, realDt) {},           // after the camera is final (weapons, fx, environment, audio, ui only)
    reset() {},                          // new run or respawn: drop all run state, be ready for mission.start()
    ...public API below
  };
}
```

Tick order: input, mission, convoy motion, player, interactions, turrets, weapons, enemies, boss, auditor, dispatch, perks, armoury, combat (projectiles), fx, convoyArt, environment, photo, camera, lateUpdates, audio, ui, render.
Never crash if a model is missing (`ctx.assets.instance()` returns null): show a simple placeholder.

`ctx`: `game, events, settings, input, rng, params, time{now,real,dt,realDt,scale,frame}, scene, camera, viewScene, viewCamera, assets, physics, combat, convoy, cameraRig, interact, difficulty`, plus one key per module: `render, environment, convoyArt, player, weapons, enemies, turrets, boss, fx, audio, mission, photo, ui`.

Read these core files before you start; they are short and commented: `core/physics.js` (Platform, moveBody, raycast), `core/combat.js` (targets, hitscan, projectiles, explode), `core/cameraRig.js` (shake, kick, override), `core/geometry.js` (mergeStatic, buildBulletMesh, toSkinned, cloneSkinned), `core/interact.js`, `core/input.js`, `core/math.js` (damp, Spring, noise1, ease, RNG), `world/convoySim.js` (drive, place, sever, jolt), `render/materials.js`.

- **Platforms:** `ctx.convoy.get(id)` gives a `Platform`: `toWorld/toLocal`, `markerWorld(name)`, `velocityAt(point)`, `collider(name)`, `object3D` (parent visuals here; they inherit all motion and sway). Things that stand on a vehicle should store **platform-local** positions.
- **Dynamic colliders** (tag `dynamic`): change `collider.center`/`enabled`, call `collider.refresh()` and `platform.refreshBounds()`.
- **Game states:** `loading, menu, playing, paused, dead, victory`; `game.cinematic` is true during cutscenes (input off). `game.slowmo(scale, hold)`, `game.hitstop(ms)`.
- **Difficulty:** multiply by `ctx.difficulty.damage` (damage to the player; the player module applies it), `.health`, `.accuracy`, `.tempo` (enemies and boss apply these).
- **Randomness:** gameplay uses `ctx.rng`; pure visuals may use `Math.random`.
- **Allocation:** no per-frame garbage in hot paths. Reuse vectors, pool objects.

## 4. Module APIs

Anything marked * is optional polish. You can add more; keep these stable.

**render** (`ctx.render`): `renderer, draw(realDt), setQuality(level), quality, setGrade(name, seconds)` (`'day','haze','storm','sunset','cine'`), `pulse({flash, chroma, vignette, desat, blur, time})`, `setDof({focus, aperture}|null)`, `sunVisibility` (0..1 at the camera), `stats()`.
  **FX layer:** objects on `LAYERS.FX` (`src/core/layers.js`) are drawn after the opaque world and its ambient occlusion, before the first-person weapon, bloom and grading. Shared uniforms for soft particles are in `ctx.render.fxUniforms` (`tDepth, uHasDepth, uResolution, uNearFar`). When `uHasDepth` is 1 there is no hardware depth buffer in that pass: compare against `tDepth` in the shader (that gives soft edges for free). When it is 0 (stub renderer) use the normal depth test.
**environment**: `setWeather(name, seconds)` (`'clear','haze','storm','sunset'`), `weather, storm` (0..1), `sun` (DirectionalLight), `lightning()`, `wind` (Vector3), `dustWall({from, seconds})`.
**convoyArt**: `door(platformId, colliderName, open, seconds)`, `shutter(...)` same shape but leaves the last 1.05 m open, `gantry.setActive(on)`, `couplingBlast()`, `barrels`, `vents.setActive(platformId, on)`.
**player**: everything in `src/stubs/player.js` (`body, yaw, pitch, health, maxHealth, alive, crouched, sliding, mounted, forward, eyePos, target, damage(), heal(), teleport(), mount(), dismount(), knockback(), reset()`), plus `dashing, mantling, stamina*, lastSafe {platform, local}, lookAt(point, seconds)`.
  `mount(m)`: `m = {id, camera(base) writes {pos, quat, fov}, update?(dt), exitPos(out)}`. While mounted the owner of `m` reads `ctx.input` and drives itself; the player module only keeps the body at the seat and allows `E` to leave when `m.canExit !== false`.
**weapons**: `current {id,name,mag,magSize,reserve,reloading,spread,ads}`, `list, give(id), addAmmo(id|'all', amount), grenades, setHidden(on), pickups.spawn({kind:'ammo'|'health'|'grenade', platform, pos})`.
  Weapon ids: `kestrel` (automatic carbine), `anvil` (shotgun, shell-by-shell reload), `longbow` (charged coil rifle, pierces, for armour).
**enemies**: `spawn(type, {platform, marker | pos, ry, tag, intro:'stand'|'drop'|'climb'|'fly', delay})`, `list, alive, count(tag), kill(enemy, info), killAll(tag), clear(), alert(pos)`.
  Types: `drudge` (rifle worker), `skitter` (leaping four-legged melee), `bulwark` (shield heavy), `wasp` (flying gunner), `lancer` (laser-telegraphed sniper).
**turrets**: `get(id)`, `setActive(id, on)`; ids `battery` (twin autocannon carriage on the gun deck's left rail; A/D slide it along the car), `lance` (rail lance on the plinth; hold fire to charge), `harpoon` (on `outrider_c`). Each: `{id, active, mounted, health*, use(), leave(), heat|charge}`. `raiders.spawnWave({count, side:-1|1, kind})`, `raiders.alive`, `raiders.clear()`.
**boss**: `start(phase=1)`, `active, phase` (1..3), `health` (0..1 overall), `parts`, `reset()`. It runs its own phases and announces them with events; the mission reacts.
**fx**: `spawn(name, {pos, normal, dir, scale, platform, node, color, life, ...}) -> handle{stop(), set({...})}`. With `platform`, `pos` stays world space but the effect then rides along. With `node`, it follows an Object3D.
**audio**: `play(name, {pos|node|platform, volume, rate, loop, delay, bus}) -> handle{stop(fade), set({volume, rate, pos})}`, `music(state, seconds)`, `voice(id) -> duration in seconds`, `unlock()`.
**mission**: `start(checkpoint, {respawn})`, `checkpoint`, `objective`, `stats {kills, shots, hits, headshots, time, deaths}`.
**ui**: `subtitle(speaker, text, seconds)`, `objective(text)`, `banner(title, sub)`, `prompt(label, key)`, `fade(to, seconds) -> Promise`, `letterbox(on)`, `bossBar({name, show})`.
**photo** (`ctx.photo`, `src/photo`, `docs/handoff/photo.md`): photo mode, a flag on top of the state `'paused'`, not a state of its own. `active, available, enter() -> bool, exit(), look(dx, dy)` (CSS pixels), `controls` (the list the panel is built from), `get(id), set(id, value), resetView(), capture() -> Promise<Blob|null>, save() -> Promise<name|null>`. Flying keys and sticks are read by the module; every other key belongs to the ui. Events `photo {on}`, `photo:saved {name}`. Leaving puts back the camera rig, grade, depth of field, slow motion and the first-person layer; it leaves by itself when the state changes or the game is reset.
**interact** (core): `ctx.interact.add({label, pos(out), radius, enabled(), onUse(), hold}) -> remove()`.

## 5. Events

Synchronous, `ctx.events.on(name, fn) -> off`. Vectors in payloads are copies in world space unless noted. FX and audio are driven almost entirely by these, so **emit them**.

| event | payload |
|---|---|
| `ready`, `reset`, `state`, `cinematic`, `run:start`, `run:respawn`, `settings:change` | `{}`, `{}`, `{state, from}`, `{on}`, `{checkpoint}`, `{checkpoint}`, `{key, value}` |
| `convoy:sever`, `convoy:arrived`, `convoy:bump` | `{ids}`, `{id}`, `{id, strength, pos}` |
| `tracer` | `{from, to, team, weapon}` |
| `impact` | `{point, normal, dir, surface, team, weapon, platform, node, target, zone}` |
| `hit` | `{target, zone, amount, killed, blocked, point, dir, weapon, team, type}` |
| `explosion` | `{pos, radius, kind, team, platform, source, normal}`; kind `small, medium, large, boss, grenade, barrel` |
| `projectile:spawn / hit / bounce / end` | `{p}` plus `{point, normal, hit}` or `{point, normal, surface, speed}` |
| `player:damage / heal / death` | `{amount, info, health}`, `{amount, source}`, `{info}` |
| `player:step / jump / land / slide / dash / mantle / salt / leap` | `{surface, foot, speed, pos, platform}`, `{pos}`, `{speed, surface, pos}`, `{on, surface, pos, dir}`, `{dir}`, `{height}`, `{pos}`, `{from, to}` |
| `player:mount / dismount` | `{mount}` |
| `weapon:fire` | `{weapon, origin, dir, muzzle, viewMuzzle: Object3D in viewScene, team, ads, shot}` |
| `weapon:dry / reload / switch / ads / melee`, `grenade:throw`, `pickup` | `{weapon}`, `{weapon, stage: 'start'|'mag_out'|'mag_in'|'shell'|'bolt'|'done'}`, `{from, to}`, `{on, weapon}`, `{hit}`, `{pos, vel}`, `{kind, amount, pos}` |
| `enemy:spawn / alert / telegraph / fire / step / hurt / shield / death` | `{enemy}`, `{enemy}`, `{enemy, kind, time}`, `{enemy, weapon, muzzle, dir}`, `{enemy, pos, weight 0..1, surface}`, `{enemy, zone, point}`, `{enemy, point}`, `{enemy, type, pos, platform, info}` |
| `turret:active / mount / dismount / fire / heat / charge` | `{id, on}`, `{id}`, `{id}`, `{id, muzzle, dir}`, `{id, heat 0..1, overheated}`, `{id, charge 0..1, ready}` |
| `raider:spawn / fire / death` | `{raider}`, `{raider, muzzle, dir}`, `{raider, pos}` |
| `boss:start / phase / attack / hurt / part / stagger / dying / dead` | `{}`, `{phase}`, `{name, stage: 'telegraph'|'start'|'end', time, pos}`, `{zone, amount, point}`, `{name, pos}`, `{on}`, `{pos}`, `{}` |
| `objective`, `checkpoint`, `dialogue`, `banner`, `music`, `weather`, `interact`, `interact:progress` | `{text}`, `{id}`, `{id, speaker, text, dur}`, `{title, sub}`, `{state}`, `{name, seconds}`, `{on, label, key, hold}`, `{t}` |

## 6. Mission flow

Checkpoints: `tail, refinery, outriders, crane, gundeck, boss`. Dialogue is in `src/mission/script.json` (ids are also the voice file names).

1. **Drop-in (cutscene, skippable):** wide salt flats, the convoy and its dust, Lark's skiff, jump onto the tail.
2. **tail:** move up; slide under the fallen girder; first drudges; jump the broken deck; drudges and wasps; jump to the refinery.
3. **refinery:** the shutter drops, slide under it; tanks and steam vents; skitters climb the hull; catwalk fight with a bulwark. Foreman blows the coupling: `convoy.sever(['tail','refinery'])`. The gap opens. Leap to `outrider_a`.
4. **outriders:** clear A while it accelerates past; leap to `outrider_b`, clear it with wasps harassing; B pulls alongside the crane car; leap.
5. **crane:** the travelling gantry sweeps its load over the lane (slide or sidestep), lancers on the towers, waves, a bulwark at the bulkhead; the blast door opens.
6. **gundeck:** light fight, then man the rail battery and shoot down waves of raiders. Dust front on the horizon.
7. **boss, phase 1 "Broadside":** Foreman paces the left side at 45-55 m: missile pods, cannon. Destroy both pods with the sliding battery.
   **Phase 2 "The Wheel":** closes to ~22 m and sweeps the deck with its bucket wheel (slide under or jump over). The harpoon tender pulls up on the left; leap across, harpoon the arm joint, the winch tears it off; the tender dies, leap back.
   **Phase 3 "Furnace":** it clamps onto the deck, furnace open: beam sweeps, slams, skitters. Charge the rail lance and fire it into the furnace three times.
8. **Ending (cutscene):** it falls away, explodes behind the convoy, the sun breaks through, Lark's last line, stats.

## 7. Audio names

`audio.play()` names. The audio module makes a sound for each; ask for more in your handoff note.

- **weapons:** kestrel_fire, kestrel_mag_out, kestrel_mag_in, kestrel_bolt, anvil_fire, anvil_pump, anvil_shell, longbow_charge, longbow_fire, longbow_cell_out, longbow_cell_in, longbow_cycle, dry_fire, weapon_swap, ads_in, ads_out, grenade_throw, grenade_bounce, melee_swing, melee_hit, casing
- **player:** step_metal, step_grate, step_salt, jump, land_light, land_hard, slide_start, slide_loop, dash, mantle, hurt, heartbeat_loop, heal, pickup_ammo, pickup_health, player_death, fall_wind
- **impacts:** imp_metal, imp_grate, imp_salt, imp_robot, imp_armor, imp_shield, imp_glass, ricochet, bolt_whizz, hitmark, hitmark_crit, killconfirm
- **explosions:** exp_small, exp_medium, exp_large, exp_boss, exp_grenade, exp_barrel, debris
- **robots:** drudge_fire, drudge_step, drudge_alert, drudge_hurt, drudge_die, skitter_run, skitter_screech, skitter_leap, skitter_bite, skitter_die, bulwark_step, bulwark_fire, bulwark_slam, bulwark_die, wasp_loop, wasp_fire, wasp_die, lancer_charge, lancer_fire, lancer_die, robot_servo
- **vehicles:** engine_loop, tracks_loop, wind_loop, outrider_loop, coupler_clank, metal_groan, sever_blast, steam_vent, steam_loop, alarm_loop, door_move, door_slam, gantry_loop, gantry_hit, horn
- **turrets:** turret_mount, turret_dismount, battery_fire, battery_slide_loop, battery_overheat, harpoon_fire, harpoon_hit, harpoon_reel_loop, lance_charge, lance_ready, lance_fire, raider_loop, raider_fire, raider_die
- **boss:** boss_horn, boss_loop, boss_servo, boss_slam, boss_saw_loop, boss_saw_hit, boss_missile, missile_loop, boss_cannon, boss_beam_charge, boss_beam_loop, boss_hurt, boss_armor_break, boss_arm_rip, boss_core_open, boss_roar, boss_die
- **world and ui:** storm_loop, thunder, radio_on, radio_off, ui_hover, ui_click, ui_back, objective, checkpoint, warning, low_ammo
- **music states:** menu, intro, explore, combat, combat_high, leap, storm, boss_1, boss_2, boss_3, victory, death, none

## 8. FX names

`muzzle_kestrel, muzzle_anvil, muzzle_longbow, muzzle_enemy, muzzle_battery, muzzle_lance, muzzle_boss, impact_metal, impact_grate, impact_salt, impact_robot, impact_armor, impact_shield, impact_glass, sparks, spark_shower, explosion_small, explosion_medium, explosion_large, explosion_boss, smoke_puff, smoke_column, smoke_trail, fire, steam_jet, steam_burst, dust_puff, dust_plume, dust_land, salt_spray, casing_kestrel, casing_anvil, casing_battery, debris_metal, debris_robot, beam, laser_sight, electric_arc, shockwave, telegraph_circle, telegraph_strip, speed_lines*`

FX draws everything in `ctx.combat.projectiles` by `p.kind` and reacts to `tracer`, `impact`, `explosion`, `weapon:fire`, `enemy:fire`, `turret:fire`, `enemy:death`, `player:slide/land/step` by itself. Other modules call `spawn` only for things events do not cover.

## 9. Models

Built by Python scripts under `tools/blender/<area>/` with `hp_lib` (read its docstring), exported to `public/assets/models/<area>/*.glb`. Run with `tools/blender/run.sh <script>`. `tools/blender/samples/lib_test.py` shows most helpers.

- **Materials** are chosen by name (`M_paint_orange`, `M_steel`, `M_tread`, ... full list in `src/render/materials.js`). The runtime swaps in the shared worn-metal shader. Own variants: `defineMaterial()` in `src/<module>/materials.js`, imported by your `index.js` (the model viewer picks that file up by itself).
- **Nodes** are rigid parts with their origin at the joint. Rest pose must be neutral, forward is -Z. Locators are empties: `muzzle`, `eject`, `eye`, `grip_l`, ...
- **Convoy node names:** `DYN_<collider>` follows that dynamic collider (origin at the collider centre), `WHEEL_*` spins about local X (extras `radius`), `FAN_*` spins about local Y, `EMIT_<smoke|steam|dust|spark|drip>_*` locators for FX, `LIGHT_*` locators for lamps (extras `color`, `intensity`).
- **Draw calls:** static scenery through `mergeStatic`, articulated machines through `toSkinned`/`cloneSkinned`.
- **Budgets (triangles / materials):** hauler car 150k / 12, outrider 45k / 8, drudge 14k / 3, skitter 9k / 3, bulwark 20k / 4, wasp 8k / 3, lancer 12k / 3, view weapon 40k / 5, turret 45k / 5, raider 25k / 5, boss 200k / 8. Whole frame: under about 700 draw calls and 2M triangles including shadows, 60 fps on a mid-range desktop GPU.
- **CC0 scans** from Poly Haven: `tools/textures/ph_fetch.py` (textures, HDRIs, models; cached outside the repo). Resize before committing, record each asset in `docs/CREDITS.md`. Nothing with any other licence.

## 10. Tools

```bash
node tools/shot.mjs model robots/drudge.glb out.png --view "30,15;210,15;90,10;0,80" --w 1600 --h 1000   # real materials and sun; --pose '{"arm_r":[-40,0,0]}'
node tools/shot.mjs page "/dev/play.html?shot&real=enemies&at=tail:cp_tail_mid&yaw=0" out.png --eval "__game.step(60); __game.draw()" --logs
npx vitest run tests/enemies.test.js       # logic in Node: import { bootHeadless } from './helpers.js'
```

`dev/play.html` parameters: `real=a,b` (only these modules are real, the rest are stubs; `real=all`), `stub=a`, `play`, `cp=<checkpoint>`, `at=<platform>:<marker or x,y,z>`, `yaw`, `pitch`, `steps`, `seed`, `shot` (no free-running loop: you call `__game.step(n)` and `__game.draw()`; `THREE` and `__game.ctx` are global).
Drive the player with `__game.ctx.input.bot = { move:{x,y}, look:{x,y}, down:{fire:true} }` (null to release). Free camera: `ctx.cameraRig.override((dt,o)=>ctx.cameraRig.lookAt(o, from, to))`.

This machine has **4 cores and no GPU**; WebGL runs in software (a few frames per second), so screenshots, not frame rate, are the visual test. `shot.mjs` and `run.sh` queue for a small number of shared slots. Keep captures at 1280x720 or below, step the simulation without drawing, and never leave a browser running.

## 12. Part two: the Vesper

Everything above describes part one and still holds. Part two is added after Foreman falls; it does not replace anything.

**Story.** Foreman is down but the Meridian's brakes do not answer: they are slaved to a second train, the **Vesper**, a foundry train on the parallel line, run by the **Auditor**. The salt ends; both trains run out onto **the Char**, a plain of black volcanic glass, at night. The player rides an outrider across, boards the Vesper at the slag car, fights through the foundry, kills the Auditor on the cast house and pulls the brake on the Vesper's prime mover. The old ending (sun, `lark_end`, stats) now plays after that, at dawn.

**Look.** Night after the sunset: a big low moon behind-right, cold blue fill, and warm light from below and inside: molten slag, furnace mouths, embers. The ground is black, cracked, glassy; far off, fissures glow dull red. Ash falls instead of dust. The Vesper is the Meridian's dirtier sister: soot-black and oxide red hull, heat-blued steel, scale, hazard stripes burnt half away, firebrick. Same shape language, same "everything works" rule. Glow colours: molten slag and fire are orange-yellow (the hottest thing on screen); enemy eyes stay red; **menders and their beams are sickly green** (the only green in the game besides med kits); the player's coil weapons stay cyan.

### Trains
`ctx.convoy.train` is 1 (Meridian) or 2 (Vesper). `ctx.convoy.setTrain(n)` puts one on stage and hides the other (no collision, `object3D.visible = false`), emitting `convoy:train {train}`; `reset()` returns to 1 without the event. `ctx.convoy.cars` lists the cars of **both** trains (so navigation, pickups and models are built for all at boot); `trainCars(n)` gives one train; every car def has `train`. Both trains occupy the same stretch of world, so only one is ever enabled. Outriders belong to neither and stay usable.

| platform id | what | z range (world) | deck |
|---|---|---|---|
| `slagcar` | open deck, three troughs of molten slag, kilns, ladles pouring from an overhead rail; boarded at the rear right; blast door at the front | 104 .. 54 | 7.0 |
| `foundry` | two drop hammers across the lane (the first has no way round, the second can be passed on the catwalk at +3.4), casting floor | 50.5 .. -5.5 | 7.0 |
| `casthouse` | the Auditor's arena, 16 m wide, open edges with 0.45 m crane rails (`track_l/r`), eleven low moulds for cover, two slag pans | -9 .. -73 | 7.0 |
| `vesper` | prime mover: scenery, three stacks, rear balcony with `brake_console` and marker `brake` | -76.5 .. -132.5 | 7.0 |

New collider kinds: `slag` (non-solid trough flush with the deck, 0.3 m: burns whatever stands in it), `press` (non-solid, dynamic: the hammer head in its **up** position; `collider.def.drop` is how far it comes down), `ingot` (stack of ingots, cover height), `kiln` (drum), `track` (crane rail), `console`. New marker types: `pour` (a ladle tips slag here, radius `r`), `rail` (the two ends of something that travels: `ladle_rail_a/b`, `auditor_rail_a/b`, `auditor_home`).

### Module API additions
**environment**: `setBiome('salt'|'char', seconds)`, `biome`; emits `biome {name, seconds}`. `setWeather` gains `'night'` (clear, moonlit), `'ashfall'` (boss fight: thick ash, embers, red glow on the horizon) and `'dawn'` (ending). The ground surface name stays `'salt'` in physics (it means "the ground"); FX and audio look at `ctx.environment.biome` to choose black grit instead of white spray.
**render**: grades `'night'`, `'ember'`, `'dawn'` for `setGrade`. The exposure must keep the deck readable at night without a torch: the fight has to be playable, not moody and blind.
**convoyArt**: models and motion for the four cars, plus the hazards, which it owns and applies itself (player through `ctx.player.damage(amount, {weapon, type:'fire', point})`, robots through their `target.onDamage`):
  - `slag`: standing in a trough burns: 18 a second for the player on normal (before `difficulty.damage`), `info.weapon: 'slag'`; robots take 60 a second. `slag.zones(platformId)` lists them for others.
  - `ladles.setActive(platformId, on)`, `ladles.pour(platformId, markerName)`: a ladle travels the overhead rail and tips onto a `pour` marker: `telegraph_circle` for 1.4 s, then the stream for 1.2 s (32 on contact, `weapon: 'pour'`), leaving a `fire_patch` that burns 4 s. Emits `ladle:pour {platform, marker, pos, stage:'telegraph'|'start'|'end', time}`.
  - `presses.setActive(platformId, on)`, `presses.state(platformId, name) -> {y 0..1 (1 = down), phase:'up'|'warn'|'drop'|'down'|'rise', t}`: cycle about 3.4 s (up 1.5, warn 0.45 with lamps and a hiss, drop 0.12, down 0.5, rise 0.85). Being under it when it lands: 70 and a knock out of the way, `weapon: 'press'`; robots die. Moves the `press_*` collider. Emits `press:slam {platform, name, pos}`. The two presses run out of step.
  - `door(platformId, 'blast_door', open, seconds)` works for the slag car as for the crane car. `brake.pull()` animates the lever on the Vesper's console.
**enemies**: three new types, spawned like the others.
  - `stoker`: flame unit. Heavy biped, slow walk, never takes cover, keeps coming. Flame cone 8 m (telegraph `flame` 0.5 s: pilot light flares, hiss), 30 a second while in it, sweeps slowly; leaves `fire_patch`es. 190 health, body x0.8; the **fuel tank on its back x3** and when the tank goes it explodes (`explosion` kind `medium`, hurts other robots). `info.weapon: 'flame'`.
  - `thumper`: mortar. Squat tripod that plants itself far from the player, prefers high ground and the back of the car. Lobs arcing shells (`ctx.combat` projectile kind `mortar`) at where the player is: `telegraph_circle` on the landing point for the 1.5 to 2 s of flight, radius 3 m, 34. Three in a salvo, then a pause; the hatch on top (x2.5) is open while it reloads. Cannot hit anything within 7 m; when the player gets that close it folds and tries to walk away. 130 health.
  - `mender`: repair drone, small, hovers 2 to 3 m up behind its side's line. Tethers to the most damaged robot within 14 m (never another mender) and heals it 22 a second through a green `heal_beam`; with nobody to mend it follows the nearest robot. It does not attack. 45 health, dodges when aimed at for long. Popping it staggers the robot it was mending. The Auditor fight reuses them: the boss module finds them by tag and offers its own parts through `mender.attach({pos(out), heal(amount), alive()})`.
  Budgets: stoker 18k / 3, thumper 14k / 3, mender 6k / 3.
**auditor** (`ctx.auditor`, new module `src/auditor`, ticks after `boss`): same shape as the boss API. `enter({seconds})` (it rolls out of the dark from the front of the car, lamps first), `start(phase = 1)`, `active, phase` (1..3), `health` (0..1), `parts, targetParts, dying, dead, staggered, reached, center, eyes, rig.at(name, out)`, `sandbox(phase)`, `attack(name, opts)`, `reset()`.
  The Auditor is a straddle crane: two legs on the crane rails (x = +-7.6), a bridge 6 m above the deck, a trolley on the bridge carrying the crucible and, under it, the core. It travels the car between `auditor_rail_a` and `auditor_rail_b`. It is fought **on foot with the three guns** (Foreman was the turret fight).
  1. **"Inventory".** It patrols and attacks from above: magnet drops (ingot bundles onto telegraphed circles; they stay as temporary cover), twin gun pods on the bridge that strafe lanes, the trolley's hook swinging through at head height (slide). Targets: the four **drive trucks** at the feet of the legs (armoured from outside, glowing vents face inwards and along the car). Two broken trucks end the phase.
  2. **"Write-off".** It can only crawl. The crucible comes down: pours that run along marked lanes (`telegraph_strip`), a flame curtain under the bridge that sweeps the car, menders sent to repair the trucks (a repaired truck gives it its speed back: kill the menders). Targets: the two **tilt rams** of the crucible, armoured except against the longbow or while pouring.
  3. **"Final account".** The crucible drops and smashes; the core hangs under the trolley. It charges the length of the car on its two good trucks (leave the lane; the legs sweep the edges, the core sweeps the middle at 1.4 m: slide under or step aside), stops overheated with the core open for a few seconds, calls stokers. Three openings' worth of damage kills it.
  Events (same payloads as the `boss:*` ones): `auditor:start / phase / attack / hurt / part / stagger / dying / dead`. From `auditor:dying` to `auditor:dead` about 10 s: it seizes, the bridge sags, the crucible trolley tears loose, fire along the legs, lamps die one by one. It stays on the car as a wreck (the brake is one car further on).
  Budget: 180k triangles / 8 materials.
**fx** names: `flame_stream` (follows a `node`, `{length, spread}`), `fire_patch` (`{radius, life}` on a platform), `molten_pour` (`{from, to}` stream of slag), `molten_splash`, `slag_surface*` (if the trough needs more than its material), `ember_drift` (ambient, around hot things), `ash_fall*`, `heal_beam` (green, between two nodes, like `beam`), `mortar_trail`, `muzzle_thumper`, `explosion_tank`, `heat_haze*`, `magnet_drop_dust`, `press_slam` (sparks and a ring of scale), `impact_slag`. Projectile kind `mortar` is drawn by FX. FX reacts by itself to `ladle:pour`, `press:slam`, `auditor:*` (hurt sparks, part explosions, dying) and to enemy fire/death of the new types. In the char biome, `dust_*`, `salt_spray` and footsteps on the ground turn to black grit and ash.
**audio** names: `stoker_step, stoker_ignite, stoker_flame_loop, stoker_hurt, stoker_tank, stoker_die, thumper_step, thumper_plant, thumper_fire, thumper_incoming, thumper_die, mender_loop, mender_beam_loop, mender_chirp, mender_die, slag_loop, slag_sizzle, ladle_move_loop, ladle_pour, press_warn, press_slam, press_rise, fire_loop, burn_hurt, brake_lever, brake_squeal_loop, train_pass, auditor_horn, auditor_loop, auditor_travel_loop, auditor_servo, auditor_guns, auditor_magnet, auditor_drop, auditor_hook, auditor_pour, auditor_flame_loop, auditor_truck_break, auditor_ram_break, auditor_crucible_fall, auditor_charge, auditor_overheat, auditor_hurt, auditor_die, ash_wind_loop, ember_crackle`. Music states: `interlude` (the brakes are dead, the crossing), `char_explore`, `char_combat`, `char_combat_high`, `auditor_1`, `auditor_2`, `auditor_3`, `victory` (reused). Voice: the 32 new lines in `script.json` (speaker `AUDITOR` is new; from `auditor_boss_1` on she speaks through the crane).
**mission**: new beats after `boss_3`, replacing the jump straight to `ending`: `brakes` (engine balcony, the brakes are dead, cutscene of the Vesper pulling alongside as the salt ends; not a save point), `crossing` (outrider ride with wasps and the first menders; `setBiome('char')` happens here; ends with the leap onto the slag car and `convoy.setTrain(2)` behind a cut or with the Meridian sliding away), `slagcar`, `slagcar_mid`, `foundry`, `foundry_mid`, `foundry_rush`, `foundry_big`, `casthouse`, `auditor`, `auditor_2`, `auditor_3`, `brake`, `ending`. Menu chapters 7 "The Crossing", 8 "Slag Car", 9 "Foundry", 10 "The Auditor". If `ctx.auditor` is the stub, a stand-in plays its events so the game can still be finished.
**ui**: boss bar and schematic for train 2, `player:damage` with `info.type === 'fire'` gets its own screen edge.
**player**: `damage()` already takes `info`; `info.type: 'fire'` is new and must not flinch the camera as hard as a bullet.

## 13. Night Shift: the run mode

An endless mode beside the campaign, started from the title screen (`game.startRun()`, `game.mode === 'run'`). The campaign is untouched: with `game.mode === 'campaign'` nothing in this section is active and every value is what it was.

**The loop.** A run is a row of **shifts**. Each shift is one fight on one car, drawn from a shuffled bag of the seven combat cars of both trains (`tail, refinery, crane, gundeck, slagcar, foundry, casthouse`; never the same twice running; the train, biome, weather and the car's hazards follow the car). Waves get bigger and nastier with the round. When the car is clear the world freezes and the player **picks one of three upgrades**, then is moved to the next car behind a quick fade. Every fifth shift is an **inspection**: a set-piece group of heavies. One life: death ends the run and shows the report (round reached, score, kills, time, upgrades, best). All three guns from the start.

**Game (core, the lead's):** `game.mode` (`'campaign' | 'run'`), `game.startRun()`, `game.respawn()` starts a new run in run mode, `game.choose()` / `game.chosen()` enter and leave the state `'choosing'` (time stands still like `'paused'`, input off, but it is not the pause menu). `run:start` carries `mode`.

**perks** (`ctx.perks`, new module `src/perks`, ticks after `auditor`; `src/stubs/perks.js` is the do-nothing stand-in): the upgrades.
  - `defs` (all upgrades: `{id, name, text, tier: 'common'|'rare'|'prototype', max, icon}`), `list` (`[{def, stacks}]` held now), `stacks(id)`, `has(id)`, `add(id)` (emits `perk:add {id, stacks, def}`), `offer(n = 3, round)` (n different upgrades the player can still take, by `ctx.rng`, rarer tiers more likely in later rounds; emits `perk:offer {offers}`), `reset()` (drops everything; `game.reset()` calls it, so a campaign never has any).
  - `mod(key, base) -> number`: what a number is with the upgrades held. Modules that own a number ask for it where they use it; with no upgrades it returns `base` exactly. Keys: `player.maxHealth, player.regenCap, player.speed, player.dashCooldown, player.damageTaken, player.fireTaken, weapon.damage, weapon.<gun>.damage, weapon.<gun>.magSize, weapon.reload, weapon.spread, weapon.reserve, grenade.max, grenade.radius, longbow.charge, anvil.pellets, melee.damage, pickup.heal, pickup.ammo, loot.chance` (the perks agent may add keys; it owns the reads in `src/player` and `src/weapons`).
  - Upgrades that *do* something (set fire, chain, refund a dash, explode) are implemented inside `src/perks` on events (`hit`, `enemy:death`, `player:dash`, `weapon:fire`, `explosion`, `pickup`...) through the other modules' public APIs. About twenty upgrades, each a visible change in how the game plays, none a bare +5%.
**mission**: `mission.startRun()`, `mission.run = {active, round, car, kind: 'shift'|'inspection', score, kills, time, multiplier, best: {round, score} | null}`. Events: `shift:start {round, car, kind}`, `shift:wave {round, wave, of}`, `shift:clear {round, score, bonus}`, `run:over {round, score, kills, time, perks, best, record}`. Best round and score are saved beside the campaign's progress and erased by `game.wipe()`.
**ui**: `ui.choosePerk(offers) -> Promise<id>` shows the three cards (mouse, keyboard 1-2-3, gamepad), calling `game.choose()` before and `game.chosen()` after; headless it resolves with the first offer at once. Title entry "Night Shift" with the best run, run HUD (round, score, multiplier, the upgrades held), the report on death with "Another shift" and "Title".
**audio**: effects `perk_offer, perk_pick, shift_start, shift_clear, shift_inspection, run_over, run_record`; the twelve `lark_shift_*` / `pa_shift` lines; music uses the existing states (`combat`, `combat_high`, `char_combat`, `char_combat_high`, `explore`, `char_explore`, `death`).

## 14. The armoury: one gun in, the company store, mastery, new guns, feel

**The idea.** A Night Shift now starts with **one gun**, chosen before the run from the guns you own. Runs pay **scrip**, which the **company store** on the title screen turns into new guns for good. More guns reach you during a run as **requisition** cards in the upgrade pick, up to three carried. Every gun has **mastery**: kills with it earn it levels, levels fit attachments and finally a paint job. The **feel pass** makes every shot land harder. The campaign keeps its three service guns in their fixed order and its numbers (mastery attachments do apply there: a fresh save has none, so tests see the old values).

**Guns.** The three service guns (`kestrel, anvil, longbow`) are owned from the start. Four store guns, all company equipment turned on the company (ids fixed, the guns agent settles names and numbers):
  - `riveter`: a deck riveter. Slow heavy rivets that stick in robots and plating; reload while rivets are planted and they detonate.
  - `ladle`: a slag thrower off a stoker. A short stream of molten slag that sets robots alight and leaves burning ground for a few seconds. Orange, never cyan.
  - `notice`: the paymaster's revolver. Six heavy rounds, exact, big headshots, fanned from the hip when you hold fire.
  - `splicer`: a coil splicer from the workshops. A continuous cyan arc that jumps between robots near each other and drains its cell; the third coil weapon.
**weapons** (additions): `defs` (every gun by id: `{id, name, family: 'service'|'store', ...}`), `setLoadout(ids)` (carry exactly these, in slot order, full ammunition; the campaign never calls it), `give(id) -> bool` (any gun; false when three are carried), `carried` (ids), `setSkin(gun, skin|null)`, and every `hit` / `enemy:death` / `weapon:fire` that comes from a gun carries `weapon: <id>` (grenade: `'grenade'`, melee: `'melee'`). Keys 1-2-3 follow the carried order. Ammunition pickups feed whatever is carried.
**armoury** (`ctx.armoury`, new module `src/armoury`, ticks after `perks`; stand-in `src/stubs/armoury.js`). Saved under its own key `hardpan.armoury.v1`, erased by `game.wipe()` through `armoury.wipe()`; `reset()` (a new run or the menu) keeps everything.
  - Scrip and store: `scrip`, `earn(n, why)` (event `scrip {amount, total, why}`), `catalogue` (`[{id, kind: 'gun', name, text, price, owned}]`), `owned(id)`, `buy(id) -> bool` (events `store:buy {id}`, `store:deny {id, why}`), `start` / `setStart(id)` (the gun a run starts with).
  - Mastery: `level(gun)` (1 to 5), `xp(gun)`, `next(gun) -> {level, xp, need} | null`, `rewards(gun) -> [{level, id, name, text, got}]` (levels 2, 3 and 4 fit an attachment that changes how the gun handles, level 5 is the paint: `skin(gun)`, `setSkin(gun, on)`). Events `mastery:xp {gun, amount, xp, need}`, `mastery:level {gun, level, reward}`. Experience comes from kills with the gun in either mode, more for heavier robots.
  - `mod(key, base) -> number`: attachments as numbers, asked by `perks.mod` after the upgrades, so the modules that already read `ctx.perks.mod` need nothing new. With no mastery it returns `base` exactly.
**mission (run)**: `startRun()` equips `armoury.start` alone. While fewer than three guns are carried and an owned gun is left, the picks after shifts 2 and 4 (and every third pick after) hold one **requisition** card: an offer `{id: 'gun:<id>', kind: 'gun', gun, name, text, tier: 'requisition', icon}`; picking it calls `weapons.give`. At the end of a run the pay is credited (`run:over` gains `scrip`), a little for every car cleared so a bad run still pays.
**ui**: "Company store" on the title (scrip, the four guns with price, what each does, buy; the owned guns with their mastery, rewards and the paint switch), the starting gun chosen on the way into Night Shift, requisition cards in the pick, mastery progress and level-ups on the HUD, pay on the report.
**audio**: gun sounds `riveter_fire, riveter_stick, riveter_detonate, riveter_mag_out, riveter_mag_in, ladle_start, ladle_loop, ladle_stop, ladle_tank_out, ladle_tank_in, notice_fire, notice_hammer, notice_open, notice_load, notice_close, splicer_start, splicer_loop, splicer_stop, splicer_arc, splicer_cell_out, splicer_cell_in`; store and mastery `store_open, store_buy, store_deny, scrip_pay, mastery_level, requisition`; feel `casing_deck, casing_grate, imp_slag, imp_brick, part_off, near_miss`; lines `lark_store_1, lark_store_buy_1, lark_store_buy_2, lark_store_poor, lark_loadout, lark_requisition, lark_mastery_1, lark_mastery_2, pa_scrip`.
**fx** (additions): `muzzle_riveter, muzzle_ladle, muzzle_notice, muzzle_splicer, casing_notice, rivet` (a planted rivet), `slag_stream, slag_pool` (burning ground: `fx.spawn('slag_pool', {pos, platform, seconds})`), `arc_beam`, `impact_slag, impact_brick`, `part_off`.
**Feel pass.** World side (fx, enemies, player): casings that land, ring by surface and stay on the deck for a while; impacts that differ by surface (plate, grating, salt, slag, firebrick, robot, armour) with marks that last; tracers and muzzle light that light the surroundings; robots that visibly lose the part that was shot (plates, an arm, the head) and react to where they were hit; near misses heard; camera kick and settle. Gun side (weapons): a recoil that moves the whole gun and the hands and comes back with weight, the barrel glowing after long fire, slide, bolt and pump that visibly cycle, sway and bob that follow the feet, an empty gun that looks empty. No number that decides a fight changes in the feel pass.

## 15. Part three: the Terminus

Everything above still holds. Part three is added after the brake is pulled; it replaces nothing. The old ending (`lark_end`, stats) now plays after it.

**Story.** Both trains stand still on the Char at dawn, a few kilometres short of the town. Then the yard speaks. **Dispatch**, the signal tower at the company's marshalling yard, is the thing Foreman and the Auditor answered to, and it will not have a late train: it sends out a third one, the **Matins**, a banking engine that will couple on behind the Meridian and shove eleven thousand tonnes of salt into the town without any brakes at all. Lark flies the player to the yard in the skiff. For the first time the ground does not move. The player fights on foot through the yard (the throat, the sorting sidings, the transfer shed), kills Dispatch in front of its tower, and throws the master points so that the Matins runs into the sand drag instead of out onto the line.

**The idea that carries it.** Loose **wagons** are shunted across the fight on fixed roads. Every road forks at a set of **points** with a lever and an amber plate. Throw the lever (`E`) or shoot the plate, and the next wagon takes the spur instead of leaving the yard: through whatever is standing on it, into the buffer stop at the end. A wagon kills a robot and hurts the player badly. The whole chapter teaches one thing: *watch the lamps, set the road, let the yard do the work*, and the boss is beaten with it.

**Look.** Early morning, the first clear daylight since the salt: a low sun from behind-left throwing long shadows up the yard, cold blue shade, warm rim light, a pale sky going from peach to blue, mist lying on the ground in the distance. The salt ends here: the hardpan is stained, oiled, criss-crossed by rails and sleepers, with ballast between. Beyond the walls: more sidings with standing rakes of wagons, lamp posts, a water tower, silos, pylons and, a kilometre ahead, the low roofs of the town with smoke going straight up. This is the company at home, so it is tidier than the trains and more threatening for it: precast concrete, enamel signs, numbered roads, painted kerbs, everything labelled. Same "it works" rule. Glow colours: signal lamps are **red** (danger: a wagon is coming, the rail is live) and **amber** (usable: the points plates, as everywhere else); Dispatch's own electricity (the overhead wire, arcs, its lamp ring when it attacks) is **violet-white**, the only violet in the game; enemy eyes stay red-orange, menders green, the player's coil weapons cyan.

### The yard
`ctx.convoy.train === 3`. `setTrain(3)` puts the yard on stage, hides both trains and sets `convoy.speed = targetSpeed = 0`; `convoy.still` is true, `distance` stops, nothing sways. `trainCars(3)` are four **sections of ground**, lined up without a gap (`gap 0`), each a normal `Platform` so collision, navigation, markers and art work as for a car. The floor is ballast at **`YD` = 0.6 m** (exported from `layout.js` beside `D` and `OD`); walls 4.5 m high close the yard, so nobody reaches "the salt". Surface `'gravel'` is new (floor); docks and walls are `'concrete'`.

| platform id | what | z range (world) | size |
|---|---|---|---|
| `throat` | where the skiff sets you down. One road (`a`), one set of points: the lesson. Gate `gate` at the front | 104 .. 56 | 30 x 48 |
| `sorting` | the sidings: three roads (`b, c, d`), three sets of points, a footbridge at +3.9 m across the middle. Gate `gate` | 56 .. -16 | 30 x 72 |
| `depot` | the transfer shed, roofed at +8.6 m: loading docks 1.2 m high along both walls, one road (`e`) down the left side, four strips of live rail. Door `shed_door` | -16 .. -68 | 30 x 52 |
| `tower` | Dispatch's arena, 40 m wide: three roads (`g, h, j`) whose spurs end at the three relay cabinets, ten catenary masts along the walls, the signal tower on four legs at the front, `master_console` at its foot | -68 .. -144 | 40 x 76 |

New collider kinds: `yardwall`, `sleepers` (cover), `railstack` (0.7 m: jump it), `cabledrum`, `parked` (a wagon that never moves, `def.wagon: 'van' | 'flat'`), `buffer`, `dock`, `roof`, `live` (non-solid strip), `lever`, `wagon` (dynamic, pooled, disabled until used: `wagon_1..n` per section), `relay`, `mast`, `towerleg`. New marker types: `lever` (`points`: the id it throws), `portal` (a road passes through the wall here: the art needs an opening with a shed or flaps outside).

**Roads.** Each section's def has `tracks` and `points` in its own frame (x, z on the floor), also in `tools/blender/layout.json` under `cars3`:
`tracks: [{id, pts: [[x, z], ...], enter?: true, end: 'points' | 'exit' | 'buffer', relay?}]`, `points: [{id, at: [x, z], from, routes: [main, spur], lever, set: 0}]`.
A wagon starts at `pts[0]` of an `enter` track (outside the wall), reaches the points and carries on along `routes[state]`: state 0 is the main road and leaves through the far wall, state 1 is the spur and ends in the buffer. A wagon needs `TRACK_HALF` (1.75 m) either side of the line; a test keeps the corridors clear. Rails and sleepers are drawn from this data and have no collision.

### Module API additions
**convoyArt** (hazards live in `src/convoy/yard/`, the art in the rest of `src/convoy`):
  - `points`: `list` (`[{id, platform, at, from, routes, lever, state, locked}]`), `get(platformId, id)`, `state(platformId, id)` (0 main, 1 spur), `set(platformId, id, state, by = 'script')`, `toggle(platformId, id, by)`, `lock(platformId, id, on)` (a locked set answers only to `by: 'script'`). The lever is an interaction (`E`, no hold) and its amber plate a combat target that any player hit throws; robots use `toggle(..., 'enemy')`. Throwing takes 0.35 s (the blades move, the lamp on the lever changes from one arm to the other) and cannot happen while a wagon is within 3 m of the blades. Emits `points:throw {platform, id, state, by: 'player' | 'enemy' | 'script', pos}`.
  - `wagons`: `send(platformId, enterTrackId, {kind: 'box' | 'tank' | 'hopper' | 'flat', speed = 9, warn = 1.6, cargo}) -> wagon | null` (null when the pool is used up), `list` (`[{id, platform, kind, track, pos (platform-local), dir, speed, state: 'warn' | 'rolling' | 'crashed' | 'gone', collider, node}]`), `setActive(platformId, on)` (the section sends wagons by itself: one road at a time, every 7 to 11 s by `ctx.rng`, never two on one road; off by default, the mission decides), `eta(platformId, trackId)` (seconds until something is on that track, or Infinity), `lanes(platformId)` (corridors that are dangerous now or within 2 s: `[{track, a, b}]`, for the robots), `clear()`.
    A wagon: the road's signal lamps go red and a bell rings for `warn` seconds and a `telegraph_strip` lies along the road it **will** take (it follows the points if they are thrown during the warning), then it rolls. Its `wagon` collider moves with it (solid: it is cover while it passes, and stops bullets). Whatever it meets: the player takes 55 (before `difficulty.damage`), `info.weapon: 'wagon'`, `type: 'melee'`, and is thrown clear sideways; robots die, except a bulwark, which loses 300 and is staggered; a barrel explodes. At the buffer it crashes: `explosion` kind `large` for a tank wagon (which also blows when it has taken 120 damage from the player's guns anywhere on its road: kind `large`, hurts everybody within 7 m), `medium` otherwise, the wreck stays 4 s as cover and is cleared away. A `relay` cabinet behind the buffer takes the hit through its owner's `onWagon` (see dispatch). Leaving through the wall it is simply gone.
    Events: `wagon:warn {wagon, platform, track, route, time}`, `wagon:roll {wagon}`, `wagon:hit {wagon, target, enemy?, player?, pos}`, `wagon:crash {wagon, pos, kind, relay?}`, `wagon:gone {wagon}`.
  - `live`: `zones(platformId)` (`[{name, platform, collider, phase}]`), `state(platformId, name) -> {phase: 'off' | 'warn' | 'on', t}`, `setActive(platformId, on)`. Cycle: off 2.6 s, warn 0.6 s (yellow boards light, hum rises), on 1.4 s. Standing on a strip that is on: 22 at once and 30 a second (`info.weapon: 'live'`, `type: 'shock'`, which like `'fire'` must not kick the camera as a bullet does); robots take 80 a second and avoid it. Emits `live:phase {platform, name, phase, pos}`.
  - `matins`: the third train as a moving prop without collision, on the main line outside the right wall of the yard (markers `matins_home`, `matins_points`, `sand_drag` on `tower`): `show(on)`, `depart(seconds)` (it draws out towards +Z, slowly), `derail()` (the road is set for the sand drag: it ploughs in, heels over and stops in a cloud), `state: 'hidden' | 'standing' | 'departing' | 'derailed'`, `node`. Emits `matins:depart`, `matins:derail {pos}`.
  - `door('throat' | 'sorting', 'gate', open, seconds)` and `door('depot', 'shed_door', ...)` work like the blast doors.
**environment**: `setBiome('yard', seconds)` (ground, far scenery and town for the Terminus; with `convoy.still` nothing scrolls, no bow wave, no dust wake), `setWeather('morning')` (clear early daylight, ground mist) and `'smoke'` (the boss fight: the sun goes orange behind drifting smoke from the wrecks, still readable).
**render**: grades `'morning'` and `'smoke'`.
**enemies**: two new types, spawned like the others. On train 3 a `climb` marker means "over the wall" (4.5 m down), `drop` and `stand` work as before; robots keep out of `convoyArt.wagons.lanes()` and off live rail that is on or warning, the way they keep out from under the hammers.
  - `pointsman`: a small quick two-legged yard unit with a signal lamp for a head, 60 health. It does not shoot. It runs for the nearest set of points that is not set against the player and throws it (`points.toggle(..., 'enemy')`, a 0.5 s telegraph `lever` at the lever), then the next; with nothing to throw it goes for the player with a shock baton (telegraph `baton` 0.35 s, 14). It squeals when it throws one. Kill it and the points stay yours. Budget 9k / 3.
  - `coupler`: a heavy low four-legged tractor with a winch drum on its back and a coupling hook on a chain, 240 health, body x0.7, **drum x2.5**. At 8 to 22 m with a clear line it throws the hook (telegraph `hook` 0.7 s: the drum spins up, a red line shows the throw; it can be sidestepped or blocked by cover). A hooked player is dragged towards it at 7 m/s for up to 2.5 s, or until the chain is broken by a **dash**, by 60 damage to the drum, or by the line of sight being cut; it drags you across a road if it can. Close in it swings the hook (`melee`, 26). Uses `ctx.player.tether({from(out), speed, seconds, onBreak}) -> {release()}` (lead adds it to the player) and FX `chain`. Budget 20k / 4.
**dispatch** (`ctx.dispatch`, new module `src/dispatch`, ticks after `auditor`; stand-in `src/stubs/dispatch.js`): same shape as the auditor's API: `enter({seconds})`, `start(phase = 1)`, `active, phase` (1..3), `health` (0..1), `parts, targetParts, dying, dead, staggered, center, eyes, rig.at(name, out)`, `sandbox(phase)`, `attack(name, opts)`, `wreck()`, `reset()`.
  Dispatch is the **signal tower** at the front of `tower`: four legs, a lift mast between them, and on it the **cabin**, a control room behind armoured shutters with a ring of signal lamps round it for eyes and semaphore arms for a face. It never walks. It fights with the yard: the three roads, the **yard crane** (a bridge crane on a runway carried by the masts, 10.5 m up, travelling the arena between `crane_rail_a` and `crane_rail_b` with a grab that carries containers), and the **overhead wire** strung between the masts. It is fought **on foot with the guns and with the points**.
  1. **"All roads".** Shutters closed: the cabin cannot be hurt. It sends wagons down the roads (through `convoyArt.wagons.send`), singly, then two roads at once, and drops containers from the crane onto marked circles (they stay as cover until a wagon or the next phase clears them). Each shutter is fed by a **relay cabinet** (`relay_1..3`) behind the buffer of a spur: route a wagon into it and it is destroyed (one hit), or shoot its vents, which open for 3 s after its road has carried a wagon (the slow way, for players who will not learn the points). Dispatch throws the points back after each use and sends pointsmen. Three relays end the phase.
  2. **"Overhead line".** The wire comes alive: a span drops to 1.3 m and sweeps the arena lengthwise (slide under) or to 0.4 m (jump), arcs strike marked circles, the crane's grab swings through and can snatch a player who stands still, box wagons stop on the roads and let robots out (`cargo`). Targets: the four **feeders** (insulator stacks on masts `l2, r2, l4, r4`), armoured except for the 4 s after their span has fired, or permanently once a wagon has brought their mast's wire down. Four feeders end the phase and kill the crane, which drops its load.
  3. **"Last departure".** The cabin comes down the mast to 5 m, shutters torn off: the lamp ring and, behind the semaphore arms, the **core**. It runs all three roads together in patterns with one safe gap, sweeps a violet beam from the lamp ring (`telegraph_strip`), calls couplers. After each pattern it overheats and the arms lift for 5 s: the core is open. A **tank wagon** set off beside the tower, or any wagon routed into the spur of road `j` while it is not staggered, staggers it at once. Three openings' worth of damage kills it. Behind it the Matins starts to move (`matins.depart`) when phase 3 begins.
  Events, same payloads as the `boss:*` ones: `dispatch:start / phase / attack / hurt / part / stagger / dying / dead`. From `dispatch:dying` to `dispatch:dead` about 10 s: the lamps go to red and die one by one, every signal in the yard drops to danger, the cabin runs down the mast and stops with a bang, the shutters fall off. It stays as a wreck; the master console is at its foot. Budget: 180k triangles / 8 materials (tower, cabin, crane, grab, wire fittings).
**player** (lead): `tether({from(out), speed, seconds, onBreak}) -> {release()}`, `tethered`; `damage()` takes `info.type: 'shock'`. A dash breaks a tether.
**fx** names: `wagon_dust` (follows a `node`: ballast and sparks from the wheels), `wagon_crash` (splinters, planks, dust, at a buffer), `explosion_tanker`, `points_throw` (a puff of rust and a spark at the blades), `signal_flare*`, `chain` (between two nodes, like `beam`, sagging), `hook_impact`, `live_arc` (crawls along a strip while it is on), `wire_arc` (violet-white, between two points or nodes), `wire_fall`, `arc_strike` (on a marked circle), `relay_burst`, `feeder_burst`, `container_drop_dust`, `gravel_puff`, `impact_gravel`, `impact_concrete`, `sand_plume` (the Matins in the drag), `lamp_die`. FX reacts by itself to `wagon:*`, `points:throw`, `live:phase`, `dispatch:*`, `matins:*` and to the new robots; `telegraph_strip` must follow a polyline for the roads. In the yard biome footsteps, slides and landings on `gravel` throw grey ballast, not salt or grit.
**audio** names: `wagon_bell, wagon_roll_loop, wagon_pass, wagon_hit, wagon_crash, tanker_blast, points_throw, points_deny, signal_clunk, live_hum_loop, live_on, live_zap, shock_hurt, step_gravel, step_concrete, imp_gravel, imp_concrete, gate_move, yard_amb_loop, pointsman_step, pointsman_squeal, pointsman_baton, pointsman_die, coupler_step, coupler_winch_loop, coupler_throw, coupler_hook, coupler_chain_break, coupler_die, dispatch_horn, dispatch_loop, dispatch_shutter, dispatch_lamps, dispatch_relay_break, dispatch_crane_loop, dispatch_grab, dispatch_container_drop, dispatch_wire_drop, dispatch_wire_loop, dispatch_arc, dispatch_feeder_break, dispatch_descend, dispatch_beam_charge, dispatch_beam_loop, dispatch_overheat, dispatch_hurt, dispatch_die, matins_horn, matins_loop, matins_derail, master_lever`. Music states: `dawn` (the trains stand, the call), `yard_explore`, `yard_combat`, `yard_combat_high`, `dispatch_1`, `dispatch_2`, `dispatch_3`, `terminus` (the Matins in the sand; `victory` follows as before). Voice: the 33 new lines in `script.json` (speaker `DISPATCH` is new: a courteous, clipped, old-fashioned station announcer over horn speakers, never raised; from `dispatch_boss_1` on the tower speaks, with relays clacking and a two-tone chime under it).
**mission**: new beats after `brake`, replacing the jump to `ending`: `call` (not a save point: the trains stand at dawn, `dispatch_call`, the skiff; cutscene of the flight to the yard, `setBiome('yard')`, `setTrain(3)` behind the cut), `throat`, `throat_mid`, `sorting`, `sorting_mid`, `sorting_big`, `depot`, `depot_mid`, `tower`, `dispatch`, `dispatch_2`, `dispatch_3`, `master` (the lever: `lark_master`, then the cutscene of the Matins in the sand drag), `ending`. Menu chapters 11 "The Yard", 12 "Sorting Sidings", 13 "Transfer Shed", 14 "Dispatch". If `ctx.dispatch` is the stub, a stand-in plays its events so the game can still be finished. Someone who had finished part two finds chapters 1 to 11 open and "Continue" at the yard.
**ui**: boss bar for Dispatch, a plan of the yard in place of the train schematic for train 3 (it is a yard, so draw it from above: walls, roads, points), `player:damage` with `info.type === 'shock'` gets its own screen edge (violet-white), a hint the first time points can be thrown, a small **road indicator** near the reticle when the player looks at a lever plate (which way the points are set).
**Night Shift** (optional, last): `sorting` and `depot` join the bag of cars with their wagons and live rail on.

## 11. Rules for agents

- Write only in the paths you own (listed in your brief). Core files, `layout.js`, `game.js`, stubs, `package.json` and this document belong to the lead. Need a change there? Work around it if you can and write the request in `docs/handoff/<module>.md`; if you are truly blocked, message the lead (`SendMessage` to `main`).
- **Do not run git** (no add, commit, stash, checkout, push). The lead commits. Do not install packages; ask.
- Leave the shared dev server alone (`127.0.0.1:5173`, started by `shot.mjs`). Put temporary files in your scratch folder, not in the repo.
- Others are working in the same tree. Test with your module real and the rest stubbed; do not "fix" someone else's half-finished file.
- Look at your own screenshots critically and iterate. The bar is a real game's vertical slice, not a tech demo.
- Finish with `docs/handoff/<module>.md`: what exists, API additions, how to test it, known gaps, requests. Under 80 lines.
