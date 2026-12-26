// Proves the level can be crossed on foot: a scripted walker follows waypoints through every car using the real physics.
import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { Physics, makeBody } from '../src/core/physics.js'; import { ConvoySim } from '../src/world/convoySim.js'; import { Events } from '../src/core/events.js'; import { D, OD } from '../src/world/layout.js';

const world = () => { const ctx = { events: new Events() }; ctx.physics = new Physics(ctx.events); ctx.convoy = new ConvoySim(ctx); return ctx; };
/** steps: [platform, x, z, mode?] mode: 'crouch' | 'jump' (jump when within 0.5 m of the previous waypoint's exit) */
function walk(ctx, from, steps, { speed = 7.6, limit = 8, before } = {}) {
  const b = (ctx._b = makeBody()), P0 = ctx.convoy.get(from[0]); b.pos.copy(P0.toWorld(new Vector3(from[1], (from[3] ?? D) + 0.05, from[2]))); const goal = new Vector3(), log = [];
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
    for (const Q of [...c.convoy.cars, ...c.convoy.outriders]) for (const m of Q.markers.values()) { if (Q.def.train && Q.def.train !== c.convoy.train) c.convoy.setTrain(Q.def.train); if (!['spawn', 'enemy', 'checkpoint', 'ammo', 'health', 'barrel'].includes(m.type)) continue; const h = c.physics.groundBelow(Q.toWorld(new Vector3(m.pos.x, m.pos.y + 0.6, m.pos.z)), 3); expect(h && Math.abs(Q.toLocal(h.point).y - m.pos.y) < 0.12, `${Q.id}:${m.name} floor ${h && Q.toLocal(h.point).y.toFixed(2)} marker ${m.pos.y}`).toBe(true); expect(c.physics.overlapsCapsule(Q.toWorld(new Vector3(m.pos.x, m.pos.y + 0.03, m.pos.z)), 0.25, 1.2, 0.05), `${Q.id}:${m.name} is inside something`).toBe(false); }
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
});
