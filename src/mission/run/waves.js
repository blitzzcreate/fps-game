// What a shift is made of. A budget grows with the round and is spent on two to four waves; every wave is one problem (a flood, snipers over
// a crew, a guard that is being mended ...), not a bit of everything. Every fifth round is an inspection, put together by hand.
export const COST = { skitter: 2, wasp: 2, drudge: 3, mender: 3, lancer: 5, thumper: 5, stoker: 6, bulwark: 11, pointsman: 2, coupler: 7, lineman: 4, bailiff: 9, usher: 4, registrar: 9, shotfirer: 4, hewer: 9, rigger: 4, adjuster: 9, legger: 4, diver: 9, packer: 4, sealer: 9, jumper: 4, condenser: 9, verger: 4, mason: 9, brasshand: 4, keeper: 9 };
/** Points for destroying one, before the multiplier. */
export const VALUE = { skitter: 40, wasp: 50, drudge: 60, mender: 80, lancer: 120, thumper: 120, stoker: 140, bulwark: 320, pointsman: 50, coupler: 180, lineman: 100, bailiff: 240, usher: 90, registrar: 260, shotfirer: 110, hewer: 260, rigger: 110, adjuster: 270, legger: 100, diver: 270, packer: 110, sealer: 280, jumper: 110, condenser: 290, verger: 110, mason: 290, brasshand: 120, keeper: 290 };
/** First round in which a kind may turn up in an ordinary shift. */
export const UNLOCK = { drudge: 1, skitter: 1, wasp: 2, lancer: 3, stoker: 4, mender: 5, thumper: 6, bulwark: 7, pointsman: 2, coupler: 5, lineman: 2, bailiff: 4, usher: 2, registrar: 4, shotfirer: 2, hewer: 4, rigger: 2, adjuster: 4, legger: 2, diver: 4, packer: 2, sealer: 4, jumper: 2, condenser: 4, verger: 2, mason: 4, brasshand: 2, keeper: 4 };
const SHARE = { story: 0.75, normal: 1, hard: 1.2 };

export const isInspection = (round) => round > 0 && round % 5 === 0;
/** Points of robots in one shift. */
export const budget = (round, difficulty = 'normal') => { const k = round - 1; return Math.round((10 + 3.5 * k + 0.32 * k * k) * (SHARE[difficulty] ?? 1)); };
export const waveCount = (round) => (round < 3 ? 2 : round < 8 ? 3 : 4);
/** Robot health, on top of the difficulty: 80% at first, that of the campaign in round 3, 2.5 times as much in round 20. */
export const toughness = (round) => 0.8 + 0.09 * (round - 1);
/** How many may be on the car at once, all together and by kind. */
export const crowd = (round) => Math.min(12, 3 + Math.ceil(round * 0.42));
export const together = (type, round) => ({ drudge: 2 + Math.floor(round / 2), bulwark: round < 12 ? 1 : 2, lancer: 2, thumper: 2, mender: 2, stoker: round < 10 ? 2 : 3, wasp: 4, coupler: round < 12 ? 1 : 2, pointsman: 2, lineman: round < 8 ? 2 : 4 /* and never more than one or two to a line */, bailiff: round < 10 ? 1 : 2, usher: 2 /* one to a hoist */, registrar: round < 10 ? 1 : 2, shotfirer: 2, hewer: round < 10 ? 1 : 2, rigger: 2, adjuster: round < 10 ? 1 : 2, legger: round < 8 ? 2 : 3, diver: round < 10 ? 1 : 2, packer: round < 8 ? 2 : 3, sealer: round < 12 ? 1 : 2 /* two at once hold the player for good */, jumper: 2, condenser: round < 12 ? 1 : 2, verger: 2, mason: round < 12 ? 1 : 2, brasshand: round < 8 ? 2 : 3, keeper: round < 12 ? 1 : 2 })[type] ?? 12;
/** A wave may start while this many of the one before are left. */
export const overlap = (round) => (round < 6 ? 0 : round < 10 ? 1 : round < 14 ? 2 : 3);

