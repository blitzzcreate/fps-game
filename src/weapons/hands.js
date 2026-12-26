// The player's arms. The glove is one soft skin bent by finger bones; armour plates ride on the bones rigidly.
// Hand space (right hand): wrist at the origin, fingers along -Z, palm facing -Y, thumb towards -X. The left arm is a mirror image.
import { Vector3, Quaternion, Matrix4, Euler, Object3D, Mesh, SkinnedMesh, Skeleton, BufferAttribute, BufferGeometry, Group, CapsuleGeometry, BoxGeometry, MeshStandardMaterial } from 'three';
import { clamp, clamp01, smoothstep, DEG } from '../core/math.js';

export const FINGERS = ['index', 'middle', 'ring', 'pinky'];
/** Upper arm and forearm length. */ export const UPPER = 0.3, FORE = 0.268;
// thumb: [curl at the base, swing, twist, middle joint, tip joint]; fingers: [spread, knuckle, middle joint, tip joint]. Degrees, positive curls inwards.
export const POSES = {
  open: [0, 0, 0, 8, 6, 0, 6, 8, 6, 0, 5, 8, 6, 0, 7, 9, 6, 0, 9, 10, 8],
  relaxed: [6, 0, 0, 18, 14, 0, 22, 28, 18, 0, 28, 34, 20, 0, 33, 38, 22, 0, 38, 40, 24],
  fist: [32, 18, 6, 40, 42, 0, 82, 96, 58, 0, 86, 98, 58, 0, 88, 98, 58, 0, 90, 96, 56],
  pistol: [16, 14, 0, 26, 22, 4, 30, 62, 30, 0, 66, 74, 40, 0, 70, 74, 42, 0, 72, 72, 42],
  trigger: [16, 14, 0, 26, 22, 4, 40, 74, 40, 0, 66, 74, 40, 0, 70, 74, 42, 0, 72, 72, 42],
  straight: [16, 14, 0, 26, 22, 6, 12, 10, 6, 0, 66, 74, 40, 0, 70, 74, 42, 0, 72, 72, 42],
  wrap: [10, 6, 0, 22, 18, 2, 46, 56, 34, 0, 50, 58, 34, 0, 52, 58, 34, 0, 54, 56, 34],
  mag: [14, 16, 0, 24, 22, 0, 52, 46, 26, 0, 54, 48, 28, 0, 56, 50, 28, 0, 58, 50, 28],
  pinch: [26, 26, 0, 30, 24, 0, 52, 52, 24, 0, 66, 72, 34, 0, 74, 80, 40, 0, 78, 82, 42],
  hook: [10, 4, 0, 18, 14, 0, 48, 74, 40, 0, 50, 78, 42, 0, 54, 80, 42, 0, 58, 80, 42],
  shell: [24, 22, 0, 26, 18, 0, 44, 40, 18, 0, 48, 44, 20, 0, 62, 66, 34, 0, 72, 74, 38],
  flat: [4, -6, 0, 6, 4, 0, 14, 10, 6, 0, 12, 10, 6, 0, 13, 10, 6, 0, 16, 12, 8],
  ball: [18, 22, 0, 26, 20, -4, 42, 46, 28, 0, 44, 48, 28, 0, 46, 50, 28, 4, 50, 50, 30],
};

