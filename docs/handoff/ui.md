# Night Shift: the interface

The campaign's interface is described in `mission.md`. This is what the run mode adds. `src/ui/run.js` (display during a shift), `src/ui/shift.js` (pages), hooks in `menus.js`, `hud.js`, `index.js`, and the "Night Shift" blocks of `style.css`.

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

## Testing
- `npx vitest run tests/ui` (about a minute). `ui.shift.test.js` starts its own Vite server and drives the real pages in headless Chromium: real pointer lock, simulated gamepad, six window sizes, every upgrade from `src/perks/defs.js` on a card. Without a global Playwright that part is **skipped**, not failed.
- By hand: `dev/play.html?shot&real=all`, then `__game.startRun()` or `__game.ctx.ui.choosePerk([...])`; pages count drawn time, so `__game.step(40)` gets past the 0.4 s.

## Known gaps
- "Abandon shift" does not ask first.
- With about 12 or more upgrades in an 800x450 window the list in the pause menu scrolls, by mouse wheel only.
- Checked in Chromium only, on a software renderer, never with a real gamepad.