/** yard: only where there are roads. town: only where there is a ropeway. office: only in Head Office. pit: only underground. ship: only on the airship. cut: only on the Cut. ice: only in the ice works. volt: only in the electric works. minster: only in the minster. magnet: only on the Lodestar. far: hard to answer without a gun that reaches. core comes first and always; fill repeats until the money is gone; max limits a kind within one wave. */
export const PROBLEMS = {
  crew: { from: 1, core: ['drudge', 'skitter'], fill: ['drudge', 'skitter', 'drudge'] },
  flood: { from: 2, core: ['skitter', 'skitter', 'skitter'], fill: ['skitter', 'skitter', 'skitter', 'drudge'] },
  flyby: { from: 2, far: true, core: ['wasp', 'drudge', 'wasp'], fill: ['drudge', 'wasp'] },
  snipers: { from: 3, far: true, core: ['lancer', 'skitter', 'skitter'], fill: ['skitter', 'skitter', 'drudge', 'lancer'], max: { lancer: 4 } },
  burners: { from: 4, core: ['stoker', 'drudge'], fill: ['drudge', 'wasp', 'stoker'] },
  repair: { from: 5, core: ['drudge', 'drudge', 'mender'], fill: ['drudge', 'stoker', 'drudge', 'mender'], max: { mender: 4 } },
  mortars: { from: 6, core: ['thumper', 'drudge', 'skitter'], fill: ['skitter', 'drudge', 'skitter', 'thumper'], max: { thumper: 4 } },
  guard: { from: 7, core: ['bulwark'], fill: ['skitter', 'drudge', 'mender', 'skitter', 'bulwark'], max: { bulwark: 3, mender: 2 } },
  furnace: { from: 8, core: ['stoker', 'thumper'], fill: ['stoker', 'mender', 'thumper', 'stoker'], max: { thumper: 3, mender: 3 } },
  crossfire: { from: 9, far: true, core: ['lancer', 'wasp', 'wasp'], fill: ['wasp', 'stoker', 'lancer', 'wasp'], max: { lancer: 4 } },
  shunters: { from: 2, yard: true, core: ['pointsman', 'drudge'], fill: ['drudge', 'skitter', 'pointsman', 'drudge'], max: { pointsman: 3 } },
  couplers: { from: 5, yard: true, core: ['coupler', 'pointsman'], fill: ['drudge', 'skitter', 'skitter', 'coupler', 'drudge'], max: { coupler: 3 } },
  riggers: { from: 2, town: true, far: true, core: ['lineman', 'drudge'], fill: ['drudge', 'skitter', 'lineman', 'drudge'], max: { lineman: 5 } },
  bailiffs: { from: 4, town: true, core: ['bailiff', 'drudge'], fill: ['skitter', 'drudge', 'skitter', 'bailiff'], max: { bailiff: 4 } },
  attendants: { from: 2, office: true, far: true, core: ['usher', 'drudge'], fill: ['drudge', 'skitter', 'usher', 'drudge'], max: { usher: 4 } },
  ledgers: { from: 4, office: true, core: ['registrar', 'drudge'], fill: ['drudge', 'skitter', 'drudge', 'registrar'], max: { registrar: 4 } },
  blasters: { from: 2, pit: true, core: ['shotfirer', 'drudge'], fill: ['drudge', 'skitter', 'shotfirer', 'drudge'], max: { shotfirer: 4 } },
  headings: { from: 4, pit: true, core: ['hewer', 'drudge'], fill: ['drudge', 'skitter', 'shotfirer', 'hewer'], max: { hewer: 3, shotfirer: 2 } },
  harness: { from: 2, ship: true, core: ['rigger', 'drudge'], fill: ['drudge', 'skitter', 'rigger', 'drudge'], max: { rigger: 4 } },
  heavers: { from: 4, ship: true, core: ['adjuster', 'drudge'], fill: ['drudge', 'skitter', 'rigger', 'adjuster'], max: { adjuster: 3, rigger: 2 } },
  towpath: { from: 2, cut: true, core: ['legger', 'drudge'], fill: ['drudge', 'skitter', 'legger', 'drudge'], max: { legger: 5 } },
  salvage: { from: 4, cut: true, core: ['diver', 'drudge'], fill: ['drudge', 'skitter', 'legger', 'diver'], max: { diver: 3, legger: 2 } },
  runners: { from: 2, ice: true, core: ['packer', 'drudge'], fill: ['drudge', 'skitter', 'packer', 'drudge'], max: { packer: 5 } },
  glaziers: { from: 4, ice: true, core: ['sealer', 'drudge'], fill: ['drudge', 'skitter', 'packer', 'sealer'], max: { sealer: 3, packer: 2 } },
  leads: { from: 2, volt: true, core: ['jumper', 'drudge'], fill: ['drudge', 'skitter', 'jumper', 'drudge'], max: { jumper: 4 } },
  jars: { from: 4, volt: true, core: ['condenser', 'drudge'], fill: ['drudge', 'skitter', 'jumper', 'condenser'], max: { condenser: 3, jumper: 2 } },
  sidesmen: { from: 2, minster: true, core: ['verger', 'drudge'], fill: ['drudge', 'skitter', 'verger', 'drudge'], max: { verger: 4 } },
  scaffold: { from: 4, minster: true, core: ['mason', 'drudge'], fill: ['drudge', 'skitter', 'verger', 'mason'], max: { mason: 3, verger: 2 } },
  deckhands: { from: 2, magnet: true, core: ['brasshand', 'drudge'], fill: ['drudge', 'skitter', 'brasshand', 'drudge'], max: { brasshand: 4 } },
  holdfast: { from: 4, magnet: true, core: ['keeper', 'drudge'], fill: ['drudge', 'skitter', 'brasshand', 'keeper'], max: { keeper: 3, brasshand: 2 } },
};
export const priceOf = (list) => list.reduce((n, t) => n + COST[t], 0);
const times = (type, n) => Array(Math.max(0, n)).fill(type);

