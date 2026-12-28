# Number One Pit (train 6): hazards

`src/convoy/pit/`: `place.js` (district of a point, putting the player aside, amber plates), `roof.js` (props, bays, falls), `belts.js` (belts, switches, breakers), `lights.js` (mains), `cage.js`, `index.js` (`Pit`, `PitDoor`; mounted by `src/convoy/index.js`). Shapes, names and events are those of section 18 and of `src/stubs/pit.js`; a test compares the two. Everything solid, every belt speed and the cage change in `convoy.onTick`. All of it goes back to the start on a reset and on every `convoy:train`.

**Nothing is drawn here.** `src/convoy/pitart.js` draws all of it from this data.

## More than section 18 asks
- **props**: `cut(platform, bay, by = 'hewer')` -> bool. Bays also have `t` (seconds left of `warn`, `falling`, `clearing`), `age`, `by`, `locked`, `floor`, `P`, `def`, `props`. Props have `collider`, `node` (the plate). While a fall slumps, `fall.half.y` and `fall.center.y` shrink.
- **belts**: `reset()`. Entries also have `v` (signed m/s), `travel` (signed metres run, for the art), `active`, `parts`, `breaker`. `speed` may be written while a belt runs (Number One's fast gate belt); a reset puts it back.
- **lights**: `reset()`; `lamps()` entries have `own`.
- **cage**: `hide()`. `ride()` resolves true when it arrives, false if another order, a reset or a change of train came first.
- **Events**: `subside {strength, seconds}`, `bell:pull {pos, seconds}` (new, not in the stand-in).

## How it behaves
- **Release**: the prop's collider goes at once; the `telegraph_strip` over the bay is spawned here and lasts until the roof lands. Do not add another. `set()` during the warning calls the fall off.
- **Hit**: robots whose feet are under the bay take 260. A bulwark reels 2 s; a bailiff, a registrar, a hewer 3 s. Boss parts are not robots and take nothing: listen to `roof:fall {bay}`.
- **Player**: 35, knocked out on the nearest side that has room (in a road, along it), then moved clear if still in the way. Not hurt in a cutscene.
- **Survivors** are put outside the fall before it is solid.
- **Room for the player**: if there is none anywhere the fall is left out, except a `keep` heap, which comes as soon as there is.
- **Pool**: a slumping heap is reused before the oldest one.
- **Plates**: one that has gone no longer stops bullets. A locked one still sends `prop:ping`; the shot comes back `blocked`.
- **Switch plate**: takes one throw per burst (0.45 s without a hit before the next).
- **Breaker**: bites the player at most once a second.
- **Doors** use `PitDoor`: the other yard doors sit on `YD` (0.6), the pit's floor is at 0.4, which left a 0.2 m gap.

## Differs
- Charges on props belong to the enemies (`src/enemies/blasts.js`); here there is only `release(..., 'enemy')`.
- In the face up to six loose heaps lie at once, not four, as `layout.js` provides.
- The bell wire has no interaction of its own: the mission offers it and calls `bell.pull()`.

**Test**: `npx vitest run tests/pit.hazards.test.js` (20 tests, about 5 s): both players, 20 to 144 ticks a second.

Tried once by script with the real robots: a hewer keeps 40 of 300 and reels, cuts through a road fall (`fall:clear`, `by: 'hewer'`); a shotfirer's charge drops the bay; drudge, bulwark, bailiff, registrar die or are thrown clear.

**Not verified**: never played by hand or looked at in a browser. Fairness of rows of bays in the dark is for Number One to judge.
