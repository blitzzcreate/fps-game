# The ice works (train 9): sheets, plates, hoppers

`src/convoy/ice/`: `place.js` (plates as targets, frames and circles), `sheets.js` (ice, water, holes, grit), `colds.js`, `hoppers.js` (and their chain, and heaps), `crew.js` (robots that cannot look after themselves, who stands under a load), `plant.js` (dial, stop valve), `index.js` (`Ice`, `danger`); these are the rules. `surface.js` (every sheet, the edges of the holes), `salt.js` (salt falling and lying) and `gear.js` + `mat.js` (what is iron, and the frost on the mains) only look. Shapes, names and events are those of section 21 and of `src/stubs/ice.js`; a test compares the two, event by event. Everything changes in `convoy.onTick`. A reset or `convoy:train` puts all of it back.

Model: `convoy/ice_parts.glb` from `tools/blender/ice/parts.py` (12k triangles in all; the header lists the nodes and their origins). Without it the plain boxes stand in, with amber shapes on them.

## API beyond the stand-in
- **`sheets.shut(id, sheet, hole, {seconds, by}) -> bool`**: lets an open hole skin over now, in so many seconds (a sealer, the Trustee's spray bar). Writing `hole.t` works as well: at 0 an open hole begins to skin.
- `colds.lit(cold, panel)`, `hoppers.lit(hopper)`: would a shot do anything; what the lamp says.
- `hoppers.heaps`: salt on plain ground, `[{platform, base, collider, t}]`, the heaps of the town with their colliders (kind `heap`, two a section, added here). No hopper of the layout hangs over plain ground, so it needs a script.
- A plate as a target: `kind: 'plate'`, `plate: 'cold' | 'salt'`, `of` (the cold plate or the hopper itself), `panel` (marker name), `marker`, `aimPoint(out)`. The round ones answer in a ball of 0.32 m, the square ones in a box of 0.66 m.
- Fields added: `sheet.span` (seconds of the change `t` counts down), `hole.warn`, `patch.span`, `cold.span`, `hopper.y` (platform height where the load lands).
- `by: 'trustee'` makes a frame or a circle stamp purple; amber is the player's, the usual red-orange everybody else's.
- After `stopvalve.turn()` no plate freezes anything (the stand-in does not look), except by `'script'`.

## The mask on the ice (`ice`, for render)
A sheet is a grid of half-metre cells, one mesh a section (`ice_<section>`, `userData.ice`). x is a ramp one metre wide with 0.5 on the edge itself, so a threshold at 0.5 with some noise gives the line. y is 0.85 at the rim of a hole and falls off outside. z runs out over the last half metre. w counts from banks, plinths, piers and steps. Open water lies 8 cm lower. Broken edges and floating pieces are a second mesh, `rims_<section>`, in the same material: eight draws for all sheets. Both are written only while something changes.

## Looks
- **The plates.** Cold: a round gauge with ears and a star of six arms, on a post on the main, 1.3 m up. Salt: a square board with a white border and a falling wedge, on two sides of the hopper, 4.6 m up (5.6 on the pond). A lamp goes out when the plate is locked, dead, spent or empty, and flickers in the warning.
- The frost runs out from the posts of a main in the time of the warning, stands thick while the sheet sets, and thins again in 5 s. A main beside open water has less of it.
- A sheet sets from its header on; a hole skins over from its edge; one that melts goes dark in patches and stays a floor to the end.
- Grit on a sheet is in the ice shader. On glaze it is a film of its own (`salt.js`), because the glaze belongs to the section art. Loose grains lie on both.
- The glare of the plates is a `Lamps` of its own (`iceGlare`): the convoy's list is closed before this is built.
- The flywheels are `worksart.js`'s. From here comes only the beat of the compressors in the floor, within 26 m.

## Test, look
`npx vitest run tests/works.hazards.test.js` (15 tests, about 50 s). `tests/convoy9.test.js` is unchanged. It was green with these hazards, 37 of 37, also from a scratch copy with the real convoy in every boot. Since the section art's real `frost` came in, the one test that boots the real convoy fails (36 of 37): it wants `frost.v` at 1 straight after `frost(1, 3)`, and the real one takes its three seconds.
To look: `/dev/play.html?shot&stub=enemies,player,weapons,ui,audio,mission,trustee&at=pond:cp_pond`, then `setBiome('pond', 0)`, `setWeather('frost', 0)`, `__game.ctx.convoyArt.hoppers.drop('pond', 's_p2', 'player')`, `__game.step(75)`, `__game.draw()`.
Looked at in stills with the real render, environment, fx, blocks and pond art as they stood that day: holes from above and at a flat angle, one that melts, salt falling and landing on the pond, grit on the pond as a block and on glaze, the channel freezing and its main, both plates near and from 30 m, the stop valve, the cold dial, a hole in the sump.

**Not verified**: never seen moving, only stills, and no GPU. Not looked at: the twenty floes, the whole pond thawing, heaps, the chain running, the thaw pit and dip tank, the mole and the tank room with their own models, a purple mark.

**Cost**, in Node on a busy machine: all looks together 0.1 to 0.3 ms at rest, 0.7 ms while the whole pond thaws, 1.6 ms with ten floes open. Pond rig 54k triangles, mostly its 90 m of mains.

**Known gaps**: robots and the player are hit by a load through anything that stands over them within 3 m (as in the stand-in). The short pieces of pipe between a main and its post are not solid. The pour and the column of FX overlap.

**Requests**
- **enemies, trustee**: use `sheets.shut()` for holes that are frozen over early. `by: 'trustee'` where the Trustee does it.
- **fx**: the salt itself (lumps, pour, grains) is drawn here; `salt_column` need only be the dust. In stills its middle shows as flat smooth streaks. The cracks of `hole_break` and `freeze_crack` lie over the hole for more than two seconds.
- **ui**: `target.plate` and `target.of` say which kind and whose; `colds.lit`, `hoppers.lit` say whether it is spent.
- **section art**: nothing. Your removal of the grey boxes and mine do not get in each other's way.

**Requests to the lead**
- `src/convoy/palette.js`: the glow table has 16 slots, and 14 are taken with convoy, enemies, trustee and receiver real (one of them, `M_i_mark`, is mine: the black marks on the plates, which take no rime). The seventeenth throws in `glowData.set`. Please make it 32. The paint table stands at 188 of 224.
- `tests/convoy9.test.js`, line 23: `A.frost(1, 3)` should be `A.frost(1)`, or wait three seconds before it looks at `frost.v`. See above.

**After integration.** `hoppers.list[].pos` is right from the first tick (`_settle()`); before, the four on the pond pointed at a place beside the section until they had moved, and `trustee:lock` with them. The faces of both plates take no rime, lit or dark (`M_i_board`, `_white`, `_spent`; the convoy's palette carries `frost` now, one row more). The frost on a main thins out crystal by crystal at its edge instead of ending in a line. FX no longer draws a second body of salt inside the pour. The glow table has 32 slots, and `tests/convoy9.test.js` asks for `frost(1)`. A heap still needs a script.
