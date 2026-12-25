// Gameplay geometry of the whole convoy, as plain data. Single source of truth:
//  - the game builds colliders and markers from it,
//  - Blender scripts read the same data (tools/blender/layout.json) and model the art around it.
// Units: metres. Local frame of each vehicle: origin at its centre on the salt, +X right (starboard), +Y up, -Z forward.
// Run `npm run layout` after editing to refresh the JSON for Blender.

export const D = 7;      // main deck height
export const OD = 6;     // outrider deck height
const r3 = (v) => Math.round(v * 1000) / 1000;

const box = (name, kind, x, y, z, w, h, d, o = {}) => ({ name, type: 'box', kind, c: [r3(x), r3(y), r3(z)], s: [r3(w), r3(h), r3(d)], ...o });
/** Box from its extents. */
const span = (name, kind, x0, x1, y0, y1, z0, z1, o = {}) => box(name, kind, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), o);
/** Box standing on a floor of height `y0` (default main deck). */
const on = (name, kind, x, z, w, h, d, o = {}) => { const { y0 = D, ...rest } = o; return box(name, kind, x, y0 + h / 2, z, w, h, d, rest); };
const cyl = (name, kind, x, z, r, h, o = {}) => { const { y0 = D, ...rest } = o; return { name, type: 'cyl', kind, c: [x, r3(y0 + h / 2), z], r, h, ...rest }; };
/** Sloped plank whose top surface runs from (z0,y0) to (z1,y1). Modelled as stairs or a ramp depending on kind. */
const slope = (name, kind, x, w, za, ya, zb, yb, o = {}) => {
  const [z0, y0, z1, y1] = za > zb ? [za, ya, zb, yb] : [zb, yb, za, ya]; // always solve from rear (+Z) to front
  const len = Math.hypot(z1 - z0, y1 - y0), rx = Math.atan2(y1 - y0, z0 - z1), t = 0.2;
  const nx = Math.cos(rx), nz = Math.sin(rx); // normal is (0, cos, sin)
  return { name, type: 'box', kind, c: [r3(x), r3((y0 + y1) / 2 - (t / 2) * nx), r3((z0 + z1) / 2 - (t / 2) * nz)], s: [w, t, r3(len)], rx: r3(rx), run: [za, ya, zb, yb], ...o };
};
const mk = (name, type, x, y, z, ryDeg = 0, extra = {}) => ({ name, type, p: [r3(x), r3(y), r3(z)], ry: r3((ryDeg * Math.PI) / 180), ...extra });
const dyn = (o = {}) => ({ ...o, tags: [...(o.tags ?? []), 'dynamic'] });

/** Edge railings with openings. gates: [[z0,z1],...] */
const rails = (side, W, zMin, zMax, gates = [], y0 = D) => {
  const x = side * (W / 2 - 0.12), out = []; let z = zMax; const g = [...gates].map((p) => [Math.max(...p), Math.min(...p)]).sort((a, b) => b[0] - a[0]); let i = 0;
  for (const [hi, lo] of [...g, [zMin, zMin]]) { if (z - hi > 0.3) out.push(span(`rail_${side < 0 ? 'l' : 'r'}_${i++}`, 'rail', x - 0.06, x + 0.06, y0, y0 + 1.05, hi, z)); z = lo; }
  return out;
};
const container = (name, x, z, o = {}) => on(name, 'container', x, z, 2.44, 2.6, 6.06, o);
const crate = (name, x, z, s = 1.3, o = {}) => on(name, 'crate', x, z, s, s, s, o);
const cover = (name, x, z, w = 2.8, o = {}) => on(name, 'cover', x, z, w, 1.15, 0.7, { surface: 'armor', ...o });
const deckBox = (name, x0, x1, z0, z1, y = D) => span(name, 'deck', x0, x1, y - 0.6, y, z0, z1, { surface: 'grate' });
const hull = (W, L) => span('hull', 'hull', -(W / 2 - 1.2), W / 2 - 1.2, 2.4, D - 0.62, -L / 2 + 0.4, L / 2 - 0.4);

