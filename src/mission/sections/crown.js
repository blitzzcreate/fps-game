// The crossing under the open tower, the Crown, the penny. (The file crossing.js is part two's: the truck between two trains.) The crown module runs its own phases, crews and patterns and announces them; this script answers with dialogue, music, the marker and checkpoints, as with the Charge.
// Local z runs from 36 (door, x 0) to -36 (behind the altar). Sixteen bays of salt slab between ribs of granite; spouts g_x1..8 clockwise from rear left, awnings a_x1..4 over ±11,13 and ±11,-9, a saint over the middle of each, plates on granite posts. The dish is on the high altar, 0,-31.2.
import { Vector3 } from 'three';
import { GUNS } from './common.js'; import { standInCrown } from '../standin.js';
import { aimPlate, further, here, KD, lost, noPlate, onMinster, plateOf, ripe, stairs, supplies } from './minster.js';

const ROOM = 'crossing';
const signals = (phase = 0) => ({ phase, parts: [], /** What lies open now, by name. */ open: new Map(), staggered: false, dying: false, /** Until when to be off the bay, or low, or in the air. */ sweepT: -1, sealT: -1 });
/** Listen to the Crown for as long as the calling script runs. */
function* listen(m, sig, body) {
  const e = m.ctx.events, dying = () => (sig.dying = true), off = [e.on('crown:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('crown:part', ({ name = '' }) => { sig.parts.push(name); sig.open.delete(name); }), e.on('crown:stagger', (p) => (sig.staggered = p.on)), e.on('crown:open', ({ name = '', on, pos, time = 5 }) => { if (on === false) sig.open.delete(name); else sig.open.set(name, { name, pos: pos?.clone?.() ?? null, until: m.now + (time || 5) + 1 }); }),
    e.on('crown:seal', ({ stage, time = 1.2 }) => { sig.sealT = stage === 'warn' ? m.now + time : -1; }), e.on('crown:attack', ({ name, stage, time = 1 }) => { if (/coronation|sweep/.test(name)) sig.sweepT = stage === 'end' ? -1 : m.now + time + 0.5; }), e.on('crown:dying', dying), e.on('crown:dead', dying)]; try { return yield* body(); } finally { for (const f of off) f(); }
}
const gone = (sig, kind) => [...new Set(sig.parts.filter((n) => kind.test(n)))];
/** Where a part of it is now (world), or null. It moves. */ const whereIs = (m, name) => m._try(() => m.ctx.crown?.rig?.at?.(name, new Vector3()), 'part of the Crown') ?? null;
const partsOf = (m) => { const l = m.ctx.crown?.parts ?? []; return Array.isArray(l) ? l : Object.entries(l).map(([name, q]) => ({ name, alive: q?.alive ?? q, open: q?.open })); };
/** Everything of this kind that lies open to be shot at now, the nearest first. The module knows best; if the end of it is never announced, it runs out by itself. */
const open = (m, sig, kind) => { for (const q of partsOf(m)) if (q.open && q.alive && kind.test(q.name ?? '')) sig.open.set(q.name, { name: q.name, pos: whereIs(m, q.name), until: m.now + 1 }); const p = m.ctx.player.body.pos, d = (o) => (o.pos ? o.pos.distanceTo(p) : 99); return [...sig.open.values()].filter((o) => m.now < o.until && kind.test(o.name)).sort((a, b) => d(a) - d(b))[0] ?? null; };
function begin(m, phase) { const B = m.ctx.crown; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'crown start'); if (!B?.active) m.detach(standInCrown(m, phase), 'crown stand-in'); else if (B.standin) B.auto = 24; /* the grey one comes apart by itself in the end, or nobody could finish without the module */ }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'THE CROWN', show: true, boss: 'crown' });
/** What it opens a phase with: nothing drops it, and after a death it is not said again. */ const opens = (m, id) => m.say(id, { priority: 'key', beat: null, once: true });
/** What was broken before a death stays broken, and nobody mentions it again. */ const broken = (m, kind) => (m.ctx.crown?.active ? partsOf(m).filter((q) => q.alive === false && kind.test(q.name ?? '')).map((q) => q.name) : []);
/** Something to go on with, beside the checkpoint. */ const KIT = { crown: [2.2, KD, 32.8], crown_2: [-25.6, KD, 25.4], crown_3: [24.8, KD, -24.4] };
/** Fresh start in the middle of the fight. */ const inFight = (m, id, cp, yaw = 0) => { onMinster(m, id); m.put(ROOM, cp, yaw, 6); supplies(m, ROOM, [['health', ...KIT[id]]]); };
const G = (m) => m.ctx.convoy.get(ROOM), local = (m, w) => G(m).toLocal(w, new Vector3());
/** Objective: a part of it, wherever that goes. */ const aimPart = (m, text, name, label, at = null) => { const now = whereIs(m, name) ?? at, home = G(m).markers.get(name)?.pos ?? new Vector3(0, KD + 3, 2); m.aim(text, [ROOM, (now ? local(m, now) : home).toArray()], { kind: 'mark', label, track: (o) => { const w = whereIs(m, name); return w ? G(m).toLocal(w, o) : o; } }); };
/** Keep an objective as `what()` says. show(w): sets it. */ const guide = (m, what, show, name) => m.go(function* () { for (;;) { const w = what(); show(w); const end = m.now + 2.5; yield () => what() !== w || m.now > end; yield 0.1; } }, name);
const middle = (m) => local(m, m.ctx.crown?.center ?? G(m).markerWorld('crown_home')), off = (g, l) => Math.hypot(l.x - g.ring[0], l.z - g.ring[1]);
/** The real one hangs somewhere; the stand-in stands in the middle, where no ring reaches, and any spout will do for it. */ const moves = (m) => !!m.ctx.crown?.active && !m.ctx.crown.standin;
/** The best of these plates to shoot at from here, [[kind, id, worth in metres]]: those in sight first, then the nearest. As 'kind id', or null. */
const best = (m, list) => { const l = m.local(ROOM).clone(), out = list.filter(([kind, id]) => ripe(m, ROOM, kind, id)).map(([kind, id, k = 0]) => { const p = plateOf(m, ROOM, kind, id); return { w: `${kind} ${id}`, s: p.pos.distanceTo(l) + (p.seen ? 0 : 30) - k }; }).sort((a, b) => a.s - b.s)[0]; return out?.w ?? null; };
/** The same plate for a while, and not from one to the next every moment. */ const steady = (m, pick) => { let held = null; return () => { if (!held || m.now > held.t || !ripe(m, ROOM, ...held.w.split(' '))) { const w = pick(); held = w && { w, t: m.now + 1.6 }; } return held?.w ?? null; }; };
/** Down in the crypt nothing else counts: the nearest stairs. Whoever sees something open from there may still shoot it. */ const sunk = (m) => here(m, ROOM) && m.local(ROOM).y < KD - 1.2, up = (m) => { noPlate(m); m.aim('Take the stairs back up', [ROOM, stairs(m, ROOM)]); };

