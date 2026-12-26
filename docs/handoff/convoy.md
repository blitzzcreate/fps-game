# Convoy module handoff

`src/convoy/` puts every vehicle model into the game and drives what moves on it. Models of the hauler cars are built by `tools/blender/convoy/`
(`chassis.py [car...]`, `tail.py`, `refinery.py`, `crane.py`, `drum.py`, shared builders in `kit.py`, scans in `props.mjs` + `props.json`).
Topsides of gundeck and engine and the outriders come from the heavy vehicles scripts and load through the same runtime.

## API (`ctx.convoyArt`)
- `door(platform, collider, open, seconds)`, `shutter(...)` (shutting leaves 1.05 m), `isOpen(platform, collider)`. A dropping door stops above a player's head and nudges them out.
- `gantry.setActive(on)`, `.z`, `.speed`, `.state` (`parked, warn, run, rest`). Load underside is 1.38 m above the deck: crouched passes, standing is hit (14-42 damage, knockback, `convoy:bump`). Robots are hit too. Switching off lets the run finish.
- `vents.setActive(platform, on)` (on after a reset), `vents.list`. Cycle: 2.6 s idle, 1.0 s hiss and red lamps, 1.7 s jet (5 damage per 0.25 s, robots 9).
- `barrels` (list with `state: 'ok'|'burn'|'gone'`), `explodeBarrel(b)`. Neutral targets, 40 health, burn 1.25 s, then `combat.explode({kind:'barrel'})`. They have colliders of kind `barrel`.
- `couplingBlast()` blows the refinery's front coupler. Any `convoy:sever` that separates two neighbours does the same by itself.
- `node(platform, name)` finds a named node of the models.

## Node names the runtime understands (`src/convoy/vehicle.js`)
Extras are Blender custom properties. Vehicle space: origin at the vehicle centre on the salt, as in `layout.json`.