// ───────────────────────────── TAIL: cargo car. Movement tutorial and first fights.
const tail = () => {
  const L = 46, W = 14;
  return {
    id: 'tail', name: 'Cargo Tail', size: [W, D, L],
    colliders: [
      deckBox('deck_rear', -7, 7, -3, 23), deckBox('deck_front', -7, 7, -23, -6.6), deckBox('deck_beam', 5.6, 7, -6.6, -3),
      // Broken deck section: a 3.6 m jump, with a pit you can climb out of.
      span('pit_floor', 'pit', -7, 5.6, 4.35, 4.65, -6.6, -3, { surface: 'metal' }), span('pit_wall_r', 'pit', -7, 5.6, 4.65, 6.4, -3, -2.7), span('pit_wall_f', 'pit', -7, 5.6, 4.65, 6.4, -6.9, -6.6),
      span('pit_wall_l', 'pit', -7, -6.7, 4.65, 6.4, -6.6, -3), span('pit_wall_s', 'pit', 5.6, 5.9, 4.65, 6.4, -6.6, -3), on('pit_crate', 'crate', -4.2, -5.85, 1.2, 1.2, 1.2, { y0: 4.65 }),
      span('hull_r', 'hull', -5.8, 5.8, 2.4, 6.38, -2.7, 22.6), span('hull_f', 'hull', -5.8, 5.8, 2.4, 6.38, -22.6, -6.9),
      ...rails(-1, W, -23, 23), ...rails(1, W, -23, 23), span('rail_stern', 'rail', -6.9, 6.9, D, D + 1.05, 22.82, 22.94),
      on('stern_winch', 'machinery', -4.2, 19.6, 2.6, 1.3, 1.8), on('stern_mast', 'pillar', 5.6, 21.2, 0.7, 7.5, 0.7),
      container('cont_1', -4.9, 11), container('cont_2', 0, 11), container('cont_2_top', 0, 11, { y0: D + 2.6 }), container('cont_3', 4.9, 11),
      // Fallen gantry girder: 1.05 m of clearance, slide or crouch.
      span('slide_beam_1', 'girder', -7, 7, D + 1.05, D + 2.75, 6.8, 7.6, { surface: 'metal' }), on('beam_prop_l', 'crate', -6.45, 7.2, 0.8, 1.05, 0.8), on('beam_prop_r', 'crate', 6.45, 7.2, 0.8, 1.05, 0.8),
      crate('crate_b1', -4.6, 3.4), on('crate_b2', 'crate', -3.2, 3.7, 1.3, 0.8, 1.3), cover('cover_b1', 1.6, 1.4), cover('cover_b2', -2.4, -1.1), on('generator_1', 'machinery', 5.2, 3.9, 2.4, 1.6, 1.6),
      container('cont_4', -5.1, -13), container('cont_5', -5.1, -13, { y0: D + 2.6 }), container('cont_6', 4.9, -13), crate('crate_c1', 4.9, -9.0),
      cover('cover_c1', 0, -10.6, 3), cover('cover_c2', -1.8, -16.8), crate('crate_c2', 2.0, -15.2), on('crate_c3', 'crate', 3.0, -20.4, 1.3, 0.8, 1.3),
      span('rail_front_l', 'rail', -6.9, -2.4, D, D + 1.05, -22.94, -22.82), span('rail_front_r', 'rail', 2.4, 6.9, D, D + 1.05, -22.94, -22.82),
    ],
    markers: [
      mk('player_start', 'spawn', 0, D, 20.4), mk('cp_tail', 'checkpoint', 0, D, 20.4), mk('cp_tail_mid', 'checkpoint', 0, D, 5.2),
      mk('tail_b_1', 'enemy', 0.4, D, -1.6, 180), mk('tail_b_2', 'enemy', 4.6, D, 0.6, 180), mk('tail_b_3', 'enemy', -4.6, D, -0.6, 180), mk('tail_b_4', 'enemy', 6.2, D, -4.8, 180),
      mk('tail_c_1', 'enemy', 0, D, -12.6, 180), mk('tail_c_2', 'enemy', -2.2, D, -19.0, 180), mk('tail_c_3', 'enemy', 2.4, D, -18.4, 180), mk('tail_c_4', 'enemy', 4.9, D + 2.6, -13.5, 180), mk('tail_c_5', 'enemy', -1.0, D, -21.4, 180),
      mk('tail_air_1', 'air', -13, D + 5, -8), mk('tail_air_2', 'air', 13, D + 6, -14),
      mk('barrel_t1', 'barrel', 3.7, D, -0.9), mk('barrel_t2', 'barrel', -5.9, D, 1.4), mk('barrel_t3', 'barrel', -2.6, D, -13.4), mk('barrel_t4', 'barrel', 2.7, D, -21.6),
      mk('ammo_t1', 'ammo', -5.7, D, 16.4, 90), mk('ammo_t2', 'ammo', -5.7, D, -18.6, 90), mk('health_t1', 'health', 5.9, D, 5.4, -90), mk('health_t2', 'health', 6.1, D, -18.2, -90),
    ],
  };
};

