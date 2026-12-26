// Smoke, fire and explosion solver that renders straight to flipbook data (Blender's Mantaflow bindings are broken in the headless wheel).
// MAC grid, BFECC advection, multigrid pressure solve, vorticity confinement, fuel and heat. The grid is expanding and moving: it tracks the
// cloud so that every frame fills the picture. Each frame is integrated along the view axis into 11 float planes of W x W:
//   light arriving from right, left, top, bottom, front, back (single scattering plus two softened octaves), alpha, heat, motion x, motion y, extent
// Build: g++ -O3 -march=native -ffast-math -fopenmp fluid.cpp -o fluid      Usage: fluid <scene> <res> <W> <frames> <seed> <out.raw> [key=value ...]
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <map>
#include <string>
#include <vector>
#include <omp.h>
using std::vector; using std::max; using std::min; typedef vector<float> F;
struct V3 { float x, y, z; }; static inline V3 operator+(V3 a, V3 b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; } static inline V3 operator-(V3 a, V3 b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; } static inline V3 operator*(V3 a, float s) { return {a.x * s, a.y * s, a.z * s}; }
static std::map<std::string, float> P; static float par(const char* k, float d) { auto i = P.find(k); return i == P.end() ? d : i->second; }

// ── noise
static inline uint32_t hsh(int x, int y, int z, int s) { uint32_t h = x * 374761393u + y * 668265263u + z * 2147483647u + s * 1274126177u; h = (h ^ (h >> 13)) * 1274126177u; h ^= h >> 16; h *= 2246822519u; return h ^ (h >> 13); }
static inline float hf(int x, int y, int z, int s) { return (hsh(x, y, z, s) & 0xffffff) / 8388608.0f - 1.0f; }
static float vnoise(float x, float y, float z, int s) { int i = (int)floorf(x), j = (int)floorf(y), k = (int)floorf(z); float u = x - i, v = y - j, w = z - k; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); w = w * w * w * (w * (w * 6 - 15) + 10); float r = 0; for (int c = 0; c < 8; c++) r += hf(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2), s) * ((c & 1) ? u : 1 - u) * ((c >> 1 & 1) ? v : 1 - v) * ((c >> 2) ? w : 1 - w); return r; }
static float fbm(float x, float y, float z, int s, int o = 4, float g = 0.5f) { float a = 1, r = 0, n = 0; for (int i = 0; i < o; i++) { r += a * vnoise(x, y, z, s + i * 17); n += a; a *= g; x *= 2.03f; y *= 2.01f; z *= 1.99f; } return r / n; }
static V3 curl(float x, float y, float z, int s, int o) { const float e = 0.03f; auto A = [&](int c, float X, float Y, float Z) { return fbm(X + c * 31.7f, Y - c * 17.3f, Z + c * 7.9f, s, o, 0.6f); }; return {(A(2, x, y + e, z) - A(2, x, y - e, z) - A(1, x, y, z + e) + A(1, x, y, z - e)) / (2 * e), (A(0, x, y, z + e) - A(0, x, y, z - e) - A(2, x + e, y, z) + A(2, x - e, y, z)) / (2 * e), (A(1, x + e, y, z) - A(1, x - e, y, z) - A(0, x, y + e, z) + A(0, x, y - e, z)) / (2 * e)}; }

