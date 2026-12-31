# Night Shift: the interface

The campaign's interface is described in `mission.md`. This is what the run mode adds. `src/ui/run.js` (display during a shift), `src/ui/shift.js` (pages), `src/ui/store.js` (company store, starting gun), `src/ui/guns.js` (silhouettes, and safe reads of names, ownership and mastery), `src/ui/mastery.js` (mastery on the display), hooks in `menus.js`, `hud.js`, `index.js`, and the "Night Shift" blocks of `style.css`.

## What exists
- **Title:** "Night Shift" with one line of explanation and the best run (`ctx.mission.run?.best`).
- **`ui.choosePerk(offers) -> Promise<id>`:** one to three cards; mouse, 1-2-3, arrows and Enter/Space, gamepad stick or d-pad and A. Calls `game.choose()` first, then lets go of the pointer; after the choice (0.55 s of confirmation) takes it back through `flow.enter()`, calls `game.chosen()`, then resolves. Presses in the first 0.4 s and keys or buttons still held from the fight do not count.
  - Esc, P or B opens the pause menu on top of the cards; Resume goes back to them. The state stays `'choosing'`.
  - Called while the game is paused, the cards wait until play goes on. If the run is dropped from here (Abandon shift, any `reset`), the promise **never settles**. No offers: resolves `null`. Headless: the first offer at once.
- **Run display** (`.hud.run`, only when `game.mode === 'run'`): shift, car, waves; score and multiplier; upgrades held; banners. Hidden there: objective line, boss bar.
  - The multiplier grows and changes colour from x1.1, x2.5 and x4. A sudden drop flashes red; running down only fades it.
  - Also: shield bar over the health (`player.shield / shieldMax`), an upgrade's icon jumps on `perk:trigger`, and Second Wind dims once used.
- **Report** (`run:over`, then state `'dead'`) and the **pause menu** with "Abandon shift" and the upgrades with their text. The report lets go of the pointer, unlike the campaign's death screen, so that both buttons can be clicked.
- Sounds: `perk_offer`, `perk_pick`. Subtitles stay readable over the cards and the report.

## The armoury on screen
- **Company store** (title, under Night Shift): guns on the left, the form for the selected one on the right. Up/down choose; right or Enter steps onto the form (Buy, or the paint switch); left steps back. Buying always takes two presses; a mouse click on a row only selects. The list reads `armoury.catalogue`, everything else goes through `guns.js`, which copes with missing fields.
  - Sounds `store_open`, `store_buy`, `store_deny`. Lines, once per visit to the game each: `lark_store_1` (only while no store gun is owned), `lark_store_buy_1`, then `_2`, `lark_store_poor`. Subtitles show over this page although the state is `'menu'`.
- **Starting gun**: "Night Shift" opens it with `armoury.start` focused, so Enter starts. Confirming calls `setStart(id)`, then `startRun()` through `flow.enter()`. The report's "Change gun" opens the same page on top.
- **Requisition card**: an offer with `kind: 'gun'` is drawn on company paper with the silhouette, and resolves with its `id`.
- **Gun slots**: `weapons.carried` in order; in a run free slots read "Empty". The campaign keeps its fixed keys and shows nothing for a single gun. They appear on `weapon:switch` and whenever the guns carried change.
- **Mastery**, both modes: a bar under the gun's name for 1.7 s on `mastery:xp`, only for the gun in hand; a plate for 3.8 s on `mastery:level`, one after another.
- **Pay**: `run:over.scrip`, or else the last `scrip` event of the run. **Pause menu**: guns carried, with their attachments.
- A new gun needs an entry in `SHAPES` and `WORDS` (guns.js). Without one it shows as a carbine under its own name.

## Testing
- `npx vitest run tests/ui` (about two minutes). `ui.shift.test.js` (upgrades, report, run display) and `ui.store.test.js` (all of the above, on a made-up armoury, nine window sizes) each start their own Vite server and drive the real pages in headless Chromium: real pointer lock, simulated gamepad, six window sizes, every upgrade from `src/perks/defs.js` on a card. Without a global Playwright that part is **skipped**, not failed.
- By hand: `dev/play.html?shot&real=all`, then `__game.startRun()` or `__game.ctx.ui.choosePerk([...])`; pages count drawn time, so `__game.step(40)` gets past the 0.4 s.

## Known gaps
- In a small window the store's form shows the names of the attachments without their text.
- Checked in Chromium only, on a software renderer, never with a real gamepad.

# Photo mode: the interface

`src/ui/photo.js` (the page), `src/ui/rows.js` (slider, switch and choice row, shared with the settings page), hooks in `menus.js`, `index.js`, `dom.js`, and the "Photo mode" block of `style.css`. The camera and the file belong to `ctx.photo` (`src/photo`).

