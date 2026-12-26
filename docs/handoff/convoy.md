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
