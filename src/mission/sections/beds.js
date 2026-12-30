// The beds, the Charge, the main earthing switch. The charge module runs its own phases, crews, walls and patterns and announces them; this script answers with dialogue, music, the marker and checkpoints, as with the Trustee.
// Local z runs from 40 (door, x 0) to -40 (the battery house). Nine pans of 12 x 15 m, `n1` rear left to `n9` front right, the odd ones wet, pipes on n2, n4, n6 and n8, five breakers on the banks (`b_n1`: n1 n2, `b_n3`: n3 n6, `b_n9`: n9 n8, `b_n7`: n7 n4, `b_n5`: n8 n5). In the second phase the three tiers stand over n4, n5 and n6. The switch is at 0,-34.
import { Vector3 } from 'three';
import { GUNS } from './common.js'; import { standInCharge } from '../standin.js';
import { VOLT } from '../../world/layout.js'; import { aimPlate, further, here, lost, onStation, plateOf, ripe, runOf, SD, soaked } from './station.js';

const signals = (phase = 0) => ({ phase, parts: [], /** What lies open now, by name. */ open: new Map(), staggered: false, dying: false, /** Until when to be on something dry; the same for a pattern. */ surgeT: -1, sweepT: -1 });
/** Listen to the Charge for as long as the calling script runs. */
function* listen(m, sig, body) {
  const e = m.ctx.events, dying = () => (sig.dying = true), off = [e.on('charge:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('charge:part', ({ name = '' }) => { sig.parts.push(name); sig.open.delete(name); }), e.on('charge:stagger', (p) => (sig.staggered = p.on)), e.on('charge:open', ({ name = '', on, pos, time = 5 }) => { if (on === false) sig.open.delete(name); else sig.open.set(name, { name, pos: pos?.clone?.() ?? null, until: m.now + (time || 5) + 1 }); }),
    e.on('charge:surge', ({ stage, time = 1.2 }) => { sig.surgeT = stage === 'warn' ? m.now + time + 0.5 : -1; }), e.on('charge:sweep', ({ time = 1.2 } = {}) => { sig.sweepT = m.now + time + 0.8; }), e.on('charge:dying', dying), e.on('charge:dead', dying)]; try { return yield* body(); } finally { for (const f of off) f(); }
}
const gone = (sig, kind) => [...new Set(sig.parts.filter((n) => kind.test(n)))];
/** Where a part of it is now (world), or null. It moves. */ const whereIs = (m, name) => m._try(() => m.ctx.charge?.rig?.at?.(name, new Vector3()), 'part of the Charge') ?? null;
const partsOf = (m) => { const l = m.ctx.charge?.parts ?? []; return Array.isArray(l) ? l : Object.entries(l).map(([name, q]) => ({ name, alive: q?.alive ?? q, open: q?.open })); };
/** Everything of this kind that lies open to be shot at now, the nearest first. The module knows best; if the end of it is never announced, it runs out by itself. */
const open = (m, sig, kind) => { for (const q of partsOf(m)) if (q.open && q.alive && kind.test(q.name ?? '')) sig.open.set(q.name, { name: q.name, pos: whereIs(m, q.name), until: m.now + 1 }); const p = m.ctx.player.body.pos, d = (o) => (o.pos ? o.pos.distanceTo(p) : 99); return [...sig.open.values()].filter((o) => m.now < o.until && kind.test(o.name)).sort((a, b) => d(a) - d(b))[0] ?? null; };
function begin(m, phase) { const B = m.ctx.charge; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'charge start'); if (!B?.active) m.detach(standInCharge(m, phase), 'charge stand-in'); else if (B.standin) B.auto = 24; /* the grey one comes apart by itself in the end, or nobody could finish without the module */ }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'THE CHARGE', show: true, boss: 'charge' });
/** What it opens a phase with: nothing drops it, and after a death it is not said again. */ const opens = (m, id) => m.say(id, { priority: 'key', beat: null, once: true });
/** What was broken before a death stays broken, and nobody mentions it again. */ const broken = (m, kind) => (m.ctx.charge?.active ? partsOf(m).filter((q) => q.alive === false && kind.test(q.name ?? '')).map((q) => q.name) : []);
/** Fresh start in the middle of the fight. */ const inFight = (m, id, cp, yaw = 0) => { onStation(m, id); m.put('beds', cp, yaw, 6); };
const P10 = (m) => m.ctx.convoy.get('beds'), local = (m, w) => P10(m).toLocal(w, new Vector3());
/** Objective: a part of it, wherever that goes. */ const aimPart = (m, text, name, label, at = null) => { const now = whereIs(m, name) ?? at, home = P10(m).markers.get(name)?.pos ?? new Vector3(0, SD + 3, 0); m.aim(text, ['beds', (now ? local(m, now) : home).toArray()], { kind: 'mark', label, track: (o) => { const w = whereIs(m, name); return w ? P10(m).toLocal(w, o) : o; } }); };
/** Keep an objective as `what()` says. show(w): sets it. */ const guide = (m, what, show, name) => m.go(function* () { for (;;) { const w = what(); show(w); const end = m.now + 2.5; yield () => what() !== w || m.now > end; yield 0.1; } }, name);
/** The pan of the beds a point (local) is over, or null. */ const over = (m, l, pad = 0) => P10(m).def.pans.find((p) => l.x > p.box[0] - pad && l.x < p.box[2] + pad && l.z > p.box[1] - pad && l.z < p.box[3] + pad)?.id ?? null;
/** The nearest place on insulation. */ const dryPlace = (m) => { const l = m.local('beds').clone(); return P10(m).markersOf('stand').slice().sort((a, b) => a.pos.distanceTo(l) - b.pos.distanceTo(l))[0]?.pos.toArray() ?? null; };
/** The best plate for getting current into one of these pans: a breaker if one of them is wet and on it, else a standpipe for one that is not: {kind, id}, or null. Those in sight first, then the nearest. */
const plateFor = (m, pans) => { const D = P10(m).def, l = m.local('beds').clone(), out = [], put = (kind, id, extra) => { const p = plateOf(m, 'beds', kind, id); out.push({ kind, id, s: p.pos.distanceTo(l) + (p.seen ? 0 : 30) + extra }); }; for (const b of D.bars) if (ripe(m, 'beds', 'breaker', b.id) && runOf(m, 'beds', b.id).pans.some((p) => pans.includes(p))) put('breaker', b.id, 0); if (!out.length) for (const w of D.pipes) if (pans.includes(w.pan) && !soaked(m, 'beds', w.pan) && ripe(m, 'beds', 'pipe', w.id) && D.bars.some((b) => b.pans.includes(w.pan) && m.bar('beds', b.id)?.state === 'ready' && !m.bar('beds', b.id).locked) /* or it would be wet for nothing */) put('pipe', w.id, 0); return out.sort((a, b) => a.s - b.s)[0] ?? null; };
/** The same plate for a while, and not from one to the next every moment. */ const steady = (m, pick) => { let held = null; return () => { if (!held || m.now > held.t || !ripe(m, 'beds', held.kind, held.id)) { const n = pick(); held = n && { ...n, t: m.now + 3 }; } return held; }; };
/** Is there crystal in front of this standpipe's plate? Only the real one grows it. */ const guarded = (m, id) => !!m.ctx.charge?.crystal?.guards?.find?.((k) => k.guard === id)?.on;
const noPlate = (m) => { m.hints.drop('breaker'); m.hints.drop('standpipe'); };
const word = (c) => (c ? `${c.kind} ${c.id}` : 'none');

