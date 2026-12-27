// Photo mode: a free camera over the frozen world. The game stays in state 'paused'; this is a flag on top of it, so nothing else has to know.
// The camera goes through cameraRig.override(), which runs on real time. Everything borrowed (rig, grade, depth of field, exposure, the
// first-person layer) is put back as it was on the way out. The interface (src/ui) handles keys, wheel and dragging and calls this API;
// only flying (WASD, Space/E, C/Q, Shift, gamepad sticks and triggers) is read here, straight from the held keys, because ctx.input is off.
import { Euler, Quaternion, Vector3 } from 'three';
import { DEG, clamp, damp } from '../core/math.js';

/** leash: metres from the player's eye. radius: how close the lens may come to anything solid; the near plane's corners reach 0.15 at the widest angle. */
export const LIMITS = { leash: 30, floor: 0.35, radius: 0.2, pitch: 1.55 };
const STEP = 0.15 /* shorter than radius, so a thin wall is never jumped */, FAST = 3, ASIS = 'asis';
const GRADES = [[ASIS, 'As is'], ['day', 'Day'], ['haze', 'Haze'], ['storm', 'Storm'], ['sunset', 'Sunset'], ['cine', 'Cinema'], ['night', 'Night'], ['ember', 'Ember'], ['dawn', 'Dawn']];
const _e = new Euler(0, 0, 0, 'YXZ'), _d = new Vector3(), _w = new Vector3(), _l = new Vector3(), _n = new Vector3(), _prev = new Vector3();
const dead = (v) => (Math.abs(v ?? 0) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86);

/** hardpan-YYYYMMDD-HHMMSS.png in local time. */
export const fileName = (d = new Date()) => { const p = (n) => String(n).padStart(2, '0'); return `hardpan-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`; };