/** One problem, as big as the money allows (its core is never cut). */
export function compose(problem, money, round) {
  const { core, fill, max = {} } = PROBLEMS[problem], list = [...core], can = fill.filter((t) => UNLOCK[t] <= round), n = (t) => list.reduce((k, x) => k + (x === t), 0); let left = money - priceOf(core);
  for (let i = 0, idle = 0; idle < can.length && list.length < 60; i++) { const t = can[i % can.length]; if (COST[t] > left || n(t) >= (max[t] ?? 60)) { idle++; continue; } idle = 0; list.push(t); left -= COST[t]; }
  return list;
}

/** Hand-made groups for the inspections; tier 1 is round 5, tier 2 round 10 and so on. high: only on cars with something to stand on; town: only where there are doors for bailiffs. office: only in Head Office. pit: only underground. ship: only on the airship. cut: only on the Cut. ice: only in the ice works. volt: only in the electric works. minster: only in the minster. magnet: only on the Lodestar. */
export const INSPECTIONS = {
  guards: { from: 1, waves: (t) => [['bulwark', 'mender', ...times('drudge', t - 1)], [...times('bulwark', t > 1 ? 2 : 0), 'drudge', 'drudge', ...times('mender', t), ...times('skitter', 2 * t)]] },
  furnace: { from: 1, waves: (t) => [times('stoker', 1 + t), [...times('thumper', Math.min(3, t)), ...times('stoker', t), 'drudge', ...times('mender', t - 1), ...times('skitter', 2 * t)]] },
  gallery: { from: 1, high: true, waves: (t) => [['lancer', 'lancer', ...times('skitter', 4 + 2 * t)], [...times('lancer', 1 + t), ...times('skitter', 4 + 2 * t), ...times('wasp', 2 * t)]] },
  seizure: { from: 1, town: true, waves: (t) => [['bailiff', 'drudge', ...times('mender', Math.min(2, t)), ...times('drudge', t - 1)], [...times('bailiff', Math.min(4, 1 + t)), ...times('stoker', t - 1), ...times('skitter', 2 * t)]] },
  stocktaking: { from: 1, office: true, waves: (t) => [['registrar', 'drudge', 'usher', ...times('drudge', t - 1)], [...times('registrar', Math.min(4, 1 + t)), 'usher', ...times('mender', Math.min(2, t - 1)), ...times('skitter', 2 * t)]] },
  tonnage: { from: 1, pit: true, waves: (t) => [['hewer', 'shotfirer', 'drudge', ...times('drudge', t - 1)], [...times('hewer', Math.min(3, 1 + t)), 'shotfirer', ...times('mender', Math.min(2, t - 1)), ...times('skitter', 2 * t)]] },
  survey: { from: 1, ship: true, waves: (t) => [['adjuster', 'rigger', 'drudge', ...times('drudge', t - 1)], [...times('adjuster', Math.min(3, 1 + t)), 'rigger', ...times('mender', Math.min(2, t - 1)), ...times('skitter', 2 * t)]] },
  soundings: { from: 1, cut: true, waves: (t) => [['diver', 'legger', 'drudge', ...times('drudge', t - 1)], [...times('diver', Math.min(3, 1 + t)), ...times('legger', Math.min(4, 1 + t)), ...times('skitter', 2 * t)]] },
  standstill: { from: 1, ice: true, waves: (t) => [['sealer', 'packer', 'drudge', ...times('drudge', t - 1)], [...times('sealer', Math.min(3, 1 + t)), ...times('packer', Math.min(4, 1 + t)), ...times('skitter', 2 * t)]] },
  earthing: { from: 1, volt: true, waves: (t) => [['condenser', 'jumper', 'drudge', ...times('drudge', t - 1)], [...times('condenser', Math.min(3, 1 + t)), ...times('jumper', Math.min(3, 1 + t)), ...times('skitter', 2 * t)]] },
  matins_wet: { from: 1, minster: true, waves: (t) => [['mason', 'verger', 'drudge', ...times('drudge', t - 1)], [...times('mason', Math.min(3, 1 + t)), ...times('verger', Math.min(3, 1 + t)), ...times('skitter', 2 * t)]] },
  recovery: { from: 1, magnet: true, waves: (t) => [['keeper', 'brasshand', 'drudge', ...times('drudge', t - 1)], [...times('keeper', Math.min(3, 1 + t)), ...times('brasshand', Math.min(3, 1 + t)), ...times('skitter', 2 * t)]] },
  audit: { from: 3, waves: (t) => [['bulwark', 'bulwark', 'mender', 'mender', ...times('drudge', t)], [...times('stoker', t), 'thumper', 'thumper', 'mender'], ['bulwark', 'bulwark', 'lancer', 'lancer', ...times('skitter', 2 * t)]] },
};

