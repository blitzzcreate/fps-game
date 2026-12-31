// Places to hide. For every solid thing that stands on the deck the grid offers spots along its faces: crouch spots behind low
// cover, corner spots behind tall things together with the step that opens a line of fire. All robots on a vehicle share one list;
// a few spots are re-tested against the player's eye every tick, so choosing a spot is only a matter of scoring.
import { clamp } from '../core/math.js';
import { CELL } from './nav.js'; import { TD } from '../world/layout.js';

const KINDS = new Set(['cover', 'crate', 'container', 'bulwark', 'machinery', 'bin', 'tank', 'cabin', 'wall', 'carriage', 'tower', 'house', 'ingot', 'kiln', 'console', 'sleepers', 'cabledrum', 'parked', 'dock', 'buffer', 'towerleg', 'relay', 'stall', 'boiler', 'bandstand', 'barricade', 'desk', 'counter', 'cabinet', 'table', 'dais']), /** Only in the halls of the tower, where nothing else is about. */ HALL = new Set(['balustrade', 'pillar']), /** And in the pit: corners of roads, pillars and benches, tubs and cribs. */ PIT = new Set(['pillar', 'rib', 'bench', 'tub', 'crib']), /** And on the airship: ballast, ventilators, windbreaks, racks. */ SHIP = new Set(['saltblock', 'cowl', 'screen', 'rack', 'ring', 'mast', 'valvebox', 'pillar']), /** And in the ice works: blocks and piles of them, brine mains, kiosks, posts, engines. */ WORKS = new Set(['header', 'block', 'blockstack', 'kiosk', 'trestle', 'pumpcase', 'pillar', 'coldwall']), /** And along the Cut: balance beams, paddle gear, keel blocks, pumps, the legs of the Receiver. */ CUT = new Set(['beam', 'paddlegear', 'blocks', 'pumpcase', 'leg', 'pillar']);
/** And in the electric works: bars on their insulators (until somebody throws the breaker), troughs, switchboards, ricks, transformers, blast walls. */
const STATION = new Set(['bar', 'cell', 'board', 'rick', 'windpump', 'transformer', 'blastwall', 'standpipe', 'gantry', 'stage']);
/** Heights at which there are roofs to stand on in the town. */
const ROOFS = [TD + 3.6, TD + 6.8];
/** And in the minster: stones while they stand (Covers.pick() asks), pews, granite. */
const MINSTER = new Set(['stone', 'pier', 'tomb', 'pew', 'altar', 'pillar', 'post']);
/** And on the Lodestar: what has been salvaged, coamings, stanchions. Scrap and heaps come and go: there is only something to hide behind while they lie (Covers.pick() asks). */
const LODESTAR = new Set(['coaming', 'leg', 'pen', 'well', 'buoy', 'scrap', 'heap']);
const OFF = 0.5, TALL = 1.42;

