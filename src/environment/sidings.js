// The Terminus seen from inside its walls, as data: where the sidings round the yard run. The ground shader draws ballast, sleepers and rails from it, yard.js puts wagons on it.
// World metres, forward -Z. The yard stands at |x| < 20, z 104..-144; everything within 60 m of it, and the main line at x = 34 along it, belongs to the yard's own art (src/convoy).
export const KEEP = { x: 80, z0: -204, z1: 164 };
/** Main line outside the right wall. */
export const LINE_X = 34;
/** Bundles of parallel roads: start x, z of the first road, heading in degrees (0 = -Z, 90 = +X), number of roads, metres between them, length, how full of wagons (0..1). Roads are added to the right of the heading. */
export const SIDINGS = [
  { x: 88, z: 760, a: 0, n: 9, gap: 5.6, len: 1700, full: 0.42 },
  { x: -132.8, z: 700, a: 0, n: 9, gap: 5.6, len: 1500, full: 0.42 },
  { x: -170, z: 120, a: -58, n: 6, gap: 5.6, len: 1100, full: 0.35 },
  { x: 165, z: -120, a: 47, n: 6, gap: 5.6, len: 1200, full: 0.35 },
  { x: -40, z: -300, a: 4, n: 4, gap: 5.6, len: 720, full: 0.40 }, // closes in on the main line
  { x: LINE_X, z: 5200, a: 0, n: 2, gap: 5.6, len: 5200 - KEEP.z1, full: 0 }, // out to the stalled trains
  { x: LINE_X, z: KEEP.z0, a: 0, n: 2, gap: 5.6, len: 5000, full: 0 }, // and on into the town
].map((s) => { const r = (s.a * Math.PI) / 180; return { ...s, dx: Math.sin(r), dz: -Math.cos(r) }; });
export const NROAD = SIDINGS.length;
/** Head Office, end of the company line (biome 'office', world coordinates of the tower): the line to the yard with the station that ends at the tower's foot, the goods sidings on its other side, the old line out over the salt. */
export const OFFICE_ROADS = [
  { x: 40, z: -34, a: 53.9, n: 2, gap: 5.6, len: 1390, full: 0 }, { x: 46.6, z: -24.9, a: 53.9, n: 4, gap: 5.6, len: 330, full: 0.46 },
  { x: -51, z: 196, a: 0, n: 4, gap: 5.6, len: 440, full: 0.42 }, { x: -57, z: -40, a: -64, n: 1, gap: 5.6, len: 5000, full: 0 },
].map((s) => { const r = (s.a * Math.PI) / 180; return { ...s, dx: Math.sin(r), dz: -Math.cos(r) }; });
/** Point on road i of a bundle, t metres along, d metres to its right. */
export const onRoad = (s, i, t, d = 0) => { const o = i * s.gap + d; return [s.x + s.dx * t - s.dz * o, s.z + s.dz * t + s.dx * o]; };
/** Uniform values for the ground: [x, z, dx, dz], [roads, gap, length, seed] per bundle. */
export const roadUniforms = (list = SIDINGS) => { const a = Array.from({ length: NROAD }, (_, i) => list[i] ?? { x: 1e5, z: 1e5, dx: 0, dz: -1, n: 1, gap: 5.6, len: 0 }); return [a.map((s) => [s.x, s.z, s.dx, s.dz]), a.map((s, i) => [s.n, s.gap, s.len, i * 7.3])]; };
/** Inside the part of the world that belongs to the yard's own art. */
export const inKeep = (x, z, m = 0) => Math.abs(x) < KEEP.x + m && z > KEEP.z0 - m && z < KEEP.z1 + m;
