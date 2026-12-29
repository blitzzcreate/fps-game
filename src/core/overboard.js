// Over the side (part seven, section 19 of docs/ARCHITECTURE.md): 400 m up nobody lands. Whoever gets below the line of the section they stood on last is overboard; Lark has the skiff under them in OVER.drop seconds, it costs health but never the last of it,
// and they are put back where they last stood safely. Shared by the real player and its stand-in, so that both mean the same by it.
import { Vector3 } from 'three'; import { OVER } from '../world/layout.js';
const _w = new Vector3(), _l = new Vector3();

/**
 * Gives a player p: `overboard` (null, or {t, phase: 'fall' | 'deck', from: platform id, by}), `overboardTick(dt)` (call it before anything else moves the body: true while it has the body), `overboardDrop()` (forget it: reset, teleport), `lastDeck` (the platform stood on last). p.blown and p.lastBlown {kind, t}: what blew at them, so that it can be told who did it.
 * back(platform, local, yaw): the player module's own way of putting itself somewhere. hurt(amount, info).
 * Emits `player:overboard {pos, from, by}`, `player:caught {pos}` (feet on her deck), `player:aboard {platform, pos}` (back where they were).
 */
export function addOverboard(ctx, p, { back, hurt }) {
  p.overboard = null; p.lastDeck = null; const S = () => ctx.convoy.skiff;
  const section = (pos) => ctx.convoy.trainCars(7).find((P) => Math.abs(pos.z - P.position.z) <= P.size[2] / 2) ?? null, lineOf = (P) => P.position.y + P.def.fall;
  /** World height below which somebody at pos is gone, or -Infinity where this does not apply. */
  p.fallLine = (pos = p.body.pos) => {
    if (ctx.convoy.train !== 7) return -Infinity; const K = S().platform; if (K.enabled && Math.abs(pos.x - K.position.x) < 4 && Math.abs(pos.z - K.position.z) < 5.5 && pos.y > K.position.y - 1) return -Infinity; /* over her deck nobody is lost */ const D = p.lastDeck; if (D?.def?.skiff) return D.enabled ? D.position.y - OVER.line : pos.y + 1; const here = section(pos), own = D?.def?.train === 7 ? lineOf(D) : Infinity, a = here ? lineOf(here) : Infinity; return Math.min(own, a) === Infinity ? SAFE : Math.min(own, a);
  };
  const place = () => {
    const s = p.lastSafe, P = s?.platform; if (P?.enabled && (P.def.train === 7 || P.def.skiff)) return { P, local: s.local, yaw: s.yaw }; const Q = p.lastDeck?.def?.train === 7 && !p.lastDeck.def.skiff ? p.lastDeck : section(p.overboard.at) ?? ctx.convoy.trainCars(7)[0], z = Q.toLocal(p.overboard.at, _l).z, all = Q.markersOf('checkpoint'), m = all.filter((k) => k.pos.z > z - 1).sort((a, b) => a.pos.z - b.pos.z)[0] ?? all[0]; /* never on ahead */ return { P: Q, local: m.pos, yaw: m.ry };
  };
  p.overboardDrop = () => { p.lastDeck = null; /* whoever is put somewhere else has not stepped off the deck they were on */ if (!p.overboard) return; p.overboard = null; p.tumbling = false; S()?.endCatch(); };
  p.overboardTick = (dt) => {
    const b = p.body; if (!p.overboard) {
      if (b.grounded && b.platform) p.lastDeck = b.platform; if (ctx.convoy.train !== 7 || !p.alive || p.mounted || p.mantling || ctx.game.cinematic || ctx.game.state !== 'playing' || dt <= 0 || b.pos.y >= p.fallLine()) return false;
      const at = S().netFor(b.pos, new Vector3()), o = (p.overboard = { t: 0, phase: 'fall', from: p.lastDeck?.id ?? null, by: p.blown ?? (p.lastBlown && ctx.time.now - p.lastBlown.t < 2.5 ? p.lastBlown.kind : null), at: b.pos.clone(), start: b.pos.clone(), v: Math.min(-3, b.vel.y), net: at, faded: false }); p.tumbling = true; S().catchAt(at, OVER.drop); b.platform = null; b.grounded = false; b.belt = null; b.push.set(0, 0, 0);
      ctx.events.emit('player:overboard', { pos: b.pos.clone(), from: o.from, by: o.by }); hurt(OVER.damage, { type: 'overboard', weapon: 'overboard', unavoidable: true, spare: OVER.least, dir: new Vector3(0, -1, 0) });
    }
    const o = p.overboard; if (dt <= 0) return true; o.t += dt; const D = S().platform; b.vel.set(0, 0, 0);
    if (o.phase === 'fall') { const k = Math.min(1, o.t / OVER.drop), y = o.start.y + (o.net.y - o.start.y) * (0.45 * k + 0.55 * k * k); b.pos.set(o.start.x + (o.net.x - o.start.x) * k * (2 - k), y, o.start.z + (o.net.z - o.start.z) * k); b.vel.y = -14; if (k < 1) return true; o.phase = 'deck'; ctx.events.emit('player:caught', { pos: b.pos.clone() }); }
    D.toWorld(D.marker('catch').pos, b.pos); b.vel.set(0, 0, 0); const u = o.t - OVER.drop; if (!o.faded && u > OVER.up - 0.3) { o.faded = true; ctx.ui?.fade?.(1, 0.26); } if (u < OVER.up) return true;
    S().endCatch(); /* first: she may have nowhere to be, and then nobody is put on her */ const { P, local, yaw } = place(); p.overboard = null; p.tumbling = false; back(P, local, yaw); p.lastDeck = P; ctx.ui?.fade?.(0, 0.5); ctx.events.emit('player:aboard', { platform: P.id, pos: P.toWorld(local, _w).clone() }); return true;
  };
  return p;
}
/** Nobody is anywhere near a section: only somebody a script has put into thin air. The lowest thing there is to stand on is the skiff under the belly. */ const SAFE = 360;
/** Is this a place to bring somebody back to? Not in a lane a jet or a gust comes down, not where a cell stands when it is full, not on canvas. */
export function safeAboard(ctx, P, c, pos) { if (P.def?.train !== 7) return true; if (c?.kind === 'canvas' || c?.kind === 'cell' || c?.kind === 'net') return false; if (ctx.physics.draughts.lane(pos, 0.5)) return false; P.toLocal(pos, _l); for (const d of P.def.cells ?? []) if (d.box && _l.x > d.box[0] - 0.5 && _l.x < d.box[3] + 0.5 && _l.z > d.box[2] - 0.5 && _l.z < d.box[5] + 0.5 && _l.y > d.box[1] - 1 && _l.y < d.box[4] + 0.5) return false; return true; }
