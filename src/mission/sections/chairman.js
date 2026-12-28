// The boardroom, the Chairman, the gavel. The chairman module runs its own phases and announces them; this script answers with the entrance, dialogue, music, light and checkpoints.
// Its events are latched in `sig`, so nothing is missed if two arrive in one tick. Local z runs from 38 (board_door) to -38; the table z 20.6 to -17, the Chair on its dais at z -33. Hoists g (left), h (right), j (before the dais).
import { brakeOf, GUNS, inOffice, onLift, poised, shutIn } from './common.js'; import { standInChairman } from '../standin.js';

const signals = (phase = 0) => ({ phase, parts: [], open: false, dying: false });
/** Listen to the Chairman for as long as the calling script runs. */
function* listen(m, sig, body) {
  const e = m.ctx.events, off = [e.on('chairman:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('chairman:part', (p) => sig.parts.push(p.name)), e.on('chairman:stagger', (p) => (sig.open = p.on !== false)), e.on('chairman:dying', () => (sig.dying = true)), e.on('chairman:dead', () => (sig.dying = true))]; try { return yield* body(); } finally { for (const f of off) f(); }
}
function begin(m, phase) { const B = m.ctx.chairman; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'chairman start'); if (!B?.active) m.detach(standInChairman(m, phase), 'chairman stand-in'); }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'THE CHAIRMAN', show: true, boss: 'chairman' });
/** Fresh start in the middle of the fight. */
const inFight = (m) => { inOffice(m, 'boardroom', { weather: 'blackout', blinds: 1 }); m.put('boardroom', 'cp_chairman'); };
/** The line a phase opens with, and his last one. They are always said: however fast the fight goes, nothing drops them and the next phase does not take them away. */
const opens = (m, id) => m.say(id, { priority: 'key', beat: null });
/** Something he reads out in between, whenever nobody else is talking. */
export const aside = (m, id, delay) => m.go(function* () { yield delay; for (let calm = 0, i = 0; calm < 1 && i < 90; i++) { yield 0.2; calm = m.dialogue.busy ? 0 : calm + 0.2; } yield m.say(id, { priority: 'banter', wait: 20 }); }, id);
/** Which hand a housing belongs to: 'l', 'r' or null when its name does not say. */
export const handOf = (name) => /(?:^|_)(l|r)(?:eft|ight)?(?:_|$)/.exec(name)?.[1] ?? null;
/** After a death he keeps what was broken, and says nothing about it: names of the parts of a kind ('governors', 'housings') that are gone already. */
const broken = (m, kind) => Object.entries(m.ctx.chairman?.active ? m.ctx.chairman[kind] ?? {} : {}).filter(([, q]) => q?.alive === false).map(([n]) => (kind === 'governors' ? `governor_${n}` : n));
/** One hand has lost both of its housings. Of four, three are always enough. */
export const handOut = (parts) => { const h = parts.filter((n) => /wrist|elbow|hous|hand/.test(n)), n = {}; for (const p of h) { const k = handOf(p); if (k) n[k] = (n[k] ?? 0) + 1; } return h.length >= 3 || n.l >= 2 || n.r >= 2; };

export const boardroom = {
  id: 'boardroom', chapter: 22, name: 'The Chairman', line: 'Extraordinary general meeting', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'boardroom'); m.put('boardroom', 'cp_boardroom'); },
  *play(m) {
    // A breath: a long table, forty chairs' worth of carpet, and the good light.
    shutIn(m, 'counting', 'board_door', 4, 'boardroom'); m.music('meeting', 3); const line = m.say('office_hq_board', { delay: 0.8 }); m.aim('Walk up to the table', ['boardroom', 'cp_chairman']); yield m.past('boardroom', 27.4); yield* m.until(() => line.done, 14); yield 0.3;
    m.aim('', null); yield* m.cine.chairmanArrives();
  },
};

