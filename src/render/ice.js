// The surface of the ice (part nine, section 21 of docs/ARCHITECTURE.md): ctx.render.ice. Two kinds in one shader: dark clear ice over water, black-green, one sees into it (cracks as white planes, strings of bubbles, whatever stands under it); and glaze, a thin milky skin on solid ground.
// Geometry, all but `position` may be missing: `normal`, and `ice` (vec4, written by whoever draws the sheets): x 1 ice .. 0 open water, y 0..1 dark and wet (about to go), z 0..1 grit, w metres to the nearest bank / 4.
//   - It is a standard material with its own surface, so sun, shadows, sky, lamps, muzzle flashes and haze come from where everybody else's do. No refraction pass: depth is parallax, a few looks along the bent line of sight; clear ice lets a little of what is really below shine through.
//   - The pattern lies in world metres, on the plane a face mostly looks along, so sheets, slopes and the sides of a block all fit together without a uv.
//   - What is dark is dangerous: open water and ice about to go mirror less than they should, or at a flat angle they would be as bright as the sky and nobody would see them.
//   - Under the roof of the cold store the lamps nearest to the camera stand in it as highlights.
import { AddEquation, Color, CustomBlending, DoubleSide, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, Vector4 } from 'three';
import { COLDSTORE, inStore, lampsOf } from './canal.js'; import { CUT_LAMP } from './water.js'; import { CRACK_PX, RIME_PARS, rimeUniforms } from './rime.js';

