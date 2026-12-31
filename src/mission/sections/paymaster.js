// The company square, the Paymaster, the cord of the works whistle. The paymaster module runs its own phases and announces them; this script answers with the
// entrance, dialogue, music, weather, pressure and checkpoints. Its events are latched in `sig`, so nothing is missed if two arrive in one tick.
// Local z runs from 38 (door of the works) to -38 (pay hall). Lines e and f cross at z 8.5 to 19 and -8.5 to -19, 7.8 m up.
import { atSteps, dropGuide, GUNS, onTown, shutBehind, TD } from './common.js'; import { standInPaymaster } from '../standin.js';

const signals = (phase = 0) => ({ phase, parts: new Set(), dying: false });
/** Listen to the Paymaster for as long as the calling script runs. */
function* listen(m, sig, body) { const e = m.ctx.events, off = [e.on('paymaster:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('paymaster:part', (p) => sig.parts.add(p.name)), e.on('paymaster:dying', () => (sig.dying = true)), e.on('paymaster:dead', () => (sig.dying = true))]; try { return yield* body(); } finally { for (const f of off) f(); } }
function begin(m, phase) { const B = m.ctx.paymaster; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'paymaster start'); if (!B?.active) m.detach(standInPaymaster(m, phase), 'paymaster stand-in'); }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'THE PAYMASTER', show: true, boss: 'paymaster' });
/** Fresh start in the middle of the fight. */
const inFight = (m, pressure, weather = 'noon') => { onTown(m, 'square', { pressure, weather }); m.put('square', 'cp_paymaster'); };
/** The first time steam comes up through the square: one line, one hint. */
const grates = (m) => m.go(function* () { let up = false; const off = m.ctx.events.on('vent:burst', (p) => { if (p.stage === 'telegraph') up = true; }); try { yield () => up; m.say('lark_boilers', { priority: 'urgent' }); m.hints.offer('grates', { seconds: 6 }); yield () => false; } finally { off(); } }, 'grates');

export const square = {
  id: 'square', chapter: 18, name: 'The Paymaster', line: 'Company Square', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, 'square', { pressure: 0.72 }); m.put('square', 'cp_square'); },
  *play(m) {
    shutBehind(m, 'works', 'works_door', 'square', 34); m.pressure(0.78, 14); m.music('curfew', 3); const line = m.say('lark_square', { delay: 0.8 }); m.aim('Cross to the pay hall', ['square', [0, TD, 25]]); yield m.past('square', 28.6); yield* m.until(() => line.done, 14); yield 0.3;
    m.aim('', null); yield* m.cine.paymasterArrives();
  },
};

export const paymaster = {
  id: 'paymaster', chapter: 18, name: 'Pay day', biome: 'town', weapons: GUNS,
  setup(m) { inFight(m, 0.78); },
  *play(m, how) {
    const sig = signals();
    yield* listen(m, sig, function* () {
      m.pressure(0.84, 40); m.music('paymaster_1', 1); begin(m, 1); bar(m); m.say('lark_paymaster', { delay: 0.6 }); if (!how.respawn) m.say('office_p1', { priority: 'banter', delay: 22, wait: 30 });
      // The marker shows a plate whenever pulling it would be worth it.
      const B = m.ctx.paymaster; m.go(dropGuide(m, 'square', 'Get the Paymaster under a bucket', (o) => (B?.active && !B.staggered && B.center ? o.copy(B.center) : null), 2.8), 'drop guide'); yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const paymaster2 = {
  id: 'paymaster_2', chapter: 18, name: 'Deductions', biome: 'town', weapons: GUNS,
  setup(m) { inFight(m, 0.86); },
  *play(m, how) {
    const sig = signals(2);
    yield* listen(m, sig, function* () {
      m.pressure(0.91, 40); m.music('paymaster_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } else m.say('office_p2', { priority: 'urgent' }); m.say('lark_paymaster_2', { delay: 0.8 }); m.aim('Shoot its knees when it reaches up'); yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const paymaster3 = {
  id: 'paymaster_3', chapter: 18, name: 'Final notice', biome: 'town', weapons: GUNS,
  setup(m) { inFight(m, 0.92, 'steam'); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      m.pressure(1, 60); if (!how.fresh) m.weather('steam', 12); m.music('paymaster_3', 1.5); grates(m); if (how.fresh) { begin(m, 3); bar(m); } else m.say('office_p3', { priority: 'urgent' }); m.say('lark_paymaster_3', { delay: 0.8 });
      // The line on the screen follows what it is doing: paying out, or run dry with the drum open.
      const B = m.ctx.paymaster, open = () => !!(B?.open ?? B?.staggered); m.aim('Find the gap while it pays out'); m.go(function* () { for (;;) { yield open; m.aim('Empty everything into the drum'); yield () => !open(); m.aim('Find the gap while it pays out'); } }, 'drum guide');
      yield () => sig.dying;
    });
  },
};

/** The mouth of the whistle: the brass one on the roof of the pay hall, right of the clock (tools/blender/convoy/town.py). */ const MOUTH = [2.75, 11.45, -35.78];
/** Steam from it for as long as `works_whistle` sounds: from 0.62 s after the pull until it is let go. */
function* blow(m) { const P = m.ctx.convoy.get('square'), pos = P.toWorld(m._at(MOUTH)); yield 0.62; const fx = m._try(() => m.ctx.fx.spawn?.('whistle_steam', { pos: pos.clone(), normal: m._at([0, 1, 0]), dir: m._at([0, 1, 0]), platform: P, life: 10.2, scale: 1.5 }), 'whistle steam'); try { yield 10.2; } finally { fx?.stop?.(); } }
export const whistle = {
  id: 'whistle', chapter: 18, name: 'The cord', biome: 'town', weapons: GUNS,
  setup(m) { onTown(m, 'square', { pressure: 1, weather: 'steam' }); m._try(() => m.ctx.paymaster?.wreck?.(), 'wreck'); m.put('square', atSteps(m)); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.()); m.vents('square', false);
    if (!how.fresh) { m.dialogue.clear(); m.say('office_die', { priority: 'urgent' }); m.music('town_explore', 4); yield* m.cine.paymasterFalls(); yield* m.until(() => !ctx.paymaster?.dying, 12); /* after a skip it is still coming down */ } else m.music('town_explore', 2);
    m.say('lark_win4_1', { delay: 0.4 }); const cord = m.offer({ platform: 'square', at: 'whistle', label: 'Pull the cord', hold: 0.9, radius: 3 }); m.aim('Pull the cord of the works whistle', ['square', 'whistle'], { kind: 'use', label: 'Works whistle', use: () => cord.use() });
    m.go(function* () { yield m.near('square', 'whistle', 5); m.say('lark_whistle'); }, 'near the cord'); yield cord;
    m.aim('', null); m._try(() => ctx.convoyArt.whistle?.pull?.(), 'whistle'); m.detach(blow(m), 'whistle steam'); ctx.cameraRig.shake(0.2); m.music('whistle', 1.2); yield 0.4; yield* m.cine.steamGoes();
  },
};
export const ending = {
  id: 'ending', save: false, /** The end of a campaign: the runner stops here, whatever follows in BEATS. */ stops: true, biome: 'town', weapons: GUNS,
  *play(m) { m.aim('', null); m.music('disclaim', 3); /* it goes on from the penny; what follows comes with the last page */ m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); yield* m.cine.ending(); m.music('victory', 3); m.progress.finish(m.stats); m.ctx.game.setState('victory'); },
};
