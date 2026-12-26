# Handoff: player and weapons

## What exists
- `src/player/`: `movement.js` (run, air control, slide, dash, mantle, leap assist, tumble on the salt), `vitals.js` (health, flinch, death), `cameraFeel.js` (eye height, bob, leans, FOV kicks, death and mount blends), `pad.js` (rumble, stick slowdown), `tuning.js` (every number).
- `src/weapons/`: `arsenal.js` (rules, no visuals), `defs.js` (ballistics and timing), `rigs.js` (poses, hand grips, reload clips as keyframes), `viewmodel.js` (springs, clips, IK), `hands.js` (arms, soft gloves, 13 finger poses), `legs.js` (seen while sliding), `optics.js` (collimated reticle, round counter, shell gauge, scope), `pickups.js` + `instanced.js` (drops and lockers), `fold.js` (palette folding).
- Models: `tools/blender/weapons/*.py` -> `public/assets/models/weapons/*.glb` (kestrel 50k, anvil 31k, longbow 50k, arms 39k for one arm set, legs 20k). Rebuild one with `tools/blender/run.sh tools/blender/weapons/<name>.py`; `props.py [name...]` makes grenade, pickups, lockers.
- Tests: `tests/player.test.js`, `tests/weapons.test.js` (45 tests).

## API additions
**player:** `dashCharges, dashMax, dashRecharge` (0..1), `segments`, `regenerating`, `sprinting, tumbling, invuln, god, surface`, `viewYaw/viewPitch` (view including recoil; `yaw/pitch` are without), `addRecoil(up, side)`, `die(info)`, `lastSafe {platform, local, yaw}`, `mantlePoint(out)`, `move.inReach(platform)`.
- `damage(amount, info)`: `info.dir` or `info.origin` steers the flinch; `unavoidable` ignores the dash, `lethal` lifts the rule that a healthy player survives any single hit with 6 health.
- `mount(m)` also takes `seat(out)`, `platform`, and `canExit` as a function. Camera blends 0.3 s in and out.

**weapons:** `loadout(ids)`, `select(id)`, `reload()`, `grenades` (settable), `maxGrenades`, `arsenal` (`action {kind, t, dur, phase, phaseT, r}` is the animation clock audio uses: keep it), `view`, `rigs`, `defs`.
- `current` adds `charge, scoped, mode`; `spread` is the cone half-angle in radians, `ads` 0..1.
- `addAmmo(id, rounds)`, `addAmmo('all', magazines)`. All three weapons are owned after `reset()` unless `loadout` says otherwise.
- `pickups.spawn({kind, platform, pos, vel?, amount?})`, `pickups.lockers`. Lockers sit on every `ammo` and `health` marker, 2 uses, 40 s recharge, and add a solid collider (`kind: 'locker'`).

**Events added:** `player:dodge {info}` (hit ignored during a dash), `weapon:charge {weapon, charge, ready}`, `weapon:reload` stage `cancel`, and stage `bolt` with `cycle: true` for the pump or bolt stroke after a shot; `player:leap` carries ids plus `fromPlatform/toPlatform`; `weapon:fire` adds `viewEject` and `last`; `pickup` adds `locker: true`.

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
