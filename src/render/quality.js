// Quality tiers and the frame-rate governor.
/**
 * viewShadow: map for the hands and weapon shading themselves (0 = off).
 * maxDpr, maxPixels: cap the size of the 3D picture; the canvas itself stays at screen size. msaa: samples. shadow: size of each of the two tiles,
 * filter: 1 = 3x3, 2 = 5x5 tent near the camera, farEvery: redraw the wide tile every n frames. ao: n8ao samples (0 = off), at half size unless aoFull.
 * beams: sunbeams indoors, steps through the hall and size (shift 1 = half, 2 = a quarter). bloom: mip levels. shafts: light shafts on or off. ground: 0..2 detail of the salt shader. air: dust layers. props: density of small things on the salt.
 */
export const TIERS = {
  low: { maxDpr: 1, maxPixels: 1280 * 720, msaa: 0, shadow: 1024, viewShadow: 0, filter: 1, farEvery: 2, ao: 0, aoDenoise: 0, bloom: 4, smaa: 'LOW', shafts: 0, aniso: 4, ground: 0, air: 4, props: 0.4, beams: { steps: 10, shift: 2 } },
  medium: { maxDpr: 1, maxPixels: 1920 * 1080, msaa: 2, shadow: 1536, viewShadow: 768, filter: 1, farEvery: 2, ao: 8, aoDenoise: 4, bloom: 5, smaa: 'MEDIUM', shafts: 1, aniso: 8, ground: 1, air: 5, props: 0.7, beams: { steps: 12, shift: 1 } },
  high: { maxDpr: 1.25, maxPixels: 2560 * 1440, msaa: 4, shadow: 2048, viewShadow: 1024, filter: 2, farEvery: 2, ao: 16, aoDenoise: 8, bloom: 6, smaa: 'HIGH', shafts: 1, aniso: 16, ground: 2, air: 7, props: 1, beams: { steps: 18, shift: 1 } },
  ultra: { maxDpr: 2, maxPixels: 3840 * 2160, msaa: 4, shadow: 4096, viewShadow: 2048, filter: 2, farEvery: 1, ao: 32, aoDenoise: 8, aoFull: true, bloom: 6, smaa: 'ULTRA', shafts: 1, aniso: 16, ground: 2, air: 8, props: 1, beams: { steps: 24, shift: 1 } },
};
export const LEVELS = ['low', 'medium', 'high', 'ultra'];

/** First guess for 'auto' from the GPU name and screen size. */
export function guessTier(gpu = '', pixels = 1920 * 1080) {
  const g = gpu.toLowerCase(); let i = 2;
  if (/swiftshader|llvmpipe|software|basic render/.test(g)) i = 0;
  else if (/(rtx|rx) ?(4|5|6|7|9)0?\d\d|radeon pro w|quadro rtx|arc.*(b5|a7)|apple m\d+ (max|ultra)/.test(g)) i = 2;
  else if (/intel(?!.*arc)|uhd|iris|vega (3|6|8|1\d)|mali|adreno|radeon\(tm\) graphics|radeon (6|7)\d\dm|gtx (6|7|9)\d\d|gtx 1(0[3-6]0|6[35]0)|mx\d\d\d|rx (4|5)[5-8]0|apple m\d+(?! (max|ultra|pro))/.test(g)) i = 1;
  if (pixels > 3e6 && i > 1 && !/rtx ?(3[089]|4|5)|rx ?(6[89]|7[89]|9)|m\d (max|ultra)/.test(g)) i = 1;
  return LEVELS[i];
}

/**
 * Holds the target frame rate by stepping the render scale through a few fixed sizes. Slow to act and slower to undo, so it settles
 * instead of pumping. With GPU timings it ignores slowdowns that are not the GPU's fault and climbs back as soon as there is room;
 * without them it waits ten quiet seconds before trying a larger size, longer after each failure.
 */
export class Governor {
  constructor({ steps = [1, 0.88, 0.77, 0.67, 0.58, 0.5], target = 1 / 60 } = {}) { this.steps = steps; this.target = target; this.fails = steps.map(() => 0); this.reset(); }
  get scale() { return this.steps[this.i]; }
  /** dt: real time between frames. gpu: GPU seconds of a recent frame, or 0 if unknown. Returns true when the scale changed; wantLower is set when even the smallest size is too slow. */
  sample(dt, gpu = 0) {
    if (dt > 0.25 || dt <= 0) return false; // tab switch or a loading hitch, not the picture
    this.avg += (dt - this.avg) * 0.08; if (gpu > 0) this.gpu += (gpu - this.gpu) * (this.gpu ? 0.12 : 1); if (this.cool > 0) { this.cool -= dt; return false; }
    const T = this.target, late = this.avg > T * 1.14, bound = !gpu || this.gpu > T * 0.72;
    if (late && bound) { this.slow += dt; this.fast = 0; } else { this.slow = Math.max(0, this.slow - dt * 0.7); if (this.avg < T * 1.06) this.fast += dt; else this.fast = Math.max(0, this.fast - dt); }
    if (this.slow > 1.1) { this.slow = 0; if (this.i < this.steps.length - 1) { this.fails[this.i]++; this.i = Math.min(this.steps.length - 1, this.i + (Math.max(this.avg, this.gpu) > T * 1.8 ? 2 : 1)); this.cool = 1.5; this.gpu = 0; return true; } this.wantLower = true; return false; }
    if (this.i > 0) { const up = (this.steps[this.i - 1] / this.steps[this.i]) ** 2, room = gpu > 0 && this.gpu * up < T * 0.72, wait = gpu > 0 ? (room ? 4 : Infinity) : 10 * (1 + 2 * this.fails[this.i - 1]); if (this.fast > wait) { this.fast = 0; this.i--; this.cool = 1.5; this.gpu = 0; return true; } }
    return false;
  }
  reset() { this.i = 0; this.slow = this.fast = 0; this.cool = 2; this.avg = this.target; this.gpu = 0; this.wantLower = false; this.fails.fill(0); }
}

/** GPU time of whole frames through EXT_disjoint_timer_query_webgl2, a few frames late. Reads 0 where the browser hides it. */
export class GpuTimer {
  constructor(gl) { this.gl = gl; this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.free = []; this.busy = []; this.seconds = 0; this.open = null; }
  begin() { if (!this.ext || this.open || this.busy.length > 4) return; const q = this.free.pop() ?? this.gl.createQuery(); if (!q) return; this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.open = q; }
  end() { const { gl, ext } = this; if (!ext) return; if (this.open) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.busy.push(this.open); this.open = null; } while (this.busy.length && gl.getQueryParameter(this.busy[0], gl.QUERY_RESULT_AVAILABLE)) { const q = this.busy.shift(); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.seconds = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e9; this.free.push(q); } }
  reset() { this.free.length = this.busy.length = 0; this.open = null; this.seconds = 0; this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); }
}
