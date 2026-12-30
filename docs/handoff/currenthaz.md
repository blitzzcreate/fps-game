# The electric works (train 10): pans, bars, standpipes, motors

`src/convoy/current/`, the rules: `place.js` (plates as targets, strips and frames), `pans.js`, `pillars.js` (the pool of boxes), `bars.js` (breakers and the core's `Run`), `pipes.js`, `motors.js`, `crew.js` (robots that cannot look after themselves), `station.js` (dial, earthing switch), `marks.js` (frames, straight from `danger()`), `index.js` (`Current`, `danger`). The looks, which only read: `surface.js` (floors of the pans), `glow.js` (light in the bars), `gear.js` (everything that moves). Shapes, names and events are those of section 22 and of `src/stubs/current.js`; a test compares the two event by event. Everything changes in `convoy.onTick`, through `ctx.physics.current`. A reset or `convoy:train` puts all of it back. `src/convoy/index.js` did not need a change.

Model: `convoy/station_parts.glb` from `tools/blender/current/parts.py` (14k triangles; its header lists the nodes and their origins). Without it the boxes of the colliders stand in, with amber shapes on them.

## API beyond the stand-in
- A plate as a target: `kind: 'plate'`, `plate: 'breaker' | 'pipe'`, `of` (the bar or the standpipe itself), `panel`, `marker`, `aimPoint(out)`. Breakers answer in a ball of 0.32 m, standpipes in a box of 0.62 m.
- `bar.span`, `pipe.span`: seconds of the state that `t` counts down. `bar.from`: the plate that was shot, or the id of the pan the current came out of. `pan.from`: `[x, z]` of the standpipe that fills it, or null.
- `danger()` also lists a pan that is still flooding if a bar in it will be live when the brine is across (the stand-in does not). It is made anew after every change, not only once a tick.
- `by: 'charge'` makes a frame vitriol blue; amber is the player's, the usual red-orange everybody else's.

## Frames
Round every pan that is about to go live, with its own time (warning plus hops), and a strip 2 m wide (`VOLT.reach` on both sides) along every bar that is about to. They go when it arrives, or when it will not come any more. Over a trench the frame lies on the grating.

## The mask on the brine (`brine`, for render)
One mesh a section (`brine_<section>`, `userData.brine`), cells of 0.75 m. x runs in vertex by vertex from the standpipe (0.8 s), evenly from the drain and the rain, and goes down over 0.9 s after a pan was live and over 2 s when it soaks away. y runs up in 0.2 s and is the same all over the pan. z is 0.35 to 1 while a frame lies. w is metres to the nearest bar / 8 and may be over 1. The surface rises 3 cm from dry to wet, in a trench 27 cm, nearly to the grating. Written only while something changes.

## Looks
- Breaker: a round amber lamp in a slate disc with a copper rim, and a knife switch across it that stands off, goes home at the shot and comes off again when the bar is spent. Standpipe: a square board with a white border, a drop and two waves; the wheel on top goes round. Lamps are out when a shot would do nothing.
- The light runs from the plate (or the pan) through the bar in 0.14 s: a skin on the copper, a halo with arcs, and a strip on the ground as wide as the bar strikes. `COPPER` 0.80 and `OVER` 3.36 in `glow.js` are those of `tools/blender/station/stkit.py`.
- Shutters roll slat by slat into a hood; a motor on the wall, with its lead from the bar. The walkway lies in gallery 1 a finger under the floor and runs out from there.
- The earthing switch goes home in 0.28 s after `throw()`. The charge dial stands at `dial_charge`; the last fifth of its scale is blue.
- Frames of the pans: the sections' models bring theirs. From here come only those of the trenches, and all of them where a section has no model.

## Test, look
`npx vitest run tests/station.hazards.test.js` (16 tests, about a minute).
`node tools/shot.mjs page "/dev/play.html?shot&real=convoy,render,environment,fx&at=panfield:9,0.62,31&yaw=0.3" out.png --timeout 400`, in `--eval` `__game.ctx.convoyArt.bars.fire('panfield', 'b_p1', 'player')`, `__game.step(40)`, `__game.draw()`.
Looked at in stills with the real convoy (section art included), render, environment and fx: all four sections, bars and pans live and about to be, the chain of four, a trench, a pan flooding, both plates lit and out, the sluice, the hatch and the walkway half open, the dial. The three lessons of `panfield` in stills before the section art came, and with the real plates in the test.

**Not verified**: never seen moving, only stills, no GPU. The real robots, player, Charge and jumpers were not looked at together with this. With the section art: not the earthing switch thrown, the walkway from the side, rain. The biome was `pans` in every still, with the ordinary sky; `thunderhead` was not looked at.

**Cost**: gear 19k to 38k triangles a section in two draws, brine 2.4k to 5.8k in one, light one while something is live. Nothing was measured on a GPU.

**Known gaps.** Two shots into the same pan a moment apart share one frame. Pans that a jumper's lead makes live get no frame from here. The hum of a bar and corona on the insulators are sound, fx and `stationart.js`.

## Requests to the lead
- `src/convoy/palette.js`, line 8: `MAX = 224`. With every module real 223 slots are taken (counted in Node with the models of today), and one more paint anywhere comes out in the colours of slot 0 with `palette full` in the console. The index is a byte: please make it 255. This module defines no paint of its own for that reason.
- `tests/convoy10.test.js`, line 28: `A.crust(1, 2)` should be `A.crust(1)`, or wait two seconds before it looks at `crust.v`. `crystalart.js` takes its two seconds, the stand-in does not. It is the only failure in that file with the real convoy.

## To the others
- **section art**: in `q=low` the grating of trench `y1` shimmers magenta towards the edge of the picture, also when the pan is dry.
- **charge**: `bars.fire('beds', id, 'charge')`, `bars.lock`, `pans.rain` and `pans.pillar` are those of the stand-in. The frames come by themselves.
- **enemies**: with `grounds` set nothing here touches a robot.
