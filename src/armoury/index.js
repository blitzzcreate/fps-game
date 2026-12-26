// The armoury: scrip and the company store, the gun a run starts with, and what every gun has earned (experience, attachments, paint).
// Everything here outlives a run and is kept in localStorage; only wipe() empties it. Prices, curve and attachments are in defs.js.
import { ALL, ATTACHMENTS, GUNS, IN_HAND, LEVELS, PAINT, SERVICE, SKIN, STORE, XP, iconOf } from './defs.js';

const KEY = 'hardpan.armoury.v1', MAX = LEVELS.length, whole = (n, top = 1e9) => (Number.isFinite(n) && n > 0 ? Math.min(top, Math.floor(n)) : 0), dict = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
/** What a save says, with everything that makes no sense left out. Fields that an older save lacks get their defaults. */
export function read(text) {
  let o = null; try { o = JSON.parse(text ?? 'null'); } catch { /* unreadable: start over */ } o = dict(o); const xp = dict(o.xp), plain = dict(o.plain), guns = new Set([...SERVICE, ...(Array.isArray(o.guns) ? o.guns.filter((id) => STORE.includes(id)) : [])]);
  return { scrip: whole(o.scrip), guns, start: guns.has(o.start) ? o.start : 'kestrel', xp: Object.fromEntries(ALL.map((id) => [id, whole(xp[id])])), /** guns whose paint is switched off */ plain: new Set(ALL.filter((id) => plain[id] === true)) };
}
export const levelAt = (xp) => { let l = 1; while (l < MAX && xp >= LEVELS[l]) l++; return l; };

