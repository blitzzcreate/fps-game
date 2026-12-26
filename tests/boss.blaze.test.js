// Burning wreckage: flames stay with what burns, on the ground and in the air.
import { describe, it, expect } from 'vitest'; import { Object3D, Vector3 } from 'three'; import { bootHeadless } from './helpers.js';
import { Blaze, Carrier } from '../src/boss/blaze.js'; import { asPlatform } from '../src/fx/util.js'; import { O } from '../src/fx/puffs.js';

const STRIDE = 44, DT = 1 / 60;
const boot = async () => { const g = await bootHeadless('fx', { models: false }); g.start(); g.step(5); g.ctx.fx.reset(); const node = new Object3D(); node.position.set(-30, 1, -120); g.ctx.scene.add(node); node.updateMatrixWorld(true); return { g, fx: g.ctx.fx, node }; };
/** Offsets (metres) between the burning thing and each of its flames; smoke is not counted. */
const flames = (fx, node) => { const p = fx.puffs, out = []; for (let i = 0; i < p.n; i++) { const o = i * STRIDE; if (p.d[o + O.MODE] === 1) out.push(Math.hypot(p.d[o] - node.position.x, p.d[o + 1] - node.position.y, p.d[o + 2] - node.position.z)); } return out; };
const fly = ({ g, node }, blaze, vel, seconds, gravity = 0) => { for (let i = 0; i < seconds * 60; i++) { vel.y -= gravity * DT; node.position.addScaledVector(vel, DT); node.updateMatrixWorld(true); blaze.update(DT); g.step(1, DT); } };

describe('burning wreckage', () => {
  it('the FX module still takes the carrier for a platform', async () => { const { g, node } = await boot(), c = new Carrier(node); expect(asPlatform(g.ctx, c)).toBe(c); });
  it('swept along the salt at 26 m/s, the flames keep up', async () => { const s = await boot(), b = new Blaze(s.g.ctx, s.node, { scale: 1.7 }); fly(s, b, new Vector3(0, 0, 26), 3); const d = flames(s.fx, s.node); expect(d.length).toBeGreaterThan(1); expect(Math.max(...d)).toBeLessThan(3.5); });
  it('thrown through the air it leaves no flames hanging there, only a ribbon', async () => { const s = await boot(), b = new Blaze(s.g.ctx, s.node, { scale: 1.7 }); fly(s, b, new Vector3(9, 16, 6), 1.2, 11); fly(s, b, new Vector3(9, -8, 6), 0.4, 11); expect(flames(s.fx, s.node).filter((d) => d > 3.5)).toEqual([]); expect(s.fx.trails.list.some((t) => t.on)).toBe(true); });
  it('stopping puts it out', async () => { const s = await boot(), b = new Blaze(s.g.ctx, s.node); fly(s, b, new Vector3(0, 0, 26), 1); b.stop(); s.g.step(180, DT); expect(flames(s.fx, s.node)).toEqual([]); expect(s.fx.list.length).toBe(0); });
});
