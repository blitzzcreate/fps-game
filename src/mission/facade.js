// The outside of Head Office, for the shots that see it from the ground. The halls are built to be seen from within (from outside one looks through their walls), so while the camera is out there the tower as a
// model of its own stands round them (tools/blender/office/tower.py). It has no collision, nobody meets it in play, and it must be hidden before the camera goes in.
import { Group, Vector3 } from 'three';
import { loadTower, towerMesh } from '../environment/office.js'; import { CARS5 } from '../world/layout.js';

/** The sun's wide shadow tile while the tower is the picture: all 250 m of it instead of what lies round the camera. */
const MIDDLE = new Vector3(0, 9, -22), WIDE = 2.25;
/** Built on first use; the environment has fetched the model long before. Null without a screen. Show it with outside(ctx, shell, on), or by its `visible` if the shadows do not matter. */
export function facade(ctx) {
  if (ctx.headless) return null; const g = new Group(); g.name = 'head_office_facade'; g.visible = false; ctx.scene.add(g);
  const build = () => { const m = towerMesh('near'); if (!m) return false; m.onBeforeRender = () => m.set(ctx.convoyArt?.clocks?.minutes ?? 878, ctx.environment?.ropeTime || (ctx.time?.now ?? 0) /* its buckets stop with the others */); g.add(m); return true; }; if (!build()) loadTower().then(build); return g;
}
/** Show or hide it. Meanwhile it has the sun's shadow map to itself, and the halls inside it are not drawn: their lamps would shine through its walls. */
export function outside(ctx, shell, on) {
  if (!shell || shell.visible === on) return; shell.visible = on; const s = ctx.environment?.sun?.shadow, keep = shell.userData;
  if (on) { keep.halls = CARS5.map((c) => ctx.convoy.get(c.id)?.object3D).filter((o) => o?.visible); for (const o of keep.halls) o.visible = false; } else { for (const o of keep.halls) o.visible = ctx.convoy.train === 5; keep.halls = []; }
  if (!s?.isSunShadow) return; if (on) { keep.wide = s.wide; s.focus = MIDDLE; s.focusWeight = 1; s.wide = WIDE; } else { s.focus = null; s.focusWeight = 0; s.wide = keep.wide ?? 1; /* the tower may have come on before the sun had its own shadow map: undefined here ends all drawing */ }
}
