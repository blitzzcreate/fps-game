/** What a number is with the upgrades held; exactly `base` without any, and while the game is still booting. */
export const mod = (ctx, key, base) => (ctx.perks ? ctx.perks.mod(key, base) : base);
