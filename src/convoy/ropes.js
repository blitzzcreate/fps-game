// The look of the ropeway in the town: the cables with the sheaves that carry them, the lamps on the pylons, and the buckets' model. It only looks at what town/ropeway.js does.
import { BufferAttribute, BufferGeometry, DataTexture, Group, InstancedMesh, LatheGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace, Vector2, Vector3 } from 'three';
import { toSkinned } from '../core/geometry.js'; import { palettize } from './palette.js'; import { townGlobals } from './townmat.js';
const R = 0.021, SIDES = 5, LAY = 0.16 /* metres of one turn of the strands */, SHEAVE = 0.115, LAMP = { white: [1, 0.86, 0.66, 0.55], amber: [1, 0.4, 0.05, 1.5], dark: [0, 0, 0, 0] }, _d = new Vector3(), _o = new Object3D();

/** Six strands laid round a core, as a small tile: across the cable and once round. */
function strands() { const n = 16, a = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const t = ((x + y * 1) / n) * 2 % 1, k = 46 + 120 * Math.sin(Math.PI * t) ** 1.4; a.set([k, k * 0.95, k * 0.88, 255], (y * n + x) * 4); } const t = new DataTexture(a, n, n); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = SRGBColorSpace; t.needsUpdate = true; return t; }
/** Tube along straight pieces, in one geometry. u runs along the cable in turns, v round it. */
function tube(pts) {
  const pos = [], nor = [], uv = [], idx = []; let s = 0; const a = new Vector3(), b = new Vector3(), u = new Vector3(), v = new Vector3(), UP = new Vector3(0, 1, 0);
  for (let i = 1; i < pts.length; i++) { a.set(...pts[i - 1]); b.set(...pts[i]); const L = _d.subVectors(b, a).length(); _d.divideScalar(L); u.crossVectors(_d, UP).normalize(); v.crossVectors(u, _d); const o = pos.length / 3;
    for (const [p, l] of [[a, s], [b, s + L]]) for (let k = 0; k <= SIDES; k++) { const t = (k / SIDES) * Math.PI * 2, c = Math.cos(t), n = Math.sin(t); nor.push(u.x * c + v.x * n, u.y * c + v.y * n, u.z * c + v.z * n); pos.push(p.x + R * (u.x * c + v.x * n), p.y + R * (u.y * c + v.y * n), p.z + R * (u.z * c + v.z * n)); uv.push(l / LAY, k / SIDES); }
    for (let k = 0; k < SIDES; k++) { const p = o + k, q = p + SIDES + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); } s += L; }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}

