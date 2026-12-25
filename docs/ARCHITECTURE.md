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

Tick order: input, mission, convoy motion, player, interactions, turrets, weapons, enemies, boss, combat (projectiles), fx, convoyArt, environment, camera, lateUpdates, audio, ui, render.
Never crash if a model is missing (`ctx.assets.instance()` returns null): show a simple placeholder.

`ctx`: `game, events, settings, input, rng, params, time{now,real,dt,realDt,scale,frame}, scene, camera, viewScene, viewCamera, assets, physics, combat, convoy, cameraRig, interact, difficulty`, plus one key per module: `render, environment, convoyArt, player, weapons, enemies, turrets, boss, fx, audio, mission, ui`.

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

## 11. Rules for agents

- Write only in the paths you own (listed in your brief). Core files, `layout.js`, `game.js`, stubs, `package.json` and this document belong to the lead. Need a change there? Work around it if you can and write the request in `docs/handoff/<module>.md`; if you are truly blocked, message the lead (`SendMessage` to `main`).
- **Do not run git** (no add, commit, stash, checkout, push). The lead commits. Do not install packages; ask.
- Leave the shared dev server alone (`127.0.0.1:5173`, started by `shot.mjs`). Put temporary files in your scratch folder, not in the repo.
- Others are working in the same tree. Test with your module real and the rest stubbed; do not "fix" someone else's half-finished file.
- Look at your own screenshots critically and iterate. The bar is a real game's vertical slice, not a tech demo.
- Finish with `docs/handoff/<module>.md`: what exists, API additions, how to test it, known gaps, requests. Under 80 lines.
