// The yard's own hazards (train 3, the Terminus): points, the wagons that roll through them, and live rail.
// This is the skeleton the lead laid down: the points keep their state, nothing rolls and nothing is live yet. The contract is section 15 of docs/ARCHITECTURE.md.
export class Yard {
  constructor(ctx, arts) {
    this.ctx = ctx; this.arts = arts; const pts = (this.pts = new Map());
    for (const a of arts) for (const d of a.platform.def.points ?? []) pts.set(`${a.platform.id}/${d.id}`, { ...d, platform: a.platform.id, state: d.set ?? 0, locked: false });
    const points = (this.points = {
      list: [...pts.values()], get: (id, name) => pts.get(`${id}/${name}`) ?? null, state: (id, name) => pts.get(`${id}/${name}`)?.state ?? 0,
      set: (id, name, state, by = 'script') => { const p = pts.get(`${id}/${name}`); if (!p || p.state === state || (p.locked && by !== 'script')) return false; p.state = state; ctx.events.emit('points:throw', { platform: id, id: name, state, by }); return true; },
      toggle: (id, name, by) => points.set(id, name, 1 - points.state(id, name), by), lock: (id, name, on = true) => { const p = pts.get(`${id}/${name}`); if (p) p.locked = !!on; },
    });
    this.wagons = { list: [], setActive() {}, send: () => null, clear() {} };
    this.live = { setActive() {}, zones: () => [], state: () => ({ phase: 'off', t: 0 }) };
  }
  build() {}
  update() {}
  reset() { for (const p of this.pts.values()) { p.state = p.set ?? 0; p.locked = false; } }
}
