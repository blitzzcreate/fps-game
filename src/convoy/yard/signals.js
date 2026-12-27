// Signal posts: one at each portal of a road and one at its points. Dark while the road is clear; two red lamps take turns while something is coming.
import { Group, Vector3 } from 'three'; import { TRACK_HALF, YD } from '../../world/layout.js'; import { mergeStatic } from '../../core/geometry.js';
import { DARK, glare, Lenses, plainBox, RED } from './models.js';  import { palettize } from '../palette.js';
const BEAT = 0.42 /* s per lamp */, LAMP_Y = 2.72, LAMP_X = 0.27, _n = new Vector3();
/** Room for a post at (x, z): clear of every road and of everything solid. */
export function roomAt(yard, P, x, z, r = 0.25, y0 = YD + 0.05, y1 = YD + 3) {
  for (const o of yard.roads) if (o.platform === P) for (const w of o.ways) if (w.road.nearest(x, z).d < TRACK_HALF + r) return false;
  for (const c of P.colliders) if (c.solid && c.enabled && c.kind !== 'deck' && c.aabb.max.y > y0 && c.aabb.min.y < y1 && x > c.aabb.min.x - r && x < c.aabb.max.x + r && z > c.aabb.min.z - r && z < c.aabb.max.z + r) return false;
  return true;
}
export class Signals {
  constructor(ctx, yard, lamps) { this.ctx = ctx; this.yard = yard; this.lamps = lamps; this.posts = []; this.t = 0; ctx.assets.loadModel('yard/signal'); for (const r of yard.roads) this._plan(r); }
  _plan(r) {
    const P = r.platform, W = P.size[0] / 2, main = r.ways[0], put = (way, s, out) => {
      const c = way.road.at(s, new Vector3(0, YD, 0)), d = way.road.dir(s, _n), nx = -d.z, nz = d.x; for (const off of [2.25, 2.6, 3.1, 3.7]) for (const along of [0, 0.8, -0.8, 1.8, -1.8]) for (const side of [-1, 1]) { const x = c.x + nx * off * side + d.x * along, z = c.z + nz * off * side + d.z * along; if (Math.abs(x) < W - 0.55 && roomAt(this.yard, P, x, z)) { this.posts.push({ r, P, pos: new Vector3(x, YD, z), out, lit: 0, lens: null, glares: [] }); return; } } console.warn(`[yard] no room for a signal on ${P.id}/${r.id}`); };
    const inside = (road, from, step) => { let s = from; const p = new Vector3(); for (let i = 0; i < 80; i++, s += step) { road.at(s, p); if (Math.abs(p.x) < W - 0.75) return s; } return s; };
    put(main, inside(main.road, 0, 0.25), false); if (r.pt) put(main, main.fork - 2.6, false); if (main.exit) put(main, inside(main.road, main.road.length, -0.25), true);
  }
  build() {
    const by = new Map(); for (const p of this.posts) { if (!by.has(p.P)) by.set(p.P, []); by.get(p.P).push(p); }
    for (const [P, posts] of by) {
      const all = new Group(), lens = new Lenses(P, posts.length * 4); all.name = 'signals'; for (const p of posts) {
        const g = new Group(); g.position.copy(p.pos); const m = this.ctx.assets.instance('yard/signal'); if (m) { for (const o of [...m.children]) if (/^GLYPH_/.test(o.name) && o.name !== `GLYPH_${p.r.id}`) o.removeFromParent(); g.add(m); } else { const post = plainBox(0.12, 3, 0.12, 0x33383b), head = plainBox(0.9, 0.34, 0.14, 0x14161a); post.position.y = 1.5; head.position.y = LAMP_Y; g.add(post, head); } all.add(g);
        p.lens = lens; p.ids = [-1, 1].map((k) => [1, -1].map((z) => lens.add(new Vector3(p.pos.x + k * LAMP_X, YD + LAMP_Y, p.pos.z + z * 0.12), new Vector3(0.115, 0.115, 0.05)))); p.glares = [-1, 1].map((k) => glare(this.lamps, P, new Vector3(p.pos.x + k * LAMP_X, YD + LAMP_Y, p.pos.z), { name: `signal_${p.r.id}`, color: 'red', intensity: 1.5, size: 2 }));
      }
      palettize(all); mergeStatic(all); P.object3D.add(all); }
  }
  /** A road is closed while something is coming, rolling or standing on it. The signal at the far portal shows it only if the wagon goes that way. */
  update(dt) {
    if (dt <= 0) return; this.t = (this.t + dt) % (BEAT * 2); const which = this.t < BEAT ? 1 : 2; for (const p of this.posts) { const lit = this.yard._wagons.danger(p.r, p.out) ? which : 0; if (lit !== p.lit) this._show(p, lit); }
  }
  _show(p, lit) { p.lit = lit; if (!p.lens) return; p.ids.forEach((two, i) => { for (const j of two) p.lens.set(j, lit === i + 1 ? RED : DARK); if (p.glares[i]) p.glares[i].on = lit === i + 1; }); }
  reset() { this.t = 0; for (const p of this.posts) this._show(p, 0); }
}
