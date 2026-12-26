// Build step: join the hundreds of small sound files into a few packs, so a page load is a handful of requests.
// Writes assets/audio/packs.json: {packs:[file], files:{"sfx/x.mp3":[pack, offset, length]}}. src/audio/bank.js reads it.
import fs from 'node:fs'; import path from 'node:path';
const LATE = /^(boss_|exp_boss|battery_|lance_|harpoon_|raider_|storm_|thunder)/; // needed only from the crane car on, see src/audio/defs.js
const CHAR = /^(stoker_|thumper_|mender_|auditor_|slag_|ladle_move|ladle_pour|press_|foundry_|ash_wind|ember_|fire_loop|burn_hurt|brake_lever|brake_squeal|train_pass|step_char|imp_char)/; // part two
const STORE = /^(riveter_|notice_|splicer_|ladle_(start|loop|stop|tank))/; // guns from the company store
const CHAR_VOICE = /^(auditor_|pa_vesper|lark_(brakes_dead|vesper_|crossing|menders|board2|slag|stokers|thumpers|door2|press|foundry_|casthouse|auditor|win2_|brake|hurt_fire|respawn_3))/;
export function packAudio(out) {
  const dir = path.join(out, 'assets/audio'); if (!fs.existsSync(dir)) return null; const groups = { 'sfx.bin': [], 'sfx-late.bin': [], 'sfx-char.bin': [], 'sfx-store.bin': [], 'voice.bin': [], 'voice-char.bin': [] };
  for (const sub of ['sfx', 'voice']) { const d = path.join(dir, sub); if (!fs.existsSync(d)) continue; for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.mp3')).sort()) groups[sub === 'voice' ? (CHAR_VOICE.test(f) ? 'voice-char.bin' : 'voice.bin') : CHAR.test(f) ? 'sfx-char.bin' : LATE.test(f) ? 'sfx-late.bin' : STORE.test(f) ? 'sfx-store.bin' : 'sfx.bin'].push(`${sub}/${f}`); }
  const packs = Object.keys(groups).filter((k) => groups[k].length), files = {}; let bytes = 0;
  packs.forEach((name, i) => { const parts = []; let at = 0; for (const f of groups[name]) { const b = fs.readFileSync(path.join(dir, f)); files[f] = [i, at, b.length]; parts.push(b); at += b.length; } fs.writeFileSync(path.join(dir, name), Buffer.concat(parts)); bytes += at; });
  for (const f of Object.keys(files)) fs.rmSync(path.join(dir, f)); fs.writeFileSync(path.join(dir, 'packs.json'), JSON.stringify({ packs, files })); return { packs, count: Object.keys(files).length, bytes };
}
