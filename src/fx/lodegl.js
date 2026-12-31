// Part twelve: how a magnet's work looks on steel, and the way of a bent shot. Flat marks (marks.js, types 47 to 52) next to those of the minster (meltgl.js), and a line that is a curve (lines.js, type 17). No draw call of their own.
// Lodestone blue-violet is as dark as vitriol: on a wet deck in the morning sun added light would be white, so it covers what is under it and gives its colour as a radiance of about 1. What it draws is iron: threads that stand along the field, with dark grains between them. Warnings of the Lift are the red-orange of every robot, never this.

export const LODE_HEAD = /* glsl */`const vec3 LODESTONE = vec3(0.195, 0.107, 1.0), LODEPALE = vec3(0.60, 0.50, 1.0), ALARM = vec3(1.0, 0.10, 0.014);
/** Filings along a field: threads that run along y, broken into short pieces. q in metres. Gives (thread, grain). */
vec2 filings(vec2 q, float seed) { vec4 a = texture2D(tNoise, vec2(q.x * 0.95 + seed, q.y * 0.10)), b = texture2D(tNoise, vec2(q.x * 2.7 - seed, q.y * 0.34 + 0.3)); float n = a.r * 0.55 + b.g * 0.55; return vec2(smoothstep(0.56, 0.70, n), smoothstep(0.44, 0.34, n)); }
/** The same round a middle, seamless: threads that run outward. */
vec2 spokes(vec2 p, float R, float n, float seed) { float r = length(p); vec2 q = p / max(r, 1e-3); r *= R; vec4 u = textureLod(tNoise, q * 0.42 * n + seed + r * 0.05, 1.0), v = textureLod(tNoise, q * 0.95 * n - seed + vec2(r * 0.16, -r * 0.11), 1.0); float k = u.r * 0.5 + v.g * 0.6; return vec2(smoothstep(0.55, 0.68, k), smoothstep(0.45, 0.35, k)); }
`;

