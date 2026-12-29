// The spray pond, the Trustee, the stop valve. The trustee module runs its own phases, crews, walls and floes and announces them; this script answers with dialogue, music, the marker and checkpoints, as with the Receiver.
// Local z runs from 40 (door) to -40 (the engine house). The pond `p1` is 46 x 54 m with four kiosks in it at +-12,+-13.5; the conveyor crosses over z 0 with four hoppers, which in the second phase travel round it (z 1 to the right, z -1 to the left); the stages at x +-27.7 see onto its back; the stop valve is at 0,-37.
import { Vector3 } from 'three';
import { HOPPER } from '../../world/layout.js';
import { GUNS } from './common.js'; import { standInTrustee } from '../standin.js';
import { aimPlate, COLD, here, LEAD, lost, onWorks, ripe, WD } from './icework.js';

const signals = (phase = 0) => ({ phase, parts: [], /** What lies open now, by name. */ open: new Map(), staggered: false, dying: false, /** Until when to be behind something; on something else. */ snapT: -1, floeT: -1 });
/** Listen to the Trustee for as long as the calling script runs. */
function* listen(m, sig, body) {
  const e = m.ctx.events, dying = () => (sig.dying = true), off = [e.on('trustee:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('trustee:part', ({ name = '' }) => { sig.parts.push(name); sig.open.delete(name); }), e.on('trustee:stagger', (p) => (sig.staggered = p.on)), e.on('trustee:open', ({ name = '', on, pos, time = 5 }) => { if (on === false) sig.open.delete(name); else sig.open.set(name, { name, pos: pos?.clone?.() ?? null, until: m.now + (time || 5) + 1 }); }),
    e.on('trustee:snap', ({ stage, time = 1.6 }) => { sig.snapT = stage === 'warn' ? m.now + time : -1; }), e.on('trustee:floe', ({ time = 1.2 } = {}) => { sig.floeT = m.now + time + 0.8; }), e.on('trustee:dying', dying), e.on('trustee:dead', dying)]; try { return yield* body(); } finally { for (const f of off) f(); }
}
const gone = (sig, kind) => [...new Set(sig.parts.filter((n) => kind.test(n)))];
/** Where a part of it is now (world), or null. It moves. */ const whereIs = (m, name) => m._try(() => m.ctx.trustee?.rig?.at?.(name, new Vector3()), 'part of the Trustee') ?? null;
/** Everything of this kind that lies open to be shot at now, the nearest first. The module knows best; if the end of it is never announced, it runs out by itself. */
const open = (m, sig, kind) => { for (const q of m.ctx.trustee?.parts ?? []) if (q.open && q.alive && kind.test(q.name ?? '')) sig.open.set(q.name, { name: q.name, pos: whereIs(m, q.name), until: m.now + 1 }); const p = m.ctx.player.body.pos, d = (o) => (o.pos ? o.pos.distanceTo(p) : 99); return [...sig.open.values()].filter((o) => m.now < o.until && kind.test(o.name)).sort((a, b) => d(a) - d(b))[0] ?? null; };
function begin(m, phase) { const B = m.ctx.trustee; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'trustee start'); if (!B?.active) m.detach(standInTrustee(m, phase), 'trustee stand-in'); else if (B.standin) B.auto = 24; /* the grey one breaks by itself in the end, or nobody could finish without the module */ }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'THE TRUSTEE', show: true, boss: 'trustee' });
/** What it opens a phase with: nothing drops it, and after a death it is not said again. */ const opens = (m, id) => m.say(id, { priority: 'key', beat: null, once: true });
/** What was broken before a death stays broken, and nobody mentions it again. */
const broken = (m, kind) => { const B = m.ctx.trustee; if (!B?.active) return []; const list = Array.isArray(B.parts) ? B.parts : Object.entries(B.parts ?? {}).map(([name, q]) => ({ name, alive: q?.alive ?? q })); return list.filter((q) => q?.alive === false && kind.test(q.name ?? '')).map((q) => q.name); };
/** Fresh start in the middle of the fight. */ const inFight = (m, id, cp, yaw = 0, weather = 'frost') => { onWorks(m, id, { weather }); m.put('pond', cp, yaw, 4); };
const P9 = (m) => m.ctx.convoy.get('pond');
/** Objective: a part of it, wherever that goes. */ const aimPart = (m, text, name, label, at = null) => { const P = P9(m), now = whereIs(m, name) ?? at, home = P.markers.get(name)?.pos ?? new Vector3(0, WD + 2, 0); m.aim(text, ['pond', (now ? P.toLocal(now, new Vector3()) : home).toArray()], { kind: 'mark', label, track: (o) => { const w = whereIs(m, name); return w ? P.toLocal(w, o) : o; } }); };
/** Keep an objective as `what()` says. show(w): sets it. */ const guide = (m, what, show, name) => m.go(function* () { for (;;) { const w = what(); show(w); const end = m.now + 2.5; yield () => what() !== w || m.now > end; yield 0.1; } }, name);
const hoppers = (m) => P9(m).def.hoppers.map((h) => m.hopper('pond', h.id)).filter(Boolean);
/** The kiosk to be behind: the nearest that has the player's side between them and it. */
const shelter = (m) => { const P = P9(m), l = m.local('pond').clone(), c = P.toLocal((m.ctx.trustee?.center ?? P.markerWorld('trustee_home')).clone(), new Vector3()); let best = null, bd = 15; for (const [x, z] of [[-12, 13.5], [12, 13.5], [-12, -13.5], [12, -13.5]]) { const dx = x - c.x, dz = z - c.z, k = Math.hypot(dx, dz) || 1, q = [x + (dx / k) * 2.3, WD, z + (dz / k) * 2.3], d = Math.hypot(q[0] - l.x, q[2] - l.z); if (d < bd) { bd = d; best = q; } } return best; };

