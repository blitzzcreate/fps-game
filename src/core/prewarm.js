// Behind the loading screen: compile every shader and send every model and texture to the graphics card, so that nothing stutters
// the first time it appears. Things that are hidden until later (robots, the boss, mounted guns) are drawn once as well.
const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
const until = async (done, ms) => { const end = performance.now() + ms; while (!done() && performance.now() < end) await frame(); };

export async function prewarm(game, onProgress = () => {}) {
  const { ctx } = game; if (game.using?.render !== 'real' || !ctx.render.renderer) return null; const t0 = performance.now(), programs = () => ctx.render.renderer.info.programs?.length ?? 0;
  let ready = false; const off = ctx.events.on('render:ready', () => (ready = true)); game.tick(1 / 60); game.draw(); onProgress(0.2); await until(() => ready, 25000); off(); onProgress(0.7);
  const hidden = [], culled = [], first = programs();
  try {
    for (const root of [ctx.scene, ctx.viewScene]) root.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } if ((o.isMesh || o.isPoints || o.isSprite) && o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    game.draw();
  } finally { for (const o of hidden) o.visible = false; for (const o of culled) o.frustumCulled = true; }
  await frame(); onProgress(0.9); game.draw(); await frame(); onProgress(1);
  return { ms: Math.round(performance.now() - t0), programs: [first, programs()], shown: hidden.length };
}
