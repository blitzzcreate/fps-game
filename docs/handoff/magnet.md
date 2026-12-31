# The Lodestar (train 12): coils, scrap, plating, robots pinned, the compass

**Rules**, `src/convoy/magnet/`: `rules.js` joins `place.js` (plates as targets, who is where, marks), `coils.js` (the clock), `scrap.js` (steel and heaps), `crew.js` (robots that cannot look after themselves), and holds `danger()` and the compass. `index.js` adds `marks.js` (lanes and rings on the floor) and `gear.js` (looks) and is what `src/convoy/index.js` knows as `Magnet`. **`src/stubs/magnet.js` runs the same `rules.js`**, with boxes and no marks: the two cannot mean different things. Everything changes in `convoy.onTick`, through `ctx.physics.magnet`. A reset or `convoy:train` puts all of it back.
**Looks**, which only read: `gear.js` (housings, windings, stanchions, plates, glare), `skins.js` (live plating), `bag.js` (turned, chamfered, riveted geometry with wear masks), `mat.js` (paints `M_magnet_*`). No model file: it is made in `build()`, so nothing is fetched and `core/parts.js` needs no row.

## API beyond the contract
- A piece of scrap: `state` is `lying | warn | flying | held | falling | heap | back | lying`. `at` is its middle on its platform in every state (in a heap: the middle of the heap, the same for all of them; held: the middle of the face). `warn`: its coil is about to take it, only from where it lies; one that is taken out of a heap stays `heap` until it flies. `back`: on the winch for `MAGNET.back` (4 s), up, across and down; it hangs over its place as long as somebody stands there.
- A coil: `blink` (on, and lets go within `MAGNET.blink`, 1.2 s), `span` (seconds of the state that `t` counts down), `dead` (it was cut), `heap` (collider).
- New events: `coil:blink {platform, coil, time, by, plating: [ids], pos}` once a run before it lets go by itself; `scrap:back {platform, scrap, time, pos}`. `enemy:pinned` has `platform` too. `coil:ping` comes once for a shot of pellets.
- `danger()`: entries have `coil`; a lane also `line` and `r` (it goes up and down: use them, not `rect`, to know whether somebody is hit). Plating is listed while it blinks.
- A plate as a target: `kind: 'plate'`, `plate: 'coil' | 'cut'`, `of` (the coil), `panel`, `marker`, `aimPoint(out)`. Round: a ball of 0.28 m; square: a box of 0.5 m.
- **Marks are drawn here** (`telegraph_strip` under a piece as far as its underside is lower than 1.9 m, `telegraph_circle` at the foot of a coil that lets go): amber for `by: 'player'`, lodestone for `'lift'`, else red-orange. Whoever fires a coil need not draw anything.
- `coils.clear()` alone also lets go of what is up; for a fresh start call `scrap.clear()` as well.

## Decided
- `MAGNET.bend` 0.3 -> **0.38**: past the coaming the window of aim is about 0.15 rad wide from where one stands, all four of the crew can be hit and fewer shots end in the coil. From 0.4 on `tests/magnet.test.js` (brass, a straight shot) fails. Nothing else in `MAGNET` was changed.
- Steel strikes a body, feet to head along the player's own up, once while a coil runs and once when it lets go, however many pieces there are.
- A box never comes to be where somebody stands: lying scrap and heaps wait until they are 0.42 m clear of it, and the winch waits too.
- Violet is only ever light. When off, plating is told from other steel by its cold grey sheets and the yellow and black edge; that edge is where one can walk.
- Stanchions are drawn here, 1 cm fatter than their collider, so a second one in the section's model does no harm.

## Test, look
`npx vitest run tests/lodestar.hazards.test.js tests/convoy12.test.js tests/magnet.test.js --maxWorkers=1`. The first has "nobody is ever stuck": the real player at the foot of every coil when it lets go, on top of every piece when it flies, in its place when it comes back, on nine points of every plate when it is cut, and along the way without coils while all of them go on and off.
`node tools/shot.mjs page "/dev/play.html?shot&real=convoy,render,environment,fx&q=low&at=afterdeck:3,0.62,-10.5" out.png --timeout 900`, in `--eval` `const {ctx} = __game`, `ctx.convoyArt.coils.fire('afterdeck', 'a_walk', 'player'); __game.step(100); __game.draw()`. It wants the real environment: with its stand-in nothing solid of the ship is seen.
Looked at in stills with the real art, render, environment and fx: the three coils of the after deck, both plates lit and dark, `a_wall`, `w_side`, `m_l1` live, a deck coil at rest, lanes of the player and of the Lift.

**Cost.** A section: one draw for all its steel (15 to 60k triangles), one for each shape of plate, one or two for the windings, one for live plating; one draw of glare for the whole ship. No new lights.

**Not verified.** Only stills at low quality, no GPU: nothing seen moving, the blink before a coil lets go and the winch only in numbers. The cable tank and a live deckhead were not looked at. Not played with the finished Lift or the finished robots.

**Known gaps**
- The robots here are only a fallback for as long as `enemies.steel` is not set; `vuln` (x2 while pinned) does nothing to the real ones, they have to do that themselves.
- A piece on the winch passes through whatever is in its way (the edge of the tween deck for `w_s3`), and has no box until it lies.
- The crate of `a_bend` (`a_s4`) flies along behind the coaming, a hand's breadth past the crew there: whoever steps out into its lane is hit.
- A coil that is fired by a script for less than `MAGNET.blink` does not blink.

**Requests**
- **lead**: `npm run layout`: `bend` in `tools/blender/layout.json` is still the old one (nothing reads it, the file is not mine).
- **fx, audio**: `coil:blink` and `scrap:back` are new and have no sound yet (a rising stutter; a winch). fx need not draw lanes or the ring under a heap.
- **enemies**: `danger()` lanes: go by `line` and `r`. **lift**: `coils.fire(id, n, 'lift')` marks its lanes in violet by itself.