// ───────────────────────────── REFINERY: tanks, pipes, steam, an upper catwalk. Gets cut loose.
const refinery = () => {
  const L = 52, W = 14, C = D + 3.4;
  return {
    id: 'refinery', name: 'Brine Refinery', size: [W, D, L],
    colliders: [
      deckBox('deck', -7, 7, -26, 26), hull(W, L), ...rails(-1, W, -26, 26), ...rails(1, W, -26, 26, [[-19, -25.2]]),
      // Rear bulkhead with a closing shutter.
      span('bulk_l', 'wall', -7, -1.6, D, D + 3.6, 21.7, 22.3, { surface: 'armor' }), span('bulk_r', 'wall', 1.6, 7, D, D + 3.6, 21.7, 22.3, { surface: 'armor' }), span('bulk_top', 'wall', -1.6, 1.6, D + 2.6, D + 3.6, 21.7, 22.3, { surface: 'armor' }),
      span('shutter_1', 'door', -1.6, 1.6, D + 2.6, D + 5.2, 21.85, 22.15, dyn({ surface: 'armor' })),
      cyl('tank_1', 'tank', -3.6, 14.2, 2.5, 7), cyl('tank_2', 'tank', 2.4, 7.4, 2.2, 7), cyl('tank_3', 'tank', -4.0, -1.2, 2.1, 6),
      on('pump_1', 'machinery', 3.9, 15.2, 2.2, 1.5, 2.6), on('pump_2', 'machinery', -5.2, 6.4, 2.0, 1.4, 2.4),
      span('pipe_low_1', 'pipe', -7, 1.2, D, D + 0.38, 10.4, 10.8), span('pipe_high_1', 'pipe', -7, 0.4, D + 1.08, D + 1.7, 3.2, 3.9),
      slope('stairs_r', 'stairs', 5.9, 1.7, 9.4, D, 3.2, C, { surface: 'grate' }),
      span('catwalk_r', 'catwalk', 4.7, 6.8, C - 0.2, C, -18, 3.2, { surface: 'grate' }), span('catwalk_x', 'catwalk', -4.7, 4.7, C - 0.2, C, -10, -8, { surface: 'grate' }), span('catwalk_l', 'catwalk', -6.8, -4.7, C - 0.2, C, -18, -8, { surface: 'grate' }),
      slope('stairs_l', 'stairs', -5.75, 1.7, -24.2, D, -18, C, { surface: 'grate' }),
      span('cat_rail_1', 'rail', 4.7, 4.8, C, C + 1.0, -8, -1), span('cat_rail_2', 'rail', 4.7, 4.8, C, C + 1.0, -14.5, -10), span('cat_rail_3', 'rail', -4.8, -4.7, C, C + 1.0, -15, -10),
      ...[[4.85, 1.5], [4.85, -5], [4.85, -12], [4.85, -17.6], [-4.85, -10.2], [-4.85, -17.6]].map(([x, z], i) => span(`post_${i}`, 'pillar', x - 0.1, x + 0.1, D, C - 0.2, z - 0.1, z + 0.1)),
      cover('cover_r1', 0.2, -5.6, 3), on('pump_3', 'machinery', -2.4, -13.2, 2.2, 1.5, 2.2), crate('crate_r1', 2.2, -12.6), crate('crate_r2', 3.55, -12.75), cover('cover_r2', 0.6, -17.6, 3),
      on('cabin', 'cabin', -1.6, -23.6, 3.6, 3.0, 3.2, { surface: 'armor' }), span('rail_front', 'rail', 0.4, 6.9, D, D + 1.05, -25.94, -25.82), span('rail_front_l', 'rail', -6.9, -3.6, D, D + 1.05, -25.94, -25.82),
    ],
    markers: [
      mk('cp_refinery', 'checkpoint', 0, D, 24.4), mk('cp_refinery_mid', 'checkpoint', 2.2, D, -2.2),
      mk('vent_1', 'vent', 0.9, D, 17.6), mk('vent_2', 'vent', -1.2, D, 9.0), mk('vent_3', 'vent', -1.6, D, 2.2), mk('vent_4', 'vent', 3.2, D, -7.4),
      mk('ref_1', 'enemy', 2.6, D, 11.6, 180), mk('ref_2', 'enemy', -1.6, D, 5.6, 180), mk('ref_3', 'enemy', 5.8, C, -3, 180), mk('ref_4', 'enemy', 0.5, D, -8.4, 180), mk('ref_5', 'enemy', -1.0, D, -16.4, 180), mk('ref_6', 'enemy', 2.6, D, -16.0, 180), mk('ref_7', 'enemy', -5.7, C, -13, 180), mk('ref_8', 'enemy', 5.8, C, -15, 180), mk('ref_heavy', 'enemy', 2.4, D, -20.6, 180),
      mk('ref_skit_1', 'climb', -7.2, D, -4.2, 90), mk('ref_skit_2', 'climb', 7.2, D, -9.4, -90), mk('ref_skit_3', 'climb', -7.2, D, -14.6, 90), mk('ref_skit_4', 'climb', 7.2, D, -15.4, -90),
      mk('barrel_r1', 'barrel', -6.1, D, 9.4), mk('barrel_r2', 'barrel', 3.4, D, -9.6), mk('barrel_r3', 'barrel', -3.4, D, -19.6),
      mk('ammo_r1', 'ammo', 5.6, D, 19.6, -90), mk('ammo_r2', 'ammo', 6.1, D, -14.0, -90), mk('health_r1', 'health', -5.9, D, 18.9, 90), mk('health_r2', 'health', -6.0, D, -6.2, 90),
      mk('sever_blast', 'fx', 0, D - 2.5, -26.5), mk('leap_a', 'objective', 6.4, D, -22.2, -90),
    ],
  };
};

