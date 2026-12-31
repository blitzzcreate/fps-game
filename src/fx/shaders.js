// GLSL shared by every FX material: soft depth, flipbooks and six-way lighting. Haze (vec4 fxHaze(world, eye): colour, amount) comes from src/render/atmosphere.js.

import { SPOT_GLSL } from './spots.js'; import { PIT_GLSL } from '../render/pit.js'; import { FOAM_GLSL, WATER_LINE } from './watergl.js'; import { MELT_LINE } from './meltgl.js'; import { LODE_BEND, LODE_LINE } from './lodegl.js';

/** Fragment: depth fade against the opaque scene. With uHasDepth 1 the pass has no depth buffer, so this is also the occlusion test. */
export const DEPTH = /* glsl */`
uniform highp sampler2D tDepth; uniform float uHasDepth; uniform vec2 uResolution, uNearFar;
float sceneZ() { float d = texture2D(tDepth, gl_FragCoord.xy / uResolution).x; return uNearFar.x * uNearFar.y / max(uNearFar.y - d * (uNearFar.y - uNearFar.x), 1e-6); }
float softFade(float z, float soft) { return uHasDepth > 0.5 ? clamp((sceneZ() - z) / max(soft, 0.001), 0.0, 1.0) : 1.0; }
`;

export const PUFF_VERT = /* glsl */`
${PIT_GLSL}${SPOT_GLSL}
attribute vec4 iA, iB, iC, iD, iE; // pos,size | rot,aspect,frame,sheet | tint,alpha | emission,heat,soft,erode | axis,mode+sun*0.9
uniform vec3 uSunDir; uniform vec4 uLP[NL]; uniform vec3 uLC[NL]; uniform float uNear, uNearK, uHot;
varying vec2 vUv; varying float vZ, vFade; varying vec4 vHaze; flat varying vec4 vC, vD; flat varying vec3 vSunL, vBy, vPt, vM;
void main() {
  vec3 c = iA.xyz; float s = iA.w, mode = floor(iE.w + 0.001), sun = clamp((iE.w - mode) / 0.9, 0.0, 1.0); vec3 F = cameraPosition - c; float dist = length(F); F /= max(dist, 1e-4); vec3 R, U;
  if (mode < 0.5) {
    vec3 cu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 up = normalize(mix(vec3(0.0, 1.0, 0.0), cu, smoothstep(0.86, 0.985, abs(F.y)))); R = normalize(cross(up, F)); U = cross(F, R);
    float cs = cos(iB.x), sn = sin(iB.x); vec3 r = R * cs + U * sn; U = U * cs - R * sn; R = r;
  } else if (mode < 1.5) { U = iE.xyz; R = cross(U, F); float l = length(R); R = l > 1e-3 ? R / l : vec3(1.0, 0.0, 0.0); F = cross(R, U); }
  else { F = iE.xyz; R = normalize(cross(abs(F.y) > 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), F)); U = cross(F, R); float cs = cos(iB.x), sn = sin(iB.x); vec3 r = R * cs + U * sn; U = U * cs - R * sn; R = r; }
  R *= sign(iB.y); vec3 w = c + R * (position.x * s) + U * (position.y * s * abs(iB.y)); vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv; vZ = -mv.z; vUv = position.xy * 0.5 + 0.5;
  vFade = mode < 1.5 ? smoothstep(uNear * 0.25 + s * 0.42 * uNearK, uNear + s * 1.35 * uNearK, dist) : 1.0;
  vHaze = fxHaze(w, cameraPosition); vC = iC; vD = iD; vM = vec3(iB.z, iB.w, sun); vSunL = vec3(dot(uSunDir, R), dot(uSunDir, U), dot(uSunDir, F)); vBy = vec3(R.y, U.y, F.y);
  vPt = vec3(0.0); for (int i = 0; i < NL; i++) { vec3 d = uLP[i].xyz - c; float l = length(d), a = max(0.0, 1.0 - l / max(uLP[i].w, 0.01)); vPt += uLC[i] * a * a / (0.35 + l * l * 0.25); }
  if (hpPitOn()) vPt += hpPitAir(c) * 3.2; vPt += fxSpots(c); // underground: what the salt carries, the mains, the cap lamp, machines
  vPt = vPt * uHot * uHot / (1.0 + 0.45 * max(vPt.r, max(vPt.g, vPt.b))); // a light inside its own fireball must not bleach it
  if (iC.w <= 0.0 && iD.x <= 0.0 || s <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

export const PUFF_FRAG = /* glsl */`
uniform sampler2D tScene; uniform float uHazeOn, uHot; uniform sampler2D tS0A, tS0B, tS1A, tS1B, tS2A, tS2B, tS3A, tS3B, tS4A, tS4B, tMisc, tNoise, tMV; uniform vec3 uSunCol, uAmbM, uAmbG; uniform float uTime;
varying vec2 vUv; varying float vZ, vFade; varying vec4 vHaze; flat varying vec4 vC, vD; flat varying vec3 vSunL, vBy, vPt, vM;
vec4 A, B;
void six(sampler2D ta, sampler2D tb, vec2 u0, vec2 u1, float k, vec2 dx, vec2 dy) {
  vec4 a0 = textureGrad(ta, u0, dx, dy), a1 = textureGrad(ta, u1, dx, dy); float w = a1.a * k; w /= max(w + a0.a * (1.0 - k), 1e-4); A = vec4(mix(a0.rgb, a1.rgb, w), mix(a0.a, a1.a, k));
  vec4 b0 = textureGrad(tb, u0, dx, dy), b1 = textureGrad(tb, u1, dx, dy); B = vec4(mix(b0.rgb, b1.rgb, w), mix(b0.a, b1.a, k));
}
/** Heat to colour: dull red, orange, yellow-white. */
vec3 fireRamp(float h) { return vec3(h * h * (1.6 - 0.6 * min(h, 1.0)), (0.44 + 0.34 * (1.0 - uHot)) * pow(h, 2.7), 0.10 * uHot * pow(h, 4.6)); }
void main() {
  vec2 uv = vUv, dx = dFdx(uv), dy = dFdy(uv); float fr = vM.x, sh = vM.y; vec3 col; float a;
  if (sh < 4.5) {
    float f0 = floor(fr), k = fr - f0, f1 = f0 + 1.0; if (sh > 2.5) { f0 = mod(f0, 64.0); f1 = mod(f1, 64.0); } else { f0 = min(f0, 63.0); f1 = min(f1, 63.0); }
    vec2 c0 = vec2(mod(f0, 8.0), 7.0 - floor(f0 / 8.0)), c1 = vec2(mod(f1, 8.0), 7.0 - floor(f1 / 8.0)); vec2 q = clamp(uv, 0.004, 0.996); dx *= 0.125; dy *= 0.125; if (vD.w < 0.0) { float bl = exp2(-vD.w); dx *= bl; dy *= bl; } // negative erosion: blurred by speed
    #ifdef MOTION
    { float si = floor(sh + 0.5); vec2 base = vec2(mod(si, 3.0), 1.0 - floor(si / 3.0 + 0.001)); const vec2 mvs = vec2(1.0 / 3.0, 0.5); vec2 m0 = (texture2D(tMV, (base + (c0 + q) * 0.125) * mvs).rg - 0.5) * MV_SCALE, m1 = (texture2D(tMV, (base + (c1 + q) * 0.125) * mvs).rg - 0.5) * MV_SCALE; vec2 q0 = clamp(q - m0 * k, 0.004, 0.996), q1 = clamp(q + m1 * (1.0 - k), 0.004, 0.996); c0 += q0; c1 += q1; }
    #else
    c0 += q; c1 += q;
    #endif
    c0 *= 0.125; c1 *= 0.125;
    if (sh < 0.5) six(tS0A, tS0B, c0, c1, k, dx, dy); else if (sh < 1.5) six(tS1A, tS1B, c0, c1, k, dx, dy); else if (sh < 2.5) six(tS2A, tS2B, c0, c1, k, dx, dy); else if (sh < 3.5) six(tS3A, tS3B, c0, c1, k, dx, dy); else six(tS4A, tS4B, c0, c1, k, dx, dy);
    if (sh > 2.5 && sh < 3.5) { float ft = smoothstep(0.0, 0.16, uv.y - abs(uv.x - 0.5) * 0.12); A.a *= ft; B.a *= ft; } // flames have no flat foot
    a = A.a;
    if (vD.w > 0.0) { float n = texture2D(tNoise, uv * 0.9 + vC.xy * 3.7).r; float e = vD.w; a *= smoothstep(e * 1.15 - 0.22, e * 1.15, a * 0.62 + n * 0.38); }
    a = clamp(a * vC.a, 0.0, 1.0);
    vec3 p = max(vSunL, 0.0), n = max(-vSunL, 0.0); p *= p; n *= n; float sun = dot(A.rgb, p) + dot(B.rgb, n); vec3 dl = A.rgb - B.rgb; float sum = dot(A.rgb + B.rgb, vec3(0.1667));
    vec3 lit = uSunCol * (sun * vM.z) + uAmbM * (0.25 + 0.9 * sum) + uAmbG * dot(dl, vBy) * 0.6 + vPt * (0.25 + 0.75 * sum);
    col = vC.rgb * lit * a;
    if (vD.x > 0.0) { float h = B.a * 1.25 * vD.y; col += fireRamp(h) * vD.x * mix(1.35 - 0.35 * uHot, uHot, smoothstep(0.35, 1.0, h)) * smoothstep(0.0, 0.08, B.a); }
  } else if (sh > 6.5) { // hot air: the opaque scene behind it, bent by rising noise
    vec2 g = uv * 2.0 - 1.0; float r2 = min(dot(g, g), 1.0), m = (1.0 - r2) * (1.0 - r2) * vC.a * uHazeOn; vec2 q = gl_FragCoord.xy / uResolution; vec2 nu = vec2(uv.x * 1.7, uv.y * 1.0 - uTime * 0.9) * (0.35 + 0.1 * vC.x); vec2 n = texture2D(tNoise, nu).rg - 0.5; n += (texture2D(tNoise, nu * 2.3 + 0.37).gr - 0.5) * 0.6;
    col = texture2D(tScene, clamp(q + n * m * vD.x / max(vZ, 1.0), 0.002, 0.998)).rgb; a = smoothstep(0.0, 0.25, m); float f = vFade * softFade(vZ, vD.z); a *= f; if (a < 0.01) discard; gl_FragColor = vec4(col * a, a); return;
  } else {
    float ch = floor(fr / 16.0), ce = fr - ch * 16.0; ce = floor(ce + 0.001); vec2 c = vec2(mod(ce, 4.0), 3.0 - floor(ce / 4.0)); float m; if (sh < 5.5 && fr < 1.5) { vec2 g = uv * 2.0 - 1.0; float r2 = min(dot(g, g), 1.0), e = 1.0 - r2; e *= e; m = fr < 0.5 ? e * exp(-2.6 * sqrt(r2)) : e * (exp(-r2 * 138.0) + 0.32 * exp(-r2 * 25.0) + 0.10 * exp(-r2 * 5.7)); }
    else { vec3 t = textureGrad(tMisc, (c + clamp(uv, 0.006, 0.994)) * 0.25, dx * 0.25, dy * 0.25).rgb; m = ch < 0.5 ? t.r : ch < 1.5 ? t.g : t.b; m *= m; }
    if (sh < 5.5) { col = vC.rgb * vD.x * uHot * m; a = m * vC.a; } // glow: emission, with optional darkening of what is behind it
    else { a = clamp(m * vC.a * 1.6, 0.0, 1.0); col = vC.rgb * (uSunCol * vM.z * (0.55 + 0.45 * vSunL.y) + uAmbM * 0.9 + vPt) * a + vC.rgb * vD.x * uHot * a; }
  }
  float f = vFade * softFade(vZ, vD.z); col = mix(col, vHaze.rgb * a, vHaze.a); col *= f; a *= f;
  if (max(max(col.r, col.g), max(col.b, a)) < 0.0015) discard;
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const SPARK_VERT = /* glsl */`
attribute vec4 iA, iB, iC, iD; // pos,birth | vel,life | colour,width | floorY,bounce,drag,gravity
uniform float uTime, uPx, uShutter, uHot; uniform vec3 uWind; varying vec2 vUv; varying vec3 vCol; varying float vZ, vHeat;
vec3 at(float t) {
  float k = max(iD.z, 0.02), e = 1.0 - exp(-k * t); vec3 w = uWind; vec3 p = iA.xyz + w * t + (iB.xyz - w) * (e / k); float g = iD.w;
  float vy = iB.y, y = iA.y, h = y - iD.x;
  if (g > 0.01) { // ballistic height with up to three bounces on the deck
    float tt = t; float th = (vy + sqrt(max(vy * vy + 2.0 * g * max(h, 0.0), 0.0))) / g; float b = 0.0;
    for (int i = 0; i < 4; i++) { if (tt <= th || i == 3) break; tt -= th; float vi = sqrt(max(vy * vy + 2.0 * g * max(h, 0.0), 0.0)) * iD.y; vy = vi; h = 0.0; th = 2.0 * vy / g; b += 1.0; }
    p.y = iD.x + max(h + vy * tt - 0.5 * g * tt * tt, 0.0) + 0.01; if (iD.x < -500.0) p.y = y + iB.y * e / k - 0.5 * g * t * t;
  } else { p.y = y + iB.y * e / k - 0.5 * g * t * t; p.xz += vec2(sin(t * 5.1 + iA.x * 31.0), cos(t * 4.3 + iA.z * 27.0)) * 0.05 * t * 2.0; p.y += sin(t * 3.7 + iA.w * 40.0) * 0.05; }
  return p;
}
void main() {
  float t = uTime - iA.w, u = t / iB.w; vUv = position.xy; vCol = vec3(0.0); vZ = 0.0; vHeat = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); if (t < 0.0 || u >= 1.0 || iB.w <= 0.0) return;
  vec3 p1 = at(t), p0 = at(max(t - uShutter, 0.0)); vec3 d = p1 - p0; vec4 v1 = viewMatrix * vec4(p1, 1.0), v0 = viewMatrix * vec4(p0, 1.0); float z = max(-v1.z, 0.02); if (-v0.z < 0.05 && -v1.z < 0.05) return;
  vec2 dir = v1.xy / z - v0.xy / max(-v0.z, 0.05); float l = length(dir); dir = l > 1e-5 ? dir / l : vec2(1.0, 0.0); vec2 side = vec2(-dir.y, dir.x);
  float wd = iC.w * (1.0 - 0.55 * u), mn = z * uPx * 0.75, ww = max(wd, mn); float cover = min(1.0, wd / mn);
  vec4 v = position.x > 0.0 ? v1 : v0; v.xy += side * position.y * ww + dir * position.x * ww; gl_Position = projectionMatrix * v; vZ = -v.z;
  float heat = 1.0 - u; float fl = 0.75 + 0.25 * sin(t * 90.0 + iA.x * 57.0 + iA.z * 91.0); vHeat = heat; vCol = iC.rgb * uHot * vec3(1.0, mix(0.35, 1.0, heat), mix(0.12, 1.0, heat * heat)) * (smoothstep(0.0, 0.35, heat)) * fl * mix(0.35, 1.0, cover);
}`;
export const SPARK_FRAG = /* glsl */`
varying vec2 vUv; varying vec3 vCol; varying float vZ, vHeat;
void main() {
  float r = clamp(1.0 - vUv.y * vUv.y, 0.0, 1.0); float tail = mix(0.25, 1.0, vUv.x * 0.5 + 0.5); float a = r * r * tail; vec3 c = vCol * a * softFade(vZ, 0.02); if (max(c.r, max(c.g, c.b)) < 0.002) discard; gl_FragColor = vec4(c, 0.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Heat to colour for slag and floors: dull red, orange, yellow. Never white, so molten metal stays the hottest colour on screen without bleaching. */
export const SLAG_RAMP = /* glsl */`
vec3 slagRamp(float h) { h = clamp(h, 0.0, 1.35); return vec3(h * h * 1.5, 0.52 * pow(h, 3.1), 0.075 * pow(h, 5.0)); }
`;

export const LINE_VERT = /* glsl */`
attribute vec4 iA, iB, iC, iD; // a,widthA | b,widthB | colour,seed | type,time,amp,soft
uniform float uPx, uTime, uHot; uniform vec3 uSunDir; varying vec2 vUv; varying vec3 vCol; varying float vZ, vLen, vSeed; flat varying vec4 vD; varying vec4 vHaze; varying vec3 vLit;
float h1(float n) { return fract(sin(n) * 43758.5453); }
float vn(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f) * 2.0 - 1.0; }
void main() {
  float s = position.x; vec3 a = iA.xyz, b = iB.xyz, d = b - a; float L = max(length(d), 1e-4); vec3 dir = d / L; vec3 p = a + d * s;
  if (iD.x > 2.5 && iD.x < 3.5) { // electric arc: jagged, re-rolled many times a second
    vec3 q = abs(dir.y) < 0.9 ? normalize(cross(dir, vec3(0.0, 1.0, 0.0))) : vec3(1.0, 0.0, 0.0), r = cross(dir, q); float e = sin(s * 3.14159), k = iC.w + floor(iD.y * 26.0) * 7.13;
    p += (q * (vn(s * 9.0 + k) * 0.7 + vn(s * 27.0 + k * 1.7) * 0.4) + r * (vn(s * 9.0 + k + 50.0) * 0.7 + vn(s * 27.0 + k * 1.3 + 90.0) * 0.4)) * e * iD.z;
  }
  if (iD.x > 6.5 && iD.x < 7.5) { // healing tether: a coil winding along the line
    vec3 q = abs(dir.y) < 0.9 ? normalize(cross(dir, vec3(0.0, 1.0, 0.0))) : vec3(1.0, 0.0, 0.0), r = cross(dir, q); float ph = s * L * 1.5 - uTime * 6.0 + iC.w, e = min(1.0, sin(s * 3.14159) * 2.2);
    p += (q * cos(ph) + r * sin(ph)) * iD.z * e + r * vn(s * L * 0.8 - uTime * 3.0 + iC.w) * 0.06 * e;
  } else if (iD.x > 5.5 && iD.x < 6.5) { vec3 q = abs(dir.y) < 0.95 ? normalize(cross(dir, vec3(0.0, 1.0, 0.0))) : vec3(1.0, 0.0, 0.0); p += (q * vn(s * L * 0.55 - uTime * 4.0 + iC.w) + cross(dir, q) * vn(s * L * 0.5 - uTime * 4.0 + iC.w + 40.0)) * 0.10 * iB.w * s * 2.0; } // molten: sways a little as it falls
  ${LODE_BEND}
  if (iD.x > 15.5) { } // a stream: straight down
  else if (iD.x > 14.5) p.y -= iD.z * s * s; // water falls
  else if (iD.x > 13.5) { // cloth: beats more and more towards its loose end
    vec3 q = abs(dir.y) < 0.9 ? normalize(cross(dir, vec3(0.0, 1.0, 0.0))) : vec3(1.0, 0.0, 0.0), r = cross(dir, q); float ph = s * 5.5 - uTime * iD.y + iC.w; p += (q * sin(ph) + r * sin(ph * 0.7 + 1.3) * 0.7) * iD.z * s - vec3(0.0, 0.10 * L * s * s, 0.0);
  }
  vec3 toCam = cameraPosition - p; float dist = length(toCam); vec3 side = cross(dir, toCam); float sl = length(side); side = sl > 1e-4 ? side / sl : vec3(0.0, 1.0, 0.0);
  vLit = vec3(0.0); if (iD.x > 8.5) { vec3 front = cross(side, dir); front *= sign(dot(front, toCam)); vLit = vec3(dot(uSunDir, side), dot(uSunDir, front), iD.x > 15.5 ? p.y : dot(uSunDir, dir)); }
  float w = mix(iA.w, iB.w, s), mn = dist * uPx * 0.7, ww = max(w, mn); p += side * position.y * ww; vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vZ = -mv.z; vUv = vec2(s, position.y); vCol = iC.rgb * uHot * min(1.0, 0.25 + 0.75 * w / mn); vD = iD; vLen = L; vSeed = iC.w; vHaze = fxHaze(p, cameraPosition);
}`;
export const LINE_FRAG = SLAG_RAMP + FOAM_GLSL + /* glsl */`
uniform sampler2D tNoise; uniform float uTime, uHot; uniform vec3 uSunCol, uAmbM; varying vec2 vUv; varying vec3 vCol; varying float vZ, vLen, vSeed; flat varying vec4 vD; varying vec4 vHaze; varying vec3 vLit;
void main() {
  float t = vD.x, a, g = clamp(1.0 - abs(vUv.y), 0.0, 1.0); vec3 c = vCol;
  if (t > 5.5 && t < 6.5) { // molten slag: an opaque rope, brightest in the middle, darker skin torn along the flow, breaking up at both ends
    float y = vUv.y, l = vUv.x * vLen; vec4 n1 = texture2D(tNoise, vec2(y * 0.16 + vSeed, l * 0.11 - uTime * 1.15)), n2 = texture2D(tNoise, vec2(y * 0.4 - vSeed, l * 0.30 - uTime * 2.6));
    float w = 0.70 + 0.30 * smoothstep(0.0, 0.12, vUv.x) - 0.10 * vUv.x; float e = w - abs(y) + (n1.r - 0.5) * 0.30 + (n2.g - 0.5) * 0.22 * (0.4 + vUv.x);
    float ends = min(vD.y - vUv.x, vUv.x - vD.z) * vLen + (n1.g - 0.5) * 1.6 - y * y * 0.9; if (vD.y >= 1.0) ends = max(ends, 0.0) + (vUv.x > 0.5 ? 1.0 : 0.0); if (vD.z <= 0.0) ends += vUv.x < 0.5 ? 1.0 : 0.0;
    float body = smoothstep(0.0, 0.10, e) * smoothstep(0.0, 0.25, ends); float heat = 0.88 + 0.30 * (n1.g - 0.35) - 0.30 * smoothstep(0.35, 1.0, abs(y) / w) - 0.42 * smoothstep(0.58, 0.9, n2.a) * smoothstep(0.1, 0.5, abs(y));
    float vis = softFade(vZ, vD.w) * smoothstep(0.1, 0.5, vZ); a = body * vis; if (a < 0.004) discard; c = slagRamp(heat) * vCol; c = mix(c, vHaze.rgb, vHaze.a * 0.6) * a; gl_FragColor = vec4(c, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (t > 8.5 && t < 11.5) { // 9: salt falling out of a tub, 10: steam roaring out of a grate, 11: rope. Lit bodies with a sunny and a shaded side. vCol = brightness, share of sun, opacity
    float y = vUv.y, l = vUv.x * vLen; vec3 k = vCol / max(uHot, 1e-3); float body, ny = y, shade = 1.0, wrap = 0.0;
    if (t < 9.5) { // the pattern belongs to the salt: it is measured from the head and falls with it
      float q = (1.0 - vUv.x) * vLen; vec4 n1 = texture2D(tNoise, vec2(y * 0.24 + vSeed, q * 0.055)), n2 = texture2D(tNoise, vec2(y * 0.85 - vSeed, q * 0.13 + 0.3)); float r = n1.r - 0.5, f = n2.g - 0.5;
      float e = 0.92 - abs(y) + r * 0.75 + f * 0.40 - 0.22 * (1.0 - vUv.x), head = q - 0.95 + r * 1.9 + f * 0.8 - y * y * 0.6, tail = l - 1.1 + (n2.r - 0.5) * 2.2 - y * y * 0.6;
      body = smoothstep(0.0, 0.13, e) * smoothstep(0.0, 0.22, head) * smoothstep(0.0, 0.7, tail) * smoothstep(-0.40, -0.20, f + 0.35 * vUv.x); ny = clamp(y * 1.15 + f * 1.1, -0.98, 0.98); shade = 0.52 + 0.48 * smoothstep(-0.24, 0.20, f + r * 0.6);
    } else if (t < 10.5) {
      float q = l - vD.y * uTime; vec4 n1 = texture2D(tNoise, vec2(y * 0.20 + vSeed, q * 0.060)), n2 = texture2D(tNoise, vec2(y * 0.55 - vSeed, q * 0.150 + 0.3)); float r = n1.r - 0.5, f = n2.g - 0.5, u = vUv.x;
      float e = 0.72 - abs(y) + (r * 0.95 + f * 0.55) * (0.35 + 0.65 * u); body = smoothstep(0.0, 0.26 + 0.40 * u, e) * smoothstep(1.0, 0.55, u + r * 0.5) * smoothstep(0.0, 0.03, u); ny = clamp(y * 1.05 + (r + f) * 0.9, -0.98, 0.98); shade = 0.74 + 0.26 * smoothstep(-0.28, 0.24, f + r * 0.8); wrap = 0.55;
    } else { float n = texture2D(tNoise, vec2(l * 0.9 + y * 0.35, 0.37)).g; body = smoothstep(1.0, 0.75, abs(y)); shade = 0.6 + 0.6 * n; }
    float sun = max(0.0, (vLit.x * ny + vLit.y * sqrt(1.0 - ny * ny) + wrap) / (1.0 + wrap)); c = k.r * mix(vec3(0.90, 0.95, 1.06), vec3(1.0), shade) * (t < 9.5 ? mix(vec3(1.0), vec3(0.92, 0.60, 0.52), vD.y) : vec3(1.0)) * shade * (uSunCol * k.g * (0.14 + 0.86 * sun) + uAmbM * (0.55 + 0.35 * shade));
    a = clamp(body * k.b, 0.0, 1.0) * softFade(vZ, vD.w) * smoothstep(0.25, 1.1, vZ); if (a < 0.004) discard; c = mix(c, vHaze.rgb, vHaze.a) * a; gl_FragColor = vec4(c, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
${LODE_LINE}${MELT_LINE}${WATER_LINE}  if (t > 12.5) { // 13: gas, 14: cloth. vCol = brightness, share of sun, opacity
    float y = vUv.y, u = vUv.x, l = u * vLen; vec3 k = vCol / max(uHot, 1e-3);
    if (t > 13.5) { float n = texture2D(tNoise, vec2(l * 0.7 + vSeed, y * 0.3)).r, fold = 0.60 + 0.40 * cos(u * 5.5 - uTime * vD.y + vSeed); a = smoothstep(1.0, 0.86, abs(y)) * smoothstep(0.0, 0.05, vLen - l - n * 0.30 * min(1.0, vLen)) * k.b * softFade(vZ, vD.w); if (a < 0.01) discard; c = k.r * fold * (0.85 + 0.3 * n) * (uSunCol * k.g * (0.25 + 0.75 * max(0.0, vLit.y)) + uAmbM * 0.9); }
    else { // thin on purpose: long fast threads with holes between them, so that whoever is in it can be seen. Torn at the edge, wider and thinner the further it gets
      float q = l - uTime * 36.0; vec4 n1 = texture2D(tNoise, vec2(y * 0.20 + vSeed, q * 0.026)), n2 = texture2D(tNoise, vec2(y * 0.62 - vSeed, q * 0.062 + 0.3)), n3 = texture2D(tNoise, vec2(y * 1.7 + vSeed * 2.0, q * 0.021 + 0.6)); float r = n1.r - 0.5, f = n2.g - 0.5;
      float e = 0.80 - abs(y) + (r * 1.1 + f * 0.7) * (0.30 + 0.70 * u), body = smoothstep(0.0, 0.16 + 0.50 * u, e), thread = smoothstep(0.38, 0.72, n3.r * 0.55 + n2.g * 0.45), root = exp(-l * 0.45);
      float head = smoothstep(0.0, 1.4, (vD.y - u) * vLen + r * 3.0), tail = vD.z <= 0.0 ? smoothstep(0.0, 0.015, u) : smoothstep(0.0, 3.0, (u - vD.z) * vLen + f * 4.0), far = 1.0 - smoothstep(0.55, 1.0, u + r * 0.4);
      a = body * head * tail * far * k.b * (0.30 + 0.70 * thread + 0.8 * root) * softFade(vZ, vD.w) * smoothstep(0.4, 3.2, vZ); a = clamp(a, 0.0, 0.92); if (a < 0.004) discard; float ny = clamp(y + (r + f) * 0.9, -0.98, 0.98), sun = max(0.0, (vLit.x * ny + vLit.y * sqrt(1.0 - ny * ny) + 0.6) / 1.6) + 1.1 * max(0.0, -vLit.y); /* against the light it shines */
      c = k.r * vec3(0.94, 0.98, 1.05) * (0.72 + 0.28 * thread) * (uSunCol * k.g * (0.2 + 0.8 * sun) + uAmbM); }
    c = mix(c, vHaze.rgb, vHaze.a) * a; gl_FragColor = vec4(c, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (t > 11.5) { // 12: a lamp's beam in the dust, from the lamp (a) to where it ends (b). amp: how far away the light has halved
    float u = vUv.x, l = u * vLen, y = vUv.y; vec4 n1 = texture2D(tNoise, vec2(l * 0.045 - uTime * 0.012, y * 0.16 + vSeed)), n2 = texture2D(tNoise, vec2(l * 0.13 + uTime * 0.02, y * 0.42 * (0.4 + u) - vSeed + uTime * 0.015));
    float prof = clamp(1.0 - y * y, 0.0, 1.0); prof *= prof; prof = prof * 0.6 + 0.4 * prof * prof * prof; float dust = 0.55 + 0.9 * (n1.r * 0.6 + n2.g * 0.4); float r = l / max(vD.z, 0.1);
    a = prof * dust * smoothstep(0.0, 0.015, u) * pow(1.0 - u, 0.8) / (1.0 + r * r) * softFade(vZ, vD.w) * smoothstep(0.2, 2.6, vZ); c *= a * (1.0 - vHaze.a * 0.6); if (max(c.r, max(c.g, c.b)) < 0.0012) discard; gl_FragColor = vec4(c, 0.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  float ink = smoothstep(0.34, 0.22, max(vCol.r, vCol.g) / max(vCol.b, 1e-4)); // Head Office's blue covers what is behind it: added to white plaster it would be white
  float wax = step(vCol.g, vCol.r * 0.05) * step(vCol.r * 0.08, vCol.b) * (1.0 - ink); // the Underwriter's crimson has a pink heart, not an orange one
  float star = step(vCol.r, vCol.g * 0.06) * step(vCol.g * 0.25, vCol.b) * step(vCol.b, vCol.g * 0.6); // the Receiver's starboard green: its heart is a pale green, never white
  float lode = step(vCol.r, vCol.b * 0.3) * step(vCol.b * 0.14, vCol.r) * step(vCol.g, vCol.b * 0.14); // lodestone blue-violet (part twelve): a pale violet heart
  float sov = step(vCol.b, vCol.r * 0.05) * step(vCol.r * 0.4, vCol.g); // the Crown's gold: a pale yellow heart
  float pen = step(vCol.g, vCol.b * 0.13) * step(vCol.b * 0.3, vCol.r) * step(vCol.r, vCol.b * 0.6); // the Trustee's stamp purple: dark and inky, it covers the snow behind it
  if (t > 7.5) { // slag thrown through the air: lumpy, white-orange inside, skinning over as it flies
    float y = vUv.y, l = vD.y + (1.0 - vUv.x) * vLen; vec4 n1 = texture2D(tNoise, vec2(y * 0.12 + vSeed, l * 0.16)), n2 = texture2D(tNoise, vec2(y * 0.3 - vSeed, l * 0.55 + uTime * 0.4)); float e = 0.86 - abs(y) + (n1.r - 0.5) * 0.7 + (n2.g - 0.5) * 0.45 - vD.z * 0.35;
    a = smoothstep(0.0, 0.14, e) * softFade(vZ, vD.w) * smoothstep(0.15, 0.6, vZ); if (a < 0.01) discard; float heat = 0.93 - 0.34 * vD.z - 0.30 * abs(y) - 0.45 * smoothstep(0.55, 0.9, n2.a) * (0.3 + vD.z); c = slagRamp(max(heat, 0.42)) * vCol; c = mix(c, vHaze.rgb, vHaze.a * 0.6) * a; gl_FragColor = vec4(c, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  if (t < 0.5) { a = (pow(g, 2.2) * 0.55 + pow(g, 9.0)) * smoothstep(0.0, 0.8, vUv.x) * smoothstep(1.0, 0.985, vUv.x); c = mix(c, mix(vec3(1.0, 0.78, 0.6), vec3(1.0, 0.9, 0.55), sov) * max(c.r, max(c.g, c.b)), 0.75 * (1.0 - ink) * (1.0 - wax) * (1.0 - star) * (1.0 - pen) * pow(g, 12.0)); c = mix(c, vec3(1.0, 0.22, 0.42) * max(c.r, c.b), 0.6 * wax * pow(g, 12.0)); c = mix(c, vec3(0.22, 1.0, 0.58) * c.g, 0.6 * star * pow(g, 12.0)); c = mix(c, vec3(0.60, 0.50, 1.0) * c.b, 0.6 * lode * pow(g, 12.0)); }               // tracer: hot head, fading tail
  else if (t < 1.5) { // sustained beam in three layers: white-hot core, burning sheath, wide glow
    float n = texture2D(tNoise, vec2(vUv.x * vLen * 0.10 - uTime * 3.2, vUv.y * 0.25 + vSeed)).r, n2 = texture2D(tNoise, vec2(vUv.x * vLen * 0.31 - uTime * 7.5, vUv.y * 0.55 - vSeed)).g, m = max(c.r, max(c.g, c.b));
    if (vD.z < 0.5) { float q = clamp(1.0 - abs(vUv.y) / (0.66 + 0.34 * n2), 0.0, 1.0); a = smoothstep(0.0, 0.4, q) * (0.8 + 0.4 * n); c = mix(c, vec3(m) * (c.b > c.r ? vec3(0.94, 0.9, 1.0) : vec3(1.0, 0.9, 0.76)), (c.b > c.r ? 0.35 : 0.7) * (1.0 - 0.7 * ink) * smoothstep(0.15, 0.8, q)); }
    else if (vD.z < 1.5) a = g * sqrt(g) * smoothstep(0.42, 0.95, n * 0.6 + n2 * 0.5 + g * 0.2);
    else a = pow(g, 2.8);
    a *= smoothstep(0.0, 0.006, vUv.x);
  }
  else if (t < 2.5) { float n = texture2D(tNoise, vec2(vUv.x * vLen * 0.4 - uTime * 0.9, vSeed + uTime * 0.05)).g; a = (pow(g, 3.0) * 0.30 + pow(g, 10.0) * 1.2) * (0.55 + 0.8 * n); } // laser sight: dust drifting through it
  else if (t < 3.5) { a = pow(g, 3.0) * 0.5 + smoothstep(0.55, 1.0, g) * 1.4; c = mix(c, vec3(0.60, 0.50, 1.0) * c.b, 0.55 * lode * pow(g, 6.0)); }                                                                                  // arc
  else if (t < 4.5) { a = pow(g, 1.5) * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.55, vUv.x); }                                                         // soft streak
  else if (t > 6.5) { float n = texture2D(tNoise, vec2(vUv.x * vLen * 0.22 - uTime * 1.6, vSeed)).g, pu = 0.5 + 0.5 * sin(vUv.x * vLen * 1.9 - uTime * 13.0 + vSeed * 0.3); pu *= pu * pu; a = (pow(g, 2.4) * 0.30 + pow(g, 9.0) * 1.3) * (0.35 + 0.5 * n + 1.5 * pu) * smoothstep(0.0, 0.03, vUv.x) * smoothstep(1.0, 0.97, vUv.x); } // tether: pulses run to the patient
  else { float n = texture2D(tNoise, vec2(vUv.x * vLen * 0.09 + vSeed, vUv.y * 0.22 + vD.y * 0.12)).r, n2 = texture2D(tNoise, vec2(vUv.x * vLen * 0.24 + vSeed, vUv.y * 0.5 - vD.y * 0.2)).g; a = pow(g, 1.4) * smoothstep(vD.z, vD.z + 0.35, n * 0.6 + n2 * 0.4 + 0.12); a += pow(g, 10.0) * (1.0 - vD.z) * 0.8; } // ion trail left by the coil weapons
  a *= softFade(vZ, vD.w) * smoothstep(0.02, 0.35, vZ); c = c * a * (1.0 - vHaze.a * 0.85); if (max(c.r, max(c.g, c.b)) < 0.0015) discard; float vit = step(vCol.g, vCol.b * 0.125) * max(lode, step(vCol.r, vCol.b * 0.04)); /* vitriol blue that fades lets go of what is behind it, or it would end as a dark thread */ gl_FragColor = vec4(c, max(ink * mix(1.0, clamp(vCol.b * 0.4, 0.0, 1.0), vit), pen) * clamp(a * (t > 3.5 && t < 4.5 ? 0.55 : 1.6), 0.0, 0.96));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
