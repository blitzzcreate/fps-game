// Paint and surfaces used only by the vehicles. Imported by index.js and, by itself, by the model viewer.
import { MeshStandardMaterial } from 'three'; import { defineMaterial, sharedTexture, wearGlobals } from '../render/materials.js';

// Freight container liveries: sun-bleached, scraped, streaked.
defineMaterial('M_box_oxide', { paint: 0x7c3a22, rough: 0.58, wear: 0.62, rust: 0.62, grime: 0.7, dust: 0.36 });
defineMaterial('M_box_blue', { paint: 0x2f5169, rough: 0.56, wear: 0.6, rust: 0.55, grime: 0.68, dust: 0.36 });
defineMaterial('M_box_sand', { paint: 0xa8916a, rough: 0.6, wear: 0.6, rust: 0.55, grime: 0.72, dust: 0.38 });
defineMaterial('M_box_green', { paint: 0x4a5c49, rough: 0.58, wear: 0.6, rust: 0.55, grime: 0.7, dust: 0.36 });
defineMaterial('M_box_white', { paint: 0xb9b6ac, rough: 0.55, wear: 0.62, rust: 0.6, grime: 0.8, dust: 0.34 });
defineMaterial('M_box_orange', { paint: 0xa9491a, rough: 0.55, wear: 0.62, rust: 0.55, grime: 0.68, dust: 0.36 });
// Crawler links: polished by the salt on the outside, caked in the corners.
defineMaterial('M_track', { paint: 0x4a4742, rough: 0.44, metal: 0.9, wear: 0.75, rust: 0.3, grime: 0.7, dust: 0.55, bare: 0x9c978d });
// Galvanised pipework and lagging for the refinery.
defineMaterial('M_galv', { paint: 0x9aa09f, rough: 0.5, metal: 0.72, wear: 0.3, rust: 0.34, grime: 0.6, dust: 0.3 });
defineMaterial('M_lagging', { paint: 0xb5ac98, rough: 0.72, metal: 0.25, wear: 0.4, rust: 0.42, grime: 0.8, dust: 0.36, normal: 0.7 });

// Scanned clutter: one atlas for every prop (tools/blender/convoy/props.mjs), dusted with the same salt as the painted parts.
class PropMaterial extends MeshStandardMaterial {
  constructor() { super({ color: 0xffffff, roughness: 1, metalness: 1, map: sharedTexture('props/clutter_a', true) }); this.isPropMaterial = true; this.uniforms_ = { tNRM: { value: sharedTexture('props/clutter_nrm') }, tDetail: { value: sharedTexture('wear_detail') }, uSaltColor: wearGlobals.uSaltColor, uDustBoost: wearGlobals.uDustBoost }; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, this.uniforms_); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPropPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPropPos = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tNRM, tDetail; uniform vec3 uSaltColor; uniform float uDustBoost; varying vec3 vPropPos; vec4 pNrm; float pDust;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { pNrm = texture2D(tNRM, vMapUv); vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix); float up = smoothstep(0.35, 0.95, wn.y); vec4 d = texture2D(tDetail, vPropPos.xz * 0.45 + vPropPos.y * 0.21); float n = d.b * 0.45 + d.r * 0.3 + d.g * 0.25;
          float dc = clamp((0.34 + uDustBoost * 0.35) * up + 0.05, 0.0, 0.95); pDust = smoothstep(1.0 - dc - 0.10, 1.0 - dc + 0.16, n); diffuseColor.rgb = mix(diffuseColor.rgb, uSaltColor * (0.86 + 0.2 * d.r), pDust * 0.9); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(pNrm.b, 0.93, pDust);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp((1.0 - pNrm.a) / 0.75, 0.0, 1.0) * (1.0 - pDust);')
      .replace('#include <normal_fragment_maps>', `{ vec2 nx = (pNrm.xy * 2.0 - 1.0) * (1.0 - 0.6 * pDust); vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 st0 = dFdx(vMapUv), st1 = dFdy(vMapUv); vec3 q1p = cross(q1, normal), q0p = cross(normal, q0), T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y; float det = max(dot(T, T), dot(B, B)), sc = det == 0.0 ? 0.0 : inversesqrt(det); normal = normalize(normal + (T * sc) * nx.x - (B * sc) * nx.y); }`);
  }
  customProgramCacheKey() { return 'convoyProp'; }
}
defineMaterial('M_props', () => new PropMaterial());
// Tarpaulins: sun-bleached canvas, stiff with salt.
defineMaterial('M_canvas', { paint: 0x857b5f, rough: 0.94, wear: 0.02, rust: 0.12, grime: 0.85, dust: 0.5, normal: 0.9, scale: 1.6 });
defineMaterial('M_canvas_orange', { paint: 0xb0531f, rough: 0.92, wear: 0.02, rust: 0.1, grime: 0.8, dust: 0.5, normal: 0.9, scale: 1.6 });
