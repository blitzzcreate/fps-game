# Enemies: handoff

Eight robots with models, procedural animation, behaviour, deaths and tests. `src/enemies/**`, `tools/blender/robots/**`, `public/assets/models/robots/*.glb`, `tests/enemies.test.js`, `tests/enemies.vesper.test.js`.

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

Numbers live in `types.js`. Difficulty scales health, spread, reaction, pauses and the attack budget.

## API (as in the contract, plus)

- `spawn(type, {platform, marker | pos, ry, tag, intro, delay})`. `count` includes delayed ones. `marker` may be a name or a marker object. Positions are platform-local.
- **Entrances.** `stand` at a marker the player is looking at (within 48 m, clear line, not in a cutscene or in the first 1.2 s of a run) turns into `drop`, or `climb` where something is overhead, so nobody pops into view. Spawns with `pos` are never changed. `climb` works with any marker: they come over the side rail nearest to it. Lancers unfold from the floor. Wasps always `fly`; a marker at deck height is raised.
- Enemy object: `type, tag, alive, health, maxHealth, platform, pos` (local), `yaw, root, target, st` (state), `mode` (`wait, intro, live, dying, dead`), `rig.node(name)`.
- `target.center.y` and `target.aimPoint` follow the stance. **The gantry relies on this** to see who has ducked (below 0.7 fits under the load). A test runs the real gantry over them.
- `alert(pos, radius = 60)`; without `pos` everybody. Gunfire within 46 m, explosions within 40 m, hits and a mate falling wake them too.
- `enemies.system`: `director` (attack tokens), `navs`, `covers(platform)`, `wrecks`, for debugging.
- `info.type === 'script'` marks kills by the mission or by a vehicle that was hidden.
- Telegraph kinds: `aim, melee, leap, bite, cannon, charge, slam, laser`. `enemy:fire.weapon`: `drudge, wasp, bulwark, lancer`. Skitter leaps and bites, the claw swing and the slam play their sounds directly.
- Lancer shots are `combat.hitscan({weapon: 'lancer'})`, because FX draws its tracer; the player's `info.weapon` is `bolt, heavybolt, lancer, jaws, claw, charge, slam`.

## How it works

- `nav.js`: colliders become plain shapes; a 0.5 m grid with up to 4 floors per column, three body sizes, fences on unguarded edges, vault links (covers, crates, trench, the broken deck for skitters). Moved doors and barrels change it on the spot. Grids are made in up to 200 small portions, 5 per tick, starting on the title screen (about 3 s for all vehicles). `addCollider` or switching solid scenery later redoes that grid the same way in under a second; bodies collide with it at once. Portions are counted, not timed, so runs stay repeatable.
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
- Flyers (`types.js` `flies`) rise over whatever is between them and where they want to go.
- Tokens: `flame` (2 at once, 1.2 each), `lob` (1, 1.1); menders need none. Triangles: stoker 13.7k, thumper 9.3k, mender 4.3k; 2 draws each.
- **Gaps.** The stoker is as wide as a doorway but uses the grid of the drudge, so its shoulders can brush a post. A mender whose robots are all gone just keeps its distance. Balance is untested by hand.

## Testing

`npx vitest run tests/enemies.test.js` (31 tests) covers every marker of every platform, one minute of 14 robots on each car (nobody leaves the deck, walks through walls or exceeds the tokens), intros, damage, dismemberment, the shield, telegraph times, the gantry, background grids, recycling and the update cost (median about 0.3 ms for 14 robots here).

Look at them: `node tools/shot.mjs page "/dev/play.html?shot&real=render,environment,enemies,fx,convoy&q=low&at=tail:cp_tail_mid" out.png --eval "const E=__game.ctx.enemies; E.clear(); E.spawn('drudge',{platform:'tail',marker:'tail_b_1'}); __game.step(120); __game.draw()"`

## Known gaps

- Frame rate on a real GPU, and sound against animation, could not be checked here (software rendering, muted). All robots are drawn once under the menu to compile their shaders before the first fight; whether that removes every hitch needs a real GPU.
- No lower-detail meshes for distance. 14 robots add 56 draw calls and 456k triangles including shadows (gun deck, high quality: 190 calls and 1.25M in total).
- Robots do not change vehicle. If the player leaves, they shoot across when they have a line.
- The bulwark can not vault or use stairs, so it holds its part of the crane car and the refinery floor. It can not duck under the gantry load either; the others do, unless they are staggered.
- Balance was only tuned with a scripted player that strafes in the open and never hides: about 30% of shots hit it and it takes 0-12 damage per second on normal. In the two hardest fights (refinery heavy, gun deck) one run in six dealt over 100 damage within 3 s. It needs human hands.
- The rifle drum does not leave the gun when a drudge reloads; only the arm goes through the motions.

## Requests

- Layout: marker `cast_3` (cast house) lies inside trough `slag_c1`; x -3.4 would be free.
- Audio: stop `stoker_flame_loop` on `enemy:flame {on: false}`; now it runs on for the planned time when a stoker is staggered.
- FX: nothing blocking. The soft white ring of `shockwave` finishes in 0.42 s; the slam hits at the ring's edge over 0.5 s, so keep them close if one changes.
