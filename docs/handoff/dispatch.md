# Dispatch

Module `src/dispatch`, model `boss/dispatch.glb` (104k triangles, 8 materials: tower, cabin, crane, feeders, vents). The last boss, fought on foot with the guns and the points.

## Requests to the lead
- **dev/model.js** loads module materials from a fixed list without `auditor`, `dispatch` and `convoy/yard`: their models look plain in the viewer. Please add them.

## The fight
1. **All roads.** Wagons (single, then two roads), containers from the crane, now and then a pointsman. Relays: one routed wagon each, or 800 hit points through the vents, open 3 s after their road has carried a wagon that left the yard. The points go back about 1.2 to 2.2 s after use.
2. **Overhead line.** Wire high or low, arcs, grab, wagons, box wagons with drudges. Feeders (800): open 4 s after they have driven a span; a wagon in a buffer opens one for good and takes 35 % off it (g: r2 then l2, h: l4 then l2, j: r4 then l4). Then the crane drops its load and dies.
3. **Last departure.** Shutters off, cabin down 8.2 m. Three roads at once plus beam or arcs, then 5 s with the arms up (core 1500, a third per opening at most). A wagon in the buffer of j, or an explosion of kind `large` within 14 m of the tower, staggers it at once: 6.5 s. Couplers from round 2.
Death about 11 s: climbs, slips, bangs down on the portal; the console stays reachable (tested).

| attack | way out | damage (normal), `info.weapon` |
|---|---|---|
| wagon | off the road | 55, `wagon` (hazards) |
| container | leave the circle; the aim locks 0.4 s before release | up to 32 (load 34), `dispatch_container` |
| arcs (violet circles) | keep moving; also used wherever the crane or the beam cannot reach | 18, `dispatch_arc`, `shock` |
| wire | high (1.3 m): slide or crouch; low (0.4 m, climbs over obstacles): jump; dash through either | 24, `dispatch_wire`, `shock` |
| grab (marked lane) | slide under, step aside; a dash tears free | 16, then 8 when dropped, `dispatch_grab` |
| beam (marked patch, filling in the order of the sweep) | run out of it, crouch behind cover | 26, `dispatch_beam`, `shock` |

## API (`ctx.dispatch`), as section 15, plus
- The tower stands dark whenever train 3 is on stage. `park()`, `enter({seconds, horn})`, `start(phase)`, `wreck()`, `reset()`, `awake`, `reached`.
- `rig.at(name, out)`: `eyes, core_c, horn, center, under, stack, win_l/r, grab_tip, trolley_c, relay_1..3, feed_l2|r2|l4|r4, feedtop_*` or any joint of `rig.json`.
- `relays[i]`, `feeders[k]` `{hp, max, alive, open (seconds left), free}`, `open` (core can be hurt), `coreLeft`, `temper` 0..3, `spans` `[rear, front]` `{on, z, h}`, `boxes.list` (containers), `targets`.
- `onWagon({relay, wagon, pos})`; called twice for one wagon it counts once.
- Tuning: `sandbox(phase)`, then `attack('wagons'|'container'|'arcs'|'wire'|'grab'|'beam'|'overheat', opts)`. Hit points: `HP` in `index.js`.

## Events
`dispatch:start {}`, `dispatch:phase {phase, name}`, `dispatch:hurt {zone, amount, point}`, `dispatch:stagger {on}`, `dispatch:dying {pos}`, `dispatch:dead {}`.
`dispatch:part {name, pos}`: `relay_1..3`, `shutter_1..3` (blown off at phase 3), `feeder_l2|r2|l4|r4`, `crane`, `core_1`, `core_2`, then `cabin` (the bang as it dies).
`dispatch:vent {name, on, time, pos}`: a relay's or feeder's cover opens (`on`) or shuts: "shoot now".
`dispatch:wire {name, pos}`: a wagon has brought a feeder's wire down; that feeder stays open.
`dispatch:attack {name, stage: 'telegraph'|'start'|'end', time, pos, ...}`:

| name | what | extra |
|---|---|---|
| `wagons` | it orders wagons (they announce themselves with `wagon:*`) | `roads: ['g', ...]` |
| `container` | the crane drops a half-height container on a marked circle; `start` = let go, it lands `time` later (`end`) | |
| `wire` | a span comes down (`telegraph`) and sweeps the arena lengthwise (`start`, takes `time`) | `low: true` = jump, `false` = slide |
| `arcs` | one marked circle; `start` = the strike, at `pos` | |
| `grab` | the crane's grab swings down a marked lane | |
| `beam` | `telegraph` the lamp ring charges; `start` the beam sweeps for `time` | |
| `overheat` | the arms lift, the core is open for `time` | |
| `load` | the dead crane lets go of its load (end of phase 2) | |
| `rage` | nobody has hurt it for a while: it speeds up | |

This module spawns the effects that need exact places itself: telegraphs, `wire_arc`, `beam`, `arc_strike`, `container_drop_dust`, `relay_burst`, `feeder_burst`, `wire_fall`, `lamp_die`. It plays the loops (`dispatch_loop`, `dispatch_crane_loop`, `dispatch_wire_loop`, `dispatch_beam_loop`), the horn and lamps in `enter()`; the audio module answers the events.

## Files
`rig.json` is the skeleton, read by Blender and the game: change it there, then rebuild. `rig.js` motion, `phase1-3.js` attacks, `finale.js` death and wreck, `hazards.js` containers, wire, relay wrecks, torn plates, `arena.js` hit volumes and telegraphs, `materials.js` lamps, core, wire, `standin.js` boxes with the same joints.
Model: `tools/blender/run.sh tools/blender/boss/dispatch.py` (`--fast` skips the occlusion bake). Loose nodes `CONTAINER` and `RELAY_WRECK` are copied by `hazards.js`.

## Tests
`npx vitest run tests/dispatch.dodge.test.js tests/dispatch.fight.test.js` (48), against the real yard. A scripted gunner who stands in the right place needs on normal 72 + 160 + 66 s with the guns alone, 34 + 68 + 46 s with the points.

## Known gaps
- Never played by a person, never run on a GPU, sounds not listened to. Length with real aim and movement is not measured.
- Checked in stills in `morning` light, not under the fight's own `smoke` weather.
- The beam does not mark cover or floor; the wire passes through the masts. Tuning of couplers and pointsmen together with it is untested by hand.