/** In TFRAG, before everything else. vP: -1..1 over the quad, vS: half sizes and type, vC: how far (0..1), seed, opacity and one more, see below. */
export const LODE_MARKS = /* glsl */`
  if (vS.z > 46.5) {
    vec2 m = vP * vS.xy; float ty = floor(vS.z + 0.5), gap = sceneZ() - vZ, vis = uHasDepth > 0.5 ? smoothstep(-0.30, -0.14, gap) * (1.0 - smoothstep(0.5 + 0.015 * vZ, 0.8 + 0.03 * vZ, gap)) : 1.0 /* nothing hangs over an edge */, r = length(vP), R = vS.x, lode = 0.0, pale = 0.0, red = 0.0, dark = 0.0, rust = 0.0, cover = 0.0;
    if (ty < 47.5) { // 47: a sheet of plating. vC.w: 0 it takes hold (a front runs over it along +y, threads stay standing behind it), 1 it lets go (the same the other way, coming to pieces), 2 it is about to let go (a frame that beats)
      vec2 f = filings(m, vC.y), rim = vS.xy - abs(m); float edge = min(rim.x, rim.y), aa = max(fwidth(edge), 0.006), frame = band(edge - 0.10, 0.045, aa) + 0.5 * exp(-edge * 5.0), y = vP.y * 0.5 + 0.5, k = vC.x; vec2 seam = abs(fract(m / 1.2 + 0.5) - 0.5) * 1.2; float seams = (1.0 - smoothstep(0.012, 0.012 + aa, min(seam.x, seam.y)));
      if (vC.w < 1.5) { float n = texture2D(tNoise, m * 0.24 + vC.y).r - 0.5, d = (k * 1.12 - (vC.w < 0.5 ? y : 1.0 - y)) * vS.y * 2.0 + n * 1.3, front = exp(-pow(d * 1.5, 2.0)), past = smoothstep(-0.1, 0.35, d), on = vC.w < 0.5 ? past : 1.0 - past; lode = front * (0.55 + 0.9 * f.x) + on * (0.62 * f.x + 0.10 + 0.40 * seams + 0.8 * frame); pale = 0.55 * front * (0.4 + f.x); dark = on * 0.42 * f.y + 0.25 * on; }
      else { float bl = 0.45 + 0.55 * step(0.45, fract(uTime * mix(3.0, 9.0, k))), dash = step(0.35, fract((m.x + m.y) * 0.9 - uTime * 0.8)); lode = bl * (1.3 * frame + 0.8 * band(edge - 0.30, 0.03, aa) * dash + 0.30 * f.x + 0.10) ; pale = bl * 0.5 * band(edge - 0.10, 0.045, aa); dark = 0.30; }
      lode *= vC.z; pale *= vC.z; dark *= vC.z; }
    else if (ty < 48.5) { // 48: iron stands up round a pair of boots, or a foot. vC.w: how hard it holds (0..1)
      vec2 f = spokes(vP, R, 3.0, vC.y); float reach = 0.25 + 0.72 * vC.x, in_ = smoothstep(reach, reach * 0.45, r) * smoothstep(0.10, 0.20, r), rag = texture2D(tNoise, m * 1.3 + vC.y).g, ring = exp(-pow((r - reach) * R * 9.0, 2.0)) * (0.5 + rag); float loop_ = pow(0.5 + 0.5 * cos((r - 0.12 * vC.w) * 26.0 / max(0.4, R)), 5.0);
      float lid = smoothstep(1.0, 0.86, r); in_ *= lid; ring *= lid; lode = (in_ * (0.95 * f.x + 0.22 * loop_ + 0.10) + 0.75 * ring * (1.0 - 0.6 * vC.x) + 0.5 * vC.w * exp(-pow((r - 0.22) * 12.0, 2.0))) * vC.z; pale = 0.35 * f.x * in_ * vC.w * vC.z; dark = in_ * (0.55 * f.y + 0.22) * vC.z; }
    else if (ty < 49.5) { // 49: where the Lift is going to let something fall: the chequer of its own face, that closes from the rim to the middle
      float a = atan(vP.y, vP.x), aa = max(fwidth(r) * R, 0.008), d = (r - 0.95) * R, ring = band(d, 0.08, aa) + 0.7 * band(d + 0.24, 0.022, aa); float cells = 0.55, q1 = step(0.5, fract(a * 8.0 / 6.28318 + uTime * 0.06)), q2 = step(0.5, fract(r * R / cells * 0.5)), chk = abs(q1 - q2), fill = smoothstep(1.0 - vC.x - 0.015, 1.0 - vC.x + 0.015, r) * step(r, 0.95), front = exp(-pow((r - 1.0 + vC.x) * R * 4.5, 2.0)) * step(r, 0.95), bl = 0.74 + 0.26 * sin(uTime * mix(9.0, 34.0, vC.x * vC.x));
      float grit = 0.65 + 0.6 * texture2D(tNoise, m * 0.4 + vC.y).g; red = (ring + chk * (0.10 + 0.55 * fill) * grit + 0.65 * front) * bl * vC.z; dark = (0.34 + 0.34 * vC.x * smoothstep(1.0, 0.0, r)) * step(r, 0.95) * vC.z; }
    else if (ty < 50.5) { // 50: a lane loose steel is going to come down, towards +y. Side lines, chevrons that run, and threads of iron already on their way
      float aa = max(fwidth(m.x) + fwidth(m.y), 0.006), side = band(abs(m.x) - (vS.x - 0.09), 0.055, aa), ch = fract((m.y + abs(m.x) * 0.9) / 1.8 - uTime * mix(1.2, 4.2, vC.x)), chev = smoothstep(0.0, 0.03 + aa, ch) * (1.0 - smoothstep(0.28, 0.31 + aa, ch)) * smoothstep(vS.x, vS.x - 0.25, abs(m.x)), ends = smoothstep(1.0, 0.92, abs(vP.y)), fill = smoothstep(0.0, 0.05, vC.x * 1.05 - (vP.y * 0.5 + 0.5)); vec2 f = filings(vec2(m.x * 1.4, m.y - uTime * 7.0), vC.y);
      red = (side + chev * (0.28 + 0.55 * fill)) * ends * vC.z * (0.8 + 0.2 * sin(uTime * mix(9.0, 34.0, vC.x * vC.x))); lode = 0.55 * f.x * ends * smoothstep(vS.x, vS.x * 0.6, abs(m.x)) * vC.z * (1.0 - chev); dark = 0.40 * ends * vC.z; }
    else if (ty < 51.5) { // 51: everything it holds goes round: a wide ring with one gap. vC: where the gap is (radians), half its width, opacity, how wide the hole in the middle is
      float a0 = atan(vP.y, vP.x) - vC.x, a = abs(mod(a0 + 3.14159, 6.28318) - 3.14159), aa = max(fwidth(r), 0.004), in_ = smoothstep(vC.w, vC.w + aa, r) * (1.0 - smoothstep(0.985, 0.985 + aa, r)), solid = smoothstep(0.0, 0.05, a - vC.y), jamb = exp(-abs(a - vC.y) * r * R * 4.0); vec4 n1 = texture2D(tNoise, vec2(r * R * 0.35 + vC.y, a0 * 0.7)); float piece = smoothstep(0.52, 0.66, n1.r);
      red = in_ * (solid * (0.12 + 0.50 * piece * n1.g + 0.85 * band(r - 0.97, 0.012, aa) + 0.5 * band(r - vC.w - 0.015, 0.010, aa)) + 1.0 * jamb) * vC.z; dark = in_ * solid * (0.36 + 0.3 * piece) * vC.z; }
    else { // 52: rust, where steel has lain or has come down. vC.w: 0 the print of what lay there (the rim is thickest), 1 thrown out all round
      vec4 n1 = texture2D(tNoise, m * 0.33 + vC.y * 3.1), n2 = texture2D(tNoise, m * 1.4 - vC.y * 5.3); float sq = max(abs(vP.x), abs(vP.y)), e = mix(sq, r, vC.w) + (n1.r - 0.5) * mix(0.16, 0.62, vC.w) + (n2.g - 0.5) * 0.10, body = 1.0 - smoothstep(0.80, 0.90, e), rim = smoothstep(0.55, 0.82, e) * body, dust = smoothstep(0.42, 0.68, n2.r * 0.6 + n1.g * 0.45); float ray = vC.w > 0.5 ? smoothstep(0.46, 0.64, textureLod(tNoise, vec2(atan(vP.y, vP.x) * 9.0 / 6.28318 + vC.y, r * 0.2), 1.0).r) * smoothstep(1.0, 0.45, r) : 0.0;
      rust = clamp(body * (0.10 + 0.42 * rim * (1.0 - vC.w) + 0.34 * dust) + 0.30 * ray, 0.0, 0.80) * vC.z * vC.x; dark = 0.30 * body * vC.z * (1.0 - 0.5 * vC.w); }
    vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.0) N = -N; vec3 light = uAmbM + uSunCol * max(dot(N, uSunDir), 0.0); for (int i = 0; i < 4; i++) { float l = length(uLP[i].xyz - vW), a = max(0.0, 1.0 - l / max(uLP[i].w, 0.01)); light += uLC[i] * a * a / (0.35 + l * l * 0.25); }
    dark = clamp(dark, 0.0, 0.94) * vis; rust = clamp(rust, 0.0, 0.94) * vis; cover = clamp(max(lode * 1.15, red * 1.05), 0.0, 0.92) * vis; vec3 c = vec3(0.020, 0.019, 0.020) * light * dark; float A = dark; c = c * (1.0 - rust) + vec3(0.150, 0.066, 0.038) * light * rust; A = A + rust - A * rust;
    c = c * (1.0 - cover) + (LODESTONE * min(lode, 1.5) * 1.15 + LODEPALE * min(pale, 0.8) * 0.9 + ALARM * min(red, 1.5) * 1.8 + vec3(1.0, 0.42, 0.10) * smoothstep(0.7, 1.3, red) * 0.7) * vis * mix(uHot, 1.0, 0.5); A = A + cover - A * cover; if (A < 0.004) discard; c = mix(c, vHaze.rgb * A, vHaze.a * 0.6); gl_FragColor = vec4(c, A);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
`;

