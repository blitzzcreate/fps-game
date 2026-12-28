# Yard hazards (train 3): points, wagons, signals, live rail

No requests for part three. Not judged yet: how it plays by hand (pace of the wagons, fairness of the warning) with every module real; the box wagon's interior is bare.

`src/convoy/yard/`: `path.js` (roads as curves), `points.js`, `signals.js`, `wagons.js`, `live.js`, `models.js` (lenses, folding of models), `materials.js`, `index.js` (`Yard`, wired in by `src/convoy/index.js`).
Everything runs only on train 3, is off until asked for, and is put back by a reset and by `convoy:train` (so call `setActive` *after* `setTrain(3)`).

## API beyond section 15
- **Ids**: `platform` in `points`, `wagon`, and in the events `points:throw`, `wagon:warn`, `live:phase` is the section's id (a string). `wagon.P` is the Platform. `live.zones()[i].platform` is the Platform.
- `points.free(platformId, id)`: false while a wagon is within 3 m of the blades (measured from its ends). Then nobody can throw them, scripts included: `set()` returns false, so try again. A throw by the player or a robot is also refused for the 0.35 s the blades move, and when locked. A refusal plays `points_deny` for the player only.
- A burst at the plate counts once: it takes the next hit after 0.45 s without one. Grenades of the player throw them too.
- `wagons.send(id, track, {kind, speed, warn, cargo})` is also `null` while another wagon is still in its warning or in the first 9 m of the same road.
- `cargo`: metres along the road (measured from its first point), or `{at, hold = 4}`. It brakes, stops with its middle there, opens, waits `hold` seconds, rolls on. `wagon:halt {wagon, doors: [Vector3 world, x2], local: [the same in platform space], time: seconds the doors stay open}`. `local` is what `enemies.spawn({pos})` wants.
- `wagon`: section 15 plus `route`, `P`, `s` (metres along the road), `health` (tank), `halt`. `wagon.node` is an Object3D on the floor under the middle of the wagon, -Z = direction of travel.
- `wagon:crash {wagon, pos, kind, relay?, how}`: `kind` is that of the explosion (`medium`, `large`), `how` is `buffer`, `blown` (tank shot on the way) or `blocked` (ran into a wreck or a standing wagon on its road).
- `wagons.lanes()` returns a list that is reused for one tick: do not keep it. `wagons.eta(id, track)` is 0 while something is on that track.
- `live.at(platform, localFeet)`: the strip under a point, or null. `state().t` = seconds left in the phase. Feet more than 0.2 m up are clear, so jumping over works.
- A player who is hit is put beside the wagon and thrown 0.3 to 2.8 m to a place that is walkable and on no road; the search is `_aside()` in `wagons.js`.
- Damage: player 55, `weapon: 'wagon'`; crash 55 within 3.6 m; tank 115 within 7 m; live rail 22 + 30/s, robots 80/s.

## Rails
A road is its points joined into one line (`enter` + `main`, `enter` + `spur`), corners rounded by `hp.fillet_path(points, 14, 8)` over the whole line; `path.js` has the same function. Rails 1.5 m apart, tops 0.14 m up. Blades run from 1.9 m before the fork to 1.5 m after it.

## Look
- **Lever**: the arrow on the amber plate points where the road leads as seen from the +Z side, and at whichever of the two lamps is lit.
- **Signals**: a post at each portal and at each set of points, letter of the road on it. Two red lamps take turns while the road is closed. The one at the far portal lights only if the wagon really goes that way.
- **Live rail**: boards and post lamps are dark, yellow in the warning, red while it is on.
- **Wagons**: four kinds, 16-21k triangles, one skinned draw per surface class, clones kept in a pool per kind. A crash tips the wagon up on the buffer and shifts its body; the tank has a second, torn shell. Wrecks sink in their own dust after 4 s.

## Building
`tools/blender/run.sh tools/blender/yard/wagons.py [box tank hopper flat] [--fast]` and `.../fittings.py` (lever, signal, live). No break in `hp_lib` or `kit` with this bpy. `M_points`, `M_ink`, `M_chair`, `M_blade`, `M_porcelain` live in `src/convoy/yard/materials.js`; the model viewer does not load that file, so the plate looks dark there.

## Testing
`npx vitest run tests/yard.test.js` (18 tests, about a minute).

# Part four: the town's hazards (train 4)

