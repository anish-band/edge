/** Seven-segment geometry shared by the SVG readout and the canvas share card. */
export const SEGMENTS: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abfgcd',
  '-': 'g',
  ' ': '',
};

const T = 1.7; // segment thickness

function h(x1: number, x2: number, y: number) {
  const t = T / 2;
  return `${x1},${y} ${x1 + t},${y - t} ${x2 - t},${y - t} ${x2},${y} ${x2 - t},${y + t} ${x1 + t},${y + t}`;
}
function v(x: number, y1: number, y2: number) {
  const t = T / 2;
  return `${x},${y1} ${x + t},${y1 + t} ${x + t},${y2 - t} ${x},${y2} ${x - t},${y2 - t} ${x - t},${y1 + t}`;
}

export const GEOM: Record<string, string> = {
  a: h(2.6, 9.4, 1.5),
  b: v(10.2, 2.3, 9.7),
  c: v(10.2, 10.3, 17.7),
  d: h(2.6, 9.4, 18.5),
  e: v(1.8, 10.3, 17.7),
  f: v(1.8, 2.3, 9.7),
  g: h(2.6, 9.4, 10),
};

export const CELL_W = 12;
export const CELL_H = 20;
