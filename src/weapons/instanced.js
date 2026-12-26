// Props that exist many times (lockers, pickups) drawn as one instanced mesh for the solid parts and one for the decals.
// A part can swing about a vertical hinge (locker doors) and lamps can be switched, both per instance and in the shader.
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Vector2, Vector3 } from 'three';
import { getMaterial } from '../render/materials.js';
import { mergeStatic } from '../core/geometry.js';
import { PaletteMaterial, palettize } from '../convoy/palette.js';
import { bake, joinParts } from './fold.js';

const HINGE_PARS = /* glsl */`
attribute float aDoor; attribute vec2 iState; uniform vec2 uHinge; uniform float uSwing;
vec3 hinge(vec3 p, vec2 o, float k) { float a = uSwing * k * aDoor, c = cos(a), s = sin(a); p.xz -= o; return vec3(c * p.x + s * p.z + o.x, p.y, -s * p.x + c * p.z + o.y); }
`;
const swing = (vs) => vs.replace('#include <common>', '#include <common>\n' + HINGE_PARS).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = hinge(objectNormal, vec2(0.0), iState.x);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = hinge(transformed, uHinge, iState.x);');

class PropMaterial extends PaletteMaterial {
  constructor(hinge) { super('M_prop'); this.hinge = hinge; }
  onBeforeCompile(s) {
    super.onBeforeCompile(s); s.uniforms.uHinge = this.hinge.at; s.uniforms.uSwing = this.hinge.swing;
    s.vertexShader = swing(s.vertexShader).replace('#include <common>', '#include <common>\nattribute vec3 aGlow; varying vec3 vLamp;').replace('#include <project_vertex>', '#include <project_vertex>\nvLamp = aGlow * iState.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLamp;');
  }
  customProgramCacheKey() { return 'wearPalProp'; }
}

export class PropSet {
  /** scene: loaded model. opts: {max, door: node name, swing: radians when fully open, shadow} */
  constructor(parent, scene, { max = 24, door = null, swing: turn = 0, shadow = false } = {}) {
    const src = scene.clone(true); src.updateMatrixWorld(true); const D = door ? src.getObjectByName(door) : null, hinge = { at: { value: new Vector2() }, swing: { value: turn } }; if (D) { const p = new Vector3().setFromMatrixPosition(D.matrixWorld); hinge.at.value.set(p.x, p.z); }
    const solid = [], decal = [], c = new Color(), dark = getMaterial('M_dark');
    const take = (root, isDoor) => {
      // Lamps first: they join the solid mesh as black paint that glows.
      root.updateMatrixWorld(true); const lamps = []; root.traverse((o) => { if (o.isMesh && o.material.userData?.glow) lamps.push(o); });
      for (const o of lamps) { c.copy(o.material.emissive).multiplyScalar(o.material.emissiveIntensity); const h = new Group(); h.add(new Mesh(bake(o.geometry, o.matrixWorld), dark)); palettize(h); solid.push({ g: h.children[0].geometry, door: isDoor, glow: [c.r, c.g, c.b] }); o.removeFromParent(); }
      palettize(root); for (const m of mergeStatic(root).meshes) (m.material.name === 'M_decal' ? decal : solid).push({ g: m.geometry, door: isDoor, glow: [0, 0, 0] });
    };
    if (D) { const holder = new Group(), d = D.clone(true); d.matrixAutoUpdate = true; holder.add(d); D.removeFromParent(); take(holder, 1); } take(src, 0);
    this.max = max; this.n = 0; this.state = new InstancedBufferAttribute(new Float32Array(max * 2), 2); this.state.setUsage(DynamicDrawUsage); this.meshes = []; const extra = [{ name: 'aDoor', size: 1, get: (p, k, o) => { o[0] = p.door; } }, { name: 'aGlow', size: 3, get: (p, k, o) => { o[0] = p.glow[0]; o[1] = p.glow[1]; o[2] = p.glow[2]; } }];
    const add = (parts, mat, cast) => { if (!parts.length) return; const g = joinParts(parts, extra); g.setAttribute('iState', this.state); const m = new InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.count = 0; m.visible = false; m.name = 'props'; parent.add(m); this.meshes.push(m); };
    add(solid, new PropMaterial(hinge), shadow); const dm = getMaterial('M_decal').clone(); dm.name = 'M_decal_prop'; dm.onBeforeCompile = (s) => { s.uniforms.uHinge = hinge.at; s.uniforms.uSwing = hinge.swing; s.vertexShader = swing(s.vertexShader); }; dm.customProgramCacheKey = () => 'propdecal'; add(decal, dm, false);
  }
  begin() { this.n = 0; }
  /** matrix: world transform. open: 0..1 door, lamp: 0..1 brightness of the glowing parts. */
  push(matrix, open = 0, lamp = 1) { if (this.n >= this.max) return; for (const m of this.meshes) m.setMatrixAt(this.n, matrix); this.state.setXY(this.n, open, lamp); this.n++; }
  end() { for (const m of this.meshes) { m.count = this.n; m.visible = this.n > 0; if (this.n) m.instanceMatrix.needsUpdate = true; } if (this.n) this.state.needsUpdate = true; }
}

const _p = new Vector3(), _m = new Matrix4();
/** Rough visibility test, so that far or hidden instances cost nothing. always: keep it within this distance whatever the view (it may cast a shadow into it). */
export function worthDrawing(camera, matrix, radius = 1.2, range = 75, always = 3) { _p.setFromMatrixPosition(matrix); const d = _p.distanceTo(camera.position); if (d > range) return false; if (d < radius + always) return true; _p.applyMatrix4(_m.copy(camera.matrixWorld).invert()); if (_p.z > radius) return false; const k = Math.tan((camera.fov * Math.PI) / 360) * -_p.z; return Math.abs(_p.y) < k * 1.15 + radius && Math.abs(_p.x) < k * camera.aspect * 1.15 + radius; }