| name | behaviour | extras |
|---|---|---|
| `DYN_<collider>` | follows that dynamic collider; origin at the collider centre. May hold animated children | |
| `WHEEL_*` | rolls about local X at ground speed (inside a `DYN_` node: at the gantry's speed) | `radius` |
| `FAN_*`, `BEACON_*` | spin about local Y | `speed` rad/s |
| `SWING_*` | hangs from its origin and swings with jolts | `length`, `gain`, `limit` |
| `SHAKE_*` | vibrates | `amp`, `hz` |
| `JOINT_*` | moved by code only | |
| `TRACK_*` + `LINK` | crawler belt: `loop` flat `[y,z,...]` in travel direction (top run towards -Z), `links` count. `LINK` is one shoe: +Y away from the loop, -Z along travel | |
| `CABLE_*` | hanging cable drawn and swayed by the runtime | `to` `[x,y,z]`, `r`, `sag`, `mat` |
| `CLOTH_*` | cloth held along `top`, flapping below it | `top`, `len`, `amp` |
| `LIGHT_*` | lamp glare (one draw for all; no real lights) | `color`, `intensity`, `size`, `kind` (steady, beacon, blink, flicker, alarm), `facing` 1 |
| `EMIT_<dust/smoke/steam/spark>_*` | effect locator | `scale`, `dir`, `every` s, `steady` |
| `HOSE_f<n>`, `HOSE_r<n>`, `HITCH_r`, `DRAWBAR` | hoses and drawbar between cars; same n pairs up across the gap | `r`, `sag`, `mat` |
| `NS_*` | small detail: no shadow, hidden beyond 38 m | |

## How it stays cheap
- `palette.js` folds all plain paints, metals, rubber and glow of a vehicle into one draw per surface class (paint index in `masks.w`). Any number of colours is fine. Patterns, glass, decals and props stay separate.
- `lod.js` makes two coarser index buffers per mesh (used from 14 m and 85 m; under-deck parts also while you stand on the deck) and one position-only shadow caster per vehicle. The work runs in a web worker after loading (`lod.worker.js`); until it is done the full meshes are drawn. Captures (`?shot`) wait for it.
- A car at full detail is 200-260k triangles, above the 150k of the contract, but only the one you are on is ever full. Measured with every module on high quality: 1.2-1.7M triangles and 240-370 draw calls per frame, shadows included; the convoy is 500-790k and 80-190 of those.
- Track links and wheels show at most a third of a pitch per frame, otherwise they seem to run backwards at 26 m/s.
- Clutter: 16 Poly Haven scans in one 2048 atlas (`M_props`, 45 MB with mips), placed in `clutter.js`. Rows marked `solid`, pump motors and gantry buffers get colliders of kind `clutter`.
- `ridges.js`: every 14-30 s a salt ridge passes under the convoy and jolts the cars one after the other. Lamps, cables, cloth and the crane load react to any `convoy.jolt()`.

## Testing
`npx vitest run tests/convoy.test.js`. Pictures: `node tools/shot.mjs page "/dev/play.html?shot&real=render,environment,convoy,fx&q=low&at=refinery:cp_refinery" out.png`.
Rebuild one model: `tools/blender/run.sh tools/blender/convoy/tail.py`.

## Notes for others
- Baked shade is stored per vertex. A plate whose corners sit under ribs or trim bakes black although its middle is open. `kit.refine(objects, distance)` finds such faces and adds loops next to the covered edges; every `Set.export()` runs it. Scripts that call `hp.finish()` themselves can call it just before. `KIT_OUT=<folder>` redirects exports while trying things out.
- `tools/optimize-glb.mjs` merges materials whose properties are identical, and `hp_lib.mat()` gives every unknown name the same preview colour. Own materials need distinct preview colours (see `MY` in `kit.py`), or two of them become one.

# Part two: the Vesper
Four cars: `slagcar` (V4), `foundry` (V3), `casthouse` (V2), `vesper` (V1), each with its chassis. Same runtime and node names as above.

## API (`ctx.convoyArt`), all of it idle unless `convoy.train === 2` and the car is enabled; a reset switches everything on again
- `slag.zones(id?)` -> `[{name, platform, collider, center, half}]` in platform space, `slag.at(platform, localFeet)`. 18/s for the player, 60/s for robots, only with the feet lower than 14 cm above the deck.
- `ladles.setActive(id, on)`, `ladles.pour(id, marker)` (false if there is no such marker), `ladles.markers(id)`. Left alone a ladle pours every few seconds near the player, but only on the car the player is on. `pour_f4` is out of the rail's reach: a fixed spout on `kiln_f1` serves it (only when the player is within 7 m, or on order). The Auditor's `pour_c*` markers belong to the boss. The fire left behind does 10/s for 4 s.
- `presses.setActive(id, on)` (finishes its stroke, then stays up), `presses.state(id, name)`. While the hammer is low (`down` and the start of `rise`) its collider is solid. Phases: `CYCLE` in `presses.js`.
- `brake.pull()` -> seconds until the lever is home (1.65), 0 if already pulled; `brake.pulled`.
- Payloads carry the `Platform` object: `ladle:pour {platform, marker, pos, stage, time}`, `press:slam {platform, name, pos}`. Player damage: `weapon` `slag` / `pour` with `type: 'fire'`, `press` with `type: 'melee'`.
- Sounds started here: `ladle_move_loop`, `slag_loop`, `slag_sizzle`, `brake_lever`. The rest audio plays from the events and from `presses.state()`.

## Two trains
Emitters start and stop with the visibility of their car, couplings only join cars of one train, drums of a hidden car are not `alive`, hidden cars skip LOD work, `convoy:train` resets hazards and the gantry.

## Light at night
There are no real lights on the cars. `vkit.VSet.lamp()` / `light(..., watt=)` place lamps that exist only during the bake: Cycles renders their light, plus that of slag and furnaces, into `masks.b` (which holds grime on the Meridian). Materials with `lit: 1`, `M_v_tread`, `M_decal_v` and `M_props_v` show it (`lamplight.js`). `lampGlobals.uLampGain` scales all of it, `uSlagHeat` the slag. Robots and the weapon are not lit by it.
The hook replaces three strings in the wear shader of `render/materials.js` (`vec4 M = vMasks;`, `// Salt dust settles`, three's `totalDiffuse` line) and warns in the console if one is gone.

## Building
```bash
tools/blender/run.sh tools/blender/convoy/slagcar.py [--fast]     # also foundry.py, casthouse.py; --fast: noisy light bake
tools/blender/run.sh tools/blender/heavy/vesper.py [--fast]
tools/blender/run.sh tools/blender/convoy/chassis.py slagcar foundry casthouse vesper [--fast]   # separate run from the Meridian's
```
`vkit.py` turns every builder of `kit.py`, `hv.py` and `parts.py` into the second train by swapping material and decal names (`ALIAS`, `_r`), so do not import it when building the Meridian. New builders: `trough, ingots, mould_box, furnace, pour_mark, monorail, ladle`.
Decals: `build_decals.py` now only adds names that are missing and keeps the rest in place (`HP_REDRAW=a,b` redraws in place). New: `vesper, auditor, brake, v_01..v_04, hazard_burnt, lbl_molten, lbl_hammer, heat_1/2, spatter_1/2`. **The atlas is full.**

## Nodes
`JOINT_ladle<n>` (z), `_x` (across), `_tip` (rotation.x, + tips towards +Z), `ladle<n>_lip`; `spout_<marker>`; `DYN_press_1/2`; `JOINT_brake` (rotation.x, + leans to the balcony); `LIGHT_press_*`, `LIGHT_ladle*_warn`, `LIGHT_brake`.

## Testing
`npx vitest run tests/convoy.test.js tests/convoy2.test.js`

## Known gaps
- Triangles, topside + chassis: slagcar 147k + 105k, foundry 160k + 111k, casthouse 127k + 117k, vesper 127k + 107k. Above the 150k contract at full detail, like the Meridian's cars; only the car you are on is ever full.
- Baked light is per vertex and one hue (warm). Lamps cannot be switched off individually, and a pool of light may look faceted on the largest plates.
- Lamp lenses do not light up themselves, the glare does. Press lamps are on from `warn` to the end of `down`.
- Fixed on the way: lamps had lost their short names (the glTF loader puts the raw name in the extras), so the refinery's vent lamps never followed the vents. They do now.
