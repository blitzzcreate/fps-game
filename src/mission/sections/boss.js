// Foreman. The boss module runs its own phases and announces them; this script answers with the reveal, the guns, the harpoon tender,
// checkpoints and dialogue. Boss events are latched in `sig`, so nothing is missed if two arrive in one tick.
import { D, OD, rearLost } from './common.js'; import { standIn } from '../standin.js';

/** Where the harpoon tender holds station: 2.2 m of air between it and the gun deck. The boss module watches for it there. */
export const TENDER = { x: -12.8, z: -82.4 };

const base = (m) => { rearLost(m); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.door('crane', 'blast_door', true, 0); m.weather('storm', 0); };
const guns = ['kestrel', 'anvil', 'longbow'];
/** Listen to the boss for as long as the calling script runs. */
function* listen(m, sig, body) { const e = m.ctx.events; const off = [e.on('boss:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('boss:part', (p) => sig.parts.add(p.name)), e.on('boss:dying', () => (sig.dying = true)), e.on('boss:dead', () => (sig.dying = sig.dead = true))]; try { return yield* body(); } finally { for (const f of off) f(); } }
const signals = () => ({ phase: 0, parts: new Set(), dying: false, dead: false });
function begin(m, phase) { const B = m.ctx.boss; if (phase === 1) m.ctx.turrets.setActive?.('battery', true); m._try(() => B.start(phase), 'boss start'); if (!B.active) m.detach(standIn(m, phase), 'boss stand-in'); m.ctx.ui?.bossBar?.({ name: 'FOREMAN', show: true }); }
/** Remind the player about something every so often while a condition holds. */
function* chatter(m, lines, first, every) { yield first; for (const l of lines) { yield m.say(l, { priority: 'banter' }); yield every; } }

export const boss = {
  id: 'boss', chapter: 6, name: 'Foreman', line: 'Broadside', weapons: guns,
  setup(m) { base(m); m.put('gundeck', [-3.4, D, 5], 90); },
  *play(m, how) {
    const sig = signals(); if ((m.ctx.environment.storm ?? 0) < 0.6) m.weather('storm', 4); m.stage.hide('outrider_c'); m.ctx.turrets.setActive?.('battery', true);
    yield* listen(m, sig, function* () {
      if (!how.respawn) yield* m.cine.bossReveal(); m.music('boss_1', 1); begin(m, 1);
      m.say('lark_boss', { delay: 0.6 }); m.say('lark_boss_battery', { delay: 1 }); m.aimGun('Destroy both missile pods', 'battery');
      m.go(chatter(m, ['foreman_p1_a', 'foreman_p1_b'], 26, 24));
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const boss2 = {
  id: 'boss_2', chapter: 6, name: 'The Wheel', line: 'The Wheel', weapons: guns,
  setup(m) { base(m); m.put('gundeck', 'cp_boss', 60); },
  *play(m, how) {
    const sig = signals(), { stage, ctx } = m; sig.phase = 2;
    yield* listen(m, sig, function* () {
      if (how.fresh) begin(m, 2); m.music('boss_2', 1.5); m.say('lark_phase2', { delay: 0.6 }); m.aim('Stay away from the wheel'); if (!how.fresh) yield* m.cine.wheel();
      // Long enough to learn the sweeps, then help arrives.
      yield* m.until(() => sig.phase >= 3 || sig.dying, how.respawn ? 16 : 30); if (sig.phase >= 3 || sig.dying) return;
      // The tender slides in between the machine and the train, and holds station until the arm is off, however long that takes.
      stage.place('outrider_c', -20, 10); stage.drive('outrider_c', TENDER.x, TENDER.z, { maxSpeed: 14, smooth: 2.2, weave: 0.4 }); m._try(() => ctx.turrets.setActive?.('harpoon', true)); m.say('lark_harpoon'); yield* m.until(stage.settled('outrider_c', 1.6), 16);
      m.go(function* () { for (;;) { m.aim('Leap to the harpoon tender', ['outrider_c', [0.7, OD, 0.8]], { kind: 'leap', gap: ['gundeck', 'outrider_c'] }); yield m.on('outrider_c'); m.aimGun('Harpoon the arm joint', 'harpoon'); yield () => !m.on('outrider_c')() && ctx.player.body.grounded && !ctx.player.mounted; } });
      yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const boss3 = {
  id: 'boss_3', chapter: 6, name: 'Furnace', line: 'Furnace', weapons: guns,
  setup(m) { base(m); m.put('gundeck', [1, D, 4], 60); },
  *play(m, how) {
    const sig = signals(), { stage, ctx } = m; sig.phase = 3;
    // The storm tears open while the furnace burns: the last fight is under a red sky, not in the dust.
    m.weather('sunset', how.fresh ? 9 : 26);
    yield* listen(m, sig, function* () {
      if (how.fresh) begin(m, 3); else {
        // The torn-off arm is about to come down on the tender. The boss module drops it; whoever is still aboard dies there.
        const away = () => !m.on('outrider_c')() && !ctx.player.mounted && ctx.player.body.platform?.id === 'gundeck';
        if (!away()) { m.say('lark_tender_go', { priority: 'urgent' }); m.aim('Get back on the train', ['gundeck', 'leap_c'], { kind: 'leap', gap: ['outrider_c', 'gundeck'] }); yield away; } m.say('foreman_arm', { delay: 0.3 }); if (ctx.game.using?.boss !== 'real') m.detach(stage.wreck('outrider_c'), 'tender dies');
      }
      /* the boss lights the lance whenever its doors open */ if (ctx.game.using?.boss !== 'real') m._try(() => ctx.turrets.setActive?.('lance', true)); m.music('boss_3', 1.5); m.say('lark_phase3', { delay: 0.6 }); const L = () => ctx.turrets.get?.('lance');
      // The furnace opens for a while, then it rages with the doors shut. The objective says which it is.
      const open = { on: ctx.game.using?.boss !== 'real', since: 0 }, off = ctx.events.on('boss:attack', ({ name, stage }) => { if (name === 'doors') open.on = stage === 'start'; });
      try {
        m.go(function* () { m.aimGun('Get to the rail lance', 'lance'); yield () => open.on; for (;;) { m.aimGun('Fire the rail lance into the furnace', 'lance'); yield () => !open.on; m.aim('Stay alive until the furnace opens'); yield () => open.on; } }, 'furnace guide');
        m.go(function* () { yield () => L()?.mounted; m.hints.offer('lance', { seconds: 8 }); yield () => (L().charge ?? 0) >= 1; m.say('lark_lance'); }); m.go(chatter(m, ['foreman_p3'], 14, 20)); yield () => sig.dying;
      } finally { off(); }
    });
  },
};

export const ending = {
  id: 'ending', save: false,
  *play(m) { m.aim('', null); m.say('foreman_die', { priority: 'urgent' }); m.music('victory', 3); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); yield* m.cine.ending(); m.progress.finish(m.stats); m.ctx.game.setState('victory'); },
};