/** Lamps in the ice at once. */ export const ICE_LAMPS = 10;
/** Tiles of the texture in metres: wide cracks, fine cracks, bubbles, clouds. */ const WIDE = 9.7, FINE = 3.1, BUBBLE = 2.3, CLOUD = 13;
const PARS = /* glsl */`
varying vec4 vIce; varying vec3 vIceW, vIceN;
uniform float uIceTime; uniform vec4 uIceLamp[${ICE_LAMPS}]; uniform int uIceLamps;
float iA = 1.0, iRough = 0.1, iDull = 0.0; vec3 iTilt = vec3(0.0);
${RIME_PARS}
/** A crack of half width w metres at p, in a tile of t metres; px: metres a pixel. Thinner than a pixel it gets fainter, not thinner. */
float iCrack(vec2 p, float t, float w, float px) { float d = (1.0 - texture2D(tFrost, p / t).r) * t * ${(CRACK_PX / 512).toFixed(5)}, e = max(max(w, t * 0.0022), px * 0.7); return smoothstep(e + px * 0.6, e * 0.25, d) * min(1.0, w / (px * 0.7)); }
float iCloud(vec2 p, float t) { return texture2D(tFrost, p / t).g; }
/** The lamps under the roof, as the ice mirrors them. */
vec3 iLamps(vec3 n, vec3 p, float rough) { vec3 V = normalize(cameraPosition - p), sum = vec3(0.0); float a = max(rough * rough, 0.010), a2 = a * a;
  for (int i = 0; i < ${ICE_LAMPS}; i++) { if (i >= uIceLamps) break; vec3 d = uIceLamp[i].xyz - p; float q = dot(d, d); d *= inversesqrt(q); float nl = dot(n, d); if (nl <= 0.0) continue; vec3 H = normalize(d + V); float nh = max(dot(n, H), 0.0), t = nh * nh * (a2 - 1.0) + 1.0, f = 0.03 + 0.97 * pow(1.0 - max(dot(V, H), 0.0), 5.0); sum += vec3(${CUT_LAMP.map((v) => v.toFixed(2)).join(', ')}) * (uIceLamp[i].w * nl * f * a2 / (4.0 * PI * t * t * max(q, 0.6)) / max(0.25, max(dot(n, V), nl))); }
  return min(sum, vec3(5.0)); }
`;
const SURFACE = /* glsl */`
{
  vec3 n = normalize(vIceN) * (gl_FrontFacing ? 1.0 : -1.0), an = abs(n), V = normalize(cameraPosition - vIceW), T, B; vec2 P;
  if (an.y > 0.55) { P = vIceW.xz; T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 0.0, 1.0); } else if (an.x > an.z) { P = vIceW.zy; T = vec3(0.0, 0.0, 1.0); B = vec3(0.0, 1.0, 0.0); } else { P = vIceW.xy; T = vec3(1.0, 0.0, 0.0); B = vec3(0.0, 1.0, 0.0); }
  vec2 fx = dFdx(P), fy = dFdy(P); float pl = max(length(fx), length(fy)), ps = min(length(fx), length(fy)), px = mix(ps, pl, 0.35), near = 1.0 - smoothstep(0.012, 0.055, pl);
  // Along the bent line of sight: how far the pattern moves for every metre one looks into the ice.
  vec3 t = V - n * dot(V, n); vec2 into = -vec2(dot(t, T), dot(t, B)) / 1.31; into /= sqrt(max(1.0 - dot(into, into), 0.2));
  float c0 = iCloud(P, CLOUD_), c1 = iCloud(P + 3.7, 2.9), c2 = iCloud(P + 1.9, 0.71), rag = (c1 - 0.5) * 0.30 + (c2 - 0.5) * 0.22;
  float solid = smoothstep(0.42, 0.58, vIce.x + rag * step(0.004, vIce.x) * step(vIce.x, 0.996)), rim = (1.0 - smoothstep(0.62, 0.97, vIce.x + rag * 0.5)) * solid, dark = clamp(max(vIce.y, rim), 0.0, 1.0), wet = smoothstep(0.0, 0.7, dark), bank = vIce.w * 4.0;
  vec3 tint = diffuseColor.rgb, white = vec3(0.70, 0.79, 0.84);
  #ifdef GLAZE
    // Milky: air frozen in, thicker in some places than in others, fine cracks, what it lies on dimly under it.
    float milk = 0.30 + 0.42 * c0 + 0.22 * c1, crack = max(iCrack(P, FINE_, 0.0035, px), 0.7 * iCrack(P.yx + 5.1, 1.27, 0.0016, px) * near), deep = 0.35 * iCrack(P + into * 0.05, FINE_, 0.022, px) + 0.25 * near * texture2D(tFrost, (P + into * 0.03) / 1.1).b;
    vec3 col = tint * (0.62 + 0.40 * milk); col = mix(col, white, clamp(0.55 * crack + 0.4 * deep, 0.0, 0.85)); iA = clamp(0.52 + 0.42 * milk + crack * 0.3, 0.0, 1.0); iRough = 0.13 + 0.26 * smoothstep(0.35, 0.95, c2 * 0.55 + c1 * 0.45);
    float frosted = 0.30 * smoothstep(0.62, 0.95, c0 * 0.5 + c1 * 0.5);
  #else
    // Dark and clear. A crack is a plane that goes down: the same line looked up at four depths, softer and greener the deeper.
    float crack = max(iCrack(P, WIDE_, 0.012, px), 0.75 * iCrack(P.yx + 2.3, FINE_, 0.0035, px)), plane = 0.0, bub = 0.0;
    for (int i = 0; i < 4; i++) { float z = 0.035 + 0.085 * float(i); vec2 q = P + into * z; plane += (0.34 - 0.065 * float(i)) * iCrack(q, WIDE_, 0.030 + 0.045 * z * 4.0, px); if (i > 0) plane += (0.16 - 0.03 * float(i)) * iCrack(q.yx + 2.3, FINE_, 0.012 + 0.02 * z, px); }
    if (near > 0.0) { float s = smoothstep(0.25, 0.75, iCloud(P + 7.3, 6.1)); bub = near * s * (0.55 * texture2D(tFrost, (P + into * 0.11) / BUBBLE_).b + 0.34 * texture2D(tFrost, (P + into * 0.24 + 0.77) / BUBBLE_).b + 0.20 * texture2D(tFrost, (P + into * 0.31 + 1.31) / (BUBBLE_ * 1.7)).b); }
    float cloud = smoothstep(0.55, 1.0, iCloud(P + into * 0.16, CLOUD_)) * (0.55 + 0.45 * iCloud(P + into * 0.22, 1.9)), body = 0.34 + 0.35 * c0;
    vec3 col = tint * vec3(0.72, 1.0, 0.86) * body; col = mix(col, white * vec3(0.62, 0.80, 0.80), clamp(plane * 0.60 + bub * 0.75 + cloud * 0.22, 0.0, 0.8)); col = mix(col, white, 0.72 * crack);
    iA = clamp(0.87 + 0.13 * smoothstep(0.004, 0.03, pl) + plane * 0.3 + bub + cloud * 0.3 + crack, 0.0, 1.0); iRough = 0.055 + 0.17 * smoothstep(0.45, 1.0, c1 * 0.6 + c2 * 0.4);
    iDull = 0.20;
    float frosted = 0.85 * smoothstep(0.70, 0.92, c0 * 0.62 + c1 * 0.38);
  #endif
  vec2 slope = (vec2(iCloud(P + vec2(0.09, 0.0), 2.9) - iCloud(P - vec2(0.09, 0.0), 2.9), iCloud(P + vec2(0.0, 0.09), 2.9) - iCloud(P - vec2(0.0, 0.09), 2.9))) * 0.055;
  // Blown rime in the lee of nothing in particular, and a furred seam along every bank.
  { float seam = smoothstep(0.75, 0.05, bank + (c1 - 0.5) * 0.7 + (c2 - 0.5) * 0.25), h = texture2D(tFrost, P * 1.3).a, want = max(frosted * mix(0.35, 1.0, uFrost), seam * mix(0.45, 0.95, uFrost)) * (1.0 - wet), r = smoothstep(1.0 - want - 0.12, 1.0 - want + 0.12, 0.36 * h + 0.40 * c2 + 0.24 * c1 + 0.04) * step(0.01, want); vec3 s = hpSparkle(P);
    col = mix(col, hpRimeColor(P), r * 0.93); iA = mix(iA, 1.0, r); iRough = mix(iRough, mix(0.85, 0.20, s.z), r); vec2 b = vec2(h - texture2D(tFrost, P * 1.3 + vec2(0.0024, 0.0)).a, h - texture2D(tFrost, P * 1.3 + vec2(0.0, 0.0024)).a) * 1.3; slope = mix(slope, mix(b, s.xy, s.z), r); }
  // About to go: the air is out of it, water stands on it, the cracks open.
  col = mix(col, vec3(0.006, 0.011, 0.012) + 0.10 * col * crack, 0.94 * wet); iA = mix(iA, 0.97, wet); iRough = mix(iRough, 0.05, wet); slope *= 1.0 - 0.8 * wet; iDull = mix(iDull, 0.72, wet);
  // Open water, with a broken white lip round it.
  if (solid < 1.0) { vec2 q = P * 0.8 + vec2(uIceTime * 0.05, -uIceTime * 0.037), r = P * 0.47 - vec2(uIceTime * 0.041, uIceTime * 0.02); vec2 w = vec2(iCloud(q + vec2(0.05, 0.0), 1.0) - iCloud(q, 1.0), iCloud(q + vec2(0.0, 0.05), 1.0) - iCloud(q, 1.0)) + vec2(iCloud(r + vec2(0.05, 0.0), 1.0) - iCloud(r, 1.0), iCloud(r + vec2(0.0, 0.05), 1.0) - iCloud(r, 1.0));
    float o = 1.0 - solid; col = mix(col, vec3(0.0035, 0.007, 0.0075), o); iA = mix(iA, 0.95, o); iRough = mix(iRough, 0.05, o); slope = mix(slope, w * 0.16, o); iDull = mix(iDull, 0.62, o); }
  { float lip = smoothstep(0.0, 0.5, solid) * smoothstep(1.0, 0.5, solid); col = mix(col, white, lip * 0.75); iRough = mix(iRough, 0.6, lip); iDull *= 1.0 - lip; }
  // Grit: brown-pink rock salt, thrown by the shovel. Grains of two sizes, slush between them.
  if (vIce.z > 0.003) { float g = clamp(vIce.z, 0.0, 1.0) * solid, k = hpRimeHash(floor(P * 62.0) + 3.0).x, coarse = texture2D(tFrost, P / 0.62).b, m = clamp(0.30 * k * near + 0.30 * (1.0 - near) * 0.5 + 0.40 * c2 + 0.30 * c1 + 0.45 * coarse, 0.0, 1.0), on = smoothstep(1.0 - g * 1.12, 1.0 - g * 1.12 + 0.20, m);
    vec3 grain = mix(vec3(0.30, 0.150, 0.110), vec3(0.56, 0.36, 0.29), 0.55 * k + 0.45 * coarse) * (0.75 + 0.45 * c1); col = mix(col, grain, on); iA = mix(iA, 1.0, on); iRough = mix(iRough, 0.95, on); iDull *= 1.0 - on; vec2 b = (hpRimeHash(floor(P * 62.0) + 9.0) - 0.5) * 0.9 * near; slope = mix(slope, b, on); }
  iA = mix(iA, 1.0, smoothstep(0.02, 0.07, pl)); iTilt = -(T * slope.x + B * slope.y); diffuseColor.rgb = col;
}
`.replaceAll('WIDE_', WIDE.toFixed(2)).replaceAll('FINE_', FINE.toFixed(2)).replaceAll('BUBBLE_', BUBBLE.toFixed(2)).replaceAll('CLOUD_', CLOUD.toFixed(2));
const SUM = 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
const swap = (src, a, b) => { if (!src.includes(a)) console.warn('[ice] shader has changed:', a); return src.replace(a, b); };

