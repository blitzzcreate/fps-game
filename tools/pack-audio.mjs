// Build step: join the hundreds of small sound files into a few packs, so a page load is a handful of requests.
// Writes assets/audio/packs.json: {packs:[file], files:{"sfx/x.mp3":[pack, offset, length]}}. src/audio/bank.js reads it.
import fs from 'node:fs'; import path from 'node:path';
const LATE = /^(boss_|exp_boss|battery_|lance_|harpoon_|raider_|storm_|thunder)/; // needed only from the crane car on, see src/audio/defs.js
const CHAR = /^(stoker_|thumper_|mender_|auditor_|slag_|ladle_move|ladle_pour|press_|foundry_|ash_wind|ember_|fire_loop|burn_hurt|brake_lever|brake_squeal|train_pass|step_char|imp_char)/; // part two
const STORE = /^(riveter_|notice_|splicer_|ladle_(start|loop|stop|tank))/; // guns from the company store
const CHAR_VOICE = /^(auditor_|pa_vesper|lark_(brakes_dead|vesper_|crossing|menders|board2|slag|stokers|thumpers|door2|press|foundry_|casthouse|auditor|win2_|brake|hurt_fire|respawn_3))/;
const YARD = /^(wagon_|tanker_|points_|signal_|live_|shock_|step_gravel|step_concrete|imp_gravel|imp_concrete|gate_move|yard_|pointsman_|coupler_(step|winch|throw|hook|chain|die)|dispatch_|matins_|master_lever)/; // part three
const YARD_VOICE = /^(dispatch_|pa_terminus|lark_(matins_|yard|wagons|points|couplers|sorting_|live|depot_clear|tower|dispatch|win3_|master\.|hurt_wagon|hurt_live|hooked|respawn_4))/;
export function packAudio(out) {
  const dir = path.join(out, 'assets/audio'); if (!fs.existsSync(dir)) return null; const groups = { 'sfx.bin': [], 'sfx-late.bin': [], 'sfx-char.bin': [], 'sfx-store.bin': [], 'sfx-yard.bin': [], 'voice.bin': [], 'voice-char.bin': [], 'voice-yard.bin': [] };
  for (const sub of ['sfx', 'voice']) { const d = path.join(dir, sub); if (!fs.existsSync(d)) continue; for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.mp3')).sort()) groups[sub === 'voice' ? (YARD_VOICE.test(f) ? 'voice-yard.bin' : CHAR_VOICE.test(f) ? 'voice-char.bin' : 'voice.bin') : YARD.test(f) ? 'sfx-yard.bin' : CHAR.test(f) ? 'sfx-char.bin' : LATE.test(f) ? 'sfx-late.bin' : STORE.test(f) ? 'sfx-store.bin' : 'sfx.bin'].push(`${sub}/${f}`); }
  const packs = Object.keys(groups).filter((k) => groups[k].length), files = {}; let bytes = 0;
  packs.forEach((name, i) => { const parts = []; let at = 0; for (const f of groups[name]) { const b = fs.readFileSync(path.join(dir, f)); files[f] = [i, at, b.length]; parts.push(b); at += b.length; } fs.writeFileSync(path.join(dir, name), Buffer.concat(parts)); bytes += at; });
  for (const f of Object.keys(files)) fs.rmSync(path.join(dir, f)); fs.writeFileSync(path.join(dir, 'packs.json'), JSON.stringify({ packs, files })); return { packs, count: Object.keys(files).length, bytes };
}
