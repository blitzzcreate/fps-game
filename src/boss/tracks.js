// Crawler belts: every shoe of every pod is one instance of the same mesh, walked around the pod's track frame.
import { BoxGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import RIG from './rig.json';
import { ensureWearAttributes, getMaterial } from '../render/materials.js';

const PODS = ['fl', 'fr', 'bl', 'br'], _m = new Matrix4(), _l = new Matrix4(), _q = new Quaternion(), _p = new Vector3(), _s = new Vector3(1, 1, 1), X = new Vector3(1, 0, 0);
/** Belt outline in pod space: straight run half length, end radius, height of the wheel centres above the salt, shoes. */
export const BELT = { half: 3.15, r: 1.32, y: 1.42, n: 34, lanes: [-0.86, 0.86] };
const LEN = 4 * BELT.half + 2 * Math.PI * BELT.r;

export class Tracks {
  constructor(rig) {
    this.rig = rig; this.off = [0, 0, 0, 0]; if (rig.ctx.headless) return; const shoe = rig.nodes.get('SHOE'); let geo, mat;
    if (shoe) { let m = null; shoe.traverse((o) => { if (o.isMesh) m = o; }); if (m) { geo = m.geometry.clone(); m.updateWorldMatrix(true, false); geo.applyMatrix4(_m.copy(shoe.matrixWorld).invert().multiply(m.matrixWorld)); mat = m.material; } shoe.removeFromParent(); rig.nodes.delete('SHOE'); }
    if (!geo) { geo = ensureWearAttributes(new BoxGeometry(1.6, 0.14, 0.52)); mat = getMaterial('M_steel_dark'); }
    this.mesh = new InstancedMesh(geo, mat, 4 * BELT.n * BELT.lanes.length); this.mesh.name = 'foreman_tracks'; this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; rig.ctx.scene.add(this.mesh);
  }
  show(on) { if (this.mesh) this.mesh.visible = on; }
  update(dt) {
    const rig = this.rig, C = rig.ctx.convoy, step = LEN / BELT.n; let i = 0;
    for (let k = 0; k < 4; k++) {
      const pod = rig.get(`pod_${PODS[k]}`), slip = rig.trackSpeed ?? 1; this.off[k] = (this.off[k] + (C.speed - rig.vel.z) * slip * dt) % LEN; if (!this.mesh) continue; const lift = RIG.joints[`pod_${PODS[k]}`].at[1];
      for (const x of BELT.lanes) for (let j = 0; j < BELT.n; j++) {
        let s = (j * step + this.off[k]) % LEN, y, z, a; const H = BELT.half, R = BELT.r, arc = Math.PI * R; if (s < 0) s += LEN;
        // Bottom run goes backwards relative to the pod while the machine drives forwards.
        if (s < 2 * H) { z = -H + s; y = -R; a = 0; } else if (s < 2 * H + arc) { const t = (s - 2 * H) / R; z = H + Math.sin(t) * R; y = -Math.cos(t) * R; a = -t; } else if (s < 4 * H + arc) { z = H - (s - 2 * H - arc); y = R; a = -Math.PI; } else { const t = (s - 4 * H - arc) / R; z = -H - Math.sin(t) * R; y = Math.cos(t) * R; a = -Math.PI - t; }
        _l.compose(_p.set(x, y + BELT.y - lift, z), _q.setFromAxisAngle(X, a), _s); this.mesh.setMatrixAt(i++, _m.multiplyMatrices(pod.matrixWorld, _l));
      }
    }
    if (this.mesh) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