export class Covers {
  constructor(nav) { this.nav = nav; this.version = -1; this.spots = []; this.at = 0; }
  _build() {
    const nav = this.nav, deck = nav.P.size[1], out = []; this.version = nav.built; const yard = nav.P.vehicle?.def.train === 3, town = nav.P.vehicle?.def.train === 4, floors = town ? [deck, ...ROOFS] : nav.tower ? [deck, ...new Set(nav.P.colliders.filter((c) => c.kind === 'gallery').map((c) => c.aabb.max.y))] : nav.pit ? [...new Set(nav.P.colliders.filter((c) => c.kind === 'deck' || c.kind === 'bench').map((c) => c.aabb.max.y))] : nav.ship ? [...new Set(nav.P.colliders.filter((c) => c.kind === 'deck').map((c) => c.aabb.max.y))] : nav.cut ? [...new Set(nav.P.colliders.filter((c) => (c.kind === 'quay' || c.kind === 'bed' || c.kind === 'deck') && !c.name.startsWith('step_')).map((c) => c.aabb.max.y))] : nav.works ? [...new Set(nav.P.colliders.filter((c) => ['quay', 'bank', 'lid', 'ice', 'stage', 'boat'].includes(c.kind) && !c.def.way).map((c) => c.aabb.max.y))] : nav.station ? [...new Set([deck, ...nav.P.colliders.filter((c) => c.kind === 'stage').map((c) => c.aabb.max.y)])] : nav.minster ? [...new Set([deck, ...nav.P.colliders.filter((c) => c.kind === 'gallery' || c.kind === 'crypt' || c.kind === 'drain').map((c) => c.aabb.max.y)])] : nav.lodestar ? [...new Set([deck, ...nav.P.colliders.filter((c) => c.kind === 'quay' || c.kind === 'landing' || c.kind === 'stage').map((c) => c.aabb.max.y)])] : null, near = (n) => { const l = []; for (const m of nav.P.markers.values()) if (m.type === n) l.push(m.pos); return l; }; const barrels = near('barrel'), vents = near('vent');
    const add = (s, x, z, nx, nz, peeks, at = null) => {
      if (floors && at === null) { for (const h of floors) if (s.y0 < h + 0.3 && s.y1 > h + 0.72) add(s, x, z, nx, nz, peeks, h); return; } let y = at === null ? nav.floor(x, z, deck, 0.3, 1.4) : nav.floor(x, z, at, 0.3, 0.3); if (at !== null) { if (y !== y) return; } else if (yard && s.y0 > deck + 0.5) y = nav.floor(x, z, s.y0, 0.1, 0.1); /* on a loading dock */ else if (y !== y) y = nav.floor(x, z, deck + 3.4, 0.3, 0.3); if (y !== y) return; const h = s.y1 - y; if (h < 0.72 || s.y0 > y + 0.3 || !nav.fits('human', x, y, z)) return; const n = nav.cut || nav.works || nav.station || nav.minster || nav.lodestar ? nav.node(x, y, z, 0.3) : nav.nearest('human', x, y, z, 0.9); if (n < 0 || (nav.dry && !nav.dry.human[n]) || nav.cost[n] > 3) return; if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 0.55 && Math.abs(o.y - y) < 0.5)) return;
      const tall = h > TALL, pk = []; if (tall) for (const [px, pz] of peeks) { const f = nav.floor(px, pz, y, 0.2, 0.2); if (f === f && nav.fits('human', px, f, pz)) pk.push(px, pz); } if (tall && !pk.length) return;
      out.push({ x, y, z, nx, nz, tall, peeks: pk, comp: nav.comp.human[n], /** Its cell: in the Cut what is connected with what changes with the water. */ node: n, shape: s, claim: null, hid: false, view: false, peek: -1, bonus: (barrels.some((b) => Math.hypot(b.x - x, b.z - z) < 2.6) ? 0.9 : 0) - (vents.some((v) => Math.hypot(v.x - x, v.z - z) < 1.6) ? 2.5 : 0) });
    };
    for (const s of nav.shapes) {
      if (!(s.on || (nav.minster && s.c.def.stone) || (nav.lodestar && s.steel)) /* it may be laid again */ || !s.solid || s.run || s.fence || !(KINDS.has(s.kind) || (nav.tower && HALL.has(s.kind)) || (nav.pit && PIT.has(s.kind)) || (nav.ship && SHIP.has(s.kind)) || (nav.cut && CUT.has(s.kind)) || (nav.works && WORKS.has(s.kind)) || (nav.station && STATION.has(s.kind)) || (nav.minster && MINSTER.has(s.kind)) || (nav.lodestar && LODESTAR.has(s.kind))) || (s.dyn && s.kind !== 'door' && !(nav.minster && s.c.def.stone) && !(nav.lodestar && s.steel))) continue;
      if (s.cyl) { if (s.r < 0.5) continue; const n = Math.max(8, Math.round((s.r + OFF) * 5)), R = s.r + OFF; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, st = 0.95 / R; add(s, s.cx + Math.sin(a) * R, s.cz + Math.cos(a) * R, Math.sin(a), Math.cos(a), [[s.cx + Math.sin(a + st) * R, s.cz + Math.cos(a + st) * R], [s.cx + Math.sin(a - st) * R, s.cz + Math.cos(a - st) * R], [s.cx + Math.sin(a + 2 * st) * R, s.cz + Math.cos(a + 2 * st) * R], [s.cx + Math.sin(a - 2 * st) * R, s.cz + Math.cos(a - 2 * st) * R]]); } continue; }
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const len = nx ? s.z1 - s.z0 : s.x1 - s.x0; if (len < 0.55) continue; const fx = nx > 0 ? s.x1 : nx < 0 ? s.x0 : 0, fz = nz > 0 ? s.z1 : nz < 0 ? s.z0 : 0, mid = nx ? (s.z0 + s.z1) / 2 : (s.x0 + s.x1) / 2, tall = nav.indoor ? s.y1 - s.y0 > TALL : s.y1 > deck + TALL; const ts = tall ? (len > 1.4 ? [-len / 2 + 0.3, len / 2 - 0.3] : [0]) : len > 9 && (nav.tower || nav.station) ? Array.from({ length: Math.ceil(len / 3) }, (_, i, n = Math.ceil(len / 3)) => ((i + 0.5) / n - 0.5) * len) /* a long balustrade */ : len > 1.8 ? [-len / 2 + 0.55, 0, len / 2 - 0.55] : [0];
        for (const t of ts) { const x = nx ? fx + nx * OFF : mid + t, z = nz ? fz + nz * OFF : mid + t, pk = []; for (const e of [-1, 1]) { const d = e < 0 ? t + len / 2 : len / 2 - t; if (d > 1.1) continue; const q = t + e * (d + 0.62); pk.push(nx ? [fx + nx * OFF, mid + q] : [mid + q, fz + nz * OFF]); } add(s, x, z, nx, nz, pk); }
      }
    }
    for (const o of this.spots) if (o.claim) { const r = o.claim, s = out.find((q) => !q.claim && Math.hypot(q.x - o.x, q.z - o.z) < 0.4 && Math.abs(q.y - o.y) < 0.5); if (s && r.spot === o) { s.claim = r; s.hid = o.hid; s.view = o.view; r.spot = s; } } // whoever hides somewhere keeps the place
    for (const o of this.spots) if (o.owner) out.push(o); this.spots = out; this.at = 0;
  }
  /** A pillar of salt has come to stand (part ten): four corners to hide behind for as long as it does. down() with the same place when it falls. */
  pillar(x, y, z, seconds) {
    void seconds; const nav = this.nav, owner = `${x.toFixed(1)},${z.toFixed(1)}`; if (!nav.grid) return; for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const sx = x + nx * 0.9, sz = z + nz * 0.9, f = nav.floor(sx, sz, y, 0.3, 0.3), n = f === f ? nav.node(sx, f, sz, 0.3) : -1; if (n < 0 || !nav.pass.human[n]) continue; const pk = []; for (const e of [-1, 1]) { const px = sx + nz * e * 1.0, pz = sz + nx * e * 1.0, g = nav.floor(px, pz, f, 0.2, 0.2); if (g === g && nav.fits('human', px, g, pz)) pk.push(px, pz); } if (pk.length) this.spots.push({ x: sx, y: f, z: sz, nx, nz, tall: true, peeks: pk, comp: nav.comp.human[n], node: n, shape: null, claim: null, hid: false, view: false, peek: -1, bonus: 0.4, owner }); }
  }
  /** A wall has been put up (a registrar's ledger, across the direction nx, nz that it faces): room for two behind it, who step out past its ends. down(owner): it is gone. */
  up(owner, x, y, z, nx, nz, half) {
    const nav = this.nav, tx = -nz, tz = nx; for (const e of [-1, 1]) { const sx = x - nx * 0.62 + tx * e * (half - 0.45), sz = z - nz * 0.62 + tz * e * (half - 0.45), n = nav.nearest('human', sx, y, sz, 0.6); if (n < 0) continue; const px = x - nx * 0.5 + tx * e * (half + 0.62), pz = z - nz * 0.5 + tz * e * (half + 0.62), f = nav.floor(px, pz, y, 0.2, 0.2); if (f !== f || !nav.fits('human', px, f, pz)) continue; this.spots.push({ x: sx, y, z: sz, nx: -nx, nz: -nz, tall: true, peeks: [px, pz], comp: nav.comp.human[n], shape: null, claim: null, hid: false, view: false, peek: -1, bonus: 2.5, owner }); }
  }
  down(owner) { for (const s of this.spots) if (s.owner === owner && s.claim) { const r = s.claim; s.claim = null; r.spot = null; r.hurry = true; } this.spots = this.spots.filter((s) => s.owner !== owner); }
  /** Re-test n spots. T: the player as seen from this vehicle ({eye, chest}). */
  update(T, n = 10) {
    if (this.version !== this.nav.built) this._build(); const nav = this.nav, L = this.spots, e = T.eye, c = T.chest; for (let i = 0; i < Math.min(n, L.length); i++) {
      const s = L[this.at++ % L.length], up = s.tall ? 1.5 : 0.78; s.hid = !nav.sees(e.x, e.y, e.z, s.x, s.y + 0.4, s.z) && !nav.sees(e.x, e.y, e.z, s.x, s.y + up, s.z); s.view = false; s.peek = -1; if (s.claim && !s.claim.alive) s.claim = null; if (!s.hid) continue;
      if (!s.tall) s.view = nav.sees(s.x, s.y + 1.45, s.z, c.x, c.y, c.z, true); else for (let k = 0; k < s.peeks.length; k += 2) if (nav.sees(s.peeks[k], s.y + 1.45, s.peeks[k + 1], c.x, c.y, c.z, true)) { s.view = true; s.peek = k; break; }
    } if (this.at > 1e6) this.at = 0;
  }
  /**
   * Best spot for a robot. want: {min, max} distance to the player, near: weight of the way there, flank: 0..1, closer: must be nearer
   * to the player than now by this much, far: prefer distance (retreat), view: needs a line of fire (default true).
   */
  pick(r, T, { min = 5, max = 18, near = 0.3, flank = 0, closer = 0, far = 0, view = true, reach = 16 } = {}) {
    if (this.version !== this.nav.built) this._build(); const own = r.cls === 'rungs' ? 'rungs' : 'human', live = this.nav.dry || this.nav.station || this.nav.minster || this.nav.lodestar, node = this.nav.nearest(r.cls === 'rungs' || r.def.cls === 'rungs' ? r.cls : r.def.cls, r.pos.x, r.pos.y, r.pos.z, 1.5); const comp = node >= 0 ? this.nav.comp[own][node] : 0, f = T.feet, now = Math.hypot(r.pos.x - f.x, r.pos.z - f.z); let best = null, bs = -1e9;
    for (const s of this.spots) {
      if (!s.hid || (view && !s.view) || (s.claim && s.claim !== r) || s === r.spot || (live && s.node !== undefined ? this.nav.comp[own][s.node] : s.comp) !== comp) continue; if (live && !this.nav.pass.human[s.node]) continue; if (this.nav.station && r.sys.station.bad(this.nav.P, s.x, s.y, s.z)) continue; if (this.nav.minster && r.sys.minster.bad(this.nav.P, s.x, s.y, s.z)) continue; if (this.nav.lodestar && (r.sys.lodestar.bad(this.nav.P, s.x, s.y, s.z) || (s.shape?.steel && !s.shape.on))) continue; const dx = s.x - f.x, dz = s.z - f.z, d = Math.hypot(dx, dz), w = Math.hypot(s.x - r.pos.x, s.z - r.pos.z) + (this.nav.indoor ? Math.abs(s.y - r.pos.y) * 2.2 : 0); /* another storey is a long way round */ if (w > reach || d < 3.2) continue; if (closer && d > now - closer) continue; let v = s.bonus + r.sys.rng.range(-0.9, 0.9) - w * near - Math.max(0, min - d) * 1.1 - Math.max(0, d - max) * 0.5 + far * d * 0.35 + (r.likes?.(s) ?? 0);
      const side = (dx * T.fwd.x + dz * T.fwd.z) / (d || 1); if (flank) v += flank * (1 - Math.max(-0.3, side)) * 4; // robots like to come at the player from different directions
      for (const o of r.sys.list) { if (o === r || !o.alive || o.platform !== r.platform) continue; const ox = (o.spot?.x ?? o.pos.x) - f.x, oz = (o.spot?.z ?? o.pos.z) - f.z, od = Math.hypot(ox, oz); if (Math.hypot(ox - dx, oz - dz) < 1.7) v -= 3; else if (od > 0.5) v -= Math.max(0, (dx * ox + dz * oz) / (d * od) - 0.93) * 12; }
      // Do not run past the player to get there.
      const t = clamp(((f.x - r.pos.x) * (s.x - r.pos.x) + (f.z - r.pos.z) * (s.z - r.pos.z)) / (w * w || 1), 0, 1), cx = r.pos.x + (s.x - r.pos.x) * t - f.x, cz = r.pos.z + (s.z - r.pos.z) * t - f.z; if (Math.hypot(cx, cz) < 3) v -= 5; if (v > bs) { bs = v; best = s; }
    } return best;
  }
  clear() { this.spots = this.spots.filter((s) => !s.owner); for (const s of this.spots) s.claim = null; }
}
export { CELL };
