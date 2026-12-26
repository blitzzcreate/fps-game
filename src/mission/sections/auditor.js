// The Vesper, third car and engine: the Auditor, the brake, the end. The auditor module runs its own phases and announces them; this script
// answers with the entrance, dialogue, music and checkpoints. Its events are latched in `sig`, so nothing is missed if two arrive in one tick.
import { D, GUNS, onVesper } from './common.js'; import { standInAuditor } from '../standin.js';

const base = (m) => { onVesper(m); m.weather('ashfall', 0); };
const signals = (phase = 0) => ({ phase, parts: new Set(), dying: false });
/** Listen to the Auditor for as long as the calling script runs. */
function* listen(m, sig, body) { const e = m.ctx.events, off = [e.on('auditor:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('auditor:part', (p) => sig.parts.add(p.name)), e.on('auditor:dying', () => (sig.dying = true)), e.on('auditor:dead', () => (sig.dying = true))]; try { return yield* body(); } finally { for (const f of off) f(); } }
function begin(m, phase) { const A = m.ctx.auditor; if (A?.active && A.phase === phase) return; m._try(() => A?.start?.(phase), 'auditor start'); if (!A?.active) m.detach(standInAuditor(m, phase), 'auditor stand-in'); }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'THE AUDITOR', show: true, boss: 'auditor' });
/**
 * The objective during the fight. Returns aim(text), and keeps the line right when the player leaves the car: the neighbours can be reached with
 * one jump, she can not follow there, and nothing would happen any more.
 */
function objective(m) {
  let text = ''; const here = m.on('casthouse'), away = () => m.ctx.player.body.grounded && !here() && !!m.ctx.player.body.platform; m.go(function* () { for (;;) { yield away; const front = m.on('vesper')(); m.aim('Get back to the cast house', ['casthouse', [0, D, front ? -29.6 : 29.6]], { kind: 'leap' }); yield here; m.aim(text); } }, 'way back');
  return (t) => { text = t; if (!away()) m.aim(t); };
}
/** Say something the first time the Auditor does something. */
function onAttack(m, test, fn, times = 1) { let n = 0; const off = m.ctx.events.on('auditor:attack', (p) => { if (n < times && test(p)) { n++; fn(p); } }); return function* () { try { yield () => false; } finally { off(); } }; }

export const casthouse = {
  id: 'casthouse', chapter: 10, name: 'The Auditor', line: 'Vesper, car 3', biome: 'char', weapons: GUNS,
  setup(m) { onVesper(m); m.put('casthouse', 'cp_casthouse'); },
  *play(m) {
    m.music('interlude', 3); const line = m.say('lark_casthouse', { delay: 0.8 }); m.aim('Walk out onto the cast house', ['casthouse', 'cp_auditor']); yield m.past('casthouse', 18.5); yield* m.until(() => line.done, 12); /* she has to be wrong about the crane before it comes */ yield 0.5;
    m.aim('', null); yield* m.cine.auditorReveal();
  },
};

export const auditor = {
  id: 'auditor', chapter: 10, name: 'Inventory', biome: 'char', weapons: GUNS,
  setup(m) { base(m); m.put('casthouse', 'cp_auditor'); },
  *play(m, how) {
    const sig = signals(); m.weather('ashfall', how.fresh ? 0 : 5);
    yield* listen(m, sig, function* () {
      m.music('auditor_1', 1); const aim = objective(m); begin(m, 1); bar(m); m.say('lark_auditor', { delay: 0.6 }); aim('Break two of her drive trucks'); if (!how.respawn) m.say('auditor_p1', { priority: 'banter', delay: 22, wait: 30 });
      m.go(onAttack(m, (p) => /hook/.test(p.name) && p.stage === 'telegraph', (p) => m.hints.offer('under', { seconds: (p.time ?? 1) + 0.6 }), 2));
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const auditor2 = {
  id: 'auditor_2', chapter: 10, name: 'Write-off', biome: 'char', weapons: GUNS,
  setup(m) { base(m); m.put('casthouse', 'cp_auditor'); },
  *play(m, how) {
    const sig = signals(2), { ctx } = m;
    yield* listen(m, sig, function* () {
      const aim = objective(m); m.music('auditor_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } else m.say('auditor_p2', { priority: 'urgent' }); m.say('lark_auditor_2', { delay: 0.8 }); aim('Shoot the rams on the crucible');
      m.go(onAttack(m, (p) => p.name === 'curtain' && p.stage === 'telegraph', (p) => m.hints.offer('flames', { seconds: (p.time ?? 1.5) + 1.5 }), 2));
      // The warning belongs to the moment they arrive.
      m.go(function* () { const some = () => ctx.enemies.alive.some((e) => e.type === 'mender'); for (let first = true; ; first = false) { yield some; yield 0.4; if (first) m.say('lark_auditor_menders'); aim('Kill the menders on her trucks'); yield () => !some(); aim('Shoot the rams on the crucible'); } }, 'menders');
      yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const auditor3 = {
  id: 'auditor_3', chapter: 10, name: 'Final account', biome: 'char', weapons: GUNS,
  setup(m) { base(m); m.put('casthouse', 'cp_auditor'); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      const aim = objective(m); m.music('auditor_3', 1.5); if (how.fresh) { begin(m, 3); bar(m); } else m.say('auditor_p3', { priority: 'urgent' }); m.say('lark_auditor_3', { delay: 0.8 }); aim('Get out of the lane when she charges');
      // The line on the screen follows what she is doing: running, or stopped with the core open.
      const A = m.ctx.auditor, open = () => !!A?.staggered; m.go(function* () { for (;;) { yield open; aim('Hit the core while it is hot'); yield () => !open(); aim('Get out of the lane when she charges'); } }, 'core guide');
      m.go(onAttack(m, (p) => p.name === 'charge' && p.stage === 'telegraph', (p) => m.hints.offer('charge_lane', { seconds: (p.time ?? 1.5) + 0.5 }), 2)); yield () => sig.dying;
    });
  },
};

export const brake = {
  id: 'brake', chapter: 10, name: 'The brake', biome: 'char', weapons: GUNS,
  setup(m) { base(m); m._try(() => m.ctx.auditor?.wreck?.(-8), 'wreck'); m.put('casthouse', [0, D, -28.6]); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.());
    if (!how.fresh) { m.say('auditor_die', { priority: 'urgent' }); m.music('interlude', 4); yield* m.cine.auditorFalls(); yield* m.until(() => !ctx.auditor?.dying, 12); /* after a skip she is still coming apart, and the splash screen at the front stays shut until she is done */ } else m.music('interlude', 2);
    m.weather('night', 14); m.say('lark_win2_1', { delay: 0.4 });
    if (!m.on('vesper')()) { m.aim('Get to the brake house', ['vesper', 'cp_vesper'], { kind: 'leap', gap: ['casthouse', 'vesper'] }); yield m.on('vesper'); }
    m.say('lark_brake'); const lever = m.offer({ platform: 'vesper', at: 'brake', label: 'Pull the brake', hold: 1.1, radius: 3 }); m.aim('Pull the brake', ['vesper', 'brake'], { kind: 'use', label: 'Brake', use: () => lever.use() }); yield lever;
    m.aim('', null); m._try(() => ctx.convoyArt.brake?.pull?.(), 'brake'); m.sound('brake_lever'); ctx.cameraRig.shake(0.35); ctx.convoy.targetSpeed = 17; yield 0.7;
  },
};

export const ending = {
  id: 'ending', save: false, biome: 'char',
  *play(m) { m.aim('', null); m.music('victory', 3); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); yield* m.cine.ending(); m.progress.finish(m.stats); m.ctx.game.setState('victory'); },
};
