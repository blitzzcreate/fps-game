// The upgrades: what they are called, what they say and which numbers they change. What the others *do* is in index.js.
import { ICONS } from './icons.js';

/** Numbers of the upgrades that act. Damage values are per hit, before the target's own armour. */
export const N = {
  tail: { rate: 0.35, damage: 0.5 }, dragon: { dps: 14, time: 3 }, kickback: 8.5,
  capacitor: { charge: 0.6 }, arc: { robots: 2, range: 9, share: 0.5, max: 160 }, hang: { scale: 0.35, budget: 2.5 },
  expense: { gap: 0.4 }, ram: { damage: 60, reach: 1.6, stagger: 1.2 }, slideReload: 0.2, landing: { speed: 6.5, ref: 7.2, damage: 40, radius: 4.5, gap: 0.5 },
  cluster: { count: 3, damage: 55, radius: 3 }, pressure: { damage: 80, more: 50, radius: 4 }, chain: { damage: 70, radius: 4, delay: 0.14, depth: 3 },
  pilot: { dps: 10, time: 4 }, wildfire: { radius: 5, depth: 3 }, dividend: { shield: 40, charge: 25 }, stim: { time: 10 }, trickle: { seconds: 25 }, /** rounds */ demand: 2, /** share of a cell */ feed: 0.25,
  wind: { health: 0.4, invuln: 1.5, radius: 8, stagger: 1.8 },
  /** Explosions caused by upgrades: at most this many per tick, and this many waiting. */ perTick: 4, waiting: 24,
};

const D = (id, name, tier, family, max, text, o = {}) => ({ id, name, text, tier, max, icon: ICONS[id], family, ...o });
/**
 * mods(n) returns [key, multiply, add] for n stacks: value = (base + add) * multiply. `gun`: only offered while that weapon is carried.
 * `needs`: only offered with one of these held, or with the gun `orGun` carried.
 */