const _e = new Euler(0, 0, 0, 'YXZ'), _q = new Quaternion(), _m = new Matrix4(), _x = new Vector3(), _y = new Vector3(), _z = new Vector3(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _s = new Vector3(), _up = new Vector3();

/** Weights for a glove vertex in the rest pose: which finger it belongs to and how far along it is. */
function weigh(p, chains, wrist, outI, outW, at) {
  let best = null, bd = 9; for (const c of chains) { let d = 9, s = 0; for (let i = 0; i < c.pts.length - 1; i++) { _a.subVectors(c.pts[i + 1], c.pts[i]); const L = _a.length(), t = _b.subVectors(p, c.pts[i]).dot(_a) / (L * L), tc = i === 0 ? Math.min(t, 1) : i === c.pts.length - 2 ? Math.max(t, 0) : clamp01(t), dd = _c.copy(c.pts[i]).addScaledVector(_a, tc).distanceTo(p); if (dd < d) { d = dd; s = c.len[i] + tc * L; } } const score = d / c.r; if (score < bd) { bd = score; best = c; best.s = s; } }
  const w = [[0, 0], [0, 0], [0, 0], [0, 0]]; const s = best.s, B = best.blend; let n = 0; const push = (i, v) => { if (v > 0.002 && n < 4) w[n++] = [i, v]; };
  // Along the finger: palm, then each bone in turn, blended smoothly over the joints.
  const k0 = smoothstep(-B[0], B[0] * 0.9, s), k1 = smoothstep(best.len[1] - B[1], best.len[1] + B[1], s), k2 = smoothstep(best.len[2] - B[2], best.len[2] + B[2], s); let palm = 1 - k0; const side = smoothstep(1.9, 1.25, bd); palm = 1 - (1 - palm) * (s < best.len[1] * 0.6 ? side : 1);
  const f = 1 - palm, w1 = smoothstep(-0.014, 0.012, p.z), w2 = smoothstep(0.016, 0.044, p.z); push(0, palm * (1 - w1)); push(wrist, palm * w1 * (1 - w2)); push(wrist + 1, palm * w1 * w2); push(best.bones[0], f * (1 - k1)); push(best.bones[1], f * k1 * (1 - k2)); if (f * k2 > 0.002) { if (n < 4) push(best.bones[2], f * k2); }
  let sum = 0; for (const x of w) sum += x[1]; for (let i = 0; i < 4; i++) { outI[at * 4 + i] = w[i][0]; outW[at * 4 + i] = w[i][1] / (sum || 1); }
}

const isMesh = (o) => o.isMesh; const own = (n) => n.children.filter((c) => c.isMesh || /__mesh/.test(c.name)); // mesh holders of a node, not its child nodes
/** Meshes of a node as [{geometry, material, matrix relative to the node}]. */
function meshesOf(node) { const out = [], inv = new Matrix4().copy(node.matrixWorld).invert(); for (const h of own(node)) h.traverse((o) => { if (isMesh(o)) out.push({ g: o.geometry, mat: o.material, m: new Matrix4().multiplyMatrices(inv, o.matrixWorld) }); }); if (node.isMesh) out.push({ g: node.geometry, mat: node.material, m: new Matrix4() }); return out; }
/** Plain float copy of a geometry with a matrix applied, optionally mirrored in X. */
function bake(g, m, mirror) {
  const n = g.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), v = new Vector3(), nm = new Matrix4().copy(m).invert().transpose(), o = new BufferGeometry(), s = mirror ? -1 : 1;
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(m); P[i * 3] = v.x * s; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; v.fromBufferAttribute(g.attributes.normal, i).transformDirection(nm); N[i * 3] = v.x * s; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z; }
  o.setAttribute('position', new BufferAttribute(P, 3)); o.setAttribute('normal', new BufferAttribute(N, 3)); for (const k of ['uv', 'masks']) if (g.attributes[k]) { const a = g.attributes[k], f = new Float32Array(n * a.itemSize); for (let i = 0; i < n; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); o.setAttribute(k, new BufferAttribute(f, a.itemSize)); }
  const src = g.index ? Array.from(g.index.array) : Array.from({ length: n }, (_, i) => i); if (mirror) for (let i = 0; i < src.length; i += 3) { const t = src[i + 1]; src[i + 1] = src[i + 2]; src[i + 2] = t; } o.setIndex(src); return o;
}

