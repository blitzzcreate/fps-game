// What each weapon does: ballistics, handling, magazine and reload timing. How it looks and moves is in rigs.js.
// Angles in degrees, times in seconds, distances in metres.

export const WEAPONS = {
  kestrel: {
    id: 'kestrel', name: 'KESTREL MK4', slot: 0, mode: 'auto', rpm: 720, magSize: 30, reserve: 210, maxReserve: 300,
    damage: 24, pellets: 1, range: 280, falloff: [28, 80, 0.55], pierce: 0, impulse: 1,
    spread: { hip: 1.05, ads: 0.05, move: 0.65, air: 2.1, bloom: 0.15, bloomAds: 0.028, max: 1.7, maxAds: 0.24, recover: 7.5 },
    /** up grows over the first shots, then settles; side wanders. */ recoil: { up: 0.34, side: 0.18, ads: 0.76, shake: 0.035, roll: 0.35 },
    ads: { time: 0.17, zoom: 1.32 }, draw: 0.42, holster: 0.2, sprintOut: 0.13, move: 1, kill: 16,
    reload: { tac: { dur: 1.9, out: 0.46, in: 1.24 }, empty: { dur: 2.45, out: 0.34, in: 1.16, bolt: 1.74 } },
  },
  anvil: {
    id: 'anvil', name: 'ANVIL 12', slot: 1, mode: 'pump', rpm: 74, magSize: 8, reserve: 40, maxReserve: 56,
    damage: 13, pellets: 9, range: 70, falloff: [8, 30, 0.22], pierce: 0, impulse: 2.2,
    spread: { hip: 2.9, ads: 2.15, move: 0.35, air: 0.9, bloom: 0, bloomAds: 0, max: 0, maxAds: 0, recover: 5 },
    recoil: { up: 3.1, side: 0.55, ads: 0.82, shake: 0.16, roll: 1.4 },
    ads: { time: 0.2, zoom: 1.18 }, draw: 0.5, holster: 0.24, sprintOut: 0.15, move: 0.97, kill: 38,
    /** Pump stroke after each shot: back ejects, forward chambers. */ cycle: { dur: 0.62, back: 0.2, fwd: 0.4 },
    reload: { start: 0.4, shell: 0.5, seat: 0.33, end: 0.34, pump: 0.62 },
  },
  longbow: {
    id: 'longbow', name: 'LONGBOW 9MJ', slot: 2, mode: 'charge', rpm: 60, magSize: 5, reserve: 20, maxReserve: 30,
    damage: 190, pellets: 1, range: 600, falloff: null, pierce: 4, impulse: 5,
    spread: { hip: 2.4, ads: 0, move: 0.9, air: 2.4, bloom: 0, bloomAds: 0, max: 0, maxAds: 0, recover: 5 },
    recoil: { up: 4.0, side: 0.7, ads: 0.6, shake: 0.24, roll: 1.8 },
    ads: { time: 0.27, zoom: 3.6 }, draw: 0.62, holster: 0.28, sprintOut: 0.2, move: 0.92, kill: 45,
    charge: 0.55, /** Seconds a full charge can be held before it bleeds off. */ hold: 4,
    cycle: { dur: 0.95, back: 0.36, fwd: 0.62 },
    reload: { tac: { dur: 2.35, out: 0.52, in: 1.52 }, empty: { dur: 2.9, out: 0.52, in: 1.52, bolt: 2.12 } },
  },
};
export const ORDER = ['kestrel', 'anvil', 'longbow'];

export const MELEE = { dur: 0.58, hit: 0.15, range: 2.5, damage: 85, arc: 0.5, lunge: 5.5, cooldown: 0.1 };
export const GRENADE = { dur: 0.72, release: 0.3, max: 2, speed: 19, lift: 3.6, gravity: 17, fuse: 2.1, bounce: 0.38, radius: 6, damage: 150, self: 0.4 };
export const INSPECT = { dur: 3.6, hold: 0.45 };
/** Magazines' worth of ammunition handed out by one drop. */
export const DROP = { kestrel: 24, anvil: 5, longbow: 2 };
