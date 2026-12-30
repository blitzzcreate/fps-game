// Asset loading with one shared cache. Paths are relative to public/assets.
import { LoadingManager, TextureLoader, RepeatWrapping, SRGBColorSpace, NoColorSpace } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { applyMaterials, materialsReady } from '../render/materials.js'; import { partsOf } from './parts.js'; import { net } from './net.js';

export const BASE = 'assets/';
export class Assets {
  constructor() {
    this.manager = new LoadingManager(); this.gltf = new GLTFLoader(this.manager).setMeshoptDecoder(MeshoptDecoder); this.tex = new TextureLoader(this.manager);
    this.models = new Map(); this.textures = new Map(); this.buffers = new Map(); this.total = 0; this.done = 0; this.onProgress = null; this.missing = new Set(); this.anisotropy = 8;
    /** Tests set this to async (path) => ArrayBuffer to load models without a browser. */ this.reader = null; this.headless = typeof document === 'undefined';
    /** Parts whose files may be fetched; null: all of them, at once. A model of another part is only noted, and its promise waits for open(). */ this.parts = null; this.later = new Map(); /** Models somebody wanted to use before their part was there: always a mistake, as a stand-in stays in their place. */ this.early = new Set();
  }
  _track(p) { this.total++; return p.finally(() => { this.done++; this.onProgress?.(this.done / this.total); }); }
  /** Load a GLB. Missing files resolve to null with one warning, so modules can fall back to placeholders. */
  loadModel(name) {
    let e = this.models.get(name); if (e) return e.promise; e = { gltf: null }; this.models.set(name, e); const of = this.parts && partsOf(name);
    if (of && !of.some((n) => this.parts.has(n))) return (e.promise = new Promise((ok) => this.later.set(name, () => ok(this._fetch(name, e))))); return (e.promise = this._fetch(name, e));
  }
  /** Fetch what was asked for of a part. Resolves when all of it is there, with the names of files that did not arrive. */
  async open(n) {
    this.parts?.add(n); const mine = [...this.later].filter(([name]) => partsOf(name).includes(n)); for (const [name, go] of mine) { this.later.delete(name); go(); }
    await Promise.all(mine.map(([name]) => this.models.get(name).promise)); await materialsReady(); return mine.filter(([name]) => this.missing.has(`models/${name}.glb`)).map(([name]) => name);
  }
  /** Files of the models of a part that nobody has asked for yet, with their pictures if the build has listed them. */
  namesOf(n) { return [...[...this.later.keys()].filter((k) => partsOf(k).includes(n)).map((k) => `${BASE}models/${k}.glb`), ...net.files.filter((f) => /\.webp$/.test(f) && partsOf(f.replace(/^assets\/(models|textures)\//, ''))?.includes(n))]; }
  _fetch(name, e) {
    const src = this.reader ? this.reader(`models/${name}.glb`).then((b) => this.gltf.parseAsync(b, '')) : this.headless ? Promise.reject(new Error('headless')) : this.gltf.loadAsync(`${BASE}models/${name}.glb`);
    return this._track(src.then((g) => { applyMaterials(g.scene); g.scene.updateMatrixWorld(true); e.gltf = g; return g; }).catch((err) => { this.missing.add(`models/${name}.glb`); if (!this.headless) console.warn(`[assets] model "${name}" failed: ${err.message ?? err}`); return null; }));
  }
  loadTexture(path, { srgb = true, repeat = false } = {}) {
    if (this.headless) return Promise.resolve(null); let t = this.textures.get(path); if (t) return t.promise; t = {}; this.textures.set(path, t);
    t.promise = this._track(this.tex.loadAsync(BASE + path).then((x) => { x.colorSpace = srgb ? SRGBColorSpace : NoColorSpace; if (repeat) x.wrapS = x.wrapT = RepeatWrapping; x.anisotropy = this.anisotropy; t.tex = x; return x; }).catch(() => { this.missing.add(path); console.warn('[assets] texture missing', path); return null; })); return t.promise;
  }
  loadBuffer(path) { if (this.headless && !this.reader) return Promise.resolve(null); let p = this.buffers.get(path); if (!p) { p = this._track(fetch(BASE + path).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).catch((e) => { this.missing.add(path); console.warn('[assets] file missing', path, e.message); return null; })); this.buffers.set(path, p); } return p; }
  /** Deep clone of a loaded model's scene (geometry and materials shared), or null if it is not available. */
  instance(name) { this._late(name); const g = this.models.get(name)?.gltf; return g ? g.scene.clone(true) : null; }
  /** The original scene, for models used once. */
  _late(name) { if (this.later.has(name) && !this.early.has(name)) { this.early.add(name); console.error(`[assets] ${name} is used before its part is loaded`); } }
  scene(name) { this._late(name); return this.models.get(name)?.gltf?.scene ?? null; }
  texture(path) { return this.textures.get(path)?.tex ?? null; }
  has(name) { return !!this.models.get(name)?.gltf; }
  async ready() { let n = -1; while (n !== this.total) { n = this.total; await Promise.all([...[...this.models].filter(([k]) => !this.later.has(k)).map(([, m]) => m.promise), ...[...this.textures.values()].map((t) => t.promise), ...this.buffers.values()]); } await materialsReady(); }
}
