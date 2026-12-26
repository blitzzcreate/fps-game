// The upgrades of the Night Shift: which are held, what they do to the numbers of other modules (mod), and the ones that act.
// Everything that hurts is queued and done in update(), after the weapons and robots of the tick: no upgrade ever runs inside another's event.
// Only in run mode: in the campaign add() does nothing, so every number is what it was.
import { Vector3 } from 'three';
import { DEFS, N, STIM, tierWeights } from './defs.js';

const _v = new Vector3(), _w = new Vector3(), _d = new Vector3(), UP = new Vector3(0, 1, 0), BURN_EVERY = 0.35;

export function create(ctx) {
  const byId = new Map(DEFS.map((d) => [d.id, d])), list = [], count = Object.create(null), table = new Map(), off = [];
  /** Blows, arcs and bangs waiting for their moment: {t, run()}. */ let queue = [];
  /** target -> {left, dps, acc, depth} */ const fires = new Map();
  let stim = 0, wind = false, dashed = new Set(), wasDashing = false, slideT = -1, landCd = 0, expenseCd = 0, hang = 0, arced = true, paid = true, /** how many links of a chain led to what is happening now */ depth = 0;
  /** gun -> part of a round that has trickled back */ const trickle = {};
  const n = (id) => count[id] ?? 0, active = () => list.length > 0 && ctx.game.mode === 'run', mine = (i) => i?.team === 'player', trigger = (id, more) => ctx.events.emit('perk:trigger', { id, ...more });
  const fx = (name, o) => ctx.fx?.spawn?.(name, o), sound = (name, o) => ctx.audio?.play?.(name, o);

  // ── numbers
  function apply(rows) { for (const [key, mul, add] of rows) { const m = table.get(key); if (m) { m.mul *= mul; m.add += add; } else table.set(key, { mul, add }); } }
  function rebuild() { table.clear(); for (const { def, stacks } of list) if (def.mods) apply(def.mods(stacks)); if (stim > 0 && n('stim')) apply(STIM(n('stim'))); }
  /** The upgrades first, then what the armourer has fitted to the guns (src/armoury, in both modes). */
  function mod(key, base) { const m = table.get(key), v = m === undefined ? base : (base + m.add) * m.mul; return ctx.armoury ? ctx.armoury.mod(key, v) : v; }
  /** Player and guns look at their maxima again. */
  function refit() { ctx.player?.refit?.(); ctx.weapons?.arsenal?.refit?.(); }

  // ── helpers for the ones that act
  const enemyOf = (t) => t.enemy ?? ctx.enemies?.list?.find?.((e) => e.target === t) ?? null;
  const at = (t, out) => (t.aimPoint ? t.aimPoint(out) : out.setFromMatrixPosition(t.root.matrixWorld));
  /** Living hostile targets within r of a point, nearest first. */
  function near(p, r, skip = null) { const o = []; for (const t of ctx.combat.targets) { if (!t.alive || t.team !== 'enemy' || t === skip) continue; const d = at(t, _w).distanceTo(p); if (d <= r) o.push([d, t]); } return o.sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
  /** gun: which gun began it, so that a kill counts for its mastery. */
  function hurt(t, amount, weapon, type, origin, gun = null) { if (!t.alive) return null; const point = at(t, new Vector3()), dir = point.clone().sub(origin); if (dir.lengthSq() < 1e-6) dir.copy(UP); dir.normalize(); return ctx.combat.damage(t, { amount, point, normal: dir.clone().negate(), dir, zone: 'body', weapon, team: 'player', source: ctx.player, type, impulse: 6, origin: origin.clone(), gun }); }
  const later = (t, run) => { if (queue.length < N.waiting) queue.push({ t, run }); };
  function blast(pos, damage, radius, weapon, link, platform) {
    const p = pos.clone(); later(weapon === 'chain' ? N.chain.delay : 0.05, () => { const was = depth; depth = link; try { ctx.combat.explode({ pos: p, radius: mod('grenade.radius', radius), damage, team: 'player', selfDamage: 0, source: ctx.player, kind: 'small', weapon, platform: platform ?? null }); } finally { depth = was; } });
  }
  function burn(t, dps, time, link = 0, gun = null) {
    if (!t?.alive || t.team !== 'enemy') return; const f = fires.get(t); if (f) { f.dps = Math.max(f.dps, dps); f.left = Math.max(f.left, time); f.depth = Math.min(f.depth, link); f.gun ??= gun; } else fires.set(t, { left: time, dps, acc: 0, depth: link, gun }); const e = enemyOf(t); if (e) ctx.fx?.ignite?.(e, time);
  }
  function burning(dt) {
    for (const [t, f] of [...fires]) {
      if (!t.alive) { fires.delete(t); continue; } const step = Math.min(dt, f.left); f.left -= dt; f.acc += step; if (f.acc < BURN_EVERY && f.left > 0) continue;
      const info = { amount: f.dps * f.acc, point: at(t, new Vector3()), zone: 'body', weapon: 'burn', team: 'player', source: ctx.player, type: 'fire', impulse: 0.4, gun: f.gun }; f.acc = 0;
      // Straight to the robot: the 'hit' event would tick the hit marker three times a second. Only the kill is announced.
      const r = t.onDamage?.(info); if (r?.killed) ctx.events.emit('hit', { target: t, zone: 'body', amount: r.dealt ?? info.amount, killed: true, blocked: false, point: info.point, weapon: 'burn', team: 'player', type: 'fire' }); if (!t.alive || f.left <= 0) fires.delete(t);
    }
  }

  // ── events
  const on = (name, fn) => off.push(ctx.events.on(name, (e) => { if (active()) fn(e ?? {}); }));
  on('weapon:fire', (e) => {
    if (e.team !== 'player') return; arced = paid = false; const b = ctx.player.body;
    if (e.weapon === 'anvil' && n('kickback') && b && !b.grounded && e.dir && !ctx.player.mounted) { const v = N.kickback; b.vel.x -= e.dir.x * v; b.vel.z -= e.dir.z * v; if (e.dir.y < 0) b.vel.y = Math.max(b.vel.y, 0) - e.dir.y * v; else b.vel.y -= e.dir.y * v; }
  });
  on('hit', (e) => {
    const t = e.target; if (e.team !== 'player' || t?.team !== 'enemy' || e.blocked) return;
    if (e.type === 'bullet' && e.weapon === 'anvil' && n('dragon')) burn(t, N.dragon.dps * n('dragon'), N.dragon.time, 0, 'anvil');
    if (e.type === 'explosive' && n('pilot_light')) burn(t, N.pilot.dps, N.pilot.time);
    if (e.type === 'bullet' && e.weapon === 'longbow') { if (n('arc') && !arced && e.amount > 0) { arced = true; arc(t, e); } if (e.killed && n('capacitor')) refund(); }
    if (e.killed && e.weapon === 'notice' && n('final_demand') && (e.zone === 'head' || e.zone === 'core')) load('notice', N.demand, 'final_demand');
    if (e.killed && e.weapon === 'splicer' && n('back_feed')) load('splicer', Math.round(N.feed * sizeOf('splicer')), 'back_feed');
    if (e.killed && n('pressure') && (e.zone === 'head' || e.zone === 'core') && (e.type === 'bullet' || e.type === 'melee')) blast(e.point ?? at(t, _v), N.pressure.damage + N.pressure.more * (n('pressure') - 1), N.pressure.radius, 'pressure', 0, t.platform);
    if (e.killed && n('salvage') && e.type === 'melee' && e.weapon === 'melee') { ctx.weapons?.pickups?.spawn?.({ kind: 'ammo', platform: t.platform ?? null, pos: (e.point ?? at(t, _v)).clone() }); trigger('salvage'); }
  });
  /** The first robot a shot hits passes it on, from one to the next. */
  function arc(t, e) { const P = N.arc, amount = Math.min(P.max, e.amount * P.share), from = (e.point ?? at(t, _v)).clone(); let left = P.robots * n('arc'); const seen = new Set([t]);
    later(0.03, () => { while (left-- > 0) { const o = near(from, P.range).find((x) => !seen.has(x) && ctx.physics.clearLine(from, at(x, _v))); if (!o) return; seen.add(o); const to = at(o, new Vector3()); fx('electric_arc', { from: from.clone(), to: to.clone(), life: 0.22, width: 0.05 }); hurt(o, amount, 'arc', 'shock', from, 'longbow'); from.copy(to); } }); }
  /** One round back per shot, however many it killed. */
  function refund() { if (!paid && load('longbow', 1, 'capacitor')) paid = true; }
  const sizeOf = (gun) => { const s = ctx.weapons?.arsenal?.slots?.[gun]; return s ? s.size ?? s.def.magSize : 0; };
  /** Rounds straight into the magazine of a gun, from nowhere. */
  function load(gun, rounds, id) { const s = ctx.weapons?.arsenal?.slots?.[gun], room = sizeOf(gun) - (s?.mag ?? 0); if (!s || room <= 0 || s.out) return false; s.mag += Math.min(room, rounds); trigger(id); return true; }
  on('enemy:death', (e) => {
    const i = e.info, t = e.enemy?.target, f = t && fires.get(t); if (!mine(i)) return; const p = ctx.player;
    if (n('expense') && expenseCd <= 0 && p.dashCharges < p.dashMax) { expenseCd = N.expense.gap; p.dashCharges++; if (p.dashCharges >= p.dashMax) p.dashRecharge = 1; trigger('expense'); }
    if (n('step_change') && p.body && !p.body.grounded && p.move) p.move.airJumps = 0;
    if (n('chain') && i.type === 'explosive' && depth < N.chain.depth && e.pos) blast(e.pos, N.chain.damage, N.chain.radius, 'chain', depth + 1, e.platform);
    if (n('wildfire') && e.pos && (f || i.type === 'fire')) { const link = (f?.depth ?? 0) + 1, from = f?.gun ?? i.gun ?? i.weapon, dps = f?.dps ?? N.pilot.dps, pos = e.pos.clone(); if (link <= N.wildfire.depth) later(0.1, () => { for (const o of near(pos, N.wildfire.radius)) if (!fires.has(o)) burn(o, dps, N.dragon.time, link, from); }); }
  });
  on('projectile:hit', ({ p, point }) => {
    if (!n('cluster') || p?.kind !== 'grenade' || p.team !== 'player' || p.bomblet || !point) return; const C = N.cluster, k = C.count * n('cluster'), pos = point.clone(); pos.y += 0.3; const r = ctx.rng, a0 = r.range(0, 6.283), base = ctx.player.body?.platform?.velocityAt?.(pos, new Vector3()) ?? new Vector3();
    later(0, () => { for (let i = 0; i < k; i++) { const a = a0 + (i / k) * 6.283, s = r.range(4, 6); ctx.combat.spawnProjectile({ kind: 'grenade', bomblet: true, scale: 0.6, pos, vel: new Vector3(Math.cos(a) * s, r.range(4, 5.5), Math.sin(a) * s).add(base), team: 'player', damage: 0, radius: 0.05, gravity: 17, bounce: 0.3, fuse: r.range(0.55, 0.8), life: 2, source: ctx.player, splash: { radius: mod('grenade.radius', C.radius), damage: mod('grenade.damage', C.damage), kind: 'small', selfDamage: 0.2, impulse: 6 } }); } });
  });
  on('player:slide', (e) => { if (n('slide_reload')) slideT = e.on ? N.slideReload : -1; });
  on('player:jump', (e) => { if (e.air && e.pos) fx('dust_land', { pos: e.pos, scale: 0.5 }); });
  on('player:land', (e) => {
    const L = N.landing, s = n('heavy_landing'); if (!s || landCd > 0 || !(e.speed >= L.speed) || !e.pos) return; landCd = L.gap; const pos = e.pos.clone(), amount = L.damage * s * Math.min(2, e.speed / L.ref);
    later(0, () => { const hit = near(pos, L.radius + 1); fx('shockwave', { pos, radius: L.radius, scale: 0.75 }); if (hit.length) sound('bulwark_slam', { pos, volume: 0.6, rate: 1.3 }); for (const t of hit) { if (Math.abs(at(t, _v).y - pos.y) > 2.6) continue; hurt(t, amount, 'stomp', 'explosive', pos); if (t.alive) enemyOf(t)?.stagger?.(0.7); } });
  });
  on('pickup', (e) => {
    if (e.kind !== 'health') return; if (n('dividend') && e.look === 'charge') ctx.player.addShield?.(N.dividend.charge);
    if (n('stim')) { const was = stim > 0; stim = N.stim.time; if (!was) rebuild(); trigger('stim', { seconds: stim }); }
  });
  on('shift:start', () => { wind = true; });

  /** Called by the player when a hit would kill. Returns the share of health the player keeps instead, or 0: no help. */
  function catchDeath(info) {
    if (info?.type === 'fall' /* falling off never ends a shift */ || !active() || !wind || !n('second_wind')) return 0; wind = false; const p = ctx.player, W = N.wind, pos = p.body.pos.clone(); pos.y += 1; p.invuln = Math.max(p.invuln ?? 0, W.invuln);
    later(0, () => { fx('shockwave', { pos, radius: W.radius }); for (let i = 0; i < 5; i++) fx('electric_arc', { pos, scale: 1.6, life: 0.25 }); sound('exp_small', { pos, volume: 0.7, rate: 1.3 }); for (const t of near(pos, W.radius)) enemyOf(t)?.stagger?.(W.stagger); }); ctx.game.slowmo(0.35, 0.5); trigger('second_wind'); return W.health;
  }

  // ── every tick
  function ramming() {
    const p = ctx.player, on = !!p.dashing; if (on && !wasDashing) dashed.clear(); wasDashing = on; if (!on || !n('ram')) return; const R = N.ram, feet = p.body.pos;
    for (const t of [...ctx.combat.targets]) { if (!t.alive || t.team !== 'enemy' || dashed.has(t)) continue; const e = enemyOf(t); if (!e) continue; at(t, _v); if (Math.hypot(_v.x - feet.x, _v.z - feet.z) > R.reach || Math.abs(_v.y - feet.y - 0.9) > 1.5) continue; dashed.add(t); fx('sparks', { pos: _v.clone(), scale: 1.2 }); sound('melee_hit', { pos: _v.clone() }); hurt(t, R.damage * n('ram'), 'ram', 'melee', _d.copy(feet).setY(_v.y)); if (t.alive) e.stagger?.(R.stagger); }
  }
  function update(dt, realDt = dt) {
    if (dt <= 0 || !active()) return; const p = ctx.player, W = ctx.weapons, A = W?.arsenal; landCd -= dt; expenseCd -= dt;
    if (stim > 0 && (stim -= dt) <= 0) { stim = 0; rebuild(); }
    if (slideT > 0 && (slideT -= dt) <= 0 && p.sliding) { if (A?.quickReload?.()) trigger('slide_reload'); }
    if (n('hang_time')) { if (p.body?.grounded) hang = 0; else if (A?.charging && p.alive && !p.mounted && hang < N.hang.budget) { hang += realDt; ctx.game.slowmo(N.hang.scale, 0.05, 14); } }
    if (n('spare_parts') && p.alive && p.health >= p.maxHealth - 0.5 && A?.slots) for (const id in A.slots) { const s = A.slots[id]; if (!s?.owned) continue; trickle[id] = (trickle[id] ?? 0) + (dt * s.def.magSize * n('spare_parts')) / N.trickle.seconds; if (trickle[id] >= 1) { trickle[id] -= 1; W.addAmmo(id, 1); } }
    ramming(); if (fires.size) burning(dt);
    if (queue.length) { const due = []; let left = N.perTick; const keep = []; for (const q of queue) { q.t -= dt; if (q.t <= 0 && left > 0) { left--; due.push(q); } else keep.push(q); } queue = keep; for (const q of due) q.run(); }
  }

  // ── holding and offering
  /** Is this gun carried? Without a real weapons module nobody knows, and everything may be offered. */
  const carried = (gun) => { const A = ctx.weapons?.arsenal; return !A?.slots || !!A.slots[gun]?.owned; };
  /** Can the player still take it, and would it do anything? */
  const useful = (d) => n(d.id) < d.max && (!d.gun || carried(d.gun)) && (!d.needs || d.needs.some(n) || (d.orGun && ctx.weapons?.arsenal?.slots?.[d.orGun]?.owned));
  function add(id) {
    const def = byId.get(id); if (!def || ctx.game.mode !== 'run' || n(id) >= def.max) return false; count[id] = n(id) + 1; const it = list.find((x) => x.def === def); if (it) it.stacks++; else list.push({ def, stacks: 1 });
    if (id === 'second_wind') wind = true; const was = ctx.player.maxHealth; rebuild(); refit(); if (ctx.player.maxHealth > was) ctx.player.heal(ctx.player.maxHealth - was, 'perk'); if (id === 'satchel' && ctx.weapons) ctx.weapons.grenades++;
    ctx.events.emit('perk:add', { id, stacks: count[id], def }); return true;
  }
  function offer(want = 3, round = 1) {
    if (ctx.game.mode !== 'run') return []; const out = [], w = tierWeights(round), r = ctx.rng;
    while (out.length < want) {
      let pool = DEFS.filter((d) => useful(d) && !out.includes(d)); if (!pool.length) break; if (out.length >= 2) { const other = pool.filter((d) => out.filter((o) => o.family === d.family).length < 2); if (other.length) pool = other; }
      const tiers = ['common', 'rare', 'prototype'].filter((t) => pool.some((d) => d.tier === t)); let x = r.next() * tiers.reduce((s, t) => s + w[t], 0), tier = tiers.at(-1); for (const t of tiers) { if ((x -= w[t]) < 0) { tier = t; break; } }
      // What fits the build comes up a little more often.
      const c = pool.filter((d) => d.tier === tier), k = c.map((d) => (list.some((h) => h.def.family === d.family) ? 1.5 : 1)); let y = r.next() * k.reduce((a, b) => a + b, 0), pick = c.at(-1); for (let i = 0; i < c.length; i++) if ((y -= k[i]) < 0) { pick = c[i]; break; } out.push(pick);
    }
    ctx.events.emit('perk:offer', { offers: out }); return out;
  }
  function reset() {
    const had = list.length > 0; list.length = 0; for (const k in count) delete count[k]; queue = []; fires.clear(); dashed.clear(); for (const k in trickle) delete trickle[k]; stim = 0; wind = false; wasDashing = false; slideT = -1; landCd = expenseCd = hang = depth = 0; arced = paid = true; rebuild(); if (had) refit();
  }

  return { defs: DEFS, list, stacks: n, has: (id) => n(id) > 0, add, offer, mod, reset, update, catchDeath,
    /** For the HUD: seconds of stimulant left, and whether the second wind is still there. */ get stim() { return Math.max(0, stim); }, get secondWind() { return wind && n('second_wind') > 0; },
    /** For tests and debugging. */ get debug() { return { fires, queue, off, depth }; } };
}