- **Entry:** `_photoBtn()` in both pause menus, only when `ctx.photo.available === true` and the state is `'paused'`. The button only calls `enter()`. The page opens and closes on the event `'photo' {on}` (`menus.photo(on)`), whoever caused it. Closing returns to the pause menu with the focus on "Photo mode", or closes the menus if the state has already changed.
- **Hiding the rest:** `.hp.photo` (set by the page, removed in its `_leave`) puts `display: none` on every child of the root except the menu, and the page has no tint. New pieces of interface appended to the root are covered without further work.
- **Panel:** one row per entry of `photo.controls`; all rows read their value again after every `set`, and are built again after `resetView()`. An unknown `kind` is skipped. The title folds the controls away; that lasts until the page is reloaded.
- **Keys:** F take photo; Enter presses the focused button, and takes a photo from anywhere else; H hide or show; R reset; Esc, P, Backspace back (or show again when hidden); arrows walk and adjust the panel; wheel over the picture is the field of view, 3 degrees a notch. The flying keys are kept away from the menu but not stopped, `ctx.input.keys` still sees them.
- **Gamepad:** A as Enter, X reset, Y hide, B back, d-pad for the panel. A page with `_fly` keeps the sticks out of `updatePad`; a page with `_pad(b)` gets X and Y; a page with `_exit()` decides what back means.
- Hidden, nothing is drawn except the key hint for two seconds and, after a photo, the flash and the line with the file name.
- The shutter sound is `dry_fire` on the ui bus.
- A held Escape or Backspace now takes one step in every menu. Before, it could run on through the pause menu into Resume.
- **Tests:** `tests/ui.photo.test.js` drives the page with a stand-in for `ctx.photo`.
- **Gaps:** not on the controls page (its keyboard shows what the keys do in play). No touch gestures. Checked in Chromium only, never with a real gamepad.

# Part three: the interface

- **`yardplan.js`**: the yard from above, from `LAYOUT.cars3`, in place of the train on the pause and chapters pages. `yardPlan({points, boss, scale})`, `markYard(svg, pos, yaw)`. The way each set lies is amber.
- **`roadsign.js`**: beside the crosshair while a points lever is looked at, up to 60 m, not through walls: MAIN ROAD or SPUR and where it ends, or the seconds until a wagon (`wagons.eta`). `leverAt()` and `wording()` are tested without a page.
- **Shock edge**: violet-white, flickers, for `info.type === 'shock'`, in place of the red flash.
- **Boss bar**: `bossBar({boss: 'dispatch'})`, relays and feeders as parts. `dispatch:attack` telegraphs with a `pos` show the warning wedge when out of view.
- Fourteen chapters in two columns of seven, closer together in low windows; causes of death, tips, hints (`points, wagon_lamps, hooked, live_rail`); "Station PA" is the speaker in the yard.

# Part four: the interface

- **`townplan.js`**: the town from above, from `LAYOUT.cars4`, on the pause and chapters pages when `convoy.train === 4`. `townPlan({boss, scale})`, `markTown(svg, {pos, yaw, goal, buckets, lines, heaps, section, boss})` (world metres), `trackTown(svg, ctx)` reads all of that from the game. Two-storey houses are lighter, pans dotted, a line that is `down` red and broken, full buckets solid, empty ones rings, heaps white. Buckets are drawn for one section, `sectionAt(ctx)`. The pause page asks again every frame, but the world stands still there, so the dots do too.
- **`dropsign.js`**: beside the crosshair while a release plate is looked at, up to 70 m, not through anything solid, not for the bucket being ridden: a tipping tub and "Nobody under it", or a tick and "On target". `plateInSight()` and `onTarget()` work without a page. Uses `ropeway.under(b)`; without it, `ropeway.below(b)` and `enemies.list`. The Paymaster counts by `paymaster.center`.
- **`gauge.js`**: the boilers' dial left of the objective, which moves over (`.hud.gauged`). Shown when `mission.checkpoint` is `works` or later in `mission.checkpoints`, on train 4, never in the Night Shift. Stays when the objective line fades. Trembles from 0.66, red from 0.8. No numbers.
- **Boss bar**: `bossBar({boss: 'paymaster'})`, or by itself on `paymaster:start`. It is the first to name its phases (`PHASES` in `hud.js`), and shows only the parts of the phase it is in: `seal_l, seal_r, seal_top`, then `knee_fl, knee_fr, knee_hl, knee_hr` (or `bl, br`), then `core` or `drum`. `targetParts` light up. Amber while staggered, dim while dying, gone on `paymaster:dead`. `paymaster:attack` telegraphs with a `pos` show the warning wedge.
- **Hints** `ride` and `drop` come from the mission like all others. Whatever `keys` they carry is shown for the device in use (`LMB` is RT on a gamepad).
- **Edges**: `info.weapon` `brine` or `steam`, on any train, is white with a thin red rim (so that it shows against a white wall); `salt` is a white burst.
- **Speakers**: `OFFICE` is HEAD OFFICE on an ink blue plate (`--office`): the blue is too deep to read as lettering. `PA` is TOWN PA here.
- **Menus**: eighteen chapters in two columns of nine (`--rows` follows their number). Title line, victory heading, causes of death and tips are up to date.
- **Night Shift**: "Abandon shift" asks first (page `abandon`). A long list of upgrades: right steps onto it, up and down scroll, left steps back.
- **Tests**: `npx vitest run tests/ui.town.test.js` (10 s): the stand-in ropeway in the browser, both ropeways in Node.
- **Gaps**: judged from still pictures on the grey blockout, not against the finished houses, in motion or by hand. Chromium only, simulated gamepad. The bar's marks at a third and two thirds rely on each phase being a third of `paymaster.health`, as it is now.

# Part five: the interface

