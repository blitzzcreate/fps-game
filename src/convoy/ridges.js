// Now and then the convoy runs over a pressure ridge in the salt. The bump travels back through the cars at ground speed:
// each one lurches as its front crawlers climb the ridge and again when the rear ones do. Lamps, cables and the crane load react to it.
export class Ridges {
  constructor(ctx, arts) { this.ctx = ctx; this.arts = arts; this.list = []; this.reset(); }
  reset() { this.list.length = 0; this.wait = 9 + Math.random() * 8; }
  update(dt) {
    const { ctx } = this, v = ctx.convoy.speed; if (dt <= 0 || v < 8 || ctx.game.state !== 'playing') return;
    if ((this.wait -= dt) <= 0) { this.wait = 14 + Math.random() * 16; this.list.push({ z: -190, k: 0.55 + Math.random() * 0.75, side: (Math.random() - 0.5) * 1.6, hit: new Set() }); }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const r = this.list[i]; r.z += v * dt; if (r.z > 130) { this.list.splice(i, 1); continue; }
      for (const a of this.arts) { const P = a.platform; if (!P.enabled || a.vehicle.severed) continue; const half = P.size[2] / 2 - 6; for (const [end, sg] of [['f', -1], ['r', 1]]) { const key = a.id + end; if (r.hit.has(key) || r.z < P.position.z + sg * half) continue; r.hit.add(key); ctx.convoy.jolt(a.id, { heave: 0.1 * r.k, pitch: -sg * 0.006 * r.k, roll: 0.006 * r.k * r.side }); if (ctx.player?.body?.platform === P) ctx.audio?.play?.(end === 'f' ? 'coupler_clank' : 'metal_groan', { platform: P, pos: P.toWorld(P.position.clone().set(r.side * 3, 5, sg * half)), volume: 0.35 * r.k, rate: 0.8 + Math.random() * 0.25 }); } }
    }
  }
}
