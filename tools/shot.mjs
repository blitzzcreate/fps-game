// Headless screenshots through the shared dev server (started on demand). Holds a machine-wide slot while rendering.
//   node tools/shot.mjs model <file.glb[,more.glb]> <out.png> [--view "yaw,pitch[,zoom[,x,y,z]];..."] [--pose '{"node":[rx,ry,rz]}'] [--hide a,b] [--elev 7]
//   node tools/shot.mjs page  </path?query>         <out.png> [--wait "js expr"] [--eval "js; may be async, runs after ready"] [--shots N --every "js between shots"]
// Common: --w 1280 --h 720 --timeout 60 --logs (print page console) --scale 1
// yaw 0 looks at the +Z side (rear), 180 at the -Z side (front), 90 at the +X side. Pitch is degrees above the horizon.
import { createRequire } from 'node:module'; import { spawn, execSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
if (!process.env.HP_LOCKED) { const c = spawn(path.join(here, 'lock.sh'), [process.execPath, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, HP_LOCKED: '1' } }); c.on('exit', (x) => process.exit(x ?? 1)); await new Promise(() => {}); }
const argv = process.argv.slice(2), opt = { w: 1280, h: 720, timeout: 60, scale: 1 }, pos = []; for (let i = 0; i < argv.length; i++) { if (argv[i].startsWith('--')) { const k = argv[i].slice(2); if (k === 'logs') opt.logs = true; else opt[k] = argv[++i]; } else pos.push(argv[i]); }
const PORT = process.env.HP_PORT ?? 5173, base = `http://127.0.0.1:${PORT}`; const up = async () => { try { return (await fetch(base + '/dev/model.html', { signal: AbortSignal.timeout(4000) })).ok; } catch { return false; } };
if (!(await up())) { spawn('npx', ['vite', '--port', PORT], { cwd: root, detached: true, stdio: ['ignore', fs.openSync('/tmp/hp-vite.log', 'a'), fs.openSync('/tmp/hp-vite.log', 'a')] }).unref(); for (let i = 0; i < 60 && !(await up()); i++) await new Promise((r) => setTimeout(r, 300)); }
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch { pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright'); }
export const GL_ARGS = ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-webgl', '--autoplay-policy=no-user-gesture-required', '--mute-audio'];
const [mode, target, out] = pos; const b = await pw.chromium.launch({ args: GL_ARGS }); let code = 0;
try {
  const p = await b.newPage({ viewport: { width: +opt.w, height: +opt.h }, deviceScaleFactor: +opt.scale }); const errs = [];
  p.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource/.test(t)) errs.push(t); if (opt.logs) console.log(`[${m.type()}]`, t); }); p.on('pageerror', (e) => errs.push(e.stack?.split('\n').slice(0, 4).join('\n') ?? e.message)); p.on('requestfailed', (q) => opt.logs && console.log('[failed]', q.url()));
  let url; if (mode === 'model') { const m = target.split(',').map((f) => (fs.existsSync(f) && path.isAbsolute(f) ? f : f.replace(/^.*public\/assets\/models\//, ''))).join(','); url = `${base}/dev/model.html?shot&m=${encodeURIComponent(m)}` + ['view', 'pose', 'hide', 'exp', 'hdri', 'floor', 'elev'].filter((k) => opt[k] !== undefined).map((k) => `&${k}=${encodeURIComponent(opt[k])}`).join(''); } else url = base + target;
  await p.goto(url, { timeout: opt.timeout * 1000 }); let fatal = false; p.on('pageerror', () => setTimeout(() => (fatal = true), 700)); const end = Date.now() + opt.timeout * 1000; // give up early if a module failed to load
  while (!(await p.evaluate(`!!(${opt.wait ?? 'window.__ready === true'})`).catch(() => false))) { if (fatal || errs.length && !(await p.evaluate('!!window.__booting').catch(() => false)) && (fatal ||= true) || Date.now() > end) throw new Error('page never became ready' + (errs.length ? ':\n' + errs.join('\n') : '')); await new Promise((r) => setTimeout(r, 120)); }
  if (opt.eval) { const v = await p.evaluate(`(async()=>{${opt.eval}})()`); if (v !== undefined) console.log('eval →', typeof v === 'string' ? v : JSON.stringify(v)); }
  const n = +(opt.shots ?? 1); for (let i = 0; i < n; i++) { if (i && opt.every) await p.evaluate(`(async()=>{${opt.every}})()`); if (out && out !== '-') { const f = n > 1 ? out.replace(/(\.\w+)$/, `_${i}$1`) : out; await p.screenshot({ path: f, timeout: opt.timeout * 1000 }); console.log('saved', f); } }
  if (mode === 'model') console.log('info', JSON.stringify(await p.evaluate('window.__info'))); if (errs.length) { console.log('PAGE ERRORS:\n' + errs.slice(0, 8).join('\n')); code = 2; }
} catch (e) { console.error(String(e.message ?? e).slice(0, 1500)); code = 1; } finally { await b.close(); } process.exit(code);
