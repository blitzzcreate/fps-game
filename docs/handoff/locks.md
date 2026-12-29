# The Cut (train 8): water works

`src/convoy/water/`: `place.js` (plates as targets, strips, putting the player aside), `pounds.js` (levels, barges, `Leaf`), `gates.js` (plates, races, robots that do not float by themselves, `danger`), `works.js` (pumps, capstan), `index.js` (`Water`); these are the rules. `surface.js` (every sheet of water, foam, falls, the wet line) and `gear.js` + `mat.js` (what is iron and oak) only look. Shapes, names and events are those of section 20 and of `src/stubs/water.js`; a test compares the two, event by event. Every level, race, leaf and barge changes in `convoy.onTick`. A reset or `convoy:train` puts all of it back.

Model: `convoy/lock_parts.glb` from `tools/blender/lock/parts.py` (27k triangles in all; the header lists the nodes and their origins). Without it plain boxes stand in.

## What to read
- **plates** (`gate.panels[i]`, combat targets): `kind: 'plate'`, `gate` (the gate itself), `panel` (marker name), `aimPoint(out)`. `gates.lit(gate, panel)`: does its lamp burn, would a shot open it.
- **gates**: `seconds` (how long its race runs), `top` (height on the platform of the running water in a by-wash, null when the lane lies in a pound), `strips`. `danger(platform)` is made once a tick: the same array until the next one, so do not keep it.
- **pounds**: `wet`, `damp`: the walls are wet up to `wet`, by `damp` (1 just now, 0 after 40 s).
- **pumps**: `to`, `rate` beside `level`. The dial has a red quarter from 0.75 up.
- **water mesh**: `water_<section>`, one a section, `userData.water`. A grid of about 1 m, attributes `position`, `normal`, `uv` (metres), `foam`: x foam, y metres to stone / 4, zw flow / 12 m/s. Written only while something moves.

## Looks
- By-washes hold a film of 0.1 m; a race fills them to `top` behind a front of 14 m/s and goes over the edge as a thrown sheet. That of `w1` comes over the planks of the swing bridge. In a pound the race is a swell of half a metre at the mouth, always lower than a barge's deck; in a pound that drains it is only foam, and in the harbour's channel the water slopes down to `environment.sea`.
- The strip lies on the water of the pound, on the floor of a by-wash, and on any plank walk the race comes over. Amber for the player, starboard green for `by: 'receiver'`, the usual red-orange for everybody else.
- Leaves come in pairs, hung in the gateway, and open upstream; the sea gate opens out to sea, held by the chain of the capstan. `leaf_d2` is a sluice and goes up into the wall. `leaf_w1` never opens and leaks while `w2` is down.
- A lamp goes out when the gate is locked, that plate is dead, the paddle is spent or the race runs. It flickers in the warning.
- Whatever moves is plain wear material: the lamps shine on it live, through the field in `src/render/canal.js`. Nothing is baked into it but its own occlusion.

## Differs, and why
- `Water.build()` is called before `lamps.build()`, for the glare of the plates (the lead wired it).
- A leaf that shuts puts the player on the nearer side that has room; the stand-in does not look.
- All paddle gear is drawn here, the housings too, also the dial `gauge_d1` and the delivery pipes of the pumps up to the roof.

## Test, look
`npx vitest run tests/cut.hazards.test.js` (10 tests, about 40 s). `tests/convoy8.test.js` is unchanged and green; run once from a scratch copy with the real convoy in every boot it is green too, 29 of 29.
To look: `/dev/play.html?shot&stub=enemies,player,weapons,ui,audio,mission,receiver&at=flight:cp_flight`, then `setBiome('cut', 0)`, `setWeather('midnight', 0)`, `__game.ctx.convoyArt.gates.open('flight', 'f1', 'player')`, `__game.step(75)`, `__game.draw()`.
Looked at in stills with the real render, environment, fx, canal and barge art as they stood that day: `w2` full, running and empty; `w1` in its warning and running over the bridge; `f1` into `f2` and its open leaves; the tail race `c3`; the dock flooding (blockout), empty, the culvert, the hall with the pumps running, the dial; the harbour high, running and low, the capstan before and after.

**Not verified**: never seen moving, only stills. No GPU. The sweat on the pipes was made smaller after the last close look at it, the falls outside the walls have not been looked at from outside, nor has `gauge_d1`.

**After integration.** `convoyArt.update` during the race in the harbour: 1.4 to 1.7 ms on average, 6 at worst, with every module real in Node on a quiet machine. `FRONT` and `ENDS` come from `WASH`.

**Known gaps**: open leaves are not solid (they stand at the edges of the steps; one can walk through them from the side). The balance beams do not move with the leaves, they are colliders. The wet line lies 2.5 cm before the wall: stone that stands out further covers it.

**Requests**
- **mission, environment**: the tide has to be out (`environment.tide(0)`) before the sea gate opens in the fight and at the capstan. With the sea high the water outside stands 4 m over the bed and slopes *in*.
- **fx**: `pound_swirl` covers a whole pound with white marbling and draws a rim across the mouth of the harbour's channel, where there is no wall; in the dock it showed as thin white squiggles. Softer, and open at `def.channel`, would do.
- **render**: foam in a race shows a dotted pattern at a glancing angle from about 15 m.
- **receiver**: `gates.open('harbour', 'h_sea', 'receiver')` gives the green strip.