export function create(ctx) {
  const load = () => { try { return globalThis.localStorage?.getItem(KEY) ?? null; } catch { return null; } };
  let S = read(load()), fitting = false; /** key -> [[multiply, add, when, gun]] */ const table = new Map(), said = new Set(), /** guns that were given paint */ painted = new Set(), emit = (name, p) => ctx.events.emit(name, p);
  const save = () => { try { globalThis.localStorage?.setItem(KEY, JSON.stringify({ v: 1, scrip: S.scrip, guns: [...S.guns].filter((id) => !SERVICE.includes(id)), start: S.start, xp: S.xp, plain: Object.fromEntries([...S.plain].map((id) => [id, true])) })); } catch { /* storage blocked */ } };
  const known = (gun) => typeof gun === 'string' && Object.hasOwn(GUNS, gun), nameOf = (id) => ctx.weapons?.defs?.[id]?.name ?? GUNS[id].name;

  // ── mastery
  const xp = (gun) => (known(gun) ? S.xp[gun] : 0), level = (gun) => levelAt(xp(gun));
  const next = (gun) => { const l = level(gun); return !known(gun) || l >= MAX ? null : { level: l + 1, xp: xp(gun) - LEVELS[l - 1], need: LEVELS[l] - LEVELS[l - 1] }; };
  const reward = (gun, l) => { const { id, name, text } = l === MAX ? PAINT : ATTACHMENTS[gun][l - 2]; return { level: l, id, name, text, got: level(gun) >= l }; };
  const rewards = (gun) => (known(gun) ? LEVELS.slice(1).map((_, i) => reward(gun, i + 2)) : []);
  const skin = (gun) => (known(gun) && level(gun) === MAX && !S.plain.has(gun) ? SKIN : null);
  function rebuild() { table.clear(); for (const gun of ALL) for (const a of ATTACHMENTS[gun].slice(0, level(gun) - 1)) for (const [key, mul, add, when] of a.mods) { const row = [mul, add, when, IN_HAND.has(key) ? gun : null], l = table.get(key); if (l) l.push(row); else table.set(key, [row]); } }
  function mod(key, base) {
    const l = table.get(key); if (l === undefined) return base; const hand = ctx.weapons?.arsenal?.id ?? ctx.weapons?.current?.id; let v = base; for (const [mul, add, when, gun] of l) if ((!gun || gun === hand) && (!when || when(ctx))) v = (v + add) * mul; return v !== base && key.endsWith('.magSize') ? Math.round(v) : v;
  }
  function paint(gun) { const k = skin(gun); if (!k && !painted.has(gun)) return; if (k) painted.add(gun); else painted.delete(gun); ctx.weapons?.setSkin?.(gun, k); }
  /** Everything that is fitted, on the guns as they are now. */
  function fit() { for (const gun of ALL) paint(gun); ctx.weapons?.arsenal?.refit?.(); }
  /** A run starts with full magazines, also when they are longer than the usual ones. */
  function fill() { for (const s of Object.values(ctx.weapons?.arsenal?.slots ?? {})) if (s?.owned && s.def && s.size > s.def.magSize && s.mag === s.def.magSize) s.mag = s.size; }
  /** Said by Lark, each once per visit. */
  function lark(id) { if (said.has(id)) return; said.add(id); ctx.mission?.say?.(id, { priority: 'banter', delay: 0.8 }); }
  function practise(gun, amount) {
    const was = level(gun); if (was >= MAX) return; S.xp[gun] += amount; const now = level(gun), n = next(gun), full = LEVELS[MAX - 1] - LEVELS[MAX - 2]; save(); if (now > was) { rebuild(); fit(); }
    emit('mastery:xp', { gun, amount, xp: n?.xp ?? full, need: n?.need ?? full }); for (let l = was + 1; l <= now; l++) { emit('mastery:level', { gun, level: l, reward: reward(gun, l) }); lark(l === MAX ? 'lark_mastery_2' : 'lark_mastery_1'); }
  }
  // `gun` is there when an upgrade finished what a gun began (src/perks): burning pellets, the arc of a longbow shot.
  ctx.events.on('enemy:death', ({ enemy, type, info }) => { const gun = info?.gun ?? info?.weapon; if (info?.team === 'player' && info.type !== 'script' && known(gun)) practise(gun, XP[type ?? enemy?.type] ?? 5); });
  for (const name of ['run:start', 'run:respawn']) ctx.events.on(name, () => { fitting = true; });

  // ── store
  const owned = (id) => S.guns.has(id);
  function buy(id) {
    const why = !ALL.includes(id) ? 'unknown' : owned(id) ? 'owned' : S.scrip < GUNS[id].price ? 'poor' : null; if (why) { emit('store:deny', { id, why }); return false; }
    S.scrip -= GUNS[id].price; S.guns.add(id); save(); emit('store:buy', { id }); return true;
  }
  rebuild();

  return {
    get scrip() { return S.scrip; }, get start() { return S.start; }, get catalogue() { return STORE.map((id) => ({ id, kind: 'gun', name: nameOf(id), text: GUNS[id].text, price: GUNS[id].price, owned: owned(id), icon: iconOf(id) })); },
    /** Returns what was credited. why: 'run' (died at work) or 'left' (walked out). */
    earn(n, why = '') { const amount = whole(n); if (!amount) return 0; S.scrip = whole(S.scrip + amount); save(); emit('scrip', { amount, total: S.scrip, why }); return amount; },
    owned, buy, setStart(id) { if (!owned(id)) return false; S.start = id; save(); return true; },
    level, xp, next, rewards, skin, setSkin(gun, on) { if (!known(gun) || level(gun) < MAX) return false; if (on) S.plain.delete(gun); else S.plain.add(gun); save(); paint(gun); return true; },
    mod, icon: iconOf, init() { fit(); },
    update() { if (fitting) { fitting = false; fit(); fill(); } }, // one tick after the start, when the mission has handed out the guns
    /** A new run or the title: nothing here is run state. */ reset() {},
    wipe() { S = read(null); said.clear(); rebuild(); fit(); try { globalThis.localStorage?.removeItem(KEY); } catch { /* storage blocked */ } },
  };
}
