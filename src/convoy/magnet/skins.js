// Plating while its coil is on: iron filings that stand up along the pull, a frame round the edge of what can be walked, a pulse that runs out from the coil; in the last second it blinks, frame and all. One instanced draw a section, nothing at all while everything is off. And the violet in the windings of a coil that is warming up or on.
import { AdditiveBlending, BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, ShaderMaterial, Sphere, Vector3 } from 'three';
const VERT = /* glsl */`
attribute mat4 iMat; attribute vec4 iSize; attribute vec4 iLive; attribute vec4 iFade; varying vec2 vP; varying vec2 vSize; varying vec3 vCoil; varying vec3 vLive; varying vec4 vFade; varying float vFar;
void main() {
  if (iLive.x <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vSize = iSize.xy; vP = position.xy * iSize.xy; vCoil = vec3(iSize.zw, iLive.w); vLive = iLive.xyz; vFade = iFade;
  vec4 v = modelViewMatrix * iMat * vec4(vP, 0.012, 1.0); vFar = -v.z; gl_Position = projectionMatrix * v;
}`;
const FRAG = /* glsl */`
varying vec2 vP; varying vec2 vSize; varying vec3 vCoil; varying vec3 vLive; varying vec4 vFade; varying float vFar;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float filings(vec2 p, float cell, float seed) {
  vec2 id = floor(p / cell), c = (id + 0.5 + 0.5 * (vec2(hash(id + seed), hash(id + seed + 7.3)) - 0.5)) * cell, d = c - vCoil.xy, q = p - c; float a = atan(d.y, d.x) + 0.35 * (hash(id + seed + 3.1) - 0.5) + 0.12 * sin(vLive.y * 5.0 + hash(id) * 40.0), s = sin(a), k = cos(a); q = vec2(q.x * k + q.y * s, -q.x * s + q.y * k);
  float L = cell * (0.28 + 0.16 * hash(id + seed + 5.0)), w = 0.006, e = fwidth(p.x) + fwidth(p.y); return (1.0 - smoothstep(w, w + e, abs(q.y))) * (1.0 - smoothstep(L - e, L + e * 0.5, abs(q.x))) * min(1.0, w * 3.0 / e + 0.25);
}
void main() {
  vec2 h = vSize * 0.5, m = h - abs(vP); float edge = min(m.x, m.y), r = length(vec2(length(vP - vCoil.xy), vCoil.z)), near = 1.0 / (1.0 + r * r * 0.02);
  float thin = mix(1.0, 0.4, smoothstep(8.0, 34.0, vFar)); float wave = pow(0.5 + 0.5 * sin(r * 1.6 - vLive.y * 7.0), 6.0), f = filings(vP, 0.17, 1.0) + 0.7 * filings(vP + 0.09, 0.23, 4.0), front = smoothstep(vLive.z * 34.0 + 1.0, vLive.z * 34.0 - 1.0, r);
  float e2 = fwidth(edge), line = (1.0 - smoothstep(0.02, 0.02 + e2, abs(edge - 0.11))) + 0.35 * exp(-abs(edge - 0.11) * 14.0);
  vec3 violet = vec3(0.195, 0.107, 1.0); float a = f * (0.45 + 1.5 * wave) * (0.5 + 0.9 * near) + 0.05 + 0.10 * wave * near;
  vec3 col = violet * (a * 1.5 + line * 2.2) + vec3(0.55, 0.5, 0.9) * f * wave * 0.5; col = violet * line * 2.2 + (col - violet * line * 2.2) * thin; gl_FragColor = vec4(col * vLive.x * front * vFade.x, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
let mat = null; const material = () => (mat ??= Object.assign(new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { name: 'M_plating_live' }));
/** Seconds a skin takes to go out. */ const OUT = 0.18;

export class Skins {
  /** plates: [{rec (of ctx.physics.magnet), c (its coil), m (Matrix4: the middle of its face, z out), w, h}]. */
  constructor(P, plates) {
    this.plates = plates.map((q) => ({ ...q, level: 0, t: 0 })); const n = plates.length, g = (this.g = new InstancedBufferGeometry()); g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; const M = new Float32Array(n * 16), S = new Float32Array(n * 4), F = new Float32Array(n * 4).fill(1), inv = new Matrix4(), v = new Vector3();
    plates.forEach((q, i) => { q.m.toArray(M, i * 16); v.fromArray(q.c.def.at).applyMatrix4(inv.copy(q.m).invert()); S.set([q.w, q.h, v.x, v.y], i * 4); this.plates[i].off = Math.abs(v.z); }); g.setAttribute('iMat', new InstancedBufferAttribute(M, 16)); g.setAttribute('iSize', new InstancedBufferAttribute(S, 4)); g.setAttribute('iFade', new InstancedBufferAttribute(F, 4)); g.setAttribute('iLive', (this.L = new InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage)));
    g.boundingSphere = new Sphere(new Vector3(0, 4, 0), Math.hypot(P.def.size[0], P.def.size[2]) / 2 + 12); this.mesh = new Mesh(g, material()); this.mesh.name = 'platingLive'; this.mesh.renderOrder = 4; P.object3D.add(this.mesh);
  }
  update(dt, blink) {
    let any = false; this.plates.forEach((q, i) => { const { c } = q, on = c.state === 'on'; if (on) { if (!q.on) q.t = 0; q.t += dt; q.level = blink(c); } else q.level = Math.max(0, q.level - dt / OUT); q.on = on; if (q.level > 0) any = true; const a = this.L.array, o = i * 4; a[o] = q.level; a[o + 1] = q.t; a[o + 2] = q.t; a[o + 3] = q.off; }); if (any || this.any) this.L.needsUpdate = true; this.any = any;
  }
}