export const chairman = {
  id: 'chairman', chapter: 22, name: 'Apologies for absence', biome: 'office', weapons: GUNS,
  setup(m) { inFight(m); },
  *play(m, how) {
    const sig = signals();
    yield* listen(m, sig, function* () {
      m.music('chairman_1', 1); begin(m, 1); bar(m); m.say('lark_chairman', { delay: 0.6, wait: 30 }); if (!how.respawn) aside(m, 'office_hq_minutes_1', 13); sig.parts.push(...broken(m, 'governors'));
      const left = () => ['g', 'h', 'j'].filter((id) => !sig.parts.some((n) => new RegExp(`gov\\w*_${id}$`).test(n))), gone = () => sig.parts.filter((n) => /gov/.test(n)).length;
      // Two resignations, in his words and in hers.
      const had = gone(); m.go(function* () { if (had < 1) { yield () => gone() >= 1; m.say('chair_governor_1', { priority: 'urgent' }); yield m.say('lark_chairman_hit', { priority: 'urgent' }); } if (had > 1) return; yield () => gone() >= 2; m.say('chair_governor_2', { priority: 'urgent' }); yield m.say('lark_chairman_again', { priority: 'urgent' }); yield aside(m, 'chair_item_1', 0.4); }, 'governors');
      // The marker shows the plate of the nearest car that hangs over a governor.
      const P = m.ctx.convoy.get('boardroom'), pick = () => (onLift(m) ? null : left().map((id) => m.hoist('boardroom', id)).filter((h) => poised(h) && !h.locked).sort((a, b) => a.car.pos.distanceTo(m.ctx.player.body.pos) - b.car.pos.distanceTo(m.ctx.player.body.pos))[0] ?? null), text = 'Drop the cars on the governors';
      m.go(function* () { m.aim(text); for (;;) { const h = pick(); if (h) { m.aim(text, ['boardroom', [0, 0, 0]], { kind: 'mark', label: 'Brake plate', track: brakeOf(h.car, P) }); m.hints.offer('brake', { seconds: 4 }); yield 1; yield () => pick() !== h; m.aim(text); } yield 0.2; } }, 'governor guide');
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const chairman2 = {
  id: 'chairman_2', chapter: 22, name: 'Restructuring', biome: 'office', weapons: GUNS,
  setup(m) { inFight(m); },
  *play(m, how) {
    const sig = signals(2);
    yield* listen(m, sig, function* () {
      m.music('chairman_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } if (!how.respawn || !m.dialogue.heard.has('chair_boss_2')) opens(m, 'chair_boss_2'); m.say('lark_chairman_2', { delay: 0.8, wait: 30 }); m.aim('Shoot the joints when a hand sticks'); if (!how.respawn) aside(m, 'office_hq_minutes_2', 11); aside(m, 'chair_item_2', 23);
      sig.parts.push(...broken(m, 'housings')); const had = sig.parts.length, out = handOut(sig.parts); m.go(function* () { if (!had) { yield () => sig.parts.length >= 1; m.say('chair_housing_1', { priority: 'urgent' }); } if (out) return; yield () => handOut(sig.parts); m.say('chair_housing_2', { priority: 'urgent' }); }, 'show of hands');
      yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const chairman3 = {
  id: 'chairman_3', chapter: 22, name: 'Any other business', biome: 'office', weapons: GUNS,
  setup(m) { inFight(m); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      m.music('chairman_3', 1.5); if (how.fresh) { begin(m, 3); bar(m); } if (!how.respawn || !m.dialogue.heard.has('chair_boss_3')) opens(m, 'chair_boss_3'); const told = m.say('lark_chairman_3', { delay: 0.8, wait: 30 }); if (!how.respawn) aside(m, 'office_hq_minutes_3', 14);
      m.go(function* () { yield () => told.done && sig.open; m.say('chair_order', { priority: 'urgent' }); }, 'order'); m.hints.offer('launch', { seconds: 8 });
      // The line on the screen follows what he is doing: everything at once, or out of order with the seal open.
      const B = m.ctx.chairman, open = () => (B?.active ? !!(B.open ?? B.staggered) : sig.open), busy = 'Keep clear until he is out of order'; m.aim(busy); m.go(function* () { for (;;) { yield open; m.aim('Empty everything into the seal'); yield () => !open(); m.aim(busy); } }, 'seal guide');
      yield () => sig.dying;
    });
  },
};

export const gavel = {
  id: 'gavel', chapter: 22, name: 'The gavel', biome: 'office', weapons: GUNS,
  setup(m) { inOffice(m, 'boardroom'); m._try(() => m.ctx.chairman?.wreck?.(), 'wreck'); m.put('boardroom', 'cp_chairman'); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.());
    if (!how.fresh) { m.dialogue.clear(); opens(m, 'chair_die'); m.music('none', 3); yield* m.cine.chairmanFalls(); yield* m.until(() => !ctx.chairman?.dying, 12); /* after a skip the room is still settling */ }
    m.music('office_explore', 5); m.say('lark_win5_1', { delay: 0.6 }); const tap = m.offer({ platform: 'boardroom', at: 'gavel', label: 'Strike the gavel', hold: 0.5, radius: 2.8 }); m.aim('Close the meeting', ['boardroom', 'gavel'], { kind: 'use', label: 'Gavel', use: () => tap.use() });
    m.go(function* () { yield m.near('boardroom', 'gavel', 8); m.say('lark_gavel', { wait: 30 }); }, 'near the gavel'); yield tap;
    m.aim('', null); const s = m._try(() => ctx.convoyArt.gavel?.strike?.(), 'gavel') ?? 0; m.music('adjourned', 1.5); yield Math.min(1, Math.max(0.5, s)); yield* m.cine.adjourned();
  },
};
