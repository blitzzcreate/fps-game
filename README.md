# HARDPAN

A first-person shooter on a runaway land-train crossing a salt desert. It runs in the browser.

The Meridian is hauling eleven thousand tonnes of salt towards a town and nobody is at the wheel. You get dropped on the last car. The brakes are at the front. In between are a few hundred metres of moving deck, a crew of machines that would rather you left, and Foreman, who runs the place and has very firm views about schedules.

It turns out the brakes answer to somebody else. A second train, the Vesper, runs on the line beside the first: a foundry on tracks, crossing a plain of black glass at night. So you go over there too.

And then both trains have stopped, the sun is coming up, and the yard at the end of the line gets on the horn to say that you are nine hours late. Dispatch has a third train ready to push the first one into town. This part you do on foot, on ground that stays where it is, among loose wagons that do not.

That leaves breakfast. The town at the end of the line is Basin Nine, it is late morning, and the shutters are all down. Head Office has been through the figures: three trains lost, one yard closed. It is writing the town off, and the boilers of the brine works, which stand right over it, are being run up to see to that. The way through is over the roofs, on a ropeway that carries salt. The Paymaster is waiting at the far end. It has legs.

Lunch is short. The chime goes again, and Head Office gives notice of an extraordinary general meeting, to be held at once: the timetable is to resume, one service an hour, through the town, with nobody driving. Head Office is the tower at the end of the company line. It has never had a visitor, which is why the stairs were never finished. You go up in the goods hoists instead, through the front hall, Records and the Counting House, past several hundred desks with nobody at them. The boardroom is at the top. The Chairman is already in the chair.

![The engine of the Meridian pushing through the salt](docs/images/engine.jpg)

| | |
|---|---|
| ![Crew units on the cargo car](docs/images/deck.jpg) | ![Foreman holding on to the gun deck](docs/images/boss.jpg) |

## Playing it

