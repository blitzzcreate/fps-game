// Sprite sheets. Missing files fall back to neutral 1x1 textures so effects still run.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, RepeatWrapping, ClampToEdgeWrapping, SRGBColorSpace } from 'three';
const DIR = 'textures/fx/';
const px = (r, g, b, a) => { const t = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1, RGBAFormat); t.needsUpdate = true; return t; };
const FILES = { tS0A: ['smoke_a', [160, 200, 170, 120]], tS0B: ['smoke_b', [120, 80, 120, 0]], tS1A: ['blast_a', [160, 200, 170, 160]], tS1B: ['blast_b', [120, 80, 120, 120]], tS2A: ['dust_a', [160, 200, 170, 120]], tS2B: ['dust_b', [120, 80, 120, 0]], tS3A: ['fire_a', [160, 200, 170, 60]], tS3B: ['fire_b', [120, 80, 120, 200]], tMisc: ['misc', [128, 128, 128, 255]], tNoise: ['noise', [128, 128, 128, 255]], tMV: ['motion', [128, 128, 128, 255]], decalA: ['decals_a', [30, 28, 26, 200]], decalN: ['decals_n', [128, 128, 180, 128]] };
export function loadTextures(ctx) {
  const out = {}, jobs = []; for (const k in FILES) { const [name, c] = FILES[k]; out[k] = { value: px(...c) }; jobs.push(ctx.assets.loadTexture(`${DIR}${name}.webp`, { srgb: k === 'decalA' }).then((t) => { if (!t) return; t.wrapS = t.wrapT = k === 'tNoise' ? RepeatWrapping : ClampToEdgeWrapping; t.colorSpace = k === 'decalA' ? SRGBColorSpace : NoColorSpace; t.generateMipmaps = k !== 'tMV'; t.minFilter = k === 'tMV' ? LinearFilter : LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = k.startsWith('decal') ? 8 : 1; t.premultiplyAlpha = false; t.needsUpdate = true; out[k].value = t; })); }
  return { uniforms: out, ready: Promise.all(jobs) };
}
