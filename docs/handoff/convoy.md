# Convoy module handoff (work in progress)

## Node names the runtime understands (`src/convoy/vehicle.js`)

Put these in any vehicle GLB (`chassis_<car>.glb`, `<car>.glb`, `outrider_*.glb`). Extras are Blender custom properties (`hp.group(..., extras={})`, `hp.empty(..., extras={})`).
Vehicle space: origin at the vehicle centre on the salt, as in `layout.json`.

| name | behaviour | extras |
|---|---|---|
| `DYN_<collider>` | follows that dynamic collider; origin at the collider centre. May contain animated children | |
| `WHEEL_*` | rolls about local X at the vehicle's ground speed (inside a `DYN_` node: at the gantry's speed) | `radius` |
| `FAN_*` | spins about local Y | `speed` rad/s (14) |
| `BEACON_*` | spins about local Y, 6.5 rad/s: reflector inside a warning beacon | `speed` |
| `SWING_*` | hanging thing, origin at the hook: swings with jolts | `length` m, `gain`, `limit` rad |
| `SHAKE_*` | vibrates (engines, pumps) | `amp` m, `hz` |
| `JOINT_*` | rigid part moved by code only | |
| `TRACK_*` | empty at the track unit; the runtime runs links round its loop | `loop` flat `[y,z,y,z,...]` in the node's space, listed in travel direction (top run towards -Z, bottom run towards +Z), `links` count, `link` node name |
| `LINK` | one track link: +Y away from the loop, -Z along travel, origin on the pin line. Not drawn itself | |
| `CABLE_*` | empty at one end of a hanging cable or hose, drawn and swayed by the runtime | `to` `[x,y,z]` other end (parent space), `r`, `sag` m, `mat` |
| `LIGHT_*` | glare sprite, and a real light when close | `color` (white, amber, orange, red, green, cyan or 0xhex), `intensity`, `size` m, `kind` (steady, beacon, blink, flicker, alarm), `facing` 1 = only visible from its -Z side, `light` 1 = casts real light |
| `EMIT_<dust/smoke/steam/spark>_*` | FX locator | `scale`, `dir` `[x,y,z]`, `every` s (spark, steam), `steady` 1 (steam) |
| `NS_*` | small detail (bolts, thin pipes, labels): no shadow, hidden beyond 60 m | |

All plain paints, metals, rubber and glow materials of a vehicle are folded into one draw per surface class at load time, so use as many colours as you like.
Pattern materials (`M_tread`, `M_walkway`), `M_glass` and `M_decal` stay separate draws.

A complete parametric crawler unit is in `tools/blender/convoy/kit.py`: `kit.track_unit('fl', at=(x, z), length=..., height=..., width=...)` makes the frame, sprockets, rollers, `TRACK_` locator and (once) `LINK`.
