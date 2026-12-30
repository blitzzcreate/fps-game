// Saltstone (part eleven, section 23 of docs/ARCHITECTURE.md): ctx.render.saltstone. Salt sawn in blocks, sixty years dry, and now it rains. One shared shader for every wall, pier, floor and tomb. White, a little like wax: light goes into it and comes out again somewhere else, so whatever is thin glows with what stands behind it. Wet it shines, and water runs down it in grooves it has made itself.
// Never rime (blue, feathers), never crystal (glassy cubes), and granite beside it is always dark.
// Geometry, all but `position` may be missing. docs/handoff/render.md has the same for whoever models and drives it:
//   normal
//   masks  vec4, what Blender bakes into COLOR_0: r occlusion (1 open), g worn edge, b thinness (0: half a metre of salt or more, 1: two centimetres), a 1 = draw the joints of the sawn blocks while it is whole
//   melt   vec4, per instance or per vertex: x wear 0 whole .. 1/3 worn .. 2/3 thin .. 1 gone, y wetness 0..1 (0.5 rain, 1 a stream), z more light behind it than the lamps give, w a number of its own 0..1
// Light through it, worked out and not traced: the sun (sheltered under a roof like the sky), the nearest lamps on the far side of a face, the sky all round. How far it gets depends on the thickness, warm colours furthest.
import { Color, DataTexture, MeshStandardMaterial, NoColorSpace, RGBAFormat, Vector4 } from 'three';
import { defineMaterial, sharedTexture } from './materials.js'; import { crustUniforms, vec3of } from './crust.js'; import { rimeUniforms } from './rime.js'; import { CUT_LAMP } from './water.js'; import { HOLE_LIGHT_GLSL, holeUniforms } from './holes.js';

/** Lamps that shine through at once: the nearest ones. */ export const SALT_LAMPS = 8;
/** What a metre of it leaves of each colour, as an exponent: red goes furthest. */ export const DEPTH = [6.2, 7.7, 10.2];
/** Metres of one tile of the texture, of a course, of a flagstone. */ const TILE = 1.2, COURSE = 0.45, LONG = 0.9, FLAG = 1.5;
export const saltTexture = () => sharedTexture('minster_salt');

