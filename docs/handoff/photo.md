# Photo mode: handoff (engine half)

`src/photo/index.js`, stand-in `src/stubs/photo.js`, `tests/photo.test.js`. The panel and its keys are in `src/ui`.

## How it works
- The game stays `'paused'` (dt = 0, input off). `photo.active` is the only thing that says otherwise.
- The camera is a `cameraRig.override()`. `photo.update()` runs just before the rig, and zeroes shake and rumble there: a boss calls `setRumble` even while paused.
- On entry it notes: rig override and blend, shake, rumble, kick springs, time scale, slow motion and hitstop, `viewScene.visible`, and `render.look()` (grade with any fade in progress, depth of field, exposure). `exit()` puts all of it back and runs the rig once with dt 0, so the camera is home before the next tick starts.
- Slow motion runs out in real time during an ordinary pause. In photo mode it is held.
- After `game.reset()` nothing old is put back, because the other modules have cleaned up already.
- The weapon is hidden with `viewScene.visible`; `weapons.setHidden` is not used, it restarts the draw action.
- Limits (`photo.limits`): 30 m from the player's eye, 0.35 m above the desert, 0.2 m from solid colliders (steps of 0.15 m, pushed out along the surface).

## API
`active, available, enter(), exit(), look(dx, dy), controls, get(id), set(id, value) -> value in force, resetView(), capture(), save()`, plus `limits` and `pos` (live camera position).

- `controls` is one fixed array; its entries change in place. Besides the contract each has `def`, the default. `fov.def` and `focus.def` are set on entry.
- `set` does nothing while the mode is off. Unknown choices and non-numbers are ignored.
- Every visit starts from the defaults.
- `look` turns like the mouse does in play, slower with a long lens, and follows the picture when the camera is tilted.

| id | kind | range | default |
|---|---|---|---|
| `fov` | range, ° | 20..110 | gameplay view at entry |
| `roll` | range, ° | -90..90, positive leans the camera right | 0 |
| `blur` | range | 0..1, 0 is off | 0 |
| `focus` | range, m | 0.5..60 | distance to the middle of the picture at entry |
| `exposure` | range, stops | -2..2 | 0 |
| `grade` | choice | `asis, day, haze, storm, sunset, cine, night, ember, dawn` | `asis` |
| `gun` | toggle | | off |
| `speed` | range, m/s | 1..20, Shift is 3 times that | 6 |

Flying: W A S D, Space or E up, C or Q down, Shift fast. Gamepad: left stick, right stick, right trigger up, left trigger down.
Events: `photo {on}`, `photo:saved {name}`.

## Added elsewhere
- `render`: `look()`, `setLook(look)`, `setExposure(stops)`, `capture()`. `capture()` draws and reads in one task and uses the full 3D resolution of the quality level even when the governor has lowered it.
- `render/dof.js`: the blur is averaged over 3x3 texels; its dither was visible in stills. Cutscenes get this too.
- `fx`: speed lines are not drawn in photo mode (they are built around the camera), and barrel smoke no longer counts camera moves made while time stands still.

## Testing
- `npx vitest run tests/photo.test.js`
- `node tools/shot.mjs page "/dev/play.html?shot&at=tail:cp_tail_mid" out.png --eval "const g=__game,p=g.ctx.photo; g.step(120); g.pause(); p.enter(); p.pos.y += 6; p.set('blur',0.5); g.step(30); g.draw()"`
  In `shot` pages step the game after moving the camera, so that sprites and shadows follow.

## Known gaps
- Collision uses the gameplay colliders. The camera can enter pipes and trim that have none, and robots, turrets' moving parts and the boss.
- There is no body for the player: from outside, tracers and beams start in empty air.
- The ground keeps the motion blur it had for the player's camera.
- No 2x capture. It would need four times the memory of the 3D targets, with a risk of losing the WebGL context in a paused game, and bloom is sized in mip levels, so the glare would change.
- The sound listener follows the camera. Effects are silent while paused; room tone settles again in under a second after leaving.
- `night` and `ember` are about 0.7 stops open for daylight; use `exposure`.
- Never run on a real GPU; no real gamepad was tried.
