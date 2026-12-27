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
/** Point on road i of a bundle, t metres along, d metres to its right. */
export const onRoad = (s, i, t, d = 0) => { const o = i * s.gap + d; return [s.x + s.dx * t - s.dz * o, s.z + s.dz * t + s.dx * o]; };
/** Uniform values for the ground: [x, z, dx, dz], [roads, gap, length, seed] per bundle. */
export const roadUniforms = () => [SIDINGS.map((s) => [s.x, s.z, s.dx, s.dz]), SIDINGS.map((s, i) => [s.n, s.gap, s.len, i * 7.3])];
/** Inside the part of the world that belongs to the yard's own art. */
export const inKeep = (x, z, m = 0) => Math.abs(x) < KEEP.x + m && z > KEEP.z0 - m && z < KEEP.z1 + m;
