// What plays when. The stems are rendered by tools/audio/music.py (part one, in E), music_char.py (part two, in D) music_yard.py (part three, in G), music_town.py (part four, in C, until the whistle) music_office.py (part five, on B, until the gavel), music_pit.py (part six, on A, until the bell) music_air.py (part seven, on an F sharp that nobody plays, until the valve), music_cut.py (part eight, in E minor going down to an E it does not reach, until the sea gate; then in the major) music_works.py (part nine, one chord over a B that may not move, until the thaw), music_station.py (part ten, tuned to the mains, until they stop) and music_minster.py (part eleven, a hymn in F minor with a hole in it, until it is disclaimed): 96 BPM, 4/4, all on the same grid.
// level: loudness in dB LUFS at the music bus. In a state, a number is an offset to that level; {db, heat: [from, to]} fades the layer in
// as the fight heats up (0 calm .. 1 mayhem). when: 'skiff' | 'open' | 'basin' | 'snap' | 'surge' lets a layer in only while the player is on Lark's deck, outside, as far as the Receiver's basin is full, or as near as the Trustee's next cold snap or the Charge's next demand is (air.js, cut.js, works.js and station.js say how far). tip: the state leans left and right with `underwriter:tip`. cue: a one-shot instead of loops. hit: a one-shot on top at the change.
// on: where the change lands ('bar' default, 'beat', 'now'). top: the grid starts anew with it, so it is heard from its first bar. next: states worth decoding in advance; it is no rule, any state may follow any other.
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
  // Part four: Basin Nine, the Paymaster, the whistle
  curfew: { level: -23 }, town_air: { level: -29 }, town_reed: { level: -23.5 }, town_knock: { level: -26 }, town_stinger: { level: -18.5 },
  town_drums: { level: -21.5 }, town_bass: { level: -24 }, town_brass: { level: -24 }, town_hi: { level: -26 },
  pay1_drums: { level: -21.5 }, pay1_low: { level: -24.5 }, pay1_top: { level: -23 }, pay2_drums: { level: -21.5 }, pay2_low: { level: -24.5 }, pay2_top: { level: -23 }, pay3_drums: { level: -21.5 }, pay3_bass: { level: -24.5 }, pay3_top: { level: -22 }, whistle: { level: -19.5 },
  // Part five: Head Office, the Chairman, the gavel
  meeting: { level: -23 }, office_air: { level: -29 }, office_minutes: { level: -24 }, office_clock: { level: -27.5 }, office_type: { level: -27 }, office_stinger: { level: -18 },
  office_drums: { level: -21.5 }, office_bass: { level: -24 }, office_brass: { level: -24 }, office_hi: { level: -26 },
  chair1_drums: { level: -21.5 }, chair1_low: { level: -24.5 }, chair1_top: { level: -23 }, chair2_drums: { level: -21.5 }, chair2_low: { level: -24.5 }, chair2_top: { level: -23 }, chair3_drums: { level: -21.5 }, chair3_bass: { level: -24.5 }, chair3_top: { level: -22 }, adjourned: { level: -20.5 },
  // Part six: Number One Pit, Number One, one bell
  subsidence: { level: -23 }, pit_air: { level: -29.5 }, pit_strokes: { level: -27.5 }, pit_hymn: { level: -26 }, pit_pulse: { level: -26 }, pit_stinger: { level: -18.5 },
  pit_drums: { level: -21.5 }, pit_bass: { level: -24 }, pit_men: { level: -24 }, pit_hi: { level: -26 },
  one1_drums: { level: -21.5 }, one1_low: { level: -24.5 }, one1_top: { level: -23 }, one2_drums: { level: -21.5 }, one2_low: { level: -24.5 }, one2_top: { level: -23 }, one3_drums: { level: -21.5 }, one3_bass: { level: -24.5 }, one3_top: { level: -22 }, one_bell: { level: -20 },
  // Part seven: the shadow, the Underwriter, the way down
  shadow: { level: -22.5 }, air_wires: { level: -29.5 }, air_high: { level: -27.5 }, air_tune: { level: -27 }, air_pulse: { level: -26 }, air_stinger: { level: -18.5 },
  air_drums: { level: -21.5 }, air_bass: { level: -24.5 }, air_strings: { level: -24 }, air_hi: { level: -26 }, air_brass: { level: -23 },
  writer1_drums: { level: -21.5 }, writer1_low: { level: -25 }, writer1_top: { level: -22.5 }, writer2_drums: { level: -21.5 }, writer2_low: { level: -24.5 }, writer2_top: { level: -22.5 }, writer3_drums: { level: -21.5 }, writer3_bass: { level: -24.5 }, writer3_top: { level: -22 }, settlement: { level: -20.5 },
  // Part eight: midnight, the Cut, the Receiver, all of it going home
  midnight: { level: -23 }, cut_low: { level: -28 }, cut_toll: { level: -28.5 }, cut_reed: { level: -29 }, cut_pulse: { level: -26.5 }, cut_stinger: { level: -18.5 },
  cut_drums: { level: -21.5 }, cut_bass: { level: -24.5 }, cut_strings: { level: -24 }, cut_hi: { level: -26 },
  rec1_drums: { level: -22 }, rec1_low: { level: -25 }, rec1_top: { level: -22.5 }, rec2_drums: { level: -21.5 }, rec2_low: { level: -24.5 }, rec2_top: { level: -23.5 }, rec2_rise: { level: -24.5 }, rec3_drums: { level: -21.5 }, rec3_bass: { level: -24.5 }, rec3_top: { level: -22 }, ebb: { level: -20 },
  // Part nine: the frost, the mole, the Trustee, the thaw
  frost: { level: -23 }, mole_hold: { level: -28.5 }, mole_glass: { level: -28 }, mole_wood: { level: -29 }, mole_pulse: { level: -26.5 }, mole_stinger: { level: -18.5 },
  mole_drums: { level: -21.5 }, mole_bass: { level: -26 }, mole_strings: { level: -24.5 }, mole_hi: { level: -26.5 },
  tru1_drums: { level: -21.5 }, tru1_low: { level: -26 }, tru1_top: { level: -22.5 }, tru2_drums: { level: -21.5 }, tru2_low: { level: -25.5 }, tru2_top: { level: -23 }, tru2_ring: { level: -23.5 }, tru3_drums: { level: -21.5 }, tru3_bass: { level: -25.5 }, tru3_top: { level: -22 }, thaw: { level: -20 },
  // Part ten: the demand, the pans, the Charge, the earth. The hum is in every one of them and stays under what one hears of the works themselves
  demand: { level: -23 }, pans_hum: { level: -29.5 }, pans_reeds: { level: -27.5 }, pans_brush: { level: -29 }, pans_pulse: { level: -26.5 }, pans_stinger: { level: -18.5 },
  pans_drums: { level: -21.5 }, pans_bass: { level: -25.5 }, pans_strings: { level: -24.5 }, pans_hi: { level: -26.5 },
  ch1_drums: { level: -21.5 }, ch1_low: { level: -25.5 }, ch1_top: { level: -22.5 }, ch2_drums: { level: -21.5 }, ch2_low: { level: -25 }, ch2_top: { level: -23 }, ch2_surge: { level: -23.5 }, ch3_drums: { level: -21.5 }, ch3_bass: { level: -25 }, ch3_top: { level: -22 }, earth: { level: -21.5 },
  // Part eleven: the letter, the minster, the Crown, disclaimed. One hymn tune in all of them; the organ has water in it and stays behind, the band stands in front
  dissolved: { level: -22.5 }, min_low: { level: -28 }, min_organ: { level: -27 }, min_drops: { level: -31 }, min_pulse: { level: -26.5 }, min_stinger: { level: -18.5 },
  min_drums: { level: -21.5 }, min_bass: { level: -25.5 }, min_brass: { level: -24 }, min_hi: { level: -26.5 },
  cr1_drums: { level: -21.5 }, cr1_low: { level: -25.5 }, cr1_top: { level: -23.5 }, cr1_trumpets: { level: -26 }, cr2_drums: { level: -21.5 }, cr2_low: { level: -25 }, cr2_top: { level: -22.5 }, cr3_drums: { level: -21.5 }, cr3_bass: { level: -25 }, cr3_top: { level: -22 }, disclaim: { level: -20.5 },
  aud_clock: { level: -24.5 }, aud1_drums: { level: -22 }, aud1_low: { level: -24 }, aud2_drums: { level: -21.5 }, aud2_low: { level: -25 }, aud2_top: { level: -23 }, aud3_drums: { level: -21.5 }, aud3_bass: { level: -24.5 }, aud3_top: { level: -22 },
};
/** Between two shifts of a Night Shift the next car may be on either train, in the town, in the tower, in the pit, in the ship, on the Cut, in the ice works or on the pan fields: these are kept ready then (the _high states use the same stems). */
export const RUN_NEXT = ['combat', 'char_combat', 'town_combat', 'office_combat', 'pit_combat', 'air_combat', 'cut_combat', 'mole_combat', 'pans_combat', 'minster_combat', 'death'];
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
  terminus: { layers: { terminus: 0, yard_air: -5 }, next: ['victory', 'curfew'] },
  // Basin Nine. The knocking on the shutters starts when somebody has been seen in the street, and is the beat of every fight after it.
  curfew: { layers: { curfew: 0, town_air: -3 }, next: ['town_explore', 'town_combat'] },
  town_explore: { layers: { town_air: 0, town_reed: 0, town_knock: { db: -1, heat: [0.06, 0.4] } }, next: ['town_combat', 'town_combat_high'] },
  town_combat: { layers: { town_air: -4, town_drums: 0, town_bass: 0, town_knock: -3, town_brass: { db: -0.5, heat: [0.25, 0.7] }, town_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'town_stinger', on: 'beat', next: ['town_combat_high', 'town_explore'] },
  town_combat_high: { layers: { town_drums: 1, town_hi: 0, town_bass: 0.5, town_brass: 0.5 }, next: ['town_combat', 'town_explore'] },
  paymaster_1: { layers: { pay1_drums: 0, pay1_low: 0, pay1_top: 0, town_hi: { db: -2, heat: [0.5, 0.9] } }, hit: 'town_stinger', next: ['paymaster_2'] },
  paymaster_2: { layers: { pay2_drums: 0, pay2_low: 0, pay2_top: 0 }, next: ['paymaster_3'] },
  paymaster_3: { layers: { pay3_drums: 0, pay3_bass: 0, pay3_top: 0 }, next: ['whistle', 'death'] },
  whistle: { layers: { whistle: 0 }, on: 'beat', next: ['victory', 'meeting'] },
  // Head Office. The clocks keep the beat, because they all agree; the typist starts when somebody is seen, and is the hi-hat of every fight. The Chairman's bell is one note, and nothing closes until the gavel.
  meeting: { layers: { meeting: 0, office_air: -3 }, next: ['office_explore', 'office_combat'] },
  office_explore: { layers: { office_air: 0, office_minutes: 0, office_clock: -1, office_type: { db: -2, heat: [0.06, 0.4] } }, next: ['office_combat', 'office_combat_high'] },
  office_combat: { layers: { office_clock: -4, office_drums: 0, office_bass: 0, office_type: 0, office_brass: { db: -0.5, heat: [0.25, 0.7] }, office_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'office_stinger', on: 'beat', next: ['office_combat_high', 'office_explore'] },
  office_combat_high: { layers: { office_drums: 1, office_hi: 0, office_bass: 0.5, office_brass: 0.5, office_type: -1 }, next: ['office_combat', 'office_explore'] },
  chairman_1: { layers: { chair1_drums: 0, chair1_low: 0, chair1_top: 0, office_hi: { db: -2, heat: [0.5, 0.9] } }, hit: 'office_stinger', next: ['chairman_2'] },
  chairman_2: { layers: { chair2_drums: 0, chair2_low: 0, chair2_top: 0 }, next: ['chairman_3'] },
  chairman_3: { layers: { chair3_drums: 0, chair3_bass: 0, chair3_top: 0 }, next: ['adjourned', 'death'] },
  adjourned: { layers: { adjourned: 0 }, on: 'beat', next: ['victory', 'subsidence'] },
  // Number One Pit. Mostly nothing: the hymn hums in one half of its forty seconds, the bell in the other; a heart and a pick start when somebody has seen somebody. The bell rings three in phase one, two and two in phase two, and just rings in phase three; `one_bell` starts with the stroke itself.
  subsidence: { layers: { subsidence: 0, pit_air: -3 }, top: true, next: ['pit_explore', 'pit_combat'] },
  pit_explore: { layers: { pit_air: 0, pit_strokes: 0, pit_hymn: 0, pit_pulse: { db: -1, heat: [0.06, 0.4] } }, next: ['pit_combat', 'pit_combat_high'] },
  pit_combat: { layers: { pit_air: -4, pit_drums: 0, pit_bass: 0, pit_men: { db: -0.5, heat: [0.25, 0.7] }, pit_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'pit_stinger', on: 'beat', next: ['pit_combat_high', 'pit_explore'] },
  pit_combat_high: { layers: { pit_drums: 1, pit_hi: 0, pit_bass: 0.5, pit_men: 0.5 }, next: ['pit_combat', 'pit_explore'] },
  numberone_1: { layers: { one1_drums: 0, one1_low: 0, one1_top: 0, pit_hi: { db: -2, heat: [0.5, 0.9] } }, hit: 'pit_stinger', next: ['numberone_2'] },
  numberone_2: { layers: { one2_drums: 0, one2_low: 0, one2_top: 0, pit_air: -3 }, next: ['numberone_3'] },
  numberone_3: { layers: { one3_drums: 0, one3_bass: 0, one3_top: 0 }, next: ['one_bell', 'pit_explore', 'death'] },
  one_bell: { layers: { one_bell: 0 }, on: 'beat', top: true, cut: 3, next: ['victory', 'shadow'] },
  // The Underwriter. In the keel there are the wires and little else; the horizon and the waltz are outside. Brass belongs to Lark: it comes in as one steps on to her deck and goes as one steps off. The waltz weighs, left, right, and its eighth bar is missing until `settlement`.
  shadow: { layers: { shadow: 0 }, top: true, next: ['air_explore', 'air_combat'] },
  air_explore: { layers: { air_wires: 0, air_high: { db: 0, when: 'open' }, air_tune: { db: 0, when: 'open' }, air_pulse: { db: -1, heat: [0.06, 0.4] } }, next: ['air_combat', 'air_combat_high'] },
  air_combat: { layers: { air_wires: -5, air_drums: 0, air_bass: 0, air_strings: { db: -0.5, heat: [0.1, 0.55] }, air_hi: { db: -1, heat: [0.45, 0.9] }, air_brass: { db: 0, when: 'skiff' } }, hit: 'air_stinger', on: 'beat', next: ['air_combat_high', 'air_explore'] },
  air_combat_high: { layers: { air_drums: 1, air_hi: 0, air_bass: 0.5, air_strings: 0.5, air_brass: { db: 0.5, when: 'skiff' } }, next: ['air_combat', 'air_explore'] },
  writer_1: { layers: { writer1_drums: 0, writer1_low: 0, writer1_top: 0, air_hi: { db: -2, heat: [0.5, 0.9] } }, hit: 'air_stinger', tip: true, next: ['writer_2'] },
  writer_2: { layers: { writer2_drums: 0, writer2_low: 0, writer2_top: 0, air_wires: -5 }, tip: true, next: ['writer_3'] },
  writer_3: { layers: { writer3_drums: 0, writer3_bass: 0, writer3_top: 0 }, tip: true, next: ['settlement', 'air_explore', 'death'] },
  settlement: { layers: { settlement: 0 }, on: 'beat', top: true, cut: 3, next: ['victory', 'midnight'] },
  // The Cut. The bass goes down a staircase whose last step is missing; when nobody shoots that and four tolling notes are all there is. The Receiver's patter gathers for seven bars towards a word: two knocks in the eighth, and the third is the first beat of `ebb`. In phase two a layer rises and falls with the water it stands in.
  midnight: { layers: { midnight: 0 }, top: true, next: ['cut_explore', 'cut_combat'] },
  cut_explore: { layers: { cut_low: 0, cut_toll: 0, cut_reed: 0, cut_pulse: { db: -1, heat: [0.06, 0.4] } }, next: ['cut_combat', 'cut_combat_high'] },
  cut_combat: { layers: { cut_low: -5, cut_drums: 0, cut_bass: 0, cut_strings: { db: -0.5, heat: [0.1, 0.55] }, cut_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'cut_stinger', on: 'beat', next: ['cut_combat_high', 'cut_explore'] },
  cut_combat_high: { layers: { cut_drums: 1, cut_hi: 0, cut_bass: 0.5, cut_strings: 0.5 }, next: ['cut_combat', 'cut_explore'] },
  receiver_1: { layers: { rec1_drums: 0, rec1_low: 0, rec1_top: 0 }, hit: 'cut_stinger', top: true, next: ['receiver_2'] },
  receiver_2: { layers: { rec2_drums: 0, rec2_low: 0, rec2_top: 0, rec2_rise: { db: 0, when: 'basin' } }, next: ['receiver_3'] },
  receiver_3: { layers: { rec3_drums: 0, rec3_bass: 0, rec3_top: 0 }, next: ['ebb', 'cut_explore', 'death'] },
  ebb: { layers: { ebb: 0 }, on: 'beat', top: true, cut: 3, next: ['victory', 'frost'] },
  // The ice works. One chord without a third is held from breakfast to noon, one voice in it tries to go down a step and is put back, and the bass is a B whatever happens. The Trustee's press falls on the first beat of every bar; in phase two a layer rises as the next cold snap comes. In `thaw` the voice gets there, and the first car's guitar runs like water.
  frost: { layers: { frost: 0 }, top: true, next: ['mole_explore', 'mole_combat'] },
  mole_explore: { layers: { mole_hold: 0, mole_glass: 0, mole_wood: 0, mole_pulse: { db: -1, heat: [0.06, 0.4] } }, next: ['mole_combat', 'mole_combat_high'] },
  mole_combat: { layers: { mole_hold: -5, mole_drums: 0, mole_bass: 0, mole_strings: { db: -0.5, heat: [0.1, 0.55] }, mole_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'mole_stinger', on: 'beat', next: ['mole_combat_high', 'mole_explore'] },
  mole_combat_high: { layers: { mole_drums: 1, mole_hi: 0, mole_bass: 0.5, mole_strings: 0.5 }, next: ['mole_combat', 'mole_explore'] },
  trustee_1: { layers: { tru1_drums: 0, tru1_low: 0, tru1_top: 0, mole_hi: { db: -2, heat: [0.5, 0.9] } }, hit: 'mole_stinger', top: true, next: ['trustee_2'] },
  trustee_2: { layers: { tru2_drums: 0, tru2_low: 0, tru2_top: 0, tru2_ring: { db: 0, when: 'snap' } }, next: ['trustee_3'] },
  trustee_3: { layers: { tru3_drums: 0, tru3_bass: 0, tru3_top: 0 }, next: ['thaw', 'mole_explore', 'death'] },
  thaw: { layers: { thaw: 0 }, on: 'beat', top: true, cut: 3, next: ['victory', 'demand'] },
  // The electric works. One hum, a G a third of a semitone sharp, under everything from the stove to the switch; what is over it goes up its overtones and leaves out the one that would be home. The needle of the Charge's meter is the pulse of its three phases, a step higher each time, and in phase two a layer rises as its next demand comes. `earth` cuts all of it at the stroke: a bar of nothing, and then a piano.
  demand: { layers: { demand: 0 }, top: true, next: ['pans_explore', 'pans_combat'] },
  pans_explore: { layers: { pans_hum: 0, pans_reeds: 0, pans_brush: 0, pans_pulse: { db: -1, heat: [0.06, 0.4] } }, next: ['pans_combat', 'pans_combat_high'] },
  pans_combat: { layers: { pans_hum: -4, pans_drums: 0, pans_bass: 0, pans_strings: { db: -0.5, heat: [0.1, 0.55] }, pans_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'pans_stinger', on: 'beat', next: ['pans_combat_high', 'pans_explore'] },
  pans_combat_high: { layers: { pans_drums: 1, pans_hi: 0, pans_bass: 0.5, pans_strings: 0.5 }, next: ['pans_combat', 'pans_explore'] },
  charge_1: { layers: { ch1_drums: 0, ch1_low: 0, ch1_top: 0, pans_hi: { db: -2, heat: [0.5, 0.9] } }, hit: 'pans_stinger', top: true, next: ['charge_2'] },
  charge_2: { layers: { ch2_drums: 0, ch2_low: 0, ch2_top: 0, ch2_surge: { db: 0, when: 'surge' } }, next: ['charge_3'] },
  charge_3: { layers: { ch3_drums: 0, ch3_bass: 0, ch3_top: 0 }, next: ['earth', 'pans_explore', 'death'] },
  earth: { layers: { earth: 0 }, on: 'beat', top: true, cut: 0.4, next: ['victory', 'dissolved'] },
  // The minster. A hymn in a slow four, by an organ with nobody at it; when somebody shoots a brass band has it, one man short, and nobody covers for him. The Crown is the same tune as a coronation march: two trumpets in phase one, no trumpets in two, no brass in three. `disclaim` lets the last chord sink by a semitone, and that is where the first car's tune was all the time.
  dissolved: { layers: { dissolved: 0 }, top: true, next: ['minster_explore', 'minster_combat'] },
  minster_explore: { layers: { min_low: 0, min_organ: 0, min_drops: 0, min_pulse: { db: -1, heat: [0.06, 0.4] } }, next: ['minster_combat', 'minster_combat_high'] },
  minster_combat: { layers: { min_drums: 0, min_bass: 0, min_brass: { db: -0.5, heat: [0.05, 0.45] }, min_low: -3, min_hi: { db: -1, heat: [0.45, 0.9] } }, hit: 'min_stinger', on: 'beat', next: ['minster_combat_high', 'minster_explore'] },
  minster_combat_high: { layers: { min_drums: 1, min_bass: 0.5, min_brass: 0.5, min_hi: 0 }, next: ['minster_combat', 'minster_explore'] },
  crown_1: { layers: { cr1_drums: 0, cr1_low: 0, cr1_top: 0, cr1_trumpets: 0, min_hi: { db: -2, heat: [0.5, 0.9] } }, hit: 'min_stinger', top: true, next: ['crown_2'] },
  crown_2: { layers: { cr2_drums: 0, cr2_low: 0, cr2_top: 0, min_hi: { db: -2, heat: [0.5, 0.9] } }, next: ['crown_3'] },
  crown_3: { layers: { cr3_drums: 0, cr3_bass: 0, cr3_top: 0 }, next: ['disclaim', 'minster_explore', 'death'] },
  disclaim: { layers: { disclaim: 0 }, on: 'beat', top: true, cut: 1.2, next: ['victory'] },
  victory: { layers: {}, cue: 'victory', on: 'beat', cut: 0.6 },
  death: { layers: {}, cue: 'death', on: 'now', cut: 0.5 },
};
