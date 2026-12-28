// Robots: models, animation, behaviour. Public API in docs/ARCHITECTURE.md section 4, details in docs/handoff/enemies.md.
import { Vector3 } from 'three';
import './materials.js'; import { System } from './system.js'; import { TYPES } from './types.js'; import { Drudge } from './drudge.js'; import { Skitter } from './skitter.js'; import { Bulwark } from './bulwark.js'; import { Wasp } from './wasp.js'; import { Lancer } from './lancer.js'; import { Stoker } from './stoker.js'; import { Thumper } from './thumper.js'; import { Mender } from './mender.js'; import { Pointsman } from './pointsman.js'; import { Coupler } from './coupler.js'; import { Lineman } from './lineman.js'; import { Bailiff } from './bailiff.js'; import { Rope } from './rope.js'; import { Halos } from './halo.js';

const CLASS = { drudge: Drudge, skitter: Skitter, bulwark: Bulwark, wasp: Wasp, lancer: Lancer, stoker: Stoker, thumper: Thumper, mender: Mender, pointsman: Pointsman, coupler: Coupler, lineman: Lineman, bailiff: Bailiff };
const WARM = { drudge: 8, skitter: 8, wasp: 4, lancer: 3, bulwark: 2, stoker: 3, thumper: 3, mender: 4, pointsman: 4, coupler: 2, lineman: 4, bailiff: 3 };

export function create(ctx) {
  const sys = new System(ctx), models = Object.keys(CLASS); sys.rigs.load(models);
  const api = {
    system: sys,
    /** 0..1: how gently robots attack. 1 in the opening car, 0 everywhere else. */ get ease() { return sys.ease ?? 0; }, set ease(v) { sys.ease = v; },
    async init() { sys.init(); if (!ctx.headless) { sys.halos = new Halos(ctx); sys.rigs.warm(WARM); sys.rigs.preheat(ctx.scene); } ctx.events.on('player:damage', (e) => sys.director.hurt(e.amount)); ctx.events.on('weapon:fire', (e) => { if (e.team !== 'enemy') sys.noise(e.origin ?? ctx.player.eyePos, 46); }); ctx.events.on('explosion', (e) => sys.noise(e.pos, 40)); ctx.events.on('impact', (e) => { if (e.team === 'player' && !e.target) sys.nearMiss(e.point); }); },
    /** Every robot of this run whose wreck has not been cleared yet. */ get list() { return sys.list; },
    /** Living robots, including ones that are still on their way in. */ get alive() { return sys.alive; },
    count: (tag) => { let n = 0; for (const r of sys.alive) if (!tag || r.tag === tag) n++; return n; },
    /** type: drudge | skitter | bulwark | wasp | lancer | stoker | thumper | mender | pointsman | coupler | lineman | bailiff. line: id of a line of the ropeway, for a lineman that comes in along it (from: metres along the line). marker: a marker name (or marker object) of the platform; or pos: platform-local position. */
    spawn(type, { platform, marker = null, pos = null, ry, tag = null, intro, delay = 0, line = null, from = 0 } = {}) {
      const P = sys.section(typeof platform === 'string' ? ctx.convoy.get(platform) : platform ?? ctx.player.body.platform); if (!P || !TYPES[type]) { console.warn(`[enemies] cannot spawn "${type}" on "${platform}"`); return null; } const mk = typeof marker === 'string' ? P.markers.get(marker) : marker, rope = line && type === 'lineman' ? Rope.find(sys, P, line.id ?? line) : null; if (line && !rope) console.warn(`[enemies] no line "${line.id ?? line}" on ${P.id}`); if (!mk && !pos && !rope) { console.warn(`[enemies] no marker "${marker}" on ${P.id}`); return null; }
      const at = rope ? rope.at(from, new Vector3()) : pos ? new Vector3().copy(pos) : mk.pos.clone(), kind = rope ? 'line' : TYPES[type].flies ? 'fly' : intro ?? { climb: 'climb', air: 'fly' }[mk?.type] ?? 'stand'; let yaw = ry ?? mk?.ry; if (yaw === undefined) { const v = P.toLocal(ctx.player.body.pos); yaw = Math.atan2(-(v.x - at.x), -(v.z - at.z)); } const own = CLASS[type], r = new (own ?? Drudge)(sys, type, { rig: own ? type : 'drudge', P, pos: at, ry: yaw, tag, intro: kind, delay, marker: mk, rope, from }); sys.list.push(r); sys.relist(); return r;
    },
    kill(e, info = {}) { e?.die?.(info); sys.relist(); }, killAll(tag) { for (const r of [...sys.alive]) if (!tag || r.tag === tag) r.die({ type: 'script' }); sys.relist(); }, clear() { sys.clear(); },
    /** Tell everyone near a world position (or everyone, without one) where the player is. */
    alert(pos = null, radius = 60) { for (const r of sys.alive) if (!pos || r.centre(_v).distanceTo(pos) < radius) { r.wake(true); r.last.copy(r.T.feet); r.lostT = Math.min(r.lostT, 1); } },
    update(dt) { if (sys.rigs.hot) sys.rigs.cool(); sys.update(dt); sys.halos?.update(sys.alive, !!sys.rigs.hot, sys.charges); }, reset() { sys.clear(); sys.charges.reset(); sys.ease = 0; },
  }; return api;
}
const _v = new Vector3();