/** In LINE_VERT, after p and dir are known. 17: a curve from a to b; seed, time, amp: where its control point lies, from the middle of a and b. */
export const LODE_BEND = /* glsl */`if (iD.x > 16.5) { vec3 k = vec3(iC.w, iD.y, iD.z); p += k * (2.0 * s * (1.0 - s)); dir = normalize(d + k * (2.0 - 4.0 * s) + dir * 1e-4); }`;
/** In LINE_FRAG, before the stream. A thin thread in a soft sheath. soft: 1 and over, it fades in from its beginning. It covers as much as it shines, or a bright sky would have it. */
export const LODE_LINE = /* glsl */`
  if (t > 16.5) {
    float hi = max(c.r, max(c.g, c.b)), core = pow(g, 8.0), lodeK = step(vCol.r, vCol.b * 0.3) * step(vCol.g, vCol.b * 0.14); a = (0.42 * pow(g, 2.2) + 0.95 * core) * softFade(vZ, 0.03) * smoothstep(0.05, 0.6, vZ) * (vD.w >= 1.0 ? vUv.x * vUv.x : 1.0); c = mix(c, vec3(0.62, 0.52, 1.0) * hi, 0.6 * lodeK * core); c = mix(c, vec3(1.0, 0.78, 0.6) * hi, 0.7 * (1.0 - lodeK) * core); c *= a * (1.0 - vHaze.a * 0.7); float al = clamp(a * 1.6 * min(1.0, hi * 0.6), 0.0, 0.94) * mix(0.35, 1.0, lodeK); if (max(c.b, max(c.r, al)) < 0.002) discard; gl_FragColor = vec4(c, al);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
`;