export const trustee = {
  id: 'trustee', chapter: 38, name: 'The Trustee', line: 'For the time being', biome: 'pond', weapons: GUNS,
  setup(m) { inFight(m, 'trustee', 'cp_trustee'); },
  *play(m) {
    const sig = signals();
    yield* listen(m, sig, function* () {
      m.chill(COLD.trustee, 20); m.compressors(true); m.music('trustee_1', 1); begin(m, 1); bar(m); opens(m, 'trustee_boss_1'); m.say('lark_trustee_1', { delay: 0.6, wait: 30 }); sig.parts.push(...broken(m, /runner/)); const had = gone(sig, /runner/).length;
      if (!had) m.go(function* () { yield () => gone(sig, /runner/).length > 0; m.say('lark_trustee_hit', { priority: 'urgent', once: true, delay: 0.2 }); }, 'first box'); if (had < 2) m.go(function* () { yield () => gone(sig, /runner/).length >= 2; yield m.say('trustee_p1', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'second box');
      // The plate of the hopper it will come under soonest; whatever box hangs open while one does.
      const B = m.ctx.trustee, near = () => { const c = P9(m).toLocal((B?.center ?? P9(m).markerWorld('trustee_home')).clone(), new Vector3()); return hoppers(m).filter((h) => ripe(m, 'pond', 'salt', h.id)).map((h) => { const t = m._try(() => B?.drive?.eta?.(h.fall[0], h.fall[1], 1.6), 'way of the Trustee') ?? 0; /* it is on its way there, and not under it already */ return { id: h.id, d: Math.hypot(h.fall[0] - c.x, h.fall[1] - c.z) + (t > 1.4 && t < 7 ? t * 2 : 40) }; }).sort((a, b) => a.d - b.d)[0]?.id ?? null; };
      let held = null; /* not from one plate to the next every moment */ const pick = () => { const n = near(); if (!held || !ripe(m, 'pond', 'salt', held.id) || m.now > held.t) held = n && { id: n, t: m.now + 4 }; return held?.id ?? null; };
      const what = () => { const o = open(m, sig, /runner/); return o ? `open ${o.name}` : `salt ${pick()}`; };
      guide(m, what, (w) => { const [k, id] = w.split(' '); if (k === 'open') { m.hints.drop('salt'); aimPart(m, 'Shoot the open axle box', id, 'Axle box', sig.open.get(id)?.pos); } else if (id !== 'null') aimPlate(m, 'pond', 'salt', id, 'Drop the salt in its way'); else m.aim('Keep out of its lane'); }, 'runner guide');
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const trustee2 = {
  id: 'trustee_2', chapter: 38, name: 'Custody', biome: 'pond', weapons: GUNS,
  setup(m) { inFight(m, 'trustee_2', 'cp_trustee_2'); },
  *play(m, how) {
    const sig = signals(2);
    yield* listen(m, sig, function* () {
      m.chill(COLD.trustee_2, 20); m.music('trustee_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } opens(m, 'trustee_boss_2'); m.say('lark_trustee_2', { delay: 0.6, wait: 30, once: how.respawn }); sig.parts.push(...broken(m, /coil/)); const had = gone(sig, /coil/).length;
      m.go(function* () { yield () => sig.snapT > m.now; m.say('lark_trustee_snap', { priority: 'urgent', once: true }); }, 'first snap'); if (had < 2) m.go(function* () { yield () => gone(sig, /coil/).length >= 2; yield m.say('trustee_p2', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'second coil');
      const left = () => [1, 2, 3].map((i) => `coil_${i}`).filter((n) => !gone(sig, /coil/).includes(n)), at = new Vector3();
      /** The hopper whose salt would come down on a coil that is left if its plate were hit in this moment or the next second. */
      const over = () => { const P = P9(m); for (const h of hoppers(m)) { if (!ripe(m, 'pond', 'salt', h.id)) continue; const dir = Math.abs(h.fall[1]) < 0.9 ? 0 : Math.sign(h.fall[1]), x = h.fall[0] + dir * HOPPER.speed * LEAD * (h.moving ? 1 : 0); for (const n of left()) { const w = whereIs(m, n); if (!w) continue; P.toLocal(w, at); const ahead = dir ? (at.x - x) * dir : Math.abs(at.x - x); if (ahead > -0.9 && ahead < (dir ? 2.4 : 0.9) && Math.abs(at.z - h.fall[1]) < 2) return h.id; } } return null; };
      const what = () => { if (sig.snapT > m.now) return 'snap'; const o = open(m, sig, /coil/); if (o) return `open ${o.name}`; const h = over(); return h ? `salt ${h}` : 'wait'; };
      guide(m, what, (w) => {
        const [k, id] = w.split(' '); if (k === 'snap') { const q = shelter(m); m.aim('Get behind something', q && ['pond', q]); m.hints.offer('snap', { seconds: 3 }); } else if (k === 'open') { m.hints.drop('salt'); aimPart(m, 'Shoot the bare coil', id, 'Coil', sig.open.get(id)?.pos); } else if (k === 'salt') aimPlate(m, 'pond', 'salt', id, 'Salt the coil');
        else { const n = left()[0]; if (n) aimPart(m, 'Wait for a hopper over it', n, 'Coil'); else m.aim('Wait for a hopper over it'); }
      }, 'coil guide');
      yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const trustee3 = {
  id: 'trustee_3', chapter: 38, name: 'Discharge', biome: 'pond', weapons: GUNS,
  setup(m) { inFight(m, 'trustee_3', 'cp_trustee_3', 60, 'seasmoke'); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      m.chill(COLD.trustee_3, 20); if (!how.fresh) m.weather('seasmoke', 14); /* the pond is open in places, and it smokes */ m.music('trustee_3', 1.5); if (how.fresh) { begin(m, 3); bar(m); } opens(m, 'trustee_boss_3'); m.say('lark_trustee_3', { delay: 0.6, wait: 30, once: how.respawn }); m.go(function* () { yield 16; m.say('office_trustee_3', { once: true, wait: 30 }); }, 'the objection');
      // The line on the screen follows what it is doing: out of breath with the drum open, or everything at once. In between the marker sits on the plate of its defrost valve, which ends that.
      const R = m.ctx.trustee, valve = () => { const p = m.ctx.player.body.pos; return ['defrost', 'defrost_2'].map((n) => ({ n, w: whereIs(m, n) })).filter((q) => q.w).sort((a, q) => a.w.distanceTo(p) - q.w.distanceTo(p))[0]?.n ?? 'defrost'; } /* one on either flank */, bare = () => !!open(m, sig, /drum/) || sig.staggered || (R?.active && !!R.staggered);
      guide(m, () => (bare() ? 'drum' : sig.floeT > m.now ? 'floe' : R?.plate === 'dead' ? 'dead' : `valve ${valve()}`), (w) => { if (w === 'drum') aimPart(m, 'Fire into the drum', 'drum', 'Charge drum'); else if (w === 'floe') { m.aim('Get off the dark ice'); m.hints.offer('floe', { seconds: 3 }); } else if (w === 'dead') m.aim('Stay on the light ice'); else aimPart(m, 'Shoot the amber plate', w.split(' ')[1], 'Defrost valve'); }, 'drum guide');
      yield () => sig.dying;
    });
  },
};

/** The pond lets go, and stays open. */ const letGo = (m, s) => { if (m.sheet('pond', 'p1')?.state === 'ice') { m.holdSheet('pond', 'p1', false); m.sheetTo('pond', 'p1', 'water', s); } m.holdSheet('pond', 'p1', true); };
export const thaw = {
  id: 'thaw', chapter: 38, name: 'The stop valve', biome: 'pond', weapons: GUNS,
  setup(m) { onWorks(m, 'trustee_3', { weather: 'seasmoke' }); m._try(() => m.ctx.trustee?.wreck?.(), 'wreck'); letGo(m, 0.05); m.put('pond', [9.4, WD, -34.4], 60); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.()); yield () => !lost(m); for (const h of P9(m).def.hoppers) m.lockHopper('pond', h.id, false);
    if (!how.fresh) { m.dialogue.clear(); opens(m, 'trustee_die'); m.music('none', 3); yield* m.cine.trusteeFalls(); yield* m.until(() => !ctx.trustee?.dying, 14); /* after a skip the pond is still letting go */ } letGo(m, 3);
    const word = m.say('lark_win9_1', { delay: 0.6 }), turn = m.offer({ platform: 'pond', at: 'stop_valve', label: 'Shut the stop valve', hold: 1.2, radius: 2.8, enabled: () => here(m, 'pond') }); m.aim('Shut the stop valve', ['pond', 'stop_valve'], { kind: 'use', label: 'Stop valve', use: () => turn.use() }); yield turn;
    m.aim('', null); const s = m._try(() => ctx.convoyArt.stopvalve?.turn?.(), 'stop valve') ?? 0; m.compressors(false); m.chill(0, 26); m.music('thaw', 4); yield Math.min(2.4, Math.max(1.4, s)); yield* m.until(() => word.done, 6); yield () => !lost(m); yield* m.cine.thaw();
  },
};
