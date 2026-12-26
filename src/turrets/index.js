// Moving weapons: the rail battery and the rail lance on the gun deck, the harpoon on its tender, and the raiders they shoot at.
import './materials.js';
import { Battery } from './battery.js';
import { Harpoon } from './harpoon.js';
import { Lance } from './lance.js';
import { Raiders } from './raiders.js';

export function create(ctx) {
  const list = { battery: new Battery(ctx), lance: new Lance(ctx), harpoon: new Harpoon(ctx) }, all = Object.values(list), raiders = new Raiders(ctx);
  return {
    list, raiders,
    /** 'battery' | 'lance' | 'harpoon' -> {id, active, mounted, heat, charge, use(), leave(), ...} */
    get: (id) => list[id] ?? null,
    /** Switch a gun on (amber lamps, usable) or off. */
    setActive(id, on = true) { list[id]?.setActive(on); },
    /** The gun the player sits in, or null. */
    get mounted() { return all.find((t) => t.mounted) ?? null; },
    init() { for (const t of all) t.init(); raiders.init(); },
    update(dt) { for (const t of all) t.update(dt); raiders.update(dt); },
    reset() { for (const t of all) t.reset(); raiders.reset(); },
  };
}
