// A plain working ropeway for the convoy stand-in and the tests: buckets travel their lines, can be ridden, released, held and cut down. No looks, no sound, no warnings.
// The real one lives in src/convoy/town/ (section 16 of docs/ARCHITECTURE.md). What matters in both: buckets are moved from convoy.onTick(), never from update().
import { Vector3, Object3D } from 'three'; import { BUCKET } from '../world/layout.js';
const _a = new Vector3(), _b = new Vector3(), DOWN = new Vector3(0, -1, 0);

/** A line as a path. at(s) is the point on the cable s metres from its first support, in the section's frame. */
export class Cable {
  constructor(pts) { this.pts = pts.map((p) => new Vector3(...p)); this.at0 = [0]; for (let i = 1; i < pts.length; i++) this.at0.push(this.at0[i - 1] + this.pts[i].distanceTo(this.pts[i - 1])); this.length = this.at0.at(-1); }
  at(s, out = new Vector3()) { let i = 1; while (i < this.pts.length - 1 && s > this.at0[i]) i++; return out.lerpVectors(this.pts[i - 1], this.pts[i], Math.min(1, Math.max(0, (s - this.at0[i - 1]) / (this.at0[i] - this.at0[i - 1])))); }
  /** Metres along the line at the point nearest to p. */
  nearest(p) { let best = 0, bd = Infinity; for (let i = 1; i < this.pts.length; i++) { const a = this.pts[i - 1], d = _a.subVectors(this.pts[i], a), t = Math.min(1, Math.max(0, _b.subVectors(p, a).dot(d) / d.lengthSq())), q = _b.copy(a).addScaledVector(d, t).distanceTo(p); if (q < bd) { bd = q; best = this.at0[i - 1] + t * (this.at0[i] - this.at0[i - 1]); } } return best; }
}

