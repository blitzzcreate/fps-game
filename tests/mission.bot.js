// A bot that plays the campaign without a screen: it kills what is spawned, goes where the objective marker points and uses what it finds.
import { Vector3 } from 'three';
const _v = new Vector3();
/** Hurt Foreman the way the guns would: shells into the pods, a harpoon into the joint, the lance into the open furnace. */
export function hurtBoss(ctx) {
  const B = ctx.boss, T = B.targets; if (!B.active || !T) return; const hit = (t, weapon, amount, part) => { const hb = t.hitboxes.find((h) => h.part === part) ?? t.hitboxes[0]; ctx.combat.damage(t, { amount, weapon, point: t.aimPoint(new Vector3()), normal: new Vector3(1, 0, 0), dir: new Vector3(-1, 0, 0), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: weapon }); };
  if (B.phase === 1) { const t = T.pod_l.alive ? T.pod_l : T.pod_r; if (t.alive) hit(t, 'shell', 160, 'body'); } else if (B.phase === 2 && T.joint.alive && ctx.player.body.platform?.id === 'outrider_c') hit(T.joint, 'harpoon', 60); else if (B.phase === 3 && T.furnace.alive && B.rig.doors.x > 0.6 && !B.lanced) hit(T.furnace, 'lance', 1000);
}
/** Hurt the Auditor wherever she can be hurt right now. */
export function hurtAuditor(ctx) {
  const A = ctx.auditor; if (!A?.active || A.dying || !A.targets) return; for (const n of A.targetParts ?? []) { const t = A.targets[n]; if (!t?.alive) continue; const hb = t.hitboxes.find((h) => h.zone === 'core' || h.part === 'ram') ?? t.hitboxes[0]; ctx.combat.damage(t, { amount: 90, weapon: 'longbow', point: t.aimPoint(new Vector3()), normal: new Vector3(0, 0, 1), dir: new Vector3(0, 0, -1), zone: hb.zone, hitbox: hb, team: 'player', type: 'bullet', source: 'longbow' }); return; }
}
const killRaider = (ctx) => { const R = ctx.turrets.raiders, l = R?.list ?? []; const r = l.find((x) => x.alive !== false && !x.dead); if (r) { if (R.kill) R.kill(r); else if (r.target?.onDamage) ctx.combat.damage(r.target, { amount: 9999, weapon: 'battery', point: r.target.aimPoint?.(new Vector3()) ?? new Vector3(), dir: new Vector3(-1, 0, 0), zone: 'body', team: 'player', type: 'bullet' }); } };
/**
 * opts: seconds (time limit, simulated), dt, dieIn: Set of beat ids in which to die once, skip: skip cutscenes, stuck: seconds on one objective that count as a soft lock,
 * kill(g, enemy) to override how enemies die, each(g, t) every tick.
 * Returns {ok, why, log:[{t, beat, checkpoint, objective}], deaths, seconds}
 */
export function playBot(g, { seconds = 1500, dt = 1 / 30, dieIn = new Set(), skip = true, stuck = 130, each = null, killEvery = 0.45, idle = 0.6, until = null } = {}) {
  const { ctx } = g, m = ctx.mission, log = []; let t = 0, last = '', since = 0, beat = '', beatT = 0, killT = 0, actT = 0, deadT = 0, deaths = 0; const died = new Set();
  while (t < seconds) {
    ctx.player.god = (!!ctx.boss.active || !!ctx.auditor?.active) && !(dieIn.has(m.beat) && !died.has(m.beat)); // the bot never dodges, and the bosses do not miss
    g.step(1, dt); t += dt; each?.(g, t); if (g.state === 'victory') return { ok: true, log, deaths, seconds: t }; if (until?.(g)) return { ok: true, log, deaths, seconds: t };
    if (g.state === 'dead') { deadT += dt; if (deadT > 1.2) { deadT = 0; deaths++; g.respawn(); since = t; } continue; }
    if (g.cinematic) { since = t; if (skip && ctx.time.frame % 20 === 0) m.skip(); continue; }
    const key = `${m.beat}|${m.objective}|${m.goal?.platform ?? ''}|${ctx.enemies.alive.length}|${ctx.turrets.raiders?.alive ?? 0}|${Math.round((ctx.boss.health ?? 1) * 20)}|${Math.round((ctx.auditor?.health ?? 1) * 20)}`; if (key !== last) { last = key; since = t; log.push({ t: +t.toFixed(1), beat: m.beat, cp: m.checkpoint, objective: m.objective, goal: m.goal?.platform ?? null }); } if (t - since > stuck) return { ok: false, why: `stuck ${stuck}s at ${key}`, log, deaths, seconds: t };
    if (m.beat !== beat) { beat = m.beat; beatT = t; } if (dieIn.has(beat) && !died.has(beat) && t - beatT > 0.25) { died.add(m.beat); for (let i = 0; i < 40 && ctx.player.alive; i++) { ctx.player.invuln = 0; ctx.player.damage(9999, { type: 'bullet', lethal: true }); } continue; }
    if ((killT += dt) > killEvery) { killT = 0; const e = ctx.enemies.alive[0]; if (e) ctx.enemies.kill(e, { type: 'bullet', weapon: 'kestrel', team: 'player', zone: 'body' }); killRaider(ctx); hurtBoss(ctx); hurtAuditor(ctx); }
    if ((actT += dt) > idle) { actT = 0; const q = m.goal; if (q) { if (q.use && (q.kind === 'use' || q.kind === 'take')) q.use(); else { const P = ctx.convoy.get(q.platform); if (P.enabled) { if (ctx.player.mounted && q.kind !== 'leap') continue; ctx.player.dismount?.(); ctx.player.teleport(P.toWorld(_v.copy(q.pos).setY(q.pos.y + 0.05)), 0, 0); } } } }
  }
  return { ok: false, why: `time limit in ${last}`, log, deaths, seconds: t };
}
