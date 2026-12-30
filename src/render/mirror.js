// Still water (part eleven, section 23 of docs/ARCHITECTURE.md): ctx.render.mirror. The last picture of the game: the flats a hand deep from edge to edge, not a breath of wind, Basin Nine standing on them and the whole evening sky twice. Also the flooded flats round the minster while it still rains, and the puddles inside.
//   - What stands in it: with `planar` on, one more look at the world from under the water (Mirror.render): a share of the size of the picture, without small things, effects, hands, ambient occlusion or shadow maps of its own (it reads the ones that are there). Off, before the first look, and on `low`: the sky from the environment map and the low sun, nothing else.
//   - One plane at a time: `level` (world y). The environment says which, by where the camera is; a sheet a hand higher or lower only errs by that hand.
//   - Geometry: level, facing up; `flood` (float, per vertex or instance, 1 where missing): 0 dry, in between it stands in the low places first, 1 all of it. material({kind: 'sheet' | 'puddle', bed}): a puddle has a soft edge of its own and is blended; bed: the colour of the floor under it.
//   - Rings: rain (wearGlobals.uRain) and one for every foot, ring(pos, power). `drops` 0..1: single last drops, wide apart. `breeze` 0..1: cat's-paws far out.
import { Color, DoubleSide, Matrix4, PerspectiveCamera, Plane, ShaderMaterial, Sphere, Vector3, Vector4, WebGLRenderTarget, HalfFloatType, LinearFilter } from 'three';
import { ATMO_GLSL, atmoUniforms } from './atmosphere.js'; import { crustUniforms } from './crust.js'; import { panTexture } from './brine.js'; import { rimeUniforms } from './rime.js'; import { SHADOW_GLSL, SHELTER_GLSL, lightUniforms } from './lighting.js'; import { HOLE_LIGHT_GLSL, holeUniforms } from './holes.js';

/** three.js layer of what is worth seeing twice. */ export const TWICE = 2;
/** Size of the second look against the picture, and its samples, by quality: none on low. A third each way is a ninth of the pixels. */
export const SHARE = { low: 0, medium: 0.4, high: 0.5, ultra: 0.6 }, SAMPLES = { medium: 0, high: 2, ultra: 4 };
/** Rings of feet at once. */ const RINGS = 6; /** Things smaller than this on the screen (radius over distance) are not looked at twice. */ const SMALL = 0.006;

const VERT = /* glsl */`
attribute float flood; varying vec3 vPos; varying float vFlood;
void main() { vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  p = instanceMatrix * p;
  #endif
  p = modelMatrix * p; vPos = p.xyz; vFlood = flood; gl_Position = projectionMatrix * viewMatrix * p; }`;
