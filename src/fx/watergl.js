// Part eight: how water looks where effects draw it. Two chunks of GLSL, one for flat marks (marks.js, types 12 to 20) and one for bodies of falling water (shaders.js, line type 15). No draw call of their own.
// Foam is lit like everything else, plus `uFoam`: what the eye makes out of white on black when it is wide open (cut.js sets it from the light at the camera). Without it a race at midnight would be grey on black.

export const FOAM_GLSL = /* glsl */`uniform float uFoam;`;

/** In TFRAG, before the wax. vP: -1..1 over the quad, vS: half sizes and type, vC: four numbers, see below. */
export const WATER_MARKS = /* glsl */`
  if (vS.z > 11.5) {
    vec2 m = vP * vS.xy; float ty = floor(vS.z + 0.5), vis = uHasDepth > 0.5 ? smoothstep(-0.45, -0.25, sceneZ() - vZ) : 1.0, al = 0.0, foam = 0.0, H = 0.0, body = 0.0, shine = 0.0; vec3 own = vec3(0.0); vec4 q1, q2, q3;
    if (ty < 12.5) { // 12: a length of a race. vC: strength, seed (0..9) + 10 x decimetres from the mouth to where this length begins, how far the front has come and the tail has followed (metres from the mouth). Long threads that all run the same way, black water between them; thick at the walls, at the mouth and at the front
      float L = 2.0 * vS.y, l = floor(vC.y * 0.1) * 0.1 + (vP.y * 0.5 + 0.5) * L, x = m.x, q = l - uTime * 15.0, sd = mod(vC.y, 10.0) * 0.731; q1 = texture2D(tNoise, vec2(x * 0.105 + sd, q * 0.017)); q2 = texture2D(tNoise, vec2(x * 0.31 - sd, q * 0.041 + 0.3)); q3 = texture2D(tNoise, vec2(x * 0.85 + sd * 2.0, q * 0.10 + 0.6));
      float side = vS.x - abs(x), edge = smoothstep(1.3, 0.1, side + (q1.r - 0.5) * 1.6), mouth = exp(-l * 0.32), run = vC.z - l + (q1.g - 0.5) * 4.0 + (q2.r - 0.5) * 1.6, back = l - vC.w + (q2.g - 0.5) * 5.0, lip = exp(-max(run, 0.0) * 0.55);
      float in_ = smoothstep(0.0, 0.7, run) * (vC.w > 0.0 ? smoothstep(0.0, 3.0, back) : 1.0) * smoothstep(0.0, 0.30, side + (q2.g - 0.5) * 0.35), c = q1.r * 0.42 + q2.g * 0.36 + q3.r * 0.26, thr = 0.585 - 0.13 * edge - 0.24 * mouth - 0.24 * lip - 0.22 * max(vC.x - 1.0, 0.0) * (0.6 + 0.8 * smoothstep(0.2, 0.9, sin((l - uTime * 13.0) * 0.33 + q1.b * 3.0))); // the great one comes in surges
      foam = smoothstep(thr, thr + 0.15, c) * (0.62 + 0.38 * smoothstep(0.30, 0.62, q3.g)); foam = max(foam, 0.24 * smoothstep(thr - 0.13, thr + 0.05, c)); body = 0.74 * in_ * min(vC.x, 1.0); foam *= in_ * min(vC.x, 1.0); }
    else if (ty < 13.5) { // 13: rings on still water. vC: radius (0..1), opacity, seed, how many follow the first
      float r = length(vP), R = vC.x, w = max(min(0.045, 0.05 / vS.x), fwidth(r) * 1.1), d = r - R, tr = 0.0; for (int i = 1; i < 4; i++) { float f = float(i); tr += step(f - 0.5, vC.w) * exp(-pow((d + min(0.17, 0.30 / vS.x) * f) / (w * 1.2), 2.0)) * (0.50 - 0.13 * f) * step(0.0, r - 0.02); }
      float n = texture2D(tNoise, vP * 0.5 + vC.z).r; float line = (exp(-pow(d / w, 2.0)) + tr) * smoothstep(0.22, 0.68, n); shine = line * vC.y * 0.8; foam = line * vC.y * 0.36; al = 0.26 * smoothstep(0.10, 0.0, abs(d + 0.10)) * vC.y; }
    else if (ty < 14.5) { // 14: a whole pound on the move. vC: opacity, seed, +1 up or -1 down (times 1 + a mouth in the wall at the far end, vP.y +1: middle x 256 + half width, in half metres), seconds. Only a broken line of foam along the walls: the sheet under it has foam of its own, and anything in the middle looks like marble in the dark of the dock
      float gap = abs(vC.z) - 1.0, dirn = sign(vC.z), far = vS.y - m.y; if (gap > 0.5) { float gm = floor(gap / 256.0) * 0.5 - 32.0, gw = mod(gap, 256.0) * 0.5; if (abs(m.x - gm) < gw) far = max(far, min(gw - abs(m.x - gm), 2.0)); } float side = min(vS.x - abs(m.x), min(vS.y + m.y, far)); vec2 g = m * 0.055 + vC.y; float a = vC.w * 0.16 * dirn; vec2 w = texture2D(tNoise, g * 0.7 + a * 0.10).rg - 0.5; q1 = texture2D(tNoise, g + w * 0.42 + vec2(a, -a) * 0.18); q2 = texture2D(tNoise, m * 0.21 - w * 0.9 - a * 0.25);
      float lap = smoothstep(0.55 + 0.5 * (q1.r - 0.5), 0.0, side) * smoothstep(0.32, 0.60, q2.g * 0.65 + q1.g * 0.4);
      foam = clamp(lap * 0.30, 0.0, 1.0) * vC.x; H = 0.10 * q1.r + 0.05 * q2.g; body = 0.0; }
    else if (ty < 15.5) { // 15: a hole in the water. vC: opacity, seed, turns, seconds
      float r = length(vP), a = atan(vP.y, vP.x), s = a * 3.0 + 7.0 * log(max(r, 0.03)) * sign(vC.z) + vC.w * 5.0 * vC.z; vec4 n = texture2D(tNoise, vec2(cos(a), sin(a)) * r * 0.35 + vC.y); float arm = smoothstep(0.15, 0.95, sin(s + (n.r - 0.5) * 3.5)); float fade = smoothstep(1.0, 0.55, r + (n.g - 0.5) * 0.3);
      foam = arm * fade * smoothstep(0.10, 0.28, r) * (0.35 + 0.9 * n.g) * vC.x; body = 0.93 * smoothstep(0.30, 0.10, r) * vC.x + 0.35 * fade * vC.x; H = 0.4 * r + 0.05 * arm;
      if (abs(vC.z) < 0.5) { vec4 k = texture2D(tNoise, m * 0.55 + vC.y + vC.w * 0.02); foam = smoothstep(0.50 - 0.22 * fade + 0.10 * vC.w, 0.72, k.r * 0.55 + n.g * 0.5) * smoothstep(1.0, 0.35, r + (n.r - 0.5) * 0.6) * vC.x; body = 0.0; H = 0.0; } } // no turns: only the foam a splash has left
    else if (ty < 16.5) { // 16: what a body leaves behind it. vP.y +1 is the body. vC: opacity, seed, how fast (0..1), seconds
      float u = 0.5 - vP.y * 0.5, x = abs(vP.x), n = texture2D(tNoise, vec2(m.x * 0.5 + vC.y, m.y * 0.35 + uTime * 0.5)).r, n2 = texture2D(tNoise, m * 0.9 + vec2(vC.y, uTime * 0.7)).g; float arm = x - (0.16 + 0.80 * u); float v = exp(-pow(arm / (0.05 + 0.05 * u), 2.0)) * (1.0 - u), churn = smoothstep(0.42 * (1.0 - 0.6 * u), 0.0, x) * smoothstep(1.0, 0.15, u) * smoothstep(0.36, 0.62, n2 * 0.6 + n * 0.45);
      float bow = exp(-pow((length(vec2(vP.x, (vP.y - 0.80) * vS.y / vS.x)) - 0.24) / 0.06, 2.0)) * step(0.70, vP.y); foam = clamp(v * (0.35 + 0.8 * n) + churn * 0.9 + bow * 0.7, 0.0, 1.0) * vC.x; H = 0.06 * v + 0.05 * n; shine = v * 0.3 * vC.x; }
    else if (ty < 17.5) { // 17: a wall or a floor that has just come out of the water. vP.y +1 is the top. vC: opacity, seed, how much has run off (0..1)
      float n = texture2D(tNoise, vec2(m.x * 0.9 + vC.y, m.y * 0.07)).r, n2 = texture2D(tNoise, vec2(m.x * 0.23 - vC.y, m.y * 0.05 + uTime * 0.05)).g, top = 0.5 - vP.y * 0.5 + (n - 0.5) * 0.35; float wet = smoothstep(vC.z * 1.25 - 0.18, vC.z * 1.25 + 0.05, top) * smoothstep(1.0, 0.97, abs(vP.x)); al = 0.52 * wet * vC.x; float rill = smoothstep(0.60, 0.74, n * 0.7 + n2 * 0.35); shine = rill * wet * vC.x * mix(0.30, 0.035, smoothstep(0.3, 1.0, uSunCol.g)); /* by day a wet wall is only darker */ }
    else if (ty < 18.5) { // 18: low light on wet mud and slack water: a road of glints towards whoever looks. vC: opacity, seed, how warm
      float r = max(abs(vP.x), abs(vP.y)); vec3 V = normalize(cameraPosition - vW), S = normalize(vec3(uSunDir.x, 0.0, uSunDir.z) + 1e-4); float road = pow(clamp(dot(normalize(vec3(-V.x, 0.0, -V.z) + 1e-4), S), 0.0, 1.0), 7.0); vec2 g = vW.xz; q1 = texture2D(tNoise, g * vec2(0.09, 0.30) + uTime * 0.010); q2 = texture2D(tNoise, g * vec2(0.31, 1.05) - uTime * 0.016); q3 = texture2D(tNoise, g * 0.021 + vC.y);
      float pool = smoothstep(0.42, 0.56, q3.r), glint = smoothstep(0.60, 0.80, q1.r * 0.5 + q2.g * 0.55); float k = (0.20 + 0.80 * road) * (0.18 * pool + glint * (0.4 + pool)) * smoothstep(1.0, 0.6, r) * vC.x; own = mix(vec3(0.62, 0.72, 0.92), vec3(1.0, 0.62, 0.54), vC.z) * k * (0.5 + 0.5 * uHot); al = 0.10 * k; }
    else if (ty < 19.5) { // 19: a lot label, printed in light. vC: power, number, how much of it is there (0..1 from the top, as the ticket comes out)
      vec2 p = vP; float aa = max(fwidth(p.x), 0.006), ab = max(fwidth(p.y), 0.006), fine = smoothstep(0.16, 0.05, max(aa, ab)); float cut = max(abs(p.x) - 0.96, abs(p.y) - 0.94); vec2 cr = abs(p) - vec2(0.80, 0.70); if (p.y > 0.0) cut = max(cut, (cr.x * 0.9 + cr.y) - 0.22); float hole = length((p - vec2(0.0, 0.74)) * vec2(vS.x / vS.y, 1.0)); cut = max(cut, 0.085 - hole);
      float in_ = 1.0 - smoothstep(-ab, ab, cut), rim = smoothstep(-0.10 - ab, -0.075, cut) * in_, print = 0.0; // LOT, and three figures under it
      { vec2 g = (p - vec2(-0.62, 0.18)) / vec2(0.36, 0.30); float i = floor(g.x), fx = fract(g.x) / 0.78, y = g.y; if (y > 0.0 && y < 1.0 && fx < 1.0 && i >= 0.0 && i < 3.5) { if (i < 0.5) print = max(step(fx, 0.26), step(y, 0.24)); else if (i < 1.5) print = max(max(step(fx, 0.26), step(0.74, fx)), max(step(y, 0.24), step(0.76, y))); else if (i < 2.5) print = max(step(0.76, y), step(abs(fx - 0.5), 0.14)); } }
      { vec2 g = (p - vec2(-0.70, -0.78)) / vec2(0.48, 0.74); float i = floor(g.x), x = fract(g.x) / 0.80, y = g.y; if (y > 0.0 && y < 1.0 && x < 1.0 && i >= 0.0 && i < 2.5) { float n = mod(floor(vC.y / pow(10.0, 2.0 - i) + 0.01), 10.0); // seven bars
        float A = step(0.86, y), G = step(abs(y - 0.5), 0.07), D = step(y, 0.14), l = step(x, 0.22), r = step(0.78, x), up = step(0.5, y), dn = 1.0 - up; float o1 = step(abs(n - 1.0), 0.1), o2 = step(abs(n - 2.0), 0.1), o3 = step(abs(n - 3.0), 0.1), o4 = step(abs(n - 4.0), 0.1), o5 = step(abs(n - 5.0), 0.1), o6 = step(abs(n - 6.0), 0.1), o7 = step(abs(n - 7.0), 0.1), o9 = step(abs(n - 9.0), 0.1), o0 = step(n, 0.1);
        print = max(print, max(max(A * (1.0 - o1 - o4), G * (1.0 - o0 - o1 - o7)), max(D * (1.0 - o1 - o4 - o7), max(max(l * up * (1.0 - o1 - o2 - o3 - o7), l * dn * (o0 + o2 + o6 + step(abs(n - 8.0), 0.1))), max(r * up * (1.0 - o5 - o6), r * dn * (1.0 - o2)))))); } }
      float there = smoothstep(vC.z * 2.1 - 1.02 + ab, vC.z * 2.1 - 1.02 - ab, -p.y), scan = 0.88 + 0.12 * sin(vW.y * 90.0 - uTime * 7.0), halo = exp(-max(cut, 0.0) * 22.0) * (1.0 - in_); float e = (0.17 + rim * 1.0 + mix(0.35, print, fine) * 1.15) * in_ * scan + 0.16 * halo + 0.9 * exp(-pow((-p.y - vC.z * 2.1 + 1.02) * 16.0, 2.0)) * in_ * step(vC.z, 0.98);
      own = vec3(0.0, 1.0, 0.409) * min(e * 1.05 * vC.x, 1.0) * there * mix(uHot, 1.0, 0.7); al = 0.60 * in_ * there * min(vC.x, 1.0); }
    else { // 20: a tag that burns where it stuck. vC: power, seed, seconds. A ring to stay out of, embers in the paper
      float r = length(vP), R = vS.x, aa = max(fwidth(r) * R, 0.004); vec4 n = texture2D(tNoise, m * 0.5 + vC.y), n2 = texture2D(tNoise, m * 1.9 - vec2(uTime * 0.05, uTime * 0.09)); float rag = r + (n.r - 0.5) * 0.22 + (n2.g - 0.5) * 0.10, rim = exp(-pow((rag - 0.80) * 13.0, 2.0)), in_ = 1.0 - smoothstep(0.78, 0.90, rag), vein = smoothstep(0.44, 0.74, n2.r * 0.6 + n.g * 0.5);
      own = vec3(0.0, 1.0, 0.409) * min(rim * 0.95 + in_ * (0.05 + 0.40 * vein * vein), 1.0) * vC.x * (0.86 + 0.14 * sin(uTime * 23.0 + vC.y)) * mix(uHot, 1.0, 0.7); al = (0.55 * in_ + 0.4 * rim) * min(1.0, vC.x); }
    vec3 N = vec3(0.0, 1.0, 0.0), V = normalize(cameraPosition - vW), light = uAmbM + uFoam * vec3(0.80, 0.93, 1.0); if (H != 0.0) { vec3 dx = dFdx(vW), dy = dFdy(vW), r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(H) * r1 + dFdy(H) * r2); N = normalize(max(abs(det), 1e-9) * N - g * smoothstep(26.0, 6.0, vZ)); }
    vec3 pts = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 d = uLP[i].xyz - vW; float l = length(d), a = max(0.0, 1.0 - l / max(uLP[i].w, 0.01)); pts += uLC[i] * a * a / (0.35 + l * l * 0.25); } pts *= uHot * uHot / (1.0 + 0.45 * max(pts.r, max(pts.g, pts.b)));
    light += uSunCol * (0.25 + 0.75 * max(dot(N, uSunDir), 0.0)) + pts; float fr = 0.05 + 0.75 * pow(1.0 - max(dot(N, V), 0.0), 4.0); vec3 spec = uSunCol * pow(max(dot(N, normalize(V + uSunDir)), 0.0), 60.0) * (ty < 12.5 ? 0.45 * smoothstep(0.45, 0.62, q2.g) : 1.6) + (uAmbM + uFoam * 0.35) * fr * 0.55 + pts * 0.06;
    foam = clamp(foam, 0.0, 1.0) * vis; body *= vis; al *= vis; vec3 c = vec3(0.012, 0.022, 0.024) * light + spec; float A = 1.0 - (1.0 - body) * (1.0 - foam) * (1.0 - al); if (A + shine * vis < 0.004 && own.g + own.r < 0.002) discard;
    c = c * body * (1.0 - foam) + vec3(0.80, 0.86, 0.88) * light * foam + min(light, vec3(1.1)) * shine * vis * 0.6 /* by day it is a gleam, not a white line */ + own * vis; c = mix(c, vHaze.rgb * A, vHaze.a * 0.8); gl_FragColor = vec4(c, A);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
`;

