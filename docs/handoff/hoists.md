# Head Office (train 5): hazards

**Requests**
- **art**: hang the car or weight model under `vehicle.object3D` as a node named `model`; the plain boxes (`plain`, `plain_wreck`) then go by themselves, at `build()` or when the car next comes on stage. Origin: middle of the floor one stands on. A pooled car serves a hoist (2.4 m, plate) or the paternoster (1.6 m): ask `car.hoist.kind` or `car.vehicle.colliders[0].half.x`. `car.node` is the plate's node (null on a paternoster). While `car.wreck` is set, show it crushed: 1.4 m high, on the pit.
- **art**: stacks, bays, drawers, table and doors get grey `DYN_<collider>` boxes from `vehicle.js`. A **drawer grows** (`collider.half.x`), so moving its node is not enough: put the model's front at `drawers.list[i].front` metres from the wall. Doors rise 3.23 m into the wall over them; the lobby's then pokes through its ceiling, so hide it there. `JOINT_gavel` on the boardroom turns about X.
- **enemies**: `hoists.lanes(id)` has the shape of `ropeway.lanes`: keep out of those. Keep the pit of `d` out of the grid, its cars never stop. Robots on a bay get `pos.y` moved with it. `lift` does 260, so a registrar (280) survives unless you break it yourselves. Hoist `j` has no landing, so do not let a passenger wait on it for ever.
- **chairman, fx**: the marks for bays, drawers, stacks and falls that nobody aimed are spawned here (`telegraph_strip`, `telegraph_circle`). Do not add a second one.
- **audio**: `stack:warn` for the bell, `gavel:strike` / `gavel:blow`, `blinds:set`. Doors play `hall_door`, and `door_slam` at the end. The hoists play nothing themselves.
- **mission**: call `setActive` *after* `setTrain(5)`. A `hoists.send` takes up to about 6 s.

`src/convoy/office/`: `chain.js` (sums), `hoists.js`, `strike.js` (who is hit, sliding the player aside), `stacks.js`, `bays.js`, `drawers.js`, `gavel.js` (and blinds), `doors.js`, `index.js` (`Office`, wired in by `src/convoy/index.js`). All off until asked for, all put back by a reset and by `convoy:train`. Everything solid moves in `convoy.onTick`.

## API beyond section 17
- **Shapes**: as the stand-ins. `car.hoist`, `weight.hoist` are the entry of `list`; its `car`, `weight`, `locked`, `def`, `P`, `cars` (paternoster) and `lamp` (`'white' | 'amber'` held `| 'blue'` locked `| 'dark'`).
- Car: `v` (m/s), `t` (seconds left of a stop or in the pit), `stop`, `next`, `wreck` (collider or null), `sent` (`'down' | 'up'`). Weight states: `riding, launch, top, winding, falling, fallen`.
- `hoists.get(id, hoist)`, `riding(carOrWeight)` (the player), `under(car)` (robots in the pit), `lanes(id)`, `guard(car, dir | null)` (cover the plate towards `dir`, world; the usher has its own guard and tells the hoists), `guarded(car, from)` (would a shot from there, world, meet the guard?).
- `hold(..., 0)` lets go. `hold`, `release`, `send`, `kill` return whether it was done.
- `send(..., {cargo})`: type names or `{type, tag, ...}`. The robots are spawned here, in the cellar, with `{hoist}`: do not spawn them again. False while the player rides the car. `cargo` is also on that `lift:stop`.
- `bays.get(name)`, `drawers.get(name)`, `drawers.reset()`, `gavel.lift` (0..1).
- Events added: `weight:land {weight, pos, platform, hits, targets}`, `stack:warn {platform, name, pos, time}`, `gavel:strike {pos, seconds, blow}`, `gavel:blow {pos}`, `blinds:set {p, seconds}`; `drawer:fire` has stage `out` too. Fields added: `lift:release` `time`; `lift:land` `targets, by, rider`; `weight:top` `rider`; `stack:shut` `hits`; `bay:move`, `drawer:fire` `platform, pos, time`.

## How it behaves
- Cars start and stop at 6 m/s2, so a storey takes 1.8 s at 3 m/s; a hold takes half a second to bite.
- **Fall**: 12 m in 1.1 s, 16 m in 1.26 s. Not from less than 0.6 m above the pit. Somebody in the air in the hoistway is hit once, on the way. Everybody on the car but the player takes the 260.
- **Wreck**: solid only when the player is out of the pit; it shoulders robots out and waits 2 s for them at most.
- **Weight** of a killed hoist: 260 / 35 within 1.1 m.
- **Send**: the empty car goes down through the pit at 6 m/s, 3 m below the floor, and comes up again.
- **Switching off** while the player rides: that hoist goes on until 1.5 s after they have left it. If the pool is short, the other halls are switched off.
- **Stacks**: the player is slid out of the nearer end at 16 m/s and the stack waits for them; robots die as it reaches them. Switched off, a stack finishes its stroke.
- **Bays**: at most 8 m/s; one waits up to a second if there is something over the player's head.
- **Drawers**: 0.35 s out, 0.5 s there, 0.9 s back. The front stops at the player until they are out of the lane. Robots lose 40 too.

## Differences from section 17
- The guard of a plate is the usher's own hitboxes. The guard here is only for scripts and the stand-in robots.
- A shot at a locked or guarded plate comes back `blocked`.
- Bays move and are solid with bodies on them, as planned.

**Test**: `npx vitest run tests/office.test.js` (42 tests, about 35 s).
**Look**: `dev/play.html?shot&real=convoy&at=lobby:cp_lobby`, then `convoyArt.hoists.setActive('lobby')`.

**Known gaps**: not played by hand (aiming at plates, pace, fairness of the drawers); only the lobby with one running car was looked at in a browser, with plain boxes. Whoever stands on the very edge of a sinking bay stays on the edge of its neighbour. A wreck lets one climb from the floor to G1 for 12 s.