export const charge = {
  id: 'charge', chapter: 42, name: 'The Charge', line: 'Everything is secured', biome: 'station', weapons: GUNS,
  setup(m) { inFight(m, 'charge', 'cp_charge'); },
  *play(m) {
    const sig = signals();
    yield* listen(m, sig, function* () {
      further(m, 'charge'); m.mains(true); m.music('charge_1', 1); begin(m, 1); bar(m); opens(m, 'charge_boss_1'); m.say('lark_charge_1', { delay: 0.6, wait: 30 }); sig.parts.push(...broken(m, /string/)); const had = gone(sig, /string/).length;
      if (!had) m.go(function* () { yield () => gone(sig, /string/).length > 0; m.say('lark_charge_hit', { priority: 'urgent', once: true, delay: 0.2 }); }, 'first string'); if (had < 2) m.go(function* () { yield () => gone(sig, /string/).length >= 2; yield m.say('charge_p1', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'second string'); m.go(function* () { yield 22; m.say('charge_taunt_1', { once: true, wait: 30 }); }, 'your position');
      /** The pans under its chains now, and the one it comes to next: wetted now it is a wire by then. */
      const mid = () => local(m, m.ctx.charge?.center ?? P10(m).markerWorld('charge_home')); let was = null, way = new Vector3(); m.go(function* () { for (;;) { const c = mid(); if (was) way.subVectors(c, was).multiplyScalar(2); was = c; yield 0.5; } }, 'its way');
      const under = () => { const s = new Set(); for (const i of [1, 2, 3, 4]) { const w = whereIs(m, `chain_${i}`); if (w) s.add(over(m, local(m, w))); } s.add(over(m, mid())); s.delete(null); return [...s]; }, ahead = () => { const c = mid(); return [1.5, 3].map((t) => over(m, c.clone().addScaledVector(way, t))).filter(Boolean); };
      /** The module knows better where it will be, and which puddles it has seen for too long to walk into. */ const R = m.ctx.charge, knows = typeof R?.over === 'function' && !R.standin, coming = (t) => P10(m).def.pans.map((p) => p.id).filter((id) => R.over(id, t)), fresh = (id) => !(R.lost > 0) || typeof R.stood !== 'function' || R.stood(id) + VOLT.warn + 0.8 < 3;
      const fire = steady(m, () => { const c = plateFor(m, knows ? coming(VOLT.warn + VOLT.hop + 0.5).filter(fresh) : under()); return c?.kind === 'breaker' ? c : null; }), wet = steady(m, () => { const c = plateFor(m, knows ? [...coming(2.4), ...coming(3.2)] : ahead()); return c?.kind === 'pipe' ? c : null; });
      guide(m, () => { const o = open(m, sig, /string/); return o ? `open ${o.name}` : word(fire() ?? wet()); }, (w) => { const [k, id] = w.split(' '); if (k === 'open') { noPlate(m); aimPart(m, 'Shoot the glowing string', id, 'String', sig.open.get(id)?.pos); } else if (k === 'breaker') aimPlate(m, 'beds', k, id, 'Fire the bar under it'); else if (k === 'pipe') aimPlate(m, 'beds', k, id, 'Wet the pan in its way'); else { noPlate(m); m.aim('Keep to the boards'); } }, 'string guide');
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const charge2 = {
  id: 'charge_2', chapter: 42, name: 'Crystallised', biome: 'station', weapons: GUNS,
  setup(m) { inFight(m, 'charge_2', 'cp_charge_2', -90); },
  *play(m, how) {
    const sig = signals(2);
    yield* listen(m, sig, function* () {
      further(m, 'charge_2'); m.music('charge_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } opens(m, 'charge_boss_2'); if (!how.fresh) yield* m.cine.chargeSettles(); m.say('lark_charge_2', { delay: 0.6, wait: 30, once: how.respawn }); sig.parts.push(...broken(m, /tier/)); const had = gone(sig, /tier/).length;
      m.go(function* () { yield () => sig.surgeT > m.now; m.say('lark_charge_surge', { priority: 'urgent', once: true }); }, 'first surge'); if (had < 2) m.go(function* () { yield () => gone(sig, /tier/).length >= 2; yield m.say('charge_p2', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'second tier'); m.go(function* () { yield 26; m.say('charge_taunt_2', { once: true, wait: 30 }); }, 'assistants');
      const left = () => [1, 2, 3].filter((i) => !gone(sig, /tier/).includes(`tier_${i}`)), pick = steady(m, () => plateFor(m, left().map((i) => P10(m).marker(`tier_${i}`).pan)));
      const what = () => { if (sig.surgeT > m.now && !m.ctx.player.insulated) return 'surge'; const o = open(m, sig, /tier/); return o ? `open ${o.name}` : word(pick()); };
      guide(m, what, (w) => { const [k, id] = w.split(' '); if (k === 'surge') { noPlate(m); const q = dryPlace(m); m.aim('Get on the boards', q && ['beds', q]); m.hints.offer('surge', { seconds: 3 }); } else if (k === 'open') { noPlate(m); aimPart(m, 'Shoot the bare jars', id, 'Jars', sig.open.get(id)?.pos); } else if (k === 'breaker') aimPlate(m, 'beds', k, id, 'Fire the bar under the jars'); else if (k === 'pipe') aimPlate(m, 'beds', k, id, guarded(m, id) ? 'Break the crystal off the pipe' : 'Wet the pan under the jars'); else { noPlate(m); const i = left()[0]; if (i) aimPart(m, 'Wait for the brine', `tier_${i}`, 'Jars'); else m.aim('Wait for the brine'); } }, 'tier guide');
      yield () => sig.phase >= 3 || sig.dying;
    });
  },
};

export const charge3 = {
  id: 'charge_3', chapter: 42, name: 'Enforcement', biome: 'station', weapons: GUNS,
  setup(m) { inFight(m, 'charge_3', 'cp_charge_3', 90); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      further(m, 'charge_3'); if (!how.fresh) m.weather('downpour', 5); m.lightning(0.9); m.music('charge_3', 1.5); if (how.fresh) { begin(m, 3); bar(m); } opens(m, 'charge_boss_3'); if (!how.fresh) yield* m.cine.chargeEnforces(); m.say('lark_charge_3', { delay: 0.6, wait: 30, once: how.respawn }); m.go(function* () { yield 18; m.say('office_charge_3', { once: true, wait: 30 }); }, 'satisfied');
      // The line on the screen follows what it is doing: the switchboard open, or everything at once. In between the marker sits on the plate of its own earthing link, which ends that.
      const R = m.ctx.charge, link = () => { const p = m.ctx.player.body.pos; return ['link_1', 'link_2'].map((n) => ({ n, w: whereIs(m, n) })).filter((q) => q.w).sort((a, q) => a.w.distanceTo(p) - q.w.distanceTo(p))[0]?.n ?? 'link_1'; }, bare = () => !!open(m, sig, /fuse/) || sig.staggered || (R?.active && !!R.staggered);
      guide(m, () => (bare() ? 'fuse' : sig.sweepT > m.now ? 'sweep' : R?.plate === 'dead' ? 'dead' : `link ${link()}`), (w) => { if (w === 'fuse') { m.hints.drop('link'); aimPart(m, 'Fire into the main fuse', 'fuse', 'Main fuse'); } else if (w === 'sweep') { m.aim('Keep to the boards'); m.hints.offer('surge', { seconds: 3 }); } else if (w === 'dead') m.aim('Keep to the boards'); else { aimPart(m, 'Shoot the amber plate', w.split(' ')[1], 'Earthing link'); m.hints.offer('link', { seconds: 6 }); } }, 'fuse guide');
      yield () => sig.dying;
    });
  },
};

/** By the switch, on dry ground. */ const BESIDE = [8, SD, -30.8];
export const earth = {
  id: 'earth', chapter: 42, name: 'The earthing switch', biome: 'station', weapons: GUNS,
  setup(m) { onStation(m, 'earth'); m._try(() => m.ctx.charge?.wreck?.(), 'wreck'); m.rain(true); m.put('beds', BESIDE, 72); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.()); yield () => !lost(m);
    if (!how.fresh) { m.dialogue.clear(); opens(m, 'charge_die'); m.music('none', 3); m.weather('downpour', 4); yield* m.cine.chargeFalls(BESIDE); yield* m.until(() => !ctx.charge?.dying, 14); /* after a skip its jars are still going out */ }
    const say = m.say('lark_win10_1', { delay: 0.6 }), turn = m.offer({ platform: 'beds', at: 'earth_switch', label: 'Throw the earthing switch', hold: 1.2, radius: 2.8, enabled: () => here(m, 'beds') }); m.aim('Throw the earthing switch', ['beds', 'earth_switch'], { kind: 'use', label: 'Earthing switch', use: () => turn.use() }); yield turn;
    m.aim('', null); const s = m._try(() => ctx.convoyArt.earthswitch?.throw?.(), 'earthing switch') ?? 0; m.mains(false); m.stored(0, Math.max(3, s)); m.thunder(0.4, 20); m.music('earth', 0.6); yield Math.min(2.2, Math.max(1.2, s)); yield* m.until(() => say.done, 6); yield () => !lost(m); yield* m.cine.earth();
  },
};
