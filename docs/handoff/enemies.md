# Enemies: handoff

Five robots with models, procedural animation, behaviour, deaths and tests. `src/enemies/**`, `tools/blender/robots/**`, `public/assets/models/robots/*.glb`, `tests/enemies.test.js`.

## Who is who

| type | health | attacks (telegraph) | how to beat it |
|---|---|---|---|
| `drudge` | 90, head x2.2, limbs x0.7 | 3-5 bolts at 45 m/s from cover (0.3-0.45 s), suppressing fire at your last position, gripper swing (0.42 s) | shoot it while it peeks; grenades flush it out; shoot off the gun arm and it charges with the claw |
| `skitter` | 35 | leap (crouch and screech 0.42-0.56 s), bite (0.24 s) | step aside, slide under, dash through, or hit it in the air |
| `bulwark` | 420, body x0.6, core x3, shield blocks | 2 shells (0.75 s), charge down a marked lane (0.9 s), slam with a ring to jump over (0.82 s) | flank: it turns at 72 deg/s; cell on its back opens when it reloads (every 4 shells) and slams; a longbow hit staggers it even on the shield; it stuns itself on walls |
| `wasp` | 45 | bursts of 4-6 (0.42 s) | it dodges when you hold your aim on it; falls spinning and explodes |
| `lancer` | 110, eye x2, cell x2.5 (explodes) | laser 1.3 s, direction locked for the last 0.32 s, then a hitscan shot (42) | break the line, or move late |

Numbers live in `types.js`. Difficulty scales health, spread, reaction, pauses and the attack budget.

## API (as in the contract, plus)

- `spawn(type, {platform, marker | pos, ry, tag, intro, delay})`. `count` includes delayed ones. `marker` may be a name or a marker object. Positions are platform-local.
- **Entrances.** `stand` at a marker the player is looking at (within 48 m, clear line, not in a cutscene or in the first 1.2 s of a run) turns into `drop`, or `climb` where something is overhead, so nobody pops into view. Spawns with `pos` are never changed. `climb` works with any marker: they come over the side rail nearest to it. Lancers unfold from the floor. Wasps always `fly`; a marker at deck height is raised.
- Enemy object: `type, tag, alive, health, maxHealth, platform, pos` (local), `yaw, root, target, st` (state), `mode` (`wait, intro, live, dying, dead`), `rig.node(name)`.
- `alert(pos, radius = 60)`; without `pos` everybody. Gunfire within 46 m, explosions, hits and a mate falling wake them too.
- `enemies.system`: `director` (attack tokens), `navs`, `covers(platform)`, `wrecks`, for debugging.
- `info.type === 'script'` marks kills by the mission or by a vehicle that was hidden.
- Telegraph kinds: `aim, melee, leap, bite, cannon, charge, slam, laser`. `enemy:fire.weapon`: `drudge, wasp, bulwark, lancer`. Skitter leaps and bites, the claw swing and the slam play their sounds directly.
- Lancer shots are `combat.hitscan({weapon: 'lancer'})`, because FX draws its tracer; the player's `info.weapon` is `bolt, heavybolt, lancer, jaws, claw, charge, slam`.

## How it works

- `nav.js`: colliders become plain shapes; a 0.5 m grid with up to 4 floors per column, three body sizes, fences on unguarded edges, vault links (covers, crates, trench, the broken deck for skitters). Doors, barrels and moved colliders update it by themselves; new static colliders rebuild it (4-25 ms).
- `cover.js`, `director.js`: shared list of hiding spots re-tested against the player's eye; attack budget 3.5 on normal (rifle 1, air 0.8, melee 0.9, heavy 1.5, snipe 1.2), longer waits off screen, a pause after heavy damage to the player.
- `biped.js`, `crawler.js`: feet are planted in platform space, legs solved with IK, torso on springs. `rig.js`: one skinned mesh per robot and one for its decals.
- `wreck.js`: position-based rigid bodies drive the same bones after death or when an arm comes off. At most 7 wrecks stay; light parts blow off towards +Z.
- `materials.js`: one material per robot, surfaces picked per vertex (`palette.json`); soot, eight bullet marks that glow and cool, eye, lamps and core per robot. No lights are used.
- `joints.json` is shared by the models, the runtime and the placeholders (used when a GLB is missing).
- Models: `tools/blender/run.sh tools/blender/robots/<type>.py`. `robo.py` strips hidden faces, bakes occlusion and folds all materials into the palette. Triangles: drudge 13.8k, skitter 8.1k, bulwark 13.5k, wasp 4.0k, lancer 8.7k; 2 draws each (4 with shadows).

## Testing

`npx vitest run tests/enemies.test.js` covers every marker of every platform, one minute of 14 robots on each car (nobody leaves the deck, walks through walls or exceeds the tokens), intros, damage, dismemberment, the shield, telegraph times, recycling and the update cost (median about 0.3 ms for 14 robots on this machine).

Look at them: `node tools/shot.mjs page "/dev/play.html?shot&real=render,environment,enemies,fx,convoy&q=low&at=tail:cp_tail_mid" out.png --eval "const E=__game.ctx.enemies; E.clear(); E.spawn('drudge',{platform:'tail',marker:'tail_b_1'}); __game.step(120); __game.draw()"`

## Known gaps

- Frame rate on a real GPU and sound against animation could not be checked here (software rendering, muted). All robots are drawn once under the menu to compile their shaders before the first fight.
- No lower-detail meshes for distance. 14 robots add about 56 draw calls and 420k triangles including shadows.
- Robots do not change vehicle. If the player leaves, they shoot across when they have a line.
- The bulwark can not vault or use stairs, so it holds its part of the crane car and the refinery floor. It is the only one the gantry load hits; the others duck.
- Balance was tuned with a scripted player (30% of bolts hit a strafing target, 4-7 damage per second in the open against 3-5 robots). It needs human hands.

## Requests

- FX: nothing blocking. The soft white ring of `shockwave` finishes in 0.42 s; the slam hits at the ring's edge over 0.5 s, so keep them close if one changes.
