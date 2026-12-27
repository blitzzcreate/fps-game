// What plays when. The stems are rendered by tools/audio/music.py (part one, in E), music_char.py (part two, in D) and music_yard.py (part three, in G): 96 BPM, 4/4, all on the same grid.
// level: loudness in dB LUFS at the music bus. In a state, a number is an offset to that level; {db, heat: [from, to]} fades the layer in
// as the fight heats up (0 calm .. 1 mayhem). cue: a one-shot instead of loops. hit: a one-shot on top at the change.
// on: where the change lands ('bar' default, 'beat', 'now'). next: states worth decoding in advance; it is no rule, any state may follow any other.
export const BPM = 96, BEAT = 60 / BPM, BAR = BEAT * 4;
export const STEMS = {
  drone: { level: -27 }, pulse: { level: -25 }, guitar: { level: -24 }, intro_swell: { level: -21.5 },
  drums_a: { level: -21.5 }, bass_a: { level: -24 }, drums_hi: { level: -26 }, stabs: { level: -25 }, stinger: { level: -17 },
  leap: { level: -20 }, storm: { level: -19.5 },
  boss_drums: { level: -22 }, boss_bass: { level: -25 }, boss_brass: { level: -23 },
  boss2_drums: { level: -22 }, boss2_bass: { level: -24.5 }, boss2_top: { level: -23 },
  boss3_drums: { level: -21.5 }, boss3_bass: { level: -24.5 }, boss3_choir: { level: -21.5 },
  victory: { level: -17 }, death: { level: -17.5 },
  // Part two: the Char, the Vesper, the Auditor
  char_drone: { level: -26.5 }, char_glass: { level: -25 }, char_furnace: { level: -24.5 }, interlude: { level: -21 }, char_stinger: { level: -17 },
  char_drums: { level: -21 }, char_bass: { level: -24.5 }, char_hi: { level: -26 }, char_brass: { level: -24.5 },
  // Part three: the yard, Dispatch, the terminus
  dawn: { level: -23 }, yard_air: { level: -28 }, yard_bells: { level: -27 }, yard_clock: { level: -28 }, yard_pulse: { level: -25.5 }, yard_stinger: { level: -17.5 },
  yard_drums: { level: -21.5 }, yard_bass: { level: -24 }, yard_brass: { level: -24 }, yard_hi: { level: -26 },
  disp1_drums: { level: -22 }, disp1_top: { level: -23 }, disp2_drums: { level: -21.5 }, disp2_low: { level: -24.5 }, disp2_top: { level: -23 }, disp3_drums: { level: -21.5 }, disp3_bass: { level: -24.5 }, disp3_top: { level: -22 }, terminus: { level: -21 },
  aud_clock: { level: -24.5 }, aud1_drums: { level: -22 }, aud1_low: { level: -24 }, aud2_drums: { level: -21.5 }, aud2_low: { level: -25 }, aud2_top: { level: -23 }, aud3_drums: { level: -21.5 }, aud3_bass: { level: -24.5 }, aud3_top: { level: -22 },
};
/** Between two shifts of a Night Shift the next car may be on either train: these are kept ready then (the _high states use the same stems). */
export const RUN_NEXT = ['combat', 'char_combat', 'death'];
export const STATES = {
  menu: { layers: { drone: 0, guitar: 0 }, next: ['intro', 'explore'] },
  intro: { layers: { drone: 0, intro_swell: 0, guitar: -5 }, next: ['explore', 'combat'] },
  explore: { layers: { drone: -2, pulse: -2, guitar: -4, drums_a: { db: -5, heat: [0.22, 0.6] } }, next: ['combat', 'leap'] },
  combat: { layers: { drone: -4, pulse: 0, drums_a: 0, bass_a: 0, stabs: { db: -1, heat: [0.3, 0.75] }, drums_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'stinger', on: 'beat', next: ['combat_high', 'explore'] },
  combat_high: { layers: { drums_a: 1, drums_hi: 0, bass_a: 0.5, stabs: 0.5 }, next: ['leap', 'combat'] },
  leap: { layers: { leap: 0, drone: -3 }, on: 'beat', next: ['combat', 'combat_high'] },
  storm: { layers: { storm: 0, drone: -3 }, next: ['boss_1'] },
  boss_1: { layers: { boss_drums: 0, boss_bass: 0, boss_brass: 0, drums_hi: { db: 0, heat: [0.4, 0.85] } }, hit: 'stinger', next: ['boss_2'] },
  boss_2: { layers: { boss2_drums: 0, boss2_bass: 0, boss2_top: 0 }, next: ['boss_3'] },
  boss_3: { layers: { boss3_drums: 0, boss3_bass: 0, boss3_choir: 0 }, next: ['victory', 'death'] },
  interlude: { layers: { interlude: 0, char_drone: -3 }, next: ['char_combat', 'char_explore', 'auditor_1', 'victory'] },
  char_explore: { layers: { char_drone: -2, char_glass: -3, char_furnace: -3, char_drums: { db: -6, heat: [0.25, 0.65] } }, next: ['char_combat', 'char_combat_high'] },
  char_combat: { layers: { char_drone: -4, char_drums: 0, char_bass: 0, char_brass: { db: -1, heat: [0.25, 0.7] }, char_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'char_stinger', on: 'beat', next: ['char_combat_high', 'char_explore'] },
  char_combat_high: { layers: { char_drums: 1, char_hi: 0, char_bass: 0.5, char_brass: 0.5 }, next: ['char_combat', 'char_explore'] },
  // The Auditor counts through all of it: alone at the front, limping under phase two, swallowed by the theme in phase three.
  auditor_1: { layers: { aud_clock: 0, aud1_drums: 0, aud1_low: 0, char_hi: { db: -1, heat: [0.4, 0.85] } }, hit: 'char_stinger', next: ['auditor_2'] },
  auditor_2: { layers: { aud_clock: -7, aud2_drums: 0, aud2_low: 0, aud2_top: 0 }, next: ['auditor_3'] },
  auditor_3: { layers: { aud3_drums: 0, aud3_bass: 0, aud3_top: 0 }, next: ['interlude', 'victory', 'death'] },
  // The Terminus. `yard_explore` is silence until the first bell (Music.rest); the clock ticks real seconds through everything up to the last phase.
  dawn: { layers: { dawn: 0, yard_air: -4 }, next: ['yard_explore', 'interlude'] },
  yard_explore: { layers: { yard_air: -1, yard_bells: -2, yard_clock: -3, yard_pulse: { db: -1, heat: [0.2, 0.6] } }, next: ['yard_combat', 'yard_combat_high'] },
  yard_combat: { layers: { yard_clock: -5, yard_drums: 0, yard_bass: 0, yard_brass: { db: -0.5, heat: [0.25, 0.7] }, yard_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'yard_stinger', on: 'beat', next: ['yard_combat_high', 'yard_explore'] },
  yard_combat_high: { layers: { yard_drums: 1, yard_hi: 0, yard_bass: 0.5, yard_brass: 0.5 }, next: ['yard_combat', 'yard_explore'] },
  dispatch_1: { layers: { disp1_drums: 0, disp1_top: 0, yard_bass: 0, yard_hi: { db: -2, heat: [0.5, 0.9] } }, hit: 'yard_stinger', next: ['dispatch_2'] },
  dispatch_2: { layers: { disp2_drums: 0, disp2_low: 0, disp2_top: 0, yard_clock: -6 }, next: ['dispatch_3'] },
  dispatch_3: { layers: { disp3_drums: 0, disp3_bass: 0, disp3_top: 0 }, next: ['terminus', 'death'] },
  terminus: { layers: { terminus: 0, yard_air: -5 }, next: ['victory'] },
  victory: { layers: {}, cue: 'victory', on: 'beat', cut: 0.6 },
  death: { layers: {}, cue: 'death', on: 'now', cut: 0.5 },
};
