# Enemies: handoff

Eighteen robots with models, procedural animation, behaviour, deaths and tests. `src/enemies/**`, `tools/blender/robots/**`, `public/assets/models/robots/*.glb`, `tests/enemies*.test.js`.
**Requests (part three), lead:** `convoySim.jolt()` should do nothing while `convoy.still` (robots already skip it, see `system.jolt`; other callers would shake the ground).

## Who is who

| type | health | attacks (warning on normal) | how to beat it |
|---|---|---|---|
| `drudge` | 90, head x2.2, limbs x0.7 | bursts of 2-7 bolts at 45 m/s from cover (0.28-0.45 s), suppressing fire at your last position, gripper swing (0.42 s) | shoot it while it peeks; grenades flush it out; push while it reloads behind cover (1.7 s, after 12-18 shots); shoot off the gun arm and it charges with the claw |
| `skitter` | 35 | leap (crouch and screech 0.42-0.56 s), bite (0.24 s) | step aside, slide under, dash through, or hit it in the air |
| `bulwark` | 420, body x0.6, core x3, shield blocks | 2 shells (0.75 s), charge down a marked lane (0.9 s), slam with a ring to jump over (0.82 s) | flank: it turns at 72 deg/s; the cell on its back opens when it reloads (every 4 shells) and slams; a longbow hit staggers it even on the shield; it stuns itself on walls |
| `wasp` | 45 | bursts of 4-6 (0.42 s) | it dodges when you hold your aim on it; falls spinning and explodes |
| `lancer` | 110, eye x2, cell x2.5 (explodes) | laser 1.3 s, direction locked for the last 0.32 s, then a hitscan shot (42) | break the line, or move late |
| `stoker` | 190, body x0.8, head x1.4, drum on the back x3 | flame cone 8 m (0.5 s), 30 a second for 2.2-3 s, follows at 0.8 rad/s; burning floor 10 a second | circle it, keep cover between you, shoot the drum: it goes up after 0.5 s (90 within 5 m, robots too). Shoot the lance arm off and it runs at you and blows up (0.75 s) |
| `thumper` | 130, magazine x2.5 while the hatch is open | three shells, 1.5-2 s of flight each onto a marked circle, 34 within 3 m | leave the circle; go closer than 7 m and it folds up and flees; shoot the glowing magazine during the 3.6 s reload |
| `mender` | 45, lamp and head x1.6 | none; mends 22 a second within 14 m | pop it first: it leaves a charge worth 25 health, and the patient staggers 1.5 s (bulwark 1.1 s). Slips aside after 0.7 s of steady aim |
| `pointsman` | 60, head x2, limbs x0.8 | throws points (0.5 s at the lever), shock baton 14 (0.35 s) | shoot it before it gets there; hurt it at the lever and it lets go; step back from the baton |
| `coupler` | 240, body x0.7, drum x2.5 | hook at 8-22 m (0.7 s, line on the ground, fixed for the last 0.24 s; 8 damage and a drag at 7 m/s), swing 26 within 3.1 m (0.55 s) | sidestep when the line stops moving, keep sleepers in between; on the chain: dash, cover, or 60 damage to the drum |

Numbers live in `types.js`. Difficulty scales health, spread, reaction, pauses and the attack budget.

## API (as in the contract, plus)

- `spawn(type, {platform, marker | pos, ry, tag, intro, delay})`. `count` includes delayed ones. `marker` may be a name or a marker object. Positions are platform-local.
- **Entrances.** `stand` at a marker the player is looking at (within 48 m, clear line, not in a cutscene or in the first 1.2 s of a run) turns into `drop`, or `climb` where something is overhead, so nobody pops into view. Spawns with `pos` are never changed. `climb` works with any marker: they come over the side rail nearest to it. Lancers unfold from the floor. Wasps always `fly`; a marker at deck height is raised.
- Enemy object: `type, tag, alive, health, maxHealth, platform, pos` (local), `yaw, root, target, st` (state), `mode` (`wait, intro, live, dying, dead`), `rig.node(name)`.
- `target.center.y` and `target.aimPoint` follow the stance. **The gantry relies on this** to see who has ducked (below 0.7 fits under the load). A test runs the real gantry over them.
- `alert(pos, radius = 60)`; without `pos` everybody. Gunfire within 46 m, explosions within 40 m, hits and a mate falling wake them too.
- Telegraph kinds: `aim, melee, leap, bite, cannon, charge, slam, laser`. `enemy:fire.weapon`: `drudge, wasp, bulwark, lancer`. Skitter leaps and bites, the claw swing and the slam play their sounds directly.
- Lancer shots are `combat.hitscan({weapon: 'lancer'})`, because FX draws its tracer; the player's `info.weapon` is `bolt, heavybolt, lancer, jaws, claw, charge, slam`.

