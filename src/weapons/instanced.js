// Props that exist many times (ammunition boxes, med kits, grenades) drawn as one instanced mesh for the solid parts and one for the decals.
// The brightness of the lamps is set per instance, in the shader.
import { AdditiveBlending, Color, DataTexture, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, RGBAFormat, Vector3 } from 'three';
import { getMaterial } from '../render/materials.js';
import { mergeStatic } from '../core/geometry.js';
import { PaletteMaterial, palettize } from '../convoy/palette.js';
import { bake, joinParts } from './fold.js';

class PropMaterial extends PaletteMaterial {
  constructor() { super('M_prop'); }
  onBeforeCompile(s) {
    super.onBeforeCompile(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aGlow; attribute float iLamp; varying vec3 vLamp;').replace('#include <project_vertex>', '#include <project_vertex>\nvLamp = aGlow * iLamp;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLamp;');
  }
  customProgramCacheKey() { return 'wearPalProp'; }
}

export class PropSet {
  /** scene: loaded model. opts: {max, shadow} */
  constructor(parent, scene, { max = 24, shadow = false } = {}) {
    const src = scene.clone(true), solid = [], decal = [], lamps = [], c = new Color(), dark = getMaterial('M_dark'); src.updateMatrixWorld(true);
    // Lamps first: they join the solid mesh as black paint that glows.
    src.traverse((o) => { if (o.isMesh && o.material.userData?.glow) lamps.push(o); });
    for (const o of lamps) { c.copy(o.material.emissive).multiplyScalar(o.material.emissiveIntensity); const h = new Group(); h.add(new Mesh(bake(o.geometry, o.matrixWorld), dark)); palettize(h); solid.push({ g: h.children[0].geometry, glow: [c.r, c.g, c.b] }); o.removeFromParent(); }
    palettize(src); for (const m of mergeStatic(src).meshes) (m.material.name === 'M_decal' ? decal : solid).push({ g: m.geometry, glow: [0, 0, 0] });
    this.max = max; this.n = 0; this.lamp = new InstancedBufferAttribute(new Float32Array(max), 1); this.lamp.setUsage(DynamicDrawUsage); this.meshes = []; const extra = [{ name: 'aGlow', size: 3, get: (p, k, o) => { o[0] = p.glow[0]; o[1] = p.glow[1]; o[2] = p.glow[2]; } }];
    const add = (parts, mat, cast) => { if (!parts.length) return; const g = joinParts(parts, extra); g.setAttribute('iLamp', this.lamp); const m = new InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.count = 0; m.visible = false; m.name = 'props'; parent.add(m); this.meshes.push(m); };
    add(solid, new PropMaterial(), shadow); const dm = getMaterial('M_decal').clone(); dm.name = 'M_decal_prop'; add(decal, dm, false);
  }
  begin() { this.n = 0; }
  /** matrix: world transform. lamp: 0..1 brightness of the glowing parts. */
  push(matrix, lamp = 1) { if (this.n >= this.max) return; for (const m of this.meshes) m.setMatrixAt(this.n, matrix); this.lamp.setX(this.n, lamp); this.n++; }
  end() { for (const m of this.meshes) { m.count = this.n; m.visible = this.n > 0; if (this.n) m.instanceMatrix.needsUpdate = true; } if (this.n) this.lamp.needsUpdate = true; }
}

/** Light that a lamp throws: a pool on the deck and a soft halo in the air, all in one additive draw. */
export class GlowSet {
  constructor(parent, max = 64) {
    const N = 64, d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = Math.max(0, 1 - Math.hypot(x - 31.5, y - 31.5) / 31), i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.round(255 * k * k * (3 - 2 * k) * k); d[i + 3] = 255; }
    const map = new DataTexture(d, N, N, RGBAFormat); map.minFilter = map.magFilter = LinearFilter; map.needsUpdate = true; const mat = new MeshBasicMaterial({ map, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }); mat.name = 'M_prop_glow';
    this.max = max; this.n = 0; const m = (this.mesh = new InstancedMesh(new PlaneGeometry(1, 1), mat, max)); m.setColorAt(0, new Color()); m.instanceMatrix.setUsage(DynamicDrawUsage); m.instanceColor.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.count = 0; m.visible = false; m.name = 'props'; parent.add(m);
  }
  begin() { this.n = 0; }
  /** at: world matrix of the thing, height of its lamp above the deck, color (linear, any brightness), size: 1 for a box on the deck. */
  push(at, camera, height, color, bright, size = 1) {
    if (this.n + 2 > this.max) return; _p.setFromMatrixPosition(at); const dist = _p.distanceTo(camera.position), up = _p2.set(at.elements[4], at.elements[5], at.elements[6]).normalize(); _c.copy(color).multiplyScalar(bright);
    _m.compose(_p.addScaledVector(up, 0.02), _q.setFromUnitVectors(Z, up), _s.setScalar(2.3 * size)); this.mesh.setMatrixAt(this.n, _m); this.mesh.setColorAt(this.n++, _c); // the pool
    _p.addScaledVector(up, height); _p2.subVectors(camera.position, _p); _p.addScaledVector(_p2.normalize(), Math.min(0.45 * size, dist * 0.4)); /* in front of the box; it grows a little with distance, so that a small lamp stays a visible spark across a car */
    _m.compose(_p, camera.quaternion, _s.setScalar(size * (0.8 + Math.min(dist, 45) * 0.045))); this.mesh.setMatrixAt(this.n, _m); this.mesh.setColorAt(this.n++, _c.multiplyScalar(0.3 + Math.min(1, dist / 18) * 1.1));
  }
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0; if (this.n) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
}

const _p = new Vector3(), _p2 = new Vector3(), _s = new Vector3(), _q = new Quaternion(), _c = new Color(), Z = new Vector3(0, 0, 1), _m = new Matrix4();
/** Rough visibility test, so that far or hidden instances cost nothing. always: keep it within this distance whatever the view (it may cast a shadow into it). */
export function worthDrawing(camera, matrix, radius = 1.2, range = 75, always = 3) { _p.setFromMatrixPosition(matrix); const d = _p.distanceTo(camera.position); if (d > range) return false; if (d < radius + always) return true; _p.applyMatrix4(_m.copy(camera.matrixWorld).invert()); if (_p.z > radius) return false; const k = Math.tan((camera.fov * Math.PI) / 360) * -_p.z; return Math.abs(_p.y) < k * 1.15 + radius && Math.abs(_p.x) < k * camera.aspect * 1.15 + radius; }