// ───────────────────────────── CRANE: ore bins and a travelling gantry with a swinging load.
const crane = () => {
  const L = 50, W = 14;
  const bin = (id, x0, x1, z0, z1) => [
    span(`${id}_w`, 'bin', x0, x0 + 0.25, D, D + 1.15, z0, z1), span(`${id}_e`, 'bin', x1 - 0.25, x1, D, D + 1.15, z0, z1),
    span(`${id}_n`, 'bin', x0 + 0.25, x1 - 0.25, D, D + 1.15, z0, z0 + 0.25), span(`${id}_s`, 'bin', x0 + 0.25, x1 - 0.25, D, D + 1.15, z1 - 0.25, z1),
    span(`${id}_fill`, 'saltfill', x0 + 0.25, x1 - 0.25, D, D + 0.5, z0 + 0.25, z1 - 0.25, { surface: 'salt' }),
  ];
  return {
    id: 'crane', name: 'Gantry Car', size: [W, D, L],
    colliders: [
      deckBox('deck', -7, 7, -25, 25), hull(W, L), ...rails(-1, W, -25, 25), ...rails(1, W, -25, 25, [[24, 15.5]]),
      span('rail_rear', 'rail', -6.9, 6.9, D, D + 1.05, 24.82, 24.94),
      container('cont_k1', -4.9, 19.6), crate('crate_k0', -4.9, 15.6),
      ...bin('bin_l', -6.3, -2.4, -4, 8), ...bin('bin_r', 2.4, 6.3, -10, 2),
      cover('cover_k1', 0.2, 12.2, 3), crate('crate_k1', 0, 5.0), cover('cover_k2', 0, -3.4), cover('cover_k3', -4.2, -9.2), crate('crate_k2', 4.4, -13.6), crate('crate_k3', 3.0, -14.2, 1.1), cover('cover_k4', -0.6, -15.6, 3),
      on('tower_l', 'tower', -5.6, -20, 2.2, 4.6, 2.2), on('tower_r', 'tower', 5.6, -20, 2.2, 4.6, 2.2),
      // Travelling gantry: legs run along the deck edges, load hangs from the trolley. Moved at runtime by the convoy module.
      span('gantry_leg_l', 'gantry', -6.98, -6.45, D, D + 7.2, -0.7, 0.7, dyn()), span('gantry_leg_r', 'gantry', 6.45, 6.98, D, D + 7.2, -0.7, 0.7, dyn()), span('gantry_beam', 'gantry', -7.2, 7.2, D + 7.2, D + 8.4, -0.8, 0.8, dyn()),
      span('gantry_load', 'load', -1.2, 1.2, D + 1.1, D + 3.5, -2.2, 2.2, dyn({ solid: false })),
      span('bulk_l', 'wall', -7, -1.7, D, D + 3.4, -24.4, -23.8, { surface: 'armor' }), span('bulk_r', 'wall', 1.7, 7, D, D + 3.4, -24.4, -23.8, { surface: 'armor' }), span('bulk_top', 'wall', -1.7, 1.7, D + 2.7, D + 3.4, -24.4, -23.8, { surface: 'armor' }),
      span('blast_door', 'door', -1.7, 1.7, D, D + 2.7, -24.25, -23.95, dyn({ surface: 'armor' })),
    ],
    markers: [
      mk('cp_crane', 'checkpoint', 3.8, D, 20.6), mk('cp_crane_mid', 'checkpoint', 0, D, 0.8), mk('board_crane', 'objective', 5.6, D, 19.8, 90),
      mk('crane_1', 'enemy', 0.2, D, 9.4, 180), mk('crane_2', 'enemy', 3.6, D, 6.2, 180), mk('crane_3', 'enemy', -0.4, D, 1.6, 180), mk('crane_4', 'enemy', -4.4, D, -6.4, 180), mk('crane_5', 'enemy', 1.2, D, -7.0, 180), mk('crane_6', 'enemy', -1.4, D, -12.2, 180), mk('crane_7', 'enemy', 1.8, D, -18.2, 180),
      mk('crane_sniper_l', 'enemy', -5.6, D + 4.6, -20, 180), mk('crane_sniper_r', 'enemy', 5.6, D + 4.6, -20, 180), mk('crane_heavy', 'enemy', 0, D, -20.8, 180),
      mk('crane_skit_1', 'climb', -7.2, D, 11.4, 90), mk('crane_skit_2', 'climb', 7.2, D, 4.4, -90), mk('crane_skit_3', 'climb', -7.2, D, -12.0, 90), mk('crane_skit_4', 'climb', 7.2, D, -11.8, -90),
      mk('crane_air_1', 'air', -14, D + 6, 0), mk('crane_air_2', 'air', 14, D + 7, -10),
      mk('gantry_min', 'path', 0, D, 13.5), mk('gantry_max', 'path', 0, D, -16.5),
      mk('barrel_k1', 'barrel', -2.0, D, 10.8), mk('barrel_k2', 'barrel', 2.0, D, -12.2), mk('barrel_k3', 'barrel', -3.0, D, -17.8),
      mk('ammo_k1', 'ammo', 5.9, D, 13.4, -90), mk('ammo_k2', 'ammo', -5.9, D, -14.6, 90), mk('health_k1', 'health', 5.9, D, 11.6, -90), mk('health_k2', 'health', 5.9, D, -16.8, -90),
    ],
  };
};

