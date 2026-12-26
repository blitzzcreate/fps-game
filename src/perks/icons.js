// One icon per upgrade: SVG path data for a 24x24 box, one colour, filled with fill-rule="evenodd" (a shape inside a shape is a hole).
const drop = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
/** A disc, or a ring with an inner radius. */
const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const ring = (x, y, r, i) => disc(x, y, r) + disc(x, y, i);
const flame = 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 1.500-4.500 2.500-6 .5 1.500 1 2.500 2 3 0-3 .2-6 1.500-9z';
const star = 'M12 2l2.200 5.800L20 5l-2.800 5.800L22 12l-4.800 2.200L20 20l-5.800-2.800L12 22l-2.200-4.800L4 20l2.800-5.800L2 12l4.800-1.200L4 5l5.800 2.800z';
const bolt = 'M14 2L5 13.500h5.500L8.500 22 19 9.500h-6z';

export const ICONS = {
  drum: ring(12, 13, 9, 6.6) + disc(12, 13, 1.8) + disc(12, 8.8, 1.2) + disc(16, 11.8, 1.2) + disc(14.6, 16.6, 1.2) + disc(9.4, 16.6, 1.2) + disc(8, 11.8, 1.2) + drop(9, 1, 6, 2.4),
  last_third: 'M7 2h10v20H7zM9 4v9h6V4z' + 'M10 14.500h4v1.500h-4zM10 17.500h4V19h-4z' + drop(19, 14, 2, 8) + drop(3, 14, 2, 8),
  double_load: 'M3 8l1.500-4h4L10 8v9H3zM14 8l1.500-4h4L21 8v9h-7z' + drop(3, 18.5, 7, 3) + drop(14, 18.5, 7, 3),
  dragon: flame + drop(3, 20.8, 18, 1.8),
  kickback: 'M2 12l7-6v4h6v4H9v4z' + 'M17 6l5-3-2 5zM17 11h5.500v2H17zM17 18l3-2 2 5z',
  capacitor: drop(2, 11, 6, 2) + drop(8, 4, 2.6, 16) + drop(13.4, 4, 2.6, 16) + drop(16, 11, 6, 2),
  arc: bolt + disc(4, 5, 2.4) + disc(20, 18.5, 2.4),
  hang_time: 'M5 2h14v3l-5 7 5 7v3H5v-3l5-7-5-7zM8 5l4 5.500L16 5z',
  piecework: disc(6, 6, 2.7) + drop(5, 8.6, 2, 11.4) + disc(12, 6, 2.7) + drop(11, 8.6, 2, 11.4) + disc(18, 6, 2.7) + drop(17, 8.6, 2, 11.4),
  long_pour: 'M2 4h11l5 2.500-5 3.500-1 4H4z' + 'M18 9c1.500 3 3 5 3 8a3 3 0 0 1-6 0c0-3 1.500-5 3-8z' + drop(3, 20, 9, 2),
  final_demand: ring(12, 12, 10, 7.8) + disc(12, 7, 2) + disc(16.4, 9.6, 2) + disc(16.4, 14.6, 2) + disc(12, 17, 2) + disc(7.6, 14.6, 2) + disc(7.6, 9.6, 2),
  back_feed: bolt + 'M1 7l3-4 3 4H5v9H3V7z' + drop(19, 14, 3, 7),
  expense: 'M3 5l7 7-7 7v-5l2-2-2-2zM11 5l7 7-7 7v-5l2-2-2-2z' + drop(19.5, 5, 2, 14),
  ram: 'M2 9h11V5l9 7-9 7v-4H2z' + 'M4 4h5v2H4zM4 18h5v2H4z',
  slide_reload: 'M9 2h6v11H9zM11 4v2h2V4z' + 'M2 16h14v-3l6 4.500-6 4.500v-3H2z',
  step_change: 'M12 1l7 7h-4v4H9V8H5zM12 12l7 7h-4v3H9v-3H5z',
  heavy_landing: 'M9 2h6v7h4l-7 7-7-7h4z' + drop(2, 18, 20, 2.4) + drop(5, 21.4, 3, 1.6) + drop(16, 21.4, 3, 1.6),
  satchel: 'M2 9h16v12H2zM4.500 12v1.600h11V12zM8.500 15.500v3h3v-3z' + 'M8 8c0-4 3-6 7-5.500l-.3 1.800C12 4 10 5.200 9.900 8z' + 'M19 1l.8 2.200L22 4l-2.200.8L19 7l-.8-2.200L16 4l2.200-.8z',
  cluster: disc(12, 12, 3.6) + disc(12, 4, 2.4) + disc(12, 20, 2.4) + disc(4, 12, 2.4) + disc(20, 12, 2.4),
  pressure: star + disc(12, 12, 3),
  chain: ring(6.5, 12, 5, 2.6) + ring(17.5, 12, 5, 2.6) + drop(11.45, 10.9, 1.1, 2.2),
  pilot_light: 'M12 1c.8 3.200 4 4.800 4 9a4 4 0 0 1-8 0c0-2 1-3 1.700-4 .4 1 .8 1.600 1.300 2 0-2.500.2-4.500 1-7z' + 'M9 16h6l2 6H7z',
  wildfire: 'M7 3c.7 3 4 4.500 4 9a4 4 0 0 1-8 0c0-2 1-3 1.700-4 .4 1 .8 1.600 1.300 2 0-2.500.2-4.500 1-7zM17 7c.7 3 4 4.500 4 9a4 4 0 0 1-8 0c0-2 1-3 1.700-4 .4 1 .8 1.600 1.300 2 0-2.500.2-4.500 1-7z' + drop(3, 21, 18, 1.8),
  ballast: 'M9 6a3 3 0 1 1 6 0h3l3 15H3L6 6zM11 6h2a1 1 0 1 0-2 0z' + 'M8 12v2h8v-2z',
  dividend: 'M12 1l9 4v7c0 5-4 9-9 11-5-2-9-6-9-11V5zM10.500 7v3.500H7v3h3.500V17h3v-3.500H17v-3h-3.500V7z',
  stim: 'M15 2l7 7-2 2-1.500-1.500-8 8L6 18l-3.500 3.500-1-1L5 17l.5-4.500 8-8L12 3l1.500-1.500zM9 12l3 3 1-1-3-3z',
  spare_parts: 'M5 9l1.200-4h2.600L10 9v9H5zM14 9l1.200-4h2.600L19 9v9h-5z' + 'M2 20h16v-1.500l4 2.500-4 2.500V22H2z',
  salvage: 'M14 3l7 7-3 3-2.500-2.500L6 20l-3-3 9.500-9.500L11 6z' + drop(13, 17, 8, 5),
  second_wind: 'M12 21L3 12a5.500 5.500 0 0 1 9-7 5.500 5.500 0 0 1 9 7zM13 7l-5 6.500h3.200L10.500 18l5.500-7h-3.200z',
  unsafe: 'M12 2l11 20H1zM11 9v6h2V9zM11 17v2.200h2V17z',
};
