// What plays when. The stems are rendered by tools/audio/music.py: 96 BPM, 4/4, in E, all on the same grid.
// level: loudness in dB LUFS at the music bus. In a state, a number is an offset to that level; {db, heat: [from, to]} fades the layer in
// as the fight heats up (0 calm .. 1 mayhem). cue: a one-shot instead of loops. hit: a one-shot on top at the change.
// on: where the change lands ('bar' default, 'beat', 'now'). next: states worth decoding in advance.
export const BPM = 96, BEAT = 60 / BPM, BAR = BEAT * 4;
export const STEMS = {
  drone: { level: -27 }, pulse: { level: -25 }, guitar: { level: -24 }, intro_swell: { level: -21.5 },
  drums_a: { level: -20.5 }, bass_a: { level: -23 }, drums_hi: { level: -24.5 }, stabs: { level: -23.5 }, stinger: { level: -17 },
  leap: { level: -20 }, storm: { level: -19.5 },
  boss_drums: { level: -20.5 }, boss_bass: { level: -23.5 }, boss_brass: { level: -21.5 },
  boss2_drums: { level: -20.5 }, boss2_bass: { level: -23 }, boss2_top: { level: -22 },
  boss3_drums: { level: -19.5 }, boss3_bass: { level: -22.5 }, boss3_choir: { level: -20 },
  victory: { level: -17 }, death: { level: -17.5 },
};
export const STATES = {
  menu: { layers: { drone: 0, guitar: 0 }, next: ['intro', 'explore'] },
  intro: { layers: { drone: 0, intro_swell: 0, guitar: -5 }, next: ['explore', 'combat'] },
  explore: { layers: { drone: 0, pulse: 0, guitar: -3, drums_a: { db: -5, heat: [0.22, 0.6] } }, next: ['combat', 'leap'] },
  combat: { layers: { drone: -4, pulse: 0, drums_a: 0, bass_a: 0, stabs: { db: -1, heat: [0.3, 0.75] }, drums_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'stinger', on: 'beat', next: ['combat_high', 'explore'] },
  combat_high: { layers: { drums_a: 1, drums_hi: 0, bass_a: 0.5, stabs: 0.5 }, next: ['leap', 'combat'] },
  leap: { layers: { leap: 0, drone: -3 }, on: 'beat', next: ['combat', 'combat_high'] },
  storm: { layers: { storm: 0, drone: -3 }, next: ['boss_1'] },
  boss_1: { layers: { boss_drums: 0, boss_bass: 0, boss_brass: 0, drums_hi: { db: 0, heat: [0.4, 0.85] } }, hit: 'stinger', next: ['boss_2'] },
  boss_2: { layers: { boss2_drums: 0, boss2_bass: 0, boss2_top: 0 }, next: ['boss_3'] },
  boss_3: { layers: { boss3_drums: 0, boss3_bass: 0, boss3_choir: 0 }, next: ['victory', 'death'] },
  victory: { layers: {}, cue: 'victory', on: 'beat', cut: 0.6 },
  death: { layers: {}, cue: 'death', on: 'now', cut: 0.5 },
};