// ───────────────────────────── GUN DECK: the boss arena. Rail battery on the left edge, service trench, rail lance.
const gundeck = () => {
  const L = 64, W = 16, T = D - 1.15;
  return {
    id: 'gundeck', name: 'Gun Deck', size: [W, D, L],
    colliders: [
      deckBox('deck_l', -8, 1.6, -32, 32), deckBox('deck_r', 3.8, 8, -32, 32), deckBox('deck_mr', 1.6, 3.8, 18, 32), deckBox('deck_mf', 1.6, 3.8, -32, -14),
      span('trench_floor', 'pit', 1.6, 3.8, T - 0.3, T, -10, 14, { surface: 'metal' }), slope('trench_ramp_r', 'ramp', 2.7, 2.2, 18, D, 14, T, { surface: 'grate' }), slope('trench_ramp_f', 'ramp', 2.7, 2.2, -14, D, -10, T, { surface: 'grate' }),
      span('trench_wall_l', 'pit', 1.3, 1.6, T - 0.3, D - 0.6, -14, 18), span('trench_wall_r', 'pit', 3.8, 4.1, T - 0.3, D - 0.6, -14, 18),
      // The hull is split so the service trench keeps its full 1.15 m of depth.
      span('hull_l', 'hull', -6.8, 1.3, 2.4, D - 0.62, -31.6, 31.6), span('hull_r', 'hull', 4.1, 6.8, 2.4, D - 0.62, -31.6, 31.6), span('hull_c', 'hull', 1.3, 4.1, 2.4, T - 0.32, -31.6, 31.6),
      ...rails(1, W, -32, 32),
      span('battery_carriage', 'carriage', -7.7, -5.9, D + 0.12, D + 1.05, -1.4, 1.4, dyn({ surface: 'armor' })),
      cyl('lance_plinth', 'plinth', -1.4, -21.5, 2.4, 0.4), cyl('lance_base', 'machinery', -1.4, -21.5, 0.95, 1.7, { y0: D + 0.4 }),
      ...[[-2.4, 20], [5.9, 10.5], [-2.6, 7], [5.9, -3.5], [-2.6, -6], [5.8, -17]].map(([x, z], i) => on(`bulwark_${i + 1}`, 'bulwark', x, z, 2.8, 1.2, 0.7, { surface: 'armor' })),
      on('hut', 'cabin', 5.7, 28.2, 3.0, 3.0, 4.4, { surface: 'armor' }), on('capacitor_1', 'machinery', 5.6, -24.4, 1.6, 2.2, 1.6), on('capacitor_2', 'machinery', 5.6, -28.2, 1.6, 2.2, 1.6),
    ],
    markers: [
      mk('cp_gundeck', 'checkpoint', 0, D, 29), mk('cp_boss', 'checkpoint', -1, D, 12),
      mk('battery', 'mount', -6.8, D + 1.05, 0, 90), mk('battery_min', 'path', -6.8, D, 25), mk('battery_max', 'path', -6.8, D, -25), mk('lance', 'mount', -1.4, D + 2.1, -21.5),
      mk('gun_1', 'enemy', -3.4, D, 14, 180), mk('gun_2', 'enemy', 0, D, 2, 180), mk('gun_3', 'enemy', 5.6, D, 6, 180), mk('gun_4', 'enemy', -3, D, -12, 180), mk('gun_5', 'enemy', 5.6, D, -9, 180), mk('gun_6', 'enemy', 0.4, D, -28, 180), mk('gun_heavy', 'enemy', 0, D, -14, 180),
      mk('gun_skit_1', 'climb', 8.2, D, 14, -90), mk('gun_skit_2', 'climb', 8.2, D, 0, -90), mk('gun_skit_3', 'climb', 8.2, D, -12, -90), mk('gun_skit_4', 'climb', -8.2, D, 16, 90), mk('gun_skit_5', 'climb', -8.2, D, -16, 90),
      mk('gun_air_1', 'air', -16, D + 7, 10), mk('gun_air_2', 'air', 16, D + 7, -10),
      mk('ammo_g1', 'ammo', 7.2, D, 22.4, -90), mk('ammo_g2', 'ammo', 7.2, D, -13, -90), mk('ammo_g3', 'ammo', -4.6, D, -29.6, 90), mk('health_g1', 'health', 7.2, D, 20.6, -90), mk('health_g2', 'health', 7.2, D, -14.8, -90), mk('health_g3', 'health', 2.7, T, 2, 0),
      mk('leap_c', 'objective', -7.4, D, 4, 90),
    ],
  };
};

