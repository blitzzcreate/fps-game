// What a run is worth, and when a gun turns up in the upgrade pick. Pure functions, easy to tune; prices are in src/armoury/defs.js.
/** Guns that can be carried. */ export const CARRY = 3;
/** A requisition card is due after shifts 2 and 4 and every third one after that (7, 10, 13 ...). */
export const requisitionDue = (round) => round === 2 || (round >= 4 && (round - 4) % 3 === 0);

/** car: scrip for every car cleared; points: score that is worth one scrip; record: on top for a new best; story pays less because runs are longer. */
export const PAY = { car: 12, points: 75, record: 0.25, rate: { story: 0.75, normal: 1, hard: 1.25 } };
export const pay = ({ cars, score, record = false, difficulty = 'normal' }) => Math.round((cars * PAY.car + score / PAY.points) * (record ? 1 + PAY.record : 1) * (PAY.rate[difficulty] ?? 1));
