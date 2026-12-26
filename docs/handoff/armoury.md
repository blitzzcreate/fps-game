# Handoff: armoury (scrip, the company store, mastery)

`src/armoury/`: `defs.js` (prices, words, curve, every attachment: all the data), `index.js` (the rules and the save), `icons.js` (one 24x24 path per gun). Pay and requisitions belong to the run: `src/mission/run/pay.js` and `run/index.js`. Attachments reach the other modules through `ctx.perks.mod`, which asks `ctx.armoury.mod` last, in both modes.

## Money
- **Pay:** `(12 x cars cleared + score / 75) x (1.25 if it is a record) x (story 0.75, normal 1, hard 1.25)`, rounded. Credited just before `run:over`. Leaving through the menu pays the same without the record bonus, if a car was cleared. Wiping the game in the middle of a run pays nothing.
- **Prices:** riveter 400, notice 750, ladle 1200, splicer 1800, 4150 together. No other items: a second starting gun would undo the idea of one gun in.

## Mastery
Experience for one kill: skitter 4, wasp 5, drudge 6, mender 8, lancer and thumper 12, stoker 14, bulwark 32, anything else 5. Levels 2 to 5 at 150, 550, 1500 and 3600 in all. Kills by script, melee, grenades, barrels and bosses count for no gun. Burning pellets count for the shotgun, the arc of Bad Insulation for the longbow (`info.gun`, set in `src/perks`).

| gun | level 2 | level 3 | level 4 |
|---|---|---|---|
| kestrel | Compensator: recoil x0.4 | Long Magazine: +15 rounds | Match Trigger: spread 0 for the first 3 shots after a pause (0.28 s) |
| anvil | Choke: spread x0.6, falloff x1.4 | Shell Carrier: 2 shells a stroke | Muzzle Brake: recoil x0.4, rate x1.25 |
| longbow | Fast Capacitor: charge time x0.67 | Bipod: crouched or slower than 0.5 m/s, spread 0 and recoil x0.35 | Large Cell: +3 rounds |
| riveter | Fast Feed: rate x1.35 | Long Strip: +4 rivets in place | Overfilled Rivets: blast radius x1.5 |
| ladle | Long Spout: reach x1.4 | Second Lining: tank x1.5 | Slow Slag: pool and burn time x2 |
| notice | Speed Loader: reload time x0.5 | Fanning Spur: fan rate x1.3, fan spread x0.5 | Red Ink: head and core factor +0.7 |
| splicer | Thick Leads: drain x0.67 | Overwound Coil: ramp +1 | Extra Tap: +1 jump, jump range x1.5 |

Level 5 is the paint, on by itself. `weapon.reload` and `weapon.spread` are shared by all guns, so an attachment answers them only while its gun is in the hands (`IN_HAND`). The guns do not read per-gun versions of those two.

## Surface beyond section 14
- `next(gun)` and `mastery:xp`: `xp` is what was earned towards the next level, `need` what that level takes. `xp(gun)` is the total. At level 5 `next` is null and `mastery:xp` stops. `mastery:xp` comes before `mastery:level`.
- `skin(gun)` is `'mastery'` or null. `buy`, `setStart` and `setSkin` return whether it worked. `earn` returns what was credited; `why` is `'run'` or `'left'`. `store:deny` has `why: 'poor' | 'owned' | 'unknown'`. `catalogue` entries also have `icon`; `icon(gun)` gives it for any gun.
- `mission.run.scrip`: the pay, after the run. Events `requisition:offer {gun}` and `requisition {gun}`.
- Lark's `lark_mastery_1/2` are said here, once per visit; `lark_loadout`, `lark_requisition`, `pa_scrip` by the run. The `lark_store_*` lines belong to the store screen.
- Save `hardpan.armoury.v1`: `{v, scrip, guns, start, xp, plain}`. `read()` drops whatever makes no sense and fills in what is missing.

## Adding things
- **A gun:** build it in `src/weapons`, then a line in `GUNS` (`price` and `text` put it on the shelf, `reach` says whether it can hit flyers), three `ATTACHMENTS`, an icon. The test "every key an attachment uses is asked for" fails if the gun does not read a key.
- **Another kind of item:** `catalogue` and `buy` know only guns; give the entry a `kind` and `buy` a branch.

## Tests
`npx vitest run tests/armoury.test.js tests/mission.run.test.js tests/perks.test.js`. `tests/armoury.pilot.js` (`anyGun()`) teaches the test pilot to fight with any gun; without it the pilot knows only the service guns.
