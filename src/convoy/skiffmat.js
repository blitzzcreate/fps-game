// Materials of the skiff's deck, the people and the lit windows of supper. Imported by materials.js.
import { Color, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';
import { WearMaterial, defineMaterial, sharedTexture } from '../render/materials.js';

/**
 * uDeckLamp: the work lamp over the deck, in the world. uDeckLampOn: its strength.
 * uSupperTime: seconds since the lamps in the houses began to be lit, -1: dark. uSupperGain: strength of all of it. uPeopleTime: seconds, moves the people.
 */
export const skiffGlobals = { uDeckLamp: { value: new Vector3() }, uDeckLampOn: { value: 0 }, uSupperTime: { value: -1 }, uSupperGain: { value: 1 }, uPeopleTime: { value: 0 } };
/** The light of a tungsten lamp in a room, and out of a door. */ export const TUNGSTEN = new Color(1, 0.52, 0.2);
const swap = (src, a, b, what) => { if (!src.includes(a)) console.warn('[convoy] skiff material: shader has changed,', what); return src.replace(a, b); };
const TOTAL = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;', gl = (c) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;

// ── What only the open skiff has. Names keep clear of /rubber|fabric|armor|glass/, so that all of it folds into one palette material (palette.js).
const K = (name, p) => defineMaterial(`M_k_${name}`, { rough: 0.6, wear: 0.1, rust: 0, grime: 0.45, dust: 0.12, ...p });
K('black', { paint: 0x17181a, rough: 0.8, dust: 0.2, normal: 0.5 }); K('cloth', { paint: 0x4a4636, rough: 0.95, wear: 0, normal: 0.9 }); K('strap', { paint: 0xb5521a, rough: 0.9, wear: 0, normal: 0.8 }); K('enamel', { paint: 0xd8d6cc, rough: 0.28, wear: 0.3, bare: 0x26282c }); K('inner', { paint: 0xb9b5a8, rough: 0.56, wear: 0.5, rust: 0.24, grime: 0.42, dust: 0.1, bare: 0x8f8b84 }); K('dial', { paint: 0xcfc6ab, rough: 0.5, wear: 0 });
K('fleece', { paint: 0x2f4a4c, rough: 0.97, wear: 0, grime: 0.3, dust: 0.06, normal: 1 }); K('scarf', { paint: 0xb98a3a, rough: 0.97, wear: 0, grime: 0.3, dust: 0.04, normal: 1 }); K('shell', { paint: 0xcdc8ba, rough: 0.34, wear: 0.35, grime: 0.3, dust: 0.04, bare: 0x4a4c4e, scale: 2 }); K('glove', { paint: 0x5a3d26, rough: 0.8, wear: 0 }); K('trousers', { paint: 0x3a3d3c, rough: 0.95, wear: 0 }); K('skin', { paint: 0xb98468, rough: 0.6, wear: 0, grime: 0.05, dust: 0, normal: 0.05 });
/** The deck: chequer plate, trodden bright. */
defineMaterial('M_k_deck', () => new DeckMaterial());
/** Thin old perspex: one sees Lark through it. */
defineMaterial('M_k_pane', () => { const m = new MeshStandardMaterial({ color: 0x9fb0a8, transparent: true, opacity: 0.13, roughness: 0.12, metalness: 0, depthWrite: false }); m.userData.pane = true; return m; });

/** The lamp over the deck, without a light of three.js: everything of the skiff lies in it, and nothing else. It is worked out here because she is the only thing it reaches. */
export function injectDeckLamp(s) {
  s.uniforms.uDeckLamp = skiffGlobals.uDeckLamp; s.uniforms.uDeckLampOn = skiffGlobals.uDeckLampOn;
  s.fragmentShader = swap(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uDeckLamp; uniform float uDeckLampOn;'), TOTAL, `{ vec3 d = uDeckLamp - vWearWorld, n = inverseTransformDirection(normal, viewMatrix); float q = dot(d, d), k = max(0.0, dot(n, d) / sqrt(q + 0.01)), aft = smoothstep(-0.35, 0.5, dot(-normalize(d), vec3(0.0, -0.72, 0.69)));
      reflectedLight.indirectDiffuse += diffuseColor.rgb * (1.0 - 0.5 * wMetal) * vec3(1.0, 0.66, 0.36) * uDeckLampOn * wAO * (k * aft * 22.0 / (q + 7.0) + 0.10 * smoothstep(5.0, 1.0, sqrt(q))); }\n${TOTAL}`, 'deck lamp');
}
class DeckMaterial extends WearMaterial {
  constructor() { super({ paint: 0x9c978c, rough: 0.55, metal: 0.45, wear: 0.42, rust: 0.3, grime: 0.45, dust: 0.22, pattern: 'tread', patternScale: 0.55, patternNormal: 1 }); this.name = 'M_k_deck'; }
  onBeforeCompile(s) { super.onBeforeCompile(s); injectDeckLamp(s); }
  customProgramCacheKey() { return super.customProgramCacheKey() + 'DeckLamp'; }
  clone() { return new DeckMaterial(); }
}

// ── Supper: the rooms behind the windows. aWin: width, height, seed, second at which its lamp is lit (below 0: it stays dark). uv: metres from the lower left corner of the pane.
/** A small room with one lamp in it, looked into through the pane: the ray is followed to the wall it meets, so that every window is another room and moves as one walks past. */
export class RoomMaterial extends MeshBasicMaterial {
  constructor() { super({ color: 0xffffff }); this.name = 'supper_room'; this.polygonOffset = true; this.polygonOffsetFactor = -1; this.polygonOffsetUnits = -1; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, skiffGlobals, { tDetail: { value: sharedTexture('wear_detail') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aWin; flat varying vec4 vWin; varying vec2 vAt; varying vec3 vRay;').replace('#include <project_vertex>', `#include <project_vertex>
      { vWin = aWin; vAt = uv; vec3 w = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition, n = normalize(mat3(modelMatrix) * normal), t = normalize(cross(vec3(0.0, 1.0, 0.0), n)); vRay = vec3(dot(w, t), w.y, -dot(w, n)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tDetail; uniform float uSupperTime, uSupperGain; flat varying vec4 vWin; varying vec2 vAt; varying vec3 vRay; float rh(float n) { return fract(sin(n * 91.7 + vWin.z * 437.3) * 43758.5); }').replace('#include <map_fragment>', /* glsl */`{
      float W = vWin.x, H = vWin.y, on = vWin.w < 0.0 ? 0.0 : smoothstep(0.0, 0.5, uSupperTime - vWin.w); on *= 1.0 - 0.35 * step(uSupperTime - vWin.w, 0.16); // a mantle takes a moment
      vec3 d = normalize(vec3(vRay.xy, max(vRay.z, 1e-3))), p = vec3(vAt, 0.0); float side = 0.5 + 1.1 * rh(1.0), lo = -1.0, hi = H + 0.45, deep = 2.0 + 1.6 * rh(2.0); // the room is wider than its window
      vec3 a = vec3(d.x > 0.0 ? W + side : -side, d.y > 0.0 ? hi : lo, deep), k = (a - p) / (d + vec3(equal(d, vec3(0.0))) * 1e-4); float t = min(k.x, min(k.y, k.z)); vec3 h = p + d * t, n = t == k.z ? vec3(0.0, 0.0, -1.0) : t == k.x ? vec3(-sign(d.x), 0.0, 0.0) : vec3(0.0, -sign(d.y), 0.0);
      vec3 lamp = vec3(W * (0.2 + 0.6 * rh(3.0)), H * (0.72 + 0.2 * rh(4.0)), deep * (0.35 + 0.3 * rh(5.0))), L = lamp - h; float q = dot(L, L), e = max(0.0, dot(n, L) / sqrt(q)) * 2.3 / (0.45 + q) + 0.16;
      vec3 wall = mix(vec3(0.80, 0.72, 0.58), rh(6.0) < 0.5 ? vec3(0.62, 0.70, 0.62) : vec3(0.78, 0.60, 0.47), step(0.35, rh(7.0))); if (n.y > 0.5) wall = vec3(0.34, 0.22, 0.13); else if (n.y > -0.5) { wall *= mix(0.42, 1.0, smoothstep(0.12, 0.14, h.y)); vec2 g = t == k.z ? h.xy : h.zy; vec2 c = abs(g - vec2((t == k.z ? W : deep) * (0.15 + 0.7 * rh(8.0)), 0.55 + 0.3 * rh(9.0))) - vec2(0.24, 0.17 + 0.1 * rh(10.0)); float b = max(c.x, c.y); wall *= mix(1.0, 0.35, smoothstep(0.0, -0.01, b) * smoothstep(-0.05, -0.04, b)); wall *= mix(1.0, 0.7, smoothstep(-0.04, -0.05, b)); } // a dado, and a picture
      // What stands on the sill or behind it: a chair, a jar, somebody's back at the table. Dark against the room.
      float z1 = 0.25 + 0.5 * rh(11.0); vec2 s1 = (p + d * (z1 / max(d.z, 1e-3))).xy; float cx = W * (0.2 + 0.6 * rh(12.0)), kind = rh(13.0), dark = 0.0; if (kind < 0.34) { vec2 c = abs(s1 - vec2(cx, 0.08)) - vec2(0.05, 0.16); dark = smoothstep(0.02, 0.0, max(c.x, c.y) + 0.03 * step(0.17, s1.y)); } else if (kind < 0.6) { vec2 c = (s1 - vec2(cx, 0.30)) / vec2(0.105, 0.14), b = (s1 - vec2(cx, -0.08)) / vec2(0.24, 0.29); dark = max(smoothstep(1.06, 0.94, length(c)), smoothstep(1.05, 0.95, length(b))); } else if (kind < 0.75) { vec2 c = abs(s1 - vec2(cx, 0.1)) - vec2(0.2, 0.3); dark = smoothstep(0.01, 0.0, max(c.x, c.y)) * (1.0 - step(abs(fract(s1.x * 12.0) - 0.5), 0.28) * step(s1.y, 0.33)); }
      vec3 col = wall * e * mix(1.0, 0.09, dark); vec2 lp = (p + d * (lamp.z / max(d.z, 1e-3))).xy - lamp.xy; col += vec3(1.0, 0.86, 0.6) * (smoothstep(0.085, 0.06, length(lp * vec2(1.0, 1.3))) * 5.0 + 0.24 * exp(-dot(lp, lp) * 14.0)); // the shade
      float half_ = rh(14.0); if (half_ < 0.55) { float top = half_ < 0.3 ? H * 2.0 : H * 0.55, open = half_ < 0.3 ? 0.30 : 0.0, f = 0.5 + 0.5 * sin(vAt.x * 60.0 + 3.0 * sin(vAt.x * 13.0 + vWin.z * 40.0)); float cur = step(vAt.y, top) * step(open * W, abs(vAt.x - W * 0.5) + 1e-3 + (open > 0.0 ? 0.03 * sin(vAt.y * 4.0) : 0.0)); vec3 dye = rh(15.0) < 0.5 ? vec3(0.95, 0.80, 0.58) : vec3(0.92, 0.52, 0.34); col = mix(col, dye * (0.30 + 0.30 * f) * (0.55 + 0.9 * exp(-dot(vAt - lamp.xy, vAt - lamp.xy) * 1.4)), cur * 0.93); } // curtains, lit from behind
      vec4 w = texture2D(tDetail, vAt * 0.7 + vWin.z * 7.0); col *= 0.86 + 0.2 * w.r; vec2 r = min(vAt, vec2(W, H) - vAt); col *= 0.72 + 0.28 * smoothstep(0.0, 0.07, min(r.x, r.y)); // salt in the corners of the pane
      diffuseColor.rgb = mix(vec3(0.010, 0.013, 0.016), col * ${gl(new Color(1, 0.56, 0.23))} * 1.55 * (0.7 + 0.6 * rh(16.0)) * uSupperGain, on); }`);
  }
  customProgramCacheKey() { return 'supperRoom'; }
}
/** Light that falls out of a window or down from a lamp over a door on what is in front of it: added to the ground. uv: 0..1 across, 0..1 away from the wall; aWin.x 1: round, under a lamp. */
export class SpillMaterial extends MeshBasicMaterial {
  constructor() { super({ color: 0xffffff, transparent: true, depthWrite: false, blending: 2 /* additive */, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); this.name = 'supper_spill'; }
  onBeforeCompile(s) {
    Object.assign(s.uniforms, skiffGlobals, { tDetail: { value: sharedTexture('wear_detail') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aWin; flat varying vec4 vWin; varying vec2 vAt; varying vec2 vGround;').replace('#include <project_vertex>', '#include <project_vertex>\nvWin = aWin; vAt = uv; vGround = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tDetail; uniform float uSupperTime, uSupperGain; flat varying vec4 vWin; varying vec2 vAt; varying vec2 vGround;').replace('#include <map_fragment>', `{ float on = vWin.w < 0.0 ? 0.0 : smoothstep(0.0, 0.5, uSupperTime - vWin.w), x = abs(vAt.x - 0.5) * 2.0, k = vWin.x > 0.5 ? pow(max(0.0, 1.0 - length(vAt * 2.0 - 1.0)), 1.7) : smoothstep(1.0, 0.45, x) * smoothstep(0.0, 0.16, vAt.y) * pow(1.0 - vAt.y, 1.6) * (0.86 + 0.14 * smoothstep(0.02, 0.05, abs(x - 0.02)));
      vec4 g = texture2D(tDetail, vGround * 0.6); diffuseColor.rgb = ${gl(new Color(1, 0.47, 0.17))} * k * on * vWin.y * uSupperGain * (0.75 + 0.5 * g.r); }`);
  }
  customProgramCacheKey() { return 'supperSpill'; }
}
/** The bulb in the lamp over a door, warm for once. */
export class BulbMaterial extends MeshBasicMaterial { constructor() { super({ color: new Color(1, 0.62, 0.3).multiplyScalar(5) }); this.name = 'supper_bulb'; } }

/** The people come with names for parts only; skiffart.js reads them and gives everybody their own colours. */
/* Only names. The wood of what they carry is called M_p_wood, which is the timber of the pit: leave that one alone. */ for (const n of ['skin', 'face', 'hair', 'top', 'coat', 'legs', 'shoes', 'hat', 'scarf', 'white', 'tin']) defineMaterial(`M_p_${n}`, () => new MeshStandardMaterial({ color: 0x8a8478, roughness: 0.9 }));

// ── People. color: what this part of them is dyed. uv: metres; on the front of a head (aBody.y 1) metres from the middle of the chin.
// aPivot: joint of the neck in the space of the mesh, and a phase. aBody: how much a point belongs to the head, face or not, height above the feet as a share of their size, how lively they are. aWarm: the way to the lamps round them, and how much of it.
export class PeopleMaterial extends MeshStandardMaterial {
  constructor() { super({ color: 0xffffff, vertexColors: true, roughness: 0.92, metalness: 0 }); this.name = 'supper_people'; }
  /** Breathing, a shift of the weight, a head that turns: the same for the picture and for the shadow. */
  static move(s) {
    s.uniforms.uPeopleTime = skiffGlobals.uPeopleTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aPivot, aBody; uniform float uPeopleTime;
      vec3 pTurn(vec3 p, float yaw, float nod) { float c = cos(yaw), s = sin(yaw), a = cos(nod), b = sin(nod); p = vec3(p.x, a * p.y - b * p.z, b * p.y + a * p.z); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
      vec2 pHead() { float t = uPeopleTime * 0.21 + aPivot.w * 3.7, a = sin(t) + 0.6 * sin(t * 1.7 + 2.0); a = sign(a) * smoothstep(0.35, 0.75, abs(a)); return vec2(a * 0.34 + 0.03 * sin(uPeopleTime * 0.9 + aPivot.w), 0.03 * sin(uPeopleTime * 0.63 + aPivot.w * 2.0)) * aBody.x * aBody.w; } // looks, stays, looks elsewhere`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n{ vec2 h = pHead(); objectNormal = pTurn(objectNormal, h.x, h.y); }')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec2 h = pHead(); vec3 q = transformed - aPivot.xyz; transformed = aPivot.xyz + pTurn(q, h.x, h.y); float y = aBody.z, breath = sin(uPeopleTime * 1.55 + aPivot.w * 5.0), chest = smoothstep(0.52, 0.72, y) * smoothstep(0.92, 0.78, y) * (1.0 - aBody.x);
        transformed.xz += (transformed.xz - aPivot.xz) * chest * breath * 0.016; transformed.y += breath * 0.0035 * smoothstep(0.55, 0.8, y); float w = uPeopleTime * 0.33 + aPivot.w * 2.3; transformed.xz += vec2(sin(w), cos(w * 0.83 + 1.0)) * 0.012 * smoothstep(0.1, 1.0, y) * aBody.w; }`);
  }
  onBeforeCompile(s) {
    PeopleMaterial.move(s); Object.assign(s.uniforms, { uSupperTime: skiffGlobals.uSupperTime, uSupperGain: skiffGlobals.uSupperGain, tDetail: { value: sharedTexture('wear_detail') }, tMicro: { value: sharedTexture('micro_nr') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aWarm; attribute vec4 masks; varying vec4 vWarm; varying vec2 vCloth; varying vec2 vPart; varying float vOcc;').replace('#include <project_vertex>', '#include <project_vertex>\nvWarm = vec4(normalize((viewMatrix * modelMatrix * vec4(aWarm.xyz, 0.0)).xyz + 1e-5), aWarm.w); vCloth = uv; vPart = vec2(aBody.y, aBody.x); vOcc = masks.r;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tDetail, tMicro; uniform float uSupperTime, uSupperGain; varying vec4 vWarm; varying vec2 vCloth; varying vec2 vPart; varying float vOcc; float pSkin; float pOcc;')
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        pOcc = mix(0.3, 1.0, vOcc); pSkin = step(0.75, vPart.x); vec4 d1 = texture2D(tDetail, vCloth * 1.7), d2 = texture2D(tDetail, vCloth * 0.43 + 0.3);
        if (pSkin < 0.5) { diffuseColor.rgb *= (0.80 + 0.26 * d1.r + 0.18 * d2.b) * (0.94 + 0.12 * texture2D(tMicro, vCloth * 9.0).z); }
        else if (vPart.x > 0.9) { // the face. Everything is drawn from the middle of the chin; calm, at rest
          vec2 p = vec2(abs(vCloth.x), vCloth.y); vec3 skin = diffuseColor.rgb; float aa = length(fwidth(vCloth)) * 0.7 + 0.0004;
          skin *= mix(vec3(1.0), vec3(1.05, 0.84, 0.78), 0.55 * smoothstep(0.026, 0.0, length((p - vec2(0.040, 0.080)) * vec2(1.0, 1.25)))); skin *= mix(vec3(1.0), vec3(0.86, 0.78, 0.76), 0.6 * smoothstep(0.018, 0.004, length((p - vec2(0.031, 0.118)) * vec2(0.8, 1.2)))); // cheeks, the hollow of the eye
          vec2 e = p - vec2(0.0315, 0.1215); float lid = 0.0052 - 26.0 * e.x * e.x, low = -0.0036 + 17.0 * e.x * e.x, eye = smoothstep(aa, -aa, e.y - lid) * smoothstep(aa, -aa, low - e.y); vec3 ball = vec3(0.50, 0.46, 0.42); ball = mix(ball, vec3(0.085, 0.055, 0.035), smoothstep(aa, -aa, length(e - vec2(-0.0005, 0.0011)) - 0.0056)); ball = mix(ball, vec3(0.008), smoothstep(aa, -aa, length(e - vec2(-0.0005, 0.0011)) - 0.0025)); skin = mix(skin, ball * 0.8, eye);
          skin *= 1.0 - 0.72 * smoothstep(0.0011 + aa, 0.0, abs(e.y - lid)) * step(abs(e.x), 0.0145) - 0.25 * smoothstep(0.0008 + aa, 0.0, abs(e.y - lid - 0.0045)) * step(abs(e.x), 0.014); // the lid and the fold above it
          float brow = 0.1385 + 0.0035 * sin((p.x - 0.014) * 80.0) - 1.2 * max(0.0, p.x - 0.036) * step(0.036, p.x) * 0.4; skin = mix(skin, vec3(0.045, 0.030, 0.022) + skin * 0.12, 0.72 * smoothstep(0.0024 + aa, 0.0006, abs(p.y - brow)) * smoothstep(0.012, 0.018, p.x) * smoothstep(0.050, 0.040, p.x));
          float lip = 0.0475 + 0.0012 * cos(p.x * 190.0) * step(p.x, 0.016), m = smoothstep(0.024, 0.018, p.x); skin = mix(skin, skin * vec3(0.90, 0.58, 0.55), 0.75 * m * smoothstep(0.0075 * (1.0 - p.x * 30.0) + aa, 0.002, abs(p.y - lip))); skin *= 1.0 - 0.62 * m * smoothstep(0.0009 + aa, 0.0, abs(p.y - lip)); skin *= 1.0 - 0.5 * smoothstep(0.0035 + aa, 0.001, length((p - vec2(0.0075, 0.0685)) * vec2(0.8, 1.4))); // lips, nostrils
          diffuseColor.rgb = skin * (0.95 + 0.08 * d1.r); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.94, 0.56, pSkin);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= pOcc; reflectedLight.directDiffuse *= mix(0.6, 1.0, vOcc); reflectedLight.indirectSpecular *= pOcc * pOcc;');
    // The lamps of the street, soft, from the side where most of them are; a little of it goes round, as it does between limewashed walls.
    s.fragmentShader = swap(s.fragmentShader, TOTAL, `{ float k = dot(normal, normalize(vWarm.xyz)); reflectedLight.indirectDiffuse += diffuseColor.rgb * ${gl(new Color(1, 0.72, 0.48))} * vWarm.w * smoothstep(0.0, 6.0, uSupperTime) * uSupperGain * pOcc * (max(0.0, k * 0.75 + 0.25) + 0.10); }\n${TOTAL}`, 'street lamps');
  }
  customProgramCacheKey() { return 'supperPeople'; }
}
