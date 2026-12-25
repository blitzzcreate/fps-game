// Visits a list of spots in one browser session and saves a screenshot of each, with render cost. For judging the integrated game.
//   node tools/tour.mjs <outDir> [--only name,name] [--query "real=all"] [--w 1280 --h 720] [--sheet cols]
import { createRequire } from 'node:module'; import { spawn, execSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
if (!process.env.HP_LOCKED) { const c = spawn(path.join(here, 'lock.sh'), [process.execPath, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, HP_LOCKED: '1' } }); c.on('exit', (x) => process.exit(x ?? 1)); await new Promise(() => {}); }
const a = process.argv.slice(2), opt = { w: 1280, h: 720, query: 'real=all' }, pos = []; for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? (opt[a[i].slice(2)] = a[++i]) : pos.push(a[i]);
const out = pos[0] ?? '/tmp/tour'; fs.mkdirSync(out, { recursive: true });
/** at: platform:marker, or cam: [from, to, fov] for a free camera. js runs before drawing. */
export const SPOTS = [
  { name: 'tail_start', at: ['tail', 'player_start', 0, 0] }, { name: 'tail_corridor', at: ['tail', [-2.45, 7, 14.4], 0, 0] }, { name: 'tail_mid', at: ['tail', 'cp_tail_mid', 0, -4] }, { name: 'tail_gap', at: ['tail', [0, 7, -1.6], 0, -14] },
  { name: 'refinery_door', at: ['refinery', 'cp_refinery', 0, 0] }, { name: 'refinery_tanks', at: ['refinery', [0.6, 7, 19], 0, 6] }, { name: 'refinery_arena', at: ['refinery', 'cp_refinery_mid', 8, 0] }, { name: 'refinery_catwalk', at: ['refinery', [5.8, 10.4, 1], 12, -14] },
  { name: 'side_view', at: ['refinery', [6.2, 7, -21], -90, -12] }, { name: 'crane_start', at: ['crane', 'cp_crane', 18, 2] }, { name: 'crane_mid', at: ['crane', 'cp_crane_mid', 0, 3] }, { name: 'gundeck_start', at: ['gundeck', 'cp_gundeck', 0, 0] }, { name: 'gundeck_mid', at: ['gundeck', 'cp_boss', 20, 2] }, { name: 'gundeck_left', at: ['gundeck', [-4, 7, 0], 90, 2] },
  { name: 'ext_flank', cam: [[-46, 9, 60], [0, 7, -10], 42] }, { name: 'ext_front', cam: [[-26, 2.2, -215], [0, 11, -150], 46] }, { name: 'ext_high', cam: [[60, 48, 130], [0, 4, -20], 48] }, { name: 'ext_ground', cam: [[13, 0.7, 30], [4, 5, -60], 60] },
];
const PORT = process.env.HP_PORT ?? 5173; let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
const b = await pw.chromium.launch({ args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }); let code = 0;
try {
  const p = await b.newPage({ viewport: { width: +opt.w, height: +opt.h } }); const errs = []; p.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text())); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${PORT}/dev/play.html?shot&play&${opt.query}`, { timeout: 60000 }); await p.waitForFunction('window.__ready === true', null, { timeout: 120000, polling: 200 });
  const only = opt.only?.split(','), files = [];
  for (const s of SPOTS.filter((x) => !only || only.includes(x.name))) {
    const st = await p.evaluate(async (s) => { const g = window.__game, c = g.ctx; g.setCinematic(false); if (s.at) { c.cameraRig.release({ blend: 0 }); g.teleport(...s.at); } else { const V = THREE.Vector3; c.cameraRig.override((dt, o) => { c.cameraRig.lookAt(o, new V(...s.cam[0]), new V(...s.cam[1])); o.fov = s.cam[2]; }); } if (s.js) await (0, eval)(`(async()=>{${s.js}})()`); g.step(40); g.draw(); return c.render.stats?.() ?? {}; }, s);
    const f = path.join(out, `${s.name}.png`); await p.screenshot({ path: f, timeout: 60000 }); files.push(f); console.log(s.name.padEnd(18), JSON.stringify(st));
  }
  console.log('modules', JSON.stringify(await p.evaluate('window.__game.using'))); if (errs.length) { console.log('PAGE ERRORS\n' + [...new Set(errs)].slice(0, 12).join('\n')); code = 2; }
  if (opt.sheet) { const S = path.join(out, 'sheet.jpg'); execSync(`montage ${files.join(' ')} -resize 640x360 -tile ${opt.sheet}x -geometry +4+4 ${S}`); console.log('sheet', S); }
} catch (e) { console.error(String(e.message ?? e).slice(0, 1200)); code = 1; } finally { await b.close(); } process.exit(code);
