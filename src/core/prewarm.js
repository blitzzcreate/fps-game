// Behind the loading screen: compile every shader and send models and textures to the graphics card, so that nothing stutters
// the first time it appears. Things that are hidden until later (robots, the boss, the other trains) are drawn once as well.
// It goes in small portions, one a frame, each waiting for the card to finish the last. All of it in one frame is over a gigabyte
// and 20 million triangles: a real card can take seconds over that, and the browser then takes the WebGL context away.
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const until = async (done, ms) => { const end = performance.now() + ms; while (!done() && performance.now() < end) await frame(); };
const MB = 1048576;
/** What one portion may hold. A single thing that is larger than this gets a portion to itself. */
export const PORTION = { bytes: 24 * MB, triangles: 250000, things: 120 };
/** How much is sent ahead by quality. What is left out is sent when it first comes into view: a short hitch, but it fits a small card. */
export const BUDGET = { low: 256 * MB, medium: 512 * MB, high: Infinity, ultra: Infinity };

/** Buffers and textures a mesh needs, as [key, bytes] pairs; the same key is only ever sent once. */
function needs(o) {
  const out = [], g = o.geometry, buf = (a) => { const d = a?.isInterleavedBufferAttribute ? a.data : a; if (d?.array) out.push([d, d.array.byteLength]); };
  const tex = (t) => { if (!t?.isTexture || t.isRenderTargetTexture) return; const i = t.image, w = i?.width ?? 0, h = i?.height ?? 0; out.push([t.source ?? t, w * h * (i?.depth || 1) * 4 * (t.generateMipmaps ? 4 / 3 : 1)]); };
  if (g) { buf(g.index); for (const k in g.attributes) buf(g.attributes[k]); for (const k in g.morphAttributes) g.morphAttributes[k].forEach(buf); }
  for (const m of [].concat(o.material ?? [])) { for (const k in m) tex(m[k]); for (const k in m.uniforms) [].concat(m.uniforms[k]?.value).forEach(tex); }
  return out;
}
/** Split drawable things, in the order given, into portions of {things, bytes}. Stops once `budget` bytes are planned. */
export function plan(things, budget = Infinity, limit = PORTION) {
  const sent = new Set(), out = []; let cur = null, triangles = 0, total = 0;
  for (const o of things) {
    const fresh = needs(o).filter(([k]) => !sent.has(k) && sent.add(k)), bytes = fresh.reduce((n, [, b]) => n + b, 0), g = o.geometry, tri = ((g?.index?.count ?? g?.attributes?.position?.count ?? 0) / 3) * (o.isInstancedMesh ? o.count : 1);
    if (total && total + bytes > budget) break; total += bytes;
    if (!cur || (cur.things.length && (cur.bytes + bytes > limit.bytes || triangles + tri > limit.triangles || cur.things.length >= limit.things))) { out.push((cur = { things: [], bytes: 0 })); triangles = 0; }
    cur.things.push(o); cur.bytes += bytes; triangles += tri;
  }
  return out;
}
/** Resolves when the card has done all it was given, or after a few seconds. */
async function finished(gl) {
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); await frame(); if (!s) return; gl.flush();
  await until(() => gl.isContextLost() || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED, 4000); gl.deleteSync(s);
}

export async function prewarm(game, onProgress = () => {}) {
  const { ctx } = game; if (game.using?.render !== 'real' || !ctx.render.renderer) return null; const t0 = performance.now(), gl = ctx.render.renderer.getContext(), programs = () => ctx.render.renderer.info.programs?.length ?? 0;
  let ready = false; const off = ctx.events.on('render:ready', () => (ready = true)); game.tick(1 / 60); game.draw(); onProgress(0.2); await until(() => ready || gl.isContextLost(), 25000); off(); onProgress(0.5);
  const saved = [], shown = [], hidden = [], first = programs(); let portions = [], bytes = 0;
  try {
    const walk = (o, seen) => {
      seen &&= o.visible; const thing = o.isMesh || o.isPoints || o.isLine || o.isSprite; saved.push([o, o.visible, o.layers.mask, o.frustumCulled]); if (thing) (seen ? shown : hidden).push(o);
      o.visible = o.isLight ? seen : true; if (thing) { o.frustumCulled = false; o.layers.mask = 0; } /* a light that is off stays off: another number of lights means other shaders */ for (const c of o.children) walk(c, seen);
    };
    walk(ctx.scene, true); walk(ctx.viewScene, true); const masks = new Map(saved.map(([o, , m]) => [o, m]));
    portions = plan([...shown, ...hidden], BUDGET[ctx.render.quality]);
    for (let i = 0; i < portions.length && !gl.isContextLost(); i++) {
      const { things } = portions[i]; for (const o of things) o.layers.mask = masks.get(o); game.draw(); for (const o of things) o.layers.mask = 0;
      bytes += portions[i].bytes; await finished(gl); onProgress(0.5 + (0.45 * (i + 1)) / portions.length);
    }
  } finally { for (const [o, visible, mask, culled] of saved) { o.visible = visible; o.layers.mask = mask; o.frustumCulled = culled; } }
  game.draw(); await finished(gl); onProgress(1);
  return { ms: Math.round(performance.now() - t0), programs: [first, programs()], portions: portions.length, mb: Math.round(bytes / MB), lost: gl.isContextLost() };
}
