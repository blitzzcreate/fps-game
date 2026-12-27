# Yard hazards (train 3): points, wagons, signals, live rail

No requests. Not judged yet: how it plays by hand (pace of the wagons, fairness of the warning) with every module real; the box wagon's interior is bare.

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
