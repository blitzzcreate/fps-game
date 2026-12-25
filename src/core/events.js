// Synchronous event bus. Event names and payloads are listed in docs/ARCHITECTURE.md.
export class Events {
  constructor() { this.map = new Map(); }
  on(name, fn) { let s = this.map.get(name); if (!s) this.map.set(name, (s = new Set())); s.add(fn); return () => s.delete(fn); }
  once(name, fn) { const off = this.on(name, (p) => { off(); fn(p); }); return off; }
  emit(name, payload = {}) {
    const s = this.map.get(name);
    if (s) for (const fn of [...s]) { try { fn(payload); } catch (e) { console.error(`[events] handler for "${name}" threw`, e); } }
    if (this.tap) this.tap(name, payload);
  }
  clear() { this.map.clear(); }
}