static int NX, NY, NZ; static bool FLOOR = false; // solid ground under the domain
static inline size_t id(int i, int j, int k) { return (size_t)k * NX * NY + (size_t)j * NX + i; }
struct Frame { V3 c; float h; }; // world position of the grid centre and cell size
static inline V3 toGrid(const Frame& f, V3 w) { return {(w.x - f.c.x) / f.h + NX * 0.5f, (w.y - f.c.y) / f.h + NY * 0.5f, (w.z - f.c.z) / f.h + NZ * 0.5f}; }
static inline V3 toWorld(const Frame& f, V3 g) { return {(g.x - NX * 0.5f) * f.h + f.c.x, (g.y - NY * 0.5f) * f.h + f.c.y, (g.z - NZ * 0.5f) * f.h + f.c.z}; }
/** Trilinear sample; coordinates are in cells with cell centres at +0.5; o is the offset of the samples inside a cell. Zero gradient at the border. */
static inline float smp(const float* a, float x, float y, float z, float* lo = nullptr, float* hi = nullptr) {
  x = min(max(x, 0.0f), NX - 1.001f); y = min(max(y, 0.0f), NY - 1.001f); z = min(max(z, 0.0f), NZ - 1.001f); int i = (int)x, j = (int)y, k = (int)z; float u = x - i, v = y - j, w = z - k; const float* p = a + id(i, j, k); const size_t sx = 1, sy = NX, sz = (size_t)NX * NY;
  float c000 = p[0], c100 = p[sx], c010 = p[sy], c110 = p[sx + sy], c001 = p[sz], c101 = p[sx + sz], c011 = p[sy + sz], c111 = p[sx + sy + sz];
  if (lo) { *lo = min(min(min(c000, c100), min(c010, c110)), min(min(c001, c101), min(c011, c111))); *hi = max(max(max(c000, c100), max(c010, c110)), max(max(c001, c101), max(c011, c111))); }
  float a0 = c000 + (c100 - c000) * u, a1 = c010 + (c110 - c010) * u, b0 = c001 + (c101 - c001) * u, b1 = c011 + (c111 - c011) * u; float e = a0 + (a1 - a0) * v, f = b0 + (b1 - b0) * v; return e + (f - e) * w;
}
struct Vel { F u, v, w; void init() { size_t n = (size_t)NX * NY * NZ; u.assign(n, 0); v.assign(n, 0); w.assign(n, 0); } }; // component on the low face of each cell
static inline V3 velAt(const Vel& a, const Frame& f, V3 world) { V3 g = toGrid(f, world); return {smp(a.u.data(), g.x, g.y - .5f, g.z - .5f), smp(a.v.data(), g.x - .5f, g.y, g.z - .5f), smp(a.w.data(), g.x - .5f, g.y - .5f, g.z)}; }
/** out(on frame B) = in(on frame A) traced back by dt through the velocity field V (on frame V). */
static void semi(const F& in, F& out, const Vel& V, const Frame& fv, const Frame& A, const Frame& B, V3 o, float dt, const F* clampTo = nullptr, const Frame* cf = nullptr) {
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) {
    V3 w = toWorld(B, {i + o.x, j + o.y, k + o.z}); V3 a = velAt(V, fv, w); V3 m = velAt(V, fv, w - a * (dt * 0.5f)); V3 p = w - m * dt; V3 g = toGrid(A, p); float r = smp(in.data(), g.x - o.x, g.y - o.y, g.z - o.z);
    if (clampTo) { float lo, hi; V3 q = toGrid(*cf, p); smp(clampTo->data(), q.x - o.x, q.y - o.y, q.z - o.z, &lo, &hi); r = min(max(r, lo), hi); } out[id(i, j, k)] = r;
  }
}
/** Back and forth error compensation: forward, back, fix the input, forward again, clamped to the original neighbourhood. */
static void advect(F& a, const Vel& V, const Frame& A, const Frame& B, V3 o, float dt, F& t1, F& t2, float k = 1.0f) {
  semi(a, t1, V, A, A, B, o, dt); semi(t1, t2, V, A, B, A, o, -dt); const size_t n = a.size();
#pragma omp parallel for
  for (size_t i = 0; i < n; i++) t2[i] = a[i] + 0.5f * k * (a[i] - t2[i]);
  semi(t2, t1, V, A, A, B, o, dt, &a, &A); a.swap(t1);
}

