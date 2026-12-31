// Over the side (part seven, section 19 of docs/ARCHITECTURE.md): 400 m up nobody lands. Whoever gets below the line of the section they stood on last is overboard; Lark has the skiff under them in OVER.drop seconds, it costs health but never the last of it,
// and they are put back where they last stood safely. On the Cut (part eight, section 20) it is the same thing over a weir or out through a gate: she has a boathook, it costs WASH instead of OVER, and the skiff is there only for that. Shared by the real player and its stand-in, so that both mean the same by it.
// On the Lodestar (part twelve, section 24) it is over the side into the open sea: the hull ends at `sides` of the section, and whoever is beyond that and below LODESTAR.sea is hers, boathook and all.
import { Vector3 } from 'three'; import { LODESTAR, OVER, WASH } from '../world/layout.js';
const _w = new Vector3(), _l = new Vector3();
/** What it means on each train. */ const TERMS = { 7: { ...OVER, weapon: 'overboard' }, 8: { damage: WASH.damage, least: WASH.least, drop: WASH.drop, up: WASH.up, weapon: 'washed' }, 12: { damage: WASH.damage, least: WASH.least, drop: WASH.drop, up: WASH.up, weapon: 'overboard' } };

/**
 * Gives a player p: `overboard` (null, or {t, phase: 'fall' | 'deck', from: platform id, by}), `overboardTick(dt)` (call it before anything else moves the body: true while it has the body), `overboardDrop()` (forget it: reset, teleport), `lastDeck` (the platform stood on last). p.blown and p.lastBlown {kind, t}: what blew at them, so that it can be told who did it.
 * back(platform, local, yaw): the player module's own way of putting itself somewhere. hurt(amount, info).
 * Emits `player:overboard {pos, from, by}`, `player:caught {pos}` (feet on her deck), `player:aboard {platform, pos}` (back where they were).
 */
