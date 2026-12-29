# HARDPAN

A first-person shooter on a runaway land-train crossing a salt desert. It runs in the browser.

The Meridian is hauling eleven thousand tonnes of salt towards a town and nobody is at the wheel. You get dropped on the last car. The brakes are at the front. In between are a few hundred metres of moving deck, a crew of machines that would rather you left, and Foreman, who runs the place and has very firm views about schedules.

It turns out the brakes answer to somebody else. A second train, the Vesper, runs on the line beside the first: a foundry on tracks, crossing a plain of black glass at night. So you go over there too.

And then both trains have stopped, the sun is coming up, and the yard at the end of the line gets on the horn to say that you are nine hours late. Dispatch has a third train ready to push the first one into town. This part you do on foot, on ground that stays where it is, among loose wagons that do not.

That leaves breakfast. The town at the end of the line is Basin Nine, it is late morning, and the shutters are all down. Head Office has been through the figures: three trains lost, one yard closed. It is writing the town off, and the boilers of the brine works, which stand right over it, are being run up to see to that. The way through is over the roofs, on a ropeway that carries salt. The Paymaster is waiting at the far end. It has legs.

Lunch is short. The chime goes again, and Head Office gives notice of an extraordinary general meeting, to be held at once: the timetable is to resume, one service an hour, through the town, with nobody driving. Head Office is the tower at the end of the company line. It has never had a visitor, which is why the stairs were never finished. You go up in the goods hoists instead, through the front hall, Records and the Counting House, past several hundred desks with nobody at them. The boardroom is at the top. The Chairman is already in the chair.

So the meeting is closed, no train leaves, and the buckets on the ropeway are still running. They are full. Nobody has asked for any salt since lunch. It is coming from Number One Pit, straight down under the tower, where the first machine the company ever bought was once given a tonnage with no upper limit and has never been told to stop. It ran out of salt it was allowed to cut some hours ago, so now it is taking the pillars, and the pillars are what the town is standing on. You ride the cage down with a borrowed lamp and go through the landing, the belt road and the old rooms to the working face. Number One has never had a voice. It rings bells, and Lark has the card that says what they mean.

Then the cage comes up into the sunset, and Lark is at last going to get breakfast, as supper. A shadow crosses the town. When Head Office wrote Basin Nine off at noon it filed a claim, because that is what one does, and the insurer has come to assess it: the Underwriter, four hundred and thirty metres of airship, very sorry for your loss. The claim says total. The town is still there. So the ship is dropping salt on it, ten tonnes a block, until the loss and the claim agree. Lark has taken the doors off the skiff. You fight from its deck while she flies, and then you go aboard: in at the freight mouth, along the keel, out onto the back of the ship in the wind, and down to the trim deck, where everything it weighs hangs from one pair of scales. Nothing up there stands on anything. It all hangs from gas, and the gas has valves.

Supper is on the table when it strikes twelve. That is the end of the company's day, and the books have to balance. They are short by three trains, a yard, a tower, a pit and an insurer, so the company is insolvent, and the bank appoints a Receiver on the stroke. It has been in the harbour for sixty years. Everybody took it for a crane. The order says the company is to go into liquidation, and the Receiver reads things one way: the asset is salt, salt is made liquid with water, and the sea is at the bottom of the canal. It turns out there are eight more basins below Basin Nine. It is running their pumps backwards, bringing the sea up the hill lock by lock and tipping it down the shaft of Number One Pit, where the pillars are also salt. Lark has the supper put in the oven. You walk down the canal in the dark, past the wharf, the flight and the graving dock, to Basin One, where the Receiver stands on four legs in the water. Every gate on the way has an amber plate, and behind every gate there is a good deal of water that would rather be lower down. If it all goes well there will be breakfast. It will even be morning.

It is morning, breakfast is on the table, and Lark pours the coffee. It does not come out of the pot. The Receiver is wound up, so there is nobody left to carry out its order, and in the meantime the bank has gone back to the court for a freezing order: nothing belonging to the company is to be moved, sold or otherwise dealt with until the hearing. A Trustee is appointed to hold it all as it stands. It has been at the end of the harbour mole for sixty years, in the company's ice works, keeping the floors glazed so the blocks would run. Everybody took it for part of the plant. It has only ever read things one way. An ice works is the one place where the company's salt makes cold, so the Trustee is running the compressors flat out and sending the brine up the mains of the canal, and the frost is walking up the hill: the sea gate, the dock, the flight, the coffee. The order says persons too. The skiff is frozen to its mooring, and Lark's chair is frozen to the street with Lark in it. You go down the canal the quick way, sitting down, and out along the mole on foot, over the fish quay, through the tank room and the cold store, to the pond behind the engine house, where the Trustee goes round and round on four runners to see that nothing moves. There are two kinds of amber plate out there. One makes ice and one lets it go, and it is worth looking what stands where before you shoot. When it is over you shut a valve by hand. Breakfast goes back on the stove.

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