// ── multigrid Poisson solver, p = 0 outside, optional solid floor
struct Lev { int x, y, z; F p, b, r; size_t id(int i, int j, int k) const { return (size_t)k * x * y + (size_t)j * x + i; } }; static vector<Lev> L;
static void mgInit() { L.clear(); int x = NX, y = NY, z = NZ; for (;;) { Lev l; l.x = x; l.y = y; l.z = z; size_t n = (size_t)x * y * z; l.p.assign(n, 0); l.b.assign(n, 0); l.r.assign(n, 0); L.push_back(l); if (x % 2 || y % 2 || z % 2 || min(x, min(y, z)) <= 5) break; x /= 2; y /= 2; z /= 2; } }
static inline float nb(const Lev& l, const float* p, int i, int j, int k, size_t q) { size_t sy = l.x, sz = (size_t)l.x * l.y; return (i > 0 ? p[q - 1] : 0) + (i < l.x - 1 ? p[q + 1] : 0) + (j > 0 ? p[q - sy] : (FLOOR ? p[q] : 0)) + (j < l.y - 1 ? p[q + sy] : 0) + (k > 0 ? p[q - sz] : 0) + (k < l.z - 1 ? p[q + sz] : 0); }
static void smooth(Lev& l, int n) {
  float* p = l.p.data(); const float* b = l.b.data(); for (int it = 0; it < n; it++) for (int c = 0; c < 2; c++)
#pragma omp parallel for schedule(static)
    for (int k = 0; k < l.z; k++) for (int j = 0; j < l.y; j++) for (int i = (j + k + c) & 1; i < l.x; i += 2) { size_t q = l.id(i, j, k); float s = nb(l, p, i, j, k, q) - b[q]; p[q] = p[q] + 1.15f * (s / 6.0f - p[q]); }
}
static void vcycle(int d) {
  Lev& l = L[d]; if (d == (int)L.size() - 1) { smooth(l, 40); return; } smooth(l, 2); const float* p = l.p.data(); float* r = l.r.data();
#pragma omp parallel for schedule(static)
  for (int k = 0; k < l.z; k++) for (int j = 0; j < l.y; j++) for (int i = 0; i < l.x; i++) { size_t q = l.id(i, j, k); r[q] = l.b[q] - (nb(l, p, i, j, k, q) - 6 * p[q]); }
  Lev& c = L[d + 1];
#pragma omp parallel for schedule(static)
  for (int k = 0; k < c.z; k++) for (int j = 0; j < c.y; j++) for (int i = 0; i < c.x; i++) { float s = 0; for (int e = 0; e < 8; e++) s += r[l.id(2 * i + (e & 1), 2 * j + (e >> 1 & 1), 2 * k + (e >> 2))]; size_t q = c.id(i, j, k); c.b[q] = s * 0.5f; c.p[q] = 0; }
  vcycle(d + 1); float* pw = l.p.data();
#pragma omp parallel for schedule(static)
  for (int k = 0; k < l.z; k++) for (int j = 0; j < l.y; j++) for (int i = 0; i < l.x; i++) { // trilinear prolongation
    int I = (i - 1) >> 1, J = (j - 1) >> 1, K = (k - 1) >> 1; float fx = (i & 1) ? .25f : .75f, fy = (j & 1) ? .25f : .75f, fz = (k & 1) ? .25f : .75f; float s = 0; for (int e = 0; e < 8; e++) { int a = I + (e & 1), b = J + (e >> 1 & 1), g = K + (e >> 2); if (a < 0 || b < 0 || g < 0 || a >= c.x || b >= c.y || g >= c.z) continue; s += c.p[c.id(a, b, g)] * ((e & 1) ? fx : 1 - fx) * ((e >> 1 & 1) ? fy : 1 - fy) * ((e >> 2) ? fz : 1 - fz); } pw[l.id(i, j, k)] += s; }
  smooth(l, 2);
}
/** Make V divergence free (except for the given expansion rate). */
static void project(Vel& V, const F& div, float h, int cycles) {
  Lev& l = L[0]; float *u = V.u.data(), *v = V.v.data(), *w = V.w.data(); const size_t sy = NX, sz = (size_t)NX * NY;
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { size_t q = id(i, j, k); if (FLOOR && j == 0) v[q] = 0; float ue = i < NX - 1 ? u[q + 1] : u[q], vn = j < NY - 1 ? v[q + sy] : v[q], wf = k < NZ - 1 ? w[q + sz] : w[q]; l.b[q] = ((ue - u[q]) + (vn - v[q]) + (wf - w[q])) - div[q] * h; }
  for (int c = 0; c < cycles; c++) vcycle(0); const float* p = l.p.data();
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { size_t q = id(i, j, k); u[q] -= p[q] - (i > 0 ? p[q - 1] : 0); if (j > 0) v[q] -= p[q] - p[q - sy]; else if (!FLOOR) v[q] -= p[q]; else v[q] = 0; w[q] -= p[q] - (k > 0 ? p[q - sz] : 0); }
}
static void confine(Vel& V, float eps, float h, float dt, const F* mask) {
  size_t n = (size_t)NX * NY * NZ; static F ox, oy, oz, m; ox.assign(n, 0); oy.assign(n, 0); oz.assign(n, 0); m.assign(n, 0); const size_t sy = NX, sz = (size_t)NX * NY; const float *u = V.u.data(), *v = V.v.data(), *w = V.w.data();
#pragma omp parallel for schedule(static)
  for (int k = 1; k < NZ - 2; k++) for (int j = 1; j < NY - 2; j++) for (int i = 1; i < NX - 2; i++) { size_t q = id(i, j, k); auto cu = [&](size_t a) { return .5f * (u[a] + u[a + 1]); }; auto cv = [&](size_t a) { return .5f * (v[a] + v[a + sy]); }; auto cw = [&](size_t a) { return .5f * (w[a] + w[a + sz]); }; ox[q] = ((cw(q + sy) - cw(q - sy)) - (cv(q + sz) - cv(q - sz))) * .5f; oy[q] = ((cu(q + sz) - cu(q - sz)) - (cw(q + 1) - cw(q - 1))) * .5f; oz[q] = ((cv(q + 1) - cv(q - 1)) - (cu(q + sy) - cu(q - sy))) * .5f; m[q] = sqrtf(ox[q] * ox[q] + oy[q] * oy[q] + oz[q] * oz[q]); }
  static F fx, fy, fz; fx.assign(n, 0); fy.assign(n, 0); fz.assign(n, 0);
#pragma omp parallel for schedule(static)
  for (int k = 2; k < NZ - 3; k++) for (int j = 2; j < NY - 3; j++) for (int i = 2; i < NX - 3; i++) { size_t q = id(i, j, k); float gx = m[q + 1] - m[q - 1], gy = m[q + sy] - m[q - sy], gz = m[q + sz] - m[q - sz], l = sqrtf(gx * gx + gy * gy + gz * gz) + 1e-6f; gx /= l; gy /= l; gz /= l; float e = eps * dt / h * (mask ? min(1.0f, (*mask)[q] * 4) : 1); fx[q] = e * (gy * oz[q] - gz * oy[q]); fy[q] = e * (gz * ox[q] - gx * oz[q]); fz[q] = e * (gx * oy[q] - gy * ox[q]); }
#pragma omp parallel for schedule(static)
  for (int k = 1; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 1; i < NX; i++) { size_t q = id(i, j, k); V.u[q] += .5f * (fx[q] + fx[q - 1]); V.v[q] += .5f * (fy[q] + fy[q - sy]); V.w[q] += .5f * (fz[q] + fz[q - sz]); }
}

