# The minster (train 11): stones, spouts, awnings, loads; Basin Nine washed and on the mirror

**Rules**, `src/convoy/rain/` (behind `Rain`, `index.js`): `place.js` (plates as targets, who is where, rings and frames), `stones.js`, `spouts.js`, `awnings.js`, `loads.js`, `crew.js` (robots that cannot look after themselves), `minster.js` (dial, altar), `marks.js` (marks, straight from `danger()`). Everything changes in `convoy.onTick`, through `ctx.physics.melt`. Names, shapes and events are those of section 23 and of `src/stubs/melt.js`; a test compares the two event by event. A reset or `convoy:train` puts all of it back.
**Looks**, which only read: `src/convoy/rain/gear.js` (plates, gargoyles, awnings, bells and saints, rain dial, penny balance), `src/convoy/stoneart.js` (`StoneLook`: all stones), `src/convoy/stonetown.js` (`Basin`: the town). The falling water, its foot and all splinters are `src/fx`'s, on the events.

## API beyond the stand-in
- A plate as a target: `kind: 'plate'`, `plate: 'spout' | 'awning'`, `of` (the spout or awning itself, not its id), `panel`, `marker`, `aimPoint(out)`. Round ones answer in a ball of 0.32 m, square ones in a box of 0.62 m.
- `stones.left(stone)`: seconds until it has gone as things stand, Infinity if nothing wears it. `spout.span`, `awning.span`: seconds of the state that `t` counts down. `awning.torn`.
- `danger()` is made anew after every change, not only once a tick.
- Marks: a ring where a stream comes (it stays, plain, while the stream runs), a frame in every slab it will take, a ring under every load that will fall. Amber for `by: 'player'`, sovereign gold for `'crown'`, else the usual red-orange. Whoever runs a spout need not draw anything.
- `stoneArt.look.draws`: draws the stones cost now, without shadows.

## Models (all load with part eleven)
- `convoy/stones.glb` (`tools/blender/stones/stones.py`, 34k triangles in 30 nodes `<shape>_<stage>`, sizes in the extras): wall, screen, pier, tall (monuments), tomb, head, boss (over a bell), bracket (under a saint), slab, each `whole | worn | thin`; `stump_gone`, `slab_crack` (its last 0.6 s), `slab_gone` (rim and the heap in the crypt). `shapeOf()` in `stoneart.js` says which stone gets which and how it is turned. Another size of stone needs nothing; another kind a line there.
- `convoy/stones_gear.glb` (`gear.py`, header lists nodes and origins), `convoy/stones_town.glb` (`town.py`). Three new paints in the palette: `M_r_lead`, `M_r_granite`, `M_r_pale` (`rain/mat.js`).
- One `InstancedMesh` a node for the whole minster, filled with the stones of the sections in sight (`minsterart.js` says which: `art.full`). A change of stage is a line in another list, no geometry is made. Written only while something changes.
- What holds an awning up is the table `HOLD` in `gear.js`: change it with the layout.

## Basin Nine (train 4, on top of `breakfast(true)`)
- `washed(v, seconds)`: 0 as it was left, 1 gone. Eleven heaps with shovels (`HEAPS`), a step at the front of the bandstand, a long board on two sawn blocks beside the canteen table (it sags on the one that goes first), the empty salt cellar on the table, white runnels. Seen from the first call until breakfast is cleared, a reset or another train. The board is at halt x -3.45, z 23.9 to 25.8.
- `mirror(on)`: water in the street of all four sections (`WATER.street`, material `puddle`), and the table with two chairs and a lamp on the flats, seven of the halt's people round it. They are then missing in the street (so is the steam of the coffee). It is a cut, no fade. Wants `setBiome('mirror')` and `clear_evening` from the script.
  - **`convoyArt.mirror.table`** = `{x: 285, y: 0, z: -61}` (world), the ground under the middle of the table; its top is at 0.79, the lamp at 0.94. (It stood at -46, 96 first: with the real environment that is a side street between houses. Moved by the mission.)
  - **`convoyArt.mirror.cam`** = `{pos: [290.6, 1.6, -61.6], look: [279.3, 1.5, -63.3], fov: 54}`: the table in front, nobody on this side of it, the whole east front of Basin Nine behind it and the sun over the roofs. The last shot of the game begins there and goes back along +x to about 318.

## Test, look
`npx vitest run tests/minster.hazards.test.js tests/stones.art.test.js` (30 tests, half a minute).
`node tools/shot.mjs page "/dev/play.html?shot&real=convoy,render,environment,fx&at=nave:2,0.62,30&yaw=0.1" out.png --timeout 400`, in `--eval` `ctx.environment.setBiome('minster', 0); ctx.environment.setWeather('steady', 0)`, `convoyArt.spouts.run('nave', 'g_n1', 'player')`, `__game.step(90)`, `__game.draw()`.
Looked at in stills with the real section art, render, environment and fx: `close` (whole and melted, the awning over the causeway, the drain), `nave` (all four stages, a stream over two bays, a saint creaking, the crypt), `chapter` (bells hung and down, the dial, the awning), `crossing` (an awning under the Crown's stream, saints, the penny balance), the street at 0, 0.5 and 1, the mirror from four sides.

**Cost.** Stones: at most 24 draws, one material; 30 to 60k triangles in a section as laid. Gear: two draws a section, 19 to 69k triangles (the nave most: plates and gargoyles). Marks are `src/fx`'s. Nothing measured on a GPU.

**Not verified.** Never seen moving, only stills, no GPU. Vergers, masons and the Crown were not looked at together with this. The shadow a slab stops throwing when it goes was not looked at.

**Known gaps**
- While a stone slumps (its last half second) its box is still the thin one: bullets stop where one sees less than that.
- A bell on its way up on the chain has no collider until it hangs; it counts as hung from the first moment, as in the stand-in.
- One chain a section: if two loads go up at once, only one has it.
- The waist of a thin tomb or monument is up to 0.2 m inside its box.
- Awnings in the crossing are held by beams from the side walls that nothing collides with (y 9.1); the Crown can hang through them.
- Without a real `fx` module there is no falling water, only the ring.

## Requests
- **art**: the saints of the crossing (`x_k1..4`, y 15.2 to 16) stand on brackets whose backs are at z 16.6 and -12.6 of the section: something of iron or granite has to carry them there. The rain dial at `dial_rain` is mine, 1.12 m across.
- **mission**: `mirror(true)` takes seven people and the coffee's steam out of the street of the halt; do not cut back to the canteen in that state. Have the player put in `halt` (`m.put('halt', ...)`) before the shot: in a still taken with the player still in the minster the outer walls of the town were missing; with the player in the halt they are there.
