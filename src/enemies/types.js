// Numbers for the cast. Speeds in m/s, turn in rad/s, times in seconds. health, accuracy and pace are scaled by ctx.difficulty.
export const TYPES = {
  drudge: { health: 90, cls: 'human', gap: 0.5, mass: 240, height: 1.9, eye: 1.68, walk: 1.7, run: 4.4, accel: 13, turn: 6.2, sight: 60, bounds: { r: 1.45, y: 0.95 }, bolt: { speed: 45, damage: 8, spread: 1.5 }, melee: { damage: 16, range: 1.9 } },
  skitter: { health: 35, cls: 'small', gap: 0.55, mass: 45, height: 0.6, eye: 0.42, walk: 2.4, run: 6.6, accel: 26, turn: 11, sight: 40, bounds: { r: 1.05, y: 0.35 }, leap: { damage: 14, speed: 9.5, min: 2.4, max: 6.2 }, bite: { damage: 8, range: 1.35 } },
  bulwark: { health: 420, cls: 'heavy', gap: 1.0, mass: 1900, height: 2.5, eye: 2.05, walk: 1.35, run: 7.6, accel: 6.5, turn: 1.25, sight: 60, bounds: { r: 2.1, y: 1.25 }, shell: { speed: 32, damage: 0, splash: 2.6, splashDamage: 21, spread: 1.3 } /* blast only: a direct hit must not count twice */, slam: { damage: 26, radius: 6.5, range: 4.6 }, charge: { damage: 30, speed: 7.6, min: 5.5, max: 15 } },
  wasp: { health: 45, cls: 'small', flies: true, gap: 1.0, mass: 60, height: 0.5, eye: 0, walk: 5, run: 9.5, accel: 15, turn: 4.5, sight: 70, bounds: { r: 0.95, y: 0 }, bolt: { speed: 48, damage: 5, spread: 1.7 } },
  /** route.leap: how reluctant it is to vault. */
  stoker: { health: 190, cls: 'human', gap: 0.75, mass: 620, height: 2.15, eye: 1.8, walk: 1.55, run: 3.3, accel: 6, turn: 1.9, sight: 60, bounds: { r: 1.9, y: 1.12 }, route: { leap: 60 }, flame: { range: 8, from: 6.8, ignite: 0.5, dps: 30, sweep: 0.8, time: [2.2, 3], rest: [1.3, 2.1] }, tank: { health: 100, radius: 5, damage: 90 } },
  thumper: { health: 130, cls: 'human', gap: 0.85, mass: 380, height: 1.5, eye: 0.95, walk: 1.5, run: 2.5, accel: 7, turn: 2.2, sight: 90, bounds: { r: 1.6, y: 0.7 }, route: { leap: 25 }, mortar: { min: 7, max: 60, flight: [1.5, 2], radius: 3, damage: 34, salvo: 3, gap: 0.95, reload: 3.6 } },
  mender: { health: 45, cls: 'small', flies: true, gap: 0.8, mass: 40, height: 0.6, eye: 0, walk: 4, run: 8, accel: 12, turn: 5, sight: 60, bounds: { r: 0.85, y: -0.1 }, mend: { range: 14, rate: 22, spool: 0.45 }, bolt: null },
  lancer: { health: 110, cls: 'human', gap: 0.7, mass: 160, height: 2.1, eye: 1.86, walk: 1.5, run: 2.6, accel: 8, turn: 2.6, sight: 90, bounds: { r: 1.75, y: 1.05 }, lance: { speed: 260, damage: 42, aim: 1.3, lock: 0.32 } },
};
/** Attack tokens: how many robots may attack at once, by kind of attack, and how much each one weighs against the shared budget. */
export const TOKENS = { rifle: { max: 2, w: 1 }, air: { max: 2, w: 0.8 }, melee: { max: 2, w: 0.9 }, heavy: { max: 1, w: 1.5 }, snipe: { max: 1, w: 1.2 }, flame: { max: 2, w: 1.2 }, lob: { max: 1, w: 1.1 } }; // menders need none