// ── rendering
static void render(const F& d, const F& T, const Vel& V, const Frame& f, V3 fv, float growth, float frameDt, float sigma, float ref, int W, FILE* out, float soft, float heatK) {
  // Optical depth uses the cell size relative to the first frame times `ref`, so expanding clouds thin out.
  size_t n = d.size(); static F lit[6]; for (auto& a : lit) a.resize(n); const float s = sigma * f.h / ref; auto L3 = [&](float t) { t *= soft; return (expf(-t) + 0.55f * expf(-t * 0.38f) + 0.30f * expf(-t * 0.12f)) / 1.85f; };
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) { float a = 0; for (int i = NX - 1; i >= 0; i--) { size_t q = id(i, j, k); float e = d[q] * s; lit[0][q] = L3(a + e * .5f); a += e; } a = 0; for (int i = 0; i < NX; i++) { size_t q = id(i, j, k); float e = d[q] * s; lit[1][q] = L3(a + e * .5f); a += e; } }
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int i = 0; i < NX; i++) { float a = 0; for (int j = NY - 1; j >= 0; j--) { size_t q = id(i, j, k); float e = d[q] * s; lit[2][q] = L3(a + e * .5f); a += e; } a = 0; for (int j = 0; j < NY; j++) { size_t q = id(i, j, k); float e = d[q] * s; lit[3][q] = L3(a + e * .5f); a += e; } }
#pragma omp parallel for schedule(static)
  for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { float a = 0; for (int k = NZ - 1; k >= 0; k--) { size_t q = id(i, j, k); float e = d[q] * s; lit[4][q] = L3(a + e * .5f); a += e; } a = 0; for (int k = 0; k < NZ; k++) { size_t q = id(i, j, k); float e = d[q] * s; lit[5][q] = L3(a + e * .5f); a += e; } }
  // Camera looks along -Z from +Z (front). Orthographic, whole grid in view.
  F img((size_t)W * W * 11, 0); float ext = NX * f.h, exy = NY * f.h;
