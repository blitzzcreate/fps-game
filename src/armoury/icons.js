// One icon per gun: SVG path data for a 24x24 box, one colour, filled with fill-rule="evenodd", like those of the upgrades (src/perks/icons.js).
const box = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
export const ICONS = {
  kestrel: box(1, 9.5, 5, 1.6) + 'M7 8h10v5H7zM17 9h6v5l-3-1h-3z' + 'M9.500 14h3.500l1 6h-3.500z' + 'M15 14h2.500l1 4H16z',
  anvil: box(1, 8, 14, 1.8) + box(1, 10.6, 11, 1.8) + box(4, 13, 6, 2.4) + 'M15.500 7.500h3l4.500 3.500v5l-5-3h-2.500z',
  longbow: box(1, 10, 14.6, 1.2) + box(1, 13, 14.6, 1.2) + box(3, 6.8, 1.6, 2.4) + box(7, 6.8, 1.6, 2.4) + box(11, 6.8, 1.6, 2.4) + 'M16 9h7v7l-3-2h-4z' + box(5, 15, 1.4, 5),
  riveter: 'M9 6h10v6H9z' + 'M14 13h4l1.500 8h-4z' + box(5, 7.6, 3.4, 2.8) + 'M1 6.500h3v5H1z' + box(20, 7, 2, 4),
  notice: box(1, 7, 9.6, 2.2) + 'M11 6h7v6h-7zM13 8v2h3V8z' + 'M18.500 7l3.500 3 1 9h-4l-1.500-6h1z' + 'M12 13h3v2.500h-3z',
  ladle: 'M10 8h12v9H10zM13 10.500v4h6v-4z' + box(5.6, 9, 3.8, 2.4) + 'M2 9h3v3c0 3-1 4-1 7a1.500 1.500 0 0 1-3 0c0-3 1-4 1-6z',
  splicer: 'M11 8h9v5h-9z' + 'M15 14h4l1 7h-4z' + 'M10 7L6 5V7.200l4 1.600zM10 14l-4 2v-2.200l4-1.600z' + 'M5 8L1 11h2L1 14.500l4.500-3.700h-2z' + disc(22, 10.5, 1.2),
};