export class Arm {
  /** side: 1 right, -1 left. src: the arms model scene, or null for a plain stand-in. */
  constructor(side, src) {
    this.side = side; this.root = new Group(); this.root.name = side > 0 ? 'arm_r' : 'arm_l'; this.upper = new Object3D(); this.fore = new Object3D(); this.hand = new Object3D(); /** half-way between hand and forearm, so that the wrist twists over a length */ this.mid = new Object3D(); this.upper.name = 'upper'; this.fore.name = 'fore'; this.hand.name = 'hand'; this.mid.name = 'mid'; this.root.add(this.upper, this.fore, this.hand, this.mid);
    this.bones = new Map(); this.rest = new Map(); this.pose = Float32Array.from(POSES.relaxed); this.wrist = new Vector3(); this.wristQ = new Quaternion(); this.leds = []; src ? this._build(src) : this._standIn();
  }
  _build(src) {
    const mir = this.side < 0, hand = src.getObjectByName('hand'); src.updateMatrixWorld(true);
    const addMeshes = (node, to) => { if (!node) return; for (const { g, mat, m } of meshesOf(node)) { if (mir && mat.name === 'M_decal') continue; const me = new Mesh(bake(g, m, mir), mat); me.castShadow = !mat.transparent; me.receiveShadow = true; me.frustumCulled = false; me.name = node.name + ':' + mat.name; to.add(me); } };
    const nodeKids = (n) => n.children.filter((c) => !c.isMesh && !/__mesh/.test(c.name) && c.name !== 'glove');
    const copyBone = (n, parent) => { const o = new Object3D(); o.name = n.name; o.position.copy(n.position); o.quaternion.copy(n.quaternion); if (mir) { o.position.x *= -1; o.quaternion.y *= -1; o.quaternion.z *= -1; } parent.add(o); this.bones.set(n.name, o); this.rest.set(n.name, o.quaternion.clone()); addMeshes(n, o); for (const c of nodeKids(n)) copyBone(c, o); };
    addMeshes(hand, this.hand); for (const c of nodeKids(hand)) copyBone(c, this.hand); addMeshes(src.getObjectByName('forearm'), this.fore); addMeshes(src.getObjectByName('upper'), this.upper);
    // Parts that must not be mirrored (stencils) are modelled once per side.
    const only = src.getObjectByName(mir ? 'forearm_l' : 'forearm_r'); if (only) for (const { g, mat, m } of meshesOf(only)) { const me = new Mesh(bake(g, new Matrix4().copy(src.getObjectByName('forearm').matrixWorld).invert().multiply(only.matrixWorld).multiply(m), false), mat); me.name = only.name; me.frustumCulled = false; this.fore.add(me); }
    /** Four lamps on the left guard: one per health segment. */ this.leds = []; if (mir) for (let i = 1; i <= 4; i++) { const n = src.getObjectByName('led_' + i); if (!n) continue; const rel = new Matrix4().copy(src.getObjectByName('forearm').matrixWorld).invert().multiply(n.matrixWorld); for (const { g, mat, m } of meshesOf(n)) { const lm = mat.clone(), me = new Mesh(bake(g, new Matrix4().multiplyMatrices(rel, m), false), lm); me.frustumCulled = false; me.name = 'led_' + i; this.fore.add(me); this.leds.push(lm); } }
    // Skin the glove.
    this.root.updateMatrixWorld(true); const list = [this.hand, this.mid, this.fore], chains = []; const wp = (o) => new Vector3().setFromMatrixPosition(o.matrixWorld);
    for (const f of ['thumb', ...FINGERS]) { const b = [1, 2, 3].map((i) => this.bones.get(f + i)), tip = this.bones.get(f + '_tip'), pts = [...b, tip].map(wp), len = [0]; for (let i = 0; i < 3; i++) len.push(len[i] + pts[i].distanceTo(pts[i + 1])); const at = list.length; list.push(...b); chains.push({ pts, len, bones: [at, at + 1, at + 2], r: f === 'thumb' ? 0.0145 : f === 'pinky' ? 0.0092 : 0.0108, blend: f === 'thumb' ? [0.02, 0.01, 0.008] : [0.011, 0.0075, 0.006], s: 0 }); }
    const skeleton = new Skeleton(list), v = new Vector3(), glove = src.getObjectByName('glove'); if (glove) for (const { g, mat, m } of meshesOf(glove)) {
      const rel = new Matrix4().copy(hand.matrixWorld).invert().multiply(glove.matrixWorld).multiply(m), geo = bake(g, rel, mir), n = geo.attributes.position.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) weigh(v.fromBufferAttribute(geo.attributes.position, i), chains, 1, I, W, i);
      geo.setAttribute('skinIndex', new BufferAttribute(I, 4)); geo.setAttribute('skinWeight', new BufferAttribute(W, 4)); const sk = new SkinnedMesh(geo, mat); sk.name = 'glove'; sk.frustumCulled = false; sk.castShadow = sk.receiveShadow = true; this.root.add(sk); sk.updateMatrixWorld(true); sk.bind(skeleton, sk.matrixWorld); }
  }
  /** Boxes and capsules, used when the model is missing. */
  _standIn() {
    const mat = new MeshStandardMaterial({ color: 0x2a2825, roughness: 0.8 }), sl = new MeshStandardMaterial({ color: 0x5b5140, roughness: 0.95 }), s = this.side; const seg = (o, L, r, m = mat) => { const g = new CapsuleGeometry(r, L - r, 4, 8); g.rotateX(Math.PI / 2); g.translate(0, 0, -L / 2); o.add(new Mesh(g, m)); };
    const pg = new BoxGeometry(0.08, 0.03, 0.095); pg.translate(0, 0, -0.05); this.hand.add(new Mesh(pg, mat)); const bone = (name, x, y, z, ry, parent) => { const o = new Object3D(); o.name = name; o.position.set(x, y, z); o.quaternion.setFromEuler(_e.set(0, ry * DEG, 0)); parent.add(o); this.bones.set(name, o); this.rest.set(name, o.quaternion.clone()); return o; };
    [['index', -0.0285, 6, [0.044, 0.026, 0.023]], ['middle', -0.0085, 1, [0.049, 0.029, 0.024]], ['ring', 0.0115, -4, [0.045, 0.027, 0.024]], ['pinky', 0.03, -10, [0.035, 0.021, 0.021]]].forEach(([f, x, ry, L]) => { let p = this.hand; L.forEach((l, i) => { p = bone(f + (i + 1), i ? 0 : x * s, 0, i ? -L[i - 1] : -0.093, i ? 0 : ry * s, p); seg(p, l, 0.0105); }); });
    let t = bone('thumb1', -0.022 * s, -0.008, -0.022, 35 * s, this.hand); seg(t, 0.044, 0.014); t = bone('thumb2', 0, 0, -0.044, -14 * s, t); seg(t, 0.033, 0.012); t = bone('thumb3', 0, 0, -0.033, 0, t); seg(t, 0.026, 0.011);
    const fg = new CapsuleGeometry(0.046, 0.18, 6, 12); fg.rotateX(Math.PI / 2); fg.translate(0, 0, 0.14); this.fore.add(new Mesh(fg, sl)); const ug = new CapsuleGeometry(0.055, 0.2, 6, 12); ug.rotateX(Math.PI / 2); ug.translate(0, 0, 0.15); this.upper.add(new Mesh(ug, sl)); this.root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  }

  /** Bend the fingers. p: 21 numbers as in POSES. */
  applyPose(p) {
    const s = this.side, set = (n, x, y, z) => { const b = this.bones.get(n); if (b) b.quaternion.copy(this.rest.get(n)).multiply(_q.setFromEuler(_e.set(-x * DEG, y * DEG * s, z * DEG * s))); };
    set('thumb1', p[0], -p[1], p[2]); set('thumb2', p[3], 0, 0); set('thumb3', p[4], 0, 0); for (let i = 0; i < 4; i++) { const k = 5 + i * 4, f = FINGERS[i]; set(f + '1', p[k + 1], p[k], 0); set(f + '2', p[k + 2], 0, 0); set(f + '3', p[k + 3], 0, 0); }
  }
  /**
   * Put the wrist at pos with orientation quat and bend the arm to reach it from the shoulder.
   * pole: direction the elbow points to. twist 0..1: how much of the hand's roll the forearm follows.
   */
  solve(pos, quat, shoulder, pole, twist = 0.5) {
    this.wrist.copy(pos); this.wristQ.copy(quat); this.hand.position.copy(pos); this.hand.quaternion.copy(quat); _s.copy(shoulder); _a.subVectors(pos, _s); let d = _a.length(); const max = (UPPER + FORE) * 0.965; if (d > max) { _s.addScaledVector(_a, (d - max) / d); _a.subVectors(pos, _s); d = max; } _a.multiplyScalar(1 / d);
    const c = clamp((UPPER * UPPER + d * d - FORE * FORE) / (2 * UPPER * d), -1, 1), along = UPPER * c, off = UPPER * Math.sqrt(1 - c * c); _b.copy(pole).addScaledVector(_a, -pole.dot(_a)); if (_b.lengthSq() < 1e-6) _b.set(this.side, -1, 0); _b.normalize(); const elbow = _c.copy(_s).addScaledVector(_a, along).addScaledVector(_b, off);
    // Forearm: +Z runs from wrist to elbow. Its outer face (+Y) starts from a neutral direction and turns part of the way with the hand, always the way a real arm can.
    _z.subVectors(elbow, pos).normalize(); _y.set(0, 1, 0).applyQuaternion(quat); _y.addScaledVector(_z, -_y.dot(_z)); if (_y.lengthSq() < 1e-5) _y.set(0, 1, 0); _y.normalize(); _up.set(this.side * 0.6, 1, 0); _up.addScaledVector(_z, -_up.dot(_z)).normalize(); _x.crossVectors(_up, _y);
    let a = Math.atan2(_x.dot(_z), _up.dot(_y)) * this.side; if (a > 1.75) a -= Math.PI * 2; a = clamp(a, -3.4, 1.75) * this.side; _y.copy(_up).applyAxisAngle(_z, a * twist).normalize(); _x.crossVectors(_y, _z).normalize(); _y.crossVectors(_z, _x); this.fore.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); this.fore.position.copy(pos);
    // The half-way bone: swing from the average direction, twist from the average roll.
    _q.setFromAxisAngle(_z, a * (0.5 + 0.5 * twist)); _y.copy(_up).applyQuaternion(_q); _x.crossVectors(_y, _z).normalize(); _y.crossVectors(_z, _x); this.mid.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); _x.set(0, 0, 1).applyQuaternion(quat); _q.setFromUnitVectors(_z, _x.add(_z).normalize()); this.mid.quaternion.premultiply(_q); this.mid.position.copy(pos);
    _z.subVectors(_s, elbow).normalize(); _y.copy(_up).addScaledVector(_z, -_up.dot(_z)).normalize(); _x.crossVectors(_y, _z).normalize(); _y.crossVectors(_z, _x); this.upper.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); this.upper.position.copy(elbow);
  }
}
/** out = a..b blended by k, for finger poses. */
export function mixPose(a, b, k, out) { for (let i = 0; i < 21; i++) out[i] = a[i] + (b[i] - a[i]) * k; return out; }