#pragma omp parallel for schedule(dynamic, 4)
  for (int y = 0; y < W; y++) for (int x = 0; x < W; x++) {
    float gx = (x + .5f) / W * NX - .5f, gy = (1 - (y + .5f) / W) * NY - .5f; float Tr = 1, c[6] = {0}, H = 0, Hw = 0, mx = 0, my = 0, mw = 0;
    for (float z = NZ - 1; z >= 0; z -= 0.75f) { float r = max(0.0f, smp(d.data(), gx, gy, z)) * s * .75f; float t = T.empty() ? 0 : max(0.0f, smp(T.data(), gx, gy, z)); if (r < 1e-5f && t < 0.02f) continue; float a = 1 - expf(-r), w = Tr * a; for (int q = 0; q < 6; q++) c[q] += w * smp(lit[q].data(), gx, gy, z); if (t > 0.02f) { float e = Tr * t * t * heatK * f.h / ref; H += e * t; Hw += e; } float ww = w + 1e-4f; mx += ww * .5f * (smp(V.u.data(), gx, gy, z) + smp(V.u.data(), gx + 1, gy, z)); my += ww * .5f * (smp(V.v.data(), gx, gy, z) + smp(V.v.data(), gx, gy + 1, z)); mw += ww; Tr *= 1 - a; if (Tr < 0.004f) break; }
    float A = 1 - Tr, *o = &img[0]; size_t q = (size_t)y * W + x, S = (size_t)W * W; for (int e = 0; e < 6; e++) o[e * S + q] = A > 1e-3f ? c[e] / A : 0; o[6 * S + q] = A; float cov = 1 - expf(-Hw * 1.6f); o[7 * S + q] = Hw > 1e-5f ? (H / Hw) * powf(cov, 0.55f) : 0;
    if (mw > 0) { V3 w = toWorld(f, {gx + .5f, gy + .5f, 0}); o[8 * S + q] = ((mx / mw - fv.x) - (w.x - f.c.x) * growth) * frameDt / ext; o[9 * S + q] = ((my / mw - fv.y) - (w.y - f.c.y) * growth) * frameDt / exy; } o[10 * S + q] = ext;
  }
  fwrite(img.data(), 4, img.size(), out);
}

