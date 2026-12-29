# The skiff's deck, and supper (part seven)

**Requests**
- **mission**: in the ending call `convoyArt.vents.setActive('square', false)` before `supper(true)`: the steam vents of the square start again at every reset and would blow among the people. `supper` needs train 4 on stage first, else it returns 0. `supper(true, 0)`: everything is lit at once. The last lamp comes on just before the seconds it returns are over.
- **mission, environment**: people stand where `PEOPLE` (exported from `src/convoy/skiffart.js`) says: `{section, group, x, z, y, ry, body, yaw, up, scale}` in the frame of the section. Groups: halt `shoulders` (0.5, 17.4: the child on somebody's shoulders), `canteen` (-5.3, 23.5: the tray), `table`, `market`, `stall`, `bench`, `barricade`; rows `left, right, doorstep, pump`; square `south, west, east`. Keep a camera 2 m away from a face or more. Tried and good, in `halt`: from (3.6, 1.9, 27) to (-0.6, 1.9, 6), the whole street; (-2.2, 1.8, 21.4) to (-4.4, 1.4, 24.6) at 45 degrees, the canteen; (1.6, 1.95, 14.6) to (3.4, 1.4, 11.7), three people before a lit shop.
- **mission**: `lastDeck` stays the skiff until the player has stood somewhere else for a tick. Whoever teleports them off her and hides her in the same tick sends them overboard. One `step` between the two is enough.
- **audio, fx**: the gates slide in 0.5 s (open) and 0.16 s (shut). Her nacelles hang at local (+-3.14, 2.98, -2.95) and (+-3.24, 3.02, 3.44), radius about 1 m.
- The black stall in `rows` (x 6.5 to 9.1, z 20) that was reported here is not in the game: it shows only if a script moves the camera there while the section still believes it is seen from behind a shut gate, and leaves its wood and cloth out. Looked at by the player in `lamplight` it is as it should be.

**After integration.** `people.glb` calls its wood `M_p_wood`, which is also the timber of the pit; `skiffmat.js` had defined it anew and the props and sleepers of part six were plain grey. It leaves that name alone now, and a test watches it. New names of parts: look first whether somebody has them. `convoyArt.supper.on` says whether it is being served.

**What exists**
- `convoy/skiff_deck.glb` (`tools/blender/skiff/skiff_deck.py [draft]`, 27.5k triangles, 5 materials in the game). The boat of `heavy/skiff.py` cut down: nose, belly, tail, nacelles, fins and paint are the old ones. Nodes `hull`, `GATE_l`, `GATE_r`, `NACELLE_1..4` with `FAN_1..4`, `LARK_body`, `LARK_head`, `SWING_hook`, empties `lamp`, `pilot_eye`. `skiff.glb` is untouched.
- `convoy/people.glb` (`tools/blender/skiff/people.py [draft] [preview.png]`): `man, woman, elder, bearer, rider, server, worker, girl`, each with a node `<name>_head` (extras `chin`, `size`). Materials are names of parts; the game dyes them. Faces are drawn by the shader from the middle of the chin.
- `src/convoy/skiffmat.js`: paints `M_k_*`, `skiffGlobals` (`uDeckLamp`, `uSupperTime`, `uSupperGain`, `uPeopleTime`), `RoomMaterial` (a window as a room with a lamp in it), `SpillMaterial`, `BulbMaterial`, `PeopleMaterial`.
- `src/convoy/skiffart.js`: `SkiffArt`, `LOOSE` (how far the model may leave the platform), `PEOPLE`, `supper`.
- `src/convoy/shutters.js`: `convoyArt.shutters.hold(on)`: up at once and without noise, off again as they were. `townmat.js` did not need a change.

**The skiff**
- The gates do not fold out, they slide straight down by the height of the plates, so that their upper edge becomes the edge of the deck. A leaf folded out would have lain on the landing, which has no collider for it.
- Heel at most 3 degrees seen from outside, 1.2 with somebody on deck, 0.25 at a landing. Under the feet of whoever stands on her the drawn deck stays within 3.5 cm. Further off, at the other plate, it can be more.
- The lamp over the deck is worked out in the shader of the skiff only. It does not light robots, pickups or the gun.
- Ammunition and medicine are lashed to a rack behind the rear plate, above the markers `skiff_ammo` and `skiff_health`: on the deck they would have been in the way without a collider.
- Lark looks about, looks to the landing, and over her shoulder after a catch (66 degrees at most).

**Supper**
- The windows are read off the town's models when the game starts (every upright pane of `M_t_pane`), so a rebuilt town keeps its supper. A house has one time, a window a little of its own, about one in eight stays dark. The lamps over the doors turn from the company's blue to tungsten.
- All of it hangs in one group `supper` in the scene, hidden until it is called for, never in the platforms. 12 draws, 4 a section, without shadows.
- 34 people. Breathing, weight and a turning head are done in the vertex shader; shadows do not follow them (a centimetre).

**Test**: `npx vitest run tests/skiff.art.test.js` (14 tests, about 45 s): model against colliders both ways to 3 cm, gates, all routes, blows, supper on and off, people clear of everything solid.
**Look**: `dev/play.html?shot&real=render,environment,convoy,player`, then `convoy.setTrain(7)`, `convoy.skiff.put({route: 'approach', at: 'belly'})`, `game.teleport('skiff', 'skiff_start', yaw)`; or `convoy.setTrain(4)`, `setBiome('town', 0)`, `setWeather('lamplight', 0)`, `convoyArt.supper(true, 0)`.

**What differs from section 19**
- A person has 1.4k to 1.9k triangles, 1.65k on average, instead of 1.5k.
- `works` is not lit: nobody lives there, and its shutters do not go up.

**Known gaps**
- Judged in stills on a software renderer, never in motion or on a real GPU. Frame time and draw calls were not measured in the browser.
- People are plain up close: at less than 2 m one sees the facets. They have no collision.
- The light that falls out of windows is added to the ground and does not know about stalls, crates or people in its way.
