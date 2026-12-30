// Cheaper versions of merged vehicle meshes, made after loading with meshoptimizer, in a worker when there is one: two coarser index buffers
// for distance (they share the full mesh's vertices), and one bare shadow caster per vehicle so shadow passes do not repeat every material.
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, DoubleSide } from 'three'; import { process, ready } from './lodcore.js';
let worker = null, next = 1; const waiting = new Map();
/** Run one vehicle's simplification job. Resolves to {levels, shadow, link}. */
export async function simplify(job, background = true) {
  if (background && worker === null && typeof Worker !== 'undefined') { try { worker = new Worker(new URL('./lod.worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); data.error ? w?.fail(data.error) : w?.ok(data.r); }; worker.onerror = (e) => { console.warn('[convoy] LOD worker failed, using the main thread', e.message ?? ''); worker = false; for (const w of waiting.values()) w.fail('worker'); waiting.clear(); }; } catch { worker = false; } }
  if (background && worker) { try { return await new Promise((ok, fail) => { const id = next++; waiting.set(id, { ok, fail }); worker.postMessage({ id, job }); }); } catch { /* fall through */ } } await ready; return process(job);
}
/** The next job starts another one. */ export function endWorker() { if (waiting.size) return; if (worker) { worker.terminate(); worker = null; } }
/** Plain arrays of a merged geometry for a job. */
export const plain = (g, cast = false, skip = false) => { const A = g.attributes, m = A.masks.array; return { pos: A.position.array, uv: A.uv.array, masks: m instanceof Uint8Array ? m : Uint8Array.from(m, (v) => Math.round(v * 255)), joints: A.skinIndex?.array ?? null, index: g.index.array, cast, skip }; };
/** Masks for distance: bevels fold into their plates there, so their bare-metal edge wear must not spread over the whole plate. */
function calm(g) { if (g.userData.calm) return g.userData.calm; const m = g.attributes.masks, a = m.array.slice(), top = a instanceof Uint8Array ? 40 : 0.16; for (let i = 1; i < a.length; i += 4) if (a[i] > top) a[i] = top; return (g.userData.calm = new BufferAttribute(a, 4, m.normalized)); }
/** Geometry with another index over the same vertices. */
export function withIndex(g, index, keep = false) { const o = new BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, k === 'masks' && !keep ? calm(g) : g.attributes[k]); o.setIndex(new BufferAttribute(index, 1)); o.boundingSphere = g.boundingSphere; return o; }
export function bare({ pos, index }) { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setIndex(new BufferAttribute(index, 1)); g.computeBoundingSphere(); return g; }
/** A mesh that only exists in shadow maps: it draws nothing in the colour pass. */
export function shadowCaster(geometry) { const m = new Mesh(geometry, SHADOW); m.name = 'shadowCaster'; m.castShadow = true; m.receiveShadow = false; m.onBeforeShadow = (r, o, c, sc, g, depth) => { depth.side = DoubleSide; g.setDrawRange(0, Infinity); }; m.onBeforeRender = (r, s, c, g) => g.setDrawRange(0, 0); return m; }
const SHADOW = new MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }); SHADOW.name = 'M_shadow_only';
