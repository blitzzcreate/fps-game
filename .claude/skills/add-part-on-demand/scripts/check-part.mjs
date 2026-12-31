// Is part N registered everywhere? node .claude/skills/add-part-on-demand/scripts/check-part.mjs N [repo root]
// tests/parts.test.js stays green for most of what this finds. Reads the sources, plays nothing.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const n = Number(process.argv[2]), root = path.resolve(process.argv[3] ?? '.');
if (!(n > 1)) { console.error('usage: check-part.mjs <part number, 2 or more> [repo root]'); process.exit(2); }
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8'), P = await import(pathToFileURL(path.join(root, 'src/core/parts.js')));
const parts = read('src/core/parts.js'), art = read('src/convoy/index.js'), test = read('tests/parts.test.js');
let bad = 0;
const say = (ok, what, found, hint) => { if (!ok) bad++; console.log(ok ? `ok      ${what}: ${found}` : `MISSING ${what}: ${hint}`); }, note = (s) => console.log(`look at ${s}`);

// src/core/parts.js
const models = fs.readdirSync(path.join(root, 'public/assets/models'), { recursive: true }).filter((f) => f.endsWith('.glb')).map((f) => f.replace(/\.glb$/, '').replaceAll('\\', '/'));
const mine = models.filter((f) => P.partsOf(f)?.includes(n)), only = mine.filter((f) => P.partsOf(f).length === 1);
say(only.length, 'FILES', `${only.length} models of its own`, `no model belongs to part ${n} alone`);
if (mine.length > only.length) note(`shared models: ${mine.filter((f) => !only.includes(f)).join(', ')}`);
say(P.LAST >= n, 'LAST', P.LAST, `${P.LAST}, must be at least ${n}, or ?parts=all, ?shot and most tests never build the part`);
const boss = Object.keys(P.BOSSES).find((k) => P.BOSSES[k] === n);
say(boss, 'BOSSES', boss, 'its boss is awake from the start and asks for models too early');
const base = P.withBase([n]).filter((x) => x !== n);
note(`UNDER: stands on ${base.length ? `part ${base}` : 'nothing. Right only if nothing of it stands in the town (4)'}`);
const stage = [...(parts.match(/const STAGE = \{([\s\S]*?)\n\};/)?.[1] ?? '').matchAll(/(\w+): \[([\d, ]+)\]/g)].map(([, id, l]) => [id, l.split(',').map(Number)]);
const show = (e) => (e ? `${e[0]} [${e[1]}]` : 'nothing'), first = stage.findIndex(([, l]) => l.length === 1 && l[0] === n), bridge = stage[first - 1];
say(first >= 0, 'STAGE, first beat', stage[first]?.[0], `no beat is [${n}]`);
if (first >= 0) say(bridge?.[1].includes(n), 'STAGE, bridge to it', show(bridge), `the entry before "${stage[first][0]}" is ${show(bridge)}, without ${n}`);
if (P.LAST === n) say(stage.at(-1)?.[1].includes(n), 'STAGE, last entry', show(stage.at(-1)), `${show(stage.at(-1))} still ends on an earlier part`);

// src/convoy/index.js
const row = art.match(/const own = \{(.*)\};/)?.[1].match(new RegExp(`\\b${n}: \\[([^\\]]*)\\]`))?.[1].split(',').map((s) => s.trim()).filter(Boolean) ?? [];
say(row.length, 'own', row.join(', '), 'its modules are never put to sleep, woken or built');
const reset = art.slice(art.search(/^ {4}reset\(\) \{/m)), late = art.match(/ctx\.parts\?\.lazy && \[([^\]]*)\]\.includes\(m\)/)?.[1] ?? '';
for (const m of row) { say(art.includes(`${m}.update(dt)`), 'ticked', m, `no ${m}.update(dt)`); if (!reset.includes(`${m}.reset()`)) note(`${m}: no ${m}.reset(). Right only if it keeps nothing between runs or is put back another way`); }
note(`reset once more after a lazy build: ${late}. A module of part ${n} belongs there if its reset() needs what build() made`);

// tests/parts.test.js
if (boss) say(new RegExp(`\\b${boss}: '\\w+'`).test(test), 'tests/parts.test.js, boss', boss, `add "${boss}" to the map from boss to beat`);
for (const [id] of stage.filter(([, l]) => l.length > 1 && l.includes(n))) say(new RegExp(`for \\(const id of \\[[^\\]]*'${id}'`).test(test), 'tests/parts.test.js, bridge', id, `add "${id}" to the list of bridges`);
console.log(bad ? `${bad} missing` : 'all there'); process.exit(bad ? 1 : 0);