const PARS = /* glsl */`
varying vec3 vSsP, vSsX, vSsY; varying vec4 vSsMask, vSsMelt;
uniform sampler2D tSalt, tFrost; uniform float uRain, uWearTime; uniform vec4 uSsLamp[${SALT_LAMPS}]; uniform int uSsLamps; vec3 ssThru = vec3(0.0); float ssAO = 1.0, ssWet = 0.0;
${HOLE_LIGHT_GLSL}
vec2 ssHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
/** Joints of the blocks at q (metres): x how much of a joint, yz slope of its edges, w a tone for the block. wall: courses in bond, or flags on a floor. */
vec4 ssJoint(vec2 q, bool wall, float px) {
  vec2 s = wall ? vec2(${LONG.toFixed(2)}, ${COURSE.toFixed(2)}) : vec2(${FLAG.toFixed(2)}), c = q / s; if (wall) c.x += 0.5 * mod(floor(c.y), 2.0) + 0.17 * ssHash(vec2(floor(c.y), 3.0)).x; vec2 id = floor(c), f = (fract(c) - 0.5) * s, e = s * 0.5 - abs(f); float d = min(e.x, e.y), w = 0.005 + px * 0.6;
  vec2 out_ = e.x < e.y ? vec2(sign(f.x), 0.0) : vec2(0.0, sign(f.y)); return vec4(smoothstep(w + 0.004, w * 0.4, d) * min(1.0, 0.009 / w), out_ * smoothstep(0.022, 0.004, d) * (1.0 - smoothstep(0.004, 0.012, px)), ssHash(id + 5.0).x - 0.5);
}
`;
const SURFACE = /* glsl */`
{
  vec3 X = normalize(vSsX), Y = normalize(vSsY), Z = cross(X, Y), nl = vec3(dot(normal, X), dot(normal, Y), dot(normal, Z)), w3 = pow(abs(nl), vec3(6.0)); w3 /= w3.x + w3.y + w3.z; vec3 P = vSsP, wp = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, wn = inverseTransformDirection(normal, viewMatrix);
  float seed = vSsMelt.w, wear = clamp(vSsMelt.x, 0.0, 1.0), px = max(length(dFdx(P)), length(dFdy(P))), near = 1.0 - smoothstep(0.004, 0.022, px); vec3 O = vec3(3.7, 1.9, 5.3) * seed;
  float tool = 1.0 - 0.88 * smoothstep(0.10, 0.42, wear), carved = 1.0 - vSsMask.a * (1.0 - smoothstep(0.12, 0.45, wear)), side = 1.0 - w3.y, up = smoothstep(0.35, 0.9, wn.y);
  // Dressed faces, from three sides; each only where it counts.
  vec4 s = vec4(0.0); vec3 b = vec3(0.0); vec4 J = vec4(0.0); for (int i = 0; i < 3; i++) { float k = i == 0 ? w3.x : i == 1 ? w3.y : w3.z; if (k < 0.04) continue; vec2 q = i == 0 ? P.zy : i == 1 ? P.xz : P.xy; vec4 j = vec4(0.0); if (carved < 0.99) { j = ssJoint(q, i != 1, px); J.x += k * j.x; J.w += k * j.w; }
    vec4 t = texture2D(tSalt, (q + (i == 0 ? O.zy : i == 1 ? O.xz : O.xy) + floor(j.w * 7.0) * 0.31 * (1.0 - carved)) / ${TILE.toFixed(1)}); vec2 g = (t.xy * 2.0 - 1.0) * tool * mix(0.35, 1.0, near) * (i == 1 ? 0.55 : 0.8) + j.yz * 0.9 * (1.0 - carved); s += k * t; b += k * (i == 0 ? vec3(0.0, g.y, g.x) : i == 1 ? vec3(g.x, 0.0, g.y) : vec3(g.x, g.y, 0.0)); }
  J.x *= 1.0 - carved; J.w *= 1.0 - carved;
  // How wet: rain where there is sky, a hole overhead, and whatever the hazards say.
  float sky = 1.0;
  #if defined( USE_ENVMAP )
  sky = smoothstep(0.62, 0.97, hpShelter(wp));
  #endif
  float under = clamp(vSsMelt.y, 0.0, 1.0); ssWet = clamp(max(uRain * sky * mix(0.35, 1.0, smoothstep(-0.6, 0.15, wn.y)), max(under, uRain * hpHoleWet(wp))), 0.0, 1.0);
  // Runnels: grooves the water has cut, deeper the longer it runs; what runs in them now is a film that moves down.
  float a = abs(nl.x) > abs(nl.z) ? P.z : P.x; vec2 r1 = vec2(a * 1.55 + O.x, P.y * 0.085 + O.y), r2 = vec2(a * 4.1 + O.z, P.y * 0.21); float g1 = texture2D(tFrost, r1).g, g2 = texture2D(tFrost, r2).g, dg = (texture2D(tFrost, r1 + vec2(0.010, 0.0)).g - g1) * 0.9 + (texture2D(tFrost, r2 + vec2(0.012, 0.0)).g - g2) * 0.55, groove = smoothstep(0.62, 0.20, g1 * 0.65 + g2 * 0.35), cutIn = side * (0.10 * ssWet + 0.95 * smoothstep(0.06, 0.70, wear));
  float flow = side * ssWet * smoothstep(0.50, 0.78, texture2D(tFrost, vec2(a * 2.3 + O.z, P.y * 0.11 + uWearTime * (0.13 + 0.55 * under))).g * 0.7 + groove * 0.35); float along = -dg * cutIn * 2.6; b += abs(nl.x) > abs(nl.z) ? vec3(0.0, 0.0, along) : vec3(along, 0.0, 0.0);
  float stands = up * ssWet * smoothstep(0.40, 0.62, texture2D(tFrost, P.xz * 0.43 + O.xz).g * 0.7 + 0.3 * (1.0 - s.b)); b *= 1.0 - 0.9 * max(stands, 0.45 * flow);
  if (stands > 0.01 && uRain > 0.0 && near > 0.0) { vec2 q = P.xz / 0.19, id = floor(q), h = ssHash(id); float t = uWearTime * (1.3 + 0.8 * h.x) + h.y * 7.0, k = fract(t); vec2 d = fract(q) - 0.3 - 0.4 * ssHash(id + floor(t) * 3.7); float l = length(d), e = (l - k * 0.34) / 0.05; vec2 o = d / max(l, 1e-3) * e * exp(-e * e) * (1.0 - k) * stands * near * 0.55; b.xz += o; }
  normal = normalize(normal + X * b.x + Y * b.y + Z * b.z);
  // Colour. Ivory, never blue; clear veins let one look in and are greyer; wet salt is darker and deeper; along the foot it has drunk sixty years of dirt.
  float edge = vSsMask.g, thin = clamp(vSsMask.b + 0.20 * edge + 0.42 * smoothstep(0.25, 0.80, wear) * (0.88 + 0.16 * groove), 0.0, 1.0), foot = smoothstep(0.55, 0.0, P.y + (g2 - 0.5) * 0.5) * side * vSsMask.a;
  vec3 col = diffuse * (0.80 + 0.40 * s.b) * (1.0 + 0.10 * J.w) * mix(1.04, 0.84, s.a); col = mix(col, diffuse * 1.05, 0.5 * max(edge, smoothstep(0.2, 0.6, wear))); col *= 1.0 - 0.52 * J.x; col *= mix(vec3(1.0), vec3(0.80, 0.755, 0.69), foot * 0.7); col *= mix(vec3(1.0), vec3(0.90, 0.88, 0.83), cutIn * groove * 0.55); col *= 1.0 - ssWet * (0.13 + 0.10 * s.a); col = mix(col, diffuse * vec3(0.86, 0.90, 0.92), 0.55 * under * (0.4 + 0.6 * flow)); // slush
  diffuseColor.rgb = col; roughnessFactor = mix(0.66 + 0.25 * (0.5 - s.b) - 0.10 * edge, 0.10 + 0.22 * (1.0 - max(max(stands, flow), under * 0.8)), ssWet * 0.92); metalnessFactor = 0.0;
  ssAO = 0.46 + 0.54 * vSsMask.r; /* light goes round corners in it: a hollow in salt is grey at most, dark is what granite is */ ssThru = exp(-vec3(${DEPTH.map((v) => v.toFixed(1)).join(', ')}) * (1.0 - thin) * (1.07 - 0.20 * s.a) * (1.0 - 0.18 * ssWet)) * (0.90 + 0.2 * s.b); // twice as fast as in clear salt: it scatters on the way
}
`;
/** Light through the stone, and in at the edges. */
const THROUGH = /* glsl */`
{
  vec3 wp = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, N = inverseTransformDirection(normal, viewMatrix), V = normalize(cameraPosition - wp), in_ = vec3(0.0); float open = 1.0;
  #if defined( USE_ENVMAP )
  open = hpShelterHere;
  #endif
  reflectedLight.indirectDiffuse *= ssAO; reflectedLight.directDiffuse *= mix(1.0, ssAO, 0.3); reflectedLight.indirectSpecular *= mix(1.0, ssAO, 0.7);
  #if NUM_DIR_LIGHTS > 0
  { vec3 L = inverseTransformDirection(directionalLights[0].direction, viewMatrix), c = directionalLights[0].color * open; float back = smoothstep(0.35, -0.75, dot(N, L)), at = max(dot(-V, L), 0.0); in_ += c * back * (0.30 + 1.3 * at * at * at); }
  #endif
  for (int i = 0; i < ${SALT_LAMPS}; i++) { if (i >= uSsLamps) break; vec3 l = uSsLamp[i].xyz - wp; float d2 = dot(l, l); l *= inversesqrt(d2); float at = max(dot(-V, l), 0.0); in_ += ${vec3of(CUT_LAMP)} * uSsLamp[i].w * smoothstep(0.45, -0.65, dot(N, l)) * (0.55 + 1.9 * at * at) / (1.0 + d2 * 0.55); }
  in_ += vec3(1.0, 0.66, 0.36) * 3.2 * clamp(vSsMelt.z, 0.0, 1.0);
  in_ /= 1.0 + 0.22 * dot(in_, vec3(0.3333)); // a lamp close behind it may glow, not burn
  if (uHoleN > 0) reflectedLight.indirectDiffuse += diffuseColor.rgb * ssAO * (hpHoleLight(wp, N) + 0.35 * ssThru * hpHoleLight(wp, vec3(0.0, 1.0, 0.0)));
  // Sky from all round gets into what is thin as well, which is why an edge of salt is never quite dark.
  totalEmissiveRadiance += ssThru * (in_ * 0.3183 * 1.25 + reflectedLight.indirectDiffuse * 0.45);
}
`;
const SUM = 'vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;';
const swap = (src, a, b) => { if (!src.includes(a)) console.warn('[saltstone] shader has changed:', a); return src.replace(a, b); };

