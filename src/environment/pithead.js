// The pithead: the headframe of Number One Pit beside the tower of Head Office, for the two cutscenes outside (biome 'pithead'). Everything else one sees there is the biome 'office' and the tower (src/mission/facade.js).
// The model is convoy/pit_headframe.glb with its winding wheels as nodes WHEEL_*; a plain one stands in for it as long as it is not there. Origin on the ground, in the middle of the legs.
import { Box3, Group, Mesh, MeshStandardMaterial, Sphere, Vector3 } from 'three'; import { CylinderGeometry, TorusGeometry } from 'three';
import '../convoy/materials.js'; /* the model wears the yard's materials, which have to be known before it is loaded: without them all of it is grey */ import { at, box, coloured, cyl } from './shapes.js'; import { damp, smoothstep } from '../core/math.js';

/** Where it stands, world metres: on the tower's left, over the two inner goods sidings, which run between its legs (office.js leaves them empty there). */ export const PITHEAD = { x: -37, z: 62, height: 34 };
const TIMBER = 0x5b4632, IRON = 0x3c3a37, RUST = 0x6d3a26, SALT = 0xd6cfc0, UP = new Vector3(0, 1, 0), _a = new Vector3(), _b = new Vector3();
const beam = (P, a, b, t, c) => { _a.set(...a); _b.set(...b); const l = _a.distanceTo(_b), g = box(t, l, t, 0, 0, 0), m = new Mesh(); m.position.copy(_a).add(_b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, _b.sub(_a).normalize()); m.updateMatrix(); P.push([g.applyMatrix4(m.matrix), c]); };
/** Plain headframe: four legs, two back stays, a platform with two wheels. */
function plain() {
  const g = new Group(), P = [], H = PITHEAD.height - 3, w = (y) => 4.6 - (2.2 * y) / H, lv = [0, 7, 14, 21, 27, H]; for (const s of [-1, 1]) for (const k of [-1, 1]) beam(P, [s * w(0), 0, k * w(0)], [s * w(H), H, k * w(H)], 0.55, TIMBER);
  for (let i = 0; i < lv.length - 1; i++) { const [y, n] = [lv[i], lv[i + 1]]; for (const s of [-1, 1]) { beam(P, [-w(y), y, s * w(y)], [w(n), n, s * w(n)], 0.28, IRON); beam(P, [w(y), y, s * w(y)], [-w(n), n, s * w(n)], 0.28, IRON); beam(P, [s * w(y), y, -w(y)], [s * w(n), n, w(n)], 0.28, IRON); beam(P, [-w(n), n, s * w(n)], [w(n), n, s * w(n)], 0.34, TIMBER); beam(P, [s * w(n), n, -w(n)], [s * w(n), n, w(n)], 0.34, TIMBER); } }
  for (const s of [-1, 1]) beam(P, [s * 3.4, 0, 17], [s * 2.2, H, 1.5], 0.6, TIMBER); for (const y of [9, 18, 26]) { const z = 17 - (15.5 * y) / H; beam(P, [-3.1, y, z], [3.1, y, z], 0.3, TIMBER); }
  P.push([box(7.4, 0.3, 7.4, 0, H, 0), IRON], [box(8, 0.35, 3.4, 0, H + 6, 0), RUST], [box(9, 5, 9, 0, 2.5, 0), SALT], [box(9.6, 0.4, 9.6, 0, 5.1, 0), RUST], [box(9, 6, 12, 0, 3, 27), 0x74503f], [box(9.8, 0.5, 13, 0, 6.2, 27), RUST]); for (const s of [-1, 1]) for (const k of [-1, 1]) beam(P, [s * 3.4, H, k * 1.4], [s * 3.4, H + 6, k * 1.4], 0.3, IRON); for (const s of [-1.5, 1.5]) beam(P, [s, H + 5, 2.6], [s, 4, 22], 0.07, IRON);
  const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), body = new Mesh(coloured(P), m); body.name = 'headframe'; g.add(body);
  [-1.5, 1.5].forEach((x, i) => { const Q = [[at(new TorusGeometry(2.6, 0.16, 5, 28), 0, 0, 0, 0, Math.PI / 2), IRON], [cyl(0.4, 0.7, 8, 0, 0, 0, 0, 0, Math.PI / 2), IRON]]; for (let k = 0; k < 6; k++) Q.push([at(new CylinderGeometry(0.06, 0.06, 5.2, 4), 0, 0, 0, (k * Math.PI) / 6), IRON]); const wh = new Mesh(coloured(Q), m); wh.name = `WHEEL_${i + 1}`; wh.position.set(x, H + 2.9, 0); g.add(wh); }); return g;
}
const BALL = new Sphere(new Vector3(PITHEAD.x, PITHEAD.height * 0.56, PITHEAD.z + 15), 29);
export class Pithead {
  constructor(group) { this.root = new Group(); this.root.name = 'env_pithead'; this.root.position.set(PITHEAD.x, 0, PITHEAD.z); this.root.visible = false; group.add(this.root); this.share = 0; /** Turns a second the wheels are asked for, and what they do. */ this.want = 0.35; this.rate = 0.35; this.wheels = []; /** The plain one, for whoever sees it from the airship. */ this.small = plain(); this.small.visible = false; this.isFar = false; this.use(plain()); }
  /** Put this model up. Its wheels turn about whichever of their axes they are thinnest along. */
  use(scene) {
    if (!scene) return; this.root.clear(); this.root.add(scene, this.small); this.full = scene; this.far(this.isFar); this.wheels = []; const B = new Box3(), s = new Vector3(); scene.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } if (/^WHEEL_/.test(o.name) && !/^WHEEL_/.test(o.parent?.name ?? '')) /* its meshes are called after it */ this.wheels.push({ o, base: o.quaternion.clone(), axis: 'x', a: 0 }); });
    for (const w of this.wheels) { B.makeEmpty(); const inv = w.o.matrixWorld; w.o.updateWorldMatrix(true, true); const M = inv.clone().invert(); w.o.traverse((q) => { if (!q.isMesh) return; q.geometry.computeBoundingBox(); B.union(q.geometry.boundingBox.clone().applyMatrix4(M.clone().multiply(q.matrixWorld))); }); B.getSize(s); w.axis = s.x <= s.y && s.x <= s.z ? 'x' : s.y <= s.z ? 'y' : 'z'; }
  }
  /** Seen from four hundred metres and more. */
  far(on) { this.isFar = on; this.small.visible = on; this.full.visible = !on; }
  dim(k) { if (this.shade === k) return; this.shade = k; this.small.traverse((o) => o.material?.color.setScalar(k)); }
  /** Is it in this frustum? */
  seen(f) { return this.root.visible && f.intersectsSphere(BALL); }
  show(share) { if (share === this.share) return; this.share = share; this.root.visible = share > 0.001; this.root.scale.y = Math.max(smoothstep(0, 1, share), 1e-4); }
  update(dt) { if (!this.root.visible) return; this.rate = Math.abs(this.want - this.rate) < 0.002 ? this.want : damp(this.rate, this.want, 0.9, dt); for (const w of this.wheels) { w.a = (w.a + this.rate * Math.PI * 2 * dt) % (Math.PI * 2); w.o.quaternion.copy(w.base); w.o[w.axis === 'x' ? 'rotateX' : w.axis === 'y' ? 'rotateY' : 'rotateZ'](w.a); } }
  reset() { this.want = this.rate = 0.35; }
}
