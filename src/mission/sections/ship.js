// Shared bits for the scripts of part seven, the Underwriter: a fresh start in any section, Lark's skiff and what is on it, whatever is done with a gas cell, and the way from one section into the next.
import { Vector3 } from 'three';
import { AD, ST } from '../../world/layout.js';
/** The four sections, in the order one goes through them. */
export const SHIPS = ['stern', 'keel', 'back', 'bow'];
/** The way out of a section: the name of its door. */ const DOOR = { stern: 'gate', keel: 'side_door', back: 'gate' };
/** How much of the town below has its lamps on by now. */ export const LIGHTS = { skiff: 0, stern: 0.15, keel: 0.35, back: 0.7, bow: 1 };
/** Height of a level in the frame of a section: 0 is its lowest floor. */
export const lv = (n) => AD + ST * n;
export const boat = (m) => m.ctx.convoy.skiff;
/** The player stands on her deck. */
export const onBoat = (m) => !!boat(m)?.aboard;
/** The player is over the side, or being brought back: nothing that depends on where they are may be decided now. */
export const lost = (m) => !!m.ctx.player.overboard;

/**
 * Fresh start somewhere on the ship (or, `id: 'skiff'`, beside it). Every cell is full, every door shut and the air still: a reset does the cells, the rest is done here. lie: where the skiff is: the id of a landing,
 * or {route, at}. Nothing: she is out of sight, and still catches whoever falls. (To have her ply between two landings call serve() after the player has been put down: she lies at the nearer one.)
 */
export const inShip = (m, id, { weather = 'dusk', lie = null, mast = false } = {}) => {
  m.ctx.convoy.setTrain(7); m.stage.hide('outrider_a', 'outrider_b', 'outrider_c'); m.biome('air', 0); m.weather(weather, 0); m.altitude(400, 0); m.townLights(LIGHTS[id], 0); m.mast(mast, 0);
  for (const [p, d] of Object.entries(DOOR)) m.door(p, d, false, 0); m.gusts('back', false); const S = boat(m); if (!lie) S.hide(); else S.put(lie);
};

// ── the skiff
/** Ammunition and a med kit on her deck, new ones for whatever has been taken. */
export const restock = (m) => {
  const P = boat(m).platform, W = m.ctx.weapons.pickups, have = (m.stowed ??= {}); for (const kind of ['ammo', 'health']) { const h = have[kind]; if (h && !h.dead && W?.list?.includes(h)) continue; const at = P.toWorld(P.marker(`skiff_${kind}`).pos.clone().setY(0.25), new Vector3()); have[kind] = m._try(() => W?.spawn?.({ kind, platform: 'skiff', pos: at, vel: new Vector3() }), 'pickup'); }
};
/** On along the approach: from a hold if she is under way, or off again after a fresh start. */
export const onward = (m) => { const S = boat(m); if (S.state === 'holding' && S.done) S.go(); else if (S.state !== 'flying') S.fly('approach'); };
/** Condition: she stands at this hold. */
export const heldAt = (m, id) => () => { const S = boat(m); return S.state === 'holding' && S.hold === id; };

/** One gun on the flank, from the skiff: she waits in front of it until it is dead, or for so long and no longer. Returns whether it is dead. */
export function* blister(m, id, { text = 'Shoot the panel aft of the gun', seconds = 45 } = {}) {
  const A = m.ctx.convoyArt.blisters, b = m._try(() => A?.get?.(id), 'blister'), cell = b && m.cell(b.platform, b.cell), dead = () => !b || b.alive === false; if (dead()) return true; m._try(() => A.setActive(id, true), 'blister');
  const g = m.go(function* () { for (;;) { const full = () => !cell || cell.state === 'full'; if (cell && full()) { aimPanel(m, b.platform, b.cell, text); m.hints.offer('panel', { seconds: 14 }); } else m.aim('Shoot the gun when it opens'); const was = full(); yield () => full() !== was; } }, 'blister guide');
  yield* m.until(dead, seconds); g.cancel(); m.hints.drop('panel'); m._try(() => A.setActive(id, false), 'blister'); return dead();
}

