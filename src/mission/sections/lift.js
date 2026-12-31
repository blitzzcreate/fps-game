// The foredeck, the Lift, and what is let go. The lift module runs its own phases, crews and patterns and announces them with `lift:*`; this script answers with dialogue, music, the marker and checkpoints, as with the Crown.
// Local z runs from 34 (door, x 0, 15 m up on the stage) to -34. Deck coils m_c1..4 at +-14, 19 and +-14, -15, let into the deck; two round and two square plates each; the plates on the gantry legs leg_1|2 at +-22.9, -20.4; the bed of the anchor at 0, -27.6.
import { Vector3 } from 'three';
import { GUNS } from './common.js'; import { standInLift } from '../standin.js';
import { aimPlate, further, here, LD, lost, noPlate, onShip, plateOf, ripe, strikesMe, supplies } from './lodestar.js';

const ROOM = 'magnethouse', COILS = ['m_c1', 'm_c2', 'm_c3', 'm_c4'], LEGS = ['leg_1', 'leg_2'];
const G = (m) => m.ctx.convoy.get(ROOM), local = (m, w) => G(m).toLocal(w, new Vector3());
const signals = (phase = 0) => ({ phase, parts: [], /** What lies open now, by name. */ open: new Map(), dying: false, /** Until when to be off the ring, in the air, or in the gap. */ dropT: -1, chainT: -1, sweepT: -1, wallT: -1 });
/** What it has to say about its own patterns. The first time somebody hears it for certain, afterwards when there is nothing else and not all the time. */
const CALLS = [[/chain/, 'lift_chain'], [/rivet/, 'lift_rivet'], [/sweep/, 'lift_sweep']], EVERY = 24;
const call = (m, id, sig) => { const last = (sig.calls ??= {}); if (m.now - (last[id] ?? -99) < EVERY) return; last[id] = m.now; m.say(id, m.dialogue.heard.has(id) ? { priority: 'bark', wait: 1 } : { priority: 'urgent', wait: 1.6 }); };
/** Listen to the Lift for as long as the calling script runs. */
function* listen(m, sig, body) {
  const e = m.ctx.events, dying = () => (sig.dying = true), shut = (name) => sig.open.delete(name), off = [e.on('lift:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('lift:part', ({ name = '' }) => { sig.parts.push(name); shut(name); }), e.on('lift:dying', dying), e.on('lift:dead', dying),
    e.on('lift:open', ({ name = '', on, pos, time = 5 }) => { if (on === false) return shut(name); sig.open.set(name, { name, pos: pos?.clone?.() ?? null, until: m.now + (time || 5) + 1 }); if (/core/.test(name)) call(m, 'lift_open', sig); }),
    e.on('lift:attack', ({ name = '', stage, time = 1 }) => { const c = CALLS.find(([k]) => k.test(name)); if (stage === 'telegraph' && c) call(m, c[1], sig); const t = stage === 'end' ? -1 : m.now + time + 0.5; if (/chain/.test(name)) { sig.chainT = t; if (stage === 'telegraph') m.hints.offer('chain', { seconds: time + 0.6 }); } if (/sweep/.test(name)) { sig.sweepT = t; if (stage === 'telegraph') m.hints.offer('gap', { seconds: time + 1 }); } }),
    e.on('lift:drop', ({ stage, time = 1.2 }) => { if (stage !== 'warn') { sig.dropT = -1; return; } sig.dropT = m.now + time; call(m, 'lift_drop', sig); m.hints.offer('ring', { seconds: time + 0.5 }); }), e.on('lift:salvage', ({ stage, time = 1 }) => { if (stage !== 'warn') return; call(m, 'lift_salvage', sig); m.hints.offer('salvage', { seconds: time + 1 }); }),
    e.on('lift:plating', ({ stage, time = 1 }) => { if (!/warn|telegraph/.test(stage ?? '')) return; sig.wallT = m.now + time; m.say('lark_lift_plating', { priority: 'urgent', once: true, wait: 2 }); if (m.ctx.player.plate) m.hints.offer('violet', { seconds: time + 0.5 }); }),
    e.on('lift:strip', () => call(m, 'lift_strip', sig)), e.on('lift:foot', ({ on }) => { if (on) call(m, 'lift_foot', sig); }), e.on('lift:hurt', ({ zone } = {}) => { if (zone === 'core') m.say('lift_hurt', { priority: 'urgent', once: true, delay: 0.3, wait: 6 }); })];
  try { return yield* body(); } finally { for (const f of off) f(); }
}
const gone = (sig, kind) => [...new Set(sig.parts.filter((n) => kind.test(n)))];
/** Where a part of it is now (world), or null. It moves. */ const whereIs = (m, name) => m._try(() => m.ctx.lift?.rig?.at?.(name, new Vector3()), 'part of the Lift') ?? null;
const partsOf = (m) => { const l = m.ctx.lift?.parts ?? []; return Array.isArray(l) ? l : Object.entries(l).map(([name, q]) => ({ name, alive: q?.alive ?? q, open: q?.open })); };
/** Everything of this kind that lies open to be shot at now, the nearest first. The module knows best; if the end of it is never announced, it runs out by itself. */
const open = (m, sig, kind) => { for (const q of partsOf(m)) if (q.open && q.alive && kind.test(q.name ?? '')) sig.open.set(q.name, { name: q.name, pos: whereIs(m, q.name), until: m.now + 1 }); const p = m.ctx.player.body.pos, d = (o) => (o.pos ? o.pos.distanceTo(p) : 99); return [...sig.open.values()].filter((o) => m.now < o.until && kind.test(o.name)).sort((a, b) => d(a) - d(b))[0] ?? null; };
function begin(m, phase) { const B = m.ctx.lift; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'lift start'); if (!B?.active) m.detach(standInLift(m, phase), 'lift stand-in'); else if (B.standin) B.auto = 24; /* the stand-in comes apart by itself in the end, or nobody could finish without the module */ }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'THE LIFT', show: true, boss: 'lift' });
/** What it opens a phase with: nothing drops it, and after a death it is not said again. */ const opens = (m, id, o) => m.say(id, { priority: 'key', beat: null, once: true, ...o });
/** What was broken before a death stays broken. */ const broken = (m, kind) => (m.ctx.lift?.active ? partsOf(m).filter((q) => q.alive === false && kind.test(q.name ?? '')).map((q) => q.name) : []);
/** Something to go on with, beside the checkpoint. */ const KIT = { lift: [6, LD, 31.8], lift_2: [-19, LD, 30], lift_3: [21, LD, -28.6] };
/** Fresh start in the middle of the fight. */ const inFight = (m, id, cp, yaw = 0) => { onShip(m, id); m.put(ROOM, cp, yaw, 6); supplies(m, ROOM, [['health', ...KIT[id]]]); };
/** Objective: a part of it, wherever that goes. */ const aimPart = (m, text, name, label, pos = null) => { const now = whereIs(m, name) ?? pos, home = G(m).markers.get(name)?.pos ?? new Vector3(0, LD + 3, 3); m.aim(text, [ROOM, (now ? local(m, now) : home).toArray()], { kind: 'mark', label, track: (o) => { const w = whereIs(m, name); return w ? G(m).toLocal(w, o) : o; } }); };
/** Keep an objective as `what()` says. show(w): sets it. */ const guide = (m, what, show, name) => m.go(function* () { for (;;) { const w = what(); show(w); const end = m.now + 2.5; yield () => what() !== w || m.now > end; yield 0.1; } }, name);
const middle = (m) => local(m, m.ctx.lift?.center ?? G(m).markerWorld('lift_home')), coilDef = (m, id) => G(m).def.coils.find((c) => c.id === id), offCoil = (m, id, l) => { const c = coilDef(m, id); return Math.hypot(l.x - c.at[0], l.z - c.at[2]); };
/** The real one goes about; the stand-in stands in the middle, where no coil is, and any will do for it. */ const moves = (m) => !!m.ctx.lift?.active && !m.ctx.lift.standin;
/** The best of these coils to shoot at from here: those in sight first, then the nearest; not one whose steel would come through the player. */
const best = (m, list) => { const l = m.local(ROOM).clone(); return list.filter((id) => ripe(m, ROOM, id) && !strikesMe(m, ROOM, id)).map((id) => { const p = plateOf(m, ROOM, 'coil', id); return { id, s: p.pos.distanceTo(l) + (p.seen ? 0 : 30) }; }).sort((a, b) => a.s - b.s)[0]?.id ?? null; };
/** The same plate for a while, and not from one to the next every moment. */ const steady = (m, pick) => { let held = null; return () => { if (!held || m.now > held.t || !ripe(m, ROOM, held.id) || strikesMe(m, ROOM, held.id)) { const id = pick(); held = id && { id, t: m.now + 1.4 }; } return held?.id ?? null; }; };
/** What a pattern of it asks for just now, or null: that goes before every marker. */ const duck = (m, sig) => (m.now < sig.sweepT ? 'sweep' : m.now < sig.chainT ? 'chain' : null), DUCK = { sweep: 'Jump the low arm, duck under the high one', chain: 'Jump the chain' };

