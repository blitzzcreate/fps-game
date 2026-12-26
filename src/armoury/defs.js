// The company store and what the armourer fits: prices, words, the mastery curve and every attachment with its numbers.
// Data only. How a gun works is in src/weapons; its name comes from there too.
import { ICONS } from './icons.js';

/** Owned from the start. */
export const SERVICE = ['kestrel', 'anvil', 'longbow'];
/** `reach`: hits what flies or stands on a tower. A run whose guns all lack it is planned a little differently (src/mission/run). card: what a requisition card says. */
export const GUNS = {
  kestrel: { name: 'KESTREL MK4', reach: true, card: 'Automatic carbine. Good at any distance and rarely short of rounds.' },
  anvil: { name: 'ANVIL 12', reach: false, card: 'Pump shotgun. Eight shells, and an argument for standing close.' },
  longbow: { name: 'LONGBOW 9MJ', reach: true, card: 'Coil rifle. Hold to charge, let go, and it passes through several robots.' },
  riveter: { name: 'RIVETER 6T', reach: true, price: 400, card: 'Heavy rivets that stay in. Reload while they do and they go off.', text: 'Drives deck rivets into anything that holds still. Reload while they are in and they go off. The manual lists this as a fault.' },
  notice: { name: 'FINAL NOTICE', reach: true, price: 750, card: 'Six exact rounds that love a head. Hold fire from the hip to fan them.', text: "The paymaster's revolver. Six heavy rounds, very exact, best addressed to the head. Hold fire from the hip and it delivers all six." },
  ladle: { name: 'LADLE 1400', reach: false, price: 1200, card: 'A short stream of slag. Robots burn, and so does the deck under them.', text: 'Throws molten slag a short way. What it hits burns, and the deck burns with it for a while. Do not store near other stock.' },
  splicer: { name: 'SPLICER 40A', reach: false, price: 1800, card: 'A steady arc that jumps from robot to robot and empties its cell.', text: 'Made for joining coils. The arc jumps to whatever else is standing close, and it is hard on cells. Gloves are sold separately. There are no gloves.' },
};
export const ALL = Object.keys(GUNS);
/** The store's shelf, cheapest first. */
export const STORE = ALL.filter((id) => GUNS[id].price).sort((a, b) => GUNS[a].price - GUNS[b].price);
export const iconOf = (id) => ICONS[id];

/** Experience for destroying one robot, about in step with how long it takes. */
export const XP = { skitter: 4, wasp: 5, drudge: 6, mender: 8, lancer: 12, thumper: 12, stoker: 14, bulwark: 32 };
/** Experience in all at which levels 1 to 5 are reached. */
export const LEVELS = [0, 150, 550, 1500, 3600];

/** Not moving, or crouched: the bipod carries the weight. */
const braced = (ctx) => { const p = ctx.player, v = p?.body?.vel; return !!p && (!!p.crouched || (!!v && Math.hypot(v.x, v.z) < 0.5)) && p.body?.grounded !== false; };
/** The first three shots after a pause. The gun counts a shot before it asks for the spread. */
const fresh = (ctx) => (ctx.weapons?.arsenal?.shots ?? 9) <= 3;
const A = (id, name, text, ...mods) => ({ id, name, text, mods });
/** Keys that the guns share: an attachment changes them only while its own gun is in the hands. */
export const IN_HAND = new Set(['weapon.reload', 'weapon.spread']);
/** What levels 2, 3 and 4 fit. mods: [key, multiply, add, when(ctx)?], value = (base + add) * multiply. */
export const ATTACHMENTS = {
  kestrel: [
    A('compensator', 'Compensator', 'The muzzle stays down: 60% less climb.', ['weapon.kestrel.recoil', 0.4, 0]),
    A('long_magazine', 'Long Magazine', '15 more rounds in every magazine.', ['weapon.kestrel.magSize', 1, 15]),
    A('match_trigger', 'Match Trigger', 'After a pause the first three shots go exactly where you point.', ['weapon.spread', 0, 0, fresh]),
  ],
  anvil: [
    A('choke', 'Choke', 'A pattern 40% tighter that carries 40% further.', ['weapon.spread', 0.6, 0], ['weapon.anvil.range', 1.4, 0]),
    A('shell_carrier', 'Shell Carrier', 'Shells go in two at a time.', ['anvil.shells', 1, 1]),
    A('brake', 'Muzzle Brake', 'Kicks 60% less, so the next shot comes 25% sooner.', ['weapon.anvil.recoil', 0.4, 0], ['weapon.anvil.rate', 1.25, 0]),
  ],
  longbow: [
    A('fast_capacitor', 'Fast Capacitor', 'Charges in two thirds of the time.', ['longbow.charge', 2 / 3, 0]),
    A('bipod', 'Bipod', 'Crouched or standing still, shots from the hip are exact and it barely kicks.', ['weapon.spread', 0, 0, braced], ['weapon.longbow.recoil', 0.35, 0, braced]),
    A('large_cell', 'Large Cell', 'Three more shots in every cell.', ['weapon.longbow.magSize', 1, 3]),
  ],
  riveter: [
    A('fast_feed', 'Fast Feed', 'Drives rivets 35% faster.', ['weapon.riveter.rate', 1.35, 0]),
    A('long_strip', 'Long Strip', 'Four more rivets can be in place at once.', ['riveter.planted', 1, 4]),
    A('hot_rivets', 'Overfilled Rivets', 'Rivets go off half as wide again.', ['riveter.blastRadius', 1.5, 0]),
  ],
  ladle: [
    A('long_spout', 'Long Spout', 'The stream reaches 40% further.', ['ladle.range', 1.4, 0]),
    A('second_lining', 'Second Lining', 'The tank holds half as much again.', ['weapon.ladle.magSize', 1.5, 0]),
    A('slow_slag', 'Slow Slag', 'The deck burns for twice as long, and so do they.', ['ladle.poolTime', 2, 0], ['ladle.burnTime', 2, 0]),
  ],
  notice: [
    A('speed_loader', 'Speed Loader', 'Six rounds in half the time.', ['weapon.reload', 0.5, 0]),
    A('fanning_spur', 'Fanning Spur', 'Fanned from the hip: 30% faster and half as wild.', ['notice.fan', 1.3, 0], ['notice.fanSpread', 0.5, 0]),
    A('red_ink', 'Red Ink', 'Shots to the head or core count for much more.', ['notice.head', 1, 0.7]),
  ],
  splicer: [
    A('thick_leads', 'Thick Leads', 'The cell lasts half as long again.', ['splicer.drain', 2 / 3, 0]),
    A('overwound', 'Overwound Coil', 'Held on a robot, the arc grows far stronger.', ['splicer.ramp', 1, 1]),
    A('extra_tap', 'Extra Tap', 'The arc jumps to one more robot, and half as far again.', ['splicer.jumps', 1, 1], ['splicer.jumpRange', 1.5, 0]),
  ],
};
/** Level 5. */
export const PAINT = { id: 'paint', name: "Armourer's Finish", text: 'A paint job of your own. Turn it on or off in the company store.' };
/** The name the guns get to know the paint by. */
export const SKIN = 'mastery';
