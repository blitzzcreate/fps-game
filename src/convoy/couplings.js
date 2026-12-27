// What joins the cars: a drawbar that aims at the hitch ahead, and hoses and cables hung across the gap. Cutting one makes them whip.
import { Quaternion, Vector3 } from 'three'; import { TEAM } from '../core/config.js'; import { damp } from '../core/math.js'; import { CableSet } from './motion.js';
const FWD = new Vector3(0, 0, -1), _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _q = new Quaternion();
export class Couplings {
  constructor(ctx, arts) { this.ctx = ctx; this.arts = arts; this.links = []; this.timers = []; }
  build() {
    const rows = []; for (let i = 0; i + 1 < this.arts.length; i++) {
      const back = this.arts[i], ahead = this.arts[i + 1]; if (back.vehicle.def.train !== ahead.vehicle.def.train || back.yard) continue; /* two trains, no coupling between them; the yard is ground */ const L = { back, ahead, hoses: [], cut: false, drop: 0, dv: 0, bar: back.node('DRAWBAR'), hitch: this._local(ahead, 'HITCH_r') }; if (L.bar) L.pivot = L.bar.position.clone();
      for (let k = 0; k < 12; k++) { const f = back.node(`HOSE_f${k}`), a = this._local(back, `HOSE_f${k}`), b = this._local(ahead, `HOSE_r${k}`); if (!a || !b) continue; const x = f.userData; L.hoses.push({ a, b, r: x.r ?? 0.05, sag: x.sag ?? 0.5, mat: x.mat ?? 'M_rubber', i: rows.length, pa: new Vector3(), va: new Vector3(), pb: new Vector3(), vb: new Vector3() }); const row = { a: new Vector3(), b: new Vector3(), r: x.r ?? 0.05, sag: x.sag ?? 0.5, sway: 0.4, mat: x.mat ?? 'M_rubber' }; rows.push(row, { ...row, a: new Vector3(), b: new Vector3() }); }
      this.links.push(L);
    }
    if (rows.length) this.set = new CableSet(this.ctx.scene, rows, { sides: 8, segs: 14, dynamic: true }); this.ctx.events.on('convoy:sever', ({ ids }) => { for (const L of this.links) if (!L.cut && ids.includes(L.back.id) !== ids.includes(L.ahead.id)) this.blast(L); }); this.update(0);
  }
  _local(art, name) { const n = art.node(name); if (!n) return null; art.platform.object3D.updateMatrixWorld(true); return art.platform.toLocal(new Vector3().setFromMatrixPosition(n.matrixWorld)); }
  between(backId) { return this.links.find((l) => l.back.id === backId); }
  /** Blow a coupling apart: explosion, sparks, burning stubs, whipping hoses. */
  blast(L = this.between('refinery')) {
    if (!L || L.cut) return; L.cut = true; L.dv = -1.4; const { ctx } = this, P = L.back.platform, m = P.markers.get('sever_blast'), pos = m ? P.markerWorld('sever_blast') : P.toWorld(new Vector3(0, 4.5, -P.size[2] / 2 - 0.5)); const rnd = (k) => (Math.random() - 0.5) * k;
    for (const h of L.hoses) { P.toWorld(h.a, _a); L.ahead.platform.toWorld(h.b, _b); h.pa.lerpVectors(_a, _b, 0.45); h.pb.lerpVectors(_a, _b, 0.55); h.va.set(rnd(14), 4 + Math.random() * 7, 5 + Math.random() * 6); h.vb.set(rnd(14), 3 + Math.random() * 8, -3 - Math.random() * 7); h.len = _a.distanceTo(_b) * 0.62; }
    const boom = (p, kind, radius) => ctx.events.emit('explosion', { pos: p.clone(), radius, kind, team: TEAM.NEUTRAL, platform: P, source: 'coupling', normal: new Vector3(0, 1, 0) }); boom(pos, 'large', 7); ctx.audio?.play?.('sever_blast', { pos: pos.clone(), volume: 1 }); ctx.cameraRig?.shake?.(0.75, { pos, radius: 90 });
    for (const id of [L.back.id, L.ahead.id]) ctx.convoy.jolt(id, { pitch: id === L.back.id ? 0.05 : -0.04, heave: -0.25, roll: 0.03 }); const fx = ctx.fx, end = P.toLocal(pos), at = (dx, dy, dz) => P.toWorld(new Vector3(end.x + dx, end.y + dy, end.z + dz));
    this.timers = [[0, () => { fx?.spawn?.('spark_shower', { pos: at(0, 0.4, 0), platform: P, normal: new Vector3(0, 0.6, -0.8), scale: 1.6 }); fx?.spawn?.('fire', { pos: at(-1.4, -0.4, 0.4), platform: P, scale: 1.5, life: 14 }); fx?.spawn?.('fire', { pos: at(1.8, 0.2, 0.4), platform: P, scale: 1.1, life: 11 }); fx?.spawn?.('smoke_column', { pos: at(0, 0.3, 0.3), platform: P, scale: 1.2, life: 16 }); }], [0.16, () => boom(at(-2.6, 0.5, 0), 'small', 3)], [0.42, () => { boom(at(2.8, -0.3, 0), 'medium', 4); fx?.spawn?.('spark_shower', { pos: at(2.8, 0, 0), platform: P, scale: 1.2 }); }], [0.8, () => { ctx.audio?.play?.('metal_groan', { pos: at(0, 0, 0), volume: 0.9 }); fx?.spawn?.('steam_burst', { pos: at(-3.4, 1, 0), platform: P, scale: 1.4 }); }], [1.5, () => fx?.spawn?.('electric_arc', { pos: at(1.2, 0.6, 0), platform: P, scale: 1 })]].map(([t, fn]) => ({ t, fn }));
  }
  _swing(p, v, anchor, len, dt) { v.y -= 14 * dt; v.z += (9 - v.z * 0.35) * dt; v.multiplyScalar(1 - 0.8 * dt); p.addScaledVector(v, dt); _d.subVectors(p, anchor); const l = _d.length(); if (l > len) { _d.divideScalar(l); p.copy(anchor).addScaledVector(_d, len); const vn = v.dot(_d); if (vn > 0) v.addScaledVector(_d, -vn * 1.25); } if (p.y < 0.15) { p.y = 0.15; v.y = Math.abs(v.y) * 0.4; } }
  update(dt) {
    for (let i = this.timers.length - 1; i >= 0; i--) { const t = this.timers[i]; t.t -= dt; if (t.t <= 0) { this.timers.splice(i, 1); t.fn(); } }
    if (this.set) this.set.mesh.visible = !this.ctx.convoy.still; if (this.ctx.convoy.still) return; // neither train is on stage
    for (const L of this.links) {
      const A = L.back.platform, B = L.ahead.platform, va = A.object3D.visible, vb = B.object3D.visible, whole = !L.cut && va && vb;
      if (L.bar && L.pivot && va) { if (whole && L.hitch) { A.toLocal(B.toWorld(L.hitch, _a), _a).sub(L.pivot).normalize(); L.bar.quaternion.setFromUnitVectors(FWD, _a); L.drop = Math.asin(_a.y); } else if (dt > 0) { L.dv -= (Math.sin(L.drop + 0.62) * 11 + L.dv * 1.1) * dt; L.drop += L.dv * dt; if (L.drop < -0.6) { L.drop = -0.6; L.dv = Math.abs(L.dv) * 0.35; } L.bar.quaternion.setFromAxisAngle(_a.set(1, 0, 0), L.drop); } }
      if (!this.set) continue; for (const h of L.hoses) {
        A.toWorld(h.a, _a); B.toWorld(h.b, _b); if (whole) { this.set.set(h.i, _a, _b, { r: h.r, sag: h.sag, mat: h.mat, sway: 0.4 }); this.set.hide(h.i + 1); continue; }
        if (!L.cut) { this.set.hide(h.i); this.set.hide(h.i + 1); continue; } if (dt > 0) { this._swing(h.pa, h.va, _a, h.len, dt); this._swing(h.pb, h.vb, _b, h.len, dt); }
        if (va) this.set.set(h.i, _a, h.pa, { r: h.r, sagV: _d.set(0, -0.22, 0.05), mat: h.mat, sway: 0.4 }); else this.set.hide(h.i); if (vb) this.set.set(h.i + 1, _b, h.pb, { r: h.r, sagV: _d.set(0, -0.22, 0.05), mat: h.mat, sway: 0.4 }); else this.set.hide(h.i + 1);
      }
    }
  }
  reset() { this.timers.length = 0; for (const L of this.links) { L.cut = false; L.dv = 0; L.drop = 0; } }
}
