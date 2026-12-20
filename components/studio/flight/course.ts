// Coordinates in the film are in the same units as Pen. The page route uses CSS pixels.
// A knot carries the projected centre and the apparent size of the piece of paper.
export type Point = [x: number, y: number, size: number];
export const clamp = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function blend(a: Point, b: Point, t: number): Point {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}
// Convert the adjacent tangents to cubic Bézier control points, with shared tangents at every knot.
export function curve(t: number, points: Point[]): Point {
  const u = clamp(t) * (points.length - 1),
    i = Math.min(points.length - 2, Math.floor(u)),
    k = u - i,
    h = 1 - k;
  const p = points[i - 1] || points[i],
    a = points[i],
    b = points[i + 1],
    q = points[i + 2] || b;
  const value = (j: number) =>
    a[j] * h * h * h +
    3 * (a[j] + (b[j] - p[j]) / 6) * k * h * h +
    3 * (b[j] - (q[j] - a[j]) / 6) * k * k * h +
    b[j] * k * k * k;
  return [value(0), value(1), value(2)];
}
export type FilmCue = { id: string; next: string; t: number; mix: number; intro: number; still: boolean };
export function viewBox(w: number, h: number) {
  const small = w < 650 || w / h < 1.21;
  const scale = Math.min(w / (small ? 638 : 1160), h / (small ? 630 : 554));
  return { small, scale };
}

export function pagePose(t: number, small: boolean) {
  const k = smooth((t - 0.14) / 0.45),
    z = smooth((t - 0.51) / 0.43);
  return {
    x: (small ? -55 : -183) * z,
    y: -25 * (1 - k),
    scale: 0.74 + 0.23 * k + 0.08 * z,
    angle: 0.27 - 0.34 * k,
    opacity: k,
  };
}

// Each crossing passes behind the main interface or through an open part of the composition.
// The film and the flight read the exact same chapter progress, including in reverse.
function chapter(id: string, t: number, m: boolean): Point {
  const X = m ? 255 : 483,
    Y = m ? 253 : 209;
  switch (id) {
    case 'zyberon':
      return curve(t, [
        [-X, Y * 0.96, 88],
        [-X * 0.96, -Y * 0.32, 90],
        [-X * 0.63, -Y * 0.62, 82],
        [X * 0.48, -Y * 0.99, 76],
        [X * 0.99, -Y * 0.66, 82],
        [X, Y * 0.23, 75],
      ]);
    case 'urecruits':
    case 'growstack':
    case 'voice-agent':
    case 'mychatpdf':
    case 'hotel-social-n8n':
    case 'workforce-engine':
    case 'social-autonomous-n8n':
    case 'epulse-discovery':
    case 'wrap-quote-agent':
    case 'trading-engine': {
      // Follow the margin while the visitor is reading. Cross the page only
      // during a cut, when the two pieces of work are moving out of the way.
      const left = [
        'urecruits',
        'voice-agent',
        'hotel-social-n8n',
        'workforce-engine',
        'wrap-quote-agent',
      ].includes(id);
      const side = left ? -1 : 1;
      const rail = side * (m ? 284 : 514);
      const size = m ? 58 : 90;
      const climb = left ? 1 : -1;
      return curve(t, [
        [rail * 0.92, climb * Y, size],
        [rail, climb * Y * 0.48, size * 0.78],
        [rail * 0.986, -climb * Y * 0.29, size * 0.86],
        [rail * 1.014, -climb * Y * 0.88, size],
        [rail * (m ? 0.98 : 0.92), -climb * Y, size * 0.83],
      ]);
    }
    case 'sketchapaw':
      return curve(t, [
        [X, Y * 0.8, 91],
        [X * 0.92, -Y * 0.29, 80],
        [X * 0.97, -Y * 0.88, 89],
        [X, Y * 0.37, 90],
      ]);
    default:
      return curve(t, [
        [-X, Y * 0.79, 104],
        [-X * 0.66, -Y * 0.65, 125],
        [X * 0.09, 9, 76],
        [X * 0.66, -Y * 0.87, 123],
        [X, Y * 0.66, 103],
      ]);
  }
}
export function flightInFilm(frame: FilmCue, small: boolean): Point {
  const { id, t, next, mix: k } = frame;
  const point = chapter(id, t, small);
  if (!k) return point;
  const end = chapter(next, 0, small);
  if (k >= 1) return end;
  if (id === 'hotel-social-n8n') {
    return curve(k, [
      point,
      [small ? -90 : -203, -15, 156],
      [0, -107, small ? 162 : 224],
      [small ? 118 : 193, -146, 163],
      end,
    ]);
  }
  const crossing = blend(point, end, smooth(k));
  crossing[1] += Math.sin(Math.PI * k) * (point[1] > 0 ? -38 : 45);
  crossing[2] *= 1 - 0.31 * Math.sin(Math.PI * k);
  return crossing;
}
