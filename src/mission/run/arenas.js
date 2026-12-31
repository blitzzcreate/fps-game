// The twenty-seven places a shift can be: seven cars, two sections of the yard, two of the town, two halls of Head Office, two districts of the pit, two sections of the airship, two of the Cut, two of the ice works, two of the electric works, two of the minster and two of the Lodestar. As arenas for the Night Shift: where the player starts, what the sky does, which hazards run, and who may arrive where.
// Marker names are those of src/world/layout.js. `ground` is for anything on legs, `high` for lancers and mortars, `heavy` has room for a bulwark.
import { AD, D, YD } from '../../world/layout.js';

const names = (prefix, ...list) => list.map((n) => prefix + n);
/** lines: the ropeway of a town section runs, and linemen may come in along these. breach: where a bailiff waits behind a panel. narrow: no way round a shield, so no bulwarks; this comes instead. art: what ctx.convoyArt has to do on this car (see hazards() below). hoists: the hoists of a hall run, and ushers ride these, one a car. hall: closed at the top, but high enough to climb and fly in; only mortars are no use. stacks: the rolling stacks run. roof: nothing can be lobbed or climb in; what would, drops from the beams.
 * pit: the lamp is on the player's head, nothing can be lobbed, and shotfirers and hewers come. main: is the lighting main on? belts: which run, and into which chamber each brings robots. chambers: local z of the walls that nobody passes on foot, from the back to the front; whoever is left behind one comes round (index.js). drop: holes in the roof. ship: riggers and adjusters come, and whoever falls is brought back by Lark. closed: nothing can be lobbed. gusts: the wind blows. yaw: where the player looks at first, degrees.
 * cut: leggers and divers come, and Lark has the boathook. surface: where leggers come in over a pound that is full; dive: where divers come up. flood: by chamber, the gate that lets the water in for the leggers where no pound is full by itself.
 * ice: packers and sealers come, sheets and hoppers are at rest and full, and the doors are shut. No menders: nothing violet but the Trustee in the works. skate: where packers come in, always on ice. cold: how far the dial stands. indoors: the light of the cold store.
 * volt: jumpers and condensers come, every pan is at its rest, no bar is live, the shutters are down and the gates shut. No menders here either. spark: where jumpers come in. stored: how far the charge dial stands.
 * minster: vergers and masons come, every stone is laid, every spout shut and every awning in, and the gates are shut. Nobody is sent on to a slab that has gone.
 * magnet: brass hands and keepers come, every coil is off, everything loose lies where it lay and the gates are shut. grade: the light, where the weather does not know that there is a roof. decks: like chambers, but one over the other: local heights between them. */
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
  rows: { // nobody comes over rows_wall_3: it leads to a roof without a way down
    name: 'rows', train: 4, start: 'cp_rows', weather: ['noon'], lines: ['b', 'c'], breach: names('breach_', 'a1', 'a2', 'l1', 'c1', 'c2', 'r2'),
    ground: names('rows_', 1, 2, 3, 4, 5, 10, 11, 12, 13, 17, 18), high: ['rows_7', 'rows_8', 'rows_16', 'rows_sniper', 'rows_sniper_2'], heavy: ['rows_2', 'rows_4', 'rows_10', 'rows_heavy', 'rows_heavy_2'], climb: names('rows_wall_', 1, 2, 4, 5, 6), air: names('rows_air_', 1, 2, 3),
  },
  works: { // half of it is roofed: mortars and flyers stay outside, over the pans
    name: 'brine works', train: 4, start: 'cp_works', weather: ['noon'], lines: ['d'], steam: true, narrow: 'bailiff', breach: names('breach_', 'w1', 'w2'),
    ground: names('works_', 1, 2, 3, 4, 5, 7, 8, 'in_1', 'in_2', 'in_5'), high: names('works_', 9, 10, 11, 12), heavy: ['works_heavy_2', 'works_4', 'works_heavy'], climb: names('works_wall_', 1, 2, 3, 4), air: ['works_air_1', 'works_air_2'],
  },
  records: { // nobody is sent to the top gallery: it has no steps down
    name: 'record room', train: 5, start: 'cp_records', weather: ['afternoon'], hall: true, hoists: ['b', 'c'], stacks: true,
    ground: names('records_', 1, 2, 4, 5, 6, 7, 8, 10, 'up_1', 'up_3', 'big_2', 'big_3'), high: names('records_up_', 5, 6, 7), heavy: ['records_heavy_2', 'records_heavy'], climb: names('records_hatch_', 1, 2, 3, 4, 7), air: ['records_air_1', 'records_air_2'],
  },
  counting: {
    name: 'Counting House', train: 5, start: 'cp_counting', weather: ['afternoon'], hall: true, hoists: ['e', 'f'],
    ground: names('counting_', 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 'up_1', 'up_2', 'up_4'), high: names('counting_up_', 3, 7, 8, 9), heavy: ['counting_heavy', 'counting_heavy_2'], climb: names('counting_hatch_', 1, 2, 3, 4, 5), air: names('counting_air_', 1, 2, 3),
  },
  beltroad: { // begins in the crosscut, between the two air doors. In there nothing can fly in: flyers rise from the floor
    name: 'belt road', train: 6, start: 'cp_beltroad_mid', yaw: -90, weather: ['underground'], pit: true, main: true, narrow: 'hewer', chambers: [12.3, -6.3, -24], belts: { b: 1, a: 2 },
    ground: names('beltroad_', 1, 2, 3, 4, 5, 6, 'cross_1', 'cross_2', 'cross_3', 'cross_4', 'cross_5', 'cross_6', 'cross_7', 'foot_1', 'foot_2', 'foot_3', 'foot_4', 'foot_5', 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6'), high: [], heavy: names('beltroad_', 'heavy', 2, 'cross_3', 'cross_4', 'cross_6', 'foot_1', 'foot_3', 'foot_5', 'heavy_2', 'big_6'), climb: names('beltroad_hatch_', 1, 2, 3, 4, 5, 6, 7), drop: names('beltroad_drop_', 1, 2, 3, 4, 5, 6), air: ['beltroad_air_1', 'beltroad_air_2'],
  },
  rooms: { // dark, until somebody climbs to the box on the far bench
    name: 'old rooms', train: 6, start: 'cp_rooms_mid', weather: ['underground'], pit: true, main: false, belts: { c: 0 },
    ground: names('rooms_', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7', 'big_10', 'big_11', 'big_12'), high: names('rooms_up_', 1, 2, 3, 4, 6, 7, 8), heavy: names('rooms_', 'heavy', 'heavy_2', 6, 7), climb: names('rooms_hatch_', 1, 2, 3, 4, 5, 7), drop: names('rooms_drop_', 1, 2, 3, 4, 5, 6), air: ['rooms_air_1', 'rooms_air_2'],
  },
  keel: { // the last floor, below the gallery one starts on. The two other chambers are used if somebody goes back through the cell; they come by the netting then. No snipers on the right gallery: only the riser goes up there, and whoever makes for them goes over the side
    name: 'keel', train: 7, start: 'cp_keel_big', weather: ['dusk', 'nightfall'], ship: true, closed: true, chambers: [7, -14],
    ground: names('keel_', 1, 4, 5, 6, 7, 8, 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7'), high: names('keel_', 'up_3', 'up_4', 'big_4', 'big_5', 6, 7, 4), heavy: names('keel_', 'heavy', 'heavy_2', 'heavy_3', 'big_6', 4), climb: names('keel_hatch_', 1, 2, 3, 4, 5, 6), drop: names('keel_drop_', 1, 2, 3, 4, 5), air: names('keel_air_', 1, 2, 3),
  },
  back: { // the spine and, over the cell, the wings. Nobody is sent across the gap, and the skiff only comes for whoever falls
    name: 'back of the ship', train: 7, start: [0.6, AD, 30.4], weather: ['nightfall', 'dusk'], ship: true, gusts: true, narrow: 'adjuster', chambers: [4.5],
    ground: names('back_', 2, 3, 4, 5, 6, 7, 8, 9, 'gust_1', 'gust_3', 'lane_1', 'lane_3', 'lane_4'), high: ['back_lane_2', 'back_5', 'back_6'], heavy: names('back_', 3, 4, 'lane_3', 7, 'heavy_3'), climb: names('back_hatch_', 1, 2, 3), drop: ['back_drop_1', 'back_drop_2'], air: names('back_air_', 1, 2, 3),
  },
  flight: { // the two lower locks: begins on the terrace over the bottom one, where the side pond is always full. The second floor is another chamber, over the barge, and the top one too
    name: 'flight', train: 8, start: 'cp_flight_big', weather: ['midnight', 'smallhours'], cut: true, narrow: 'diver', chambers: [15.1, -9.9], flood: { 1: 'f1' },
    ground: names('flight_', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7', 'big_8', 'big_9', 'big_10', 'lane_f2_2', 'lane_f2_3'), high: names('flight_', 'big_8', 'big_3', 'big_9', 'up_1', 'up_3', 10), heavy: names('flight_', 'heavy_2', 'heavy_3', 'heavy', 'big_3', 5), climb: names('flight_hatch_', 1, 2, 3, 4, 5, 6), drop: names('flight_drop_', 1, 2, 3, 4, 5), air: names('flight_air_', 1, 2, 3), surface: names('flight_surface_', 1, 2, 3, 4, 5, 6), dive: names('flight_dive_', 1, 2),
  },
  dock: { // the floor of the dock and the quays round it. It is dry, until leggers are on their way
    name: 'graving dock', train: 8, start: 'cp_dock_big', weather: ['smallhours'], cut: true, closed: true, chambers: [20.5, -16], flood: { 1: 'd3' },
    ground: names('dock_', 1, 2, 3, 4, 5, 6, 7, 8, 'up_1', 'up_2', 'up_3', 'up_4', 'up_5', 'up_6', 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7', 'big_8', 'big_9', 'hall_1', 'hall_2', 'hall_3', 'hall_4', 'hall_5'), high: names('dock_', 'up_1', 'up_2', 'up_3', 'up_4', 'up_5', 'up_6'), heavy: names('dock_', 'heavy', 'heavy_2', 'heavy_3', 'hall_4'), climb: names('dock_hatch_', 1, 2, 3, 4, 5), drop: names('dock_drop_', 1, 2, 3, 4, 5, 6), air: names('dock_air_', 1, 2, 3), surface: names('dock_surface_', 1, 2, 3, 4), dive: names('dock_dive_', 1, 2, 3, 4),
  },
  tankroom: { // begins at the dip tank, with the thaw pit on the left. Whoever arrives in a tank stands knee deep; while it is frozen nobody is sent there. The slip is behind the shut gate
    name: 'tank room', train: 9, start: 'cp_tankroom_mid', yaw: 40, weather: ['frost', 'seasmoke'], ice: true, cold: 0.6,
    ground: names('tankroom_', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'pit_1', 'pit_2', 'pit_3', 'pit_4', 'pit_5', 'pit_6', 'dip_1', 'dip_2', 'dip_3', 'dip_4', 'ice_1', 'ice_2', 'ice_3', 'ice_4', 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7'), high: names('tankroom_', 'tip_1', 'tip_2', 'tip_3', 'big_4', 'big_6', 'big_8', 'big_10'), heavy: names('tankroom_', 'heavy', 'heavy_2', 'heavy_3', 3, 5), climb: names('tankroom_hatch_', 1, 2, 3, 4, 5), drop: names('tankroom_drop_', 1, 2, 3, 4, 5, 6), air: names('tankroom_air_', 1, 2, 3), skate: names('tankroom_skate_', 1, 2, 3, 4, 5, 6),
  },
  coldstore: { // the sump room and the tunnel that leads into it. The aisles before and the engine house behind are other rooms, and their doors stay shut: whoever ends up in there comes round
    name: 'cold store', train: 9, start: 'cp_coldstore_big', yaw: -50, weather: ['frost'], indoors: true, ice: true, cold: 0.7, closed: true, chambers: [7.6, -25.7],
    ground: names('coldstore_', 'sheet_1', 'sheet_2', 'sheet_3', 'sheet_4', 'sheet_5', 'sheet_6', 'sheet_7', 'sheet_8', 'sheet_9', 'sheet_10', 'sheet_11', 'sheet_12', 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7', 'big_8', 'big_9', 'big_10'), high: names('coldstore_big_', 1, 3, 4, 5, 6, 7, 9), heavy: names('coldstore_', 'heavy_2', 'heavy_3', 'big_7', 'big_4'), climb: names('coldstore_hatch_', 4, 5, 6, 7), drop: names('coldstore_drop_', 1, 2, 3, 4), air: names('coldstore_air_', 2, 3), skate: names('coldstore_skate_', 6, 7, 8),
  },
  cellhouse: { // the three aisles, wet on the outside and dry in the middle. The front of the house is behind the wall: its walkway hangs on a breaker over there, so nobody gets through
    name: 'cell house', train: 10, start: 'cp_cellhouse_big', yaw: -70, weather: ['thunderhead'], volt: true, stored: 0.45, closed: true, chambers: [-2.1],
    ground: names('cellhouse_', 'aisle_1', 'aisle_2', 'aisle_3', 'aisle_4', 'aisle_5', 'aisle_6', 'aisle_7', 'aisle_8', 'aisle_9', 'aisle_10', 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7', 'big_8'), high: names('cellhouse_', 'gallery_3', 'big_2', 'big_3', 'big_4', 'big_7'), heavy: names('cellhouse_', 'heavy_2', 'heavy_3', 'heavy_4', 'big_2', 'big_6'), climb: names('cellhouse_hatch_', 4, 5), drop: names('cellhouse_drop_', 5, 6), air: names('cellhouse_air_', 2, 3), spark: names('cellhouse_spark_', 4, 5, 6, 7),
  },
  switchyard: { // begins between the wet pan and the row of four. The current may open the bus tunnel, which ends at the shut gate and has a breaker of its own on the inside: whoever is left behind its shutter comes round
    name: 'switchyard', train: 10, start: 'cp_switchyard_big', weather: ['thunderhead'], volt: true, stored: 0.65, chambers: [-20.7],
    ground: names('switchyard_', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'pan_1', 'pan_2', 'pan_3', 'pan_4', 'pan_5', 'far_1', 'far_2', 'far_3', 'far_4', 'far_5', 'far_6', 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7', 'big_8', 'big_9', 'big_10', 'big_11', 'big_12', 'end_1', 'end_2', 'end_3', 'end_4', 'end_5', 'end_6', 'tunnel_1', 'tunnel_2', 'tunnel_3'), high: names('switchyard_', 3, 4, 9, 10, 'far_3', 'far_4', 'end_1', 'end_5', 'end_6'), heavy: names('switchyard_', 'heavy', 'heavy_2', 'heavy_3', 'heavy_4', 6, 'tunnel_2'), climb: names('switchyard_hatch_', 1, 2, 3, 4, 5, 6), drop: names('switchyard_drop_', 1, 2, 3, 4, 5, 6), air: names('switchyard_air_', 1, 2, 3), spark: names('switchyard_spark_', 1, 2, 3, 4, 5, 6, 7),
  },
  nave: { // begins in the right aisle, on granite. The slabs go as the player (or the rain through the holes) lets them, and whoever falls has the stairs of the crypt. The quire is behind the stone screen until somebody washes that away
    name: 'nave', train: 11, start: 'cp_nave_mid', yaw: 30, weather: ['steady'], minster: true, closed: true, chambers: [-30.2],
    ground: names('nave_', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'bay_1', 'bay_2', 'bay_3', 'bay_4', 'bay_5', 'bay_6', 'bay_7', 'bay_8', 'bay_9', 'bay_10', 'bay_11', 'bay_12', 'aisle_1', 'aisle_2', 'aisle_3', 'aisle_4', 'aisle_5', 'aisle_6', 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7', 'big_8', 'big_9', 'big_10', 'quire_1', 'quire_2', 'quire_3', 'quire_4'), high: names('nave_', 'gallery_1', 'gallery_2', 'gallery_3', 'gallery_4', 'gallery_5', 'big_5', 'big_7', 'quire_3', 'quire_4'), heavy: names('nave_', 'heavy', 'heavy_2', 'heavy_3', 'heavy_4', 'mason', 'mason_2', 'quire_1'), climb: names('nave_hatch_', 1, 2, 3, 4, 5, 6), drop: names('nave_drop_', 1, 2, 3, 4, 5, 6), air: names('nave_air_', 1, 2, 3),
  },
  chapter: { // begins in the round room, under the bells. The ringing chamber and the stair hall are behind walls of salt with spouts over them: whoever is left behind one comes round
    name: 'chapter house', train: 11, start: 'cp_chapter_mid', yaw: 180, weather: ['steady'], minster: true, closed: true, chambers: [1.3, -16.9],
    ground: names('chapter_', 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'ring_1', 'ring_2', 'ring_3', 'ring_4', 'ring_5', 'ring_6', 'rib_1', 'rib_2', 'rib_3', 'rib_4', 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_6', 'big_7', 'big_8', 'big_9', 'big_10', 'hall_1', 'hall_2', 'hall_3', 'hall_4'), high: names('chapter_', 3, 4, 5, 6, 'gallery_1', 'gallery_2', 'gallery_3', 'big_10', 'hall_3', 'hall_4'), heavy: names('chapter_', 'heavy', 'heavy_2', 'mason', 'mason_2', 'mason_3', 'hall_1'), climb: names('chapter_hatch_', 1, 2, 3, 4, 5, 6, 7), drop: names('chapter_drop_', 1, 2, 3, 4, 5, 6), air: names('chapter_air_', 1, 2, 3),
  },
  wreckhold: { // begins on the floor, by the foot of the rear stairs. The tween deck is one room with it; the forward hold is another, behind the bulkhead: over it by the rungs or along the side of the ship, and whoever is left behind comes round
    name: 'wreck hold', train: 12, start: 'cp_wreckhold_mid', yaw: -30, weather: ['seamorning'], grade: 'tween', magnet: true, closed: true, chambers: [-16.3],
    ground: names('wreckhold_', 1, 2, 3, 4, 5, 6, 7, 8, 'floor_1', 'floor_2', 'floor_3', 'floor_4', 'floor_5', 'floor_6', 'floor_7', 'floor_8', 'big_1', 'big_2', 'big_3', 'big_4', 'big_5', 'big_7', 'big_8', 'big_9', 'big_10', 'fore_1', 'fore_2', 'fore_3', 'fore_4', 'fore_5', 'fore_6', 'fore_7'), high: names('wreckhold_', 'tween_1', 'tween_2', 'tween_3', 'tween_4', 'tween_5', 'fore_1', 'fore_4'), heavy: names('wreckhold_', 'heavy', 'heavy_2', 'keeper', 'keeper_2', 'keeper_3'), climb: names('wreckhold_hatch_', 1, 2, 3, 4, 5, 6, 7), drop: names('wreckhold_drop_', 1, 2, 3, 4, 5, 6, 7), air: names('wreckhold_air_', 1, 2, 3),
  },
  cabletier: { // begins on the gantry deck, round the top of the tank. Whoever goes down it finds a landing at every storey and has the whole shift after them there
    name: 'cable tier', train: 12, start: 'cp_gantry', yaw: -60, weather: ['seamorning'], magnet: true, closed: true, decks: [-1.5, 4, 9.5, 15],
    ground: names('cabletier_', 1, 2, 3, 4, 5, 6, 'l1_1', 'l1_2', 'l1_3', 'l2_1', 'l2_2', 'l2_3', 'l3_1', 'l3_2', 'l3_3', 'top_1', 'top_2', 'top_3', 'top_4', 'top_5', 'top_6', 'top_7', 'top_8'), high: names('cabletier_', 'top_3', 'top_4', 'top_5', 'top_6', 'l1_3', 'l2_3', 'l3_3', 2, 5), heavy: names('cabletier_', 'heavy', 'keeper', 'keeper_2', 'keeper_3', 'keeper_4', 'top_6'), climb: names('cabletier_hatch_', 1, 2, 3, 4, 5, 6), drop: names('cabletier_', 'drop_1', 'drop_2', 'drop_3', 'deck_1', 'deck_2', 'deck_3'), air: names('cabletier_air_', 1, 2, 3),
  },
};
export const CARS = Object.keys(ARENAS);
const LADLES = ['slagcar', 'foundry'], YARDS = ['sorting', 'depot'], TOWN = ['halt', 'rows', 'works', 'square'], TOWER = ['lobby', 'records', 'counting', 'boardroom'], PIT = ['landing', 'beltroad', 'rooms', 'face'], SHIP = ['stern', 'keel', 'back', 'bow'], CUT = ['wharf', 'flight', 'dock'], ICE_DOORS = [['mole', 'gate'], ['tankroom', 'gate'], ['coldstore', 'door_tunnel'], ['coldstore', 'door_plant'], ['coldstore', 'gate']], VOLT_GATES = ['panfield', 'cellhouse', 'switchyard'], RAIN_GATES = ['close', 'nave', 'chapter'], SHIP_GATES = ['afterdeck', 'wreckhold', 'cabletier'];
/** What the ground is called under each train. */ export const BIOME = { 1: 'salt', 2: 'char', 3: 'yard', 4: 'town', 5: 'office', 6: 'pit', 7: 'air', 8: 'cut', 9: 'mole', 10: 'pans', 11: 'minster', 12: 'sea' };

/** Which chamber of a place somebody is in (local z, and y where they lie one over the other), counted from the back or from below; 0 where there is only one. */
export const chamber = (A, z, y = 0) => (A.decks ? A.decks.filter((h) => y > h) : (A.chambers ?? []).filter((w) => z < w)).length, /** Is there more than one? */ roomy = (A) => !!(A.chambers || A.decks);

/** Every hazard of both trains, the yard, the town, the tower, the pit, the ship, the Cut, the ice works, the electric works, the minster and the Lodestar off, then the ones of this car on; its doors open. */
export function hazards(m, car) {
  const A = ARENAS[car], art = m.ctx.convoyArt;
  m._try(() => art.gantry?.setActive?.(!!A.gantry), 'gantry'); m._try(() => art.vents?.setActive?.('refinery', !!A.vents), 'vents');
  for (const id of LADLES) m.ladles(id, !!A.ladles && id === car); m.presses('foundry', !!A.presses);
  for (const id of YARDS) { m.wagons(id, !!A.wagons && id === car); m.live(id, !!A.live && id === car); }
  // The buckets are one pool for the whole town, so whatever still runs goes first. The boilers are only warm: nobody is writing the town off tonight.
  for (const id of TOWN) if (id !== car) m.ropeway(id, false); if (A.lines) { m.ropeway(car, true); m.pressure(0.15, 0); } m.vents('works', !!A.steam); m.vents('square', false);
  for (const id of TOWER) if (id !== car) m.hoists(id, false); if (A.hoists) { m.hoists(car, true); m.blinds(0, 0); } m.stacks(!!A.stacks); // one pool of cars, as with the buckets
  // The roofs are up again since convoyArt.reset(). A belt lies still until its district is on; index.js turns them.
  for (const id of PIT) m.belts(id, !!A.belts && id === car); if (A.pit) m.main(car, A.main, 0); m.lamp(!!A.pit);
  // The cells are full again since convoyArt.reset(). Lark keeps out of sight.
  for (const id of SHIP) m.gusts(id, !!A.gusts && id === car); if (A.ship) { m.ctx.convoy.skiff?.hide(); m.altitude(400, 0); m.townLights(1, 0); m.mast(true, 0); }
  // Every pound is at its rest since convoyArt.reset(), and high water outside. The pumps are somebody else's shift.
  m.backPumps(false); m.shaft(0, 0); if (A.cut) { m.ctx.convoy.skiff?.hide(); m.tide(1, 0); for (const id of CUT) m.door(id, 'gate', false, 0); }
  // Every sheet is at its rest and every hopper full since convoyArt.reset(), and none of these travels. The compressors are heard through the wall.
  if (A.ice) { m.ctx.convoy.skiff?.hide(); for (const [id, d] of ICE_DOORS) m.door(id, d, false, 0); m.chill(A.cold, 0); m.compressors(true); }
  // Every pan is at its rest since convoyArt.reset(), and the storm stays where it is.
  m.mains(!!A.volt); m.stored(A.stored ?? 0, 0); if (A.volt) { m.ctx.convoy.skiff?.hide(); for (const id of VOLT_GATES) m.door(id, 'gate', false, 0); m.thunder(0.5, 0); }
  // Every stone is laid again since convoyArt.reset(), and once more here, in case a shift stays in a place. The rain does what it always does.
  if (A.minster) { m.ctx.convoy.skiff?.hide(); m._try(() => art.stones?.relay?.(), 'stones'); for (const id of RAIN_GATES) m.door(id, 'gate', false, 0); m.saltLeft(0.6, 0); } m.gutters(!!A.minster);
  // Every coil is off and every piece of steel lies where it lay since convoyArt.reset(), and once more here, in case a shift stays in a place.
  if (A.magnet) { m.ctx.convoy.skiff?.hide(); m._try(() => { art.coils?.clear?.(); art.scrap?.relay?.(); }, 'coils'); for (const id of SHIP_GATES) m.door(id, 'gate', false, 0); m.deviation(0.8, 0); m.shipOn(true); }
  if (A.shutter) m._try(() => art.shutter?.(car, 'shutter_1', true, 0), 'shutter'); if (A.door) m.door(car, 'blast_door', true, 0);
}

/** Cars in a random order, all of them before any comes back, and never the same one twice running. */
export class Bag {
  constructor(rng, cars = CARS) { this.rng = rng; this.cars = cars; this.left = []; this.last = null; }
  next() { if (!this.left.length) { this.left = this.rng.shuffle([...this.cars]); if (this.left[0] === this.last) this.left.push(this.left.shift()); } return (this.last = this.left.shift()); }
}