export function createRopeway(ctx) {
  const C = ctx.convoy, free = [...C.buckets], lines = [], buckets = [], active = new Set(), heaps = [];
  for (const P of C.trainCars(4)) for (const d of P.def.lines) lines.push({ id: d.id, platform: P.id, pts: d.pts, speed: d.speed, spacing: d.spacing, state: 'running', def: d, P, path: new Cable(d.pts), hold: 0 });
  const get = (id, l) => lines.find((x) => x.platform === id && x.id === l) ?? null, emit = (n, e) => ctx.events.emit(n, e), tub = (b) => b.vehicle.collider('tub');
  const plate = (b) => { const n = new Object3D(); n.position.copy(b.vehicle.marker('plate').pos); b.vehicle.object3D.add(n); b.node = n; b.target = { team: 'neutral', alive: true, root: n, platform: b.vehicle, radius: 0.5, hitboxes: [{ node: n, type: 'sphere', c: [0, 0, 0], r: 0.25, zone: 'plate', mult: 0, surface: 'metal' }], onDamage: (i) => { if (i.team === 'player') api.release(b, 'player'); return { dealt: 0, killed: false }; } }; ctx.combat?.register(b.target); };
  const enter = (l, s) => { const v = free.shift(); if (!v) return null; const b = { id: v.id, platform: l.platform, line: l, s, pos: l.P.toWorld(l.path.at(s)), full: true, state: 'riding', t: 0, vy: 0, vehicle: v.platform, node: null }; C.put(v.id, b.pos.x, b.pos.y, b.pos.z); tub(b).enabled = true; plate(b); buckets.push(b); emit('bucket:enter', { bucket: b }); return b; };
  const drop = (b, quiet) => { const v = C.vehicle(b.id); buckets.splice(buckets.indexOf(b), 1); ctx.combat?.unregister(b.target); b.node.removeFromParent(); C.hide(v.id); free.push(v); b.state = 'gone'; if (!quiet) emit('bucket:gone', { bucket: b }); };
  const under = (b, out) => { const h = ctx.physics.raycast(_a.copy(b.pos).setY(b.pos.y - BUCKET.drop - BUCKET.h - 0.05), DOWN, 30, { solidOnly: true, platforms: [b.line.P] }); return h ? out.copy(h.point) : out.copy(b.pos).setY(0); };
  /** Hurt whatever stands within r of a point. */
  const strike = (p, r, robots, player, weapon) => { let hits = 0; for (const t of [...(ctx.combat?.targets ?? [])]) { if (!t.alive || (t.team !== 'enemy' && t.team !== 'player')) continue; t.aimPoint?.(_b) ?? _b.setFromMatrixPosition(t.root.matrixWorld); if (Math.hypot(_b.x - p.x, _b.z - p.z) > r || Math.abs(_b.y - p.y) > 3) continue; hits++; ctx.combat.damage(t, { amount: t.team === 'player' ? player : robots, point: _b.clone(), normal: new Vector3(0, 1, 0), dir: new Vector3(_b.x - p.x, 0, _b.z - p.z).normalize(), zone: 'body', weapon, team: 'neutral', source: weapon, type: 'melee', impulse: 6 }); } return hits; };
  const land = (b, p) => { const P = b.line.P, pool = P.colliders.filter((c) => c.kind === 'heap'), c = pool.find((x) => !x.enabled) ?? heaps.find((h) => h.P === P).c; const old = heaps.findIndex((h) => h.c === c); if (old >= 0) heaps.splice(old, 1); P.toLocal(p, c.center); c.center.y += c.half.y; c.enabled = true; c.refresh(); P.refreshBounds(); heaps.push({ c, P, t: 14 }); emit('bucket:land', { bucket: b, pos: p.clone(), platform: P.id, hits: strike(p, 2.4, 260, 35, 'salt') }); };
  const api = {
    lines, buckets, pool: free,
    /** Buckets all along the lines of a section, or none. */
    setActive(id, on = true) { if (on === active.has(id)) return; if (!on) { active.delete(id); for (const b of buckets.filter((x) => x.platform === id)) drop(b); return; } if (C.train !== 4 || !lines.some((l) => l.platform === id)) return; active.add(id); for (const l of lines) if (l.platform === id && l.state !== 'down') for (let s = l.path.length - l.spacing / 2; s >= 0; s -= l.spacing) enter(l, s); },
    hold(id, l, seconds) { const x = get(id, l); if (!x || x.state === 'down') return; x.hold = seconds; if (x.state !== 'held') { x.state = 'held'; emit('ropeway:hold', { platform: id, line: l, on: true }); } },
    release(b, by = 'script') { if (!b?.full || b.state !== 'riding') return false; b.state = 'tipping'; b.full = false; b.t = 0.5; tub(b).enabled = false; emit('bucket:release', { bucket: b, by, pos: b.pos.clone() }); return true; },
    nearest(p, max = Infinity) { let best = null, bd = max; for (const b of buckets) { const d = b.pos.distanceTo(p); if (d < bd) { bd = d; best = b; } } return best; },
    below: (b, out = new Vector3()) => under(b, out),
    cut(id, l, at = 0) { const x = get(id, l); if (!x || x.state === 'down') return; x.state = 'down'; emit('ropeway:cut', { platform: id, line: l, pos: x.P.toWorld(new Vector3(...x.pts[at])) }); for (const b of buckets) if (b.line === x) { b.state = 'falling'; b.vy = 0; emit('bucket:fall', { bucket: b, pos: b.pos.clone() }); } },
    clear() { for (const b of [...buckets]) drop(b, true); active.clear(); for (const l of lines) { l.state = 'running'; l.hold = 0; } for (const h of heaps) h.c.enabled = false; heaps.length = 0; },
    /** Aim points follow the buckets. Call once per tick after the vehicles have moved. */ update() { for (const b of buckets) b.node.updateWorldMatrix(true, false); },
  };
  C.onTick((dt) => {
    if (C.train !== 4) { if (buckets.length || active.size) api.clear(); return; }
    for (let i = heaps.length - 1; i >= 0; i--) if ((heaps[i].t -= dt) <= 0) { heaps[i].c.enabled = false; heaps.splice(i, 1); }
    for (const l of lines) {
      if (l.state === 'held' && (l.hold -= dt) <= 0) { l.state = 'running'; emit('ropeway:hold', { platform: l.platform, line: l.id, on: false }); } const v = l.state === 'running' ? l.speed * dt : 0; let last = Infinity;
      for (const b of buckets.filter((x) => x.line === l)) {
        if (b.state === 'falling') { b.vy += 20 * dt; b.pos.y -= b.vy * dt; const y = under(b, _b).y + BUCKET.drop + BUCKET.h; if (b.pos.y <= y + 0.1) { strike(_b.clone(), 1.6, 80, 80, 'bucket'); drop(b); continue; } }
        else { b.s += v; if (b.s >= l.path.length) { drop(b); continue; } l.P.toWorld(l.path.at(b.s, b.pos), b.pos); if (b.state === 'tipping' && (b.t -= dt) <= 0) { b.state = 'empty'; tub(b).enabled = true; land(b, under(b, _b).clone()); } last = Math.min(last, b.s); }
        C.move(b.id, b.pos.x, b.pos.y, b.pos.z);
      }
      if (active.has(l.platform) && l.state === 'running' && last >= l.spacing) enter(l, last === Infinity ? 0 : last - l.spacing);
    }
  });
  return api;
}
