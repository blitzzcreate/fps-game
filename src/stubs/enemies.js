// Capsule dummies that stand on their marker and take damage.
import { Mesh, CapsuleGeometry, MeshStandardMaterial, Vector3 } from 'three';
export function create(ctx) {
  const list = []; const geo = new CapsuleGeometry(0.35, 1.1, 6, 14), mat = new MeshStandardMaterial({ color: 0x9a3020, roughness: 0.5 });
  const api = {
    list, get alive() { return list.filter((e) => e.alive); }, count: (tag) => list.filter((e) => e.alive && (!tag || e.tag === tag)).length,
    spawn(type, { platform, marker, pos, tag = null, line = null } = {}) { const P = typeof platform === 'string' ? ctx.convoy.get(platform) : platform, rope = line && P.def.lines?.find((x) => x.id === (line.id ?? line)), l = marker ? P.marker(marker?.name ?? marker).pos.clone() : pos ? pos.clone() : rope ? new Vector3(...rope.pts[1]).setY(rope.pts[1][1] - 1.9) /* a lineman under its cable */ : new Vector3(); const m = new Mesh(geo, mat); m.position.copy(l); m.position.y += 0.9; m.castShadow = true; P.object3D.add(m); const e = { type, tag, alive: true, health: 100, platform: P, root: m }; e.target = { team: 'enemy', alive: true, root: m, platform: P, radius: 1.6, hitboxes: [{ node: m, type: 'capsule', r: 0.36, h: 1.8, zone: 'body', mult: 1 }, { node: m, type: 'sphere', c: [0, 0.75, 0], r: 0.25, zone: 'head', mult: 2.2 }], aimPoint: (o) => o.setFromMatrixPosition(m.matrixWorld), onDamage: (i) => { e.health -= i.amount; if (e.health <= 0) api.kill(e, i); return { dealt: i.amount, killed: !e.alive }; } }; ctx.combat.register(e.target); list.push(e); ctx.events.emit('enemy:spawn', { enemy: e }); return e; },
    kill(e, info = {}) { if (!e.alive) return; e.alive = e.target.alive = false; ctx.combat.unregister(e.target); e.root.removeFromParent(); ctx.events.emit('enemy:death', { enemy: e, type: e.type, pos: new Vector3().setFromMatrixPosition(e.root.matrixWorld), platform: e.platform, info }); },
    clear() { for (const e of list) if (e.alive) { e.alive = e.target.alive = false; ctx.combat.unregister(e.target); e.root.removeFromParent(); } list.length = 0; }, update() { for (const e of list) if (e.alive) e.root.updateWorldMatrix(true, false); }, reset() { api.clear(); },
  }; return api;
}
