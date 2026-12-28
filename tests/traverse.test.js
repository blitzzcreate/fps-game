// Proves the level can be crossed on foot: a scripted walker follows waypoints through every car using the real physics.
import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { Physics, makeBody } from '../src/core/physics.js'; import { ConvoySim } from '../src/world/convoySim.js'; import { Events } from '../src/core/events.js'; import { BUCKET, D, OD, TD, YD, TRACK_HALF } from '../src/world/layout.js'; import { createRopeway } from '../src/stubs/ropeway.js';

const world = () => { const ctx = { events: new Events() }; ctx.physics = new Physics(ctx.events); ctx.convoy = new ConvoySim(ctx); return ctx; };
/** from: [platform, x, z, y?], or a body that is somewhere already. steps: [platform, x, z, mode?] mode: 'crouch' | 'jump' (jump when within 0.5 m of the previous waypoint's exit) */
function walk(ctx, from, steps, { speed = 7.6, limit = 8, before } = {}) {
  const b = (ctx._b = from.pos ? from : makeBody()); if (!from.pos) b.pos.copy(ctx.convoy.get(from[0]).toWorld(new Vector3(from[1], (from[3] ?? D) + 0.05, from[2]))); const goal = new Vector3(), log = [];
  for (const [pid, x, z, mode] of steps) {
    const P = ctx.convoy.get(pid); let t = 0, jumped = false, stuck = 0; const last = b.pos.clone(); b.height = mode === 'crouch' ? 0.95 : 1.8;
    for (;;) {
      before?.(ctx, t); ctx.convoy.update(1 / 60); goal.set(x, 0, z); P.toWorld(goal, goal); const dx = goal.x - b.pos.x, dz = goal.z - b.pos.z, dist = Math.hypot(dx, dz); if (dist < 0.3 && b.grounded && b.platform === P) break;
      const sp = Math.min(mode === 'crouch' ? 3.4 : speed, Math.max(1.2, dist * 7)); let vx = (dx / (dist || 1)) * sp, vz = (dz / (dist || 1)) * sp; const k = b.grounded ? 0.35 : 0.12; b.vel.x += (vx - b.vel.x) * k; b.vel.z += (vz - b.vel.z) * k;
      if (mode === 'jump' && !jumped && b.grounded) { const ahead = b.pos.clone().add(new Vector3(b.vel.x, 0, b.vel.z).normalize().multiplyScalar(0.5)); ahead.y += 0.2; const g = ctx.physics.groundBelow(ahead, 1.2); if (!g || g.surface === 'salt' || b.walls.length) { b.vel.y = 7.4; jumped = true; } }
      b.vel.y -= 20 / 60; ctx.physics.moveBody(b, 1 / 60); t += 1 / 60; stuck = last.distanceTo(b.pos) < 0.01 ? stuck + 1 : 0; last.copy(b.pos);
      if (b.onSalt) return { ok: false, why: `fell on the salt heading for ${pid} ${x},${z}`, log }; if (t > limit || stuck > 90) return { ok: false, why: `stuck at ${pid} local ${P.toLocal(b.pos).toArray().map((v) => v.toFixed(2))} heading for ${x},${z}`, log };
    }
    log.push([pid, x, z, +t.toFixed(1)]);
  }
  return { ok: true, body: b, log };
}
/** Wait at a `step` marker for a bucket, step on, stand still on it, and step off at another marker. Returns { why?, body, rode, wait }: seconds on the bucket and seconds spent waiting. */
function ride(ctx, b, id, on, off, { dt = 1 / 60, limit = 40 } = {}) {
  const P = ctx.convoy.get(id), A = P.marker(on), B = P.marker(off), rope = ctx.rope, l = rope.lines.find((x) => x.platform === id && x.id === A.line), at = (m) => l.path.nearest(new Vector3(m.pos.x, m.pos.y + (m.drop ?? 0) + BUCKET.drop, m.pos.z)), s0 = at(A), s1 = at(B), goal = new Vector3(); let q = null, rode = 0, wait = 0, off_ = false, t = 0;
  for (;;) {
    ctx.convoy.update(dt); let vx = 0, vz = 0, want = null; if (!q) q = rope.buckets.find((x) => x.line === l && x.state === 'riding' && x.s > s0 - 1.1 && x.s < s0 - 0.3) ?? null;
    if (!q) wait += dt; else if (!off_ && q.s >= s1 - 0.5) off_ = true; if (off_) want = P.toWorld(B.pos, goal); else if (q && Math.hypot(q.pos.x - b.pos.x, q.pos.z - b.pos.z) > 0.12) want = q.pos;
    if (want) { const dx = want.x - b.pos.x, dz = want.z - b.pos.z, d = Math.hypot(dx, dz), sp = Math.min(5.4, d * 6); vx = (dx / (d || 1)) * sp; vz = (dz / (d || 1)) * sp; }
    const k = Math.min(1, (b.grounded ? 0.35 : 0.12) * dt * 60); b.vel.x += (vx - b.vel.x) * k; b.vel.z += (vz - b.vel.z) * k; b.vel.y -= 20 * dt; ctx.physics.moveBody(b, dt); t += dt; const y = P.toLocal(b.pos, new Vector3()).y;
    if (q && b.platform === q.vehicle) rode += dt; if (y < Math.min(A.pos.y, B.pos.y) - 0.6) return { why: `fell off ${l.id} between ${on} and ${off} at ${P.toLocal(b.pos).toArray().map((v) => v.toFixed(1))}`, body: b, rode, wait };
    if (off_ && b.grounded && b.platform === P && Math.hypot(goal.x - b.pos.x, goal.z - b.pos.z) < 0.4) return { body: b, rode, wait }; if (t > limit) return { why: `never got from ${on} to ${off}: ${P.toLocal(b.pos).toArray().map((v) => v.toFixed(1))}`, body: b, rode, wait };
  }
}
const open = (ctx) => { for (const [p, n] of [['refinery', 'shutter_1'], ['crane', 'blast_door']]) { const c = ctx.convoy.get(p).collider(n); c.enabled = false; } };

