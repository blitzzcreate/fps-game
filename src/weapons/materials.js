// Materials for the first-person weapons, arms and pickups. Finer texture scale than the scenery and almost no salt dust:
// the view scene sits at the origin, where the shared shader would otherwise think it is at ground level.
import { MeshPhysicalMaterial, MeshStandardMaterial, Color, DataTexture, RGBAFormat, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter } from 'three';
import { WearMaterial, defineMaterial } from '../render/materials.js';

/** Storm dust reaches the player's own gear too, but only a little. */
const dust = { value: 0 }; export const viewDust = dust;
const vm = (p) => () => { const m = new WearMaterial({ rust: 0, dust: 0.03, normal: 0.14, scale: 5, ...p }); m.uniforms_.uDustBoost = dust; return m; };

defineMaterial('M_vm_bone', vm({ paint: 0xb3aa97, paint2: 0xb8480e, rough: 0.5, metal: 0.04, wear: 0.62, grime: 0.62, bare: 0x8f8d88 }));
defineMaterial('M_vm_orange', vm({ paint: 0xb8480e, paint2: 0xb3aa97, rough: 0.46, metal: 0.04, wear: 0.62, grime: 0.6, bare: 0x8f8d88 }));
defineMaterial('M_vm_metal', vm({ paint: 0x1f2123, paint2: 0x86837d, rough: 0.38, metal: 0.92, wear: 0.55, grime: 0.42, bare: 0xb3b0aa }));
defineMaterial('M_vm_poly', vm({ paint: 0x141517, paint2: 0x34363a, rough: 0.64, metal: 0, wear: 0.05, dust: 0.008, grime: 0.32, normal: 0.3, bare: 0x4c4c4c }));
defineMaterial('M_vm_copper', vm({ paint: 0xb0633a, paint2: 0xb48a43, rough: 0.3, metal: 1, wear: 0.05, grime: 0.55, bare: 0xd79a6a }));
defineMaterial('M_vm_red', vm({ paint: 0x7a1710, paint2: 0xb3aa97, rough: 0.42, metal: 0, wear: 0.12, grime: 0.4, bare: 0x9a5a50 }));
// The store guns and the armourer's finishes.
defineMaterial('M_vm_yellow', vm({ paint: 0xc88a14, paint2: 0x232528, rough: 0.48, metal: 0.04, wear: 0.68, grime: 0.66, bare: 0x8f8d88 }));
defineMaterial('M_vm_brass', vm({ paint: 0xb98a3e, paint2: 0x7a5a2a, rough: 0.3, metal: 1, wear: 0.3, grime: 0.55, bare: 0xe6c27a }));
defineMaterial('M_vm_blued', vm({ paint: 0x262a35, paint2: 0x5a4238, rough: 0.3, metal: 0.95, wear: 0.5, grime: 0.5, bare: 0xa9a7a2 }));
defineMaterial('M_vm_bakelite', vm({ paint: 0x4a1d12, paint2: 0x1b0f0b, rough: 0.34, metal: 0, wear: 0.12, grime: 0.4, bare: 0x8a4a34 }));
defineMaterial('M_vm_soot', vm({ paint: 0x24211f, paint2: 0x6b2a16, rough: 0.68, metal: 0.35, wear: 0.5, grime: 0.8, bare: 0x7d7a75 }));
defineMaterial('M_vm_brick', vm({ paint: 0xb59a76, paint2: 0x7d5f45, rough: 0.92, metal: 0, wear: 0.05, grime: 0.7, bare: 0xcbb592 }));
defineMaterial('M_vm_ivory', vm({ paint: 0xd8ccae, paint2: 0x7a1710, rough: 0.34, metal: 0, wear: 0.16, grime: 0.55, bare: 0xa89c80 }));
defineMaterial('M_vm_lacquer', vm({ paint: 0x101113, paint2: 0xc88a14, rough: 0.24, metal: 0.1, wear: 0.4, grime: 0.3, bare: 0xb98a3e }));
/** Slag behind glass and in the lip of the ladle: brighter while it pours. */ export const slagGlow = { uPour: { value: 0 }, uClock: { value: 0 } };
defineMaterial('M_vm_slag', () => { const m = new MeshStandardMaterial({ color: 0x0a0402, roughness: 0.6, metalness: 0, emissive: new Color(0xff7a0a), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, slagGlow); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSlag;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlag = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSlag; uniform float uPour, uClock;').replace('#include <emissivemap_fragment>', '{ float w = 0.5 + 0.5 * sin(vSlag.y * 190.0 + uClock * 1.7 + 2.0 * sin(vSlag.z * 140.0 - uClock * 1.1) + vSlag.x * 160.0); totalEmissiveRadiance *= mix(vec3(0.9, 0.55, 0.5), vec3(1.0, 1.9, 3.2), w * w) * (3.2 + 5.0 * uPour); }'); }; return m; });
defineMaterial('M_vm_glow', () => { const m = new MeshStandardMaterial({ color: 0x04080a, roughness: 0.35, metalness: 0, emissive: new Color(0x5fdcff), emissiveIntensity: 3 }); m.userData.glow = 3; return m; });
/** Longbow coils: they light up one after another from the breech to the muzzle as the charge builds. */
export const coilGlow = { uCharge: { value: 0 }, uFlash: { value: 0 }, /** 1 with a charged cell in the gun, near 0 without */ uIdle: { value: 1 } };
defineMaterial('M_vm_coilglow', () => { const m = new MeshStandardMaterial({ color: 0x050a0d, roughness: 0.3, metalness: 0, emissive: new Color(0x5fdcff), emissiveIntensity: 1 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, coilGlow); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vBore;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBore = -(modelMatrix * vec4(position, 1.0)).z;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBore; uniform float uCharge, uFlash, uIdle;').replace('#include <emissivemap_fragment>', '{ float at = clamp((vBore - 0.35) / 0.75, 0.0, 1.0); float on = smoothstep(at * 0.8, at * 0.8 + 0.2, uCharge); totalEmissiveRadiance *= 0.35 * uIdle + 9.0 * on * (0.5 + 0.5 * uCharge) + 26.0 * uFlash; }'); }; return m; });
defineMaterial('M_vm_lamp', () => { const m = new MeshStandardMaterial({ color: 0x080503, roughness: 0.3, metalness: 0, emissive: new Color(0xffa020), emissiveIntensity: 6 }); m.userData.glow = 6; return m; });
defineMaterial('M_vm_lamp_green', () => { const m = new MeshStandardMaterial({ color: 0x030804, roughness: 0.3, metalness: 0, emissive: new Color(0x4bff6a), emissiveIntensity: 5 }); m.userData.glow = 5; return m; });
/** Coated optics: you look through them, but the coating catches the sky. */
defineMaterial('M_vm_glass', () => new MeshPhysicalMaterial({ color: 0x9fd6d0, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 1.2, depthWrite: false }));
defineMaterial('M_vm_lens', () => new MeshPhysicalMaterial({ color: 0x0a0716, roughness: 0.04, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.0, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420 }));

// ── cloth: a small plain-weave texture made here, so the sleeves read as canvas up close
function weave(size, make) { const d = new Uint8Array(size * size * 4); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const c = make(x / size, y / size); for (let k = 0; k < 4; k++) d[(y * size + x) * 4 + k] = Math.max(0, Math.min(255, Math.round(c[k] * 255))); } const t = new DataTexture(d, size, size, RGBAFormat); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
const N = 8, hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Height of a plain weave with N threads each way over the tile. Over and under alternate. */
function thread(u, v, twill) { const a = u * N, b = v * N, i = Math.floor(a), j = Math.floor(b), fu = a - i - 0.5, fv = b - j - 0.5, over = twill ? (((i + j) % 4) + 4) % 4 < 2 : ((i + j) & 1) === 0; const across = over ? fu : fv, along = over ? fv : fu; const h = Math.sqrt(Math.max(0, 1 - across * across * 3.6)) * (0.72 + 0.28 * Math.cos(along * Math.PI)); return { h: h * (0.88 + 0.12 * hash(over ? i : j, over ? 7 : 3)), over, i, j }; }
let clothA = null, clothN = null, leatherA = null, leatherN = null;
function cloth() {
  if (clothA) return; const S = 128, e = 1 / S, H = (u, v) => thread(((u % 1) + 1) % 1, ((v % 1) + 1) % 1, true).h;
  clothA = weave(S, (u, v) => { const t = thread(u, v, true), k = 0.36 + 0.34 * t.h * (0.86 + 0.28 * hash(t.over ? t.i : t.j, t.over ? 1 : 2)); return [k, k * 0.985, k * 0.96, 1]; });
  clothN = weave(S, (u, v) => { const dx = (H(u + e, v) - H(u - e, v)) * 1.5, dy = (H(u, v + e) - H(u, v - e)) * 1.5; const l = 1 / Math.hypot(dx, dy, 1); return [0.5 - dx * l * 0.5, 0.5 + dy * l * 0.5, 0.92, 0.55 + 0.45 * H(u, v)]; });
  // Leather: soft cells.
  const C = 7, cell = (u, v) => { let d1 = 9, d2 = 9; const a = u * C, b = v * C, i = Math.floor(a), j = Math.floor(b); for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) { const p = ((i + x) % C + C) % C, q = ((j + y) % C + C) % C, dx = i + x + hash(p, q) - a, dy = j + y + hash(q + 9, p) - b, d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return Math.min(1, (d2 - d1) * 2.4); };
  const L = (u, v) => cell(((u % 1) + 1) % 1, ((v % 1) + 1) % 1); leatherA = weave(S, (u, v) => { const k = 0.44 + 0.16 * L(u, v); return [k, k, k, 1]; }); leatherN = weave(S, (u, v) => { const dx = (L(u + e, v) - L(u - e, v)) * 0.9, dy = (L(u, v + e) - L(u, v - e)) * 0.9, l = 1 / Math.hypot(dx, dy, 1); return [0.5 - dx * l * 0.5, 0.5 + dy * l * 0.5, 0.7 - 0.12 * L(u, v), 0.75 + 0.25 * L(u, v)]; });
}
const fabric = (p, kind = 'cloth') => () => { cloth(); const m = new WearMaterial({ rough: 0.9, metal: 0, wear: 0, rust: 0, grime: 0.5, dust: 0.1, normal: 0.25, scale: 4, pattern: 'walkway', patternScale: 62, patternNormal: 0.9, ...p }); m.uniforms_.uDustBoost = dust; m.uniforms_.tPatternA.value = kind === 'cloth' ? clothA : leatherA; m.uniforms_.tPatternNR.value = kind === 'cloth' ? clothN : leatherN; return m; };
defineMaterial('M_vm_sleeve', fabric({ paint: 0x5b5140, paint2: 0x1a1917, grime: 0.5, dust: 0.04, patternScale: 78, patternNormal: 0.8 }));
defineMaterial('M_vm_trouser', fabric({ paint: 0x3a3c3b, paint2: 0x1a1917, grime: 0.55, dust: 0.1, patternScale: 74, patternNormal: 0.8 }));
defineMaterial('M_vm_glove', fabric({ paint: 0x26241f, paint2: 0x6d5a3c, rough: 0.72, grime: 0.5, dust: 0.03, patternScale: 95, patternNormal: 0.55 }, 'leather'));
defineMaterial('M_vm_strap', fabric({ paint: 0x1a1a19, paint2: 0xb8480e, rough: 0.8, grime: 0.4, patternScale: 85, patternNormal: 0.8 }));
defineMaterial('M_vm_guard', vm({ paint: 0x2b2f31, paint2: 0xb3aa97, rough: 0.5, metal: 0.25, wear: 0.75, grime: 0.6, dust: 0.04, bare: 0x9a9791 }));
