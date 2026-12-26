# Heavy vehicles: gun deck, prime mover, outriders, skiff, distant hauler

Scripts in `tools/blender/heavy/`, output in `public/assets/models/convoy/`. All seven files are final and were checked in game.

| file | triangles (of which `NS_` detail) | notes |
|---|---|---|
| `gundeck.glb` | 100k (19k) | car 02; sits on `chassis_gundeck.glb` |
| `engine.glb` | 133k (30k) | car 01; sits on `chassis_engine.glb`; includes 5k of salt pushed by the plough |
| `outrider_a.glb` | 42k (3k) | cargo flatbed, orange, "06" |
| `outrider_b.glb` | 41k (4k) | gun truck, teal and armour, "07" |
| `outrider_c.glb` | 46k (3k) | harpoon tender, yellow, "UNIT 11-C" |
| `skiff.glb` | 26k (4k) | Lark's aircraft |
| `far_hauler.glb` | 4k | 2 materials, 283 m long, origin in the middle, nose towards -Z |

The ground vehicles use about 20 library materials each (`M_galv` and `M_lagging` come from `src/convoy/materials.js`); the convoy runtime folds those. Measured in game: 10-12 draws per outrider, 24 for the gun deck and 17 for the engine, chassis included. The skiff is drawn unmerged by the cutscenes, so it is kept to 13 materials and 44 draws.

## Interfaces
- **Battery rails** (`gundeck`): centre x = -7.45 and -6.15, head 0.11 wide, **top at y 7.12**, z -27.5 .. 27.5. Rack at x = -6.8, tooth tips y 7.10, pitch 0.25 m.
- **Rail lance** (`gundeck`): plinth top at y 7.4, turntable ring radius 1.15 .. 1.32 at (-1.4, -21.5). Copper busbars run in a grated floor duct from its +X side to the capacitors.
- **Harpoon** (`outrider_c`): turntable top at y 6.9 at (0, 2.6), ring radius 0.8.
- **Skiff**: `NACELLE_1..4` tilt about local X (0 = hover, negative = forward flight), each holds `FAN_1..4` (local Y). `door`: foot position on the step of the open port door, -Z looks out. `cockpit`: pilot's eye. `cargo_hook`: under the belly.

## Nodes
| node | where | behaviour |
|---|---|---|
| `WHEEL_1..6` | outriders | local X, extras `radius` (1.6, on c 1.72) |
| `FAN_rear_l/r`, `FAN_roof_l/r`, `FAN_radar` | engine | local Y, extras `speed`; the radar bar turns slowly |
| `DRUM_1` | outrider_c | stern winch, local X. Its parent `JOINT_drum` keeps the runtime from merging it. Get it with `ctx.convoyArt.node('outrider_c', 'DRUM_1')` |
| `SWING_cradle_1/2`, `SWING_tyre_1..7` | gundeck | shell cradles in the hoists, tyre fenders on the open side |
| `SWING_whip_*`, `SWING_hook` | engine, outriders | aerials, winch hook |
| `CABLE_1..5` | gundeck | power lines from mast to mast |
| `EMIT_smoke_*` | engine stacks, outrider exhausts | |
| `EMIT_dust_*` | plough (6), outrider wheels (4 each), far_hauler | |
| `EMIT_spark_plough_l/r`, `EMIT_steam_trench_1/2` | engine, gundeck | |
| `LIGHT_*` | all | `light: 1` only where the player gets close: hut, engine door, trench, hoists, capacitors (cyan) |

## Collider fit
Measured by casting rays at every collider face: main faces are within 4 cm, narrow ends and gaps up to 6 cm behind. Deliberate exceptions, all behind the collider surface: pipe niches in the trench walls, ribbed back of the bulwarks (15 cm), open capacitor cages, raked windscreens, railings.
Nothing visible stands in walkable space without a collider. Rails (12 cm) are walked through. Overhead: hut shutters start 2.0 m above the deck, the tarpaulin rolls on the cab backs 1.97 m.

## Building
```bash
tools/blender/run.sh tools/blender/heavy/engine.py [draft]          # also gundeck.py, skiff.py, far_hauler.py
tools/blender/run.sh tools/blender/heavy/outriders.py [a] [b] [c] [draft]
```
5 to 15 s each when the machine is quiet; `draft` lowers the baked shading quality. `hv.py` is the builder (a `Kit` collects parts per material; bolts, rivets and small labels go to an `NS_` node by themselves), `parts.py` the catalogue: steelwork, pipes, railings, ladders, louvres, doors, lamps, fans, wheels.
Plates have an inner loop (`ring`) so that baked shading stays near their edges. Keep vertices of large faces out from under trim, or the whole face goes dark. Backing sheets sit 16-20 cm behind plating; closer ones z-fight beyond 100 m.

## Known gaps
- The far side of the engine and the inside of its cab are not modelled beyond what is visible; glass is opaque.
- The bow wave at the plough is static geometry. It needs the FX dust on the `EMIT_dust_plough_*` locators to look alive.
- `far_hauler` has no lamps.

## Requests
- **Turrets:** when the harpoon's own drum turns, turn `DRUM_1` as well; its cable leads to the turntable.
