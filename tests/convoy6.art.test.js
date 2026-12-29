// Number One Pit as a place: models of the four districts and of what moves in them, whether what one sees is what one stands on, and whether the art does what the hazards say.
import { describe, it, expect, beforeAll } from 'vitest'; import { Box3, DoubleSide, Raycaster, Vector3 } from 'three'; import { bootHeadless, errorsDuring } from './helpers.js'; import { BELT, CAGE, CARS6, PD, ROOF, ST } from '../src/world/layout.js'; import { mainAt, pitGlobals } from '../src/convoy/pitmat.js'; import { getMaterial } from '../src/render/materials.js';
let g, errs; const V = (x, y, z) => new Vector3(x, y, z), DOWN = V(0, -1, 0), art = (id) => g.ctx.convoyArt.arts.find((a) => a.id === id), tris = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.name !== 'shadowCaster') n += o.geometry.index.count / 3; }); return n; };
/** A ray in the frame of a district: against the models (visual) or the colliders. */
const ray = (P, from, dir, far, visual) => g.ctx.physics.raycast(P.toWorld(from.clone()), dir, far, { visual, platforms: [P], salt: false });
const fresh = () => { g.respawn(); g.ctx.convoy.setTrain(6); g.ctx.convoyArt.reset(); g.step(2); };
beforeAll(async () => { errs = await errorsDuring(async () => { g = await bootHeadless('convoy'); g.start(); g.ctx.convoy.setTrain(6); g.step(30); }); }, 120000);