- **`elevation.js`**: the tower from the side, from `LAYOUT.cars5`, on the pause and chapters pages when `convoy.train === 5`; ahead is to the right. `elevation({boss, scale})`, `markTower(svg, {pos, yaw, goal, cars, weights, hall, open})` (world metres), `trackTower(svg, ctx)` reads all of that from the game every frame the page is up. The hall the player is in is orange, cars amber, weights bone; a car that falls, lies or is wound up is hollow, a locked one blue, a dead one red, one that does not run dimmed. The ring stands on the player's own storey. Not true to scale on purpose: a weight always hangs beside its car, and `g` and `h`, which stand abreast, are drawn apart.
- **`dropsign.js`**: on train 5 the marker belongs to brake plates. `brakeInSight()` and `brakeState()` work without a page: `'locked'`, else `'guard'` (an usher covers the plate from where the player looks: no tick, "Usher in the way"), else `'up'` (the player stands on that weight), else `'hit'` (a hostile within `LIFT.strike` of the pit), else `''`. Uses `hoists.under(car)` if there is one, otherwise `hoists.below(car)` and `enemies.list`. In the boardroom these count too: `governor_<id>` in `chairman.targetParts`, a wrist or elbow that `chairman.rig.at` puts in the hoistway below the car, and hoist `j` in phase 3 unless he is staggered.
- **Boss bar**: `bossBar({boss: 'chairman'})`, or by itself on `chairman:start`. Works like the Paymaster's (`_named` in `hud.js` serves both). Part names it knows: `governor_g, governor_h, governor_j`, `elbow_l, wrist_l, elbow_r, wrist_r`, `seal` (or `core`). Others are not shown. `chairman:attack` telegraphs with a `pos` show the warning wedge.
- **Mouse at rest**: `hover()` in `dom.js` gives a button the focus only when the mouse has moved. One that lay still where a card turned up used to take the choice from the keyboard. The upgrade cards of the Night Shift are the exception, on purpose.
- **Hints**: no new API. The mission's `hoist`, `brake` and `launch` go through `ui.hint` like all others.
- **Speakers**: `CHAIR` is THE CHAIRMAN, on the ink blue plate; `PA` is OFFICE PA here.
- **Menus**: twenty-two chapters in two columns of eleven; the list comes from `mission.checkpoints`, the Chair is drawn once `progress.unlocked('chairman')`. Title line, victory heading ("Meeting adjourned"), causes of death and tips are up to date. The credits list no parts, so nothing was added.
- **Edges**: `lift`, `stack` and `drawer` use the ordinary red flash and damage arc.
- **Tests**: `npx vitest run tests/ui.office.test.js` (15 s), only the interface real. `ui.town.test.js` no longer insists on exactly eighteen chapters.
- **Needs from others**: `locked` on the entries of `hoists.list` (the stand-in has it, section 17 does not mention it); a car's and a weight's `hoist` is the entry of `list`, with its `weight`.
- **Gaps**: judged on the grey blockout and the stand-ins, from still pictures. The elevation is only on the pause and chapters pages, there is none on the display during play. Chromium only, simulated gamepad.

# Part six: the interface

- **`section.js`**: the pit from the side, from `LAYOUT.cars6`, on the pause and chapters pages when `convoy.train === 6`; ahead is to the right. `pitSection({boss, scale})`, `markPit(svg, {pos, yaw, goal, cage, bays, belts, mains, district, open})` (world metres), `trackPit(svg, ctx)` reads all of it from the game. Belts amber with chevrons the way they run, a breaker is a jaw, a belt across the picture a ring; falls bone; a district without its main is black. Above the station the shaft is drawn shorter than it is.
- **`pitsign.js`**: beside the crosshair at a yield plate (`DROP THE ROOF`, `SHUT THE ROAD`) and at a belt's switch plate. States in this order: `locked`, `under` (cross: the player would be hit), `hit` (tick), `''`. `pitInSight()`, `pitState()`, `pitWords()` work without a page. Pumps, a boom's `targetParts` under a bay (`rig.at`) and the drum under `k` in phase 3 count as hit.
  - `BayFrame` draws the bay that plate would drop as a frame over the picture, amber, red if the player stands in it.
  - `RoofWarning`: when the bay over the player is `warn` or `falling`, "THE ROOF IS COMING DOWN" and an arrow to the nearest side without a wall.
