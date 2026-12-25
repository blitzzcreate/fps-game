// Blockout: every collider as a plain box, coloured by kind.
import { Mesh, BoxGeometry, CylinderGeometry, MeshStandardMaterial } from 'three';
const COL = { deck: 0x77746c, hull: 0x3a3d40, container: 0xa8481c, crate: 0x8a6d3b, cover: 0x4c5a63, rail: 0xc9961a, tank: 0xb9b4a8, wall: 0x59605f, cabin: 0x4d6a69, machinery: 0x5c5750, stairs: 0x99907c, ramp: 0x99907c, catwalk: 0x99907c, pillar: 0x444444, girder: 0xc06a1e, door: 0xb02a1a, gantry: 0xd3a21c, load: 0xc0392b, saltfill: 0xe8e2d6, bin: 0x6b5a48, house: 0x6f7470, stack: 0x3b3733, bulwark: 0x3f5560, carriage: 0x7f1d1d, plinth: 0x35506b, pit: 0x4a4744, tower: 0x6d6250, curb: 0xc9961a, pipe: 0x8b7f6a };
export function create(ctx) {
  const mats = {}, dynamic = []; for (const P of [...ctx.convoy.cars, ...ctx.convoy.outriders]) for (const c of P.colliders) {
    const m = new Mesh(c.type === 'cyl' ? new CylinderGeometry(c.half.x, c.half.x, c.half.y * 2, 28) : new BoxGeometry(c.half.x * 2, c.half.y * 2, c.half.z * 2), (mats[c.kind] ??= new MeshStandardMaterial({ color: COL[c.kind] ?? 0x888888, roughness: 0.75, metalness: 0.15 }))); m.position.copy(c.center); m.quaternion.copy(c.quat); m.castShadow = m.receiveShadow = true; m.name = c.name; P.object3D.add(m); if (c.tags.includes('dynamic')) dynamic.push([c, m]);
  }
  return { door(id, name, open) { const c = ctx.convoy.get(id).collider(name); c.enabled = !open; }, shutter() {}, couplingBlast() {}, gantry: { setActive() {} }, vents: { setActive() {} }, barrels: [], update() { for (const [c, m] of dynamic) { m.position.copy(c.center); m.visible = c.enabled; } } };
}