Then open http://127.0.0.1:5173. A first run takes a little over three hours, and progress is saved at every checkpoint.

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
| Cap lamp on and off, in the pit | T | d-pad down |
| Pause | Esc or P | Start |

**Night Shift**, on the title screen, is the other way to play: no story, one life. You clear a car, pick one of three upgrades, and get moved to the next car, which has more robots on it than the last one did. There are twenty-one places it can send you. The yard, the town, two halls of Head Office, two districts of the pit, two sections of the airship, two stretches of the canal and two rooms of the ice works count as cars here, so some nights you end up in the rows or at the brine works, some nights you are filed under Records, some nights you are down on the belt road or in the old rooms with a lamp on your head, some nights you are four hundred metres up, in the keel or out on the back in the wind, some nights you are beside the water, on the lower locks of the flight or on the floor of the graving dock, which does not stay a floor, and some nights you are in the tank room or the cold store, where the floor is only a floor for as long as nobody salts it. Every fifth car is an inspection, which is what the company calls sending the heavy machines. It goes on until you die. Your best round and score are kept, and the campaign's progress is not touched.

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
- In the pit the roof stands on props, and every prop has an amber plate. Shoot it and that bay comes down on whoever is under it. A frame shows you which bay. A tick beside the crosshair means somebody is standing there, and a cross means it is you.
- A fall in a roadway shuts the road for a while. Only a hewer gets through one, and it is busy while it does.
- A fall in a room leaves a heap. Climb it, and from the top you can reach the ledge above. That is often the only way on.
- With your lamp on, you see them and they see you. Put it out and they lose you at a distance, while you can still see their eyes. Firing gives you away again. The word beside the lamp says "Unseen" when it has worked.
- Hewers carry a floodlight and find you in the dark. Shoot it out.
- A shotfirer wants a prop with you beside it, so it can bring the roof down for you. Shoot it before it gets there, or shoot the charge off the prop, or just leave.
- The belts go through the air doors and you do not, so step on and stand still. Get off before the end. There is a breaker at the end.
- Some machines come in riding on a belt. Shoot the amber plate on its switch, or use the switch, and the belt runs the other way, into the breaker, with them on it.
- Number One's lamps are the only white light down there. What they light, it is about to hit.
- On the airship an amber panel lets the gas out of a cell, and the gas comes out of the valve hard enough to throw whoever stands there over the edge. Look where the valve points before you shoot. The arrow beside the crosshair shows which way it blows. A tick means somebody is standing in the way, and a cross means it is you.
- A cell with no gas in it hangs slack for a quarter of a minute. Where it filled the passage you can now walk under it or over it, and where it had netting you can climb. Then it fills up again.
- A valve under a grating points up. Stand on it first, then shoot the panel.
- Up here a fall does hurt. Lark catches you and puts you back where you last stood safely, and it costs a quarter of your health, but never the last of it.
- On the skiff, crouch behind the plates when a gun opens on you. The panel just aft of the gun blows it off. When the doors overhead open, go to the other end of the deck.
- On the back of the ship the streamers stand up before a gust comes, and the dial beside the objective climbs. Get behind something, or crouch.
- Nothing shifts a rigger while it is clipped to its line. Shoot the line, or the reel on its back. The same goes for an adjuster and the block it carries: break the block, or wait until it throws it, and it weighs nothing.
- On the canal an amber plate opens a paddle, and the lock above runs into the one below. For a couple of seconds a race comes out of it that takes everybody in its lane along. Look which way it will run before you shoot. A tick beside the crosshair means somebody is standing in the lane, and a cross means it is you.
- What was a lock full of water is then a floor, and a culvert that was full is a tunnel. Given time, the canal puts itself back.
- Barges float. Fill the lock and the barge brings you up to the quay, empty it and it sets you down on the bottom. No barge will do too: stand in an empty lock while it fills and you arrive at the top swimming.
- You cannot shoot while you swim. Up to the chest you can, only slowly. Water does not hurt, from any height.
- Swim at the orange rungs and you climb them. Where the edge is low enough, jump and you pull yourself out.
- If a race takes you over a weir, Lark gets you out with the boathook and puts you back where you last stood dry. It costs some health, but never the last of it.
- Bullets do not get far under water. Grenades do not mind.
- Leggers walk on the water and stand off where you cannot follow. Take the water away and they are on the bottom, on feet made for something else.
- Divers walk along the bottom. Follow the bubbles. The little float going about above one is its air: shoot it, and the diver has to come up at once and needs a moment. When it throws its chain, dash, or shoot the winch on its chest.
- The dial beside the objective is the water in the pit. That is not a countdown either.
- The Receiver tags what it means to take. A green circle is where the next thing comes down, and green that is already burning is worth leaving. What it cares about it keeps below the waterline, so move the waterline.
- On ice you go where you were going. A slide does not slow down for as long as you hold it, a dash goes twice as far, and a run of ice with a lip at the end throws you over a gap that no slide on stone would clear. The brown-pink grit is footing. Stand on it to fight.
- In the ice works there are two amber plates, and they undo each other. The round one sits on a brine main and freezes the water beside it in about a second. The square one hangs on a hopper overhead and drops two tonnes of salt, and where that lands on ice there is a hole.
- Freeze a channel and it is a road. Freeze it with somebody wading in it and they are held fast for a few seconds, and brittle. Salt the ice and whoever stands in the circle goes through it. Freeze it again and the lid is shut. A tick beside the crosshair means somebody would be caught, and a cross means it is you.
- Salt on ice that lies on solid ground, or over shallow water, makes no hole. It makes grit, for a while. Everything goes back to how it was, given time.
- If the ice closes round your feet, dash. Nobody gets under it: a hole with you in it puts you back on top.
- A robot that is hit on ice slides until something stops it. A wall will do, and so will a hole.
- Packers are the fastest things you will meet, on ice, and next to helpless off it. Put grit or a hole in front of one, or fight it from a floor.
- A sealer wears a coat of rime, and most of what you fire stays in the coat. Salt takes it off. The tank on its back is worth shooting, because a sealer that has lost it freezes itself. It also goes round shutting your holes.
- The dial beside the objective is how far up the hill the cold has got. You will have guessed that it is not a countdown.
- What the Trustee means to keep it stamps, in purple. Keep moving and the stamps miss. It weighs sixty tonnes and it stops no better on ice than you do, so put a hole in its way, or stand where there is a bank behind you and then do not stand there. When the dial jumps, get something solid between you and it.
- Reset game, on the title and pause screens, erases your progress and settings after asking once.
- If it runs badly, lower the quality in the settings. On automatic it adjusts the resolution by itself.

