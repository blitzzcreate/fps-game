// The working face, Number One, one bell. The numberone module runs its own phases and announces them; this script answers with the entrance, the signals, dialogue, music and checkpoints, as with the Chairman.
// Local z runs from 38 (door, on the left at x -14) to -38. Pumps under the bays p1, p2 (z -4) and p3 (z 10), the drum and the king prop (bay `k`) at z -29, the bell wire (`signal`) beside it.
import { GUNS } from './common.js'; import { aside, handOf } from './chairman.js'; import { standInNumberOne } from '../standin.js';
import { aimPlate, inPit, onCage, plateOf, rideCage, ripe, runBelts, shutUp } from './pit.js';

const signals = (phase = 0) => ({ phase, parts: [], open: false, opened: 0, king: 0, over: null, dying: false });
/** Listen to Number One for as long as the calling script runs. */
function* listen(m, sig, body) {
  const e = m.ctx.events, off = [e.on('numberone:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('numberone:part', (p) => sig.parts.push(p.name)), e.on('numberone:stagger', (p) => { sig.open = p.on !== false; if (sig.open) sig.opened++; }), e.on('numberone:dying', () => (sig.dying = true)), e.on('numberone:dead', () => (sig.dying = true)), e.on('numberone:attack', (p) => { if (p.name === 'rob' && p.stage !== 'telegraph') sig.over = p.stage === 'start' ? p.over ?? null : null; }), e.on('roof:fall', (p) => { if (p.bay === 'k') sig.king = 1; }), e.on('roof:set', (p) => { if (p.bay === 'k' && sig.king) sig.king = 2; })]; try { return yield* body(); } finally { for (const f of off) f(); }
}
function begin(m, phase) { const B = m.ctx.numberone; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'numberone start'); if (!B?.active) m.detach(standInNumberOne(m, phase), 'numberone stand-in'); }
/** A signal it has to give. It rings by itself, and index.js says the line then; this is for the case that it does not. */
const rings = (m, id, seconds = 2.5) => m.go(function* () { yield seconds; m.say(id, { priority: 'key', beat: null, once: true }); }, id);
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'NUMBER ONE', show: true, boss: 'numberone' });
/** Fresh start in the middle of the fight. The machine works the main itself once it is up (it puts it out, and makes it flicker); this is how it finds it. */
const inFight = (m, main) => { inPit(m, 'face', { main }); m.put('face', 'cp_numberone', -12); };
/** What was broken before a death stays broken, and nobody mentions it again: names of the parts of a kind ('pumps', 'housings') that are gone already. */
const broken = (m, kind) => Object.entries(m.ctx.numberone?.active ? m.ctx.numberone[kind] ?? {} : {}).filter(([, q]) => q?.alive === false).map(([n, q]) => (kind === 'pumps' ? `pump_${/\d/.exec(q.name ?? '')?.[0] ?? (Array.isArray(m.ctx.numberone.pumps) ? +n + 1 : /\d/.exec(n)?.[0])}` : q.name ?? n));
const pumpOf = (name) => +(/pump\D*(\d)/.exec(name)?.[1] ?? 0);
/** One boom has lost both of its housings. Of four, three are always enough. */
export const boomOut = (parts) => { const h = parts.filter((n) => /slew|knuckle|hous/.test(n)), n = {}; for (const p of h) { const k = handOf(p); if (k) n[k] = (n[k] ?? 0) + 1; } return h.length >= 3 || n.l >= 2 || n.r >= 2; };

export const face = {
  id: 'face', chapter: 26, name: 'Number One', line: 'Try the wall. All of the wall', biome: 'pit', weapons: GUNS,
  setup(m) { inPit(m, 'face'); m.put('face', 'cp_face'); },
  *play(m) {
    shutUp(m, 'rooms', 'face'); m.music('pit_explore', 3); const line = m.say('lark_pit_face', { delay: 0.8 }); m.aim('Go out onto the face', ['face', 'cp_numberone']); yield m.past('face', 29.4); yield* m.until(() => line.done, 9); yield 0.3;
    m.aim('', null); yield* m.cine.numberoneArrives();
  },
};

