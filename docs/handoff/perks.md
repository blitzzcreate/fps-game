# Handoff: perks (the upgrades of the Night Shift)

`src/perks/`: `defs.js` (the table, all numbers in `N`, tier chances), `index.js` (holding, offering, `mod`, everything that acts), `icons.js` (one 24x24 path per id, fill, `fill-rule: evenodd`), `mod.js` (how other modules read a number). Upgrades exist in run mode only: in the campaign `add()` returns false and `offer()` returns `[]`.

## The upgrades
C common, R rare, P prototype; "x2" is the number of stacks.

| id | name | tier, max | family | exactly |
|---|---|---|---|---|
| `drum` | Drum Magazine | C x2 | carbine | magazine +20 a stack (50, 70) |
| `last_third` | Bottom of the Box | R x2 | carbine | last third of the magazine: rate +35%, damage +50% a stack |
| `double_load` | Double Load | C x2 | shotgun | +4 pellets a stack (13, 17) |
| `dragon` | Dragon's Breath | R x2 | fire | pellets burn: 14/s a stack, 3 s, refreshed by every hit |
| `kickback` | Recoil Policy | C | air | shotgun in the air: 8.5 m/s away from the shot |
| `capacitor` | Loose Capacitor | C x2 | coil | charge time x0.6 a stack; a kill returns the round (one a shot) |
| `arc` | Bad Insulation | R x2 | coil | first robot a shot hits passes 50% (at most 160) to 2 more a stack, 9 m a link, needs a clear line |
| `piecework` | Piecework | C x2 | rivets | 3 more rivets in place and 3 more in the magazine a stack |
| `long_pour` | Long Pour | C x2 | fire | ladle tank +50%, burn damage +35% a stack |
| `final_demand` | Final Demand | R | revolver | a revolver kill to head or core loads 2 rounds |
| `back_feed` | Back-feed | R | coil | a splicer kill loads a quarter of the cell |
| `hang_time` | Hang Time | P | air | charging in the air: time at 0.35, at most 2.5 real seconds until the next landing |
| `expense` | Travel Expenses | C | dash | a kill gives a dash back, at most every 0.4 s |
| `ram` | Bull Bars | R x2 | dash | dash through a robot: 60 a stack and 1.2 s stagger, once a dash |
| `slide_reload` | Moving Parts | C | slide | 0.2 s into a slide the magazine is full |
| `step_change` | Step Change | R | air | one jump in the air; a kill in the air gives it back |
| `heavy_landing` | Heavy Landing | R x2 | air | landing at 6.5 m/s or more: 40 a stack at an ordinary jump, up to double from higher, 4.5 m, 0.7 s stagger |
| `satchel` | Satchel Charge | C x2 | blast | +1 grenade (handed out at once); radius x1.25 a stack for grenades, bomblets and the blasts below |
| `cluster` | Cluster Order | R x2 | blast | 3 bomblets a stack, 55 within 3 m; they do not split |
| `pressure` | Pressure Vessel | R x2 | blast | killed by a bullet or melee to head or core: 80 (130) within 4 m |
| `chain` | Chain of Command | P | blast | killed by an explosion: 70 within 4 m after 0.14 s, at most 3 links |
| `pilot_light` | Pilot Light | C | fire | own explosions burn: 10/s for 4 s; fire on the player x0.5 |
| `wildfire` | Wildfire | R | fire | dies burning: robots within 5 m catch fire, at most 3 links. Only offered with `dragon`, `pilot_light` or the ladle |
| `ballast` | Ballast | C x3 | survival | +40 health a stack, speed x0.95 |
| `dividend` | Mender's Dividend | R x2 | survival | healing past full becomes shield, up to 40 a stack; a mender's charge always adds 25 |
| `stim` | Off-label Use | C x2 | survival | health picked up: 10 s of gun damage +35% a stack, speed x1.15, reload time x0.7 |
| `spare_parts` | Spare Parts | C x2 | supply | reserve limit +30% a stack; at full health each gun gets a magazine back in 25 s a stack |
| `salvage` | Salvage Rights | C | supply | melee x1.8; a melee kill drops ammo |
| `second_wind` | Second Wind | P | survival | a lethal hit leaves 40% health, 1.5 s untouchable, robots within 8 m stagger 1.8 s. Back on `shift:start`. Not spent on falls |
| `unsafe` | Guards Removed | P | risk | guns, melee and grenades x1.5; damage taken x1.4 |