/** Condition: the player stands at the landing `b` and not on the skiff. `a` is the one they came from. */
const landed = (m, a, b) => () => { const S = boat(m), p = m.ctx.player, B = S.stations.get(b), A = S.stations.get(a); if (lost(m) || !p.alive || S.aboard || !p.body.grounded || !m.on(B.platform)()) return false; const d = (s) => Math.hypot(p.body.pos.x - s.at[0], p.body.pos.y - s.at[1], p.body.pos.z - s.at[2]); return d(B) < d(A); };
/** Let her ply between two landings. Not while she has somebody in the net: she would be put somewhere else under them. */
export function* ply(m, a, b) { const S = boat(m); yield () => !lost(m) && S.state !== 'catching' && S.state !== 'crossing'; if (S.duty && [S.duty.a, S.duty.b].includes(a) && [S.duty.a, S.duty.b].includes(b)) return; S.serve(a, b); }
/**
 * Objective: across from landing `a` to landing `b` by the skiff. She lies at `a` already or comes for them by herself, waits for them, and is waited for. The marker sits at the landing where one steps on, and while she crosses at the one where one
 * steps off. Whoever goes back, or over the side, is shown the same again. started(): once, when she has left with the player. goal.ride tells the test bots about it.
 */
export function* board(m, a, b, { text = 'Step onto the skiff', ride: go = 'Stay on her until she stops', off = 'Step off the skiff', started = null } = {}) {
  const S = boat(m), P = (id) => S.stations.get(id).platform, ride = { skiff: true, on: `dock_${a}`, off: `dock_${b}` }, done = landed(m, a, b); yield* ply(m, a, b); let left = false; if (done()) return;
  /** On her deck, or in the air just over it: a hop is no reason to change the marker. */ const over = () => { const b = m.ctx.player.body.pos, q = S.pos; return S.aboard || (S.state !== 'hidden' && Math.abs(b.x - q.x) < 1.9 && Math.abs(b.z - q.z) < 3.4 && b.y > q.y - 0.3 && b.y < q.y + 3); }, there = () => { const l = S.stations.get(b), k = S.stations.get(a), p = m.ctx.player.body.pos, d = (s) => Math.hypot(p.x - s.at[0], p.y - s.at[1], p.z - s.at[2]); return d(l) < d(k); };
  const what = () => (lost(m) ? 'lost' : !over() ? (S.state === 'docked' && S.station === b && there() ? 'off' : 'wait') : S.state === 'crossing' ? 'cross' : S.state === 'docked' && S.station === b ? 'off' : 'on');
  const g = m.go(function* () {
    for (;;) {
      const w = what(); if (w === 'cross' && S.station === b && !left) { left = true; started?.(); } if (w === 'wait') { m.aim(text, [P(a), ride.on], { ride }); m.hints.offer('board', { seconds: 20, when: () => !S.aboard }); } else if (w === 'cross' || w === 'on') m.aim(go, [P(S.station), `dock_${S.station}`], { ride }); else if (w === 'off') m.aim(off, [P(b), ride.off], { ride });
      /* Whoever has stayed on her since the last crossing need not get off first. */ const since = m.now; yield () => what() !== w || (w === 'on' && m.now - since > 1.6 && S.state === 'docked' && S.station === a && !S.cross());
    }
  }, 'skiff guide');
  yield done; g.cancel(); m.hints.drop('board');
}

