// Dresses the loading screen that index.html puts up. The bar element stays the same node: main.js drives it.
import { el } from './dom.js'; import { schematic } from './schematic.js'; import { TIPS } from './credits.js';
export { el, key, setStyle, setText, toggle } from './dom.js';
export function schematicBoot(ctx) {
  const boot = document.getElementById('boot'), bar = document.getElementById('boot-bar'); if (!boot || !bar || (ctx.params.has('shot') && !ctx.params.has('boot'))) return;
  // The drawing of the train is inked in from the tail to the engine as the game loads.
  const track = bar.parentElement, inked = schematic(), tip = el('p.tip'); inked.classList.add('inked'); const ink = () => { const f = +(/scaleX\(([\d.]+)/.exec(bar.style.transform)?.[1] ?? 0); inked.style.clipPath = `inset(-5% ${((1 - f) * 100).toFixed(1)}% -5% 0)`; }; ink(); const seen = new MutationObserver(ink); seen.observe(bar, { attributes: true, attributeFilter: ['style'] });
  let i = Math.floor(Math.random() * TIPS.length); const next = () => { tip.textContent = TIPS[i++ % TIPS.length]; }; next(); const t = setInterval(() => { if (boot.isConnected) return next(); clearInterval(t); seen.disconnect(); }, 5200);
  boot.classList.add('hpboot'); boot.replaceChildren(el('div.in', el('div.train', schematic(), inked), track, el('b', 'HARDPAN'), tip, document.getElementById('boot-note')));
}
