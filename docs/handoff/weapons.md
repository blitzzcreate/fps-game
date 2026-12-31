# Handoff: weapons (seven guns, loadouts, the armourer's finish, gun feel)

Read `player.md` first for the arsenal, view model and pickups. New files: `src/weapons/specials.js` (rivets, slag, burning robots and floor, arcs), `tools/blender/weapons/{riveter,ladle,notice,splicer}.py`. All numbers are in `defs.js`, all poses and clips in `rigs.js`.

## The store guns
| id | numbers | job, weakness |
|---|---|---|
| `riveter` RIVETER 6T | 140/min, 12 + 72, 34 a rivet at 110 m/s; blast 75 within 2.6 m each (0.3 on yourself); 6 planted, held 25 s | heavies and groups you have time to set up. Reload (or R with a full magazine) sets them off 0.14 s later, 0.055 s apart. A seventh rivet makes the oldest fall out unexploded |
| `ladle` LADLE 1400 | 10 units/s, 50 + 200, 11 a gob, about 12 m with a drop; burning 20/s for 3.5 s; floor 4.5 s, 26/s to robots, 12/s to you | denies ground. Walks at 0.92, 0.8 while pouring. Nothing past 12 m |
| `notice` FINAL NOTICE | 6 + 54, 85, head and core x1.6 on top of the robot's own multiplier; aimed 112/min with no spread, one pull a shot; fanned 370/min at x0.72, cone growing to 5 degrees | picks off heads and cores. Six rounds, 2.45 s reload |
| `splicer` SPLICER 40A | 10 units/s, 40 + 160, 10 a unit growing to x2.2 in 2 s on one robot; 12 m; 3 jumps of 5.5 m at 35% | tight crowds up close. Shields stop it, four seconds a cell |

The second figure is the reserve limit, which `setLoadout` fills. The three service guns have their old numbers.

## Surface
- `defs[id]` = `{id, name, family: 'service'|'store', text, ...}`. `carried` (ids in key order), `list` in the same order, `current.planted`.
- `setLoadout(ids)`: exactly these, at most three, full. `give(id, {equip})`: true if it was added; false when three are carried, it is carried already, or the id is unknown. `loadout(ids)` is the campaign's: service guns only, each on its own key.
- `setSkin(id, name|null)`, `skin(id)`: any name puts the one finish on. It survives `reset()`. Paint is swapped in the palette bytes (`fold.js repaint`, table `rig.skin`); extra parts are the nodes `skin_on` and `skin_tank`.

## Keys read through `ctx.perks.mod(key, base)`
- Every gun: `weapon.<gun>.damage, .magSize, .rate` (def.rpm), `.recoil` (1; also scales what goes to `player.addRecoil`), `.reserve, .adsTime` (seconds), `.draw` (1), `.range` (1). Global as before: `weapon.damage, .reload, .spread, .reserve`.
- `anvil.shells` (1), `anvil.pellets`, `longbow.charge`, `longbow.pierce` (4), `kestrel.tailRate`, `kestrel.tailDamage`.
- `riveter.planted` (6), `.blastDamage` (75), `.blastRadius` (2.6). `ladle.range` (12), `.poolTime` (4.5), `.burn` (20), `.burnTime` (3.5). `notice.fan` (shots/min), `.fanSpread` (5), `.head` (1.6). `splicer.jumps` (3), `.jumpRange` (5.5), `.ramp` (2.2), `.drain` (1).

## Events and calls
- `weapon:fire` once a shot; ladle and splicer once a unit with `stream: true`. `weapon:stream {weapon, on}`, `weapon:casing {weapon, viewEject, n}`, `rivet:plant {pos, normal, platform, node, target}`, `rivet:detonate {n}`. The notice's reload stages: `start, open, eject, load, close, done`.
- `info.weapon` is the gun's id and `team` is `'player'` in every hit and death, also for rivet blasts (`explosive`), burning and floor (`fire`), arcs (`beam`). Burning and floor damage emit `hit` only for the kill.
- fx: projectile kinds `rivet`, `slag`; `rivet {pos, normal, dir, platform, node}`; `slag_stream {from, dir, speed, gravity, life}` and `arc_beam {from, to, power, link}`, both updated every tick with `set()`; `slag_pool {pos, normal, platform, radius, seconds}`; `fx.ignite`.
- audio: `arsenal.js SOUND` plays all `riveter_*, ladle_*, notice_*, splicer_*`; `riveter_stick`, `riveter_detonate` and `splicer_arc` are in `specials.js`. `src/audio` must not play them from events.

## Gun feel
- Recoil is two springs: the quick kick (`rig.kick`) and a slow one (`give`, `giveR`, by `rig.weight`) that also moves the shoulders, so the whole arm takes it.
- Barrel glow: `rig.hot = [z from, z to, radius, heat a shot]`, kept per gun, drawn by the `HotMaterial` in `fold.js`.
- Dry guns: bolts stay open (`rig.empty`), coils go dark, slugs and rivets are gone, the tank sinks; with no reserve either, the gun hangs in the hands. The riveter has a lamp for every planted rivet.
- Steps, jumps and landings push the gun; each gun has its own inspect.

## Adding a gun
1. A script like `riveter.py`: `pistol()`, `trigger()`, `lettering()` and `finish_parts()` are in `common.py`. Nodes: `muzzle, eject, sight, grip_r, grip_l, trigger`, a `mag` or `cell`, `skin_on`. `tools/blender/run.sh tools/blender/weapons/<id>.py`.
2. An entry in `WEAPONS`, `STORE`, `TEXT` and `DROP`; a rig (`retime()` puts an existing magazine change on another clock); its sounds in `SOUND`. A new behaviour is a `mode` in `_fire` plus code in `specials.js`.
3. The tests loop over `ALL`: sights in the middle, animated parts exist, paint, general keys.

## Gaps
- Never played by a person or on a real GPU. Balance comes from a script shooting stunned robots.
- Holding fire on an empty gun does not reload (as before): let go, or press again.

## Part twelve: the guns on plating
- `arsenal.aim()` goes through `player.plateLook`: before, a shot from a wall went where the same yaw and pitch point on a floor. Spread, the rays of a blow and the hand of a throw are laid across the line of sight by `player.up` (`_across`), so they also work when one looks straight along the world's up, which on a wall is straight ahead. `arsenal.pace` is the speed along whatever one stands on.
- View model: sway and lean by the speed in the player's own frame; while `player.turning` the arms lag behind the swing of the view, roll included, and the jump of yaw and pitch at a change of floor is not taken for a turn. Take-hold and release push the gun (`player:plate`).
- A lunge on plating only if the way to the target lies along the steel. A grenade leaves the left hand in the player's frame; its lift stays the world's, so that it goes where it does from a deck; near a coil it takes `pull` (`core/combat.js`).
- Pickups: the drops fly to the middle of the body; what stands on the deck is taken by whoever hangs or lies within 1.25 m of it with any part of the body.
- Tests: "the gun on plating" in `tests/plating.test.js`.

**Request to the lead** (`core/combat.js`, `_bent`): the trace is `points = [muzzle, ...the path from its second point on]`. If somebody shoots from just outside a coil's reach, that second point can lie nearer to the eye than the muzzle, and the trace starts with a few centimetres backwards. Leaving out points nearer to `origin` than the muzzle would do.