// ── gas
const cellDef = (m, hall, id) => m.ctx.convoy.get(hall).def.cells.find((c) => c.id === id), _q = new Vector3();
/** Is a point in the frame of a section in the lane of this cell? */
export const inLane = (d, l, pad = 0) => { const [x0, z0, x1, z1] = d.lane.rect; return l.x > x0 - pad && l.x < x1 + pad && l.z > z0 - pad && l.z < z1 + pad && l.y > d.lane.y0 - 0.2 && l.y < d.lane.y1; };
/** Can the player vent this cell now without being in the way of it? */
export const ripe = (m, hall, id) => { const c = m.cell(hall, id), d = cellDef(m, hall, id); return c?.state === 'full' && !c.locked && (d.kind === 'riser' || !inLane(d, m.local(hall), 0.3)); };
/** The rip panel of a cell that faces the player, else the nearest: its marker. */
export const panelOf = (m, hall, id) => { const P = m.ctx.convoy.get(hall), l = m.local(hall), faces = (k) => (l.x - k.pos.x) * -Math.sin(k.ry) + (l.z - k.pos.z) * -Math.cos(k.ry) > 0; return cellDef(m, hall, id).panels.map((n) => P.marker(n)).sort((a, b) => a.pos.distanceTo(l) + (faces(a) ? 0 : 99) - b.pos.distanceTo(l) - (faces(b) ? 0 : 99))[0]; };
/** Objective: the rip panel of one cell. */
export const aimPanel = (m, hall, id, text) => m.aim(text, [hall, panelOf(m, hall, id).pos.toArray()], { kind: 'mark', label: 'Rip panel', cell: id });
/** The cell whose lane has one of these robots in it and not the player, and whose panel can be shot from here, or null. */
const laneOver = (m, hall, tags) => {
  const P = m.ctx.convoy.get(hall), l = m.local(hall).clone(); let best = null, bd = 34; for (const d of P.def.cells) { if (d.kind === 'flank' || d.kind === 'riser' || !ripe(m, hall, d.id)) continue; const k = panelOf(m, hall, d.id), s = k.pos.distanceTo(l); if (s > bd || (l.x - k.pos.x) * -Math.sin(k.ry) + (l.z - k.pos.z) * -Math.cos(k.ry) < 0.2) continue;
    for (const e of m.ctx.enemies.alive ?? []) if (tags.includes(e.tag) && e.platform === P && !e.held && e.root && inLane(d, P.toLocal(_q.setFromMatrixPosition(e.root.matrixWorld), _q))) { best = d.id; bd = s; break; } } return best;
};
/** Objective: a fight. While somebody of these waves stands where a jet would blow the marker sits on its panel, otherwise there is only the text. Runs until it is cancelled. */
export function* laneGuide(m, hall, text, tags, drop = 'Blow them off the walk') { m.aim(text); for (;;) { const id = laneOver(m, hall, tags); if (id) { aimPanel(m, hall, id, drop); m.hints.offer('panel', { seconds: 6 }); const end = m.now + 1; yield () => !ripe(m, hall, id) || (m.now > end && laneOver(m, hall, tags) !== id); m.aim(text); } yield 0.15; } }
/** A fight with that marker, until `done()`. away: see keep(). */
export function* fight(m, hall, text, tags, done, { drop, away = null } = {}) { yield* keep(m, away, done, () => laneGuide(m, hall, text, tags, drop)); m.hints.drop('panel'); m.aim(''); }
/** Run a guide until `done()`. away: {is(), back(over)}: whoever is somewhere they can not go on from (across the gap again, down from a gallery) is shown the way back meanwhile. */
export function* keep(m, away, done, guide) { while (!done()) { const g = m.go(guide(), 'guide'); yield () => done() || (away && !lost(m) && away.is()); g.cancel(); if (!done()) yield* m.race({ done, back: away.back() }); } }
/** Crew that stands where a jet will blow and has noticed nothing. */
export const crewIn = (m, tag, hall, prefix, { n = 4, ry = 0, unseen = 0 } = {}) => m.wave(tag, hall, Array.from({ length: n }, (_, i) => ['drudge', `${prefix}_${i + 1}`, { ry, doze: 'deep', unseen, min: i === 3 ? 1 : 0 }]));
/** The first shot at a crew like that: until the cell has blown, they are gone, or it has taken too long. Then whoever is left wakes up. */
export function* gift(m, hall, id, tag, text, { wait = 60, over = () => false, away = null } = {}) {
  const gone = m.cleared(tag), blown = () => { const s = m.cell(hall, id)?.state; return s === 'slack' || s === 'filling'; }; yield* m.race({ gone, over, blown: fight(m, hall, text, [tag], () => gone() || blown(), { drop: text, away }), wait }); if (!gone()) { m.spawns.rouse(tag); m._try(() => m.ctx.enemies.alert?.(), 'alert'); }
}

/** Beside the lane of a cell, on the side its panel is seen from; on the other one where the cell itself fills that side (the marker of `k3` lay inside it, and whoever followed it stood in the jet for good). */
export const aside = (m, hall, id) => { const d = cellDef(m, hall, id), k = panelOf(m, hall, id), [, z0, , z1] = d.lane.rect, B = d.box, sides = [z1 + 1.2, z0 - 1.2]; if (!(k.pos.z > z1 || Math.abs(k.pos.z - z1) < Math.abs(k.pos.z - z0))) sides.reverse(); return [k.pos.x, d.lane.y0 + 0.6, sides.find((z) => !(B && k.pos.x > B[0] && k.pos.x < B[3] && z > B[2] && z < B[5])) ?? sides[0]]; };
/**
 * Objective: through (or over) a cell that is in the way, or up the netting of one. First the marker sits on the panel, then on the far side for as long as it hangs slack; when it has filled again, on the panel again. `over()` ends it.
 * to: where one is then. net: the foot of the netting. goal.ride tells the test bots about the netting.
 */
