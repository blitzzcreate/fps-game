// Sample loops that numpy cannot vectorise. Built on demand by dsp.py with gcc.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#define PI 3.14159265358979323846
typedef double D;

// Bank of damped resonators driven by one signal. g is the peak amplitude of each mode for a unit impulse.
void resbank(const D *x, int n, const D *f, const D *t60, const D *g, int m, D sr, D *y) {
  for (int k = 0; k < m; k++) {
    if (f[k] <= 0 || f[k] >= sr * 0.49) continue;
    D r = exp(-6.907755 / (t60[k] * sr)), w = 2 * PI * f[k] / sr, a1 = 2 * r * cos(w), a2 = -r * r, b = g[k] * sin(w), s1 = 0, s2 = 0;
    for (int i = 0; i < n; i++) { D v = b * x[i] + a1 * s1 + a2 * s2; s2 = s1; s1 = v; y[i] += v; }
  }
}
// Sum of decaying sines with start phase, onset sample and a slow relative pitch drop: f(t) = f * (1 + drop * exp(-t / dt)).
void modal(int n, const D *f, const D *t60, const D *a, const D *ph, const int *at, int m, D drop, D dt, D sr, D *y) {
  for (int k = 0; k < m; k++) {
    if (f[k] <= 0 || f[k] >= sr * 0.49) continue; D e = a[k], r = exp(-6.907755 / (t60[k] * sr)), p = ph[k];
    if (drop == 0) { D c = cos(2 * PI * f[k] / sr), s = sin(2 * PI * f[k] / sr), u = sin(p), v = cos(p); for (int i = at[k]; i < n; i++) { y[i] += e * u; D nu = u * c + v * s; v = v * c - u * s; u = nu; e *= r; if (e < 1e-7 && e > -1e-7) break; } }
    else { D q = drop, qr = exp(-1 / (dt * sr)); for (int i = at[k]; i < n; i++) { y[i] += e * sin(p); p += 2 * PI * f[k] * (1 + q) / sr; q *= qr; e *= r; if (e < 1e-7 && e > -1e-7) break; } }
  }
}
// State-variable filter (TPT) with per-sample cutoff and Q. mode 0 low, 1 band (unit peak), 2 high.
void svf(const D *x, int n, const D *fc, const D *q, int mode, D sr, D *y) {
  D s1 = 0, s2 = 0; for (int i = 0; i < n; i++) { D f = fc[i]; if (f > sr * 0.45) f = sr * 0.45; if (f < 5) f = 5; D g = tan(PI * f / sr), k = 1 / q[i], h = 1 / (1 + g * (g + k)); D hp = (x[i] - (g + k) * s1 - s2) * h, bp = g * hp + s1, lp = g * bp + s2; s1 = g * hp + bp; s2 = g * bp + lp; y[i] = mode == 0 ? lp : mode == 1 ? bp * k : hp; }
}
// Peak envelope follower.
void follow(const D *x, int n, D att, D rel, D sr, D *y) {
  D a = exp(-1 / (att * sr + 1e-9)), r = exp(-1 / (rel * sr + 1e-9)), e = 0; for (int i = 0; i < n; i++) { D v = fabs(x[i]); e = v > e ? v + (e - v) * a : v + (e - v) * r; y[i] = e; }
}
// Moog-style ladder with tanh stages, 2x internal oversampling, per-sample cutoff.
void ladder(const D *x, int n, const D *fc, D res, D drive, D sr, D *y) {
  D s[4] = {0}, o = 0; for (int i = 0; i < n; i++) { D g = 1 - exp(-2 * PI * fmin(fc[i], sr * 0.45) / (2 * sr)); for (int k = 0; k < 2; k++) { D u = tanh(drive * (x[i] - 4 * res * (o - 0.5 * x[i]))); s[0] += g * (u - tanh(s[0])); s[1] += g * (tanh(s[0]) - tanh(s[1])); s[2] += g * (tanh(s[1]) - tanh(s[2])); s[3] += g * (tanh(s[2]) - tanh(s[3])); o = s[3]; } y[i] = o; }
}
// Plucked or struck string: fractional delay loop, one-pole loss, two allpasses for stiffness, tension pitch drop. comp: delay of the loop filters at f0, in samples.
void string(const D *exc, int n, D f0, D t60, D bright, D stiff, D comp, D drop, D dropt, D sr, D *y) {
  int N = 8192; D *d = calloc(N, sizeof(D)); D lp = 0, a1 = 0, a2 = 0, ap = 0, ap2 = 0, z = 0; int w = 0; D q = drop, qr = exp(-1 / (dropt * sr));
  for (int i = 0; i < n; i++) {
    D f = f0 * (1 + q); q *= qr; D per = sr / f, dl = per - comp; if (dl < 2) dl = 2; int k = (int)dl; D fr = dl - k;
    int i0 = (w - k + 4 * N) % N, i1 = (i0 - 1 + N) % N, im = (i0 + 1) % N, i2 = (i0 - 2 + N) % N; D c0 = d[i0], c1 = 0.5 * (d[i1] - d[im]), c2 = d[im] - 2.5 * d[i0] + 2 * d[i1] - 0.5 * d[i2], c3 = 0.5 * (d[i2] - d[im]) + 1.5 * (d[i0] - d[i1]); D v = ((c3 * fr + c2) * fr + c1) * fr + c0;
    lp += (v - lp) * (0.1 + 0.9 * bright); D g = exp(-6.907755 / (t60 * f)); v = lp * g;
    if (stiff > 0) { D t = -stiff * v + a1 + stiff * ap; a1 = v; ap = t; v = t; t = -stiff * v + a2 + stiff * ap2; a2 = v; ap2 = t; v = t; }
    z = exc[i] + v; d[w] = z; w = (w + 1) % N; y[i] = z;
  }
  free(d);
}
// Bowed modal object (plate edge, bar, hinge). vb: bow speed, fn: pressure per sample. Friction curve falls with slip speed, which gives stick-slip squeals and groans.
void bowed(int n, const D *vb, const D *fn, const D *f, const D *t60, const D *g, int m, D sharp, D noise, const D *nz, D sr, D *y) {
  int O = 2; D h = 1 / (sr * O); D *q = calloc(m, sizeof(D)), *p = calloc(m, sizeof(D)), *w2 = malloc(m * sizeof(D)), *c = malloc(m * sizeof(D));
  for (int k = 0; k < m; k++) { D w = 2 * PI * f[k]; w2[k] = w * w; c[k] = 2 * 6.907755 / t60[k]; }
  for (int i = 0; i < n; i++) { D out = 0; for (int o = 0; o < O; o++) { D v = 0; for (int k = 0; k < m; k++) v += g[k] * p[k]; D dv = vb[i] - v, F = fn[i] * (1 + noise * nz[i]) * sharp * dv * exp(0.5 - 0.5 * sharp * sharp * dv * dv) * 1.0; for (int k = 0; k < m; k++) { p[k] += h * (g[k] * F - w2[k] * q[k] - c[k] * p[k]); q[k] += h * p[k]; } out = v; } y[i] = out; }
  free(q); free(p); free(w2); free(c);
}
// Read x at fractional positions (cubic Hermite); outside the range gives 0, or wraps when loop is set.
void readat(const D *x, int n, const D *pos, int m, int loop, D *y) {
  for (int i = 0; i < m; i++) { D p = pos[i]; if (loop) { p = fmod(p, n); if (p < 0) p += n; } int k = (int)floor(p); D fr = p - k; D s[4]; for (int j = 0; j < 4; j++) { int q = k - 1 + j; if (loop) q = ((q % n) + n) % n; s[j] = q >= 0 && q < n ? x[q] : 0; } D c1 = 0.5 * (s[2] - s[0]), c2 = s[0] - 2.5 * s[1] + 2 * s[2] - 0.5 * s[3], c3 = 0.5 * (s[3] - s[0]) + 1.5 * (s[1] - s[2]); y[i] = ((c3 * fr + c2) * fr + c1) * fr + s[1]; }
}
// Add many short grains: grain k of the bank (rows of length gl) at position at[i] with gain and playback rate.
void grains(const D *bank, int gl, const int *which, const D *at, const D *gain, const D *rate, int m, int loop, D *y, int n) {
  for (int i = 0; i < m; i++) { const D *g = bank + (long)which[i] * gl; int len = (int)(gl / rate[i]) - 2; int s = (int)at[i]; for (int j = 0; j < len; j++) { D p = j * rate[i]; int k = (int)p; D fr = p - k, v = g[k] + (g[k + 1] - g[k]) * fr; int q = s + j; if (loop) q = ((q % n) + n) % n; if (q >= 0 && q < n) y[q] += v * gain[i]; } }
}
