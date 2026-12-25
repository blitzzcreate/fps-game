// Proves the level can be crossed on foot: a scripted walker follows waypoints through every car using the real physics.
import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { Physics, makeBody } from '../src/core/physics.js'; import { ConvoySim } from '../src/world/convoySim.js'; import { Events } from '../src/core/events.js'; import { D, OD } from '../src/world/layout.js';

const world = () => { const ctx = { events: new Events() }; ctx.physics = new Physics(ctx.events); ctx.convoy = new ConvoySim(ctx); return ctx; };
/** steps: [platform, x, z, mode?] mode: 'crouch' | 'jump' (jump when within 0.5 m of the previous waypoint's exit) */
function walk(ctx, from, steps, { speed = 7.6, limit = 8, before } = {}) {
  const b = makeBody(), P0 = ctx.convoy.get(from[0]); b.pos.copy(P0.toWorld(new Vector3(from[1], (from[3] ?? D) + 0.05, from[2]))); const goal = new Vector3(), log = [];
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
    for (const Q of [...c.convoy.cars, ...c.convoy.outriders]) for (const m of Q.markers.values()) { if (!['spawn', 'enemy', 'checkpoint', 'ammo', 'health', 'barrel'].includes(m.type)) continue; const h = c.physics.groundBelow(Q.toWorld(new Vector3(m.pos.x, m.pos.y + 0.6, m.pos.z)), 3); expect(h && Math.abs(Q.toLocal(h.point).y - m.pos.y) < 0.12, `${Q.id}:${m.name} floor ${h && Q.toLocal(h.point).y.toFixed(2)} marker ${m.pos.y}`).toBe(true); expect(c.physics.overlapsCapsule(Q.toWorld(new Vector3(m.pos.x, m.pos.y + 0.03, m.pos.z)), 0.25, 1.2, 0.05), `${Q.id}:${m.name} is inside something`).toBe(false); }
  });
  it('gun deck to the harpoon tender on the left and back', () => { const c = world(); c.convoy.place('outrider_c', -12.8, -84); const r = walk(c, ['gundeck', -3, 3], [['gundeck', -5, 3], ['outrider_c', 0.8, 0.8, 'jump']]); expect(r.why ?? '').toBe(''); const r2 = walk(c, ['outrider_c', 0.6, 5.5, OD], [['outrider_c', 1.6, 5.5], ['gundeck', -4.4, 7.6, 'jump']]); expect(r2.why ?? '').toBe(''); });
});
