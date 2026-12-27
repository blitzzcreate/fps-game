// The nine places a shift can be: seven cars, and two sections of the yard. As arenas for the Night Shift: where the player starts, what the sky does, which hazards run, and who may arrive where.
// Marker names are those of src/world/layout.js. `ground` is for anything on legs, `high` for lancers and mortars, `heavy` has room for a bulwark.
import { D, YD } from '../../world/layout.js';

const names = (prefix, ...list) => list.map((n) => prefix + n);
/** art: what ctx.convoyArt has to do on this car (see hazards() below). roof: nothing can be lobbed or climb in; what would, drops from the beams. */
export const ARENAS = {
  tail: {
    name: 'cargo tail', train: 1, start: [0, D, 5.2], weather: ['clear', 'haze', 'sunset', 'storm'],
    ground: names('tail_', 'b_1', 'b_2', 'b_3', 'b_4', 'c_1', 'c_2', 'c_3', 'c_5'), high: ['tail_c_4'], heavy: names('tail_', 'c_1', 'c_3', 'c_2'), climb: names('tail_', 'b_3', 'b_4', 'c_2', 'c_3'), air: ['tail_air_1', 'tail_air_2'],
  },
  refinery: {
    name: 'refinery', train: 1, start: [0, D, 19.6], weather: ['haze', 'clear', 'sunset'], vents: true, shutter: true,
    ground: names('ref_', 1, 2, 4, 5, 6), high: names('ref_', 3, 7, 8), heavy: names('ref_', 'heavy', 4, 1), climb: names('ref_skit_', 1, 2, 3, 4), air: names('ref_skit_', 1, 2, 3, 4) /* flyers rise from there */,
  },
  crane: {
    name: 'gantry car', train: 1, start: 'cp_crane', weather: ['clear', 'sunset', 'haze', 'storm'], gantry: true, door: true,
    ground: names('crane_', 1, 2, 3, 4, 5, 6, 7), high: ['crane_sniper_l', 'crane_sniper_r'], heavy: names('crane_', 'heavy', 6, 1), climb: names('crane_skit_', 1, 2, 3, 4), air: ['crane_air_1', 'crane_air_2'],
  },
  gundeck: {
    name: 'gun deck', train: 1, start: [0, D, 27], weather: ['storm', 'sunset', 'clear', 'haze'],
    ground: names('gun_', 1, 2, 3, 4, 5, 6), high: [], heavy: names('gun_', 'heavy', 2, 1), climb: names('gun_skit_', 1, 2, 3, 4, 5), air: ['gun_air_1', 'gun_air_2'],
  },
  slagcar: {
    name: 'slag car', train: 2, start: 'cp_slagcar', weather: ['night', 'ashfall'], ladles: true, door: true,
    ground: names('slag_e', 1, 2, 3, 4, 5, 6, 7, 8), high: [], heavy: ['slag_heavy', 'slag_e5', 'slag_e3'], climb: names('slag_skit_', 1, 2, 3, 4), air: ['slag_air_1', 'slag_air_2'],
  },
  foundry: { // the casting floor, between the two hammers: nobody is sent to stand behind one
    name: 'foundry', train: 2, start: 'cp_foundry_mid', weather: ['night', 'ashfall'], ladles: true, presses: true,
    ground: names('fnd_', 3, 4, 5, 6), high: names('fnd_', 7, 8, 9, 10), heavy: names('fnd_', 6, 3, 5), climb: names('fnd_skit_', 1, 2, 3), air: ['fnd_air_1', 'fnd_air_2'],
  },
  casthouse: {
    name: 'cast house', train: 2, start: [0, D, 26], weather: ['ashfall', 'night'],
    ground: names('cast_', 1, 2, 3, 4, 5, 6, 7), high: [], heavy: names('cast_', 'heavy', 4, 2), climb: names('cast_skit_', 1, 2, 3, 4, 5, 6), air: ['cast_air_1', 'cast_air_2', 'cast_air_3'],
  },
  sorting: {
    name: 'sorting sidings', train: 3, start: [0, YD, 32], weather: ['morning', 'smoke'], wagons: true,
    ground: names('sort_', 1, 2, 3, 5, 8, 9, 10, 12, 13, 14), high: names('sort_', 6, 7), heavy: ['sort_heavy_2', 'sort_heavy', 'sort_3'], climb: names('sort_wall_', 1, 2, 3, 4), air: names('sort_air_', 1, 2, 3),
  },
  depot: {
    name: 'transfer shed', train: 3, start: 'cp_depot', weather: ['morning', 'smoke'], wagons: true, live: true, roof: true,
    ground: names('dep_', 1, 2, 7, 8, 9, 10, 11), high: names('dep_', 3, 4, 5, 6), heavy: ['dep_heavy', 'dep_9', 'dep_2'], climb: [], air: ['dep_air_1', 'dep_air_2'],
  },
};
export const CARS = Object.keys(ARENAS);
const LADLES = ['slagcar', 'foundry'], YARDS = ['sorting', 'depot'];
/** What the ground is called under each train. */ export const BIOME = { 1: 'salt', 2: 'char', 3: 'yard' };

/** Every hazard of both trains and the yard off, then the ones of this car on; its doors open. */
export function hazards(m, car) {
  const A = ARENAS[car], art = m.ctx.convoyArt;
  m._try(() => art.gantry?.setActive?.(!!A.gantry), 'gantry'); m._try(() => art.vents?.setActive?.('refinery', !!A.vents), 'vents');
  for (const id of LADLES) m.ladles(id, !!A.ladles && id === car); m.presses('foundry', !!A.presses);
  for (const id of YARDS) { m.wagons(id, !!A.wagons && id === car); m.live(id, !!A.live && id === car); }
  if (A.shutter) m._try(() => art.shutter?.(car, 'shutter_1', true, 0), 'shutter'); if (A.door) m.door(car, 'blast_door', true, 0);
}

/** Cars in a random order, all of them before any comes back, and never the same one twice running. */
export class Bag {
  constructor(rng, cars = CARS) { this.rng = rng; this.cars = cars; this.left = []; this.last = null; }
  next() { if (!this.left.length) { this.left = this.rng.shuffle([...this.cars]); if (this.left[0] === this.last) this.left.push(this.left.shift()); } return (this.last = this.left.shift()); }
}