const FRAG = /* glsl */`
#include <common>
${ATMO_GLSL} ${SHADOW_GLSL} ${SHELTER_GLSL} ${HOLE_LIGHT_GLSL}
varying vec3 vPos; varying float vFlood; uniform samplerCube tEnv; uniform sampler2D tTwice, tPan, tFrost; uniform mat4 uTwice; uniform vec4 uLook; // how much of the second look there is, tan of half the angle of view up, its aspect, height of the plane
uniform float uFlood, uEnvGain, uMTime, uRain, uDrops, uBreeze, uDisc; uniform vec3 uBed, uSunCol, uSkyE; uniform vec4 uRing[${RINGS}]; uniform int uRings; uniform vec4 uTown;
vec2 mHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
/** Rings of drops: slope of the water. some: share of the cells that get one. */
vec2 mDrops(vec2 p, float cell, float t, float some) { vec2 q = p / cell, id = floor(q), r = mHash(id); float s = t * (0.8 + 0.5 * r.x) + r.y * 7.0, k = fract(s); vec2 n = mHash(id + floor(s) * 3.7), c = 0.3 + 0.4 * n, d = (fract(q) - c) * cell; if (n.x * 0.7 + n.y * 0.3 > some) return vec2(0.0); float l = length(d), e = (l - k * cell * 0.34) / (cell * 0.032); return d / max(l, 1e-3) * e * exp(-e * e) * (1.0 - k) * (1.0 - k); }
/** On low nobody looks twice: a row of white fronts stands in for the town (an oval, uTown: middle, half axes), so that the sun does not shine through it. x: how much of a wall a ray meets, y: light on it. */
vec2 fronts(vec3 p, vec3 R, vec3 L) { vec2 o = (p.xz - uTown.xy) / uTown.zw, d = R.xz / uTown.zw; float a = dot(d, d), b = dot(o, d), c = dot(o, o) - 1.0, q = b * b - a * c; if (c <= 0.0 || b >= 0.0 || q <= 0.0) return vec2(0.0); float t = (-b - sqrt(q)) / a, y = p.y + R.y * t; vec2 n = o + d * t; float g = atan(n.y, n.x) * 26.0, top = 5.4 + 4.2 * mHash(vec2(floor(g), 7.0)).x * step(0.25, mHash(vec2(floor(g), 3.0)).y); return vec2(smoothstep(top + 0.4, top - 0.4, y), max(dot(normalize(n / uTown.zw), normalize(L.xz + 1e-4)), 0.0)); }
vec3 envAt(vec3 R, float rough) { return textureLod(tEnv, R, rough).rgb * uEnvGain; }
void main() {
  vec3 ray = vPos - cameraPosition; float dist = length(ray); vec3 V = -ray / max(dist, 1e-4); V.y = abs(V.y); vec2 P = vPos.xz, fx = dFdx(P), fy = dFdy(P); float pl = max(length(fx), length(fy)), ps = min(length(fx), length(fy));
  float c0 = texture2D(tFrost, P / 61.0).g, c1 = texture2D(tFrost, P / 9.7 + 0.31).g; vec2 L = P / 21.0 + (vec2(c1, c0) - 0.5) * 0.05, pan = texture2D(tPan, L).rg; // plates of salt four metres across with a raised rim, as they are out there
  float rim = smoothstep(0.35, 0.95, pan.r + (c1 - 0.5) * 0.2), high = 0.10 + 0.42 * c0 + 0.22 * c1 + 0.16 * rim, w = 1.0, flood = clamp(vFlood * uFlood, 0.0, 1.0); if (flood < 0.999) { float level = flood * 1.12 - 0.02, s = 0.02 + pl * 0.02; w = smoothstep(high - s, high + 0.05 + s, level); }
  #ifndef SOFT
  if (w < 0.5) discard;
  #else
  if (w < 0.01) discard;
  #endif
  // The water. Nothing moves it but what falls in, a foot, and far out a breath of air that comes and goes in patches.
  vec2 q = P / 6.3 + uMTime * vec2(0.006, -0.004); const float H = 0.02; float s0 = texture2D(tPan, q).a; vec2 slope = vec2(texture2D(tPan, q + vec2(H, 0.0)).a - s0, texture2D(tPan, q + vec2(0.0, H)).a - s0) * 0.010 * (1.0 - smoothstep(0.05, 0.5, ps));
  float shelter = smoothstep(0.62, 0.97, hpShelter(vPos)), rain = uRain * max(shelter, hpHoleWet(vPos)), close = 1.0 - smoothstep(0.015, 0.09, ps); if (rain * close > 0.004) slope += rain * close * 0.62 * (mDrops(P, 0.36, uMTime * 1.6, 0.8) + mDrops(P.yx + 5.3, 0.23, uMTime * 1.9, 0.8)); if (uDrops * close > 0.004) slope += close * 0.55 * (mDrops(P, 1.7, uMTime * 0.55, uDrops * 0.55) + mDrops(P.yx + 3.1, 1.1, uMTime * 0.7, uDrops * 0.45));
  for (int i = 0; i < ${RINGS}; i++) { if (i >= uRings) break; vec4 r = uRing[i]; vec2 d = P - r.xy; float l = length(d), e = (l - r.z * 1.3) / (0.05 + r.z * 0.09); slope += d / max(l, 1e-3) * (e * exp(-e * e) + 0.6 * (e + 2.2) * exp(-(e + 2.2) * (e + 2.2))) * r.w * 0.30; }
  float paw = uBreeze * smoothstep(60.0, 260.0, dist) * smoothstep(0.55, 0.80, texture2D(tFrost, vec2(P.x / 1700.0 + uMTime * 0.0011, P.y / 620.0)).g * 0.75 + c0 * 0.25), rough = max(paw * 0.9, rain * (1.0 - close) * 0.8);
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y)); float NV = clamp(dot(N, V), 0.015, 1.0); vec3 R = reflect(-V, N); R.y = max(R.y, 0.004); R = normalize(R);
  // What stands in it.
  vec3 refl = envAt(R, 0.6 + 2.2 * rough), L0 = uAtmo[2].xyz; { float mu = max(dot(R, L0), 0.0), wide = 1.0 + 9.0 * rough; refl += uSunCol * uDisc * shelter * (pow(mu, 3000.0 / wide) * 7.0 / wide + pow(mu, 160.0) * 0.16) * (1.0 - uLook.x); }
  if (uLook.x < 0.5 && uTown.z > 0.0) { vec2 k = fronts(vPos, R, L0); refl = mix(refl, 0.70 * 0.3183 * (uSkyE * vec3(1.35, 1.05, 0.92) + uSunCol * k.y * 0.85), k.x * (1.0 - 0.6 * rough)); }
  if (uLook.x > 0.0) {
    vec4 c = uTwice * vec4(vPos.x, uLook.w, vPos.z, 1.0); vec2 uv = c.xy / c.w; vec2 f = normalize(ray.xz + 1e-5), t = vec2(dot(slope, f), slope.x * f.y - slope.y * f.x); vec2 off = vec2(t.y * V.y / uLook.z, t.x) / uLook.y; uv += clamp(off, vec2(-0.12), vec2(0.12));
    // Still water smears what stands in it downwards, a little: more the further off, most where the air touches it.
    float smear = (0.0006 + 0.0022 * smoothstep(20.0, 400.0, dist) + 0.030 * rough) / uLook.y; vec3 sum = vec3(0.0); float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); for (int i = 0; i < 5; i++) { float k = (float(i) + jit) / 5.0 - 0.5; sum += min(texture2D(tTwice, clamp(uv + vec2(k * smear * 0.12, k * smear * 2.0), vec2(0.002), vec2(0.998))).rgb, vec3(40.0)); }
    refl = mix(refl, sum * 0.2, uLook.x);
  }
  // Water mirrors more here than it does in nature when one looks down at it: it is what one has come for.
  float F = 0.045 + 0.955 * pow(1.0 - NV, 3.6); F = mix(F, F * 0.72, rough);
  // The floor under a hand of water: salt, white and drowned.
  vec3 lit = (uSkyE * mix(0.25, 1.0, shelter) + uSunCol * max(L0.y, 0.0) * 0.7 * shelter) * 0.3183; if (uHoleN > 0) lit += hpHoleLight(vPos, vec3(0.0, 1.0, 0.0)); float fine = 1.0 - smoothstep(0.02, 0.12, pl), c2 = texture2D(tFrost, P / 1.9 + V.xz * 0.02).g;
  vec3 bed = uBed * (0.80 + 0.25 * c1 + 0.22 * (c2 - 0.5) * fine) * mix(1.0, 1.30, rim * 0.8) * vec3(0.86, 0.96, 1.0) * mix(0.62, 1.0, smoothstep(0.10, 0.9, V.y)); vec3 col = bed * lit * (1.0 - F) + refl * F; col += lit * 0.16 * min(length(slope) * 1.6, 1.0) * max(rain, 0.3);
  float a = 1.0; if (flood < 0.999) { float shore = smoothstep(0.55, 1.0, w); col = mix(bed * lit * 0.62, col, shore); a = w; } col = atmoApply(col, ray);
  #ifdef SOFT
  gl_FragColor = vec4(col, a);
  #else
  gl_FragColor = vec4(col, 1.0);
  #endif
}`;

