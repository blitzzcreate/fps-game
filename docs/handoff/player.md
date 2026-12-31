# Handoff: player and weapons

## What exists
- `src/player/`: `movement.js` (run, air control, slide, dash, mantle, leap assist, tumble on the salt), `vitals.js` (health, flinch, death), `cameraFeel.js` (eye height, bob, leans, FOV kicks, death and mount blends), `pad.js` (rumble, stick slowdown), `tuning.js` (every number).
- `src/weapons/`: `arsenal.js` (rules, no visuals), `defs.js` (ballistics and timing), `rigs.js` (poses, hand grips, reload clips as keyframes), `viewmodel.js` (springs, clips, IK), `hands.js` (arms, soft gloves, 13 finger poses), `legs.js` (seen while sliding), `optics.js` (collimated reticle, round counter, shell gauge, scope), `pickups.js` + `instanced.js` (boxes on the deck and drops), `fold.js` (palette folding).
- Models: `tools/blender/weapons/*.py` -> `public/assets/models/weapons/*.glb` (kestrel 50k, anvil 31k, longbow 50k, arms 39k for one arm set, legs 20k). Rebuild one with `tools/blender/run.sh tools/blender/weapons/<name>.py`; `props.py [name...]` makes the grenade, the ammunition box, the med kit and the grenade pack.
- Tests: `tests/player.test.js`, `tests/weapons.test.js`.

## API additions
**player:** `dashCharges, dashMax, dashRecharge` (0..1), `segments`, `regenerating`, `sprinting, tumbling, invuln, god, surface`, `viewYaw/viewPitch` (view including recoil; `yaw/pitch` are without), `addRecoil(up, side)`, `die(info)`, `lastSafe {platform, local, yaw}`, `mantlePoint(out)`, `move.inReach(platform)`.
- `damage(amount, info)`: `info.dir` or `info.origin` steers the flinch; `unavoidable` ignores the dash, `lethal` lifts the rule that a healthy player survives any single hit with 6 health.
- `mount(m)` also takes `seat(out)`, `platform`, and `canExit` as a function. Camera blends 0.3 s in and out.
- `tether({from(out) world point, speed, seconds, onBreak(reason), by}) -> {release(reason = 'release')}`, `tethered` (`tether.js`): dragged along the ground, half the walking speed left, no slide or sprint, jumping works. Ends with a dash (`'dash'`), after `seconds` (`'time'`), on teleport, mount or death (`'gone'`), or when another tether starts (`'replaced'`); `release()` does not call `onBreak`. Event `player:tether {on, by, reason}` (reason only when it ends).
- `damage()` with `info.type: 'shock'` behaves like `'fire'`: no kick, told in portions 0.35 s apart; a single jolt above 8 is told at once. `player.fireTaken` applies to fire only.

**weapons:** `loadout(ids)`, `select(id)`, `reload()`, `grenades` (settable), `maxGrenades`, `arsenal` (`action {kind, t, dur, phase, phaseT, r}` is the animation clock audio uses: keep it), `view`, `rigs`, `defs`.
- `current` adds `charge, scoped, mode`; `spread` is the cone half-angle in radians, `ads` 0..1.
- `addAmmo(id, rounds)`, `addAmmo('all', magazines)`. All three weapons are owned after `reset()` unless `loadout` says otherwise.
- `pickups.spawn({kind, platform, pos, vel?, amount?, look?})`, `pickups.placed`: see Pickups below.

**Events added:** `player:dodge {info}` (hit ignored during a dash), `weapon:charge {weapon, charge, ready}`, `weapon:reload` stage `cancel`, and stage `bolt` with `cycle: true` for the pump or bolt stroke after a shot; `player:leap` carries ids plus `fromPlatform/toPlatform`; `weapon:fire` adds `viewEject` and `last`; `pickup` adds `placed: true` for a box that stood on the deck.

## Pickups
- **On the deck** (`pickups.placed`): two open ammunition boxes or two med kits at every `ammo` and `health` marker of both trains, taken by walking over them (1.25 m), no button. A box fills every gun and the grenades, a kit heals 100. Only taken when worth it: 10 health missing, or room for a magazine or a grenade; after one is used the one beside it waits until the player has stepped away or 4 s have passed. Numbers are in `PLACED`.
- Markers stay at the wall; `spotsFor()` steps in from them (usually 1 m) to the first place with solid, clear deck, off slag and out from under hammers. It warns if there is none. Not solid, so they block neither feet nor bullets.
- `reset()` (new run and respawn) puts them all back. A used one returns by itself on every car: ammunition after 30 s, a med kit after 45 s (`PLACED.restock`), one per marker at a time, in view or not. The lamp's glow on the empty spot brightens as it gets close. `taken` with `cool: 0` means gone for good (Night Shift does that on the neighbouring cars).
- **Drops** (`pickups.list`) are the same models at 0.6 scale. `spawn()` returns the pickup (`pos` platform-local, `rest`, `dead`, `pull`). `amount` multiplies an ordinary drop (25 health; `DROP` rounds). `look: 'charge'` shows no model: the caller draws it. Menders are left out of the normal loot; `src/enemies` spawns theirs.

