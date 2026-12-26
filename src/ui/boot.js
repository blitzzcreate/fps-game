// Dresses the loading screen that index.html puts up. The bar element stays the same node: main.js drives it.
import { el } from './dom.js'; import { schematic } from './schematic.js'; import { TIPS } from './credits.js';
export { el, key, setStyle, setText, toggle } from './dom.js';
export function schematicBoot(ctx) {
  const boot = document.getElementById('boot'), bar = document.getElementById('boot-bar'); if (!boot || !bar || ctx.params.has('shot')) return; const track = bar.parentElement, tip = el('p.tip'); let i = Math.floor(Math.random() * TIPS.length); const next = () => { tip.textContent = TIPS[i++ % TIPS.length]; }; next(); const t = setInterval(() => { if (!boot.isConnected) return clearInterval(t); next(); }, 5200);
  boot.classList.add('hpboot'); boot.replaceChildren(el('div.in', schematic(), track, el('b', 'HARDPAN'), tip));
}