export const numberone = {
  id: 'numberone', chapter: 26, name: 'Standing order', biome: 'pit', weapons: GUNS,
  setup(m) { inFight(m, true); },
  *play(m, how) {
    const sig = signals();
    yield* listen(m, sig, function* () {
      m.music('numberone_1', 1); begin(m, 1); bar(m); rings(m, 'pit_boss_1'); m.say('lark_numberone', { delay: 0.6, wait: 30 }); sig.parts.push(...broken(m, 'pumps')); const gone = () => new Set(sig.parts.map(pumpOf).filter(Boolean)), had = gone().size;
      m.go(function* () { if (had > 0) return; yield () => gone().size > 0; rings(m, 'pit_p1', 0.2); yield m.say('lark_numberone_hit', { priority: 'urgent', delay: 0.4 }); }, 'pumps');
      // The marker sits on the nearest plate that lets a roof down on a pump, unless one stands under that roof oneself.
      const text = 'Drop the roof on the pumps', pick = () => { const l = m.local('face').clone(); return [1, 2, 3].filter((i) => !gone().has(i) && ripe(m, 'face', `p${i}`)).map((i) => ({ i, d: plateOf(m, 'face', `p${i}`).distanceTo(l) })).sort((a, b) => a.d - b.d)[0]?.i ?? 0; };
      m.go(function* () { m.aim(text); for (;;) { const i = pick(); if (i) { aimPlate(m, 'face', `p${i}`, text); m.hints.offer('roof', { seconds: 4 }); yield 1; yield () => pick() !== i; m.aim(text); } yield 0.2; } }, 'pump guide');
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const numberone2 = {
  id: 'numberone_2', chapter: 26, name: 'Robbing', biome: 'pit', weapons: GUNS,
  setup(m) { inFight(m, false); },
  *play(m, how) {
    const sig = signals(2);
    yield* listen(m, sig, function* () {
      m.music('numberone_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } rings(m, 'pit_boss_2'); m.say('lark_numberone_2', { delay: 0.8, wait: 30 }); if (!how.respawn) aside(m, 'lark_numberone_lamp', 12);
      // While a head is stuck in a pillar the marker sits on the prop that would bring the roof down on that boom.
      const text = 'Shoot a boom that sticks'; m.aim(text); m.go(function* () { for (;;) { yield () => sig.over && ripe(m, 'face', sig.over); const id = sig.over; aimPlate(m, 'face', id, 'Drop the roof on the boom'); yield () => sig.over !== id || !ripe(m, 'face', id); m.aim(text); } }, 'boom guide');
      sig.parts.push(...broken(m, 'housings')); const out = boomOut(sig.parts); m.go(function* () { if (out) return; yield () => boomOut(sig.parts); rings(m, 'pit_p2', 0.2); yield 1; }, 'booms');
      yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const numberone3 = {
  id: 'numberone_3', chapter: 26, name: 'Last shift', biome: 'pit', weapons: GUNS,
  setup(m) { inFight(m, true); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      m.music('numberone_3', 1.5); if (how.fresh) { begin(m, 3); bar(m); } rings(m, 'pit_boss_3'); m.say('lark_numberone_3', { delay: 0.8, wait: 30 }); if (!how.respawn || !m.dialogue.heard.has('pit_p3')) aside(m, 'pit_p3', 16); /* the machine does not ring this one by itself */
      m.go(function* () { yield () => sig.king === 2; m.say('lark_numberone_king', { priority: 'urgent', delay: 0.6, once: true }); }, 'king prop');
      // The line on the screen follows what it is doing: everything at once, or choked with the drum open. In between the marker sits on the one prop it is proud of.
      const B = m.ctx.numberone, open = () => (B?.active ? !!(B.open || B.staggered) : sig.open), busy = 'Find the roof that holds';
      m.go(function* () { for (;;) { while (!open()) { if (ripe(m, 'face', 'k')) { aimPlate(m, 'face', 'k', busy); m.goal.label = 'King prop'; yield () => open() || !ripe(m, 'face', 'k'); } else { m.aim(busy); yield 0.2; } } m.aim('Fire into the drum'); yield () => !open(); } }, 'drum guide');
      yield () => sig.dying;
    });
  },
};

export const bell = {
  id: 'bell', chapter: 26, name: 'One bell', biome: 'pit', weapons: GUNS,
  setup(m) { inPit(m, 'face', { main: true }); runBelts(m); m._try(() => m.ctx.numberone?.wreck?.(), 'wreck'); m.put('face', 'cp_numberone', -12); },
  *play(m, how) {
    const { ctx } = m; m.cine.wantFar(); /* seen from the street in a few minutes */ m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.());
    if (!how.fresh) { m.dialogue.clear(); m.music('none', 3); rings(m, 'pit_die', 10); yield* m.cine.numberoneFalls(); yield* m.until(() => !ctx.numberone?.dying, 14); /* after a skip it is still running down */ }
    // Quiet enough to hear the salt. Somebody upstairs has found the switch.
    runBelts(m); m.main('face', true, 3); m.music('pit_explore', 5); m.say('lark_win6_1', { delay: 0.6 }); const wire = m.offer({ platform: 'face', at: 'signal', label: 'Pull the wire', hold: 0.5, radius: 2.8 }); m.aim('Ring one bell', ['face', 'signal'], { kind: 'use', label: 'Bell wire', use: () => wire.use() });
    m.go(function* () { yield m.near('face', 'signal', 8); m.say('lark_bell', { wait: 30 }); }, 'near the wire'); yield wire;
    // One stroke. After that nobody says anything until it has died away.
    m.aim('', null); m.dialogue.clear(); const s = m._try(() => ctx.convoyArt.bell?.pull?.(), 'bell') ?? 0; m.music('one_bell', 1.5); yield Math.min(4, Math.max(1.5, s)); const done = m.say('office_pit_stop', { priority: 'key' }); yield* m.until(() => done.done, 16); yield 0.6;
    // The walk back is behind a cut. Then the cage, up the whole of the shaft.
    ctx.ui?.fade?.(1, 0.9); yield 1; m.main('landing', true, 0); onCage(m, 'bottom'); yield 0.1; ctx.ui?.fade?.(0, 1.1); m.aim('Ride the cage up'); const last = m.say('office_pit_last', { delay: 1.6, priority: 'key' }); yield* rideCage(m, 1, 17); yield* m.until(() => last.done, 8);
    m.aim('', null); m.lamp(false); yield* m.cine.oneBell();
  },
};
