// The outside of Head Office, for the two shots that see it from the ground. The halls are built to be seen from within (from outside one looks through their walls), so while the camera is out
// there a plain stepped block stands round them. It has no collision, and nobody meets it in play.
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
import { CARS5 } from '../world/layout.js';
import { coloured } from '../environment/shapes.js';

const CONC = 0x857d6e, LIGHT = 0x968e7e, DARK = 0x6a6356, GLASS = 0x232c33, IRON = 0x33302c, BRASS = 0xa87f3c, WOOD = 0x4a2a18, OUT = 0.3;
const box = (w, h, d, x, y, z) => new BoxGeometry(w, h, d).translate(x, y, z);
/** Everything as coloured boxes: a block for each hall down to the ground, pilasters between tall windows, a cornice, and the front door with its steps. */
function parts() {
  const P = [], put = (c, ...a) => P.push([box(...a), c]);
  CARS5.forEach((c, i) => {
    const lid = c.colliders.find((k) => k.kind === 'ceiling'), top = c.at[1] + lid.c[1] + lid.s[1] / 2 + 0.5, w = c.size[0] + OUT * 2, z1 = c.at[2] + c.size[2] / 2 + OUT, z0 = c.at[2] - c.size[2] / 2, l = z1 - z0, z = (z0 + z1) / 2, win = c.colliders.filter((k) => /^window_l\d+$/.test(k.name));
    put(CONC, w, top, l, 0, top / 2, z); put(LIGHT, w + 1, 0.9, l + 0.5, 0, top + 0.1, z); put(DARK, w + 0.5, 0.5, l + 0.25, 0, top - 1.6, z); if (i) put(DARK, w + 0.5, 0.6, l, 0, c.at[1] - 0.4, z);
    for (const s of [-1, 1]) for (const k of win) { const x = (s * w) / 2, y = c.at[1] + k.c[1], q = c.at[2] + k.c[2], h = k.s[1], d = k.s[2]; put(GLASS, 0.1, h, d, x, y, q); for (let n = 1; n < h / 1.6; n++) put(IRON, 0.16, 0.1, d, x, y - h / 2 + n * 1.6, q); put(IRON, 0.16, h, 0.1, x, y, q); put(LIGHT, 0.6, 0.35, d + 0.6, x, y - h / 2 - 0.15, q); put(LIGHT, 0.7, top - 1.8, 0.8, x, (top - 1.8) / 2, q + d / 2 + 0.75); }
    // The end wall that rises over the roof of the hall behind.
    const low = i ? c.at[1] + 1.4 + 4 : 5.4, n = Math.floor(w / 5.2); for (let j = 0; j <= n; j++) put(LIGHT, 0.8, top - 1.8, 0.5, -w / 2 + 0.6 + (j * (w - 1.2)) / n, (top - 1.8) / 2, z1 + 0.1); for (let j = 0; j < n; j++) { const x = -w / 2 + 0.6 + ((j + 0.5) * (w - 1.2)) / n, h = top - 3.4 - low; if (h > 1) { put(GLASS, 1.6, h, 0.1, x, low + h / 2, z1); put(IRON, 0.1, h, 0.16, x, low + h / 2, z1); for (let r = 1; r < h / 1.6; r++) put(IRON, 1.6, 0.1, 0.16, x, low + r * 1.6, z1); } }
  });
  const z = CARS5[0].at[2] + CARS5[0].size[2] / 2 + OUT; put(LIGHT, 9, 5.4, 1.4, 0, 2.7, z + 0.6); put(BRASS, 5, 3.5, 0.2, 0, 1.95, z + 1.3); put(GLASS, 4.4, 3, 0.1, 0, 1.85, z + 1.42); for (const x of [-1.1, 0, 1.1]) put(WOOD, 0.14, 3, 0.2, x, 1.85, z + 1.46); put(BRASS, 9.4, 0.24, 1.7, 0, 5.4, z + 0.7); for (let k = 0; k < 3; k++) put(DARK, 11 - k, 0.14, 4.2 - k, 0, 0.07 + k * 0.14, z + 2.4 - k * 0.5); return P;
}
/** Built on first use. Null without a screen. */
export function facade(ctx) {
  if (ctx.headless) return null; const g = new Group(), body = new Mesh(coloured(parts()), new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })); g.name = 'head_office_facade'; body.castShadow = body.receiveShadow = true; g.add(body);
  // The lamp over every company door.
  const z = CARS5[0].at[2] + CARS5[0].size[2] / 2, lamp = new Mesh(new CylinderGeometry(0.22, 0.28, 0.5, 20).translate(0, 4.6, z + 2), new MeshStandardMaterial({ color: 0x0a1440, emissive: 0x1a35ff, emissiveIntensity: 5 })); g.add(lamp); g.visible = false; ctx.scene.add(g); return g;
}
