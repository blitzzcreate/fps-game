// Materials owned by the guns and raiders.
import { Color, MeshStandardMaterial } from 'three';
import { defineMaterial } from '../render/materials.js';

const glow = (color, k, base = 0x060606) => () => { const m = new MeshStandardMaterial({ color: base, roughness: 0.4, metalness: 0, emissive: new Color(color), emissiveIntensity: k }); m.userData.glow = k; return m; };
/** Amber "usable" lamp; every gun clones it. */
defineMaterial('M_turret_lamp', glow(0xffa020, 0.4));
defineMaterial('M_raider_eye', glow(0xff1c08, 9));
defineMaterial('M_raider_paint', { paint: 0x9c2c10, paint2: 0x1d2022, rough: 0.5, wear: 0.8, rust: 0.6, grime: 0.8, dust: 0.3 });
/** Coils of the rail lance. They light up one after another along the barrel: uCharge 0..1. */
defineMaterial('M_lance_coil', () => {
  const m = new MeshStandardMaterial({ color: 0x0b1114, roughness: 0.35, metalness: 0.4, emissive: new Color(0x38d8ff), emissiveIntensity: 1 }); const u = (m.userData.u = { uCharge: { value: 0 }, uFlash: { value: 0 }, uZ: { value: [1.4, -5.2] } });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vCoil;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoil = position.z;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCoil; uniform float uCharge, uFlash; uniform float uZ[2];').replace('#include <emissivemap_fragment>', 'float cu = clamp((uZ[0] - vCoil) / (uZ[0] - uZ[1]), 0.0, 1.0); float lit = smoothstep(cu, cu + 0.06, uCharge * 1.08); totalEmissiveRadiance *= 0.015 + lit * (3.5 + 7.0 * uCharge) + uFlash * 40.0;'); }; m.customProgramCacheKey = () => 'lance_coil'; return m;
});