## Controls worth knowing
Tap or hold fire on the longbow: a tap charges and fires by itself, holding keeps the charge up to 4 s. Hold R with a full magazine to inspect. A cancelled reload (switch, melee, grenade) resumes where it stopped. A dash on the ground stops at a deck edge; in the air it goes where you point it.

## How to test
```bash
npx vitest run tests/player.test.js tests/weapons.test.js
node tools/shot.mjs page "/dev/play.html?shot&real=render,environment,player,weapons&at=gundeck:0.3,7,28&q=low" out.png --eval "const c=__game.ctx; c.input.bot={down:{ads:true}}; __game.step(60); __game.draw()"
```
`ctx.weapons.arsenal.action = {kind:'inspect', t:0, dur:3.6}` plays a clip; `ctx.weapons.rigs.kestrel.hip.p` can be edited live; move `ctx.viewCamera` to look at the hands from outside.

## Known gaps
- Never played on a real GPU or by a person: feel numbers come from simulation and stills. Try first: mouse feel, recoil climb (`defs.js` `recoil.up`), sprint-out time, slide friction, how eager the automatic mantle is (`TUNE.mantle.push*`), leap assist (`TUNE.leap`).
- Kestrel and longbow are about 10k triangles over the 40k budget. The visible view model is about 16 draws.
- Magazines, shells and the grenade vanish off screen; an empty kestrel magazine falls in the view layer only and does not land on the deck.
- The view layer has no self-shadowing (only baked occlusion). A small shadow map for `viewSun` would help the hands a lot.
- Gamepad rumble and slowdown are untested on hardware.

## Requests
- `dev/model.js`: the shared server caches its `import.meta.glob`, so new `src/*/materials.js` files are missed until that file is touched (unknown materials show up grey). Importing `/dev/model.js?v=<anything>` from `--eval` works around it.

## Part twelve: the player on plating
`src/core/plating.js` (shared with the stand-in) says what is down and turns the view; `movement.js` `_plated`, `_tread`, `replant` do the moves in that frame; `cameraFeel.js` `boots`, `height` and `pad.js` what it feels like. Tests: `tests/plating.test.js` (real player and guns, 20, 60 and 144 a second), `tests/convoy12.test.js` (also the stand-in).

**The rules**
- Onto a wall: a straight look at it (`SQUARE`) takes hold at once, a slanting one after `PRESS` 0.12 s, brushing past (under `AT`, 24 degrees) never. They go on at the speed they came with; a slide and a dash run on round the corner. The view then looks 14 degrees down along the wall (`GLANCE`), or a short wall would be nothing but sky.
- Over an edge: up over the top onto a deck, or walked over an edge with a live plate under it and on down that plate. Running (over `RUN` 6.6 m/s), a dash in the air or a jump goes off it instead. A dash that began on the plate stops at its edge.
- Coming off (the coil, a jump too far, a side edge, a knock) keeps the eyes on what they were on and only rolls the head level, towards the side they are moving. Steeper than `STEEP` (63 degrees) it is eased back to that. A half turn takes 1.7 x `MAGNET.turn`. That is also the answer to the known gap in `lodestar.md`: off a deckhead the picture has to go over by 180 degrees, but it goes once, one way, and the crosshair stays where it was.
- The body is put where it fits: `fall()` asks for the floor and the deckhead round the middle of the body, then pushes it out of whatever stands beside it, crouched if there is no other way.
- No climbing onto things that stand on a plate (nothing does), and none needed.

**API additions**
- `player.letgo` 0..1: how near the plate underfoot is to letting go by itself (the last `MAGNET.blink` seconds, from `convoyArt.coils`; or one second, or `time`, after `lift:plating {stage: 'warn', plating}`). The view and the pad tremble with it. 0 for a coil that is cut: that comes without a warning.
- `player.knockback(v, {off})`: on plating a shove of more than 2.5 m/s away from the steel, or any with `off: true`, takes the boots off it for 0.6 s. `player:plate` then says `by: 'knock'`. `player.plateOff(by, seconds)` is the same without the shove.
- `player.plateHolds(pos)`, `player.plateSwing(v)` (an offset of the head, the view coming round included).
- `player:plate {on: true}` is the take-hold and `{on: false}` the release, for sound and effects (`step_plating`, `plating_step`); `by: 'off' | 'knock' | 'jump'` is a fall, `'floor' | 'edge' | 'step'` is not. From one plate to the next it says off, then on. Steps, landings and slides on it have surface `'plating'`. There is no event of its own beside it.
- `addPlating(ctx, p, {eye, changed})`: `eye()` gives metres from feet to eye, `changed` also gets `falls` and `rebase(v)`.

**Look**: `node tools/shot.mjs page "/dev/play.html?shot&real=render,environment,player,weapons,convoy&q=low&at=wreckhold:17,0.62,18&yaw=-90" out.png --timeout 900 --eval "..."`: switch on `w_c2` with `convoyArt.coils.fire(.., 'script', {warn: 0.01, seconds: 60})`, walk with `input.bot` until `player.plate.plating` is `w_over`.

**Gaps**: never played by hand; how eager the boots are (`PRESS`, `AT`, `RUN`) and how long the half turn takes (`LONG`) are the first numbers to try. There is no key to let go of a plate: one walks off it, or waits the six seconds. `ui` still has to ask `player.forward` (or `into()`) for the damage arcs and the compass: `viewYaw` is of the player's own frame.