export function addOverboard(ctx, p, { back, hurt }) {
  p.overboard = null; p.lastDeck = null; const S = () => ctx.convoy.skiff;
  const cars = {}, here = () => (cars[ctx.convoy.train] ??= ctx.convoy.trainCars()), section = (pos) => here().find((P) => Math.abs(pos.z - P.position.z) <= P.size[2] / 2) ?? null, lineOf = (P) => P.position.y + P.def.fall;
  /** World height below which somebody at pos is gone, or -Infinity where this does not apply. */
  p.fallLine = (pos = p.body.pos) => {
    if (ctx.convoy.train === 12) { const a = section(pos); return a && pos.x > a.position.x + a.def.sides[0] && pos.x < a.position.x + a.def.sides[1] ? -Infinity : LODESTAR.sea + 0.4; }
    if (ctx.convoy.train === 8) { const a = section(pos), D = p.lastDeck; return Math.min(a ? lineOf(a) : Infinity, D?.enabled && D.def.train === 8 && !D.def.barge ? lineOf(D) : Infinity, a || D ? Infinity : CUT_SAFE); } if (ctx.convoy.train !== 7) return -Infinity; const K = S().platform; if (K.enabled && Math.abs(pos.x - K.position.x) < 4 && Math.abs(pos.z - K.position.z) < 5.5 && pos.y > K.position.y - 1) return -Infinity; /* over her deck nobody is lost */ const D = p.lastDeck; if (D?.def?.skiff) return D.enabled ? D.position.y - OVER.line : pos.y + 1; const here = section(pos), own = D?.def?.train === 7 ? lineOf(D) : Infinity, a = here ? lineOf(here) : Infinity; return Math.min(own, a) === Infinity ? SAFE : Math.min(own, a);
  };
  /** Beside the hull, on the water, clear of the widest section. */ const seaside = (pos) => { const a = section(pos) ?? here()[0], w = a.def.sides[1] + 3.4, dx = pos.x - a.position.x; return new Vector3(a.position.x + (Math.abs(dx) > w ? dx : (dx < 0 ? -1 : 1) * w), LODESTAR.sea + 0.7, pos.z); };
  const place = () => {
    const s = p.lastSafe, P = s?.platform, T = ctx.convoy.train; if (P?.enabled && (P.def.train === T || P.def.skiff)) return { P, local: s.local, yaw: s.yaw }; const D = p.lastDeck?.def, Q = D?.train === T && !D.skiff && !D.barge ? p.lastDeck : section(p.overboard.at) ?? here()[0], z = Q.toLocal(p.overboard.at, _l).z, all = Q.markersOf('checkpoint'), m = all.filter((k) => k.pos.z > z - 1).sort((a, b) => a.pos.z - b.pos.z)[0] ?? all[0]; /* never on ahead */ return { P: Q, local: m.pos, yaw: m.ry };
  };
  p.overboardDrop = () => { p.lastDeck = null; /* whoever is put somewhere else has not stepped off the deck they were on */ if (!p.overboard) return; p.overboard = null; p.tumbling = false; S()?.endCatch(); };
  p.overboardTick = (dt) => {
    const b = p.body; if (!p.overboard) {
      if (b.grounded && b.platform) p.lastDeck = b.platform; const T = ctx.convoy.train; if ((T !== 7 && T !== 8 && T !== 12) || !p.alive || p.mounted || p.mantling || ctx.game.cinematic || ctx.game.state !== 'playing' || dt <= 0 || (!p.washedOut && b.pos.y >= p.fallLine())) return false;
      const K = TERMS[T], q = p.lastWashed, wet = q && ctx.time.now - q.t < 2.5, at = T === 7 ? S().netFor(b.pos, new Vector3()) : T === 12 ? seaside(b.pos) : b.pos.clone().addScaledVector(wet ? q.dir : _w.set(0, 0, 0), 2).setY(b.pos.y - 2.5), o = (p.overboard = { t: 0, phase: 'fall', from: p.lastDeck?.id ?? (wet ? q.platform : null) ?? null, by: wet ? 'race' : p.blown ?? (p.lastBlown && ctx.time.now - p.lastBlown.t < 2.5 ? p.lastBlown.kind : null), at: b.pos.clone(), start: b.pos.clone(), v: Math.min(-3, b.vel.y), net: at, faded: false, terms: K }); p.tumbling = true; p.waterDrop?.(); S().catchAt(at, K.drop); b.platform = null; b.grounded = false; b.belt = null; b.push.set(0, 0, 0);
      ctx.events.emit('player:overboard', { pos: b.pos.clone(), from: o.from, by: o.by }); hurt(K.damage, { type: 'overboard', weapon: K.weapon, unavoidable: true, spare: K.least, dir: new Vector3(0, -1, 0) });
    }
    const o = p.overboard, K = o.terms; if (dt <= 0) return true; o.t += dt; const D = S().platform; b.vel.set(0, 0, 0);
    if (o.phase === 'fall') { const k = Math.min(1, o.t / K.drop), y = o.start.y + (o.net.y - o.start.y) * (0.45 * k + 0.55 * k * k); b.pos.set(o.start.x + (o.net.x - o.start.x) * k * (2 - k), y, o.start.z + (o.net.z - o.start.z) * k); b.vel.y = -14; /* under a roof she would come through it: it goes dark before she is there */ if (!o.faded && T8roof(ctx, o) && o.t > K.drop - 0.36) { o.faded = true; ctx.ui?.fade?.(1, 0.3); } if (k < 1) return true; o.phase = 'deck'; ctx.events.emit('player:caught', { pos: b.pos.clone() }); }
    D.toWorld(D.marker('catch').pos, b.pos); b.vel.set(0, 0, 0); const u = o.t - K.drop; if (!o.faded && u > K.up - 0.3) { o.faded = true; ctx.ui?.fade?.(1, 0.26); } if (u < K.up) return true;
    S().endCatch(); /* first: she may have nowhere to be, and then nobody is put on her */ const { P, local, yaw } = place(); p.overboard = null; p.tumbling = false; back(P, local, yaw); p.lastDeck = P; ctx.ui?.fade?.(0, 0.5); ctx.events.emit('player:aboard', { platform: P.id, pos: P.toWorld(local, _w).clone() }); return true;
  };
  return p;
}
const T8roof = (ctx, o) => !!(o.from && ctx.convoy.get(o.from)?.def.roofed);
/** Nobody is anywhere near a section: only somebody a script has put into thin air. The lowest thing there is to stand on is the skiff under the belly. */ const SAFE = 360;
/** The same on the Cut, for somebody who has never stood on it. */ const CUT_SAFE = -50;
/** Where nobody is put back to on the Cut: beds that fill, planks in the way of a race, steps that go under. */ const DAMP = new Set(['bed', 'gatewalk', 'ladder', 'barge', 'blocks', 'culvert']);
/** And on the Lodestar: on what flies, or on a coil in the deck. */ const MOVED = new Set(['scrap', 'heap', 'coil', 'plating', 'coaming', 'bulwark', 'pen']);
/** Is this a place to bring somebody back to? Not in a lane a jet or a gust comes down, not where a cell stands when it is full, not on canvas. */
export function safeAboard(ctx, P, c, pos) { if (P.def?.train === 8) return !DAMP.has(c?.kind) && !ctx.physics.waters.at(pos) && !ctx.physics.waters.race(pos, 0.5) && !(P.def.bywash ?? []).some((q) => { P.toLocal(pos, _l); return _l.x > q.rect[0] - 0.5 && _l.x < q.rect[2] + 0.5 && _l.z > q.rect[1] - 0.5 && _l.z < q.rect[3] + 0.5; }); if (P.def?.train === 9) return c?.kind !== 'bed' && !ctx.physics.waters.at(pos) && ctx.physics.ice.footing(pos) !== 'ice'; if (P.def?.train === 10) return ctx.physics.current.at(pos)?.insulated !== false; /* not on salt, and not where it pours */ if (P.def?.train === 11) return !c?.def.stone && c?.kind !== 'load' && ctx.physics.melt.wet(pos) !== 'stream'; if (P.def?.train === 12) return !MOVED.has(c?.kind) && !c?.tags.includes('dynamic'); if (P.def?.train !== 7) return true; if (c?.kind === 'canvas' || c?.kind === 'cell' || c?.kind === 'net') return false; if (ctx.physics.draughts.lane(pos, 0.5)) return false; P.toLocal(pos, _l); for (const d of P.def.cells ?? []) if (d.box && _l.x > d.box[0] - 0.5 && _l.x < d.box[3] + 0.5 && _l.z > d.box[2] - 0.5 && _l.z < d.box[5] + 0.5 && _l.y > d.box[1] - 1 && _l.y < d.box[4] + 0.5) return false; return true; }
