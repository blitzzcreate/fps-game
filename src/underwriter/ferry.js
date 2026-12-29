// Lark in the second phase: she comes up at the side of the trim deck, waits until somebody is on her deck, takes them down to her way round the bow, and puts them in again when it is over. `ctx.convoy.skiff` flies the way itself; it has no way between a landing and
// that, so between the two she is `holding` and is moved here, round the hull and never over the deck. Whoever stands on her is carried, because what is written into skiff.pos is flown by the convoy at the start of the next tick.
import { Vector3 } from 'three';
import { clamp, ease, lerp, wrapPi } from '../core/math.js';

const _p = new Vector3(), _q = new Vector3();
/** Middle of the round hull in the frame of the bow, and how far off it she flies. */ const AXIS = -11, WIDE = 35;
const STATION = (b, id) => new Vector3(...b.arena.skiff.stations.get(id).at);

/** Is she on her way round, with the player on her? */
export const orbiting = (b) => { const S = b.arena.skiff; return !!S && S.state === 'flying' && S.route?.id === 'orbit' && b.arena.aboard(); };
/** Is she lying at one of the two landings of this deck? */ export const docked = (S) => S.state === 'docked' && /^bow_/.test(S.station ?? '');

/** Fly her to a world point, round the hull. */
export function* glide(b, to, speed = 9) {
  const S = b.arena.skiff, G = b.arena.G; while (S.state === 'catching') yield; if (S.pos.distanceTo(to) < 0.05) return; S.put(S.pos.toArray());
  const polar = (w) => { const l = G.toLocal(w, _p); return { r: Math.hypot(l.x, l.y - AXIS), a: wrapPi(Math.atan2(l.y - AXIS, l.x) + Math.PI / 2), z: l.z }; }, f = polar(S.pos), t = polar(to), turn = Math.abs(t.a - f.a), far = turn > 0.25, m = far ? Math.max(WIDE, f.r, t.r) : Math.max(f.r, t.r), L = Math.abs(m - f.r) + Math.abs(m - t.r) + m * turn + Math.abs(t.z - f.z) * 0.6, T = Math.max(1.4, (L / speed) * 1.25);
  for (let u = 0; u < T; ) {
    const dt = yield; if (S.state === 'catching') continue; if (S.state !== 'holding') return; /* somebody else has given her an order */ u += dt; const k = clamp(u / T, 0, 1), e = ease.inOutQuad(k), out = far ? 0.3 : 0.5, r = k < out ? lerp(f.r, m, ease.inOutQuad(k / out)) : k > 1 - out ? lerp(m, t.r, ease.inOutQuad((k - 1 + out) / out)) : m, a = lerp(f.a, t.a, far ? ease.inOutQuad(clamp((k - 0.12) / 0.76, 0, 1)) : e) - Math.PI / 2;
    _q.copy(S.pos); S.pos.copy(G.toWorld(_p.set(Math.cos(a) * r, Math.sin(a) * r + AXIS, lerp(f.z, t.z, e)), _p)); if (k >= 1) S.pos.copy(to); S.vel.subVectors(S.pos, _q).divideScalar(dt);
  } yield;
}
/** She comes up at a landing and opens her side. */
export function* bring(b, id = 'bow_r') {
  const S = b.arena.skiff, to = STATION(b, id); if (docked(S) && S.station === id) return; if (S.state === 'hidden' || S.pos.distanceTo(to) > 90) S.put([to.x + Math.sign(to.x) * 14, to.y - 13, to.z + 7]); yield* glide(b, to, 11); S.dock(id); b.ctx.events.emit('skiff:dock', { station: id, aboard: b.arena.aboard() });
}
/** The landing nearer to a place. */ const nearer = (b, w) => (STATION(b, 'bow_l').distanceTo(w) < STATION(b, 'bow_r').distanceTo(w) ? 'bow_l' : 'bow_r');

/** Metres along a way where it comes closest to a point. */ const nearest = (way, w) => { let best = 0, d = Infinity; for (let s = 0; s < way.length; s += 4) { const q = way.at(s, _p).distanceTo(w); if (q < d) { d = q; best = s; } } return best; };

/** The whole of the second phase as she sees it. b.left: seconds that she has been lying there with nobody on her. */
export function* lark(b) {
  const A = b.arena, S = A.skiff, way = S.routes.find((r) => r.id === 'orbit').way, start = new Vector3(); b.left = 0;
  for (let first = true; ; first = false) {
    if (!A.aboard()) { yield* bring(b, first ? 'bow_r' : nearer(b, A.P.body.pos)); let on = 0; while (on < 0.7) { const dt = yield; if (S.aboard && S.state === 'docked') on += dt; else { on = 0; if (!A.away() && A.P.alive) b.left += dt; } if (!docked(S) && S.state !== 'catching') break; } }
    b.left = 0; if (!A.aboard()) continue; const from = nearest(way, S.pos); yield* glide(b, way.at(from, start), 9); S.fly('orbit', { from, speed: 10 }); S.v0 = 5; let off = 0; while (off < 2) { const dt = yield; off = A.aboard() || A.away() || !A.P.alive ? 0 : off + dt; } /* they are back on the deck: she goes and fetches them */
  }
}
/** It is over: she puts in at the landing that is nearer and waits until the player is off. Nobody waits for ever. */
export function* home(b) {
  const A = b.arena, S = A.skiff; while (A.away()) yield; if (!A.aboard()) { b.script.run(leave(b)); return; } yield* bring(b, nearer(b, S.pos)); let on = 0, t = 0; while (on < 0.5 && t < 14) { const dt = yield; t += dt; on = A.aboard() || A.away() ? 0 : on + dt; } if (!A.aboard()) b.script.run(leave(b));
}
/** Away from the side, and out of sight. */
export function* leave(b) { const S = b.arena.skiff; if (S.state === 'hidden') return; const l = b.arena.G.toLocal(S.pos, _p), to = b.arena.world(Math.sign(l.x || 1) * 38, -30, 26); yield* glide(b, to, 12); if (S.state === 'holding' && !b.arena.aboard()) S.hide(); }