export const DEFS = [
  // carbine
  D('drum', 'Drum Magazine', 'common', 'carbine', 2, 'The carbine holds 20 more rounds.', { gun: 'kestrel', mods: (n) => [['weapon.kestrel.magSize', 1, 20 * n]] }),
  D('last_third', 'Bottom of the Box', 'rare', 'carbine', 2, 'The last third of a carbine magazine fires 35% faster and hits 50% harder.', { gun: 'kestrel', mods: (n) => [['kestrel.tailRate', 1 + N.tail.rate * n, 0], ['kestrel.tailDamage', 1 + N.tail.damage * n, 0]] }),
  // shotgun
  D('double_load', 'Double Load', 'common', 'shotgun', 2, 'Four more pellets in every shotgun shell.', { gun: 'anvil', mods: (n) => [['anvil.pellets', 1, 4 * n]] }),
  D('dragon', "Dragon's Breath", 'rare', 'fire', 2, 'Shotgun pellets set robots on fire for 3 seconds.', { gun: 'anvil', burns: true }),
  D('kickback', 'Recoil Policy', 'common', 'air', 1, 'Fire the shotgun in the air and it throws you the other way.', { gun: 'anvil' }),
  // coil rifle
  D('capacitor', 'Loose Capacitor', 'common', 'coil', 2, 'The longbow charges 40% faster. A kill puts the round back.', { gun: 'longbow', mods: (n) => [['longbow.charge', N.capacitor.charge ** n, 0]] }),
  D('arc', 'Bad Insulation', 'rare', 'coil', 2, 'Longbow hits arc to two more robots for half the damage.', { gun: 'longbow' }),
  D('hang_time', 'Hang Time', 'prototype', 'air', 1, 'Charge the longbow in the air and time runs at a third.', { gun: 'longbow' }),
  // from the company store
  D('piecework', 'Piecework', 'common', 'rivets', 2, 'Three more rivets can be in place at once, and the strip holds them.', { gun: 'riveter', mods: (n) => [['riveter.planted', 1, 3 * n], ['weapon.riveter.magSize', 1, 3 * n]] }),
  D('long_pour', 'Long Pour', 'common', 'fire', 2, 'The ladle holds 50% more slag, and it burns hotter.', { gun: 'ladle', mods: (n) => [['weapon.ladle.magSize', 1 + 0.5 * n, 0], ['ladle.burn', 1 + 0.35 * n, 0]] }),
  D('final_demand', 'Final Demand', 'rare', 'revolver', 1, 'A revolver kill to the head or core puts two rounds back.', { gun: 'notice' }),
  D('back_feed', 'Back-feed', 'rare', 'coil', 1, 'Every robot the splicer kills puts a quarter of the cell back.', { gun: 'splicer' }),
  // movement
  D('expense', 'Travel Expenses', 'common', 'dash', 1, 'A kill refunds a dash.'),
  D('ram', 'Bull Bars', 'rare', 'dash', 2, 'Dash through a robot: 60 damage, and it forgets what it was doing.'),
  D('slide_reload', 'Moving Parts', 'common', 'slide', 1, 'Sliding reloads the gun in your hands.'),
  D('step_change', 'Step Change', 'rare', 'air', 1, 'Jump once more in the air. A kill up there gives you another.', { mods: (n) => [['player.airJumps', 1, n]] }),
  D('heavy_landing', 'Heavy Landing', 'rare', 'air', 2, 'Landing from a jump hurts and staggers robots close by. Higher is worse.'),
  // explosives
  D('satchel', 'Satchel Charge', 'common', 'blast', 2, 'Carry one more grenade. Everything you blow up reaches 25% further.', { mods: (n) => [['grenade.max', 1, n], ['grenade.radius', 1.25 ** n, 0]] }),
  D('cluster', 'Cluster Order', 'rare', 'blast', 2, 'Grenades split into three bomblets.'),
  D('pressure', 'Pressure Vessel', 'rare', 'blast', 2, 'Robots killed by a shot to the head or core explode.'),
  D('chain', 'Chain of Command', 'prototype', 'blast', 1, 'Robots killed by an explosion explode too.'),
  // fire
  D('pilot_light', 'Pilot Light', 'common', 'fire', 1, 'Your explosions set robots on fire. Fire hurts you half as much.', { burns: true, mods: () => [['player.fireTaken', 0.5, 0]] }),
  D('wildfire', 'Wildfire', 'rare', 'fire', 1, 'A robot that dies burning sets the ones around it alight.', { needs: ['dragon', 'pilot_light'], orGun: 'ladle' }),
  // survival and supply
  D('ballast', 'Ballast', 'common', 'survival', 3, '40 more health. You run 5% slower.', { mods: (n) => [['player.maxHealth', 1, 40 * n], ['player.speed', 0.95 ** n, 0]] }),
  D('dividend', "Mender's Dividend", 'rare', 'survival', 2, "Healing past full becomes shield, up to 40. A mender's charge always adds 25.", { mods: (n) => [['player.shieldMax', 1, N.dividend.shield * n]] }),
  D('stim', 'Off-label Use', 'common', 'survival', 2, 'Picking up health gives 10 seconds of 35% more gun damage and faster hands and feet.'),
  D('spare_parts', 'Spare Parts', 'common', 'supply', 2, 'Carry 30% more ammo. At full health it trickles back by itself.', { mods: (n) => [['weapon.reserve', 1 + 0.3 * n, 0]] }),
  D('salvage', 'Salvage Rights', 'common', 'supply', 1, 'Melee hits 80% harder, and a melee kill drops ammo.', { mods: () => [['melee.damage', 1.8, 0]] }),
  D('second_wind', 'Second Wind', 'prototype', 'survival', 1, 'Once per shift, the hit that would kill you does not.'),
  D('unsafe', 'Guards Removed', 'prototype', 'risk', 1, 'You deal 50% more damage and take 40% more.', { mods: () => [['weapon.damage', 1.5, 0], ['melee.damage', 1.5, 0], ['grenade.damage', 1.5, 0], ['player.damageTaken', 1.4, 0]] }),
];
/** While the stimulant of 'stim' works. */
export const STIM = (n) => [['weapon.damage', 1 + 0.35 * n, 0], ['player.speed', 1.15, 0], ['weapon.reload', 0.7, 0]];

/** Chance weights of the tiers: prototypes are rare at first, commons give way later. */
export function tierWeights(round = 1) { const k = Math.min(1, Math.max(0, (round - 1) / 11)); return { common: 75 - 37 * k, rare: 23 + 19 * k, prototype: 2 + 18 * k }; }
