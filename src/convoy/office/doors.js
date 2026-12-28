// The doors between the halls: on a top gallery, not on the floor, and shut to begin with. Otherwise they are the convoy's guillotine doors: they rise into the wall over them and never come down on anybody.
import { Door } from '../doors.js';
export class HallDoor extends Door {
  constructor(ctx, platform, collider) { super(ctx, platform, collider); const h = collider.half.y; this.D = this.home - h; /* its own floor */ this.shut = this.home; this.part = this.D + 1.05 + h; this.up = this.D + h * 3 + 0.03; this.moveSound = 'hall_door'; this.open = false; }
}
/** The right kind of door for a platform. */
export const doorFor = (ctx, platform, collider) => new (platform.def.train === 5 ? HallDoor : Door)(ctx, platform, collider);