export const crown = {
  id: 'crown', chapter: 46, name: 'The Crown', line: 'We should have to know who you are', biome: 'minster', weapons: GUNS,
  setup(m) { inFight(m, 'crown', 'cp_crown'); },
  *play(m) {
    const sig = signals(), D = G(m).def;
    yield* listen(m, sig, function* () {
      further(m, 'crown'); m.gutters(true); m.music('crown_1', 1); begin(m, 1); bar(m); opens(m, 'crown_boss_1'); m.say('lark_crown_1', { delay: 0.6, wait: 40 }); sig.parts.push(...broken(m, /rib/)); const had = gone(sig, /rib/).length;
      if (!had) m.go(function* () { yield () => gone(sig, /rib/).length > 0; m.say('lark_crown_hit', { priority: 'urgent', once: true, delay: 0.2 }); }, 'first rib'); if (had < 2) m.go(function* () { yield () => gone(sig, /rib/).length >= 2; yield m.say('crown_p1', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'second rib'); m.go(function* () { yield 32; m.say('crown_taunt_1', { once: true, wait: 30 }); }, 'who you are');
      // A spout whose water comes down on the canopy: it has to hang nearly in the ring. It stays at a place for four or five seconds, and goes on.
      let was = null; const way = new Vector3(); m.go(function* () { for (;;) { const c = middle(m); if (was) way.subVectors(c, was).multiplyScalar(2); was = c; yield 0.5; } }, 'its way');
      const over = () => { const c = middle(m), t = c.clone().addScaledVector(way, 0.7); return D.spouts.filter((g) => !moves(m) || (c.y > KD + 5 && off(g, t) < 6 && off(g, c) < 8)); }, pick = steady(m, () => best(m, over().map((g) => ['spout', g.id])));
      guide(m, () => { const o = open(m, sig, /rib/); return o ? `open ${o.name}` : sunk(m) ? 'up' : pick() ?? 'none'; }, (w) => { const [k, id] = w.split(' '); if (k === 'open') { noPlate(m); aimPart(m, 'Shoot the bare ribs', id, 'Rib', sig.open.get(id)?.pos); } else if (k === 'up') up(m); else if (k === 'spout') aimPlate(m, ROOM, k, id, 'Let it have its own rain'); else { noPlate(m); m.aim('Wait until it hangs under a spout'); } }, 'rib guide');
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const crown2 = {
  id: 'crown_2', chapter: 46, name: 'In person', biome: 'minster', weapons: GUNS,
  setup(m) { inFight(m, 'crown_2', 'cp_crown_2', -45); },
  *play(m, how) {
    const sig = signals(2), D = G(m).def;
    yield* listen(m, sig, function* () {
      further(m, 'crown_2'); m.music('crown_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } opens(m, 'crown_boss_2'); if (!how.fresh) yield* m.cine.crownDescends(); m.say('lark_crown_2', { delay: 0.6, wait: 30, once: how.respawn }); sig.parts.push(...broken(m, /arch/)); const had = gone(sig, /arch/).length;
      const collect = m.ctx.events.on('crown:tribute', ({ stage }) => { if (stage === 'warn') { m.hints.offer('tribute', { seconds: 2.4 }); m.say('lark_crown_tribute', { priority: 'urgent', once: true }); } });
      try {
        if (had < 3) m.go(function* () { yield () => gone(sig, /arch/).length >= 3; yield m.say('crown_p2', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'third plate'); m.go(function* () { yield 28; m.say('crown_taunt_2', { once: true, wait: 30 }); }, 'our penny');
        // What would wet it where it stands: a ring that one of its arches is in, or a saint over it. Otherwise something to lure it with: it keeps dry where it can, and stands still there.
        const reach = () => { const c = middle(m), arches = moves(m) ? [1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !gone(sig, /arch/).includes(`arch_${i}`)).map((i) => whereIs(m, `arch_${i}`)).filter(Boolean).map((w) => local(m, w)) : []; return D.spouts.filter((g) => !moves(m) || arches.some((a) => off(g, a) < g.ring[2] - 0.2) || (m.ctx.physics.melt.reach(ROOM, g.id).loads.some((n) => { const r = D.loads.find((q) => q.id === n).ring; return Math.hypot(r[0] - c.x, r[1] - c.z) < 5.6; }))).map((g) => ['spout', g.id]); };
        const lure = () => (moves(m) && !D.awnings.some((a) => m.awning(ROOM, a.id)?.state === 'out') ? D.awnings.map((a) => ['awning', a.id]) : []), pick = steady(m, () => best(m, reach()) ?? best(m, lure())), out = () => D.awnings.some((a) => /out|warn/.test(m.awning(ROOM, a.id)?.state ?? ''));
        guide(m, () => { const o = open(m, sig, /arch/); return o ? `open ${o.name}` : sunk(m) ? 'up' : pick() ?? (out() ? 'bait' : 'none'); }, (w) => { const [k, id] = w.split(' '); if (k === 'open') { noPlate(m); aimPart(m, 'Shoot where the white shows', id, 'Plate', sig.open.get(id)?.pos); } else if (k === 'up') up(m); else if (k === 'spout') aimPlate(m, ROOM, k, id, 'Get it wet'); else if (k === 'awning') aimPlate(m, ROOM, k, id, 'Let out an awning for it'); else { noPlate(m); m.aim(k === 'bait' ? 'Let it come under the awning' : 'Keep to the granite'); } }, 'plate guide');
        yield () => sig.phase >= 3 || sig.dying;
      } finally { collect(); }
    });
  },
};

export const crown3 = {
  id: 'crown_3', chapter: 46, name: 'In abeyance', biome: 'minster', weapons: GUNS,
  setup(m) { inFight(m, 'crown_3', 'cp_crown_3', 145); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      further(m, 'crown_3'); m.music('crown_3', 1.5); if (how.fresh) { begin(m, 3); bar(m); } opens(m, 'crown_boss_3'); if (!how.fresh) yield* m.cine.crownAbeyance(); m.say('lark_crown_3', { delay: 0.6, wait: 30, once: how.respawn }); m.go(function* () { yield 20; m.say('office_crown_3', { once: true, wait: 30 }); }, 'the second half');
      // The line on the screen follows what it is doing: the middle of it open, or whirling. In between the marker sits on the plate of a lead cloth, which ends that.
      const R = m.ctx.crown, dais = () => { const p = m.ctx.player.body.pos; return ['dais_1', 'dais_2'].sort((a, b) => G(m).markerWorld(a).distanceTo(p) - G(m).markerWorld(b).distanceTo(p))[0]; }, bare = () => !!open(m, sig, /vacancy/) || sig.staggered || (R?.active && !!R.staggered);
      guide(m, () => (bare() ? 'middle' : sunk(m) ? 'up' : sig.sweepT > m.now ? 'sweep' : R?.plate === 'dead' ? 'dead' : `dais ${dais()}`), (w) => { if (w === 'middle') { m.hints.drop('dais'); aimPart(m, 'Shoot into the empty middle', 'vacancy', 'Nobody'); } else if (w === 'up') up(m); else if (w === 'sweep') { m.aim('Jump the low ones, duck the high ones'); m.hints.offer('corona', { seconds: 3 }); } else if (w === 'dead') m.aim('Keep to the granite'); else { const n = w.split(' ')[1]; m.aim('Drop the lead cloth on it', [ROOM, n], { kind: 'mark', label: 'Awning' }); m.hints.offer('dais', { seconds: 6 }); } }, 'vacancy guide');
      yield () => sig.dying;
    });
  },
};

/** At the foot of the altar steps, on granite and beside what comes down there. */ const BESIDE = [9.6, KD + 0.3, -27];
export const disclaim = {
  id: 'disclaim', chapter: 46, name: 'The penny dish', biome: 'minster', weapons: GUNS,
  setup(m) { onMinster(m, 'disclaim'); m._try(() => m.ctx.crown?.wreck?.(), 'wreck'); m._try(() => m.ctx.convoyArt.stones?.deluge?.(ROOM), 'deluge'); for (const s of G(m).def.stones) if (s.kind === 'slab') m.stoneTo(ROOM, s.id, 'gone'); /* the roof and the white floor went in the fight */ m.put(ROOM, BESIDE, 65); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.()); yield () => !lost(m);
    if (!how.fresh) { m.dialogue.clear(); opens(m, 'crown_die'); m.music('none', 3); yield* m.cine.crownFalls(BESIDE); yield* m.until(() => !ctx.crown?.dying, 14); /* after a skip its salt is still running off */ }
    m.saltLeft(LAST, 10);
    const say = m.say('lark_win11_1', { delay: 0.6 }), pay = m.offer({ platform: ROOM, at: [0, 1.2, -30.2], label: 'Put the penny in the dish', hold: 0.8, radius: 2.6, enabled: () => here(m, ROOM) }); m.aim('Pay the penny', [ROOM, 'altar_step'], { kind: 'use', label: 'Penny dish', use: () => pay.use() }); yield pay;
    // It is a very small sound. Then every gutter on that roof shuts, one after another.
    m.aim('', null); const s = m._try(() => ctx.convoyArt.altar?.pay?.(), 'altar') ?? 0; m.gutters(false); m.weather('clear_evening', 25); /* the last drops take that long */ m.music('disclaim', 1.5); yield Math.min(2, Math.max(1, s)); yield* m.until(() => say.done, 4); m.dialogue.clear(); yield () => !lost(m); yield* m.cine.disclaim();
  },
}; const LAST = 0.06;
