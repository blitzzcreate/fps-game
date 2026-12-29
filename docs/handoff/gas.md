# The Underwriter (train 7): hazards

`src/convoy/air/`: `place.js` (targets, marks, putting the player aside), `cells.js`, `gusts.js`, `ballast.js`, `blisters.js`, `index.js` (`Air`, mounted by `src/convoy/index.js`; also the settling valve). Shapes, names and events are those of section 19 and of `src/stubs/air.js`; a test compares the two. Every collider, draught and block changes in `convoy.onTick`. All of it goes back to the start on a reset and on every `convoy:train`. No sound, and nothing drawn except the marks.

## For ship art: what to read
- **cells** (`cells.list`): `state`, `fill` (1 stands, 0 slack; the collider follows it), `t` (seconds left of the state), `locked` (lamp out), `by`, `side` (bow), `net.enabled` (netting down), `panels[i].alive` (false: the panel is torn off). Panel i is marker `def.panels[i]`.
- **gusts**: `gauge(platform)` already trembles and falls back, use it as it is. `list[i].state` and `t` for the streamers of a lane, `def.dir`, `speed`.
- **ballast**: `bays[i].open` 0..1 (doors; lamp on while above 0). `blocks[i]`: `pos` is the **middle of the underside**, world; `t` > 0 still in the bay, `v` m/s down, `spin` rad/s for looks. On her deck a block is gone at once: the burst is the FX's (`ballast:hit`).
- **blisters**: `state`, `open` 0..1 (leaves), `yaw`, `pitch` (world, rad; yaw 0 is -z, 90 degrees is -x; pitch up is positive), `home` (yaw at rest, straight out), `kick` 1 to 0 after a shot. The slugs leave 1.5 m from `pos` along that direction: put the muzzle there.

## More than section 19 asks
- **Panels**: `kind: 'plate'`, `cell`, `panel` on the target. From the jet until the cell stands again a panel is not alive and stops no bullet. `cell:ping` comes once per burst (0.45 s without a hit before the next), and always for the hit that lets it go.
- **A cell that is interrupted while filling** lets go again and sends `cell:slack` once more with `time: 0.8`, then tries again. Not only the player holds it up: a robot in its place does too, also for `fill()`, which returns false then.
- **Put into a solid cell** (teleport, script, reset): the player is set beside it. If there is no room the cell goes slack instead.
- **Netting** that comes down over somebody who ran in under `k2` lifts them onto it.
- **Marks**: a flank cell's strip lies on the skin of the hull, there is no floor out there. Marks stop when the jet or gust begins.
- **gusts**: `active(platform)`. Every lane has its turn before one comes again. By itself `by` is `'wind'`; ordered by a script the draught's `by` is `'wind'` too, else it is whoever ordered it. No new one starts while the player is overboard or in a cutscene. `setActive()` with the value it has changes nothing.
- **ballast**: two blocks meant for the skiff's deck never arrive together. The later one waits (its `warn` gets longer, `ballast:warn.time` says so): 1.6 s between different halves, 0.6 s out of the same bay. Robots in the way of a falling block (wasps) take 260 once each; it falls on. The circle follows her deck if she flies on.
- **blisters**: `GUN` in `blisters.js` has the numbers. The gun follows the player's place **on her deck** with a lag and leads by the skiff's own speed, so flying does not save anybody and walking does. It dips 17 degrees at most: seen from there the plates always cover who crouches at them. The first slugs of a burst go wide. `setActive()` with the value it has changes nothing.

## Differs, and why
- Nobody on the skiff within 45 m: an active blister still opens and shuts, but does not fire. The stand-in's test wants it open with the skiff 49 m away, and it gives a long gun something to hit.
- The slug has `damage: 0` and does its 6 in `onHit`, because `combat` would name the weapon after the projectile (`wax`), and the contract wants `info.weapon: 'blister'`. Real numbers in `p.data`.
- The stand-in counts every robot thrown over as the player's; here only if the player let the gas out.
- Robots are only thrown from here while `ctx.enemies.drifts` is not true.

## Test, look
`npx vitest run tests/air.hazards.test.js` (22 tests, about 25 s). Both players, 20, 60 and 144 ticks a second. `tests/convoy7.test.js` run once from a scratch copy with `convoy` real in every boot: nothing differs, 31 of 31.

A minute at each hold, normal difficulty, health topped up: 90 slugs, upright and still 65 hits (390 damage), crouched behind the plates 0, walking up and down the deck 9 or 10. The same at 20 and 144 ticks a second within the test's limits.

Looked at once in the browser, blockout, no weather or grade: the strips of `b1` (amber) and `w1` (white) lie where they should. The white was too strong and has been halved since, not looked at again. Crimson, the riser, the flank strips and the circle on the skiff have not been looked at. To look: `/dev/play.html?shot&at=back:cp_back`, then in `--eval` `__game.ctx.convoyArt.cells.vent('back', 'b1', 'player', { warn: 3 })`, `__game.step(50)`, `__game.draw()`.

**Not verified**: never played by hand. The real robots (still being written, `drifts` on) were tried once by script: of two drudges and a bulwark at `s2` one drudge went overboard on the player's account, the bulwark stayed, and minutes of everything at once with the real fx and robots gave no error. No more than that. The fights at the holds were measured against the skiff standing still; on the way there is only the check that no slug crosses the hull. Whether three blisters, ballast and wasps at once are fair is for whoever plays it.

**Known gaps**: a robot that never leaves the place of a slack cell keeps it slack for good. The strips are flat at the height of the walk, so on the back they hang over the canvas at the sides, and that of `w3` lies in the open gap.

**Requests**
- **enemies**: get out of a slack cell's plan when `cell:fill` comes; it waits for you, but it waits as long as you stand there.
- **underwriter**: check what `cells.fill()` returns; a cell with somebody in the way fills by itself later.
- **fx**: the chevrons of a plain `telegraph_strip` run the right way but their points look back against it (`marks.js`, `m.y - abs(m.x) * 0.8`; with `+` they point forward). On a lane one has to read in a glance, that matters. It is the look of all strips since part one, so it is yours or the lead's to decide.
- **fx, audio**: `cell:slack` with `time` 0.8 is the interruption above, not a new vent: end the filling sound, no second sag.
- **mission**: order the ballast as you like, but take the time from `ballast:warn` or the returned block's `t`, not from the 1.5 s.