const _v = new Vector3(), _q = new Vector4(), _c = new Vector4(), _p = new Plane(), _s = new Sphere(), UP = new Vector3(0, 1, 0), BIAS = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
/** Put `cam` where `eye` would stand under a water level at y, looking up as it looks down, with everything under the water cut away. out: from the world to its picture, 0..1. */
export function reflect(eye, y, cam, out) {
  eye.updateMatrixWorld(); const p = _v.setFromMatrixPosition(eye.matrixWorld), e = eye.matrixWorld.elements, x = p.x, h = p.y, z = p.z; cam.position.set(x, 2 * y - h, z); cam.up.set(e[4], -e[5], e[6]); cam.lookAt(x - e[8], 2 * y - h + e[9], z - e[10]); cam.far = eye.far; cam.near = eye.near; cam.updateMatrixWorld(); cam.projectionMatrix.copy(eye.projectionMatrix); cam.projectionMatrix.elements[8] *= -1; out.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).premultiply(BIAS);
  // The near plane becomes the water (Lengyel, "Oblique View Frustum Depth Projection and Clipping").
  _p.setFromNormalAndCoplanarPoint(UP, _v.set(x, y, z)).applyMatrix4(cam.matrixWorldInverse); const m = cam.projectionMatrix.elements; _c.set(_p.normal.x, _p.normal.y, _p.normal.z, _p.constant); _q.set((Math.sign(_c.x) + m[8]) / m[0], (Math.sign(_c.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); _c.multiplyScalar(2 / _c.dot(_q)); m[2] = _c.x; m[6] = _c.y; m[10] = _c.z + 1 - 0.0005; m[14] = _c.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); return cam;
}
/** Is a thing worth a second look? eye: the camera; y: the water. */
export function worth(o, eye, y) {
  if (o.userData.once || [].concat(o.material).some((m) => m.userData?.mirror || m.name === 'M_water' || (m.transparent && !m.isMeshStandardMaterial))) return false; if (!o.frustumCulled) return !/^salt/.test(o.name); let b = o.boundingSphere ?? null; if (b === null) { if (o.isInstancedMesh || o.isSkinnedMesh) { o.computeBoundingSphere?.(); b = o.boundingSphere; } else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); b = o.geometry.boundingSphere; } } if (!b) return true;
  _s.copy(b).applyMatrix4(o.matrixWorld); return _s.center.y + _s.radius > y + 0.05 && _s.radius / Math.max(_s.center.distanceTo(eye) - _s.radius, 0.1) > SMALL;
}

