// The trim deck, the Underwriter, the settling valve. The underwriter module runs its own phases and announces them; this script answers with the entrance, dialogue, music, the marker and checkpoints, as with Number One.
// Local z runs from 38 (gate, three levels up, over a ledge) to -38. The mast at z -34 with `settle_valve` beside it, four round cells: `c1` and `c3` left, `c2` and `c4` right, a pan each side at z -4.
import { Vector3 } from 'three';
import { GUNS } from './common.js'; import { standInUnderwriter } from '../standin.js';
import { aimPanel, boat, inShip, lost, lv, onBoat, panelOf, restock, ripe, shutUp } from './ship.js';

const signals = (phase = 0) => ({ phase, parts: [], /** What lies open now, by name. */ open: new Map(), opened: 0, dying: false });
/** Which side of the ship a name belongs to: 'l', 'r' or null. The parts of the pans are called link_l1 and the like. */
export const sideOf = (name = '') => (/(^|_)l(eft)?\d?(_|$)/.test(name) ? 'l' : /(^|_)r(ight)?\d?(_|$)/.test(name) ? 'r' : null);
/** Names of the parts of a kind that are gone, without repeats. */ const gone = (sig, kind) => [...new Set(sig.parts.filter((n) => kind.test(n)))];
/** Listen to the Underwriter for as long as the calling script runs. */
function* listen(m, sig, body) {
  const e = m.ctx.events, off = [e.on('underwriter:phase', (p) => (sig.phase = Math.max(sig.phase, p.phase))), e.on('underwriter:part', (p) => { sig.parts.push(p.name); sig.open.delete(p.name ?? ''); }), e.on('underwriter:open', ({ name = '', on, pos, time = 5 }) => { if (on === false) sig.open.delete(name); else { sig.open.set(name, { name, pos: pos?.clone?.() ?? null, until: m.now + time + 1 }); sig.opened++; } }), e.on('underwriter:dying', () => (sig.dying = true)), e.on('underwriter:dead', () => (sig.dying = true))]; try { return yield* body(); } finally { for (const f of off) f(); }
}
/** Whatever is open to be shot at now, or null: the first of it. If the end of it is never announced, it runs out by itself. */ const open = (m, sig) => { for (const o of sig.open.values()) if (m.now < o.until) return o; return null; };
function begin(m, phase) { const B = m.ctx.underwriter; if (B?.active && B.phase === phase) return; m._try(() => B?.start?.(phase), 'underwriter start'); if (!B?.active) m.detach(standInUnderwriter(m, phase), 'underwriter stand-in'); }
const bar = (m) => m.ctx.ui?.bossBar?.({ name: 'THE UNDERWRITER', show: true, boss: 'underwriter' });
/** What it opens a phase with: nothing drops it, and after a death it is not said again. */
const opens = (m, id) => m.say(id, { priority: 'key', beat: null, once: true });
/** What was broken before a death stays broken, and nobody mentions it again. Whatever shape the module keeps its links and doors in: an object or a list of things with `alive`. */
const broken = (m, kind) => { const B = m.ctx.underwriter, list = B?.active ? B[kind] : null; return list ? Object.entries(list).filter(([, q]) => q?.alive === false).map(([k, q]) => q.name ?? q.id ?? k) : []; };
/** Fresh start in the middle of the fight. */
const inFight = (m) => { m.cine.wantFar(); inShip(m, 'bow', { weather: 'nightfall', mast: true }); m.put('bow', 'cp_underwriter', 0, 8); };
/** Marker on something in the world that is open: platform-local on the bow. */
const at = (m, pos) => ['bow', m.ctx.convoy.get('bow').toLocal(pos, new Vector3()).toArray()];

export const bow = {
  id: 'bow', chapter: 30, name: 'The Underwriter', line: 'On the one hand, the claim', biome: 'air', weapons: GUNS,
  setup(m) { inShip(m, 'bow', { weather: 'nightfall', mast: true }); m.put('bow', 'cp_bow'); },
  *play(m) {
    m.cine.wantFar(); m.gusts('back', false); shutUp(m, 'back', 'bow'); m.music('air_explore', 3); m.townLights(1, 60); m.aim('Drop down to the trim deck', ['bow', [0, lv(3), 31.4]]); yield () => !lost(m) && m.on('bow')() && (m.local('bow').z < 33 || m.local('bow').y < lv(3) - 1); yield 0.2; boat(m).hide(); m.aim('', null); yield* m.cine.writerArrives();
  },
};