// ───────────────────────────── ENGINE: scenery with a balcony. Engine house, stacks, bridge tower, salt plough.
const engine = () => {
  const L = 56, W = 14;
  return {
    id: 'engine', name: 'Prime Mover', size: [W, D, L],
    colliders: [
      deckBox('deck', -7, 7, -28, 28), hull(W, L), ...rails(-1, W, 20, 28), ...rails(1, W, 20, 28),
      span('house', 'house', -6.2, 6.2, D, D + 8.5, -18, 20, { surface: 'armor' }), span('side_l', 'wall', -7, -6.2, D, D + 3, 19.4, 20), span('side_r', 'wall', 6.2, 7, D, D + 3, 19.4, 20),
      span('bridge', 'house', -3.8, 3.8, D + 8.5, D + 16.5, -17, -8, { surface: 'armor' }), ...[[-3.4, 12], [3.4, 12], [-3.4, 4], [3.4, 4]].map(([x, z], i) => cyl(`stack_${i + 1}`, 'stack', x, z, 1.1, 9, { y0: D + 8.5 })),
      span('nose', 'house', -6.6, 6.6, D, D + 4.5, -28, -18, { surface: 'armor' }),
    ],
    markers: [mk('cp_engine', 'checkpoint', 0, D, 26), ...[[-3.4, 12], [3.4, 12], [-3.4, 4], [3.4, 4]].map(([x, z], i) => mk(`smoke_${i + 1}`, 'smoke', x, D + 17.6, z)), mk('bridge_eye', 'camera', 0, D + 15, -18)],
  };
};