## How it works

- `nav.js`: colliders become plain shapes; a 0.5 m grid with up to 4 floors per column (6 in the tower), three body sizes, fences on unguarded edges, vault links (covers, crates, trench, the broken deck for skitters). Moved doors and barrels change it on the spot. Grids are made in 40 to 300 small portions, 8 per tick (about 0.6 ms), starting on the title screen (under 7 s for all three chapters, train 3 last; the player's own vehicle always first). `addCollider` or switching solid scenery later redoes that grid the same way in under a second; bodies collide with it at once. Portions are counted, not timed, so runs stay repeatable.
- `cover.js`, `director.js`: shared list of hiding spots re-tested against the player's eye; attack budget 3.5 on normal (rifle 1, air 0.8, melee 0.9, heavy 1.5, snipe 1.2), longer waits off screen, a pause after heavy damage to the player.
- `biped.js`, `crawler.js`: feet are planted in platform space, legs solved with IK, torso on springs. `rig.js`: one skinned mesh per robot and one for its decals; each robot gets its own unit numbers and slightly different paint.
- `wreck.js`: position-based rigid bodies drive the same bones after death or when an arm comes off. Wrecks fade after 26 s, sooner when more than 7 lie around; light parts blow off towards +Z.
- `materials.js`: one material per robot, surfaces picked per vertex (`palette.json`); soot, eight bullet marks that glow and cool, eye, lamps and core per robot. Eyes have a red ring and a hot middle so that they stay red in every grade. No lights are used.
- `joints.json` is shared by the models, the runtime and the placeholders (used when a GLB is missing).
- Models: `tools/blender/run.sh tools/blender/robots/<type>.py`. `robo.py` strips hidden faces, bakes occlusion and folds all materials into the palette. Triangles: drudge 13.8k, skitter 8.1k, bulwark 13.5k, wasp 4.0k, lancer 8.7k; 2 draws each (4 with shadows).

## Part two

- **Events.** Telegraph kinds `flame`, `mortar` (with `pos`); `enemy:fire.weapon` `stoker`, `thumper`. New: `enemy:mend {enemy, target, on}` when a beam starts or stops, `enemy:flame {enemy, on: false}` when a flame ends early. Damage to the player: `info.weapon` `flame` (`type: 'fire'`), `mortar`, `tank`, `magazine`; `info.source` is the robot.
- **`mender.attach({pos(out), heal(amount), alive()})`** goes before any robot, ends by itself when `alive()` is false, returns a detach function; `attach(null)` lets go. An optional `popped(mender)` is called when it is shot off the beam. `mender.mending` is the robot or part on the beam. The beam to a part ignores walls.
- **`hazards.js`** (`enemies.system.hazards`): burning floor (`ignite`), shells (`lob`: solved anew every tick, so they land on the circle even on a moving truck; the core sees a plain projectile with gravity), and keeping out of hammers and pours. `presses.state().phase` is followed over time, `t` is not used; without the API it reads the collider. Robots wait at the edge, sprint through, or run out.
- **Slag** is blocked ground for all sizes in the grid; skitters leap it. Robots thrown in climb out. Only their own movement avoids it, knocks do not. A marker inside a trough is moved to the nearest free spot.
- Grids are made for both trains: first train, trucks, second train; all ready after about 320 ticks on the title screen. Hidden vehicles are not ticked and robots on them are removed (`info.type 'script'`).
- `halo.js`: at night (`environment.dark`) eyes, menders' lamps and pilot flames get a halo with a minimum size on screen, one draw call for all robots, nothing by day.
- **Repair charge** (`charge.js`, `enemies.system.charges`): a mender that is shot down lets its lamp go where it hits the deck (in the air if it is about to miss the deck). It is a normal health pickup with `amount: 1` (25 health) and `look: 'charge'`, so weapons does not draw a med kit; this module draws the cell, its halo and the `repair_charge` effect, and steers it to the nearest floor that connects to where the player walks, away from slag, hammers, vents and pours. If the player rides another truck close by, it jumps over to that one. Only for kills by the player (`info.team`) or an explosion; nothing for the mission's own kills, hammers, slag, the Auditor's flame, `clear()` or a hidden vehicle. Tests: `tests/enemies.charge.test.js`.
- Tokens: `flame` (2 at once, 1.2 each), `lob` (1, 1.1); menders need none. Triangles: stoker 13.7k, thumper 9.3k, mender 4.3k; 2 draws each.
- **Gaps.** The stoker is as wide as a doorway but uses the grid of the drudge, so its shoulders can brush a post. A mender whose robots are all gone just keeps its distance. Balance is untested by hand.

## Part three: the yard

- **Pointsman** (`pointsman.js`): undoes the player's work. It wants a set back on the main road (state 0), or on the spur when the player has stood there for 1.1 s. Two never run for the same lever (`system.jobs`), locked sets are left alone, a refused throw (wagon on the blades) is tried again for two seconds. Its beacon blinks fast while it has a lever in mind. Telegraph kinds `lever` (with `pos`), `baton`; `enemy:fire.weapon` `baton`; player damage `baton`, `type: 'shock'`.
- **Coupler** (`coupler.js`): looks for a place with a clear line and a road in between, better still one with a wagon due. Telegraph kinds `hook`, `melee`; `enemy:fire.weapon` `coupler`; player damage `hook`. The chain ends by `dash`, `drum`, `cut` (line of sight), `snag` (stuck for 0.7 s), `time` (2.5 s), any stagger, or at 2.6 m, where it swings. `system.hookFree`: no coupler may hook again for 4 s. Sounds and sparks follow from events; it plays only the wall hit and the swing itself. The hook is a joint placed by `late()` after the skeleton.
- **`roads.js`**: distance to a road, does a line cross one, where to stand at a lever. **`hazards.js`** `yard()`: keeps robots off `wagons.lanes()` and live rail. Someone standing on a road needs `reflex` seconds (`types.js`, 0.3 to 0.95) from the moment it becomes dangerous, so points thrown late still catch them. Charging bulwarks, stokers without a lance and leaping skitters do not stop. Menders and wasps rise over it. Holding robots set `r.held`.
- **Wagons**: `target.onDamage({weapon: 'wagon', dir, ...})`: thrown along `dir` in pieces (`robot.hitByWagon`), the stoker's tank goes up, the bulwark is staggered 2.2 s and shoved aside. One blow per 0.8 s and robot. The `wagon` collider is an oriented box in `nav.js`, solid from the side; it does not push whoever is in front of it (they are hit instead) and is not in the grid.
- **Walls**: `climb` comes over the 4.5 m wall and jumps down (or crawls down head first), onto a dock too. `drop` in the shed starts under the roof; `stand` in view becomes a climb there. The thumper fires flat arcs under the roof. New cover: sleepers, drums, parked wagons, docks, buffers, tower legs. Wrecks lie still: no wind when `convoy.still`.
- Triangles: pointsman 9.3k (budget 9k), coupler 15.9k; 2 draws each.

## Part four: the town

- **Grids** for `trainCars(4)`, made last (all twenty in about 400 ticks on the title screen, 9 portions a tick; what is on stage goes first). Never for `def.noNav`: `system.nav(bucket)` throws, `system.section(P)` gives the ground below, `spawn` uses it. A fourth body size `ram` (the bailiff) exists only in grids of the town and is not enumerable in `CLASSES`; elsewhere a bailiff uses `human`. Unbroken panels are walls for everybody else and cost it about 3 m per cell. Heaps and panels change the grid in place. Pans count as slag. Parapets can be stepped on but are dear.
- **Stairs and ladders** work for every class, the heavy ones too. Look-outs without a way down: see `town.md`.
- **Player on a bucket** (`system.aloft`): `Robot.go()` to the player's feet becomes `system.goal(r)`, a place 5 m to the side with a view past the tub, else right below. `Sight` counts tubs. Thumpers hold their fire.
- **Falling salt**: `hazards.falling(P)` reads `ropeway.lanes(id)`; without it, it works from `bucket:release` and `below`. Robots look up after their `reflex`, so most in the middle are caught.
- **Entrances**: `climb` comes over the top of the nearest housefront and lands on whatever is open to the sky there (street, low roof, arcade roof). Wasps and menders fly in over the fronts.
- **Roofs**: lancers and thumpers look for a place up there first (`nav.randomAbove`).

**Lineman** (`lineman.js`, `rope.js`; extends the drudge)
- `spawn('lineman', {platform, line: 'b', from = 0})`: in along the line, `from` metres along it. Without `line` it is a foot soldier with the trolley on its back. `enemy.hanging` is true while it is on the cable. `s`, `v`, `trolley` (`on, stowed, gone`), `why` (`trolley, arm, cut, end`).
- The trolley has a pool of its own (as much as its health, times 3 per hit: about 27 raw damage) and takes nothing from the body. Broken: it falls; more than 4 m kills it (`info.type 'fall'`, credited to the shooter), 60 damage to robots within 1.3 m. The hanging arm shot off does the same; the gun arm shot off, a cut line, or 7 s without a view from anywhere on the line (then it rides to an end) make it leap to the nearest roof.
- It swings out sideways for buckets and can shoot like that. Telegraph `aim`; `enemy:fire.weapon` `lineman`.

**Bailiff** (`bailiff.js`)
- States `press, gun, ram, wind, burst, off`. Telegraphs `fire`, `melee`, `breach` (with `pos`, `dir`, `panel`); `enemy:fire.weapon` `bailiff` (once per five slugs) and `ram`. The slugs are `bolt` projectiles, so the player's `info.weapon` is `bolt`.
- Behind a shut panel it stays put until `alert()`, gunfire within 46 m, or a player within 5.5 m. **Mission**: spawn it at the `breach_*` marker, then `alert(pos, radius)`.
- Salt takes at most 80 % of its full health, so one load never kills a healthy one; 3 s stagger, and x1.5 damage meanwhile, as when off balance.
- Blue lamp: the scheme's `core` colour; it can be shot off (looks only).

Triangles: lineman 9,988, bailiff 11,445; 2 draws each. Tests: `npx vitest run tests/enemies.town.test.js` (33, about a minute, with the real convoy module). 14 robots cost about 0.65 ms a tick.

**Gaps.** Robots do not drop off roofs or change section. `drop` can land a robot through the path of a bucket. Linemen cannot pass each other. Balance was not played by hand; try first: lineman `rest`, bailiff `gun.rest`, `DOOR` in `nav.js`. Five slugs at close range are 35 damage.
**Requests.** fx: `breach_dust` gets `time`; `trolley_spark` gets `pos`, `scale`. mission: one or two linemen per line. tests: in `enemies.parts.test.js`, set `g.ctx.rng.s` before the shotgun throw; it depends on the seed (6 of 40 seeds land under its 1.2 m) and the two new entries in `PLATES` shifted it.

## Part five: Head Office

**Requests.** art (convoy): a flush hatch of 1.2 m with its middle on every `climb` marker of the lowest floor (they come up out of the bare floor now), and one in the ceiling over every `drop` marker. (Both done, and so is `lobby` `desk_9`.) mission: hoists need `setActive` before `spawn('usher', {hoist})`, else it starts on foot. ui: `enemy:shield` of a registrar carries `ledger` (0..1), if you want to show it.

- **Grids** for `trainCars(5)` with one layer per storey and one more (`nav.lost` counts floors that did not fit: 0). Joined by the steps, cut off where only a hoist goes. The pit of the paternoster is not on them. All grids are ready after about 400 ticks on the title screen (12 portions a tick). `ram` (bailiff, registrar) exists here too.
- **Bays** are floor at any level. `nav.settle()` follows one that has moved a portion a tick; bodies (feet too, `carry()`) follow at once. Those who vault leave a raised or sunk bay, the heavy ones ride it out.
- **`hazards.tower()`**: falling cars and weights (`hoists.lanes`; they look up after 1.15 to 2.3 times their `reflex`, so from G3 some get away and from G1 hardly anybody), low cars, aisles (straight through or wait, never stop inside), marked bays and lanes of drawers.
- **Player out of reach** (another storey without steps, a car, a weight): `system.cutOff(r)`; they go to where they can see, on any storey they can walk to.
- **Entrances**: `climb` on the lowest floor is a hatch at the marker, higher up the balustrade nearest to it; `drop` starts above the ceiling. A `stand` in view takes the nearest hatch marker of the same storey within 11 m. Wasps and menders come out of a ceiling hatch.
- **Passengers** (`passenger.js`): `spawn(type, {platform, hoist})` puts anybody but an usher on the car; it steps off at the first stop (from hoist `j` it jumps down). `hoists.send` uses this.

**Usher** (`usher.js`, extends the drudge): 70, head x2.2. `{hoist}` rides car or paternoster 7 to 14 s, on foot 6 to 11 s, and on again; `enemy.riding`, `.car`, `.hoist`. Without it: a light drudge. The guard is three hitboxes (zone `guard`, blocked) in front of the plate, on the open side that the player was on when it got on; it stays there for that ride, so there is a way round. Shots from behind, or from more than about 30 degrees below, reach the plate. Telegraph `aim`, `melee`; weapon `usher`; player damage `bolt` 10, `claw` 12.
**Registrar** (`registrar.js`): 280, head x2, body x0.8. Ledger `held`, `planted`, `gone`: 150 in all (times difficulty), carried or standing, and it blocks everything. Planted square to the hall at most 8 s; the registrar comes at you and turns back at the last moment to fetch it, else it falls over. Bare: x1.5. Telegraph `fire`, `plant` (`pos`), `melee`; weapon `registrar`; player damage `heavybolt` 22, `punch` 24. Colliders `ledger_1..3` per hall, kind `ledger`.
**Events** new: `enemy:ride {enemy, car, hoist, on}`, `enemy:ledger {enemy, stage: 'plant' | 'take' | 'break', pos, dir, platform, why: 'shot' | 'crushed' | 'time'}`.
**Differs from section 17**: a dropped car kills the registrar outright (260 would leave it 20), it is not staggered. A wall of a dead registrar falls with it. No ledger on a bay or in the paternoster's pit.
Triangles: usher 7,961, registrar 14,745; 2 draws each. Tests: `npx vitest run tests/enemies.office.test.js` (41, two minutes, with the real convoy module).
**Gaps.** Balance not played by hand; try first: `punch.rest`, `ledger.rest`, `ride.rest`. A robot thrown at an edge never falls down the well. An usher that is spawned on a car appears there, in view or not.

## Part six: Number One Pit

- **Grids** for `trainCars(6)`: all ready after about 510 ticks on the title screen. Nobody stands on a belt or goes through an air door on foot; small and human sizes leap over a belt, heavy ones stay on their side. `NO_FLOOR` as asked, plus `shearer`. When a prop, a heap or a road changes, the grid follows within 10 ticks and everybody on the way plans again. A sixth body size `cut` (the hewer) exists only where there are road bays; elsewhere it is `heavy`.
- **Belts** (`rider.js`): `spawn(type, {platform, belt})`, any type (those that fly simply come in there). They queue for the mouth, ride at the speed of the belt at any frame rate, and step off at the first free place after 6 m, or when the belt has stood still for 1.5 s. Anybody else who lands on a belt is carried and gets off after about 1.6 times their `reflex`. Breaker deaths come from the convoy module (`info.weapon 'breaker'`).
- **Falls** (`hazards.js`, `pit()`): robots under a bay in `props.danger()` look up after 1.15 to 2.3 times their `reflex`: too late for most when the player shot the prop, early enough after a charge. Nobody walks in under one. `weapon: 'roof'` ignores shields and weak spots, staggers survivors 2.4 s (hewer 3 s), and they come out beside the heap.
- **The dark** (`Robot._dark`, `DARK` in `robot.js`): as in section 18. Lost, a robot has `astray` set and its `T` is a ghost at the place where it last saw the player, so every brain works on that; it fires there for 6 s (error divided by 0.35), then looks 4 to 9 m around. `robot.lights()`: has it a lamp on the player.
- **Shotfirer** (`shotfirer.js`, `blasts.js`): telegraphs `charge` (`pos, bay, prop`), `stick` (`pos`, when it leaves the hand); `enemy:fire.weapon` `shotfirer`; player damage `stick` 30, `satchel` 60 within 4 m. The satchel goes off only when the killing hit is on it. Two never want the same bay.
- **Hewer** (`hewer.js`): telegraphs `cut` (`pos, bay`), `fire`, `melee`; `enemy:fire.weapon` `hewer`, `cutter`; projectiles `chip`; player damage `chip` 6, `cutter` 28. Hits on the lamp count for the lamp and for the hewer. Its light is a handle of `ctx.render.pit`. It takes the way round if that is about 6 m or less longer than cutting.
- **Events** new: `enemy:blast {stage: 'plant' | 'off' | 'dud' | 'blow', enemy, platform, bay, prop, pos}`, `enemy:cut {enemy, on, platform, bay, pos}`, `enemy:lamp {enemy, on: false, pos}`.
- Triangles: shotfirer 8,926, hewer 13,850; 2 draws each. Tests: `npx vitest run tests/enemies.pit.test.js` (40, under a minute on a quiet machine). Fourteen robots cost no more than in the tower; a fall costs one tick a few ms more, for the grid.
- **Differs**: a bailiff has 260 health on normal, so a fall of 260 kills it and it is never seen staggered. `climb` is always a hole in the floor, never down from a bench. A `stand` in view takes the nearest hatch of the same level.
- **Gaps.** Balance not played by hand; try first: `charge.rest`, `stick.rest`, `gun.rest`, `DARK.fire`. Tall ones (bulwark, bailiff, stoker) that find no place before an air door would ride through its lintel. Wrecks on a belt lie still. Wasps may fly through an air door. Seen in still pictures only (one with the real art of `rooms`), never in motion.

- **Integration fixes**: a rider taller than 2.1 m gets off its belt in front of an air door, or holds on there until there is room (`low()` in `rider.js`); whoever arrives where a road or room fall is lying comes out beside it (`late` in `hazards.js`), before it was pushed into the wall.
## Part seven: the Underwriter

`ship.js` (`system.ship`) holds everything that belongs to the airship only: the air, lanes, cells that come back, anchors, the skiff. `rigger.js`, `adjuster.js` are the two new ones; `robot.js` asks the ship once per tick.

- **Grids** for `trainCars(7)`: all ready after about 490 ticks on the title screen (15 portions a tick now instead of 12, for every grid). `NO_FLOOR` as asked, plus `gate`; `net` is not in it: its steps are in the grid from the start and count while it is enabled. A cell changes the grid three times per vent (slack, starting to fill, full), not all the way; the connected areas follow within half a second, one body size a tick. Nobody leaps through the place of a cell, full or slack.
- **Carried off** (`Ship.toss`, `r.toss`): 0.24 s with the heels in, then off its feet, over rails, tumbling. Past the last floor: `enemy:overboard`, and 0.75 s later (or below `def.fall`) `enemy:death` with `info.weapon 'overboard'`. Against something solid 120 (`info.weapon 'jet'`), down from more than 3.5 m the same (`'fall'`), `info.team 'player'` when it was the player's panel. The hull's cover stops nobody who has already left the deck. If the air stops first they get up after 0.9 s. Wrecks lie in the wind too, and one that has gone over is taken off after 3 to 4 s. `AIR` in `ship.js` has the numbers.
- **`enemy.held`** is true for a rigger on its line and an adjuster with its block, false for everybody else (the old internal flag of that name is `stays` now). `enemy.floats`: would the air take it?
- **Looking up**: after 1.15 to 2.3 times their `reflex` when the player has shot the panel, 0.6 of that for gusts and everybody else's vents. Heavy ones crouch in a gust and stay where they are. A cell with less than 1.5 s left is left at once; it waits for whoever is still there (hazards).
- **Rigger**: `spawn('rigger', {platform, anchor})` comes in on the line (down from the frames, or up over the edge); with `marker` or `pos` as well it stands there and clips on; without `anchor` it takes the nearest within 14 m, or fights on foot. `line` `'none' | 'on' | 'cut'`, `hanging`, `hook`, `perch`. Places per anchor: `system.ship.perches(P, hook)`. After 9 s without a view it takes another anchor, or lets go. Telegraphs `swing` (`pos`), `aim`; `enemy:fire.weapon` `rigger`; projectile `rivet_enemy` (so the player's `info.weapon` is `rivet_enemy`, and `rigger` for the swing). Hits on the cord and the reel are zones `line`, `reel` and cost it no health.
- **Adjuster**: `block` `'held' | 'gone'`, `blockHp`. Telegraphs `heave` (`pos`), `melee`; `enemy:fire.weapon` `adjuster`; `enemy:shield` carries `block` (0..1). Player damage `heave`, `block` or `arm` (close in). Half of a throw's 34 is left at the edge of the circle. It throws onto the skiff as well.
- **Skiff**: a wasp that comes in, or is about, while the player is on her follows her for good (`free`), outside the hull. If the player then goes inside and it sees nothing for 14 s, it is removed (`info.type 'script'`), so that nobody waits for it. Her plates and cabin count for sight. The player over the side is no target until 1 s after `player:aboard`.
- **Entrances**: a `drop` marker on the ship means `drop` without being told; it starts at the marker's `from`, or under whatever is above. `climb` is always up through the walk at the marker. A `stand` in view takes the nearest of either.
- Triangles: rigger 9,972, adjuster 10,211; 2 draws each.

**Differs from section 19**: no `climb` over the edge from below, except for riggers at a rail. Whoever hits the shell of the keel after leaving the walk is lost, not hurt. A swinging rigger is not stopped by a cell that fills. `drop` has no line to be seen.
**Test**: `npx vitest run tests/enemies.air.test.js` (40, two to three minutes on a busy machine, with the real convoy and player modules). Look: `dev/play.html?shot&real=render,environment,enemies,fx,convoy&q=low&at=stern:cp_stern_mid`, then `convoy.setTrain(7)`, `environment.setBiome('air')`, `setWeather('dusk')`.
**Not verified**: anything in motion, sound, balance by hand. Wax against the eyes was looked at in one still in `nightfall`, the lamp at 7 m beside eyes at 7 and 15 m: clearly apart. Not at 25 m, and in `dusk` the lamp was hidden by the frames. The Underwriter module was the stand-in throughout. Try first: `rigger.line.stay`, `adjuster.heave.rest`, `AIR.pre`, the 0.6 for gusts.
**Cost**: 14 robots about 0.9 ms a tick (median) on a machine shared by ten; the slow ticks there were not told apart from the load.
**After integration.** The rigger that got through the shut `side_door` had not swung: on foot it leapt from the gallery to the landing, a gap of just over a metre, and so could anybody. On the ship nobody leaps through the place of a door now (`doors` in `nav.js`); 84 riggers at that door for half a minute each stayed inside. The arc of a swing is looked at every 0.25 m. Seven kinds of robot, idle, awake and dozing, left three slack cells in time.
**Gaps.** Thumpers find no open sky in the keel and only walk about there. A wasp blown out over nothing is lost even though it can fly. Robots do not cross to another section.
**Requests.** ui: the tick for a robot in the lane should skip `enemy.held`. fx: `rivet_enemy`, `saltblock` as projectiles; `line_cut` gets `pos`, `platform`. audio: `adjuster_swing` is played here, everything else follows from events. mission: riggers with `anchor`, not `marker`, where they are meant to hang; not more than two per anchor.

## Part eight: the Receiver

`cut.js` (`system.cut`) holds everything that is water: pounds, races, floating and stalling, running from a chamber that fills, barges, wrecks in water. `legger.js` and `diver.js` are the two new ones. It reads `convoyArt.pounds`, `gates.danger()` and `physics.waters` and works the same with the stand-in locks and the real ones.

- **Grids** for `trainCars(8)`: all grids of the game are ready after about 520 ticks on the title screen (18 portions a tick now instead of 15). `NO_FLOOR` as asked, plus `housedoor, pumpcase, barge`. Every pound has two layers, its bed and its surface. A bed is a floor only while its pound is `low` and nothing in `danger()` is about to fill it; `N.flood()` switches the cells at once, the connected areas follow one body size a tick. Two body sizes exist only here: `skate` (legger: a surface that is up, a bed that is down, quays; never from one to the other) and `sink` (diver: beds under water, steps, quays). Barges are walls in the grid (`N.rafts`) and hide what is behind them.
- **Races** (`Cut.water`, `Cut._carry`): the light ones go with it, robots in the lee of something solid do not. Out of an open lane: `enemy:washed {enemy, pos, by}` and in the same tick `enemy:death` with `info.weapon 'washed'`. Against something solid 120, also `'washed'`. Heavy ones: 2.2 s off balance and shoved. They look up after 1.15 to 2.3 times their `reflex` after a shot, 0.6 of that for everybody else's paddles.
- **Rising water**: from 1.0 m the light ones float and are shorted out after `WASH.short` (`'drowned'`). `info.team` is `'player'` when the pound's or the race's `by` is. If it falls again in time they get up. Whoever has a way to the steps runs for it (`Cut.flee`), also 3.5 s before a drained pound goes back to its rest by itself. Heavy ones (`def.wades`) wade at half speed to 1.6 m and stand stalled (`stalled`) in more. Between 0.5 and 1 m the light ones walk at 0.6.
- **Barges**: `spawn(type, {platform: 'barge_4', pos?})`, `pos` in metres from the middle of its deck; the robot's `platform` is the section, `raft` says what it rides. It fights from its place and goes ashore when a quay lies level within 2.6 m and it has seen nobody for a while. The heavy ones stay aboard.
- **Entrances**: `climb` is out from under the surface over the coping, or all the way up from the bed when the pound is down; `drop` starts at the marker's `from`. A `stand` in view takes the nearest of either.
- **Legger**: `spawn('legger', {marker: <surface>})` (intro `surface`; on a pound that is down it gets up from the bed). `afloat`; `enemy:afloat {enemy, on, pos}`. Telegraph `aim`; `enemy:fire.weapon` `legger`, projectile `dart`, which is also the player's `info.weapon`. While its pound moves it stands still and shoots on. From a quay it goes into open water within about 8 m by itself. It never comes up onto a quay.
- **Diver**: `spawn('diver', {marker: <dive>})` (intro `dive`: the second of boiling starts at once), or on a bed. States `prowl, boil, rise, stalk, wind, fly, drag, reel, gaff, leave, plunge`, and `burst, swim` without air. `under`; `air` `'none' | 'on' | 'gone'`, `airAt` (the float, section space), `hole` (the edge it came up at). It stays out 10 to 15 s, within 6.5 m of the water, then goes back in and comes up at the dive marker or rungs nearest the player. The grapnel pulls towards the water behind it. The winch takes 60 (after the x2.5) and is then broken for good. Hits on the float are zone `float` and cost it no health. Telegraphs `boil` (`pos`), `heave`, `melee`; `enemy:fire.weapon` `diver`; player damage `diver` for gaff (24) and grapnel (6).
- Events new: `enemy:afloat, enemy:dive {stage: 'down' | 'bubbles' | 'up'}, enemy:hook {stage: 'throw' | 'haul' | 'snap'}, enemy:washed`. The chain ends without `snap` when time is up or the player is reeled in: `player:tether` says so.
- The lamp of a diver under water shows as a glow on the surface over it (`halo.js`), since the water itself cannot be looked through.
- Triangles: legger 9,559, diver 13,395; 2 draws each. The float and the hose are joints of the diver's own mesh.

**Test**: `npx vitest run tests/enemies.cut.test.js` (41, two minutes, with the real convoy and player modules).
**Differs from section 20**: a diver whose float is shot under water comes straight up where it is and lies there for its two seconds, then paddles to the nearest rungs. Bailiffs, registrars and adjusters are too broad for the steps of the graving dock and stay on their level, as the bulwark does.
**After integration.** The lamp of the nearest diver that is out of the water is a real one (`Cut._torch`, `render.canal.add`).
**Gaps.** Balance not played by hand; try first: `legger.dart.rest`, `diver.dry`, `diver.hook.rest`. Looked at in stills only, not in motion. Robots on a barge do not walk about on it. Nobody boards a barge by themselves. The race a Receiver lets loose on its own deck is felt if it is in `waters.races`, but nobody was tested on that deck while it is awash.
**Requests.** mission: leggers only on `surface` markers; on the dock's floor heavy ones from `dock_heavy*`, not from the quay. audio: `diver_hook` (the gaff) and `diver_float_pop` are played here, everything else follows from events. fx: the splashes of `enemy:dive` are yours; `splash_big` when a legger comes up is spawned here.

## Testing

`npx vitest run tests/enemies.yard.test.js` (24, part three), `tests/enemies.test.js` (39: every marker, a minute of 14 robots on every car and yard section, tokens, intros, damage, grids, cost about 0.6 ms a tick), `enemies.vesper`, `enemies.charge`, `enemies.parts`.

Look at them with `dev/play.html?shot&real=render,environment,enemies,fx,convoy&q=low&at=...` and `E.spawn` from `--eval` (section 10); for the yard call `convoy.setTrain(3)` first. The model viewer drops meshes of robots in software rendering, the game page does not.

## Known gaps

- Frame rate on a real GPU, and sound against animation, were not checked. No lower-detail meshes for distance.
- The bulwark and the coupler cannot vault, use stairs or duck. Robots do not change vehicle or yard section, not even through an open gate; they shoot across when they have a line. Unaware robots without a view of the player stay idle: use `alert()`.
- Balance was only tuned with scripted players and needs human hands. Try first: hook lead (`leadK`), `reflex`, how often pointsmen come. A player who strafes back and forth is rarely hooked.

## Requests

- Layout: marker `cast_3` (cast house) lies inside trough `slag_c1`; x -3.4 would be free.
