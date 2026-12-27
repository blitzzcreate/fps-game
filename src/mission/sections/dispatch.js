// Dispatch, the master points, the end. The dispatch module runs its own phases and announces them; this script answers with the entrance,
// dialogue, music, objectives and checkpoints. Its events are latched in `sig`, so nothing is missed if two arrive in one tick.
// Local z runs from 38 (rear) to -38 (front wall). Roads cross at z = 22, 2 and -14; the tower stands at z = -30 with the master console at its foot.
import { aimPoints, GUNS, lies, onYard, shutBehind, YD } from './common.js'; import { standInDispatch } from '../standin.js';

const base = (m) => { onYard(m); m.weather('smoke', 0); };
const signals = (phase = 0) => ({ phase, parts: new Set(), dying: false });
/** Listen to Dispatch for as long as the calling script runs. */
function* listen(m, sig, body) { const e = m.ctx.events, off = [e.on('dispatch:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('dispatch:part', (p) => sig.parts.add(p.name)), e.on('dispatch:dying', () => (sig.dying = true)), e.on('dispatch:dead', () => (sig.dying = true))]; try { return yield* body(); } finally { for (const f of off) f(); } }
function begin(m, phase) { const D = m.ctx.dispatch; if (D?.active && D.phase === phase) return; m._try(() => D?.start?.(phase), 'dispatch start'); if (!D?.active) m.detach(standInDispatch(m, phase), 'dispatch stand-in'); }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'DISPATCH', show: true, boss: 'dispatch' });
/** Do something the first few times Dispatch does something. */
function onAttack(m, test, fn, times = 1) { let n = 0; const off = m.ctx.events.on('dispatch:attack', (p) => { if (n < times && test(p)) { n++; fn(p); } }); return function* () { try { yield () => false; } finally { off(); } }; }

export const tower = {
  id: 'tower', chapter: 14, name: 'Dispatch', line: 'The signal tower', biome: 'yard', weapons: GUNS,
  setup(m) { onYard(m); m.put('tower', 'cp_tower'); },
  *play(m) {
    shutBehind(m, 'depot', 'shed_door', 'tower', 34.4); m.music('yard_explore', 3); const line = m.say('lark_tower', { delay: 0.8 }); m.aim('Walk out to the tower', ['tower', 'cp_dispatch']); yield m.past('tower', 28.4); yield* m.until(() => line.done, 12); yield 0.4;
    m.aim('', null); yield* m.cine.dispatchReveal();
  },
};

/** The next road to use against the cabinets: one whose relay still stands, the nearest first. */
function nextRoad(m, sig) {
  const { tracks, points } = m.ctx.convoy.get('tower').def, z = m.local('tower').z; let best = null, bd = 1e9;
  for (const p of points) { const relay = tracks.find((t) => t.id === p.routes[1])?.relay; if (sig.parts.has(relay) || m.ctx.dispatch?.targets?.[relay]?.alive === false) continue; const d = Math.abs(p.at[1] - z); if (d < bd) { bd = d; best = { p, relay }; } } return best;
}
export const dispatch = {
  id: 'dispatch', chapter: 14, name: 'All roads', biome: 'yard', weapons: GUNS,
  setup(m) { base(m); m.put('tower', 'cp_dispatch'); },
  *play(m, how) {
    const sig = signals(); m.weather('smoke', how.fresh ? 0 : 20);
    yield* listen(m, sig, function* () {
      m.music('dispatch_1', 1); begin(m, 1); bar(m); m.say('lark_dispatch', { delay: 0.6 }); if (!how.respawn) m.say('dispatch_p1', { priority: 'banter', delay: 24, wait: 30 }); m.hints.offer('points', { seconds: 10 });
      // The marker goes from lever to cabinet and on to the next road, because Dispatch keeps putting the points back.
      m.go(function* () {
        for (;;) {
          const r = nextRoad(m, sig); if (!r) { m.aim('Break the relay cabinets'); yield 1; continue; } const down = () => sig.parts.has(r.relay), set = lies(m, 'tower', r.p.id);
          if (set()) { const c = m.ctx.convoy.get('tower').collider(r.relay).center; m.aim('Send a wagon into the relay cabinet', ['tower', [c.x, YD, c.z]], { kind: 'mark', label: 'Relay' }); yield () => down() || !set(); } else { aimPoints(m, 'Throw the points', 'tower', r.p.id); const end = m.now + 6; /* then look again which one is nearest */ yield () => down() || set() || m.now > end; }
        }
      }, 'road guide');
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const dispatch2 = {
  id: 'dispatch_2', chapter: 14, name: 'Overhead line', biome: 'yard', weapons: GUNS,
  setup(m) { base(m); m.put('tower', 'cp_dispatch'); },
  *play(m, how) {
    const sig = signals(2);
    yield* listen(m, sig, function* () {
      m.music('dispatch_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } else m.say('dispatch_p2', { priority: 'urgent' }); m.say('lark_dispatch_2', { delay: 0.8 }); m.aim('Shoot the feeders while they arc');
      m.go(onAttack(m, (p) => p.name === 'wire' && p.stage === 'telegraph', (p) => m.hints.offer(p.low ? 'over' : 'under', { seconds: (p.time ?? 1.2) + 1.6 }), 4)); yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const dispatch3 = {
  id: 'dispatch_3', chapter: 14, name: 'Last departure', biome: 'yard', weapons: GUNS,
  setup(m) { base(m); m.put('tower', 'cp_dispatch'); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      m.music('dispatch_3', 1.5); m.matins('show', true); m.matins('depart', 240); if (how.fresh) { begin(m, 3); bar(m); } else m.say('dispatch_p3', { priority: 'urgent' }); m.say('lark_dispatch_3', { delay: 0.8 }); if (!how.respawn) m.say('lark_matins_go', { delay: 14, wait: 30 });
      // The line on the screen follows what it is doing: a pattern on all three roads, or the arms up and the core open.
      const D = m.ctx.dispatch, open = () => !!D?.staggered; m.aim('Find the gap between the roads'); m.go(function* () { for (;;) { yield open; m.aim('Hit the core while the arms are up'); yield () => !open(); m.aim('Find the gap between the roads'); } }, 'core guide');
      yield () => sig.dying;
    });
  },
};

/** In front of the console and clear of the third road's spur, where a wreck may be standing. */
export const AT_CONSOLE = [0, YD, -21.2];
export const master = {
  id: 'master', chapter: 14, name: 'Master points', biome: 'yard', weapons: GUNS,
  setup(m) { base(m); m._try(() => m.ctx.dispatch?.wreck?.(), 'wreck'); m.matins('depart', 240); m.put('tower', AT_CONSOLE); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.()); quiet(m);
    if (!how.fresh) { m.dialogue.clear(); m.say('dispatch_die', { priority: 'urgent' }); m.music('yard_explore', 4); yield* m.cine.dispatchFalls(); yield* m.until(() => !ctx.dispatch?.dying, 12); /* after a skip it is still coming down */ quiet(m); } else m.music('yard_explore', 2);
    m.weather('morning', 16); m.say('lark_win3_1', { delay: 0.4 }); const lever = m.offer({ platform: 'tower', at: 'master', label: 'Throw the master points', hold: 1.1, radius: 3 }); m.aim('Throw the master points', ['tower', 'master'], { kind: 'use', label: 'Master points', use: () => lever.use() });
    m.go(function* () { yield m.near('tower', 'master', 6); m.say('lark_master'); }, 'near the lever'); yield lever;
    m.aim('', null); m._try(() => ctx.convoyArt.master?.pull?.(), 'master lever'); ctx.cameraRig.shake(0.35); yield 0.5; yield* m.cine.matinsDerails();
  },
};
/** The yard has nobody left to run it. */
const quiet = (m) => { m.wagons('tower', false); m._try(() => m.ctx.convoyArt.wagons?.clear?.(), 'wagons'); };

export const ending = {
  id: 'ending', save: false, biome: 'yard',
  *play(m) { m.aim('', null); m.music('victory', 3); m.ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => m.ctx.enemies.clear?.()); m.ctx.player.dismount?.(); yield* m.cine.ending(); m.progress.finish(m.stats); m.ctx.game.setState('victory'); },
};
