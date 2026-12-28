// The repair charge a mender leaves behind: its green lamp springs out of the body, bounces once on the deck and stays there, glowing,
// until someone short of health picks it up. What can be picked up is an ordinary health pickup of the weapons module; this file finds a
// place for it that can be walked to, steers it there, and draws the cell and its glow.
import { CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp } from '../core/math.js';
import { CELL } from './nav.js';

/** In units of a dropped health pickup: 1 is 25 health, one step of the player's own regeneration. */
export const CHARGE = 1;
const MAX = 12, G = 17, /** How long a pickup lies around (weapons/pickups.js); it blinks before it goes. */ LIFE = 45, UP = new Vector3(0, 1, 0), _v = new Vector3(), _w = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), _s = new Vector3();

export class Charges {
  constructor(sys) { this.sys = sys; this.list = []; this.mesh = null; this.t = 0; }
  init() {
    if (this.sys.ctx.headless) return; const at = (g, y) => g.translate(0, y, 0), cage = [at(new CylinderGeometry(0.085, 0.095, 0.05, 10), 0.03), at(new CylinderGeometry(0.095, 0.08, 0.05, 10), 0.31)]; for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; cage.push(new CylinderGeometry(0.009, 0.009, 0.26, 5).translate(Math.sin(a) * 0.082, 0.17, Math.cos(a) * 0.082)); }
    const make = (geo, mat, name) => { const m = new InstancedMesh(geo, mat, MAX); m.name = name; m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.count = 0; this.sys.ctx.scene.add(m); return m; };
    const lamp = new MeshBasicMaterial({ toneMapped: false }); lamp.color.setRGB(0.5, 5, 0.3); this.mesh = [make(new SphereGeometry(0.066, 12, 8).scale(1, 1.75, 1).translate(0, 0.17, 0), lamp, 'charge_lamp'), make(mergeGeometries(cage), new MeshStandardMaterial({ color: 0x24261f, metalness: 0.8, roughness: 0.45 }), 'charge_cage')];
  }
  reset() { for (const c of this.list) c.fx.stop(); this.list.length = 0; this.draw(); }

  // ── where to
  /** The vehicle the charge ends up on: the mender's own, unless the player rides a truck beside it (or it flew over one) and could not walk there. */
  host(P) { const Q = this.sys.player.platform; if (!Q || Q === P || Q.def?.noNav || !Q.enabled || (Q.vehicle?.isCar && P.vehicle?.isCar)) return P; return Q.position.distanceTo(P.position) < (Q.size[2] + P.size[2]) / 2 + 12 ? Q : P; }
  /** The largest connected piece of floor, for when the player is somewhere else. */
  _main(nav) { if (nav._mainAt !== nav.version) { nav._mainAt = nav.version; const n = new Map(), c = nav.comp.human; let best = 0, most = 0; for (let i = 0; i < c.length; i++) if (c[i]) { const k = (n.get(c[i]) ?? 0) + 1; n.set(c[i], k); if (k > most) { most = k; best = c[i]; } } nav._mainComp = best; } return nav._mainComp; }
  /** Nearest floor a person can stand on and walk to, away from slag, hammers, vents and pours. Platform-local. False if there is none at all. */
  spot(P, x, y, z, out) {
    const nav = this.sys.nav(P), me = this.sys.player, f = this.sys.view(P).feet, mine = me.platform === P ? nav.nearest('human', f.x, f.y, f.z, 1.5) : -1, main = this._main(nav), pours = P.markersOf('pour');
    x = clamp(x, -nav.W / 2 + 0.3, nav.W / 2 - 0.3); z = clamp(z, -nav.L / 2 + 0.3, nav.L / 2 - 0.3); const g = nav.floor(x, z, y, 0.5, 14); y = g === g ? g : P.size[1]; const pass = nav.pass.human, comp = nav.comp.human, ix = Math.floor((x - nav.x0) / CELL), iz = Math.floor((z - nav.z0) / CELL);
    for (const want of mine >= 0 && comp[mine] !== main ? [comp[mine], main] : [main]) { let best = -1, bs = 1e9; const R = 24; for (let c = Math.max(0, iz - R); c <= Math.min(nav.nz - 1, iz + R); c++) for (let a = Math.max(0, ix - R); a <= Math.min(nav.nx - 1, ix + R); a++) for (let n = (a + c * nav.nx) * 4, e = n + 4; n < e; n++) {
      if (nav.y[n] !== nav.y[n]) break; if (!pass[n] || comp[n] !== want) continue; const X = nav.cx(a), Z = nav.cz(c); let s = Math.hypot(X - x, Z - z) + Math.abs(nav.y[n] - y) * 1.6; if (s >= bs) continue; s += (nav.cost[n] - 1) * 0.6 + (nav.tight.human[n] ? 0.5 : 0); for (const m of pours) if (Math.hypot(m.pos.x - X, m.pos.z - Z) < (m.def?.r ?? m.r ?? 1.5)) s += 1; if (s < bs) { bs = s; best = n; } }
      if (best >= 0) { nav.nodePos(best, out); return true; } }
    return false;
  }

  // ── the drop
  /** Let the lamp of a robot go, from where it is now. Returns the pickup, or null. */
  drop(r) {
    const { ctx } = this.sys, from = r.centre(new Vector3()), P = this.host(r.platform), to = new Vector3(); let p = null; if (!r.platform.enabled || !ctx.weapons?.pickups?.spawn) return null; P.toLocal(from, _v); if (!this.spot(P, _v.x, _v.y, _v.z, to)) return null; _v.y = Math.max(_v.y, to.y + 0.3); P.toWorld(_v, from);
    const far = Math.hypot(to.x - _v.x, to.z - _v.z), up = clamp(3.4 + far * 0.4, 3.4, 8), T = (up + Math.sqrt(up * up + 2 * G * (_v.y - to.y))) / G; const vel = P.toWorld(to, new Vector3()).sub(from).multiplyScalar(1 / T).setY(up);
    try { p = ctx.weapons.pickups.spawn({ kind: 'health', platform: P, pos: from, vel, amount: CHARGE, look: 'charge' }) ?? null; } catch (e) { console.error('[enemies] the repair charge could not be dropped', e); return null; } if (!p?.pos?.isVector3 || !p.vel?.isVector3) return p;
    if (this.list.length >= MAX) this.list.shift().fx.stop(); this.list.push({ p, P, to, T, t: 0, there: false, fx: this.sys.fx('repair_charge', { pos: from.clone(), platform: P }) }); return p;
  }
  update(dt) {
    this.t += dt; const all = this.sys.ctx.weapons?.pickups?.list; for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i], p = c.p; c.t += dt; if (p.dead || !c.P.enabled || (Array.isArray(all) && !all.includes(p))) { c.fx.stop(); this.list.splice(i, 1); continue; }
      if (c.lift && !(p.pull > 0) && this.spot(c.P, p.pos.x, p.pos.y, p.pos.z, c.to)) { c.there = false; c.t = 0; c.T = 0.35; } // was on its way to the player, who left
      if (!c.there && !(p.pull > 0)) this._steer(c, dt); if (!c.there || p.pull > 0 || c.lift) { c.lift = p.pull > 0; c.fx.set({ pos: c.P.toWorld(_v.set(p.pos.x, p.pos.y + 0.17, p.pos.z), _w) }); }
    } this.draw();
  }
  /** The pickup does its own falling and bouncing. This keeps it on course, over whatever is in between, until it lies where it should. */
  _steer(c, dt) {
    const { p, to } = c, dx = to.x - p.pos.x, dz = to.z - p.pos.z, d = Math.hypot(dx, dz), k = 1 / Math.max(dt, c.T - c.t); if (p.pos.y < to.y - 0.02 && p.vel.y <= 0 && d < 0.3 || c.t > c.T + 3) { p.pos.copy(to); p.vel.set(0, 0, 0); p.rest = true; } // never lost, whatever it hit
    if (p.rest) { if (d < 0.1 && Math.abs(p.pos.y - to.y) < 0.15) { c.there = true; return; } p.rest = false; p.vel.y = 3; }
    if (d < 1e-3) { p.vel.x = p.vel.z = 0; return; } const sp = Math.min(d * k, 30), y = p.vel.y; c.P.dirToWorld(_v.set(dx / d, 0, dz / d), _w); p.vel.set(_w.x * sp, y, _w.z * sp);
  }

  // ── looks
  blink(p) { return p.age > LIFE - 3 && Math.sin(p.age * 18) < 0; }
  draw() {
    if (!this.mesh) return; let n = 0; for (const { p, P } of this.list) { if (this.blink(p) || !P.object3D.visible) continue; const pull = p.pull > 0 ? 1 : 0; _v.copy(p.pos); if (p.rest) _v.y += 0.03 + 0.02 * Math.sin(this.t * 2.4 + p.yaw); _m.compose(_v, _q.setFromAxisAngle(UP, p.yaw + this.t * (p.rest ? 0.9 : 5)), _s.setScalar(pull ? p.scale ?? 1 : 1)).premultiply(P.matrix); for (const m of this.mesh) m.setMatrixAt(n, _m); n++; }
    if (!n && this.sys.rigs.hot) { for (const m of this.mesh) m.setMatrixAt(0, _m.makeTranslation(0, -400, 0)); n = 1; } // drawn once under the menu, so that its shaders are ready
    for (const m of this.mesh) { m.count = n; if (n) m.instanceMatrix.needsUpdate = true; }
  }
}
