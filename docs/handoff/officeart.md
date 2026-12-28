# Head Office (train 5) from inside: art handoff

**Requests**
- **credits**: done. Five new Poly Haven scans, all CC0: `wood_shutter`, `concrete_wall_006`, `dark_wood`, `linoleum_brown`, `dirty_carpet`. Everything else (marble, cabinet fronts, ledgers, lettering, dials, portraits) is made in `office_tex.py`.
- **environment, mission**: the halls themselves are built to be seen from within; a camera outside sees the backs of single sheets. The outside is a model of its own, `office_tower.glb` (`tools/blender/office/tower.py`, nodes `near` and `far`): show it with `outside(ctx, shell, on)` from `src/mission/facade.js`, which hides the halls meanwhile. After a change to the layout of a hall rebuild it too.
- **chairman**: collider `chair` is left undrawn. Nodes for you are under **Names**.

**What exists**
- `public/assets/models/convoy/office_{lobby,records,counting,boardroom}.glb`: `tools/blender/run.sh tools/blender/office/office.py <hall> [--fast]`, built from `cars5`. `--fast` bakes with a quarter of the samples: for looking, not for shipping. A full build takes 2 to 5 minutes. `okit.py` is the kit (docstring first).
- `office_lift.glb` (`lift.py`): `car` 3k triangles, `pater` 0.6k, `weight` 0.5k, `wreck` 2k, wheels.
- `office_tex.py [scans] [made] [signs]`: `office_*.webp` and the atlas `office_signs.webp`.
- `src/convoy/officemat.js`: materials. `M_o_concrete, _marble, _lino, _carpet, _wood, _files` (drawers or ledgers), `_glass`, `_frostglass`, `M_decal_o`; paints and metals `M_o_*` fold into the palette.
- `src/convoy/hoistart.js`: cars, cabins, weights (`model` under each lift), plates, ropes, sheaves, governors on the machines. It only reads `convoyArt.hoists`.
- `src/convoy/officeart.js`: clocks, aisle lamps, drawers that lengthen, blinds, the lamps of the big governors, the light when the blinds are down.

**Light.** Two lights are baked per vertex: daylight (`masks.r`, sky plus the sun once it has bounced) and lamps (`masks.b`), square roots of a share of `DAY` and `LAMP`. They replace the ambient light of `render/interior.js` on these materials, of which a quarter (`uRoomMix`) stays, all of it when the blinds are down (that is where the ink blue comes from). The sun is live. The bake assumes the sun of `afternoon` (`sun` in `okit.py`): move the sun far and the halls want a rebuild. `level()` in `okit.py` sets median and floor of both lights; `roomGlobals` turns them at run time.

**Names**
- `DYN_<collider>` for doors, stacks, bays, drawers, both table halves. All but the doors are one skinned mesh a material: a disabled collider shrinks its node to nothing. `wreck_n` has no node, the wreck hangs on its car.
- `SEC_drawer_<l|r><n>_1..5`: lengths of a drawer's box, scaled by `officeart.js`.
- **`governor_g/h/j`**, in each `_spin` (about Y), `_sleeve`, `_arm_1..3` (hinged at the collar), `_glass`, `_core`; `LIGHT_governor_<id>`. The light goes out on `chairman:part`, on `chairman:dying`, and when `ctx.chairman.governors[id].alive` is false.
- `JOINT_gavel` (about X), `gavel_head`; `JOINT_gov_<hoist>`, `sheave_<hoist>_car|weight`; `JOINT_clock_<name>_h|m`; `BLIND_window_*`; `LIGHT_aisle_<a|b><n>`, `LIGHT_door_l|r` (ink blue), `LIGHT_gavel`.
- `convoyArt.clocks`: `stop()`, `start()`, `stopped`, `minutes`. They start at 14:38, jump every half minute, stop on `chairman:dying`, start again on a reset.
- Surfaces from the models: `marble`, `lino`, `carpet`, `wood`, `paper` (cabinets, ledgers), `concrete`, `glass` (windows and frosted glass stop a bullet).

**Changes to shared files of the convoy**: `vehicle.js` (halls, `_seen`), `deck.js`, `palette.js` (`room` in a paint: lit by the baked light), `lodcore.js` (`light`: how much baked light weighs when simplifying), `index.js`.

**Shape**
- Hatches: 1.2 m, flush, on every `climb` marker of the lowest floor; ceiling hatches over every `drop` marker.
- What has no collider is thinner than a hand against a wall, or over everybody's head, or a small thing on a desk (not in the bullet mesh).
- Slats of the blinds stand on multiples of 0.42 m of *world* height, like `hpBlinds`. They cast no shadow, nor does glass; sashes do.
- A hall's open door is hidden once it is all the way up (the lobby's would stand above its ceiling).

**How it stays cheap**: a hall is drawn only from inside it, from the next hall while the door between is open, or from outside the tower. Cut in 3 or 4 pieces along Z, full within 6 m, coarse from 40 m, small parts from 14 m.

**Numbers**: quality high; render, environment and convoy real, hoists (and stacks) running, no robots. Calls / thousand triangles, shadows included.

| standing | whole frame | the hall | cars and weights |
|---|---|---|---|
| lobby, floor | 144 / 251 | 46 / 87 | 10 / 5 |
| lobby, G2 | 147 / 254 | 45 / 88 | 14 / 7 |
| records, floor | 152 / 302 | 50 / 129 | 18 / 11 |
| records, G3 | 149 / 297 | 50 / 137 | 19 / 10 |
| counting, floor | 190 / 327 | 47 / 157 | 64 / 21 |
| counting, G2 | 196 / 354 | 47 / 176 | 65 / 20 |
| boardroom, floor | 182 / 364 | 71 / 217 | 40 / 19 |
| boardroom, box | 181 / 353 | 74 / 216 | 39 / 19 |

Triangles at full detail: lobby 77k, records 109k, counting 146k, boardroom 132k (moving parts included); 9 or 10 materials.

**Test**: `npx vitest run tests/convoy5.art.test.js` (12 tests, 10 s). **Look**: `dev/play.html?shot&real=convoy,render,environment&at=lobby:cp_lobby`, then `setBiome('office', 0)`, `setWeather('afternoon', 0)`, `convoyArt.hoists.setActive('lobby')`.

**Known gaps**
- Never seen on a real GPU, in motion or with the fight going on: judged in stills.
- Counting is close to its 150k triangles: whoever adds there must take something away.
- Light is per vertex, about a metre apart on floors and slabs: no crisp contact shadows from lamps.
- Moving things (cars, sunk bays, a stack in its aisle) keep the light they were baked with.
- The landing of the paternoster on the floor is an open shaft to look at (`slot()` in `office.py`) but still a floor to stand on: whoever waits in it stands on air.