- **`pithud.js`**: `LampGlyph` under the health bar: Lamp on, Lamp off, Unseen (`player.dark` for 1.2 s, no robot within 9 m and none that has its lamp on the player, `enemy.lights()`, and while Number One is at work `numberone.lamps.lost`). `PitHints`: `lamp, roof, climb, ride, reverse, main`, by what the player stands at or looks at. The mission's own hints go first and count towards how often a thing is said (`mission.hints.told`, `learned`). `Bells`: strokes as discs, the meaning under them once Lark has read the card (`lark_pit_cage`, `lark_numberone*`, or a checkpoint after `landing`). `numberone:bells` shows by itself only while nobody speaks. `Tally` for the report.
- **Boss bar**: `bossBar({boss: 'numberone'})`, or by itself on `numberone:start`. Part names it knows: `pump_1..3`, `slew_l|r, knuckle_l|r, lamp_l|r`, `drum` (or `core`), `king_prop`.
- **Lamp key**: T, d-pad down. A value in `PAD_ACTIONS` can now be a list; that button is the second gun too, and loses its label on the gun slots while a lamp is worn.
- **Menus**: 26 chapters in two columns of thirteen, tighter from the 23rd on. The report is headed "End of the shift" and has two more cells when there is something in them. Causes of death, tips, title line.
- **Fixed on the way**: the rule for warnings in the menus (`.warn`) also hit the health at half: it grew and moved. It is `p.warn` now.
- **Tests**: `npx vitest run tests/ui.pit.test.js` (30 s), only the interface real.
- **Needs from others**: *mission*: `roofs`, `buried`, `fed` in `newStats()`, if the report is to survive a reload; without them the interface counts since the run was started or taken up.
- **Differs**: the section only, no plan beside it. The glyph reads `numberone.lamps.lost` instead of listening to `numberone:sight`, which is only sent on a change.
- **Class names** are shared by the whole page: `.lens` is photo mode's panel. The glyph's circle was called that too and broke two tests of photo mode; it is `.bulb` now.
- **After the playthrough**: `.boss.dying` also won over `.off`, so the bars of the Paymaster, the Chairman and Number One stayed after their deaths (`.boss.dying:not(.off)` now). The line under a chapter title has a plate. The lamp hint needs somebody alive to hide from, robots or Number One. The last page fits from 800x450 up.
- **Causes of death** also know `satchel`, `cutter` and `chip`. Everything Number One does begins with `numberone_`, except the bays it drops, which are `roof`.
- **Gaps**: judged from still pictures. Chromium only, simulated gamepad, never played by hand.

# Part seven: the interface

- **`shipplan.js`**: the general arrangement, from `LAYOUT.cars7`, `SHIP` and `SKIFF`, on the pause and chapters pages when `convoy.train === 7`; ahead is to the right, so one looks at her right side and what is on the left flank is dashed. `shipPlan({boss, scale})`, `markShip(svg, {pos, yaw, goal, skiff, cells, section, open})` (world metres), `trackShip(svg, ctx)` reads all of it from the game, `sectionOf(ctx)` gives a section id or `'skiff'`. Cells amber: round when full, solid while they blow, hanging or in a heap when slack, dashed while they fill, grey when locked. Tail, nose and the air under the belly are drawn shorter than they are.
- **`valvesign.js`**: beside the crosshair at a rip panel. The arrow lies on the deck: left, right, up for away, down for this way; a riser stands upright on a grating. `cellInSight()`, `valveState()`, `jetAngle()`, `wayOf()`, `valveWords()` work without a page. States in this order: `locked`; `under` (cross, the player is in the lane) or `ride` (the same on a riser, no cross); `hit` (tick); `''`. `hit` is a machine in the lane, or a live blister or belly door the jet tears off, or in the boss fight a side it brings down (phase 1) or the lantern it throws off balance (phase 3).
  - A machine with `enemy.held` gets no tick: the jet does not shift it. The small print says "They are holding on".
  - The lane is framed in the picture like a bay in the pit (amber, red with the player in it), except outside on the flanks. Beyond the contract.
