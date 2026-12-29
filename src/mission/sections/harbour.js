// Basin One, the Receiver, the capstan. The receiver module runs its own phases, crews and water and announces them; this script answers with dialogue, music, the marker and checkpoints, as with the Underwriter.
// Local z runs from 40 (door) to -40 (sea gate). The basin `h1` is 46 x 54 m; one gate, `h_sea`, with a plate on either quay and one by the sea gate; the barge `barge_8` lies at the boarding stage (x 8..10.6, z 4..9) on the right; the capstan at 12,-33.4.
import { Vector3 } from 'three';
import { GUNS } from './common.js'; import { standInReceiver } from '../standin.js';
import { aimPlate, bed, here, inLane, lost, onCut, quay, ripe, SHAFT } from './cut.js';

const Q = quay(0), B = bed(0), signals = (phase = 0) => ({ phase, parts: [], /** What lies open now, by name. */ open: new Map(), opened: 0, staggered: false, dying: false });
/** Listen to the Receiver for as long as the calling script runs. */
function* listen(m, sig, body) {
  const e = m.ctx.events, dying = () => (sig.dying = true), off = [e.on('receiver:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('receiver:part', ({ name = '' }) => { sig.parts.push(name); sig.open.delete(name); }), e.on('receiver:stagger', (p) => (sig.staggered = p.on)), e.on('receiver:open', ({ name = '', on, pos, time = 5 }) => { if (on === false) sig.open.delete(name); else { sig.open.set(name, { name, pos: pos?.clone?.() ?? null, until: m.now + (time || 5) + 1 }); sig.opened++; } }), e.on('receiver:dying', dying), e.on('receiver:dead', dying)]; try { return yield* body(); } finally { for (const f of off) f(); }
}
const gone = (sig, kind) => [...new Set(sig.parts.filter((n) => kind.test(n)))];
/** Everything of this kind that lies open to be shot at now, the nearest first. If the end of it is never announced, it runs out by itself. */
const open = (m, sig, kind) => { for (const q of m.ctx.receiver?.parts ?? []) if (q.open && q.alive && kind.test(q.name ?? '')) { /* the module knows best: a cock that was up on its rack when the water went is announced once */ const o = sig.open.get(q.name), pos = m._try(() => m.ctx.receiver.rig.at(q.name)?.clone(), 'open part') ?? o?.pos ?? null; sig.open.set(q.name, { name: q.name, pos, until: m.now + 1 }); }
  const p = m.ctx.player.body.pos, d = (o) => (o.pos ? o.pos.distanceTo(p) : 99); return [...sig.open.values()].filter((o) => m.now < o.until && kind.test(o.name)).sort((a, b) => d(a) - d(b))[0] ?? null; };
function begin(m, phase) { const B = m.ctx.receiver; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'receiver start'); if (!B?.active) m.detach(standInReceiver(m, phase), 'receiver stand-in'); else if (B.standin) B.auto = 24; /* the grey one breaks by itself in the end, or nobody could finish without the module */ }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'THE RECEIVER', show: true, boss: 'receiver' });
/** What it opens a phase with: nothing drops it, and after a death it is not said again. */ const opens = (m, id) => m.say(id, { priority: 'key', beat: null, once: true });
/** What was broken before a death stays broken, and nobody mentions it again. */
const broken = (m, kind) => { const B = m.ctx.receiver; if (!B?.active) return []; const list = Array.isArray(B.parts) ? B.parts : Object.entries(B.parts ?? {}).map(([name, q]) => ({ name, alive: q?.alive ?? q })); return list.filter((q) => q?.alive === false && kind.test(q.name ?? '')).map((q) => q.name); };
/** Fresh start in the middle of the fight. */
const inFight = (m, id, cp, yaw = 0) => { onCut(m, id, { weather: 'smallhours' }); m.backPumps(true); m.put('harbour', cp, yaw, 4); };
const H = (m) => m.ctx.convoy.get('harbour'), here8 = (m, pos) => ['harbour', H(m).toLocal(pos, new Vector3()).toArray()], basinIs = (m) => m.pound('harbour', 'h1')?.state ?? 'high';
/** Where the player is: 'deck' (or the stage), 'barge', 'bed', 'water', 'quay', 'lost'. */
const where = (m) => {
  if (lost(m)) return 'lost'; const p = m.ctx.player, l = m.local('harbour'), on = p.body.platform?.id; if (on === 'barge_8') return 'barge'; if (p.swimming) return 'water'; if (Math.abs(l.x) < 23 && Math.abs(l.z) < 27) return l.y > Q - 0.6 && l.x > -8.2 && l.x < 11.4 && Math.abs(l.z) < 15.2 ? 'deck' : 'bed'; return 'quay';
};

