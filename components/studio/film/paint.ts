import type { Point } from '../flight/course';
import { extract, preview } from '../../demos/apps/growstack/engine';
// All coordinates are in composition units with (0, 0) at the optical centre.
export const ease = (a: number, b: number, t: number) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
export const { sin, cos, PI } = Math;
export type Ink = string | CanvasGradient;
export class Pen {
  constructor(
    public c: CanvasRenderingContext2D,
    public mobile: boolean,
    public ink: string,
    public light: string,
    public inCut = false,
    public plane: Point | null = null,
  ) {}
  rect(x: number, y: number, w: number, h: number, r: number, fill: Ink, stroke?: string) {
    const c = this.c;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = 1.3;
      c.stroke();
    }
  }
  type(
    s: string,
    x: number,
    y: number,
    size: number,
    color: Ink = '#fcfff5',
    weight = 600,
    align: CanvasTextAlign = 'center',
    font = 'Manrope,Arial',
  ) {
    const c = this.c;
    c.fillStyle = color;
    c.font = weight + ' ' + size + 'px ' + font;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(s, x, y);
  }
  dot(x: number, y: number, r: number, fill: Ink) {
    const c = this.c;
    c.beginPath();
    c.arc(x, y, r, 0, PI * 2);
    c.fillStyle = fill;
    c.fill();
  }
  glow(x: number, y: number, r: number, col: string) {
    const g = this.c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + '00');
    this.dot(x, y, r, g);
  }
  grad(x: number, y: number, w: number, h: number, ...cols: string[]) {
    const g = this.c.createLinearGradient(x, y, x + w, y + h);
    cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col));
    return g;
  }
  line(x: number, y: number, X: number, Y: number, col: Ink, w = 1) {
    const c = this.c;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = col;
    c.lineWidth = w;
    c.stroke();
  }
  layer(x: number, y: number, scale: number, angle: number, alpha: number, paint: () => void) {
    if (alpha <= 0 || scale <= 0.001) return;
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.rotate(angle);
    c.globalAlpha *= Math.min(1, alpha);
    paint();
    c.restore();
  }
  glass(w: number, h: number, r = 22) {
    this.rect(-w / 2, -h / 2 + 9, w, h, r, '#010a174d');
    this.rect(
      -w / 2,
      -h / 2,
      w,
      h,
      r,
      this.grad(-w / 2, -h / 2, w, h, this.ink, '#091b25f2', '#0a1721fa'),
      this.light + '88',
    );
    this.line(-w * 0.41, -h / 2, -w * 0.08, -h / 2, this.light, 2);
  }
  tag(s: string, x: number, y: number, w: number, active = false) {
    this.rect(
      x - w / 2,
      y - 24,
      w,
      48,
      24,
      active ? this.light : '#122328',
      active ? '#ffffff4d' : this.light + '88',
    );
    this.type(s, x, y, 20, active ? '#10281f' : this.light, 750);
  }
}
// Perspective projection of a deterministic data cloud. Reversible and independent of frame rate.
const cache = new Map<number, Float32Array>();
function sphere(n: number) {
  const prev = cache.get(n);
  if (prev) return prev;
  const points = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996323,
      b = (2 * i) / n - 1,
      r = Math.sqrt(1 - b * b);
    points[3 * i] = r * cos(a);
    points[3 * i + 1] = r * sin(a);
    points[3 * i + 2] = b;
  }
  cache.set(n, points);
  return points;
}
export function cloud(p: Pen, t: number) {
  const { c, mobile } = p,
    n = mobile ? 1200 : 3400,
    angle = t * 3.1,
    zr = cos(angle),
    xr = sin(angle);
  const focus = ease(0.22, 0.77, t),
    points = sphere(n);
  const { plane } = p;
  c.save();
  c.fillStyle = p.light;
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const x = points[3 * i],
      y = points[3 * i + 1],
      b = points[3 * i + 2],
      z = b * zr + x * xr;
    const depth = 1 / (1 - 0.42 * z),
      w = (x * zr - b * xr) * depth,
      h = y * depth;
    const u = w * (mobile ? 297 : 440) * (1 + 0.67 * focus),
      v = h * (mobile ? 290 : 196) * (1 + 0.55 * focus) + w * w * 30;
    const size = (i % 11 === 0 ? 2.5 : 1.1) * depth;
    if (plane) {
      const dx = u - plane[0],
        dy = v - plane[1],
        distance = dx * dx + dy * dy;
      if (distance < 18000) {
        const push = (1 - distance / 18000) ** 2 * (0.85 + depth * 0.65);
        c.rect(u + dx * push, v + dy * push, size * 1.2, size * 1.2);
        continue;
      }
    }
    c.rect(u, v, size, size);
  }
  c.globalAlpha *= 0.56 - 0.36 * focus;
  c.fill();
  c.restore();
  for (let i = 0; i < 7; i++) {
    const a = i * 5.4 + t * 2.1,
      x = cos(a) * (mobile ? 275 : 438),
      y = sin(a) * 205;
    p.glow(x, y, 24, p.light + '61');
    p.dot(x, y, 3.8, '#efffc6');
  }
}
const query = 'Marketing contacts at US software firms, 51–200 staff';
const filters = extract(query);
const leads = preview(filters.filters, filters.dataType, new Set())
  .rows.slice(0, 3)
  .map((row) => [row.company.name, row.company.city, row.kind === 'contact' ? row.contact.name : '']);
