// Full-screen passes: one big triangle, one material.
import { BufferAttribute, BufferGeometry, HalfFloatType, LinearFilter, Mesh, NoBlending, NoColorSpace, OrthographicCamera, ShaderMaterial, WebGLRenderTarget } from 'three';
const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1), geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
export class Pass {
  constructor(fragmentShader, uniforms = {}, { defines, vertexShader = VERT, ...opts } = {}) {
    for (const k in uniforms) if (uniforms[k] === null || typeof uniforms[k] !== 'object' || !('value' in uniforms[k])) uniforms[k] = { value: uniforms[k] };
    this.u = uniforms; this.material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms, defines: defines ?? {}, depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false, fog: false, ...opts }); this.mesh = new Mesh(geo, this.material); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
  }
  render(renderer, target) { renderer.setRenderTarget(target); renderer.render(this.mesh, cam); }
  define(name, value) { const d = this.material.defines; if (d[name] === value || (value === false && !(name in d))) return; if (value === false) delete d[name]; else d[name] = value; this.material.needsUpdate = true; }
  dispose() { this.material.dispose(); }
}
/** HDR colour target without depth. */
export const colorTarget = (w, h, o = {}) => { const t = new WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, ...o }); t.texture.colorSpace = NoColorSpace; return t; };
