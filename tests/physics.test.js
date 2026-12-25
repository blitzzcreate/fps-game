import { describe, it, expect } from 'vitest';
import { Vector3 } from 'three';
import { Physics, Platform, makeBody } from '../src/core/physics.js';

const deck = (id, x = 0, z = 0, extra = []) => new Platform({ id, colliders: [{ name: 'deck', c: [0, 6.7, 0], s: [14, 0.6, 40], kind: 'deck' }, ...extra], markers: [] }).teleport(x, 0, z);
const sim = (ph, b, t, { move, g = 20, dt = 1 / 60, each } = {}) => { for (let i = 0; i < Math.round(t / dt); i++) { each?.(i * dt, dt); if (move) { b.vel.x = move.x; b.vel.z = move.z; } b.vel.y -= g * dt; ph.moveBody(b, dt); } };

describe('moveBody', () => {
  it('lands on a deck and stays there', () => {
    const ph = new Physics(); ph.addPlatform(deck('a')); const b = makeBody(); b.pos.set(0, 9, 0);
    sim(ph, b, 2); expect(b.grounded).toBe(true); expect(b.pos.y).toBeCloseTo(7, 2); expect(b.platform.id).toBe('a');
  });
  it('is stopped by walls and slides along them', () => {
    const ph = new Physics(); ph.addPlatform(deck('a', 0, 0, [{ name: 'wall', c: [0, 8, -5], s: [6, 2, 0.5] }])); const b = makeBody(); b.pos.set(0, 7, 0);
    sim(ph, b, 3, { move: { x: 0.5, z: -6 } }); expect(b.pos.z).toBeGreaterThan(-4.75 + 0.33); expect(b.pos.x).toBeGreaterThan(1.2);
  });
  it('steps up small ledges but not tall ones', () => {
    const ph = new Physics(); ph.addPlatform(deck('a', 0, 0, [{ name: 'step', c: [0, 7.18, -5], s: [6, 0.36, 4] }, { name: 'tall', c: [0, 7.5, 5], s: [6, 1, 4] }]));
    const b = makeBody(); b.pos.set(0, 7, 0); sim(ph, b, 0.8, { move: { x: 0, z: -6 } }); expect(b.pos.y).toBeCloseTo(7.36, 1); expect(b.pos.z).toBeLessThan(-3.5);
    const c = makeBody(); c.pos.set(0, 7, 0); sim(ph, c, 1.2, { move: { x: 0, z: 6 } }); expect(c.pos.y).toBeCloseTo(7, 1); expect(c.pos.z).toBeLessThan(2.8);
  });
  it('walks up and down a ramp without leaving the ground', () => {
    const ang = Math.atan2(3, 6); const ph = new Physics(); ph.addPlatform(deck('a', 0, 0, [{ name: 'ramp', c: [0, 7 + 1.5 - 0.1 * Math.cos(ang), -5 - 0.1 * Math.sin(ang)], s: [3, 0.2, Math.hypot(3, 6)], rx: ang }, { name: 'top', c: [0, 9.9, -12], s: [3, 0.2, 8] }]));
    const b = makeBody(); b.pos.set(0, 7, 0); sim(ph, b, 2, { move: { x: 0, z: -5 } }); expect(b.pos.y).toBeCloseTo(10, 1);
    let air = 0; sim(ph, b, 1.9, { move: { x: 0, z: 5 }, each: () => { if (!b.grounded) air++; } }); expect(b.pos.y).toBeCloseTo(7, 1); expect(air).toBeLessThan(3);
  });
  it('fits under a low beam only when crouched', () => {
    const mk = () => { const ph = new Physics(); ph.addPlatform(deck('a', 0, 0, [{ name: 'beam', c: [0, 7 + 1.05 + 0.9, -4], s: [14, 1.8, 0.9] }])); return ph; };
    const s = makeBody(); s.pos.set(0, 7, 0); sim(mk(), s, 1.5, { move: { x: 0, z: -6 } }); expect(s.pos.z).toBeGreaterThan(-3.4);
    const c = makeBody({ height: 0.95 }); c.pos.set(0, 7, 0); sim(mk(), c, 1.5, { move: { x: 0, z: -6 } }); expect(c.pos.z).toBeLessThan(-6);
  });
  it('is carried by a moving, turning platform and keeps its velocity when it jumps', () => {
    const ph = new Physics(), p = deck('a'); ph.addPlatform(p); const b = makeBody(); b.pos.set(2, 7, 3); sim(ph, b, 0.2);
    const local = p.toLocal(b.pos); const drive = (t, dt) => { p.position.x += 4 * dt; p.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), 0.1 * Math.sin(t)); p.commit(dt); };
    sim(ph, b, 3, { each: drive }); expect(p.toLocal(b.pos).distanceTo(local)).toBeLessThan(0.05);
    b.vel.y = 7; drive(3, 1 / 60); ph.moveBody(b, 1 / 60); expect(b.grounded).toBe(false); expect(b.platform).toBe(null); expect(b.vel.x).toBeGreaterThan(3);
  });
  it('can jump between two vehicles and match the new one', () => {
    const ph = new Physics(), a = deck('a'), c = deck('c', 18.5, 0); ph.addPlatform(a); ph.addPlatform(c); const b = makeBody(); b.pos.set(6.4, 7, 0); sim(ph, b, 0.1);
    const each = (t, dt) => { c.position.z -= 3 * dt; c.commit(dt); a.commit(dt); }; b.vel.y = 7.4;
    for (let i = 0; i < 70; i++) { each(0, 1 / 60); b.vel.x = b.grounded ? 0 : 8.5; if (b.grounded) b.vel.z = 0; b.vel.y -= 20 / 60; ph.moveBody(b, 1 / 60); }
    expect(b.platform?.id).toBe('c'); expect(b.vel.length()).toBeLessThan(0.6);
  });
  it('ends up on the salt when it falls off the side', () => {
    const ph = new Physics(); ph.addPlatform(deck('a')); const b = makeBody(); b.pos.set(9, 7, 0); sim(ph, b, 2); expect(b.onSalt).toBe(true); expect(b.platform).toBe(null);
  });
});

