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
      ymk('cp_sorting', 'checkpoint', 0, 34), ymk('cp_sorting_mid', 'checkpoint', 3.2, 10.6), ymk('cp_sorting_big', 'checkpoint', -1.2, -22.4), ymk('gate_sorting', 'objective', 0, -34.4),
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

const GAP = 3.5;
/** Line cars up nose to tail from z = 104 forwards. Both trains use the same stretch of the world; only one is on stage at a time (ctx.convoy.setTrain). */
const lineUp = (cars, train, gap = GAP) => { let z = 104; return cars.map((c) => { const L = c.size[2]; const at = z - L / 2; z -= L + gap; return { ...c, train, at: [0, 0, at] }; }); };
export const CARS = lineUp([tail(), refinery(), crane(), gundeck(), engine()], 1);
/** The Vesper (chapter 2). */
export const CARS2 = lineUp([slagcar(), foundry(), casthouse(), vesper()], 2);
/** The Terminus (chapter 3): four sections of yard, end to end. It is handled like a train that stands still. */
export const CARS3 = lineUp([throat(), sorting(), depot(), tower()], 3, 0);
export const OUTRIDERS = [
  { ...outrider('outrider_a', 'cargo'), at: [60, 0, 60] },
  { ...outrider('outrider_b', 'gunner'), at: [70, 0, 40] },
  { ...outrider('outrider_c', 'harpoon'), at: [-70, 0, -80] },
];
export const LAYOUT = { deckY: D, outriderDeckY: OD, yardY: YD, trackHalf: TRACK_HALF, gap: GAP, cars: CARS, cars2: CARS2, cars3: CARS3, outriders: OUTRIDERS };
