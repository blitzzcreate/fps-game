// Things the Auditor leaves on the deck: burning patches of slag, and bundles of ingots that serve as cover for a while.
import { Object3D, Vector3 } from 'three';
import { DECK } from './arena.js';

/** Burning patches. Standing in one hurts a few times a second; being up on a mould, or jumping, does not. */
export class Embers {
  constructor(b) { this.b = b; this.list = []; this.tick = 0; }
  add(x, z, r = 1.2, life = 3.5) { if (Math.abs(x) > 7.6 || Math.abs(z) > 31.6) return; const e = { x, z, r, life }; this.list.push(e); e.fx = this.b.ctx.fx.spawn('fire_patch', { pos: this.b.arena.world(x, 0.03, z), normal: new Vector3(0, 1, 0), radius: r, life, platform: this.b.arena.G }); }
  /** Is a point in the fire? */
  at(x, z, pad = 0) { return this.list.some((e) => Math.hypot(x - e.x, z - e.z) < e.r + pad); }
  update(dt) {
    if (!this.list.length) return; for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i].life -= dt) <= 0) { this.list[i].fx?.stop?.(); this.list.splice(i, 1); }
    this.tick -= dt; if (this.tick > 0) return; const A = this.b.arena, l = A.player(); if (l.y - DECK > 0.5 || l.y < DECK - 0.3 || !this.at(l.x, l.z, 0.1)) return; this.tick = 0.4; A.strike(6, { dir: new Vector3(0, 1, 0), weapon: 'auditor_pour', type: 'fire', point: this.b.ctx.player.body.pos });
  }
  clear() { for (const e of this.list) e.fx?.stop?.(); this.list.length = 0; }
}

/** Half extents of a bundle lying on the deck. */ export const BUNDLE = { x: 0.82, y: 0.55, z: 0.58 };
const POOL = 5, KEEP = 4;
/** Ingot bundles: carried by the magnet, dropped, solid for `life` seconds, then they fall apart. */
export class Bundles {
  constructor(b) { this.b = b; this.list = []; }
  init() {
    const P = this.b.arena.G, art = this.b.rig.spare?.BUNDLE;
    for (let i = 0; i < POOL; i++) { const node = art ? art.clone(true) : new Object3D(); node.name = `auditor_bundle_${i}`; node.position.set(0, 0, 0); node.visible = false; P.object3D.add(node); const col = P.addCollider({ name: `auditor_ingots_${i}`, kind: 'ingot', c: [0, 0, 0], s: [BUNDLE.x * 2, BUNDLE.y * 2, BUNDLE.z * 2], tags: ['dynamic'], enabled: false }); this.list.push({ node, col, state: 'free', t: 0, x: 0, z: 0 }); }
  }
  /** A bundle for the magnet. The oldest one on the deck goes if there are none left. */
  take() { let e = this.list.find((q) => q.state === 'free'); if (!e) { e = this.oldest(); this.crumble(e); } e.state = 'held'; e.node.visible = true; e.node.scale.setScalar(1); return e; }
  oldest() { return this.list.filter((q) => q.state === 'down').sort((a, b) => b.t - a.t)[0]; }
  /** Put it at a place in the air (car coordinates, h of its underside). */
  hold(e, x, h, z, tilt = 0) { e.node.position.set(x, DECK + h, z); e.node.rotation.set(tilt, 0, 0); }
  land(e, x, z) { const down = this.list.filter((q) => q.state === 'down'); if (down.length >= KEEP) this.crumble(this.oldest()); e.state = 'down'; e.t = 0; e.x = x; e.z = z; this.hold(e, x, 0, z); e.col.center.set(x, DECK + BUNDLE.y, z); e.col.refresh(); e.col.enabled = true; this.b.arena.G.refreshBounds(); }
  crumble(e) { if (!e || e.state === 'free') return; const p = this.b.arena.world(e.node.position.x, e.node.position.y - DECK + 0.4, e.node.position.z); if (e.state === 'down') { this.b.fx('debris_metal', { pos: p, scale: 1.3, platform: this.b.arena.G }); this.b.fx('dust_puff', { pos: p, scale: 2, platform: this.b.arena.G }); this.b.sound('debris', { pos: p, volume: 0.7 }); } this.free(e); }
  free(e) { e.state = 'free'; e.node.visible = false; e.col.enabled = false; }
  /** Solid ones, as obstacles in the same shape as Arena.moulds. */
  solid() { return this.list.filter((e) => e.state === 'down').map((e) => ({ x: e.x, z: e.z, hx: BUNDLE.x, hz: BUNDLE.z, top: BUNDLE.y * 2 })); }
  update(dt, life) { for (const e of this.list) if (e.state === 'down') { e.t += dt; if (e.t > life - 1.2) e.node.position.x = e.x + Math.sin(e.t * 60) * 0.015; if (e.t > life) this.crumble(e); } }
  clear() { for (const e of this.list) this.free(e); this.b.arena.G.refreshBounds(); }
}

/** Splash screens at both ends of the car: they come up when the fight starts and go down when it is over, so nobody sits it out on the next car. */
export const SCREEN = { z: 31.7, h: 3.4 };
export class Screens {
  constructor(b) { this.b = b; this.on = false; this.k = 0; this.list = []; }
  init() { const P = this.b.arena.G, art = this.b.rig.spare?.SCREEN; for (const s of [1, -1]) { const node = art ? art.clone(true) : new Object3D(); node.name = `auditor_screen_${s > 0 ? 'rear' : 'front'}`; node.rotation.y = s > 0 ? 0 : Math.PI; P.object3D.add(node); const col = P.addCollider({ name: node.name, kind: 'door', surface: 'armor', c: [0, DECK, s * SCREEN.z], s: [15.9, SCREEN.h, 0.16], tags: ['dynamic'], enabled: false }); this.list.push({ s, node, col, y: 0 }); } this._place(); }
  set(on, now = false) { if (on !== this.on && !now) this.b.sound('door_move', { pos: this.b.arena.world(0, 1, SCREEN.z) }); this.on = on; if (now) { this.k = +on; this._place(); } }
  update(dt) { if (this.k === +this.on) return; if (this.on && Math.abs(this.b.arena.player().z) > SCREEN.z - 0.7) return; /* never under somebody's feet, nor with them outside */ this.k = this.on ? Math.min(1, this.k + dt / 1.1) : Math.max(0, this.k - dt / 2); if (this.k === 1) this.b.sound('door_slam', { pos: this.b.arena.world(0, 1, SCREEN.z), volume: 0.7 }); this._place(); }
  _place() { for (const e of this.list) { const y = DECK - (1 - this.k) * (SCREEN.h + 0.1); e.node.visible = this.k > 0; e.node.position.set(0, y, e.s * SCREEN.z); e.col.enabled = this.k > 0; e.col.center.y = y + SCREEN.h / 2; e.col.refresh(); } this.b.arena.G.refreshBounds(); }
}