export function* pass(m, hall, id, { vent, go, to, over, net = null }) {
  if (over()) return; const state = () => m.cell(hall, id)?.state ?? 'slack', open = () => state() === 'slack', ride = net && { net: id, on: net, to };
  const g = m.go(function* () {
    for (;;) {
      if (state() === 'full') { const at = ripe(m, hall, id); if (at) { aimPanel(m, hall, id, vent); m.hints.offer('panel', { seconds: 12 }); } else m.aim('Get out of its way', [hall, aside(m, hall, id)]); yield () => state() !== 'full' || ripe(m, hall, id) !== at; continue; }
      if (open()) { m.hints.drop('panel'); m.aim(go, [hall, to], ride ? { ride } : {}); if (net) m.hints.offer('net', { seconds: 12 }); yield () => !open(); continue; } m.aim(state() === 'filling' ? 'Wait for it to fill' : 'Wait for it to sag'); const s = state(); yield () => state() !== s;
    }
  }, 'cell guide');
  yield () => !lost(m) && over(); g.cancel(); m.hints.drop('panel'); m.hints.drop('net');
}
/** Objective: up on the jet of a riser. The marker sits on the grating until the player stands on it, then on the panel, then where one comes down. */
export function* rise(m, hall, id, { to, over }) {
  if (over()) return; const d = cellDef(m, hall, id), [x0, z0, x1, z1] = d.lane.rect, foot = [(x0 + x1) / 2, d.lane.y0 + 0.3, (z0 + z1) / 2], state = () => m.cell(hall, id)?.state ?? 'venting', ride = { riser: id, on: foot, to }, on = () => { const l = m.local(hall); return l.x > x0 + 0.2 && l.x < x1 - 0.2 && l.z > z0 + 0.2 && l.z < z1 - 0.2; };
  const what = () => (state() === 'full' ? (on() ? 'shoot' : 'stand') : state() === 'warn' || state() === 'venting' ? 'ride' : 'wait');
  const g = m.go(function* () { for (;;) { const w = what(); if (w === 'shoot') aimPanel(m, hall, id, 'Now shoot the panel'); else if (w === 'stand') { m.aim('Stand on the grating', [hall, foot], { ride }); m.hints.offer('riser', { seconds: 20 }); } else if (w === 'ride') m.aim('Ride it to the gallery', [hall, to], { ride }); else m.aim('Wait for the gas', [hall, foot], { ride }); yield () => what() !== w; } }, 'riser guide');
  yield () => !lost(m) && over(); g.cancel(); m.hints.drop('riser');
}

// ── the way on
/** Through the gate of a section into the next. It opens when the player stands before it and looks at it; whoever waits on the other side (`ahead`) takes their places at that moment. */
export function* goThrough(m, from, to, text, { ahead = null, away = null } = {}) {
  const gate = `gate_${from}`, G = m.ctx.convoy.get(from).marker(gate).pos, near = () => !lost(m) && m.on(from)() && m.local(from).distanceTo(G) < 4.6, facing = () => m.ctx.player.forward.z < -0.25;
  yield* keep(m, away, near, function* () { m.aim(text, [from, gate]); yield () => false; }); yield* m.until(facing, 3); ahead?.(); m.door(from, DOOR[from], true, 1.6); yield* keep(m, away, m.on(to), function* () { m.aim(text, [to, `cp_${to}`]); yield () => false; });
}
/** Shut the gate behind the player once they are well inside. Then nobody can see the skiff go either. */
export const shutUp = (m, from, to) => m.go(function* () { yield () => !lost(m) && m.on(to)() && m.local(to).z < m.ctx.convoy.get(to).size[2] / 2 - 3.6; m.door(from, DOOR[from], false, 1.4); yield 1.6; if (from === 'stern' && boat(m).state === 'docked') boat(m).hide(); }, 'gate behind');
/** Something to go on with between two waves: [kind, x, z] on level n. */
export const supplies = (m, hall, n, list) => { for (const [kind, x, z] of list) m._try(() => m.ctx.weapons.pickups?.spawn?.({ kind, platform: hall, pos: m.ctx.convoy.get(hall).toWorld(new Vector3(x, lv(n) + 0.5, z)) }), 'pickup'); };