// ───────────────────────────── OUTRIDERS: flatbed crawlers you leap between.
const outrider = (id, variant) => {
  const L = 15, W = 5.2;
  const common = [
    span('deck', 'deck', -2.6, 2.6, OD - 0.5, OD, -7.5, 7.5, { surface: 'grate' }), span('hull', 'hull', -2.0, 2.0, 2.0, OD - 0.52, -7.3, 7.3),
    span('cab', 'cabin', -2.3, 2.3, OD, OD + 2.3, -7.3, -4.0, { surface: 'armor' }),
    span('curb_l', 'curb', -2.6, -2.45, OD, OD + 0.22, -4.0, 7.5), span('curb_r', 'curb', 2.45, 2.6, OD, OD + 0.22, -4.0, 7.5),
  ];
  const vars = {
    cargo: { col: [on('ob_crate', 'crate', 1.5, -3.2, 1.2, 1.2, 1.2, { y0: OD }), on('ob_cover', 'cover', -1.2, 1.6, 2.0, 1.1, 0.6, { y0: OD, surface: 'armor' }), on('ob_tank', 'machinery', 1.35, 5.6, 1.6, 1.3, 2.4, { y0: OD })], mks: [mk('barrel_o1', 'barrel', -1.9, OD, 6.6)] },
    gunner: { col: [on('ob_crate', 'crate', -1.5, -3.2, 1.2, 1.2, 1.2, { y0: OD }), on('ob_cover', 'cover', 1.1, 2.4, 2.0, 1.1, 0.6, { y0: OD, surface: 'armor' }), on('ob_cover2', 'cover', -1.3, 5.4, 1.8, 1.1, 0.6, { y0: OD, surface: 'armor' })], mks: [] },
    harpoon: { col: [on('ob_crate', 'crate', 1.5, -3.2, 1.2, 1.2, 1.2, { y0: OD }), cyl('harpoon_base', 'machinery', 0, 2.6, 0.85, 0.9, { y0: OD }), on('ob_shield', 'cover', -1.5, -0.8, 1.8, 1.1, 0.5, { y0: OD, surface: 'armor' })], mks: [mk('harpoon', 'mount', 0, OD + 0.9, 2.6, 90)] },
  }[variant];
  return {
    id, name: { cargo: 'Outrider', gunner: 'Outrider', harpoon: 'Harpoon Tender' }[variant], variant, size: [W, OD, L], colliders: [...common, ...vars.col],
    markers: [mk('land', 'objective', 0, OD, 3.8), mk(`cp_${id}`, 'checkpoint', 0, OD, 3.8), mk('e1', 'enemy', -0.9, OD, 4.4, 180), mk('e2', 'enemy', 0.4, OD, -0.6, 180), mk('e3', 'enemy', 0, OD + 2.3, -5.6, 180), ...vars.mks],
  };
};

const GAP = 3.5;
const cars = [tail(), refinery(), crane(), gundeck(), engine()];
let z = 104;
export const CARS = cars.map((c) => { const L = c.size[2]; const at = z - L / 2; z -= L + GAP; return { ...c, at: [0, 0, at] }; });
export const OUTRIDERS = [
  { ...outrider('outrider_a', 'cargo'), at: [60, 0, 60] },
  { ...outrider('outrider_b', 'gunner'), at: [70, 0, 40] },
  { ...outrider('outrider_c', 'harpoon'), at: [-70, 0, -80] },
];
export const LAYOUT = { deckY: D, outriderDeckY: OD, gap: GAP, cars: CARS, outriders: OUTRIDERS };