export const underwriter = {
  id: 'underwriter', chapter: 30, name: 'Assessment', biome: 'air', weapons: GUNS,
  setup(m) { inFight(m); },
  *play(m) {
    const sig = signals();
    yield* listen(m, sig, function* () {
      m.music('writer_1', 1); begin(m, 1); bar(m); opens(m, 'writer_boss_1'); m.say('lark_writer_1', { delay: 0.6, wait: 30 }); sig.parts.push(...broken(m, 'links')); const links = () => gone(sig, /link/), had = links().length;
      m.go(function* () { yield () => sig.opened > 0; m.say('lark_writer_hit', { priority: 'urgent', once: true }); }, 'first pan'); m.go(function* () { const pan = () => sig.parts.some((n) => /^pan/.test(n)) || ['l', 'r'].some((s) => links().filter((n) => sideOf(n) === s).length >= 2); if (had && pan()) return; yield pan; yield m.say('writer_p1', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'pans');
      // The marker sits on the nearest panel on a side that still has something hanging from it, unless one stands in the way of it oneself; while a pan lies there, on its links.
      const text = 'Let the gas out on one side', cells = m.ctx.convoy.get('bow').def.cells.filter((c) => c.kind === 'jet'), loaded = (s) => links().filter((n) => sideOf(n) === s).length < 2;
      const pick = () => { const l = m.local('bow').clone(); return cells.filter((c) => loaded(c.side) && ripe(m, 'bow', c.id)).map((c) => ({ id: c.id, d: panelOf(m, 'bow', c.id).pos.distanceTo(l) })).sort((a, b) => a.d - b.d)[0]?.id ?? null; };
      m.go(function* () {
        for (;;) {
          const o = open(m, sig); if (o) { m.hints.drop('panel'); m.aim('Shoot what is holding it', o.pos ? at(m, o.pos) : null, { kind: 'mark', label: 'Links' }); yield () => open(m, sig) !== o; continue; }
          const id = pick(); if (id) { aimPanel(m, 'bow', id, text); m.hints.offer('panel', { seconds: 4 }); const end = m.now + 1; yield () => open(m, sig) || (m.now > end && pick() !== id); } else { m.aim(text); yield 0.2; }
        }
      }, 'panel guide');
      yield () => sig.phase >= 2 || sig.dying;
    });
  },
};

export const underwriter2 = {
  id: 'underwriter_2', chapter: 30, name: 'Deductions', biome: 'air', weapons: GUNS,
  setup(m) { m.cine.wantFar(); inShip(m, 'bow', { weather: 'nightfall', mast: true, lie: 'bow_r' }); m.put('skiff', 'skiff_start'); },
  *play(m, how) {
    const sig = signals(2);
    yield* listen(m, sig, function* () {
      m.music('writer_2', 1.5); if (how.fresh) { begin(m, 2); bar(m); } opens(m, 'writer_boss_2'); m.say('lark_writer_2', { delay: 0.6, wait: 30, once: how.respawn }); restockOn(m); sig.parts.push(...broken(m, 'doors')); const doors = () => gone(sig, /door/), had = doors().length;
      m.go(function* () { yield () => onBoat(m); yield 1.5; m.say('lark_writer_doors', { once: true, wait: 30 }); }, 'doors'); m.go(function* () { if (had >= 2) return; yield () => doors().length >= 2; yield m.say('writer_p2', { priority: 'key', beat: null, once: true, delay: 0.3 }); }, 'half of them');
      // To the rail first. Once she is under way the marker sits on the door that is open, or on the panel of the nearest one that is left.
      const B = m.ctx.convoy.get('bow'), left = () => B.def.doors.filter((d) => !doors().includes(d.id)), near = () => { const q = boat(m).pos, l = B.toLocal(q, new Vector3()); return left().filter((d) => m.cell('bow', d.cell)?.state === 'full').map((d) => ({ d, r: Math.hypot(d.at[0] - l.x, d.at[1] - l.y, d.at[2] - l.z) })).sort((x, y) => x.r - y.r)[0]?.d.cell ?? null; };
      const what = () => (lost(m) ? 'lost' : !onBoat(m) && boat(m).state !== 'flying' ? 'rail' : open(m, sig) ? 'open' : `cell ${near()}`), dock = () => (/^bow_/.test(boat(m).station ?? '') ? boat(m).station : 'bow_r');
      m.go(function* () { for (;;) { const w = what(), o = open(m, sig); if (w === 'rail') { m.aim('Get to the rail', ['bow', `dock_${dock()}`], { ride: { skiff: true, on: `dock_${dock()}`, off: null } }); m.hints.offer('board', { seconds: 12, when: () => !onBoat(m) }); } else if (w === 'open') m.aim('Shoot the open door', o.pos ? at(m, o.pos) : null, { kind: 'mark', label: 'Belly door' }); else if (near()) { aimPanel(m, 'bow', near(), 'Stop the four doors'); m.hints.offer('panel', { seconds: 4 }); } else m.aim('Stop the four doors'); yield () => what() !== w; yield 0.15; } }, 'door guide');
      yield () => sig.phase >= 3 || sig.dying;
    });
  },
};
/** Something for the orbit. The skiff may be on her way still. */
const restockOn = (m) => m.go(function* () { yield () => onBoat(m); restock(m); }, 'stores');

export const underwriter3 = {
  id: 'underwriter_3', chapter: 30, name: 'Settlement', biome: 'air', weapons: GUNS,
  setup(m) { inFight(m); },
  *play(m, how) {
    const sig = signals(3);
    yield* listen(m, sig, function* () {
      m.music('writer_3', 1.5); if (how.fresh) { begin(m, 3); bar(m); } opens(m, 'writer_boss_3'); m.say('lark_writer_3', { delay: 0.6, wait: 30, once: how.respawn }); m.go(function* () { yield 16; m.say('office_writer_3', { once: true, wait: 30 }); }, 'page nine hundred and four');
      // Off the skiff first, if one is still on her. Then the line on the screen follows what it is doing: everything at once, or waiting for the wax with the seal open.
      const B = m.ctx.underwriter, bare = () => !!open(m, sig) || (B?.active && !!(B.open || B.staggered)), what = () => (onBoat(m) ? 'boat' : bare() ? 'seal' : 'keep'), head = 'underwriter_head';
      m.go(function* () { for (;;) { const w = what(); if (w === 'boat') { const id = /^bow_/.test(boat(m).station ?? '') ? boat(m).station : 'bow_r'; m.aim('Step off onto the deck', ['bow', `dock_${id}`], { ride: { skiff: true, on: null, off: `dock_${id}` } }); } else if (w === 'seal') m.aim('Fire into the seal', ['bow', head], { kind: 'mark', label: 'Seal' }); else m.aim('Keep off the hot wax'); yield () => what() !== w; } }, 'seal guide');
      yield () => sig.dying;
    });
  },
};

export const settlement = {
  id: 'settlement', chapter: 30, name: 'The settling valve', biome: 'air', weapons: GUNS,
  setup(m) { m.cine.wantFar(); /* she is seen from the salt in a minute */ inShip(m, 'bow', { weather: 'nightfall', mast: true }); m._try(() => m.ctx.underwriter?.wreck?.(), 'wreck'); m.put('bow', 'cp_underwriter'); },
  *play(m, how) {
    const { ctx } = m; m.aim('', null); ctx.ui?.bossBar?.({ show: false }); m.spawns.reset(); m._try(() => ctx.enemies.killAll?.()); yield () => !lost(m);
    if (!how.fresh) { m.dialogue.clear(); opens(m, 'writer_die'); m.music('none', 3); yield* m.cine.writerFalls(); yield* m.until(() => !ctx.underwriter?.dying, 14); /* after a skip the beam is still swinging */ }
    // Quiet enough to hear the wires.
    boat(m).hide(); m.music('settlement', 4); const word = m.say('lark_win7_1', { delay: 0.6 }), valve = m.offer({ platform: 'bow', at: 'settle', label: 'Open the valve', hold: 0.6, radius: 2.8 }); m.aim('Open the settling valve', ['bow', 'settle'], { kind: 'use', label: 'Settling valve', use: () => valve.use() });
    m.go(function* () { yield m.near('bow', 'settle', 8); yield () => word.started || word.done; m.say('lark_settle', { wait: 30 }); }, 'near the valve'); yield valve;
    m.aim('', null); const s = m._try(() => ctx.convoyArt.settle?.pull?.(), 'settle') ?? 0; yield Math.min(2.2, Math.max(1.2, s)); yield () => !lost(m); yield* m.cine.settlement();
  },
};
