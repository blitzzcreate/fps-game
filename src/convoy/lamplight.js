// Lamp light on the second train. Blender bakes the light of every work lamp, slag trough and furnace mouth on a Vesper car into the grime mask
// (tools/blender/convoy/vkit.py); here it comes back as warm light. Costs nothing per lamp, has soft shadows, and never lights anything that moves by.
import { MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { WearMaterial, sharedTexture } from '../render/materials.js';

/** Brightness that a stored 1.0 stands for; LMAX in vkit.py. */ const LMAX = 6;
/** uLampGain: strength of all baked lamp light. uSlagTime: seconds, moves the molten slag. uSlagHeat: its brightness. */
export const lampGlobals = { uLampGain: { value: 1.35 }, uSlagTime: { value: 0 }, uSlagHeat: { value: 1 } };
const LIGHT = /* glsl */`
  vec3 lampLight(float k) { float e = k * k * ${LMAX.toFixed(1)}; return mix(vec3(1.0, 0.34, 0.085), vec3(1.0, 0.56, 0.25), smoothstep(0.02, 1.1, e)) * e * uLampGain; }`;
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
const swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] lamp light: shader has changed,', what); return src.replace(a, b); };
/** Give a wear shader the baked light. lit: GLSL expression, 1 where masks.b holds light and 0 where it holds grime. */
export function injectLampLight(s, lit) {
  s.uniforms.uLampGain = lampGlobals.uLampGain;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uLampGain; float wLamp;${LIGHT}`);
  s.fragmentShader = swap(s.fragmentShader, 'vec4 M = vMasks;', `vec4 M = vMasks; wLamp = M.b * ${lit}; M.b = mix(M.b, 0.5 * (1.0 - M.r), ${lit});`, 'masks');
  s.fragmentShader = swap(s.fragmentShader, TOTAL, `reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - 0.45 * wMetal) * lampLight(wLamp);\n${TOTAL}`, 'light sum');
}
/** Wear material with a pattern (tread, walkway) under lamp light. Plain ones go through the palette instead. */
export class LitWearMaterial extends WearMaterial {
  onBeforeCompile(s) { super.onBeforeCompile(s); injectLampLight(s, '1.0'); }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'Lamp'; }
  clone() { return new this.constructor(this.wear); }
}
/** Firebrick laid in running bond, from the metre UVs. */
export class BrickMaterial extends LitWearMaterial {
  onBeforeCompile(s) {
    super.onBeforeCompile(s);
    s.fragmentShader = swap(s.fragmentShader, '// Salt dust settles', `{ vec2 b = vWearUv / vec2(0.23, 0.085); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 id = floor(b), f = fract(b); vec2 px = fwidth(vWearUv) / vec2(0.23, 0.085); vec2 j = smoothstep(vec2(0.0), vec2(0.045, 0.11) + px, f) * smoothstep(vec2(0.0), vec2(0.045, 0.11) + px, 1.0 - f);
        float r = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), m = mix(j.x * j.y, 0.72, clamp(max(px.x, px.y) - 0.25, 0.0, 1.0)); col *= mix(0.30, 0.72 + 0.55 * r, m); col = mix(col, col * vec3(0.55, 0.5, 0.5), step(0.82, r) * m); wRough = mix(1.0, wRough, m); }
  // Salt dust settles`, 'bricks');
  }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'Brick'; }
}
/** Shared materials (decals, scanned props) with masks.b as lamp light. */
export function litStandard(base, key) {
  const before = base.onBeforeCompile; base.onBeforeCompile = function (s, r) {
    before?.call(this, s, r); s.uniforms.uLampGain = lampGlobals.uLampGain; if (!/attribute vec4 masks/.test(s.vertexShader)) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks;');
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vLamp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp = masks.b;');
    s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uLampGain; varying float vLamp;${LIGHT}`), TOTAL, `reflectedLight.indirectDiffuse += diffuseColor.rgb * lampLight(vLamp);\n${TOTAL}`, key);
  }; base.customProgramCacheKey = () => key; return base;
}
export const litDecal = () => litStandard(new MeshStandardMaterial({ map: sharedTexture('decals', true), transparent: true, roughness: 0.66, metalness: 0.05, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'convoyLitDecal');

/** Molten slag: a slow bright flow under drifting plates of crust. Runs along the long side of its trough (masks.a), cooler near the walls (masks.r). */
export class SlagMaterial extends MeshBasicMaterial {
  /** fire: the same stuff seen through a furnace grate, licking upwards and hotter towards the bottom. */ constructor(fire = false) { super({ color: 0xffffff }); this.isSlagMaterial = true; this.fire = fire; this.userData.slag = !fire; if (fire) this.defines = { FIRE: '' }; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, { tDetail: { value: sharedTexture('wear_detail') }, uSlagTime: lampGlobals.uSlagTime, uSlagHeat: lampGlobals.uSlagHeat });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 masks; varying vec2 vSlag; varying float vRim;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlag = masks.a > 0.5 ? uv.yx : uv; vRim = masks.r;').replace('#include <uv_vertex>', '#include <uv_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tDetail; uniform float uSlagTime, uSlagHeat; varying vec2 vSlag; varying float vRim;').replace('#include <map_fragment>', /* glsl */`
      {
        #ifdef FIRE
        float t = uSlagTime * 3.0; vec2 p = vSlag * vec2(0.8, 1.6) + vec2(uSlagTime * 0.95, 0.0);
        #else
        float t = uSlagTime; vec2 p = vSlag;
        #endif
        vec2 w = texture2D(tDetail, p * 0.055 + vec2(t * 0.0021, -t * 0.0013)).ba - 0.5; vec2 q = p + w * 1.6; q.x -= t * 0.055;
        vec4 a = texture2D(tDetail, q * vec2(0.17, 0.26)), b = texture2D(tDetail, q * vec2(0.41, 0.55) + vec2(t * 0.004, 0.37)), c = texture2D(tDetail, p * 0.09 + vec2(-t * 0.006, t * 0.002) + w * 0.2);
        float n = a.b * 0.55 + b.b * 0.3 + a.r * 0.15, rim = smoothstep(0.35, 0.95, vRim);
        #ifdef FIRE
        rim = 1.0;
        #endif
        float crust = smoothstep(0.47, 0.57, n + (1.0 - rim) * 0.16 + (c.b - 0.5) * 0.35);
        float vein = 1.0 - smoothstep(0.0, 0.10, abs(a.g - 0.5 + (b.r - 0.5) * 0.3)); crust *= 1.0 - 0.85 * vein; float heat = mix(0.62 + 0.75 * c.b, 0.07 + 0.09 * b.r, crust); heat *= 0.94 + 0.06 * sin(t * 1.7 + p.x * 0.7);
        vec3 col = mix(vec3(0.8, 0.03, 0.002), vec3(1.0, 0.13, 0.006), smoothstep(0.05, 0.6, heat)); col = mix(col, vec3(1.0, 0.30, 0.022), smoothstep(0.65, 1.25, heat)); diffuseColor.rgb = col * pow(heat, 1.9) * 1.55 * uSlagHeat + vec3(0.012, 0.010, 0.010) * crust; }`);
  }
  customProgramCacheKey() { return this.fire ? 'convoyFire' : 'convoySlag'; }
  clone() { return new SlagMaterial(this.fire); }
}
