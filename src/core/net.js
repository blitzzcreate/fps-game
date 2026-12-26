// Downloads that survive a bad connection. Requests for the game's own files are retried when they fail or go quiet, and counted for the
// loading screen. A request only counts as stuck when nothing at all has arrived for a while, so a slow connection is never cut off.
const RETRY = new Set([408, 425, 429, 500, 502, 503, 504]), WAITS = [500, 1500, 4000], PACKED = /\.(glb|hdr|bin)(?=$|[?#])/;
export const net = { bytes: 0, waiting: 0, retries: 0, last: 0, idleMs: 15000 };
const now = () => performance.now(), pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** True for files that ship with the game (not blob:, data: or other sites). */
export const ours = (url) => !/^(blob|data):/.test(url) && /(^|\/)assets\//.test(url);

/** Wrap a fetch function. unpack: on hosts that refuse binary files, turns the text version of a file back into bytes. */
export function reliableFetch(real, { waits = WAITS, unpack = null, tick = 1000 } = {}) {
  const open = new Set(); let timer = null, beat = 0;
  // A long frame (compiling shaders) holds up the network callbacks too: that is not a quiet network.
  const watch = () => { const t = now(); if (t - beat > tick * 2.5) net.last = t; beat = t; if (t - net.last > net.idleMs) { net.last = t; for (const c of open) c.abort(); } };
  const once = async (url, init) => {
    const c = new AbortController(); if (!open.size) { net.last = beat = now(); timer = setInterval(watch, tick); } open.add(c); net.waiting = open.size; let got = 0;
    try {
      const r = await real(url, { ...init, signal: c.signal }); net.last = now(); if (!r.ok) return r; const parts = [];
      if (r.body) for (const reader = r.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; net.bytes += value.length; net.last = now(); }
      return new Response(new Blob(parts), { status: 200, headers: { 'content-type': r.headers.get('content-type') ?? 'application/octet-stream', 'content-length': String(got) } });
    } catch (e) { net.bytes -= got; throw e; } finally { open.delete(c); net.waiting = open.size; if (!open.size) clearInterval(timer); }
  };
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input.url ?? String(input); if (!ours(url) || (init?.method ?? input.method ?? 'GET') !== 'GET') return real(input, init);
    const packed = unpack && PACKED.test(url), src = packed ? url.replace(PACKED, '.$1.txt') : url, base = { ...init }; delete base.signal;
    for (let i = 0; ; i++) {
      let r = null, err = null; try { r = await once(src, i ? { ...base, cache: 'reload' } : base); } catch (e) { err = e; }
      if (r && (r.ok || !RETRY.has(r.status) || i >= waits.length)) { if (!r.ok || !packed) return r; const b = await unpack(await r.text()); return new Response(b, { status: 200, headers: { 'content-type': 'application/octet-stream', 'content-length': String(b.byteLength) } }); }
      if (err && i >= waits.length) throw new Error(`${src.split('/').pop()} did not arrive`, { cause: err });
      net.retries++; await pause(waits[i]);
    }
  };
}

/** Send every download through reliableFetch: fetch itself, and the images three.js would otherwise load with bare <img> elements. */
export function install(ImageLoader) {
  window.fetch = reliableFetch(window.fetch.bind(window), { unpack: window.__unpack ?? null }); const load = ImageLoader.prototype.load;
  ImageLoader.prototype.load = function (url, onLoad, onProgress, onError) {
    const full = this.path === undefined ? url : this.path + url; if (!ours(full)) return load.call(this, url, onLoad, onProgress, onError);
    window.fetch(full).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`${r.status}`)))).then((b) => { const u = URL.createObjectURL(b), path = this.path; this.path = undefined; load.call(this, u, (img) => { URL.revokeObjectURL(u); onLoad?.(img); }, onProgress, (e) => { URL.revokeObjectURL(u); onError?.(e); }); this.path = path; }).catch((e) => onError?.(e));
  };
}
