---
name: add-part-on-demand
description: Register a part of the HARDPAN campaign (a train, its models, hazards, art and boss) so that it loads on demand like parts two to eleven, or check that one is registered right. Use it whenever someone adds part twelve or later, asks to make a part "load on demand" or lazily, touches FILES, BOSSES, UNDER, STAGE or LAST in src/core/parts.js or `own` in src/convoy/index.js, extends tests/parts.test.js, adds a boss, a bridge beat or models to a later part, or sees "is used before its part is loaded", a part that never appears, a boss that does nothing, or too much fetched at the start.
---

# A part that loads on demand

Only part one loads at the start. Every later part sleeps until the story is about to reach it. Two source files and one test say what belongs to a part. This skill covers that registration, not building the part's art, hazards, boss or beats.

`N` is the new part. Part eleven (the Crown) is the example: `git show 345998a -- src/core/parts.js src/convoy/index.js tests/parts.test.js`.

## 1. Look first

1. Read "Parts on demand" at the end of `docs/ARCHITECTURE.md`, then the part's own section there. The doc wins over this file; if they disagree, say so.
2. See what is there already:

   ```bash
   node .claude/skills/add-part-on-demand/scripts/check-part.mjs N
   ```

   If it says `all there`, don't register the part again. Go through its `look at` lines, run step 5 and report that.
3. The part's models, modules, boss folder and beats must exist. The boss also has to be in `MODULES`, `REAL` and the tick order of `src/core/game.js`, with a stand-in in `src/stubs/`. If something is missing, say what; don't invent names for it.

These are core files. Under "Rules for agents" in the same document they belong to the lead, so a subagent with a brief of its own writes a request in `docs/handoff/` instead.

## 2. `src/core/parts.js`

| what | for part eleven | why |
|---|---|---|
| `FILES` | `[/^convoy\/(minster_\|stones)\|^minster_\|^crown\//, [11]]` | Paths below `assets/models/` or `assets/textures/`. A file no row names loads at the start, for everybody. |
| `LAST` | `11` | `?parts=all`, `?shot` and most tests build parts 2 to `LAST`. |
| `BOSSES` | `crown: 11` | The key is the module's folder. It sleeps, and its `init` waits, until the part is there. |
| `UNDER` | `11: [4]` | Only if something of the part stands in the street of the town (part four), as the salt heaps do. |
| `STAGE` | `letter: [4, 11], close: [11], ending: [4, 11]` | Each entry holds until the next one named. |

- **`FILES`: the first match wins.** Put a narrow row above a broad one (`cut_far` is above `cut_`), and check that no earlier row takes the new files.
- **Shared models**: if the part shows a model of an earlier part, add `N` to that row's list, as was done for `ship_far`. Otherwise it is missing for whoever starts at a chapter of the new part.
- **`STAGE`** takes ids from `src/mission/sections/`, in story order. The bridge is the beat that leads into the part; it lists every part it shows. Then comes the first beat with `[N]` alone. If the story now ends in the new part, `ending` changes too.

## 3. `src/convoy/index.js`

1. Import and construct the modules beside the others. Constructors run at the start, so they must not call `instance()` or `scene()`; that goes in `build()`.
2. Add the row to `own`, in the order they are built: `11: [rain, minsterArt, stoneArt]`.
3. Add each module's `update(dt)` and `reset()` to `update` and `reset` below, and spread its `api`.
4. In `part(n)` there is a list, `[water, ice, current, rain]`, of hazards that are reset again after a lazy build. Add the new one if its `reset()` sets up what `build()` made.
5. If the part has hazards of its own, `danger()` needs a branch for the train.

Something outside the convoy that must wait as well (part eleven's hill and rain) listens for `part:ready`; see `api.part11` in `src/environment/index.js`. Sounds have packs of their own in `tools/pack-audio.mjs` and `src/audio/bank.js`; `FILES` does not cover them.

## 4. `tests/parts.test.js`

- **Bridge**: add its id to the list in "every bridge finds what it puts on stage".
- **Boss**: add `folder: 'beat id'` to the map in the loop over `BOSSES`.
- **"knows the one after it"**: the last boss of the part before now gives `N`, and the new first beat gives `null`.
- **"every model belongs to part one on purpose"**: if this fails, fix `FILES`. Don't add the new model to the expected list.

Also write a test that the part waits, like "waits for its part" in `tests/minster.hazards.test.js`. `parts.test.js` can't see a missing `own` row; that one can.

## 5. Check

```bash
node .claude/skills/add-part-on-demand/scripts/check-part.mjs N
```

```bash
.claude/skills/add-part-on-demand/scripts/test-parts.sh
```

The second runs all of `parts.test.js` in four shards at once: about a minute and a half on 4 cores, against more than three in one go. It fails if any test was left out, because vitest exits 0 when `-t` matches nothing. Run `npm ci` first in a fresh clone.

**A green `parts.test.js` is not enough.** With one registration of part eleven taken out at a time, its tables, `letter` and `crown` tests caught a missing `FILES` row and a missing `BOSSES` entry. They stayed green without `LAST`, `UNDER`, the bridge in `STAGE`, the town in the bridge, the `own` row or the second reset. So run the part's own tests too, and read the `look at` lines: the script can't know whether `UNDER`, a shared model or the second reset is right.

Then add the part to the documentation where it lists what loads on demand, and report what was registered, what the tests said and what was left open.
