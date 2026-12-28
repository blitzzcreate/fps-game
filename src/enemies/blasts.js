// The pit's explosives as things: charges that a shotfirer has clamped to a roof prop. One blinks red for a moment and a half and then the prop goes, unless somebody shoots it off first: then it drops and goes off on the floor, where it hurts nobody.
import { BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAX = 8, HIGH = 0.62, OUT = 0.25, UP = new Vector3(0, 1, 0), _v = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), _s = new Vector3(), _c = new Color();

export class Blasts {
  constructor(sys) { this.sys = sys; /** {P, bay, prop, node, target, pos (district space), yaw, t (left), health, state: 'set' | 'off', by} */ this.list = []; this.mesh = null; }
  init() {
    if (this.sys.ctx.headless) return; const sticks = []; for (let i = -1; i <= 1; i++) sticks.push(new CylinderGeometry(0.032, 0.032, 0.25, 8).translate(i * 0.062, 0, i ? 0.015 : -0.005)); const straps = [-0.07, 0.07].map((y) => new BoxGeometry(0.2, 0.022, 0.1).translate(0, y, 0)); straps.push(new BoxGeometry(0.11, 0.09, 0.04).translate(0, 0, -0.055), new BoxGeometry(0.03, 0.03, 0.17).translate(-0.12, 0, 0.06), new BoxGeometry(0.03, 0.03, 0.17).translate(0.12, 0, 0.06));
    const make = (geo, mat, name) => { const m = new InstancedMesh(geo, mat, MAX); m.name = name; m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.count = 0; this.sys.ctx.scene.add(m); return m; }; const lamp = make(new SphereGeometry(0.026, 10, 8).translate(0, 0.015, -0.08), new MeshBasicMaterial({ toneMapped: false }), 'blast_lamp'); for (let i = 0; i < MAX; i++) lamp.setColorAt(i, _c.setRGB(0, 0, 0));
    this.mesh = [make(mergeGeometries(sticks), new MeshStandardMaterial({ color: 0x9a1710, roughness: 0.62 }), 'blast_sticks'), make(mergeGeometries(straps), new MeshStandardMaterial({ color: 0x26282a, metalness: 0.7, roughness: 0.5 }), 'blast_straps'), lamp];
  }
  /** Clamp one to a prop, on the side where r stands. q: {bay, prop} of convoyArt.props. */
  plant(r, { bay, prop }) {
    const S = r.def.charge, P = r.platform; P.toLocal(prop.pos, _v); const yaw = Math.atan2(-(r.pos.x - _v.x), -(r.pos.z - _v.z)), pos = new Vector3(_v.x - Math.sin(yaw) * OUT, (bay.floor ?? r.pos.y) + HIGH, _v.z - Math.cos(yaw) * OUT), node = new Object3D(); node.matrixAutoUpdate = node.matrixWorldAutoUpdate = false;
    const b = { P, bay, prop, node, pos, yaw, t: S.fuse, full: S.fuse, health: S.health, state: 'set', by: r, vy: 0, beep: 0, fx: null, target: null }; this._place(b);
    b.target = { team: 'neutral', alive: true, root: node, platform: P, radius: 0.5, charge: b, hitboxes: [{ node, type: 'sphere', c: [0, 0, 0], r: 0.24, zone: 'charge', mult: 1, surface: 'metal' }], aimPoint: (o) => o.setFromMatrixPosition(node.matrixWorld), onDamage: (i) => this.hit(b, i) }; this.sys.ctx.combat.register(b.target);
    b.fx = this.sys.fx('charge_blink', { node, pos: this.at(b), life: S.fuse, time: S.fuse, platform: P }); this.list.push(b); this._tell(b, 'plant'); return b;
  }
  at(b) { return new Vector3().setFromMatrixPosition(b.node.matrixWorld); }
  _tell(b, stage) { this.sys.ctx.events.emit('enemy:blast', { stage, enemy: b.by, platform: b.P.id, bay: b.bay.id, prop: b.prop.name, pos: this.at(b) }); }
  _place(b) { b.node.matrixWorld.compose(b.pos, _q.setFromAxisAngle(UP, b.yaw), _s.setScalar(1)).premultiply(b.P.matrix); }
  /** Only the player (or something that blows up near by) takes one off. */
  hit(b, i) { if (b.state !== 'set' || (i.team !== 'player' && i.type !== 'explosive')) return { dealt: 0 }; b.health -= i.amount; if (b.health > 0) return { dealt: i.amount, killed: false }; b.state = 'off'; b.vy = 1; this._quiet(b); this._tell(b, 'off'); return { dealt: i.amount, killed: true }; }
  _quiet(b) { b.fx?.stop?.(); b.fx = null; if (b.target.alive) { b.target.alive = false; this.sys.ctx.combat.unregister(b.target); } }
  _burst(b, harmless) { this._quiet(b); this.sys.fx('charge_burst', { pos: this.at(b), normal: UP.clone(), scale: 1, dud: harmless, platform: b.P }); this._tell(b, harmless ? 'dud' : 'blow'); }
  update(dt) {
    const A = this.sys.ctx.convoyArt?.props; for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i]; if (!b.P.enabled) { this._quiet(b); this.list.splice(i, 1); continue; }
      if (b.state === 'off') { const N = this.sys.navs.get(b.P), f = N?.grid ? N.floor(b.pos.x, b.pos.z, b.pos.y, 0.3, 3) : NaN; b.vy -= 17 * dt; b.pos.y += b.vy * dt; b.pos.x -= Math.sin(b.yaw) * dt; b.pos.z -= Math.cos(b.yaw) * dt; const y = (f === f ? f : b.bay.floor ?? 0) + 0.05; if (b.pos.y <= y) b.pos.y = y; this._place(b); if (b.pos.y <= y) { this._burst(b, true); this.list.splice(i, 1); } continue; }
      if (b.bay.state !== 'up') { b.state = 'off'; b.vy = 0; this._quiet(b); continue; } /* somebody else has let the prop go: it falls with it */ if ((b.beep -= dt) <= 0) { b.beep = b.t > 0.7 ? 0.32 : 0.16; this.sys.sound('shotfirer_beep', { pos: this.at(b), platform: b.P, rate: b.t > 0.7 ? 1 : 1.2 }); }
      if ((b.t -= dt) <= 0) { this._burst(b, false); this.list.splice(i, 1); try { A?.release?.(b.P.id, b.bay.id, 'enemy'); } catch (e) { console.error('[enemies] props.release failed', e); } }
    } this.draw();
  }
  /** A satchel has gone off here (world point): every prop within reach goes too. */
  shake(P, pos, radius) { const A = this.sys.ctx.convoyArt?.props; for (const q of [...(A?.list ?? [])]) if (q.platform === P.id && q.state === 'set' && Math.hypot(q.pos.x - pos.x, q.pos.z - pos.z) < radius && Math.abs(q.pos.y - pos.y) < 3) A.release(P.id, q.bay, 'enemy'); }
  reset() { for (const b of this.list) this._quiet(b); this.list.length = 0; this.draw(); }
  /** 0 or 1: is its lamp lit right now? Faster towards the end. */
  lit(b) { return b.state === 'set' && Math.sin((b.full - b.t) * (b.t > 0.7 ? 20 : 40)) > -0.1 ? 1 : 0; }
  draw() {
    if (!this.mesh) return; let n = 0; for (const b of this.list) { if (n >= MAX) break; for (const m of this.mesh) m.setMatrixAt(n, b.node.matrixWorld); const k = this.lit(b); this.mesh[2].setColorAt(n, _c.setRGB(0.05 + 9 * k, 0.01 + 0.35 * k, 0.05 * k)); n++; }
    if (!n && this.sys.rigs.hot) { for (const m of this.mesh) m.setMatrixAt(0, _m.makeTranslation(0, -400, 0)); n = 1; } for (const m of this.mesh) { m.count = n; if (n) m.instanceMatrix.needsUpdate = true; } if (n) this.mesh[2].instanceColor.needsUpdate = true;
  }
}
