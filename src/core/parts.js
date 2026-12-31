// The game in parts. Part one and what every part shares come with the loading screen; each later part is fetched and built when the story is about to go there.
// A part is a train of ctx.convoy with its art, its hazards and its boss. This file says what belongs to which; Game (ensure, wait) does the work.

/** Files of the later parts, by the start of their path below assets/ without models/ or textures/. A file may be wanted by several. Whatever is not named here comes at the start. */
const FILES = [
  [/^convoy\/(chassis_)?(slagcar|foundry|casthouse|vesper)|^boss\/auditor/, [2]],
  [/^yard\/|^convoy\/(yard_|matins|mainline)|^boss\/dispatch/, [3]],
  /* the deck of Lark's skiff and the people at supper: that is in the street of the town */ [/^convoy\/(town_|people|breakfast)|^town_|^boss\/paymaster/, [4]], /* and she lies off the Lodestar with it */ [/^convoy\/skiff_deck/, [4, 12]],
  [/^convoy\/pit_headframe/, [4, 5, 6]], [/^convoy\/office_(?!tower)|^office_|^chairman\//, [5]],
  [/^convoy\/pit_|^pit_|^numberone\//, [6]],
  [/^convoy\/ship_far/, [7, 8, 10, 11]], [/^convoy\/ship_|^ship_|^underwriter\//, [7]],
  /* two of them lie at the wharf during breakfast in the town */ [/^convoy\/barge_/, [4, 8]],
  [/^convoy\/cut_far/, [8, 9]], [/^convoy\/(cut_|lock_)|^cut_|^barge_|^receiver\//, [8]],
  [/^convoy\/(works_|mole_|ice_|blocks|boats|frost)|^works_|^trustee\//, [9]],
  [/^convoy\/(station_|crystal)|^station_|^charge\//, [10]],
  [/^convoy\/(minster_|stones)|^minster_|^crown\//, [11]],
  /* the second campaign: nothing of it is fetched before somebody goes there */ [/^convoy\/(lodestar_|scrap)|^lodestar_|^lift\/|^robots\/(brasshand|keeper)/, [12]],
];
export const LAST = 12;
/** The parts that want a file, or null if it comes at the start. */
export const partsOf = (path) => FILES.find(([re]) => re.test(path))?.[1] ?? null;
/** Modules of the game (their folder) that sleep until their part is there: the bosses. */
export const BOSSES = { auditor: 2, dispatch: 3, paymaster: 4, chairman: 5, numberone: 6, underwriter: 7, receiver: 8, trustee: 9, charge: 10, crown: 11, lift: 12 };
/** Parts whose modules stand in the street of another. */
const UNDER = { 7: [4], 8: [4], 9: [4], 10: [4], 11: [4] };
/** A list of parts with what they stand on, in the order they have to be built. */
export const withBase = (list) => [...new Set(list.flatMap((n) => [...(UNDER[n] ?? []), n]))].filter((n) => n > 1).sort((a, b) => a - b);

/** Which parts a beat of the campaign puts on stage, from the beat named until the next one that is: the bridges between two parts want both. tests/parts.test.js plays them. */
const STAGE = {
  tail: [1], crossing: [1, 2], slagcar: [2], call: [2, 3], throat: [3], breakfast: [3, 4], halt: [4], meeting: [4, 5], lobby: [5], subsidence: [4, 5, 6], landing: [6], shadow: [4, 5, 7], skiff: [7],
  midnight: [4, 8], wharf: [8], frost: [4, 9], mole: [9], demand: [4, 10], panfield: [10], letter: [4, 11], close: [11], ending: [4, 11],
  /* part twelve, the second campaign, stands on nothing of the first */ buoy: [12],
};
/** beats: ids in the order of the story. */
export function partsAt(id, beats) { let i = beats.indexOf(id); if (i < 0) i = 0; for (; i >= 0; i--) if (STAGE[beats[i]]) return withBase(STAGE[beats[i]]); return []; }
/** Where the second campaign begins: the first beat of it. Whoever plays the first one never comes there by playing on. */
export const SECOND = 'buoy';
/** The part to fetch ahead of whoever plays this beat, or null. Never one of the other campaign. */
export function partAfter(id, beats) { const cut = beats.indexOf(SECOND); if (cut >= 0) beats = beats.indexOf(id) >= cut ? beats.slice(cut) : beats.slice(0, cut); const now = Math.max(1, ...partsAt(id, beats)); for (let i = Math.max(0, beats.indexOf(id)); i < beats.length; i++) { const n = Math.max(1, ...partsAt(beats[i], beats)); if (n > now) return n; } return null; }

/** Put a module to sleep: nothing it does every tick or on a reset happens until wake(). Whoever listens to events and calls this.reset() is covered too. */
const CALLS = ['update', 'lateUpdate', 'reset'], still = () => {};
export const sleep = (m) => { for (const k of CALLS) if (typeof m[k] === 'function') m[k] = still; m.asleep = true; };
export const wake = (m) => { for (const k of CALLS) if (m[k] === still) delete m[k]; delete m.asleep; };
