// Boot the whole game in Node: no canvas, no audio, real models read from disk.
import fs from 'node:fs/promises'; import path from 'node:path'; import { Game } from '../src/core/game.js';
const root = path.resolve(import.meta.dirname, '../public/assets');
export const reader = async (p) => { const b = await fs.readFile(path.join(root, p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
/** real: comma list of modules to run for real ("enemies,player"); everything else uses its stub. */
export async function bootHeadless(real = '', { models = true } = {}) { const g = new Game({ headless: true, params: new URLSearchParams({ real }), reader: models ? reader : null }); await g.boot(); return g; }
/** Collect console.error calls during fn; tests should end with none. */
export async function errorsDuring(fn) { const out = [], o = console.error; console.error = (...a) => out.push(a.map(String).join(' ')); try { await fn(); } finally { console.error = o; } return out; }
