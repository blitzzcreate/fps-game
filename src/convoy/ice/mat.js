// Paint and stuff of the mains, plates, hoppers and the valve of the ice works (tools/blender/ice/parts.py). Plain wear materials, folded into the convoy's palette; iron, brass, ink and the amber lamp are those of the locks. And the frost that runs along a main.
import '../water/mat.js'; import { Color, MeshStandardMaterial } from 'three'; import { defineMaterial } from '../../render/materials.js';
const I = (name, p) => defineMaterial(`M_i_${name}`, { rough: 0.6, wear: 0.3, rust: 0.2, grime: 0.4, dust: 0, normal: 0.25, bare: 0x8f8c86, ...p });
/** Tarred felt round the mains, and its canvas bands. */ I('felt', { paint: 0x3b3631, rough: 0.92, wear: 0, rust: 0, grime: 0.3 }); I('band', { paint: 0x6e6757, rough: 0.8, wear: 0, rust: 0.15 });
/** Bare pipe that has been white for sixty years. */ I('rime', { paint: 0xe3ecf4, rough: 0.7, wear: 0, rust: 0, grime: 0.05, normal: 0.5 });
/** The hoppers: oxide paint, salted. */ I('hopper', { paint: 0xb5684a, wear: 0.45, rust: 0.4, grime: 0.35 }); /* the faces of the plates: rime never covers what one shoots at, lit or spent */ I('board', { paint: 0x111417, rough: 0.55, wear: 0.15, rust: 0.05, frost: 0 }); I('white', { paint: 0xe9e7df, rough: 0.5, wear: 0.25, rust: 0.1, grime: 0.2, frost: 0 }); /** The marks on the plates: no rime grows on them and no light brightens them. */ defineMaterial('M_i_mark', () => { const m = new MeshStandardMaterial({ color: 0, emissive: new Color(0x0a0c0e), emissiveIntensity: 1 }); m.userData.glow = 1; return m; }); I('wheel', { paint: 0x9c2a1c, rough: 0.42, wear: 0.5, rust: 0.15 });

/** The face of a plate whose lamp is out. The iron of the locks, but no rime: one has to see from afar which of the two it is, and that it is dark. */ I('spent', { paint: 0x55524c, metal: 0.6, rust: 0.4, normal: 0.2, wear: 0.3, rough: 0.5, frost: 0 });

/** Frost on the mains. Attribute `frost`: x metres from the nearest plate, y which cold plate; fronts[i]: x how far it has run, y how thick behind the front, z how thick before it. */
export function frostMaterial(fronts) {
  const m = new MeshStandardMaterial({ name: 'M_header_frost', color: new Color(0xdfeaf5), roughness: 0.62, envMapIntensity: 0.8 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uFronts = { value: fronts }; const pars = `uniform vec3 uFronts[${fronts.length}]; float fh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); } float fn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(fh(i), fh(i + vec3(1, 0, 0)), f.x), mix(fh(i + vec3(0, 1, 0)), fh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(fh(i + vec3(0, 0, 1)), fh(i + vec3(1, 0, 1)), f.x), mix(fh(i + vec3(0, 1, 1)), fh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }\n`;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 frost; varying float vThick; varying vec3 vFrostP; ${pars}`).replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 f = uFronts[int(frost.y + 0.5)]; vThick = mix(f.y, f.z, smoothstep(-0.35, 0.35, frost.x - f.x)); vFrostP = position; transformed += normal * vThick * (0.008 + 0.09 * pow(fn(position * 31.0), 4.0)); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vThick; varying vec3 vFrostP; ${pars}`).replace('#include <color_fragment>', `#include <color_fragment>
      { float n = 0.34 * fn(vFrostP * 4.0) + 0.34 * fn(vFrostP * vec3(23.0, 9.0, 23.0)) + 0.32 * fn(vFrostP * 71.0), k = vThick * 0.95 - n; /* round every patch single crystals, fewer and fewer: a hard edge between white and tar is a dazzle pattern */ float veil = 1.0 - smoothstep(-0.17, 0.05, k); if (veil > 0.0 && fh(floor(vFrostP * 330.0)) < veil) discard; diffuseColor.rgb *= (0.80 + 0.34 * fn(vFrostP * 90.0)) * mix(0.62, 1.0, smoothstep(-0.12, 0.16, k)); }`);
  }; m.customProgramCacheKey = () => `iceFrost${fronts.length}`; return m;
}
