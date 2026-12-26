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
  // ── the company store
  /** Rivets stick where they land; reloading sets all of them off. */
  riveter: {
    id: 'riveter', name: 'RIVETER 6T', slot: 3, mode: 'auto', rpm: 140, magSize: 12, reserve: 48, maxReserve: 72,
    damage: 34, pellets: 1, range: 90, falloff: null, pierce: 0, impulse: 3, shell: { speed: 110, gravity: 5 },
    spread: { hip: 1.2, ads: 0.08, move: 0.6, air: 1.8, bloom: 0.5, bloomAds: 0.12, max: 1.6, maxAds: 0.35, recover: 4.5 },
    recoil: { up: 1.55, side: 0.35, ads: 0.8, shake: 0.12, roll: 1 },
    ads: { time: 0.21, zoom: 1.25 }, draw: 0.52, holster: 0.25, sprintOut: 0.16, move: 0.95, kill: 26,
    planted: 6, blast: { damage: 75, radius: 2.6, self: 0.3, delay: 0.14, gap: 0.055 }, /** seconds a rivet holds */ hold: 25,
    reload: { tac: { dur: 2.15, out: 0.5, in: 1.38 }, empty: { dur: 2.65, out: 0.5, in: 1.38, bolt: 2.0 } },
  },
  /** A stream of slag: burns what it touches, then the floor. */
  ladle: {
    id: 'ladle', name: 'LADLE 1400', slot: 4, mode: 'stream', stream: true, rpm: 600, magSize: 50, reserve: 150, maxReserve: 200,
    damage: 11, pellets: 1, range: 12, falloff: null, pierce: 0, impulse: 0.5, /** seconds a gob flies; its speed is range / flight */ flight: 0.56, gravity: 9, fireMove: 0.8,
    spread: { hip: 2.2, ads: 1.3, move: 0.4, air: 0.8, bloom: 0, bloomAds: 0, max: 0, maxAds: 0, recover: 5 },
    recoil: { up: 0.05, side: 0.1, ads: 0.8, shake: 0.02, roll: 0.12 },
    ads: { time: 0.24, zoom: 1.12 }, draw: 0.6, holster: 0.28, sprintOut: 0.2, move: 0.92, kill: 0,
    burn: { dps: 20, time: 3.5 }, pool: { time: 4.5, dps: 26, self: 12, radius: 0.75, most: 1.6, max: 10 },
    reload: { tac: { dur: 2.7, out: 0.62, in: 1.78 }, empty: { dur: 2.7, out: 0.62, in: 1.78 } },
  },
  /** Aimed: one exact round at a time. From the hip: fanned for as long as fire is held. */
  notice: {
    id: 'notice', name: 'FINAL NOTICE', slot: 5, mode: 'revolver', rpm: 112, magSize: 6, reserve: 36, maxReserve: 54,
    damage: 85, pellets: 1, range: 220, falloff: [45, 110, 0.7], pierce: 0, impulse: 4, /** on top of the robot's own multiplier for head and core */ head: 1.6, fan: { rpm: 370, damage: 0.72, spread: 5 },
    spread: { hip: 1.6, ads: 0, move: 0.5, air: 1.6, bloom: 1.25, bloomAds: 0, max: 5, maxAds: 0, recover: 9 },
    recoil: { up: 2.5, side: 0.5, ads: 0.95, shake: 0.13, roll: 1.2 },
    ads: { time: 0.18, zoom: 1.45 }, draw: 0.36, holster: 0.18, sprintOut: 0.12, move: 1.03, kill: 44, /** when the hammer comes back after an aimed shot */ hammer: 0.24,
    reload: { stages: { mag_out: 'eject', mag_in: 'load', bolt: 'close' }, tac: { dur: 2.45, open: 0.28, out: 0.62, in: 1.5, bolt: 1.98 }, empty: { dur: 2.45, open: 0.28, out: 0.62, in: 1.5, bolt: 1.98 } },
  },
  /** An arc that holds on to one robot, grows, and passes on to those beside it. */
  splicer: {
    id: 'splicer', name: 'SPLICER 40A', slot: 6, mode: 'beam', stream: true, rpm: 600, magSize: 40, reserve: 120, maxReserve: 160,
    damage: 10, pellets: 1, range: 12, falloff: null, pierce: 0, impulse: 0.3, fireMove: 0.92,
    spread: { hip: 3.2, ads: 2.2, move: 0, air: 0, bloom: 0, bloomAds: 0, max: 0, maxAds: 0, recover: 5 },
    recoil: { up: 0.035, side: 0.12, ads: 0.8, shake: 0.015, roll: 0.1 },
    ads: { time: 0.18, zoom: 1.15 }, draw: 0.46, holster: 0.22, sprintOut: 0.14, move: 1, kill: 0,
    beam: { /** half-angle in degrees in which it finds and keeps a robot */ grab: 5, keep: 13, ramp: 2.2, rise: 2, jumps: 3, jumpRange: 5.5, share: 0.35 },
    reload: { tac: { dur: 2.0, out: 0.48, in: 1.3 }, empty: { dur: 2.0, out: 0.48, in: 1.3 } },
  },
};
/** The service guns in the campaign's order: keys 1, 2, 3. */
export const ORDER = ['kestrel', 'anvil', 'longbow'];
export const STORE = ['riveter', 'ladle', 'notice', 'splicer'], ALL = [...ORDER, ...STORE], CARRY = 3;
const TEXT = {
  kestrel: 'Company carbine. Twelve rounds a second, good at any range.', anvil: 'Pump shotgun. Ends arguments across a table.', longbow: 'Coil rifle. Hold to charge; goes through a whole queue.',
  riveter: 'Rivets stick where they hit, robots included. Reload to set them all off.', ladle: 'Pours slag up to twelve metres. Burns robots, then the floor. Mind your feet.', notice: 'Six exact rounds, murder on heads. Hold fire from the hip to fan it.', splicer: 'An arc that jumps from robot to robot and bites harder the longer it holds.',
};
for (const id of ALL) Object.assign(WEAPONS[id], { family: ORDER.includes(id) ? 'service' : 'store', text: TEXT[id] });

export const MELEE = { dur: 0.58, hit: 0.15, range: 2.5, damage: 85, arc: 0.5, lunge: 5.5, cooldown: 0.1 };
export const GRENADE = { dur: 0.72, release: 0.3, max: 2, speed: 19, lift: 3.6, gravity: 17, fuse: 2.1, bounce: 0.38, radius: 6, damage: 150, self: 0.4 };
export const INSPECT = { dur: 3.6, hold: 0.45 };
/** Magazines' worth of ammunition handed out by one drop. */
export const DROP = { kestrel: 24, anvil: 5, longbow: 2, riveter: 7, ladle: 20, notice: 5, splicer: 16 };