**Requests**
- **art**: the bucket model goes under `vehicle.object3D` with nodes `JOINT_tub` (origin where it tips, about local X, top towards +Z) and `plate`; optional `load` (the heaped salt: shrunk to nothing when empty). An empty bucket is still stood on at the old height, so it needs a grating across the rim. The tippler (`tippler_d`) needs a housing that hides a bucket: it is taken off stage there. Until there is a model, a grey box tips instead. Heaps: `DYN_heap_1..3` on the section, or a grey drum; the collider rises and sinks, the look follows it.
- **fx**: I spawn `telegraph_circle` (cut buckets, bursts), `brine_steam` over near pans, `brine_splash`, `stack_vent`. Everything else is yours, from the events. `bucket:release` has `at` and `time`, so `salt_dump` can be timed.
- **enemies**: `ropeway.lanes(id)` says where not to stand (below). **mission**: `setActive` *after* `setTrain(4)`.

`src/convoy/town/`: `cable.js` (`Cable`), `ropeway.js`, `strike.js` (who is hit), `heaps.js`, `pans.js`, `panels.js`, `bursts.js`, `boilers.js` (and the whistle), `index.js` (`Town`, wired in by `src/convoy/index.js`). All off until asked for, all put back by a reset; `convoy:train` clears the ropeway, pans and bursts.

## API beyond section 16
- **Shapes**: `line.platform`, `bucket.platform` are ids; `bucket.line` is the line itself. `panels.list[i].platform` and `pans.zones()[i].platform` are Platforms.
- `ropeway.line(id, l)`. A line: `length`, `v` (speed now), `lamp` (`'white' | 'amber' | 'dark'`), `path` (Cable), `at(s, out, dir)` (world point on the cable; `dir` takes the direction), `nearest(world) -> s`.
- A bucket: `tilt` (rad), `target`, `retired`. `ropeway.riding(b)`: is the player on it. `ropeway.under(b)`: robots under it now (the UI's tick).
- `ropeway.onLand(fn, {catches}) -> off`: `fn(e)` gets the payload of `bucket:land` before it is sent; return true and there is no heap. `catches({from, to, bucket, platform})` is asked each tick while salt falls (world points); return true and it lands there (`e.caught`). For the Paymaster. Survives a reset.
- `ropeway.take(b)` (torn off, no fall), `ropeway.dump(id, worldPos, {bucket, by})` (a load by other means: same damage, heap and event; `bucket` may be null), `ropeway.heaps`, `ropeway.flatten(id, pos?, r)`.
- **Lanes**: `ropeway.lanes(id)`: `[{kind: 'load' | 'bucket', line, track, pos, a, b, r, t}]`, platform space, reused for one tick. Empty unless something is on its way down. `ropeway.runs(id)`: `[{line, a, b}]`, the cable in straight pieces, fixed.
- `hold(..., 0)` lets go. `release` is false outside the walls. `cut` returns false for a line that is down.
- `pans.at(P, local)`, `panels.get(id, name)`, `boilers.venting`, `vents.burst` returns its seconds (0: that grate is busy).
- Events added: `bucket:crash {bucket, pos, platform, hits, targets}`, `bucket:tippler {bucket, pos}`, `boilers:vent {seconds, pos}`, `whistle:pull {pos, seconds, blow}`, `whistle:blow {pos}`. Fields added: `bucket:release` and `bucket:fall` `at`, `time`; `bucket:land` `targets, by, caught` (`hits` is a number); `bucket:gone` `how` (`exit, tippler, off, crash, taken`); `ropeway:hold` `seconds`.

## How it behaves
- A line stops and starts at 8 m/s2 and takes corners in a 1.2 m curve (up to 0.2 m inside the cable).
- **Release**: the rider slips at 0.12 s, the salt leaves at 0.28 s and falls straight at 20 m/s2, the tub is over at 0.5 s and carries again at 1.2 s. The landing point is fixed at the shot and is what `below()` says: up to 0.85 m ahead of the bucket.
- Hits within 2.4 m, 1 m below to 2 m above the landing, not through walls. A drum under a load catches fire. Bulwarks reel 2 s, bailiffs 3 s.
- **Heaps** never stack: a load within 1.5 m of a heap renews it.
- **Sections**: switching one on switches the others off. A bucket the player rides keeps going until 1.5 s after they leave it. A full square is 10 buckets.
- **Cut**: the slack runs out from the support at 45 m/s, a bucket hangs 0.25 s longer, then falls. A rider is spared.
- **Vents** of the works run from the start, those of the square are off after a reset.

## Differences from the stand-in
It has no curve, ramps, tilt, delay (salt lands at 0.5 s), walls in the way, `onLand`, `take`, `dump`, `lanes`, `runs`, `under`, `riding`, `line()`, `line.at` or `lamp`. It lets several sections run at once and hides a bucket under its rider.

**Not judged**: aiming at the plates by hand, the pace with real robots that dodge, and any real model. **Test**: `npx vitest run tests/town.test.js tests/convoy4.test.js` (20 s).