/** material({tint, own}): one shared material per tint; own: a copy that may be changed, dispose of it yourself. setLamps(list): the lamps that shine through it, [{pos: Vector3 (world), power}]; `pos` and `power` may change afterwards. update(camera position): the renderer calls it once a frame. */
export function createSaltstone() {
  const made = new Map(); let lamps = [], sorted = []; const blank = new DataTexture(new Uint8Array([128, 128, 128, 90]), 1, 1, RGBAFormat); blank.colorSpace = NoColorSpace; blank.needsUpdate = true;
  const u = { /* the picture comes with the part: until it is there, plain salt */ tSalt: { get value() { const t = saltTexture(); return t.image?.width ? t : blank; } }, tFrost: rimeUniforms.tFrost, uRain: crustUniforms.uRain, uWearTime: crustUniforms.uWearTime, uSsLamp: { value: Array.from({ length: SALT_LAMPS }, () => new Vector4()) }, uSsLamps: { value: 0 }, ...holeUniforms };
  const compile = function (s) {
    Object.assign(s.uniforms, u); s.vertexShader = swap(swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 masks, melt; varying vec3 vSsP, vSsX, vSsY; varying vec4 vSsMask, vSsMelt;'), '#include <project_vertex>', `
      vSsMask = masks; vSsMelt = melt; { mat4 M = modelMatrix; vec3 q = transformed;
      #ifdef USE_INSTANCING
      M = M * instanceMatrix; { float k = smoothstep(0.9, 1.0, melt.x); transformed.y *= 1.0 - 0.96 * k; } // the last half second: it goes down into its own puddle
      #endif
      vSsP = q * vec3(length(M[0].xyz), length(M[1].xyz), length(M[2].xyz)); vSsX = (viewMatrix * vec4(normalize(M[0].xyz), 0.0)).xyz; vSsY = (viewMatrix * vec4(normalize(M[1].xyz), 0.0)).xyz; }
#include <project_vertex>`);
    let f = swap(s.fragmentShader, '#include <common>', `#include <common>\n${PARS}`); f = swap(f, '#include <emissivemap_fragment>', SURFACE); f = swap(f, '#include <aomap_fragment>', THROUGH);
    s.fragmentShader = swap(f, SUM, `// A wet white wall with a low sun in it may glitter, not flare.\n      totalSpecular = min(reflectedLight.directSpecular, vec3(4.0)) + min(reflectedLight.indirectSpecular, vec3(3.0));\n${SUM}`);
  };
  const make = (c) => { const m = new MeshStandardMaterial({ name: 'M_saltstone', color: c, roughness: 0.6, metalness: 0 }); m.defaultAttributeValues = { masks: [1, 0, 0, 1], melt: [0, 0, 0, 0.5], normal: [0, 1, 0] }; m.onBeforeCompile = compile; m.customProgramCacheKey = () => 'saltstone'; m.userData.saltstone = true; return m; };
  const api = {
    /** Uniforms all of them share. */ u, get used() { return made.size > 0; },
    material({ tint = null, own = false } = {}) { const c = new Color(tint ?? 0xe9e4da); if (own) return make(c); const key = c.getHexString(); let m = made.get(key); if (!m) made.set(key, (m = make(c))); return m; },
    /** Ask for its picture, so that it arrives with the part. */ fetch() { saltTexture(); },
    setLamps(list = []) { lamps = list; sorted = [...list]; },
    update(eye) {
      if (!made.size) return; const n = (u.uSsLamps.value = Math.min(SALT_LAMPS, sorted.length)); if (!n || !eye) return; for (const l of sorted) l.d_ = l.pos.distanceTo(eye); sorted.sort((a, b) => a.d_ - b.d_); const far = sorted[n]?.d_ ?? 1e9;
      for (let i = 0; i < n; i++) { const l = sorted[i]; u.uSsLamp.value[i].set(l.pos.x, l.pos.y, l.pos.z, 7 * (l.power ?? 1) * Math.min(1, Math.max(0, (far - l.d_) / (far * 0.15)))); }
    },
    get lamps() { return lamps; }, reset() {},
  };
  defineMaterial('M_saltstone', () => api.material()); return api;
}