describe('Number One Pit', () => {
  it('boots with a model for every district, within budget', () => {
    expect(errs).toEqual([]); for (const c of CARS6) {
      const a = art(c.id), mats = new Set(), grey = []; expect(a.complete, c.id).toBe(true); expect(a.platform.visualBVH, c.id).toBeTruthy(); a.root.traverse((o) => { if (!o.isMesh || o.name === 'shadowCaster') return; if (/^block_/.test(o.material.name)) grey.push(o.parent.name); mats.add(o.material.name); }); expect(grey, c.id).toEqual([]);
      const n = tris(a.root); expect(n, c.id).toBeLessThan(150000); expect(n, c.id).toBeGreaterThan(40000); expect(mats.size, [...mats].join()).toBeLessThanOrEqual(12); expect(a.parts.filter((p) => p.z).length).toBeGreaterThan(2);
    }
  });
  it('draws every prop, door, bay, lever and breaker, and leaves what is Number One\'s alone', () => {
    const A = g.ctx.convoyArt; for (const c of CARS6) {
      for (const k of c.colliders) if (k.kind === 'prop' || k.kind === 'door' || k.kind === 'cagegate') expect(A.node(c.id, `DYN_${k.name}`), `${c.id} ${k.name}`).toBeTruthy(); for (const n of ['cowl', 'shearer', 'pump_1']) expect(A.node(c.id, `DYN_${n}`)).toBeNull();
      for (const b of c.bays) { expect(A.node(c.id, `JOINT_bay_${b.id}`), b.id).toBeTruthy(); for (const p of b.props) for (const n of ['PLATE', 'PLATEOFF']) expect(A.node(c.id, `${n}_${p}`), p).toBeTruthy(); } for (const b of c.belts) { expect(A.node(c.id, `JOINT_lever_${b.id}`)).toBeTruthy(); if (b.end === 'breaker') for (const i of [1, 2]) expect(A.node(c.id, `JOINT_breaker_${b.id}_${i}`)).toBeTruthy(); }
      const falls = c.colliders.filter((k) => k.kind === 'fall').length; let n = 0; g.ctx.convoy.get(c.id).object3D.traverse((o) => { if (o.name.startsWith('fall:')) { n++; expect(o.visible).toBe(false); expect(tris(o)).toBeLessThan(3000); expect(tris(o)).toBeGreaterThan(300); } }); expect(n).toBe(falls);
    }
  });
  it('a struck prop goes over, its bay comes down with it, and a heap lies where the collider is until it slumps', () => {
    fresh(); const A = g.ctx.convoyArt, P = g.ctx.convoy.get('landing'), prop = A.node('landing', 'DYN_prop_n1'), lit = A.node('landing', 'PLATE_prop_n1'), slab = A.node('landing', 'JOINT_bay_n1'), y0 = slab.position.y, at = prop.position.clone(); g.teleport('landing', 'cp_landing'); g.step(2);
    expect(lit.scale.x).toBe(1); expect(A.props.release('landing', 'n1', 'player')).toBe(true); g.step(20); expect(lit.scale.x).toBeLessThan(0.01); expect(prop.scale.x).toBe(1); expect(prop.quaternion.w).toBeLessThan(0.9999); expect(prop.position.distanceTo(at)).toBeGreaterThan(0.05); expect(slab.position.y).toBeLessThan(y0);
    let low = y0; for (let i = 0; i < 60; i++) { g.step(1); if (slab.scale.x === 1) low = Math.min(low, slab.position.y); } expect(low).toBeLessThan(y0 - 1); expect(prop.scale.x).toBeLessThan(0.01); expect(slab.scale.x).toBeLessThan(0.01); const c = A.props.get('landing', 'n1').fall, m = P.object3D.getObjectByName(`fall:${c.name}`); expect(m.visible).toBe(true);
    const box = new Box3().setFromObject(m), top = P.position.y + PD + ST + ROOF.heap[1]; expect(box.max.y).toBeGreaterThan(top - 0.15); expect(box.max.y).toBeLessThan(top + 0.35); expect(Math.abs((box.min.x + box.max.x) / 2 - c.center.x)).toBeLessThan(0.3); A.props.cut?.('landing', 'n1'); g.step(60); expect(new Box3().setFromObject(m).max.y).toBeLessThan(top - 0.4); g.step(90); expect(m.visible).toBe(false);
    fresh(); g.step(2); expect(prop.scale.x).toBe(1); expect(prop.position.distanceTo(at)).toBeLessThan(1e-3); expect(slab.position.y).toBeCloseTo(y0, 4); expect(slab.scale.x).toBe(1);
  });
  it('a road that is shut looks shut from rib to rib', () => {
    for (const { id, bays } of CARS6) for (const b of bays.filter((x) => x.kind === 'road')) { fresh(); const A = g.ctx.convoyArt, P = g.ctx.convoy.get(id); A.props.release(id, b.id, 'script', { warn: 0.1 }); g.step(60); const c = A.props.get(id, b.id).fall, box = new Box3().setFromObject(P.object3D.getObjectByName(`fall:${c.name}`)), s = P.position; expect(box.min.x, b.id).toBeLessThan(b.rect[0] + 0.1); expect(box.max.x, b.id).toBeGreaterThan(b.rect[2] - 0.1); expect(box.min.z, b.id).toBeLessThan(s.z + b.rect[1] + 0.1); expect(box.max.z, b.id).toBeGreaterThan(s.z + b.rect[3] - 0.1); expect(box.max.y).toBeGreaterThan(s.y + b.roof - 0.1); }
  });
  it('a locked prop is dark; rubber, rolls and levers go with the belt', () => {
    fresh(); const A = g.ctx.convoyArt, lit = A.node('beltroad', 'PLATE_prop_r1'), roll = A.node('beltroad', 'JOINT_breaker_a_1'), lever = A.node('beltroad', 'JOINT_lever_a'); A.props.lock('beltroad', 'r1', true); g.step(1); expect(lit.scale.x).toBeLessThan(0.01); A.props.lock('beltroad', 'r1', false); g.step(1); expect(lit.scale.x).toBe(1);
    const run = () => pitGlobals.uBeltRun.value[0], still = run(); g.step(30); expect(run()).toBe(still); A.belts.setActive('beltroad', true); g.step(90); const a = run(), q = roll.quaternion.clone(), l = lever.quaternion.clone(); g.step(12); expect(run() - a).toBeCloseTo(12 / 60 * BELT.speed, 2); expect(roll.quaternion.angleTo(q)).toBeGreaterThan(0.05); A.belts.set('beltroad', 'a', -1); g.step(150); const b = run(); g.step(12); expect((run() - b + 900) % 1800 - 900).toBeCloseTo(-12 / 60 * BELT.speed, 2); expect(lever.quaternion.angleTo(l)).toBeGreaterThan(1);
  });
  it('the main lights the baked salt and its bulbs, and runs along the road from its box; own lamps burn on', () => {
    fresh(); const A = g.ctx.convoyArt, box = CARS6[2], lampZ = (n) => box.at[2] + box.markers.find((m) => m.name === n).p[2]; g.teleport('rooms', 'cp_rooms'); g.step(3); expect(pitGlobals.uPitMain.value.toArray()).toEqual([1, 1, 0, 1]); const main = A.lamps.find('main_1', g.ctx.convoy.get('rooms'))[0], own = A.lamps.find('own_1', g.ctx.convoy.get('rooms'))[0]; expect(main.on).toBe(false); expect(own.on).toBe(true);
    A.lights.set('rooms', true, 1); g.step(20); expect(mainAt(lampZ('lamp_21'))).toBeGreaterThan(mainAt(lampZ('lamp_1'))); g.step(60); for (const m of box.markers.filter((k) => k.type === 'light' && !k.own)) expect(mainAt(box.at[2] + m.p[2])).toBe(1); expect(main.on).toBe(true); expect(main.intensity).toBeCloseTo(0.8, 2);
    const bulbs = g.ctx.scene.getObjectByName('pitBulbs'); expect(bulbs.visible).toBe(true); expect(bulbs.count).toBe(CARS6.reduce((n, c) => n + c.markers.filter((m) => m.type === 'light').length, 0) + 4); g.ctx.convoy.setTrain(5); g.step(2); expect(bulbs.visible).toBe(false);
  });
  it('the cage has its own looks, and the hoists\' car comes back with the tower', () => {
    fresh(); const A = g.ctx.convoyArt, P = g.ctx.convoy.get(CAGE.id), cage = () => P.object3D.getObjectByName('cage'), car = P.object3D.getObjectByName('model'), rope = g.ctx.convoy.get('landing').object3D.getObjectByName('cageRope'); A.cage.put('top'); g.step(2); expect(cage().visible).toBe(true); expect(tris(cage())).toBeLessThan(4000); expect(car.visible).toBe(false); expect(rope.visible).toBe(true); const short = rope.scale.y; A.cage.put('bottom'); g.step(2); expect(rope.scale.y).toBeGreaterThan(short + CAGE.rise - 1); g.ctx.convoy.setTrain(5); g.step(2); expect(cage().visible).toBe(false); expect(car.visible).toBe(true);
  });
  it('is walked on where it looks solid: floors, benches, belts, steps', () => {
    fresh(); for (const { id, size: [W, , L] } of CARS6) {
      const P = g.ctx.convoy.get(id), bad = [], solid = P.colliders.filter((c) => c.enabled && c.solid !== false && !c.rotated), within = (p) => solid.some((c) => Math.abs(p.x - c.center.x) < c.half.x + 0.12 && Math.abs(p.y - c.center.y) < c.half.y && Math.abs(p.z - c.center.z) < c.half.z + 0.12); let n = 0;
      for (let z = -L / 2 + 0.93; z < L / 2 - 0.6; z += 0.83) for (let x = -W / 2 + 0.83; x < W / 2 - 0.6; x += 0.79) for (const y of [2, 6, 10]) {
        const from = V(x, y, z); if (within(from)) continue; const c = ray(P, from, DOWN, 3.4, false); if (!c || c.normal.y < 0.6 || /tub|chock|pump|prop|barrel|liftcar/.test(c.collider?.kind ?? '') || c.collider?.tags.includes('dynamic')) continue; n++; const v = ray(P, from, DOWN, 3.8, true), d = v ? c.distance - v.distance : -99; if (d > 1.5) continue; /* over everybody's head */ const slope = c.normal.y < 0.97; if (d > (slope ? 0.2 : 0.17) || d < (slope ? -0.25 : -0.07)) bad.push(`${x.toFixed(2)},${(y - c.distance).toFixed(2)},${z.toFixed(2)} ${c.collider?.name} ${d.toFixed(2)}`);
      }
      expect(n).toBeGreaterThan(700); expect(bad.length / n, `${id} ${bad.length}/${n}\n${bad.slice(0, 40).join('\n')}`).toBeLessThan(0.025);
    }
  });
  it('is shut all round: no ray from inside leaves it but by a way out', () => {
    const dirs = []; for (let i = 0; i < 26; i++) { const y = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - y * y), a = i * 2.39996; dirs.push(V(Math.cos(a) * r, y, Math.sin(a) * r)); }
    for (const c of CARS6) { const P = g.ctx.convoy.get(c.id), open = []; let n = 0; for (const m of c.markers) { if (!['enemy', 'checkpoint', 'climb'].includes(m.type)) continue; for (const d of dirs) { const from = V(m.p[0], m.p[1] + 1.5, m.p[2]), h = ray(P, from, d, 90, false), v = ray(P, from, d, 95, true); if (!h || h.collider.kind === 'door') continue; n++; if (!v || (v.distance > h.distance + 1.2 && !/prop|chock|cowl|pump|fall|bay/.test(`${h.collider.kind} ${h.collider.def?.part}`))) open.push(`${m.name} ${d.toArray().map((q) => q.toFixed(2))} ${h.collider.name} ${h.distance.toFixed(1)} ${v?.distance.toFixed(1)}`); } } expect(open.filter((o) => o.endsWith('undefined')), c.id).toEqual([]); /* the rest graze a knocked-off corner */ expect(open.length / n, `${c.id} ${open.length}/${n}\n${open.slice(0, 30).join('\n')}`).toBeLessThan(0.02); }
  });
  it('stops a shot at the face of whatever is cover, and at the salt', () => {
    for (const { id } of CARS6) { const P = g.ctx.convoy.get(id), bad = []; for (const c of P.colliders) { if (!['tub', 'crib', 'pillar', 'bulkhead'].includes(c.kind) || c.def.part === 'sill' || c.def.part === 'lintel') continue; let ok = 0; for (const [ax, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) { const o = c.center.clone(), dir = V(0, 0, 0); o[ax] += s * (c.half[ax] + 0.6); o.y += c.half.y * 0.1; o[ax === 'x' ? 'z' : 'x'] += 0.09; dir[ax] = -s; const h = ray(P, o, dir, 2.6, true); if (h && h.distance > 0.35 && h.distance < 1.2) ok++; } if (ok < 2) bad.push(`${c.name} ${ok}/4`); } expect(bad, id).toEqual([]); }
  });
  it('nobody who rides a belt is hit by anything one sees', () => {
    for (const c of CARS6) { const P = g.ctx.convoy.get(c.id); for (const b of c.belts) for (let i = 1; i < b.pts.length; i++) { const [ax, az] = b.pts[i - 1], [bx, bz] = b.pts[i], l = Math.hypot(bx - ax, bz - az), d = V((bx - ax) / l, 0, (bz - az) / l), far = l - 0.7 - (b.end === 'breaker' ? BELT.breaker : 0.6); for (const u of [0.25, 1.0, 1.85]) for (const n of [-0.35, 0, 0.35]) { const h = ray(P, V(ax + d.x * 0.6 - d.z * n, b.y + u, az + d.z * 0.6 + d.x * n), d, far, true); expect(h && `${c.id} ${b.id} ${u} ${n} ${h.distance.toFixed(2)}`).toBeNull(); } } }
  });
  it('the headframe stands as the environment wants it', () => { const s = g.ctx.assets.scene('convoy/pit_headframe'); if (!s) return; for (const n of ['WHEEL_1', 'WHEEL_2']) expect(s.getObjectByName(n)).toBeTruthy(); expect(tris(s)).toBeLessThan(40000); const b = new Box3().setFromObject(s); expect(b.min.y).toBeLessThan(0.05); expect(b.max.y).toBeGreaterThan(34); });
  it('what throws the shadow of the cap lamp leaves the doorways open', async () => {
    const a = art('landing'); await a.buildLods(false); const L = a.casters, side = L[0].material.side, bad = [], R = new Raycaster(), P = a.platform; let n = 0; L[0].material.side = DoubleSide; a.root.updateMatrixWorld(true);
    try { for (const [from, to] of [[V(1.7, 6, 17.3), V(-12, 5.5, 17.3)], [V(6, 6, 17.5), V(-12, 6, 17.4)], [V(0, 6, 16), V(0, 5.6, 1)], [V(0, 6, 16), V(12, 5.6, 17.5)]]) for (let i = 0; i < 40; i++) {
      const d = to.clone().sub(from).add(V(Math.sin(i * 2.4) * i * 0.07, Math.cos(i * 2.4) * i * 0.035, Math.sin(i * 2.4 + 1) * i * 0.07)), far = d.length(); d.normalize(); const seen = ray(P, from, d, far, true); R.set(P.toWorld(from.clone(), V(0, 0, 0)), d); R.near = 1.6; R.far = 40; const h = R.intersectObjects(L, false)[0]; n++; if (h && h.distance < (seen?.distance ?? far) - 0.45) bad.push(`${i} ${h.distance.toFixed(1)} before ${(seen?.distance ?? far).toFixed(1)}`);
    } } finally { L[0].material.side = side; } expect(n).toBe(160); expect(bad).toEqual([]);
  }, 60000);
  it('the timber is timber: no other part of the game has taken the name of a paint of the pit', () => { for (const n of ['M_p_wood', 'M_p_salt', 'M_p_iron', 'M_p_dark']) expect(getMaterial(n).isWearMaterial, n).toBe(true); expect(getMaterial('M_p_wood').constructor).not.toBe(getMaterial('M_p_iron').constructor); });
});