/** In LINE_FRAG, before the gas. A rope or a sheet of falling, racing water: dark and whole where it leaves, white and torn further on. vCol: brightness, share of sun, opacity. vD: speed of the flow, metres it sags. */
export const WATER_LINE = /* glsl */`
  if (t > 14.5) {
    float y = vUv.y, u = vUv.x, q = u * vLen - vD.y * uTime; vec3 k = vCol / max(uHot, 1e-3); vec4 n1 = texture2D(tNoise, vec2(y * 0.24 + vSeed, q * 0.045)), n2 = texture2D(tNoise, vec2(y * 0.80 - vSeed, q * 0.115 + 0.3)), n3 = texture2D(tNoise, vec2(y * 2.1 + vSeed * 2.0, q * 0.060 + 0.6)); float r = n1.r - 0.5, f = n2.g - 0.5;
    float e = 0.84 - abs(y) + (r * 0.9 + f * 0.7) * (0.25 + 0.75 * u), body = smoothstep(0.0, 0.10 + 0.34 * u, e), thread = smoothstep(0.36, 0.64, n3.r * 0.5 + n2.g * 0.5), white = clamp(0.22 + 1.1 * u + (n2.r - 0.5) * 0.9, 0.0, 1.0);
    a = body * mix(0.92, thread, 0.25 + 0.65 * u) * (1.0 - smoothstep(0.72, 1.0, u + r * 0.35)) * smoothstep(0.0, 0.02, u) * k.b * softFade(vZ, vD.w) * smoothstep(0.3, 1.8, vZ); a = clamp(a, 0.0, 0.95); if (a < 0.004) discard;
    float ny = clamp(y + (r + f) * 0.9, -0.98, 0.98), sun = max(0.0, (vLit.x * ny + vLit.y * sqrt(1.0 - ny * ny) + 0.5) / 1.5); vec3 lit = uSunCol * k.g * (0.2 + 0.8 * sun) + uAmbM + uFoam * vec3(0.80, 0.93, 1.0); c = k.r * mix(vec3(0.10, 0.15, 0.16), vec3(0.86, 0.93, 0.96), white * (0.55 + 0.45 * thread)) * lit; c = mix(c, vHaze.rgb, vHaze.a) * a; gl_FragColor = vec4(c, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
`;