## API beyond section 13
- `def.family`; `perks.stim` (seconds left), `perks.secondWind` (still there), `perks.catchDeath(info)` (for the player module: share of health kept, or 0), `perks.debug`.
- Event `perk:trigger {id, ...}`: an upgrade just did its thing (`expense, capacitor, slide_reload, stim, second_wind, salvage`). Made for a flash on its icon and a sound.
- **player:** `shield`, `shieldMax`, `addShield(n)`, `refit()`, event `player:shield {amount, shield, info?}` (negative when a hit is absorbed; a hit absorbed whole sends no `player:damage`). `player:jump` has `air: true` for the second jump. `pickup` has `look: 'charge'` for a mender's charge.
- **weapons:** `arsenal.quickReload()`, `arsenal.refit()`, `arsenal.maxGrenades`, `slot.size`, `slot.maxReserve`. `current.magSize`, `list[].magSize`, `maxGrenades` include the upgrades.
- `list` is one array that is emptied on reset: copy it if you need it afterwards.

## Keys of `mod` and where they are read
| where | keys |
|---|---|
| `player/index.js` | `player.maxHealth` (in `refit()`), `player.shieldMax`* |
| `player/movement.js` | `player.speed`, `player.dashCooldown`, `player.airJumps`* (base 0) |
| `player/vitals.js` | `player.damageTaken`, `player.fireTaken`, `player.regenCap` (health regenerated to; capped at the maximum) |
| `weapons/arsenal.js` | `weapon.damage`, `weapon.<gun>.damage`, `weapon.<gun>.magSize`, `weapon.reload` (time, base 1), `weapon.spread` (degrees), `weapon.reserve`, `grenade.max`, `grenade.radius`, `grenade.damage`*, `longbow.charge`, `anvil.pellets`, `melee.damage`, `kestrel.tailRate`*, `kestrel.tailDamage`* (base 1) |
| `weapons/pickups.js` | `pickup.heal`, `pickup.ammo`, `loot.chance` |

\* added here. Value = (base + sum of adds) x product of multipliers, then the attachments of the gun (`ctx.armoury.mod`, in the campaign too); a key nobody changes returns `base` untouched. Wired but not used by an upgrade yet: `dashCooldown, regenCap, spread, <gun>.damage, pickup.*, loot.chance`.

## Guns
Upgrades with a `gun` are offered only while it is carried, and a run starts with one gun, so what is on offer grows with the requisitions. Damage that an upgrade does for a gun carries `info.gun`, so the kill counts for that gun's mastery.

## Adding one
A line in `DEFS` (`mods(n)` for numbers, `gun` or `needs` for when it is worth offering), an icon under the same id, and if it acts, a handler in `index.js`: listen with `on(...)`, and put anything that hurts into `later(...)`, never directly into the handler. That queue (4 a tick, 24 waiting) and the depth counter are what stop upgrades from setting each other off for ever. Add a test; the list test checks icon and text length.

## Tests
`npx vitest run tests/perks.test.js`: every upgrade against the same scene without it, plus stacking, offers, reset, campaign, limits, all of them at once on eight real robots, and stubs.

## Part nine
No upgrade knows about ice and none was added. The run mode's note is in `mission.md`, under Night Shift.

## Balance
Tried with the campaign's test pilot (`tests/mission.pilot.js`, skill 1.8) in the real run mode, one run each, health topped up below 45%. It does not aim for heads, slide to reload or fight in the air, so this only finds builds that are far too strong; one run each is noisy.
- Ten-pick builds held from round 1. Average seconds / damage taken per shift from round 9 to 12: none 85 / 349, carbine 65 / 245, fire 92 / 310, tank 113 / 398 (300 health and shield), coil 106 / 541 and blast 100 / 541 (coil and none died in rounds 11 and 12). Nobody stopped taking damage or cleared a car without shooting. Rounds 5 to 8 are clearly easier with carbine, fire, coil and tank.
- `expense` pays at most every 0.4 s for 0.21 s of dash invulnerability, so it cannot be kept up.
- Flat damage (`ram`, `pressure`, `chain`, bomblets, fire) falls behind the robots' +8% health a round; what multiplies guns does not.

## Known gaps
- Never played by a person. Look first at `hang_time`, `kickback` and the size of the shield; movement and `pressure` builds are untested for balance.
- No HUD for shield and stimulant, no own sound for `perk:trigger`. `last_third` shows only as a faster gun.
