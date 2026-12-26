// The seven guns as the interface knows them: a silhouette each, and one safe way to read names, mastery and ownership from the other modules.
import { el, svg } from './dom.js';

const ring = (x, y, r, i) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z${i ? `M${x - i} ${y}a${i} ${i} 0 1 0 ${2 * i} 0a${i} ${i} 0 1 0 ${-2 * i} 0z` : ''}`;
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const row = (n, x, dx, f) => Array.from({ length: n }, (_, i) => f(x + i * dx)).join('');
/** Side views, muzzle to the right, in a 120 x 40 box. Every string is one path; a shape inside a shape of the same path is a hole. */
export const SHAPES = {
  kestrel: ['M2 11H22.500L23.500 16 13 21.500 8 28.300H2.300ZM7.200 14.500V24.500L10 20 17 14.500Z', box(22, 12, 11, 3), `M31.400 9H71.700V16.500H62.600V21H42V17H31.400Z${box(43, 11, 8.5, 2.8)}`, 'M34.500 16H40.800L36.200 31 31 30.300Z', 'M40 16H50.500V21.500L47 23H42L40 20ZM41.800 17.500V19.600L43 21.400H46.500L48.700 20.300V17.500Z', `M52 20H62L64.700 38H54.800Z${row(4, 0, 1, (i) => `M${55 + i * 0.55} ${23.4 + i * 3.4}h4.600l.35 1.900h-4.600z`)}`, `M72.700 9H102V18.500H99L97.500 17.600H72.700Z${row(3, 75, 9, (x) => box(x, 11.8, 6, 3))}`, box(102, 7.6, 2, 12), box(104, 12.7, 7, 2.2), `${box(110.7, 11.8, 7.3, 4)}${box(113, 13, 1.2, 1.6)}${box(115.2, 13, 1.2, 1.6)}`, 'M46.500 1.500H53.500V9H46.500ZM48.300 3.200V6.500H51.700V3.200Z'],
  anvil: ['M2 10H29V17.500L18.500 18.500 11 27H2ZM8 15V22.500L15.500 15Z', `M28 8.500H63.500V18.500H28Z${box(43.5, 10.4, 10.5, 2.8)}${box(33, 15.6, 8, 1.2)}`, 'M31.500 17H37.500L34 30.500H27.500Z', 'M37 17.500H47.500L45.500 23H39ZM39 18.800L40.200 21.500H44.500L45.500 18.800Z', box(62, 10.8, 49, 3.2), `${box(110.7, 9.6, 8, 5.6)}${box(113, 11.4, 1.3, 2)}${box(115.8, 11.4, 1.3, 2)}`, box(62, 15.2, 46.600, 3.1), `M74.300 14.500H93.300V21H74.300Z${row(5, 76.3, 3.4, (x) => box(x, 16.2, 1.3, 3.4))}`, 'M107.300 4H110.700V11H107.300Z', 'M36.500 9L37.200 3.500H40.500V9Z', box(45, 7.4, 14, 1.6)],
  longbow: ['M2 15.500H22V19.300L8 28.200H2ZM6.600 18.500V24.500L15.500 18.500Z', `M21 13.600H52V20H21Z${box(30, 15.4, 9, 2)}`, 'M25.500 19H30.200L27.400 29.500H23.400Z', 'M30 19.500H37L35.500 24H31.500ZM31.500 20.600L32.500 22.800H34.700L35.400 20.600Z', `M38 19H45.500V29H38Z${box(39.4, 21.5, 1.2, 5)}${box(41.3, 21.5, 1.2, 5)}${box(43.2, 21.5, 1.2, 5)}`, `M52.700 12.800H109V20.200H52.700Z${[59, 67.5, 81, 89.5].map((x) => box(x, 14.6, 6, 3.8)).join('')}`, box(55, 21.2, 19.5, 2.2), 'M109 14.300H115L118 15.600V16H109ZM109 17H118V17.400L115 18.700H109Z', 'M26.500 7H31.500L33 6.400H45L48 5.500H56V12H48L45 11H33L31.500 10.400H26.500Z', box(31.5, 10, 2, 4), box(42.5, 10, 2, 4), box(36.5, 4.6, 4, 2.2)],
  riveter: ['M14 13C5 13 3 18 3 24S5.500 35 13 35H19V32.500H13C7.500 32.500 5.500 29 5.500 24S8 15.500 14 15.500Z', `M13 9H27V20H13Z${box(16, 11.2, 1.6, 6.6)}${box(19.4, 11.2, 1.6, 6.6)}${box(22.8, 11.2, 1.6, 6.6)}`, `M27 6.500H72V21.500H27Z${ring(38, 14, 4, 0)}${box(48, 9.6, 17, 2)}${box(48, 13, 17, 2)}`, ring(38, 14, 2.6, 0), 'M29 21H37.500L35 36H27Z', 'M37 21H48L46.500 27H38ZM39 22.600L39.600 25.200H45L45.700 22.600Z', `M52 21H66L69 37H55Z${row(3, 0, 1, (i) => `M${56.500 + i * 0.8} ${24.300 + i * 4}h7.500v1.800h-7.500z`)}`, box(72, 8.5, 6, 11), `M78 10H99V18H78Z${row(4, 80.500, 4.6, (x) => box(x, 11.800, 1.800, 4.400))}`, 'M84 17H91L92.500 29H86Z', 'M99 6.500H110V21.500H99Z', 'M110 10.500H113.500V8.500H116V19.500H113.500V17.500H110Z', 'M42 6.500V3H58V6.500H55.500V5H44.500V6.500Z'],
  ladle: ['M8 13H24V20H20L12 27H8ZM11 16V22.500L17.500 16Z', 'M22 9H68V17H22Z', `M34 18.500H64A8.500 8.500 0 0 1 64 35.500H34A8.500 8.500 0 0 1 34 18.500Z${box(37, 18.5, 1.600, 17)}${box(59.400, 18.500, 1.600, 17)}${box(43, 24, 12, 1.800)}${box(43, 28, 12, 1.800)}`, 'M22 16H28.500L24.500 30H18.500Z', 'M66 10.500H98V15H66Z', `M72 7H94V18.500H72Z${row(5, 74, 4, (x) => box(x, 9, 1.700, 7.500))}`, 'M64 26.500H80V15H82.500V29H64Z', 'M96 8.500L103 6 117 3V8L112 13 117 18V22.500L103 19.500 96 17ZM104.500 9V16.500L107.500 13Z', 'M36 9V4.500H58V9H55.500V6.800H38.500V9Z'],
  notice: [`M55 8H104V15.500H100V18H58Z${box(66, 13.200, 30, 1.400)}`, 'M99 8V4.500H102.500V8Z', `M41 7H58V21.500H41Z${box(43.500, 9.600, 12, 1.800)}${box(43.500, 13.400, 12, 1.800)}${box(43.500, 17.200, 12, 1.800)}`, 'M30 6H60V9H39.500V21H60V24H36L30 18Z', 'M27 4.500L32.500 2.500 34 7 31 10 27.500 8Z', 'M30 13L38.500 21 37 25 31.500 38H18.500L20.500 32 25 22 25.500 15ZM27.500 24L23.500 33.500H26L30 24Z', 'M38 23H55L52.500 30.500H40.500ZM40.300 24.600L42 28.700H51.300L52.700 24.600Z'],
  splicer: ['M4 11H22V21H17L10 28H4ZM7.500 14.500V23.500L15 14.500Z', `M21 9H57V22H21Z${ring(48, 15.500, 4, 2.400)}${box(27, 12, 12, 1.800)}${box(27, 15.400, 12, 1.800)}`, 'M27 21H34L30 35H23.500Z', 'M33 21.500H43L41.500 27H34.500ZM35 23L35.700 25.400H40.500L41.200 23Z', `M44 23.500H57V36H44Z${box(46, 26, 9, 1.800)}${box(46, 29.400, 9, 1.800)}${box(46, 32.800, 9, 1.200)}`, box(57, 13.500, 34, 4), row(6, 59.500, 5, (x) => box(x, 7, 3, 17)), 'M90 11H94L99 4.500H112L117.500 9.500 115.500 11 110.500 7.500H101L96 14H90Z', 'M90 20H94L99 26.500H112L117.500 21.500 115.500 20 110.500 23.500H101L96 17H90Z'],
};
/** Words for when the guns' own module has none. The service guns are not in the store's catalogue, so theirs are always these. */
const WORDS = {
  kestrel: ['Kestrel Mk4', 'Automatic carbine. Steady at any range and never the wrong answer.'], anvil: ['Anvil 12', 'Pump shotgun. Settles most things within ten metres.'], longbow: ['Longbow 9MJ', 'Coil rifle. Hold to charge; one round goes through everything in line.'],
  riveter: ['Riveter', 'Slow, heavy rivets that stay in the target. Reload and they all go off.'], ladle: ['Ladle', 'Throws molten slag. Burns robots, and the deck they stand on.'], notice: ['Notice', 'Six exact rounds. Aim for the head, or hold fire to fan them.'], splicer: ['Splicer', 'A steady arc that jumps from one robot to the next until the cell is dry.'],
};
export const SERVICE = ['kestrel', 'anvil', 'longbow'], STORE = ['riveter', 'ladle', 'notice', 'splicer'];
export const TOP = 5;

export const gunIcon = (id) => svg('svg.gun', { viewBox: '0 0 120 40', 'aria-hidden': 'true' }, (SHAPES[id] ?? SHAPES.kestrel).map((d) => svg('path', { d, 'fill-rule': 'evenodd' })));
const item = (ctx, id) => ctx.armoury?.catalogue?.find?.((c) => c.id === id);
export const gunName = (ctx, id) => ctx.weapons?.defs?.[id]?.name ?? item(ctx, id)?.name ?? WORDS[id]?.[0] ?? String(id);
/** One word, for tight places and sentences: Kestrel. */
export const shortName = (ctx, id) => (WORDS[id]?.[0] ?? gunName(ctx, id)).split(' ')[0].toLowerCase().replace(/^./, (c) => c.toUpperCase());
export const gunText = (ctx, id) => item(ctx, id)?.text ?? ctx.weapons?.defs?.[id]?.text ?? WORDS[id]?.[1] ?? '';
export const owns = (ctx, id) => !!(ctx.armoury?.owned?.(id) ?? item(ctx, id)?.owned ?? SERVICE.includes(id));
/** What the store sells, in its own order. */
export const forSale = (ctx) => (ctx.armoury?.catalogue ?? []).filter((c) => c && (c.kind ?? 'gun') === 'gun');
/** Every gun the player owns: the service guns first. */
export const ownedGuns = (ctx) => { const all = [...new Set([...SERVICE, ...forSale(ctx).map((c) => c.id), ...STORE])].filter((id) => owns(ctx, id)); return all.length ? all : ['kestrel']; };
/** The guns in hand, in slot order. */
export const carried = (ctx) => { const W = ctx.weapons ?? {}; return [...(Array.isArray(W.carried) ? W.carried : (W.list ?? []).map((w) => w.id))].filter(Boolean); };
/** {level 1..5, f: 0..1 of the way to the next, next: {level, xp, need} | null, rewards}. */
export function mastery(ctx, id) { const A = ctx.armoury, level = Math.min(TOP, Math.max(1, A?.level?.(id) || 1)), next = level >= TOP ? null : A?.next?.(id) ?? null; return { level, next, f: level >= TOP ? 1 : next?.need > 0 ? Math.min(1, Math.max(0, next.xp / next.need)) : 0, rewards: (A?.rewards?.(id) ?? []).filter(Boolean) }; }
/** The attachments on a gun; the paint is not one. */
export const fitted = (ctx, id) => mastery(ctx, id).rewards.filter((r) => r.got && r.level < TOP);
export const pips = (level) => el('span.lv', { 'aria-label': `Mastery ${level} of ${TOP}` }, Array.from({ length: TOP }, (_, i) => el(`i${i < level ? '.on' : ''}`)));
