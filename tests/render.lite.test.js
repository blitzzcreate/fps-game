import { describe, it, expect } from 'vitest'; import { MeshBasicMaterial, MeshStandardMaterial } from 'three'; import { lite } from '../src/render/lite.js'; import { viewGun } from '../src/weapons/fold.js'; import { getMaterial } from '../src/render/materials.js';
const compile = (m) => { const s = { uniforms: {}, vertexShader: '#include <common>\n#include <project_vertex>\nvoid main() {', fragmentShader: '#include <common>\nvoid main() {' }; m.onBeforeCompile(s); return s; };
describe('the compact shader of the first-person layer', () => {
  it('swaps the source, keeps the material and its uniforms', () => { expect(lite(viewGun)).toBe(viewGun); const s = compile(viewGun); expect(s.fragmentShader.length).toBeLessThan(9000); expect(s.fragmentShader).toContain('#define LITE_HOT'); for (const k of ['uHot', 'tPal', 'tDetail']) expect(s.uniforms[k]).toBeTruthy(); expect(viewGun.customProgramCacheKey()).toMatch(/^lite LITE_PAL,LITE_HOT/); expect(lite(viewGun)).toBe(viewGun); });
  it('copies what the world uses too, once', () => { const m = new MeshStandardMaterial(); m.name = 'M_decal'; const c = lite(m); expect(c).not.toBe(m); expect(lite(m)).toBe(c); expect(lite(c)).toBe(c); expect(m.customProgramCacheKey()).not.toMatch(/^lite/); });
  it('keeps the uniforms of cloth and coils', () => { expect(compile(lite(getMaterial('M_vm_sleeve'))).uniforms.tPatternA).toBeTruthy(); expect(compile(lite(getMaterial('M_vm_coilglow'))).uniforms.uCharge).toBeTruthy(); });
  it('leaves unlit materials alone', () => { const m = new MeshBasicMaterial(); expect(lite(m)).toBe(m); });
});