int main(int argc, char** argv) {
  std::string scene = argv[1]; int R = atoi(argv[2]), W = atoi(argv[3]), frames = atoi(argv[4]), seed = atoi(argv[5]); FILE* out = fopen(argv[6], "wb"); for (int i = 7; i < argc; i++) { char* e = strchr(argv[i], '='); if (e) P[std::string(argv[i], e - argv[i])] = atof(e + 1); }
  NX = NY = NZ = R; bool boom = scene == "blast", fire = scene == "fire", dust = scene == "dust", jet = scene == "jet"; NY = (int)(R * par("tall", 1.0f)); /* tall domains are squeezed into square cells */ FLOOR = fire || jet; mgInit(); size_t n = (size_t)R * R * R; n = (size_t)NX * NY * NZ; Vel V; V.init(); F d(n, 0), T(n, 0), fuel(n, 0), div(n, 0), t1(n), t2(n);
  const float r0 = 1.0f; // everything is measured in units of the initial ball
  const float dom0 = par("dom", boom ? 3.4f : fire ? 5.0f : jet ? 7.0f : 3.6f); Frame f{{0, fire || jet ? dom0 / R * NY * .5f : 0, 0}, dom0 / R}; const float h0 = f.h; float growth = 0; V3 fv{0, 0, 0};
  const float speed = par("speed", boom ? 5.5f : dust ? 3.4f : 2.2f), turb = par("turb", boom ? 1.5f : dust ? 1.6f : 1.4f), buoy = par("buoy", boom ? 5.0f : fire ? 9.0f : jet ? .5f : dust ? .25f : 1.1f), conf = par("conf", boom ? .34f : fire ? .30f : .30f), cool = par("cool", boom ? 1.15f : 2.2f), decay = par("decay", dust ? .28f : boom ? .16f : .32f), sigma = par("sigma", boom ? 5.5f : dust ? 3.8f : fire ? 1.2f : 3.0f), soft = par("soft", boom ? .55f : .6f), len = par("len", boom ? 2.4f : fire ? 1.6f : jet ? 1.2f : 3.0f), accel = par("accel", boom ? 3.0f : fire || jet ? 0.0f : 1.6f), burn = par("burn", 5.0f), expand = par("expand", 2.4f), heatK = par("heat", boom ? 5.0f : 3.4f); int warm = (int)par("warm", fire || jet ? 40 : 0); const float lobeK = par("lobe", .34f), soot = par("soot", fire ? .35f : 1.15f);
#pragma omp parallel for schedule(static)
  for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) {
    if (fire || jet) continue; size_t q = id(i, j, k); V3 w = toWorld(f, {i + .5f, j + .5f, k + .5f}); float r = sqrtf(w.x * w.x + w.y * w.y + w.z * w.z) + 1e-5f; V3 u = w * (1 / r); float lobe = fbm(u.x * 1.5f + 9, u.y * 1.5f, u.z * 1.5f, seed, 3, .55f), fine = fbm(w.x * 2.6f, w.y * 2.6f, w.z * 2.6f, seed + 5, 4, .6f);
    float R0 = r0 * (.72f + lobeK * lobe + .26f * fine); float in = min(1.0f, max(0.0f, (R0 - r) / (.12f * r0) + .5f)); if (boom) { d[q] = in * .55f; T[q] = in; fuel[q] = in * (.75f + .5f * fine); } else d[q] = in * (.6f + .55f * max(-.8f, fine)) * 1.1f;
    float sp = speed * (1 + 2.2f * lobeK * lobe + .5f * fine) * (r < R0 * 1.15f ? r / R0 : powf(R0 * 1.15f / r, 2) * 1.15f) * (dust ? 1 : boom ? 1 : .75f); V3 c = curl(w.x * 1.1f, w.y * 1.1f, w.z * 1.1f, seed + 21, 4); float e = turb * expf(-powf(max(0.0f, r - .8f), 2) * 2); V.u[q] = u.x * sp + c.x * e; V.v[q] = u.y * sp * (dust ? .8f : 1) + c.y * e; V.w[q] = u.z * sp + c.z * e;
  }
  F dv0(n, 0); if (!fire && !jet) { for (int it = 0; it < 1; it++) { // keep the outward push of the start as expansion
#pragma omp parallel for schedule(static)
      for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { V3 w = toWorld(f, {i + .5f, j + .5f, k + .5f}); float r = sqrtf(w.x * w.x + w.y * w.y + w.z * w.z); dv0[id(i, j, k)] = r < r0 ? 3 * speed * .8f : 0; } project(V, dv0, f.h, 6); } }
  float time = 0; double t0 = omp_get_wtime(); float ax = fire || jet ? 0 : 1;
  for (int fr = -warm; fr < frames; fr++) {
    float u01 = fr < 0 ? 0 : (fr + .5f) / frames, frameDt = len / frames * (accel > 0 ? (1 + accel * u01) / (1 + accel * .5f) : 1); if (fr < 0) frameDt = len / frames;
    if (fr >= 0) render(d, T, V, f, fv, growth, frameDt, sigma * (boom ? 1.0f : 1.0f), h0, W, out, soft, heatK);
    float vm = 0;
#pragma omp parallel for reduction(max : vm)
    for (size_t q = 0; q < n; q++) vm = max(vm, max(fabsf(V.u[q]), max(fabsf(V.v[q]), fabsf(V.w[q]))));
    int sub = min(6, max(1, (int)ceilf(vm * frameDt / f.h / par("cfl", 3.5f)))); float dt = frameDt / sub;
    for (int s = 0; s < sub; s++) {
      time += dt; Frame g = f; if (ax) { // follow the cloud: centre and spread of the density
        double sw = 0, cx = 0, cy = 0, cz = 0, vx = 0, vy = 0, vz = 0; float ex = 0; 
#pragma omp parallel for reduction(+ : sw, cx, cy, cz, vx, vy, vz)
        for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { size_t q = id(i, j, k); float a = min(d[q], .3f); if (a < .01f) continue; sw += a; cx += a * i; cy += a * j; cz += a * k; vx += a * V.u[q]; vy += a * V.v[q]; vz += a * V.w[q]; }
        float mx = NX * .5f, my = NY * .5f; const int H = 256; vector<double> hist((size_t)NZ * H, 0.0); // size of the cloud: the box that holds 98.5% of the density, so stray wisps do not shrink the picture
#pragma omp parallel for schedule(static)
        for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) { float a = min(d[id(i, j, k)], .4f); if (a > .02f) hist[(size_t)k * H + min(H - 1, (int)(max(fabsf(i + .5f - mx), fabsf(j + .5f - my)) / (NX * .5f) * H))] += a; }
        { double tot = 0, acc = 0; vector<double> hs(H, 0.0); for (int k = 0; k < NZ; k++) for (int b = 0; b < H; b++) { hs[b] += hist[(size_t)k * H + b]; tot += hist[(size_t)k * H + b]; } int b = 0; for (; b < H && acc < tot * .985; b++) acc += hs[b]; ex = (float)b / H * NX * .5f; }
        ex /= NX * .5f; if (sw > 0) { V3 cm = toWorld(f, {(float)(cx / sw) + .5f, (float)(cy / sw) + .5f, (float)(cz / sw) + .5f}); V3 mv{(float)(vx / sw), (float)(vy / sw), (float)(vz / sw)}; V3 want = mv + (cm - f.c) * 2.0f; float a = 1 - expf(-dt * 10); fv = fv + (want - fv) * a; }
        float target = max(0.0f, (ex - par("fill", .74f)) * 14.0f + growth * .55f); growth += (min(target, 9.0f) - growth) * (1 - expf(-dt * 14)); g.c = f.c + fv * dt; g.h = f.h * expf(growth * dt);
      }
      static Vel Vo; Vo = V; V3 off[3] = {{0, .5f, .5f}, {.5f, 0, .5f}, {.5f, .5f, 0}}; advect(V.u, Vo, f, g, off[0], dt, t1, t2); advect(V.v, Vo, f, g, off[1], dt, t1, t2); advect(V.w, Vo, f, g, off[2], dt, t1, t2); V3 cc{.5f, .5f, .5f}; advect(d, Vo, f, g, cc, dt, t1, t2); if (boom || fire) { advect(T, Vo, f, g, cc, dt, t1, t2); advect(fuel, Vo, f, g, cc, dt, t1, t2); } f = g;
      // Reaction, cooling, thinning, sources.
      const float dk = expf(-decay * dt), ph = time * 1.0f;
#pragma omp parallel for schedule(static)
      for (int k = 0; k < NZ; k++) for (int j = 0; j < NY; j++) for (int i = 0; i < NX; i++) {
        size_t q = id(i, j, k); div[q] = 0; V3 w; if (fire || jet) w = toWorld(f, {i + .5f, j + .5f, k + .5f});
        if (fire && w.y < .55f) { float r = sqrtf(w.x * w.x + w.z * w.z), a = fbm(w.x * 2.1f, w.y * 1.5f - ph * 2.2f, w.z * 2.1f + ph * .9f, seed, 3, .55f), in = min(1.0f, max(0.0f, (.80f + .5f * a - r) * 5)) * min(1.0f, (.55f - w.y) * 5); in *= min(1.0f, max(0.0f, .72f + 1.5f * a)); float m = 1 - expf(-dt * 16 * in); fuel[q] += (1.05f - fuel[q]) * m; V.v[q] += (1.6f - V.v[q]) * m * .4f; }
        if (jet && w.y < .4f) { float r = sqrtf(w.x * w.x + w.z * w.z), in = min(1.0f, max(0.0f, (.26f - r) * 9)); float a = fbm(w.x * 5, w.y * 4 - ph * 14, w.z * 5, seed, 3, .6f), m = 1 - expf(-dt * 60 * in); d[q] += (1.5f - d[q]) * m; V.v[q] += (speed * 7 * (1 + .6f * a) - V.v[q]) * m; float g = speed * par("shake", 3.0f); V.u[q] += a * g * m; V.w[q] += fbm(w.z * 5, w.y * 4 - ph * 14, w.x * 5, seed + 3, 3, .6f) * g * m; }
        if (boom || fire) { float b = min(fuel[q], fuel[q] * (1 - expf(-burn * dt)) + .02f * dt); fuel[q] -= b; if (b > 0) { T[q] = min(1.15f, T[q] + b * (fire ? 9.0f : 4.5f)); d[q] += b * soot; div[q] = b / dt * expand * (fire ? .45f : 1.0f) * .55f; } float t = T[q]; t -= dt * cool * (t * t * t * 1.6f + .22f * t + .10f); T[q] = max(0.0f, t); }
        d[q] = max(0.0f, d[q] * dk - dt * .006f); float edge = min(min(min(i, NX - 1 - i), min(k, NZ - 1 - k)), min(FLOOR ? 99 : j, NY - 1 - j)) / 5.0f; if (edge < 1) { d[q] *= max(0.0f, 1 - (1 - edge) * dt * 30); T[q] *= max(0.0f, 1 - (1 - edge) * dt * 30); }
      }
      const size_t sy = NX;
#pragma omp parallel for schedule(static)
      for (int k = 0; k < NZ; k++) for (int j = 1; j < NY; j++) for (int i = 0; i < NX; i++) { size_t q = id(i, j, k); float a = .5f * ((boom || fire ? T[q] + T[q - sy] : d[q] + d[q - sy])); V.v[q] += dt * buoy * a; if (boom) V.v[q] -= dt * .5f * .5f * (d[q] + d[q - sy]) * .3f; }
      confine(V, conf, f.h, dt, &d); project(V, div, f.h, 2); const float dr = expf(-dt * par("drag", boom ? .9f : dust ? 1.1f : .5f));
#pragma omp parallel for
      for (size_t q = 0; q < n; q++) { V.u[q] *= dr; V.v[q] *= dr; V.w[q] *= dr; }
    }
    if (fr % 8 == 0) { fprintf(stderr, "%s %d/%d sub %d vmax %.2f size %.2f growth %.2f  %.0fs\n", scene.c_str(), fr, frames, sub, vm, f.h * NX, growth, omp_get_wtime() - t0); }
  }
  fclose(out); return 0;
}
