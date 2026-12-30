import { describe, it, expect } from 'vitest'; import { keepFiles, net, ours, reliableFetch } from '../src/core/net.js';
const fast = { waits: [1, 1, 1], tick: 10 }, ok = (t = 'salt') => new Response(t);
describe('downloads', () => {
  it('tries again after a server error or a lost connection', async () => {
    let n = 0; const f = reliableFetch(async () => { n++; if (n === 1) return new Response('', { status: 503 }); if (n === 2) throw new TypeError('lost'); return ok(); }, fast);
    expect(await (await f('assets/a.webp')).text()).toBe('salt'); expect(n).toBe(3);
  });
  it('gives up on a request that goes quiet and asks again', async () => {
    const keep = net.idleMs; net.idleMs = 60; let n = 0;
    try { const f = reliableFetch((u, { signal }) => (++n > 1 ? Promise.resolve(ok()) : new Promise((_, no) => signal.addEventListener('abort', () => no(new Error('aborted'))))), fast); expect((await f('assets/a.webp')).ok).toBe(true); expect(n).toBe(2); } finally { net.idleMs = keep; }
  });
  it('leaves a slow download alone while bytes keep coming', async () => {
    const keep = net.idleMs; net.idleMs = 80; let n = 0;
    try { const f = reliableFetch(async () => { n++; let i = 0; return new Response(new ReadableStream({ async pull(c) { await new Promise((r) => setTimeout(r, 25)); i++ < 10 ? c.enqueue(new Uint8Array(4)) : c.close(); } })); }, fast); expect((await (await f('assets/a.webp')).arrayBuffer()).byteLength).toBe(40); expect(n).toBe(1); } finally { net.idleMs = keep; }
  });
  it('does not repeat a missing file, and stops after four tries', async () => {
    let n = 0; expect((await reliableFetch(async () => (n++, new Response('', { status: 404 })), fast)('assets/a.webp')).status).toBe(404); expect(n).toBe(1);
    n = 0; await expect(reliableFetch(async () => { n++; throw new TypeError('lost'); }, fast)('assets/x.webp')).rejects.toThrow('x.webp'); expect(n).toBe(4);
  });
  it('asks for the text version of binary files where the host needs it', async () => {
    let asked; const f = reliableFetch(async (u) => ((asked = u), ok('abc')), { ...fast, unpack: async (t) => new TextEncoder().encode(t + '!').buffer }); expect(await (await f('assets/m.glb')).text()).toBe('abc!'); expect(asked).toBe('assets/m.glb.txt');
  });
  it('only handles the game\'s own files', () => { expect(ours('blob:http://x/assets/1')).toBe(false); expect(ours('http://x/assets/a.glb')).toBe(true); expect(ours('/src/a.js')).toBe(false); });
  it('keeps files between visits by what is in them, and drops old copies', async () => {
    const m = new Map(), store = { match: async (k) => m.get(k)?.clone(), put: async (k, r) => void m.set(k, r), keys: async () => [...m.keys()].map((url) => ({ url })), delete: async (q) => m.delete(q.url) }, base = 'http://x/game/'; let n = 0; const real = async (u) => (n++, ok(String(u)));
    const a = keepFiles(real, { store, base, sums: { 'assets/m.glb': 'one', 'assets/n.glb': 'same' } }); await a('assets/m.glb'); await a('assets/n.glb'); expect(await (await a('assets/m.glb')).text()).toBe('assets/m.glb'); expect(n).toBe(2);
    const b = keepFiles(real, { store, base, sums: { 'assets/m.glb': 'two', 'assets/n.glb': 'same' } }); await b('assets/n.glb'); expect(n).toBe(2); await b('assets/m.glb'); expect(n).toBe(3); expect(m.size).toBe(3); await b.tidy(); expect([...m.keys()].sort()).toEqual(['http://x/game/assets/m.glb?v=two', 'http://x/game/assets/n.glb?v=same']);
    await b('assets/unknown.bin'); await b('assets/unknown.bin'); expect(n).toBe(5);
  });
});