export function createMirror() {
  const made = new Map(), rings = []; let now = 0, rt = null, n = 0, drawn = false, cam = null; const marked = new Set();
  const u = { ...atmoUniforms, uHpLight: lightUniforms.uHpLight, ...holeUniforms, tEnv: { value: null }, uEnvGain: { value: 1 }, tTwice: { value: null }, tPan: { get value() { return panTexture(); } }, tFrost: rimeUniforms.tFrost, uTwice: { value: new Matrix4() }, uLook: { value: new Vector4(0, 1, 1.78, 0) }, uMTime: { value: 0 }, uRain: crustUniforms.uRain, uDrops: { value: 0 }, uBreeze: { value: 0 }, uDisc: { value: 1 }, uSunCol: { value: new Color() }, uSkyE: { value: new Color(0.3, 0.3, 0.4) }, uRing: { value: Array.from({ length: RINGS }, () => new Vector4()) }, uRings: { value: 0 }, /** The town as an oval: x, z, half axes; 0: none. */ uTown: { value: new Vector4() } };
  const api = {
    u, /** World y of the water that is looked into. */ level: 0.12, /** A second look at the world is wanted. */ planar: false, /** Single drops, 0..1. */ get drops() { return u.uDrops.value; }, set drops(v) { u.uDrops.value = v; }, get breeze() { return u.uBreeze.value; }, set breeze(v) { u.uBreeze.value = v; },
    /** own: a copy with a flood of its own on top of the attribute: userData.flood.value. */ material({ kind = 'sheet', bed = 0xbdb9b0, own = false } = {}) { const c = new Color(bed), key = `${kind}/${c.getHexString()}/${own ? made.size : ''}`; let m = made.get(key); if (m) return m; const soft = kind === 'puddle'; m = new ShaderMaterial({ name: 'M_mirror', vertexShader: VERT, fragmentShader: FRAG, defines: soft ? { SOFT: 1 } : {}, uniforms: { ...u, uBed: { value: c }, uFlood: { value: 1 } }, transparent: soft, depthWrite: true, side: DoubleSide, fog: false }); m.defaultAttributeValues = { flood: [1] }; m.userData.mirror = true; m.userData.flood = m.uniforms.uFlood; made.set(key, m); return m; },
    ring(pos, power = 0.5) { if (!made.size) return; if (rings.length >= RINGS) rings.shift(); rings.push({ x: pos.x, z: pos.z, t: now, p: Math.min(1, power) }); },
    /** Once a frame. sun: the key light. */
    update(time = 0, env = null, gain = 1) { now = time; u.uMTime.value = time % 3600; u.tEnv.value = env; u.uEnvGain.value = gain; for (let i = rings.length - 1; i >= 0; i--) if (time - rings[i].t > 2.4 || time < rings[i].t) rings.splice(i, 1); u.uRings.value = rings.length; rings.forEach((r, i) => { const a = time - r.t; u.uRing.value[i].set(r.x, r.z, a, r.p * (1 - a / 2.4) ** 2); }); },
    /** The second look. Goes before the picture itself. Returns the draw calls it cost. */
    render(r, scene, eye, w, h, quality) {
      const share = SHARE[quality] ?? 0, L = u.uLook.value; if (!api.planar || !share || !made.size || eye.position.y <= api.level + 0.01) { L.x = 0; if (rt && !api.planar) { rt.dispose(); rt = null; u.tTwice.value = null; } if (!api.planar) api.forget(); return 0; }
      const W = Math.max(2, Math.round(w * share)), H = Math.max(2, Math.round(h * share)), samples = SAMPLES[quality] ?? 0; if (rt && rt.samples !== samples) { rt.dispose(); rt = null; } if (!rt) { rt = new WebGLRenderTarget(W, H, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, samples, depthBuffer: true }); u.tTwice.value = rt.texture; } else if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
      if (n++ % 24 === 0) scene.traverse((o) => { if (o.isLight) { o.layers.enable(TWICE); return; } if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || !o.material) return; const on = !!(o.layers.mask & 1) && worth(o, eye.position, api.level); if (on) { o.layers.enable(TWICE); marked.add(o); } else if (marked.delete(o)) o.layers.disable(TWICE); });
      cam ??= new PerspectiveCamera(); reflect(eye, api.level, cam, u.uTwice.value); cam.layers.set(TWICE); L.set(1, Math.tan((eye.fov * Math.PI) / 360), eye.aspect, api.level); const before = r.info.render.calls, target = r.getRenderTarget(), auto = scene.matrixWorldAutoUpdate, shadows = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false; u.tTwice.value = null; /* nothing may read what it is writing */
      r.setRenderTarget(rt); r.clear(true, true, false); r.render(scene, cam); r.setRenderTarget(target); r.shadowMap.needsUpdate = shadows; scene.matrixWorldAutoUpdate = auto; u.tTwice.value = rt.texture; return r.info.render.calls - before;
    },
    /** Take the marks off again. */ forget() { if (!marked.size) return; for (const o of marked) o.layers.disable(TWICE); marked.clear(); n = 0; },
    reset() { rings.length = 0; api.planar = false; u.uTown.value.set(0, 0, 0, 0); u.uDrops.value = 0; u.uBreeze.value = 0; u.uLook.value.x = 0; },
  }; return api;
}