describe('raycast', () => {
  it('hits boxes, cylinders and salt with correct normals', () => {
    const ph = new Physics(); ph.addPlatform(deck('a', 0, 0, [{ type: 'cyl', name: 'tank', c: [0, 9, -6], r: 1.5, h: 4 }]));
    const h = ph.raycast(new Vector3(0, 8.5, 0), new Vector3(0, 0, -1), 50); expect(h.distance).toBeCloseTo(4.5, 3); expect(h.normal.z).toBeCloseTo(1, 3);
    const d = ph.raycast(new Vector3(3, 12, 3), new Vector3(0, -1, 0), 50); expect(d.point.y).toBeCloseTo(7, 3); expect(d.collider.name).toBe('deck');
    const s = ph.raycast(new Vector3(30, 12, 3), new Vector3(0, -1, 0), 50); expect(s.surface).toBe('salt'); expect(s.distance).toBeCloseTo(12, 3);
    expect(ph.clearLine(new Vector3(0, 8.5, 0), new Vector3(0, 8.5, -12))).toBe(false); expect(ph.clearLine(new Vector3(4, 8.5, 0), new Vector3(4, 8.5, -12))).toBe(true);
  });
  it('follows a rotated, translated platform', () => {
    const ph = new Physics(); const p = deck('a', 5, 3, [{ name: 'wall', c: [0, 8, -5], s: [6, 2, 0.5] }]); p.teleport(5, 0, 3, Math.PI / 2); ph.addPlatform(p);
    const h = ph.raycast(new Vector3(5, 8, 3), new Vector3(-1, 0, 0), 50); expect(h.distance).toBeCloseTo(4.75, 3); expect(h.normal.x).toBeCloseTo(1, 3);
  });
});