## What's in here

Everything is made for this project: the vehicles, robots and guns are modelled by scripts in Blender, the smoke and fire are simulated, and the sound, music and voices are rendered from code. The metal, rust and salt start from CC0 scans by [Poly Haven](https://polyhaven.com). The full list is in [docs/CREDITS.md](docs/CREDITS.md).

```
src/core       physics on moving vehicles, combat, camera, input, game loop
src/world      the layout of the train and how it moves
src/render     lighting, post-processing, worn-metal materials
src/environment  salt flats, the Char, the yard, the town, the view from Head Office, the pit, the town
               from four hundred metres up, the way down to the sea, the frozen sea, sky, weather
src/convoy     the train itself: tracks, doors, gantry, steam, barrels, slag, hammers, wagons, ropeway,
               and Head Office: hoists, rolling stacks, a floor that moves; and the pit: props and falls,
               belts, lighting mains, the cage; and the airship: gas cells, gusts, ballast, gun
               blisters, the deck of the skiff; and the canal: locks, races, barges, pumps, the sea gate;
               and the ice works: sheets of ice, cold plates, salt hoppers, frost
src/player, src/weapons, src/enemies, src/turrets, src/boss, src/auditor, src/dispatch, src/paymaster,
src/chairman, src/numberone, src/underwriter, src/receiver, src/trustee
src/fx, src/audio, src/ui, src/mission
tools          Blender, texture and sound scripts, screenshot and test tools
docs           architecture, notes per module, credits
```

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts fit together.

## Working on it

```bash
npm test
```

The tests boot the real game without a screen. One of them walks every route through the level, one mashes random buttons to look for places to get stuck, and one plays the campaign. For a full campaign with every module on every difficulty (allow three and a half hours):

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
