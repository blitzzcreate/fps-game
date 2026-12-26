// Who owns the mouse. Entering play always goes through enter(): it locks the pointer first and only then lets the game run,
// because Chrome refuses a new lock for about a second after Escape. If the pointer can not be locked at all (some embedded
// pages), play goes on with the free pointer instead of leaving the player stuck.
const WAIT = 170, PATIENCE = 2000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Flow {
  /** hooks: {waiting(on), blocked()} */
  constructor(ctx, hooks = {}) {
    this.ctx = ctx; this.hooks = hooks; this.input = ctx.input; this.free = false; this.busy = false; this.fails = 0; this.token = 0; const prev = this.input.onLockChange; this.input.onLockChange = (on) => { prev?.(on); this._changed(on); };
  }
  get needsLock() { return !this.free && !this.input.usingPad && !this.ctx.headless; }
  /** Lock the pointer, then run fn. Call from a click or key press. Resolves to true when the game went on. */
  async enter(fn) {
    if (this.busy) return false; if (!this.needsLock || this.input.locked) { this._freeOn(); fn?.(); return true; }
    this.busy = true; const id = ++this.token, t0 = performance.now(); let shown = false; try {
      while (performance.now() - t0 < PATIENCE) { await this.input.requestLock(); await sleep(30); if (id !== this.token) return false; if (this.input.locked) { this.fails = 0; fn?.(); return true; } if (!shown && performance.now() - t0 > 250) { shown = true; this.hooks.waiting?.(true); } await sleep(WAIT); }
      if (id !== this.token) return false; /* cancelled while waiting: the player has gone elsewhere */
      if (++this.fails >= 2) { this.free = true; this._freeOn(); fn?.(); return true; } this.hooks.blocked?.(); return false;
    } finally { this.busy = false; if (shown) this.hooks.waiting?.(false); }
  }
  cancel() { this.token++; }
  /** Without a lock the browser still reports mouse movement; near the window edge the view keeps turning. */
  _freeOn() { if (!this.free || this._freeSet) return; this._freeSet = true; const I = this.input, el = I.el; if (!el) return; el.ownerDocument.body.style.cursor = 'none'; el.ownerDocument.addEventListener('mousemove', (e) => { this.mx = e.clientX; this.my = e.clientY; }); }
  update() {
    if (!this.free) return; const g = this.ctx.game, play = g.state === 'playing', doc = this.input.el?.ownerDocument; if (!doc) return; if (this.input.locked !== play) { this.input.locked = play; doc.body.style.cursor = play ? 'none' : ''; }
    if (play && this.mx !== undefined) { const w = innerWidth, h = innerHeight; if (this.mx < 3) this.input._mx -= 14; else if (this.mx > w - 4) this.input._mx += 14; if (this.my < 3) this.input._my -= 8; else if (this.my > h - 4) this.input._my += 8; }
  }
  release() { this.token++; if (!this.free) this.input.releaseLock(); }
  _changed(on) { if (on || this.free) return; if (this.ctx.game.state === 'playing' && !this.input.usingPad) this.ctx.game.pause(); }

  async fullscreen(on = !document.fullscreenElement) { try { if (on) { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await navigator.keyboard?.lock?.(['Escape']); } else { navigator.keyboard?.unlock?.(); await document.exitFullscreen(); } } catch { /* refused by the browser or the page it is embedded in */ } }
}
