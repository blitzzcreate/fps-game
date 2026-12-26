// Weapons: the arsenal (rules), the view model (looks), pickups.
import './materials.js';
import { DEG, clamp, lerp } from '../core/math.js';
import { Arsenal } from './arsenal.js';
import { ViewModel } from './viewmodel.js';
import { RIGS } from './rigs.js';
import { WEAPONS, ALL } from './defs.js';
import { Pickups } from './pickups.js';

export function create(ctx) {
  for (const m of [...ALL, 'arms', 'legs', 'grenade', 'pickup_ammo', 'pickup_health', 'pickup_grenade']) ctx.assets.loadModel(`weapons/${m}`);
  const ar = new Arsenal(ctx), vm = new ViewModel(ctx, ar), pickups = new Pickups(ctx, ar); vm.optics.ar = ar; let ownScale = false;
  /** What the HUD shows. spread is the cone half-angle in radians, ads 0..1. */
  const current = {
    get id() { return ar.id; }, get name() { return ar.def.name; }, get mag() { return ar.slot.mag; }, get magSize() { return ar.slot.size; }, get reserve() { return ar.slot.reserve; }, get reloading() { return ar.reloading; }, get spread() { return ar.spreadDeg * DEG; }, get ads() { return ar.adsK; }, get charge() { return ar.charge; }, get mode() { return ar.def.mode; }, /** Rivets in the world, waiting. */ get planted() { return ar.special.planted; },
    /** Scope picture is up: hide the crosshair. */ get scoped() { return ar.id === 'longbow' && ar.adsK > 0.85; },
  };
  const api = {
    current, arsenal: ar, view: vm, pickups, rigs: RIGS, defs: WEAPONS,
    get list() { return ar.carried.map((id) => ({ id, name: WEAPONS[id].name, mag: ar.slots[id].mag, magSize: ar.slots[id].size, reserve: ar.slots[id].reserve, active: id === ar.id })); },
    get grenades() { return ar.grenades; }, set grenades(n) { ar.grenades = clamp(n | 0, 0, ar.maxGrenades); }, get maxGrenades() { return ar.maxGrenades; },
    /** ids in key order */ get carried() { return ar.carried; }, /** Carry exactly these with full ammunition. */ setLoadout: (ids) => ar.setLoadout(ids), /** One more gun; false when three are carried. */ give: (id, o) => ar.give(id, o),
    /** The armourer's finish: any name puts it on, null takes it off. */ setSkin: (id, skin) => vm.setSkin(id, skin), skin: (id) => vm.skins[id] ?? null, addAmmo: (id, n) => ar.addAmmo(id, n), loadout: (ids) => ar.loadout(ids), select: (id) => ar.select(id), reload: () => ar.reload(),
    /** Hide the weapon and block the trigger (scripted moments). */ setHidden(on) { ar.hidden = !!on; vm.setVisible(!on); if (!on) { ar.action = { kind: 'draw', t: 0, dur: ar.def.draw }; } }, get visible() { return vm.visible; },
    // Read by the player module
    /** Magnification of the world view. */ get magnification() { return lerp(1, ar.def.ads.zoom, ar.def.ads.zoom > 2 ? clamp((ar.adsK - 0.55) / 0.45, 0, 1) : ar.adsK); }, get moveScale() { return ar.def.move * (ar.streaming ? ar.def.fireMove : 1); }, get blocksSprint() { return ar.trigger || ar.fireBuf > 0 || ar.adsWant || ar.charging || ar.action?.kind === 'melee' || ar.action?.kind === 'grenade'; },

    init() { vm.init(); pickups.init(); },
    update(dt, realDt) {
      ar.update(dt); pickups.update(dt);
      // Slower mouse while aiming, in proportion to the zoom.
      const I = ctx.input, z = api.magnification; if (!ctx.player.mounted) { I.lookScale = lerp(1, (ctx.settings.adsSensitivity ?? 0.75) / Math.pow(z, 0.9), ar.adsK) * (ctx.player.friction?.() ?? 1); ownScale = true; } else if (ownScale) { I.lookScale = 1; ownScale = false; }
    },
    lateUpdate(dt) { vm.update(dt); pickups.draw(); },
    reset() { ar.reset(); vm.reset(); pickups.reset(); ctx.input.lookScale = 1; },
  };
  return api;
}
