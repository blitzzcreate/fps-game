// A bot that plays the campaign without a screen: it kills what is spawned, goes where the objective marker points and uses what it finds.
import { Vector3 } from 'three'; import { hurtLift } from './mission.lodestar.js';
const _v = new Vector3();
/** How far the player is from a landing of the skiff. */ const P7 = (ctx, dock) => { const P = ctx.convoy.trainCars(7).find((x) => x.markers.has(dock)); return P.markerWorld(dock).distanceTo(ctx.player.body.pos); };
/** Hurt Foreman the way the guns would: shells into the pods, a harpoon into the joint, the lance into the open furnace. */
export function hurtBoss(ctx) {
  const B = ctx.boss, T = B.targets; if (!B.active || !T) return; const hit = (t, weapon, amount, part) => { const hb = t.hitboxes.find((h) => h.part === part) ?? t.hitboxes[0]; ctx.combat.damage(t, { amount, weapon, point: t.aimPoint(new Vector3()), normal: new Vector3(1, 0, 0), dir: new Vector3(-1, 0, 0), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: weapon }); };
  if (B.phase === 1) { const t = T.pod_l.alive ? T.pod_l : T.pod_r; if (t.alive) hit(t, 'shell', 160, 'body'); } else if (B.phase === 2 && T.joint.alive && ctx.player.body.platform?.id === 'outrider_c') hit(T.joint, 'harpoon', 60); else if (B.phase === 3 && T.furnace.alive && B.rig.doors.x > 0.6 && !B.lanced) hit(T.furnace, 'lance', 1000);
}
/** Hurt the Auditor wherever she can be hurt right now. */
export function hurtAuditor(ctx) {
  const A = ctx.auditor; if (!A?.active || A.dying || !A.targets) return; for (const n of A.targetParts ?? []) { const t = A.targets[n]; if (!t?.alive) continue; const hb = t.hitboxes.find((h) => h.zone === 'core' || h.part === 'ram') ?? t.hitboxes[0]; ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' }); return; }
}
/** Hurt Dispatch wherever it can be hurt right now: relays and feeders only take damage while their covers are open, and only one of them opens at a time. */
export function hurtDispatch(ctx) {
  const D = ctx.dispatch; if (!D?.active || D.dying || !D.targets) return; const open = (n) => (/^relay_/.test(n) ? D.relays?.[n.slice(6)] : /^feeder_/.test(n) ? D.feeders?.[n.slice(7)] : null); const live = (D.targetParts ?? []).filter((n) => D.targets[n]?.alive), n = live.find((k) => !open(k) || open(k).open > 0); if (!n) return;
  const t = D.targets[n], hb = t.hitboxes.find((h) => h.zone === 'core' && h.enabled !== false) ?? t.hitboxes.find((h) => h.enabled !== false) ?? t.hitboxes[0]; ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' });
}
/** Hurt the Paymaster wherever it can be hurt right now: a part that is covered takes nothing, so every living one is tried in turn. */
export function hurtPaymaster(ctx) {
  const B = ctx.paymaster; if (!B?.active || B.dying || !B.targets) return; const open = [...(B.targetParts ?? [])].filter((n) => B.targets[n]?.alive);
  for (const n of open) { const t = B.targets[n], hb = t.hitboxes.find((h) => h.zone === 'core' && h.enabled !== false) ?? t.hitboxes.find((h) => h.enabled !== false) ?? t.hitboxes[0]; const res = ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' }); if (res.dealt > 0 && !res.blocked) return; }
  // Nothing gives: then a load of salt, as the design wants it.
  const b = ctx.convoyArt.ropeway?.buckets.find((x) => x.full && x.state === 'riding' && B.center && Math.hypot(x.pos.x - B.center.x, x.pos.z - B.center.z) < 1.6); if (b) ctx.convoyArt.ropeway.release(b, 'player');
}
/** Hurt the Chairman wherever he can be hurt right now, like the Paymaster; if nothing gives, a car comes down: on a governor, on a hand, or in front of him. */
export function hurtChairman(ctx) {
  const B = ctx.chairman; if (!B?.active || B.dying || !B.targets) return;
  for (const n of [...(B.targetParts ?? [])]) { const t = B.targets[n]; if (!t?.alive) continue; const hb = t.hitboxes.find((h) => h.zone === 'core' && h.enabled !== false) ?? t.hitboxes.find((h) => h.enabled !== false) ?? t.hitboxes[0]; const res = ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' }); if (res.dealt > 0 && !res.blocked) return; }
  const H = ctx.convoyArt.hoists; for (const h of H?.list ?? []) if (h.platform === 'boardroom' && h.car && (h.car.state === 'riding' || h.car.state === 'dwell') && H.release(h.car, 'player')) return;
}
/** Hurt Number One wherever it can be hurt right now; if nothing gives, a roof comes down: on a pump that is left, or the king prop's on the drum. */
export function hurtNumberOne(ctx) {
  const B = ctx.numberone; if (!B?.active || B.dying || !B.targets) return;
  for (const n of [...(B.targetParts ?? [])]) { const t = B.targets[n]; if (!t?.alive) continue; const hb = t.hitboxes.find((h) => h.zone === 'core' && h.enabled !== false) ?? t.hitboxes.find((h) => h.enabled !== false) ?? t.hitboxes[0]; const res = ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' }); if (res.dealt > 0 && !res.blocked) return; }
  if (B.phase === 2 || B.staggered) return; for (const b of B.phase === 1 ? ['p1', 'p2', 'p3'] : ['k']) if (ctx.convoyArt.props?.release('face', b, 'player')) return;
}
/** Hurt the Underwriter wherever it can be hurt right now; if nothing gives, the gas goes out of a cell: on a side that still has a pan, beside a door that is left, or across the head. */
export function hurtUnderwriter(ctx) {
  const B = ctx.underwriter; if (!B?.active || B.dying || !B.targets) return;
  for (const n of [...(B.targetParts ?? [])]) { const t = B.targets[n]; if (!t?.alive) continue; const hb = t.hitboxes.find((h) => h.zone === 'core' && h.enabled !== false) ?? t.hitboxes.find((h) => h.enabled !== false) ?? t.hitboxes[0]; const res = ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' }); if (res.dealt > 0 && !res.blocked) return; }
  if (B.staggered || (B.phase === 2 && !ctx.convoy.skiff.aboard)) return; for (const c of { 1: ['c1', 'c2', 'c3', 'c4'], 2: ['h1', 'h2', 'h3', 'h4'], 3: ['c3', 'c4'] }[B.phase] ?? []) if (ctx.convoyArt.cells?.vent('bow', c, 'player')) return;
}
/** Hurt the Receiver wherever it can be hurt right now; if nothing gives, the basin runs out, or the ballast tank does. */
export function hurtReceiver(ctx) {
  const B = ctx.receiver; if (!B?.active || B.dying) return; const list = (B.targetParts ?? []).map((n) => (typeof n === 'string' ? B.targets?.[n] : n)).filter((t) => t?.alive && t.hitboxes);
  for (const t of list) { const hb = t.hitboxes.find((h) => h.zone === 'core' && h.enabled !== false) ?? t.hitboxes.find((h) => h.enabled !== false) ?? t.hitboxes[0]; const res = ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' }); if (res.dealt > 0 && !res.blocked) return; }
  if (B.phase === 1) ctx.convoyArt.gates?.open('harbour', 'h_sea', 'player');
}
/** Hurt the Trustee wherever it can be hurt right now; if nothing gives, salt comes down in its way or on a coil, or somebody finds the plate on its side. */
export function hurtTrustee(ctx) {
  const B = ctx.trustee; if (!B?.active || B.dying) return; const list = (B.targetParts ?? []).map((n) => (typeof n === 'string' ? B.targets?.[n] : n)).filter((t) => t?.alive && t.hitboxes), hit = (t, team = 'player') => { const hb = t.hitboxes.find((h) => h.zone === 'core' && h.enabled !== false) ?? t.hitboxes.find((h) => h.enabled !== false) ?? t.hitboxes[0]; return ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint?.(new Vector3()) ?? new Vector3(), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team, type: 'bullet', source: 'longbow' }); };
  for (const t of list) { const res = hit(t); if (res.dealt > 0 && !res.blocked) return; } if (B.staggered) return; const P = ctx.convoy.get('pond'), H = ctx.convoyArt.hoppers, full = (H?.list ?? []).filter((h) => h.platform === 'pond' && h.state === 'full' && !h.locked);
  if (B.phase === 1) { const c = P.toLocal(B.center.clone(), new Vector3()), h = full.sort((a, b) => Math.hypot(a.fall[0] - c.x, a.fall[1] - c.z) - Math.hypot(b.fall[0] - c.x, b.fall[1] - c.z))[0]; if (h) H.drop('pond', h.id, 'player'); }
  else if (B.phase === 2) { for (const n of ['coil_1', 'coil_2', 'coil_3']) { if (!list.some((t) => (t.name ?? t.id) === n)) continue; const w = B.rig.at(n, new Vector3()), l = w && P.toLocal(w, new Vector3()), h = l && full.find((q) => Math.hypot(q.fall[0] - l.x, q.fall[1] - l.z) < 1.3); if (h) { H.drop('pond', h.id, 'player'); return; } } }
  else { const plate = [...ctx.combat.targets].find((t) => t.root?.name === 'defrost'); if (plate) hit(plate); }
}
/** Hurt the Charge wherever it can be hurt right now; if nothing gives, a bar goes live under it (wetting what is dry first), or somebody finds the plate on its flank. */
export function hurtCharge(ctx) {
  const B = ctx.charge; if (!B?.active || B.dying) return; const list = (B.targetParts ?? []).map((n) => (typeof n === 'string' ? B.targets?.[n] : n)).filter((t) => t?.alive && t.hitboxes), hit = (t) => { const hb = t.hitboxes.find((h) => h.zone === 'core' && h.enabled !== false) ?? t.hitboxes.find((h) => h.enabled !== false) ?? t.hitboxes[0]; return ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint?.(new Vector3()) ?? new Vector3(), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' }); };
  for (const t of list) { const res = hit(t); if (res.dealt > 0 && !res.blocked) return; } if (B.staggered) return; const P = ctx.convoy.get('beds'), A = ctx.convoyArt, D = P.def, I = ctx.physics.current;
  if (B.phase === 3) { const plate = [...ctx.combat.targets].find((t) => /^link_/.test(t.root?.name ?? '') || t.link); if (plate) hit(plate); return; }
  const over = (w) => { const l = w && P.toLocal(w, new Vector3()); return l && D.pans.find((p) => l.x > p.box[0] && l.x < p.box[2] && l.z > p.box[1] && l.z < p.box[3])?.id; }, want = new Set(B.phase === 1 ? [1, 2, 3, 4].map((i) => over(B.rig.at(`chain_${i}`, new Vector3()))) : [1, 2, 3].filter((i) => list.some((t) => (t.name ?? t.id) === `tier_${i}`)).map((i) => P.marker(`tier_${i}`).pan)); want.add(B.phase === 1 ? over(B.center) : null);
  for (const b of D.bars) if (b.pans.some((p) => want.has(p) && I.pan('beds', p).state === 'wet') && A.bars.fire('beds', b.id, 'player')) return; for (const w of D.pipes) if (want.has(w.pan) && A.pipes.open('beds', w.id, 'player')) return;
}
/** Hurt the Crown wherever it can be hurt right now; if nothing gives, a spout runs over it (or beside it), or somebody finds one of the plates by the altar. */
export function hurtCrown(ctx) {
  const B = ctx.crown; if (!B?.active || B.dying) return; const list = (B.targetParts ?? []).filter((t) => t?.alive && t.hitboxes), hit = (t) => { const hb = t.hitboxes.find((h) => h.zone === 'core' && h.enabled !== false) ?? t.hitboxes.find((h) => h.enabled !== false) ?? t.hitboxes[0]; return ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint?.(new Vector3()) ?? new Vector3(), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' }); };
  for (const t of list) { const res = hit(t); if (res.dealt > 0 && !res.blocked) return; } if (B.staggered) return; const P = ctx.convoy.get('crossing'), S = ctx.convoyArt.spouts;
  if (B.phase === 3) { const plate = [...ctx.combat.targets].find((t) => /^dais_/.test(t.root?.name ?? '') || t.dais); if (plate) hit(plate); return; }
  const c = P.toLocal(B.center.clone(), new Vector3()), g = P.def.spouts.filter((q) => S.get('crossing', q.id)?.state === 'ready' && !S.get('crossing', q.id).locked).sort((a, b) => Math.hypot(a.ring[0] - c.x, a.ring[1] - c.z) - Math.hypot(b.ring[0] - c.x, b.ring[1] - c.z))[0]; if (g && (B.standin || Math.hypot(g.ring[0] - c.x, g.ring[1] - c.z) < 8)) S.run('crossing', g.id, 'player');
}
/** Where a wall of the Lodestar leads to: the bot does not walk up it, nor climb the rungs. */ const top = (P, { to }) => (typeof to === 'string' ? P.marker(to === 'way_gap' ? 'way_fore' : to).pos : new Vector3(...to).setZ(to[2] - 1.4));
const killRaider = (ctx) => { const R = ctx.turrets.raiders, l = R?.list ?? []; const r = l.find((x) => x.alive !== false && !x.dead); if (r) { if (R.kill) R.kill(r); else if (r.target?.onDamage) ctx.combat.damage(r.target, { amount: 9999, weapon: 'battery', point: r.target.aimPoint?.(new Vector3()) ?? new Vector3(), dir: new Vector3(-1, 0, 0), zone: 'body', team: 'player', type: 'bullet' }); } };
/**
 * opts: seconds (time limit, simulated), dt, dieIn: Set of beat ids in which to die once, skip: skip cutscenes, stuck: seconds on one objective that count as a soft lock,
 * kill(g, enemy) to override how enemies die, each(g, t) every tick.
 * Returns {ok, why, log:[{t, beat, checkpoint, objective}], deaths, seconds}
 */
export function playBot(g, { seconds = 6000 /* eleven parts with every cutscene watched take about 5400 */, dt = 1 / 30, dieIn = new Set(), skip = true, stuck = 130, each = null, killEvery = 0.45, idle = 0.6, until = null, /** false: it shoots no round plate on the Lodestar and takes the rungs. */ coils = true } = {}) {
  const { ctx } = g, m = ctx.mission, log = []; let t = 0, last = '', since = 0, beat = '', beatT = 0, killT = 0, actT = 0, deadT = 0, deaths = 0; const died = new Set();
  while (t < seconds) {
    ctx.player.god = (!!ctx.boss.active || !!ctx.auditor?.active || !!ctx.dispatch?.active || !!ctx.paymaster?.active || !!ctx.chairman?.active || !!ctx.numberone?.active || !!ctx.underwriter?.active || !!ctx.receiver?.active || !!ctx.trustee?.active || !!ctx.charge?.active || !!ctx.crown?.active || !!ctx.lift?.active || (ctx.convoy.train >= 3 /* nor does it look out for wagons, or for steam */)) && !(dieIn.has(m.beat) && !died.has(m.beat)); // the bot never dodges, and the bosses do not miss
    g.step(1, dt); t += dt; each?.(g, t); if (g.state === 'victory') return { ok: true, log, deaths, seconds: t }; if (until?.(g)) return { ok: true, log, deaths, seconds: t };
    if (g.state === 'dead') { deadT += dt; if (deadT > 1.2) { deadT = 0; deaths++; g.respawn(); since = t; } continue; }
    if (g.cinematic) { since = t; if (skip && ctx.time.frame % 20 === 0) m.skip(); continue; }
    const key = `${m.beat}|${m.objective}|${m.goal?.platform ?? ''}|${ctx.enemies.alive.length}|${ctx.turrets.raiders?.alive ?? 0}|${Math.round((ctx.boss.health ?? 1) * 20)}|${Math.round((ctx.auditor?.health ?? 1) * 20)}|${Math.round((ctx.dispatch?.health ?? 1) * 20)}|${Math.round((ctx.paymaster?.health ?? 1) * 20)}|${Math.round((ctx.chairman?.health ?? 1) * 20)}|${ctx.chairman?.targetParts?.length ?? 0}|${Math.round((ctx.numberone?.health ?? 1) * 20)}|${ctx.numberone?.targetParts?.length ?? 0}|${Math.round((ctx.underwriter?.health ?? 1) * 20)}|${ctx.underwriter?.targetParts?.length ?? 0}|${Math.round((ctx.receiver?.health ?? 1) * 20)}|${Math.round((ctx.trustee?.health ?? 1) * 20)}|${Math.round((ctx.charge?.health ?? 1) * 20)}|${Math.round((ctx.crown?.health ?? 1) * 20)}|${Math.round((ctx.lift?.health ?? 1) * 20)}|${ctx.convoy.train === 12 ? ctx.convoyArt.coils.list.map((c) => c.state[0] + c.state[1]).join('') : ''}|${ctx.convoy.train === 11 ? ctx.convoyArt.spouts.list.map((p) => p.state[0]).join('') : ''}|${ctx.convoy.train === 10 ? ctx.convoyArt.pans.list.map((p) => p.state[0]).join('') : ''}|${ctx.convoy.train === 9 ? ctx.convoyArt.sheets.list.map((s) => s.state[0]).join('') : ''}|${ctx.convoy.train === 8 ? ctx.convoyArt.pounds.list.map((p) => p.state[0]).join('') : ''}|${ctx.convoy.train === 7 ? `${ctx.convoy.skiff.state} ${ctx.convoy.skiff.hold}` : ''}`; if (key !== last) { last = key; since = t; log.push({ t: +t.toFixed(1), beat: m.beat, cp: m.checkpoint, objective: m.objective, goal: m.goal?.platform ?? null }); } if (t - since > stuck) return { ok: false, why: `stuck ${stuck}s at ${key}`, log, deaths, seconds: t };
    if (m.beat !== beat) { beat = m.beat; beatT = t; } if (dieIn.has(beat) && !died.has(beat) && t - beatT > 0.25) { died.add(m.beat); for (let i = 0; i < 40 && ctx.player.alive; i++) { ctx.player.invuln = 0; ctx.player.damage(9999, { type: 'bullet', lethal: true }); } continue; }
    if ((killT += dt) > killEvery) { killT = 0; const e = ctx.enemies.alive[0]; if (e) ctx.enemies.kill(e, { type: 'bullet', weapon: 'kestrel', team: 'player', zone: 'body' }); killRaider(ctx); hurtBoss(ctx); hurtAuditor(ctx); hurtDispatch(ctx); hurtPaymaster(ctx); hurtChairman(ctx); hurtNumberOne(ctx); hurtUnderwriter(ctx); hurtReceiver(ctx); hurtTrustee(ctx); hurtCharge(ctx); hurtCrown(ctx); hurtLift(ctx); }
    if ((actT += dt) > idle) { actT = 0; const q = ctx.player.overboard ? null : m.goal, S = ctx.convoy.skiff, way = q?.ride?.skiff ? q.ride : null, here = way?.on && S.state === 'docked' && S.station === way.on.slice(5); if (way && (S.state === 'crossing' || S.state === 'flying' || (here && (S.aboard || P7(ctx, way.on) < 9)))) { /* over the gap: onto her deck, and then it holds still until she has put in */ if (here && !S.aboard) ctx.player.teleport(S.platform.toWorld(new Vector3(0, 0.03, 0.8)), 0, 0); } else if (q) { if (q.use && (q.kind === 'use' || q.kind === 'take')) q.use(); else if (q.kind === 'mark' && !(q.walk && !coils)) { if (q.cell && !ctx.underwriter?.active) ctx.convoyArt.cells?.vent(q.platform, q.cell, 'player'); if (q.gate && !ctx.receiver?.active) ctx.convoyArt.gates?.open(q.platform, q.gate, 'player'); if (!ctx.trustee?.active) { if (q.cold) ctx.convoyArt.colds?.open(q.platform, q.cold, 'player'); if (q.salt) ctx.convoyArt.hoppers?.drop(q.platform, q.salt, 'player'); } if (!ctx.charge?.active) { if (q.breaker) ctx.convoyArt.bars?.fire(q.platform, q.breaker, 'player'); if (q.pipe) ctx.convoyArt.pipes?.open(q.platform, q.pipe, 'player'); } if (!ctx.crown?.active) { if (q.spout) ctx.convoyArt.spouts?.run(q.platform, q.spout, 'player'); if (q.awning) ctx.convoyArt.awnings?.drop(q.platform, q.awning, 'player'); } if (!ctx.lift?.active) { if (q.coil && coils) ctx.convoyArt.coils?.fire(q.platform, q.coil, 'player'); if (q.cut) ctx.convoyArt.coils?.cut(q.platform, q.cut, 'player'); } if (q.roof && !ctx.numberone?.active) ctx.convoyArt.props?.release(q.platform, q.roof, 'player'); /* it shoots every plate it is shown */ } else { const P = ctx.convoy.get(q.platform); if (P.enabled) { if (ctx.player.mounted && q.kind !== 'leap') continue; ctx.player.dismount?.(); const at = q.walk ? top(P, q.walk) : q.ride?.off && !q.ride.barge && P.toLocal(ctx.player.body.pos, new Vector3()).distanceTo(q.pos) < 2 ? P.marker(q.ride.off).pos : q.pos /* the bot does not wait for a bucket or a hoist: from where one gets on to where one gets off */; ctx.player.teleport(P.toWorld(_v.copy(at).setY(at.y + 0.05)), 0, 0); /* nor does it climb a fall: the marker sits on the bench */ } } } }
  }
  return { ok: false, why: `time limit in ${last}`, log, deaths, seconds: t };
}

/** Let promises that are due (the pick of an upgrade) settle between two ticks. */
export const settle = async () => { for (let i = 0; i < 4; i++) await null; };
/**
 * Play the Night Shift by killing what is spawned. Start it first (g.startRun()). Stops after `rounds` cleared rounds, at a death, or at `until`.
 * kill: false leaves the robots alone. Returns {ok, why, seconds, log: [{round, car, kind, waves, spawned, train, biome, weather, seconds}]}.
 */
export async function playShift(g, { rounds = 12, seconds = 3000, dt = 1 / 30, killEvery = 0.3, kill = true, god = true, each = null, until = null, stuck = 200 } = {}) {
  const { ctx } = g, m = ctx.mission, log = []; let t = 0, killT = 0, cur = null, cleared = 0, since = 0, last = ''; const start = ({ round, car, kind }, waves = 0) => { const e = ctx.environment; log.push((cur = { round, car, kind, waves, spawned: {}, train: ctx.convoy.train, biome: e.biome, weather: e.weather, from: t, seconds: 0 })); };
  if (m.run.active) { start(m.run, 1); for (const e of ctx.enemies.alive) if (e.mode !== 'wait') cur.spawned[e.type] = (cur.spawned[e.type] ?? 0) + 1; } /* the first shift begins inside startRun() */ const offs = [
    ctx.events.on('shift:start', (p) => start(p)), ctx.events.on('shift:wave', () => { cur.waves++; }),
    ctx.events.on('enemy:spawn', ({ enemy }) => { if (cur) cur.spawned[enemy.type] = (cur.spawned[enemy.type] ?? 0) + 1; }), ctx.events.on('shift:clear', (p) => { cur.seconds = t - cur.from; cur.bonus = p.bonus; cleared++; })];
  try {
    while (t < seconds) {
      ctx.player.god = god; if (god) ctx.player.health = Math.max(ctx.player.health, 60); g.step(1, dt); t += dt; await settle(); each?.(g, t); if (until?.(g)) return { ok: true, log, seconds: t }; if (g.state === 'dead') return { ok: false, why: 'dead', log, seconds: t }; if (cleared >= rounds) return { ok: true, log, seconds: t };
      const key = `${m.run.round}|${ctx.enemies.alive.length}|${m.shift.queue.length}|${m.run.kills}`; if (key !== last) { last = key; since = t; } if (t - since > stuck) return { ok: false, why: `stuck at ${key}`, log, seconds: t };
      if (kill && (killT += dt) > killEvery) { killT = 0; const e = ctx.enemies.alive[0]; if (e) ctx.enemies.kill(e, { type: 'bullet', weapon: 'kestrel', team: 'player', zone: 'body' }); }
    }
    return { ok: false, why: `time limit at ${last}`, log, seconds: t };
  } finally { for (const f of offs) f(); }
}