describe('level traversal', () => {
  it('tail: container corridor, slide beam, broken deck, jump to the refinery', () => {
    const c = world(); open(c); const r = walk(c, ['tail', 0, 20.4], [['tail', -2.45, 15], ['tail', -2.45, 9], ['tail', -2.45, 5.6, 'crouch'], ['tail', 0, 0.2], ['tail', -0.5, -2.3], ['tail', -0.5, -8, 'jump'], ['tail', 2.4, -12], ['tail', 0.2, -20], ['tail', 0, -22], ['refinery', 0, 24, 'jump']]); expect(r.why ?? '').toBe(''); });
  it('tail: standing up does not fit under the slide beam', () => { const c = world(); const r = walk(c, ['tail', -2.45, 9], [['tail', -2.45, 5.6]], { limit: 3 }); expect(r.ok).toBe(false); });
  it('tail: you can climb out of the pit', () => { const c = world(); const P = c.convoy.get('tail'); expect(P.collider('pit_crate').aabb.max.y).toBeCloseTo(5.85, 2); const r = walk(c, ['tail', 0, -4.8, 4.65], [['tail', -2.9, -5.6], ['tail', -4.2, -5.85, 'jump']]); expect(r.why ?? '').toBe(''); expect(D - r.body.pos.y).toBeLessThan(1.25); });
  it('refinery: floor route around the tanks to the front gate', () => { const c = world(); open(c); const r = walk(c, ['refinery', 0, 24], [['refinery', 0, 20], ['refinery', 0.9, 13], ['refinery', -1.9, 10.8], ['refinery', -1.9, 5], ['refinery', 1.2, 4.6], ['refinery', 1.4, 1], ['refinery', 0.5, -3.6], ['refinery', 3.2, -7], ['refinery', 0.2, -11], ['refinery', 0, -15.6], ['refinery', 3.4, -18.6], ['refinery', 5.8, -22.2]]); expect(r.why ?? '').toBe(''); });
  it('refinery: catwalk route up the right stairs and down the left', () => { const c = world(); open(c); const r = walk(c, ['refinery', 5.9, 11], [['refinery', 5.9, 2], ['refinery', 5.8, -8.8], ['refinery', -5.7, -9], ['refinery', -5.75, -17.4], ['refinery', -5.75, -25]]); expect(r.why ?? '').toBe(''); });
  it('leap refinery -> outrider A -> outrider B -> crane while everything moves', () => {
    const c = world(); open(c); c.convoy.place('outrider_a', 12.0, 6.5); c.convoy.place('outrider_b', 12.2, -11); const r = walk(c, ['refinery', 2, -22.2], [['refinery', 5.4, -22.2], ['outrider_a', -0.5, 2, 'jump'], ['outrider_a', -1.9, -3.4]]); expect(r.why ?? '').toBe(''); expect(r.body.platform.id).toBe('outrider_a');
    const r2 = walk(c, ['outrider_b', 0, 1, OD], [['outrider_b', -1.6, 1], ['crane', 5.6, -15 + 26 + 6, 'jump']], { before: (x, t) => t === 0 && x.convoy.place('outrider_b', 12.0, -9) }); expect(r2.why ?? '').toBe(''); });
  it('crane: down the middle, through the bulkhead and onto the gun deck', () => { const c = world(); open(c); const r = walk(c, ['crane', 5.6, 19.8], [['crane', 3, 13.6], ['crane', 1.9, 10], ['crane', 1.6, 5], ['crane', 1.75, 0], ['crane', 1.9, -6], ['crane', 1.8, -13], ['crane', 0.4, -18.6], ['crane', 0, -24.4], ['gundeck', 0, 30, 'jump']]); expect(r.why ?? '').toBe(''); });
  it('gun deck: length of the deck and through the trench', () => { const c = world(); const r = walk(c, ['gundeck', 0, 30], [['gundeck', 2.7, 19], ['gundeck', 2.7, 10], ['gundeck', 2.7, -6], ['gundeck', 2.7, -15.5], ['gundeck', 1.8, -27]]); expect(r.why ?? '').toBe(''); });
  it('gun deck: the trench is deep enough to hide in, and nothing buries a marker', () => {
    const c = world(); const P = c.convoy.get('gundeck'); for (const z of [13, 8, 2, -4, -9]) { const h = c.physics.groundBelow(P.toWorld(new Vector3(2.7, D + 0.5, z)), 5); expect(h.collider.name).toBe('trench_floor'); expect(h.point.y).toBeCloseTo(D - 1.15, 1); }
    // Every marker you stand on must sit on a surface, not inside or above one.
    for (const Q of [...c.convoy.cars, ...c.convoy.outriders]) for (const m of Q.markers.values()) { if (Q.def.train && Q.def.train !== c.convoy.train) c.convoy.setTrain(Q.def.train); if (!Q.def.train && !Q.enabled) c.convoy.reset(); /* the trucks are hidden while the yard is on stage */ if (!['spawn', 'enemy', 'checkpoint', 'ammo', 'health', 'barrel'].includes(m.type)) continue; const h = c.physics.groundBelow(Q.toWorld(new Vector3(m.pos.x, m.pos.y + 0.6, m.pos.z)), 3); expect(h && Math.abs(Q.toLocal(h.point).y - m.pos.y) < 0.12, `${Q.id}:${m.name} floor ${h && Q.toLocal(h.point).y.toFixed(2)} marker ${m.pos.y}`).toBe(true); expect(c.physics.overlapsCapsule(Q.toWorld(new Vector3(m.pos.x, m.pos.y + 0.03, m.pos.z)), 0.25, 1.2, 0.05), `${Q.id}:${m.name} is inside something`).toBe(false); }
  });
  it('gun deck to the harpoon tender on the left and back', () => { const c = world(); c.convoy.place('outrider_c', -12.8, -84); const r = walk(c, ['gundeck', -3, 3], [['gundeck', -5, 3], ['outrider_c', 0.8, 0.8, 'jump']]); expect(r.why ?? '').toBe(''); const r2 = walk(c, ['outrider_c', 0.6, 5.5, OD], [['outrider_c', 1.6, 5.5], ['gundeck', -4.4, 7.6, 'jump']]); expect(r2.why ?? '').toBe(''); });

  // ── Train 2: the Vesper.
  const world2 = () => { const c = world(); c.convoy.setTrain(2); for (const [p, n] of [['slagcar', 'blast_door']]) c.convoy.get(p).collider(n).enabled = false; return c; };
  it('only one train is on stage', () => { const c = world(); expect(c.convoy.get('slagcar').enabled).toBe(false); expect(c.convoy.get('tail').enabled).toBe(true); c.convoy.setTrain(2); expect(c.convoy.get('slagcar').enabled).toBe(true); expect(c.convoy.get('tail').enabled).toBe(false); expect(c.convoy.trainCars().map((p) => p.id)).toEqual(['slagcar', 'foundry', 'casthouse', 'vesper']); c.convoy.reset(); expect(c.convoy.train).toBe(1); expect(c.convoy.get('foundry').enabled).toBe(false); });
  it('slag car: boarding point, round the troughs without touching slag, through the door to the foundry', () => {
    const c = world2(), P = c.convoy.get('slagcar'), slag = P.colliders.filter((k) => k.kind === 'slag'), l = new Vector3(); let burnt = '';
    const r = walk(c, ['slagcar', 3.8, 20.6], [['slagcar', 5.9, 14], ['slagcar', 1.9, 11], ['slagcar', 1.8, 1.2], ['slagcar', 4.2, -0.6], ['slagcar', 2.7, -3.2], ['slagcar', 1.2, -5.6], ['slagcar', 1.2, -9.6], ['slagcar', -2.4, -10.6], ['slagcar', -2.5, -13], ['slagcar', -2.1, -15.4], ['slagcar', -2, -19.4], ['slagcar', 0, -22.4], ['slagcar', 0, -24.6], ['foundry', 0, 25.6, 'jump']],
      { before: () => { if (!c._b) return; P.toLocal(l.copy(c._b.pos)); for (const k of slag) if (Math.abs(l.x - k.center.x) < k.half.x && Math.abs(l.z - k.center.z) < k.half.z && l.y < D + 0.4) burnt = k.name; } });
    expect(r.why ?? '').toBe(''); expect(burnt).toBe('');
  });
  it('slag car: the cross trough can be jumped', () => { const c = world2(); const r = walk(c, ['slagcar', -3.4, 0.4], [['slagcar', -3.4, -1.7], ['slagcar', -3.4, -5.2, 'jump']]); expect(r.why ?? '').toBe(''); });
  it('foundry: under both hammers on the floor', () => { const c = world2(); const r = walk(c, ['foundry', 0, 25.6], [['foundry', 0, 19], ['foundry', 0, 14], ['foundry', 1.8, 12.6], ['foundry', 2.4, 9.8], ['foundry', 0.5, 8.9], ['foundry', -1.8, 5], ['foundry', -2.0, 0], ['foundry', -2.0, -5], ['foundry', 0, -10], ['foundry', 0, -15.5], ['foundry', 2.4, -17.6], ['foundry', 0, -18.9], ['foundry', -2.6, -20.5], ['foundry', -2.5, -25], ['foundry', 0, -26.8], ['casthouse', 0, 29.4, 'jump']]); expect(r.why ?? '').toBe(''); });
  it('foundry: the first hammer has no way round, the second has the catwalk', () => {
    const c = world2(); for (const x of [-5, 5]) { const r = walk(c, ['foundry', x, 21], [['foundry', x, 13]], { limit: 3 }); expect(r.ok).toBe(false); }
    const r = walk(c, ['foundry', 5.9, 14], [['foundry', 5.9, 6.6], ['foundry', 5.8, -6], ['foundry', 5.8, -16.6], ['foundry', 5.75, -24.6], ['foundry', 0, -26.8]]); expect(r.why ?? '').toBe('');
    const l = walk(c, ['foundry', 5.8, -7.6, D + 3.4], [['foundry', -5.7, -7.6], ['foundry', -5.75, -16.6], ['foundry', -5.75, -24.6]]); expect(l.why ?? '').toBe('');
  });
  it('cast house: the length of the arena, then across to the brake on the Vesper', () => { const c = world2(); const r = walk(c, ['casthouse', 0, 29.4], [['casthouse', 0.2, 22], ['casthouse', -1.5, 16], ['casthouse', -1.5, 5], ['casthouse', 0.5, -3], ['casthouse', -0.5, -10], ['casthouse', 1.2, -20], ['casthouse', 0.8, -30.6], ['vesper', 0, 25.6, 'jump'], ['vesper', 0, 21]]); expect(r.why ?? '').toBe(''); });
  it('cast house: the crane rails keep you on the deck but can be jumped', () => { const c = world2(); const r = walk(c, ['casthouse', 5, 0], [['casthouse', 9.5, 0]], { limit: 2 }); expect(r.ok).toBe(false); expect(r.why).toMatch(/stuck/); });
  // ── "Train" 3: the Terminus. It stands still, and its four sections join without a gap.
  const world3 = () => { const c = world(); c.convoy.setTrain(3); for (const [p, n] of [['throat', 'gate'], ['sorting', 'gate'], ['depot', 'shed_door']]) c.convoy.get(p).collider(n).enabled = false; return c; };
  const Y = (z = 0) => ['throat', 0, z, YD];
  it('the yard stands still and only it is on stage', () => { const c = world(); c.convoy.setTrain(3); expect(c.convoy.speed).toBe(0); expect(c.convoy.still).toBe(true); expect(c.convoy.trainCars().map((p) => p.id)).toEqual(['throat', 'sorting', 'depot', 'tower']); expect(c.convoy.get('tail').enabled).toBe(false); expect(c.convoy.get('slagcar').enabled).toBe(false); const z0 = c.convoy.get('sorting').position.z; for (let i = 0; i < 120; i++) c.convoy.update(1 / 60); expect(c.convoy.distance).toBe(0); expect(c.convoy.get('sorting').position.z).toBe(z0); expect(c.convoy.get('sorting').position.y).toBe(0); c.convoy.reset(); expect(c.convoy.train).toBe(1); expect(c.convoy.speed).toBeGreaterThan(20); expect(c.convoy.get('throat').enabled).toBe(false); });
  it('yard: on foot from where the skiff sets you down to the master points, through all three gates', () => {
    const c = world3(); const r = walk(c, Y(21), [['throat', 0.6, 13.6], ['throat', -6, 8.2], ['throat', -7, 0], ['throat', -6.4, -6], ['throat', 0.6, -12], ['throat', 1.5, -19.4], ['throat', 0, -22.2],
      ['sorting', 0, 34], ['sorting', -1, 28], ['sorting', -7.75, 23.6], ['sorting', -7.75, 14], ['sorting', -5, 12], ['sorting', -1.6, 6.6], ['sorting', 0, 1], ['sorting', 2, -5], ['sorting', 2.65, -11], ['sorting', 2.65, -15.6], ['sorting', -1.2, -22.4], ['sorting', 0.6, -29.6], ['sorting', 0, -34.6],
      ['depot', 0, 23.6], ['depot', -2, 14], ['depot', 1.6, 2.4], ['depot', 0.2, -4], ['depot', -1, -13], ['depot', 0, -24.6],
      ['tower', 0, 35.6], ['tower', 3.6, 27], ['tower', 6, 9], ['tower', 0, 0], ['tower', -4, -12], ['tower', -1.6, -22], ['tower', 0, -23.4]], { limit: 12 });
    expect(r.why ?? '').toBe(''); expect(r.body.pos.y).toBeCloseTo(YD, 1);
  });
  it('yard: the gates and the walls hold, the footbridge and the docks can be reached', () => {
    for (const [p, z] of [['throat', -22], ['sorting', -34]]) { const c = world(); c.convoy.setTrain(3); const r = walk(c, [p, 0, z + 3, YD], [[p, 0, z - 6]], { limit: 2 }); expect(r.ok, p).toBe(false); expect(r.why).toMatch(/stuck/); }
    const c = world3(); for (const x of [-18, 18]) { const r = walk(c, ['sorting', x * 0.6, 0, YD], [['sorting', x, 0]], { limit: 3 }); expect(r.ok).toBe(false); expect(r.why).toMatch(/stuck/); }
    const up = walk(c, ['sorting', -13.4, 24, YD], [['sorting', -13.4, 14], ['sorting', 13.4, 14], ['sorting', 13.4, 23.4]]); expect(up.why ?? '').toBe('');
    const dock = walk(c, ['depot', -11.9, 19.6, YD], [['depot', -10, 11], ['depot', -10, 5], ['depot', -13.4, -2], ['depot', -11.9, -12], ['depot', -11.9, -19.6]]); expect(dock.why ?? '').toBe(''); const d2 = walk(c, ['depot', 11.8, 18.6, YD], [['depot', 13.7, 10], ['depot', 13.7, 0], ['depot', 13.6, -10], ['depot', 11.8, -18]]); expect(d2.why ?? '').toBe('');
  });
  it('yard: every track has a clear corridor, every set of points its lever, every spur its buffer', () => {
    const c = world(); c.convoy.setTrain(3); const seg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return [a[0] + t * dx, a[1] + t * dz]; };
    for (const P of c.convoy.trainCars(3)) {
      const def = P.def, byId = new Map(def.tracks.map((t) => [t.id, t])); expect(def.tracks.filter((t) => t.enter).length).toBe(def.points.length);
      for (const p of def.points) { const from = byId.get(p.from), [m, s] = p.routes.map((id) => byId.get(id)); expect(from.pts.at(-1)).toEqual(p.at); expect(m.pts[0]).toEqual(p.at); expect(s.pts[0]).toEqual(p.at); expect(m.end).toBe('exit'); expect(s.end).toBe('buffer'); expect(P.marker(p.lever).points).toBe(p.id); expect(P.collider(p.lever).kind).toBe('lever'); expect(Math.abs(from.pts[0][0])).toBeGreaterThan(def.size[0] / 2); expect(Math.abs(m.pts.at(-1)[0])).toBeGreaterThan(def.size[0] / 2); const e = s.pts.at(-1), b = P.colliders.find((k) => k.kind === 'buffer' && Math.hypot(k.center.x - e[0], k.center.z - e[1]) < 2); expect(b, `${P.id}:${s.id} has no buffer`).toBeTruthy(); }
      for (const t of def.tracks) for (const k of P.colliders) { if (!k.solid || k.tags.includes('dynamic') || ['deck', 'roof', 'yardwall', 'buffer', 'relay', 'catwalk', 'rail'].includes(k.kind) || k.aabb.min.y > YD + 3.4) continue; for (let i = 0; i < t.pts.length - 1; i++) { const [x, z] = seg(k.center.x, k.center.z, t.pts[i], t.pts[i + 1]); const dx = Math.max(Math.abs(x - k.center.x) - k.half.x, 0), dz = Math.max(Math.abs(z - k.center.z) - k.half.z, 0); expect(Math.hypot(dx, dz), `${P.id}: ${k.name} stands in the way of ${t.id}`).toBeGreaterThan(TRACK_HALF - 0.01); } }
      for (const m of P.markers.values()) if (['checkpoint', 'spawn', 'ammo', 'health', 'barrel', 'lever', 'objective'].includes(m.type)) for (const t of def.tracks) for (let i = 0; i < t.pts.length - 1; i++) { const [x, z] = seg(m.pos.x, m.pos.z, t.pts[i], t.pts[i + 1]); expect(Math.hypot(x - m.pos.x, z - m.pos.z), `${P.id}: ${m.name} is on ${t.id}`).toBeGreaterThan(TRACK_HALF + 0.25); }
    }
  });

  // ── "Train" 4: Basin Nine, on three heights.
  const world4 = (section) => { const c = world(); c.rope = createRopeway(c); c.convoy.setTrain(4); for (const [p, n] of [['halt', 'gate'], ['rows', 'gate'], ['works', 'works_door']]) c.convoy.get(p).collider(n).enabled = false; if (section) c.rope.setActive(section, true); return c; };
  const on = (id, ...pts) => pts.map((p) => [id, ...p]), ok = (r) => { expect(r.why ?? '').toBe(''); return r.body; }, R1 = TD + 3.6, R2 = TD + 6.8;
  it('the town stands still and only it is on stage', () => { const c = world(); c.convoy.setTrain(4); expect(c.convoy.still).toBe(true); expect(c.convoy.speed).toBe(0); expect(c.convoy.trainCars().map((p) => p.id)).toEqual(['halt', 'rows', 'works', 'square']); expect(c.convoy.get('throat').enabled).toBe(false); expect(c.convoy.outriders.some((p) => p.enabled)).toBe(false); for (let i = 0; i < 60; i++) c.convoy.update(1 / 60); expect(c.convoy.get('rows').position.toArray()).toEqual([0, 0, 12]); expect(c.convoy.distance).toBe(0); });
  it('town: from where the skiff sets you down to the cord of the whistle, by stairs, a bucket, and on foot through all three gates', () => {
    const c = world4('halt'); let b = ok(walk(c, ['halt', -1, 22.6, TD], on('halt', [3.4, 20.6], [5.6, 18.4], [11.4, 18.4], [11.8, 20.9], [13.7, 21], [13.7, 12.6], [5.6, 5.4]))); expect(b.pos.y).toBeCloseTo(R1, 1);
    const r = ride(c, b, 'halt', 'step_a_on1', 'step_a_off1'); b = ok(r); expect(r.rode).toBeGreaterThan(4); expect(r.rode).toBeLessThan(14); expect(b.pos.y).toBeCloseTo(R1, 1);
    b = ok(walk(c, b, [...on('halt', [3, -23.4], [0, -26.4]), ...on('rows', [0, 34], [4.9, 33.6], [5.3, 28], [5.4, 24], [5.4, 10], [6.9, 2.4], [5.6, -2.6], [5.2, -10], [5.2, -15.4], [7, -18.6], [3, -22.4], [2.2, -24], [2.4, -28.2], [2.6, -30.6], [0, -33.4], [0, -35.4]),
      ...on('works', [0, 28.6], [0.6, 23.4], [-0.3, 17], [0.7, 12], [0.9, 9.4], [-0.2, 4], [0.8, -4.6], [0.8, -9], [2.2, -13], [2.3, -18], [2.4, -20.4], [1.2, -23.4], [0, -29.4]),
      ...on('square', [0, 36.8], [0, 14], [-7.4, 9], [-7.4, -9], [0, -14], [0, -29], [0, -33.6])], { limit: 12 })); expect(b.pos.y).toBeCloseTo(TD + 0.9, 1); expect(b.pos.distanceTo(c.convoy.get('square').markerWorld('whistle'))).toBeLessThan(0.5);
  });
  it('town: the barricade holds, on foot and from the roofs', () => { const c = world4(); for (const x of [-4.4, -1, 2, 4.4]) { const r = walk(c, ['halt', x, -9.8, TD], on('halt', [x, -14, 'jump']), { limit: 3 }); expect(r.ok, `x ${x}`).toBe(false); } const j = walk(c, ['halt', 1.5, 6, TD + 3.6], on('halt', [1.5, -14, 'jump']), { limit: 6, speed: 11.5 }); expect(j.ok).toBe(false); });
  it('rows: over the roofs, up line b to the high roof, down it again, and by the ladders', () => {
    const c = world4('rows'); let b = ok(walk(c, ['rows', 3.4, 33.6, TD], on('rows', [3.4, 25], [-3.9, 20.6]))); expect(b.pos.y).toBeCloseTo(R1, 1); const r = ride(c, b, 'rows', 'step_b_on1', 'step_b_off1'); b = ok(r); expect(r.rode).toBeGreaterThan(4); expect(r.rode).toBeLessThan(10); expect(b.pos.y).toBeCloseTo(R2, 1);
    b = ok(ride(c, b, 'rows', 'step_b_on2', 'step_b_off2')); expect(b.pos.y).toBeCloseTo(R1, 1);
    b = ok(walk(c, ['rows', 0, 16, R1], on('rows', [0, 14.8], [0, 10, 'jump'], [3.5, 9.6], [3.5, 4.6], [2, 2]))); expect(b.pos.y).toBeCloseTo(R2, 1); b = ok(walk(c, ['rows', 12.8, 2, R1], on('rows', [12.8, 9.4]))); expect(b.pos.y).toBeCloseTo(R2, 1);
    b = ok(walk(c, ['rows', 12, -19.7, TD], on('rows', [13.7, -19.9], [13.7, -28]))); expect(b.pos.y).toBeCloseTo(R1, 1);
  });
  it('rows: line c takes you across both streets, from low roof to low roof', () => { const c = world4('rows'); let b = ok(walk(c, ['rows', 12.8, 2, R1], on('rows', [12.8, -5.4]))); b = ok(ride(c, b, 'rows', 'step_c_on1', 'step_c_off1')); expect(b.pos.y).toBeCloseTo(R1, 1); b = ok(ride(c, b, 'rows', 'step_c_on2', 'step_c_off2')); expect(b.pos.x).toBeLessThan(-12); expect(b.pos.y).toBeCloseTo(R1, 1); });
  it('rows: through both open houses from street to street, not past a shut panel', () => { const c = world4(); ok(walk(c, ['rows', -7, 23.1, TD], on('rows', [-3, 23.1], [2.6, 21.6], [3, 16.7], [6, 16.7]))); ok(walk(c, ['rows', -7, -17.7, TD], on('rows', [-3, -17.7], [-2.6, -12.4], [2.6, -11.7], [6, -11.7]))); const r = walk(c, ['rows', -7, 17.1, TD], on('rows', [-3, 17.1]), { limit: 2 }); expect(r.ok).toBe(false); });
  it('works: the high way in, along the pipe bridge on foot or by line d, and down the stairs', () => {
    const c = world4('works'); let b = ok(walk(c, ['works', -8.3, 29.2, TD], on('works', [-8.3, 20], [-8.3, -2.1], [8.5, -2]))); expect(b.pos.y).toBeCloseTo(R1, 1); const r = ride(c, b, 'works', 'step_d_on1', 'step_d_off1'); b = ok(r); expect(r.rode).toBeGreaterThan(2.5); ok(walk(c, b, on('works', [12.5, -20.6], [14.9, -21.9], [14.9, -14.2]))); expect(b.pos.y).toBeCloseTo(TD, 1);
    b = ok(walk(c, ['works', -8.3, -2, R1], on('works', [-8.3, -16], [-8.3, -22.4], [-13.7, -22.4], [-13.7, -14.2]))); expect(b.pos.y).toBeCloseTo(TD, 1); b = ok(walk(c, ['works', 12.55, 13.4, TD], on('works', [12.4, 3]))); b = ok(ride(c, b, 'works', 'step_d_on2', 'step_d_off1'));
  });
  it('square: up the stairs at both ends, along the arcades, and across on either line', () => { const c = world4('square'); for (const [k, l] of [[1, 'e'], [-1, 'f']]) { let b = ok(walk(c, ['square', -19 * k, -31.4 * k, TD], on('square', [-19 * k, -22 * k], [-19 * k, 26 * k], [-15.8 * k, 27 * k]), { limit: 12 })); expect(b.pos.y).toBeCloseTo(R1, 1); const r = ride(c, b, 'square', `step_${l}_on1`, `step_${l}_off1`); b = ok(r); expect(r.rode).toBeGreaterThan(8); expect(b.pos.y).toBeCloseTo(R1, 1); } });
});
