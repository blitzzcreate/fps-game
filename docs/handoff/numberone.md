# Number One

Module `src/numberone` (`ctx.numberone`), model `numberone/numberone.glb` (169.5k triangles, 6 materials: chocks, rail, cowl, shearer, booms, lamps, bell, pumps, eight blocks). The boss of part six, on foot, with the guns, the roof and the lamp. Same shape as the Chairman's API and tests.

## The fight
1. **Standing order.** Main on, cowl shut. The shearer runs up and down; at the left end pump 1 lifts its lid for 3 s, at the right end pumps 2 and 3 in turn (an end whose pump is scrap opens another). A pump has 520 hit points, or one fall on its bay. As soon as the first bay goes it locks the props of the others (15 s, after the second 18 s) and lets them go one bay at a time for 7 s. Blocks stay as cover (eight at most) until phase 2. The gate belt runs in with drudges; reversed by the player, it is left alone for 10 s, then set back. Shotfirers after the first pump, a hewer after the second.
2. **Robbing.** Main out. Fallen bays are set again (three bells). The booms take turns: one goes into a pillar and sticks 4 s with slew and knuckle open (700 each) while two bays round the pillar come down; the other goes for the player. The bay over the stuck boom it leaves alone: that one is the player's. Dropped on it: a quarter off both housings, open for good.
3. **Last shift.** The cowl drops into its slot, the drum (1800, a third at most per opening) stands in the middle. Two patterns, then it chokes 5 s. King prop dropped while it is not staggered: 6.5 s at once. It is set again after the choke and stays locked 13 s; it is also locked while the drum is open, so that nobody wastes it by shooting past it.
Death 10.2 s: drum runs down, chocks sink 0.1 m at 3 s, belts off, boom lamps from 5.6, the big one at 8.7 with `pit_die`.
After a death everything broken stays broken and the rest keeps its damage; `run:start` forgets that.

**The dark, phase 3**: rows of falling roof cannot be read in the dark. So the main is on during every pattern and goes out only while the drum is choked, when the drum gives light (tested).

| attack (`name`) | way out | damage (normal), `info.weapon` |
|---|---|---|
| `blocks` (circles, fixed 0.7 to 1.1 s before; a slab off the roof where a pillar, a prop or a low roof is in the way) | keep moving | 22, `numberone_block` |
| `strike` (boom along a lane, fixed 0.7 s before; without its lamp x1.35 slower, 3.4 m wide) | step out, or a pillar between you and the boom | 28, `numberone_boom` |
| `sweep` (strip, 0.55 m high) | jump, step off, other level | 24, `numberone_sweep` |
| `rob` (`boom, pillar, over, bays`) | leave the two marked bays | 35, `roof` (hazards) |
| `rows` (`gap`, `bay`) | the one bay left standing, or a gap in the circles | 35 `roof`, 22 `numberone_block` |
| `fan` (lanes out of the drum, one missing; `gap`) | the gap, or behind a pillar | 24, `numberone_spray` |
| `feed` | reverse the belt | |

## What it knows
With the player lit, shooting, or with the lamp on it sees them anywhere. In the dark only where one of its lamps falls on them; otherwise everything goes where it last saw them, and the beams search in a widening circle. `lamps.lost`, event `numberone:sight {seen, pos}`.

## API, as section 18, plus
- `park()`, `enter({seconds, horn})`, `start(phase)`, `wreck()`, `reset()`, `awake`, `reached`, `open`, `drumLeft`, `pumps`, `housings` `{hp, max, alive, open, free}`, `lamps.by.crown|lamp_l|lamp_r`, `stuck {l, r}` (the bay over a stuck boom), `locks`, `temper` 0..3.
- `rig.at(name)`: `pump_1..3, slew_l|r, knuckle_l|r, drum, lamp_l|r, eyes, center, horn, mouth, under, tip_l|r` or any joint of `rig.json`.
- Until `start` the props of `p1..p3` and `k` are locked.
- Tuning: `sandbox(phase)`, then `attack(name | 'choke' | 'volley', opts)`. Hit points: `HP` in `index.js`.

## Events
`numberone:start, phase, hurt, stagger, dying, dead, part` (parts, `lamp_l|r`, `drum_1`, `drum_2`), `attack {name, stage, time, pos, ...}` (names above, `choke {cause: 'pattern' | 'roof'}`, `rage`).
New: `numberone:open {name, on, time, pos}` "shoot now" (Infinity: for good), `numberone:lock {bay, on, pos}`, `numberone:sight`.
`numberone:bells {count, pattern, id, pos}`: `id` is the line in `script.json` (`pit_boss_1..3, pit_p1, pit_p2, pit_die`), or `raise` [3] whenever it sets roof again, `lower` [2] whenever it brings roof down, `rage`.
**No bell is played here**, only the event is sent.
Spawned here: marks (carbide white; not those of bays), `lamp_beam`, `drum_sparks`, `drum_choke`, `block_land`, projectile `block`, `chip_spray`, `fall_cut`, `fall_slump`, `pump_burst`, `housing_burst`, `lamp_break`. Lamps hang with `ctx.render.pit`.
Sounds played here: `numberone_loop, _shearer_loop, _cut_loop, _servo, _block, _choke, _cowl_off, _booms_dead`, `roof_tick`, `roof_creak`. The rest is for audio to answer.

## For the ending
At `numberone:dead` (or after `wreck()`): `dead` true, cowl gone, belts stopped, main on, nothing left that hurts; the way from the room to `signal` is walked in a test. The wire, its prompt and `bell.pull()` are the mission's.

## Tests
`npx vitest run tests/numberone.fight.test.js tests/numberone.dodge.test.js` (29, under a minute). `HP_PILOT=normal HP_RUNS=3 npx vitest run tests/numberone.balance.test.js --reporter=verbose` for the lengths; player in `tests/numberone.player.js`.
Real movement, 0.3 s reaction, carbine only, real pit and robots; seconds in the phase, retries included, three runs each:

| | phase 1 | phase 2 | phase 3 | all | deaths in runs |
|---|---|---|---|---|---|
| story, roof / guns | 26 / 37 | 36 / 64 | 45-148 / 91 | 107-211 / 192 | 0 / 0 |
| normal, roof / guns | 30 / 51 | 37 / 79 | 82-135 / 80-134 | 150-202 / 210-264 | 0 / 0 |
| hard, roof / guns | 42 / 62 | 39 / 80-82 | 162-235 / 141-324 | 244-317 / 283-467 | 3 / 6 |

## Model
`tools/blender/run.sh tools/blender/numberone/numberone.py` (`--fast` skips the occlusion bake). The lamp material tells its parts apart by rest position: move a lamp and its rule in `materials.js` has to move too.

## Differs, gaps
- Section 18 gives no length for the fight. The yardstick was the Chairman (201-277 s on normal).
- The main does not flicker during patterns (above). `fan` is an addition to the patterns.
- `shearer` is made shallower at start, so that shots get at the drum in front of it.
- Never played by a person or run on a GPU, sounds not listened to. The scripted player always jumps in time and never uses the dark.
- Phases 1 and 2 play out almost the same every time for the scripted player.
- Booms pass through props and robots; limp ones hang in the way of nobody but can be walked through.

## Requests
- **mission**: `start(phase)` after `run:respawn`, not `run:start`. `pit_p3` is not rung by the fight; the mission says it itself.
- **ui**: `numberone:sight` can drive "they have lost you"; `raise` and `lower` have no line in the script.
