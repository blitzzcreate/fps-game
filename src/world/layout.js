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

// ═════════════════════════════ TRAIN 2: the VESPER, a foundry train on the Char (chapter 2). Same frame and helpers as above.
// New collider kinds: 'slag' (non-solid trough of molten slag flush with the deck: burns), 'press' (non-solid dynamic hammer, defined in its UP position,
// travels down by `drop` metres), 'ingot' (stacked ingots, cover height), 'kiln' (big drum), 'track' (0.45 m crane rail along an open edge), 'console'.
// New marker types: 'pour' (a ladle tips molten slag here; `r` radius), 'rail' (ends of something that travels).
const slag = (name, x0, x1, z0, z1) => span(name, 'slag', x0, x1, D, D + 0.3, z0, z1, { solid: false });
const ingot = (name, x, z, w = 2.6, o = {}) => on(name, 'ingot', x, z, w, 1.15, 0.9, { surface: 'armor', ...o });
const press = (name, x0, x1, z0, z1) => span(name, 'press', x0, x1, D + 2.6, D + 5.0, z0, z1, dyn({ solid: false, drop: 2.55 }));

// ───────────────────────────── SLAG CAR: open deck, troughs of molten slag, ladles pouring from an overhead rail. You board at the rear right.
const slagcar = () => {
  const L = 50, W = 14;
  return {
    id: 'slagcar', name: 'Slag Car', size: [W, D, L],
    colliders: [
      deckBox('deck', -7, 7, -25, 25), hull(W, L), ...rails(-1, W, -25, 25), ...rails(1, W, -25, 25, [[24, 15.5]]), span('rail_rear', 'rail', -6.9, 6.9, D, D + 1.05, 24.82, 24.94),
      container('cont_s1', -4.9, 20.2), crate('crate_s0', -1.9, 21.4), on('skip_1', 'machinery', -4.6, 15.2, 2.6, 1.5, 2.2),
      // Centre trough: pick a lane. Then a cross trough from the left (jump it, 2.2 m, or go round on the right), then one from the right.
      slag('slag_1', -1.1, 1.1, 2, 12), slag('slag_2', -6.6, 2.0, -4.2, -2.0), slag('slag_3', -1.6, 6.6, -14.0, -11.8),
      ingot('ingot_s1', 3.9, 12.6), ingot('ingot_s2', -3.8, 9.4), crate('crate_s1', 5.9, 6.2), ingot('ingot_s3', 3.6, 3.4, 2.6), on('mould_1', 'machinery', -5.4, 3.6, 2.0, 1.4, 2.4),
      cyl('kiln_1', 'kiln', 4.6, -6.6, 1.9, 5.5), ingot('ingot_s4', -3.6, -7.4, 3), crate('crate_s2', -5.9, -9.6), crate('crate_s3', -4.6, -9.9, 1.1),
      cyl('kiln_2', 'kiln', -4.7, -16.4, 1.7, 5.0), ingot('ingot_s5', 0.4, -17.2, 3), ingot('ingot_s6', 4.4, -18.6), crate('crate_s4', 5.9, -21.4),
      span('bulk_l', 'wall', -7, -1.7, D, D + 3.4, -24.4, -23.8, { surface: 'armor' }), span('bulk_r', 'wall', 1.7, 7, D, D + 3.4, -24.4, -23.8, { surface: 'armor' }), span('bulk_top', 'wall', -1.7, 1.7, D + 2.7, D + 3.4, -24.4, -23.8, { surface: 'armor' }),
      span('blast_door', 'door', -1.7, 1.7, D, D + 2.7, -24.25, -23.95, dyn({ surface: 'armor' })),
    ],
    markers: [
      mk('cp_slagcar', 'checkpoint', 3.8, D, 20.6), mk('cp_slagcar_mid', 'checkpoint', 4.2, D, -0.6), mk('board_slagcar', 'objective', 5.6, D, 19.8, 90),
      mk('slag_e1', 'enemy', 3.6, D, 9.6, 180), mk('slag_e2', 'enemy', -3.8, D, 6.6, 180), mk('slag_e3', 'enemy', 4.4, D, 0.4, 180), mk('slag_e4', 'enemy', -3.2, D, -9.4, 180), mk('slag_e5', 'enemy', 1.2, D, -8.6, 180),
      mk('slag_e6', 'enemy', 0.4, D, -19.2, 180), mk('slag_e7', 'enemy', 4.6, D, -20.4, 180), mk('slag_e8', 'enemy', -2.4, D, -21.6, 180), mk('slag_heavy', 'enemy', 0, D, -21.2, 180),
      mk('slag_skit_1', 'climb', -7.2, D, 12.4, 90), mk('slag_skit_2', 'climb', 7.2, D, 1.4, -90), mk('slag_skit_3', 'climb', -7.2, D, -6.6, 90), mk('slag_skit_4', 'climb', 7.2, D, -16.6, -90),
      mk('slag_air_1', 'air', -14, D + 6, 4), mk('slag_air_2', 'air', 14, D + 7, -12),
      mk('pour_s1', 'pour', 3.9, D, 8.4, 0, { r: 1.5 }), mk('pour_s2', 'pour', -3.8, D, 12.4, 0, { r: 1.5 }), mk('pour_s3', 'pour', 4.6, D, -1.6, 0, { r: 1.5 }), mk('pour_s4', 'pour', -1.4, D, -6.6, 0, { r: 1.5 }), mk('pour_s5', 'pour', -1.6, D, -15.4, 0, { r: 1.5 }), mk('pour_s6', 'pour', 2.6, D, -20.2, 0, { r: 1.5 }),
      mk('ladle_rail_a', 'rail', 0, D + 6.2, 23), mk('ladle_rail_b', 'rail', 0, D + 6.2, -23),
      mk('barrel_s1', 'barrel', -6.0, D, 13.2), mk('barrel_s2', 'barrel', 6.0, D, -9.6), mk('barrel_s3', 'barrel', -6.0, D, -20.6),
      mk('ammo_s1', 'ammo', 5.9, D, 13.6, -90), mk('ammo_s2', 'ammo', -5.9, D, -12.4, 90), mk('health_s1', 'health', -6.1, D, 10.8, 90), mk('health_s2', 'health', 5.9, D, -16.2, -90),
    ],
  };
};

// ───────────────────────────── FOUNDRY: two drop hammers across the lane, a casting floor with catwalks. The first hammer has no way round.
const foundry = () => {
  const L = 56, W = 14, C = D + 3.4;
  const frame = (id, z0, z1, top) => [span(`${id}_block_l`, 'machinery', -7, -2.9, D, D + top, z0, z1, { surface: 'armor' }), span(`${id}_block_r`, 'machinery', 2.9, 7, D, D + top, z0, z1, { surface: 'armor' }), span(`${id}_head`, 'girder', -2.9, 2.9, D + 5.0, D + 6.4, z0, z1, { surface: 'armor' })];
  return {
    id: 'foundry', name: 'Foundry', size: [W, D, L],
    colliders: [
      deckBox('deck', -7, 7, -28, 28), hull(W, L), ...rails(-1, W, -28, 28), ...rails(1, W, -28, 28), span('rail_rear_l', 'rail', -6.9, -2.4, D, D + 1.05, 27.82, 27.94), span('rail_rear_r', 'rail', 2.4, 6.9, D, D + 1.05, 27.82, 27.94),
      crate('crate_f0', -4.8, 24.2), ingot('ingot_f0', 3.6, 22.4),
      ...frame('press_1', 15, 18, 5.0), press('press_1', -2.6, 2.6, 15.2, 17.8),
      slag('slag_f1', -6.6, -2.4, 6.6, 8.8), slag('slag_f2', -1.2, 1.2, -3.2, 3.2),
      ingot('ingot_f1', 0.2, 10.8, 3), on('mould_f1', 'machinery', 2.9, 6.2, 2.0, 1.4, 2.6), crate('crate_f1', -3.6, 3.4), ingot('ingot_f2', -3.9, -1.0), ingot('ingot_f3', 3.4, -1.8), crate('crate_f2', 2.6, -6.6), crate('crate_f3', 3.9, -6.9, 1.1),
      slope('stairs_r', 'stairs', 5.9, 1.7, 13.4, D, 7.2, C, { surface: 'grate' }),
      span('catwalk_r', 'catwalk', 4.7, 6.8, C - 0.2, C, -17.4, 7.2, { surface: 'grate' }), span('catwalk_x', 'catwalk', -4.7, 4.7, C - 0.2, C, -8.6, -6.6, { surface: 'grate' }), span('catwalk_l', 'catwalk', -6.8, -4.7, C - 0.2, C, -17.4, -6.6, { surface: 'grate' }),
      span('cat_rail_1', 'rail', 4.7, 4.8, C, C + 1.0, -6.6, 5), span('cat_rail_2', 'rail', 4.7, 4.8, C, C + 1.0, -15, -8.6), span('cat_rail_3', 'rail', -4.8, -4.7, C, C + 1.0, -15, -8.6),
      ...[[4.85, 5.4], [4.85, -1], [4.85, -9.6], [-4.85, -6.8], [-4.85, -9.6]].map(([x, z], i) => span(`post_${i}`, 'pillar', x - 0.1, x + 0.1, D, C - 0.2, z - 0.1, z + 0.1)),
      // Second hammer: its side blocks stop under the catwalks (3.2 m), so the catwalk is the way round.
      ...frame('press_2', -14, -11, 3.2), press('press_2', -2.6, 2.6, -13.8, -11.2),
      slope('stairs_l', 'stairs', -5.75, 1.7, -23.6, D, -17.4, C, { surface: 'grate' }), slope('stairs_r2', 'stairs', 5.75, 1.7, -23.6, D, -17.4, C, { surface: 'grate' }),
      ingot('ingot_f4', -0.6, -17.6, 3), cyl('kiln_f1', 'kiln', 0, -22.6, 1.6, 4.5), crate('crate_f4', -4.4, -24.6), ingot('ingot_f5', 3.0, -25.2),
      span('rail_front_l', 'rail', -6.9, -2.4, D, D + 1.05, -27.94, -27.82), span('rail_front_r', 'rail', 2.4, 6.9, D, D + 1.05, -27.94, -27.82),
    ],
    markers: [
      mk('cp_foundry', 'checkpoint', 0, D, 25.6), mk('cp_foundry_mid', 'checkpoint', 1.8, D, 12.6), mk('cp_foundry_big', 'checkpoint', 0, D, -18.9),
      mk('fnd_1', 'enemy', -3.2, D, 21.4, 180), mk('fnd_2', 'enemy', 2.4, D, 20.2, 180), mk('fnd_3', 'enemy', -2.6, D, 11.4, 180), mk('fnd_4', 'enemy', 3.2, D, 3.4, 180), mk('fnd_5', 'enemy', -4.4, D, 0.6, 180), mk('fnd_6', 'enemy', 0.4, D, -5.4, 180),
      mk('fnd_7', 'enemy', 5.8, C, 0, 180), mk('fnd_8', 'enemy', -5.7, C, -9, 180), mk('fnd_9', 'enemy', 5.8, C, -12, 180), mk('fnd_10', 'enemy', 0, C, -7.6, 180), mk('fnd_11', 'enemy', -2.4, D, -20.4, 180), mk('fnd_12', 'enemy', 3.4, D, -21.4, 180), mk('fnd_heavy', 'enemy', 0, D, -25.6, 180),
      mk('fnd_skit_1', 'climb', -7.2, D, 11.6, 90), mk('fnd_skit_2', 'climb', 7.2, D, -3.4, -90), mk('fnd_skit_3', 'climb', -7.2, D, -3.0, 90), mk('fnd_skit_4', 'climb', 7.2, D, -21.4, -90), mk('fnd_skit_5', 'climb', -7.2, D, -25.4, 90),
      mk('fnd_air_1', 'air', -14, D + 7, 6), mk('fnd_air_2', 'air', 14, D + 7, -8), mk('fnd_air_3', 'air', 0, D + 9, -20),
      mk('pour_f1', 'pour', 0.2, D, 7.4, 0, { r: 1.5 }), mk('pour_f2', 'pour', 3.0, D, 0.6, 0, { r: 1.5 }), mk('pour_f3', 'pour', -3.0, D, -4.6, 0, { r: 1.5 }), mk('pour_f4', 'pour', 2.6, D, -19.4, 0, { r: 1.5 }),
      mk('ladle_rail_a', 'rail', 0, D + 7.2, 13), mk('ladle_rail_b', 'rail', 0, D + 7.2, -9.5),
      mk('barrel_f1', 'barrel', 5.9, D, 20.8), mk('barrel_f2', 'barrel', -5.9, D, 12.2), mk('barrel_f3', 'barrel', -2.9, D, -6.0), mk('barrel_f4', 'barrel', 5.9, D, -25.6),
      mk('ammo_f1', 'ammo', -5.9, D, 20.4, 90), mk('ammo_f2', 'ammo', 5.9, D, -19.6, -90), mk('ammo_f3', 'ammo', -5.9, D, 0.4, 90), mk('health_f1', 'health', 5.9, D, 23.4, -90), mk('health_f2', 'health', -5.9, D, -2.4, 90), mk('health_f3', 'health', -5.9, D, -26.2, 90),
    ],
  };
};

// ───────────────────────────── CAST HOUSE: the Auditor's arena. 16 m wide, open edges with crane rails: the Auditor straddles the whole deck and runs its length.
const casthouse = () => {
  const L = 64, W = 16;
  return {
    id: 'casthouse', name: 'Cast House', size: [W, D, L],
    colliders: [
      deckBox('deck', -8, 8, -32, 32), hull(W, L), span('track_l', 'track', -8, -7.25, D, D + 0.45, -32, 32, { surface: 'armor' }), span('track_r', 'track', 7.25, 8, D, D + 0.45, -32, 32, { surface: 'armor' }),
      span('rail_rear_l', 'rail', -7.2, -2.4, D, D + 1.05, 31.82, 31.94), span('rail_rear_r', 'rail', 2.4, 7.2, D, D + 1.05, 31.82, 31.94), span('rail_front_l', 'rail', -7.2, -2.4, D, D + 1.05, -31.94, -31.82), span('rail_front_r', 'rail', 2.4, 7.2, D, D + 1.05, -31.94, -31.82),
      // Moulds: low armoured blocks, staggered so there is always one within a dash. Nothing taller than 1.2 m: the crane's beam passes 6 m up, its ladle lower.
      ...[[-3.6, 24], [3.4, 19], [-4.4, 12.5], [0.6, 8], [4.6, 2.5], [-3.2, -1.5], [2.2, -7.5], [-4.6, -12], [4.2, -16.5], [-1.4, -21], [3.6, -26.5]].map(([x, z], i) => on(`mould_${i + 1}`, 'bulwark', x, z, 2.8, 1.2, 0.7, { surface: 'armor' })),
      slag('slag_c1', -6.6, -4.4, 3.5, 9.5), slag('slag_c2', 4.4, 6.6, -12.5, -6.5),
      cyl('stand_1', 'machinery', -5.6, 28.2, 1.2, 1.3), cyl('stand_2', 'machinery', 5.6, -29.2, 1.2, 1.3),
    ],
    markers: [
      mk('cp_casthouse', 'checkpoint', 0, D, 29.4), mk('cp_auditor', 'checkpoint', 0, D, 16),
      mk('auditor_rail_a', 'rail', 0, D, 25), mk('auditor_rail_b', 'rail', 0, D, -25), mk('auditor_home', 'rail', 0, D, -22),
      mk('cast_1', 'enemy', -2.6, D, 21, 180), mk('cast_2', 'enemy', 4.6, D, 14, 180), mk('cast_3', 'enemy', -3.4, D, 6, 180), mk('cast_4', 'enemy', 1.6, D, 0, 180), mk('cast_5', 'enemy', -1.6, D, -9, 180), mk('cast_6', 'enemy', 4.6, D, -20, 180), mk('cast_7', 'enemy', -4.2, D, -24, 180), mk('cast_heavy', 'enemy', 0, D, -14, 180),
      mk('cast_skit_1', 'climb', 8.2, D, 15, -90), mk('cast_skit_2', 'climb', 8.2, D, -3, -90), mk('cast_skit_3', 'climb', 8.2, D, -22, -90), mk('cast_skit_4', 'climb', -8.2, D, 18, 90), mk('cast_skit_5', 'climb', -8.2, D, -4, 90), mk('cast_skit_6', 'climb', -8.2, D, -20, 90),
      mk('cast_air_1', 'air', -16, D + 7, 12), mk('cast_air_2', 'air', 16, D + 7, -12), mk('cast_air_3', 'air', 0, D + 10, -30),
      mk('pour_c1', 'pour', -2.4, D, 17, 0, { r: 1.8 }), mk('pour_c2', 'pour', 3.2, D, 10, 0, { r: 1.8 }), mk('pour_c3', 'pour', -1.0, D, 3, 0, { r: 1.8 }), mk('pour_c4', 'pour', 1.0, D, -4, 0, { r: 1.8 }), mk('pour_c5', 'pour', -3.2, D, -16, 0, { r: 1.8 }), mk('pour_c6', 'pour', 2.4, D, -22, 0, { r: 1.8 }),
      mk('ammo_c1', 'ammo', 6.6, D, 27.4, -90), mk('ammo_c2', 'ammo', -6.6, D, 0, 90), mk('ammo_c3', 'ammo', 6.6, D, -27, -90), mk('health_c1', 'health', -6.6, D, 22, 90), mk('health_c2', 'health', 6.6, D, -1.5, -90), mk('health_c3', 'health', -6.6, D, -27.4, 90),
    ],
  };
};

// ───────────────────────────── VESPER: the foundry train's prime mover. Scenery, plus a rear balcony with the brake console that ends the game.
const vesper = () => {
  const L = 56, W = 14;
  return {
    id: 'vesper', name: 'Vesper', size: [W, D, L],
    colliders: [
      deckBox('deck', -7, 7, -28, 28), hull(W, L), ...rails(-1, W, 19, 28), ...rails(1, W, 19, 28), span('rail_rear_l', 'rail', -6.9, -2.4, D, D + 1.05, 27.82, 27.94), span('rail_rear_r', 'rail', 2.4, 6.9, D, D + 1.05, 27.82, 27.94),
      span('house', 'house', -6.2, 6.2, D, D + 9.5, -18, 19, { surface: 'armor' }), span('side_l', 'wall', -7, -6.2, D, D + 3, 18.4, 19), span('side_r', 'wall', 6.2, 7, D, D + 3, 18.4, 19),
      span('bridge', 'house', -4.4, 4.4, D + 9.5, D + 15.5, -16, -6, { surface: 'armor' }), ...[[-3.6, 10], [3.6, 10], [0, 2]].map(([x, z], i) => cyl(`stack_${i + 1}`, 'stack', x, z, 1.3, 10, { y0: D + 9.5 })),
      span('nose', 'house', -6.6, 6.6, D, D + 5, -28, -18, { surface: 'armor' }),
      on('brake_console', 'console', 0, 19.9, 2.2, 1.25, 0.9, { surface: 'armor' }), crate('crate_v1', -5.2, 21.2), ingot('ingot_v1', 4.4, 23.6),
    ],
    markers: [mk('cp_vesper', 'checkpoint', 0, D, 25.6), mk('brake', 'objective', 0, D, 21.0, 0), ...[[-3.6, 10], [3.6, 10], [0, 2]].map(([x, z], i) => mk(`smoke_${i + 1}`, 'smoke', x, D + 19.6, z)), mk('bridge_eye', 'camera', 0, D + 14, -17), mk('health_v1', 'health', 5.9, D, 21.4, -90)],
  };
};

// ═════════════════════════════ "TRAIN" 3: the TERMINUS, the company's marshalling yard at the edge of town (chapter 3). It stands still.
// Four sections of ground, joined end to end without a gap, walled in. The floor is ballast 0.6 m above the hardpan (YD), so nobody ever touches "the salt".
// New collider kinds: 'yardwall' (precast wall, 4.5 m), 'sleepers' (stack of sleepers, cover height), 'railstack' (low stack of rails, 0.7 m: jump it),
// 'cabledrum', 'parked' (a wagon that never moves; `wagon`: 'van' | 'flat'), 'buffer' (buffer stop at the end of a spur), 'dock' (loading platform, 1.2 m),
// 'roof', 'live' (non-solid strip of live rail: hurts while energised), 'lever' (points lever with its amber plate), 'wagon' (dynamic, pooled: a rolling wagon,
// driven by convoyArt.wagons), 'relay' (relay cabinet behind a buffer: Dispatch's weak points), 'mast' (catenary mast), 'towerleg'.
// New marker types: 'lever' (`points`: the id it throws), 'portal' (a track passes through the wall here).
// Each section also has `tracks` and `points`, in the same local frame (x, z on the floor):
//   tracks: {id, pts: [[x, z], ...], enter?: true (wagons start at pts[0], outside the wall), end: 'points' | 'exit' | 'buffer'}
//   points: {id, at: [x, z], from: track, routes: [main, spur], lever: marker, set: 0}   set 0 = main (the wagon leaves the yard), 1 = spur (it runs into the buffer)
// A wagon needs a corridor 3.5 m wide (TRACK_HALF either side of the line). Nothing solid stands in one except what is meant to be hit.
export const YD = 0.6;   // yard floor height
export const TRACK_HALF = 1.75;
const WALL = 4.5;
const yon = (name, kind, x, z, w, h, d, o = {}) => on(name, kind, x, z, w, h, d, { y0: YD, ...o });
const sleepers = (name, x, z, o = {}) => { const { turn, ...rest } = o; return yon(name, 'sleepers', x, z, turn ? 1.2 : 2.6, 1.15, turn ? 2.6 : 1.2, { surface: 'concrete', ...rest }); };
const railstack = (name, x, z, o = {}) => yon(name, 'railstack', x, z, 6, 0.7, 1.3, o);
const drum = (name, x, z, o = {}) => cyl(name, 'cabledrum', x, z, 0.9, 1.3, { y0: YD, surface: 'concrete', ...o });
const parked = (name, wagon, x, z, o = {}) => yon(name, 'parked', x, z, 3.0, wagon === 'flat' ? 1.25 : 3.3, 6.4, { wagon, ...o });
const ycrate = (name, x, z, s = 1.3, o = {}) => yon(name, 'crate', x, z, s, s, s, o);
const lever = (name, x, z) => yon(name, 'lever', x, z, 0.5, 1.3, 0.5, { surface: 'armor' });
const buffer = (name, x, z, alongX = false) => yon(name, 'buffer', x, z, alongX ? 1.2 : 2.6, 1.4, alongX ? 2.6 : 1.2, { surface: 'armor' });
const live = (name, x0, x1, z0, z1, y = YD) => span(name, 'live', x0, x1, y, y + 0.25, z0, z1, { solid: false });
const wagonPool = (n) => Array.from({ length: n }, (_, i) => span(`wagon_${i + 1}`, 'wagon', -1.5, 1.5, YD + 0.2, YD + 3.3, -3.2, 3.2, dyn({ enabled: false })));
/** Floor, side walls and the front wall with its gate. A rear wall only where nothing joins on. */
const ground = (W, L, { gate = null, rear = false } = {}) => {
  const x = W / 2, z = L / 2, y1 = YD + WALL, c = { surface: 'concrete' }, out = [
    span('floor', 'deck', -x, x, 0, YD, -z, z, { surface: 'gravel' }), span('wall_l', 'yardwall', -x, -x + 0.4, YD, y1, -z, z, c), span('wall_r', 'yardwall', x - 0.4, x, YD, y1, -z, z, c),
  ];
  if (rear) out.push(span('wall_rear', 'yardwall', -x + 0.4, x - 0.4, YD, y1, z - 0.4, z, c));
  if (!gate) out.push(span('wall_front', 'yardwall', -x + 0.4, x - 0.4, YD, y1, -z, -z + 0.4, c));
  else { const [name, g0, g1, h] = gate; out.push(span('wall_front_l', 'yardwall', -x + 0.4, g0, YD, y1, -z, -z + 0.4, c), span('wall_front_r', 'yardwall', g1, x - 0.4, YD, y1, -z, -z + 0.4, c), span('wall_front_top', 'yardwall', g0, g1, YD + h, y1, -z, -z + 0.4, c), span(name, 'door', g0, g1, YD, YD + h, -z + 0.05, -z + 0.35, dyn({ surface: 'armor' }))); }
  return out;
};
const ymk = (name, type, x, z, ry = 0, extra = {}) => mk(name, type, x, YD, z, ry, extra);
const pickups = (id, ammo, health) => [...ammo.map(([x, z, y = YD], i) => mk(`ammo_${id}${i + 1}`, 'ammo', x, y, z, x < 0 ? 90 : -90)), ...health.map(([x, z, y = YD], i) => mk(`health_${id}${i + 1}`, 'health', x, y, z, x < 0 ? 90 : -90))];
const foes = (id, list) => list.map(([x, z, y = YD], i) => mk(`${id}_${i + 1}`, 'enemy', x, y, z, 180));
const overWall = (id, list) => list.map(([x, z], i) => mk(`${id}_wall_${i + 1}`, 'climb', x, YD, z, x < 0 ? 90 : -90));

// ───────────────────────────── THROAT: where the skiff sets you down. One road across, one set of points: the lesson.
const throat = () => {
  const L = 48, W = 30;
  return {
    id: 'throat', name: 'Yard Throat', size: [W, YD, L],
    tracks: [
      { id: 'a', pts: [[-17, 3], [-5, 3]], enter: true, end: 'points' }, { id: 'a_main', pts: [[-5, 3], [17, 3]], end: 'exit' },
      { id: 'a_spur', pts: [[-5, 3], [0, 1.6], [5, -2.5], [8.5, -8], [9.5, -13], [9.5, -16]], end: 'buffer' },
    ],
    points: [{ id: 'pa', at: [-5, 3], from: 'a', routes: ['a_main', 'a_spur'], lever: 'lever_a', set: 0 }],
    colliders: [
      ...ground(W, L, { gate: ['gate', -2.2, 2.2, 3.2], rear: true }), ...wagonPool(2),
      yon('hut_t', 'cabin', -10.6, 19, 4, 2.9, 3.4, { surface: 'armor' }), sleepers('sl_t1', 4, 16), railstack('rs_t1', -2, 11.2), sleepers('sl_t2', 7.6, 9.4), drum('cd_t1', -9.6, 9), parked('parked_t1', 'flat', 11.6, 17),
      lever('lever_a', -6.4, 6.6), buffer('buffer_a', 9.5, -17.3),
      sleepers('sl_t3', -3, -4.2), sleepers('sl_t4', 2.6, -9.6), sleepers('sl_t5', -9, -9, { turn: true }), railstack('rs_t2', -4.2, -13.6), parked('parked_t2', 'van', -11.6, -15.4), drum('cd_t2', 3.6, -16.2), sleepers('sl_t6', -1, -19.6),
      ycrate('crate_t1', 12.8, -6), ycrate('crate_t2', 13.2, -20.4),
    ],
    markers: [
      ymk('yard_start', 'spawn', 0, 21), ymk('cp_throat', 'checkpoint', 0, 21), ymk('cp_throat_mid', 'checkpoint', -6.4, -1.6), ymk('lever_a', 'lever', -6.4, 6.6, 0, { points: 'pa' }), ymk('gate_throat', 'objective', 0, -22.4),
      ymk('portal_a_in', 'portal', -15, 3, 90), ymk('portal_a_out', 'portal', 15, 3, -90),
      ...foes('thr', [[3, 12.6], [-5.4, 9.2], [9.4, 6.4], [6, -4], [8.8, -10], [-5.6, -7.4], [-2, -16.4], [5.6, -19.6]]), ymk('thr_heavy', 'enemy', 9.5, -14.4, 180),
      ...overWall('thr', [[-14.2, -4], [14.2, 10.6], [14.2, -12]]), mk('thr_air_1', 'air', -20, YD + 8, 6), mk('thr_air_2', 'air', 20, YD + 9, -10),
      ymk('barrel_th1', 'barrel', -7.4, 13.4), ymk('barrel_th2', 'barrel', 11.4, -2.2), ymk('barrel_th3', 'barrel', 1.2, -13.2),
      ...pickups('th', [[-14.2, 14], [14.2, -21.6]], [[14.2, 21], [-14.2, -21]]),
    ],
  };
};

// ───────────────────────────── SORTING: the sidings. Three roads across, three sets of points, a footbridge to see it all from.
const sorting = () => {
  const L = 72, W = 30, C = YD + 3.9;
  return {
    id: 'sorting', name: 'Sorting Sidings', size: [W, YD, L],
    tracks: [
      { id: 'b', pts: [[-17, 27], [-6, 27]], enter: true, end: 'points' }, { id: 'b_main', pts: [[-6, 27], [17, 27]], end: 'exit' }, { id: 'b_spur', pts: [[-6, 27], [-1, 25.6], [4, 21.5], [6.5, 16], [7, 11], [7, 8.6]], end: 'buffer' },
      { id: 'c', pts: [[17, 4], [6, 4]], enter: true, end: 'points' }, { id: 'c_main', pts: [[6, 4], [-17, 4]], end: 'exit' }, { id: 'c_spur', pts: [[6, 4], [1, 2.6], [-4, -1.5], [-6.5, -7], [-7, -11], [-7, -13.5]], end: 'buffer' },
      { id: 'd', pts: [[-17, -18], [-4, -18]], enter: true, end: 'points' }, { id: 'd_main', pts: [[-4, -18], [17, -18]], end: 'exit' }, { id: 'd_spur', pts: [[-4, -18], [1, -19.4], [6, -23.5], [8.5, -28], [9, -31]], end: 'buffer' },
    ],
    points: [
      { id: 'pb', at: [-6, 27], from: 'b', routes: ['b_main', 'b_spur'], lever: 'lever_b', set: 0 }, { id: 'pc', at: [6, 4], from: 'c', routes: ['c_main', 'c_spur'], lever: 'lever_c', set: 0 }, { id: 'pd', at: [-4, -18], from: 'd', routes: ['d_main', 'd_spur'], lever: 'lever_d', set: 0 },
    ],
    colliders: [
      ...ground(W, L, { gate: ['gate', -2.2, 2.2, 3.2] }), ...wagonPool(4),
      lever('lever_b', -7.4, 31), lever('lever_c', 10.6, 7.6), lever('lever_d', -2.6, -14.4), buffer('buffer_b', 7, 7.3), buffer('buffer_c', -7, -14.8), buffer('buffer_d', 9, -32.3),
      // Footbridge: the high ground, and the place to throw the points from with a rifle.
      span('catwalk_x', 'catwalk', -14.3, 14.3, C - 0.2, C, 13, 15, { surface: 'grate' }), slope('stairs_l', 'stairs', -13.4, 1.7, 22.4, YD, 15, C, { surface: 'grate' }), slope('stairs_r', 'stairs', 13.4, 1.7, 22.4, YD, 15, C, { surface: 'grate' }),
      span('cat_rail_1', 'rail', -12.4, -1.4, C, C + 1.0, 14.9, 15), span('cat_rail_2', 'rail', 1.4, 12.4, C, C + 1.0, 14.9, 15), span('cat_rail_3', 'rail', -14.2, -5, C, C + 1.0, 13, 13.1), span('cat_rail_4', 'rail', 5, 14.2, C, C + 1.0, 13, 13.1),
      ...[-11.5, -3, 2.4, 11.5].map((x, i) => span(`post_${i}`, 'pillar', x - 0.12, x + 0.12, YD, C - 0.2, 13.88, 14.12)),
      sleepers('sl_s1', -4, 32.4), sleepers('sl_s2', 5, 33), drum('cd_s1', 11, 31.6),
      parked('parked_s1', 'van', -10, 18.5), sleepers('sl_s3', 0.6, 18.6), railstack('rs_s1', -4, 21.6),
      sleepers('sl_s4', -8, 10), sleepers('sl_s5', 0, 9.5), ycrate('crate_s3a', 12.6, 11), parked('parked_s2', 'flat', -12.6, 9.6),
      sleepers('sl_s6', 4, -2), sleepers('sl_s7', 9.6, -6.6, { turn: true }), sleepers('sl_s8', -12, -4), sleepers('sl_s9', 0.6, -13.4), railstack('rs_s2', 6.4, -12.8), parked('parked_s3', 'van', 12.6, -9.6), drum('cd_s2', -1.6, -6),
      sleepers('sl_s10', -8, -23), sleepers('sl_s11', -2, -27.6), sleepers('sl_s12', 3, -31.4), parked('parked_s4', 'van', -12.6, -28), drum('cd_s3', 12.4, -28.8), ycrate('crate_s3b', 12.6, -33), ycrate('crate_s3c', -4.6, -33.6, 1.1),
    ],
    markers: [
      ymk('cp_sorting', 'checkpoint', 0, 34), ymk('cp_sorting_mid', 'checkpoint', 3.2, 10.6), ymk('cp_sorting_big', 'checkpoint', 0.6, -10.8), ymk('gate_sorting', 'objective', 0, -34.4),
      ymk('lever_b', 'lever', -7.4, 31, 0, { points: 'pb' }), ymk('lever_c', 'lever', 10.6, 7.6, 0, { points: 'pc' }), ymk('lever_d', 'lever', -2.6, -14.4, 0, { points: 'pd' }),
      ymk('portal_b_in', 'portal', -15, 27, 90), ymk('portal_b_out', 'portal', 15, 27, -90), ymk('portal_c_in', 'portal', 15, 4, -90), ymk('portal_c_out', 'portal', -15, 4, 90), ymk('portal_d_in', 'portal', -15, -18, 90), ymk('portal_d_out', 'portal', 15, -18, -90),
      ...foes('sort', [[-3, 30.4], [6.4, 30.6], [5.3, 19], [7, 12.4], [-6, 19.6], [-6, 14, C], [6, 14, C], [-4, 7.6], [9, -2.4], [-5.6, -5], [-7, -11.4], [5, -9], [-11, -13], [5, -22.7], [8.8, -29.6], [-5.4, -30.4], [0.6, -33.6]]),
      ymk('sort_heavy', 'enemy', 8.3, -27.4, 180), ymk('sort_heavy_2', 'enemy', -6.8, -9, 180),
      ...overWall('sort', [[-14.2, 31.6], [14.2, -1], [-14.2, -9.6], [14.2, -30]]), mk('sort_air_1', 'air', -20, YD + 9, 16), mk('sort_air_2', 'air', 20, YD + 9, -6), mk('sort_air_3', 'air', 0, YD + 11, -30),
      ymk('barrel_so1', 'barrel', 9.4, 22.6), ymk('barrel_so2', 'barrel', -3.4, 12), ymk('barrel_so3', 'barrel', 2.4, -6.4), ymk('barrel_so4', 'barrel', -9.6, -20.6), ymk('barrel_so5', 'barrel', 5.4, -28.6),
      ...pickups('so', [[14.2, 33], [-14.2, -1.4], [14.2, -25]], [[-14.2, 34], [14.2, 9.4], [-14.2, -33]]),
    ],
  };
};

// ───────────────────────────── DEPOT: the transfer shed. Roofed and tight: loading docks either side, one road down the left, live rail across the floor.
const depot = () => {
  const L = 52, W = 30, K = YD + 1.2;
  return {
    id: 'depot', name: 'Transfer Shed', size: [W, YD, L],
    tracks: [
      { id: 'e', pts: [[-17, 21], [-11, 21], [-7.6, 19.6], [-6, 16], [-6, -4]], enter: true, end: 'points' },
      { id: 'e_main', pts: [[-6, -4], [-6, -16], [-7.6, -20.4], [-11, -22.5], [-17, -22.5]], end: 'exit' }, { id: 'e_spur', pts: [[-6, -4], [-4.8, -8], [-1.5, -12], [3, -15.5], [5.4, -18], [6, -20.5], [6, -21.5]], end: 'buffer' },
    ],
    points: [{ id: 'pe', at: [-6, -4], from: 'e', routes: ['e_main', 'e_spur'], lever: 'lever_e', set: 0 }],
    colliders: [
      ...ground(W, L, { gate: ['shed_door', -2.2, 2.2, 3.6] }), ...wagonPool(2), span('roof', 'roof', -15, 15, YD + 8.6, YD + 9, -26, 26, { surface: 'metal' }),
      span('dock_l', 'dock', -14.6, -9, YD, K, -14, 13, { surface: 'concrete' }), slope('ramp_l', 'ramp', -11.9, 5.4, 18, YD, 13, K, { surface: 'concrete' }), slope('ramp_l2', 'ramp', -11.9, 5.4, -14, K, -18.6, YD, { surface: 'concrete' }),
      span('dock_r', 'dock', 9, 14.6, YD, K, -12, 12, { surface: 'concrete' }), slope('ramp_r', 'ramp', 11.8, 5.6, 17, YD, 12, K, { surface: 'concrete' }), slope('ramp_r2', 'ramp', 11.8, 5.6, -12, K, -17, YD, { surface: 'concrete' }),
      parked('parked_d1', 'van', 6, 13), parked('parked_d2', 'flat', 6, 4.6), lever('lever_e', -2.6, -1.4), buffer('buffer_e', 6, -22.8),
      live('live_1', -4.2, 9, 9.6, 11.8), live('live_2', -4.2, 9, -2.9, -0.7), live('live_3', -14.6, -9, 3, 5.2, K), live('live_4', 9, 14.6, -6.2, -4, K),
      sleepers('sl_d1', 0, 17.6), sleepers('sl_d2', -1, 5.6), sleepers('sl_d3', 1.6, -8.4), drum('cd_d1', 2.6, 14.2), sleepers('sl_d4', 11, -18, { turn: true }), sleepers('sl_d5', -1.4, -20.4), ycrate('crate_d5', 12.8, -22.4),
      ycrate('crate_d1', -12.6, 9, 1.3, { y0: K }), ycrate('crate_d2', -11, -2, 1.3, { y0: K }), ycrate('crate_d3', 12, 7, 1.3, { y0: K }), ycrate('crate_d4', 11.6, -9, 1.3, { y0: K }),
    ],
    markers: [
      ymk('cp_depot', 'checkpoint', 0, 23.6), ymk('cp_depot_mid', 'checkpoint', 1, 2.4), ymk('gate_depot', 'objective', 0, -24.4), ymk('lever_e', 'lever', -2.6, -1.4, 0, { points: 'pe' }),
      ymk('portal_e_in', 'portal', -15, 21, 90), ymk('portal_e_out', 'portal', -15, -22.5, 90),
      ...foes('dep', [[-2, 14], [2.6, 7.4], [-12, 10.6, K], [12, 9.6, K], [-12, -8, K], [12, -2, K], [-1, -6.6], [-3, -10.4], [2, -14.8], [8.2, -16.4], [-2, -23.4], [2.6, 20.6]]), ymk('dep_heavy', 'enemy', 6, -19.4, 180),
      mk('dep_air_1', 'air', 0, YD + 6, 12), mk('dep_air_2', 'air', 3, YD + 6.4, -12),
      ymk('barrel_d1', 'barrel', 3.4, 19.4), ymk('barrel_d2', 'barrel', -2.6, 1.2), ymk('barrel_d3', 'barrel', 8, -16.6),
      ...pickups('d', [[14.2, 0, K], [14.2, -21]], [[-14.2, -10, K], [14.2, 21], [-14.2, 24.6]]),
    ],
  };
};

// ───────────────────────────── TOWER: Dispatch's arena. 40 m wide. Three roads across, each with a spur that ends at a relay cabinet;
// catenary masts down both walls carry the wire and the runway of the yard crane; the signal tower stands at the front with the master points at its foot.
const tower = () => {
  const L = 76, W = 40;
  const relay = (name, x, z) => yon(name, 'relay', x, z, 1.8, 2.6, 3, { surface: 'armor' });
  return {
    id: 'tower', name: 'Dispatch', size: [W, YD, L],
    tracks: [
      { id: 'g', pts: [[-22, 22], [-8, 22]], enter: true, end: 'points' }, { id: 'g_main', pts: [[-8, 22], [22, 22]], end: 'exit' }, { id: 'g_spur', pts: [[-8, 22], [-3, 20.6], [4, 16], [9, 12], [13, 10.5], [15.4, 10.5]], end: 'buffer', relay: 'relay_1' },
      { id: 'h', pts: [[22, 2], [8, 2]], enter: true, end: 'points' }, { id: 'h_main', pts: [[8, 2], [-22, 2]], end: 'exit' }, { id: 'h_spur', pts: [[8, 2], [3, 0.6], [-4, -4], [-9, -8], [-13, -9.5], [-15.4, -9.5]], end: 'buffer', relay: 'relay_2' },
      { id: 'j', pts: [[-22, -14], [-9, -14]], enter: true, end: 'points' }, { id: 'j_main', pts: [[-9, -14], [22, -14]], end: 'exit' }, { id: 'j_spur', pts: [[-9, -14], [-4, -15.4], [3, -19.5], [9, -22.5], [13, -23.5], [15.4, -23.5]], end: 'buffer', relay: 'relay_3' },
    ],
    points: [
      { id: 'pg', at: [-8, 22], from: 'g', routes: ['g_main', 'g_spur'], lever: 'lever_g', set: 0 }, { id: 'ph', at: [8, 2], from: 'h', routes: ['h_main', 'h_spur'], lever: 'lever_h', set: 0 }, { id: 'pj', at: [-9, -14], from: 'j', routes: ['j_main', 'j_spur'], lever: 'lever_j', set: 0 },
    ],
    colliders: [
      ...ground(W, L), ...wagonPool(6),
      lever('lever_g', -9.6, 25.8), lever('lever_h', 9.6, 5.8), lever('lever_j', -6, -10.4),
      buffer('buffer_g', 16.7, 10.5, true), relay('relay_1', 18.3, 10.5), buffer('buffer_h', -16.7, -9.5, true), relay('relay_2', -18.3, -9.5), buffer('buffer_j', 16.7, -23.5, true), relay('relay_3', 18.3, -23.5),
      ...[32, 16, -5, -19, -31].flatMap((z, i) => [yon(`mast_l${i + 1}`, 'mast', -18.6, z, 0.7, 10, 0.7), yon(`mast_r${i + 1}`, 'mast', 18.6, z, 0.7, 10, 0.7)]),
      ...[[-3.4, -27.2], [3.4, -27.2], [-3.4, -33.6], [3.4, -33.6]].map(([x, z], i) => yon(`tower_leg_${i + 1}`, 'towerleg', x, z, 1.3, 14, 1.3, { surface: 'armor' })), yon('master_console', 'console', 0, -24.6, 2.2, 1.25, 0.9, { surface: 'armor' }),
      // Nothing taller than 1.2 m: the wire comes down to head height.
      sleepers('sl_w1', -12, 31), sleepers('sl_w2', 0, 30), sleepers('sl_w3', 12, 30.6), sleepers('sl_w4', -13.6, 14), sleepers('sl_w5', -3, 11), sleepers('sl_w6', 13, 17.6, { turn: true }), sleepers('sl_w7', 2.4, 7.6),
      sleepers('sl_w8', -11, -2), sleepers('sl_w9', 12, -5), sleepers('sl_w10', 1, -8.6), sleepers('sl_w11', 10, -17.8), sleepers('sl_w12', -13, -19.6), sleepers('sl_w13', -6, -22.4), sleepers('sl_w14', 8.6, -29), sleepers('sl_w15', -10, -29.4),
    ],
    markers: [
      ymk('cp_tower', 'checkpoint', 0, 35.6), ymk('cp_dispatch', 'checkpoint', 3.6, 27), ymk('master', 'objective', 0, -23.4),
      ymk('lever_g', 'lever', -9.6, 25.8, 0, { points: 'pg' }), ymk('lever_h', 'lever', 9.6, 5.8, 0, { points: 'ph' }), ymk('lever_j', 'lever', -6, -10.4, 0, { points: 'pj' }),
      ymk('portal_g_in', 'portal', -20, 22, 90), ymk('portal_g_out', 'portal', 20, 22, -90), ymk('portal_h_in', 'portal', 20, 2, -90), ymk('portal_h_out', 'portal', -20, 2, 90), ymk('portal_j_in', 'portal', -20, -14, 90), ymk('portal_j_out', 'portal', 20, -14, -90),
      ymk('dispatch_home', 'rail', 0, -30.4), mk('dispatch_eye', 'camera', 0, YD + 15, -30.4), mk('crane_rail_a', 'rail', 0, YD + 10.5, 33), mk('crane_rail_b', 'rail', 0, YD + 10.5, -21),
      // The main line runs outside the right wall, towards +Z (out to the stalled trains). The Matins stands on it; the master points send it into the sand drag.
      mk('matins_home', 'rail', 34, 0, -14), mk('matins_points', 'rail', 34, 0, 150), mk('sand_drag', 'rail', 52, 0, 260),
      ...foes('twr', [[-8, 30], [7, 27.4], [-13, 18], [6, 15], [12, 8], [-6, 5.6], [0, -4], [-10, -6.4], [8, -9], [5, -20.6], [-12, -24], [12, -28.6]]), ymk('twr_heavy', 'enemy', 0, -12, 180),
      ...overWall('twr', [[-19.2, 28], [19.2, 27], [-19.2, 9], [19.2, -2], [-19.2, -24], [19.2, -30]]), mk('twr_air_1', 'air', -24, YD + 9, 14), mk('twr_air_2', 'air', 24, YD + 9, -8), mk('twr_air_3', 'air', 0, YD + 12, 30),
      ...pickups('w', [[19.2, 34], [-19.2, -3], [19.2, -34]], [[-19.2, 35], [19.2, 5.6], [-19.2, -34]]),
    ],
  };
};

// ═════════════════════════════ "TRAIN" 4: BASIN NINE, the company's town (chapter 4). It stands still, like the yard: four sections of ground, joined without a gap.
// Three heights: the street (TD), the low roofs (R1, one storey) and the high roofs (R2, two storeys). Heights in comments and in `lines` are above TD.
// What the player can do decides the numbers: a jump lifts the feet 1.3 m and a ledge up to 1.85 m above them can be climbed, so 3.1 m is the most anyone gets up
// in one go (3.5 m off a parapet). A low roof (3.6) needs a step under it: an awning (2.3), a crate (1.3) or stairs. A high roof (6.8) needs a ladder or a bucket from there.
// A slide jump off a low roof with a dash in the air carries about 12 m, so the barricade stands 13 m from the nearest roof.
// New collider kinds: 'front' (housefronts that close a section or a street, 11 m: nobody gets over them), 'house' (block with a walkable roof; `storeys`. Hollow ones are made of
// several: `part: 'wall' | 'slab'`, all with `of: <house>`), 'parapet' (0.45 m, gaps where one is meant to pass), 'awning' (thin, walkable, 2.3 m up), 'stall' (counter; its canopy is an awning
// with `of`), 'barricade', 'panel' (dynamic: a bailiff can go through; `of`: the house), 'ladder' (steep steps, 42 degrees, walked like stairs; 1.6 m wide, or the robots' grid finds no way up), 'pylon' (`line`, `i`: the support of that index), 'pan' (non-solid),
// 'pipebridge', 'boiler', 'arcade' (roof of a colonnade), 'bandstand', 'heap' (dynamic, pooled, disabled), 'cord'.
// New marker types: 'cable' (`line`, `i`, `mount`: 'out' beyond the wall, 'wall' a bracket, 'pylon'), 'step' (`line`, `ride`: 'on' | 'off'), 'breach' (`panel`), 'path' (`links`).
// `lines`: {id, pts: [[x, y, z], ...] (the cable at its supports), speed, spacing, enter, end: 'exit' | 'tippler'}. The top of a bucket's load hangs BUCKET.drop below the cable.
export const TD = 0.4;    // street height
/** A ropeway bucket. drop: from the cable down to the top of the load (which is what one stands on), w: width and depth, h: height of the tub. half: free width either side of a line. */
export const BUCKET = { drop: 2.1, w: 1.7, h: 1.0, half: 1.3, pool: 12 };
const R1 = TD + 3.6, R2 = TD + 6.8, FRONT = 11, PL = { surface: 'plaster' };
const ton = (name, kind, x, z, w, h, d, o = {}) => on(name, kind, x, z, w, h, d, { y0: TD, ...o });
const tcrate = (name, x, z, s = 1.3, o = {}) => ton(name, 'crate', x, z, s, s, s, { surface: 'wood', ...o });
const planter = (name, x, z, o = {}) => { const { turn, ...rest } = o; return ton(name, 'cover', x, z, turn ? 1.2 : 2.6, 1.15, turn ? 2.6 : 1.2, { surface: 'concrete', ...rest }); };
const awning = (name, x0, x1, z0, z1, o = {}) => span(name, 'awning', x0, x1, TD + 2.18, TD + 2.3, z0, z1, { surface: 'wood', ...o });
const stall = (name, x, z, turn = false) => [ton(name, 'stall', x, z, turn ? 1.1 : 2.6, 1.15, turn ? 2.6 : 1.1, { surface: 'wood' }), awning(`${name}_top`, x - (turn ? 1.1 : 1.5), x + (turn ? 1.1 : 1.5), z - (turn ? 1.5 : 1.1), z + (turn ? 1.5 : 1.1), { of: name })];
/** Parapet round a roof. Each side: a list of openings [from, to] along it, or null for no parapet (a wall stands there). l, r run along z; b (rear, +Z), f (front) along x. */
const parapet = (id, x0, x1, z0, z1, y, { l = [], r = [], b = [], f = [] } = {}) => {
  const T = 0.25, out = []; for (const [k, open, a0, a1] of [['l', l, z0, z1], ['r', r, z0, z1], ['b', b, x0 + T, x1 - T], ['f', f, x0 + T, x1 - T]]) {
    if (!open) continue; let a = a0, i = 0; for (const [p, q] of [...open.map((g) => [Math.min(...g), Math.max(...g)]).sort((m, n) => m[0] - n[0]), [a1, a1]]) {
      if (p - a > 0.2) { const n = `${id}_par_${k}${i++}`, o = { ...PL, of: id }; out.push(k === 'l' ? span(n, 'parapet', x0, x0 + T, y, y + 0.45, a, p, o) : k === 'r' ? span(n, 'parapet', x1 - T, x1, y, y + 0.45, a, p, o) : k === 'b' ? span(n, 'parapet', a, p, y, y + 0.45, z1 - T, z1, o) : span(n, 'parapet', a, p, y, y + 0.45, z0, z0 + T, o)); } a = q; }
  } return out;
};
/** A solid block with a flat roof. */
const house = (id, x0, x1, z0, z1, storeys = 1, open = {}) => { const y = storeys === 2 ? R2 : R1; return [span(id, 'house', x0, x1, TD, y, z0, z1, { ...PL, storeys }), ...parapet(id, x0, x1, z0, z1, y, open)]; };
/** A house of one storey that can be walked through: four walls and a roof. ways: [side 'l' | 'r' | 'b' | 'f', from, to, panel name?]: a doorway (2.4 high), or an opening closed by a panel (2.7 high). */
const hollow = (id, x0, x1, z0, z1, ways, open = {}) => {
  const T = 0.3, top = R1 - 0.4, out = [span(`${id}_roof`, 'house', x0, x1, top, R1, z0, z1, { ...PL, storeys: 1, part: 'slab', of: id })]; let n = 0;
  for (const side of ['l', 'r', 'b', 'f']) {
    const lr = side === 'l' || side === 'r', put = (name, kind, a, b, y0, y1, thin, o) => { const c = side === 'l' ? x0 + T / 2 : side === 'r' ? x1 - T / 2 : side === 'b' ? z1 - T / 2 : z0 + T / 2, h = (thin ? 0.12 : T) / 2; out.push(lr ? span(name, kind, c - h, c + h, y0, y1, a, b, o) : span(name, kind, a, b, y0, y1, c - h, c + h, o)); };
    const wall = (a, b, y0, y1) => b - a > 0.02 && put(`${id}_wall_${n++}`, 'house', a, b, y0, y1, false, { ...PL, storeys: 1, part: 'wall', of: id }); let a = lr ? z0 : x0 + T; const end = lr ? z1 : x1 - T;
    for (const [, p, q, panel] of ways.filter((w) => w[0] === side).sort((m, k) => m[1] - k[1])) { const h = panel ? 2.7 : 2.4; wall(a, p, TD, top); wall(p, q, TD + h, top); if (panel) put(panel, 'panel', p, q, TD, TD + h, true, dyn({ surface: 'wood', of: id })); a = q; } wall(a, end, TD, top);
  } return [...out, ...parapet(id, x0, x1, z0, z1, R1, open)];
};
const heaps = () => [1, 2, 3].map((i) => cyl(`heap_${i}`, 'heap', 0, 0, 1.3, 1.1, dyn({ y0: TD, surface: 'salt', enabled: false })));
/** Street, side fronts and the front wall with its gate. A rear wall only where nothing joins on. */
const street = (W, L, { gate = null, rear = false } = {}) => {
  const x = W / 2, z = L / 2, y1 = TD + FRONT, out = [span('floor', 'deck', -x, x, 0, TD, -z, z, { surface: 'paving' }), span('wall_l', 'front', -x, -x + 0.4, TD, y1, -z, z, PL), span('wall_r', 'front', x - 0.4, x, TD, y1, -z, z, PL)];
  if (rear) out.push(span('wall_rear', 'front', -x + 0.4, x - 0.4, TD, y1, z - 0.4, z, PL)); if (!gate) out.push(span('wall_front', 'front', -x + 0.4, x - 0.4, TD, y1, -z, -z + 0.4, PL));
  else { const [name, h] = gate, g = 2.2; out.push(span('wall_front_l', 'front', -x + 0.4, -g, TD, y1, -z, -z + 0.4, PL), span('wall_front_r', 'front', g, x - 0.4, TD, y1, -z, -z + 0.4, PL), span('wall_front_top', 'front', -g, g, TD + h, y1, -z, -z + 0.4, PL), span(name, 'door', -g, g, TD, TD + h, -z + 0.05, -z + 0.35, dyn({ surface: 'armor' }))); }
  return out;
};
/**
 * A line of the ropeway. at: [x, z, h, mount]: h is the height of the load's top above the street (3.6: level with a low roof, 6.8: with a high one),
 * mount 'out' (beyond the wall), 'wall' (a bracket on the house beside it, or a short mast on the edge of its roof: no collider) or [dx, dz] (a pylon standing that far from the cable).
 */
const line = (id, at, o = {}) => ({ id, pts: at.map(([x, z, h]) => [r3(x), r3(TD + h + BUCKET.drop), r3(z)]), mounts: at.map((p) => p[3]), speed: 3, spacing: 12, enter: true, end: 'exit', ...o });
const pylons = (lines) => lines.flatMap((l) => l.pts.flatMap(([x, y, z], i) => (Array.isArray(l.mounts[i]) ? [span(`pylon_${l.id}${i}`, 'pylon', x + l.mounts[i][0] - 0.25, x + l.mounts[i][0] + 0.25, TD, y + 0.4, z + l.mounts[i][1] - 0.25, z + l.mounts[i][1] + 0.25, { line: l.id, i })] : [])));
/** Markers of the lines: one `cable` at every support, a `portal` where a line passes through the wall (at the height of the load). */
const ropes = (lines, W, L) => lines.flatMap((l) => {
  const out = l.pts.map(([x, y, z], i) => mk(`cable_${l.id}_${i}`, 'cable', x, y, z, 0, { line: l.id, i, mount: Array.isArray(l.mounts[i]) ? 'pylon' : l.mounts[i] }));
  const portal = (name, a, b) => { const side = Math.abs(a[0]) > W / 2, t = side ? (Math.sign(a[0]) * (W / 2) - a[0]) / (b[0] - a[0]) : (Math.sign(a[2]) * (L / 2) - a[2]) / (b[2] - a[2]), p = a.map((v, k) => v + (b[k] - v) * t); out.push(mk(name, 'portal', p[0], p[1] - BUCKET.drop, p[2], side ? (a[0] < 0 ? 90 : -90) : a[2] > 0 ? 180 : 0, { line: l.id })); };
  if (l.enter) portal(`portal_${l.id}_in`, l.pts[0], l.pts[1]); if (l.end === 'exit') portal(`portal_${l.id}_out`, l.pts.at(-1), l.pts.at(-2)); return out;
});
const tmk = (name, type, x, z, ry = 0, extra = {}) => mk(name, type, x, TD, z, ry, extra);
const tfoes = (id, list) => foes(id, list.map(([x, z, y = TD]) => [x, z, y]));
const offRoofs = (id, list) => list.map(([x, z, y = TD], i) => mk(`${id}_wall_${i + 1}`, 'climb', x, y, z, x < 0 ? 90 : -90));
const tpickups = (id, ammo, health) => pickups(id, ...[ammo, health].map((l) => l.map(([x, z, y = TD]) => [x, z, y])));
const barrels = (id, list) => list.map(([x, z], i) => tmk(`barrel_${id}${i + 1}`, 'barrel', x, z));
const stepOn = (l, n, x, z, h, ry, extra = {}) => mk(`step_${l}_on${n}`, 'step', x, TD + h, z, ry, { line: l, ride: 'on', ...extra }), stepOff = (l, n, x, z, h, ry, extra = {}) => mk(`step_${l}_off${n}`, 'step', x, TD + h, z, ry, { line: l, ride: 'off', ...extra });

// ───────────────────────────── HALT: the station halt, the café, the market. The street ends at a barricade; the way on is over it, on a bucket: the lesson.
// Line `a` runs the length of the street on the right. It comes down level with the roof of house_r1, climbs over the barricade, and comes down again beside house_r2.
const halt = () => {
  const L = 56, W = 30, lines = [line('a', [[3.7, 30, 5.6, 'out'], [3.7, 18, 5, [-1.6, 0]], [3.7, 8.4, 3.6, 'wall'], [3.7, 2, 3.6, 'wall'], [3.7, -8.8, 6.4, 'wall'], [3.7, -14, 6.4, [-1.6, 0]], [3.7, -20.4, 3.6, 'wall'], [3.7, -25.6, 3.6, [1, -1.35]], [-17, -25.6, 5.4, 'out']])];
  return {
    id: 'halt', name: 'Basin Nine Halt', size: [W, TD, L], lines,
    colliders: [
      ...street(W, L, { gate: ['gate', 3.2], rear: true }), ...pylons(lines), ...heaps(),
      // The halt: a low platform with a shelter. The skiff comes down in the open middle.
      span('platform', 'dock', 7, 14.6, TD, TD + 0.9, 22, 27.6, { surface: 'concrete' }), slope('platform_ramp', 'ramp', 8.4, 2.4, 19.4, TD, 22, TD + 0.9, { surface: 'concrete' }),
      span('shelter_top', 'awning', 9.6, 14.6, TD + 3.4, TD + 3.52, 23.6, 27.6, { surface: 'wood' }), on('shelter_post_1', 'pillar', 9.8, 23.8, 0.2, 2.5, 0.2, { y0: TD + 0.9 }), on('shelter_post_2', 'pillar', 9.8, 27.2, 0.2, 2.5, 0.2, { y0: TD + 0.9 }),
      ...house('cafe', -14.6, -8.2, 17, 26.6, 1, { l: null, r: [[18.8, 24.4]] }), awning('awning_cafe', -8.2, -6.4, 18.6, 24.6), ton('table_1', 'crate', -5, 24.8, 0.9, 0.8, 0.9, { surface: 'wood' }), ton('table_2', 'crate', -4.6, 18.4, 0.9, 0.8, 0.9, { surface: 'wood' }),
      // The market street between two rows of low houses. Stairs to the roof on the right, stalls for cover on the left of the line.
      ...house('house_l1', -14.6, -6.4, 2, 15, 1, { l: null, f: null }), ...house('house_r1', 5, 14.6, 2, 14, 1, { r: null, f: null, l: [[2, 9]], b: [[12.7, 14.6]] }), slope('stairs_r1', 'stairs', 13.7, 1.7, 20.2, TD, 14, R1, { surface: 'concrete' }),
      ...stall('stall_1', -4, 13), ...stall('stall_2', 0.2, 10), ...stall('stall_3', -4, 6.4), planter('planter_h1', 0.2, 5), tcrate('crate_h1', -5.6, 9.6), tcrate('crate_h2', -1.9, 14.6, 1.1),
      // The dead end: tall fronts either side, the barricade across. Nothing here may be high enough to climb it from.
      span('front_cl', 'front', -14.6, -5, TD, TD + FRONT, -13, 2, PL), span('front_cr', 'front', 5, 14.6, TD, TD + FRONT, -13, 2, PL), span('barricade', 'barricade', -5, 5, TD, TD + 5, -12.6, -11, { surface: 'wood' }),
      tcrate('cart_1', -2.8, -1.2), planter('planter_h2', 0.4, -7.4), tcrate('crate_h3', -4.2, -8.4, 1.1),
      // Beyond it: the roof to step off on, and the little square in front of the gate.
      ...house('house_r2', 5, 14.6, -27.6, -18.2, 1, { r: null, f: null, l: [[-26, -19]], b: [[12.7, 14.6]] }), slope('stairs_r2', 'ladder', 13.7, 1.7, -14, TD, -18.2, R1, { surface: 'concrete' }),
      ...house('house_l2', -14.6, -9, -23.6, -16, 1, { l: null }), tcrate('crate_h4', -8.2, -18.6), ...stall('stall_4', -3.4, -16.8), planter('planter_h3', -0.2, -20.6), planter('planter_h4', -5.4, -22.4, { turn: true }), tcrate('crate_h5', -12.6, -26.4),
    ],
    markers: [
      tmk('town_start', 'spawn', -1, 22.6), tmk('cp_halt', 'checkpoint', -1, 22.6), mk('cp_halt_mid', 'checkpoint', 8, R1, -20.6), tmk('gate_halt', 'objective', 0, -26.4), tmk('skiff_halt', 'rail', -1, 22.6, 180), ...ropes(lines, W, L),
      stepOn('a', 1, 5.6, 5.4, 3.6, 90), stepOff('a', 1, 5.6, -22, 3.6, 90),
      ...tfoes('halt', [[-3.4, 15.4], [1, 12], [-5, 8], [-2, 3.6], [3, 16], [-10, 8, R1], [9, 5, R1], [-9.6, 20, R1], [-1.4, -17.6], [-6.6, -20.4], [1.8, -23], [-3, -24.6], [-12, -20, R1]]),
      // A group that stands right under the line where it leaves the roof: the first load to drop.
      ...tfoes('halt_under', [[3.7, -3], [2.4, -4.2], [4.3, -4.6], [3.2, -5.8]]), ...offRoofs('halt', [[-14.2, -14.6], [-4.4, 0.4], [14.2, 16]]), mk('halt_air_1', 'air', -10, TD + 13, 4), mk('halt_air_2', 'air', 12, TD + 13, -20),
      ...barrels('ha', [[-7.4, 16.2], [2.2, 14.6], [-1.6, -9.6], [-7.6, -25.6]]), ...tpickups('ha', [[-14.2, 16], [14, 9, R1], [14, -23, R1]], [[13.8, 24.6, TD + 0.9], [-4.4, -3.6], [-14, -24.8]]),
    ],
  };
};

// ───────────────────────────── ROWS: two parallel streets with the terrace between them. The main fight, on all three heights.
// The terrace from the rear: row_a (hollow, low), an alley with a plank over it, row_b1 (low) with a ladder up to row_b2 (high), an alley, row_c (hollow, low).
// Line `b` runs up the left street: level with the roof of row_a, up to row_b2, over line `c`, and down beside row_c. Line `c` crosses both streets through the second alley, level with the low roofs.
const rows = () => {
  const L = 72, W = 30, lines = [
    line('b', [[-17, 31, 5.4, 'out'], [-5.8, 31, 4.4, [1.2, 1.2]], [-5.8, 24.4, 3.6, 'wall'], [-5.8, 17, 3.6, 'wall'], [-5.8, 5, 6.8, 'wall'], [-5.8, -3, 6.8, 'wall'], [-5.8, -5.8, 7.2, 'wall'], [-5.8, -9.2, 7.2, [-1.6, 0]], [-5.8, -19, 3.6, 'wall'], [-5.8, -25.4, 3.6, [1.2, -1.2]], [-17, -25.4, 5.2, 'out']]),
    line('c', [[17, -7.4, 3.6, 'out'], [7.6, -7.4, 3.6, [0, -1.6]], [-9.4, -7.4, 3.6, [0, -1.6]], [-17, -7.4, 3.6, 'out']]),
  ];
  return {
    id: 'rows', name: 'The Rows', size: [W, TD, L], lines,
    colliders: [
      ...street(W, L, { gate: ['gate', 3.2] }), ...pylons(lines), ...heaps(),
      ...stall('stall_r1', -1.4, 30), planter('planter_r1', 7.4, 31), tcrate('crate_r1', -10.6, 28), tcrate('crate_r2', -11.8, 28.4, 1.1),
      // The terrace.
      ...hollow('row_a', -4.5, 4.5, 14, 26, [['l', 22.4, 23.8], ['l', 16, 18.2, 'panel_a1'], ['r', 16, 17.4], ['r', 21, 23.2, 'panel_a2']], { l: [[17, 24.4]], b: [[2.5, 4.3]], f: [[-0.9, 0.9]] }), slope('stairs_a', 'stairs', 3.4, 1.7, 32.2, TD, 26, R1, { surface: 'concrete' }), ton('counter_a', 'cover', 0.2, 20, 3, 1.1, 0.8, { surface: 'wood' }),
      span('plank', 'catwalk', -0.8, 0.8, R1 - 0.12, R1, 11, 14, { surface: 'wood' }), ...house('row_b1', -4.5, 4.5, 5.4, 11, 1, { f: null, b: [[-0.9, 0.9]] }), ...house('row_b2', -4.5, 4.5, -6, 5.4, 2, { l: [[-3.6, 4.6]], b: [[2.4, 4.1]] }), slope('ladder_b', 'ladder', 3.25, 1.6, 9, R1, 5.4, R2, { surface: 'wood' }), on('tank_b', 'tank', 1.4, -3.4, 1.8, 1.7, 1.8, { y0: R2 }),
      ...hollow('row_c', -4.5, 4.5, -20.8, -8.8, [['l', -18.4, -17], ['l', -13.4, -11.2, 'panel_c1'], ['r', -12.4, -11], ['r', -18.4, -16.2, 'panel_c2']], { b: [[-3.4, 3.4]], l: [[-20.4, -16.4]], f: [[-3.3, -1.5]] }), slope('stairs_c', 'stairs', -2.4, 1.6, -27, TD, -20.8, R1, { surface: 'concrete' }), ton('counter_c', 'cover', -0.2, -14.8, 3, 1.1, 0.8, { surface: 'wood' }),
      // Left street. house_l1 has a room behind a shopfront: a bailiff waits in it.
      ...house('house_l0', -14.6, -11, 14, 25, 1, { l: null }), tcrate('crate_r3', -10.3, 20.4), ...hollow('house_l1', -14.6, -11, -6, 11, [['r', 3.8, 6, 'panel_l1']], { l: null, f: [[-14, -11.6]] }), ...house('house_l3', -14.6, -11, -20.4, -8.8, 1, { l: null, b: [[-14, -11.6]] }),
      planter('planter_r2', -9.6, 12.4), tcrate('crate_r4', -10.3, 0.6), tcrate('crate_r5', -10, -0.8, 1.1), planter('planter_r3', -9.6, -3.4), planter('planter_r4', -9, -13.4), tcrate('crate_r6', -10.2, -18.2),
      // Right street: an awning and a crate up to house_r1, from there a ladder to the high roof of house_r0, or line c.
      ...house('house_r0', 11, 14.6, 8, 20, 2, { r: null, f: [[11.9, 13.6]] }), ...house('house_r1', 11, 14.6, -6, 8, 1, { r: null, b: null, f: [[11.6, 14]], l: [[0.6, 4.4]] }), slope('ladder_r', 'ladder', 12.75, 1.6, 4.4, R1, 8, R2, { surface: 'wood' }), awning('awning_r1', 9.2, 11, 0, 5), ...hollow('house_r2', 11, 14.6, -18.8, -8.8, [['l', -15.4, -13.2, 'panel_r2']], { r: null, b: [[11.6, 14]] }),
      tcrate('crate_r7', 8.4, 6.6), ...stall('stall_r2', 7.8, 20.4), planter('planter_r5', 7.4, 13), tcrate('crate_r8', 5.4, 2.2), planter('planter_r6', 7.8, -2.6), planter('planter_r7', 7.2, -13), tcrate('crate_r9', 5.4, -18.8), 
      // The pump square in front of the gate: the big one.
      cyl('pump', 'tank', 0, -26, 0.9, 1.3, { y0: TD, surface: 'concrete' }), ...house('house_l4', -14.6, -9, -35.6, -28, 1, { l: null, f: null }), tcrate('crate_r10', -8.2, -31.4), ...house('house_r4', 8.6, 14.6, -35.6, -26.6, 1, { r: null, f: null, b: [[12.7, 14.6]] }), slope('stairs_r4', 'stairs', 13.7, 1.7, -20.5, TD, -26.6, R1, { surface: 'concrete' }),
      planter('planter_r8', 4.6, -24.2), ...stall('stall_r3', 5.2, -30.4, true), planter('planter_r9', -4, -30.6), tcrate('crate_r11', -11.8, -22.6), planter('planter_r10', 0.4, -30.4),
    ],
    markers: [
      tmk('cp_rows', 'checkpoint', 0, 34), tmk('cp_rows_mid', 'checkpoint', 0, 12.5), tmk('cp_rows_big', 'checkpoint', 2.4, -22.4), tmk('gate_rows', 'objective', 0, -34.4), ...ropes(lines, W, L),
      stepOn('b', 1, -3.9, 20.6, 3.6, 90), stepOff('b', 1, -3.9, 1, 6.8, 90), stepOn('b', 2, -3.9, 1, 6.8, 90), stepOff('b', 2, -3.9, -19.4, 3.6, 90), stepOn('c', 1, 12.8, -5.4, 3.6, 0), stepOff('c', 1, 0, -9.4, 3.6, 180), stepOn('c', 2, 0, -9.4, 3.6, 180), stepOff('c', 2, -12.8, -5.4, 3.6, 0),
      ...tfoes('rows', [[4.6, 28.4], [-7.6, 26.6], [-8.4, 16.4], [7, 24], [6.6, 15.6], [0, 17.4], [2, 24, R1], [-2, 9, R1], [0, 0.6, R2], [-8, 7], [7.6, 9.6], [8.4, 0.6], [-7.6, -11], [0, -12], [0, -18], [2, -14, R1], [6.4, -16], [-7.8, -20.6], [-12.8, 20, R1], [12.8, -16, R1]]),
      ...tfoes('rows_big', [[-4.3, -24.2], [-7.8, -27.6], [3, -28.4], [6.6, -27], [-2, -32.4], [4, -33], [-11.8, -31, R1], [11.4, -30, R1]]), tmk('rows_heavy', 'enemy', -5.8, -23, 180), tmk('rows_heavy_2', 'enemy', 0.6, -33, 180), mk('rows_sniper', 'enemy', 12.8, R2, 15, 180), mk('rows_sniper_2', 'enemy', -2, R2, -4.4, 180),
      // Bailiffs come through these. The marker is where one waits, on the far side; `ry` looks through the panel.
      tmk('breach_a1', 'breach', -2.6, 17.1, 90, { panel: 'panel_a1' }), tmk('breach_a2', 'breach', 2.6, 22.1, -90, { panel: 'panel_a2' }), tmk('breach_l1', 'breach', -13, 4.9, -90, { panel: 'panel_l1' }), tmk('breach_c1', 'breach', -2.6, -12.3, 90, { panel: 'panel_c1' }), tmk('breach_c2', 'breach', 2.6, -17.3, -90, { panel: 'panel_c2' }), tmk('breach_r2', 'breach', 13, -14.3, 90, { panel: 'panel_r2' }),
      ...offRoofs('rows', [[-14.2, 29], [14.2, 23], [-10.6, 8], [10.6, -10], [-14.2, -24], [12.2, -23.2]]), mk('rows_air_1', 'air', -9, TD + 13, 20), mk('rows_air_2', 'air', 9, TD + 13, -6), mk('rows_air_3', 'air', 0, TD + 13, -28),
      ...barrels('ro', [[9.6, 28.6], [-9.8, 17.4], [5.6, 18.4], [-6.2, -1.6], [9.6, -11.6], [2.4, -28.6]]), ...tpickups('ro', [[14, 27], [3.6, 19.8], [-10.4, -5.8], [14, -10, R1]], [[-14, 34], [-10.4, 9.8], [3.8, -18.6], [-14, -26.4]]),
    ],
  };
};

// ───────────────────────────── WORKS: pans of hot brine either side of a causeway, pipe bridges over them, the boiler house across the front.
// Two ways in: along the causeway through the big doorway, or up the stairs, along the pipe bridges, and in through the wall on the upper floor. Line `d` takes the second way too and ends at the tippler.
const works = () => {
  const L = 60, W = 34, H = 9, lines = [line('d', [[-19, 20, 6.8, 'out'], [-5.6, 20, 6.8, [0, 1.6]], [10.4, 20, 5.2, [1.4, 1.2]], [10.4, 6, 3.6, [-1.6, 0]], [10.4, -10.2, 3.6, 'wall'], [10.4, -17, 3.6, 'wall']], { end: 'tippler' })];
  const wall = (n, x0, x1, y0 = 0, y1 = H) => span(`shed_wall_${n}`, 'wall', x0, x1, TD + y0, TD + y1, -10.4, -10, { surface: 'brick' }), post = (n, x, z) => span(`bridge_post_${n}`, 'pillar', x - 0.12, x + 0.12, TD, R1 - 0.25, z - 0.12, z + 0.12), pan = (n, x0, x1, z0, z1) => span(`pan_${n}`, 'pan', x0, x1, TD, TD + 0.25, z0, z1, { solid: false, surface: 'salt' });
  const bridge = (name, x0, x1, z0, z1) => span(name, 'pipebridge', x0, x1, R1 - 0.25, R1, z0, z1, { surface: 'grate' }), deckOver = (name, x0, x1, z0, z1) => span(name, 'catwalk', x0, x1, R1 - 0.2, R1, z0, z1, { surface: 'grate' });
  return {
    id: 'works', name: 'Brine Works', size: [W, TD, L], lines,
    colliders: [
      ...street(W, L, { gate: ['works_door', 3.6] }), /* the works are 4 m wider than the rows behind them: close the two corners */ span('wall_rear_l', 'front', -W / 2 + 0.4, -14.6, TD, TD + FRONT, L / 2 - 0.4, L / 2, PL), span('wall_rear_r', 'front', 14.6, W / 2 - 0.4, TD, TD + FRONT, L / 2 - 0.4, L / 2, PL), ...pylons(lines), ...heaps(),
      pan(1, -13.6, -4.4, 13.8, 21.4), pan(2, -13.6, -4.4, -7.6, 10.8), pan(3, 4.4, 11.3, 10, 21.4), pan(4, 4.4, 9.2, -7.6, 7),
      // Pipe bridges: the long one down the left side, one across the causeway to the line, a short one on the right.
      slope('stairs_l', 'stairs', -8.3, 1.8, 28.4, TD, 22.2, R1, { surface: 'grate' }), bridge('bridge_l', -9.2, -7.4, -10.4, 22.2), bridge('bridge_x', -7.4, 7.4, -3, -1.2), bridge('bridge_end', 7.4, 9.1, -5, 1), slope('stairs_r', 'stairs', 12.55, 1.7, 12.4, TD, 6.2, R1, { surface: 'grate' }), bridge('bridge_r', 11.7, 13.4, -9.8, 6.2),
      ...[[-8.3, 17.4], [-8.3, 12.3], [-8.3, 4], [-8.3, -5], [-4.1, -2.1], [4.1, -2.1], [8.2, -4.6], [12.6, -2]].map(([x, z], i) => post(i, x, z)),
      ...hollow('store_r', 11.4, 16.6, 23.8, 29.6, [['l', 25.6, 27.8, 'panel_w1']], { r: null, b: null }),
      planter('sacks_w1', -2, 23.4), planter('sacks_w2', 2.2, 16.6), tcrate('crate_w1', -3.4, 14.6), planter('sacks_w3', -1.8, 9.6), planter('sacks_w4', 2, 4), tcrate('crate_w2', -3.4, 1.6, 1.1), planter('sacks_w5', -1.6, -4.6), tcrate('crate_w3', 13.6, 17.6), tcrate('crate_w4', -15.2, 12.2),
      // The boiler house. Its rear wall has the doorway, the bridge's opening and the one the buckets come through.
      wall(0, -16.6, -9.4), wall(1, -9.4, -7.2, 0, 3.35), wall(2, -9.4, -7.2, 6.2, H), wall(3, -7.2, -2.8), wall(4, -2.8, 2.8, 3.4, H), wall(5, 2.8, 9), wall(6, 9, 11.8, 0, 2.2), wall(7, 9, 11.8, 6.2, H), wall(8, 11.8, 16.6), span('roof', 'roof', -17, 17, TD + H, TD + H + 0.4, -30, -10, { surface: 'metal' }),
      deckOver('mezz_l', -9.2, -7.4, -21.6, -10.4), deckOver('mezz_x', -14.6, 15.8, -23.6, -21.6), deckOver('mezz_r', 11.7, 13.4, -21.6, -10.6), slope('stairs_ml', 'stairs', -13.7, 1.7, -15.2, TD, -21.6, R1, { surface: 'grate' }), slope('stairs_mr', 'stairs', 14.9, 1.7, -15.2, TD, -21.6, R1, { surface: 'grate' }),
      ...[[-9, -21.4], [-3.4, -22.6], [3.4, -22.6], [11.9, -21.4], [-9, -16], [11.9, -13.4]].map(([x, z], i) => span(`mezz_post_${i}`, 'pillar', x - 0.12, x + 0.12, TD, R1 - 0.2, z - 0.12, z + 0.12)),
      cyl('boiler_1', 'boiler', -5, -16.4, 1.8, 5.4, { y0: TD }), cyl('boiler_2', 'boiler', 5, -16.4, 1.8, 5.4, { y0: TD }), cyl('boiler_3', 'boiler', -5, -26.8, 1.8, 5.4, { y0: TD }), cyl('boiler_4', 'boiler', 5, -26.8, 1.8, 5.4, { y0: TD }), ton('hopper', 'machinery', 10.4, -19.9, 2.4, 1.6, 1.4),
      ...hollow('coal', -16.6, -11, -29.6, -25, [['r', -28.4, -26.2, 'panel_w2']], { l: null, f: null }), planter('sacks_w6', 0, -14.6), tcrate('crate_w5', -10, -13.4), tcrate('crate_w6', 8.4, -12.6), planter('sacks_w7', 0.2, -20.4), tcrate('crate_w7', 9.6, -26.4), tcrate('crate_w8', 13.4, -27.6),
    ],
    markers: [
      tmk('cp_works', 'checkpoint', 0, 27.6), tmk('cp_works_mid', 'checkpoint', 2.2, -7.6), tmk('gate_works', 'objective', 0, -28.4), ...ropes(lines, W, L), mk('tippler_d', 'fx', 10.4, TD + 3.6, -17),
      stepOn('d', 1, 8.5, -2, 3.6, -90), stepOn('d', 2, 12.3, 3, 3.6, 90), stepOff('d', 1, 12.3, -13.4, 3.6, 90),
      ...['0,20.6', '-0.4,12', '0.2,0.6', '-0.2,-12.2', '-2.2,-18.2', '2.4,-19', '7.6,-22.6', '0,-25.6'].map((p, i) => { const [x, z] = p.split(',').map(Number); return tmk(`vent_w${i + 1}`, 'vent', x, z); }),
      ...tfoes('works', [[-1, 18], [2.6, 13], [-2.8, 6], [3, 1], [0.6, -2.4], [7, 8.6], [-12, 12.2], [14.4, 14], [-8.3, 8, R1], [-8.3, -4, R1], [0, -2.1, R1], [12.6, 0, R1]]), ...tfoes('works_in', [[-1, -16.6], [3, -13], [-8, -18.6], [8.4, -17.4], [-2.6, -21], [2.4, -24.4], [-9.4, -26], [12, -25.6], [-8.3, -14, R1], [0, -22.6, R1], [12.6, -17, R1]]), tmk('works_heavy', 'enemy', 0, -24, 180), tmk('works_heavy_2', 'enemy', 0, 2.2, 180),
      tmk('breach_w1', 'breach', 13.8, 26.7, 90, { panel: 'panel_w1' }), tmk('breach_w2', 'breach', -13.6, -27.3, -90, { panel: 'panel_w2' }),
      ...offRoofs('works', [[-16.2, 24], [16.2, 20], [-16.2, 5], [16.2, -5]]), mk('works_air_1', 'air', -12, TD + 13, 10), mk('works_air_2', 'air', 12, TD + 13, 4), mk('works_air_3', 'air', 0, TD + 6.6, -17),
      ...barrels('wo', [[3.4, 22.8], [-3.6, 11.4], [3.6, 6.2], [-9.8, -19.6], [7.8, -24.8]]), ...tpickups('wo', [[-16.2, 27], [16.2, 9], [-16.2, -13], [16.2, -25.4]], [[-16.2, 1], [16.2, -12.6], [-9.6, -24.4]]),
    ],
  };
};

// ───────────────────────────── SQUARE: the Paymaster's arena, 44 m wide. It is the same turned through 180 degrees, so everything on the left has its twin on the right.
// The boss walks the pm_* graph (3 m free either side of every link) and steps up on the arcade roofs at pm_step_*. Lines e and f start level with an arcade roof, climb, and cross the square
// high enough for the vault to pass underneath (6.5 m).
const square = () => {
  const L = 76, W = 44, HI = 7.8, half = [[-24, 33, 3.6, 'out'], [-13.9, 33, 3.6, [1.2, 1.2]], [-13.9, 23, 3.6, [1.6, 0]], [-13.9, 8.5, HI, [1.3, -1.3]], [13.9, 19, HI, 'wall'], [24, 19, HI, 'out']], turn = ([x, z, h, m]) => [-x, -z, h, Array.isArray(m) ? [-m[0], -m[1]] : m];
  const lines = [line('e', half, { spacing: 15 }), line('f', half.map(turn), { spacing: 15 })];
  /** Boxes given for the left half, and their twins. */
  const both = (list) => list.flatMap((c) => [{ ...c, name: `${c.name}_l` }, { ...c, name: `${c.name}_r`, c: [-c.c[0], c.c[1], -c.c[2]] }]);
  const G = { a1: [-9, 26], a2: [0, 26], a3: [9, 26], b1: [-9, 13], b2: [0, 13], b3: [9, 13], c1: [-9, 0], c3: [9, 0], d1: [-9, -13], d2: [0, -13], d3: [9, -13], e1: [-9, -26], e2: [0, -26], e3: [9, -26], step_1: [-12.1, 0], step_2: [-12.1, -13], step_3: [12.1, 0], step_4: [12.1, 13], roof_l1: [-18.4, 26, R1], roof_l2: [-18.4, 13, R1], roof_l3: [-18.4, 0, R1], roof_l4: [-18.4, -13, R1], roof_l5: [-18.4, -19.6, R1], roof_r1: [18.4, -26, R1], roof_r2: [18.4, -13, R1], roof_r3: [18.4, 0, R1], roof_r4: [18.4, 13, R1], roof_r5: [18.4, 19.6, R1] };
  const E = 'a1 a2,a2 a3,a1 b1,a2 b2,a3 b3,b1 b2,b2 b3,b1 c1,b3 c3,c1 d1,c3 d3,d1 d2,d2 d3,d1 e1,d2 e2,d3 e3,e1 e2,e2 e3,c1 step_1,d1 step_2,c3 step_3,b3 step_4,step_1 roof_l3,step_2 roof_l4,step_3 roof_r3,step_4 roof_r4,roof_l1 roof_l2,roof_l2 roof_l3,roof_l3 roof_l4,roof_l4 roof_l5,roof_r1 roof_r2,roof_r2 roof_r3,roof_r3 roof_r4,roof_r4 roof_r5'.split(',').map((s) => s.split(' '));
  const graph = Object.entries(G).map(([n, [x, z, y = TD]]) => mk(`pm_${n}`, 'path', x, y, z, 0, { links: E.filter((e) => e.includes(n)).map(([p, q]) => `pm_${p === n ? q : p}`) }));
  return {
    id: 'square', name: 'Company Square', size: [W, TD, L], lines,
    colliders: [
      ...street(W, L), /* the square is 10 m wider than the works behind it: close the two corners */ span('wall_rear_l', 'front', -W / 2 + 0.4, -16.6, TD, TD + FRONT, L / 2 - 0.4, L / 2, PL), span('wall_rear_r', 'front', 16.6, W / 2 - 0.4, TD, TD + FRONT, L / 2 - 0.4, L / 2, PL), ...pylons(lines), ...heaps(),
      // The arcades: a walkable roof with no more than a kerb, on pillars. Stairs at one end, an awning half way.
      ...both([
        span('arcade', 'arcade', -21.6, -15.2, R1 - 0.4, R1, -24, 31, PL), ...[30.2, 23.6, 17.4, 10.6, 4.6, -3.6, -9.6, -16.6, -23.4].map((z, i) => ton(`arcade_pillar_${i + 1}`, 'pillar', -15.7, z, 0.7, 3.2, 0.7, { surface: 'concrete' })),
        slope('arcade_stairs', 'stairs', -19, 1.8, -30.2, TD, -24, R1, { surface: 'concrete' }), awning('arcade_awning', -15.2, -13.5, -9.4, -3.8),
        planter('planter_s1', -4.5, 19.5, { turn: true }), planter('planter_s2', -4.4, 7.4), planter('planter_s3', -4.4, -7.4), planter('planter_s4', -4.5, -19.5, { turn: true }), planter('planter_s5', -13.4, 5.2, { turn: true }), planter('planter_s6', -13.4, 18.4, { turn: true }), planter('planter_s7', -13.2, -20.4, { turn: true }), planter('planter_s8', -5.4, 31.6),
      ].map((c) => (c.rx ? { ...c, twin: true } : c))).filter((c) => !(c.twin && c.name.endsWith('_r'))).map(({ twin, ...c }) => c), slope('arcade_stairs_r', 'stairs', 19, 1.8, 30.2, TD, 24, R1, { surface: 'concrete' }),
      cyl('bandstand', 'bandstand', 0, 0, 3.4, 0.9, { y0: TD, surface: 'wood' }), cyl('bandstand_roof', 'bandstand', 0, 0, 3.5, 0.2, { y0: TD + 3.6, surface: 'metal' }), ...[0, 1, 2, 3, 4, 5].map((i) => on(`bandstand_post_${i + 1}`, 'pillar', r3(3.1 * Math.cos((i * Math.PI) / 3)), r3(3.1 * Math.sin((i * Math.PI) / 3)), 0.16, 2.7, 0.16, { y0: TD + 0.9 })),
      // The pay hall: three steps up, the console and the cord of the works whistle at the top, the front with the clock behind.
      span('hall_step_1', 'dock', -11, 11, TD, TD + 0.3, -37.6, -30.4, { surface: 'concrete' }), span('hall_step_2', 'dock', -10.6, 10.6, TD + 0.3, TD + 0.6, -37.6, -30.9, { surface: 'concrete' }), span('hall_step_3', 'dock', -10.2, 10.2, TD + 0.6, TD + 0.9, -37.6, -31.4, { surface: 'concrete' }),
      span('pay_hall', 'front', -11, 11, TD, TD + FRONT, -37.6, -36, PL), on('whistle_console', 'console', 0, -34.8, 2.2, 1.25, 0.9, { y0: TD + 0.9, surface: 'armor' }), on('whistle_cord', 'cord', 1.7, -35.2, 0.3, 3.2, 0.3, { y0: TD + 0.9 }),
    ],
    markers: [
      tmk('cp_square', 'checkpoint', 0, 35.6), tmk('cp_paymaster', 'checkpoint', 3.6, 30.4), mk('whistle', 'objective', 0, TD + 0.9, -33.6), ...ropes(lines, W, L), ...graph,
      tmk('paymaster_home', 'rail', 0, -26, 180), mk('paymaster_eye', 'camera', 0, TD + 5, -26, 180), mk('hall_clock', 'fx', 0, TD + 8.6, -36), 
      stepOn('e', 1, -15.8, 27, 3.6, -90), stepOff('e', 1, 18, 19.4, 3.6, 90, { drop: HI - 3.6 }), stepOn('f', 1, 15.8, -27, 3.6, 90), stepOff('f', 1, -18, -19.4, 3.6, -90, { drop: HI - 3.6 }),
      ...[[-9, 19.5], [9, 19.5], [0, 20], [-9, 6.5], [9, 6.5], [-9, -6.5], [9, -6.5], [0, -20], [-9, -19.5], [9, -19.5]].map(([x, z], i) => tmk(`vent_s${i + 1}`, 'vent', x, z)),
      ...tfoes('sq', [[-7, 24], [7, 24], [-11.6, 14.6], [11.6, 10], [-2, 9.4], [6, -2], [-6, -4], [0, -16], [-11, -23], [11, -22], [-18.4, 18, R1], [18.4, 6, R1], [-18.4, -9, R1], [18.4, -18, R1]]), tmk('sq_heavy', 'enemy', 0, -22.4, 180), tmk('sq_heavy_2', 'enemy', 0, 16, 180),
      ...offRoofs('sq', [[-21.2, 12], [21.2, 14], [-21.2, -12], [21.2, -14], [-21.2, -32], [21.2, 34]]), mk('sq_air_1', 'air', -14, TD + 13, 14), mk('sq_air_2', 'air', 14, TD + 13, -12), mk('sq_air_3', 'air', 0, TD + 14, 0),
      ...tpickups('sq', [[-21.2, 34], [21.2, 2], [-21.2, -2], [21.2, -35]], [[21.2, 20], [-21.2, 21], [-21.2, -20], [21.2, -21]]),
    ],
  };
};

// ───────────────────────────── Part five: Head Office. A tower of four halls, each a platform of its own that stands higher than the last. See section 17 of docs/ARCHITECTURE.md.
// Every hall is written in its own frame, with its floor at HD: `at[1]` lifts the platform (RISE), so the door on the top gallery of one hall is level with the floor of the next.
// A storey is ST = 4 m. A jump and a climb reach 3.15 m (3.1 measured), but 4.15 m off a balustrade and 4.3 m off a desk, and whoever jumps off a rising car takes its speed along (4.45 m at
// 3 m/s, 3.97 m at 2 m/s). So on the storey that only a hoist gives (`climb` in each def: the level below it) nothing one can stand on is near the opening above: glass screens up to the slab
// instead of balustrades, bridges without any, desks far away. tests/office.layout.test.js measures it.
// New collider kinds: 'hallwall', 'window' (solid; `part: 'screen'` is a partition of frosted glass inside), 'ceiling', 'gallery' (slab, 0.4 m), 'balustrade' (1.0 m, `of` its gallery, open at stops),
// 'desk', 'counter', 'cabinet' (3.6 m: up to the slab above. The towers in Records are three storeys), 'stack' (dynamic: `aisle`, `dir` +1 | -1 along x, `stroke`), 'hoistframe' (`hoist`, `i`), 'pit' (`hoist`, not solid),
// 'wreck' (dynamic, pooled, disabled), 'table' (the halves are dynamic), 'dais', 'chair', 'gavel', 'bay' (dynamic, `row`, `side`), 'drawer' (dynamic, `lane`: how far it comes out).
// New marker types: 'hoist' (`hoist`, `stops`), 'stop' (`hoist`, `ride`, `side`, `level`), 'plate' (on a car), 'aisle' (`stack`), 'governor' (`hoist`), 'drop' (a floor under a ceiling hatch), 'light' (a lamp hangs here).
// `hoists`: {id, kind, x, z, y0, y1, stops, speed, dwell, weight: [dx, dz], weightTop, open}. y0 is the pit, where a car that has been let go lands. In service it runs between the first and the last of `stops`; that is
// from the pit upwards for a, b, e and f, but c, g, h and j stay above it (somebody or something is meant to stand there). The top of the weight is always at weightTop - (y - y0). `open`: the sides of the car without a rail.
export const HD = 0.4;    // floor of every hall, in its own frame
export const ST = 4;      // a storey
/** How far each hall stands above the salt: at[1] of its platform. */
export const RISE = { lobby: 0, records: 3 * ST, counting: 6 * ST, boardroom: 10 * ST };
/**
 * Hoists. The origin of a car and of a weight is the middle of the surface one stands on. car, pater: width and depth of a car; floor: its thickness. weight: size along x, height, size along z.
 * half, clear: half the landing, free space round a car; weightClear: round a weight (whoever stands on it is thrown past the galleries). pater*: 1.2 m/s, a car every 4 m, down 2 m beside up, turning `over` above and below the last floor.
 */
export const LIFT = { car: 2.4, floor: 0.3, pater: 1.6, weight: [1.4, 1.2, 0.8], half: 1.5, clear: 0.3, weightClear: 0.4, speed: 3, dwell: 2.5, launch: 14, gravity: 20, wind: 2, lie: 12, strike: 1.9, wreck: 1.4, paterSpeed: 1.2, paterSpacing: 4, paterAcross: 2, paterOver: 1, cars: 12, weights: 6 };
/** How far the boss's floor may move: a sunk bay can be jumped out of, a raised one jumped onto (nobody climbs a `dynamic` edge by hand). thick: so that no gap opens under a raised one. */
export const BAY = { min: -1, max: 1.1, thick: 2 };
const lv = (n) => HD + ST * n, BAL = 1.0, SLAB = 0.4, LINO = { surface: 'lino' }, CONC = { surface: 'concrete' }, WOOD = { surface: 'wood' }, PAPER = { surface: 'paper' };
/** Something on a gallery (or on the floor: level 0). */
const oon = (name, kind, x, z, w, h, d, n = 0, o = {}) => on(name, kind, x, z, w, h, d, { y0: lv(n), ...o });
const desk = (name, x, z, n = 0, turn = false) => oon(name, 'desk', x, z, turn ? 1 : 2.2, 1.15, turn ? 2.2 : 1, n, WOOD);
const counter = (name, x, z, w, d, n = 0) => oon(name, 'counter', x, z, w, 1.15, d, n, WOOD);
/** Filing cabinets up to the slab of the next gallery. */
const files = (name, x0, x1, z0, z1, n = 0, h = ST - SLAB, o = {}) => span(name, 'cabinet', x0, x1, lv(n), lv(n) + h, z0, z1, { ...PAPER, ...o });
const column = (name, x, z, top, n = 0, w = 0.7) => span(name, 'pillar', x - w / 2, x + w / 2, lv(n), top, z - w / 2, z + w / 2, CONC);
/** Partition of frosted glass from a gallery up to the next slab, along x or along z. */
const screen = (name, x0, x1, z0, z1, n) => span(name, 'window', x0 === x1 ? x0 - 0.06 : x0, x0 === x1 ? x1 + 0.06 : x1, lv(n), lv(n + 1) - SLAB, z0 === z1 ? z0 - 0.06 : z0, z0 === z1 ? z1 + 0.06 : z1, { surface: 'glass', part: 'screen' });
/** A gallery at level n with its balustrade. Each side: a list of openings [from, to], or null for none at all (a wall, or another slab, joins on). l, r run along z; b (rear, +Z), f (front) along x. */
const gallery = (id, x0, x1, z0, z1, n, { l = null, r = null, b = null, f = null } = {}) => {
  const T = 0.14, y = lv(n), out = [span(id, 'gallery', x0, x1, y - SLAB, y, z0, z1, { ...LINO, level: n })]; for (const [k, open, a0, a1] of [['l', l, z0, z1], ['r', r, z0, z1], ['b', b, x0, x1], ['f', f, x0, x1]]) {
    if (!open) continue; let a = a0, i = 0; for (const [p, q] of [...open.map((g) => [Math.min(...g), Math.max(...g)]).sort((m, j) => m[0] - j[0]), [a1, a1]]) {
      if (p - a > 0.2) { const nm = `${id}_bal_${k}${i++}`, o = { surface: 'metal', of: id }, put = (c0, c1, d0, d1) => out.push(span(nm, 'balustrade', c0, c1, y, y + BAL, d0, d1, o)); if (k === 'l') put(x0, x0 + T, a, p); else if (k === 'r') put(x1 - T, x1, a, p); else if (k === 'b') put(a, p, z1 - T, z1); else put(a, p, z0, z0 + T); } a = q; }
  } return out;
};
/**
 * Outer walls and ceiling. h: free height. win: middles of the windows along both side walls, from wy0 to wy1 above the floor. rear: the opening the door of the hall behind leads through (null: closed).
 * gate: [name, level]: the door in the front wall. All doors are 4.4 x 3.2 m, in the middle.
 */
const hall = (W, L, h, { win, wy = [1.4, h - 1.6], ww = 1.8, rear = true, gate = null }) => {
  const x = W / 2, z = L / 2, y1 = HD + h, T = 0.4, g = 2.2, dh = 3.2, out = [span('ceiling', 'ceiling', -x, x, y1, y1 + 0.4, -z, z, CONC)], wall = (n, ...e) => out.push(span(n, 'hallwall', ...e, CONC));
  for (const [s, a, b] of [['l', -x, -x + T], ['r', x - T, x]]) { let p = -z, i = 0; for (const c of [...win].sort((m, n) => m - n)) { const q0 = c - ww / 2, q1 = c + ww / 2; wall(`wall_${s}_pier_${i}`, a, b, HD, y1, p, q0); wall(`wall_${s}_sill_${i}`, a, b, HD, HD + wy[0], q0, q1); wall(`wall_${s}_head_${i}`, a, b, HD + wy[1], y1, q0, q1); out.push(span(`window_${s}${i + 1}`, 'window', a, b, HD + wy[0], HD + wy[1], q0, q1, { surface: 'glass' })); p = q1; i++; } wall(`wall_${s}_pier_${i}`, a, b, HD, y1, p, z); }
  const across = (n, za, zb, level) => { if (level === null) { wall(n, -x + T, x - T, HD, y1, za, zb); return; } const y = lv(level); wall(`${n}_l`, -x + T, -g, HD, y1, za, zb); wall(`${n}_r`, g, x - T, HD, y1, za, zb); wall(`${n}_top`, -g, g, y + dh, y1, za, zb); if (level > 0) wall(`${n}_low`, -g, g, HD, y, za, zb); };
  across('wall_rear', z - T, z, rear ? 0 : null); across('wall_front', -z, -z + T, gate ? gate[1] : null); if (gate) out.push(span(gate[0], 'door', -g, g, lv(gate[1]), lv(gate[1]) + dh, -z + 0.05, -z + 0.35, dyn({ surface: 'wood' }))); return out;
};
const flat = (name, x0, x1, z0, z1, surface, deep = SLAB) => span(name, 'deck', x0, x1, HD - deep, HD, z0, z1, { surface });
const wrecks = (n) => Array.from({ length: n }, (_, i) => oon(`wreck_${i + 1}`, 'wreck', 0, 0, LIFT.car, LIFT.wreck, LIFT.car, 0, dyn({ enabled: false })));
/** levels: the storeys it stops at. top: where the weight ends up when the car is in the pit (default: the last stop). */
const hoist = (id, x, z, levels, weight, { top = levels.at(-1), open = [], ...o } = {}) => ({ id, kind: 'hoist', x, z, y0: lv(0), y1: lv(levels.at(-1)), stops: levels.map(lv), speed: LIFT.speed, dwell: LIFT.dwell, weight, weightTop: lv(top), open, ...o });
const paternoster = (id, x, z, top) => ({ id, kind: 'paternoster', x, z, y0: lv(0), y1: lv(top), stops: [], speed: LIFT.paterSpeed, dwell: 0, weight: null, weightTop: null, open: ['f'] });
/** Guide posts (up to the ceiling, h above the floor) and the landing of every hoist. */
const frames = (hoists, h) => hoists.flatMap((s) => { const pat = s.kind === 'paternoster', cx = pat ? s.x + LIFT.paterAcross / 2 : s.x, hx = pat ? LIFT.paterAcross / 2 + LIFT.pater / 2 + LIFT.clear : LIFT.half, hz = pat ? LIFT.pater / 2 + LIFT.clear : LIFT.half; return [span(`pit_${s.id}`, 'pit', cx - hx, cx + hx, HD, HD + 0.05, s.z - hz, s.z + hz, { solid: false, surface: 'metal', hoist: s.id }), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => span(`frame_${s.id}${i}`, 'hoistframe', cx + a * (hx + 0.1) - 0.08, cx + a * (hx + 0.1) + 0.08, HD, HD + h, s.z + b * (hz + 0.1) - 0.08, s.z + b * (hz + 0.1) + 0.08, { surface: 'metal', hoist: s.id, i }))]; });
/** Markers of the hoists: the foot, the motor under the ceiling. */
const feet = (hoists, h) => hoists.flatMap((s) => [mk(`hoist_${s.id}`, 'hoist', s.x, HD, s.z, 0, { hoist: s.id, stops: s.stops }), mk(`motor_${s.id}`, 'fx', s.x + (s.weight ? 0 : LIFT.paterAcross / 2), HD + h - 0.8, s.z, 0, { hoist: s.id })]);
/** Where to get on or off. list: [level, 'on' | 'off' | 'both', x, z, ry, side]. Names: stop_<hoist>_<on|off><level>, for a weight stop_<hoist>_w<on|off><level>. `both` gives two markers in one spot. */
const stopsOf = (id, list) => list.flatMap(([n, ride, x, z, ry, side = 'car']) => (ride === 'both' ? ['on', 'off'] : [ride]).map((r) => mk(`stop_${id}_${side === 'weight' ? 'w' : ''}${r}${n}`, 'stop', x, lv(n), z, ry, { hoist: id, ride: r, side, level: n })));
/** Marker helpers: lists of [x, z, level = 0]. */
const up = (list) => list.map(([x, z, n = 0]) => [x, z, lv(n)]), ofoes = (id, list) => foes(id, up(list)), opickups = (id, a, h) => pickups(id, up(a), up(h));
const hatches = (id, list) => list.map(([x, z, n = 0], i) => mk(`${id}_hatch_${i + 1}`, 'climb', x, lv(n), z, x < 0 ? 90 : -90)), drops = (id, h, list) => list.map(([x, z, n = 0], i) => mk(`${id}_drop_${i + 1}`, 'drop', x, lv(n), z, 180, { from: HD + h }));
const omk = (name, type, x, z, n = 0, ry = 0, extra = {}) => mk(name, type, x, lv(n), z, ry, extra), kegs = (id, list) => list.map(([x, z, n = 0], i) => omk(`barrel_${id}${i + 1}`, 'barrel', x, z, n));
const lamps = (list) => list.map(([x, y, z], i) => mk(`lamp_${i + 1}`, 'light', x, HD + y, z)), cam = (name, x, y, z, look) => mk(name, 'camera', x, HD + y, z, (Math.atan2(x - look[0], z - look[2]) * 180) / Math.PI, { look: [look[0], r3(HD + look[1]), look[2]] });
/** Whoever stands here is hit by the car of this hoist, but the car passes them on its way down. */
const underCar = (id, h) => ofoes(id, (Math.abs(h.weight[0]) > 2 ? [[1.76, 0.45], [1.76, -0.6], [0, 1.76], [0.5, -1.76]] : [[1.76, 0.45], [1.76, -0.6], [-1.76, 0.45], [-1.76, -0.6]]).map(([x, z]) => [h.x + x, h.z + z]));

// ───────────────────────────── LOBBY: the front hall. The lesson: ride the car, then drop it on something.
// Hoist `a` stands in the middle, its open side towards the front gallery. Steps lead to the first and the second gallery; the top one, where the door is, is reached only by the car or its weight.
const lobby = () => {
  const L = 48, W = 30, H = 16, a = hoist('a', 0, -8, [0, 1, 2, 3], [-2.7, -0.7], { open: ['f', 'b'] }), hoists = [a];
  return {
    id: 'lobby', name: 'Front Hall', size: [W, HD, L], hoists, climb: 2,
    colliders: [
      flat('floor', -15, 15, -24, 24, 'marble'), ...hall(W, L, H, { win: [18, 11, 4, -3, -10, -17], rear: false, gate: ['hall_door', 3] }), ...frames(hoists, H), ...wrecks(2), oon('revolving_door', 'door', 0, 23.2, 3, 2.9, 0.8, 0, WOOD),
      // First gallery: all round but for the rear. Steps up to it at the back on the left, steps on from it on the right.
      ...gallery('g1_f', -14.6, 14.6, -23.6, -9.5, 1, { b: [[-14.6, -10], [-1.5, 1.5], [10, 14.6]] }), ...gallery('g1_l', -14.6, -10, -9.5, 14, 1, { r: [], b: [[-13.2, -11.4]] }), ...gallery('g1_r', 10, 14.6, -9.5, 14, 1, { l: [], b: [] }),
      slope('ladder_1', 'ladder', -12.3, 1.8, 18.5, lv(0), 14, lv(1), WOOD), slope('ladder_2', 'ladder', 13.6, 1.8, 12.5, lv(1), 8, lv(2), WOOD),
      // Second: both sides, joined along the front wall, and a bare bridge out to the hoist.
      ...gallery('g2_l', -14.6, -10, -20, 8, 2, { r: [[-15, -4]], b: [] }), ...gallery('g2_r', 10, 14.6, -20, 8, 2, { l: [], b: [[12.7, 14.5]] }), ...gallery('g2_f', -14.6, 14.6, -23.6, -20, 2, { b: [[-14.6, -10], [-1.5, 1.5], [10, 14.6]] }), ...gallery('g2_x', -1.5, 1.5, -20, -9.5, 2), screen('screen_1', -10.07, -10.07, -15, -4, 2),
      // Top: the deep front gallery with the door to Records.
      ...gallery('g3_f', -14.6, 14.6, -23.6, -9.5, 3, { b: [[-14.6, -10], [-3.8, 1.5], [10, 14.6]] }), ...gallery('g3_l', -14.6, -10, -9.5, 4, 3, { r: [], b: [] }), ...gallery('g3_r', 10, 14.6, -9.5, 4, 3, { l: [], b: [] }),
      ...[[-9.4, 12], [9.4, 12], [-9.4, 3], [9.4, 3], [-9.4, -5.5], [9.4, -5.5]].map(([x, z], i) => column(`column_${i + 1}`, x, z, HD + H)), column('post_1', -5.4, -12.6, lv(1) - SLAB), column('post_2', 5.4, -12.6, lv(1) - SLAB),
      // The enquiries desk, and what stands about.
      counter('enquiries', 0, 8, 8, 1), counter('enquiries_l', -4.5, 6.4, 1, 4.2), counter('enquiries_r', 4.5, 6.4, 1, 4.2), desk('desk_1', -6, 15.4), desk('desk_2', 6.2, 16, 0, true), desk('desk_3', -6.6, -0.6), desk('desk_4', 5.6, -2), desk('desk_5', -6.4, -16.6), desk('desk_6', 5.4, -18), desk('desk_7', -6.4, -15.6, 1), desk('desk_8', 6.4, -14.4, 1), desk('desk_9', 12, 1, 2), desk('desk_10', -12.3, 3, 2), desk('desk_11', -7, -15.6, 3), desk('desk_12', 6, -14.6, 3),
      files('files_1', -14.6, -13.8, -8, -1), files('files_2', 13.8, 14.6, 2, 9), files('files_3', -12.4, -5, -23.6, -22.8), files('files_4', 5, 12.4, -23.6, -22.8), files('files_5', -13, -4, -23.6, -22.8, 1), files('files_6', 4, 13, -23.6, -22.8, 1),
    ],
    markers: [
      omk('office_start', 'spawn', 0, 20), omk('cp_lobby', 'checkpoint', 0, 20), omk('cp_lobby_mid', 'checkpoint', 6.2, -21.9, 2), omk('gate_lobby', 'objective', 0, -22.4, 3), ...feet(hoists, H),
      ...stopsOf('a', [[0, 'on', 0, -5.6, 0], [1, 'both', 0, -10.4, 180], [2, 'both', 0, -10.4, 180], [3, 'off', 0, -10.4, 180], [0, 'on', -2.7, -7.2, 0, 'weight'], [3, 'off', -2.7, -10.4, 180, 'weight']]),
      ...ofoes('lobby', [[-7.4, 9], [8, 7.6], [0, 5.2], [-3, 0.4], [6.4, -5.4], [-9.6, -13.4], [8.6, -14.4], [0, -19]]), ...underCar('lobby_under', a), ...ofoes('lobby_up', [[-12.3, 6, 1], [12, -2, 1], [-4, -12, 1], [4, -19, 1], [-12.3, -2, 2], [11.8, -8, 2], [-6, -21.8, 2]]), ...ofoes('lobby_top', [[-6, -12.6, 3], [6, -12, 3], [0, -16.4, 3], [-12.3, -1, 3], [12.3, 0, 3]]), omk('lobby_heavy', 'enemy', -1, -15.6, 0, 180), omk('lobby_heavy_2', 'enemy', 0, -18.6, 3, 180),
      ...hatches('lobby', [[-13, 21.4], [13, 19], [-12.8, 11], [12.8, -12], [-12.6, -14, 1], [12.8, -16, 2]]), ...drops('lobby', H, [[-5, 11.6], [6.8, 11.4], [0, 1.6], [-8.6, -13, 3]]), mk('lobby_air_1', 'air', -4, HD + 9, 6), mk('lobby_air_2', 'air', 5, HD + 10, 2),
      ...kegs('lo', [[-8.4, 5.6], [8.2, -9.2], [-3.6, -13], [12.4, 5.4, 1]]), ...opickups('lo', [[-14, 9], [14, -6], [13.8, -12, 1], [-13.8, -8, 3]], [[14, 16], [-13.8, -21, 1], [13.8, -4, 2]]),
      mk('clock_lobby', 'fx', 0, HD + 14.2, -23.5), ...lamps([[-5, 13, 12], [5, 13, 12], [-5, 13, 1], [5, 13, 1], [-6, 3.3, -16], [6, 3.3, -16], [0, 7.3, -18], [-6, 15, -16], [6, 15, -16], [-12.3, 3.3, 2], [12.3, 3.3, 2], [-12.3, 7.3, -2], [12.3, 7.3, -2]]), cam('cam_lobby', 9, 10.4, 21, [-2, 4, -8]), cam('cam_lobby_2', -7, 1.7, 14, [0, 7, -8]),
    ],
  };
};

// ───────────────────────────── RECORDS: filing towers three storeys high, rolling stacks across the floor, two hoists. The lesson: the counterweight.
// Hoist `b` at the back on the left goes to both galleries. Hoist `c` in front is the lock on the top one: its car only runs between the first and the second gallery and its weight hangs a storey higher, so that
// the weight waits at the first gallery while the car is at the second. Drop that car and the weight goes to the third. Slow (2 m/s), or a jump off it while it rises would reach the top as well.
const records = () => {
  const L = 64, W = 30, H = 16, b = hoist('b', -8.9, 18, [0, 1, 2], [-0.4, -2.5], { open: ['l', 'r'] }), c = hoist('c', 1.4, -20.5, [1, 2], [-2.7, -0.7], { top: 3, speed: 2, dwell: 3, open: ['f'] }), hoists = [b, c], Q = 0.3, RH = 3.2;
  /** A bank of rolling stacks from z0 to z1 with a roof over it: [back wall 0.2][stack 2.2][aisle 2.2] three times. The gap a stack leaves behind it is shut by the back wall, the two gables and the roof, so nobody can get in there. */
  const bank = (id, dir, z0, z1) => [0, 1, 2].flatMap((i) => { const x = dir * (-7 + 4.6 * i), at = (p, q) => [Math.min(x + dir * p, x + dir * q), Math.max(x + dir * p, x + dir * q)], n = `${id}${i + 1}`; return [files(`back_${n}`, ...at(0, 0.2), z0, z1, 0, RH), files(`gable_${n}_a`, ...at(0.2, 2.4), z0, z0 + Q, 0, RH), files(`gable_${n}_b`, ...at(0.2, 2.4), z1 - Q, z1, 0, RH), span(`stack_${n}`, 'stack', ...at(0.2, 2.4), HD, HD + RH - 0.04, z0 + Q, z1 - Q, dyn({ ...PAPER, aisle: `aisle_${n}`, dir, stroke: 2.15 }))]; }).concat(span(`roof_${id}`, 'cabinet', -7 * dir, 6.8 * dir, HD + RH, HD + RH + 0.3, z0, z1, { ...PAPER, part: 'roof' }));
  const aisles = (id, dir, z0, z1) => [0, 1, 2].map((i) => omk(`aisle_${id}${i + 1}`, 'aisle', dir * (-7 + 4.6 * i + 3.5), (z0 + z1) / 2, 0, 0, { stack: `stack_${id}${i + 1}`, w: 2.2, l: z1 - z0 }));
  return {
    id: 'records', name: 'Records', size: [W, HD, L], hoists, climb: 2,
    colliders: [
      flat('floor', -15, 15, -32, 32, 'lino'), ...hall(W, L, H, { win: [27, 20, 13, 6, -1, -8, -15, -26], gate: ['hall_door', 3] }), ...frames(hoists, H), ...wrecks(3),
      // First gallery: sides and front. Steps: at the back on the right, and up from the front floor.
      ...gallery('g1_l', -14.6, -10.4, -22, 26, 1, { r: [[16.5, 19.5]], b: [] }), ...gallery('g1_r', 10.4, 14.6, -22, 26, 1, { l: [], b: [[11.6, 13.4]] }), ...gallery('g1_f', -14.6, 14.6, -31.6, -22, 1, { b: [[-14.6, -10.4], [-2.4, 2.9], [6.6, 8.4], [10.4, 14.6]] }),
      slope('ladder_1', 'ladder', 12.5, 1.8, 30.5, lv(0), 26, lv(1), WOOD), slope('ladder_3', 'ladder', 7.5, 1.8, -17.5, lv(0), -22, lv(1), WOOD), slope('ladder_2', 'ladder', 13.6, 1.8, 8.5, lv(1), 4, lv(2), WOOD),
      // Second: the left side all along, the right side from the steps forwards, a bridge between them over the middle lane, and the front behind glass.
      ...gallery('g2_l', -14.6, -10.4, -22, 26, 2, { r: [[-22, -17], [-0.5, 2.5], [14.7, 19.5]], b: [] }), ...gallery('g2_r', 10.4, 14.6, -22, 4, 2, { l: [[-22, -17], [-0.5, 2.5]], b: [[12.7, 14.5]] }), ...gallery('g2_x', -10.4, 10.4, -0.5, 2.5, 2, { b: [], f: [] }), ...gallery('g2_f', -14.6, 14.6, -31.6, -22, 2),
      screen('screen_1', -10.4, -2.4, -22.07, -22.07, 2), screen('screen_2', 2.9, 10.4, -22.07, -22.07, 2), screen('screen_3', -10.47, -10.47, -22, -17, 2), screen('screen_4', 10.47, 10.47, -22, -17, 2),
      // Top: the front, with the door. Open only where the weight arrives.
      ...gallery('g3_f', -14.6, 14.6, -31.6, -22, 3, { b: [[-14.6, -10.4], [-2.4, -0.2], [10.4, 14.6]] }), ...gallery('g3_l', -14.6, -10.4, -22, -12, 3, { r: [], b: [] }), ...gallery('g3_r', 10.4, 14.6, -22, -12, 3, { l: [], b: [] }),
      // Two banks of rolling stacks between towers. The passage under the gallery is open on the left of the first and on the right of the second: the long way round.
      ...bank('a', 1, 4.5, 10.5), ...bank('b', -1, -10.5, -4.5), files('tower_1', -10.4, -7, 4.5, 10.5, 0, 12), files('tower_2', 6.8, 10.4, 4.5, 10.5, 0, 12), files('tower_3', 7, 10.4, -10.5, -4.5, 0, 12), files('tower_4', -10.4, -6.8, -10.5, -4.5, 0, 12), files('files_1', 10.4, 14.6, 6.6, 8.4), files('files_2', -14.6, -10.4, -8.4, -6.6),
      files('tower_5', -8.6, -6.2, -19, -14.6, 0, 12), files('files_3', -14.6, -13.8, -20, -12), files('files_4', 13.8, 14.6, 12, 22), files('files_5', -12, -5, -31.6, -30.8), files('files_6', 5, 12, -31.6, -30.8), files('files_7', -13, -4, -31.6, -30.8, 1), files('files_8', 4, 13, -31.6, -30.8, 1), files('files_9', -14.6, -13.8, 6, 14, 1), files('files_10', 5, 13, -31.6, -30.8, 2),
      ...[[-10, 24], [10, 24], [10, 14]].map(([x, z], i) => column(`column_${i + 1}`, x, z, HD + H)), column('post_1', -6, -24.6, lv(1) - SLAB), column('post_2', 4.6, -24.6, lv(1) - SLAB),
      counter('counter_1', 0, 22.6, 6, 0.9), desk('desk_1', -4.6, 16.4), desk('desk_2', 5.4, 17.6), desk('desk_3', 3, 13.4, 0, true), desk('desk_4', -4.4, 0.4), desk('desk_5', 4.2, -0.6), desk('desk_6', -1.8, -15.6), desk('desk_7', 5, -14, 0, true), desk('desk_8', 11.6, -17.6), desk('desk_9', -4, -27.4), desk('desk_10', 7, -27.6),
      desk('desk_11', -11.8, 3.4, 1, true), desk('desk_12', 11.6, -6, 1, true), desk('desk_13', -6, -26, 1), desk('desk_14', 6.4, -27, 1), desk('desk_15', -11.8, 8, 2, true), desk('desk_16', -6, -27, 3), desk('desk_17', 5.4, -26.4, 3),
    ],
    markers: [
      omk('cp_records', 'checkpoint', 0, 28.4), omk('cp_records_mid', 'checkpoint', 1.6, -12.6), omk('gate_records', 'objective', 0, -30.4, 3), ...feet(hoists, H), ...aisles('a', 1, 4.5, 10.5), ...aisles('b', -1, -10.5, -4.5),
      ...stopsOf('b', [[0, 'on', -6.5, 18, 90], [1, 'both', -11.3, 18, -90], [2, 'off', -11.3, 18, -90], [0, 'on', -9.3, 14.1, 0, 'weight'], [2, 'off', -11.3, 15.5, -90, 'weight']]), ...stopsOf('c', [[1, 'both', 1.4, -22.9, 180], [2, 'both', 1.4, -22.9, 180], [1, 'on', -1.3, -22.9, 180, 'weight'], [3, 'off', -1.3, -22.9, 180, 'weight']]),
      ...ofoes('records', [[-6, 13.4], [7.4, 20], [-1, 20.6], [0.4, 14.6], [-12.4, 12], [-7.4, 2.4], [0, 2.8], [7.6, 1.6], [2, -2.6], [12.4, -3]]), ...ofoes('records_up', [[-12.4, 11, 1], [-12.2, -4, 1], [12.4, 14, 1], [12.4, -11, 1], [0, 1, 2], [-12.4, 6, 2], [12.2, -7, 2], [-12.4, -14, 2]]), ...ofoes('records_big', [[-3.4, -13.2], [7.8, -13], [-4.4, -20], [5, -18.4], [11.8, -14.4], [-11.6, -16], [-8, -27.6], [2, -27.6], [10.6, -26.4], [-3.6, -24, 1], [10, -24.6, 1]]), ...underCar('records_under', c), ...ofoes('records_top', [[-7, -24, 3], [7, -24.2, 3], [0, -27.4, 3], [-12.4, -16, 3], [12.4, -15, 3]]),
      omk('records_heavy', 'enemy', -0.4, -17.5, 0, 180), omk('records_heavy_2', 'enemy', 0, 0.8, 0, 180), omk('records_heavy_3', 'enemy', 2, -26.4, 3, 180),
      ...hatches('records', [[-13, 29], [6.8, 29], [-13, 1.8], [12.8, -13], [-12.6, -29], [12.8, -29.4], [-12.6, 20, 1], [12.4, -18, 2]]), ...drops('records', H, [[-2, 18.6], [6, 13.6], [4, -17], [-3.6, -18], [-7.4, -28.6, 3]]), mk('records_air_1', 'air', 2, HD + 9, 18), mk('records_air_2', 'air', 4, HD + 11, -13),
      ...kegs('re', [[8.6, 26.4], [-5.4, 26.6], [-9, -1.6], [8.6, -2.8], [-10.4, -24.4], [10, -20.4]]), ...opickups('re', [[-14, 23], [14, -1.6], [9.6, -29.6], [-14, 23, 1], [13.8, -26, 3]], [[13.8, 10], [-14, -10], [-13.8, -30, 1], [13.8, 1, 2]]),
      mk('clock_records', 'fx', 0, HD + 15.2, -31.5), ...lamps([[0, 13, 22], [0, 13, 13], [-3.6, 13, -14], [6, 13, -16], [-2.4, 6.6, 1], [5, 6.6, 1], [-6, 3.3, -27], [6, 3.3, -27], [-6, 7.3, -27], [6, 7.3, -27], [-6, 15, -27], [6, 15, -27], [-12.5, 3.3, 14], [12.5, 3.3, 14], [-12.5, 7.3, -6], [12.5, 7.3, -6]]), cam('cam_records', 8, 10.6, 29, [-2, 2, 4]), cam('cam_records_2', 9, 2.4, -12.6, [0, 7, -21]),
    ],
  };
};

// ───────────────────────────── COUNTING: the Counting House. Four storeys round an open well: the biggest fight.
// The paternoster `d` in the middle calls at a bridge on every level but the top one. From there it is hoist `e` (right, in front) or the weight of `f` (left, at the back), which goes from the floor to the top in just over a second.
const counting = () => {
  const L = 64, W = 34, H = 20.4, d = paternoster('d', -1, 0, 3), e = hoist('e', 9, -17, [0, 1, 2, 3, 4], [0.4, 2.5], { open: ['l', 'r'] }), f = hoist('f', -9, 12, [0, 1, 2, 4], [-0.4, -2.5], { open: ['l', 'r'] }), hoists = [d, e, f], X = 10.5, O = 16.6, E = [-18.5, -15.5], F = [10.5, 13.5], B = [-4.1, -1.1];
  const bridge = (n) => gallery(`g${n}_x`, -X, X, B[0], B[1], n, { b: [[-2.1, 2.1]], f: [] });
  return {
    id: 'counting', name: 'Counting House', size: [W, HD, L], hoists, climb: 3,
    colliders: [
      flat('floor', -17, 17, -32, 32, 'lino'), ...hall(W, L, H, { win: [27, 20, 13, 6, -1, -8, -15, -22, -28], gate: ['board_door', 4] }), ...frames(hoists, H), ...wrecks(3),
      ...gallery('g1_l', -O, -X, -24, 24, 1, { r: [B, F] }), ...gallery('g1_r', X, O, -24, 24, 1, { l: [E, B] }), ...gallery('g1_f', -O, O, -31.6, -24, 1, { b: [[-O, -X], [X, O]] }), ...gallery('g1_b', -O, O, 24, 31.6, 1, { f: [[-O, -X], [6.1, 7.9], [X, O]] }), ...bridge(1),
      ...gallery('g2_l', -O, -X, -24, 20, 2, { r: [B, F], b: [] }), ...gallery('g2_r', X, O, -24, 10, 2, { l: [E, B], b: [[14.7, 16.5]] }), ...gallery('g2_f', -O, O, -31.6, -24, 2, { b: [[-O, -X], [X, O]] }), ...bridge(2),
      ...gallery('g3_l', -O, -X, -24, -0.5, 3, { r: [B], b: [[-16.5, -14.7]] }), ...gallery('g3_r', X, O, -24, 6, 3, { l: [[-24, -1.1]], b: [] }), ...gallery('g3_f', -O, O, -31.6, -24, 3, { b: [[-O, -X], [4, O]] }), ...bridge(3), screen('screen_1', 10.57, 10.57, -24, -18.5, 3), screen('screen_2', 10.57, 10.57, -15.5, -4.1, 3), screen('screen_3', 4, 10.5, -24.07, -24.07, 3),
      ...gallery('g4_l', -O, -X, -24, 20, 4, { r: [[8.7, 13.5]], b: [] }), ...gallery('g4_r', X, O, -24, 6, 4, { l: [[-18.5, -13.7]], b: [] }), ...gallery('g4_f', -O, O, -31.6, -24, 4, { b: [[-O, -X], [X, O]] }),
      slope('ladder_1', 'ladder', 7, 1.8, 19.5, lv(0), 24, lv(1), WOOD), slope('ladder_2', 'ladder', 15.6, 1.8, 14.5, lv(1), 10, lv(2), WOOD), slope('ladder_3', 'ladder', -15.6, 1.8, 4, lv(2), -0.5, lv(3), WOOD),
      ...[[-10.15, 18.4], [10.15, 18.4], [-10.15, 5], [10.15, 5], [-10.15, -8], [10.15, -8], [-10.15, -19], [10.15, -21.6]].map(([x, z], i) => column(`column_${i + 1}`, x, z, HD + H)), column('post_1', -5, 25.4, lv(1) - SLAB), column('post_2', 5, 25.4, lv(1) - SLAB), column('post_3', -5, -25.4, lv(1) - SLAB), column('post_4', 5, -25.4, lv(1) - SLAB),
      // Ranks of desks on the floor, a counter across the back, and a few on every gallery.
      counter('counter_1', -5.6, 21, 6, 0.9), counter('counter_2', 0.4, -13.4, 5, 0.9), ...[[-4.4, 15.6], [0, 15.6], [4.4, 15.6], [-4.4, 10], [0, 10], [4.4, 10], [-5, -8], [5, -8], [-5.4, -14.4], [-5, -20.4], [0, -20.4], [5, -21]].map(([x, z], i) => desk(`desk_${i + 1}`, x, z)),
      desk('desk_13', 14, 20, 0, true), desk('desk_14', -14, 6), desk('desk_15', 14.2, -6), desk('desk_16', -14, -20), desk('desk_17', -13.4, 15, 1), desk('desk_18', -13.4, -10, 1), desk('desk_19', 13, 4, 1), desk('desk_20', 13.4, -12, 1), desk('desk_21', 0, -28, 1), desk('desk_22', -13.4, 8, 2), desk('desk_23', -13.4, -13, 2), desk('desk_24', 13, 2.6, 2), desk('desk_25', 3, -28, 2), desk('desk_26', -13.4, -14, 3), desk('desk_27', 13.6, 2.4, 3), desk('desk_28', -4, -28, 3), desk('desk_29', -13.6, 0, 4), desk('desk_30', 13.6, -4, 4), desk('desk_31', -6, -28, 4), desk('desk_32', 6, -28, 4),
      files('files_1', -16.6, -15.8, -16, -4), files('files_2', 15.8, 16.6, -20, -10), files('files_3', -13, -5, -31.6, -30.8), files('files_4', 5, 13, -31.6, -30.8), files('files_5', -14, -6, -31.6, -30.8, 1), files('files_6', 6, 14, -31.6, -30.8, 1), files('files_7', -14, -6, -31.6, -30.8, 2), files('files_8', 6, 14, -31.6, -30.8, 3), files('files_9', -14, -5, 30.8, 31.6, 1), files('files_10', 5, 14, 30.8, 31.6, 1), files('files_11', 15.8, 16.6, -22, -12, 2),
    ],
    markers: [
      omk('cp_counting', 'checkpoint', 0, 28), omk('cp_counting_mid', 'checkpoint', -13.4, -21, 2), omk('cp_counting_big', 'checkpoint', -13.4, -21, 3), omk('gate_counting', 'objective', 0, -30.4, 4), ...feet(hoists, H),
      ...stopsOf('d', [[0, 'on', -1, 1.9, 180], [1, 'both', -1, -1.9, 0], [2, 'both', -1, -1.9, 0], [3, 'off', -1, -1.9, 0]]), omk('stop_d_down3', 'stop', 1, -1.9, 3, 0, { hoist: 'd', ride: 'on', side: 'car', level: 3, down: true }), omk('stop_d_down0', 'stop', 1, 1.9, 0, 180, { hoist: 'd', ride: 'off', side: 'car', level: 0, down: true }),
      ...stopsOf('e', [[0, 'on', 6.6, -17, -90], [1, 'both', 11.4, -17, 90], [2, 'both', 11.4, -17, 90], [3, 'both', 11.4, -17, 90], [4, 'off', 11.4, -17, 90], [0, 'on', 9.4, -13.1, 0, 'weight'], [4, 'off', 11.4, -14.5, 90, 'weight']]), ...stopsOf('f', [[0, 'on', -6.6, 12, 90], [1, 'both', -11.4, 12, -90], [2, 'both', -11.4, 12, -90], [4, 'off', -11.4, 12, -90], [0, 'on', -9.4, 8.1, 0, 'weight'], [4, 'off', -11.4, 9.5, -90, 'weight']]),
      ...ofoes('counting', [[-2.2, 13], [2.4, 12.8], [7.6, 9], [-6.8, 5.6], [5, 4], [-3, -6], [3, -10.6], [-7.6, -17.4], [2.6, -17.8], [13.8, 9], [-13.6, -1], [0, -27.6]]), ...ofoes('counting_up', [[-13.4, 20, 1], [13.4, 8, 1], [6, -2.8, 1], [-13.4, -5.6, 1], [13.6, -20, 1], [-4, -27, 1], [-13.4, 4.6, 2], [-6, -2.8, 2], [13.2, -5, 2], [13.2, -21, 2], [6.4, -27, 2]]), ...ofoes('counting_big', [[6, -2.8, 3], [-13.4, -8, 3], [13.4, -8, 3], [13.4, 4.2, 3], [0, -27, 3], [-8.6, -26.6, 3], [-13.4, 3.4, 4], [-13.4, -12, 4], [13.4, -10, 4], [13.4, 2, 4], [-3, -26, 4], [3, -26, 4]]), ...underCar('counting_under', e), ...underCar('counting_under_f', f),
      omk('counting_heavy', 'enemy', 0, -23.6, 0, 180), omk('counting_heavy_2', 'enemy', 13.4, -2.6, 2, 180), omk('counting_heavy_3', 'enemy', 0, -28.4, 4, 180),
      ...hatches('counting', [[-13.4, 27.4], [13.4, 27.4], [13.6, -26], [-13.6, -27], [-13.6, 22, 1], [14, -14, 2], [-13.2, -11, 3], [13.6, -14, 3]]), ...drops('counting', H, [[-7, 17.6], [6.8, 14], [-2.6, -10.8], [6.8, -10.6], [-13.4, 16, 4], [13.4, -21, 4]]), mk('counting_air_1', 'air', -5, HD + 11, 7), mk('counting_air_2', 'air', 5, HD + 13, -9), mk('counting_air_3', 'air', 0, HD + 16, 14),
      ...kegs('co', [[9, 22], [-13.8, 11], [7.4, -5.4], [-8, -11], [14, -26, 1], [-13.6, -16, 2]]), ...opickups('co', [[-16, 18], [16, 2], [-16, -2, 1], [16, -2, 2], [-16, -28, 3], [16, 4, 4]], [[16, 24], [-16, -25], [16, -26, 1], [-16, 17, 2], [16, -9, 3]]),
      mk('clock_counting', 'fx', 0, HD + 19.4, -31.5), ...lamps([[-4, 17, 14], [4, 17, 14], [-4, 17, -10], [4, 17, -10], [0, 17, -20], ...[1, 2, 3, 4].flatMap((n) => [[-13.5, ST * n - 0.7, n === 3 ? -4 : 12], [-13.5, ST * n - 0.7, -14], [13.5, ST * n - 0.7, 0], [13.5, ST * n - 0.7, -20], [0, ST * n - 0.7, -28]]), [-13.5, 19.6, 6], [13.5, 19.6, -8], [0, 19.6, -28]]), cam('cam_counting', -8.6, 14.6, 22, [3, 3, -8]), cam('cam_counting_2', 6, 1.7, 18, [-1, 8, 0]),
    ],
  };
};

// ───────────────────────────── BOARDROOM: the Chairman's arena, 44 m wide. The left side is the right side in a mirror.
// The floor either side of the table is a grid of bays that rise and sink; everything else of it stays. Galleries at +4 along both walls, a box above each at +8. Hoists g and h belong to a gallery, j stands before the dais.
// A governor stands in the pit of each, so their cars stay above it (+4 and +8). The way up is the weight: it comes down to the floor when its car is at the top, and goes up to the gallery by itself, or to the box when the car is dropped.
const boardroom = () => {
  const L = 76, W = 44, H = 14, G = 16, O = 21.6, IN = 3.6, OUT = 12.8, Z0 = -14, Z1 = 22, rows = 6, D5 = 2.4;
  const hoists = [hoist('g', -14.5, 2, [1, 2], [-0.4, 2.5], { open: ['l'] }), hoist('h', 14.5, 2, [1, 2], [0.4, 2.5], { open: ['r'] }), hoist('j', 0, -21.5, [1, 2], [-2.7, 0], { open: ['b'] })];
  const both = (fn) => [...fn('l', -1), ...fn('r', 1)], X = (s, a, b) => (s < 0 ? [-Math.max(a, b), -Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)]), LANES = [19, 11, -6, -12];
  return {
    id: 'boardroom', name: 'The Boardroom', size: [W, HD, L], hoists, climb: 0, bays: { rows, x: [IN, (IN + OUT) / 2, OUT], z: [Z0, Z1] }, lanes: LANES,
    colliders: [
      flat('floor', -22, 22, Z1, 38, 'carpet', D5), flat('floor_front', -22, 22, -38, Z0, 'carpet', D5), flat('floor_mid', -IN, IN, Z0, Z1, 'carpet', D5), ...both((k, s) => [flat(`floor_${k}`, ...X(s, OUT, 22), Z0, Z1, 'carpet', D5)]), ...hall(W, L, H, { win: [32, 26, 20, 14, 8, 2, -4, -10, -16, -22], wy: [1.4, 12.4] }), ...frames(hoists, H), ...wrecks(3),
      /* bay_<l|r><row 1..6 from the rear><a inner | b outer> */ ...both((k, s) => Array.from({ length: rows }, (_, i) => i).flatMap((i) => { const h = (Z1 - Z0) / rows, z = Z1 - h * i, mid = (IN + OUT) / 2; return [['a', IN, mid], ['b', mid, OUT]].map(([c, a, b]) => span(`bay_${k}${i + 1}${c}`, 'bay', ...X(s, a, b), HD - BAY.thick, HD, z - h, z, dyn({ surface: 'carpet', row: i + 1, side: k }))); })),
      /* drawer_<l|r><1..4>: flush with the wall when shut. It comes out to |x| = lane, always from the wall: lengthen the box, do not carry it off */ ...both((k, s) => LANES.map((z, i) => span(`drawer_${k}${i + 1}`, 'drawer', ...X(s, O - 0.3, O), HD + 0.02, HD + 2.02, z - 1, z + 1, dyn({ ...PAPER, lane: s * 4.2 })))),
      ...both((k, s) => [
        ...gallery(`g1_${k}`, ...X(s, G, O), -24, 30, 1, { [s < 0 ? 'r' : 'l']: [[0.5, 5.3]], b: [], f: [] }), ...gallery(`box_${k}`, ...X(s, G, O), -2, 8, 2, { [s < 0 ? 'r' : 'l']: [[0.5, 5.3]], b: [], f: [] }),
        ...[28, 23, 15.4, 7.6, -1.6, -9, -16, -22.4].map((z, i) => column(`post_${k}${i + 1}`, s * 16.6, z, lv(1) - SLAB, 0, 0.6)), column(`column_${k}1`, s * 9, 30, HD + H, 0, 1), column(`column_${k}2`, s * 11, -20, HD + H, 0, 1),
        desk(`desk_${k}1`, s * 19, 25.6), desk(`desk_${k}2`, s * 19, -17.4), desk(`desk_${k}3`, s * 6.4, -17.6), counter(`counter_${k}1`, s * 5.4, 27, 4, 0.9), desk(`desk_${k}4`, s * 18.6, 16, 1), desk(`desk_${k}5`, s * 18.6, -13, 1), files(`files_${k}1`, ...X(s, O - 0.8, O), 22, 29.8, 0, ST - SLAB),
      ]),
      // The table: two halves that can slide apart, and the Chairman's end, which stays, with the gavel's block on it.
      span('table_l', 'table', -2.4, 0, HD, HD + 1, -12.9, 20.6, dyn(WOOD)), span('table_r', 'table', 0, 2.4, HD, HD + 1, -12.9, 20.6, dyn(WOOD)), span('table_head', 'table', -2.4, 2.4, HD, HD + 1, -17, -13, WOOD), span('gavel_block', 'gavel', -0.3, 0.3, HD + 1, HD + 1.2, -16.6, -16, WOOD),
      span('dais', 'dais', -9, 9, HD, HD + 1, -37.6, -26, WOOD), span('dais_step_1', 'dais', -9, 9, HD, HD + 0.68, -26, -25.3, WOOD), span('dais_step_2', 'dais', -9, 9, HD, HD + 0.34, -25.3, -24.6, WOOD), span('chair', 'chair', -2.6, 2.6, HD + 1, HD + 10, -35.6, -30.4, WOOD),
    ],
    markers: [
      omk('cp_boardroom', 'checkpoint', 0, 34.6), omk('cp_chairman', 'checkpoint', 0, 24.4), omk('gavel', 'objective', 0, -18.2, 0, 180), ...feet(hoists, H), ...hoists.map((s) => mk(`governor_${s.id}`, 'governor', s.x, HD, s.z, 0, { hoist: s.id })),
      mk('chairman_home', 'rail', 0, HD + 1, -33, 180), mk('chairman_eye', 'camera', 0, HD + 8.4, -30.2, 180), mk('chairman_seal', 'fx', 0, HD + 6.6, -30.4, 180), ...both((k, s) => [mk(`hand_rail_${k}_a`, 'rail', s * 8.2, HD + 12.8, 26), mk(`hand_rail_${k}_b`, 'rail', s * 8.2, HD + 12.8, -24)]),
      ...stopsOf('g', [[0, 'on', -14.9, 6.2, 0, 'weight'], [1, 'off', -16.8, 4.5, -90, 'weight'], [2, 'off', -16.8, 4.5, -90, 'weight'], [1, 'on', -16.8, 2, 90], [2, 'off', -16.8, 2, -90]]), ...stopsOf('h', [[0, 'on', 14.9, 6.2, 0, 'weight'], [1, 'off', 16.8, 4.5, 90, 'weight'], [2, 'off', 16.8, 4.5, 90, 'weight'], [1, 'on', 16.8, 2, -90], [2, 'off', 16.8, 2, 90]]), ...stopsOf('j', [[0, 'on', -2.7, -19.8, 0, 'weight']]),
      ...ofoes('board', [[-19, 22], [19, 22], [-14.6, 30], [14.6, 30], [-7, -22.6], [7, -22.6], [-19, -20.6], [19, -20.6], [-14.6, -10], [14.6, -10]]), ...ofoes('board_up', [[-18.8, 21, 1], [18.8, 21, 1], [-18.8, -4, 1], [18.8, -4, 1], [-18.8, -19, 1], [18.8, -19, 1], [-19, 6, 2], [19, 6, 2]]), omk('board_heavy', 'enemy', -15, -20, 0, 180), omk('board_heavy_2', 'enemy', 15, -20, 0, 180),
      ...hatches('board', [[-19.6, 8.4], [19.6, 8.4], [-19.6, -3.4], [19.6, -3.4], [-19.4, 27, 1], [19.4, 27, 1]]), ...drops('board', H, [[-13, 27], [13, 27], [-14.4, -17], [14.4, -17], [-18.8, 12, 1], [18.8, 12, 1]]), mk('board_air_1', 'air', -11, HD + 9, 12), mk('board_air_2', 'air', 11, HD + 9, -6),
      ...opickups('bo', [[-20.6, 13.4], [20.6, 13.4], [-20.6, -21], [20.6, -21], [-20.8, 26, 1], [20.8, -21, 1]], [[-20.6, -9], [20.6, -9], [20.8, 26, 1], [-20.8, -21, 1], [-20.8, 0, 2], [20.8, 0, 2]]),
      mk('clock_boardroom', 'fx', 0, HD + 12.2, 37.5, 180), ...lamps([[-6, 11, 24], [6, 11, 24], [-6, 11, 12], [6, 11, 12], [-6, 11, 0], [6, 11, 0], [-6, 11, -12], [6, 11, -12], ...[22, 8, -6, -18].flatMap((z) => [[-19, 3.3, z], [19, 3.3, z]])]), cam('cam_boardroom', 12, 6.6, 33, [-1, 3, -20]), cam('cam_boardroom_2', -7, 1.7, 20, [0, 6, -32]),
    ],
  };
};

// ───────────────────────────── Part six: Number One Pit. A salt mine in four districts, each a platform of its own that stands lower than the last. See section 18 of docs/ARCHITECTURE.md.
// Every district is written in its own frame with its LOWEST floor at PD (level 0; levels are ST = 4 m, as in the tower): one comes in at level `in` and leaves at level 0. `at[1]` (DEPTH) stacks them so that the bottom of
// the pit is still above the salt (world y 0): nothing in the game is ever below it. The solid salt is `rib`, a floor is a `deck` down to y 0, and whatever is walked on higher up without being on the way in is a `bench`.
// What the player can do decides the numbers, as before: 3.15 m up off the floor, 3.75 m off a belt, but 4.3 m off a tub. So nothing one can stand on (over 0.84 m) is within 8 m of a bench that belongs to a heap: only low cribs,
// or cribs up to the roof. `climb` lists those benches and the side ('b' +z, 'f' -z, 'l', 'r') they are open on; tests/pit.layout.test.js measures it.
// New collider kinds: 'rib', 'roof' (as before), 'pillar' (`salt`, `robbed` 0..1), 'bench', 'prop' (dynamic, `bay`), 'fall' (dynamic, pooled, disabled; `bay` if it belongs to one, `road`, `keep`), 'belt' (`belt`, `along`: unit [x, z]),
// 'flaps' (not solid), 'bulkhead' (`part`: 'wall' | 'lintel' | 'sill'), 'breaker' (not solid, `belt`), 'tub' (1.15 m), 'crib' (`part`: 'low' 0.8 m, or up to the roof), 'arch', 'duct' (neither is solid), 'switchbox' (`belt`), 'lampbox', 'lamprack',
// 'pump', 'chock' (`part: 'cowl'` is dynamic), 'shearer' (dynamic, disabled), 'cagegate' (dynamic), 'bellpull'. The walls of the shaft are ribs with `part: 'shaft'`.
// New marker types: 'plate' (`prop`, `bay`), 'switch' (`belt`), 'main', 'ride' (`belt`, `ride`), 'heap' (`bay`, `to`), 'portal' (`belt`, `dir`), 'belt' (where a robot is put that rides in: `belt`, `dir`), 'rail'.
// `bays`: {id, kind, rect: [x0, z0, x1, z1], floor, roof, props, keep?, bench?, bare?}. `bare`: it leaves no fall (the machine eats it).
// `belts`: {id, pts: [[x, z], ...], y (top), w, speed, dir, enter?, end, switch}. dir 1 runs from pts[0] to the last point; `dir` is what it does when it is switched on. **A breaker is always at the last point, and that is also where robots ride in**
// (dir -1): reversed under them, the belt takes them back into it. Only `e` has none: its robots come in at pts[0].
// `main`: {on, box}: the lighting main at the start of the chapter, and whether there is a box for it.
export const PD = 0.4;    // lowest floor of every district, in its own frame
/** How far each district stands above the salt: at[1] of its platform. The floor one comes in on is DEPTH + PD + in * ST. */
export const DEPTH = { landing: 4 * ST, beltroad: 2 * ST, rooms: 0, face: 0 };
/** Belts: width, top above the floor, free space beside and above whoever rides (`head`: under an air door one rides standing), run: seconds from standing to full speed, breaker: how much of the end it takes, bite: what it does to the player. */
export const BELT = { w: 1.8, top: 0.6, clear: 0.6, head: 2.1, speed: 5, run: 1, breaker: 1.6, bite: 60 };
/** Bays and falls. warn/warnBy: seconds between the plate and the fall, by the player and by anybody else; drop: the fall itself; heap: [radius, height, seconds]; road: seconds shut; slump: seconds to go; most: loose heaps at a time. */
export const ROOF = { warn: 0.7, warnBy: 1.6, drop: 0.3, heap: [1.8, 1.7, 30], road: 12, slump: 2, most: 4, robots: 260, player: 35, plate: 1.3 };
/** The cage (lift_1): where it stands in `landing` (local x, z), level of the station, metres it is wound, half the inside of the shaft. */
export const CAGE = { id: 'lift_1', x: 0, z: 21.7, level: 1, rise: 36, half: 1.3 };
const SALT = { surface: 'rocksalt' }, IRON = { surface: 'metal' }, TIMBER = { surface: 'wood' }, off = (o = {}) => ({ ...o, solid: false });
const rib = (name, x0, x1, y0, y1, z0, z1, o = {}) => span(name, 'rib', x0, x1, y0, y1, z0, z1, { ...SALT, ...o });
const roofed = (name, x0, x1, y, z0, z1, y1 = y + 0.6) => span(name, 'roof', x0, x1, y, y1, z0, z1, SALT);
/** Solid ground up to level n. */
const seam = (name, x0, x1, n, z0, z1, kind = 'deck') => span(name, kind, x0, x1, 0, lv(n), z0, z1, { ...SALT, level: n });
const saltPillar = (name, x, z, h, robbed = 0, w = 5) => span(name, 'pillar', x - w / 2, x + w / 2, PD, h, z - w / 2, z + w / 2, { ...SALT, salt: true, robbed });
const tub = (name, x, z, n = 0, turn = false) => oon(name, 'tub', x, z, turn ? 2.1 : 1.2, 1.15, turn ? 1.2 : 2.1, n, IRON);
/** A stack of timber: up to the roof (h = its height), or a low one to crouch behind. */
const crib = (name, x, z, n, h) => oon(name, 'crib', x, z, 1.3, h, 1.3, n, TIMBER), low = (name, x, z, n = 0, turn = false) => oon(name, 'crib', x, z, turn ? 1.1 : 2.4, 0.8, turn ? 2.4 : 1.1, n, { ...TIMBER, part: 'low' });
/** Steel arch over a road, for the art. */
const arch = (name, x0, x1, n, z, h = ST) => span(name, 'arch', x0, x1, lv(n), lv(n) + h, z - 0.1, z + 0.1, off(IRON));
/** A box on a wall or on a post. */
const wallBox = (name, kind, x, z, n, w, d, o = {}) => span(name, kind, x - w / 2, x + w / 2, lv(n) + 0.8, lv(n) + 1.6, z - d / 2, z + d / 2, { ...IRON, ...o });
/** End walls of a district, 0.6 m thick, with a way 4.4 x 3.2 m at [middle x, level], or none. gate: the name of the door in it. */
const endWall = (name, W, z0, z1, top, way, gate = null) => {
  const x = W / 2; if (!way) return [rib(name, -x, x, 0, top, z0, z1)]; const [cx, n] = way, y = lv(n), out = [rib(`${name}_l`, -x, cx - 2.2, 0, top, z0, z1), rib(`${name}_r`, cx + 2.2, x, 0, top, z0, z1), rib(`${name}_top`, cx - 2.2, cx + 2.2, y + 3.2, top, z0, z1)];
  if (gate) out.push(span(gate, 'door', cx - 2.2, cx + 2.2, y, y + 3.2, z0 + 0.1, z0 + 0.4, dyn(IRON))); return out;
};
const sideWalls = (W, L, top) => [rib('wall_l', -W / 2, -W / 2 + 0.6, 0, top, -L / 2 + 0.6, L / 2 - 0.6), rib('wall_r', W / 2 - 0.6, W / 2, 0, top, -L / 2 + 0.6, L / 2 - 0.6)];
/** A bay of roof over level n. at: where its props stand ([[x, z], ...]), outside the rectangle. They are called prop_<bay>, prop_<bay>_2 unless `names` says otherwise. */
const bay = (id, kind, rect, n, roof, at, { names, ...o } = {}) => ({ id, kind, rect, floor: lv(n), roof: r3(roof), props: at.map((_, i) => names?.[i] ?? `prop_${id}${i ? `_${i + 1}` : ''}`), at, ...o });
/** Colliders of the bays: props; `most` heaps that go where they are needed, then one heap in place for every bay that keeps it and one block for every road. */
const timbering = (bays, most = ROOF.most) => {
  const [r, h] = ROOF.heap; let n = 0; return [
    ...bays.flatMap((b) => b.at.map(([x, z], i) => span(b.props[i], 'prop', x - 0.15, x + 0.15, b.floor, b.roof, z - 0.15, z + 0.15, dyn({ ...TIMBER, bay: b.id })))),
    ...Array.from({ length: most }, () => cyl(`fall_${++n}`, 'fall', 0, 0, r, h, dyn({ y0: PD, surface: 'rubble', enabled: false }))),
    ...bays.filter((b) => b.keep).map((b) => cyl(`fall_${++n}`, 'fall', r3((b.rect[0] + b.rect[2]) / 2), r3((b.rect[1] + b.rect[3]) / 2), r, h, dyn({ y0: b.floor, surface: 'rubble', enabled: false, bay: b.id, keep: true }))),
    ...bays.filter((b) => b.kind === 'road').map((b) => span(`fall_${++n}`, 'fall', b.rect[0], b.rect[2], b.floor, b.roof, b.rect[1], b.rect[3], dyn({ surface: 'rubble', enabled: false, bay: b.id, road: true }))),
  ];
};
/** What the bays look like to everybody else: without where the props stand (that is in their markers). */
const bayData = (bays) => bays.map(({ at, ...b }) => b);
/** Markers of the bays: the yield plate on every prop, and where a heap is climbed (foot of it, on the side away from the bench). side: which way the bench lies from the bay. */
const plates = (bays) => bays.flatMap((b) => {
  const out = b.at.map(([x, z], i) => mk(`plate_${b.props[i]}`, 'plate', x, b.floor + ROOF.plate, z, 0, { prop: b.props[i], bay: b.id })); if (!b.bench) return out; const [dx, dz] = { f: [0, 1], b: [0, -1], l: [1, 0], r: [-1, 0] }[b.side], x = (b.rect[0] + b.rect[2]) / 2 + dx * 2.35, z = (b.rect[1] + b.rect[3]) / 2 + dz * 2.35;
  return [...out, mk(`heap_${b.id}`, 'heap', x, b.floor, z, (Math.atan2(dx, dz) * 180) / Math.PI, { bay: b.id, to: b.bench })];
});
const belt = (id, pts, n, o = {}) => ({ id, pts, y: r3(lv(n) + BELT.top), w: BELT.w, speed: BELT.speed, dir: 1, end: 'breaker', switch: `switch_${id}`, ...o });
/** Colliders of the belts: the strip on its trestle, and the breaker over its end. */
const conveyors = (belts) => belts.flatMap((b) => {
  const h = b.w / 2, y0 = b.y - BELT.top, out = []; for (let i = 1; i < b.pts.length; i++) { const [ax, az] = b.pts[i - 1], [bx, bz] = b.pts[i], l = Math.hypot(bx - ax, bz - az), along = [r3((bx - ax) / l), r3((bz - az) / l)], x = along[0] ? 0 : h, z = along[1] ? 0 : h; out.push(span(b.pts.length > 2 ? `belt_${b.id}_${i}` : `belt_${b.id}`, 'belt', Math.min(ax, bx) - x, Math.max(ax, bx) + x, y0, b.y, Math.min(az, bz) - z, Math.max(az, bz) + z, { surface: 'belt', belt: b.id, along })); }
  if (b.end === 'breaker') { const { along } = out.at(-1), [x, z] = b.pts.at(-1), q = BELT.breaker, cx = x - (along[0] * q) / 2, cz = z - (along[1] * q) / 2, hx = along[0] ? q / 2 : 1.3, hz = along[1] ? q / 2 : 1.3; out.push(span(`breaker_${b.id}`, 'breaker', cx - hx, cx + hx, b.y, b.y + 2, cz - hz, cz + hz, off({ ...IRON, belt: b.id }))); } return out;
});
/** Markers of the belts: portal_<id>_in where it enters (pts[0]), portal_<id>_feed where robots ride in. */
const mouths = (belts) => belts.flatMap((b) => { const [p, q] = [b.pts[0], b.pts.at(-1)], ry = (u, v) => (Math.atan2(u[0] - v[0], u[1] - v[1]) * 180) / Math.PI, out = [], brk = b.end === 'breaker'; if (b.enter) out.push(mk(`portal_${b.id}_in`, 'portal', p[0], b.y, p[1], ry(p, q), { belt: b.id, dir: 1 })); if (brk) out.push(mk(`portal_${b.id}_feed`, 'portal', q[0], b.y, q[1], ry(q, p), { belt: b.id, dir: -1 })); return out; });
/** Where a robot is put that rides in: just clear of the breaker. list: belt ids. */
const riders = (id, belts, list) => list.map((k, i) => { const b = belts.find((x) => x.id === k), brk = b.end === 'breaker', [p, q] = brk ? [b.pts.at(-1), b.pts[0]] : [b.pts[0], b.pts.at(-1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]), s = brk ? BELT.breaker + 0.8 : 0.8; return mk(`${id}_belt_${i + 1}`, 'belt', p[0] + ((q[0] - p[0]) * s) / l, b.y, p[1] + ((q[1] - p[1]) * s) / l, (Math.atan2(p[0] - q[0], p[1] - q[1]) * 180) / Math.PI, { belt: k, dir: brk ? -1 : 1 }); });
/** Where to get on or off a belt: [name after ride_<belt>_, x, z, level, ry]. */
const boards = (id, list) => list.map(([nm, x, z, n, ry]) => omk(`ride_${id}_${nm}`, 'ride', x, z, n, ry, { belt: id, ride: nm.startsWith('on') ? 'on' : 'off' }));
/** Holes in the roof: [x, z, level, height of the roof there]. */
const roofHoles = (id, list) => list.map(([x, z, n, h], i) => mk(`${id}_drop_${i + 1}`, 'drop', x, lv(n), z, 180, { from: r3(h) }));
/** Whoever stands here is under that bay. */
const underBay = (id, b) => { const x = (b.rect[0] + b.rect[2]) / 2, z = (b.rect[1] + b.rect[3]) / 2, n = Math.round((b.floor - PD) / ST); return ofoes(id, [[-1.1, 1], [1.1, 1], [-1.1, -1], [1.1, -1]].map(([dx, dz]) => [x + dx, z + dz, n])); };
/** Lamps of the main ([x, height above level 0, z]); `own`: they burn by themselves, main or no main. */
const mainLamps = (list, own = []) => [...list.map(([x, y, z], i) => mk(`lamp_${i + 1}`, 'light', x, PD + y, z)), ...own.map(([x, y, z], i) => mk(`lamp_own_${i + 1}`, 'light', x, PD + y, z, 0, { own: true }))];

// ───────────────────────────── LANDING: the pit bottom. The cage, the lamp room, a hall with a prop in it, a timbered road that can be shut, a drop into the low room, and the first fall to be climbed.
// From the back: station (level 1), hall, road, ledge, the low room (level 0) under a brow of salt that nobody jumps across, the upper heading (a bench, level 1), the lower road with the gate (level 0).
const landing = () => {
  const L = 48, W = 30, R1 = lv(2), RS = lv(2) + 1.6, y1 = lv(1), top = y1 + CAGE.rise + 3.6, [cz, q] = [CAGE.z, CAGE.half], bays = [
    bay('n1', 'room', [-2.5, 7.4, 2.5, 12.4], 1, R1, [[2.8, 11.8]]), bay('n2', 'road', [-2.5, 0.9, 2.5, 5.1], 1, R1, [[2.2, 5.4]]),
    bay('n3', 'room', [-2.5, -13.4, 2.5, -8.4], 0, R1, [[-2.8, -8.8]], { keep: true, bench: 'bench_up', side: 'f' }), bay('n4', 'room', [-9, -22.8, -4, -17.8], 0, R1, [[-3.7, -18.3]]),
  ];
  return {
    id: 'landing', name: 'The Landing', size: [W, PD, L], in: 1, bays: bayData(bays), belts: [], main: { on: true, box: true }, climb: [{ bench: 'bench_up', open: ['b'] }],
    colliders: [
      seam('floor', -15, 15, 0, -24, -1.6), seam('floor_up', -15, 15, 1, -1.6, 24), ...sideWalls(W, L, RS + 0.6), ...endWall('wall_rear', W, 23.4, 24, RS + 0.6, null), ...endWall('wall_front', W, -24, -23.4, R1 + 0.6, [0, 0], 'gate'),
      // Roof: one level over everything, 1.6 m higher over the station, and open where the shaft goes up.
      roofed('roof', -15, 15, R1, -24, 14.6, RS + 0.6), roofed('roof_st', -15, 15, RS, 14.6, 20.1), roofed('roof_st_l', -15, -q - 0.3, RS, 20.1, 24), roofed('roof_st_r', q + 0.3, 15, RS, 20.1, 24),
      rib('shaft_l', -q - 0.3, -q, y1, top, 20.1, 23.4, { part: 'shaft' }), rib('shaft_r', q, q + 0.3, y1, top, 20.1, 23.4, { part: 'shaft' }), rib('shaft_b', -q, q, y1, top, cz + q, 23.4, { part: 'shaft' }), rib('shaft_f', -q, q, y1 + 3, top, 20.1, cz - q, { part: 'shaft' }), roofed('shaft_top', -q - 0.3, q + 0.3, top, 20.1, 23.4),
      span('cage_gate', 'cagegate', -q, q, y1, y1 + 3, 20.15, 20.35, dyn({ ...IRON, enabled: false })),
      // The station between the store (left) and the lamp room (right).
      ...[-1, 1].flatMap((s) => { const X = (a, b) => (s < 0 ? [-b, -a] : [a, b]), k = s < 0 ? 'l' : 'r'; return [rib(`part_${k}1`, ...X(7.2, 7.8), y1, RS, 15, 16.4), rib(`part_${k}2`, ...X(7.2, 7.8), y1, RS, 19, 23.4), rib(`part_${k}_top`, ...X(7.2, 7.8), y1 + 2.8, RS, 16.4, 19), rib(`mouth_${k}`, ...X(3, 14.4), y1, RS, 14.6, 15), rib(`hall_${k}`, ...X(9, 14.4), y1, R1, 5.6, 14.6), rib(`road_${k}`, ...X(2.5, 14.4), y1, R1, 0.6, 5.6), rib(`head_${k}`, ...X(3, 14.4), PD, R1, -17, -13.5)]; }), rib('mouth_top', -3, 3, y1 + 3.4, RS, 14.6, 15),
      seam('bench_up', -3, 3, 1, -17, -13.5, 'bench'), rib('brow', -14.4, 14.4, y1 - 0.6, R1, -7, -6.6), slope('ladder_1', 'ladder', 12.4, 1.8, -6.3, lv(0), -1.6, y1, TIMBER),
      oon('lamp_rack', 'lamprack', 14.1, 18.4, 0.6, 2, 4.6, 1, IRON), wallBox('main_box', 'lampbox', -4.8, 15.15, 1, 0.7, 0.3), ...timbering(bays),
      tub('tub_1', -6.4, 21.6, 1), tub('tub_2', -5.8, 11.4, 1), tub('tub_3', 6.2, 7.8, 1, true), tub('tub_4', -11.6, 21.8, 1, true), tub('tub_5', -9, -3.2, 0, true), tub('tub_6', 7.6, -20.6), crib('crib_1', 5.9, 20.4, 1, 3), crib('crib_2', -8.2, 7.2, 1, ST), crib('crib_3', 8.2, 12.6, 1, ST), crib('crib_4', -8.6, -9.2, 0, 2 * ST), crib('crib_5', 9.6, -11.4, 0, 2 * ST), crib('crib_6', 10.8, -18.7, 0, 2 * ST), low('low_1', -5.8, -11), low('low_2', 5.8, -10, 0, true),
      arch('arch_1', -2.5, 2.5, 1, 5.4), arch('arch_2', -2.5, 2.5, 1, 0.8), arch('arch_3', -3, 3, 1, -16.6), span('duct_1', 'duct', -9, -8.2, R1 - 0.9, R1 - 0.1, 5.6, 14.6, off(IRON)), span('duct_2', 'duct', -14.4, 14.4, R1 - 0.9, R1 - 0.1, -4.4, -3.6, off(IRON)),
    ],
    markers: [
      omk('pit_start', 'spawn', CAGE.x, cz, 1), omk('cp_landing', 'checkpoint', 0, 17.6, 1), omk('cp_landing_mid', 'checkpoint', -4.6, -0.75, 1), omk('gate_landing', 'objective', 0, -22.2), omk('lamp_room', 'objective', 12.8, 18.4, 1, -90), omk('main_landing', 'main', -4.8, 16, 1, 0), mk('cage_top', 'fx', CAGE.x, y1 + CAGE.rise, cz), mk('cage_bottom', 'fx', CAGE.x, y1, cz), ...plates(bays),
      ...ofoes('landing', [[-5.6, 8.6, 1], [5.2, 10.4, 1], [-7.6, 12.6, 1], [7.4, 6.6, 1], [0.8, 3, 1], [6.4, -0.6, 1]]), ...underBay('landing_under', bays[0]), ...ofoes('landing_low', [[-11.4, -5.2], [-4, -4.4], [4, -3.8], [-11.6, -10.6], [12, -9.2], [6.6, -12.4]]), ...ofoes('landing_up', [[-1.6, -15.6, 1], [1.6, -15.2, 1]]), ...ofoes('landing_big', [[-11.6, -19], [-2, -19.4], [3.4, -21.6], [10.4, -21.6], [4.6, -18.4]]), ...underBay('landing_under_n4', bays[3]), omk('landing_heavy', 'enemy', 0, -19, 0, 180),
      ...hatches('landing', [[-7.8, 9.2, 1], [11.6, -0.8, 1], [-13, -8.6], [13, -12.2], [-13, -21.8], [12.6, -21.4]]), ...roofHoles('landing', [[6.6, 13.4, 1, R1], [-7, 6.4, 1, R1], [7.6, -8.6, 0, R1], [0.6, -4.4, 0, R1]]), mk('landing_air_1', 'air', -6, PD + 6, -4), mk('landing_air_2', 'air', 8, PD + 6, -20),
      ...opickups('la', [[-13.4, 17, 1], [-13.4, 20, 1], [8.4, 14, 1], [-13.6, -12.6], [13.6, -17.8]], [[-9, 16, 1], [13.4, -1, 1], [13.6, -22.6]]), omk('barrel_la1', 'barrel', -3.8, 6.4, 1), omk('barrel_la2', 'barrel', 3.4, -5.6), omk('barrel_la3', 'barrel', -12.8, -18.4),
      ...mainLamps([[-3.6, 9, 18], [3.6, 9, 18], [11, 8.6, 18], [-11, 8.6, 18], [-4, 7.6, 10], [4, 7.6, 10], [0, 7.6, 3], [-8, 7.4, -3], [8, 7.4, -3], [-6, 7.4, -10.4], [6, 7.4, -10.4], [0, 7.4, -15.2], [-7, 7.4, -20], [7, 7.4, -20]], [[2.4, 7.4, 19.7]]), cam('cam_landing', 2.6, 6.7, 15.6, [-1.4, 4.8, 4]), cam('cam_landing_2', 9, 2.2, -4.6, [0, 4, -14]),
    ],
  };
};

// ───────────────────────────── BELT ROAD: the main conveyor down the middle, two air doors, a crosscut. The lesson: ride through, then reverse it.
// From the back: ledge (level 2), the long road (level 1), air door, the crosscut with belt `b` (level 1, low roof), air door, the breaker (level 1), a bypass over it (a bench, level 2), the lower road with the gate (level 0).
const beltroad = () => {
  const L = 72, W = 30, R1 = lv(2), R2 = lv(3), y1 = lv(1), hi = R2 + 0.6, belts = [belt('a', [[0, 30], [0, -24]], 1, { enter: true }), belt('b', [[1.6, 3], [14.4, 3]], 1, { dir: -1 })], bays = [
    bay('r1', 'room', [-6.8, 15.6, -1.8, 20.6], 1, R2, [[-4.3, 20.9]]), bay('r2', 'room', [1.8, 20, 6.8, 25], 1, R2, [[4.3, 25.3]]), bay('r3', 'room', [-6.8, 6.7, -1.8, 11.7], 1, R1, [[-4.3, 6.4]]), bay('r4', 'room', [1.8, -5.7, 6.8, -0.7], 1, R1, [[4.3, -0.4]]), bay('r5', 'road', [-11.6, 0, -7.2, 6], 1, R1, [[-6.9, 5.6]]),
    bay('r6', 'room', [-8, -20, -3, -15], 1, R2, [[-5.5, -14.7]]), bay('r7', 'room', [5, -23.9, 10, -18.9], 1, R2, [[4.7, -19.3]], { keep: true, bench: 'bench_by', side: 'f' }), bay('r8', 'room', [-8, -34.4, -3, -29.4], 0, R2, [[-2.7, -30]]),
  ];
  /** An air door: a bulkhead across the road from -x to x, open only over the belt. */
  const airDoor = (n, x, z) => [span(`bulkhead_${n}_l`, 'bulkhead', -x, -1.5, y1, R2, z, z + 0.6, { ...IRON, part: 'wall' }), span(`bulkhead_${n}_r`, 'bulkhead', 1.5, x, y1, R2, z, z + 0.6, { ...IRON, part: 'wall' }), span(`bulkhead_${n}_top`, 'bulkhead', -1.5, 1.5, y1 + BELT.top + BELT.head, R2, z, z + 0.6, { ...IRON, part: 'lintel' }), span(`bulkhead_${n}_sl`, 'bulkhead', -1.5, -0.9, y1, y1 + BELT.top, z, z + 0.6, { ...IRON, part: 'sill' }), span(`bulkhead_${n}_sr`, 'bulkhead', 0.9, 1.5, y1, y1 + BELT.top, z, z + 0.6, { ...IRON, part: 'sill' }), span(`flaps_${n}`, 'flaps', -1.5, 1.5, y1 + BELT.top, y1 + BELT.top + BELT.head, z + 0.2, z + 0.4, off({ surface: 'rubber' }))];
  return {
    id: 'beltroad', name: 'The Belt Road', size: [W, PD, L], in: 2, bays: bayData(bays), belts, main: { on: true, box: true }, climb: [{ bench: 'bench_by', open: ['b'] }],
    colliders: [
      seam('floor', -15, 15, 0, -36, -28), seam('floor_road', -15, 15, 1, -24, 30), seam('floor_in', -8, 8, 2, 30, 36), ...sideWalls(W, L, hi), ...endWall('wall_rear', W, 35.4, 36, hi, [0, 2]), ...endWall('wall_front', W, -36, -35.4, hi, [0, 0], 'gate'),
      roofed('roof', -15, 15, R2, -36, 36), roofed('roof_cross', -14.4, 14.4, R1, -6, 12, R2), rib('road_l', -14.4, -8, y1, R2, 12.6, 35.4), rib('road_r', 8, 14.4, y1, R2, 12.6, 35.4), slope('ladder_1', 'ladder', -6.9, 1.8, 25.3, y1, 30, lv(2), TIMBER),
      ...airDoor(1, 14.4, 12), ...airDoor(2, 14.4, -6.6), ...[-1, 1].flatMap((s) => { const X = (a, b) => (s < 0 ? [-b, -a] : [a, b]), k = s < 0 ? 'l' : 'r'; return [rib(`cross_${k}1`, ...X(7, 14.4), y1, R1, 6, 12), rib(`cross_${k}2`, ...X(7, 14.4), y1, R1, -6, 0), rib(`foot_${k}`, ...X(11, 14.4), y1, R2, -24, -6.6)]; }),
      rib('head_l', -14.4, 4.5, 0, R2, -28, -24), rib('head_r', 10.5, 14.4, 0, R2, -28, -24), seam('bench_by', 4.5, 10.5, 2, -28, -24, 'bench'), ...conveyors(belts), ...timbering(bays),
      wallBox('switch_a', 'switchbox', -10.8, -10, 1, 0.4, 0.7, { belt: 'a' }), wallBox('switch_b', 'switchbox', -6.8, -3, 1, 0.4, 0.7, { belt: 'b' }), wallBox('main_box', 'lampbox', 6.85, 9.4, 1, 0.3, 0.7),
      tub('tub_1', 5.4, 17, 1), tub('tub_2', -5.4, 13.9, 1, true), tub('tub_3', 4.6, 9.4, 1), tub('tub_4', -9.4, -21.4, 1), tub('tub_5', 7.6, -10.4, 1, true), tub('tub_6', 10, -32, 0), tub('tub_7', -11.4, -31, 0, true), crib('crib_1', -3.4, 27.6, 1, 2 * ST), crib('crib_2', 7.1, 27.8, 1, 2 * ST), crib('crib_3', -4.6, -4.4, 1, ST), crib('crib_4', -3, -11.8, 1, 2 * ST), crib('crib_5', 3.6, -33.6, 0, 3 * ST), low('low_1', 3.4, -15.4, 1, true),
      arch('arch_1', -7, 7, 1, 11.6), arch('arch_2', -7, 7, 1, -5.7), arch('arch_3', -7, 7, 1, 6.2), arch('arch_4', 4.5, 10.5, 2, -27.6), arch('arch_5', 4.5, 10.5, 2, -24.4), span('duct_1', 'duct', 6.9, 7.8, R2 - 1.1, R2 - 0.2, 12.6, 35.4, off(IRON)), span('duct_2', 'duct', -10.9, -10, R2 - 1.1, R2 - 0.2, -24, -6.6, off(IRON)),
    ],
    markers: [
      omk('cp_beltroad', 'checkpoint', 0, 33, 2), omk('cp_beltroad_mid', 'checkpoint', -3.4, 3, 1), omk('cp_beltroad_big', 'checkpoint', 5, -9.2, 1), omk('gate_beltroad', 'objective', 0, -34), omk('main_beltroad', 'main', 6, 9.4, 1, -90), omk('switch_a', 'switch', -9.9, -10, 1, 90, { belt: 'a' }), omk('switch_b', 'switch', -5.9, -3, 1, 90, { belt: 'b' }), ...plates(bays), ...mouths(belts), ...riders('beltroad', belts, ['a', 'b']),
      ...boards('a', [['on1', 1.6, 25.8, 1, 0], ['off1', -1.7, 1.6, 1, 0], ['on2', -1.7, -1.6, 1, 0], ['off2', -1.7, -11.6, 1, 0]]), ...boards('b', [['on1', 11.4, 1.4, 1, 90], ['off1', 5, 1.4, 1, 90]]),
      ...ofoes('beltroad', [[-3.2, 24, 1], [3.6, 18.4, 1], [6.8, 14.2, 1], [-3, 14.6, 1], [6.9, 22, 1], [-6.6, 23.2, 1]]), ...underBay('beltroad_under', bays[0]), ...ofoes('beltroad_cross', [[4.6, 6.9, 1], [2.8, 10.6, 1], [-5.6, -1.4, 1], [-9.4, 4.4, 1], [-12.6, 1.8, 1], [-12.8, 4.6, 1], [9, 5.3, 1]]), ...underBay('beltroad_under_r4', bays[3]), ...ofoes('beltroad_foot', [[-8.6, -12.8, 1], [-2.8, -21, 1], [9.6, -13, 1], [3.2, -18, 1], [-9.8, -17, 1]]), ...ofoes('beltroad_up', [[6, -26.6, 2], [9, -26.2, 2], [-6.8, 32.6, 2]]), ...ofoes('beltroad_big', [[-12, -33.4], [-1, -31.4], [2.2, -30], [12.6, -29.6], [7, -34.2], [-10.4, -29]]), ...underBay('beltroad_under_r8', bays[7]),
      omk('beltroad_heavy', 'enemy', 4.4, 19.2, 1, 180), omk('beltroad_heavy_2', 'enemy', 0, -30.4, 0, 180), ...hatches('beltroad', [[-7, 21.8, 1], [7, 19, 1], [-13.4, 3, 1], [-10, -15, 1], [10, -14.6, 1], [-13, -29.4], [13, -34]]), ...roofHoles('beltroad', [[-3, 22.2, 1, R2], [5, 14.4, 1, R2], [2.6, 8, 1, R1], [-9, -8.4, 1, R2], [6.4, -14, 1, R2], [-1.4, -34, 0, R2]]), mk('beltroad_air_1', 'air', 4, PD + 10, 22), mk('beltroad_air_2', 'air', -6, PD + 10, -14),
      ...opickups('be', [[7.2, 29, 1], [-13.4, 0.8, 1], [6.4, 7, 1], [10.2, -8, 1], [-13.6, -34.4]], [[-7.3, 16.6, 1], [-13.4, 5.3, 1], [-10.2, -7.6, 1], [13.6, -31.6]]), omk('barrel_be1', 'barrel', 7, 23.4, 1), omk('barrel_be2', 'barrel', -9, 5.2, 1), omk('barrel_be3', 'barrel', 2.6, -21.6, 1), omk('barrel_be4', 'barrel', 12.8, -32.6),
      ...mainLamps([[-4, 11.4, 33], [4, 11.4, 33], [-5, 11, 26], [5, 11, 22], [-5, 11, 18], [5, 11, 15], [-4.4, 7.4, 9.6], [4.4, 7.4, 7], [-10, 7.4, 3], [10, 7.4, 3], [4.4, 7.4, -3], [-4.4, 7.4, -3], [-7, 11, -10], [7, 11, -10], [-7, 11, -18], [7, 11, -18], [7.5, 11, -26], [-7, 11, -31], [7, 11, -31]], [[-2.4, 7.2, 13.2], [-2.4, 7.2, -7.4]]), cam('cam_beltroad', 6.4, 10.4, 34, [-1, 5, 14]), cam('cam_beltroad_2', -8, 6, -8.6, [2, 5, -23]),
    ],
  };
};

// ───────────────────────────── ROOMS: the old rooms. Three by four pillars, two storeys of dark between them. The biggest fight.
// From the back: ledge (level 2), the drop into a chamber (level 0), a neck that a fall shuts, the rooms, the far bench (level 1) with the box of the main. The door is on the left in front, on the floor.
const rooms = () => {
  const L = 72, W = 40, R = lv(2), R2 = lv(3), y1 = lv(1), belts = [belt('c', [[16, 23], [16, -35.4]], 0, { enter: true })], cols = [-10.5, 0, 10.5], rows = [17, 5, -7, -19], robbed = { pillar_12: 0.6, pillar_23: 0.8, pillar_31: 0.4, pillar_33: 0.7, pillar_24: 0.3 }, C = [5.3, 10.5], g = [[8.5, 13.5], [-3.5, 1.5], [-15.5, -10.5]], room = (id, x, [z0, z1], { dx = 0, ...o } = {}) => bay(id, 'room', [x - 2.5, z0, x + 2.5, z1], 0, R, [[x + dx, z1 + 0.3]], o), bays = [
    bay('m0', 'road', [-3, 23.2, 3, 26.8], 0, y1, [[2.7, 27.2], [-2.7, 22.8]]), room('m1', -C[0], g[0], { bench: 'bench_c', side: 'r' }), room('m2', C[0], g[1], { bench: 'bench_m', side: 'r' }), room('m3', -C[0], g[2]), room('m4', C[0], g[2]), room('m5', 4, [-30.9, -25.9], { dx: 1.9, keep: true, bench: 'bench_f', side: 'f' }), room('m6', -5, [-30.9, -25.9], { dx: -1.9, bench: 'bench_f', side: 'f' }), room('m7', C[0], g[0], { bench: 'bench_c', side: 'l' }), room('m8', -C[1], g[0]), room('m9', C[1], g[2]),
  ];
  return {
    id: 'rooms', name: 'The Old Rooms', size: [W, PD, L], in: 2, bays: bayData(bays), belts, main: { on: false, box: true }, climb: [{ bench: 'bench_f', open: ['b'] }, { bench: 'bench_c', open: ['l', 'r'] }, { bench: 'bench_m', open: ['l', 'r'] }],
    colliders: [
      seam('floor', -20, 20, 0, -36, 32), seam('floor_in', -8, 8, 2, 32, 36), ...sideWalls(W, L, R2 + 0.6), ...endWall('wall_rear', W, 35.4, 36, R2 + 0.6, [0, 2]), ...endWall('wall_front', W, -36, -35.4, R2 + 0.6, [-14, 0], 'face_door'),
      roofed('roof', -20, 20, R, -36, 27, R2 + 0.6), roofed('roof_in', -8, 8, R2, 27, 36), rib('in_l', -19.4, -8, PD, R2 + 0.6, 27, 35.4), rib('in_r', 8, 19.4, PD, R2 + 0.6, 27, 35.4), rib('neck_l', -19.4, -3, PD, R, 23, 27), rib('neck_r', 3, 19.4, PD, R, 23, 27), roofed('neck_top', -3, 3, y1, 23, 27, R),
      ...cols.flatMap((x, i) => rows.map((z, j) => saltPillar(`pillar_${i + 1}${j + 1}`, x, z, R, robbed[`pillar_${i + 1}${j + 1}`] ?? 0))),
      seam('bench_l', -19.4, -16.4, 1, -14, 13.5, 'bench'), slope('ladder_1', 'ladder', -18.2, 1.8, 18.2, lv(0), 13.5, y1, TIMBER), seam('bench_c', -2.5, 2.5, 1, 7.5, 14.5, 'bench'), seam('bench_m', 8, 13, 1, -4.5, 2.5, 'bench'), seam('bench_f', -9, 9, 1, -35.4, -31, 'bench'), rib('far_l', -10.5, -9, PD, R, -35.4, -30.4), rib('far_r', 9, 10.5, PD, R, -35.4, -30.4),
      ...conveyors(belts), wallBox('switch_c', 'switchbox', 19.2, 14, 0, 0.4, 0.7, { belt: 'c' }), wallBox('main_box', 'lampbox', 0, -35.25, 1, 0.9, 0.3), ...timbering(bays),
      crib('crib_1', -6, 21, 0, 2 * ST), crib('crib_2', 5.4, 4.6, 0, 2 * ST), crib('crib_3', -5.4, -7, 0, 2 * ST), crib('crib_4', 5.2, -20.2, 0, 2 * ST), crib('crib_5', -11.6, -26, 0, 2 * ST), crib('crib_6', 6.4, 29, 0, 3 * ST), crib('crib_7', 13, -29.4, 0, 2 * ST), low('low_1', -14.6, 11), low('low_2', -10.6, -1), low('low_3', 0, -1.4, 0, true), low('low_4', -11.4, -13), low('low_5', 0, -12.8), low('low_6', 0, -23.6), low('low_7', -7.2, -22.6, 0, true), low('low_8', 8.6, -24.4), low('low_9', 6.4, 18.8, 0, true), tub('tub_1', -6, 28.6),
      arch('arch_1', -3, 3, 0, 26.9), arch('arch_2', -3, 3, 0, 23.1), span('duct_1', 'duct', -19.4, 19.4, R - 1, R - 0.1, 21.9, 22.7, off(IRON)),
    ],
    markers: [
      omk('cp_rooms', 'checkpoint', 0, 34, 2), omk('cp_rooms_mid', 'checkpoint', -14.6, -4), omk('cp_rooms_big', 'checkpoint', -4, -33.2, 1), omk('gate_rooms', 'objective', -14, -34), omk('main_rooms', 'main', 0, -34.4, 1, 0), omk('switch_c', 'switch', 18.4, 14, 0, -90, { belt: 'c' }), ...plates(bays), ...mouths(belts), ...riders('rooms', belts, ['c']), ...boards('c', [['on1', 14.3, 20, 0, -90], ['off1', 14.3, -23, 0, -90]]),
      ...ofoes('rooms', [[-4.4, 6.4], [5.2, 15.8], [-9.4, 11.6], [6.4, -4.8], [-6.6, 0.4], [1.4, -10.4], [-14.6, 17], [13.6, 11.4], [10.4, -14.6], [-9, -10.6], [2, 21.6], [-3.6, -18.4]]), ...underBay('rooms_under', bays[1]), ...underBay('rooms_under_m4', bays[4]), ...ofoes('rooms_up', [[-18, 9, 1], [-18, 1, 1], [-18, -8, 1], [0, 12.4, 1], [0, 9, 1], [10.5, -0.8, 1], [-7.6, -33.2, 1], [6.6, -33.6, 1]]), ...ofoes('rooms_big', [[-14.4, -13], [-14.4, -20.4], [-7, -18], [5.6, -8.8], [3, -23.6], [10, -27], [13.4, -20.6], [18.4, -14], [18.4, -28], [-14.6, -28.6], [-2, -25.2], [6.8, 7.4]]), ...underBay('rooms_under_m6', bays[6]),
      omk('rooms_heavy', 'enemy', -5.3, -16.5, 0, 180), omk('rooms_heavy_2', 'enemy', 12, -24.6, 0, 180), ...hatches('rooms', [[-14.6, 7], [18.4, 8], [18.4, -8], [-14.6, -17], [9.4, 21.4], [-18, -12.4, 1], [18.4, -22]]), ...roofHoles('rooms', [[-6, 16, 0, R], [4.2, 18, 0, R], [-0.4, 0.8, 0, R], [6, -18, 0, R], [-14.4, -24, 0, R], [13.8, 5, 0, R]]), mk('rooms_air_1', 'air', -5.3, PD + 6, -20), mk('rooms_air_2', 'air', 5.3, PD + 6, 12),
      ...opickups('ro', [[-7, 31], [18.6, 20], [-18.6, -13.2, 1], [11.6, 1.6, 1], [18.6, -33.6], [8, -34.4, 1]], [[7, 31], [-18.6, 20], [-1.6, 13.6, 1], [9, -3.6, 1], [-18.6, -25], [-8, -34.4, 1]]), omk('barrel_ro1', 'barrel', 12.4, 21.6), omk('barrel_ro2', 'barrel', -15.6, 1), omk('barrel_ro3', 'barrel', 1.8, 0.4), omk('barrel_ro4', 'barrel', 9.4, -22.7), omk('barrel_ro5', 'barrel', -15.8, -22.4),
      ...mainLamps([[-4, 11.4, 33], [4, 11.4, 30], [-5.3, 7.4, 20.6], [5.3, 7.4, 20.6], [-14.6, 7.4, 13], [14, 7.4, 13], [-5.3, 7.4, 11], [5.3, 7.4, 11], [-14.6, 7.4, -1], [-5.3, 7.4, -1], [5.3, 7.4, -1], [14, 7.4, -1], [-14.6, 7.4, -13], [-5.3, 7.4, -13], [5.3, 7.4, -13], [14, 7.4, -13], [-12, 7.4, -25], [-4, 7.4, -25], [4, 7.4, -25], [13, 7.4, -25], [0, 7.4, -33], [-14, 7.4, -33]], [[0, 7.2, -34.8]]), cam('cam_rooms', 5.3, 6.4, 21.6, [-2, 0.6, -6]), cam('cam_rooms_2', -14.4, 2, 20, [2, 3, -8]),
    ],
  };
};

// ───────────────────────────── FACE: the working face, Number One's arena, 44 m wide. Six pillars in two rows; the machine is the whole front. One comes in on the left at the back.
// Bays: four lanes of three beside the pillars (f1..f3 far left, f4..f6 and f7..f9 either side of the gate belt, f10..f12 far right, counted from the back), three over the pumps (p1..p3), one spare (f13), and `k` over the drum.
const face = () => {
  const L = 76, W = 44, R = PD + 10, y1 = lv(1), belts = [belt('d', [[0, -19], [0, 32.6]], 0, { speed: 6 }), belt('e', [[-21.4, -26], [21.4, -26]], 0, { enter: true, end: 'exit' })], rows = [17, 3, -11], P = 9, bays = [
    ...[['f1', -14.6, 2.4], ['f4', -4, 2.3], ['f7', 4, 2.3], ['f10', 14.6, 2.4]].flatMap(([id, x, h]) => rows.map((z, i) => bay(`f${+id.slice(1) + i}`, 'room', [r3(x - h), z - 2.5, r3(x + h), z + 2.5], 0, R, [[x, z + 2.8]], x < -10 ? { bench: 'bench_l', side: 'l', ...(i === 1 ? { keep: true } : {}) } : x > 10 ? { bench: 'bench_r', side: 'r' } : {}))),
    ...[['p1', -P, -4], ['p2', P, -4], ['p3', P, 10]].map(([id, x, z]) => bay(id, 'room', [x - 2.5, z - 2.5, x + 2.5, z + 2.5], 0, R, [[x, z + 2.8], [x, z - 2.8]])), bay('f13', 'room', [-P - 2.5, 7.5, -P + 2.5, 12.5], 0, R, [[-P, 12.8]]), bay('k', 'room', [-2.8, -31.5, 2.8, -28], 0, R, [[0, -27.75]], { names: ['king_prop'], bare: true }),
  ];
  return {
    id: 'face', name: 'The Working Face', size: [W, PD, L], in: 0, bays: bayData(bays), belts, main: { on: true, box: false }, climb: [],
    colliders: [
      seam('floor', -22, 22, 0, -38, 38), ...sideWalls(W, L, R + 0.6), ...endWall('wall_rear', W, 37.4, 38, R + 0.6, [-14, 0]), ...endWall('wall_front', W, -38, -37.4, R + 0.6, null), roofed('roof', -22, 22, R, -38, 38),
      // The road in, and the hole the gate belt goes out by.
      rib('in_l', -21.4, -17, PD, R, 31.4, 37.4), rib('in_m', -11, -1.5, PD, R, 31.4, 37.4), rib('in_r', 1.5, 21.4, PD, R, 31.4, 37.4), roofed('in_top', -17, -11, y1, 31.4, 37.4, R), rib('hole', -1.5, 1.5, PD, R, 32.6, 37.4), rib('hole_top', -1.5, 1.5, PD + 3, R, 31.4, 32.6),
      ...[-1, 1].flatMap((s) => rows.map((z, i) => saltPillar(`pillar_${s < 0 ? 'l' : 'r'}${i + 1}`, s * P, z, R, [0.2, 0.5, 0.35][i]))), seam('bench_l', -21.4, -17.4, 1, -20, 25.4, 'bench'), seam('bench_r', 17.4, 21.4, 1, -20, 25.4, 'bench'), slope('ladder_1', 'ladder', 20.2, 1.8, 30, lv(0), 25.4, y1, TIMBER),
      ...conveyors(belts), oon('switch_d', 'switchbox', -2.3, 10, 0.4, 1.4, 0.4, 0, { ...IRON, belt: 'd' }), oon('switch_e', 'switchbox', 19.6, -23.2, 0.4, 1.4, 0.4, 0, { ...IRON, belt: 'e' }), ...timbering(bays, 6),
      ...bays.filter((b) => b.id[0] === 'p').map((b, i) => oon(`pump_${i + 1}`, 'pump', (b.rect[0] + b.rect[2]) / 2, (b.rect[1] + b.rect[3]) / 2, 2.2, 1.6, 2.2, 0, dyn({ ...IRON, bay: b.id }))),
      // Number One: the row of chocks that holds the roof (nobody gets behind it), the cowl over the rail, the shearer (for phase three).
      ...Array.from({ length: 17 }, (_, i) => span(`chock_${i + 1}`, 'chock', r3(-21.4 + (42.8 / 17) * i), r3(-21.4 + (42.8 / 17) * (i + 1)), PD, R, -33.5, -31.5, IRON)), span('cowl', 'chock', -21.4, 21.4, PD, PD + 2.2, -30.6, -28.5, dyn({ ...IRON, part: 'cowl' })), span('shearer', 'shearer', -1.6, 1.6, PD, PD + 2.4, -30.6, -28.4, dyn({ ...IRON, enabled: false })), span('bell_wire', 'bellpull', 5.8, 6.2, PD + 0.9, PD + 2.1, -28.5, -28.3, off(IRON)),
      tub('tub_1', -8, 27, 0, true), tub('tub_2', 6.4, 27.4), tub('tub_3', 13.4, 23.8, 0, true), tub('tub_4', -14.6, 10.2, 0, true), tub('tub_5', 14.6, -4.6, 0, true), tub('tub_6', -13.4, -18.4), tub('tub_7', 9.6, -18.2, 0, true), low('low_1', 3.6, -4.2), low('low_2', -4.4, 12.6), low('low_3', -5, -18), low('low_4', 14.8, 10.2),
    ],
    markers: [
      omk('cp_face', 'checkpoint', -14, 34.6), omk('cp_numberone', 'checkpoint', -12.4, 26.6), omk('signal', 'objective', 6, -27.55), omk('switch_d', 'switch', -3.2, 10, 0, -90, { belt: 'd' }), omk('switch_e', 'switch', 19.6, -22.4, 0, 0, { belt: 'e' }), ...plates(bays), ...mouths(belts), ...riders('face', belts, ['d', 'd', 'e']).map((m, i) => (i === 1 ? { ...m, p: [m.p[0], m.p[1], r3(m.p[2] - 2.4)] } : m)), ...boards('d', [['on1', 1.7, -17, 0, 0], ['off1', 1.7, 27.6, 0, 0]]), ...boards('e', [['on1', -16, -24.3, 0, 180], ['off1', 14, -24.3, 0, 180]]),
      ...[1, 2, 3].map((i) => { const [x0, z0, x1, z1] = bays.find((b) => b.id === `p${i}`).rect; return mk(`pump_${i}`, 'governor', (x0 + x1) / 2, PD, (z0 + z1) / 2, 0, { bay: `p${i}` }); }), mk('king_prop', 'fx', 0, PD, -27.75, 0, { bay: 'k' }),
      mk('numberone_home', 'rail', 0, PD, -31, 180), mk('numberone_eye', 'camera', 0, PD + 8.6, -31.2, 180), mk('numberone_drum', 'fx', 0, PD + 1.2, -29.5, 180), mk('shearer_rail_a', 'rail', -19.4, PD, -29.5, 180), mk('shearer_rail_b', 'rail', 19.4, PD, -29.5, 180), mk('boom_l', 'rail', -9, PD + 5.2, -31.3, 180), mk('boom_r', 'rail', 9, PD + 5.2, -31.3, 180),
      ...ofoes('face', [[-14.6, 6.6], [14.6, 7.4], [-4, 6.6], [4, 7.4], [-14.6, -14.4], [15.8, -16], [4.4, -15.4], [-9, -16.4], [3.6, 21.6], [15.8, 27.6]]), ...ofoes('face_up', [[-19.4, 20, 1], [19.4, 20, 1], [-19.4, 3, 1], [19.4, 3, 1], [-19.4, -14, 1], [19.4, -14, 1]]), omk('face_heavy', 'enemy', 13.2, -21.6, 0, 180), omk('face_heavy_2', 'enemy', -9.4, -21.6, 0, 180),
      ...hatches('face', [[-15.6, 22.6], [15.8, 13.2], [-15.8, -6.6], [15.8, -7.6], [-19.4, 11, 1], [19.4, 11, 1]]), ...roofHoles('face', [[-4, 21.8, 0, R], [9, 22.6, 0, R], [-14.2, -21.6, 0, R], [5, -21.4, 0, R], [19.4, -5, 1, R]]), mk('face_air_1', 'air', -4, PD + 7.4, 8), mk('face_air_2', 'air', 4, PD + 7.4, -6),
      ...opickups('fa', [[-16.4, 28.4], [11.4, 30.2], [-16.6, -21.6], [16.6, -21.6], [-20.6, -18.6, 1], [20.6, 24.6, 1]], [[-9.6, 30.2], [16.4, 21], [-6, -21], [20.6, -18.6, 1], [-20.6, 24.6, 1]]),
      ...mainLamps([[-14, 3.6, 35], ...[24, 10, -4, -18].flatMap((z) => [[-14.6, 9.2, z], [-3.4, 9.2, z], [3.4, 9.2, z], [14.6, 9.2, z]])]), cam('cam_face', 4.6, 7.6, 29.6, [-3, 2.4, -28]), cam('cam_face_2', -5, 1.7, -14, [0, 4, -30]),
    ],
  };
};

// ───────────────────────────── Part seven: the Underwriter. An airship 430 m long, 400 m over the town, in four sections, each a platform of its own; plus the skiff. See section 19 of docs/ARCHITECTURE.md.
// Every section is written in its own frame with its LOWEST floor at AD (level 0; levels are ST = 4 m, as in the tower). `at[1]` (LOFT) puts them where they belong in the ship: world y 0 is still the ground, the town's street.
// World frame: the hull is a round body about the axis x 0, y SHIP.axis, nose towards -z. A floor in here is a `deck`: an open grate 0.3 m thick with nothing under it. Whoever gets below `fall` (local y) of the section they stood on last
// is overboard (core/overboard.js). What the player can do decides the numbers, as before: 3.15 m up, 11.3 m across at the very most (slide, jump, dash). A gap that needs the skiff is at least 14 m, a wall that needs a vent at least 4 m high.
// New collider kinds: 'cell' (dynamic: a gas cell; `cell`), 'net' (dynamic, disabled: the netting of a slack cell, walked like steps; `cell`), 'ring' (a ring frame, right across), 'hull', 'canvas' (doped fabric one can walk on, with
// care: no robots), 'bulkhead' as before, 'saltblock' (ballast as cover, 1.15 m), 'rack' (blocks on a rack, up to the frames), 'cowl' (ventilator, 1.2 m), 'screen' (windbreak, 2.2 m), 'coaming' (0.9 m edge of the arena), 'mast' as before,
// 'valvebox' (the settling valve), 'gate' (dynamic: a side of the skiff). New marker types: 'plate' (`cell`: a rip panel), 'valve' (`cell`: where the jet comes out), 'anchor' (where a rigger's line is made fast), 'rack' (where an adjuster picks up a
// block), 'ballast' (a drop bay under the belly), 'blister', 'streamer', 'gauge', 'dock' (`station`: where one steps on and off the skiff).
// `cells`: {id, kind, slack, to, seconds, panels, valve, lane: {rect: [x0, z0, x1, z1], y0, y1, dir: [x, y, z], open}, net?, axis?}.
//   kind 'wall' (in the way until it is slack), 'net' (its netting is the way up), 'jet' (only its jet matters), 'riser' (the jet goes up and takes people along), 'flank' (outside, for the approach).
//   slack 'up': the bottom of the collider rises by `to` metres; 'down': the collider shrinks to `to` metres. No `box`: the cell is inside the hull and has no collider.
// `gusts`: {id, rect, y0, y1, dir: [x, z], open: true}: a lane in which the wind comes across.
export const AD = 0.4;    // lowest floor of every section, in its own frame
/** The hull: radius and height of the axis amidships, where tail and nose end, from where it tapers. */
export const SHIP = { axis: 421, r: 23, tail: 196, nose: -236, taper: [60, -164] };
/** Radius of the hull at a world z. */
export const hullAt = (z) => { const [a, b] = SHIP.taper, k = z > a ? (z - a) / (SHIP.tail - a) : z < b ? (b - z) / (b - SHIP.nose) : 0; return k >= 1 ? 0 : SHIP.r * Math.sqrt(1 - k * k); };
/** How high each section stands: at[1] of its platform. */
export const LOFT = { stern: 400, keel: 400, back: 444, bow: 432 };
/** Gas cells. warn/warnBy: seconds between the panel and the jet, by the player and by anybody else; jet: how long it blows; speed: m/s along the lane, up: of a riser; sag: seconds until it is slack, slack: how long it hangs, fill: until it stands again; robots: what being thrown against something costs. */
export const GAS = { warn: 0.35, warnBy: 1.2, jet: 1.8, speed: 13, up: 10, riser: 4, sag: 0.8, slack: 16, fill: 2.5, robots: 120 };
/** Gusts. warn, blow: seconds; rest: [from, to] between two; speed: m/s; crouch: share of it that a crouching body takes; lee: how close behind something solid it does not blow. */
export const GUST = { warn: 1.4, blow: 1.8, rest: [3.5, 6.5], speed: 6.5, crouch: 0.35, lee: 2.6 };
/** Ballast: a ten-tonne block. size: edge, r: how close is hit, robots/player: damage. */
export const BALLAST = { warn: 1.5, size: 1.7, r: 1.7, robots: 260, player: 35 };
/** Over the side. damage (before difficulty), least: health it always leaves; drop: seconds until she has you, up: seconds on her deck before you are put back, line: metres under the skiff's deck that count as gone. */
export const OVER = { damage: 25, least: 5, drop: 0.65, up: 0.95, line: 4.5 };
const GRATE = { surface: 'grate' }, FABRIC = { surface: 'canvas' }, STEEL = { surface: 'metal' };
const plank = (name, x0, x1, n, z0, z1, o = {}) => span(name, 'deck', x0, x1, lv(n) - 0.3, lv(n), z0, z1, { ...GRATE, level: n, ...o });
const mass = (name, x, y0, y1, z0, z1) => span(name, 'hull', -x, x, y0, y1, z0, z1, FABRIC);
const ring = (name, x0, x1, y0, y1, z0, z1) => span(name, 'ring', x0, x1, y0, y1, z0, z1, STEEL);
/** Rails 1 m high along an edge of level n: along 'x' at that x (from z0 to z1), or along 'z' at that z; `gaps`: [[from, to], ...] left open. */
const fence = (name, along, at, from, to, n = 0, gaps = []) => { let a = from, i = 0; const out = []; for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0]).concat([[to, to]])) { if (g0 - a > 0.2) out.push(along === 'x' ? span(`${name}_${++i}`, 'rail', at - 0.05, at + 0.05, lv(n), lv(n) + 1, a, g0, STEEL) : span(`${name}_${++i}`, 'rail', a, g0, lv(n), lv(n) + 1, at - 0.05, at + 0.05, STEEL)); a = g1; } return out; };
const salt = (name, x, z, n = 0, turn = false) => oon(name, 'saltblock', x, z, turn ? 1.2 : 2.4, 1.15, turn ? 2.4 : 1.2, n, { surface: 'rocksalt' });
const cowl = (name, x, z, n = 0) => { const c = cyl(name, 'cowl', x, z, 0.7, 1.2, { y0: lv(n), ...STEEL }); return c; };
/** Colliders of the cells: cell_<id>, and net_<id> where there is netting to walk up. */
const envelopes = (cells) => cells.flatMap((c) => {
  const out = [], o = dyn({ ...FABRIC, cell: c.id }); if (c.box) { const [x0, y0, z0, x1, y1, z1] = c.box; out.push(c.round ? { ...cyl(`cell_${c.id}`, 'cell', (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, r3(y1 - y0), { y0, ...o }) } : span(`cell_${c.id}`, 'cell', x0, x1, y0, y1, z0, z1, o)); }
  if (c.net) out.push({ ...slope(`net_${c.id}`, 'net', ...c.net, dyn({ surface: 'rope', cell: c.id })), enabled: false }); return out;
});
const cellData = (cells) => cells.map(({ net, ...c }) => ({ ...c, ...(net ? { net: `net_${c.id}` } : {}), panels: c.panels.map((_, i) => `panel_${c.id}${i ? `_${i + 1}` : ''}`), valve: `valve_${c.id}`, ...(c.box ? { collider: `cell_${c.id}` } : {}) }));
/** Markers of the cells: every rip panel ([x, y, z, ry]; ry: which way it faces, as for everybody: 0 is -z, 90 is -x) and the mouth of the valve. */
const panels = (cells) => cells.flatMap((c) => [...c.panels.map(([x, y, z, ry], i) => mk(`panel_${c.id}${i ? `_${i + 1}` : ''}`, 'plate', x, y, z, ry, { cell: c.id })), mk(`valve_${c.id}`, 'valve', ...c.valve, (Math.atan2(-c.lane.dir[0], -c.lane.dir[2]) * 180) / Math.PI, { cell: c.id })]);
/** A lane a jet blows down: rect on level n, from the valve to the end of it. */
const lane = (rect, n, dir, open = true, h = 2.6) => ({ rect, y0: r3(lv(n) - 0.6), y1: r3(lv(n) + h), dir, open });
const dock = (station, x, z, n, ry) => omk(`dock_${station}`, 'dock', x, z, n, ry, { station });
const amk = (id, type, list, extra = {}) => list.map(([x, y, z, ry = 180], i) => mk(`${id}_${i + 1}`, type, x, y, z, ry, extra));
/** An end wall with a way 4.4 x 3.2 m in it at level n, and its gate. */
const airGate = (name, X, y0, y1, z0, z1, n, gate = null) => [span(`${name}_l`, 'bulkhead', -X, -2.2, y0, y1, z0, z1, STEEL), span(`${name}_r`, 'bulkhead', 2.2, X, y0, y1, z0, z1, STEEL), span(`${name}_top`, 'bulkhead', -2.2, 2.2, lv(n) + 3.2, y1, z0, z1, STEEL), ...(lv(n) - 0.3 - y0 > 0.1 ? [span(`${name}_sill`, 'bulkhead', -2.2, 2.2, y0, lv(n), z0, z1, STEEL)] : [span(`${name}_sill`, 'deck', -2.2, 2.2, lv(n) - 0.3, lv(n), z0, z1, { ...GRATE, level: n })]), ...(gate ? [span(gate, 'door', -2.2, 2.2, lv(n), lv(n) + 3.2, z0 + 0.1, z0 + 0.4, dyn(STEEL))] : [])];

// ───────────────────────────── STERN: the freight mouth under the tail, where the cover has been left off the frames. The skiff puts in on the right. Two crews, two cells: one clears a bridge, the next is in the way as well.
const stern = () => {
  const L = 48, W = 44, cells = [
    { id: 's1', kind: 'jet', box: [-13, AD, -5, -7, AD + 8, 5], slack: 'up', to: 4.6, panels: [[-9, AD + 1.7, 5.1, 180]], valve: [-6.8, AD + 1.2, 0], lane: lane([-6.6, -4, 10, 4], 0, [1, 0, 0]) },
    { id: 's2', kind: 'wall', axis: 'z', box: [-3, AD, -21.4, 3, AD + 7, -18], slack: 'up', to: 3.4, panels: [[-5.8, AD + 1.7, -17.9, 180], [2.6, AD + 1.7, -21.5, 0]], valve: [-9.3, AD + 1.2, -13], lane: lane([-9.1, -15, 14, -11], 0, [1, 0, 0]) },
  ];
  return {
    id: 'stern', name: 'The Freight Mouth', size: [W, AD, L], in: 0, fall: -4, cells: cellData(cells), gusts: [], blisters: [], climb: [],
    colliders: [
      plank('stage', -8, 8, 0, 10, 23.4), plank('bridge', -2, 2, 0, -6, 10), plank('porch', -9, 9, 0, -23.4, -6), ...airGate('wall_front', 15.6, -3, 13.4, -24, -23.4, 0, 'gate'),
      mass('cover', 13, 10.4, 11, -24, 24), mass('hull_1', 18, 11, 28, -24, 24), mass('hull_2', 11.4, 28, 40, -24, 24),
      ...fence('rail_sl', 'x', -7.95, 10, 23.4), ...fence('rail_sr', 'x', 7.95, 10, 23.4, 0, [[14, 18]]), ...fence('rail_sb', 'z', 23.35, -8, 8), ...fence('rail_sf', 'z', 10.05, -8, 8, 0, [[-2, 2]]), ...fence('rail_bl', 'x', -1.95, -6, 10, 0, [[-4, 4]]), ...fence('rail_br', 'x', 1.95, -6, 10, 0, [[-4, 4]]),
      ...fence('rail_pf', 'z', -6.05, -9, 9, 0, [[-2, 2]]), ...fence('rail_pl', 'x', -8.95, -23.4, -6, 0, [[-15, -11]]), ...fence('rail_pr', 'x', 8.95, -23.4, -6, 0, [[-15, -11]]),
      ring('ring_l', -13, -3, -1, 9.4, -21.4, -18), ring('ring_r', 3, 13, -1, 9.4, -21.4, -18), ring('ring_top', -3, 3, AD + 7, 9.4, -21.4, -18), ...envelopes(cells),
      salt('block_1', -4.4, 14.6), salt('block_2', 3.6, 12.4), salt('block_3', -5.4, 20.6, 0, true), salt('block_4', -5.6, -8.6), salt('block_5', 5.4, -9.4), salt('block_6', 6.6, -16.6, 0, true), cowl('cowl_1', 6.2, 21.4), cowl('cowl_2', -7.6, -16.8),
    ],
    markers: [
      omk('stern_start', 'spawn', 5.6, 16), omk('cp_stern', 'checkpoint', 5.6, 16), omk('cp_stern_mid', 'checkpoint', 0, 11.4), omk('gate_stern', 'objective', 0, -22.4), dock('stage', 6.8, 16, 0, -90), ...panels(cells),
      ...ofoes('stern', [[-6.2, 12], [0, 16.4], [-1.4, 20], [5.9, 11.4], [-7.4, -7.8], [7.4, -7.6], [-2.8, -8.4]]), ...ofoes('stern_lane', [[-0.9, 2.4], [0.9, 0.8], [-0.9, -1.4], [0.9, -2.8]]), ...ofoes('stern_porch', [[-5.4, -13], [-2.2, -12.4], [1.6, -13.8], [5, -12.6]]), omk('stern_heavy', 'enemy', 0, -9, 0, 180), omk('stern_heavy_2', 'enemy', 0, -15.8, 0, 180),
      ...hatches('stern', [[-6.8, 17], [2.4, 20.8], [-6.6, -10.2], [6.8, -13.4], [2.8, -16.4]]), ...drops('stern', 10, [[-5.4, 17.6], [2.4, 18.6], [4.2, -7.6], [-3.4, -16]]), ...amk('stern_air', 'air', [[15, 4, 14], [-14, 5, 17], [16, 3, -8]]),
      ...amk('anchor', 'anchor', [[-7.6, 9.8, 12], [7.6, 9.8, 12], [-6, 9.8, -9], [6, 9.8, -9]]), ...amk('rack', 'rack', [[7, lv(0), 19.6]]),
      ...opickups('st', [[-2.4, 22.2], [7.2, 12.8], [-8.2, -10]], [[7.2, 19], [8, -7]]), omk('barrel_st1', 'barrel', -7, 11), omk('barrel_st2', 'barrel', 7.8, -17.4),
      ...lamps([[-6, 9.4, 18], [6, 9.4, 18], [0, 9.4, 11], [-5, 9.4, -8], [5, 9.4, -8], [0, 9.4, -15.6], [-1.2, 5.4, -22.6], [1.2, 5.4, -22.6], [-7.8, 3.2, 10.2], [7.8, 3.2, 10.2]]), cam('cam_stern', 7, 5, 22.4, [-1, 1, 0]), cam('cam_stern_2', -7.4, 2, 12, [2, 1.5, -14]),
    ],
  };
};

// ───────────────────────────── KEEL: inside, between the cells. A walk down the middle with the belly of the ship under it, one thickness of doped cotton. A cell in the way, netting to climb, a gallery over a gap, a riser, and a door in the side.
const keel = () => {
  const L = 72, W = 44, I = 15.2, H = 12.8, y1 = lv(1), cells = [
    { id: 'k1', kind: 'wall', axis: 'z', box: [-3, AD, 5, 3, AD + 6, 9], slack: 'up', to: 3.4, panels: [[1.9, AD + 1.7, 9.1, 180], [1.9, AD + 1.7, 4.9, 0]], valve: [11.6, AD + 1.2, 14], lane: lane([-15, 12, 11.4, 16], 0, [-1, 0, 0]) },
    { id: 'k2', kind: 'net', box: [-9, AD, -4.4, -6, H, 1.4], slack: 'up', to: 6.6, net: [-7.5, 2.4, 0.4, lv(0), -4.5, y1], panels: [[-5.9, AD + 1.7, 0.8, -90]], valve: [-5.8, AD + 1.2, -1.9], lane: lane([-5.6, -4, 15, 0.2], 0, [1, 0, 0]) },
    { id: 'k3', kind: 'wall', axis: 'z', box: [-12, y1, -16, -7, y1 + 5, -12], slack: 'up', to: 3.2, panels: [[-9.5, y1 + 1.7, -11.9, 180], [-9.5, y1 + 1.7, -16.1, 0]], valve: [-5.8, y1 + 1.2, -9.7], lane: lane([-15, -11.6, -6.1, -7.8], 1, [-1, 0, 0]) },
    { id: 'k4', kind: 'riser', seconds: GAS.riser, panels: [[8.65, AD + 1.7, -25.4, 90]], valve: [6.2, AD - 0.3, -29.4], lane: { rect: [4.6, -31, 7.8, -27.8], y0: AD - 0.3, y1: r3(y1 + 1), dir: [0, 1, 0], open: false } },
    { id: 'f1', kind: 'flank', panels: [[23.3, 24, 20, -90]], valve: [23.6, 26, 17.6], lane: { rect: [22.4, -4, 32, 17], y0: 21, y1: 31, dir: [0, 0, -1], open: true } },
    { id: 'f3', kind: 'flank', panels: [[-23.3, 24, -24, 90]], valve: [-23.6, 26, -21.6], lane: { rect: [-32, -21, -22.4, 0], y0: 21, y1: 31, dir: [0, 0, 1], open: true } },
  ];
  return {
    id: 'keel', name: 'The Keel', size: [W, AD, L], in: 0, fall: -4, cells: cellData(cells), gusts: [], blisters: [{ id: 'blister_1', at: [22.6, 26, 8], side: 1, cell: 'f1' }, { id: 'blister_3', at: [-22.6, 26, -12], side: -1, cell: 'f3' }], climb: [{ deck: 'gallery_l', from: 'floor_b' }, { deck: 'gallery_r', from: 'floor_c' }],
    colliders: [
      // The shell: nothing below the walks but the cover, and that does not hold.
      span('side_l', 'hull', -15.6, -I, -2.6, H, -36, 36, FABRIC), span('side_r1', 'hull', I, 15.6, -2.6, H, -28.8, 36, FABRIC), span('side_r2', 'hull', I, 15.6, -2.6, H, -36, -31.2, FABRIC), span('side_r3', 'hull', I, 15.6, -2.6, y1 - 0.3, -31.2, -28.8, FABRIC), span('side_r4', 'hull', I, 15.6, y1 + 2.6, H, -31.2, -28.8, FABRIC), span('side_door', 'door', I + 0.05, 15.5, y1, y1 + 2.6, -31.2, -28.8, dyn(STEEL)),
      span('wall_front', 'bulkhead', -15.6, 15.6, -2.6, H, -36, -35.4, STEEL), span('roof', 'hull', -15.6, 15.6, H, 13.4, -36, 36, FABRIC), mass('hull_1', 20, 13.4, 30, -36, 36), mass('hull_2', 12.6, 30, 40, -36, 36),
      // Way in, the walk, the cross walk with the first crew on it, the first ring.
      plank('deck_in', -6, 6, 0, 26, 36), plank('walk_1', -2, 2, 0, 17, 26), plank('cross_1', -12, 12, 0, 11, 17), plank('walk_2', -3, 3, 0, 3, 11), ring('ring_1l', -I, -3, -2.6, H, 5, 9), ring('ring_1r', 3, I, -2.6, H, 5, 9), ring('ring_1t', -3, 3, AD + 6, H, 5, 9),
      ...fence('rail_i1', 'z', 26.05, -6, 6, 0, [[-2, 2]]), ...fence('rail_il', 'x', -5.95, 26, 36), ...fence('rail_ir', 'x', 5.95, 26, 36), ...fence('rail_wl', 'x', -1.95, 17, 26), ...fence('rail_wr', 'x', 1.95, 17, 26), ...fence('rail_cb', 'z', 16.95, -12, 12, 0, [[-2, 2]]), ...fence('rail_cf', 'z', 11.05, -12, 12, 0, [[-3, 3]]), ...fence('rail_ce', 'x', 11.95, 11, 17), 
      // The second chamber, its netting, the gallery on the left over the gap, the second ring.
      plank('floor_b', -9, 9, 0, -10, 3), plank('gallery_l', -13, -6, 1, -25, -4.5), ring('ring_2l', -I, -12, -2.6, H, -16, -12), ring('ring_2r', -7, 0, -2.6, H, -16, -12), ring('ring_2t', -12, -7, y1 + 5, H, -16, -12), ring('ring_2b', -12, -7, -2.6, y1 - 0.3, -16, -12),
      ...fence('rail_bf', 'z', -9.95, -9, 9), ...fence('rail_bl', 'x', -8.95, -10, 3), ...fence('rail_br', 'x', 8.95, -10, 3, 0, [[-4, 0.2]]), ...fence('rail_gl', 'x', -12.95, -25, -16, 1), ...fence('rail_gl2', 'x', -12.95, -12, -4.5, 1, [[-11.6, -7.8]]), ...fence('rail_gr', 'x', -6.05, -25, -16, 1), ...fence('rail_gr2', 'x', -6.05, -12, -4.5, 1), ...fence('rail_gb', 'z', -4.55, -13, -9, 1),
      // The third chamber: the riser, the gallery on the right, the door in the side and the landing outside it.
      plank('floor_c', -10, 10, 0, -35.4, -24), slope('ladder_1', 'ladder', -9, 1.8, -29.6, lv(0), -25, y1, GRATE), plank('gallery_r', 9, I, 1, -34, -26), span('post_k4', 'pillar', 8.75, 9.15, AD, y1 - 0.3, -25.6, -25.2, STEEL), span('door_sill', 'deck', I, 15.6, y1 - 0.3, y1, -31.2, -28.8, { ...GRATE, level: 1 }), plank('landing_out', 15.6, 19.4, 1, -33, -27),
      ...fence('rail_fb', 'z', -24.05, -10, 10), ...fence('rail_fr', 'x', 9.95, -35.4, -24), ...fence('rail_fl', 'x', -9.95, -35.4, -24), ...fence('rail_g2l', 'x', 9.05, -34, -26, 1, [[-31.4, -27.4]]), ...fence('rail_g2b', 'z', -26.05, 9, I, 1), ...fence('rail_g2f', 'z', -33.95, 9, I, 1), ...fence('rail_o', 'x', 19.35, -33, -27, 1, [[-32, -28]]), ...fence('rail_ob', 'z', -27.05, 15.6, 19.4, 1), ...fence('rail_of', 'z', -32.95, 15.6, 19.4, 1),
      ...envelopes(cells), salt('block_1', -4.4, 28.4), salt('block_2', 4.4, 28.8), salt('block_4', 4.2, 1.9), oon('block_5', 'saltblock', 3.2, -7.4, 2.4, 0.8, 1.2, 0, { surface: 'rocksalt' }), oon('block_6', 'saltblock', -3.4, -7.8, 2.4, 0.8, 1.2, 0, { surface: 'rocksalt' }), salt('block_7', -3.6, -27.6), oon('block_8', 'saltblock', 1.6, -31.6, 2.4, 0.8, 1.2, 0, { surface: 'rocksalt' }), salt('block_9', -4.6, -33.8), cowl('cowl_1', -11.9, -18.4, 1),
      span('rack_1', 'rack', 7.4, 8.8, AD, H, -9.8, -7.4, { surface: 'rocksalt' }), span('rack_2', 'rack', -5.8, -4.4, AD, H, -26.4, -24.4, { surface: 'rocksalt' }),
    ],
    markers: [
      omk('cp_keel', 'checkpoint', 0, 33), omk('cp_keel_mid', 'checkpoint', 0, 3), omk('cp_keel_big', 'checkpoint', -9.6, -21, 1), omk('gate_keel', 'objective', 14, -30, 1, -90), dock('keel_out', 18.2, -30, 1, -90), ...panels(cells),
      ...ofoes('keel', [[0, 22], [-3.4, 26.9], [3.6, 26.9], [7.4, 13], [-0.6, 12.6], [4.4, -8.4], [-4.4, -9.2], [7.8, -5.6]]), ...ofoes('keel_lane', [[-9.8, 12.8], [-4.6, 14.8], [-1, 13.4], [3.4, 14.8]]), ...ofoes('keel_lane_k2', [[-2.8, -2.6], [0.4, -1.4], [3.2, -2.8], [6, -0.6]]), ...ofoes('keel_up', [[-8, -8.8, 1], [-11, -10, 1], [-8.4, -18.6, 1], [-10.6, -23.4, 1], [12.4, -32.4, 1], [12.4, -27.6, 1]]), ...ofoes('keel_big', [[-7, -31.6], [-1, -26], [2.2, -28.4], [3.4, -34.2], [8.6, -33.2], [-1.2, -33.8], [-7.6, -34.2]]),
      omk('keel_heavy', 'enemy', -2.2, -30, 0, 180), omk('keel_heavy_2', 'enemy', 5.6, -25.6, 0, 180), omk('keel_heavy_3', 'enemy', 1.4, -5, 0, 180), ...hatches('keel', [[-5, 31.6], [10.4, 12.4], [-10.6, 15.6], [7.8, -6], [-6.4, -33], [8.8, -31.9]]), ...drops('keel', H - HD, [[2.8, 31], [-3.6, 13], [1.6, -8.6], [-0.4, -30.4], [6.4, -32.6]]), ...amk('keel_air', 'air', [[0, 8, -17], [5, 7, -20], [0, 8.6, 14]]),
      ...amk('anchor', 'anchor', [[-6, 12.6, 14], [6, 12.6, 14], [3, 12.6, -2], [3, 12.6, -17], [-9, 12.6, -20], [0, 12.6, -29]]), ...amk('rack', 'rack', [[6.7, lv(0), -8.6, -90], [-3.7, lv(0), -25.4, -90]]),
      ...opickups('ke', [[-5.2, 34.4], [11, 16], [-8, -8.8], [-12.2, -20.6, 1], [-9.4, -34.6], [14.4, -33, 1]], [[5.2, 34.4], [-11, 12], [8.2, 2.2], [9.2, -24.8]]), omk('barrel_ke1', 'barrel', -5.2, 27), omk('barrel_ke2', 'barrel', 8.4, 1.8), omk('barrel_ke3', 'barrel', 3.6, -24.8), omk('barrel_ke4', 'barrel', -12.2, -23.8, 1),
      ...lamps([[-4, 6, 31], [4, 6, 31], [0, 6, 22], [-8, 6, 14.6], [8, 6, 14.6], [-5, 7, -2], [5, 7, -2], [0, 7, -8], [-9.5, 10, -9], [-9.5, 10, -20], [-5, 7, -30], [4, 7, -33], [12, 8, -30], [17.4, 7.6, -30]]), cam('cam_keel', 5, 5, 34.4, [-1, 1.4, 14]), cam('cam_keel_2', 8, 5.6, 1.6, [-5, 1, -20]),
    ],
  };
};

// ───────────────────────────── BACK: outside, on top. The spine walk, canvas falling away on both sides, the wind across it. A swollen cell right across, a stretch where the walk is gone and the skiff is the way, and the bulkhead of the bow.
const back = () => {
  const L = 72, W = 52, cells = [
    { id: 'b1', kind: 'wall', axis: 'z', box: [-13.4, -5, 2, 13.4, AD + 4.2, 7], slack: 'down', to: 5.4, panels: [[-1.8, AD + 1.7, 7.1, 180], [-1.8, AD + 1.7, 1.9, 0]], valve: [4.4, AD + 1.2, 11], lane: lane([-16, 9, 4.2, 13], 0, [-1, 0, 0]) },
    { id: 'b2', kind: 'jet', panels: [[-9, AD + 1.7, -34.9, 180]], valve: [-12.6, AD + 1.2, -32.8], lane: lane([-12.4, -34.6, 17, -31], 0, [1, 0, 0]) },
    { id: 'f2', kind: 'flank', panels: [[23.3, -20, 24, -90]], valve: [23.6, -18, 21.6], lane: { rect: [22.4, 0, 32, 21], y0: -23, y1: -13, dir: [0, 0, -1], open: true } },
  ], gust = (id, z0, z1, d, X0, X1) => ({ id, rect: [X0, z0, X1, z1], y0: -3.2, y1: AD + 3, dir: [d, 0], open: true }), gusts = [gust('w1', 18, 23, 1, -14, 14), gust('w2', -7, -1, 1, -14, 17), gust('w3', -23.6, -8.4, 1, 6, 24), gust('w4', -26.6, -24.4, -1, -17, 14)];
  /** Canvas on both sides of the walk, along the round of the hull. */
  const shoulders = (n, z0, z1) => [-1, 1].flatMap((s) => [[4, 0.05, 10.4, -2.5], [10.4, -2.5, 14, -4.75], [14, -4.75, 19, -10]].map(([xa, ya, xb, yb], i) => { const l = Math.hypot(xb - xa, yb - ya), a = Math.atan2(yb - ya, xb - xa), t = 0.2; return { name: `canvas_${n}${s < 0 ? 'l' : 'r'}${i + 1}`, type: 'box', kind: 'canvas', c: [r3(s * ((xa + xb) / 2 + Math.sin(a) * (t / 2))), r3((ya + yb) / 2 - Math.cos(a) * (t / 2)), r3((z0 + z1) / 2)], s: [r3(l), t, r3(z1 - z0)], rz: r3(s * a), ...FABRIC }; }));
  return {
    id: 'back', name: 'The Back of the Ship', size: [W, AD, L], in: 0, fall: -3, cells: cellData(cells), gusts, blisters: [{ id: 'blister_2', at: [22.6, -18, 12], side: 1, cell: 'f2' }], climb: [],
    colliders: [
      plank('spine_1', -4, 4, 0, -8, 36), plank('wing_in', 4, 13, 0, 26, 34), plank('wing_a', 4, 13, 0, -8, 0), plank('wing_l', -12, -4, 0, -8, 0), plank('deck_c', -13, 13, 0, -35.4, -24), ...shoulders(1, -8, 36), ...shoulders(2, -36, -24), ...airGate('wall_front', 13, -5, 5.6, -36, -35.4, 0, 'gate'), span('wall_rear', 'bulkhead', -4, 4, -1, 3.6, 35.4, 36, STEEL),
      mass('hull_1', 13, -42, -6, -36, 36), mass('hull_2', 20, -31, -14, -36, 36),
      ...fence('rail_l1', 'x', -3.95, -8, 35.4, 0, [[-8, 0], [2, 7], [9, 13], [18, 23]]), ...fence('rail_r1', 'x', 3.95, -8, 35.4, 0, [[-8, 0], [2, 7], [9, 13], [18, 23], [26, 34]]), ...fence('rail_wb', 'z', 33.95, 4, 13), ...fence('rail_wf', 'z', 26.05, 4, 13), ...fence('rail_wr', 'x', 12.95, 26, 34, 0, [[28, 32]]),
      ...fence('rail_ab', 'z', -0.05, 4, 13), ...fence('rail_af', 'z', -7.95, -12, 13), ...fence('rail_ar', 'x', 12.95, -8, 0, 0, [[-6, -2]]), ...fence('rail_lb', 'z', -0.05, -12, -4), ...fence('rail_ll', 'x', -11.95, -8, 0), ...fence('rail_cb', 'z', -24.05, -13, 13), ...fence('rail_cr', 'x', 12.95, -35.4, -24, 0, [[-34.6, -31], [-30, -26.6]]), ...fence('rail_cl', 'x', -12.95, -35.4, -24, 0, [[-26.6, -24.4]]),
      ...envelopes(cells), cowl('cowl_1', -2.2, 29.4), cowl('cowl_2', 2.2, 25.2), cowl('cowl_3', -2.4, 14.8), cowl('cowl_4', 2.4, 15.6), cowl('cowl_5', 8.4, 30.8), cowl('cowl_6', -5.4, -28.2), cowl('cowl_7', 3.6, -25.6),
      // Windbreaks: what the wind does not get round, nor the jets.
      span('screen_1', 'screen', -2.8, -2.65, AD, AD + 2.2, 19, 22, STEEL), span('screen_2', 'screen', -3.6, -3.45, AD, AD + 2.2, -6, -2, STEEL), span('screen_3', 'screen', 5.2, 5.35, AD, AD + 2.2, -6.6, -4, STEEL), salt('block_1', -8.2, -4, 0, true), salt('block_2', 9.8, -1.4), salt('block_3', -7.4, -25.6), salt('block_4', 8.6, -25.4), salt('block_5', -2.8, -28.8, 0, true), salt('block_6', 6.8, -29.6, 0, true), salt('block_7', 0.4, 32.6),
    ],
    markers: [
      omk('cp_back', 'checkpoint', 10.6, 30), omk('cp_back_mid', 'checkpoint', 1.4, -0.4), omk('cp_back_big', 'checkpoint', 10.8, -28.8), omk('gate_back', 'objective', 0, -34.2), dock('back_in', 11.8, 30, 0, -90), dock('gap_a', 11.8, -4, 0, -90), dock('gap_b', 11.8, -28, 0, -90), ...panels(cells),
      ...ofoes('back', [[1.8, 28.4], [-1.2, 24.4], [2.6, 17], [-3, 16.6], [-7, -5.8], [6.6, -2.2], [-10.6, -2], [0, -6.4], [2.8, -3.6]]), ...ofoes('back_lane', [[-2.4, 11.4], [0, 10.2], [2.4, 12], [0.4, 12.6]]), ...ofoes('back_gust', [[-1, 20.4], [1.4, 21.4], [2.8, 19.2], [0.6, 18.8]]), ...ofoes('back_big', [[-10.4, -28.6], [-5, -30], [1.4, -25.4], [5, -31.6], [8.6, -33], [-10.8, -34.2], [-1, -32.6], [2.2, -34.4]]), omk('back_heavy', 'enemy', 0, -30.6, 0, 180), omk('back_heavy_2', 'enemy', -9, -30.8, 0, 180), omk('back_heavy_3', 'enemy', -1.6, -4.6, 0, 180),
      ...hatches('back', [[-2.8, 26.8], [2.6, 13.6], [-10.8, -6.8], [-11.6, -32.2], [11.6, -34.4], [3, -28.4]]), ...amk('back_drop', 'drop', [[0, lv(0), 16.4], [-6, lv(0), -1.8], [0, lv(0), -26.2], [8.2, lv(0), -34]], { from: 14 }), ...amk('back_air', 'air', [[-15, 6, 20], [16, 6, 8], [0, 7, -16], [-16, 6, -28], [17, 7, -20]]),
      ...amk('anchor', 'anchor', [[-3.9, lv(0) + 0.9, 24], [3.9, lv(0) + 0.9, 16], [-11.9, lv(0) + 0.9, -4], [4, lv(0) + 0.9, -24.1], [-4, lv(0) + 0.9, -24.1], [-12.9, lv(0) + 0.9, -33]]), ...amk('rack', 'rack', [[-9.8, lv(0), -1.2], [-11.8, lv(0), -33.4]]), ...amk('ballast', 'ballast', [[0, -46, -8], [0, -46, 0.2], [0, -46, 3.8], [0, -46, 12]]), ...amk('streamer', 'streamer', [[-3.9, 2.4, 23.4], [3.9, 2.4, 17.6], [-11.9, 2.4, -7.9], [12.9, 2.4, -7.9], [-12.9, 2.4, -24.1], [12.9, 2.4, -24.1]]), mk('gauge_1', 'gauge', -3.9, AD + 1.5, 24.4, 90), mk('gauge_2', 'gauge', 4.1, AD + 1.5, -0.1, 180), mk('gauge_3', 'gauge', -4, AD + 1.5, -35.3, 180),
      ...opickups('ba', [[5, 33.2], [-3.4, 34.4], [-11.2, -0.8], [12.2, -0.8], [12.2, -34.8]], [[-3.2, 25.4], [3.3, 7.8], [-4.8, -7.2], [-12.2, -34.6]]), omk('barrel_ba1', 'barrel', -3.2, 28), omk('barrel_ba2', 'barrel', 6, -7.2), omk('barrel_ba3', 'barrel', -6.6, -34.6),
      ...lamps([[-3.9, 1.6, 30], [3.9, 1.6, 24], [-3.9, 1.6, 14.6], [3.9, 1.6, 8], [-3.9, 1.6, 1], [12.9, 1.6, 26], [12.9, 1.6, -1], [-11.9, 1.6, -0.2], [-12.9, 1.6, -24], [12.9, 1.6, -24.4], [-2.4, 4.4, -35.2], [2.4, 4.4, -35.2]]), cam('cam_back', 6, 6, 35, [-1, 0, 8]), cam('cam_back_2', -10, 3.4, -1, [2, 0.6, -30]),
    ],
  };
};

// ───────────────────────────── BOW: the Underwriter's arena, 40 m wide. The hull is cut open here for the trim gear: a deck between four cells under the sky, no walls at the sides but a coaming. One comes in on a ledge three levels up and drops down.
const bow = () => {
  const L = 76, W = 52, X = 20.2, y3 = lv(3), round = (id, x, z, lz, d) => ({ id, kind: 'jet', round: true, box: [x - 3, AD, z - 3, x + 3, AD + 7, z + 3], slack: 'down', to: 1.2, panels: [[x - Math.sign(x) * 3.05, AD + 1.7, z, x < 0 ? -90 : 90]], valve: [x - Math.sign(x) * 3.2, AD + 1.2, lz], lane: lane(d > 0 ? [-9.6, lz - 2, 23, lz + 2] : [-23, lz - 2, 9.6, lz + 2], 0, [d, 0, 0]) });
  // The panels face the middle of the deck. The lanes of c1 and c2 cross the back half, those of c3 and c4 the place where the head comes down.
  const cells = [round('c1', -13, 14, 14, 1), round('c2', 13, 22, 22, -1), round('c3', -13, -26, -26, 1), round('c4', 13, -17, -17, -1)].map((c) => { const [x, y, z, ry] = c.panels[0], s = Math.sign(c.box[0] + c.box[3]); /* above the mouth of the valve, so that nobody has to stand in the lane to see it */ return { ...c, panels: [[x, y + 1.6, z, ry]], valve: [c.valve[0], c.valve[1], z], side: s < 0 ? 'l' : 'r' }; });
  const doors = [[1, 14], [1, -14], [-1, 14], [-1, -14]].map(([s, z], i) => ({ id: `door_${i + 1}`, at: [s * 14.8, -28.6, z], side: s, cell: `h${i + 1}` })), flank = doors.map((d) => ({ id: d.cell, kind: 'flank', panels: [[d.side * 19.6, -23.4, d.at[2] + 5.4, d.side * -90]], valve: [d.side * 18.4, -25.6, d.at[2] + 4.4], lane: { rect: d.side > 0 ? [13, d.at[2] - 8, 25, d.at[2] + 4] : [-25, d.at[2] - 8, -13, d.at[2] + 4], y0: -34, y1: -23, dir: [0, 0, -1], open: true } }));
  const all = [...cells, ...flank], edge = (s, k) => fence(`coaming_${k}`, 'x', s * (X - 0.2), -37.4, 37.4, 0, [[12, 16], [20, 24], [-28, -24], [-19, -15], [6.5, 10.5]]).map((c) => ({ ...c, kind: 'coaming', s: [0.4, 0.9, c.s[2]], c: [c.c[0], AD + 0.45, c.c[2]] }));
  return {
    id: 'bow', name: 'The Trim Deck', size: [W, AD, L], in: 3, fall: -4, cells: cellData(all), gusts: [], blisters: [], doors, climb: [],
    colliders: [
      span('floor', 'deck', -X, X, AD - 0.6, AD, -37.4, 37.4, STEEL), ...airGate('wall_rear', X, AD - 0.6, 16.4, 37.4, 38, 3), span('wall_front', 'bulkhead', -X, X, AD - 0.6, 9, -38, -37.4, STEEL), plank('ledge', -5, 5, 3, 31, 37.4), ...fence('rail_le1', 'x', -4.95, 31, 37.4, 3), ...fence('rail_le2', 'x', 4.95, 31, 37.4, 3), ...edge(-1, 'l'), ...edge(1, 'r'),
      mass('hull_1', 16, -27.4, -0.7, -38, 38), mass('hull_2', 20.4, -20, -2.4, -38, 38), mass('hull_3', 10, -31.6, -27.4, -38, 38),
      ...[-1, 1].flatMap((s) => { const k = s < 0 ? 'l' : 'r', q = (a, b) => (s < 0 ? [-b, -a] : [a, b]); return [plank(`gallery_${k}`, ...q(14.6, X), 1, -8, 4), slope(`ladder_${k}`, 'ladder', s * 16.4, 1.8, 8.6, lv(0), 4, lv(1), GRATE), ...fence(`rail_g${k}`, 'x', s * 14.65, -8, 4, 1, [[-3.4, -0.6]]), ...fence(`rail_go${k}`, 'x', s * (X - 0.05), -8, 4, 1), ...fence(`rail_gf${k}`, 'z', -7.95, ...q(14.6, X), 1), ...fence(`rail_gb${k}`, 'z', 3.95, ...q(17.4, X), 1), span(`post_${k}`, 'pillar', ...q(14.7, 15), AD, lv(1) - 0.3, -7.8, -7.5, STEEL)]; }),
      ...envelopes(all), span('mast', 'mast', -3, 3, AD, AD + 22, -37, -31, STEEL), oon('settle_valve', 'valvebox', 7, -36.4, 1.6, 1.5, 0.9, 0, STEEL),
      salt('block_1', -5, 27.6), salt('block_2', 5.6, 28.4), salt('block_3', -6.4, 18.2), salt('block_4', 3.4, 18), salt('block_5', 5.8, 9.4), salt('block_6', -4.4, 8.2, 0, true), salt('block_7', 0.4, 1.4), salt('block_8', 4.6, -9.6), salt('block_9', -4.8, -10.8, 0, true), salt('block_10', -15.4, -14.6), salt('block_11', 15, -10.8), salt('block_12', -16.6, 26.6, 0, true), salt('block_13', 15.6, -29.8),
    ],
    markers: [
      omk('cp_bow', 'checkpoint', 0, 34.4, 3), omk('cp_underwriter', 'checkpoint', 0, 27.6), omk('settle', 'objective', 7, -35, 0, 180), dock('bow_r', 18.8, 8.5, 0, -90), dock('bow_l', -18.8, 8.5, 0, 90), ...panels(all),
      mk('underwriter_home', 'rail', 0, AD, -34, 180), mk('underwriter_eye', 'camera', 0, AD + 17, -30.6, 180), mk('beam_pivot', 'fx', 0, AD + 19, -4, 180), mk('underwriter_head', 'fx', 0, AD + 2.6, -21.5, 180), mk('pan_l', 'governor', -10.6, AD, -4), mk('pan_r', 'governor', 10.6, AD, -4), ...doors.map((d) => mk(d.id, 'governor', ...d.at, d.side * -90, { cell: d.cell })),
      ...ofoes('bow', [[-9, 30], [9, 31], [-8.6, 9.6], [9.4, 13.8], [-2.8, 14.4], [2.4, 5.6], [-8.6, -13], [9.4, -14], [-2, -15], [11, -32.6], [-11, -33]]), ...ofoes('bow_up', [[-17.4, 2, 1], [17.4, 2, 1], [-17.4, -5.6, 1], [17.4, -5.6, 1]]), omk('bow_heavy', 'enemy', -7.8, -30.6, 0, 180), omk('bow_heavy_2', 'enemy', 8.6, -29, 0, 180), omk('bow_heavy_3', 'enemy', 0, 10.4, 0, 180),
      ...hatches('bow', [[-17.8, 19.6], [17.8, 14.6], [-17.8, -11.4], [17.6, -23], [-8, -34.6], [11.4, -9.8]]), ...amk('bow_drop', 'drop', [[-8.8, lv(0), 25], [8.4, lv(0), 17.8], [-9.4, lv(0), 3.2], [8.6, lv(0), 2.6], [-2, lv(0), -30]], { from: 20 }), ...amk('bow_air', 'air', [[-24, 6, 10], [24, 6, -6], [0, 12, 12]]),
      ...amk('anchor', 'anchor', [[-14.7, lv(1) + 0.9, -2], [14.7, lv(1) + 0.9, -2], [-5, lv(3) + 0.9, 31.1], [5, lv(3) + 0.9, 31.1], [-3, 16, -30.9], [3, 16, -30.9]]), ...amk('rack', 'rack', [[-17.6, lv(0), 33.6], [17.6, lv(0), 33.6], [-17.6, lv(0), -34.6]]), ...amk('streamer', 'streamer', [[-20.1, 2.4, 36], [20.1, 2.4, 36], [-20.1, 2.4, -36], [20.1, 2.4, -36]]),
      ...opickups('bo', [[-19, 30], [19, 29], [-19, -21.4], [19, -12.6], [-19.2, -1, 1], [16.6, -35.8]], [[-13, 35.8], [13, 35.8], [18.8, -33], [-19, -33], [19.2, -1, 1]]),
      ...lamps([[-4.6, 15, 31.2], [4.6, 15, 31.2], [-19.9, 1.4, 28], [19.9, 1.4, 28], [-19.9, 1.4, 18], [19.9, 1.4, 18], [-14.7, 5.4, 3.8], [14.7, 5.4, 3.8], [-14.7, 5.4, -7.8], [14.7, 5.4, -7.8], [-19.9, 1.4, -21.6], [19.9, 1.4, -21.6], [-3.1, 6, -31], [3.1, 6, -31], [7, 3, -37.2]]), cam('cam_bow', 8, 9, 34, [-1, 3, -20]), cam('cam_bow_2', -8, 1.8, 6, [2, 9, -31]),
    ],
  };
};

// ═════════════════════════════ PART EIGHT: THE CUT (section 20 of docs/ARCHITECTURE.md, docs/handoff/canal.md)
// Four sections of canal going down to the sea. Every section is written in its own frame with its LOWEST bed at CD (level 0; beds step by ST = 4 m). at[1] is CUT.y: world y 0 is still the town's street, so all of it lies below that, and
// physics.groundY is CUT.ground while train 8 is on stage. How the heights fit: a pound is LOCK.shallow deep when it is low and LOCK.deep when it is high, its quay stands LOCK.quay over its bed, and
//   - the low water of one pound is the high water of the next one down (that is a lock),
//   - a barge (deck LOCK.free over the water) lies level with its own quay at high, and level with the quay of the next pound down at low,
//   - the floor of a gateway (GATEWAY over the bed) is the quay of the next section.
// `pounds`: {id, box: [x0, z0, x1, z1], bed, low, high, rest, floats, reach?: never goes down, culvert?: [x0, z0, x1, z1] (a tunnel that belongs to it, roof at `roof`), big?}.
// `gates`: {id, from, to, panels, valve, lane: {rect, dir: [x, z], open, y0, y1}, seconds?: how long its race runs (default WASH.seconds)}. `leaves`: dynamic colliders of kind 'gate' that get out of the way: {id, gate, open: 'low' (while all of `pounds` are low) | 'race' (while the race of the gate runs)}.
// `bywash`: channels that are no pounds: {id, gate, rect, floor}: a race runs down them and over the edge. `entry`, `exit`: [x, floor] of the doorways at the rear and in front.
// What the player can do decides the numbers, as before: 3.15 m up and 11.3 m across at the very most; out of the water WASH.out over the surface.
export const CD = 0.4;    // lowest bed of every section, in its own frame
/** How high each section stands (at[1]), where the world's floor is while the Cut is on stage, and the sea outside the gate at high and low water (world y). */
export const CUT = { y: { wharf: -5.2, flight: -17.2, dock: -21.2, harbour: -25.2 }, ground: -60, sea: { high: -20.5, low: -24.5 } };
/** Pounds. shallow, deep: metres of water over the bed at low and at high; quay: over the bed; free: a barge's deck over the water; move: seconds from one level to the other; rest: seconds until a pound that was disturbed goes back, settle: how long that takes; again: seconds until a paddle that moves no pound can be opened again. */
export const LOCK = { shallow: 0.3, deep: 4.3, quay: 5.2, free: 0.9, step: ST, move: 3, rest: 18, settle: 3, again: 8, capstan: 6 };
/**
 * Water that runs, and bodies in water. warn/warnBy: seconds between the plate and the race, by the player and by anybody else; seconds: how long it runs; speed: m/s; lee: how close downstream of something solid it does not take one; robots: what being thrown against something costs one.
 * wade, swim: depths; stroke: m/s; eyes: over the surface; out: how high an edge may stand over the water to pull out over it; slow: share of the speed left when wading. bullet: share of a shot that arrives at something `sunk` under the surface.
 * damage (before difficulty), least: health it always leaves; drop: seconds until Lark has you, up: seconds until you are put back. front: m/s, how fast the head of a race comes down its lane to look at; foam: seconds until its foam has gone (src/convoy/water/surface.js and src/fx/water.js draw by both). short: seconds until a light robot afloat is shorted out, float: the depth it floats in.
 */
export const WASH = { warn: 0.35, warnBy: 1.2, seconds: 2.2, speed: 11, lee: 2.6, robots: 120, wade: 0.5, swim: 1.3, slow: 0.6, stroke: 4, eyes: 0.35, out: 1.2, bullet: 0.25, sunk: 0.5, damage: 20, least: 5, drop: 0.8, up: 0.6, short: 2.5, float: 1, front: 14, foam: 1.4 };
const GATEWAY = LOCK.shallow + LOCK.free, qy = (n) => r3(lv(n) + LOCK.quay), FOOT = -0.6, BAR = 3.6, STONE = { surface: 'stone' }, OAK = { surface: 'timber' }, MUD = { surface: 'mud' };
/** Masonry from the foot of the section up to `top`. */
const ashlar = (name, x0, x1, z0, z1, top, y0 = FOOT, o = {}) => span(name, 'quay', x0, x1, y0, top, z0, z1, { ...STONE, ...o });
const revet = (name, x0, x1, y0, y1, z0, z1) => span(name, 'wall', x0, x1, y0, y1, z0, z1, STONE), bars = (name, x0, x1, y0, y1, z0, z1) => span(name, 'bars', x0, x1, y0, y1, z0, z1, STEEL);
/** The bed of a pound, or the floor of a by-wash. */
const bottom = (name, [x0, z0, x1, z1], y, o = {}) => span(name, 'bed', x0, x1, y - 1, y, z0, z1, { ...MUD, ...o }), beds = (pounds) => pounds.flatMap((p) => [bottom(`bed_${p.id}`, p.box, p.bed, { pound: p.id, ...p.floor }), ...(p.culvert ? [bottom(`bed_${p.id}_c`, p.culvert, p.bed, { pound: p.id })] : [])]);
const pound = (id, box, n, rest, o = {}) => ({ id, box, bed: lv(n), low: r3(lv(n) + LOCK.shallow), high: r3(lv(n) + LOCK.deep), rest, floats: [], ...o });
/** A barge on a pound. The number is the platform's: barge_<i>. */
const float = (i, kind, x, z, ry = 0) => ({ id: `barge_${i}`, kind, x, z, ry });
/** Where water runs: over a floor at y. h: how far up it takes somebody (default: to the surface of a full pound). */
const wash = (rect, y, dir, open, h = LOCK.deep + 0.2) => ({ rect, dir, open, y0: r3(y - 0.3), y1: r3(y + h) });
const gateData = (gates) => gates.map((g) => ({ ...g, panels: g.panels.map((_, i) => `plate_${g.id}${i ? `_${i + 1}` : ''}`), valve: `valve_${g.id}` }));
const paddles = (gates) => gates.flatMap((g) => [...g.panels.map(([x, y, z, ry], i) => mk(`plate_${g.id}${i ? `_${i + 1}` : ''}`, 'plate', x, y, z, ry, { gate: g.id })), mk(`valve_${g.id}`, 'valve', ...g.valve, (Math.atan2(-g.lane.dir[0], -g.lane.dir[1]) * 180) / Math.PI, { gate: g.id })]);
const leaf = (name, gate, x0, x1, y0, y1, z0, z1, o = {}) => span(name, 'gate', x0, x1, y0, y1, z0, z1, dyn({ ...OAK, gate, ...o }));
/** A dam 1.2 m thick across a pound at z0..z1, with a gateway 4.4 m wide from `sill` up, its leaf, and the plank walk over it. */
const dam = (id, gate, x0, x1, z0, z1, sill, top) => { const m = (z0 + z1) / 2; return [ashlar(`dam_${id}_l`, x0, -2.2, z0, z1, top), ashlar(`dam_${id}_r`, 2.2, x1, z0, z1, top), ashlar(`dam_${id}_sill`, -2.2, 2.2, z0, z1, sill), leaf(`leaf_${id}`, gate, -2.2, 2.2, sill, top - 0.2, m - 0.2, m + 0.2), plankwalk(`walk_${id}`, -2.2, 2.2, z0 + 0.1, z1 - 0.1, top), span(`rail_${id}`, 'rail', -2.2, 2.2, top, top + 1, z1 - 0.2, z1 - 0.1, STEEL)]; };
const plankwalk = (name, x0, x1, z0, z1, y) => span(name, 'gatewalk', x0, x1, y - 0.2, y, z0, z1, OAK);
/** Three steps from a bed up to a gateway: along z, the highest at z1 (which is further on than z0). */
const steps = (id, x0, x1, z0, z1, y) => [1, 2, 3].map((i) => { const d = (z1 - z0) / 3; return ashlar(`step_${id}${i}`, x0, x1, z0 + d * (i - 1), z1, r3(y + 0.4 * i), y); });
/** End wall across a section with a doorway 4.4 x 3.2 m at [x, floor], and its door. */
const bulk = (name, X, z0, z1, y1, way, gate = null, low = FOOT) => { const [gx, gy] = way; return [revet(`${name}_l`, -X, gx - 2.2, low, y1, z0, z1), revet(`${name}_r`, gx + 2.2, X, low, y1, z0, z1), revet(`${name}_top`, gx - 2.2, gx + 2.2, gy + 3.2, y1, z0, z1), ashlar(`${name}_sill`, gx - 2.2, gx + 2.2, z0, z1, gy, low), ...(gate ? [span(gate, 'door', gx - 2.2, gx + 2.2, gy, gy + 3.2, z0 + 0.1, z0 + 0.4, dyn(OAK))] : [])]; };
const bollard = (name, x, z, y) => cyl(name, 'bollard', x, z, 0.35, 0.9, { y0: y, ...STEEL }), lot = (name, x, z, y, s = 1.3) => on(name, 'crate', x, z, s, s, s, { y0: y, surface: 'wood', lot: true }), chest = (name, x, z, y, turn = false) => on(name, 'crate', x, z, turn ? 1.2 : 2.4, 1.15, turn ? 2.4 : 1.2, { y0: y, surface: 'wood', lot: true });
const gear = (name, x, z, y) => on(name, 'paddlegear', x, z, 0.7, 1.6, 0.7, { y0: y, ...STEEL }), beam = (name, x, z, y, w, d) => on(name, 'beam', x, z, w, 1.1, d, { y0: y, ...OAK });
/** Rungs in a wall, from the bed (or any height on the way) up to `top`. Which wall: 'l' at -x, 'r' at +x, 'f' at -z, 'b' at +z; at: where that wall stands, along: where on it. The marker is 0.4 m off the wall and faces it. */
const RUNGS = { l: [1, 0, 90], r: [-1, 0, -90], f: [0, 1, 0], b: [0, -1, 180] }, rungs = (id, list) => list.map(([side, at, along, y, top], i) => { const [dx, dz, ry] = RUNGS[side]; return mk(`rung_${id}_${i + 1}`, 'rung', dx ? at + dx * 0.4 : along, y, dz ? at + dz * 0.4 : along, ry, { pound: id, top }); });
/** What belongs to every pound: posts with painted marks, and where its barges lie. */
const poundMarks = (pounds, posts) => pounds.flatMap((p) => [...(posts[p.id] ?? []).map(([x, z, ry = 0], i) => mk(`post_${p.id}${i ? `_${i + 1}` : ''}`, 'post', x, p.bed, z, ry, { pound: p.id })), ...p.floats.map((f, i) => mk(`float_${p.id}${i ? `_${i + 1}` : ''}`, 'float', f.x, p.low, f.z, f.ry, { barge: f.id, pound: p.id }))]);
/** Lists of [x, z] at one height, and of [x, z, ry]. */
const at8 = (y, list) => list.map(([x, z]) => [x, z, y]), lamps8 = (list) => list.map(([x, y, z], i) => mk(`lamp_${i + 1}`, 'light', x, y, z)), cam8 = (name, x, y, z, look) => mk(name, 'camera', x, y, z, (Math.atan2(x - look[0], z - look[2]) * 180) / Math.PI, { look });
const cmk = (name, type, x, y, z, ry = 0, o = {}) => mk(name, type, x, y, z, ry, o);

// ───────────────────────────── WHARF: Basin Nine itself, behind the brine works. The lesson. A by-wash crosses the quay, a crew stands on the bridge over it, the plate is on this side. Then lock 9: the way out of here is through its lower gates, and it is full.
const wharf = () => {
  const L = 48, W = 44, T = qy(0), B = lv(0), S = r3(B + GATEWAY), OVERFLOW = r3(T - 3), pounds = [
    pound('w1', [-14, 3.8, 5, 20], 0, 'high', { reach: true, floats: [float(1, 'barge', -4.5, 17, 90), float(2, 'lighter', -11.8, 9.4)] }), pound('w2', [-5, -17, 5, 2.6], 0, 'high'),
  ], gates = [
    { id: 'w1', from: 'reach', to: 'weir', panels: [[9.2, T + 1.3, 0.62, 180], [8.6, T + 1.3, -6.62, 0]], valve: [6, OVERFLOW + 1.2, -3], lane: /* up to the knees of whoever stands on the bridge */ wash([6.2, -4.7, 22, -1.3], OVERFLOW, [1, 0], true, 3.8) },
    { id: 'w2', from: 'w2', to: 'weir', panels: [[7.4, T + 1.3, -11.28, 180], [-7.4, T + 1.3, -5.28, 180]], valve: [-5.6, B + 1.2, -10], lane: wash([-22, -11.7, -5.8, -8.3], B, [-1, 0], true, 3) },
  ];
  return {
    id: 'wharf', name: 'The Wharf', size: [W, CD, L], entry: null, exit: [0, S], fall: -2.5, pounds, gates: gateData(gates), leaves: [{ id: 'leaf_w1', gate: null, open: 'never' }, { id: 'leaf_w2', gate: 'w2', open: 'low', pounds: ['w2'] }], bywash: [{ id: 'c1', gate: 'w1', rect: [5.6, -5, 22, -1], floor: OVERFLOW }, { id: 'c2', gate: 'w2', rect: [-22, -12, -5.4, -8], floor: B }],
    colliders: [
      ...beds(pounds), bottom('bed_c1', [5.6, -5, 22, -1], OVERFLOW), bottom('bed_c2', [-22, -12, -5.4, -8], B),
      // Quays round Basin Nine and on both sides of the lock; the by-washes cut them in two.
      ashlar('quay_back', -22, 22, 20, 23.4, T), ashlar('quay_l', -22, -14, 2.6, 20, T), ashlar('quay_r', 5, 22, -1, 20, T), ashlar('quay_lm', -22, -5, -8, 2.6, T), ashlar('quay_lf', -22, -5, -23.4, -12, T), ashlar('quay_rf', 5, 22, -23.4, -5, T), ashlar('mouth_1', 5, 5.6, -5, -1, T), ashlar('mouth_2', -5.4, -5, -12, -8, T),
      ashlar('dam_w1_a', -14, -5, 2.6, 3.8, T), ...dam('w1', null, -5, 5, 2.6, 3.8, B, T), ...dam('w2', 'w2', -5, 5, -18.2, -17, S, T), ...steps('w2', -2.2, 2.2, -14.9, -17, B), ashlar('tail_bay', -5, 5, -23.4, -18.2, S),
      slope('stair_w2l', 'ladder', -4.35, 1.3, 2.5, T, -3.3, B, STONE), slope('stair_w2r', 'ladder', 4.35, 1.3, 2.5, T, -3.3, B, STONE),
      // The bridges: a swing bridge over the overflow, a plank walk over the tail race.
      plankwalk('swing', 10, 13, -5, -1, T), span('rail_swing', 'rail', 10, 10.1, T, T + 1, -5, -1, STEEL), plankwalk('walk_c2', -14, -12, -12, -8, T), span('rail_c2', 'rail', -12.1, -12, T, T + 1, -12, -8, STEEL),
      revet('wall_rear', -22, 22, T, T + 5, 23.4, 24), revet('wall_l1', -22, -21.4, T, T + 5, -8, 23.4), revet('wall_l2', -22, -21.4, T, T + 5, -23.4, -12), revet('wall_r1', 21.4, 22, T, T + 5, -1, 23.4), revet('wall_r2', 21.4, 22, T, T + 5, -23.4, -5), ...bulk('wall_front', 22, -24, -23.4, T + 1.1, [0, S], 'gate'), bars('bars_front', -22, 22, T + 1.1, T + BAR, -23.8, -23.6),
      span('cabin_1', 'cabin', 15.4, 20.4, T, T + 3.4, -20.6, -15.6, { surface: 'plaster' }), span('cabin_2', 'cabin', -21, -17, T, T + 3.4, -3.6, 1.6, { surface: 'plaster' }),
      gear('gear_w1', 9.2, 0.2, T), gear('gear_w1b', 8.6, -6.2, T), gear('gear_w2', 7.4, -11.7, T), gear('gear_w2b', -7.4, -5.7, T), beam('beam_w1', -6.8, 3.2, T, 3.4, 0.5), beam('beam_w2l', -7, -17.6, T, 3.6, 0.5), beam('beam_w2r', 7, -17.6, T, 3.6, 0.5),
      bollard('bollard_1', 6.2, 8, T), bollard('bollard_2', 6.2, 15, T), bollard('bollard_3', -14.8, 8, T), bollard('bollard_4', 5.9, -8.6, T), bollard('bollard_5', -5.9, 0.6, T),
      chest('lot_1', 15.2, 9.4, T), chest('lot_2', 10.4, 6, T), chest('lot_3', 17.8, 3.2, T, true), lot('lot_4', 19.6, 14, T), chest('lot_5', 11.6, -9.4, T), chest('lot_6', 17, -8.8, T, true), chest('lot_7', 11.4, -15.4, T), chest('lot_8', -9.8, -2.4, T, true), chest('lot_9', -16.2, -14.6, T), chest('lot_10', -9.6, -14.6, T, true), lot('lot_11', -17.6, 12, T), chest('lot_12', -17.6, 5.4, T),
    ],
    markers: [
      cmk('wharf_start', 'spawn', 13, T, 19), cmk('cp_wharf', 'checkpoint', 13, T, 19), cmk('cp_wharf_mid', 'checkpoint', 9, T, -8.9), cmk('gate_wharf', 'objective', 0, S, -21.8), ...paddles(gates), ...rungs('w1', [['r', 5, 11, B, T], ['l', -14, 5.2, B, T]]), ...rungs('w2', [['l', -5, -13, B, T], ['r', 5, -6.4, B, T]]), ...rungs('tail', [['l', -5, -21, S, T]]), ...rungs('c1', [['b', -1, 15.6, OVERFLOW, T], ['f', -5, 16.2, OVERFLOW, T]]), ...rungs('c2', [['b', -8, -17, B, T], ['f', -12, -9, B, T]]), ...poundMarks(pounds, { w1: [[4.8, 7, -90], [-13.8, 13, 90]], w2: [[4.8, -6, -90], [-4.8, -6, 90]] }),
      ...foes('wharf', at8(T, [[8.4, 4.4], [14.6, 2.6], [19.8, 7], [14.8, -7.4], [18.6, -11.6], [-10, 0.6], [-17.6, -6.4], [-7, -15.4], [8.6, -14.4]])), ...foes('wharf_lane', at8(T, [[10.9, -1.9], [12.2, -2.7], [10.9, -3.4], [12.1, -4.2]])), ...foes('wharf_lane_w2', at8(B, [[-17.6, -9.2], [-14.4, -10.8], [-11.2, -9.4], [-8, -10.6]])), ...foes('wharf_bed', at8(B, [[0, -4], [-2, -9], [2.4, -12]])), cmk('wharf_heavy', 'enemy', 13.6, T, -12, 180), cmk('wharf_heavy_2', 'enemy', -12.6, T, -17.6, 180),
      ...amk('wharf_hatch', 'climb', [[5.7, T, 13.4, -90], [5.7, T, 5.6, -90], [-14.7, T, 15, 90], [5.7, T, -13.4, -90], [-5.7, T, -20.4, 90]]), ...amk('wharf_drop', 'drop', [[17.9, T, -14.4], [-15.9, T, -1], [16.8, T, 15.8], [-19, T, 17]], { from: T + 6 }), ...amk('wharf_air', 'air', [[-2, T + 5, 10], [17, T + 6, -2], [-16, T + 5, -10]]), ...amk('wharf_surface', 'surface', [[-8, pounds[0].high, 11], [1.6, pounds[0].high, 8], [0, pounds[1].high, -5]]),
      ...pickups('wh', at8(T, [[19.8, 19], [20, 1], [19.4, -7], [-20, -13.4]]), at8(T, [[19.4, 21.6], [6.6, -20.6], [-20.2, 3.4]])), cmk('barrel_wh1', 'barrel', 16.8, T, -2 + 2.6), cmk('barrel_wh2', 'barrel', -15.8, T, -6), cmk('barrel_wh3', 'barrel', 13.4, T, -18.6),
      ...lamps8([[7.4, T + 3.6, 18.6], [7.4, T + 3.6, 6.4], [-15.4, T + 3.6, 11], [9.4, T + 3.6, -0.2], [14.2, T + 3.6, -5.8], [-11.2, T + 3.6, -7.4], [6.2, T + 3.6, -14.8], [-6.2, T + 3.6, -14.8], [-1.8, S + 3, -23.2], [1.8, S + 3, -23.2], [17.9, T + 3, -15.4], [20.6, T + 2.4, 21.8]]), cam8('cam_wharf', 16, T + 4, 21.6, [0, T, -4]), cam8('cam_wharf_2', -12, T + 2.4, 1, [4, S, -20]),
    ],
  };
};

// ───────────────────────────── FLIGHT: three chambers one below the other. What leaves one arrives in the next. Down beside the first (or in it, on the lighter); over the second only on its barge, for the walls beside it are cabins; round the third there is a side pond, a tail race and the big fight.
const flight = () => {
  const L = 72, W = 44, Q2 = qy(2), Q1 = qy(1), Q0 = qy(0), B2 = lv(2), B1 = lv(1), B0 = lv(0), S1 = r3(B2 + GATEWAY), OVER2 = r3(Q1 + 0.7), OUT = r3(B0 + GATEWAY), pounds = [
    pound('f1', [-6, 16.2, 6, 30], 2, 'high', { floats: [float(3, 'lighter', 3.9, 23)] }), pound('f2', [-6, -10, 6, 9], 1, 'low', { floats: [float(4, 'barge', 2.8, -0.5)] }), pound('f3', [-8, -31.6, 8, -17], 0, 'low', { big: true, floats: [float(5, 'lighter', -6, -27)] }), pound('f4', [-20, -26, -11, -16.6], 0, 'high'),
  ], gates = [
    { id: 'f1', from: 'f1', to: 'f2', panels: [[-7.6, Q2 + 1.3, 17.62, 180], [4, Q1 + 1.7, 14.9, 0]], valve: [-3, B1 + 1.2, 8.9], lane: wash([-5.7, -9.6, -0.5, 8.7], B1, [0, -1], false) },
    { id: 'f2', from: 'f2', to: 'f3', panels: [[-4.4, OVER2 + 1.3, -10.68, 180], [-3.4, Q0 + 1.7, -12.5, 0]], valve: [0, B0 + 1.2, -17.1], lane: wash([-3.2, -31.2, 3.2, -17.2], B0, [0, -1], false) },
    { id: 'f3', from: 'f3', to: 'weir', panels: [[-9.8, Q0 + 1.3, -28.98, 180], [9.4, Q0 + 1.3, -32.38, 180]], valve: [-8.7, B0 + 1.2, -33.4], lane: wash([-22, -35.1, -8.9, -31.7], B0, [-1, 0], true, 3) },
    { id: 'f4', from: 'f4', to: 'f3', panels: [[-9.5, Q0 + 1.3, -15.18, 180], [-9.5, Q0 + 1.3, -25.02, 0]], valve: [-8.1, B0 + 1.2, -20.4], lane: wash([-7.8, -22.4, 3.9, -18.4], B0, [1, 0], false) },
  ];
  return {
    id: 'flight', name: 'The Flight', size: [W, CD, L], entry: [0, Q2], exit: [14, OUT], fall: -2.5, pounds, gates: gateData(gates), leaves: [{ id: 'leaf_f1', gate: 'f1', open: 'low', pounds: ['f1'] }], bywash: [{ id: 'c3', gate: 'f3', rect: [-22, -35.4, -8.4, -31.4], floor: B0 }],
    colliders: [
      ...beds(pounds), bottom('bed_c3', [-22, -35.4, -8.4, -31.4], B0), ...bulk('wall_rear', 22, 35.4, 36, Q2 + 5, [0, Q2]), ashlar('quay_in', -22, 22, 30, 35.4, Q2), ashlar('quay_2l', -22, -6, 15, 30, Q2), ashlar('quay_2r', 6, 22, 15, 30, Q2),
      ...dam('f1', 'f1', -6, 6, 15, 16.2, S1, Q2), ...steps('f1', -2.2, 1.9, 18.3, 16.2, B2),
      // The first step down: a flight of steps on either side. The second floor of quays, and the cabins that shut it off.
      ashlar('cross_1', -22, 22, 9, 15, Q1), ashlar('quay_1l', -22, -6, 3, 9, Q1), ashlar('quay_1r', 6, 22, 3, 9, Q1), slope('stair_2l', 'ladder', -19.6, 2.2, 15, Q2, 10.4, Q1, STONE), slope('stair_2r', 'ladder', 19.6, 2.2, 15, Q2, 10.4, Q1, STONE),
      ashlar('quay_c_l', -22, -6, -13.4, 3, Q1), ashlar('quay_c_r', 6, 22, -13.4, 3, Q1), span('cabins_l', 'cabin', -22, -6, Q1, Q2 + 0.4, -13.4, 3, { surface: 'plaster' }), span('cabins_r', 'cabin', 6, 22, Q1, Q2 + 0.4, -13.4, 3, { surface: 'plaster' }), ashlar('over_2', -6, 6, -12.4, -10, OVER2), span('rail_over', 'rail', -6, 1.6, OVER2, OVER2 + 1, -12.3, -12.2, STEEL),
      // The bottom floor of quays round the third chamber: the side pond and the tail race on the left, the steps out on the right.
      ashlar('quay_0b', -22, 22, -15.2, -13.4, Q0), ashlar('quay_0a', -6, 6, -13.4, -12.4, Q0), ashlar('quay_0d', -8, 8, -17, -15.2, Q0), ashlar('quay_0p', -11, -8, -31.4, -15.2, Q0), ashlar('quay_0l', -22, -11, -16.6, -15.2, Q0), ashlar('quay_0o', -22, -20, -31.4, -16.6, Q0), ashlar('quay_0m', -20, -11, -31.4, -26, Q0), ashlar('mouth_3', -8.4, -8, -35.4, -31.4, Q0), ashlar('quay_0f', -8, 11.8, -35.4, -31.6, Q0), ashlar('quay_0r', 8, 11.8, -31.6, -15.2, Q0), ashlar('quay_0s', 11.8, 16.2, -25.4, -15.2, Q0), ashlar('quay_0t', 16.2, 22, -35.4, -15.2, Q0),
      slope('stairs_out', 'stairs', 14, 4.4, -25.4, Q0, -30, OUT, STONE), ashlar('floor_out', 11.8, 16.2, -35.4, -25.4, r3(OUT - 0.001), FOOT), ashlar('under_out', 11.8, 16.2, -27.7, -25.4, 3.3, OUT), slope('stair_f3', 'ladder', 7.35, 1.3, -17.1, Q0, -22.9, B0, STONE),
      span('rail_out_l', 'rail', 11.7, 11.8, Q0, Q0 + 1, -35.4, -25.6, STEEL), span('rail_out_r', 'rail', 16.2, 16.3, Q0, Q0 + 1, -35.4, -25.6, STEEL),
      revet('wall_l1', -22, -21.4, Q2, Q2 + 5, 15, 35.4), revet('wall_r1', 21.4, 22, Q2, Q2 + 5, 15, 35.4), revet('wall_l2', -22, -21.4, Q1, Q2 + 5, 3, 15), revet('wall_r2', 21.4, 22, Q1, Q2 + 5, 3, 15), revet('wall_l3', -22, -21.4, Q0, Q0 + 5, -31.4, -13.4), revet('wall_r3', 21.4, 22, Q0, Q0 + 5, -35.4, -13.4), ...bulk('wall_front', 22, -36, -35.4, Q0 + 1.1, [14, OUT], 'gate'), bars('bars_front', -22, 22, Q0 + 1.1, Q0 + BAR, -35.8, -35.6),
      span('cabin_0', 'cabin', 17, 21, Q0, Q0 + 3.4, -24.6, -19.6, { surface: 'plaster' }), span('pumphouse', 'cabin', -19.4, -15.4, Q0, Q0 + 3, -31, -27.6, { surface: 'plaster' }),
      gear('gear_f1', -7.6, 17.2, Q2), gear('gear_f2', -4.4, -11.1, OVER2), gear('gear_f3', -9.8, -29.4, Q0), gear('gear_f3b', 9.4, -32.8, Q0), gear('gear_f4', -9.5, -15.6, Q0), gear('gear_f4b', -9.5, -24.6, Q0), beam('beam_f1l', -8.4, 15.6, Q2, 4, 0.5), beam('beam_f1r', 8.4, 15.6, Q2, 4, 0.5),
      bollard('bollard_1', -6.9, 26, Q2), bollard('bollard_2', 6.9, 21, Q2), bollard('bollard_3', -7, 6, Q1), bollard('bollard_4', 7, 4.6, Q1), bollard('bollard_5', 8.9, -18, Q0), bollard('bollard_6', 8.9, -28.6, Q0), bollard('bollard_7', -4.6, -32.6, Q0),
      chest('lot_1', -11.4, 28.4, Q2), chest('lot_2', 11.6, 25.6, Q2, true), chest('lot_3', 15.4, 19.4, Q2), lot('lot_4', -15.6, 21, Q2), chest('lot_5', -3, 12.4, Q1), chest('lot_6', 9.8, 10.4, Q1, true), chest('lot_7', -10.2, 8.4, Q1), chest('lot_8', 14.6, 6.4, Q1), chest('lot_9', -15.8, 11.4, Q1, true), chest('lot_10', 13.4, -17.6, Q0), chest('lot_11', 10, -22.4, Q0, true), chest('lot_12', 2.4, -33.6, Q0), chest('lot_13', 18.8, -28.6, Q0), chest('lot_14', -13.2, -28.8, Q0, true),
      on('blocks_1', 'blocks', 5.1, -18.6, 1.2, 1.2, 1.2, { y0: B0, ...OAK }), on('blocks_2', 'blocks', 4.9, -26, 1.2, 1.2, 2.2, { y0: B0, ...OAK }),
    ],
    markers: [
      cmk('cp_flight', 'checkpoint', 0, Q2, 33.2), cmk('cp_flight_mid', 'checkpoint', 13, Q1, 12.6), cmk('cp_flight_big', 'checkpoint', 0.2, OVER2, -10.95), cmk('gate_flight', 'objective', 14, OUT, -33.8), ...paddles(gates),
      ...rungs('f1', [['l', -6, 24, B2, Q2], ['r', 6, 29, B2, Q2], ['b', 30, -2, B2, Q2]]), ...rungs('f2', [['l', -6, 5, B1, Q1], ['r', 6, 6.4, B1, Q1], ['b', 9, -4.8, B1, Q1]]), ...rungs('f3', [['r', 8, -26.7, B0, Q0], ['f', -31.6, 5.4, B0, Q0], ['b', -17, -6.4, B0, Q0]]), ...rungs('f4', [['r', -11, -19, B0, Q0], ['l', -20, -23, B0, Q0]]), ...rungs('c3', [['b', -31.4, -12, B0, Q0], ['b', -31.4, -20.6, B0, Q0]]), ...rungs('over', [['b', -12.4, 3.6, Q0, OVER2]]), ...poundMarks(pounds, { f1: [[-5.8, 20, 90]], f2: [[-5.8, 1, 90]], f3: [[-7.8, -18, 90], [7.8, -25, -90]], f4: [[-19.8, -20, 90]] }),
      ...foes('flight', [[-10.6, 24.6, Q2], [10, 28.6, Q2], [14.2, 22.4, Q2], [-13.4, 17.6, Q2], [9.4, 17.8, Q2], [-1, 14, Q1], [5.6, 11.4, Q1], [-9, 4.4, Q1], [10.4, 4.8, Q1], [-17.6, 6, Q1]]), ...foes('flight_lane', at8(B1, [[-3.4, 6.4], [-1.6, 3], [-4.2, -1], [-2, -6]])), ...foes('flight_lane_f2', at8(B0, [[-1.6, -18.8], [1.8, -23.8], [-2, -25.6], [0.8, -29]])), ...foes('flight_lane_f4', at8(B0, [[-6.4, -19.4], [-4.6, -21.4], [2.4, -19.2], [-0.6, -21.2]])), ...foes('flight_lane_f3', at8(B0, [[-19, -33], [-16.2, -34.2], [-13.4, -32.6], [-10.6, -34]])),
      ...foes('flight_up', [[5, -11.8, OVER2], [4, -10.7, OVER2], [-1.4, 15.6, Q2], [1.4, 15.6, Q2]]), ...foes('flight_big', at8(Q0, [[-14.4, -14.6], [10.4, -16.6], [18.6, -17.2], [10, -27.4], [-9.6, -18], [-3, -33.6], [6.6, -33.6], [19, -31.4], [-12.4, -30.6], [2, -14.4]])), cmk('flight_heavy', 'enemy', -4.2, Q1, 10.4, 180), cmk('flight_heavy_2', 'enemy', 14, Q0, -21.4, 180), cmk('flight_heavy_3', 'enemy', -0.6, Q0, -33.4, 180),
      ...amk('flight_hatch', 'climb', [[-6.7, Q2, 23, 90], [6.7, Q1, 7.4, -90], [-6.7, Q1, 7.8, 90], [8.7, Q0, -20, -90], [-8.8, Q0, -27.6, 90], [-3.4, Q0, -32.4, 0]]), ...amk('flight_drop', 'drop', [[18.6, Q1, 5], [-18.4, Q1, 4.4], [15, Q0, -16], [-12, Q0, -15.9]], { from: Q2 + 1 }), cmk('flight_drop_5', 'drop', 16.9, Q0, -26.4, 180, { from: Q0 + 5 }), ...amk('flight_air', 'air', [[0, Q2 + 5, 6], [-14, Q0 + 9, -22], [12, Q0 + 9, -26]]),
      ...amk('flight_surface', 'surface', [[-2, pounds[0].high, 27], [-3, pounds[0].high, 19.4], [-15.6, pounds[3].high, -21], [-13, pounds[3].high, -24.4], [-3, pounds[1].high, -8.6], [4, pounds[2].high, -29.6]]), ...amk('flight_dive', 'dive', [[9.4, Q0, -26.2, -90], [5.4, Q0, -33, 0]], { pound: 'f3' }),
      ...pickups('fl', [[-19.6, 33.6, Q2], [19.8, 17, Q2], [-20, 7.6, Q1], [20, 9.4, Q1], [20.2, -14.6, Q0], [-21, -29.4, Q0], [18.4, -34, Q0]], [[19.4, 33.6, Q2], [20, 4.4, Q1], [-21, -15.2 + 1, Q0], [10.4, -34.4, Q0]]), cmk('barrel_fl1', 'barrel', 13.2, Q2, 27.6), cmk('barrel_fl2', 'barrel', -12.6, Q1, 10), cmk('barrel_fl3', 'barrel', 17, Q0, -16), cmk('barrel_fl4', 'barrel', -12, Q0, -30),
      ...lamps8([[-7.4, Q2 + 3.6, 29], [7.4, Q2 + 3.6, 19.6], [-1.8, Q2 + 3, 35.2], [1.8, Q2 + 3, 35.2], [-3, Q1 + 3, 14.8], [16, Q1 + 3.6, 9.8], [-16, Q1 + 3.6, 8.6], [-5.7, Q1 + 3.4, -4], [5.7, Q1 + 3.4, -4], [-9.4, Q0 + 3.6, -16.6], [9.2, Q0 + 3.6, -16.4], [9.2, Q0 + 3.6, -30], [-9.4, Q0 + 3.6, -30.6], [-20.8, Q0 + 3.4, -25], [12, OUT + 3, -35.2], [16, OUT + 3, -35.2]]), cam8('cam_flight', 9, Q2 + 4, 34, [-1, Q0, -20]), cam8('cam_flight_2', -7, Q1 + 2, 13, [2, Q0, -30]),
    ],
  };
};

// ───────────────────────────── DOCK: the graving dock and the pump house, under one roof. The forebay is full and the culvert out of it is a tunnel only when it is empty. The dock is dry and can be drowned, or swept out. Then up on its quay and through to the pumps.
const graving = () => {
  const L = 72, W = 52, X = 26, T = qy(0), B = lv(0), S = r3(B + GATEWAY), R = 15, HEAD = r3(B + 3), pounds = [
    pound('d1', [-20, 23, 2, 34], 0, 'high', { culvert: [-9, 14, -5, 23], roof: HEAD, floats: [float(6, 'lighter', -13, 28.4, 90)] }), pound('d2', [-14, -15, 14, 14], 0, 'low', { big: true, floor: STONE /* a dry dock is paved */, floats: [float(7, 'pontoon', 4.6, -11.6)] }),
  ], gates = [
    { id: 'd1', from: 'd1', to: 'weir', panels: [[17.4, T + 1.3, 27.38, 0], [4, T + 1.3, 24.42, 180]], valve: [22.2, B + 1.2, 32.8], lane: wash([20.3, 22.2, 24.2, 32.6], B, [0, -1], true, 3) },
    { id: 'd2', from: 'd2', to: 'weir', panels: [[-15.6, T + 1.3, 0.62, 180], [-15.6, T + 1.3, -0.62, 0]], valve: [-10.5, B + 1.2, 13.8], lane: wash([-12.6, -19.8, -8.4, 13.6], B, [0, -1], true) },
    { id: 'd3', from: 'reach', to: 'd2', panels: [[15.6, T + 1.3, 4.62, 180], [6, T + 1.3, 15.38, 0]], valve: [10, B + 1.2, 13.8], lane: wash([7.6, -14.4, 12.4, 13.6], B, [0, -1], false) },
  ], way = [17, 21], under = (n, z0, z1, top) => [ashlar(`${n}_l`, -X, -9, z0, z1, top), ashlar(`${n}_r`, -5, X, z0, z1, top), span(`${n}_c`, 'culvert', -9, -5, HEAD, top, z0, z1, STONE)];
  return {
    id: 'dock', name: 'The Graving Dock', size: [W, CD, L], entry: [14, T], exit: [0, S], fall: -2.5, roofed: true, pounds, gates: gateData(gates), leaves: [{ id: 'leaf_d1', gate: 'd1', open: 'low', pounds: ['d1', 'd2'] }, { id: 'leaf_d2', gate: 'd2', open: 'race' }], bywash: [{ id: 'c4', gate: 'd1', rect: [20, 22, 24.5, 33], floor: B }, { id: 'sump', gate: 'd2', rect: [-13, -20, -8, -17], floor: null }],
    colliders: [
      ...beds(pounds), bottom('bed_c4', [20, 25, 24.5, 33], B), ...bulk('wall_rear', X, 35.4, 36, R, [14, T]), span('roof', 'roof', -X, X, R, R + 0.6, -36, 36, STEEL), revet('wall_l', -X, -X + 0.6, S, R, -35.4, 35.4), revet('wall_r', X - 0.6, X, S, R, -35.4, 35.4),
      // The entrance hall: the forebay on the left, a drain with a crew in it on the right.
      ashlar('quay_in', 2, 20, 22, 35.4, T), ashlar('quay_w', -X, -20, 22, 35.4, T), ashlar('quay_n', -20, 2, 34, 35.4, T), ashlar('quay_e', 24.5, X, 22, 35.4, T), ashlar('quay_ne', 20, 24.5, 33, 35.4, T), ashlar('sill_l', -20, -9, 22, 23, T), ashlar('sill_r', -5, 2, 22, 23, T), span('sill_c', 'culvert', -9, -5, HEAD, T, 22, 23, STONE),
      ...under('wall_head', 20, 22, R), ...under('quay_b', 14, 20, T), leaf('leaf_d1', 'd1', -9, -5, B, HEAD, 14.1, 14.5),
      // The dock: 28 x 29 m, a barge on the blocks in the middle, a sluice in front on the left.
      ashlar('quay_l', -X, -14, -15, 14, T), ashlar('quay_r', 14, X, -15, 14, T), ashlar('wall_mid_1', -X, -13, -17, -15, R), ashlar('wall_mid_2', -8, way[0], -17, -15, R), ashlar('wall_mid_3', way[1], X, -17, -15, R), ashlar('wall_mid_w', ...way, -17, -15, T), span('wall_mid_t', 'wall', ...way, T + 3.2, R, -17, -15, STONE), span('wall_mid_s', 'culvert', -13, -8, HEAD, R, -17, -15, STONE), bottom('bed_sluice', [-13, -17, -8, -15], B, STONE), leaf('leaf_d2', 'd2', -13, -8, B, HEAD, -16.4, -16),
      slope('stair_d2l', 'ladder', -13.35, 1.3, -14.9, T, -9.1, B, STONE), slope('stair_d2r', 'ladder', 13.35, 1.3, -14.9, T, -9.1, B, STONE), on('blocks_hulk', 'blocks', -1.5, 0, 4.4, 1.2, 17.4, { y0: B, ...OAK }), span('hulk', 'barge', -4, 1, B + 1.2, B + 3, -9, 9, { ...OAK, hulk: true }),
      on('blocks_1', 'blocks', 4.6, 9.4, 2.4, 1.2, 1.2, { y0: B, ...OAK }), on('blocks_2', 'blocks', 5, 2, 1.2, 1.2, 2.4, { y0: B, ...OAK }), on('blocks_3', 'blocks', 4.6, -5, 2.4, 1.2, 1.2, { y0: B, ...OAK }), on('blocks_4', 'blocks', -6.4, 6, 1.2, 1.2, 2.4, { y0: B, ...OAK }), on('blocks_5', 'blocks', -6.6, -3.6, 1.2, 1.2, 2.4, { y0: B, ...OAK }), on('blocks_6', 'blocks', -2.4, -12, 2.4, 1.2, 1.2, { y0: B, ...OAK }), on('blocks_7', 'blocks', -1, 11.6, 2.4, 1.2, 1.2, { y0: B, ...OAK }),
      // The pump hall, a gallery down from the quay, three pumps, the sump behind a rail.
      ashlar('hall_1', -X, -13, -35.4, -17, S), ashlar('hall_2', -13, -8, -35.4, -20, S), ashlar('hall_3', -8, X, -35.4, -17, S), ashlar('gallery', 14, X, -21, -17, T), slope('stairs_hall', 'stairs', 19, 3.6, -21, T, -25.6, S, STONE), span('rail_g1', 'rail', 14, 17.2, T, T + 1, -21, -20.9, STEEL), span('rail_g2', 'rail', 20.8, X - 0.6, T, T + 1, -21, -20.9, STEEL), span('rail_g3', 'rail', 14, 14.1, T, T + 1, -20.9, -17, STEEL), span('rail_s1', 'rail', -13.1, -7.9, S, S + 1, -20.2, -20.1, STEEL), span('rail_s2', 'rail', -13.2, -13.1, S, S + 1, -20.2, -17, STEEL), span('rail_s3', 'rail', -7.9, -7.8, S, S + 1, -20.2, -17, STEEL),
      ...[[-17, -27], [-6, -28], [7, -28]].map(([x, z], i) => cyl(`pumpcase_${i + 1}`, 'pumpcase', x, z, 1.9, 4.2, { y0: S, ...STEEL })), ...bulk('wall_front', X, -36, -35.4, R, [0, S], 'gate'),
      gear('gear_d1', 17.4, 27.8, T), gear('gear_d1b', 4, 24, T), gear('gear_d2', -15.6, 0, T), gear('gear_d3', 15.6, 4.2, T), gear('gear_d3b', 6, 15.8, T), bollard('bollard_1', 3, 31, T), bollard('bollard_2', -14.9, 9, T), bollard('bollard_3', 14.9, -6, T), bollard('bollard_4', 14.9, 10.6, T), bollard('bollard_5', -14.9, -8.6, T),
      chest('lot_1', 8, 27.6, T), chest('lot_2', 13.6, 24.6, T, true), chest('lot_3', -23, 27, T, true), chest('lot_4', 18, 9.4, T), chest('lot_5', 19.6, -3.4, T, true), chest('lot_6', -19, 5.2, T, true), chest('lot_7', -18.6, -6, T), chest('lot_8', -13, 17.6, T), chest('lot_9', 12.4, 17.8, T, true), chest('lot_10', 2.6, -22, S), chest('lot_11', 12.2, -31, S, true), chest('lot_12', -11.4, -31.6, S), span('sheerlegs', 'pillar', 22.4, 23, T, R, 2, 2.6, STEEL), span('sheerlegs_2', 'pillar', -23, -22.4, T, R, 2, 2.6, STEEL),
    ],
    markers: [
      cmk('cp_dock', 'checkpoint', 14, T, 32.8), cmk('cp_dock_mid', 'checkpoint', 10.6, T, 24.6), cmk('cp_dock_big', 'checkpoint', 2.2, T, 17.6), cmk('cp_basin', 'checkpoint', 22.6, S, -28.6), cmk('gate_dock', 'objective', 0, S, -33.8), cmk('way_hall', 'objective', 19, T, -16, 0), ...paddles(gates),
      ...rungs('d1', [['r', 2, 30, B, T], ['l', -20, 25, B, T], ['b', 34, -8, B, T]]), ...rungs('d2', [['b', 14, -2.4, B, T], ['l', -14, 10, B, T], ['r', 14, 7.6, B, T]]), ...rungs('c4', [['l', 20, 31, B, T], ['l', 20, 26, B, T]]), ...poundMarks(pounds, { d1: [[1.8, 26, -90], [-19.8, 31, 90]], d2: [[-13.8, 3, 90], [13.8, 3, -90]] }),
      ...foes('dock', at8(T, [[6, 30.6], [4.4, 27], [10.4, 30.2], [16.2, 24], [18.6, 30.4], [-22.6, 31], [-23, 24], [7.4, 23.4]])), ...foes('dock_lane', at8(B, [[21.4, 31.4], [23.2, 30], [21.6, 28.4], [23, 26.4]])), ...foes('dock_lane_d2', at8(B, [[-10.8, 10.4], [-9.4, 5], [-11.4, -1.6], [-9.8, -7]])), ...foes('dock_lane_d3', at8(B, [[9, 10], [11, 5.4], [8.8, -0.6], [10.8, -6.4]])),
      ...foes('dock_up', at8(T, [[-16.8, 11.6], [-20, -1.6], [-17, -11.8], [17, 12.8], [20.6, 5], [17.2, -8.8]])), ...foes('dock_big', at8(B, [[3, 12.2], [3.4, 5.6], [3.2, -1.8], [2.6, -8.4], [-5.6, 12], [-6, 1.4], [-6.2, -8.6], [0.8, -13.4], [6, -13.6]])), cmk('dock_heavy', 'enemy', 4.6, B, -8.2, 180), cmk('dock_heavy_2', 'enemy', -5.6, B, -12.2, 180), cmk('dock_heavy_3', 'enemy', 13, T, 28.4, 180), ...foes('dock_hall', at8(S, [[9.4, -23.4], [2.4, -25.4], [-2, -31], [-11.4, -26.4], [-20.4, -31.4], [16.8, -32.6]])),
      ...amk('dock_hatch', 'climb', [[2.7, T, 28.6, -90], [-20.7, T, 28, 90], [14.7, T, 0.6, -90], [-14.7, T, 6.4, 90], [-3.6, T, 14.7, 180]]), ...amk('dock_drop', 'drop', [[9, T, 32.8], [19.6, T, 15.6], [-19.4, T, 15.4], [22, T, -12], [-22, T, -11]], { from: R - 0.6 }), cmk('dock_drop_6', 'drop', 5.4, S, -31.6, 180, { from: R - 0.6 }), ...amk('dock_air', 'air', [[0, T + 6, 4], [-10, T + 5, 28], [8, T + 5, -8]]),
      ...amk('dock_surface', 'surface', [[-4, pounds[0].high, 31], [-6, pounds[0].high, 25.4], [-17, pounds[0].high, 25.4], [5, pounds[1].high, 0]]), ...amk('dock_dive', 'dive', [[3.4, T, 29.2, -90], [-21.4, T, 25.6, 90], [-2.4, T, 15.4, 180], [15.4, T, 12, -90]]), ...[[-17, -27], [-6, -28], [7, -28]].map(([x, z], i) => cmk(`backpump_${i + 1}`, 'pump', x, S, z)), cmk('gauge_shaft', 'gauge', 5.2, S + 1.8, -35.3, 180), cmk('gauge_d1', 'gauge', 1.6, T + 1.5, 34.9, 0),
      ...pickups('do', [[18.6, 34, T], [-24.4, 34, T], [19.4, 23.4, T], [-24.6, 12, T], [24.6, 8.6, T], [24.4, -31, S], [6.4, 12.6, B]], [[4, 34, T], [24.6, -10, T], [-24.6, -10, T], [-24, -20, S]]), cmk('barrel_do1', 'barrel', 11.4, T, 28.4), cmk('barrel_do2', 'barrel', 6.8, B, 6), cmk('barrel_do3', 'barrel', -6.6, B, -10.6), cmk('barrel_do4', 'barrel', -18, T, 1.4), cmk('barrel_do5', 'barrel', 13.8, S, -28),
      ...lamps8([[11.6, T + 3, 35.2], [16.4, T + 3, 35.2], [4, T + 5, 29], [18, T + 5, 25], [-9, T + 6, 30], [-7, HEAD - 0.3, 18], [-7, T + 5, 13.6], [-14.4, T + 5, 6], [14.4, T + 5, 6], [-14.4, T + 5, -8], [14.4, T + 5, -8], [0, T + 6.6, 0], [16.6, T + 3, -14.8], [21.4, T + 3, -14.8], [-17, S + 6, -30], [-6, S + 6, -31], [7, S + 6, -31], [-2.4, S + 3.4, -35.2], [2.4, S + 3.4, -35.2]]), cam8('cam_dock', 17, T + 4.6, 34.6, [-6, B, 24]), cam8('cam_dock_2', -13, T + 5, 13, [4, B, -8]), cam8('cam_basin', 15, T + 2.4, -18, [-6, S, -32]),
    ],
  };
};

// ───────────────────────────── HARBOUR: Basin One, 46 x 54 m, quays round it at one level, the sea gate in front. The Receiver's barge stands on its four legs in the middle and does not move with the water; what does is the barge that takes one aboard.
const harbour = () => {
  const L = 80, W = 64, X = 32, T = qy(0), B = lv(0), KEEL = r3(B + 2.8), pounds = [
    pound('h1', [-23, -27, 23, 27], 0, 'high', { big: true, channel: [-7, -40, 7, -27], floats: [float(8, 'barge', 13.4, 6.5), float(9, 'lighter', -15, -13), float(10, 'pontoon', 17, -17)] }),
  ], gates = [
    { id: 'h_sea', from: 'h1', to: 'weir', seconds: 5.6, panels: [[-25.02, T + 1.3, -4, 90], [25.02, T + 1.3, -4, -90], [-9.4, T + 1.3, -27.98, 180]], valve: [0, B + 1.2, 25.4], lane: wash([-5, -40, 5, 25], B, [0, -1], true) },
  ], rail = (n, ...e) => span(n, 'rail', ...e.slice(0, 2), T, T + 0.95, ...e.slice(2), STEEL);
  return {
    id: 'harbour', name: 'Basin One', size: [W, CD, L], entry: [0, T], exit: null, fall: -2.5, pounds, gates: gateData(gates), leaves: [{ id: 'leaf_sea', gate: 'h_sea', open: 'race' }], bywash: [],
    /** The Receiver as far as one stands on it or bumps into it: what the boss finds here. */ receiver: { deck: [-8, -15, 8, 15], y: T, keel: KEEL, legs: ['leg_1', 'leg_2', 'leg_3', 'leg_4'], stage: 'stage', barge: 'barge_8', doors: ['house_door_l', 'house_door_r'] },
    colliders: [
      ...beds(pounds), bottom('bed_channel', [-7, -40, 7, -27], B, { pound: 'h1' }), ashlar('quay_rear', -X, X, 27, 39.4, T), ashlar('quay_l', -X, -23, -27, 27, T), ashlar('quay_r', 23, X, -27, 27, T), ashlar('quay_fl', -X, -7, -39.4, -27, T), ashlar('quay_fr', 7, X, -39.4, -27, T),
      ...bulk('wall_rear', X, 39.4, 40, T + 6, [0, T]), revet('wall_l', -X, -X + 0.6, T, T + BAR, -39.4, 39.4), revet('wall_r', X - 0.6, X, T, T + BAR, -39.4, 39.4), revet('wall_fl', -X, -7, FOOT, T + 1.1, -40, -39.4), revet('wall_fr', 7, X, FOOT, T + 1.1, -40, -39.4), bars('bars_fl', -X, -7, T + 1.1, T + BAR, -39.8, -39.6), bars('bars_fr', 7, X, T + 1.1, T + BAR, -39.8, -39.6),
      leaf('leaf_sea', 'h_sea', -7, 7, B, T - 0.2, -38.7, -38.2), plankwalk('walk_sea', -7, 7, -39.3, -37.7, T), rail('rail_sea', -7, 7, -39.3, -39.2),
      ...[-1, 1].flatMap((s) => { const k = s < 0 ? 'l' : 'r'; return [slope(`stair_b${k}`, 'ladder', s * 19, 2.2, 26.9, T, 21, B, STONE), slope(`stair_f${k}`, 'ladder', s * 19, 2.2, -26.9, T, -21, B, STONE), span(`post_${k}`, 'paddlegear', s * 24.65 - 0.35, s * 24.65 + 0.35, T, T + 1.6, -4.35, -3.65, STEEL)]; }), gear('post_f', -9.4, -28.4, T),
      // The barge of the Receiver: legs down to the bed, clear under the keel, rails all round but at the boarding stage.
      span('pontoon', 'deck', -8, 8, KEEL, T, -15, 15, STEEL), ...[[-6.6, 11], [6.6, 11], [-6.6, -11], [6.6, -11]].map(([x, z], i) => cyl(`leg_${i + 1}`, 'leg', x, z, 0.8, r3(KEEL - B), { y0: B, ...STEEL })), ...[[-7.3, 11], [7.3, 11], [-7.3, -13.6], [7.3, -13.6]].map(([x, z], i) => cyl(`spud_${i + 1}`, 'leg', x, z, 0.55, 9, { y0: T, ...STEEL })), span('stage', 'stage', 8, 10.6, T - 0.6, T, 4, 9, OAK),
      rail('rail_dl', -8, -7.9, -15, 15), rail('rail_dr1', 7.9, 8, 9, 15), rail('rail_dr2', 7.9, 8, -15, 4), rail('rail_db', -7.9, 7.9, 14.9, 15), rail('rail_df', -7.9, 7.9, -15, -14.9),
      span('house_l', 'cabin', -5.2, -4.7, T, T + 4, -12, -4, STEEL), span('house_r', 'cabin', 4.7, 5.2, T, T + 4, -12, -4, STEEL), span('house_b', 'cabin', -4.7, 4.7, T, T + 4, -12, -11.5, STEEL), span('house_t', 'cabin', -5.2, 5.2, T + 4, T + 4.5, -12, -4, STEEL), span('house_door_l', 'housedoor', -4.7, 0, T, T + 4, -4.5, -4.1, dyn(STEEL)), span('house_door_r', 'housedoor', 0, 4.7, T, T + 4, -4.5, -4.1, dyn(STEEL)),
      cyl('mast', 'mast', 0, 1, 1.2, 7, { y0: T, ...STEEL }), ...[[-5.2, 10.6], [5.2, 11.6], [-5.2, 0.6]].map(([x, z], i) => cyl(`engine_${i + 1}`, 'pumpcase', x, z, 1, 1.9, { y0: T, ...STEEL })), span('tank', 'pumpcase', -1.6, 1.6, T, T + 1.2, 13, 14.6, STEEL),
      cyl('capstan', 'pumpcase', 12, -33.4, 0.75, 1.1, { y0: T, ...STEEL }), span('shed_1', 'cabin', 25.4, 30.6, T, T + 3.4, 14, 20, { surface: 'plaster' }), span('shed_2', 'cabin', -30.6, -25.6, T, T + 3.4, -24, -18, { surface: 'plaster' }),
      ...[[-9, 27.9], [9, 27.9], [-23.9, 14], [23.9, 10.6], [-23.9, -11], [23.9, -11], [-14, -27.9], [14, -27.9]].map(([x, z], i) => bollard(`bollard_${i + 1}`, x, z, T)),
      chest('lot_1', -6.4, 31.4, T), chest('lot_2', 6.4, 31.4, T), chest('lot_3', -15.6, 29.8, T, true), chest('lot_4', 15.6, 29.8, T, true), chest('lot_5', -26.4, 21, T), chest('lot_6', -27, 7.6, T, true), chest('lot_7', 27, 4, T, true), chest('lot_8', -26.2, -9, T), chest('lot_9', 27.6, -12, T), chest('lot_10', 27, -21, T, true), chest('lot_11', -19.6, -30.6, T), chest('lot_12', 18.6, -30.4, T), lot('lot_13', 29.2, 27.6, T), lot('lot_14', -29, 28.4, T),
    ],
    markers: [
      cmk('cp_harbour', 'checkpoint', 0, T, 36.6), cmk('cp_receiver', 'checkpoint', 0, T, 31.6), cmk('cp_receiver_2', 'checkpoint', 25.6, T, 8.8, 90), cmk('cp_receiver_3', 'checkpoint', 4.4, T, 6.6), cmk('sea_gate', 'objective', 12, T, -31.6, 0), cmk('capstan', 'capstan', 12, T, -33.4), ...paddles(gates),
      ...rungs('h1', [['l', -23, 11, B, T], ['r', 23, 14, B, T], ['l', -23, -8, B, T], ['r', 23, -8, B, T], ['l', -7, -33, B, T], ['r', 7, -33, B, T], ['b', 27, -8, B, T], ['b', 27, 8, B, T]]), ...poundMarks(pounds, { h1: [[-22.8, 2, 90], [22.8, 2, -90], [-9, 26.8, 180], [9, -26.8, 0]] }),
      // The Receiver's own places. cock: a sea-cock under the waterline on the side of the hull; pump: a pump engine on its deck; tank: the plate of the ballast tank; stage: where one steps aboard.
      cmk('receiver_home', 'rail', 0, T, 1, 180), cmk('receiver_eye', 'camera', 0, T + 8.4, 3, 180), cmk('receiver_lamp', 'fx', 0, T + 8.4, 2.4, 180), cmk('jib_pivot', 'fx', 0, T + 7, 1, 180), cmk('drum', 'governor', 0, T + 1.7, -8, 180), ...[[-8.15, 6], [-8.15, -6], [8.15, -6.6], [8.15, 0.4]].map(([x, z], i) => cmk(`cock_${i + 1}`, 'governor', x, KEEL + 0.5, z, x < 0 ? 90 : -90, { side: Math.sign(x) })), ...[[-5.2, 10.6], [5.2, 11.6], [-5.2, 0.6]].map(([x, z], i) => cmk(`pump_${i + 1}`, 'governor', x, T + 1.9, z, 180)), cmk('tank', 'governor', 0, T + 0.7, 12.9, 0), cmk('stage', 'dock', 9.3, T, 6.5, 90), cmk('suction', 'fx', -11, B, 0), cmk('board', 'dock', 13.4, pounds[0].low, 6.5, 90, { barge: 'barge_8' }),
      ...foes('harbour', at8(T, [[-4.4, 28.6], [11.8, 29.4], [-12, 33], [-26, 25], [-28.6, 2.4], [-25.6, -2.4], [28.4, -1.6], [26.4, -7.6], [-22, -33], [-10.8, -35.6], [20, -34.6], [28.6, -30]])), ...foes('harbour_lane', at8(B, [[-2.6, 21], [2.8, 18.6], [0.6, -18.4], [-2.4, -21.4]])), ...foes('harbour_bed', at8(B, [[-12, 14], [-16, 2], [-11.6, -18.4], [11.6, -12.4], [18.6, 1.8], [9.4, 20]])), ...foes('harbour_deck', at8(T, [[2.4, 9.4], [-2.6, 6.8], [3.6, -1.4], [-2.8, -2.6]])), cmk('harbour_heavy', 'enemy', -10.4, T, 36, 180), cmk('harbour_heavy_2', 'enemy', 27.6, T, -26, 180), cmk('harbour_heavy_3', 'enemy', -27.4, T, 13.6, 180),
      ...amk('harbour_hatch', 'climb', [[-23.7, T, 18, 90], [23.7, T, 21.6, -90], [-23.7, T, -14.6, 90], [23.7, T, -15, -90], [-2, T, 27.7, 180]]), ...amk('deck_hatch', 'climb', [[-7.2, T, 6, -90], [-7.2, T, -4, -90], [7.2, T, -2.6, 90], [2.6, T, 14.1, 0]]), ...amk('harbour_drop', 'drop', [[24.4, T, 17], [-24.6, T, -20], [29.6, T, 11.4], [-29.4, T, -15.6]], { from: T + 6 }), ...amk('harbour_air', 'air', [[-18, T + 8, 14], [18, T + 8, -14], [0, T + 9, -30]]),
      ...amk('harbour_surface', 'surface', [[-16, pounds[0].high, 18], [17, pounds[0].high, 20], [-18, pounds[0].high, -4], [18, pounds[0].high, -8], [-12, pounds[0].high, -22], [4, pounds[0].high, 21]]), ...amk('harbour_dive', 'dive', [[-24.4, T, 11, 90], [24.4, T, 14, -90], [-24.4, T, -8, 90], [24.4, T, -8, -90], [-8, T, 28.4, 180], [8, T, 28.4, 180]]), ...amk('deck_dive', 'dive', [[-7, T, 3.4, -90], [6.8, T, 8, 90]], { deck: true }),
      ...pickups('ha', at8(T, [[-20, 37.4], [20, 37.4], [-30.4, 10], [30.4, 0.6], [-30.4, -28], [24, -37.4], [30.2, 24]]), at8(T, [[-24, 37.4], [24, 37.4], [-30.4, -8], [30.4, -18], [-14, -37.6]])), cmk('barrel_ha1', 'barrel', -20.6, T, 33), cmk('barrel_ha2', 'barrel', 29.4, T, -7), cmk('barrel_ha3', 'barrel', -29, T, -12),
      ...lamps8([[-2.4, T + 3.4, 39.2], [2.4, T + 3.4, 39.2], [-22, T + 4.4, 28.4], [22, T + 4.4, 28.4], [-24.4, T + 4.4, 8], [24.4, T + 4.4, 12], [-24.4, T + 4.4, -14], [24.4, T + 4.4, -14], [-22, T + 4.4, -28.4], [22, T + 4.4, -28.4], [-7.8, T + 3.4, -36.6], [7.8, T + 3.4, -36.6], [10.4, T + 2.6, 4.2], [-7.6, T + 3, 14.6], [7.6, T + 3, 14.6], [0, T + 3.4, -3.8]]), cam8('cam_harbour', 14, T + 6, 37, [-1, T + 3, 0]), cam8('cam_harbour_2', 18, T + 3, -34, [0, T + 4, 0]),
    ],
  };
};

// ═════════════════════════════ PART NINE: THE ICE WORKS (section 21 of docs/ARCHITECTURE.md, docs/handoff/ice.md)
// Four sections along the harbour mole, all at one level. Every section is written in its own frame with its floor (quay, bank, shed) at WD; at[1] is WORKS.y, so the sea lies where it lay outside the sea gate at high water, and
// physics.groundY is WORKS.ground while train 9 is on stage. The frozen sea is a floor (kind 'glaze') ICE.quay below the quay; the sheets of the works lie ICE.free below their floors, one step down.
// `sheets`: {id, box: [x0, z0, x1, z1], bed, level, rest, shallow?, floes?: [across, along]}; colliders `ice_<id>` (dynamic, the lid: src/core/ice.js cuts its holes) and `bed_<id>`.
// `colds`: {id, sheet, panels}. `hoppers`: {id, panels, fall: [x, z, r], y: the height of its door, box: the name of its collider, rail?: [[x, z], ...] (a closed round), seconds?: once round it}.
// `runs`: ways on ice: {id, from, to, glaze: [names]}. `entry`, `exit`: [x, floor] of the doorways at the rear and in front.
export const WD = 6;      // floor of every section, in its own frame
/** at[1] of the sections, where the world's floor is while the works are on stage, and the frozen sea (world y). */
export const WORKS = { y: -24.9, ground: -45, sea: CUT.sea.high };
/**
 * Ice, in seconds and metres. thick: of a sheet; quay: from the frozen sea up to the quay, free: from a sheet up to the floor beside it; deep, shallow: water under a sheet.
 * warn/warnBy: between the plate and the ice, by the player and by anybody else; set: until it has run across; hold, holdHeavy: how long it has a robot by the legs, hurt, hurtHeavy: what everything does to one meanwhile; grip: how long it has the player.
 * melt: a circle that is about to go, open: a hole, skin: until it has closed over; grit: how long salt lies; rest: until a sheet goes back to how it rests, thaw: how long that takes one that melts; valve: until everything has let go.
 */
export const ICE = { thick: 0.35, quay: 1.6, free: 0.4, deep: 4, shallow: 0.6, warn: 0.35, warnBy: 1.2, set: 0.6, hold: 6, holdHeavy: 2.5, hurt: 3, hurtHeavy: 1.5, grip: 2.5, melt: 0.8, open: 12, skin: 1, grit: 20, rest: 18, thaw: 2, valve: 6 };
/** Salt hoppers. r: the circle; warn/warnBy: as above; fall: how long the load is in the air; again: until the conveyor has filled it up; robots, player: what it costs to stand under one (a bucket of part four); stagger: heavy ones; speed: m/s along a rail; door: height of the door over the floor (def `y` has it: the four of the pond hang higher). */
export const HOPPER = { r: 2.4, warn: 0.35, warnBy: 1.2, fall: 0.5, again: 10, robots: 260, player: 35, stagger: 2, speed: 3, door: 4 };
const GLAZE = { surface: 'ice' }, GRITTY = { surface: 'grit' }, RIME = { surface: 'rime' }, BRICKS = { surface: 'brick' }, CORK = { surface: 'cork' }, SEA = r3(WD - ICE.quay), PAN = r3(WD - ICE.free);
/** Ice on solid ground: a skin two centimetres over the floor. Or the frozen sea: down to the foot of the section. */
const glaze = (name, x0, x1, z0, z1, y = WD) => span(name, 'glaze', x0, x1, y - 0.2, y + 0.02, z0, z1, GLAZE), seaIce = (name, x0, x1, z0, z1) => span(name, 'glaze', x0, x1, FOOT, SEA, z0, z1, { ...GLAZE, sea: true });
/** A gritted way over a glazed floor. */ const gritted = (name, x0, x1, z0, z1, y = WD) => span(name, 'quay', x0, x1, y - 0.2, y + 0.02, z0, z1, { ...GRITTY, way: true });
const floor9 = (name, x0, x1, z0, z1, y = WD, o = STONE) => span(name, 'quay', x0, x1, FOOT, y, z0, z1, o), bank = (name, x0, x1, z0, z1, y = WD) => span(name, 'bank', x0, x1, FOOT, y, z0, z1, RIME);
const sheet9 = (id, box, level, rest, o = {}) => ({ id, box, bed: r3(level - (o.shallow ? ICE.shallow : ICE.deep)), level, rest, ...o });
/** What a sheet is made of: its bed, and the lid that is ice or is not there. */
const sheetParts = (sheets) => sheets.flatMap((s) => [span(`bed_${s.id}`, 'bed', s.box[0], s.box[2], Math.min(FOOT, s.bed - 1), s.bed, s.box[1], s.box[3], { ...(s.shallow ? BRICKS : STONE), sheet: s.id }), span(`ice_${s.id}`, 'ice', s.box[0], s.box[2], s.level - ICE.thick, s.level, s.box[1], s.box[3], dyn({ ...GLAZE, sheet: s.id, bed: s.bed, enabled: s.rest === 'ice' }))]);
/** Which way somebody looks who faces along [dx, dz], degrees: a plate with this `ry` shows itself to that side. */ const FACE = { b: 180, f: 0, l: 90, r: -90 }, OFF = { b: [0, 1], f: [0, -1], l: [-1, 0], r: [1, 0] };
/** A brine main: pieces of pipe 0.9 m high (`pipes`: [x0, z0, x1, z1]) and a post for every plate. plates: [x, z, side it shows itself to: 'b' +z, 'f' -z, 'l' -x, 'r' +x]. */
const colds9 = (list) => list.map((c) => ({ id: c.id, sheet: c.sheet, panels: c.plates.map((_, i) => `${c.id}${i ? `_${i + 1}` : ''}`) }));
const mains = (list, y = WD) => list.flatMap((c) => [...c.pipes.map(([x0, z0, x1, z1], i) => span(`header_${c.sheet}_${i + 1}`, 'header', x0, x1, y, y + 0.9, z0, z1, STEEL)), ...c.plates.map(([x, z], i) => span(`post_${c.id}_${i + 1}`, 'header', x - 0.25, x + 0.25, y, y + 1.7, z - 0.25, z + 0.25, STEEL))]);
const coldMarks = (list, y = WD) => list.flatMap((c) => c.plates.map(([x, z, side], i) => cmk(`${c.id}${i ? `_${i + 1}` : ''}`, 'cold', x + OFF[side][0] * 0.3, y + 1.3, z + OFF[side][1] * 0.3, FACE[side], { sheet: c.sheet, cold: c.id })));
/** A salt hopper: a box under the conveyor, its door underneath, a plate on two of its sides. */
const hoppers9 = (list) => list.map(({ id, at: [x, z], r = HOPPER.r, up = HOPPER.door, rail, seconds }) => ({ id, box: `hopper_${id}`, y: r3(WD + up), panels: [id, `${id}_2`], fall: [x, z, r], ...(rail ? { rail, seconds } : {}) }));
const hopperParts = (list) => list.map(({ id, at: [x, z], up = HOPPER.door, rail }) => span(`hopper_${id}`, 'hopper', x - 1.1, x + 1.1, WD + up, WD + up + 2, z - 1.1, z + 1.1, rail ? dyn(STEEL) : STEEL));
const hopperMarks = (list) => list.flatMap(({ id, at: [x, z], up = HOPPER.door, sides = ['b', 'f'] }) => [...sides.map((s, i) => cmk(`${id}${i ? '_2' : ''}`, 'salt', x + OFF[s][0] * 1.16, WD + up + 0.6, z + OFF[s][1] * 1.16, FACE[s], { hopper: id })), cmk(`fall_${id}`, 'fall', x, WD, z, 0, { hopper: id })]);
const trestle = (name, x0, x1, y0, y1, z0, z1) => span(name, 'trestle', x0, x1, y0, y1, z0, z1, OAK), legs9 = (name, y0, y1, list) => list.map(([x, z], i) => trestle(`${name}_${i + 1}`, x - 0.25, x + 0.25, y0, y1, z - 0.25, z + 0.25));
const iceblock = (name, x, z, y = WD, turn = false) => on(name, 'block', x, z, turn ? 1 : 1.6, 1.4, turn ? 1.6 : 1, { y0: y, ...GLAZE }), pile = (name, x, z, w = 2.8, d = 2, h = 2.8) => on(name, 'blockstack', x, z, w, h, d, { y0: WD, ...GLAZE });
const chill = (name, x0, x1, y0, y1, z0, z1) => span(name, 'coldwall', x0, x1, y0, y1, z0, z1, CORK), storeDoor = (name, x0, x1, z0, z1) => span(name, 'colddoor', x0, x1, WD, WD + 3.2, z0, z1, dyn(CORK));
/** Steps of 0.4 m down from an edge at z into a sheet or onto the frozen sea; dir: -1 they go on towards -z. */
const treads = (name, x0, x1, z, dir, n) => Array.from({ length: n }, (_, i) => { const d = 0.6 * (i + 1); return span(`${name}_${i + 1}`, 'stairs', x0, x1, FOOT, r3(WD - 0.4 * (i + 1)), dir < 0 ? z - d : z + d - 0.6, dir < 0 ? z - d + 0.6 : z + d, STONE); });
const skates = (id, list) => list.map(([x, z, y, ry = 180], i) => cmk(`${id}_skate_${i + 1}`, 'skate', x, y, z, ry)), rung9 = (id, list) => rungs(id, list).map((m) => ({ ...m, pound: undefined, sheet: id }));

// ───────────────────────────── MOLE: the fish quay. One arrives sliding, out through the sea gate. A crew stands on the ice of the fish dock, under a hopper; the channel is open and wants freezing; and at the end there is a run of ice, down from the loft, with a lip.
const mole = () => {
  const L = 72, W = 48, X = 24, T = WD, LOFT9 = T + 3, LIPTOP = r3(T + 0.7), sheets = [sheet9('m1', [-3, 12, 7, 22], PAN, 'ice'), sheet9('m2', [-14, -6, 24, 5], SEA, 'water')];
  const mainsList = [
    { id: 'c_m1', sheet: 'm1', pipes: [[-3.9, 13, -3.3, 20.4]], plates: [[-3.6, 21.2, 'b'], [-3.6, 12.2, 'f']] }, { id: 'c_m2', sheet: 'm2', pipes: [[-12, 5.1, -1, 5.7], [8.4, 5.1, 12.6, 5.7]], plates: [[7.8, 5.5, 'b'], [-1.4, -6.6, 'f']] },
  ], salt = [{ id: 's_m1', at: [2, 17] }, { id: 's_m2', at: [2, -0.4] }];
  return {
    id: 'mole', name: 'The Mole', size: [W, WD, L], entry: null, exit: [4, T], sheets, colds: colds9(mainsList), hoppers: hoppers9(salt), runs: [{ id: 'run_in', from: 'run_in', to: [2, 24], glaze: ['glaze_in'] }, { id: 'run_lip', from: 'run_lip', to: [10.5, -31.5], glaze: ['glaze_loft', 'slip_run', 'glaze_flat', 'lip'] }],
    colliders: [
      ...sheetParts(sheets), seaIce('sea_l', -23, -14, -35.4, 35.4), seaIce('sea_gap', -14, 24, -29, -20), span('ridge_l', 'wall', -24, -23, FOOT, T + 1.6, -36, 36, GLAZE), span('ridge_gap', 'wall', 23.4, 24, SEA, T + 1.6, -29, -20, GLAZE), revet('wall_channel', 23.4, 24, SEA, T + 1.6, -6, 5),
      // The quay, with the fish dock let into it; beyond the channel the breakwater, and beyond the gap its head.
      floor9('quay_back', -14, 24, 22, 35.4), floor9('quay_l', -14, -3, 12, 22), floor9('quay_r', 7, 24, 12, 22), floor9('quay_front', -14, 24, 5, 12), floor9('breakwater', -14, 24, -20, -6), floor9('head', -14, 24, -35.4, -29),
      ...treads('step_n', 3.2, 7, 5, -1, 3), ...treads('step_f', 3.2, 7, -6, 1, 3), ...treads('step_nr', 15, 18, 5, -1, 3), ...treads('step_fl', -10, -7, -6, 1, 3), ...treads('step_fr', 15, 18, -6, 1, 3),
      revet('sea_gate_l', -24, -2.4, FOOT, T + 6, 35.4, 36), revet('sea_gate_r', 6.4, 24, FOOT, T + 6, 35.4, 36), revet('sea_gate_t', -2.4, 6.4, T + 4.4, T + 6, 35.4, 36), span('sea_gate', 'wall', -2.4, 6.4, FOOT, T + 4.4, 35.5, 35.9, OAK), ...bulk('wall_front', X, -36, -35.4, T + 5, [4, T], 'gate'),
      revet('wall_r1', 23.4, 24, T, T + 1.6, 5, 35.4), revet('wall_r2', 23.4, 24, T, T + 1.6, -20, -6), revet('wall_r3', 23.4, 24, T, T + 1.6, -35.4, -29),
      glaze('glaze_in', -1, 5, 23, 35.4), glaze('glaze_quay', 10.6, 15.8, 6.6, 20),
      // The loft with the run down from it, and the lip at its end.
      floor9('loft_a', 8, 13, -10, -7, LOFT9, OAK), floor9('loft_b', 13, 15.6, -9, -7, LOFT9, OAK), slope('stairs_loft', 'stairs', 14.4, 2.4, -15.6, T, -9, LOFT9, OAK), span('rail_loft_l', 'rail', 8, 8.1, LOFT9, LOFT9 + 1, -10, -7, STEEL), span('rail_loft_b', 'rail', 8.1, 15.6, LOFT9, LOFT9 + 1, -7.1, -7, STEEL), glaze('glaze_loft', 8.4, 12.6, -10, -7.6, LOFT9), slope('slip_run', 'slip', 10.5, 4.2, -10, LOFT9 + 0.02, -16, T + 0.02, GLAZE), glaze('glaze_flat', 8.4, 12.6, -18, -16), slope('lip', 'slip', 10.5, 4.2, -18, T + 0.02, -20, LIPTOP, GLAZE), glaze('glaze_head', 8.4, 12.6, -32, -29),
      trestle('conveyor', 0.8, 3.2, T + 6, T + 7, -19.4, 31), ...legs9('trestle', T, T + 6, [[-1.8, 22.7], [5.8, 22.7], [-1.8, 10.6], [5.8, 10.6], [-0.4, -8.4], [4.4, -8.4], [-0.4, -18.6], [4.4, -18.6]]), ...hopperParts(salt), ...mains(mainsList),
      span('shed_1', 'cabin', 17, 23.4, T, T + 4.4, 24, 33.4, { surface: 'plaster' }), span('shed_2', 'cabin', 17.6, 23.4, T, T + 4.4, 7.6, 19.4, { surface: 'plaster' }), span('shed_3', 'cabin', 17.4, 23.4, T, T + 4, -19.4, -12, { surface: 'plaster' }),
      span('boat_1', 'boat', -19, -15, SEA - 0.4, r3(SEA + 0.9), 12, 25, OAK), span('boat_1_house', 'cabin', -18.2, -15.8, r3(SEA + 0.9), r3(SEA + 3.1), 21, 24, OAK), span('boat_2', 'boat', -21, -17, SEA - 0.4, r3(SEA + 0.9), -19, -8, OAK), span('boat_2_house', 'cabin', -20.2, -17.8, r3(SEA + 0.9), r3(SEA + 3.1), -18, -15, OAK),
      bollard('bollard_1', -13.2, 14.4, T), bollard('bollard_2', -13.2, 24.6, T), bollard('bollard_3', -13.2, -10, T), bollard('bollard_4', -13.2, -18, T), bollard('bollard_5', 8.2, 23, T),
      chest('box_1', -7, 26.6, T), chest('box_2', 9.8, 27, T), chest('box_3', -9, 18, T, true), iceblock('block_1', 12.4, 21.2, T), chest('box_4', -8.4, 9, T), iceblock('block_2', 1.8, 8.2, T), chest('box_5', 13.4, 10.2, T, true), iceblock('block_3', -4.4, -10.4, T), chest('box_6', 1.6, -12.4, T), chest('box_7', -9.6, -14.4, T, true), iceblock('block_4', 19.8, -9.2, T, true), chest('box_8', -3.4, -18, T), pile('stack_1', -9.6, 32.4), chest('box_9', -2.2, -32.6, T), iceblock('block_5', 15.4, -32.8, T),
    ],
    markers: [
      cmk('mole_start', 'spawn', 2, T + 0.02, 34), cmk('cp_mole', 'checkpoint', 2, T + 0.02, 31.4), cmk('cp_mole_mid', 'checkpoint', 9.6, T, 8.6), cmk('cp_mole_lip', 'checkpoint', 4, T, -14.4), cmk('gate_mole', 'objective', 4, T, -33.8), cmk('sea_gate', 'fx', 2, T, 35.4), cmk('run_in', 'run', 2, T + 0.02, 34, 0, { to: [2, 24] }), cmk('run_lip', 'run', 10.5, LOFT9 + 0.02, -8.4, 0, { to: [10.5, -31.5] }), cmk('lip_end', 'fx', 10.5, LIPTOP, -19.9),
      ...coldMarks(mainsList), ...hopperMarks(salt), ...rung9('sea', [['r', -14, 27.4, SEA, T], ['r', -14, 8.4, SEA, T], ['r', -14, -13, SEA, T], ['f', -29, 0, SEA, T], ['f', -29, 18, SEA, T], ['b', -20, -6, SEA, T], ['b', -20, 16, SEA, T], ['r', -14, -33, SEA, T]]), ...rung9('m1', [['r', 7, 14.6, r3(PAN - 4), T], ['b', 22, 0, r3(PAN - 4), T]]), ...rung9('m2', [['b', 5, 13.8, r3(SEA - 4), T], ['f', -6, 1.2, r3(SEA - 4), T], ['b', 5, 21, r3(SEA - 4), T], ['f', -6, -12, r3(SEA - 4), T]]),
      ...foes('mole', at8(T, [[-6, 23.6], [9.4, 24.6], [14.6, 17.4], [-10.6, 21], [-8, 13.4], [12.4, 13.6], [-10.4, 6.8], [15.8, 6.6], [4.6, 7], [-5, 10.8]])), ...foes('mole_sheet', at8(PAN, [[1, 16], [3.2, 16.4], [1.3, 18.4], [3, 18.2]])), ...foes('mole_far', at8(T, [[1.6, -8.4], [-6.4, -8.8], [17, -11], [-11, -8.4], [20.8, -7.4], [6.2, -11.6], [-7, -16.6], [6.6, -18.4]])), ...foes('mole_head', at8(T, [[4, -32.4], [-7, -32], [13.4, -34.2], [19.6, -32.4]])), ...foes('mole_loft', [[9.4, -9.2, LOFT9 + 0.02], [14.2, -8, LOFT9]]),
      cmk('mole_heavy', 'enemy', -8.6, T, 15.4, 180), cmk('mole_heavy_2', 'enemy', 0.6, T, -15.4, 180), cmk('mole_heavy_3', 'enemy', 7, T, -32.4, 180), ...skates('mole', [[-20.6, 30, SEA], [-21, 3, SEA], [-15.6, -3, SEA], [-19, -26, SEA], [20, -26, SEA, 90], [5.4, 13.4, PAN, 180]]),
      ...amk('mole_hatch', 'climb', [[-13.3, T, 16.4, -90], [-13.3, T, 6.6, -90], [-13.3, T, -8.6, -90], [-13.3, T, -15.6, -90], [-13.3, T, -31.4, -90], [21, T, -29.7, 0], [-9.6, T, -19.3, 180]]), ...amk('mole_drop', 'drop', [[16.2, T, 28], [16.7, T, 14.6], [16.6, T, -17.4], [-10.6, T, 29.4]], { from: T + 4 }), ...amk('mole_air', 'air', [[-18, T + 5, 4], [18, T + 6, 0], [0, T + 7, -27]]),
      ...pickups('mo', at8(T, [[-12.6, 28.6], [21, 21], [21.6, 5.9], [-12.4, -18.8], [22, -10.6], [-12, -34]]), at8(T, [[-12.6, 19.6], [15.8, 34], [-12.6, 11], [22, -7], [21.6, -34]])), cmk('barrel_mo1', 'barrel', 8.4, T, 20.4), cmk('barrel_mo2', 'barrel', -11, T, 24), cmk('barrel_mo3', 'barrel', -1.8, T, -15.6), cmk('barrel_mo4', 'barrel', 10.6, T, -34.2),
      ...lamps8([[-1.4, T + 3.6, 35.1], [5.4, T + 3.6, 35.1], [-1.8, T + 4, 22.3], [5.8, T + 4, 22.3], [16.8, T + 3.4, 22], [-1.8, T + 4, 10.2], [5.8, T + 4, 10.2], [-0.4, T + 4, -8.9], [4.4, T + 4, -8.9], [17.2, T + 3.4, -12.8], [-13.2, T + 3.6, 18], [1.6, T + 3.4, -35.2], [6.4, T + 3.4, -35.2]]), cam8('cam_mole', -10, T + 4, 34, [4, T, 10]), cam8('cam_mole_2', 16, T + 4, -4, [6, T, -32]),
    ],
  };
};

// ───────────────────────────── TANKROOM: the ice factory. The thaw pit and the dip tank, knee deep; the can floor over the brine tank; the tip, where the blocks went down the slip to the store. White walls, a crane, and the sky where the lantern roof was.
const tankroom = () => {
  const L = 64, W = 44, X = 22, T = WD, LID = r3(T + 0.8), TIP = r3(T + 2.4), H = T + 8, sheets = [sheet9('t1', [-16, 12, 2, 22], PAN, 'water', { shallow: true }), sheet9('t2', [9, 2, 19, 11], PAN, 'water', { shallow: true })];
  const mainsList = [
    { id: 'c_t1', sheet: 't1', pipes: [[-14, 22.1, -6, 22.7], [-13, 11.3, -8, 11.9]], plates: [[1, 22.5, 'b'], [-4, 11.5, 'f']] }, { id: 'c_t2', sheet: 't2', pipes: [[10.6, 11.1, 13, 11.7], [19.1, 3.4, 19.7, 9]], plates: [[14.4, 11.5, 'b'], [8.4, 4, 'l']] },
  ], salt = [{ id: 's_t1', at: [-7, 7.2] }];
  const cans = [[-17, -4], [-9.4, -7.4], [-3, -3.4], [4.4, -8.4], [-14.6, -12.8], [-5.4, -14.8], [3.4, -15.6]];
  return {
    id: 'tankroom', name: 'The Tank Room', size: [W, WD, L], entry: [4, T], exit: [14, T], sheets, colds: colds9(mainsList), hoppers: hoppers9(salt), runs: [{ id: 'run_slip', from: 'run_slip', to: [14, -31], glaze: ['glaze_tip', 'slip'] }],
    colliders: [
      ...sheetParts(sheets), ...bulk('wall_rear', X, 31.4, 32, H, [4, T]), revet('wall_l', -X, -X + 0.6, T, H, -20, 31.4), revet('wall_r', X - 0.6, X, T, H, -31.4, 31.4),
      floor9('floor_in', -X, X, 22, 31.4, T, BRICKS), floor9('floor_l', -X, -16, 12, 22, T, BRICKS), floor9('floor_m', 2, X, 12, 22, T, BRICKS), floor9('floor_n', 9, X, 11, 12, T, BRICKS), floor9('floor_p', -X, 9, 2, 12, T, BRICKS), floor9('floor_r', 19, X, 2, 11, T, BRICKS), floor9('floor_s', 9, X, -20, 2, T, BRICKS), glaze('glaze_mid', -12.6, -1.4, 3.4, 10.4), glaze('glaze_r', 10, 17, -3, 1.2),
      // The can floor: scrubbed lids in rows over the brine, two steps up; glaze runs between the rows. The cans that have been drawn stand on it.
      span('lids', 'lid', -21.4, 9, FOOT, LID, -20, 1.4, OAK), span('lidstep', 'stairs', -21.4, 9, T, r3(T + 0.4), 1.4, 2, OAK), span('lidstep_r', 'stairs', 9, 9.6, T, r3(T + 0.4), -9.4, 1.4, OAK), glaze('glaze_lid_1', -12.8, -10.8, -19, 0.6, LID), glaze('glaze_lid_2', -20.6, 8, -11.4, -9.6, LID), ...cans.map(([x, z], i) => iceblock(`block_${i + 1}`, x, z, LID, i % 2 === 1)),
      // The tip, and the slip down from it behind the wall.
      floor9('tip', 9, 21.4, -20, -10, TIP, OAK), slope('stairs_tip', 'stairs', 19.6, 3.2, -4, T, -10, TIP, OAK), glaze('glaze_tip', 11.8, 16.2, -20.6, -13, TIP), ...bulk('wall_tip', X, -20.6, -20, H, [14, TIP], 'gate'), chill('store_l', -X, 11.2, FOOT, H, -31.4, -20.6), chill('store_r', 18, 21.4, FOOT, H, -31.4, -20.6), chill('slip_wall_l', 11.2, 11.8, FOOT, H, -31.4, -20.6), chill('slip_wall_r', 17.4, 18, FOOT, H, -31.4, -20.6),
      slope('slip', 'slip', 14, 4.4, -20.6, TIP + 0.02, -30.2, T + 0.02, GLAZE), slope('slip_walk', 'stairs', 16.8, 1.2, -20.6, TIP, -30.2, T, RIME), floor9('floor_out', 11.8, 17.4, -31.4, -20.6, r3(T - 0.001)), glaze('glaze_out', 11.8, 16.2, -32, -30.2), ...bulk('wall_front', X, -32, -31.4, H, [14, T]),
      trestle('conveyor', -21.4, 21.4, T + 6, T + 7, 6, 8.4), ...legs9('trestle', T, T + 6, [[-15.6, 4.6], [-15.6, 9.8], [5.4, 4.6], [5.4, 9.8], [20.6, 7.2]]), trestle('crane', -21.4, 9, T + 5.4, T + 6.2, -6, -4.6), ...hopperParts(salt), ...mains(mainsList),
      chest('box_1', -3.4, 27, T), chest('box_2', 11.6, 27, T), iceblock('block_8', -12, 26.4, T, true), iceblock('block_9', 17.6, 23, T), chest('box_3', 6.6, 19, T, true), chest('box_4', 12.6, 15, T), iceblock('block_10', -18.6, 17.6, T, true), chest('box_5', 3.4, 9.6, T), chest('box_6', -18.6, 6, T), iceblock('block_11', 14.4, -5.4, T), chest('box_7', 18.4, -13, TIP),
    ],
    markers: [
      cmk('cp_tankroom', 'checkpoint', 4, T, 28.4), cmk('cp_tankroom_mid', 'checkpoint', 17, T, 14.6), cmk('cp_tankroom_big', 'checkpoint', 12.8, T, -8), cmk('gate_tankroom', 'objective', 14, TIP + 0.02, -18.4), cmk('run_slip', 'run', 14, TIP + 0.02, -14, 0, { to: [14, -31] }), cmk('slip_end', 'fx', 14, T, -31.4), ...coldMarks(mainsList), ...hopperMarks(salt),
      ...foes('tankroom', at8(T, [[-4, 24], [8.4, 24.4], [-10, 28.6], [15, 20], [-18.8, 21], [5.4, 13.6], [-19.6, 10], [-1, 8.4], [6.8, 4.2], [20.4, 9.6]])), ...foes('tankroom_pit', at8(r3(PAN - ICE.shallow), [[-12.4, 19.4], [-8.4, 15], [-5, 19], [-1.4, 14.6], [-10, 13.6], [-14, 15.6]])), ...foes('tankroom_dip', at8(r3(PAN - ICE.shallow), [[11.4, 8.4], [15.4, 5], [13, 3.8], [17, 8.6]])), ...foes('tankroom_ice', at8(T + 0.02, [[-8.4, 6.4], [-5.8, 6.2], [-8, 8.4], [-5.6, 8.2]])),
      ...foes('tankroom_big', at8(LID, [[-15, -1.4], [-6.6, -0.6], [1.4, -2], [6.4, -5.2], [-19, -7.6], [-6.4, -6.4], [0.4, -12.8], [-17.6, -16], [-9, -17.8], [6.4, -17.8]])), ...foes('tankroom_tip', at8(TIP, [[10.4, -12], [18.4, -17], [10.4, -18]])), cmk('tankroom_heavy', 'enemy', -4.4, T, 30, 180), cmk('tankroom_heavy_2', 'enemy', -1.6, LID, -9, 180), cmk('tankroom_heavy_3', 'enemy', -16.4, LID, -18, 180),
      ...skates('tankroom', [[-4, 4.6, T + 0.02], [-11, 9, T + 0.02], [-11.8, -17.6, LID + 0.02], [6.8, -10.5, LID + 0.02, 90], [-19.6, -10.5, LID + 0.02, -90], [16, 0, T + 0.02, 90]]), ...amk('tankroom_hatch', 'climb', [[-20.6, T, 25.4, -90], [-20.6, T, 14.4, -90], [20.6, T, 17.4, 90], [-20.4, LID, -13.4, -90], [-20.4, LID, -1.4, -90]]), ...amk('tankroom_drop', 'drop', [[-16, T, 30], [18.6, T, 29.6], [20.2, T, 5.4], [-13.4, LID, -3], [2.6, LID, -18.4], [12.4, T, 21]], { from: H - 1 }), ...amk('tankroom_air', 'air', [[-8, T + 5, 16], [4, T + 6, -14], [14, T + 6, 26]]),
      ...pickups('ta', [[-20.4, 29.8, T], [20.4, 26, T], [20.6, 13, T], [-20.6, 3.4, T], [20.6, 1, T], [-20.4, -18.8, LID], [20.4, -18.8, TIP]], [[20.4, 30.4, T], [-20.4, 8, T], [8, -19, LID], [-20.4, -5, LID]]), cmk('barrel_ta1', 'barrel', 9, T, 29.4), cmk('barrel_ta2', 'barrel', -17.4, T, 24.4), cmk('barrel_ta3', 'barrel', 7.4, T, 11.2), cmk('barrel_ta4', 'barrel', -1.4, LID, -17), cmk('barrel_ta5', 'barrel', 20.6, T, -1.4),
      ...lamps8([[1.6, T + 3, 31.2], [6.4, T + 3, 31.2], [-10, T + 5, 24], [12, T + 5, 24], [-21, T + 5, 17], [21, T + 5, 14], [-8, T + 5.6, 4], [8, T + 5.6, 4], [-14, T + 5.4, -9], [2, T + 5.4, -9], [-21, T + 5, -16], [11.4, TIP + 3, -19.8], [16.6, TIP + 3, -19.8], [14, T + 5, -26]]), cam8('cam_tankroom', -14, T + 5, 29.6, [2, T, 6]), cam8('cam_tankroom_2', 8, T + 5, -2, [-8, T, -14]), cam8('cam_slip', 14, TIP + 2, -15, [14, T, -30]),
    ],
  };
};

// ───────────────────────────── COLDSTORE: roofed and dark. Aisles of glaze between the stacks, gritted ways across them; the blast tunnel; the sump room, a floor of ice over four metres of water, with both kinds of plate; then along the engine house to the pond.
const coldstore = () => {
  const L = 72, W = 52, X = 26, T = WD, R = T + 7, sheets = [sheet9('k1', [-14, -21, 14, -4], PAN, 'ice', { big: true })];
  const mainsList = [{ id: 'c_k1', sheet: 'k1', pipes: [[-14.7, -18, -14.1, -7], [14.1, -18, 14.7, -7], [-12, -3.9, -5, -3.3]], plates: [[0, -3.5, 'b'], [0, -21.5, 'f'], [-14.5, -4.6, 'l'], [14.5, -20.4, 'r']] }], salt = [{ id: 's_k1', at: [-6.4, -12.5] }, { id: 's_k2', at: [6.4, -12.5] }];
  return {
    id: 'coldstore', name: 'The Cold Store', size: [W, WD, L], entry: [14, T], exit: [0, T], roofed: true, sheets, colds: colds9(mainsList), hoppers: hoppers9(salt), runs: [{ id: 'run_tunnel', from: 'run_tunnel', to: [-15, 5.9], glaze: ['glaze_tunnel'] }],
    colliders: [
      ...sheetParts(sheets), ...bulk('wall_rear', X, 35.4, 36, R, [14, T]), span('roof', 'roof', -X, X, R, R + 0.6, -36, 36, STEEL), chill('wall_l', -X, -X + 0.6, T, R, -35.4, 35.4), chill('wall_r', X - 0.6, X, T, R, -35.4, 35.4),
      floor9('floor_a', -X, X, 1, 35.4, T, CORK), floor9('floor_kb', -X, X, -4, 1, T, CORK), floor9('floor_kl', -X, -14, -21, -4, T, CORK), floor9('floor_kr', 14, X, -21, -4, T, CORK), floor9('floor_kf', -X, X, -35.4, -21, T, BRICKS),
      // The stacks: two aisles of glaze across the room, a gritted way between them and one down either side.
      glaze('glaze_in', 11.8, 16.2, 23, 35.4), glaze('glaze_1', -22, 8, 27, 33), glaze('glaze_2', -22, 22, 9.6, 16), gritted('way_1', -22, 22, 19.4, 22.4), gritted('way_2', -25, -22.4, 9.6, 33), gritted('way_3', 22.4, 25, 9.6, 22.4),
      ...[-18.4, -12, -5.6, 0.8, 7.2, 20].map((x, i) => pile(`stack_${i + 1}`, x, 24.7)), ...[-15.2, -8.8, -2.4, 4, 10.4, 16.6].map((x, i) => pile(`stack_${i + 7}`, x, 17.7)), pile('stack_13', 20.4, 31, 2, 2.8), iceblock('block_1', -14, 30, T), iceblock('block_2', -4, 29.4, T, true), iceblock('block_3', 3.6, 31.4, T), iceblock('block_4', -11, 12.4, T, true), iceblock('block_5', -1, 13.4, T), iceblock('block_6', 10, 12, T, true),
      // The blast tunnel: in at the right, 40 m along, out at the left. Low, foggy, one side ice and the other grit.
      chill('wall_a_l', -25.4, 16.8, T, R, 7.4, 8), chill('wall_a_r', 21.2, 25.4, T, R, 7.4, 8), chill('wall_a_t', 16.8, 21.2, T + 3.2, R, 7.4, 8), storeDoor('door_tunnel', 16.8, 21.2, 7.5, 7.9), chill('tunnel_top', -25.4, 25.4, T + 4.2, R, 1.6, 7.4), chill('wall_b_l', -25.4, -21.2, T, R, 1, 1.6), chill('wall_b_r', -16.8, 25.4, T, R, 1, 1.6), chill('wall_b_t', -21.2, -16.8, T + 3.2, R, 1, 1.6),
      glaze('glaze_tunnel', -16, 16, 4.6, 7.2), gritted('way_tunnel', -22, 22, 1.8, 4.2), iceblock('block_7', 9, 2.6, T, true), iceblock('block_8', -1.6, 2.6, T, true), iceblock('block_9', -11.6, 2.6, T, true), iceblock('block_10', 3.6, 6.4, T, true),
      // The sump room. Two piers stand in the ice.
      span('pier_1', 'pillar', -0.8, 0.8, FOOT, R, -9.4, -7.8, CORK), span('pier_2', 'pillar', -0.8, 0.8, FOOT, R, -17.2, -15.6, CORK), trestle('conveyor', -25.4, 25.4, T + 6, R, -13.7, -11.3), ...hopperParts(salt), ...mains(mainsList), iceblock('block_11', -19.4, -8, T), iceblock('block_12', -19, -17, T, true), iceblock('block_13', 19.6, -7.4, T, true), iceblock('block_14', 19.4, -16.4, T), chest('box_1', -9, -23.4, T), chest('box_2', 8, -23.4, T), chest('box_3', 7.6, -1.4, T),
      // Along the engine house: the compressors turn behind the glass.
      chill('wall_c_l', -25.4, 17.8, T, R, -26, -25.4), chill('wall_c_r', 22.2, 25.4, T, R, -26, -25.4), chill('wall_c_t', 17.8, 22.2, T + 3.2, R, -26, -25.4), storeDoor('door_plant', 17.8, 22.2, -25.9, -25.5), span('glass', 'window', -6.2, -6, T, R, -35.4, -26, { surface: 'glass' }), ...[[-20, -30.7], [-12.4, -30.7]].map(([x, z], i) => cyl(`compressor_${i + 1}`, 'pumpcase', x, z, 2.4, 3.6, { y0: T, ...STEEL })), chest('box_4', 12, -28, T), chest('box_5', 4.4, -33.6, T, true), ...bulk('wall_front', X, -36, -35.4, R, [0, T], 'gate'),
    ],
    markers: [
      cmk('cp_coldstore', 'checkpoint', 14, T + 0.02, 28), cmk('cp_coldstore_mid', 'checkpoint', 19, T + 0.02, 11.4), cmk('cp_coldstore_big', 'checkpoint', -19, T, -1.6), cmk('cp_plant', 'checkpoint', 20, T, -30.4), cmk('gate_coldstore', 'objective', 0, T, -33.8), cmk('way_tunnel', 'objective', 19, T, 8.8), cmk('way_sump', 'objective', -19, T, 1.4), cmk('way_plant', 'objective', 20, T, -24.4), cmk('run_tunnel', 'run', 15.4, T + 0.02, 5.9, 90, { to: [-15, 5.9] }), cmk('dial_cold', 'dial', 6.2, T + 1.8, -35.3, 180), ...coldMarks(mainsList), ...hopperMarks(salt),
      ...rung9('k1', [['l', -14, -19.4, r3(PAN - 4), T], ['r', 14, -5.4, r3(PAN - 4), T], ['f', -21, -7, r3(PAN - 4), T], ['b', -4, 8, r3(PAN - 4), T]]),
      ...foes('coldstore', at8(T + 0.02, [[-10, 31.4], [0, 28.4], [6, 29], [-19, 28.4], [-23.6, 24], [-12, 20.8], [-3, 21], [6.4, 20.8], [18, 20.6], [-17, 13], [-6, 11.4], [3.6, 14.4]])), ...foes('coldstore_tunnel', at8(T + 0.02, [[6, 3.2], [-6, 3.2], [-15, 3], [0.8, 6], [-9, 6], [12.4, 3]])),
      ...foes('coldstore_sheet', at8(PAN, [[-7.4, -11.6], [-5.4, -12], [-7, -13.8], [-5.2, -13.6], [5.4, -11.6], [7.4, -12.2], [5.8, -13.8], [7.6, -13.6], [-1.8, -12], [2, -13.4], [10.8, -17.6], [-10.8, -7]])), ...foes('coldstore_big', at8(T, [[-17, -23], [-3.6, -23.6], [3, -24], [16.4, -23.4], [22.6, -12], [17, -11], [16.4, -2.4], [3.4, -2], [-22.4, -13.4], [-16.8, -12]])), ...foes('coldstore_plant', at8(T, [[8, -28], [14.6, -33], [-3, -28.6], [2, -30.4]])),
      cmk('coldstore_heavy', 'enemy', 1, T + 0.02, 20.9, 180), cmk('coldstore_heavy_2', 'enemy', 22, T, -20.6, 180), cmk('coldstore_heavy_3', 'enemy', -22.6, T, -21.6, 180), cmk('coldstore_heavy_4', 'enemy', 9, T, -30.8, 180),
      ...skates('coldstore', [[-20, 30.6, T + 0.02, -90], [6, 31.8, T + 0.02, 90], [-20.6, 11, T + 0.02, -90], [20.6, 14.4, T + 0.02, 90], [-14.6, 6, T + 0.02, -90], [-12.4, -19.4, PAN, -90], [12.4, -6, PAN, 90], [-12.6, -5.4, PAN, -90]]), ...amk('coldstore_hatch', 'climb', [[-24.6, T, 34.4, -90], [-24.6, T + 0.02, 14, -90], [24.6, T + 0.02, 18.4, 90], [-24.6, T, -10, -90], [24.6, T, -9, 90], [24.6, T, -18.6, 90], [-12, T, -24.6, 180]]), ...amk('coldstore_drop', 'drop', [[-22.8, T, -4], [20, T, -2.6], [-20.4, T, -23.6], [12, T, -24.2], [24, T + 0.02, 13]], { from: R - 0.6 }), ...amk('coldstore_air', 'air', [[-10, T + 5, 13], [10, T + 4.4, -7], [-10, T + 4.4, -18]]),
      ...pickups('co', [[24.4, 34, T], [-24.4, 8.8, T], [24.4, 2.6, T], [-24.4, 5.8, T], [24.4, -1, T], [-24.4, -24, T], [-24.4, -6, T], [24.4, -34.4, T]], [[24.4, 25, T], [-24.4, 2.4, T], [24.4, -23.8, T], [-24.4, -18.6, T], [-4.6, -34.4, T]]), cmk('barrel_co1', 'barrel', -23.6, T + 0.02, 18), cmk('barrel_co2', 'barrel', 13.4, T, 18), cmk('barrel_co3', 'barrel', 15.6, T, 2.6), cmk('barrel_co4', 'barrel', 17.4, T, -13.6), cmk('barrel_co5', 'barrel', -16.6, T, -20),
      ...lamps8([[11.4, T + 3, 35.2], [16.6, T + 3, 35.2], [-15, R - 0.8, 30], [0, R - 0.8, 30], [-15, R - 0.8, 21], [0, R - 0.8, 21], [15, R - 0.8, 21], [-8, R - 0.8, 13], [8, R - 0.8, 13], [19, T + 3.6, 8.3], [14, T + 4, 4.4], [2, T + 4, 4.4], [-10, T + 4, 4.4], [-19, T + 4, 4.4], [-10, R - 0.8, -7], [10, R - 0.8, -7], [-10, R - 0.8, -18], [10, R - 0.8, -18], [-20, R - 0.8, -12], [20, R - 0.8, -12], [20, T + 3.6, -25.2], [12, R - 1, -31], [2, R - 1, -31], [-16, R - 1, -31]]), cam8('cam_coldstore', 20, T + 4.6, 34, [-4, T, 18]), cam8('cam_coldstore_2', -22, T + 5, -2, [6, T, -16]), cam8('cam_plant', 16, T + 2.6, -34, [-14, T + 2, -30]),
    ],
  };
};

// ───────────────────────────── POND: the spray pond, 46 x 54 m of ice under the open sky, banks 9 to 12 m deep round it, four pump kiosks in it. The conveyor crosses the middle with four hoppers on a chain. On the wall of the engine house, at the far end, the main stop valve.
const pond = () => {
  const L = 80, W = 64, X = 32, T = WD, UP9 = T + 4, sheets = [sheet9('p1', [-23, -27, 23, 27], PAN, 'ice', { big: true, floes: [4, 5] })];
  const mainsList = [{ id: 'c_p1', sheet: 'p1', pipes: [[-23.7, 4, -23.1, 9], [-23.7, 13, -23.1, 20], [-23.7, -20, -23.1, -8], [23.1, -9, 23.7, -4], [23.1, -20, 23.7, -13], [23.1, 8, 23.7, 20], [-18, 27.1, -7, 27.7], [10, 27.1, 18, 27.7], [7, -27.7, 18, -27.1], [-18, -27.7, -10, -27.1]], plates: [[-23.5, 11, 'l'], [23.5, -11, 'r'], [8, 27.5, 'b'], [-8, -27.5, 'f']] }];
  const rail = [[-20, 1], [20, 1], [20, -1], [-20, -1]], salt = [-16.5, -5.5, 5.5, 16.5].map((x, i) => ({ id: `s_p${i + 1}`, at: [x, 1], /* over whatever sits in the middle */ up: 5, rail, seconds: r3(84 / HOPPER.speed) })), kiosks = [[-12, 13.5], [12, 13.5], [-12, -13.5], [12, -13.5]];
  return {
    id: 'pond', name: 'The Spray Pond', size: [W, WD, L], entry: [0, T], exit: null, sheets, colds: colds9(mainsList), hoppers: hoppers9(salt), runs: [], /** Where the Trustee sits down, along x, under the conveyor. */ trustee: { home: [0, 0], ry: 90, size: [12, 4], kiosks: kiosks.map((_, i) => `kiosk_${i + 1}`) },
    colliders: [
      ...sheetParts(sheets), bank('bank_rear', -X, X, 27, 39.4), bank('bank_l', -X, -23, -27, 27), bank('bank_r', 23, X, -27, 27), bank('bank_front', -X, X, -39.4, -27), ...bulk('wall_rear', X, 39.4, 40, T + 6, [0, T]), span('engine_house', 'wall', -X, X, FOOT, T + 9, -40, -39.4, BRICKS),
      revet('wall_l', -X, -X + 0.6, T, T + 1.1, -39.4, 39.4), revet('wall_r', X - 0.6, X, T, T + 1.1, -39.4, 39.4), bars('bars_l', -X + 0.2, -X + 0.4, T + 1.1, T + BAR, -39.4, 39.4), bars('bars_r', X - 0.4, X - 0.2, T + 1.1, T + BAR, -39.4, 39.4),
      ...kiosks.flatMap(([x, z], i) => [span(`plinth_${i + 1}`, 'bank', x - 2.6, x + 2.6, FOOT, T, z - 2.6, z + 2.6, STONE), span(`kiosk_${i + 1}`, 'kiosk', x - 1.4, x + 1.4, T, T + 3.2, z - 1.4, z + 1.4, BRICKS)]),
      // The conveyor, a truss from bank to bank, and at either end a stage under it that sees into the back of whatever stands in the middle.
      trestle('conveyor', -31.4, 31.4, T + 7, T + 8, -2.2, 2.2), ...legs9('trestle', T, T + 7, [[-24.4, 2.6], [-24.4, -2.6], [24.4, 2.6], [24.4, -2.6], [-30.8, 2.6], [-30.8, -2.6], [30.8, 2.6], [30.8, -2.6]]), ...hopperParts(salt), ...mains(mainsList),
      ...[-1, 1].flatMap((s) => { const k = s < 0 ? 'l' : 'r'; return [span(`stage_${k}`, 'stage', s * 27.7 - 1.5, s * 27.7 + 1.5, T, UP9, -3, 3, OAK), slope(`stairs_${k}`, 'stairs', s * 27.7, 2.4, 13, T, 3, UP9, OAK), span(`stage_rail_${k}`, 'rail', s * 27.7 - 1.5, s * 27.7 + 1.5, UP9, UP9 + 1, -3, -2.9, STEEL)]; }),
      cyl('stop_wheel', 'pumpcase', 0, -38.8, 0.6, 1.1, { y0: T, ...STEEL }), pile('stack_1', -10, 33.6), pile('stack_2', 10, 33.6), pile('stack_3', -27.4, 24, 2, 2.8), pile('stack_4', 27.4, 20, 2, 2.8), pile('stack_5', -27.6, -19, 2, 2.8), pile('stack_6', 27.6, -24, 2, 2.8), iceblock('block_1', -4.6, 30.4, T), iceblock('block_2', 4.6, 30.4, T), iceblock('block_3', -28, -8.6, T, true), iceblock('block_4', 28, -8.6, T, true), iceblock('block_5', -14, -31.6, T), iceblock('block_6', 14, -31.6, T), iceblock('block_7', -5, -34.4, T), iceblock('block_8', 5.4, -31, T), iceblock('block_9', -19.6, 31.4, T, true), iceblock('block_10', 19.6, 31.4, T, true),
    ],
    markers: [
      cmk('cp_pond', 'checkpoint', 0, T, 36.4), cmk('cp_trustee', 'checkpoint', 0, T, 32.4), cmk('cp_trustee_2', 'checkpoint', -28.6, T, 17.4, -90), cmk('cp_trustee_3', 'checkpoint', 28.6, T, -15.6, 90), cmk('stop_valve', 'objective', 0, T, -37, 0), cmk('valve_wheel', 'valve', 0, T + 1.2, -38.8, 180), ...coldMarks(mainsList), ...hopperMarks(salt),
      ...rung9('p1', [['l', -23, 2, r3(PAN - 4), T], ['r', 23, 2, r3(PAN - 4), T], ['b', 27, 0, r3(PAN - 4), T], ['f', -27, 0, r3(PAN - 4), T], ...kiosks.map(([x, z]) => (x < 0 ? ['l', x + 2.6, z, r3(PAN - 4), T] : ['r', x - 2.6, z, r3(PAN - 4), T]))]),
      // The Trustee's own places, as it sits in the middle in the second phase; in the first they go with it. runner: an axle box; coil: on its back; defrost: the amber plate of its own valve; drum: the charge drum (the core); press: the head.
      cmk('trustee_home', 'rail', 0, PAN, 0, 90), cmk('trustee_in', 'rail', 0, PAN, -22, 180), cmk('trustee_eye', 'camera', -4.8, T + 4.2, 0, 90), cmk('press', 'governor', -4.8, T + 3.4, 0, 90), cmk('trustee_lamp', 'fx', -4.8, T + 4.6, 0, 90), ...[[-3.6, 2.1], [-3.6, -2.1], [3.6, 2.1], [3.6, -2.1]].map(([x, z], i) => cmk(`runner_${i + 1}`, 'governor', x, PAN + 0.8, z, z > 0 ? 180 : 0, { side: Math.sign(z) })), ...[-2.6, 0, 2.6].map((x, i) => cmk(`coil_${i + 1}`, 'governor', x, PAN + 4, 0, 90)), cmk('drum', 'governor', 5.6, PAN + 1.9, 0, -90), cmk('defrost', 'governor', 0.8, PAN + 1.7, 2.1, 180), cmk('plough', 'fx', -6.4, PAN + 0.6, 0, 90), cmk('spray', 'fx', 6.4, PAN + 0.5, 0, -90),
      ...foes('pond', at8(T, [[-7, 29.6], [7.4, 29.4], [-15.6, 34], [15.6, 34], [-25.4, 7.4], [25.6, 6], [-25.4, -12], [25.4, -17], [-20, -31.6], [20.4, -34], [-9.6, -30.6], [9.4, -34.4]])), ...foes('pond_ice', at8(PAN, [[-4, 21], [4, 20.4], [-17.4, 5], [17.6, 6], [-5, -9], [5.4, -10], [0, -20], [-18.6, -21]])), cmk('pond_heavy', 'enemy', -26.6, T, -30.6, 180), cmk('pond_heavy_2', 'enemy', 26.6, T, 28.4, 180), cmk('pond_heavy_3', 'enemy', -26, T, 30, 180), cmk('pond_heavy_4', 'enemy', 26.4, T, -31, 180),
      ...skates('pond', [[-19, 23, PAN, -90], [19, 23, PAN, 90], [-20, -4, PAN, -90], [20, -5, PAN, 90], [-6, -24, PAN], [7, -24, PAN], [0, 9, PAN], [20, 14, PAN, 90]]), ...amk('pond_hatch', 'climb', [[-30.6, T, 11, -90], [-30.6, T, -14, -90], [30.6, T, 15, 90], [30.6, T, -12, 90], [-14, T, 38.6, 0], [14, T, 38.6, 0], [-20, T, -38.6, 180], [20, T, -38.6, 180]]), ...amk('pond_drop', 'drop', [[-25.2, T, 14.6], [26.4, T, 14.6], [-29, T, -24.6], [29.4, T, -19.6]], { from: T + 5 }), ...amk('pond_air', 'air', [[-18, T + 8, 16], [18, T + 8, -16], [0, T + 9, -30]]),
      ...pickups('po', at8(T, [[-20, 37.6], [20, 37.6], [-30.4, 6], [30.4, -2], [-30.4, -33], [30.4, -36], [30.4, 25], [-30.4, 28]]), at8(T, [[-25, 37.6], [25, 37.6], [-30.4, -4], [30.4, 7], [-12, -37.6], [12, -37.6]])), cmk('barrel_po1', 'barrel', -22, T, 29.4), cmk('barrel_po2', 'barrel', 29.4, T, 11.6), cmk('barrel_po3', 'barrel', -29.4, T, -11.4), cmk('barrel_po4', 'barrel', 23, T, -36),
      ...lamps8([[-2.4, T + 3.4, 39.2], [2.4, T + 3.4, 39.2], [-24.4, T + 5, 3], [24.4, T + 5, 3], [-24.4, T + 5, -3], [24.4, T + 5, -3], ...kiosks.map(([x, z]) => [x, T + 3.5, z]), [-3, T + 4.4, -39.2], [3, T + 4.4, -39.2], [-16, T + 4.4, -39.2], [16, T + 4.4, -39.2]]), cam8('cam_pond', 14, T + 6, 37, [-1, T + 2, 0]), cam8('cam_pond_2', -18, T + 3, 30, [0, T + 2, 0]), cam8('cam_valve', 7, T + 2.4, -32, [0, T + 1, -39]),
    ],
  };
};

// ═════════════════════════════ PART TEN: THE ELECTRIC WORKS (section 22 of docs/ARCHITECTURE.md, docs/handoff/current.md)
// Four sections out on the pan fields, all at one level, that of the street: at[1] is 0, the floor of every section is SD. They stand STATION.z further on than any other train, so whoever looks back has the town where it is.
// `pans`: {id, box: [x0, z0, x1, z1], y: its floor, rest: 'dry' | 'wet', trench?, roof?}; colliders `floor_<id>` (solid, its floor: src/core/current.js writes its surface, 'pan' or 'brine'), `pan_<id>` (not solid, the area) and for a trench `grate_<id>`.
// `bars`: {id, pts: [[x, z], ...], over?: [i, ...]: the pieces from pts[i] to pts[i + 1] that go overhead, y: height of the copper, pans: those it touches, in order along it, panels, motors?}. A piece touches a pan if it runs through its box; one overhead touches nothing and strikes nobody.
// `pipes`: {id, pan, panels, at: [x, z]}. `motors`: {id, bar, kind: 'shutter' | 'walkway', collider}. `entry`, `exit`: [x, floor] of the doorways at the rear and in front.
export const SD = 0.6;    // floor of every section, in its own frame and in the world
/** Where the works stand: x, y (at[1]) and how much further on than the other trains (z); ground: the flats round them, world y. */
export const STATION = { x: 0, y: 0, z: -640, ground: 0 };
/**
 * Current, in seconds and metres. warn/warnBy: between the breaker (or the plate of a standpipe) and what it does, by the player and by anybody else; hop: from a bar to a pan it touches and on to the next bar; live: a bar, and a pan; again: until a breaker answers again after that; reach: how near a live bar strikes;
 * player: what it costs the player at once, burn: and a second; walk: share of the speed left in brine; robots, stun, hurt: a heavy one takes so much, stands so long, and takes so many times the damage meanwhile; pillar: how long one stands, tall: how high it is;
 * flood: until the brine is across a pan, wet: how long it stays, soak: until it has gone; rest: until its own drain has filled one again that rests wet, rain: the same in the rain; run: how long a motor runs on, shift: how long it takes to open or shut; earth: the stroke at the switch, until everything is dead;
 * foot: so far over its floor nobody is in a pan any more; safe: from any point of a pan there is insulation no further off than this; up: height of the copper over a floor, over: of the pieces overhead; lead: metres of boards that a jumper's lead takes.
 */
export const VOLT = { warn: 0.35, warnBy: 1.2, hop: 0.25, live: 1.6, again: 4, reach: 1, player: 30, burn: 30, walk: 0.9, robots: 160, stun: 2.5, hurt: 1.5, pillar: 20, tall: 1.5, flood: 0.8, wet: 16, soak: 2, rest: 12, rain: 3, run: 9, shift: 0.7, earth: 5, foot: 0.3, safe: 6, up: 0.9, over: 3.2, lead: 4 };
const CLAY = { surface: 'salt' }, SLATE = { surface: 'slate' }, SHINGLE = { surface: 'gravel' }, DUCK = { surface: 'board' }, RUBBER = { surface: 'rubber' }, CONCRETE = { surface: 'concrete' };
/** Solid ground from the foot of the section to its floor, in as few boxes as will do, but for `holes` (boxes as in `pans`). */
const fill = (name, kind, [x0, z0, x1, z1], holes, o, y = SD, low = FOOT) => {
  const cut = (a, b, i) => [...new Set([a, b, ...holes.flatMap((h) => [h[i], h[i + 2]]).filter((v) => v > a && v < b)])].sort((p, q) => p - q), X = cut(x0, x1, 0), Z = cut(z0, z1, 1), open = [], out = [];
  for (let k = 0; k < Z.length - 1; k++) { const row = []; for (let i = 0; i < X.length - 1; i++) { const x = (X[i] + X[i + 1]) / 2, z = (Z[k] + Z[k + 1]) / 2; if (holes.some((h) => x > h[0] && x < h[2] && z > h[1] && z < h[3])) continue; const last = row.at(-1); if (last && last[2] === X[i]) last[2] = X[i + 1]; else row.push([X[i], Z[k], X[i + 1], Z[k + 1]]); } for (const r of row) { const up = open.find((q) => q[0] === r[0] && q[2] === r[2] && q[3] === r[1]); if (up) up[3] = r[3]; else open.push(r); } }
  for (const r of open) out.push(span(`${name}_${out.length + 1}`, kind, r[0], r[2], low, y, r[1], r[3], o)); return out;
};
const pan10 = (id, box, rest, o = {}) => ({ id, box, y: o.trench ? r3(SD - 0.4) : SD, rest, ...o });
/** What a pan is made of. `bare`: whoever draws the brine draws it, so a bullet asks the box and not a model. */
const panParts = (pans) => pans.flatMap(({ id, box: [x0, z0, x1, z1], y, trench }) => [span(`floor_${id}`, 'bed', x0, x1, FOOT, y, z0, z1, { surface: 'pan', pan: id, bare: true }), span(`pan_${id}`, trench ? 'trench' : 'pan', x0, x1, y, y + 0.02, z0, z1, { surface: 'brine', pan: id, solid: false }), ...(trench ? [span(`grate_${id}`, 'catwalk', x0, x1, SD - 0.06, SD, z0, z1, { ...GRATE, pan: id })] : [])]);
/** Bars. plates: [x, z, sides, 'board'?]: a post with a breaker plate (or a switchboard) and the sides the plates show themselves to: 'b' +z, 'f' -z, 'l' -x, 'r' +x. */
const plateNames = (id, list, i) => list.flatMap((p) => [...p[i]]).map((_, k) => `${id}${k ? `_${k + 1}` : ''}`);
const bars10 = (list) => list.map(({ id, pts, over, pans, plates, motors, y = SD }) => ({ id, pts, ...(over ? { over } : {}), y: r3(y + VOLT.up), pans, panels: plateNames(id, plates, 2), ...(motors ? { motors } : {}) }));
const barParts = (list) => list.flatMap(({ id, pts, over = [], plates, y = SD }) => [
  ...pts.slice(1).map(([x1, z1], i) => { const [x0, z0] = pts[i], up = over.includes(i), b = y + (up ? VOLT.over : 0), w = 0.16; return span(`bar_${id}_${i + 1}`, 'bar', Math.min(x0, x1) - w, Math.max(x0, x1) + w, b, up ? b + 0.32 : y + VOLT.up, Math.min(z0, z1) - w, Math.max(z0, z1) + w, { ...STEEL, bar: id, ...(up ? { over: true } : {}) }); }),
  ...plates.map(([x, z, sides, board], i) => (board ? span(`board_${id}`, 'board', x - (/[lr]/.test(sides) ? 0.2 : 0.9), x + (/[lr]/.test(sides) ? 0.2 : 0.9), y, y + 2, z - (/[lr]/.test(sides) ? 0.9 : 0.2), z + (/[lr]/.test(sides) ? 0.9 : 0.2), { surface: 'marble', bar: id }) : span(`post_${id}_${i + 1}`, 'post', x - 0.25, x + 0.25, y, y + 1.7, z - 0.25, z + 0.25, { ...OAK, bar: id }))),
]);
const barMarks = (list) => list.flatMap(({ id, plates, y = SD }) => { let n = 0; return plates.flatMap(([x, z, sides, board]) => [...sides].map((s) => cmk(`${id}${n++ ? `_${n}` : ''}`, 'breaker', x + OFF[s][0] * (board ? 0.25 : 0.3), y + 1.3, z + OFF[s][1] * (board ? 0.25 : 0.3), FACE[s], { bar: id }))); });
/** Standpipes: [id, pan, x, z, sides]; the plate at the height of a head. */
const pipes10 = (list) => list.map(([id, pan, x, z, sides]) => ({ id, pan, panels: plateNames(id, [[0, 0, sides]], 2), at: [x, z] }));
const pipeParts = (list) => list.map(([id, pan, x, z]) => cyl(`pipe_${id}`, 'standpipe', x, z, 0.28, 2.4, { y0: SD, ...STEEL, pan }));
const pipeMarks = (list) => list.flatMap(([id, pan, x, z, sides]) => [...sides].map((s, i) => cmk(`${id}${i ? `_${i + 1}` : ''}`, 'pipe', x + OFF[s][0] * 0.36, SD + 1.7, z + OFF[s][1] * 0.36, FACE[s], { pipe: id, pan })));
const duck = (name, x0, x1, z0, z1) => span(name, 'boards', x0, x1, SD, SD + 0.25, z0, z1, DUCK), rubber = (name, x0, x1, z0, z1, y = SD) => span(name, 'mat', x0, x1, y - 0.1, y + 0.02, z0, z1, RUBBER);
/** Salt that has not been anybody yet: pillars that stand up where somebody is needed to have stood. */
const pillars10 = (n) => Array.from({ length: n }, (_, i) => box(`pillar_${i + 1}`, 'pillar', 0, SD + VOLT.tall / 2, 0, 0.8, VOLT.tall, 0.8, dyn({ surface: 'crystal', enabled: false })));
const rick = (name, x, z, w = 3, d = 3) => on(name, 'rick', x, z, w, 2.4, d, { y0: SD, surface: 'salt' }), mill = (name, x, z) => on(name, 'windpump', x, z, 1.8, 7, 1.8, { y0: SD, ...OAK }), cell = (name, x, z0, z1) => span(name, 'cell', x - 0.9, x + 0.9, SD, SD + 1.1, z0, z1, SLATE);
const brickwall = (name, x0, x1, y0, y1, z0, z1) => span(name, 'wall', x0, x1, y0, y1, z0, z1, BRICKS), lattice = (name, x0, x1, y0, y1, z0, z1, o = {}) => span(name, 'gantry', x0, x1, y0, y1, z0, z1, { ...STEEL, ...o }), blast = (name, x0, x1, z0, z1) => span(name, 'blastwall', x0, x1, SD, SD + 3.2, z0, z1, CONCRETE), kerb = (name, x0, x1, z0, z1) => span(name, 'kerb', x0, x1, SD, SD + 0.15, z0, z1, CONCRETE);
/** What shuts a section off from the flats: tarred boards to the waist and wire over them. */
const palings = (X, z0, z1, at = X) => [span('fence_l', 'wall', -X, -at + 0.6, FOOT, SD + 1.1, z0, z1, OAK), span('fence_r', 'wall', at - 0.6, X, FOOT, SD + 1.1, z0, z1, OAK), bars('wire_l', -at + 0.2, -at + 0.4, SD + 1.1, SD + BAR, z0, z1), bars('wire_r', at - 0.4, at - 0.2, SD + 1.1, SD + BAR, z0, z1)];
const shutter = (name, x0, x1, z0, z1, y = SD, h = 3.2) => span(name, 'shutter', x0, x1, y, y + h, z0, z1, dyn(STEEL));
const jumps = (id, list) => list.map(([x, z, ry = 180, y = SD], i) => cmk(`${id}_spark_${i + 1}`, 'spark', x, y, z, ry)), stands = (id, list) => list.map(([x, z, y = SD + 0.25], i) => cmk(`${id}_stand_${i + 1}`, 'stand', x, y, z, 180)), s10 = (list) => at8(SD, list);

// ───────────────────────────── PANFIELD: the evaporation pans. A crew stands in a wet pan beside a bar; the next one stands in a dry pan and wants wetting first; and the sluice in the wall hangs on a bar that nobody can reach, but there is a pan between that and one that can be reached.
const panfield = () => {
  const L = 72, W = 48, X = 24, S = SD, H = S + 4, pans = [pan10('p1', [-9, 15, 5, 26], 'wet'), pan10('p2', [-21, 15, -12, 26], 'wet'), pan10('p3', [-4, 1, 10, 11], 'dry'), pan10('p4', [13, 0, 22, 10], 'wet'), pan10('p5', [-8, -15, 8, -5], 'dry'), pan10('p6', [-18, -32, -6, -23], 'wet'), pan10('p7', [8, -32, 20, -23], 'dry')];
  const copper = [
    { id: 'b_p1', pts: [[8, 25], [-7.8, 25], [-13.2, 25], [-19, 25]], over: [1], pans: ['p1', 'p2'], plates: [[9.2, 25, 'bf']] }, { id: 'b_p3', pts: [[-2.8, 13], [-2.8, 2.4]], pans: ['p3'], plates: [[-4.2, 13, 'b']] },
    { id: 'b_p4', pts: [[17.5, 11.4], [17.5, -2.6], [6.8, -2.6], [6.8, -12]], over: [1], pans: ['p4', 'p5'], plates: [[16.2, 11.6, 'b']] }, { id: 'b_p5', pts: [[-6.8, -6.5], [-6.8, -17.4], [-1.8, -17.4], [-1.8, -21.8]], pans: ['p5'], motors: ['m_sluice'], plates: [[-3, -21.8, 'f']] },
    { id: 'b_p6', pts: [[-16.8, -21.8], [-16.8, -25.6]], pans: ['p6'], plates: [[-15.4, -21.8, 'r']] }, { id: 'b_p7', pts: [[18.8, -21.8], [18.8, -25.6]], pans: ['p7'], plates: [[17.4, -21.8, 'l']] },
  ], pipes = [['w_p3', 'p3', 4, 12, 'b'], ['w_p5', 'p5', 9.2, -4, 'b'], ['w_p7', 'p7', 9, -21.8, 'l']];
  return {
    id: 'panfield', name: 'The Pans', size: [W, SD, L], entry: null, exit: [2, S], pans, bars: bars10(copper), pipes: pipes10(pipes), motors: [{ id: 'm_sluice', bar: 'b_p5', kind: 'shutter', collider: 'sluice' }],
    colliders: [
      ...panParts(pans), ...fill('bank', 'bank', [-X, -35.4, X, 35.4], pans.map((p) => p.box), CLAY), ...barParts(copper), ...pipeParts(pipes), ...palings(X, -35.4, 35.4), span('fence_rear', 'wall', -X, X, FOOT, S + 1.1, 35.4, 36, OAK), bars('wire_rear', -X, X, S + 1.1, S + BAR, 35.6, 35.8), ...bulk('wall_front', X, -36, -35.4, S + 5, [2, S], 'gate'),
      // The sluice wall, and its door.
      span('wall_sluice_l', 'wall', -23.4, 0, FOOT, H, -19.6, -19, OAK), span('wall_sluice_r', 'wall', 4.4, 23.4, FOOT, H, -19.6, -19, OAK), span('wall_sluice_t', 'wall', 0, 4.4, S + 3.2, H, -19.6, -19, OAK), shutter('sluice', 0, 4.4, -19.5, -19.1),
      duck('boards_1', -11.3, -9.7, 15, 24), duck('boards_2', 10.7, 12.3, 0, 11), duck('boards_3', 1.4, 3, -15, -5), duck('boards_4', -18, -6, -28.3, -26.7), duck('boards_5', 8, 20, -28.3, -26.7), duck('boards_6', 1.4, 3, 1, 11),
      rick('rick_1', -18.6, 31), rick('rick_2', 19.6, 31), rick('rick_3', -18, 7.6, 3, 4), rick('rick_4', -13.6, -2.6), rick('rick_5', 19.6, -8, 3, 4), rick('rick_6', -20.4, -13.6), rick('rick_7', 0.6, -29.4, 2.4, 2.4), mill('mill_1', -18.6, 0.4), mill('mill_2', 20.4, 16), mill('mill_3', 21.8, -28),
      chest('box_1', 13.6, 28, S), chest('box_2', 12.4, 21.6, S, true), chest('box_3', 17, 18, S), chest('box_4', 9, 16.6, S), chest('box_5', 0.4, 13, S), chest('box_6', -8.4, 9.4, S, true), chest('box_7', -8, 0.6, S), chest('box_8', 12.6, -5.4, S), chest('box_9', 13.4, -13, S, true), chest('box_10', -11.4, -9.4, S, true), chest('box_11', 6.6, -17, S), chest('box_12', -11.4, -16.8, S), chest('box_13', -4, -25.4, S, true), chest('box_14', 5.8, -26, S, true), chest('box_15', -3.4, -31.8, S), chest('box_16', 5.4, -32.6, S), ...pillars10(12),
    ],
    markers: [
      cmk('panfield_start', 'spawn', 10, S, 34), cmk('cp_panfield', 'checkpoint', 10, S, 31.4), cmk('cp_panfield_mid', 'checkpoint', 8.4, S, 13.2), cmk('way_sluice', 'objective', 2.2, S, -17.4), cmk('gate_panfield', 'objective', 2, S, -33.8), cmk('track_in', 'fx', 10, S, 35), ...barMarks(copper), ...pipeMarks(pipes),
      ...foes('panfield', s10([[15, 24.6], [15.4, 15.6], [20, 21.6], [9.6, 19.2], [-10.6, 12.8], [-14.6, 11.6], [11.6, 12.4], [-16.4, 3.4], [-6.4, 13.4], [20.6, 12.4]])), ...foes('panfield_pan', s10([[-5, 21], [-1.6, 22], [-3.6, 18.4], [1.4, 19.4]])), ...foes('panfield_dry', s10([[0.2, 8], [5.4, 7.4], [8, 4], [0, 4], [4.6, 3.2], [8.2, 9]])),
      ...foes('panfield_far', s10([[-3.4, -9], [0, -12.6], [4.4, -8], [10.6, -9], [10.8, -16.6], [-10.4, -13.6], [-9.8, -5.6], [15.8, -16.6]])), ...foes('panfield_gate', s10([[-9, -25], [-13.4, -30.4], [-8.6, -30.2], [11, -25.2], [15.4, -30.2], [-1.6, -27.4], [3.8, -23.8], [6.6, -30.2]])), cmk('panfield_heavy', 'enemy', -11, S, 4.4, 180), cmk('panfield_heavy_2', 'enemy', -1.2, S, -24, 180),
      ...jumps('panfield', [[-21.6, 28.4], [12, -0.8], [11.4, -20.8, 90], [-19.4, -21.4, -90]]), ...stands('panfield', [[-10.5, 20], [11.5, 6], [2.2, -9.6], [-11, -27.5], [13, -27.5], [2.2, 6]]), ...amk('panfield_hatch', 'climb', [[-22.6, S, 13.4, -90], [22.6, S, 11.4, 90], [-22.6, S, -6, -90], [22.6, S, -14, 90], [-22.6, S, -28, -90], [22.6, S, -21.4, 90]]), ...amk('panfield_drop', 'drop', [[-15, S, 29], [15.6, S, -17.4], [-20.6, S, -22.2], [6.4, S, 29.8]], { from: S + 6 }), ...amk('panfield_air', 'air', [[-14, S + 6, 8], [16, S + 6, -2], [0, S + 7, -26]]),
      ...pickups('pf', s10([[22, 33.4], [-22, 22.6], [22.4, 13.8], [-22, 1.6], [22, -17.4], [-22, -33.4], [22, -33.4]]), s10([[-22, 33.4], [14.6, 13], [-15.4, -17.4], [22.4, -4], [-20, -20.8]])), cmk('barrel_pf1', 'barrel', 14.6, S, 19.8), cmk('barrel_pf2', 'barrel', -13.8, S, 13.2), cmk('barrel_pf3', 'barrel', 10.4, S, -11.8), cmk('barrel_pf4', 'barrel', 4.6, S, -21.4),
      ...lamps8([[9.2, S + 2, 25], [16.2, S + 2, 11.6], [-4.2, S + 2, 13], [-0.4, S + 3.6, -18.8], [4.8, S + 3.6, -18.8], [-0.4, S + 3.6, -19.8], [4.8, S + 3.6, -19.8], [-0.6, S + 3.6, -35.2], [4.6, S + 3.6, -35.2]]), cam8('cam_panfield', 17, S + 5, 33, [-2, S, 14]), cam8('cam_panfield_2', -16, S + 6, 12, [2, S, -18]), cam8('cam_sluice', 8, S + 3, -13, [1, S + 1, -19]),
    ],
  };
};

// ───────────────────────────── CELLHOUSE: roofed. Two wet floors and a bar between them; the switchboard on its gallery, and the walkway that runs out from it through the wall; behind that the three aisles between the rows of cells: the outer ones wet, the middle one dry and a pipe over it.
const cellhouse = () => {
  const L = 64, W = 44, X = 22, S = SD, H = S + 8, G = r3(S + 3.6), pans = [pan10('c1', [-12, 9, -1, 25], 'wet', { roof: true }), pan10('c2', [6, 9, 17, 25], 'wet', { roof: true }), pan10('c3', [-14, -26, -6.5, -6], 'wet', { roof: true }), pan10('c4', [-3, -26, 5, -6], 'dry', { roof: true }), pan10('c5', [8.5, -26, 16.5, -6], 'wet', { roof: true })];
  const copper = [
    { id: 'b_c1', pts: [[-2.2, 27], [-2.2, 17.4], [7.2, 17.4], [7.2, 10.4]], over: [1], pans: ['c1', 'c2'], plates: [[-1, 27.2, 'b']] }, { id: 'b_c2', pts: [[-20.8, 12], [-20.8, 3]], y: G, pans: [], motors: ['m_walkway', 'm_hatch'], plates: [[-20.4, 1.7, 'b', 'board']] },
    { id: 'b_c3', pts: [[-7.7, -4.2], [-7.7, -13], [-1.8, -13], [-1.8, -7.4]], over: [1], pans: ['c3', 'c4'], plates: [[-6.4, -4.2, 'f']] }, { id: 'b_c4', pts: [[3.8, -27.8], [3.8, -19], [9.7, -19], [9.7, -25]], over: [1], pans: ['c4', 'c5'], plates: [[2.6, -28, 'b']] },
  ], pipes = [['w_c4', 'c4', 1, -4.6, 'f']];
  const rail = (name, x0, x1, z0, z1) => span(name, 'rail', x0, x1, G, G + 1, z0, z1, STEEL);
  return {
    id: 'cellhouse', name: 'The Cell House', size: [W, SD, L], entry: [2, S], exit: [0, S], roofed: true, pans, bars: bars10(copper), pipes: pipes10(pipes), motors: [{ id: 'm_walkway', bar: 'b_c2', kind: 'walkway', collider: 'walkway' }, { id: 'm_hatch', bar: 'b_c2', kind: 'shutter', collider: 'hatch' }],
    colliders: [
      ...panParts(pans), ...fill('floor', 'quay', [-X, -31.4, X, 31.4], pans.map((p) => p.box), SLATE), ...barParts(copper), ...pipeParts(pipes), ...bulk('wall_rear', X, 31.4, 32, H, [2, S]), ...bulk('wall_front', X, -32, -31.4, H, [0, S], 'gate'), brickwall('wall_l', -X, -X + 0.6, S, H, -31.4, 31.4), brickwall('wall_r', X - 0.6, X, S, H, -31.4, 31.4), span('roof', 'roof', -X, X, H, H + 0.6, -32, 32, STEEL),
      // The switch room with the gallery on it, the wall across, the hatch in that and what runs out through it, and the gallery beyond.
      span('gallery_1', 'stage', -21.4, -15.4, S, G, 1, 13, BRICKS), slope('stairs_g1', 'stairs', -17.2, 2.4, 22, S, 13, G, SLATE), rubber('mat_g1', -19.8, -15.8, 2, 12.6, G), rail('rail_g1_l', -21.4, -19.6, 1, 1.1), rail('rail_g1_r', -17.2, -15.4, 1, 1.1), rail('rail_g1_s', -15.5, -15.4, 1.1, 13), rail('rail_g1_b', -21.4, -18.4, 12.9, 13),
      brickwall('wall_mid_l', -21.4, -19.6, S, H, -2.4, -1.8), brickwall('wall_mid_r', -17.2, 21.4, S, H, -2.4, -1.8), brickwall('wall_mid_u', -19.6, -17.2, S, r3(G - 0.2), -2.4, -1.8), brickwall('wall_mid_t', -19.6, -17.2, r3(G + 2.8), H, -2.4, -1.8), shutter('hatch', -19.6, -17.2, -2.2, -2, G, 2.8), span('walkway', 'walkway', -19.4, -17.4, r3(G - 0.2), G, -6, 1, dyn({ ...GRATE, enabled: false })),
      span('gallery_2', 'stage', -21.4, -15.4, S, G, -14, -6, BRICKS), slope('stairs_g2', 'stairs', -17.2, 2.4, -23, S, -14, G, SLATE), rubber('mat_g2', -19.8, -15.8, -13.6, -6.4, G), rail('rail_g2_l', -21.4, -19.6, -6.1, -6), rail('rail_g2_r', -17.2, -15.4, -6.1, -6), rail('rail_g2_s', -15.5, -15.4, -14, -6.1), rail('rail_g2_f', -21.4, -18.4, -14, -13.9),
      cell('cell_1', -8.4, 19.6, 23.6), cell('cell_2', -8.4, 14, 17.6), cell('cell_3', 12.4, 20, 24), cell('cell_4', 12.4, 10.6, 14.6), ...[-4.75, 6.75].flatMap((x, i) => [[-11.6, -7], [-14.6, -12.8], [-20.9, -17.6], [-25.6, -22]].map(([a, b], k) => cell(`cell_${5 + i * 4 + k}`, x, a, b))),
      duck('boards_1', -12, -1, 11, 12.6), duck('boards_2', -14, 16.5, -16.8, -15.2), duck('boards_3', 9.4, 17, 16.6, 18.2),
      span('board_1', 'board', 21, 21.4, S, S + 2, 19, 24, { surface: 'marble' }), span('board_2', 'board', 21, 21.4, S, S + 2, -20, -13, { surface: 'marble' }), rubber('mat_1', 19.4, 21, 18.6, 24.4), rubber('mat_2', 19.4, 21, -20.4, -12.6), chest('box_1', 4, 23, S), chest('box_2', 1, 13.4, S), chest('box_3', 19, 12, S, true), chest('box_4', -14, 20.4, S, true), chest('box_5', 8, 4.4, S), chest('box_6', -6, 4.6, S), chest('box_7', 19, -8, S, true), chest('box_8', -10, -28.6, S), chest('box_9', 9, -28.8, S), chest('box_10', 12, -4, S), ...pillars10(12),
    ],
    markers: [
      cmk('cp_cellhouse', 'checkpoint', 2.4, S, 28.4), cmk('cp_cellhouse_mid', 'checkpoint', -14, S, 24), cmk('cp_cellhouse_big', 'checkpoint', -17.6, S, -25.6), cmk('way_gallery', 'objective', -17.2, G + 0.02, 11), cmk('way_walkway', 'objective', -18.4, G + 0.02, 2.4), cmk('gate_cellhouse', 'objective', 0, S, -29.8), ...barMarks(copper), ...pipeMarks(pipes),
      ...foes('cellhouse', s10([[2.4, 20], [2, 7], [-4.4, 6.6], [-14, 14], [18.8, 21], [18.8, 7], [11, 6.4], [-8, 27.6], [10.6, 27.8], [2.6, 10.6]])), ...foes('cellhouse_wet', s10([[-5.4, 20], [-5.6, 15], [-10.4, 22], [9.4, 21.4], [15.2, 19.6], [10, 12.4]])), ...foes('cellhouse_gallery', [[-17, 5, G + 0.02], [-17.4, 9.4, G + 0.02], [-18.2, -9, G + 0.02]]),
      ...foes('cellhouse_aisle', s10([[-11.4, -10], [-11, -20], [-9.6, -24.4], [0.8, -10], [1.4, -19.6], [0.4, -24.4], [12.6, -9], [13.4, -20.6], [12.6, -24.4], [2, -13]])), ...foes('cellhouse_big', s10([[-12, -4.4], [4.6, -4.2], [18.6, -5], [18.6, -23], [-4.6, -29], [4.4, -30], [13.6, -29.4], [-11.6, -30.6]])), cmk('cellhouse_heavy', 'enemy', 2.2, S, 3.6, 180), cmk('cellhouse_heavy_2', 'enemy', -4.6, S, -27.4, 180), cmk('cellhouse_heavy_3', 'enemy', 18.4, S, -27, 180), cmk('cellhouse_heavy_4', 'enemy', 17.8, S, -11.2, 180),
      ...jumps('cellhouse', [[-9.6, 29.6], [18.8, 26.4, 90], [2.6, 14.6], [18.6, -29.6, 90], [8.4, -4.2], [-10, -4.2], [-12.4, -28.6]]), ...stands('cellhouse', [[-10, 11.8], [15.4, 17.4], [20.2, 21, SD + 0.02], [-10.4, -16], [1, -16], [12.6, -16], [20.2, -16, SD + 0.02]]), ...amk('cellhouse_hatch', 'climb', [[-20.6, S, 26.4, -90], [20.6, S, 9, 90], [20.6, S, 1, 90], [20.6, S, -24.4, 90], [-20.6, S, -29.4, -90]]), ...amk('cellhouse_drop', 'drop', [[-14, S, 28.6], [20, S, 28.8], [14, S, 2], [-3, S, 1.4], [18.8, S, -3.7], [8, S, -30.0]], { from: H - 1 }), ...amk('cellhouse_air', 'air', [[2, S + 5.4, 16], [-8, S + 5.4, -16], [12, S + 5.4, -16]]),
      ...pickups('ce', s10([[20.4, 30.4], [-20.4, 30.4], [20.4, 4.4], [-13.4, 4], [20.4, -30.4], [-20.4, -19], [20.4, -4]]), s10([[-20.4, 16], [16, 30.4], [-20.4, -27], [18.8, -30.4], [4, 0]])), cmk('barrel_ce1', 'barrel', 6.6, S, 27), cmk('barrel_ce2', 'barrel', -13.4, S, 10.4), cmk('barrel_ce3', 'barrel', 18.6, S, 15.4), cmk('barrel_ce4', 'barrel', 7.4, S, -29.2), cmk('barrel_ce5', 'barrel', -14.8, S, -4),
      ...lamps8([[-0.6, S + 3, 31.2], [4.6, S + 3, 31.2], [-8, H - 0.8, 17], [11, H - 0.8, 17], [2, H - 0.8, 17], [2, H - 0.8, 5], [-18.4, H - 0.8, 7], [-18.4, H - 0.8, -10], [-10, H - 0.8, -11], [1, H - 0.8, -11], [12.6, H - 0.8, -11], [-10, H - 0.8, -22], [1, H - 0.8, -22], [12.6, H - 0.8, -22], [-2.6, S + 3, -31.2], [2.6, S + 3, -31.2]]), cam8('cam_cellhouse', 16, S + 5.4, 29.6, [-4, S, 12]), cam8('cam_cellhouse_2', -14, G + 2.6, -5, [6, S, -20]), cam8('cam_walkway', -16, G + 2.4, 9, [-18.4, G + 1, -4]),
    ],
  };
};

// ───────────────────────────── SWITCHYARD: transformer bays between blast walls, a cable trench across the way in, one wet pan in the open for the first condenser; then four pans in a row with a bar over every joint, and the shutter of the bus tunnel on the last of them. The tunnel, the dial, the gate.
const switchyard = () => {
  const L = 72, W = 52, X = 26, S = SD, pans = [pan10('y1', [-13, 23.2, 13, 24.6], 'dry', { trench: true }), pan10('y2', [-8, 4, 8, 15], 'wet'), pan10('y3', [-21.6, -16, -12, -4], 'wet'), pan10('y4', [-10.4, -16, -0.8, -4], 'dry'), pan10('y5', [0.8, -16, 10.4, -4], 'wet'), pan10('y6', [12, -16, 21.6, -4], 'dry')];
  const copper = [
    { id: 'b_y1', pts: [[-9.6, 27], [-9.6, 20.4], [-6.8, 20.4], [-6.8, 6]], pans: ['y1', 'y2'], plates: [[-8.3, 27, 'b'], [-9, 5.4, 'f']] }, { id: 'b_y3', pts: [[-13.2, -2.2], [-13.2, -9], [-9.2, -9], [-9.2, -14.4]], over: [1], pans: ['y3', 'y4'], plates: [[-14.5, -2.2, 'b']] },
    { id: 'b_y4', pts: [[-2, -17.8], [-2, -11], [2, -11], [2, -5.4]], over: [1], pans: ['y4', 'y5'], plates: [[-0.7, -18, 'b']] }, { id: 'b_y5', pts: [[9.2, -2.2], [9.2, -9], [13.2, -9], [13.2, -14.4]], over: [1], pans: ['y5', 'y6'], plates: [[7.9, -2.2, 'b']] },
    { id: 'b_y6', pts: [[20.4, -7], [20.4, -18.6], [17.6, -18.6], [17.6, -23.2]], pans: ['y6'], motors: ['m_tunnel'], plates: [[18.8, -23.2, 'f']] },
  ], pipes = [['w_y1', 'y1', -14, 25.4, 'b'], ['w_y2', 'y2', 9, 13.4, 'b'], ['w_y4', 'y4', -5.6, -2.8, 'b'], ['w_y6', 'y6', 17, -2.8, 'b']];
  return {
    id: 'switchyard', name: 'The Switchyard', size: [W, SD, L], entry: [0, S], exit: [0, S], pans, bars: bars10(copper), pipes: pipes10(pipes), motors: [{ id: 'm_tunnel', bar: 'b_y6', kind: 'shutter', collider: 'tunnel_shutter' }],
    colliders: [
      ...panParts(pans), ...fill('yard', 'quay', [-X, -35.4, X, 35.4], pans.map((p) => p.box), SHINGLE), ...barParts(copper), ...pipeParts(pipes), ...bulk('wall_rear', X, 35.4, 36, S + 5, [0, S]), ...bulk('wall_front', X, -36, -35.4, S + 6, [0, S], 'gate'), ...palings(X, -21, 35.4),
      // Transformer bays, blast walls, and the gantries over them.
      ...[[-19.4, 28.8], [19.4, 28.8], [-19.4, 18.4], [19.4, 18.4], [-19.4, 7], [19.4, 7]].map(([x, z], i) => on(`transformer_${i + 1}`, 'transformer', x, z, 4.4, 3.6, 3.4, { y0: S, ...STEEL })), blast('blast_1', -24, -15.4, 23.3, 23.9), blast('blast_2', 15.4, 24, 23.3, 23.9), blast('blast_3', -24, -15.4, 12.6, 13.2), blast('blast_4', 15.4, 24, 12.6, 13.2), blast('blast_5', -3, 3, 18.6, 19.2),
      ...[[-12.8, 17.6], [12.8, 17.6], [-12.8, 1.2], [12.8, 1.2]].map(([x, z], i) => lattice(`column_${i + 1}`, x - 0.3, x + 0.3, S, S + 8, z - 0.3, z + 0.3)), lattice('beam_1', -13.1, 13.1, S + 8, S + 8.8, 17.2, 18), lattice('beam_2', -13.1, 13.1, S + 8, S + 8.8, 0.8, 1.6), kerb('kerb_1', 8, 8.3, 4, 12.4), kerb('kerb_2', -21.6, -15.4, -3.9, -3.6), kerb('kerb_3', -8, 5, 3.6, 3.9),
      duck('boards_1', -12, -10.4, -17, -3), duck('boards_2', -0.8, 0.8, -17, -3), duck('boards_3', 10.4, 12, -17, -3), duck('boards_4', -0.8, 0.8, 4, 15),
      // The wall across, and the bus tunnel behind it.
      brickwall('wall_yard_l', -25.4, 11.8, FOOT, S + 6, -21, -20.4), brickwall('wall_yard_r', 16.2, 25.4, FOOT, S + 6, -21, -20.4), brickwall('wall_yard_t', 11.8, 16.2, S + 3.2, S + 6, -21, -20.4), shutter('tunnel_shutter', 11.8, 16.2, -20.9, -20.5), brickwall('house_l', -X, -3.4, S, S + 6, -35.4, -21), brickwall('house_r', 3.4, X, S, S + 6, -35.4, -27.4), brickwall('house_e', 20, X, S, S + 6, -27.4, -21), span('tunnel_top_1', 'roof', -3.4, 20, S + 4.2, S + 6, -27.4, -21, CONCRETE), span('tunnel_top_2', 'roof', -3.4, 3.4, S + 4.2, S + 6, -35.4, -27.4, CONCRETE), rubber('mat_1', 6, 11, -27.2, -25.2),
      chest('box_1', -5, 29.6, S, true), chest('box_2', 5, 29.4, S, true), chest('box_3', 9.6, 20.2, S), chest('box_4', -12.6, 13.6, S, true), chest('box_5', 12.4, 9.6, S, true), chest('box_6', -11.4, 8.4, S), chest('box_7', -18, 0.4, S), chest('box_8', -4.6, 0.8, S), chest('box_9', 5.4, 0.6, S), chest('box_10', 17, 1.2, S), chest('box_11', -17, -18.4, S), chest('box_12', -6.6, -18.4, S), chest('box_13', 5.8, -18.4, S), chest('box_14', 23.6, -10, S, true), chest('box_15', -23.4, -10, S, true), chest('box_16', 2.6, -24.6, S, true), ...pillars10(12),
    ],
    markers: [
      cmk('cp_switchyard', 'checkpoint', 0, S, 31.8), cmk('cp_switchyard_mid', 'checkpoint', 0, S, 21.2), cmk('cp_switchyard_big', 'checkpoint', 0.2, S, 1.8), cmk('cp_bustunnel', 'checkpoint', 13, S, -24.2), cmk('way_tunnel', 'objective', 14, S, -18.8), cmk('gate_switchyard', 'objective', 0, S, -33.8), cmk('dial_charge', 'dial', 8.6, S + 1.8, -27.3, 180), ...barMarks(copper), ...pipeMarks(pipes),
      ...foes('switchyard', s10([[-14.6, 30.4], [14.6, 30.2], [-14, 20.6], [14, 21.8], [6.6, 27], [-3.6, 26.8], [-12.4, 19.4], [8, 17.4], [20.6, 24.9], [-20.8, 24.9]])), ...foes('switchyard_pan', s10([[-4.6, 12], [3.6, 12.4], [5.6, 8], [-3.4, 7], [3, 6.2]])), ...foes('switchyard_far', s10([[-14.6, 9.6], [14.6, 5.6], [-22, 2.8], [22, 3.2], [10.4, 3], [-10.8, 3.2]])),
      ...foes('switchyard_big', s10([[-18.4, -7], [-16.8, -13], [-19.6, -11], [-6.2, -7], [-4.6, -13.4], [-6.6, -11], [6.4, -7], [5, -13], [7.8, -11], [17, -7.4], [16, -12.6], [18, -14.4]])), ...foes('switchyard_end', s10([[-20.6, -18.2], [-11, -19], [2.4, -18.8], [9.4, -18.6], [23.6, -14], [-23.6, -14]])), ...foes('switchyard_tunnel', s10([[6, -23.4], [0, -26], [1.4, -30.6]])), cmk('switchyard_heavy', 'enemy', 1.8, S, 10, 180), cmk('switchyard_heavy_2', 'enemy', -14.4, S, -18.6, 180), cmk('switchyard_heavy_3', 'enemy', 13.6, S, -18.4, 180), cmk('switchyard_heavy_4', 'enemy', 23.4, S, -4.6, 180),
      ...jumps('switchyard', [[-12.2, 28.6, -90], [5.4, 21.6, 90], [-9.6, 1.4], [-23.6, -6, -90], [23.8, -1.6, 90], [-4, -18.6], [9.6, 1.6]]), ...stands('switchyard', [[0, 9.6], [-11.2, -10], [0, -8], [11.2, -10], [0, -14], [8.4, -26.2, SD + 0.02]]), ...amk('switchyard_hatch', 'climb', [[-24.6, S, 26, -90], [24.6, S, 26, 90], [-24.6, S, 10.4, -90], [24.6, S, 10.4, 90], [-24.6, S, -1.6, -90], [24.6, S, -16.4, 90]]), ...amk('switchyard_drop', 'drop', [[-10, S, 31.6], [10.6, S, 31.6], [-15, S, 5.4], [15, S, 9], [-24, S, -18.6], [22.8, S, -18.8]], { from: S + 7 }), ...amk('switchyard_air', 'air', [[-10, S + 6, 12], [10, S + 6, -2], [-14, S + 6, -12]]),
      ...pickups('sy', s10([[24.2, 34], [-24.2, 34], [-24.4, 16], [24.4, 15.2], [-24.4, 3.4], [24.4, 1.0], [-24, -16.6], [18.6, -26]]), s10([[-24.4, 21.4], [24.4, 21.4], [-22, -0.6], [21, -0.8], [-2, -23]])), cmk('barrel_sy1', 'barrel', 12.6, S, 27.6), cmk('barrel_sy2', 'barrel', -14.4, S, 16), cmk('barrel_sy3', 'barrel', 10.6, S, 16.4), cmk('barrel_sy4', 'barrel', -13.2, S, -0.4), cmk('barrel_sy5', 'barrel', 8.6, S, -19.2),
      ...lamps8([[-2.6, S + 3.6, 35.2], [2.6, S + 3.6, 35.2], [-15, S + 3, 23.6], [15, S + 3, 23.6], [-12.4, S + 5, 17.6], [12.4, S + 5, 17.6], [-12.4, S + 5, 1.2], [12.4, S + 5, 1.2], [11.4, S + 3.6, -20.2], [16.6, S + 3.6, -20.2], [14, S + 3.8, -24], [6, S + 3.8, -24], [0, S + 3.8, -24], [0, S + 3.8, -31], [-2.6, S + 3.6, -35.2], [2.6, S + 3.6, -35.2]]), cam8('cam_switchyard', 11, S + 6, 34, [-4, S, 14]), cam8('cam_switchyard_2', -20, S + 7, 5, [4, S, -12]), cam8('cam_bustunnel', 18, S + 2.8, -22, [6, S + 1.4, -27]),
    ],
  };
};

// ───────────────────────────── BEDS: nine pans in a grid of three by three, every second one wet, boards along every joint. Four standpipes for the dry ones, five breakers on the banks; the ring gantry over it all, and on the wall of the battery house the main earthing switch.
const beds10 = () => {
  const L = 80, W = 64, X = 32, S = SD, cols = [-19.6, -6, 7.6], rows = [9.1, -7.5, -24.1], pans = rows.flatMap((z, k) => cols.map((x, i) => pan10(`n${k * 3 + i + 1}`, [x, z, r3(x + 12), r3(z + 15)], (k * 3 + i) % 2 ? 'dry' : 'wet')));
  const copper = [
    { id: 'b_n1', pts: [[-16, 26.4], [-16, 23], [-10.4, 23], [-3, 23], [2.4, 23]], over: [2], pans: ['n1', 'n2'], plates: [[-14.6, 26.4, 'bf']] }, { id: 'b_n3', pts: [[21.9, 20], [18.5, 20], [18.5, 13.4], [18.5, 4], [18.5, -2.4]], over: [2], pans: ['n3', 'n6'], plates: [[21.9, 18.6, 'rl']] },
    { id: 'b_n9', pts: [[16, -26.4], [16, -23], [10.4, -23], [3, -23], [-2.4, -23]], over: [2], pans: ['n9', 'n8'], plates: [[14.6, -26.4, 'fb']] }, { id: 'b_n7', pts: [[-21.9, -20], [-18.5, -20], [-18.5, -13.4], [-18.5, -4], [-18.5, 2.4]], over: [2], pans: ['n7', 'n4'], plates: [[-21.9, -18.6, 'lr']] },
    { id: 'b_n5', pts: [[4.8, -26.4], [4.8, -20], [4.8, -6.3], [0.6, -6.3]], over: [1], pans: ['n8', 'n5'], plates: [[6.2, -26.4, 'fb']] },
  ], pipes = [['w_n2', 'n2', 5.2, 25, 'bf'], ['w_n6', 'n6', 20.5, -5.2, 'rl'], ['w_n8', 'n8', -5.2, -25, 'fb'], ['w_n4', 'n4', -20.5, 5.2, 'lr']];
  const ring = { rx: 13.6, rz: 16.6 }, pts = Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12; return [r3(Math.sin(a) * ring.rx), r3(Math.cos(a) * ring.rz)]; }), RAIL = S + 18, reach = (v, a, b) => r3(b * Math.sqrt(1 - (v / a) ** 2));
  return {
    id: 'beds', name: 'The Beds', size: [W, SD, L], entry: [0, S], exit: null, pans, bars: bars10(copper), pipes: pipes10(pipes), motors: [],
    /** The Charge. home: where it stands down, along x, across n4, n5 and n6; size: along, high, across; ring: the rail it goes round on (closed; markers ring_1..24) and its height; keel: height of its underside over the floor on its round, staggered, and standing. */
    charge: { home: [0, 0], ry: 90, size: [20, 6.5, 4.4], ring: { ...ring, y: r3(RAIL), pts }, keel: { up: 9, low: 4, down: 0.4 } },
    colliders: [
      ...panParts(pans), ...fill('bank', 'bank', [-X, -39.4, X, 39.4], pans.map((p) => p.box), CLAY), ...barParts(copper), ...pipeParts(pipes), ...bulk('wall_rear', X, 39.4, 40, S + 5, [0, S]), ...palings(X, -34.1, 39.4, 30.2),
      span('mound_l', 'wall', -29.6, -5, S, S + 2.6, 34.4, 39.4, CLAY), span('mound_r', 'wall', 5, 29.6, S, S + 2.6, 34.4, 39.4, CLAY), brickwall('battery_house', -22, 22, FOOT, S + 9, -40, -34.1), brickwall('house_wall_l', -X, -22, FOOT, S + 5, -40, -34.1), brickwall('house_wall_r', 22, X, FOOT, S + 5, -40, -34.1), rubber('mat_switch', -2, 2, -34.1, -31.6),
      duck('boards_1', -7.6, -6, -24.1, 24.1), duck('boards_2', 6, 7.6, -24.1, 24.1), ...[[7.5, 9.1], [-9.1, -7.5]].flatMap(([z0, z1], k) => [[-19.6, -7.6], [-6, 6], [7.6, 19.6]].map(([x0, x1], i) => duck(`boards_${3 + k * 3 + i}`, x0, x1, z0, z1))),
      // The ring gantry: eight legs on the banks, an arm from each, and the rail.
      ...[-1, 1].flatMap((s) => [-1, 1].flatMap((t) => { const n = (s + 1) + (t + 1) / 2 + 1, k = s * 24.2, l = t * 12.4, x = s * 10, z = t * 28.4, xr = reach(l, ring.rz, ring.rx), zr = reach(x, ring.rx, ring.rz); return [lattice(`leg_${n}`, k - 0.5, k + 0.5, S, RAIL + 0.8, l - 0.5, l + 0.5), lattice(`leg_${n + 4}`, x - 0.5, x + 0.5, S, RAIL + 0.8, z - 0.5, z + 0.5), lattice(`arm_${n}`, Math.min(k, s * xr), Math.max(k, s * xr), RAIL + 0.8, RAIL + 1.6, l - 0.3, l + 0.3), lattice(`arm_${n + 4}`, x - 0.3, x + 0.3, RAIL + 0.8, RAIL + 1.6, Math.min(z, t * zr), Math.max(z, t * zr))]; })),
      ...pts.map(([x, z], i) => { const [u, w] = pts[(i + 1) % 24], l = Math.hypot(u - x, w - z); return box(`ring_${i + 1}`, 'gantry', (x + u) / 2, RAIL + 0.4, (z + w) / 2, 0.6, 0.8, l, { ...STEEL, ry: r3(Math.atan2(u - x, w - z)) }); }),
      rick('rick_1', -26.6, 30.4), rick('rick_2', 26.6, 30.4), rick('rick_3', -26.6, -30.2), rick('rick_4', 26.6, -30.2), rick('rick_5', -27.6, 1.4, 2.4, 3.4), rick('rick_6', 27.6, -1.4, 2.4, 3.4), chest('box_1', -8, 29, S), chest('box_2', 8.6, 29.4, S), chest('box_3', -18.4, 30.2, S), chest('box_4', 18.4, 29.8, S), chest('box_5', -24.4, 20, S, true), chest('box_6', 25.4, 14.6, S, true), chest('box_7', -25.4, -14.6, S, true), chest('box_8', 24.4, -20, S, true), chest('box_9', -12, -29.6, S), chest('box_10', 12, -30, S), chest('box_11', -19.4, -28.8, S), chest('box_12', 19.6, -28.4, S), chest('box_13', -24.6, 8.4, S, true), chest('box_14', 24.6, -8.4, S, true), ...pillars10(20),
    ],
    markers: [
      cmk('cp_beds', 'checkpoint', 0, S, 36.6), cmk('cp_charge', 'checkpoint', 0, S, 31.6), cmk('cp_charge_2', 'checkpoint', -26.4, S, 14.6, -90), cmk('cp_charge_3', 'checkpoint', 26.4, S, -14.4, 90), cmk('earth_switch', 'objective', 0, S + 0.02, -32.8, 0), cmk('switch_handle', 'switch', 0, S + 1.3, -34, 180), ...barMarks(copper), ...pipeMarks(pipes),
      // The Charge's own places, as it stands down in the middle in the second phase; before that they go round with it. string: a string of insulators at a corner; tier: jars; fuse: the core, behind the switchboard; link: the amber plate of its own earthing link, one on either flank; meter: the face.
      cmk('charge_home', 'rail', 0, S, 0, 90), cmk('charge_in', 'rail', 0, S + 9, -16.6, 90), cmk('charge_eye', 'camera', 0, S + 5.2, 2.2, 180), cmk('meter', 'governor', 0, S + 5, 2.2, 180), cmk('charge_lamp', 'fx', 0, S + 6.2, 2.2, 180), ...[[-8, 1.6], [8, 1.6], [-8, -1.6], [8, -1.6]].map(([x, z], i) => cmk(`string_${i + 1}`, 'governor', x, S + 7.6, z, z > 0 ? 180 : 0, { side: Math.sign(z) })), ...[-8.4, 0, 8.4].map((x, i) => cmk(`tier_${i + 1}`, 'governor', x, S + 3.6, 0, 180, { pan: `n${i + 4}` })), cmk('fuse', 'governor', 0, S + 2.4, 2, 180), cmk('link_1', 'governor', -10.1, S + 1.7, 0, 90), cmk('link_2', 'governor', 10.1, S + 1.7, 0, -90), ...[[-9, 1.8], [9, 1.8], [-9, -1.8], [9, -1.8]].map(([x, z], i) => cmk(`chain_${i + 1}`, 'fx', x, S + 0.4, z, 0)), ...pts.map(([x, z], i) => cmk(`ring_${i + 1}`, 'rail', x, RAIL, z, r3((Math.atan2(x - pts[(i + 1) % 24][0], z - pts[(i + 1) % 24][1]) * 180) / Math.PI))),
      ...foes('beds', s10([[-5, 28.4], [4.4, 29.6], [-13, 31.6], [13.4, 31.8], [-22.6, 15], [23.4, 10], [-23.6, -7.4], [23.4, -11], [-8, -28], [8, -28.2], [-16, -32], [16, -32]])), ...foes('beds_pan', s10([[-13, 17], [-1, 15], [13, 16], [-12.6, -2], [13, 1], [-13, -15], [0, -15.4], [13, -16]])), cmk('beds_heavy', 'enemy', -21, S, 30, 180), cmk('beds_heavy_2', 'enemy', 22.4, S, 26.4, 180), cmk('beds_heavy_3', 'enemy', -22.6, S, -29, 180), cmk('beds_heavy_4', 'enemy', 22.8, S, -30.4, 180),
      ...jumps('beds', [[-22, 23.4, -90], [22.4, 23.2, 90], [-23, -23, -90], [23, -24, 90], [-22.6, -1.4, -90], [22.6, 1.6, 90], [0, 27], [0, -27.6]]), ...stands('beds', [[-6.8, 16], [6.8, 16], [-6.8, 0], [6.8, 0], [-6.8, -16], [6.8, -16], [-13, 8.3], [13, 8.3], [0, 8.3], [-13, -8.3], [13, -8.3], [0, -8.3]]), ...amk('beds_hatch', 'climb', [[-28.6, S, 24, -90], [28.6, S, 24, 90], [-28.6, S, 7.6, -90], [28.6, S, 6.4, 90], [-28.6, S, -7, -90], [28.6, S, -8, 90], [-28.6, S, -24, -90], [28.6, S, -24, 90]]), ...amk('beds_drop', 'drop', [[-25, S, 25.4], [25, S, 20.4], [-24, S, -25.4], [24.6, S, -26]], { from: S + 8 }), ...amk('beds_air', 'air', [[-16, S + 7, 20], [16, S + 7, -20], [0, S + 8, 28]]),
      ...pickups('be', s10([[-28.4, 32.8], [28.4, 32.8], [-28.6, -3], [28.6, 3], [-28.4, -33], [28.4, -33], [-28.6, 17.4], [28.6, -17.4]]), s10([[-23.6, 32.8], [23.6, 32.8], [-28.6, -11], [28.6, 11], [-7.6, -32.6], [7.6, -32.6]])), cmk('barrel_be1', 'barrel', -21.8, S, 26.4), cmk('barrel_be2', 'barrel', 25.4, S, 9), cmk('barrel_be3', 'barrel', -26, S, -9.6), cmk('barrel_be4', 'barrel', 20.8, S, -26),
      ...lamps8([[-2.6, S + 3.6, 39.2], [2.6, S + 3.6, 39.2], [-23.6, S + 6, 12.4], [23.6, S + 6, 12.4], [-23.6, S + 6, -12.4], [23.6, S + 6, -12.4], [-10, S + 6, 27.8], [10, S + 6, 27.8], [-10, S + 6, -27.8], [10, S + 6, -27.8], [-3, S + 4.4, -33.9], [3, S + 4.4, -33.9]]), cam8('cam_beds', 14, S + 6, 32, [-1, S + 6, 0]), cam8('cam_beds_2', -22, S + 3, 28, [0, S + 5, 0]), cam8('cam_charge', 8, S + 2.4, 14, [0, S + 4, 0]), cam8('cam_earth', 7, S + 2.4, -27, [0, S + 1, -34]),
    ],
  };
};

// ═════════════════════════════ PART ELEVEN: THE MINSTER (section 23 of docs/ARCHITECTURE.md, docs/handoff/minster.md)
// Four sections where the electric works stand (the two are never on stage together), all at one level: at[1] is 0, the main floor of every section is KD, the crypt and the drain lie MELT.crypt below it at CR. physics.groundY is MINSTER.ground while train 11 is on stage, just under the crypt.
// `stones`: {id, box: [x0, y0, z0, x1, y1, z1] when whole, kind: 'wall' | 'pier' | 'tomb' | 'slab' | 'corbel' | 'screen', open: rain falls on it, rest?: the stage it starts in (else whole), way?: it shuts the way, hold?: the load on it}; its collider is `stone_<id>` (dynamic; src/core/melt.js moves it, stageBox() says to where).
// `spouts`: {id, at: [x, y, z] where the water leaves, ring: [x, z, r], panels, way?}. `awnings`: {id, box: [x0, z0, x1, z1], y, panels, way?}; collider `awning_<id>`. `loads`: {id, corbel, at: its middle while it hangs, size, ring: [x, z, r], what}; collider `load_<id>`.
// `roofs`: {box: [x0, z0, x1, z1], y: underside, holes: [box, ...]}. `crypt`: {box, y, stairs: [[x, z] at the head of each]} or null. `pits`: boxes in plan where there is no floor but what stones lay over them. `entry`, `exit`: [x, floor] of the doorways.
// White is salt and goes, dark is granite and stays. So nothing solid stands on a slab: it would hang in the air afterwards.
export const KD = 0.6;    // main floor of every section, in its own frame and in the world
/** Where the minster stands: x, y (at[1]) and how much further on than the other trains (z); ground: what physics takes for the ground there, under the crypt, world y. The flats round about are drawn at 0. */
export const MINSTER = { x: STATION.x, y: 0, z: STATION.z, ground: -4.2 };
/**
 * Salt and water, in seconds and metres. warn/warnBy: between a plate and what it does, by the player and by anybody else; run: how long a spout runs, again: until its plate answers again; stream: from whole to gone in a stream, rain: the same in the rain; near: rain only counts for stones this near to the player, so that the far end of a churchyard is still there when they come;
 * awning: how long one stays out, awningAgain: until its plate answers again; shove: m/s at which a stream throws the player out of its ring, dunk: what that costs, once a run; load: what one that lands costs the player, loadRobots: a robot; hang: between the corbel going and the fall, down: how long it lies before it is winched up;
 * crypt: how far down that is; crack: a slab with somebody on it says that it goes so long before; flashAt: a stone blinks out of `thin` over this; fall, fallHeavy: what a robot takes that goes through a floor, daze: how long it lies; drench: what a stream costs a light one; inset: how much of its smaller half width a stone has lost in each stage; deluge: how much faster rain is once the roof is off; pay: from the penny to the last drop.
 */
export const MELT = { warn: 0.4, warnBy: 1.2, run: 4, again: 7, stream: 2.1, rain: 95, near: 26, awning: 22, awningAgain: 6, shove: 6, dunk: 10, load: 35, loadRobots: 400, hang: 0.6, down: 25, crypt: 4.2, crack: 0.6, flashAt: 0.5, fall: 60, fallHeavy: 120, daze: 1.5, drench: 40, inset: { whole: 0, worn: 0.08, thin: 0.25, gone: 0.25 }, deluge: 6, pay: 6 };
const CR = r3(KD - MELT.crypt), LOW = MINSTER.ground, GRAN = { surface: 'granite' }, LEAD = { surface: 'lead' }, PLANK = { surface: 'oak' }, k11 = (list) => at8(KD, list), c11 = (list) => at8(CR, list);
const gran = (name, x0, x1, y0, y1, z0, z1, kind = 'wall') => span(name, kind, x0, x1, y0, y1, z0, z1, GRAN);
const inBox11 = ([x0, z0, x1, z1], x, z) => x > x0 && x < x1 && z > z0 && z < z1;
/** Is this point of a section open to the sky? */ const sky11 = (roofs, x, y, z) => !roofs.some((r) => y < r.y && inBox11(r.box, x, z) && !r.holes.some((h) => inBox11(h, x, z)));
/** Stones: [id, kind, x0, x1, y0, y1, z0, z1, more]. */
const stones11 = (roofs, list) => list.map(([id, kind, x0, x1, y0, y1, z0, z1, o = {}]) => ({ id, box: [x0, y0, z0, x1, y1, z1].map(r3), kind, open: sky11(roofs, (x0 + x1) / 2, y1, (z0 + z1) / 2), ...o }));
const STONEKIND = { wall: 'stone', screen: 'stone', pier: 'pier', tomb: 'tomb', slab: 'slab', corbel: 'corbel' };
const stoneParts = (stones) => stones.map(({ id, box: [x0, y0, z0, x1, y1, z1], kind }) => span(`stone_${id}`, STONEKIND[kind], x0, x1, y0, y1, z0, z1, dyn({ surface: 'saltstone', stone: id })));
/** Things to hide behind that stand in the middle of (x, z) on the floor: a headstone, a table tomb, a monument as tall as a man and a half. */
const head = (id, x, z) => [id, 'tomb', x - 0.7, x + 0.7, KD, KD + 1.3, z - 0.3, z + 0.3], table = (id, x, z, turn = false) => [id, 'tomb', x - (turn ? 0.65 : 1.3), x + (turn ? 0.65 : 1.3), KD, KD + 1.1, z - (turn ? 1.3 : 0.65), z + (turn ? 1.3 : 0.65)], tall = (id, x, z) => [id, 'pier', x - 0.6, x + 0.6, KD, KD + 2.4, z - 0.6, z + 0.6];
/** Plates: [x, y, z, side]; the side it shows itself to, as with breakers. */
const plates11 = (type, key, list) => list.flatMap(({ id, plates }) => plates.map(([x, y, z, s], i) => cmk(`${id}${i ? `_${i + 1}` : ''}`, type, x, y, z, FACE[s], { [key]: id }))), names11 = (id, plates) => plates.map((_, i) => `${id}${i ? `_${i + 1}` : ''}`);
const spouts11 = (list) => list.map(({ id, at, ring, plates, way }) => ({ id, at, ring, panels: names11(id, plates), ...(way ? { way } : {}) })), awnings11 = (list) => list.map(({ id, box, y, plates, way }) => ({ id, box, y, panels: names11(id, plates), ...(way ? { way } : {}) }));
/** The gargoyle over its water, and the cloth of an awning (there while it is out). */
const spoutParts = (list) => list.map(({ id, at: [x, y, z] }) => span(`spout_${id}`, 'spout', x - 0.35, x + 0.35, y + 0.05, y + 0.65, z - 0.35, z + 0.35, LEAD)), awningParts = (list) => list.map(({ id, box: [x0, z0, x1, z1], y }) => span(`awning_${id}`, 'awning', x0, x1, y, y + 0.12, z0, z1, dyn({ ...LEAD, enabled: false, awning: id })));
const loadParts = (list) => list.map(({ id, at: [x, y, z], size: [w, h, d], what }) => box(`load_${id}`, 'load', x, y, z, w, h, d, dyn({ surface: what === 'bell' ? 'metal' : 'granite', load: id })));
/** A granite post with plates on it: the four sides are PST from its middle. */
const PST = 0.3, post11 = (name, x, z, h = 2.1) => span(name, 'post', x - 0.25, x + 0.25, KD, KD + h, z - 0.25, z + 0.25, GRAN), onPost = (x, z, sides, y = KD + 1.7) => [...sides].map((s) => [r3(x + OFF[s][0] * PST), y, r3(z + OFF[s][1] * PST), s]);
/** An iron plate that hangs from the vault, 0.6 m high, with amber on one side or both. */
const hung = (name, x, y, z, along = 'x') => span(name, 'leg', x - (along === 'x' ? 0.4 : 0.06), x + (along === 'x' ? 0.4 : 0.06), y - 0.4, y + 0.4, z - (along === 'x' ? 0.06 : 0.4), z + (along === 'x' ? 0.06 : 0.4), STEEL), onHung = (x, y, z, sides) => [...sides].map((s) => [r3(x + OFF[s][0] * 0.1), y, r3(z + OFF[s][1] * 0.1), s]);
/** Stairs out of the crypt: in a slot 2.4 m wide from x0, whose foot (a landing of 2.4 m, open to the crypt) is at z0 and whose head is at z1. `in`: the side the crypt is on, where a wall keeps people from under the steps. */
const FLIGHT = 7.6, slot = (x0, z0, dir) => [x0, dir > 0 ? z0 : r3(z0 - FLIGHT - 2.4), r3(x0 + 2.4), dir > 0 ? r3(z0 + FLIGHT + 2.4) : z0];
const flight11 = (name, x0, z0, dir, inn) => {
  const a = z0 + dir * 2.4, b = r3(a + dir * FLIGHT), lo = Math.min(a, b), hi = Math.max(a, b), x1 = r3(x0 + 2.4), wx = inn > 0 ? x1 - 0.15 : x0, all = [Math.min(z0, b), Math.max(z0, b)];
  return [slope(name, 'stairs', r3((x0 + x1) / 2 - inn * 0.075), 2.25, a, CR, b, KD, GRAN), span(`${name}_wall`, 'wall', wx, wx + 0.15, CR, KD, lo, hi, GRAN), span(`${name}_rail_l`, 'rail', x0, x0 + 0.1, KD, KD + 1, ...all, STEEL), span(`${name}_rail_r`, 'rail', x1 - 0.1, x1, KD, KD + 1, ...all, STEEL), span(`${name}_rail_e`, 'rail', x0 + 0.1, x1 - 0.1, KD, KD + 1, z0 - 0.05 + dir * 0.05, z0 + 0.05 + dir * 0.05, STEEL)];
};
/** The floor down there: the crypt itself and the landings; under the steps there is nothing. */
const cryptParts = (b, out) => [b, ...out.map(([, x, z, d]) => [x, Math.min(z, z + d * 2.4), x + 2.4, Math.max(z, z + d * 2.4)])].map(([x0, z0, x1, z1], i) => span(`crypt_${i + 1}`, 'crypt', x0, x1, LOW, CR, z0, z1, GRAN));
/** A wall across a section with the doorway in it (4.4 x 3.2 m), as in the Cut, but of granite. */
const bulk11 = (name, X, z0, z1, y1, way, gate = null) => bulk(name, X, z0, z1, y1, way, gate, LOW).map((c) => (c.kind === 'door' ? c : { ...c, surface: 'granite' }));
/** A lead roof in as few pieces as its holes allow. */
const roof11 = (name, { box: b, y, holes }, t = 0.5) => fill(name, 'roof', b, holes, LEAD, r3(y + t), y);
const pew = (name, x, z, w = 3) => on(name, 'pew', x, z, w, 1.05, 0.6, { y0: KD, ...PLANK }), slab11 = (name, x, z, turn = false) => on(name, 'cover', x, z, turn ? 1.1 : 2.4, 1.1, turn ? 2.4 : 1.1, { y0: KD, ...GRAN });
const stand11 = (id, list) => list.map(([x, z, y = KD], i) => cmk(`${id}_stand_${i + 1}`, 'stand', x, y, z, 180));

// ───────────────────────────── CLOSE: the churchyard in the rain. A wall across the path with a spout over it (open); a crew behind a table tomb under another one (bare); a causeway of salt over a deep drain, with an awning (keep). A cloister walk down the left is the dry side.
const close11 = () => {
  const L = 72, W = 48, X = 24, S = KD, H = S + 4, EAVES = r3(S + 3.4);
  const drain = [-23.4, -10, 23.4, -4], roofs = [{ box: [-3, 29.6, 3, 33.4], y: r3(S + 3.2), holes: [] }, { box: [-23.4, -3.4, -17.8, 18], y: EAVES, holes: [] }, { box: [-23.4, -34.4, -17.8, -10.6], y: EAVES, holes: [] }];
  // Steps out of the drain: two on the near side, two on the far one, in slots in the banks.
  const steps = [['steps_1', -11, -4, 1], ['steps_2', 18.6, -4, 1], ['steps_3', -15.4, -10, -1], ['steps_4', 14, -10, -1]], slots = steps.map(([, x, z, dir]) => [x, dir > 0 ? z : r3(z - 7), r3(x + 2.4), dir > 0 ? r3(z + 7) : z]);
  const stones = stones11(roofs, [
    ['c_lych', 'wall', -2, 2, S, S + 3.4, 19.7, 20.3, { way: true, open: false }], head('c_h1', -5.4, 27.4), head('c_h2', 5.6, 26.6), table('c_t1', 11.6, 28.4), head('c_h3', -11.4, 25), tall('c_o1', 14.6, 24.2),
    table('c_t2', 6, 10), head('c_h4', 3.7, 11), head('c_h5', 8.1, 8.6), head('c_h6', -4.6, 13.4), table('c_t3', -10.4, 12.4, true), tall('c_o2', -2.6, 6.2), head('c_h7', 14.6, 14.6), table('c_t4', 15.4, 5, true), head('c_h8', 0.4, 1),
    ['c_way1', 'slab', 3, 7, S - 0.5, S, -7, -4, { rest: 'worn' }], ['c_way2', 'slab', 3, 7, S - 0.5, S, -10, -7, { rest: 'worn' }],
    head('c_h9', 1, -13.6), table('c_t5', 9.6, -14.6), table('c_t6', -6, -23), head('c_h10', -8, -21.4), head('c_h11', -4, -25), tall('c_o3', 3, -21), table('c_t7', 9.4, -25, true), head('c_h12', 12.4, -23.4), head('c_h13', 17.4, -28), tall('c_o4', -12.4, -29.6),
  ]);
  const spouts = [
    { id: 'g_lych', at: [0, S + 4.6, 20.2], ring: [0, 20.2, 2.1], way: true, plates: [[3.6, S + 2, 20.44, 'b'], [-3.6, S + 2, 20.44, 'b']] },
    { id: 'g_tomb', at: [6, S + 6, 9.8], ring: [6, 9.8, 2.8], plates: [[9.7, S + 2, 10.23, 'b'], [9.7, S + 2, 9.37, 'f']] },
    { id: 'g_yew', at: [-6, S + 6, -23], ring: [-6, -23, 2.8], plates: [[-9.7, S + 2, -22.57, 'b'], [-9.7, S + 2, -23.43, 'f']] },
  ], awnings = [{ id: 'a_way', box: [2.4, -10.8, 7.6, -3.2], y: EAVES, plates: [...onPost(8.6, -2.6, 'b'), ...onPost(8.6, -11.4, 'f')] }, { id: 'a_yard', box: [7, -28.4, 13.6, -21.6], y: EAVES, plates: onPost(6, -20.6, 'bf') }];
  const column = (name, x, z, to, y = S + 6.2) => [gran(name, x - 0.4, x + 0.4, S, y + 0.5, z - 0.4, z + 0.4, 'pillar'), gran(`${name}_arm`, Math.min(x, to) + 0.35, Math.max(x, to) - 0.35, y, y + 0.5, z - 0.2, z + 0.2, 'beam')];
  return {
    id: 'close', name: 'The Close', size: [W, KD, L], entry: null, exit: [0, S], crypt: null, drain: { box: drain, y: CR, stairs: steps.map(([, x, z, dir]) => [r3(x + 1.2), r3(z + dir * 7.6)]) }, pits: [drain, ...slots], roofs, stones, spouts: spouts11(spouts), awnings: awnings11(awnings), loads: [],
    colliders: [
      ...fill('yard', 'quay', [-X, -35.4, X, 35.4], [drain, ...slots], GRAN, S, LOW), span('drain', 'drain', -23.4, 23.4, LOW, CR, -10, -4, GRAN), ...stoneParts(stones), ...spoutParts(spouts), ...awningParts(awnings),
      ...steps.flatMap(([n, x, z, dir]) => { const b = z + dir * 7, lo = Math.min(z, b), hi = Math.max(z, b); return [slope(n, 'stairs', r3(x + 1.2), 2.4, z, CR, b, S, GRAN), span(`${n}_rail_l`, 'rail', x - 0.1, x, S, S + 1, lo, hi, STEEL), span(`${n}_rail_r`, 'rail', x + 2.4, x + 2.5, S, S + 1, lo, hi, STEEL)]; }),
      gran('wall_l', -X, -23.4, LOW, H, -35.4, 35.4), gran('wall_r', 23.4, X, LOW, H, -35.4, 35.4), gran('wall_rear', -X, X, LOW, H, 35.4, 36), ...bulk11('west', X, -36, -35.4, S + 8, [0, S], 'gate'),
      // The wall across the path, with a gable over the gap for the gargoyle.
      gran('wall_path_l', -23.4, -2, S, S + 3.8, 19.6, 20.4), gran('wall_path_r', 2, 23.4, S, S + 3.8, 19.6, 20.4), gran('pier_path_l', -2.8, -2, S + 3.8, S + 5.3, 19.6, 20.4), gran('pier_path_r', 2, 2.8, S + 3.8, S + 5.3, 19.6, 20.4), gran('gable', -2.8, 2.8, S + 5.3, S + 6, 19.6, 20.4),
      // The lych gate, and the cloister: lead on granite posts, a plinth between some of them.
      ...[[-2.8, 33.2], [2.8, 33.2], [-2.8, 29.8], [2.8, 29.8]].map(([x, z], i) => span(`lych_${i + 1}`, 'post', x - 0.15, x + 0.15, S, S + 3.2, z - 0.15, z + 0.15, PLANK)), ...roofs.flatMap((r, i) => roof11(['lych_roof', 'walk_roof_a', 'walk_roof_b'][i], r, 0.3)),
      ...[17.6, 13.4, 9, 4.6, 0.4, -3, -11, -15, -19.6, -24.2, -28.8, -33.4].map((z, i) => gran(`walk_${i + 1}`, -18.3, -17.9, S, EAVES, z - 0.2, z + 0.2, 'pillar')), gran('plinth_1', -18.3, -17.9, S, S + 1.05, 9.2, 13.2, 'cover'), gran('plinth_2', -18.3, -17.9, S, S + 1.05, 0.6, 4.4, 'cover'), gran('plinth_3', -18.3, -17.9, S, S + 1.05, -19.4, -15.2, 'cover'), gran('plinth_4', -18.3, -17.9, S, S + 1.05, -28.6, -24.4, 'cover'),
      ...column('column_1', 9.7, 9.8, 6), ...column('column_2', -9.7, -23, -6), post11('post_1', 8.6, -2.6), post11('post_2', 8.6, -11.4), post11('post_3', 6, -20.6), slab11('kerb_1', -7.4, 23.2), slab11('kerb_2', 18.4, 21.8, true), slab11('kerb_3', 12.4, -1.6), slab11('kerb_4', -4.4, -1.4), slab11('kerb_5', -3.4, -13), slab11('kerb_6', 20.6, -21, true), slab11('kerb_7', -7, -31.6), slab11('kerb_8', 7, -31.8),
    ],
    markers: [
      cmk('close_start', 'spawn', 0, S, 34), cmk('cp_close', 'checkpoint', 0, S, 31.4), cmk('cp_close_mid', 'checkpoint', 0, S, 16.8), cmk('way_path', 'objective', 0, S, 21.8), cmk('way_drain', 'objective', 5, S, -2.4), cmk('gate_close', 'objective', 0, S, -33.8), ...plates11('spout', 'spout', spouts), ...plates11('awning', 'awning', awnings),
      ...foes('close', k11([[-8.6, 26.4], [8.8, 26], [-14.6, 27.6], [16.6, 26.6], [4, 23.2], [-4.4, 24]])), ...foes('close_wall', k11([[-6, 11.6], [-13, 9.6], [12.6, 12.6], [-1, 4.4]])), ...foes('close_tomb', k11([[5.2, 8.6], [6.8, 8.6], [4.2, 9.6], [7.6, 11.4]])), ...foes('close_bank', k11([[0.4, -1], [10.6, 1.2], [-6.4, 1.8], [14.8, 1.4]])),
      ...foes('close_far', k11([[-6, -21.4], [-7.2, -24.6], [-4, -21.2], [2.6, -15.4], [9.6, -16.6], [12.4, -18.8], [-10.4, -13.4], [18.8, -14.4]])), ...foes('close_gate', k11([[-3.4, -30], [3.6, -30], [11, -31], [-15.4, -26], [17, -31.6], [14.8, -21.4]])), ...foes('close_walk', k11([[-20.6, 11], [-20.6, 2], [-20.6, -17], [-20.6, -27]])), cmk('close_heavy', 'enemy', 18, S, 9.4, 180), cmk('close_heavy_2', 'enemy', 0.4, S, -26.8, 180), cmk('close_mason', 'enemy', -14.4, S, -21.4, 180),
      ...stand11('close', k11([[-20.4, 11.4], [-20.4, -17.4], [12.4, -0.2], [-4.4, 0], [6, -19.2]])), ...foes('close_drain', c11([[-6, -7], [5, -8.6], [12, -6]])),
      ...amk('close_hatch', 'climb', [[-22.6, S, 24.4, -90], [22.6, S, 24.8, 90], [22.6, S, 11, 90], [-22.6, S, 7, -90], [22.6, S, -17.6, 90], [-22.6, S, -21.4, -90], [22.6, S, -31, 90]]), ...amk('close_drop', 'drop', [[-13.6, S, 16.6], [13.6, S, 17.4], [18.6, S, -18.6], [-11.6, S, -26]], { from: S + 7 }), ...amk('close_air', 'air', [[-10, S + 6, 10], [14, S + 6, -6], [0, S + 7, -28]]),
      ...pickups('cl', k11([[21.6, 33.4], [-21.6, 33.4], [21.8, 17.6], [-22, 16.4], [21.8, -12.4], [-22, -12.6], [21.8, -33.4]]), k11([[-21.6, 29], [21.8, 7.6], [-22, -1.4], [-22, -33], [21.8, -25]])), cmk('barrel_cl1', 'barrel', 9.6, S, 23.6), cmk('barrel_cl2', 'barrel', -14, S, 6.4), cmk('barrel_cl3', 'barrel', 11.8, S, -12.2), cmk('barrel_cl4', 'barrel', -1.6, S, -18.6),
      ...lamps8([[-2.4, S + 2.8, 31.4], [2.4, S + 2.8, 31.4], [-2.6, S + 3.4, 20.7], [2.6, S + 3.4, 20.7], [-20.6, S + 3, 15.4], [-20.6, S + 3, 6.8], [-20.6, S + 3, -1], [-20.6, S + 3, -13], [-20.6, S + 3, -22], [-20.6, S + 3, -31], [9.7, S + 3.4, 10.4], [-9.7, S + 3.4, -22.4], [-2.6, S + 3.6, -35.2], [2.6, S + 3.6, -35.2]]), cam8('cam_close', 13, S + 5, 34, [0, S + 1, 18]), cam8('cam_close_2', -14, S + 6, 5, [5, S, -8]), cam8('cam_path', 5, S + 2.6, 28, [0, S + 2, 20]), cam8('cam_drain', 13, S + 4, 0, [5, S, -7]),
    ],
  };
};

// ───────────────────────────── NAVE: three times six bays of salt slab between granite ribs, over the crypt. A spout over every row but the last and over three bays of the left aisle; the right aisle is granite, and over it runs the gallery. The screen at the far end opens to a spout whose plate one sees from up there only.
const nave11 = () => {
  const L = 76, W = 44, X = 22, S = KD, H = S + 11.4, G = r3(S + 4.2), rows = [20, 12, 4, -4, -12, -20], crypt = [-15.5, -24.7, 8.9, 24.7], roofs = [{ box: [-X, -38, X, 38], y: H, holes: [[-4, 1.6, 4, 6.4], [-14.4, -14.6, -9, -9.4], [3, -22, 9.4, -17.6], [-13, 17.6, -8, 22]] }];
  const out = [['crypt_a', -17.9, 7.6, 1, 1], ['crypt_b', 8.9, -7.6, -1, -1]], slots = out.map(([, x, z, d]) => slot(x, z, d)), pits = [crypt, ...slots], PY = r3(S + 6.6), slab = (id, x0, x1, z) => [id, 'slab', x0, x1, S - 0.5, S, z - 3.3, z + 3.3];
  const stones = stones11(roofs, [
    ...rows.flatMap((z, i) => [slab(`n_a${i + 1}`, -15.5, -8.9, z), slab(`n_b${i + 1}`, -7.1, -0.7, z), slab(`n_c${i + 1}`, 0.7, 7.1, z)]), ...rows.flatMap((z, i) => [-8, 8].map((x, k) => [`n_p${i * 2 + k + 1}`, 'pier', x - 0.65, x + 0.65, S, S + 6, z - 0.65, z + 0.65])),
    table('n_t1', -19.4, 20.4, true), table('n_t2', -19.2, 1.6, true), table('n_t3', -19.2, -8.4, true), head('n_h1', -18.6, -17.4), ['n_screen', 'screen', -2.2, 2.2, S, S + 3.8, -30.5, -29.9, { way: true }], ...[-9, 9].map((x, i) => [`n_k${i + 1}`, 'corbel', x - 0.5, x + 0.5, S + 4, S + 4.6, -29.8, -26.9, { hold: `n_saint_${i + 1}` }]),
  ]);
  const both = (y, z) => [[7.56, y, z, 'l'], [-7.56, y, z, 'r']], spouts = [
    ...rows.slice(0, 5).map((z, i) => ({ id: `g_n${i + 1}`, at: [0, S + 10.4, z], ring: [0, z, 3.4], plates: both(PY, z) })), ...[2, 4, 6].map((n) => ({ id: `g_a${n}`, at: [-12.2, S + 10.4, rows[n - 1]], ring: [-12.2, rows[n - 1], 2.9], plates: [[-8.44, PY, rows[n - 1], 'l'], [-21.36, S + 3.2, rows[n - 1], 'r']] })),
    ...[-9, 9].map((x, i) => ({ id: `g_s${i + 1}`, at: [x, S + 8.8, -28.4], ring: [x, -28.4, 1.6], plates: [[x - 2.6, S + 2.6, -29.76, 'b'], [x + 2.6, S + 2.6, -29.76, 'b']] })), { id: 'g_screen', at: [0, S + 7, -30.2], ring: [0, -30.2, 2.3], way: true, plates: [[21.36, G + 0.9, -12, 'l']] },
  ], awnings = [{ id: 'a_n3', box: [-7.4, 0.2, 7.4, 7.8], y: r3(S + 5.4), plates: both(PY, 7.6) }, { id: 'a_n5', box: [-7.4, -15.8, 7.4, -8.2], y: r3(S + 5.4), plates: both(PY, -8.4) }], loads = [-9, 9].map((x, i) => ({ id: `n_saint_${i + 1}`, what: 'saint', corbel: `n_k${i + 1}`, at: [x, r3(S + 5.8), -27.7], size: [1.5, 2.4, 1.5], ring: [x, -27.7, 2] }));
  return {
    id: 'nave', name: 'The Nave', size: [W, KD, L], entry: [0, S], exit: [0, S], roofed: true, crypt: { box: crypt, y: CR, stairs: [[-16.7, 18.4], [10.1, -18.4]] }, pits, roofs, stones, spouts: spouts11(spouts), awnings: awnings11(awnings), loads,
    colliders: [
      ...fill('floor', 'quay', [-X, -37.4, X, 37.4], pits, GRAN, S, LOW), ...cryptParts(crypt, out), ...out.flatMap((o) => flight11(...o)), ...stoneParts(stones), ...spoutParts(spouts), ...awningParts(awnings), ...loadParts(loads),
      // Ribs: three along, seven across, and granite legs under them.
      ...[[-8.9, -7.1], [-0.7, 0.7], [7.1, 8.9]].map(([a, b], i) => gran(`rib_l${i + 1}`, a, b, S - 0.8, S, -24.7, 24.7, 'rib')), ...[24, 16, 8, 0, -8, -16, -24].flatMap((z, k) => [[-15.5, -8.9], [-7.1, -0.7], [0.7, 7.1]].map(([a, b], i) => gran(`rib_c${k * 3 + i + 1}`, a, b, S - 0.8, S, z - 0.7, z + 0.7, 'rib'))), ...[16, 0, -16].flatMap((z, k) => [-8, 0, 8].map((x, i) => gran(`leg_${k * 3 + i + 1}`, x - 0.5, x + 0.5, CR, S - 0.8, z - 0.5, z + 0.5, 'pillar'))),
      ...bulk11('wall_rear', X, 37.4, 38, H, [0, S]), ...bulk11('wall_front', X, -38, -37.4, H, [0, S], 'gate'), gran('wall_l', -X, -21.4, LOW, H, -37.4, 37.4), gran('wall_r', 21.4, X, LOW, H, -37.4, 37.4), ...roof11('roof', roofs[0]), gran('clere_l', -8.4, -7.6, S + 6, H, -24.7, 24.7), gran('clere_r', 7.6, 8.4, S + 6, H, -24.7, 24.7),
      // The gallery over the right aisle: oak on iron, a parapet one can fire over and that hides from below what hangs on the wall behind it.
      span('gallery', 'gallery', 16, 21.4, G - 0.3, G, -17, 26, PLANK), slope('stairs_1', 'stairs', 18.9, 2.4, 34.8, S, 26, G, PLANK), slope('stairs_2', 'stairs', 18.9, 2.4, -25.8, S, -17, G, PLANK), span('parapet', 'balustrade', 16, 16.15, G, G + 1.05, -17, 26, PLANK), ...[[26, 25.9], [-16.9, -17]].flatMap(([b, a], i) => [span(`parapet_l${i + 1}`, 'balustrade', 16.15, 17.7, G, G + 1.05, a, b, PLANK), span(`parapet_r${i + 1}`, 'balustrade', 20.1, 21.4, G, G + 1.05, a, b, PLANK)]), ...[25.6, 17, 8.4, -0.2, -8.6, -16.6].map((z, i) => span(`prop_${i + 1}`, 'leg', 16.1, 16.4, S, G - 0.3, z - 0.15, z + 0.15, STEEL)),
      gran('screen_l', -21.4, -2.2, S, S + 5.4, -30.6, -29.8), gran('screen_r', 2.2, 21.4, S, S + 5.4, -30.6, -29.8),
      pew('pew_1', -6, 29.6), pew('pew_2', 6, 29.6), pew('pew_3', -10.6, 27), pew('pew_4', 10.6, 27.4), pew('pew_5', 13.6, 14.4, 2.6), pew('pew_6', 13.8, 2, 2.6), pew('pew_7', 14, -20.8, 2.6), pew('pew_8', -13.6, -27, 2.6), pew('pew_9', -4, -26.4, 2.4), pew('pew_10', 4.2, -26.4, 2.4), slab11('cover_1', 13.4, 20.4), slab11('cover_2', 13.8, -3.6, true),
    ],
    markers: [
      cmk('cp_nave', 'checkpoint', 0, S, 34.4), cmk('cp_nave_mid', 'checkpoint', 13, S, 8), cmk('cp_nave_big', 'checkpoint', 18.7, G, -1), cmk('way_gallery', 'objective', 18.9, S, 35.6), cmk('way_screen', 'objective', 0, S, -27.6), cmk('gate_nave', 'objective', 0, S, -35.6), ...plates11('spout', 'spout', spouts), ...plates11('awning', 'awning', awnings), ...loads.map((l) => cmk(l.id, 'load', l.at[0], S, l.at[2], 180, { load: l.id })),
      ...foes('nave', k11([[-3.4, 26.6], [3.4, 26.8], [-13.4, 29.6], [12.4, 24.4], [-19.2, 24.4], [12.2, 17.2], [-20, 9], [12.6, -1], [-20, -4.4], [15, -11]])), ...foes('nave_bay', k11([[-4, 20.6], [3.8, 19], [-3.4, 13], [4.2, 11], [-5, 4.6], [3, 3], [-3, -4.6], [4.6, -3.4], [-4.4, -11], [3.6, -13], [-4, -20], [4, -19]])), ...foes('nave_aisle', k11([[-12.4, 20.4], [-11.6, 11.4], [-12.8, 3.4], [-12, -4.6], [-12.6, -12], [-12, -20.6]])),
      ...foes('nave_gallery', at8(G, [[18.6, 22], [18.4, 12.6], [18.6, 4.6], [18.4, -7], [18.8, -14.4]])), ...foes('nave_big', k11([[-3, -28.6], [3, -28.6], [-13.6, -28.6], [13.4, -26.6], [-19.6, -21.4], [15.4, -17.6], [-19.8, -12.4], [14.6, -7.4], [0, -16], [0, -8]])), ...foes('nave_quire', k11([[-7, -33.6], [7, -33.6], [-13, -34.6], [13.4, -34]])), ...foes('nave_crypt', c11([[-11, 12], [4, -12], [-4, 3]])),
      cmk('nave_heavy', 'enemy', -19, S, 29.4, 180), cmk('nave_heavy_2', 'enemy', 13.4, S, -14.6, 180), cmk('nave_heavy_3', 'enemy', -9, S, -26.8, 180), cmk('nave_heavy_4', 'enemy', 9, S, -26.8, 180), cmk('nave_mason', 'enemy', -19.2, S, -25.4, 180), cmk('nave_mason_2', 'enemy', 14.2, S, 12.2, 180),
      ...stand11('nave', [...k11([[0, 24], [0, 8], [-8, 0], [8, -16], [13.6, -9.4]]), [17, 9, G], [17, -9, G]]), ...amk('nave_hatch', 'climb', [[-20.6, S, 33.6, -90], [-20.6, S, 5.4, -90], [-20.6, S, -15, -90], [20.6, S, -28, 90], [-20.6, S, -28.4, -90], [20.6, S, -34.4, 90]]), ...amk('nave_drop', 'drop', [[-13.4, S, 33.6], [13.4, S, 32], [14.6, S, 5], [-19.4, S, -1.6], [0, S, 16], [0, S, -24]], { from: H - 1 }), ...amk('nave_air', 'air', [[0, S + 5, 22], [0, S + 5, -6], [-12, S + 5, -18]]),
      ...pickups('na', k11([[15, 32.6], [-20.4, 36.4], [15, 24], [-20.6, 16.4], [15.2, 0], [-20.6, -10.8], [14.8, -24.4], [-20.4, -36.4]]), k11([[14, 36.4], [-20.6, 26.8], [15.2, 17], [-20.6, -19.6], [20.4, -36.4]])), ...pickups('ng', at8(G, [[20.8, 24.6]]), at8(G, [[20.8, -15.6]])), ...pickups('nk', c11([[-14.6, -23.6]]), c11([[7.6, 23.6]])), cmk('barrel_na1', 'barrel', -16.6, S, 30.4), cmk('barrel_na2', 'barrel', 14.6, S, 28.6), cmk('barrel_na3', 'barrel', -17, S, -5.6), cmk('barrel_na4', 'barrel', 12.6, S, -23.4),
      ...lamps8([[-2.6, S + 3.6, 37.2], [2.6, S + 3.6, 37.2], ...[24, 8, -8, -24].flatMap((z) => [[-8, S + 5.4, z], [8, S + 5.4, z]]), [18.7, G + 3, 16], [18.7, G + 3, 0], [18.7, G + 3, -12], [-21, S + 3.6, 12], [-21, S + 3.6, -14], [-4, S + 5, -29.6], [4, S + 5, -29.6], [-2.6, S + 3.6, -37.2], [2.6, S + 3.6, -37.2], [-14.8, CR + 2.4, 4], [8, CR + 2.4, -5]]), cam8('cam_nave', 5, S + 5, 35, [-2, S, 10]), cam8('cam_nave_2', 17, G + 2.6, 4, [-3, S, -14]), cam8('cam_screen', 14, G + 2.4, -13, [0, S + 2, -30]), cam8('cam_crypt', -10, CR + 2, 20, [2, CR + 1, -6]),
    ],
  };
};

// ───────────────────────────── CHAPTER: the round room, twelve ribs of salt and a granite bench, three bells in a ring over the floor. Through a wall of salt the ringing chamber with the tenor and a loft; through another one the foot of the tower, with the rain dial. All of it stands on granite: here things come down, nobody goes through.
const chapter11 = () => {
  const L = 64, W = 44, X = 22, S = KD, H = S + 11.4, G = r3(S + 3.6), O = [0, 15.5], roofs = [{ box: [-X, -32, X, 32], y: H, holes: [[-3, 13, 3, 18], [-3.4, -12.6, 1.4, -6.4]] }], round = (r, deg) => [r3(O[0] + r * Math.cos((deg * Math.PI) / 180)), r3(O[1] - r * Math.sin((deg * Math.PI) / 180))];
  const bells = [['h_bell_1', 0, 21.5, 2.2], ['h_bell_2', -5.4, 12.2, 2.2], ['h_bell_3', 5.4, 12.2, 2.2], ['h_tenor', 5, -8.6, 2.6]], K = r3(S + 9);
  const stones = stones11(roofs, [
    ...Array.from({ length: 12 }, (_, i) => { const [x, z] = round(11, 15 + i * 30); return [`h_r${i + 1}`, 'pier', x - 0.55, x + 0.55, S, S + 7, z - 0.55, z + 0.55]; }), ...bells.map(([id, x, z], i) => [`h_k${i + 1}`, 'corbel', x - 0.5, x + 0.5, K, K + 0.7, z - 0.5, z + 0.5, { hold: id }]), table('h_t1', -7.2, 18.6, true), table('h_t2', 7.2, 18.6, true), table('h_t3', 0, 7.4), head('h_h1', -15.6, 6), head('h_h2', 15.6, 6),
    ['h_mid', 'wall', -2.2, 2.2, S, S + 3.6, 1, 1.6, { way: true }], ['h_tower', 'wall', 10, 14.4, S, S + 3.6, -17.2, -16.6, { way: true }], ...[[-8, -4.4], [11.6, -4.4], [-8, -12], [0, -14]].map(([x, z], i) => [`h_p${i + 1}`, 'pier', x - 0.65, x + 0.65, S, S + 6, z - 0.65, z + 0.65]), table('h_t4', 16.6, -9.4, true), table('h_t5', -2.6, -4),
  ]);
  const [rl, rr] = [round(11, 135), round(11, 315)], PY = r3(S + 6.2), spouts = [
    { id: 'g_h1', at: [0, S + 10.6, 21.5], ring: [0, 21.5, 1.9], plates: onHung(0, PY, 27.4, 'bf') }, { id: 'g_h2', at: [-5.4, S + 10.6, 12.2], ring: [-5.4, 12.2, 1.9], plates: onHung(-12, PY, 12.2, 'rl') }, { id: 'g_h3', at: [5.4, S + 10.6, 12.2], ring: [5.4, 12.2, 1.9], plates: onHung(12, PY, 12.2, 'lr') },
    { id: 'g_h4', at: [rl[0], S + 9, rl[1]], ring: [...rl, 2], plates: [[-21.36, S + 3, 23.2, 'r'], ...onHung(-7.8, PY + 1.6, 26.4, 'bf')] }, { id: 'g_h5', at: [rr[0], S + 9, rr[1]], ring: [...rr, 2], plates: [[21.36, S + 3, 7.8, 'l'], ...onHung(7.8, PY + 1.6, 4.6, 'bf')] },
    { id: 'g_mid', at: [0, S + 6.4, 1.6], ring: [0, 1.5, 2.2], way: true, plates: [[3.6, S + 2.2, 1.64, 'b'], [-3.6, S + 2.2, 1.64, 'b']] }, { id: 'g_tenor', at: [5, S + 10.6, -8.6], ring: [5, -8.6, 2], plates: [[5, S + 3, -16.56, 'b'], [5, S + 4.4, 0.96, 'f']] }, { id: 'g_tower', at: [12.2, S + 6.4, -16.6], ring: [12.2, -16.7, 2.2], way: true, plates: [[8.4, S + 2.2, -16.56, 'b'], [16, S + 2.2, -16.56, 'b']] },
  ], awnings = [{ id: 'a_h1', box: [-10, -14.6, 2, -2.8], y: r3(S + 6.6), plates: [[-3.4, S + 2.6, -16.56, 'b'], [-6.4, S + 3.4, 0.96, 'f']] }], loads = bells.map(([id, x, z, w], i) => ({ id, what: 'bell', corbel: `h_k${i + 1}`, at: [x, r3(K - w / 2), z], size: [w, w, w], ring: [x, z, r3(w / 2 + 1)] }));
  return {
    id: 'chapter', name: 'The Chapter House', size: [W, KD, L], entry: [0, S], exit: [0, S], roofed: true, crypt: null, pits: [], roofs, stones, spouts: spouts11(spouts), awnings: awnings11(awnings), loads,
    colliders: [
      ...fill('floor', 'quay', [-X, -31.4, X, 31.4], [], GRAN, S, LOW), ...stoneParts(stones), ...spoutParts(spouts), ...awningParts(awnings), ...loadParts(loads), ...bulk11('wall_rear', X, 31.4, 32, H, [0, S]), ...bulk11('wall_front', X, -32, -31.4, H, [0, S], 'gate'), gran('wall_l', -X, -21.4, LOW, H, -31.4, 31.4), gran('wall_r', 21.4, X, LOW, H, -31.4, 31.4), ...roof11('roof', roofs[0]),
      ...[0, 30, 60, 120, 150, 180, 210, 240, 300, 330].map((a, i) => { const [x, z] = round(13, a); return box(`bench_${i + 1}`, 'bank', x, S + 0.2, z, 4, 0.4, 0.9, { ...GRAN, ry: r3(((90 + a) * Math.PI) / 180) }); }), slab11('coffin', 0, 15.5),
      // What the bells hang from, and the plates in the iron ring over the ribs.
      ...bells.map(([id, x, z]) => span(`frame_${id}`, 'beam', x - 1.8, x + 1.8, K + 0.7, K + 1, z - 0.15, z + 0.15, STEEL)), hung('plate_1', 0, PY, 27.4), hung('plate_2', -12, PY, 12.2, 'z'), hung('plate_3', 12, PY, 12.2, 'z'), hung('plate_4', -7.8, PY + 1.6, 26.4), hung('plate_5', 7.8, PY + 1.6, 4.6),
      gran('wall_mid_l', -21.4, -2.2, S, H, 1, 1.6), gran('wall_mid_r', 2.2, 21.4, S, H, 1, 1.6), gran('wall_mid_t', -2.2, 2.2, S + 7.2, H, 1, 1.6), gran('wall_tower_l', -21.4, 10, S, H, -17.2, -16.6), gran('wall_tower_r', 14.4, 21.4, S, H, -17.2, -16.6), gran('wall_tower_t', 10, 14.4, S + 7.2, H, -17.2, -16.6),
      // The ringers' loft, and the stairs up the tower, which are shut.
      span('gallery', 'gallery', -21.4, -15.6, G - 0.3, G, -16.6, -7.6, PLANK), slope('stairs_1', 'stairs', -19.6, 2.4, 0.4, S, -7.6, G, PLANK), span('parapet_r', 'balustrade', -15.75, -15.6, G, G + 1.05, -16.6, -7.6, PLANK), span('parapet_b', 'balustrade', -18.4, -15.75, G, G + 1.05, -7.7, -7.6, PLANK), ...[-8, -16].map((z, i) => span(`prop_${i + 1}`, 'leg', -16, -15.7, S, G - 0.3, z - 0.15, z + 0.15, STEEL)),
      slope('tower_stairs', 'stairs', -19.4, 4, -19.4, S, -28, S + 5, GRAN), gran('tower_stairs_side', -17.4, -17, S, S + 6, -28.4, -19.4), gran('tower_door', -21.4, -17, S, H, -31.4, -28), gran('tower_bar', -21.4, -17.4, S, S + 3.4, -19.7, -19.4),
      pew('pew_1', -9, 28.6), pew('pew_2', 9, 28.6), pew('pew_3', 17.8, 18), pew('pew_4', -17.8, 18), slab11('cover_1', -4, -10), slab11('cover_2', 9.6, -12.8), slab11('cover_3', 17.4, -3, true), chest('box_1', -12.6, -9.6, S, true), slab11('cover_4', 3, -23.4), slab11('cover_5', -8.6, -25.4), chest('box_2', 16, -27, S),
    ],
    markers: [
      cmk('cp_chapter', 'checkpoint', 0, S, 29.6), cmk('cp_chapter_mid', 'checkpoint', 0, S, 4.4), cmk('cp_chapter_big', 'checkpoint', -13, S, -1.8), cmk('cp_stairfoot', 'checkpoint', 12.2, S, -20.8), cmk('way_mid', 'objective', 0, S, 3), cmk('way_tower', 'objective', 12.2, S, -15), cmk('gate_chapter', 'objective', 0, S, -29.8), cmk('dial_rain', 'dial', 6.4, S + 1.9, -31.3, 180), ...plates11('spout', 'spout', spouts), ...plates11('awning', 'awning', awnings), ...loads.map((l) => cmk(l.id, 'load', l.at[0], S, l.at[2], 180, { load: l.id })),
      ...foes('chapter', k11([[-3.6, 23.6], [3.4, 23.4], [-13.4, 26.4], [13.6, 26.4], [-16.6, 13], [16.6, 13.4], [-14, 3.4], [13.6, 3.4], [-4, 6.4], [4, 6.2]])), ...foes('chapter_ring', k11([[0.4, 20.6], [-0.8, 22.6], [-5, 11.4], [-6.2, 13], [5, 11.4], [6.2, 13]])), ...foes('chapter_rib', k11([[-9.4, 24.8], [-6.4, 25], [9.4, 6.2], [6.4, 6]])),
      ...foes('chapter_big', k11([[-5, -7], [3, -6.6], [6.4, -9.6], [-11.4, -13.4], [2.4, -11.4], [14.4, -7], [19, -13.6], [8.6, -1.6], [-4.6, -13.6], [19.6, -5]])), ...foes('chapter_gallery', at8(G, [[-18.4, -10], [-17.4, -14.4], [-20, -12.6]])), ...foes('chapter_hall', k11([[5, -26], [-3, -27.4], [-11, -22.4], [14, -29.4]])), cmk('chapter_heavy', 'enemy', -2.8, S, 11.2, 180), cmk('chapter_heavy_2', 'enemy', 5, S, -5.6, 180), cmk('chapter_mason', 'enemy', 16.8, S, 22.6, 180), cmk('chapter_mason_2', 'enemy', 12.4, S, -9.4, 180), cmk('chapter_mason_3', 'enemy', -12.6, S, -5.6, 180),
      ...stand11('chapter', [...k11([[0, 17.4], [-16.8, 22], [16.8, 9], [9.6, -14.4], [-4, -8.4]]), [-16.6, -12, G]]), ...amk('chapter_hatch', 'climb', [[-20.6, S, 27.6, -90], [20.6, S, 27.6, 90], [-20.6, S, 9.6, -90], [20.6, S, 5, 90], [20.6, S, -1.2, 90], [20.6, S, -15, 90], [20.6, S, -23, 90]]), ...amk('chapter_drop', 'drop', [[-18, S, 24.6], [18.4, S, 25.4], [-19, S, 4], [18.6, S, 4], [15.4, S, -13.6], [-6, S, -1.4]], { from: H - 1 }), ...amk('chapter_air', 'air', [[-3, S + 5.4, 16], [3, S + 5.4, 9], [8, S + 5, -5]]),
      ...pickups('ch', k11([[20.4, 30.4], [-20.4, 30.4], [-20.4, 14.4], [20.4, 15], [20.4, -9.4], [-13.4, -15.6], [19.6, -30.4]]), k11([[-20.4, 20.6], [20.4, 21], [20.4, 2.8], [6, -0.2], [-10, -15.4], [18, -19]])), cmk('barrel_ch1', 'barrel', 15.4, S, 28.6), cmk('barrel_ch2', 'barrel', -17.6, S, 9), cmk('barrel_ch3', 'barrel', 2.6, S, -15.4), cmk('barrel_ch4', 'barrel', 17.4, S, -15.6),
      ...lamps8([[-2.6, S + 3.6, 31.2], [2.6, S + 3.6, 31.2], ...[45, 135, 225, 315].map((a) => { const [x, z] = round(14.6, a); return [x, S + 4.4, z]; }), [-4, S + 4, 1.8], [4, S + 4, 1.8], [-14, S + 5, -15.8], [-2, S + 5, -16.2], [16.4, S + 4, -16.2], [10, S + 5, 0.6], [12.2, S + 4.4, -18], [6.4, S + 4, -31], [-2.6, S + 3.6, -31.2], [2.6, S + 3.6, -31.2]]), cam8('cam_chapter', 9, S + 5.4, 29.6, [-1, S + 3, 12]), cam8('cam_chapter_2', 17, S + 5, -1, [-2, S + 1, -12]), cam8('cam_bells', -9, S + 1.4, 24, [1, S + 7, 14]), cam8('cam_stairfoot', 14, S + 2.6, -20, [6, S + 1.6, -31]),
    ],
  };
};

// ───────────────────────────── CROSSING: sixteen bays of 9 x 9 m between granite ribs of 2 m, crypt under all of them, four stairs at the corners; eight piers on the outer ribs, eight spouts on the ring gutter of the tower, each over two bays of the edge, four awnings, four evangelists over the inner crossings of the ribs. The high altar at the far end.
const crossing11 = () => {
  const L = 72, W = 56, X = 28, S = KD, H = S + 20, C = [0, 2], P = [-16.5, -5.5, 5.5, 16.5], J = [-22, -11, 0, 11, 22], crypt = [-23, -21, 23, 25], roofs = [{ box: [-X, -36, X, 36], y: H, holes: [[-4.4, -2.4, 4.4, 6.4]] }];
  const out = [['crypt_a', -25.4, 12, 1, 1], ['crypt_b', 23, 12, 1, -1], ['crypt_c', -25.4, -8, -1, 1], ['crypt_d', 23, -8, -1, -1]], slots = out.map(([, x, z, d]) => slot(x, z, d)), pits = [crypt, ...slots], AY = r3(S + 8.4), GUT = r3(S + 18.4);
  const stones = stones11(roofs, [
    ...P.slice().reverse().flatMap((z, k) => P.map((x, i) => [`x_f${k * 4 + i + 1}`, 'slab', x - 4.5, x + 4.5, S - 0.5, S, z + C[1] - 4.5, z + C[1] + 4.5])), ...[[-11, 24], [11, 24], [22, 13], [22, -9], [11, -20], [-11, -20], [-22, -9], [-22, 13]].map(([x, z], i) => [`x_p${i + 1}`, 'pier', x - 0.8, x + 0.8, S, S + 6.4, z - 0.8, z + 0.8]),
    ...[[-11, 13, 1], [11, 13, 1], [-11, -9, -1], [11, -9, -1]].map(([x, z, d], i) => [`x_k${i + 1}`, 'corbel', x - 0.6, x + 0.6, S + 14.6, S + 15.4, Math.min(z - d * 0.9, z + d * 3.6), Math.max(z - d * 0.9, z + d * 3.6), { hold: `x_saint_${i + 1}` }]), table('x_t1', -8, 30.6), table('x_t2', 8, 30.6), head('x_h1', -20.4, 29.4), head('x_h2', 20.4, 29.4),
  ]);
  const sides = [[-11, 18.5, -5.5, 24, 'bf'], [11, 18.5, 5.5, 24, 'bf'], [16.5, 13, 22, 18.5, 'rl'], [16.5, -9, 22, -14.5, 'rl'], [11, -14.5, 5.5, -20, 'fb'], [-11, -14.5, -5.5, -20, 'fb'], [-16.5, -9, -22, -14.5, 'lr'], [-16.5, 13, -22, 18.5, 'lr']], cloths = [[-11, 13, -22, 7.5, 'lr'], [11, 13, 22, 7.5, 'rl'], [-11, -9, -22, -3.5, 'lr'], [11, -9, 22, -3.5, 'rl']];
  const spouts = sides.map(([x, z, u, v, s], i) => ({ id: `g_x${i + 1}`, at: [x, GUT, z], ring: [x, z, 3.2], plates: onPost(u, v, s, r3(S + 1.9)) })), awnings = cloths.map(([x, z, u, v, s], i) => ({ id: `a_x${i + 1}`, box: [x - 6, z - 6, x + 6, z + 6], y: AY, plates: onPost(u, v, s, r3(S + 1.9)) })), loads = [[-11, 13], [11, 13], [-11, -9], [11, -9]].map(([x, z], i) => ({ id: `x_saint_${i + 1}`, what: 'saint', corbel: `x_k${i + 1}`, at: [x, r3(S + 16.7), z], size: [1.6, 2.6, 1.6], ring: [x, z, 2.4] }));
  const ring = (n, r, y, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + (i * 2 * Math.PI) / n; return [r3(C[0] + r * Math.sin(a)), r3(y), r3(C[1] + r * Math.cos(a)), r3((a * 180) / Math.PI + 180)]; }), rail = [13, 2, -9].flatMap((z) => [-11, 0, 11].map((x) => [x, z]));
  return {
    id: 'crossing', name: 'The Crossing', size: [W, KD, L], entry: [0, S], exit: null, roofed: true, crypt: { box: crypt, y: CR, stairs: [[-24.2, 22.8], [24.2, 22.8], [-24.2, -18.8], [24.2, -18.8]] }, pits, roofs, stones, spouts: spouts11(spouts), awnings: awnings11(awnings), loads,
    /** The Crown. home: where its middle stands when it is down; size: across, high, across; keel: height of its feet over the floor as it hangs and as it stands; rail: the places its chains can hang it over (markers rail_1..9), four of them over an evangelist's ring; bays: middles of the sixteen bays [x, z], in the order of the slabs x_f1..16; altar: where it ends. */
    crown: { home: C, ry: 0, size: [12, 7, 12], keel: { up: 7, down: 0 }, rail, bays: P.slice().reverse().flatMap((z) => P.map((x) => [x, z + C[1]])), altar: [0, -31.6] },
    colliders: [
      ...fill('floor', 'quay', [-X, -35.4, X, 35.4], pits, GRAN, S, LOW), ...cryptParts(crypt, out), ...out.flatMap((o) => flight11(...o)), ...stoneParts(stones), ...spoutParts(spouts), ...awningParts(awnings), ...loadParts(loads),
      ...J.map((x, i) => gran(`rib_l${i + 1}`, x - 1, x + 1, S - 0.8, S, -21, 25, 'rib')), ...J.flatMap((z, k) => P.map((x, i) => gran(`rib_c${k * 4 + i + 1}`, x - 4.5, x + 4.5, S - 0.8, S, z + 1, z + 3, 'rib'))), ...[13, 2, -9].flatMap((z, k) => [-11, 0, 11].map((x, i) => gran(`leg_${k * 3 + i + 1}`, x - 0.7, x + 0.7, CR, S - 0.8, z - 0.7, z + 0.7, 'pillar'))),
      ...bulk11('wall_rear', X, 35.4, 36, H, [0, S]), gran('wall_front', -X, X, LOW, H, -36, -35.4), gran('wall_l', -X, -27.4, LOW, H, -35.4, 35.4), gran('wall_r', 27.4, X, LOW, H, -35.4, 35.4), ...roof11('roof', roofs[0]),
      ...sides.map(([, , u, v], i) => post11(`post_${i + 1}`, u, v)), ...cloths.map(([, , u, v], i) => post11(`post_${i + 9}`, u, v)), post11('post_13', -14, -23.6), post11('post_14', 14, -23.6),
      // The altar end: two steps, the altar with the dish, and granite to hide behind once everything white is gone.
      gran('dais_1', -12, 12, S, S + 0.3, -35.4, -25.4, 'dais'), gran('dais_2', -8.6, 8.6, S + 0.3, S + 0.6, -35.4, -28, 'dais'), gran('altar', -2.2, 2.2, S + 0.6, S + 1.7, -32.4, -30.8, 'altar'), gran('reredos', -4, 4, S + 0.6, S + 6, -35.4, -34.6),
      slab11('cover_1', -14, 28.6), slab11('cover_2', 14, 28.6), slab11('cover_3', -18, -24.4), slab11('cover_4', 18, -24.4), slab11('cover_5', -26.3, 2, true), slab11('cover_6', 26.3, 2, true), slab11('cover_7', -20, -31.4, true), slab11('cover_8', 20, -31.4, true), slab11('cover_9', 0, 28),
    ],
    markers: [
      cmk('cp_crossing', 'checkpoint', 0, S, 33.2), cmk('cp_crown', 'checkpoint', 4.4, S, 31.8), cmk('cp_crown_2', 'checkpoint', -25.4, S, 27.4, -45), cmk('cp_crown_3', 'checkpoint', 24.6, S, -26.8, 135), cmk('altar', 'altar', 0, S + 0.6, -29.6, 0), cmk('penny_dish', 'dish', 0, S + 1.75, -31.2, 180), cmk('altar_step', 'objective', 0, S + 0.6, -29, 0), ...plates11('spout', 'spout', spouts), ...plates11('awning', 'awning', awnings), ...loads.map((l) => cmk(l.id, 'load', l.at[0], S, l.at[2], 180, { load: l.id })),
      // The Crown's own places, as it stands down in the middle; before that they go round with it. rib: of the canopy; arch: a plate of gilded salt; vacancy: the empty middle (the core); dais: the amber plates of the last awnings, on their posts, which do not move.
      cmk('crown_home', 'rail', ...[C[0], S, C[1]], 0), cmk('crown_in', 'rail', 0, S + 7, -9, 0), ...rail.map(([x, z], i) => cmk(`rail_${i + 1}`, 'rail', x, S + 7, z, 0)), cmk('crown_eye', 'camera', C[0], S + 4.6, C[1] + 2, 180), cmk('crown_lamp', 'fx', C[0], S + 6.2, C[1]), cmk('crown_ball', 'fx', C[0], S + 7, C[1]), ...ring(4, 3.6, S + 5.6, Math.PI / 4).map(([x, y, z, ry], i) => cmk(`rib_${i + 1}`, 'governor', x, y, z, ry)), ...ring(8, 5.8, S + 2.8, Math.PI / 8).map(([x, y, z, ry], i) => cmk(`arch_${i + 1}`, 'governor', x, y, z, ry)), cmk('vacancy', 'governor', C[0], S + 2.6, C[1], 180), ...ring(4, 4.6, S + 6.4, 0).map(([x, y, z, ry], i) => cmk(`chain_${i + 1}`, 'fx', x, y, z, ry)),
      cmk('dais_1', 'governor', -14, S + 1.7, -23.3, 180), cmk('dais_2', 'governor', 14, S + 1.7, -23.3, 180),
      ...foes('crossing', k11([[-5, 27.4], [5, 27.4], [-18, 27], [18, 27], [-26.4, 9.6], [26.4, 9.6], [-26.4, -6.4], [26.4, -6.4], [-10.6, -23.6], [10.6, -23.6], [-22, 2], [22, 2]])), ...foes('crossing_bay', k11([[-5.5, 18.4], [5.5, 18.4], [-16.5, 7.4], [16.5, 7.4], [-5.5, -3.6], [5.5, -3.6], [-16.5, -14.4], [16.5, -14.4]])), ...foes('crossing_crypt', c11([[-16, 7], [16, 7], [5, -14]])), cmk('crossing_heavy', 'enemy', -24.4, S, 30.6, 180), cmk('crossing_heavy_2', 'enemy', 24.4, S, 30.6, 180), cmk('crossing_mason', 'enemy', -23.4, S, -26.4, 180), cmk('crossing_mason_2', 'enemy', 22.6, S, -22.8, 180), cmk('crossing_mason_3', 'enemy', 0, S, 24, 180),
      ...stand11('crossing', k11([[0, 13], [11, 2], [-11, 2], [0, -9], [-22, -20], [22, -20], [0, -23.4], [0, 26]])), ...amk('crossing_hatch', 'climb', [[-26.6, S, 33.4, -90], [26.6, S, 33.4, 90], [-26.6, S, 5, -90], [26.6, S, 5, 90], [-26.6, S, -22.4, -90], [26.6, S, -22.4, 90], [-26.6, S, -33.4, -90], [26.6, S, -33.4, 90]]), ...amk('crossing_drop', 'drop', [[-22, S, 24.2], [22, S, 24.2], [-11, S, 7], [11, S, -3], [-15, S, -28.4], [15.4, S, -28.4]], { from: S + 9 }), ...amk('crossing_air', 'air', [[-16, S + 6, 20], [16, S + 6, -16], [0, S + 7, 28]]),
      ...pickups('cr', k11([[-12, 34.2], [12, 34.2], [-26.6, 24.6], [26.6, 24.6], [-26.6, -11.6], [26.6, -11.6], [-15.6, -34.2], [15.6, -34.2]]), k11([[-17, 34.2], [17, 34.2], [-26.6, 14.6], [26.6, -2], [-24.6, -34.2], [24.6, -34.2]])), ...pickups('ck', c11([[-21.8, 2], [21.8, 2]]), c11([[0, 23.6], [0, -19.6]])), cmk('barrel_cr1', 'barrel', -16.6, S, 31.4), cmk('barrel_cr2', 'barrel', 16.6, S, 31.4), cmk('barrel_cr3', 'barrel', -14.8, S, -31), cmk('barrel_cr4', 'barrel', 14.8, S, -31),
      ...lamps8([[-2.6, S + 3.6, 35.2], [2.6, S + 3.6, 35.2], ...[[-27, 18], [27, 18], [-27, -2], [27, -2], [-27, -22], [27, -22]].map(([x, z]) => [x, S + 5, z]), [-14, S + 5, 35], [14, S + 5, 35], [-3.6, S + 3, -34.2], [3.6, S + 3, -34.2], [-14, S + 5, -35], [14, S + 5, -35], [-21, CR + 2.4, 13], [21, CR + 2.4, 13], [-21, CR + 2.4, -9], [21, CR + 2.4, -9]]), cam8('cam_crossing', 14, S + 6, 32, [0, S + 6, 0]), cam8('cam_crossing_2', -24, S + 4, 27, [0, S + 5, 2]), cam8('cam_crown', 7, S + 2.4, 17, [0, S + 4, 2]), cam8('cam_altar', 5, S + 2.6, -24, [0, S + 1.6, -31.6]),
    ],
  };
};

// ═════════════════════════════ PART TWELVE: THE LODESTAR (section 24 of docs/ARCHITECTURE.md, docs/handoff/lodestar.md)
// Four sections of a salvage ship, stern first, far out at sea and never on stage with anything else: at[1] is 0, the main deck is LD, the floor of the hold and of the cable tank is HOLD, the gantry deck on top of the tank is GD. The sea is LODESTAR.sea; whoever goes over the side below it is Lark's to fish out (core/overboard.js).
// `coils`: {id, at: the middle of its face, face: [nx, ny, nz] (one axis), reach, panels: round plates, cuts: square ones, foot: where what it drops lies, way?}; collider `coil_<id>` behind the face and `heap_<id>` (dynamic, off) at its foot.
// `plating`: {id, coil, box, normal}: steel that is a floor while its coil is on; collider `plating_<id>`, 6 cm proud of what is behind it (it and the coils are `bare`: whoever draws them is not the section's model, so a bullet asks the box). It is walked on the side the normal points to.
// `scrap`: {id, coil, at: its middle, size, kind}: collider `scrap_<id>` (dynamic) where it lies. `sides`: how far the hull goes to left and right: beyond that and under the deck there is only the sea. `entry`, `exit`: [x, floor] of the doorways.
// Whatever needs a coil has a way without one beside it: rungs, stairs, or round the end. Falls cost nothing here.
export const LD = 0.6;    // main deck of every section, in its own frame and in the world
/** Where the ship lies: x, y (at[1]) and how much further on than the other trains (z); sea: the level of the water, ground: what physics takes for the ground there, both world y. */
export const LODESTAR = { x: 0, y: 0, z: -2400, sea: -3.4, ground: -14 };
/**
 * Magnets, in seconds and metres. warn/warnBy: between a plate and what it does, by the player and by anybody else; on: how long a coil runs, again: until its plate answers again, cut: how long a cut coil stays dead; reach: how far one pulls, eat: so near its face a shot is gone; bend: how fast a shot turns towards it, radians a metre at the face, less further out; segments: pieces a bent path may have, most: radians it may turn in all;
 * pull: what it does to a grenade, m/s² at the face; fly: m/s of loose steel on its way, scrap, scrapRobots: what one costs the player and a robot; heap: how long what it drops lies about; turn: how long the view takes to come round; pin: what everything does to a pinned robot, loose: how long it is dazed when it lets go; blink: how long before it lets go by itself a coil blinks; back: how long the scrap is away before it lies where it lay.
 */
export const MAGNET = { warn: 0.4, warnBy: 1.2, on: 6, again: 5, cut: 8, reach: 18, eat: 1.2, bend: 0.38, segments: 8, most: (120 * Math.PI) / 180, pull: 60, fly: 16, scrap: 35, scrapRobots: 260, heap: 25, turn: 0.25, pin: 2, loose: 1.5, blink: 1.2, back: 4 };
const HOLD = r3(LD - 7), LOW12 = r3(HOLD - 1), GD = r3(HOLD + 22), HULL12 = { surface: 'steel' }, TEAK = { surface: 'teak' }, d12 = (list) => at8(LD, list), h12 = (list) => at8(HOLD, list);
const steel = (name, kind, x0, x1, y0, y1, z0, z1, o = {}) => span(name, kind, x0, x1, y0, y1, z0, z1, { ...HULL12, ...o });
/** A steel wall across the ship with the doorway in it (4.4 x 3.2 m). */ const bulk12 = (name, X, z0, z1, y1, way, gate = null) => bulk(name, X, z0, z1, y1, way, gate, LOW12).map((c) => ({ ...c, surface: 'steel' }));
/** A stanchion with both plates of a coil on some of its sides: the round one at the height of a head, the square one under it. [coil, x, z, sides, floor]. */
const RIM = 0.26, stands12 = (list) => list.map(([coil, x, z, , y], i) => steel(`stanchion_${i + 1}`, 'post', x - 0.2, x + 0.2, y, y + 2.1, z - 0.2, z + 0.2)), amber = (list, coil, h) => list.filter((q) => q[0] === coil).flatMap(([, x, z, sides, y]) => [...sides].map((s) => [r3(x + OFF[s][0] * RIM), r3(y + h), r3(z + OFF[s][1] * RIM), s]));
const names12 = (id, n) => Array.from({ length: n }, (_, i) => `${id}${i ? `_${i + 1}` : ''}`);
/** coils: [id, at, face, foot, way?]. */
const coils12 = (list, posts) => list.map(([id, at, face, foot, way]) => ({ id, at: at.map(r3), face, reach: MAGNET.reach, panels: names12(id, amber(posts, id, 1.75).length), cuts: names12(`${id}_cut`, amber(posts, id, 1.1).length), foot: foot.map(r3), ...(way ? { way: true } : {}) }));
const coilMarks = (list, posts) => list.flatMap(([id]) => [['coil', id, 1.75], ['cut', `${id}_cut`, 1.1]].flatMap(([type, name, h]) => amber(posts, id, h).map(([x, y, z, s], i) => cmk(`${name}${i ? `_${i + 1}` : ''}`, type, x, y, z, FACE[s], { coil: id }))));
/** Its housing: 1.8 m across and 0.8 m deep, or let into the deck; and the heap at its foot. */
const HEAP = [2.6, 1.1, 2], coilParts = (list) => list.flatMap(([id, [x, y, z], [nx, ny, nz], [fx, fy, fz]]) => [ny > 0 ? cyl(`coil_${id}`, 'coil', x, z, 1.9, 0.16, { y0: r3(y - 0.16), ...HULL12, bare: true, coil: id }) : box(`coil_${id}`, 'coil', x - nx * 0.4, y - ny * 0.4, z - nz * 0.4, nx ? 0.8 : 1.8, ny ? 0.8 : 1.8, nz ? 0.8 : 1.8, { ...HULL12, bare: true, coil: id }), box(`heap_${id}`, 'heap', fx, fy + HEAP[1] / 2, fz, ...HEAP, dyn({ surface: 'steel', enabled: false, heap: id }))]);
const platingParts = (list) => list.map(({ id, box: [x0, y0, z0, x1, y1, z1] }) => steel(`plating_${id}`, 'plating', x0, x1, y0, y1, z0, z1, { bare: true, plating: id }));
/** Loose steel: [id, coil, kind, x, z, floor, turn?]. */
const SCRAP = { crate: [1.4, 1.4, 1.4], chain: [1.8, 0.7, 1.2], plate: [2.2, 1.6, 0.35], anchor: [1.8, 1.9, 0.8] };
const scrap12 = (list) => list.map(([id, coil, kind, x, z, y, turn]) => { const [w, h, d] = SCRAP[kind]; return { id, coil, at: [x, r3(y + h / 2), z], size: turn ? [d, h, w] : [w, h, d], kind }; }), scrapParts = (list) => list.map(({ id, at: [x, y, z], size: [w, h, d], kind }) => box(`scrap_${id}`, 'scrap', x, y, z, w, h, d, dyn({ surface: kind === 'chain' ? 'chain' : 'steel', scrap: id })));
/** Rungs up something `[x, z]` that is climbed along `[dx, dz]`: the ladder and its marker, which is where the feet are. */
const ladder12 = (name, [x, z], [dx, dz], y, top) => box(name, 'ladder', x + dx * 0.05, (y + top) / 2, z + dz * 0.05, dx ? 0.1 : 0.8, top - y, dz ? 0.1 : 0.8, STEEL), rung12 = (name, [x, z], [dx, dz], y, top) => cmk(name, 'rung', x - dx * 0.4, y, z - dz * 0.4, (Math.atan2(-dx, -dz) * 180) / Math.PI, { top });
const block12 = (name, x, z, y, w = 2.4, d = 1.1, h = 1.1) => on(name, 'cover', x, z, w, h, d, { y0: y, ...HULL12 }), stand12 = (id, list) => list.map(([x, z, y], i) => cmk(`${id}_stand_${i + 1}`, 'stand', x, y, z, 180));

// ───────────────────────────── AFTERDECK: the stern, teak under the open sky. A crew behind a tall coaming with a coil at the far end of it (bend); a crew between a coil and a crate (fly); a deckhouse across the whole ship whose gate has been locked for sixty years (walk), with rungs up the right of it for whoever will not.
const afterdeck12 = () => {
  const L = 64, W = 36, X = 18, S = LD, R = r3(S + 4.4);
  const posts = [['a_bend', -4, 15.4, 'b', S], ['a_bend', 9.4, 13.4, 'b', S], ['a_fly', 6.4, 0.6, 'b', S], ['a_fly', -10.6, 1.4, 'b', S], ['a_walk', 5.4, -14.6, 'b', S], ['a_walk', -5.4, -14.6, 'b', S]];
  const coils = [['a_bend', [-5.6, S + 1.5, 8.6], [1, 0, 0], [-4, S, 8.6]], ['a_fly', [9.4, S + 1.1, -5], [-1, 0, 0], [7.8, S, -5]], ['a_walk', [6.6, R + 1.7, -18.3], [0, 0, 1], [6.6, S, -16.6], true]];
  // (a_bend has nothing of its own: a crate on it went through the crew behind the coaming before a shot could go round to them.)
  const plating = [{ id: 'a_wall', coil: 'a_walk', box: [-4, r3(S + 0.05), -18, 4, R, -17.94], normal: [0, 0, 1] }], scrap = scrap12([['a_s1', 'a_fly', 'crate', -6.4, -5, S], ['a_s2', 'a_fly', 'chain', -5.4, -7.4, S], ['a_s3', 'a_fly', 'plate', -5.8, -2.8, S, true], ['a_s5', 'a_walk', 'crate', 11.4, -13, S]]);
  return {
    id: 'afterdeck', name: 'The After Deck', size: [W, LD, L], entry: null, exit: [0, S], sides: [-X, X], coils: coils12(coils, posts), plating, scrap,
    colliders: [
      ...fill('deck', 'quay', [-X, -L / 2, X, L / 2], [], TEAK, S, LOW12), ...coilParts(coils), ...platingParts(plating), ...scrapParts(scrap), ...stands12(posts), ...bulk12('brow', X, -32, -31.4, S + 5.2, [0, S], 'gate'),
      steel('bulwark_l', 'bulwark', -17.9, -17.6, S, S + 1.15, -31.4, 31.6), steel('bulwark_r1', 'bulwark', 17.6, 17.9, S, S + 1.15, 22.4, 31.6), steel('bulwark_r2', 'bulwark', 17.6, 17.9, S, S + 1.15, -31.4, 19.2), steel('bulwark_aft', 'bulwark', -17.9, 17.9, S, S + 1.15, 31.6, 31.9),
      // The stern: the buoy that has been recovered, two winches, the bitts she tows by.
      cyl('buoy', 'buoy', -9.6, 24.2, 1.7, 3.6, { y0: S, ...HULL12 }), on('buoy_bed', 'machinery', -9.6, 24.2, 4.2, 0.45, 4.2, { y0: S, ...TEAK }), on('winch_1', 'machinery', 8.6, 25.6, 3, 1.5, 2.2, { y0: S, ...HULL12 }), on('winch_2', 'machinery', 13.4, 16.4, 2.2, 1.5, 3, { y0: S, ...HULL12 }), on('bitts_1', 'machinery', -3.4, 21.4, 1.8, 0.9, 0.7, { y0: S, ...HULL12 }), on('bitts_2', 'machinery', 3.6, 20.2, 1.8, 0.9, 0.7, { y0: S, ...HULL12 }),
      // Bend: the coaming, shut on the left by the chain locker.
      steel('coaming_1', 'coaming', -7, 5.4, S, S + 2.5, 11.8, 12.2), steel('locker', 'container', -17.6, -7, S, S + 2.8, 9.4, 14.2), on('plinth_1', 'machinery', -6, 8.6, 0.9, 0.6, 1.8, { y0: S, ...HULL12 }),
      // Fly: what the coil stands on, and things to stand behind before it runs.
      on('plinth_2', 'machinery', 9.9, -5, 1, 0.2, 1.8, { y0: S, ...HULL12 }), block12('cover_1', 2.4, 3.4, S), block12('cover_2', -7.4, 4.2, S), block12('cover_3', 13.6, 2.6, S), block12('cover_4', -13.6, -4.6, S, 1.1, 2.4), block12('cover_5', 13.8, -8.4, S, 1.1, 2.4), block12('cover_6', -1.6, -11.4, S), block12('cover_7', 9.8, -10.6, S),
      // Walk: the deckhouse, its gate, the rungs; stairs down in front.
      steel('deckhouse', 'quay', -17.6, 17.6, S, R, -24, -18), span('old_gate', 'bars', -12.4, -9.6, S, S + 2.6, -18, -17.9, STEEL), ladder12('ladder_1', [13, -17.9], [0, -1], S, R), slope('stairs_1', 'stairs', -14.4, 2.4, -24, R, -31, S, HULL12), steel('mast_1', 'pillar', 6.3, 6.9, R, R + 0.8, -19.1, -18.5), on('skylight', 'machinery', -3, -21.4, 3, 0.9, 1.6, { y0: R, ...HULL12 }), on('vent_1', 'machinery', 12, -21.8, 1.2, 1.2, 1.2, { y0: R, ...HULL12 }),
      block12('cover_8', -6.4, -28.4, S), block12('cover_9', 6, -28, S), block12('cover_10', 13.4, -27.4, S, 1.1, 2.4),
    ],
    markers: [
      cmk('afterdeck_start', 'spawn', 0, S, 29.6), cmk('cp_afterdeck', 'checkpoint', 0, S, 27.4), cmk('cp_afterdeck_mid', 'checkpoint', 0.4, S, -13.4), cmk('buoy_deck', 'objective', -6.4, S, 25), cmk('way_bend', 'objective', 8.4, S, 11), cmk('way_wall', 'objective', 0, S, -16.4), cmk('way_roof', 'objective', 0.6, R, -20.4), cmk('way_rungs', 'objective', 13, S, -16.4), cmk('gate_afterdeck', 'objective', 0, S, -29.8), rung12('rung_afterdeck_1', [13, -17.9], [0, -1], S, R), ...coilMarks(coils, posts),
      ...foes('afterdeck', d12([[7.6, 9.4], [13.2, 11], [10.8, 4.6], [15.6, 6.4]])), ...foes('afterdeck_bend', d12([[-2.6, 9.4], [-0.4, 9.8], [1.6, 9.2], [3.4, 9.8]])), ...foes('afterdeck_fly', d12([[-3.2, -5.2], [-1, -4.8], [1.6, -5.3], [4, -4.9]])), ...foes('afterdeck_far', d12([[-9.4, -10.4], [15, -11.4], [-14.6, -9.4], [3.4, -9.2], [-15, 2.6], [15.4, -3.4]])), ...foes('afterdeck_roof', at8(R, [[-8, -20.6], [0.4, -22.6], [9.4, -20.8]])), ...foes('afterdeck_gate', d12([[-3.4, -29.4], [3.4, -29.6], [9.6, -29.4], [-9.4, -26.4], [13.6, -30], [2.4, -26]])), cmk('afterdeck_heavy', 'enemy', -13.4, S, -13.4, 180), cmk('afterdeck_keeper', 'enemy', 0, S, -27.4, 180),
      ...stand12('afterdeck', [[14.8, 9, S], [-11, -2.4, S], [15.4, -6, S], [15.4, -20, R], [-9, -22.6, R]]), ...amk('afterdeck_hatch', 'climb', [[16.6, S, 13, 90], [-16.6, S, 6.4, -90], [16.6, S, 0.4, 90], [-16.6, S, -7.6, -90], [16.6, S, -14.4, 90], [-16.6, S, -15.4, -90], [16.6, S, -26, 90]]), ...amk('afterdeck_drop', 'drop', [[12, S, 14.6], [-10.4, S, 6.4], [12.4, S, -7.2], [-7.4, S, -13], [8, S, -26.4]], { from: S + 8 }), ...amk('afterdeck_air', 'air', [[-12, S + 6, 6], [13, S + 6, -8], [0, S + 9, -26]]),
      ...pickups('ad', [...d12([[15.8, 28.4], [-15.8, 28.4], [16, 9.4], [-15.4, 7.6], [15.6, -16.2], [-15.8, -11.4]]), [-14, -20, R], ...d12([[15.8, -24.8]])], d12([[-15.8, 18], [16.2, 3.4], [-15.8, -1], [3.4, -13], [-10.6, -30.4]])), cmk('barrel_ad1', 'barrel', 11.4, S, 21.6), cmk('barrel_ad2', 'barrel', -12.6, S, 0.4), cmk('barrel_ad3', 'barrel', 5.6, S, 6.4), cmk('barrel_ad4', 'barrel', 9.4, S, -14.6),
      ...lamps8([[-7, S + 2.6, 14.5], [5.4, S + 2.9, 12], [9.9, S + 2.4, -5], [-11, S + 3.2, -17.7], [0, S + 4.1, -17.7], [11, S + 3.2, -17.7], [13, R + 0.6, -18.4], [6.6, R + 2.9, -18.6], [-2.6, S + 3.6, -31.2], [2.6, S + 3.6, -31.2]]), cam8('cam_afterdeck', 12, S + 5, 29, [0, S + 1, 10]), cam8('cam_afterdeck_2', -14, S + 6, 6, [2, S, -10]), cam8('cam_buoy', -4, S + 2, 29, [-9.6, S + 2, 24.2]), cam8('cam_wall', 7, S + 3, -8, [0, S + 2.6, -18]),
    ],
  };
};

// ───────────────────────────── WRECKHOLD: number two hold. One comes in on the tween deck, seven metres over its floor; four coils hang from the hatch. The way on is along the plating of the left side, through the gap in the bulkhead, to the forward hold; or up the rungs and over it.
const wreckhold12 = () => {
  const L = 72, W = 40, X = 20, S = LD, H = HOLD, U = r3(S + 4.6), B = r3(S + 3.4), G = r3(H + 3.2);
  const posts = [['w_c1', -11, 8.6, 'bf', H], ['w_c1', -13.7, 21, 'lf', S], ['w_c2', 11.4, 17, 'lf', H], ['w_c2', 13.7, 12, 'rf', S], ['w_c3', -11.4, -3.4, 'br', H], ['w_c3', -14, 4.4, 'bl', S], ['w_c4', 9.4, -5.4, 'bl', H], ['w_c4', 13.7, 5.4, 'rb', S]];
  const coils = [['w_c1', [-13.4, S + 3.7, 17], [1, 0, 0], [-11.8, H, 19.4]], ['w_c2', [13.4, S + 3.7, 17], [-1, 0, 0], [11.8, H, 21]], ['w_c3', [-13.4, S + 3.7, -9], [1, 0, 0], [-11.8, H, -9], true], ['w_c4', [13.4, S + 3.7, -9], [-1, 0, 0], [11.8, H, -9]]];
  const plating = [{ id: 'w_aft', coil: 'w_c1', box: [-4.8, r3(H + 0.05), 27.94, 4.8, S, 28], normal: [0, 0, -1] }, { id: 'w_high', coil: 'w_c2', box: [19.34, r3(S + 0.05), 6, 19.4, r3(U - 0.1), 24], normal: [-1, 0, 0] }, { id: 'w_over', coil: 'w_c2', box: [14.6, r3(U - 0.06), 6, 19.3, U, 23], normal: [0, -1, 0] }, { id: 'w_side', coil: 'w_c3', box: [-19.4, r3(H + 0.05), -22, -19.34, r3(S + 2.6), 5], normal: [1, 0, 0] }, { id: 'w_bulk', coil: 'w_c4', box: [3.4, r3(H + 0.05), -16, 12.6, B, -15.94], normal: [0, 0, 1] }];
  const scrap = scrap12([['w_s1', 'w_c1', 'crate', -3, 16.4, H], ['w_s2', 'w_c1', 'plate', -4.6, 21, H], ['w_s3', 'w_c1', 'crate', -12.8, 31, S], ['w_s4', 'w_c2', 'crate', 3.6, 19.4, H], ['w_s5', 'w_c2', 'chain', 6.6, 13, H], ['w_s6', 'w_c2', 'plate', 2, 11, H, true], ['w_s7', 'w_c3', 'anchor', -5, -8, H], ['w_s8', 'w_c3', 'crate', -3, -2.6, H], ['w_s9', 'w_c3', 'chain', -7.6, 1.6, H], ['w_s10', 'w_c4', 'plate', 6, -2.4, H], ['w_s11', 'w_c4', 'crate', 2.4, -10.4, H], ['w_s12', 'w_c4', 'anchor', 5.6, -11.6, H, true]]);
  return {
    id: 'wreckhold', name: 'The Wreck Hold', size: [W, LD, L], entry: [0, S], exit: [0, H], hold: H, sides: [-X, X], coils: coils12(coils, posts), plating, scrap,
    colliders: [
      steel('floor', 'quay', -X, X, LOW12, H, -L / 2, L / 2), ...coilParts(coils), ...platingParts(plating), ...scrapParts(scrap), ...stands12(posts), ...bulk12('aft', X, 35.4, 36, S + 5.2, [0, S]), ...bulk12('fore', X, -36, -35.4, S + 5.2, [0, H], 'gate'), steel('wall_l', 'wall', -X, -19.4, LOW12, S + 5.2, -35.4, 35.4), steel('wall_r', 'wall', 19.4, X, LOW12, S + 5.2, -35.4, 35.4),
      // The tween deck: a block across the rear, a walk down either side as far as they have been left standing.
      steel('tween_aft', 'quay', -19.4, 19.4, H, S, 28, 35.4), steel('tween_l', 'landing', -19.4, -13, S - 0.5, S, 2, 28), steel('tween_r', 'landing', 13, 19.4, S - 0.5, S, 2, 28), slope('stairs_1', 'stairs', -9, 2.4, 28, S, 15, H, HULL12), slope('stairs_2', 'stairs', 16.2, 2.4, 2, S, -11, H, HULL12),
      ...[[-13, -10.3], [-7.7, -5.2], [5.2, 13]].map(([a, b], i) => steel(`coaming_a${i + 1}`, 'coaming', a, b, S, S + 1.05, 28, 28.15)), steel('coaming_l', 'coaming', -13.15, -13, S, S + 1.05, 2, 28), steel('coaming_r', 'coaming', 13, 13.15, S, S + 1.05, 2, 28), steel('coaming_le', 'coaming', -14.6, -13.15, S, S + 1.05, 2, 2.15), steel('coaming_re', 'coaming', 13.15, 14.9, S, S + 1.05, 2, 2.15), ...[26, 18, 10, 2.8].flatMap((z, i) => [-1, 1].map((k) => steel(`leg_${i * 2 + (k > 0 ? 2 : 1)}`, 'leg', k * 13.5 - 0.2, k * 13.5 + 0.2, H, S - 0.5, z - 0.2, z + 0.2))),
      // The hatch over it, open; and the bulkhead, with a gap high up on the left that only goes with the plating.
      ...fill('hatch', 'hatch', [-19.4, -35.4, 19.4, 35.4], [[-14.2, -31, 14.2, 25]], HULL12, r3(S + 5.2), U), steel('bulkhead', 'wall', -15.6, 19.4, H, B, -16.6, -16), steel('bulkhead_low', 'wall', -19.4, -15.6, H, G, -16.6, -16), steel('bulkhead_top', 'wall', -19.4, -15.6, S, B, -16.6, -16), ladder12('ladder_1', [-4, -15.9], [0, -1], H, B),
      // What has been brought up, stacked.
      on('stack_1', 'container', 0, 22.6, 2.6, 2.6, 4, { y0: H, ...HULL12 }), on('stack_2', 'container', 0, 5, 5, 2.4, 2.6, { y0: H, ...HULL12 }), on('stack_3', 'container', 8.4, 6.6, 2.6, 2.6, 5, { y0: H, ...HULL12 }), on('stack_4', 'container', -12.6, -13.6, 3, 2, 2.6, { y0: H, ...HULL12 }), cyl('boiler_1', 'machinery', -7.4, 7, 1.4, 2.4, { y0: H, ...HULL12 }), cyl('boiler_2', 'machinery', 9.2, -13, 1.3, 2.2, { y0: H, ...HULL12 }), on('hull_piece', 'container', -1, -13.4, 4, 1.9, 1.6, { y0: H, ...HULL12 }),
      block12('cover_1', 4.6, 9, H), block12('cover_2', -4, 11.6, H), block12('cover_3', 0.4, -6.4, H), block12('cover_4', -9.4, -12, H), block12('cover_5', 12, 1.6, H, 1.1, 2.4), block12('cover_6', -16.4, 14.6, S, 2, 0.8), block12('cover_7', 16.6, 15, S, 2, 0.8), block12('cover_8', -5, 31, S), block12('cover_9', 5, 31, S), block12('cover_10', -6, -23.4, H), block12('cover_11', 6, -25, H), block12('cover_12', 12.6, -21, H, 1.1, 2.4), on('stack_5', 'container', 0, -26.6, 4, 2.4, 2.4, { y0: H, ...HULL12 }),
    ],
    markers: [
      cmk('cp_wreckhold', 'checkpoint', 0, S, 32.6), cmk('cp_wreckhold_mid', 'checkpoint', -9, H, 11.4), cmk('cp_wreckhold_big', 'checkpoint', 16, H, 6), cmk('way_hold', 'objective', -9, S, 29.6), cmk('way_side', 'objective', -17.4, S, 4.2), cmk('way_side_low', 'objective', -17.4, H, -7), cmk('way_gap', 'mark', -18.6, r3(G + 1.8), -16.3), cmk('way_rungs', 'objective', -4, H, -14.6), cmk('way_fore', 'objective', -15.6, H, -21), cmk('gate_wreckhold', 'objective', 0, H, -33.6), rung12('rung_wreckhold_1', [-4, -15.9], [0, -1], H, B), ...coilMarks(coils, posts),
      ...foes('wreckhold', [...d12([[-16.4, 22.4], [16.4, 22], [-17.6, 16.8], [17.4, 9.6]]), ...h12([[-3, 14], [4.4, 15.6], [-8, 3.8], [1.4, 8]])]), ...foes('wreckhold_floor', h12([[-6.4, 18.6], [7.4, 19], [2.4, 14.4], [-5, 9], [6.4, 1.4], [-3.6, 0.2], [1.6, -3.4], [8, -9]])), ...foes('wreckhold_big', h12([[-8.4, -6], [-2, -10.4], [4.6, -7.4], [8, -2.4], [-13.6, 1.4], [13.8, -13.4], [3, 2.2], [-12.6, 13], [10.4, 11.6], [-1.4, 18.6]])), ...foes('wreckhold_tween', d12([[-16.4, 25], [-16, 6.4], [16.4, 25], [15.6, 5.4], [17.6, 13]])), ...foes('wreckhold_fore', h12([[-3.6, -30.4], [3.8, -30.6], [-10, -28], [10.4, -29], [-13, -20], [14.4, -26], [2, -20]])),
      cmk('wreckhold_heavy', 'enemy', 0, H, 14, 180), cmk('wreckhold_heavy_2', 'enemy', 5.6, H, -5, 180), cmk('wreckhold_keeper', 'enemy', 0, H, 0.8, 180), cmk('wreckhold_keeper_2', 'enemy', -8, H, -9.4, 180), cmk('wreckhold_keeper_3', 'enemy', 3.4, H, -22.4, 180),
      ...stand12('wreckhold', [[-16.4, 12.4, S], [15.4, 8.4, S], [15.6, 26, S], [17.4, -13.4, H], [-15.6, 24, H], [15.6, 24, H]]), ...amk('wreckhold_hatch', 'climb', [[-18, H, 24, -90], [18, H, 24, 90], [-18, H, 8, -90], [18, H, 9, 90], [18, H, -13.4, 90], [-18, H, -31, -90], [18, H, -31, 90]]), ...amk('wreckhold_drop', 'drop', [[-6, H, 15], [8, H, 22.6], [10.6, H, 1.4], [-9.6, H, -0.4], [1.4, H, -8.6], [-4, H, -19.4], [8, H, -20.4]], { from: S + 4 }), ...amk('wreckhold_air', 'air', [[-6, S + 2, 12], [6, S + 2, -4], [0, S + 1, -24]]),
      ...pickups('wh', [...d12([[-17.8, 33.6], [17.8, 33.6], [-17.8, 26.6]]), ...h12([[-12, 24.4], [17.4, 4], [-17.6, -13.4], [-18.4, -3], [-17.8, -26], [17.8, -22.4]])], [...d12([[11, 33.6], [18, 3.6]]), ...h12([[11.6, 26], [-17.8, 3], [17.8, -15], [-17.8, -33.6]])]), cmk('barrel_wh1', 'barrel', 9.4, H, 24.6), cmk('barrel_wh2', 'barrel', -11.4, H, 4.4), cmk('barrel_wh3', 'barrel', 3.4, H, -13.6), cmk('barrel_wh4', 'barrel', -11.4, H, -23),
      ...lamps8([[-2.6, S + 3.6, 35.2], [2.6, S + 3.6, 35.2], [-19.2, S + 3, 25], [19.2, S + 3, 25.4], [-19.2, H + 4.4, 18], [19.2, H + 4.4, 18], [-19.2, H + 4.4, 9], [19.2, H + 4.4, 6], [-4, B - 0.6, -15.8], [18.6, H + 4.4, -15.8], [-10, H + 4.6, -16.8], [10, H + 4.6, -16.8], [-2.6, H + 3.6, -35.2], [2.6, H + 3.6, -35.2]]), cam8('cam_wreckhold', 9, S + 3, 33, [-2, H, 8]), cam8('cam_wreckhold_2', -11, S + 2, 1, [4, H, -10]), cam8('cam_gap', -9, H + 5, -4, [-18.6, G + 1.8, -16.3]), cam8('cam_fore', 12, H + 4, -18, [0, H + 1, -34]),
    ],
  };
};

// ───────────────────────────── CABLETIER: the cable tank, eight walls round a well 20 m across, 22 m from the coil of cable on its floor to the gantry deck. Three landings, each a quarter turn further round and a storey higher; between two of them a wall of plating and, beside it, rungs. On top the gate and the binnacle.
/** A quarter turn round the middle of the tank, n times: right of the front wall, then behind the right one, and so on. */ const turn12 = (n, x, z) => { for (let i = 0; i < n; i++) [x, z] = [-z, x]; return [r3(x) || 0, r3(z) || 0]; }, rect12 = (n, [x0, z0, x1, z1]) => { const [a, b] = turn12(n, x0, z0), [c, d] = turn12(n, x1, z1); return [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]; }, side12 = (n, s) => { for (let i = 0; i < n; i++) s = { b: 'l', l: 'f', f: 'r', r: 'b' }[s]; return s; };
const cabletier12 = () => {
  const L = 44, W = 36, X = 18, H = HOLD, T = GD, F = [H, r3(H + 5.5), r3(H + 11), r3(H + 16.5), T], N = [0, 1, 2, 3];
  // Everything of one storey, as it lies for the first one (the front wall) and turned n quarters.
  const posts = N.map((n) => [`c_${n + 1}`, ...turn12(n, -4, -5.9), ['l', 'b', 'r'].map((s) => side12(n, s)).join(''), F[n]]);
  const coils = N.map((n) => { const top = n === 3 /* beside the way out, on the deck */, [x, z] = turn12(n, top ? -5.3 : -3, -9.2), [nx, nz] = turn12(n, 0, 1), [fx, fz] = turn12(n, -2.6, -7.9); return [`c_${n + 1}`, [x, top ? T + 1.5 : F[n + 1] + 3.9, z], [nx, 0, nz], [fx, F[n], fz], true]; });
  const plating = N.map((n) => { const [x0, z0, x1, z1] = rect12(n, [-4.1, -10, 4.1, -9.94]), [nx, nz] = turn12(n, 0, 1); return { id: `c_p${n + 1}`, coil: `c_${n + 1}`, box: [x0, r3(F[n] + 0.05), z0, x1, n === 3 ? T : r3(F[n + 1] + 2.8), z1], normal: [nx, 0, nz] }; });
  const at12 = (n, list) => list.map(([x, z]) => [...turn12(n - 1, x, z), F[n]]), /* nothing loose on the landings: what those coils let go of would lie where one steps up to the next wall */ scrap = scrap12([['c_s1', 'c_1', 'crate', -4.4, 0.6, H], ['c_s2', 'c_1', 'plate', -6, 1.6, H, true]]);
  const well = (name, n, [x0, z0, x1, z1], y0, y1) => { const [a, b, c, d] = rect12(n, [x0, z0, x1, z1]); return steel(name, 'well', a, c, y0, y1, b, d); }, slab = (name, n, r, y) => { const [a, b, c, d] = rect12(n, r); return steel(name, 'landing', a, c, y - 0.4, y, b, d); }, dir = (n) => turn12(n, 1, 0), foot = (n) => turn12(n, 0.4, -7.4);
  return {
    id: 'cabletier', name: 'The Cable Tier', size: [W, LD, L], entry: [0, H], exit: [0, T], hold: H, floors: F, sides: [-X, X], coils: coils12(coils, posts), plating, scrap,
    colliders: [
      steel('floor', 'quay', -X, X, LOW12, H, -L / 2, L / 2), ...coilParts(coils), ...platingParts(plating), ...scrapParts(scrap), ...stands12(posts), ...bulk12('aft', X, 21.4, 22, T + 1.1, [0, H]), ...bulk12('fore', X, -22, -21.4, T + 4.6, [0, T], 'gate'), steel('shell_l', 'wall', -X, -17.4, LOW12, T + 1.1, -21.4, 21.4), steel('shell_r', 'wall', 17.4, X, LOW12, T + 1.1, -21.4, 21.4),
      // The lobby behind it, and the eight walls: four square ones and four slabs across the corners.
      steel('lobby_l', 'wall', -6.6, -6, H, H + 4, 10.5, 21.4), steel('lobby_r', 'wall', 6, 6.6, H, H + 4, 10.5, 21.4), steel('lobby_top', 'wall', -6.6, 6.6, H + 4, H + 4.4, 10.5, 21.4), ...[0, 1, 3].map((n) => well(`well_${n + 1}`, n, [-10.5, -10.5, 10.5, -10], H, T)), steel('well_3l', 'well', -10.5, -2.2, H, T, 10, 10.5), steel('well_3r', 'well', 2.2, 10.5, H, T, 10, 10.5), steel('well_3t', 'well', -2.2, 2.2, H + 3.2, T, 10, 10.5),
      ...[[1, -1], [1, 1], [-1, 1], [-1, -1]].map(([a, b], i) => box(`corner_${i + 1}`, 'well', a * 8.556, (H + T) / 2, b * 8.556, 8.3, T - H, 4.2, { ...HULL12, ry: r3(Math.atan2(a, b)) })),
      ...[1, 2, 3, 4].flatMap((n) => [slab(`landing_${n}a`, n - 1, [0.5, -9.9, 9.9, -4.5], F[n]), slab(`landing_${n}b`, n - 1, [5.5, -4.5, 9.9, 0.4], F[n])].slice(0, n === 4 ? 1 : 2)), ...N.map((n) => ladder12(`ladder_${n + 1}`, foot(n), dir(n), F[n], F[n + 1])),
      ...fill('gantry_deck', 'landing', [-17.4, -21.4, 17.4, 21.4], [[-10, -10, 10, 10]], HULL12, T, r3(T - 0.5)), span('rail_r', 'rail', 10.1, 10.2, T, T + 1.05, -10, 10, STEEL), span('rail_b', 'rail', -10, 10, T, T + 1.05, 10.1, 10.2, STEEL), span('rail_f', 'rail', -4.4, 10, T, T + 1.05, -10.2, -10.1, STEEL), span('rail_l', 'rail', -10.2, -10.1, T, T + 1.05, 4.3, 10, STEEL),
      cyl('cable', 'cabledrum', 0, 0, 2.8, 2.2, { y0: H, surface: 'chain' }), block12('cover_1', -4, 17, H), block12('cover_2', 4, 14.6, H), block12('cover_3', 6.2, 5.2, H, 1.1, 2), ...N.slice(1).map((n) => { const [x, z] = turn12(n - 1, 5.6, -4.9), k = (n - 1) % 2; return block12(`cover_${n + 3}`, x, z, F[n], k ? 0.5 : 1.8, k ? 1.8 : 0.5); }),
      cyl('binnacle', 'machinery', 0, -16, 0.45, 1.25, { y0: T, surface: 'brass' }), block12('cover_7', -13.6, -9.4, T, 1.1, 2.4), block12('cover_8', 13.6, -6, T, 1.1, 2.4), block12('cover_9', 13.4, 8, T, 1.1, 2.4), block12('cover_10', -6, -14.6, T), block12('cover_11', 6.6, -13.8, T), on('winch_3', 'machinery', 5, 15.6, 4, 1.8, 3, { y0: T, ...HULL12 }),
    ],
    markers: [
      cmk('cp_cabletier', 'checkpoint', 0, H, 18.6), cmk('cp_cabletier_mid', 'checkpoint', 7.6, F[1], -1, -90), cmk('cp_cabletier_big', 'checkpoint', -7.6, F[3], 1, 90), cmk('cp_gantry', 'checkpoint', -13.8, T, 1.4), ...N.flatMap((n) => { const [x, z] = turn12(n, -1.6, -8.4); return [cmk(`way_wall_${n + 1}`, 'objective', x, F[n], z, 0), rung12(`rung_cabletier_${n + 1}`, foot(n), dir(n), F[n], F[n + 1])]; }), ...[1, 2, 3].map((n) => { const [x, z] = turn12(n - 1, 3.4, -6.4); return cmk(`way_landing_${n}`, 'objective', x, F[n], z); }), cmk('way_top', 'objective', -12.4, T, -2.6), cmk('dial_compass', 'dial', 0, T + 1.3, -15.8, 180), cmk('binnacle_step', 'objective', 0, T, -14.4), cmk('gate_cabletier', 'objective', 0, T, -19.6), ...coilMarks(coils, posts),
      ...foes('cabletier', h12([[-3.6, 5.6], [3.6, 7], [-6.6, -2.6], [2.6, -4.6], [7.6, 0.6], [-7.8, 3.6]])), ...[1, 2, 3].flatMap((n) => foes(`cabletier_l${n}`, at12(n, [[1.6, -8.7], [3.8, -8.8], [8, -5.4]]))), ...foes('cabletier_top', at8(T, [[-12.6, 9], [-13.4, -14], [6.4, -17], [13.4, -11.6], [14.4, 2], [13.6, 14], [0, 13.4], [-4, -18.6]])), cmk('cabletier_keeper', 'enemy', ...((p) => [p[0], F[1], p[1]])(turn12(0, 3, -6.4)), 180), cmk('cabletier_keeper_2', 'enemy', ...((p) => [p[0], F[2], p[1]])(turn12(1, 3, -6.4)), 180), cmk('cabletier_keeper_3', 'enemy', ...((p) => [p[0], F[3], p[1]])(turn12(2, 3, -6.4)), 180), cmk('cabletier_keeper_4', 'enemy', 0, T, -12.4, 180), cmk('cabletier_heavy', 'enemy', -5.4, H, -5.4, 180),
      ...stand12('cabletier', [[-7, 1.4, H], [2.2, -9, F[1]], [9, 2.2, F[2]], [-2.2, 9, F[3]], [-14, 10, T], [14, -9, T]]), ...amk('cabletier_hatch', 'climb', [[-8.8, H, 0.6, -90], [8.8, H, 2.6, 90], [-8.8, H, -2.2, -90], [16.4, T, -16, 90], [-16.4, T, 14, -90], [16.4, T, 17, 90]]), ...amk('cabletier_drop', 'drop', [[-4.4, H, 3.4], [4, H, 4], [0.6, H, -5.4]], { from: H + 9 }), ...amk('cabletier_deck', 'drop', [[-13.6, T, -5], [13.6, T, -2], [2, T, -18.4]], { from: T + 8 }), ...amk('cabletier_air', 'air', [[0, H + 9, 0], [0, H + 15, 0], [-4, T + 5, -14]]),
      ...pickups('ct', [...h12([[-5, 20.4], [5, 12], [-8.6, -4.2]]), [8.9, 0, F[1]], [-0.2, 8.9, F[2]], [-8.9, 0.4, F[3]], ...at8(T, [[-16, 6], [16, -13]])], [...h12([[5, 20.4], [8.6, -2.4]]), ...at8(T, [[16, 11]])]), ...[1, 2, 3].map((n) => { const [x, z] = turn12(n - 1, 2.8, -9.4); return cmk(`health_ct${n + 3}`, 'health', x, F[n], z, [0, -90, 180][n - 1]); }), cmk('barrel_ct1', 'barrel', -4.6, H, 13), cmk('barrel_ct2', 'barrel', -6.6, H, 5.4), cmk('barrel_ct3', 'barrel', -14.6, T, 17), cmk('barrel_ct4', 'barrel', 10.6, T, -17),
      ...lamps8([[-2.6, H + 3.6, 21.2], [2.6, H + 3.6, 21.2], [-5.8, H + 3, 14], [5.8, H + 3, 14], ...N.flatMap((n) => [[4.6, -9.7], [-4.6, -9.7]].map(([x, z], i) => { const [a, b] = turn12(n, x, z); return [a, F[n] + 3 + i, b]; })), [-2.6, T + 3.6, -21.2], [2.6, T + 3.6, -21.2]]), cam8('cam_cabletier', 4, H + 3, 7, [-3, H + 9, -8]), cam8('cam_cabletier_2', -6, F[2] + 2, -5, [6, F[2], 6]), cam8('cam_tank', -5, T + 3, 8, [2, H, -2]), cam8('cam_gantry', -9, T + 3, -9, [0, T + 1, -17]),
    ],
  };
};

// ───────────────────────────── MAGNETHOUSE: the foredeck under the lifting gantry, 48 x 48 m of bare steel with a coil let into each corner. One comes out of the tower high over it, on a stage; stairs down the left side, or a jump. Plating on the bulkheads left and right and under the canopy on the right, a pen of scrap for every coil, the bed of the anchor in front.
const magnethouse12 = () => {
  const L = 68, W = 52, X = 26, S = LD, T = GD, C = [0, 3], Q = [[-14, 19], [14, 19], [-14, -15], [14, -15]], K = r3(S + 5.6);
  const posts = [['m_c1', -19, 23.4, 'rf', S], ['m_c1', -9.4, 25.6, 'fr', S], ['m_c2', 19, 23.4, 'lf', S], ['m_c2', 9.4, 25.6, 'fl', S], ['m_c3', -19, -19.4, 'rb', S], ['m_c3', -9.4, -21.6, 'br', S], ['m_c4', 19, -19.4, 'lb', S], ['m_c4', 9.4, -21.6, 'bl', S]];
  const coils = Q.map(([x, z], i) => [`m_c${i + 1}`, [x, S + 0.16, z], [0, 1, 0], [x + (x < 0 ? 3.8 : -3.8), S, z]]);
  const plating = [{ id: 'm_l1', coil: 'm_c1', box: [-21.6, r3(S + 0.05), 1.2, -21.54, r3(S + 6), 14], normal: [1, 0, 0] }, { id: 'm_l2', coil: 'm_c3', box: [-21.6, r3(S + 0.05), -12, -21.54, r3(S + 6), 0.8], normal: [1, 0, 0] }, { id: 'm_r1', coil: 'm_c2', box: [21.54, r3(S + 0.05), 1.2, 21.6, r3(S + 6), 14], normal: [-1, 0, 0] }, { id: 'm_r2', coil: 'm_c4', box: [21.54, r3(S + 0.05), -12, 21.6, r3(K - 0.06), 0.8], normal: [-1, 0, 0] }, { id: 'm_over', coil: 'm_c4', box: [14, r3(K - 0.06), -12, 21.5, K, 0.8], normal: [0, -1, 0] }];
  const pens = [[-3.4, 25, 1], [3.4, 25, 1], [-3.4, -21, -1], [3.4, -21, -1]], scrap = scrap12(pens.flatMap(([x, z, d], i) => { const k = x < 0 ? -1 : 1, [cx] = Q[i]; return [[`m_s${i * 3 + 1}`, `m_c${i + 1}`, 'crate', x - k * 1.1, z, S], [`m_s${i * 3 + 2}`, `m_c${i + 1}`, i % 2 ? 'chain' : 'anchor', x + k * 1.1, z, S], [`m_s${i * 3 + 3}`, `m_c${i + 1}`, 'plate', cx < 0 ? -18.6 : 18.6, d > 0 ? 9.4 : -4.4, S, true]]; }));
  const ring = (n, r, y, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + (i * 2 * Math.PI) / n; return [r3(C[0] + r * Math.sin(a)), r3(y), r3(C[1] + r * Math.cos(a)), r3((a * 180) / Math.PI + 180)]; });
  return {
    id: 'magnethouse', name: 'The Magnet House', size: [W, LD, L], entry: [0, T], exit: null, sides: [-X, X], coils: coils12(coils, posts), plating, scrap,
    /** The Lift (not `lift`: that means a hoist car to the physics). home: where its middle stands when it is down; size: across, high, across, without its coat; keel: height of its face over the deck as it hangs and as it stands; rail: how far the gantry takes it, x and z; hook: the underside of the gantry; bed: where it ends. */
    mainmagnet: { home: C, ry: 0, size: [5, 6, 5], keel: { up: 6.5, down: 1.4 }, rail: { x: [-15, 15], z: [-16, 21] }, hook: r3(S + 17.4), bed: [0, -27.6] },
    colliders: [
      ...fill('deck', 'quay', [-X, -L / 2, X, L / 2], [], HULL12, S, LOW12), ...coilParts(coils), ...platingParts(plating), ...scrapParts(scrap), ...stands12(posts), ...bulk12('tower', X, 33.4, 34, T + 4.6, [0, T]), steel('bulwark_l', 'bulwark', -25.9, -25.6, S, S + 1.15, -33.6, 33.4), steel('bulwark_r', 'bulwark', 25.6, 25.9, S, S + 1.15, -33.6, 33.4), steel('bulwark_fore', 'bulwark', -25.9, 25.9, S, S + 1.15, -33.9, -33.6),
      // The stage under the door, on legs, and the stairs down.
      steel('stage', 'stage', -25.6, 8, T - 0.4, T, 28, 33.4), slope('gangway', 'stairs', -24.6, 1.8, 28, T, 4, S, HULL12), span('stage_rail_1', 'rail', -23.6, -3.4, T, T + 1.05, 28, 28.1, STEEL), span('stage_rail_2', 'rail', 3.4, 8, T, T + 1.05, 28, 28.1, STEEL), span('stage_rail_3', 'rail', 7.9, 8, T, T + 1.05, 28.1, 33.4, STEEL), ...[-16, -4, 7.4].map((x, i) => steel(`stage_leg_${i + 1}`, 'leg', x - 0.25, x + 0.25, S, T - 0.4, 28.2, 28.7)),
      // The gantry: four legs, two rails.
      ...[[-22.9, -21], [22.9, -21], [-22.9, 26], [22.9, 26]].map(([x, z], i) => steel(`gantry_leg_${i + 1}`, 'leg', x - 0.5, x + 0.5, S, S + 17.4, z - 0.5, z + 0.5)), steel('gantry_rail_l', 'girder', -23.4, -22.4, S + 17.4, S + 18.4, -21.5, 26.5), steel('gantry_rail_r', 'girder', 22.4, 23.4, S + 17.4, S + 18.4, -21.5, 26.5),
      steel('bulkhead_l', 'wall', -22, -21.6, S, S + 6, -12, 14), steel('bulkhead_r', 'wall', 21.6, 22, S, S + 6, -12, 14), steel('canopy', 'roof', 14, 21.6, K, K + 0.4, -12, 0.8), steel('canopy_leg_1', 'leg', 14, 14.3, S, K - 0.06, -12, -11.7), steel('canopy_leg_2', 'leg', 14, 14.3, S, K - 0.06, 0.5, 0.8),
      ...pens.flatMap(([x, z, d], i) => [steel(`pen_${i + 1}a`, 'pen', x - 2.5, x + 2.5, S, S + 0.3, z + d * 1.4 - 0.08, z + d * 1.4 + 0.08), steel(`pen_${i + 1}b`, 'pen', x - 2.5, x - 2.34, S, S + 0.3, z - 1.2, z + 1.3), steel(`pen_${i + 1}c`, 'pen', x + 2.34, x + 2.5, S, S + 0.3, z - 1.2, z + 1.3)]),
      steel('anchor_bed', 'dais', -7, 7, S, S + 0.35, -33, -24.4, TEAK), on('anchor', 'machinery', 0, -32.2, 4, 1.4, 1, { y0: S + 0.35, ...HULL12 }), block12('cover_1', -13, 30.4, S), block12('cover_2', 12, 30.4, S), block12('cover_3', -24, -3, S, 1.1, 2.4), block12('cover_4', 24, 4, S, 1.1, 2.4), block12('cover_5', -14, -26.4, S), block12('cover_6', 14, -26.4, S), block12('cover_7', 0, 30, S), block12('cover_8', 23.6, 18.4, S, 1.1, 2.4), block12('cover_9', -23.4, -16.4, S, 1.1, 2.4),
    ],
    markers: [
      cmk('cp_magnethouse', 'checkpoint', 0, T, 31), cmk('cp_lift', 'checkpoint', 4.4, S, 31.6), cmk('cp_lift_2', 'checkpoint', -20.6, S, 28.6, -45), cmk('cp_lift_3', 'checkpoint', 22.4, S, -27.4, 135), cmk('way_stage', 'objective', 0, T, 29), cmk('way_deck', 'objective', 0, S, 21), cmk('buoy_place', 'objective', -10, S, 30), cmk('bed', 'anchor', 0, S + 0.35, -27.6, 0), ...coilMarks(coils, posts), cmk('leg_1', 'governor', -22.9, S + 1.7, -20.44, 180), cmk('leg_2', 'governor', 22.9, S + 1.7, -20.44, 180),
      // The Lift's own places, as it stands down in the middle; they go round with it. wreck: a plate of its coat; foot: a leg's magnet; core: the pole in the middle of its face; fall: where the gantry holds it.
      cmk('lift_home', 'rail', C[0], S, C[1], 0), cmk('lift_in', 'rail', 0, S + 6.5, -14, 0), cmk('lift_eye', 'camera', C[0], S + 6.4, C[1] + 2, 180), cmk('lift_lamp', 'fx', C[0], S + 7, C[1] + 0.9), cmk('lift_cab', 'fx', C[0], S + 6.2, C[1]), ...ring(6, 3.3, S + 3.6, Math.PI / 6).map(([x, y, z, ry], i) => cmk(`wreck_${i + 1}`, 'governor', x, y, z, ry)), ...ring(4, 3.4, S + 0.6, Math.PI / 4).map(([x, y, z, ry], i) => cmk(`foot_${i + 1}`, 'governor', x, y, z, ry)), cmk('core', 'governor', C[0], S + 2, C[1], 180), ...ring(4, 1.8, S + 7.4, Math.PI / 4).map(([x, y, z, ry], i) => cmk(`fall_${i + 1}`, 'fx', x, y, z, ry)),
      ...foes('magnethouse', d12([[-6, 20], [6, 20], [-17.4, 26], [17.4, 27], [-19.4, 0], [19.4, 4], [-19, -9], [18, -8.4], [-6, -16.4], [6, -16.4], [-23.4, 1.4], [23.8, -7]])), ...[[-17, 21.4], [17, 21.4], [-17, -17.4], [17, -17.4]].map(([x, z], i) => cmk(`magnethouse_keeper${i ? `_${i + 1}` : ''}`, 'enemy', x, S, z, 180)), cmk('magnethouse_heavy', 'enemy', -10, S, -10, 180), cmk('magnethouse_heavy_2', 'enemy', 10, S, 12, 180),
      ...stand12('magnethouse', [[-23.8, -9, S], [24, 9.4, S], [-7, 30, S], [19, -26, S], [-19, -26, S], [-6, 31, T]]), ...amk('magnethouse_hatch', 'climb', [[-24.6, S, 1, -90], [24.6, S, 22, 90], [-24.6, S, -12, -90], [24.6, S, -1.4, 90], [-24.6, S, -29, -90], [24.6, S, -23.4, 90], [24.6, S, 31, 90]]), ...amk('magnethouse_drop', 'drop', [[-8, S, 14], [8, S, 14], [-8, S, -8], [8, S, -8], [0, S, 20], [0, S, -17]], { from: S + 9 }), ...amk('magnethouse_air', 'air', [[-14, S + 7, 14], [14, S + 7, -10], [0, S + 10, 24]]),
      ...pickups('mh', [...d12([[-22, 31.6], [16, 32], [24.4, 14], [-24, -7.6], [24.4, -16], [-23.6, -25.6], [10.4, -30.8]]), [-14, 32, T]], [...d12([[-7, 32], [24.4, 26.4], [24.4, -11.4], [-24, -20.6], [-10.4, -30.8]]), [6, 32, T]]), cmk('barrel_mh1', 'barrel', -16.4, S, 31), cmk('barrel_mh2', 'barrel', 20.4, S, 30), cmk('barrel_mh3', 'barrel', -20, S, -29.4), cmk('barrel_mh4', 'barrel', 17.4, S, -30),
      ...lamps8([[-2.6, T + 3.6, 33.2], [2.6, T + 3.6, 33.2], [-14, S + 5, 33.2], [14, S + 5, 33.2], [-22.2, S + 5, -20.8], [22.2, S + 5, -20.8], [-22.2, S + 5, 25.8], [22.2, S + 5, 25.8], [-21.4, S + 6.4, 8], [21.4, S + 6.4, 8], [17.8, K - 0.2, -5.6], [-6.6, S + 2, -33.4], [6.6, S + 2, -33.4]]), cam8('cam_magnethouse', 6, T + 2.4, 31, [0, S + 6, 0]), cam8('cam_magnethouse_2', -20, S + 4, 22, [0, S + 5, 3]), cam8('cam_lift', 9, S + 2.4, 17, [0, S + 4, 3]), cam8('cam_bed', 7, S + 2.4, -20, [0, S + 2, -28]),
    ],
  };
};

const GAP = 3.5;
/** Line cars up nose to tail from z = 104 forwards. Both trains use the same stretch of the world; only one is on stage at a time (ctx.convoy.setTrain). */
const lineUp = (cars, train, gap = GAP) => { let z = 104; return cars.map((c) => { const L = c.size[2]; const at = z - L / 2; z -= L + gap; return { ...c, train, at: [0, 0, at] }; }); };
export const CARS = lineUp([tail(), refinery(), crane(), gundeck(), engine()], 1);
/** The Vesper (chapter 2). */
export const CARS2 = lineUp([slagcar(), foundry(), casthouse(), vesper()], 2);
/** The Terminus (chapter 3): four sections of yard, end to end. It is handled like a train that stands still. */
export const CARS3 = lineUp([throat(), sorting(), depot(), tower()], 3, 0);
/** Basin Nine (chapter 4): four sections of town, handled like the yard. */
export const CARS4 = lineUp([halt(), rows(), works(), square()], 4, 0);
/** Head Office (chapter 5): four halls, handled like the town, but each stands higher than the last (at[1]). */
export const CARS5 = lineUp([lobby(), records(), counting(), boardroom()], 5, 0).map((c) => ({ ...c, at: [0, RISE[c.id], c.at[2]] }));
/** Number One Pit (chapter 6): four districts, handled like the halls, but each stands lower than the last (at[1]). */
export const CARS6 = lineUp([landing(), beltroad(), rooms(), face()], 6, 0).map((c) => ({ ...c, at: [0, DEPTH[c.id], c.at[2]] }));
/** The Underwriter (chapter 7): four sections of an airship, handled like the halls; at[1] is where each lies in the ship. The first is under the tail, the third on top of the hull, the fourth cut into the top of the bow. */
export const CARS7 = lineUp([stern(), keel(), back(), bow()], 7, 0).map((c) => ({ ...c, at: [0, LOFT[c.id], c.at[2]] }));
/** The Cut (chapter 8): four sections of canal down to the sea, handled like the halls; at[1] is how far each lies below the street. */
export const CARS8 = lineUp([wharf(), flight(), graving(), harbour()], 8, 0).map((c) => ({ ...c, at: [0, CUT.y[c.id], c.at[2]] }));
/** The ice works on the mole (chapter 9): four sections at one level, handled like the Cut. */
export const CARS9 = lineUp([mole(), tankroom(), coldstore(), pond()], 9, 0).map((c) => ({ ...c, at: [0, WORKS.y, c.at[2]] }));
/** The electric works on the pan fields (chapter 10): four sections at the level of the street, handled like the Cut, but STATION.z further on than anything else. */
export const CARS10 = lineUp([panfield(), cellhouse(), switchyard(), beds10()], 10, 0).map((c) => ({ ...c, at: [STATION.x, STATION.y, c.at[2] + STATION.z] }));
/** The minster (chapter 11): four sections at one level, where the works stand; the two are never on stage together. */
export const CARS11 = lineUp([close11(), nave11(), chapter11(), crossing11()], 11, 0).map((c) => ({ ...c, at: [MINSTER.x, MINSTER.y, c.at[2] + MINSTER.z] }));
/** The Lodestar (chapter 12): four sections of a ship at one level, handled like the Cut, but LODESTAR.z further on, far out at sea. */
export const CARS12 = lineUp([afterdeck12(), wreckhold12(), cabletier12(), magnethouse12()], 12, 0).map((c) => ({ ...c, at: [LODESTAR.x, LODESTAR.y, c.at[2] + LODESTAR.z] }));
export const OUTRIDERS = [
  { ...outrider('outrider_a', 'cargo'), at: [60, 0, 60] },
  { ...outrider('outrider_b', 'gunner'), at: [70, 0, 40] },
  { ...outrider('outrider_c', 'harpoon'), at: [-70, 0, -80] },
];
/**
 * The buckets of the ropeway: small vehicles of their own (no cars, not in convoy.vehicles, no navigation grid: `noNav`). Their origin is where the hanger holds the cable;
 * the only collider is the tub with its heaped load, whose top hangs BUCKET.drop below. `plate`: the release plate, just above the head of whoever rides.
 */
export const BUCKETS = Array.from({ length: BUCKET.pool }, (_, i) => ({ id: `bucket_${i + 1}`, name: 'Ropeway bucket', train: 4, bucket: true, noNav: true, size: [BUCKET.w, 0, BUCKET.w], at: [0, 0, 0], colliders: [box('tub', 'bucket', 0, -BUCKET.drop - BUCKET.h / 2, 0, BUCKET.w, BUCKET.h, BUCKET.w)], markers: [mk('plate', 'plate', 0, -0.3, 0)] }));
/**
 * The cars and counterweights of the hoists: small vehicles of their own, like the buckets (`lift`, `noNav`; not in convoy.vehicles). The origin is the middle of the surface one stands on. A paternoster car is
 * smaller: put(id, x, y, z, { w: LIFT.pater }). `plate`: the brake plate, on the safety gear under the floor.
 */
export const LIFTS = [
  ...Array.from({ length: LIFT.cars }, (_, i) => ({ id: `lift_${i + 1}`, name: 'Hoist car', train: 5, lift: 'car', noNav: true, size: [LIFT.car, 0, LIFT.car], at: [0, 0, 0], colliders: [box('floor', 'liftcar', 0, -LIFT.floor / 2, 0, LIFT.car, LIFT.floor, LIFT.car, { surface: 'wood' })], markers: [mk('plate', 'plate', 0, -LIFT.floor - 0.25, 0)] })),
  ...Array.from({ length: LIFT.weights }, (_, i) => ({ id: `weight_${i + 1}`, name: 'Counterweight', train: 5, lift: 'weight', noNav: true, size: [LIFT.weight[0], 0, LIFT.weight[2]], at: [0, 0, 0], colliders: [box('floor', 'liftweight', 0, -LIFT.weight[1] / 2, 0, ...LIFT.weight, { surface: 'metal' })], markers: [] })),
];
/**
 * Lark's skiff (train 7): a platform of its own in convoy.pooled, flown by src/world/skiff.js. The origin is the middle of the deck. It never turns: she keeps her head to the wind (-z), whichever way she flies.
 * w, l: the deck; rail: the plates round it, cover for whoever crouches; gate: half of the opening amidships on both sides (colliders gate_l, gate_r shut it in flight); speed, slow (last metres to a landing), accel: m/s; gap: between the deck and a landing.
 */
export const SKIFF = {
  id: 'skiff', w: 4, l: 7, rail: 0.95, gate: 1.3, speed: 9, slow: 3, accel: 4, gap: 0.2,
  /** Where she puts in: the middle of her deck, in the world; side: which side of the skiff lies at the landing; platform: whose landing it is. */
  stations: [
    { id: 'stage', platform: 'stern', at: [10.2, 400.4, 96], side: 'l' }, { id: 'keel_out', platform: 'keel', at: [21.6, 404.4, -10], side: 'l' }, { id: 'back_in', platform: 'back', at: [15.2, 444.4, -22], side: 'l' }, { id: 'gap_a', platform: 'back', at: [15.2, 444.4, -56], side: 'l' }, { id: 'gap_b', platform: 'back', at: [15.2, 444.4, -80], side: 'l' },
    { id: 'bow_r', platform: 'bow', at: [22.4, 432.4, -117.5], side: 'l' }, { id: 'bow_l', platform: 'bow', at: [-22.4, 432.4, -117.5], side: 'r' },
  ],
  /** From one station to another, and back the same way: pts are the points between them. */
  links: [{ a: 'keel_out', b: 'back_in', pts: [[31, 406, -11], [38, 424, -16], [31, 441, -21]] }, { a: 'gap_a', b: 'gap_b', pts: [[19, 445.2, -62], [19, 445.2, -74]], speed: 5 }],
  /**
   * Ways she flies, in the world. holds: points of the way (index into pts) where she stops until go(); `dock`: the station it ends at; closed: goes round and round.
   * approach: up the right side past two blisters, under the belly where the ballast comes down, up the left side past the third, round the tail to the freight mouth. orbit: round the bow, under it and back, for the second phase.
   */
  routes: [
    { id: 'approach', dock: 'stage', pts: [[47, 384, 206], [45, 402, 150], [42, 416, 100], [40, 424, 55], [39, 426, 28], [39, 425, -8], [39, 425, -40], [33, 402, -64], [15, 386, -72], [0, 383, -62], [0, 383, -50], [0, 383, -30], [-15, 386, -16], [-33, 402, -8], [-39, 426, 8], [-39, 418, 48], [-31, 398, 92], [-14, 387, 116], [10, 387, 124], [28, 394, 112], [27, 400, 99]], holds: [{ id: 'blister_1', at: 4 }, { id: 'blister_2', at: 6 }, { id: 'belly', at: 10 }, { id: 'blister_3', at: 14 }] },
    { id: 'orbit', closed: true, speed: 8, pts: [[36, 424, -112], [37, 421, -138], [28, 400, -146], [0, 383, -142], [-28, 400, -146], [-37, 421, -138], [-36, 424, -112], [-28, 400, -104], [0, 383, -108], [28, 400, -104]], holds: [] },
  ],
};
const [sw, sl] = [SKIFF.w / 2, SKIFF.l / 2], plate7 = (name, kind, x0, x1, z0, z1, o = {}) => span(name, kind, x0, x1, 0, SKIFF.rail, z0, z1, { surface: 'armor', ...o });
export const SKIFF_DEF = {
  id: SKIFF.id, name: 'The Skiff', train: 7, skiff: true, noNav: true, size: [SKIFF.w, 0, SKIFF.l], at: [0, 0, 0],
  colliders: [
    span('deck', 'deck', -sw, sw, -0.3, 0, -sl, sl, STEEL), plate7('rail_lb', 'rail', -sw, -sw + 0.12, SKIFF.gate, sl), plate7('rail_lf', 'rail', -sw, -sw + 0.12, -sl, -SKIFF.gate), plate7('rail_rb', 'rail', sw - 0.12, sw, SKIFF.gate, sl), plate7('rail_rf', 'rail', sw - 0.12, sw, -sl, -SKIFF.gate), plate7('rail_b', 'rail', -sw + 0.12, sw - 0.12, sl - 0.12, sl),
    plate7('gate_l', 'gate', -sw, -sw + 0.12, -SKIFF.gate, SKIFF.gate, dyn()), plate7('gate_r', 'gate', sw - 0.12, sw, -SKIFF.gate, SKIFF.gate, dyn()), span('cabin', 'cabin', -sw + 0.12, sw - 0.12, 0, 1.5, -sl, -sl + 1.3, { surface: 'armor' }),
  ],
  markers: [mk('skiff_start', 'spawn', 0, 0, 1.2), mk('catch', 'fx', 0, 0, 0.9), mk('pilot', 'camera', 0, 1.7, -2.9), mk('skiff_ammo', 'fx', 1.4, 0, 2.7), mk('skiff_health', 'fx', -1.4, 0, 2.7)],
};
/**
 * The barges (train 8): platforms of their own in convoy.pooled, like the buckets, one for every float of the pounds, in that order (`barge_1` ..). The origin is the middle of the deck, which is LOCK.free over the water. Their long side lies along z; put(id, x, y, z, { ry }) turns them.
 * barge: 5 x 18 m, an open hold with salt in it, coamings to hide behind, a walk of 1 m along either side. lighter: 3.4 x 9 m, flat, one crate. pontoon: 3 x 3 m.
 */
const HULL = GATEWAY, BARGE_KINDS = {
  barge: { name: 'Barge', size: [5, 0, 18], colliders: () => [span('hull', 'barge', -2.5, 2.5, -HULL, 0, -9, 9, OAK), span('coaming_l', 'coaming', -1.55, -1.4, 0, 1.1, -6, 4.6, OAK), span('coaming_r', 'coaming', 1.4, 1.55, 0, 1.1, -6, 4.6, OAK), span('coaming_f', 'coaming', -1.4, 1.4, 0, 1.1, -6, -5.85, OAK), span('coaming_b', 'coaming', -1.4, 1.4, 0, 1.1, 4.45, 4.6, OAK), span('hold', 'load', -1.4, 1.4, 0, 0.75, -5.85, 4.45, { surface: 'rocksalt' }), span('cuddy', 'cabin', -1.3, 1.3, 0, 1.3, 5.6, 7.6, OAK)] },
  lighter: { name: 'Lighter', size: [3.4, 0, 9], colliders: () => [span('hull', 'barge', -1.7, 1.7, -HULL, 0, -4.5, 4.5, OAK), on('lot', 'crate', -0.9, -2.6, 1.1, 1.1, 1.1, { y0: 0, surface: 'wood', lot: true })] },
  pontoon: { name: 'Pontoon', size: [3, 0, 3], colliders: () => [span('hull', 'barge', -1.5, 1.5, -HULL, 0, -1.5, 1.5, OAK)] },
};
export const BARGES = CARS8.flatMap((c) => c.pounds.flatMap((p) => p.floats.map((f) => { const K = BARGE_KINDS[f.kind]; return { id: f.id, name: K.name, train: 8, barge: f.kind, noNav: true, home: { platform: c.id, pound: p.id }, size: K.size, at: [0, 0, 0], colliders: K.colliders(), markers: [mk('deck', 'fx', 0, 0, 0), ...(f.kind === 'barge' ? [mk('ammo', 'fx', -2, 0, 8.2), mk('health', 'fx', 2, 0, 8.2)] : [])] }; })));
export const LAYOUT = { deckY: D, outriderDeckY: OD, yardY: YD, trackHalf: TRACK_HALF, townY: TD, bucket: BUCKET, officeY: HD, storey: ST, rise: RISE, lift: LIFT, bay: BAY, pitY: PD, depth: DEPTH, belt: BELT, roof: ROOF, cage: CAGE, gap: GAP, cars: CARS, cars2: CARS2, cars3: CARS3, cars4: CARS4, cars5: CARS5, cars6: CARS6, airY: AD, ship: SHIP, loft: LOFT, gas: GAS, gust: GUST, ballast: BALLAST, over: OVER, cars7: CARS7, cutY: CD, cut: CUT, lock: LOCK, wash: WASH, cars8: CARS8, barges: BARGES, worksY: WD, icework: WORKS, ice: ICE, hopper: HOPPER, cars9: CARS9, stationY: SD, station: STATION, volt: VOLT, cars10: CARS10, minsterY: KD, minster: MINSTER, melt: MELT, cars11: CARS11, lodestarY: LD, lodestar: LODESTAR, magnet: MAGNET, cars12: CARS12, buckets: BUCKETS, lifts: LIFTS, skiff: SKIFF, skiffDef: SKIFF_DEF, outriders: OUTRIDERS };
