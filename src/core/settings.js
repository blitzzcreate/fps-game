// Player-facing settings, persisted to localStorage when it is available.
const KEY = 'hardpan.settings.v1';
export const DEFAULTS = {
  quality: 'auto',        // 'auto' | 'low' | 'medium' | 'high' | 'ultra'
  fov: 68 /* vertical degrees, about 100 horizontal at 16:9 */, sensitivity: 1, adsSensitivity: 0.75, invertY: false,
  master: 0.9, music: 0.7, sfx: 1, voice: 1,
  subtitles: true, headBob: 1, shake: 1, motionBlur: true, filmGrain: true,
  difficulty: 'normal',   // 'story' | 'normal' | 'hard'
};
export class Settings {
  constructor(events) {
    this.events = events; Object.assign(this, DEFAULTS);
    try { const raw = globalThis.localStorage?.getItem(KEY); if (raw) { const o = JSON.parse(raw); for (const k in DEFAULTS) if (typeof o[k] === typeof DEFAULTS[k]) this[k] = o[k]; } } catch { /* storage blocked */ }
  }
  set(key, value) {
    if (!(key in DEFAULTS) || this[key] === value) return;
    this[key] = value; this.save(); this.events?.emit('settings:change', { key, value });
  }
  /** Put every setting back to its default. */
  reset() { for (const k in DEFAULTS) this.set(k, DEFAULTS[k]); }
  save() { try { const o = {}; for (const k in DEFAULTS) o[k] = this[k]; globalThis.localStorage?.setItem(KEY, JSON.stringify(o)); } catch { /* storage blocked */ } }
}