You need [Node.js](https://nodejs.org) 20.19 or newer and a desktop browser with a real graphics card. Chrome or Edge is the safest choice.

```bash
npm install
```

```bash
npm run dev
```

Then open http://127.0.0.1:5173. A first run takes about an hour and three quarters, and progress is saved at every checkpoint.

| | Keyboard and mouse | Gamepad |
|---|---|---|
| Move, look | W A S D, mouse | sticks |
| Sprint | Shift | left stick click |
| Jump, climb | Space | A |
| Slide while running, crouch otherwise | C | B |
| Dash | Q | right bumper |
| Fire, aim | left, right mouse button | triggers |
| Reload (hold to look the gun over) | R | X |
| Weapons | 1 2 3, wheel, F | Y, d-pad |
| Grenade, melee | G, V | left bumper, right stick click |
| Use, throw the points | E | d-pad up |
| Pause | Esc or P | Start |

**Night Shift**, on the title screen, is the other way to play: no story, one life. You clear a car, pick one of three upgrades, and get moved to the next car, which has more robots on it than the last one did. There are thirteen places it can send you. The yard, the town and two halls of Head Office count as cars here, so some nights you end up in the rows or at the brine works, and some nights you are filed under Records. Every fifth car is an inspection, which is what the company calls sending the heavy machines. It goes on until you die. Your best round and score are kept, and the campaign's progress is not touched.

You go in with one gun. More turn up in crates along the way, up to three. The company pays in scrip, more for a longer run, and scrip buys four more guns at the company store on the title screen. Every gun also keeps count of what it has destroyed: use one long enough and it gets better parts, and in the end a paint job. Those parts work in the campaign too.

**Photo mode** is in the pause menu. Everything stands still and the camera comes loose. Hold the left mouse button and drag to look, fly with W A S D, go up with Space and down with C, and hold Shift to hurry. The wheel zooms. F saves the picture as a PNG, without the panel in it. H hides the panel, R puts the camera back where it was, Esc returns to the pause menu. On a gamepad the sticks fly and look, the triggers go up and down, and A, Y, X and B do what F, H, R and Esc do. The robots hold their pose the whole time, which is more than they do otherwise.

A few things worth knowing:

- Slide into a jump and you keep the speed. That is how you clear the wide gaps.
- A dash makes you untouchable for a moment. Use it on anything that glows before it hits you.
- Health comes back by itself, but only up to the next quarter. The white med kits with the green cross do the rest: walk over one. The open orange boxes are ammunition. Used ones come back: ammunition after 30 seconds, med kits after 45.
- Shields stop everything from the front. Walk around them.
- On the Vesper the orange parts of the floor burn, and so does the circle under a ladle that is about to pour.
- Drop hammers flash their lamps just before they fall. Go under while they are on the way up.
- Green beams are repairs. Shoot the small drone at the other end first.
- In the yard, red lamps on a road mean a wagon is coming down it. Wagons kill whatever they meet, and hurt you badly.
- The lever with the amber plate throws the points. Use it, or shoot the plate from wherever you are. The next wagon then takes the siding, along with anyone standing on it.
- A dash snaps a coupler's chain. The live rail is only live while its yellow boards are lit.
- In the town, look up. Salt buckets run on a cable over the roofs, and one passes level with a roof wherever you are meant to step on. It carries you over whatever is in the way. Jump off when you like, falling does not hurt.
- Every full bucket hangs from an amber plate. Shoot it and two tonnes of salt land on whoever is underneath. A tick beside the crosshair means somebody is. The heap stays for a while and makes good cover.
- Bailiffs do not use doors so much as remove them. Two thuds and some dust from a shut panel mean one is about to come through it. It is off balance for a moment afterwards, which is when to shoot.
- Linemen hang under the cable. Break the trolley and they fall.
- The brine pans scald for as long as you stand in them. Steam comes up through the grates, and the circle on the ground shows where.
- The dial beside the objective is the pressure in the town's boilers. It is not a countdown. It is still not good news.
- In Head Office the hoists are the way up. Step on when the car stops, and it takes you to the next gallery. The small cars that never stop are for stepping on as they pass.
- The amber plate under a hoist car is its brake. Shoot it and the car lands on whoever is in the pit. It works like the salt: a tick beside the crosshair means somebody is, and what is left of the car makes good cover for a while.
- When a car comes down, its counterweight goes up, a good deal faster than the car ever did. Stand on the weight, shoot the plate, and you are on the top gallery. An arrow beside the crosshair means it will take you too.
- The filing stacks in Records roll shut. Red lamps along an aisle mean that aisle is next. It works on robots as well.
- Ushers ride the hoists and hang a guard over the plate. It only covers the front, so shoot from underneath or from behind. An usher goes down with its car.
- Registrars plant a steel ledger and stand behind it. Go round it, or drop a car on both. Without the ledger they are much easier to hurt, and in much more of a hurry.
- Reset game, on the title and pause screens, erases your progress and settings after asking once.
- If it runs badly, lower the quality in the settings. On automatic it adjusts the resolution by itself.

## What's in here

Everything is made for this project: the vehicles, robots and guns are modelled by scripts in Blender, the smoke and fire are simulated, and the sound, music and voices are rendered from code. The metal, rust and salt start from CC0 scans by [Poly Haven](https://polyhaven.com). The full list is in [docs/CREDITS.md](docs/CREDITS.md).

```
src/core       physics on moving vehicles, combat, camera, input, game loop
src/world      the layout of the train and how it moves
src/render     lighting, post-processing, worn-metal materials
src/environment  salt flats, the Char, the yard, the town, the view from Head Office, sky, weather
src/convoy     the train itself: tracks, doors, gantry, steam, barrels, slag, hammers, wagons, ropeway,
               and Head Office: hoists, rolling stacks, a floor that moves
src/player, src/weapons, src/enemies, src/turrets, src/boss, src/auditor, src/dispatch, src/paymaster,
src/chairman
src/fx, src/audio, src/ui, src/mission
tools          Blender, texture and sound scripts, screenshot and test tools
docs           architecture, notes per module, credits
```

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts fit together.

## Working on it

```bash
npm test
```

The tests boot the real game without a screen. One of them walks every route through the level, one mashes random buttons to look for places to get stuck, and one plays the campaign. For a full campaign with every module on every difficulty (a few minutes):

```bash
HP_FULL=1 npx vitest run tests/mission.test.js
```

Useful while developing: `dev/play.html` takes `?cp=boss` to start at a checkpoint and `?q=low` to force a quality level.

```bash
npm run build
```

writes a static site to `dist/` that works from any folder on any web server.

```bash
node tools/build-artifact.mjs
```

turns that into `dist-artifact/` for hosts that refuse binary files, such as claude.ai artifacts: models, skies and sound packs travel as compressed text.
