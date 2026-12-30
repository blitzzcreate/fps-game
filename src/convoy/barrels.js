// Explosive drums: shoot one and it catches fire, hisses for a moment, then goes up and takes its neighbours with it.
import { InstancedMesh, Matrix4, Object3D, Quaternion, Vector3, Group, CylinderGeometry, MeshStandardMaterial } from 'three'; import { TEAM } from '../core/config.js'; import { palettize } from './palette.js'; import { mergeStatic } from '../core/geometry.js';
const R = 0.3, H = 0.9, HP = 40, FUSE = 1.25, _m = new Matrix4(), _q = new Quaternion(), _v = new Vector3(), ZERO = new Vector3(0, 0, 0), UP = new Vector3(0, 1, 0);
export class Barrels {
  constructor(ctx, arts) {
    this.ctx = ctx; this.list = []; ctx.events.on('convoy:train', () => this._stage()); this.sets = []; ctx.assets.loadModel('props/drum');
    for (const art of arts) { const P = art.platform; P.markersOf('barrel').forEach((m) => {
      const root = new Object3D(); root.position.copy(m.pos); root.rotation.y = (m.pos.x * 7.3 + m.pos.z * 3.1) % 6.28; P.object3D.add(root); const collider = P.addCollider({ name: m.name, type: 'cyl', kind: 'barrel', surface: 'metal', c: [m.pos.x, m.pos.y + H / 2, m.pos.z], r: R, h: H, tags: ['barrel'] });
      const b = { id: m.name, platform: P, root, collider, health: HP, state: 'ok', fuse: 0, fx: [], snd: null, i: 0, set: null };
      b.target = { id: `barrel:${P.id}:${m.name}`, team: TEAM.NEUTRAL, kind: 'barrel', alive: true, root, platform: P, radius: 0.9, center: new Vector3(0, H / 2, 0), blastRadius: 0.3, hitboxes: [{ node: root, type: 'box', c: [0, H / 2, 0], s: [R * 1.86, H + 0.03, R * 1.86], zone: 'body', mult: 1, surface: 'metal' }], aimPoint: (o) => o.setFromMatrixPosition(root.matrixWorld).addScaledVector(UP, H * 0.6), onDamage: (i) => this._hurt(b, i) }; this.list.push(b); }); }
  }
  /** For the drums of some platforms only: mine(platform). */
  build(mine = () => true) {
    const src = this.ctx.assets.scene('props/drum'), by = new Map(); for (const b of this.list) { if (b.set || !mine(b.platform)) continue; if (!by.has(b.platform)) by.set(b.platform, []); by.get(b.platform).push(b); }
    const parts = (name) => { const g = new Group(), n = src?.getObjectByName(name); if (n) { const c = n.clone(true); c.position.set(0, 0, 0); g.add(c); palettize(g); mergeStatic(g); return g.children.filter((o) => o.isMesh); } if (name !== 'drum') return []; const geo = new CylinderGeometry(R, R, H, 18); geo.translate(0, H / 2, 0); return [{ geometry: geo, material: new MeshStandardMaterial({ color: 0xb3261a, roughness: 0.5 }) }]; };
    const whole = parts('drum'), burst = parts('drum_burst');
    for (const [P, bs] of by) { const mk = (ms) => ms.map((m) => { const I = new InstancedMesh(m.geometry, m.material, bs.length); I.castShadow = !m.material.transparent; I.receiveShadow = true; I.name = 'drums'; P.object3D.add(I); return I; }); const set = { bs, whole: mk(whole), burst: mk(burst) }; bs.forEach((b, i) => { b.i = i; b.set = set; this._show(b, true); }); for (const I of [...set.whole, ...set.burst]) I.computeBoundingSphere(); this.sets.push(set); }
    for (const b of this.list) this.ctx.combat.register(b.target);
  }
  _show(b, whole) { b.root.updateMatrix(); const on = _m.copy(b.root.matrix), off = new Matrix4().compose(b.root.position, _q.identity(), ZERO); for (const I of b.set?.whole ?? []) { I.setMatrixAt(b.i, whole ? on : off); I.instanceMatrix.needsUpdate = true; } for (const I of b.set?.burst ?? []) { I.setMatrixAt(b.i, whole ? off : on); I.instanceMatrix.needsUpdate = true; } }
  _hurt(b, info) {
    if (b.state === 'gone') return { dealt: 0, killed: false }; b.health -= info.amount; b.by = info.team; const boom = info.type === 'explosive' || info.weapon === 'lance';
    if (b.health <= 0 && b.state === 'ok') { b.state = 'burn'; b.fuse = boom ? this.ctx.rng.range(0.08, 0.3) : FUSE; const fx = this.ctx.fx; if (!boom) { b.fx.push(fx?.spawn?.('fire', { node: b.root, pos: this._top(b), scale: 0.55, life: FUSE }), fx?.spawn?.('smoke_trail', { node: b.root, pos: this._top(b), scale: 0.7, life: FUSE })); b.snd = this.ctx.audio?.play?.('steam_vent', { node: b.root, volume: 0.7, rate: 1.7 }); } }
    else if (b.state === 'burn') b.fuse = Math.min(b.fuse, boom ? this.ctx.rng.range(0.05, 0.2) : b.fuse - info.amount / 60); return { dealt: info.amount, killed: false };
  }
  _top(b) { return _v.setFromMatrixPosition(b.root.matrixWorld).addScaledVector(UP, H).clone(); }
  /** Drums on a car that is off stage cannot be hit. */ _stage() { for (const b of this.list) b.target.alive = b.state !== 'gone' && b.platform.enabled; }
  update(dt) { this._stage(); if (dt <= 0) return; for (const b of this.list) if (b.state === 'burn' && b.platform.enabled && (b.fuse -= dt) <= 0) this.explode(b); }
  explode(b) {
    if (b.state === 'gone') return; b.state = 'gone'; b.target.alive = false; b.collider.enabled = false; for (const f of b.fx) f?.stop?.(); b.fx.length = 0; b.snd?.stop?.(0.05); b.snd = null; this._show(b, false); const { ctx } = this, pos = new Vector3().setFromMatrixPosition(b.root.matrixWorld).addScaledVector(UP, 0.45);
    ctx.combat.explode({ pos, radius: 5, damage: 85, team: TEAM.NEUTRAL, source: 'barrel', kind: 'barrel', platform: b.platform, impulse: 13 }); if (!ctx.convoy.still) ctx.convoy.jolt(b.platform.id, { roll: -Math.sign(b.root.position.x || 1) * 0.02, heave: -0.08 });
  }
  reset() { for (const b of this.list) { for (const f of b.fx) f?.stop?.(); b.fx.length = 0; b.snd?.stop?.(0); b.snd = null; b.health = HP; b.state = 'ok'; b.fuse = 0; b.target.alive = b.platform.enabled; b.collider.enabled = true; if (b.set) this._show(b, true); this.ctx.combat.register(b.target); } }
}
