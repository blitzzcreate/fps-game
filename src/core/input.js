// Keyboard, mouse and gamepad mapped to named actions. Ctrl is deliberately unbound: Ctrl+W would close the tab.
import { clamp } from './math.js';

export const BINDINGS = {
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  jump: ['Space'], sprint: ['ShiftLeft', 'ShiftRight'], slide: ['KeyC'], dash: ['KeyQ'],
  reload: ['KeyR'], interact: ['KeyE'], melee: ['KeyV'], grenade: ['KeyG'],
  weapon1: ['Digit1'], weapon2: ['Digit2'], weapon3: ['Digit3'], swap: ['KeyF'], lamp: ['KeyT'],
  pause: ['Escape', 'KeyP'], skip: ['Enter', 'Space'],
  fire: ['Mouse0'], ads: ['Mouse2'],
};
const PAD = { jump: 0, slide: 1, reload: 2, swap: 3, grenade: 4, melee: 11, ads: 6, fire: 7, pause: 9, sprint: 10, dash: 5, interact: 12, weapon1: 14, weapon2: 13, weapon3: 15, skip: 0, /** The same button as the second gun: whoever carries a lamp gets the lamp (core/lamp.js). */ lamp: 13 };

export class Input {
  constructor(settings) {
    this.settings = settings;
    this.keys = new Set(); /** Keys pressed since the last poll: a tap shorter than one frame must still count. */ this._taps = new Set(); this._down = {}; this._prev = {}; this.virtual = {};
    /** Movement axes, x right and y forward, length <= 1. */
    this.move = { x: 0, y: 0 };
    /** Look delta for this tick in radians (already scaled by sensitivity). */
    this.look = { x: 0, y: 0 };
    this.wheel = 0; this._mx = 0; this._my = 0; this._wheel = 0;
    this.locked = false; this.enabled = true; this.usingPad = false; this.lookScale = 1;
    /** Set to an object {move:{x,y}, look:{x,y}, down:{action:true}} to drive the game from a script. */
    this.bot = null;
    for (const a in BINDINGS) { this._down[a] = false; this._prev[a] = false; }
  }
  attach(el) {
    if (this.el) return; this.el = el;
    const doc = el.ownerDocument;
    doc.addEventListener('keydown', (e) => { if (e.repeat) return; this.keys.add(e.code); this._taps.add(e.code); this.usingPad = false; if (this.locked && ['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'KeyF', 'Slash', 'Quote'].includes(e.code)) e.preventDefault(); });
    doc.addEventListener('keyup', (e) => this.keys.delete(e.code));
    doc.addEventListener('mousedown', (e) => { if (this.locked) { this.keys.add('Mouse' + e.button); this._taps.add('Mouse' + e.button); } });
    doc.addEventListener('mouseup', (e) => this.keys.delete('Mouse' + e.button));
    doc.addEventListener('contextmenu', (e) => { if (this.locked || e.target === el) e.preventDefault(); });
    doc.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      // Some browsers report one huge spurious delta right after locking; drop those.
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this._mx += e.movementX; this._my += e.movementY; this.usingPad = false;
    });
    el.addEventListener('wheel', (e) => { this._wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    doc.addEventListener('pointerlockchange', () => { this.locked = doc.pointerLockElement === el; if (!this.locked) { this.keys.clear(); this._taps.clear(); } this.onLockChange?.(this.locked); });
    doc.defaultView.addEventListener('blur', () => { this.keys.clear(); this._taps.clear(); });
  }
  requestLock() {
    if (!this.el || this.locked) return Promise.resolve(this.locked);
    try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); return Promise.resolve(p).catch(() => Promise.resolve(this.el.requestPointerLock()).catch(() => false)); } catch { return Promise.resolve(false); }
  }
  releaseLock() { try { this.el?.ownerDocument.exitPointerLock?.(); } catch { /* not locked */ } }

  /** Called once at the start of every tick. */
  poll(dt) {
    const d = this._down, p = this._prev;
    for (const a in d) p[a] = d[a];
    let mx = 0, my = 0;
    for (const a in BINDINGS) d[a] = this.enabled && (BINDINGS[a].some((c) => this.keys.has(c) || this._taps.has(c)) || !!this.virtual[a]);
    this._taps.clear();
    if (this.enabled) { mx = (d.right ? 1 : 0) - (d.left ? 1 : 0); my = (d.forward ? 1 : 0) - (d.back ? 1 : 0); }
    const s = 0.0021 * this.settings.sensitivity * this.lookScale, inv = this.settings.invertY ? -1 : 1;
    let lx = -this._mx * s, ly = -this._my * s * inv; this._mx = this._my = 0;
    const pad = globalThis.navigator?.getGamepads?.()?.find?.((g) => g && g.connected && g.mapping === 'standard');
    if (pad && this.enabled) {
      const dz = (v) => (Math.abs(v) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);
      const ax = dz(pad.axes[0]), ay = dz(pad.axes[1]), rx = dz(pad.axes[2]), ry = dz(pad.axes[3]);
      if (ax || ay || rx || ry || pad.buttons.some((b) => b.pressed)) this.usingPad = true;
      mx += ax; my -= ay;
      const ls = 3.1 * dt * this.settings.sensitivity * this.lookScale;
      lx -= rx * Math.abs(rx) * ls; ly -= ry * Math.abs(ry) * ls * 0.7 * inv;
      for (const a in PAD) if (pad.buttons[PAD[a]]?.pressed || pad.buttons[PAD[a]]?.value > 0.4) d[a] = true;
    }
    if (this.bot) { const b = this.bot; if (b.move) { mx = b.move.x; my = b.move.y; } if (b.look) { lx = b.look.x; ly = b.look.y; } if (b.down) for (const a in d) d[a] = !!b.down[a]; }
    const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
    this.move.x = mx; this.move.y = my;
    this.look.x = this.enabled ? lx : 0; this.look.y = this.enabled ? ly : 0;
    this.wheel = this.enabled ? clamp(this._wheel, -1, 1) : 0; this._wheel = 0;
  }
  down(a) { return this._down[a]; }
  pressed(a) { return this._down[a] && !this._prev[a]; }
  released(a) { return !this._down[a] && this._prev[a]; }
  /** Swallow a press so nothing later in the tick sees it. */
  consume(a) { this._prev[a] = this._down[a]; }
}