- **`airhud.js`**: `WindGauge` (strength on the dial, the side it comes from round the rim and in words, amber for a warning, red while it blows, larger when it is the player's lane), `Overboard` (torn edge, "Lark has you"; also ends when `player.overboard` goes without an event), `AirHints`: `panel, riser, board, brace`. The mission's own hints go first and count (`mission.hints.told`, `learned`, under `panel|cell|vent`, `riser`, `skiff|board|cross`, `gust|brace|wind`).
- **`balance.js`**: the bar of `bossBar({boss: 'underwriter'})`, which also comes by itself on `underwriter:start`. Left and right half: links in phase 1, doors in phase 2 (`door_1`, `door_2` right), in phase 3 both are the seal, measured against `health` when the phase began. Leans for 5 s on `underwriter:tip {side}`. Amber while `staggered` or `open`.
- **Also**: `WRITER` on a wax plate, `SHIP PA`, `--wax`, a crimson edge for `underwriter_stamp | _wax`, no red flash for `overboard`, warning wedges for `underwriter:attack` telegraphs and a blister that opens, causes of death, tips, a line in the credits, chapters 27 to 30 (`PART_SEVEN`), the title line, "On the skiff" in the incident report.
- **Report**: `stats.vents`, `overboard`, `caught`. Headed "Claim settled" as soon as `stats.vents` exists, "End of the shift" without it.
- **Tests**: `npx vitest run tests/ui.air.test.js` (40 s), only the interface real. `HP_SHOTS=<folder>` keeps pictures of the main screens.
- **Differs**: the gauge is on `back` only. Section 19 also wants it in the fight, but `bow` has no gusts in the layout and the brief hides it where no wind blows. It shows wherever `def.gusts` has entries. In the Night Shift it stands under the shift counter.
- **Needs from others**
  - *underwriter*: names `link_l1, link_l2, link_r1, link_r2`, `door_1..4`, `seal` in `parts`, `targetParts` and `underwriter:part`; how much is left as `links[name]`, `doors[name]` = `{alive, hp, max}` and `sealLeft` (as the module has it now), else from `targets[name]`, else from the events; `side` of `underwriter:tip` starting with `l` or `r`. Other link names work if they carry `_l` or `_r`, or `targets[name].side`; bare `link_1..4` are taken as 1, 2 left and 3, 4 right.
  - *hazards*: keep `gusts.active(platformId)`. Without it the gauge also shows on a calm back.
  - *mission*: the three numbers in `newStats()`.
- **Gaps**: judged from still pictures on the grey stand-ins, never played by hand, not seen in `dusk` or `nightfall`. Since then the bar was run against the real Underwriter, in all three phases, and gauge, hints and valve sign were seen in `dusk` and `nightfall`. Hints and gauge in a real Night Shift on `back` not tried in a browser. Chromium only, simulated gamepad.

# Part eight: the interface

- **`cutplan.js`**: the long section of the Cut, from `LAYOUT.cars8` and `LAYOUT.barges`, on the pause and chapters pages when `convoy.train === 8`; ahead is to the right, heights are drawn `TALL` = 1.5 times. `cutSection({boss, scale})`, `markCut(svg, {pos, yaw, goal, pounds, gates, barges, sea, section, open, leaves})` (world metres), `trackCut(svg, ctx)` reads all of it from the game every frame the page is up, `cutAt(ctx)` gives a section id. Water stands at `pound.level`, a chevron while it moves; the side pond `f4` is dashed behind its lock. Paddles amber, hollow when spent, grey when locked, with an arrow (a ring for one that runs across the picture) while they run. Leaves are read from their colliders, the tide from `environment.sea`. The masonry is the highest quay at each point along the Cut, whichever side it is on (`profile(car)`).
- **`paddlesign.js`**: beside the crosshair at a paddle plate, up to 70 m, not through anything solid, not while swimming. `paddleInSight(ctx, eye, dir, out)` (`out.panel`: which plate), `paddleState(ctx, gate, panel)`, `raceAngle()`, `paddleWords()` work without a page. States in this order: `locked` and `spent` (a bar), `under` (cross), `hit` (tick), `''`. A gate that runs shows nothing. The small print otherwise says what the water will do: takes your barge up or down, lifts you, fills the lock below, bares the sea-cocks. The lane is framed as on the ship. A heavy robot gets its tick too: the race staggers it.
- **`cuthud.js`**: `ShaftGauge` (a tube under a headframe, "The pit", from the checkpoint `basin` on, an arrow while the level moves, red from 0.8; no numbers), `Wet` (edge, "Swimming. No hands for a gun" where the ammunition was, drops for 1.3 s after the water and after Lark's boathook), `CutHints`: `paddle, barge, swim, rung, chain`. The mission's own hints go first and count (`mission.hints.told`, `learned`; `chain` is also `hooked`).
- **`draught.js`**: the bar of `bossBar({boss: 'receiver'})`, which also comes by itself on `receiver:start`: a hull of three holds, one a phase, that fill from the stern forward. Dry is what is left. Amber rim while `open` or `staggered`. Chips `cock_1..4`, `pump_1..3`, `drum`; `targetParts` may hold names or the parts, one with `open: false` is not lit.
- **Also**: `RECEIVER` on a starboard plate, `HARBOUR PA`, `--starboard`, a green edge for `receiver_tag*`, no red flash for `washed`, water instead of torn cloud while overboard on train 8, warning wedges for `receiver:attack` telegraphs and for a paddle that somebody else opens with the player in its lane, only a dot for a crosshair while swimming, causes of death, tips, a line in the credits, "The Cut" and "On a barge" in the incident report, chapters 31 to 34 (`PART_EIGHT`), the title line.
- **Chapters**: more than thirty stand in three columns, `.chapters.three`; in windows under 1100 px without their second line.
- **Report**: `stats.paddles`, `washed`, `fished`. Headed "Wound up" as soon as `stats.paddles` exists. "Caught by Lark" adds `caught` and `fished` and says how many were with the boathook.
- **Tests**: `npx vitest run tests/ui.cut.test.js` (35 s), only the interface real. `HP_SHOTS=<folder>` keeps pictures of the main screens.
- **Differs**: the bar's fill is a darker shade of `--starboard`, so that it does not outshine the lamp. The compartments rely on each phase being a third of `receiver.health`, as it is in the module and the stand-in.
- **Needs from others**
  - *hazards*: keep `gate.dead` (a set of plate markers) for `gates.lock(..., plate)`. Without it a plate locked by itself would look as if it answered.
  - *mission*: the three numbers in `newStats()`, and the checkpoint id `basin`.
  - *receiver*: `alive` and `open` on the entries of `parts`.
- **Gaps**: judged from still pictures, on the stand-ins and once with all modules real while they were half finished (`midnight`, `smallhours`; phase 1 of the fight only). Not seen in `firstlight`. The drops, the green edge and the level moving were not judged in motion. Never played by hand. Chromium only, simulated gamepad.

# Part nine: the interface

- **`worksplan.js`**: the ice works from above, from `LAYOUT.cars9`, on the pause and chapters pages when `convoy.train === 9`; ahead is to the right, the player's right is down. A plan and not a section, because everything lies at one level. `worksPlan({boss, scale})`, `markWorks(svg, {pos, yaw, goal, sheets, patches, colds, hoppers, boss, section, open})` (world metres), `trackWorks(svg, ctx)` reads all of it from the game every frame the page is up, `worksAt(ctx)` gives a section id. Ice white, water black, dashed while either changes; holes and floes black, grit brown-pink. Cold plates round, hoppers square, hollow when spent or empty, grey when locked; a hopper on the chain is drawn where it is. `trusteeAt(B)`: it faces from `center` to `eyes`.
- **`platesign.js`**: beside the crosshair at a plate, up to 70 m, not through anything solid, not while swimming. `icePlateInSight(ctx, eye, dir, out)` gives `{kind: 'cold' | 'salt', o}` (`out.panel`, `out.dist`), `coldState(ctx, c, panel)`, `saltState(ctx, h, vel)`, `icePlateWords()` work without a page. States in this order: `locked` and `spent` (a bar), `under` (cross), `hit` (tick), `''`. A plate that has been hit and is about to act shows nothing.
  - Cold: the player wading is a cross. The player swimming is none: that costs nothing, the small print says "Puts you on top". In a sheet that is ice, only who is in one of its holes counts.
  - Salt: `landing(h)` is where the load will really come down: a hopper on the chain goes on during its warning. `floorUnder()` says hole, grit, water or heap. A coat of rime is named.
  - `trusteeUnder()`: in phase two a tick when a coil that is still caked is under the load. In phase one a tick only when it comes over the circle just after the ice has gone, from how fast it went between two looks. Phase three: robots only.
  - `PlateFrame` draws the sheet or the circle in the picture, amber, red with the player in it. Sheets with `big` get the line only.
- **`icehud.js`**
  - `ColdDial`: `plant.cold`, a fan beside the objective from the checkpoint `plant` on, not in the Night Shift, without numbers. `trustee:snap` `warn` takes the hand to the end over `time`, `blow` lets it go.
  - `FrostEdge`: ferns from the corners while `player.held`, on any train, fainter behind the numbers. Gone at once after a dash.
  - `IceHints`: `held, coat, cold, salt, ice`. The mission's own hints go first and count (`mission.hints.told`, `learned`; names in `SAME`).
- **`spirit.js`**: the bar of `bossBar({boss: 'trustee'})`, which also comes by itself on `trustee:start`. A thermometer lying down, a third a phase. Amber rim while `open` or `staggered`. Chips `runner_1..4`, `coil_1..3`, `drum`.
- **Also**: `TRUSTEE` on a purple plate, `WORKS PA`, a purple edge for `trustee_seal*` as `info.weapon` or `seal` as `by` of `player:held`, warning wedges for `trustee:attack` telegraphs, causes of death, tips, a line in the credits, "The ice works" in the incident report, `CAR` and `PART_NINE` for chapters 35 to 38 (names and lines come from the mission), the title line.
- **`--stamp`** is `#b041ff` now. The company store had used that name for its orange: that is `--rubber`, unchanged to look at.
- **Report**: `stats.plates`, `held`, `dropped`, `slid`. Headed "Discharged" as soon as `stats.plates` exists. Twelve cells or more stand seven abreast.
- **Tests**: `npx vitest run tests/ui.works.test.js` (50 s on a free machine), only the interface real. `HP_SHOTS=<folder>` keeps pictures of the main screens.
- **Differs**: no wedge when somebody else trips a plate with the player in its way; the hazards draw that. No marker at the Trustee's `defrost` plate, which the contract does not ask for.
- **Needs from others**
  - *hazards*: `moving` on a hopper, `panels[].root`, `dead` on a cold plate (all there now).
  - *enemies*: `enemy.rimed`, `enemy:rime`.
  - *mission*: the four numbers in `newStats()` (there now) and the checkpoint id `plant`.
- **Gaps**: judged from still pictures, never played by hand. Sign, frame, frost, purple edge and dial were seen once against the real works, environment and Trustee (`mole`, `pond`); not in `coldroom` or `thaw`, the thermometer only on black. Phase one's tick is tested with a made-up course, not against the real Trustee's figure of eight. The coat hint and the coat on the sign were tested with a stand-in robot. Chromium only, simulated gamepad.

**Requests to the lead**: none.

**After integration.** Nothing had to change. The two plates can be told apart at 30 m by shape alone, in the sun and in the cold store. Stamp purple, the green of a med kit and the amber of the plates were seen together on the pond.

# Part ten: the interface

- **`stationplan.js`**: the electric works from above, from `LAYOUT.cars10`, on the pause and chapters pages when `convoy.train === 10`; ahead is to the right, the player's right is down. `stationPlan({boss, scale})`, `markStation(svg, {pos, yaw, goal, pans, bars, pipes, motors, pillars, soon, boss, section, open})` (world metres), `trackStation(svg, ctx)` reads all of it from the game every frame the page is up, `stationAt(ctx)` gives a section id. Dry pans clay and dashed, wet ones pale, live ones vitriol, a blue frame on those that `danger()` says are next. Bars copper, dashed overhead, blue while live. Breakers round, standpipes square, hollow when spent, grey when locked.
- **`voltsign.js`**: beside the crosshair at a plate, up to 70 m, not through anything solid. `voltPlateInSight(ctx, eye, dir, out)` gives `{kind: 'breaker' | 'pipe', o}`, `runOf(ctx, bar)` the run (`{bars, pans: [{id, wet, t}]}`, from `current.reach`, plus the dry pans it stops at), `breakerState()`, `pipeState()`, `voltWords()`; all work without a page. States in this order: `locked` and `spent` (a bar), `under` (cross), `hit` (tick), `''`. Under the words a small square a pan, filled if wet. `RunFrame` outlines the pans in the picture, red for the player's own, dashed where it stops.
  - A condenser that is not earthed gets no tick, nor does anybody else in its pan: "The condenser drinks it".
  - The Charge gets one when a pan under it goes live (phase one, led by how fast it goes) or a tier that still has its crust stands over one (phase two).
- **`volthud.js`**
  - `FootSign`, by the health, where the cap lamp was: "In brine", "Dry pan", "Live", "On a lead", "Insulated" (over a pan, or on boards or a mat); nothing on ordinary ground.
  - `StrikeWarning`: "Off the brine" or "Away from the bar" with an arrow to the nearest boards, mat or edge, and a blue flicker at the edge, from `convoyArt.danger()`; the full edge from `player:shock` and for `info.weapon` `shock` and `charge_*` on train 10. The violet edge of the live rail is as it was. `charge:surge` `warn` counts for every wet pan (or only its `pans`, if it says so); `charge:sweep` is not listened to, because `danger()` knows the time of each pan.
  - `Motors`: what the bars of this section are driving, one line a bar, and how much of `VOLT.run` is left; under the objective.
  - `ChargeDial`: `station.charge`, a square meter beside the objective from the checkpoint `bustunnel` on, not in the Night Shift, without numbers. A surge takes the needle to the end.
  - `VoltHints`: `breaker, pipe, boards, lead, drink`. The mission's own go first and count (names in `SAME`).
- **`meter.js`**: the bar of `bossBar({boss: 'charge'})`, which also comes by itself on `charge:start`: the scale of a meter lying flat, a third a phase ("Floating", "Crystallised", "Enforcement"). Amber rim while `open` or `staggered`. Chips `string_1..4`, `tier_1..3`, `fuse`; one that is bared is lit, with a line under it that runs out over the `time` of `charge:open`.
- **Also**: `CHARGE` on a vitriol plate, `WORKS PA` on train 10, `--vitriol`, warning wedges for `charge:attack` telegraphs, causes of death (by who made it live: "Completed the circuit" is one's own shot), tips, "Secured by" in the credits, "The electric works" in the incident report, `CAR` and `PART_TEN` for chapters 39 to 42 (names and lines come from the mission), the title line, which now ends "one canal, two works" so that it stays on one line.
- **Report**: `stats.breakers`, `shocked`, `pillars`, `ran`. Headed "Satisfied" as soon as `stats.breakers` exists. Seventeen cells, seven abreast; from fifteen on, and in low windows always, the credits under it stand in two columns.
- **Tests**: `npx vitest run tests/ui.station.test.js` (95 s on a busy machine), only the interface real. `HP_SHOTS=<folder>` keeps pictures of the main screens.
- **Needs from others**
  - *hazards*: `t` on a motor is the seconds it still runs; `dead` on a bar for a plate locked by itself; `danger()` with the time of every pan (all there now).
  - *enemies*: `enemy.earthed`; `enemy:lead` with `stage: 'part'` also when a jumper dies (its death counts too).
  - *charge*: `open` and `alive` on the entries of `parts`.
  - *mission*: the four numbers in `newStats()` (there now) and the checkpoint id `bustunnel`.
- **Gaps**: judged from still pictures, never played by hand. Seen once against the real hazards and the real Charge while they were half finished (phases one and three standing, no attack); not against the real environment, art, robots or weathers. Leads and condensers tested only with stand-ins. Flicker and needle not judged in motion. Chromium only, simulated gamepad.

**Requests to the lead**
- `src/stubs/current.js`, `dangers()` (line 73): with a jumper's lead lying, `reach()` names the lead (`lead_1`), `panOf()` finds no such pan, and `danger()` throws while a bar with a lead on it is in its warning. Skip what `panOf` does not know, as the real hazards do.
## Part eleven: the Crown
Files: `minsterplan.js` (plan), `rainsign.js` (sign at the plates), `rainhud.js` (word by the health, warning, edge, arrow to the stairs, rain dial, hints), `regalia.js` (boss bar); section "The Crown" at the end of `style.css`. Nothing loads for it.

- **Boss bar** `bossBar({boss: 'crown'})`, comes up by itself on `crown:start`: eight arches over a gold line, an arch an eighth of `health`. Phases "In state", "In person", "In abeyance"; chips `rib_1..4`, `arch_1..8` (shown as 1 to 8), `vacancy`. A chip is lit by the part's `open`, or by `crown:open` / `crown:gild`, with a line for the time left.
- **Plan** `minsterPlan({boss, scale})`, `trackMinster(s, ctx)`: stones white, grey, dashed, gone by stage; slabs that are gone are black; rings, awnings, loads, gates; vault and stairs of the crypt only while the player is in it. Chapters 43 to 46.
- **Sign** (`ret.rain`): `takesOf()` asks `physics.melt.reach()`, so it says what the water will do. Pictures for walls, floors, loads with a number. Cross: the player is in the ring, on a slab that goes, or under the load. Tick: a robot is, or the Crown (`canopy` in phase one, `gilt` in phase two, led by its speed). For an awning: what it keeps dry, "It likes to keep dry" in phase two. The plates by the altar (`crown.plates`, `crown.plate`) in phase three. It reads the lists of `convoyArt`, never a target's `of`.
- **Word** by the health: Under a stream, In the crypt, Under cover. **Warning** over the crosshair from `convoyArt.danger()`: OUT OF THE RING, THE FLOOR IS GOING, IT IS COMING DOWN, arrow to the nearest clear place. In the crypt a pale arrow and the metres to the foot of the nearest stairs.
- **Rain dial** beside the objective from checkpoint `stairfoot` on (or in `crossing` without a mission), not in the Night Shift. It shows `convoyArt.minster.left`, moves only when that does, no numbers.
- **Hints** `RAIN_HINTS`: `spout, awning, floor, crypt, verger, mason, tribute`. They give way to the mission's and count what it has told or taught under the same names.
- **Report**: heading "Disclaimed" when `stats.spouts` exists; cells for `spouts` with `stones`, and `loads`; `dropped` becomes "Dropped, through ice and floor", as the mission counts both in it. Causes for `spout` (and `by: 'crown'`), `load`, `verger`, `mason`, `crown_*`. Speaker THE CROWN, `--sovereign`.
- **Test**: `npx vitest run tests/ui.minster.test.js` (Node, and a browser at seven window sizes; one test in Node with the real rain). `HP_SHOTS=<folder>` keeps pictures.
- **Known gaps.** Never played by hand. Seen with the real Crown, sections and rain in stills only. The sign promises what `reach()` says at the moment of looking: a robot that walks on is not led, only the Crown is.
## Part twelve: the Lodestar
Files: `lodestarplan.js` (plan), `coilsign.js` (sign at the plates), `bendtrace.js` (the way of a shot), `magnethud.js` (word by the health, warning, hints), `compass.js` (dial), `coat.js` (boss bar); section "The Lodestar" at the end of `style.css`. Nothing loads for it. Colour `--lodestone`, only on what a coil does, never on anything one can use.

- **Two campaigns on the title.** `CAMPAIGNS` in `menus.js` (name, line, chapters, first beat). Rows: Continue (campaign, chapter, time; `progress.last`, whichever campaign it is in), two cards with one stroke a chapter, Night Shift, Company store, and a line of small buttons. A card asks for the difficulty (`_level`, `_level2`) and starts `null` or `buoy`. `_grid(screen)` gives any page rows: up and down between `[data-row]`, left and right along one, the same for keys and gamepad. Chapters: 47 to 50 under a heading of their own.
- **Boss bar** `bossBar({boss: 'lift'})`, comes up by itself on `lift:start`: six riveted plates on a violet line, a plate a sixth of `health`; it lets go and drops. Phases "On the hook", "Under way", "No cure"; chips `wreck_1..6`, `foot_1..4`, `core`, lit by the part's `open` or by `lift:open`, with a line for the time left.
- **Plan** `lodestarPlan({boss, scale})`, `trackLodestar(s, ctx)`: coils by state, rings (faint in the section one is in, filled while on), plating, scrap where it is, lanes in red, gates, the Lift. On a wall the arrow points the way the head does.
- **Sign** (`ret.coil`): `takesOf()` asks `physics.magnet.reachOf()` and, for a piece that is not where it lay, its owner's `at`; robots are whoever is steel, in reach and in sight. Tick: somebody in a lane, or the Lift would lose something. Cross: the player is in a lane, on the plating, or under the load. Square plate: `dropsOf()`; who is pinned comes from `enemy:pinned`. The plates on the gantry legs in phase three. Lanes, plating and the place under the load are drawn into the picture (`coilframe`).
- **Way of a shot** (`hud.bend`): `shotPath(ctx)` follows `magnet.bend()` and stops at walls. It is drawn from the muzzle, because a bend seen from where it begins looks straight; what lies behind something is dotted. Ring: a wall; full red ring: somebody; red cross: a face eats it. Hidden with an amber plate in the crosshair (`combat._aimed`), for guns that pour or arc, while sprinting.
- **Word**: On the plating, Letting go (`danger()` or `lift:plating` with `stage: 'warn'`), In the lane. **Warning** over the crosshair: OUT OF THE LANE, IT IS COMING DOWN, with an arrow along whatever one stands on.
- **Compass** beside the objective from checkpoint `gantry` on (or in `magnethouse` without a mission), not in the Night Shift. It shows `convoyArt.lodestar.dev`, moves only when that does, no numbers.
- **On a wall**: `turnTo(player, direction)` in `geometry.js` replaces `bearing(.., viewYaw)` in the reticle: damage arrows and warning wedges are measured round the player's own up. There is no other compass in the HUD. The turning red crosshair no longer asks for a wall in the straight line when the hit is behind a bend.
- **Hints** `MAG_HINTS`: `coil, cut, bend, walk, brasshand, keeper`. They give way to the mission's and count what it has told or taught (`plating` is `walk`).
- **Report**: heading "Let go" when `progress.isSecond(mission.checkpoint)`, best time of that campaign; cells for `coils` with `scrap`, `bent`, `pinned`. Credits stand in two columns under every report now. Causes for `scrap` (and `by: 'lift'`), `brasshand`, `spike`, `keeper`, `lift_*`. Speaker THE LIFT.
- **Test**: `npx vitest run tests/ui.lodestar.test.js --maxWorkers=1` (Node, and a browser at seven window sizes, 90 s). `HP_SHOTS=<folder>` keeps pictures.
- **Different from the contract.** The bar's plates follow `health`, not `wreck_n`: four plates end phase one, and the bar has to last for three. The words "Letting go" and the warning over the crosshair were not asked for.
- **Known gaps.** Never played by hand; seen in stills, also with the real coils, sections, Lift, player and guns (after deck, wreck hold, foredeck in phase one), not with the real robots. The sign says what would happen at the moment of looking: nobody is led. Each campaign keeps its own run: `progress.kept` is the one that is not being played, and the title has a second, smaller Continue for it.