export const receiver = {
  id: 'receiver', chapter: 34, name: 'The Receiver', line: 'The principal lots', biome: 'harbour', weapons: GUNS,
  setup(m) { inFight(m, 'receiver', 'cp_receiver'); },
  *play(m) {
    const sig = signals();
    yield* listen(m, sig, function* () {
      m.shaft(SHAFT.receiver, 20); m.tide(0, 0); m.backPumps(true); m.music('receiver_1', 1); begin(m, 1); bar(m); opens(m, 'receiver_boss_1'); m.say('lark_receiver_1', { delay: 0.6, wait: 30 }); sig.parts.push(...broken(m, /cock/)); const had = sig.parts.length;
      if (!had) m.go(function* () { yield () => gone(sig, /cock/).length > 0; m.say('lark_receiver_hit', { priority: 'urgent', once: true, delay: 0.2 }); }, 'first cock'); if (had < 2) m.go(function* () { yield () => gone(sig, /cock/).length >= 2; yield m.say('receiver_p1', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'second cock');
      // The plate while the basin is full, unless the player floats in the way of it; whatever hangs in the open air while it is not.
      const text = 'Let the basin out', D = H(m).def.gates.find((g) => g.id === 'h_sea'), what = () => (open(m, sig, /cock/) ? `open ${open(m, sig, /cock/).name}` : basinIs(m) !== 'high' ? 'wait' : ripe(m, 'harbour', 'h_sea') ? 'plate' : inLane(D, m.local('harbour'), 0.4) ? 'lane' : 'shut');
      m.go(function* () { for (;;) { const w = what(), o = open(m, sig, /cock/); if (o) { m.hints.drop('paddle'); m.aim('Shoot the sea-cocks', o.pos ? here8(m, o.pos) : null, { kind: 'mark', label: 'Sea-cock' }); } else if (w === 'plate') aimPlate(m, 'harbour', 'h_sea', text); else if (w === 'lane') { const l = m.local('harbour'); m.aim('Get out of the middle', ['harbour', [l.x < 0 ? -24.4 : 24.4, Q, Math.max(-24, Math.min(24, l.z))]]); } else m.aim(text); const end = m.now + 2.5; yield () => what() !== w || m.now > end; yield 0.1; } }, 'cock guide');
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

/** Onto the deck: over the bed or through the water to the barge, and up on her. goal.ride tells the test bots about it. */
const BOARD = { barge: 'barge_8', on: [13.4, Q, 6.5], off: 'stage' };
const boarding = (m, w) => {
  const low = basinIs(m) === 'low' || basinIs(m) === 'falling', y = low ? B + 1.2 : Q; if (w === 'barge') { if (low) m.aim('Wait for the water', ['harbour', [13.4, y, 6.5]], { ride: BOARD }); else m.aim('Step up onto the stage', ['harbour', 'stage'], { ride: BOARD }); } else m.aim('Get on the barge at its side', ['harbour', [13.4, y, 6.5]], { ride: BOARD }); m.hints.offer('barge', { seconds: 12 });
};
export const receiver2 = {
  id: 'receiver_2', chapter: 34, name: 'Realisation', biome: 'harbour', weapons: GUNS,
  setup(m) { inFight(m, 'receiver_2', 'cp_receiver_2', 90); },
  *play(m, how) {
    const sig = signals(2);
    yield* listen(m, sig, function* () {
      m.shaft(SHAFT.receiver_2, 20); m.music('receiver_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } opens(m, 'receiver_boss_2'); m.say('lark_receiver_2', { delay: 0.6, wait: 30, once: how.respawn }); sig.parts.push(...broken(m, /pump/)); const had = gone(sig, /pump/).length;
      m.go(function* () { yield () => where(m) === 'deck' || where(m) === 'barge'; yield 1.2; m.say('lark_receiver_pumps', { once: true, wait: 30 }); }, 'engines'); if (had < 2) m.go(function* () { yield () => gone(sig, /pump/).length >= 2; yield m.say('receiver_p2', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'half of it');
      // To the barge first. On the deck the marker sits on the engine whose lid is up, or on the nearest that is left.
      const left = () => { const l = m.local('harbour').clone(); return [1, 2, 3].map((i) => `pump_${i}`).filter((n) => !gone(sig, /pump/).includes(n)).map((n) => H(m).marker(n)).sort((a, b) => a.pos.distanceTo(l) - b.pos.distanceTo(l))[0]; };
      const what = () => { const w = where(m); return w === 'lost' ? w : w !== 'deck' ? `${w} ${basinIs(m)}` : open(m, sig, /pump/) ? `open ${open(m, sig, /pump/).name}` : 'deck'; };
      m.go(function* () { for (;;) { const w = what(), k = where(m), o = open(m, sig, /pump/); if (k === 'deck') { m.hints.drop('barge'); if (o) m.aim('Shoot the open engine', o.pos ? here8(m, o.pos) : null, { kind: 'mark', label: 'Engine' }); else { const n = left(); m.aim('Wait for a lid to lift', n ? ['harbour', n.pos.toArray()] : null, { kind: 'mark', label: 'Engine' }); } } else if (k !== 'lost') boarding(m, k); yield () => what() !== w; yield 0.1; } }, 'engine guide');
      yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const receiver3 = {
  id: 'receiver_3', chapter: 34, name: 'Winding up', biome: 'harbour', weapons: GUNS,
  setup(m) { inFight(m, 'receiver_3', 'cp_receiver_3'); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      m.shaft(SHAFT.receiver_3, 20); m.music('receiver_3', 1.5); if (how.fresh) { begin(m, 3); bar(m); } opens(m, 'receiver_boss_3'); m.say('lark_receiver_3', { delay: 0.6, wait: 30, once: how.respawn }); m.go(function* () { yield 16; m.say('office_receiver_3', { once: true, wait: 30 }); }, 'the reserve');
      // The line on the screen follows what it is doing: paying out with the drum bare, or everything at once. In between the marker sits on the plate of the tank, which ends that.
      const R = m.ctx.receiver, bare = () => !!open(m, sig, /drum/) || sig.staggered || (R?.active && !!R.staggered), what = () => { const w = where(m); return w === 'lost' ? w : w !== 'deck' ? `${w} ${basinIs(m)}` : bare() ? 'drum' : 'tank'; };
      m.go(function* () { for (;;) { const w = what(), k = where(m); if (w === 'drum') m.aim('Fire into the drum', ['harbour', 'drum'], { kind: 'mark', label: 'Winding drum' }); else if (w === 'tank') m.aim('Find the plate of the tank', ['harbour', 'tank'], { kind: 'mark', label: 'Ballast tank' }); else if (k !== 'lost') boarding(m, k); yield () => what() !== w; yield 0.1; } }, 'drum guide');
      yield () => sig.dying;
    });
  },
};

export const ebb = {
  id: 'ebb', chapter: 34, name: 'The capstan', biome: 'harbour', weapons: GUNS,
  setup(m) { onCut(m, 'receiver_3', { weather: 'smallhours' }); m._try(() => m.ctx.receiver?.wreck?.(), 'wreck'); m.put('harbour', [20.4, Q, -28.6], 60); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.()); yield () => !lost(m); m.backPumps(false);
    if (!how.fresh) { m.dialogue.clear(); opens(m, 'receiver_die'); m.music('none', 3); yield* m.cine.receiverFalls(); yield* m.until(() => !ctx.receiver?.dying, 14); /* after a skip the jib is still on its way down */ }
    // The water is flat, and there is a great deal of it up there.
    m.music('ebb', 5); const word = m.say('lark_win8_1', { delay: 0.6 }), turn = m.offer({ platform: 'harbour', at: 'sea_gate', label: 'Turn the capstan', hold: 1.2, radius: 2.8, enabled: () => here(m, 'harbour') }); m.aim('Open the sea gate', ['harbour', 'sea_gate'], { kind: 'use', label: 'Capstan', use: () => turn.use() }); yield turn;
    m.aim('', null); m.tide(0, 0); /* the sea has to stand lower than the basin before anything opens towards it */ const s = m._try(() => ctx.convoyArt.capstan?.pull?.(), 'capstan') ?? 0; m.shaft(0, 26); yield Math.min(2.4, Math.max(1.4, s)); yield* m.until(() => word.done, 6); yield () => !lost(m); yield* m.cine.ebb();
  },
};