export const lift = {
  id: 'lift', chapter: 50, name: 'The Lift', line: 'Safe with us', biome: 'sea', weapons: GUNS,
  setup(m) { inFight(m, 'lift', 'cp_lift'); },
  *play(m) {
    const sig = signals();
    yield* listen(m, sig, function* () {
      further(m, 'lift'); m.music('lift_1', 1); begin(m, 1); bar(m); opens(m, 'lift_boss_1'); m.say('lark_lift_1', { delay: 0.6, wait: 40 }); sig.parts.push(...broken(m, /wreck/));
      // A coil whose reach it hangs in, with some to spare: it takes a moment to go on, and the Lift goes on as well.
      const near = () => { const c = middle(m); return COILS.filter((id) => !moves(m) || offCoil(m, id, c) < 14); }, pick = steady(m, () => best(m, near()));
      guide(m, () => { const o = open(m, sig, /wreck/); return o ? `open ${o.name}` : duck(m, sig) ?? pick() ?? 'none'; }, (w) => { const id = w.split(' ')[1]; if (id) { noPlate(m); aimPart(m, 'Shoot where its coat is off', id, 'The Lift', sig.open.get(id)?.pos); } else if (DUCK[w]) { noPlate(m); m.aim(DUCK[w]); } else if (w === 'none') { noPlate(m); m.aim('Wait until it hangs near a coil'); } else aimPlate(m, ROOM, 'coil', w, 'Pull its coat off with a coil'); }, 'coat guide');
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const lift2 = {
  id: 'lift_2', chapter: 50, name: 'Under way', biome: 'sea', weapons: GUNS,
  setup(m) { inFight(m, 'lift_2', 'cp_lift_2', -45); },
  *play(m, how) {
    const sig = signals(2);
    yield* listen(m, sig, function* () {
      further(m, 'lift_2'); m.music('lift_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } else { opens(m, 'lift_p1'); yield* m.cine.liftLands(); } opens(m, 'lift_boss_2'); m.say('lark_lift_2', { delay: 0.6, wait: 40, once: how.respawn }); sig.parts.push(...broken(m, /foot/));
      // A coil that one of its feet stands on. Until then: be somewhere that makes it cross one.
      const under = () => { if (!moves(m)) return COILS; const feet = [1, 2, 3, 4].map((i) => `foot_${i}`).filter((n) => !gone(sig, /foot/).includes(n)).map((n) => whereIs(m, n)).filter(Boolean).map((w) => local(m, w)); return COILS.filter((id) => feet.some((f) => offCoil(m, id, f) < 2.2)); }, pick = steady(m, () => best(m, under()));
      guide(m, () => { const o = open(m, sig, /foot/); return o ? `open ${o.name}` : duck(m, sig) ?? pick() ?? 'none'; }, (w) => { const id = w.split(' ')[1]; if (id) { noPlate(m); aimPart(m, 'Shoot the foot that is held', id, 'Foot', sig.open.get(id)?.pos); } else if (DUCK[w]) { noPlate(m); m.aim(DUCK[w]); } else if (w === 'none') { noPlate(m); m.aim('Let it tread on a corner coil'); } else aimPlate(m, ROOM, 'coil', w, 'Hold its foot with the coil'); }, 'foot guide');
      yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const lift3 = {
  id: 'lift_3', chapter: 50, name: 'No cure', biome: 'sea', weapons: GUNS,
  setup(m) { inFight(m, 'lift_3', 'cp_lift_3', 145); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      further(m, 'lift_3'); m.music('lift_3', 1.5); if (how.fresh) { begin(m, 3); bar(m); } else { opens(m, 'lift_p2'); yield* m.cine.liftHolds(); } opens(m, 'lift_boss_3'); m.say('lark_lift_3', { delay: 0.6, wait: 40, once: how.respawn }); m.go(function* () { yield 20; m.say('office_lift_3', { once: true, wait: 30 }); }, 'the end of the charter');
      // The line on the screen follows what it is doing: its core open, or swinging. In between the marker sits on the plate on the nearer leg of the gantry, which ends that.
      const leg = () => { const p = m.ctx.player.body.pos; return LEGS.slice().sort((a, b) => G(m).markerWorld(a).distanceTo(p) - G(m).markerWorld(b).distanceTo(p))[0]; }, bare = () => !!open(m, sig, /core/) || (m.ctx.lift?.active && !!m.ctx.lift.staggered);
      guide(m, () => (bare() ? 'core' : duck(m, sig) ?? (m.ctx.lift?.plate === 'dead' ? 'dead' : leg())), (w) => { if (w === 'core') { m.hints.drop('legs'); aimPart(m, 'Shoot the core', 'core', 'Core', sig.open.get('core')?.pos); } else if (DUCK[w]) m.aim(DUCK[w]); else if (w === 'dead') m.aim('Keep out of its way until it has to put something down'); else { m.aim('Make it drop the lot on itself', [ROOM, w], { kind: 'mark', label: 'Cut-out' }); m.hints.offer('legs', { seconds: 6 }); } }, 'core guide');
      yield () => sig.dying;
    });
  },
};

/** Beside the bed, clear of what it sets down. */ const BESIDE = [7.6, LD, -21];
/** Where the buoy has been put. */ const BUOY = 'buoy_place';
/** The job is done, and somebody has said so. The buoy goes back, the compass points north again, and breakfast is on the skiff. The end of the second campaign. */
export const letgo = {
  id: 'letgo', chapter: 50, name: 'Letting go', line: 'It is just where we left it', biome: 'sea', weapons: GUNS, stops: true,
  setup(m) { onShip(m, 'letgo'); m._try(() => m.ctx.lift?.wreck?.(), 'wreck'); m.put(ROOM, BESIDE, 160); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.()); further(m, 'letgo', 6); yield () => !lost(m);
    if (!how.fresh) { m.dialogue.clear(); m.music('none', 3); yield* m.cine.liftLetsGo(BESIDE); yield* m.until(() => !ctx.lift?.dying, 14); /* after a skip it is still setting things down */ }
    m.music('letgo', 2); m.cine.buoyAt(ROOM, BUOY); const say = m.say('lark_win12_1', { delay: 0.6 }), hold = m.offer({ platform: ROOM, at: BUOY, label: 'Hold on to the buoy', hold: 0.8, radius: 3, enabled: () => here(m, ROOM) }); m.aim('Go and sit on the buoy', [ROOM, BUOY], { kind: 'use', label: 'Buoy', use: () => hold.use() }); yield hold;
    m.aim('', null); yield* m.until(() => say.done, 9); m.dialogue.clear(); yield () => !lost(m); m.deviation(0, 14); yield* m.cine.letgo(); m.music('victory', 3); m.progress.finish(m.stats, true); ctx.game.setState('victory');
  },
};
