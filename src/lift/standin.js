// Rough Lift made of a drum, a box and four legs, used while there is no model (lift/lift.glb). It is drawn round the parts of whatever fight stands behind it (src/stubs/lift.js for now), at their markers.
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';
const mat = (name, color, emissive = 0) => new MeshStandardMaterial({ name, color, roughness: 0.55, metalness: 0.2, emissive, emissiveIntensity: emissive ? 1.4 : 0 });

/** Adds it to `platform` round def.mainmagnet.home and returns {root, update(fight)}. */
export function buildStandIn(platform) {
  const [hx, hz] = platform.def.mainmagnet.home, y = platform.marker('lift_home').pos.y, root = new Group(), K = { pot: mat('M_lift_pot', 0xd8a41c), cab: mat('M_lift_cab', 0xe8ddc4), leg: mat('M_lift_leg', 0x3a3d40), wreck: mat('M_lift_wreck', 0x8a4030), bare: mat('M_lift_bare', 0x7a5cff, 0x7a5cff), lamp: mat('M_lift_lamp', 0xfff0c8, 0xfff0c8) }; root.name = 'lift'; root.position.set(hx, y, hz); platform.object3D.add(root);
  const add = (g, m, x, h, z) => { const o = new Mesh(g, m); o.position.set(x, h, z); o.castShadow = o.receiveShadow = true; root.add(o); return o; }; add(new CylinderGeometry(2.5, 2.5, 1.8, 32), K.pot, 0, 3.4, 0); add(new BoxGeometry(2, 1.7, 2), K.cab, 0, 5.2, 0); add(new BoxGeometry(0.3, 0.3, 0.3), K.lamp, 0, 6.4, 0.9); const core = add(new CylinderGeometry(0.8, 0.8, 0.4, 24), K.leg, 0, 2.3, 0);
  const at = (name) => { const p = platform.marker(name).pos; return [p.x - hx, p.y - y, p.z - hz, platform.marker(name).ry]; }, bits = new Map([['core', core]]);
  for (let i = 1; i <= 4; i++) { const [x, h, z, ry] = at(`foot_${i}`); bits.set(`foot_${i}`, add(new CylinderGeometry(0.8, 0.9, 0.5, 16), K.leg, x, h - 0.3, z)); const l = add(new BoxGeometry(0.35, 2.8, 0.35), K.leg, x * 0.85, 1.9, z * 0.85); l.rotation.y = ry; } for (let i = 1; i <= 6; i++) { const [x, h, z, ry] = at(`wreck_${i}`), o = add(new BoxGeometry(2.6, 3, 0.2), K.wreck, x, h, z); o.rotation.y = ry; bits.set(`wreck_${i}`, o); }
  return { root, update(fight) { for (const q of fight.parts) { const o = bits.get(q.name); if (!o) continue; o.visible = q.name === 'core' || q.alive; o.material = q.open ? K.bare : /wreck/.test(q.name) ? K.wreck : K.leg; } } };
}