export function shortlist(p: Pen, t: number) {
  const { mobile: m } = p;
  const w = m ? 566 : 822;
  p.glass(w, 342, 24);
  const l = 35 - w / 2;
  p.rect(-w / 2, -171, w, 342, 22, '#f8fbff');
  p.rect(-w / 2, -85, w, 58, 0, '#117655');
  p.type('Growstack', l, -124, 28, '#194638', 800, 'left');
  p.type('People', l + 171, -123, 22, '#116351', 550, 'left');
  p.type('US    /    Software', -l, -124, 20, '#44615e', 500, 'right');
  p.line(l, -84, -l, -84, '#f2ffe145');
  p.type('COMPANY', l, -55, 16, '#fbfff8', 650, 'left');
  p.type('MARKETING', m ? 29 : 8, -55, 16, '#fbfff8', 650, 'left');
  if (!m) p.type('LOCATION', 228, -55, 16, '#fbfff8', 650, 'left');
  for (let j = 0; j < leads.length; j++) {
    const k = ease(0.02 + 0.13 * j, 0.66 + 0.13 * j, t),
      y = 7 + j * 60;
    p.layer((1 - k) * 120, y, 1, 0, k, () => {
      p.line(l, 28, -l, 28, '#b5cec8');
      p.rect(l, -18, 36, 36, 10, ['#d7ff9c', '#98d8f2', '#ffd596'][j]);
      p.type(leads[j][0][0], l + 18, 0, 21, '#102c2a', 800);
      p.type(leads[j][0], l + 50, 0, m ? 20 : 24, '#19322c', 650, 'left');
      p.type(leads[j][2], m ? 29 : 8, 0, m ? 20 : 23, '#245445', 500, 'left');
      if (!m) p.type(leads[j][1], 228, 0, 22, '#28544c', 500, 'left');
    });
  }
}
export function search(p: Pen, t: number) {
  const { mobile: m } = p,
    wrap = ease(0.08, 0.245, t),
    result = ease(0.57, 0.79, t);
  const s = query;
  const q = s.slice(0, Math.ceil(s.length * ease(-0.22, 0, t)));
  p.layer(
    0,
    -wrap * (m ? 197 : 124) - 95 * result,
    1 - 0.17 * wrap,
    -0.045 * (1 - wrap),
    1 - ease(0.47, 0.66, t),
    () => {
      p.glass(m ? 572 : 1020, m ? 133 : 103, 28);
      p.type(m ? q.slice(0, 24) : q, 0, m ? -21 : 0, m ? 28 : 30, '#fffff5', 600);
      if (m) p.type(q.slice(24), 0, 24, 28, p.light);
      if (q.length < s.length) {
        p.dot(m ? 253 : 475, 0, 6, p.light);
      }
    },
  );
  const stages = ['Marketing', 'US', 'Software'];
  stages.forEach((label, i) => {
    const q = ease(0.1 + i * 0.024, 0.273 + i * 0.024, t),
      dx = (i - 1) * (m ? 179 : 239);
    p.layer(
      dx,
      (1 - q) * 84 + (1 - i) * (1 - q) * 54 - 34 * q - result * (m ? 212 : 195),
      0.75 + q * 0.42,
      (i - 1) * 0.22 * (1 - q),
      q,
      () => p.tag(label, 0, 0, i === 1 ? 95 : 174, true),
    );
  });
  const sql = ease(0.31, 0.48, t) * (1 - ease(0.55, 0.71, t));
  p.layer(0, 95 - 22 * sql, m ? 0.94 : 1.07, -0.02, sql, () => {
    p.glass(586, 125);
    p.type('ClickHouse', 0, -24, 17, p.light, 700);
    p.type("WHERE country = 'US' AND size = '51-200'", 0, 18, 21, '#fff', 500, 'center', 'monospace');
  });
  p.layer(0, 131 * (1 - result) - 9, 0.7 + 0.3 * result, 0.2 * (1 - result), result, () =>
    shortlist(p, (t - 0.58) / 0.32),
  );
  for (let i = 0; i < leads.length; i++) {
    const k = ease(0.44 + i * 0.018, 0.61 + i * 0.019, t),
      dock = ease(0.615, 0.805, t);
    p.layer(
      (i - 1) * (m ? 155 : 282) * (1 - dock * 0.54),
      80 + sin(i * 2.1) * 91 - 72 * (1 - k) - 56 * dock,
      0.24 + 1.02 * k - 0.52 * dock,
      (i - 1) * 0.13,
      k * (1 - dock),
      () => {
        p.glass(204, 75, 16);
        p.type(leads[i][0], 0, 0, 22, p.light);
      },
    );
  }
}
export function layers(p: Pen, t: number, data: string[][]) {
  const { mobile: m, c } = p,
    fan = sin(t * PI),
    rad = m ? 26 : 148;
  for (let i = 3; i >= 0; i--) {
    const k = ease(0.018 * i, 0.36 + 0.06 * i, t),
      j = i - 1.5;
    p.layer(
      j * rad * fan,
      j * (m ? -141 : -121) * fan + 23 * (1 - k),
      0.88 + 0.07 * k,
      (0.08 + 0.034 * i) * fan,
      1,
      () => {
        c.transform(1, -0.11 * fan, 0.41 * fan, 1 - 0.34 * fan, 0, 0);
        p.glass(m ? 502 : 580, 156);
        p.type(data[i][0], 0, -31, 21, p.light, 700);
        p.type(data[i][1], 0, 17, m ? 29 : 31, '#fcfffc', 720);
      },
    );
  }
}
export const stack = [
  ['Interface', 'Find marketing leads'],
  ['Agent', 'Industry · Role · Location'],
  ['Python API', "WHERE country = 'US'"],
  ['ClickHouse', 'Link companies to contacts'],
];
