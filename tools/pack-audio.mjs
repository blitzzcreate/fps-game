// Build step: join the hundreds of small sound files into a few packs, so a page load is a handful of requests.
// Writes assets/audio/packs.json: {packs:[file], files:{"sfx/x.mp3":[pack, offset, length]}}. src/audio/bank.js reads it.
import fs from 'node:fs'; import path from 'node:path';
const LATE = /^(boss_|exp_boss|battery_|lance_|harpoon_|raider_|storm_|thunder)/; // needed only from the crane car on, see src/audio/defs.js
const CHAR = /^(stoker_|thumper_|mender_|auditor_|slag_|ladle_move|ladle_pour|press_|foundry_|ash_wind|ember_|fire_loop|burn_hurt|brake_lever|brake_squeal|train_pass|step_char|imp_char)/; // part two
const STORE = /^(riveter_|notice_|splicer_|ladle_(start|loop|stop|tank))/; // guns from the company store
const CHAR_VOICE = /^(auditor_|pa_vesper|lark_(brakes_dead|vesper_|crossing|menders|board2|slag|stokers|thumpers|door2|press|foundry_|casthouse|auditor|win2_|brake|hurt_fire|respawn_3))/;
const YARD = /^(wagon_|tanker_|points_|signal_|live_|shock_|step_gravel|step_concrete|imp_gravel|imp_concrete|gate_move|yard_|pointsman_|coupler_(step|winch|throw|hook|chain|die)|dispatch_|matins_|master_lever)/; // part three
const YARD_VOICE = /^(dispatch_|pa_terminus|lark_(matins_|yard|wagons|points|couplers|sorting_|live|depot_clear|tower|dispatch|win3_|master\.|hurt_wagon|hurt_live|hooked|respawn_4))/;
const TOWN = /^(town_|ropeway_|bucket_|plate_ping|salt_|cable_|panel_|shutter_|curfew_|brine_|scald_|steam_column|boiler_|safety_valve|whistle_|works_whistle|step_paving|step_plaster|step_wood|imp_paving|imp_plaster|imp_wood|lineman_|bailiff_|paymaster_|coin_spill)/; // part four
const TOWN_VOICE = /^(office_|lark_(breakfast|office_|buckets|drop_|ropeway|linemen|bailiffs|rows_|works|square|paymaster|boilers|win4_|whistle|hurt_brine|hurt_steam|hurt_salt|respawn_5))/;
const OFFICE = /^(hoist_|brake_ping|brake_release|lift_|weight_|paternoster_|stack_|tube_|office_|clock_|clocks_|step_marble|step_lino|step_carpet|imp_marble|imp_lino|imp_carpet|imp_paper|hall_door|revolving_|blinds_|usher_|registrar_|chairman_|gavel)/; // part five
const OFFICE_VOICE = /^(chair_|office_(meeting|hq_)|lark_(hq_|chairman|win5_|gavel))/; // asked before TOWN_VOICE, which takes every other line of Head Office
const PIT = /^(cage_|shaft_|pit_|roof_|prop_|fall_slump|fall_cut|subside|belt_|flaps|breaker_|main_|lamp_|step_rocksalt|step_rubble|step_belt|imp_rocksalt|imp_rubble|imp_belt|shotfirer_|stick_burst|hewer_|numberone_|bell_wire)/; // part six
const PIT_VOICE = /^(pit_|office_pit|lark_(pit_|numberone|win6_|bell|hurt_roof|hurt_breaker|respawn_6))/; // asked first, as TOWN_VOICE takes every other line of Head Office
export function packAudio(out) {
  const dir = path.join(out, 'assets/audio'); if (!fs.existsSync(dir)) return null; const groups = { 'sfx.bin': [], 'sfx-late.bin': [], 'sfx-char.bin': [], 'sfx-store.bin': [], 'sfx-yard.bin': [], 'sfx-town.bin': [], 'sfx-office.bin': [], 'sfx-pit.bin': [], 'voice.bin': [], 'voice-char.bin': [], 'voice-yard.bin': [], 'voice-town.bin': [], 'voice-office.bin': [], 'voice-pit.bin': [] };
  for (const sub of ['sfx', 'voice']) { const d = path.join(dir, sub); if (!fs.existsSync(d)) continue; for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.mp3')).sort()) groups[sub === 'voice' ? (PIT_VOICE.test(f) ? 'voice-pit.bin' : OFFICE_VOICE.test(f) ? 'voice-office.bin' : TOWN_VOICE.test(f) ? 'voice-town.bin' : YARD_VOICE.test(f) ? 'voice-yard.bin' : CHAR_VOICE.test(f) ? 'voice-char.bin' : 'voice.bin') : PIT.test(f) ? 'sfx-pit.bin' : OFFICE.test(f) ? 'sfx-office.bin' : TOWN.test(f) ? 'sfx-town.bin' : YARD.test(f) ? 'sfx-yard.bin' : CHAR.test(f) ? 'sfx-char.bin' : LATE.test(f) ? 'sfx-late.bin' : STORE.test(f) ? 'sfx-store.bin' : 'sfx.bin'].push(`${sub}/${f}`); }
  const packs = Object.keys(groups).filter((k) => groups[k].length), files = {}; let bytes = 0;
  packs.forEach((name, i) => { const parts = []; let at = 0; for (const f of groups[name]) { const b = fs.readFileSync(path.join(dir, f)); files[f] = [i, at, b.length]; parts.push(b); at += b.length; } fs.writeFileSync(path.join(dir, name), Buffer.concat(parts)); bytes += at; });
  for (const f of Object.keys(files)) fs.rmSync(path.join(dir, f)); fs.writeFileSync(path.join(dir, 'packs.json'), JSON.stringify({ packs, files })); return { packs, count: Object.keys(files).length, bytes };
}
