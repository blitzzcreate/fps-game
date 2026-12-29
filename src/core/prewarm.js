// Behind the loading screen: compile every shader and send models and textures to the graphics card, so that nothing stutters
// the first time it appears. Things that are hidden until later (robots, the boss, the other trains) are drawn once as well.
// It goes in small portions, one a frame, each waiting for the card to finish the last. All of it in one frame is over a gigabyte
// and 20 million triangles: a real card can take seconds over that, and the browser then takes the WebGL context away.
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const until = async (done, ms) => { const end = performance.now() + ms; while (!done() && performance.now() < end) await frame(); };
const MB = 1048576;
/** What one portion may hold. A single thing that is larger than this gets a portion to itself. */
export const PORTION = { bytes: 24 * MB, triangles: 250000, things: 120 };
/** How much is sent for things that are not on stage yet, by quality. The rest is sent when it first comes into view: a short hitch, but it fits a small card. */
export const BUDGET = { low: 0, medium: 512 * MB, high: Infinity, ultra: Infinity };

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

/** Milliseconds spent on things that are not on stage yet, by quality. Their shaders are finished by trickle() while the menu is up. */
export const AHEAD = { low: 0, medium: 10000, high: 25000, ultra: 25000 };
const drawable = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite;

/** note(text) is told what is about to be done, so that a crash can be traced to it. */
export async function prewarm(game, onProgress = () => {}, note = () => {}) {
  const { ctx } = game, R = ctx.render; if (game.using?.render !== 'real' || !R.renderer) return null; const t0 = performance.now(), gl = R.renderer.getContext(), programs = () => R.renderer.info.programs?.length ?? 0, dead = () => gl.isContextLost();
  let ready = false; const offs = [ctx.events.on('render:ready', () => (ready = true)), ctx.events.on('render:compiling', ({ what, i, n, name }) => { note(`shader ${i + 1} of ${n}, ${what} ${name}`); if (what === 'world') onProgress((0.6 * i) / n); })];
  game.tick(1 / 60); game.draw(); await until(() => ready || dead(), 180000); for (const off of offs) off(); onProgress(0.6);
  const saved = [], shown = [], hidden = [], first = programs(), view = new Set(); let count = 0, bytes = 0;
  try {
    const walk = (o, seen, hands) => {
      seen &&= o.visible; const thing = drawable(o); saved.push([o, o.visible, o.layers.mask, o.frustumCulled]); if (thing) { (seen ? shown : hidden).push(o); if (hands) view.add(o); }
      o.visible = o.isLight ? seen : true; if (thing) { o.frustumCulled = false; o.layers.mask = 0; } /* a light that is off stays off: another number of lights means other shaders */ for (const c of o.children) walk(c, seen, hands);
    };
    walk(ctx.scene, true, false); walk(ctx.viewScene, true, true); const masks = new Map(saved.map(([o, , m]) => [o, m])), ahead = AHEAD[R.quality];
    const send = async (portions, what, base, share, until = Infinity) => {
      for (let i = 0; i < portions.length && !dead() && performance.now() < until; i++) {
        const { things } = portions[i], going = () => performance.now() < until; note(`${what} ${i + 1} of ${portions.length}`);
        if (!(await R.compileThings(things.filter((o) => !view.has(o)), ctx.scene, { going })) || !(await R.compileThings(things.filter((o) => view.has(o)), ctx.viewScene, { going }))) break;
        for (const o of things) o.layers.mask = masks.get(o); game.draw(); for (const o of things) o.layers.mask = 0;
        count++; bytes += portions[i].bytes; await finished(gl); onProgress(base + (share * (i + 1)) / portions.length);
      }
    };
    await send(plan(shown), 'on stage', 0.6, 0.2); if (ahead) await send(plan(hidden, BUDGET[R.quality]), 'ahead', 0.8, 0.18, performance.now() + ahead);
  } finally { for (const [o, visible, mask, culled] of saved) { o.visible = visible; o.layers.mask = mask; o.frustumCulled = culled; } }
  if (!dead()) { note('first picture'); game.tick(1 / 60); game.draw(); await finished(gl); } onProgress(1);
  return { ms: Math.round(performance.now() - t0), programs: [first, programs()], portions: count, mb: Math.round(bytes / MB), lost: dead() };
}

/** After loading: the shaders of everything else, one at a time, while the menu is up or the game runs. */
export async function trickle(game, note = () => {}) {
  const { ctx } = game, R = ctx.render; if (game.using?.render !== 'real' || !R.renderer) return;
  for (const root of [ctx.scene, ctx.viewScene]) {
    const all = []; root.traverse((o) => { if (drawable(o)) all.push(o); });
    for (let i = 0; i < all.length; i += 8) { if (R.renderer.getContext().isContextLost()) return; const n = R.renderer.info.programs?.length; await R.compileThings(all.slice(i, i + 8), root, { size: 1, onStep: (_, m, name) => m && name && note(`later shader ${name}`) }); if (R.renderer.info.programs?.length !== n) await new Promise((r) => setTimeout(r, 60)); }
  }
  note('running');
}