export function create(ctx) {
  const { cameraRig: rig, settings: S, events, game } = ctx, R = () => ctx.render;
  /** Each entry also carries `def`, what resetView() goes back to. fov and focus take theirs from the picture at entry. */
  const controls = [
    { id: 'fov', label: 'Field of view', kind: 'range', min: 20, max: 110, step: 1, def: 68, unit: '°' },
    { id: 'roll', label: 'Tilt', kind: 'range', min: -90, max: 90, step: 1, def: 0, unit: '°' },
    { id: 'blur', label: 'Depth of field', kind: 'range', min: 0, max: 1, step: 0.05, def: 0 }, // 0 is off
    { id: 'focus', label: 'Focus distance', kind: 'range', min: 0.5, max: 60, step: 0.1, def: 8, unit: 'm' },
    { id: 'exposure', label: 'Exposure', kind: 'range', min: -2, max: 2, step: 0.1, def: 0, unit: 'stops' },
    { id: 'grade', label: 'Colour grade', kind: 'choice', options: GRADES.map(([value, label]) => ({ value, label })), def: ASIS },
    { id: 'gun', label: 'Show weapon', kind: 'toggle', def: false },
    { id: 'speed', label: 'Flying speed', kind: 'range', min: 1, max: 20, step: 0.5, def: 6, unit: 'm/s' },
  ]; for (const c of controls) c.value = c.def;
  const by = Object.fromEntries(controls.map((c) => [c.id, c])), val = (id) => by[id].value;

  let on = false, look = null, graded = false; const dof = { focus: 8, aperture: 0 };
  /** What the rig held when we took it. */ const kept = { fn: null, w: 0, wTarget: 0, wRate: 0, trauma: 0, rumble: 0, rx: new Vector3(), rv: new Vector3(), px: new Vector3(), pv: new Vector3(), layer: true, scale: 1, target: 1, rate: 12, hold: 0, stop: 0 };
  /** Where the mode began. */ const home = { pos: new Vector3(), yaw: 0, pitch: 0, lean: 0 };
  const pos = new Vector3(), vel = new Vector3(), quat = new Quaternion(); let yaw = 0, pitch = 0, yawT = 0, pitchT = 0, /** Roll the player's head had; settles to level. */ lean = 0, /** Began inside something solid (a gunner's seat): free to leave it. */ inside = false;

  /** Slow motion and hitstop run out in real time, pause or not. Hold them, so that a shot taken in slow motion keeps its look and play goes on in it. */
  const holdTime = () => { ctx.time.scale = kept.scale; game._scaleTarget = kept.target; game._scaleRate = kept.rate; game._scaleHold = kept.hold; game._stop = kept.stop; };
  const available = () => game.state === 'paused' && !game.cinematic && !!ctx.player?.alive;
  const pose = (dt, o) => { o.pos.copy(pos); o.quat.copy(quat); o.fov = val('fov'); };
  const aim = () => quat.setFromEuler(_e.set(pitch, yaw, lean - val('roll') * DEG));

  /** Push p out of everything solid. True when it ends up clear. */
  function clear(p) {
    const r = LIMITS.radius; for (let i = 0; i < 5; i++) {
      let hit = false; for (const P of ctx.physics.platforms) {
        if (!P.enabled) continue; _l.copy(p).applyMatrix4(P.inv); if (P.bounds.distanceToPoint(_l) >= r) continue; let moved = false;
        for (const c of P.colliders) { if (!c.enabled || !c.solid || c.aabb.distanceToPoint(_l) >= r) continue; const s = c.distance(_l, _n); if (s < r - 1e-4) { _l.addScaledVector(_n, r - s); moved = true; } }
        if (moved) { p.copy(_l).applyMatrix4(P.matrix); hit = true; }
      } if (!hit) return true;
    } return false;
  }
  function buried(p) { for (const P of ctx.physics.platforms) { if (!P.enabled) continue; _l.copy(p).applyMatrix4(P.inv); if (P.bounds.containsPoint(_l)) for (const c of P.colliders) if (c.enabled && c.solid && c.aabb.containsPoint(_l) && c.distance(_l, _n) < 0) return true; } return false; }
  function travel(dt) {
    const eye = ctx.player.eyePos, floor = ctx.physics.groundY + LIMITS.floor, n = Math.ceil((vel.length() * dt) / STEP), h = dt / n;
    for (let i = 0; i < n; i++) {
      _prev.copy(pos); pos.addScaledVector(vel, h); const far = _d.subVectors(pos, eye).length(); if (far > LIMITS.leash) pos.copy(eye).addScaledVector(_d, LIMITS.leash / far); if (pos.y < floor) pos.y = floor;
      if (inside) { inside = buried(pos); continue; }
      if (!clear(pos) || pos.y < floor - 1e-6 || pos.distanceTo(eye) > LIMITS.leash + 1e-6) { pos.copy(_prev); vel.set(0, 0, 0); return; } // wedged: stay where it was good
    }
  }
  /** Turn by angles as they appear on screen (right, down), so that dragging follows the picture when the camera is tilted. */
  function turn(right, down) { const a = val('roll') * DEG, c = Math.cos(a), s = Math.sin(a); yawT -= right * c - down * s; pitchT = clamp(pitchT - right * s - down * c, -LIMITS.pitch, LIMITS.pitch); }
  /** A long lens needs a slower hand. */ const zoom = () => Math.min(1.2, val('fov') / 68);

  function fly(dt) {
    const K = ctx.input.keys, has = (a, b) => (K.has(a) || (b && K.has(b)) ? 1 : 0); let x = has('KeyD') - has('KeyA'), z = has('KeyS') - has('KeyW'), y = has('Space', 'KeyE') - has('KeyC', 'KeyQ');
    let pad = null; const list = globalThis.navigator?.getGamepads?.(); if (list) for (const g of list) if (g?.connected && g.mapping === 'standard') { pad = g; break; }
    if (pad) { x += dead(pad.axes[0]); z += dead(pad.axes[1]); y += (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0); const rx = dead(pad.axes[2]), ry = dead(pad.axes[3]), k = 2.4 * dt * S.sensitivity * zoom(); if (rx || ry) turn(rx * Math.abs(rx) * k, ry * Math.abs(ry) * k * 0.7 * (S.invertY ? -1 : 1)); }
    const k = 1 - Math.exp(-24 * dt); yaw += (yawT - yaw) * k; pitch += (pitchT - pitch) * k; lean = Math.abs(lean) < 1e-4 ? 0 : damp(lean, 0, 7, dt); aim();
    _w.set(x, 0, z).applyQuaternion(quat); _w.y += y; if (_w.lengthSq() > 1) _w.normalize(); _w.multiplyScalar(val('speed') * (has('ShiftLeft', 'ShiftRight') ? FAST : 1));
    vel.lerp(_w, 1 - Math.exp(-9 * dt)); if (vel.lengthSq() < 1e-6) { vel.set(0, 0, 0); return; } travel(dt);
  }

  function apply(id) {
    const r = R(); if (id === 'roll') aim(); else if (id === 'blur' || id === 'focus') { dof.focus = val('focus'); dof.aperture = val('blur'); r.setDof?.(dof.aperture > 0 ? dof : null); } else if (id === 'exposure') r.setExposure?.(val('exposure'));
    else if (id === 'grade') { const g = val('grade'); if (g !== ASIS) { r.setGrade?.(g, 0); graded = true; } else if (graded) { r.setLook?.({ grade: look?.grade }); graded = false; } } else if (id === 'gun') ctx.viewScene.visible = kept.layer && val('gun');
  }
  /** Distance to whatever is in the middle of the picture. */
  function ahead() { _d.set(0, 0, -1).applyEuler(_e.set(home.pitch, home.yaw, 0)); const w = ctx.physics.raycast(home.pos, _d, 60, { visual: true }), t = ctx.combat.raycastTargets(home.pos, _d, w ? w.distance : 60, { team: 'player' }); return t?.distance ?? w?.distance ?? 60; }
  function defaults() { for (const c of controls) { c.value = c.def; apply(c.id); } }
  function start() { pos.copy(home.pos); vel.set(0, 0, 0); yaw = yawT = home.yaw; pitch = pitchT = home.pitch; lean = home.lean; inside = buried(pos); aim(); }

  /** fresh: the game has been reset and everybody has already cleaned up; putting old values back would undo that. */
  function leave(fresh) {
    on = false; ctx.viewScene.visible = kept.layer;
    if (fresh) R().setExposure?.(0);
    else {
      holdTime(); R().setLook?.(graded ? look : { ...look, grade: null }); rig.release({ blend: 0 }); rig.fn = kept.fn; rig.w = kept.w; rig.wTarget = kept.wTarget; rig.wRate = kept.wRate; rig.trauma = kept.trauma; rig.rumble = kept.rumble; rig.kickRot.x.copy(kept.rx); rig.kickRot.v.copy(kept.rv); rig.kickPos.x.copy(kept.px); rig.kickPos.v.copy(kept.pv);
      rig.update(0, 0); // the camera is back before the next tick begins: entrances, muzzles and shake falloff look at it early in the tick
    }
    look = null; graded = false; events.emit('photo', { on: false });
  }

  const api = {
    get active() { return on; }, get available() { return available(); }, controls, limits: LIMITS, /** Where the camera is (live). */ pos,
    enter() {
      if (on) return true; if (!available()) return false; const from = rig.overridden ? rig.out : rig.base;
      Object.assign(kept, { fn: rig.fn, w: rig.w, wTarget: rig.wTarget, wRate: rig.wRate, trauma: rig.trauma, rumble: rig.rumble, layer: ctx.viewScene.visible, scale: ctx.time.scale, target: game._scaleTarget, rate: game._scaleRate, hold: game._scaleHold, stop: game._stop }); kept.rx.copy(rig.kickRot.x); kept.rv.copy(rig.kickRot.v); kept.px.copy(rig.kickPos.x); kept.pv.copy(rig.kickPos.v); rig.kickRot.reset(); rig.kickPos.reset();
      home.pos.copy(from.pos); _e.setFromQuaternion(from.quat); home.yaw = _e.y; home.pitch = clamp(_e.x, -LIMITS.pitch, LIMITS.pitch); home.lean = _e.z; by.fov.def = clamp(from.fov, by.fov.min, by.fov.max); by.focus.def = Math.round(clamp(ahead(), by.focus.min, by.focus.max) * 10) / 10;
      look = R().look?.() ?? null; graded = false; on = true; defaults(); start(); rig.override(pose); events.emit('photo', { on: true }); return true;
    },
    exit() { if (on) leave(false); },
    /** Mouse drag in CSS pixels. The view turns the way it does in play: right is right. */
    look(dx, dy) { if (!on) return; const k = 0.0021 * S.sensitivity * zoom(); turn(dx * k, dy * k * (S.invertY ? -1 : 1)); },
    get: (id) => by[id]?.value,
    /** Returns the value now in force. Anything out of range is clamped, anything meaningless is ignored. */
    set(id, value) {
      const c = by[id]; if (!c || !on) return c?.value; let v = value; if (c.kind === 'range') { v = +value; if (value === null || value === '' || !Number.isFinite(v)) return c.value; v = clamp(v, c.min, c.max); } else if (c.kind === 'toggle') v = !!value; else if (!c.options.some((o) => o.value === value)) return c.value;
      if (v !== c.value) { c.value = v; apply(id); } return v;
    },
    resetView() { if (!on) return; defaults(); start(); },
    async capture() { if (ctx.headless) return null; try { return (await R().capture?.()) ?? null; } catch (e) { console.error('[photo] capture failed', e); return null; } },
    async save() {
      const name = fileName(), blob = await api.capture(); if (!blob) return null; const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.style.display = 'none'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 20000);
      events.emit('photo:saved', { name }); return name;
    },
    /** Runs right before the rig: whoever shakes the camera has spoken by now (a boss rumbles even while paused), and a photo wants a still one. */
    update(dt, realDt) { if (!on) return; if (!available()) return leave(false); rig.trauma = rig.rumble = 0; holdTime(); if (realDt > 0) fly(realDt); },
    reset() { if (on) leave(true); },
  };
  events.on('state', ({ state }) => { if (state !== 'paused') api.exit(); });
  return api;
}