export class Ropes {
  /** ropeway: () => convoyArt.ropeway. */
  constructor(ctx, arts, lamps, ropeway) { this.ctx = ctx; this.lamps = lamps; this.ropeway = ropeway; this.arts = arts.filter((a) => a.vehicle.def.train === 4); this.lines = []; this.buckets = []; this.t = 0; ctx.assets.loadModel('convoy/town_bucket'); }
  build() {
    const wheel = new LatheGeometry([[0.02, -0.03], [SHEAVE + 0.028, -0.03], [SHEAVE, -0.008], [SHEAVE, 0.008], [SHEAVE + 0.028, 0.03], [0.02, 0.03]].map(([x, y]) => new Vector2(x, y)), 14); wheel.rotateZ(Math.PI / 2); /* its axle lies along local X */ const spoke = new MeshStandardMaterial({ color: 0x5d5a55, roughness: 0.42, metalness: 0.85, name: 'rope_sheave' });
    for (const art of this.arts) for (const def of art.vehicle.def.lines ?? []) {
      const map = strands(), mesh = new Mesh(tube(def.pts), new MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.7, name: 'rope_cable' })); mesh.name = `cable_${def.id}`; mesh.castShadow = true; art.platform.object3D.add(mesh);
      const wheels = [], P = def.pts.map((p) => new Vector3(...p)); for (let i = 1; i < P.length - (def.end === 'tippler' ? 0 : 1); i++) for (const g of [-1, 1]) { const d = g < 0 || i === P.length - 1 ? _d.subVectors(P[i], P[i - 1]) : _d.subVectors(P[i + 1], P[i]); d.y = 0; d.normalize(); wheels.push({ x: P[i].x + d.x * 0.3 * g, y: P[i].y + SHEAVE + R, z: P[i].z + d.z * 0.3 * g, ry: Math.atan2(d.x, d.z) }); }
      const sheaves = new InstancedMesh(wheel, spoke, wheels.length); sheaves.name = `sheaves_${def.id}`; art.platform.object3D.add(sheaves);
      const l = { art, def, mesh, map, sheaves, wheels, s: 0, turned: NaN, lamp: null, lights: this.lamps.list.filter((q) => q.platform === art.platform && new RegExp(`^(pylon|portal)_${def.id}_`).test(q.name ?? '')) }; this.lines.push(l); this._turn(l); sheaves.computeBoundingSphere();
    }
    for (const v of this.ctx.convoy.buckets) this._bucket(v.platform);
  }
  /** One skinned mesh a paint, or the grey box the hazards know how to handle. */
  _bucket(P) { const s = this.ctx.assets.instance?.('convoy/town_bucket'); if (!s) return false; const g = new Group(); g.name = 'bucketArt'; g.add(s); palettize(g); toSkinned(g, { radius: 3.4 }); for (const m of g.children) if (m.isSkinnedMesh) { m.boundingSphere.center.set(0, -1.5, 0); m.castShadow = !/glow/.test(m.material.name); } P.object3D.getObjectByName('blockout')?.removeFromParent(); P.object3D.add(g); this.buckets.push({ P, g, box: g.getObjectByName('plate_box') ?? null }); return true; }
  _turn(l) { if (l.s === l.turned) return; l.turned = l.s; l.wheels.forEach((w, i) => { _o.position.set(w.x, w.y, w.z); _o.rotation.set((l.s / SHEAVE) % (Math.PI * 2), w.ry, 0, 'YXZ'); _o.updateMatrix(); l.sheaves.setMatrixAt(i, _o.matrix); }); l.sheaves.instanceMatrix.needsUpdate = true; }
  update(dt) {
    townGlobals.uTownTime.value += dt; if (this.ctx.convoy.train !== 4) return; const way = this.ropeway(), storm = this.ctx.environment?.storm ?? 0; townGlobals.uWind.value = 0.55 + 0.45 * Math.sin(townGlobals.uTownTime.value * 0.23) ** 2 + storm; townGlobals.uBoil.value = 0.25 + 0.75 * (this.ctx.convoyArt?.boilers?.pressure ?? 0);
    const on = this.ctx.player?.body?.platform; for (const b of this.buckets) if (b.box) b.box.scale.setScalar(on && (on === b.P || on.id === b.P.id) ? 1e-3 : 1); // it would hang before the rider's eyes
    for (const l of this.lines) {
      const r = way?.line?.(l.art.id, l.def.id) ?? way?.lines?.find((q) => q.id === l.def.id && (q.platform?.id ?? q.platform) === l.art.id), up = r?.state !== 'down'; l.mesh.visible = up; const v = up ? r?.v ?? 0 : 0;
      if (v && dt > 0) { l.s += v * dt; l.map.offset.x = -(l.s / LAY) % 1; this._turn(l); }
      const lamp = up ? r?.lamp ?? 'dark' : 'dark'; if (lamp !== l.lamp) { l.lamp = lamp; const c = LAMP[lamp] ?? LAMP.dark; for (const q of l.lights) { q.on = c[3] > 0; q.col.setRGB(c[0], c[1], c[2]); q.intensity = c[3]; } }
    }
  }
  reset() { for (const l of this.lines) l.lamp = null; }
}