/**
 * Everything a shift sends: {kind, name, waves: [{problem, list}]}. arena: the car (for its high ground); last: name of the inspection before this one;
 * short: no gun is carried that reaches far. Then flyers and snipers wait until round 6: by then two guns with more reach have been on offer.
 */
/** Under a roof mortars are no use: stokers come instead. On a causeway or in a road nobody gets round a shield: something else comes instead of bulwarks. In the ice works packers come instead of menders, in the electric works jumpers. */
const fitted = (p, arena) => { const low = arena?.roof || arena?.hall || arena?.pit || arena?.closed, swap = { ...(low ? { thumper: 'stoker' } : {}), ...(arena?.narrow ? { bulwark: arena.narrow } : {}), ...(arena?.ice ? { mender: 'packer' } : {}), ...(arena?.volt ? { mender: 'jumper' } : {}) }; if (low || arena?.narrow || arena?.ice || arena?.volt) for (const w of p.waves) w.list = w.list.map((t) => swap[t] ?? t); return p; };
export const plan = (round, rng, o = {}) => fitted(draw(round, rng, o), o.arena);
function draw(round, rng, { difficulty = 'normal', arena = null, last = null, short = false } = {}) {
  const far = short && round < 6;
  const money = budget(round, difficulty), open = Object.keys(PROBLEMS).filter((k) => PROBLEMS[k].from <= round && !(far && PROBLEMS[k].far) && (!PROBLEMS[k].yard || arena?.wagons) && (!PROBLEMS[k].town || arena?.lines) && (!PROBLEMS[k].office || arena?.hall) && (!PROBLEMS[k].pit || arena?.pit) && (!PROBLEMS[k].ship || arena?.ship) && (!PROBLEMS[k].cut || arena?.cut) && (!PROBLEMS[k].ice || arena?.ice) && (!PROBLEMS[k].volt || arena?.volt) && (!PROBLEMS[k].minster || arena?.minster) && (!PROBLEMS[k].magnet || arena?.magnet));
  if (isInspection(round)) {
    const tier = round / 5, fit = Object.keys(INSPECTIONS).filter((k) => INSPECTIONS[k].from <= tier && (!INSPECTIONS[k].high || (arena?.high?.length && !far)) && (!INSPECTIONS[k].town || arena?.lines) && (!INSPECTIONS[k].office || arena?.hall) && (!INSPECTIONS[k].pit || arena?.pit) && (!INSPECTIONS[k].ship || arena?.ship) && (!INSPECTIONS[k].cut || arena?.cut) && (!INSPECTIONS[k].ice || arena?.ice) && (!INSPECTIONS[k].volt || arena?.volt) && (!INSPECTIONS[k].minster || arena?.minster) && (!INSPECTIONS[k].magnet || arena?.magnet)), name = rng.pick(fit.filter((k) => k !== last)), waves = INSPECTIONS[name].waves(tier).map((list) => ({ problem: name, list }));
    // Later on the heavies alone are not enough: what is left of the money brings a crew along.
    const rest = money - waves.reduce((n, w) => n + priceOf(w.list), 0); if (rest >= 12) waves.splice(1, 0, { problem: 'crew', list: compose('crew', rest, round) }); return { kind: 'inspection', name, waves };
  }
  const n = waveCount(round), weight = Array.from({ length: n }, (_, i) => 1 + 0.25 * i), sum = weight.reduce((a, b) => a + b, 0), waves = [], bag = rng.shuffle([...open]);
  // The newest problem of the round is always in it, and a shift never opens with a heavy one.
  const newest = open.filter((k) => PROBLEMS[k].from === round); for (const k of newest) { bag.splice(bag.indexOf(k), 1); bag.unshift(k); } const chosen = Array.from({ length: n }, (_, i) => bag[i % bag.length]).sort((a, b) => PROBLEMS[a].from - PROBLEMS[b].from);
  for (let i = 0; i < n; i++) waves.push({ problem: chosen[i], list: compose(chosen[i], (money * weight[i]) / sum, round) }); return { kind: 'shift', name: 'shift', waves };
}
/** Seconds between a wave and the next one. */
export const breath = (round) => (round < 6 ? 4 : round < 12 ? 3 : 1.5);
/** Seconds between two arrivals of the same wave, [least, most]. */
export const trickle = (round) => (round < 6 ? [0.8, 2] : [0.3, 0.9]);