/** material({tint, glaze}): one shared material per tint and kind. glaze: the thin milky kind on solid ground, else dark clear ice over water. update(eye, time): the renderer calls it once a frame, the stand-in too (without arguments). */
export function createIce() {
  const made = new Map(), lamps = lampsOf(COLDSTORE), u = { ...rimeUniforms, uIceTime: { value: 0 }, uIceLamp: { value: Array.from({ length: ICE_LAMPS }, () => new Vector4()) }, uIceLamps: { value: 0 } };
  const compile = function (s) {
    Object.assign(s.uniforms, u); s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 ice; varying vec4 vIce; varying vec3 vIceW, vIceN;'), '#include <project_vertex>', `#include <project_vertex>
      { vIce = ice; vec4 q = vec4(transformed, 1.0); vec3 m = objectNormal;
      #ifdef USE_INSTANCING
      q = instanceMatrix * q; m = mat3(instanceMatrix) * m;
      #endif
      vIceW = (modelMatrix * q).xyz; vIceN = mat3(modelMatrix) * m; }`);
    let f = s.fragmentShader; f = swap(f, '#include <common>', `#include <common>\n${PARS}`); f = swap(f, '#include <map_fragment>', SURFACE); f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = iRough;');
    f = swap(f, '#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(iTilt, 0.0)).xyz);');
    // A low sun in smooth ice is a blinding thing. It may glitter, not burn a hole in the picture.
    // Ice is lit from within: where the sun is kept off it the whole of it goes dark, mirror and all, or whoever stands on it would seem to float.
    f = swap(f, SUM, `
      #if NUM_DIR_LIGHTS > 0
      { float full = dot(material.diffuseContribution * directionalLights[0].color, vec3(1.0)) * saturate(dot(normal, directionalLights[0].direction)) * RECIPROCAL_PI; if (full > 1e-5) reflectedLight.indirectSpecular *= mix(0.58, 1.0, clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) / full, 0.0, 1.0)); }
      #endif
      // Under the roof a twentieth of a bright sky is still more than all the lamps: it is lit walls that stand in the ice there, not the day.
      if (uIceLamps > 0) { float in_ = smoothstep(0.75, 0.25, hpShelterHere); vec3 q = inverseTransformDirection(normal, viewMatrix), v = normalize(cameraPosition - vIceW), m = reflect(-v, q); float f = 0.02 + 0.98 * pow(1.0 - saturate(dot(q, v)), 5.0); reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, reflectedLight.indirectSpecular * 0.10 + f * (hpCutGlow(vIceW + m * 2.5, m) + vec3(1.0, 0.78, 0.54) * mix(0.006, 0.045, smoothstep(0.7, 0.05, m.y))), in_); }
      totalSpecular = min(reflectedLight.directSpecular, vec3(9.0)) + reflectedLight.indirectSpecular; if (uIceLamps > 0) totalSpecular += iLamps(inverseTransformDirection(normal, viewMatrix), vIceW, material.roughness); totalSpecular *= 1.0 - iDull;\nvec3 outgoingLight = totalDiffuse * iA + totalSpecular; diffuseColor.a = iA;`);
    f = swap(f, '#include <fog_fragment>', '#ifdef USE_FOG\n{ vec4 h = atmoHaze(vFogRay); gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - h.a) + h.rgb * h.a * iA; }\n#endif'); s.fragmentShader = f;
  };
  return {
    /** Uniforms all of them share. */ u,
    material({ tint = null, glaze = false } = {}) {
      const c = new Color(tint ?? (glaze ? 0xb9ccd6 : 0x2c4650)), key = `${c.getHexString()}/${glaze}`; let m = made.get(key); if (m) return m;
      m = new MeshStandardMaterial({ name: glaze ? 'M_glaze' : 'M_ice', color: c, roughness: glaze ? 0.3 : 0.1, metalness: 0, side: DoubleSide, transparent: true, depthWrite: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor });
      m.forceSinglePass = true; if (glaze) m.defines = { ...m.defines, GLAZE: '' }; m.defaultAttributeValues = { ice: [1, 0, 0, 2], normal: [0, 1, 0] }; m.onBeforeCompile = compile; m.customProgramCacheKey = () => (glaze ? 'glaze' : 'ice'); made.set(key, m); return m;
    },
    /** eye: the camera; time: seconds. */
    update(eye = null, time = 0) {
      u.uIceTime.value = time % 3600; const n = eye && made.size && inStore(eye, 24) ? Math.min(ICE_LAMPS, lamps.length) : 0; u.uIceLamps.value = n; if (!n) return; for (const l of lamps) l.d_ = l.distanceTo(eye); lamps.sort((a, b) => a.d_ - b.d_); const far = lamps[n]?.d_ ?? 1e9;
      for (let i = 0; i < n; i++) { const l = lamps[i]; u.uIceLamp.value[i].set(l.x, l.y, l.z, 8 * l.power * Math.min(1, Math.max(0, (far - l.d_) / (far * 0.12)))); }
    },
  };
}
