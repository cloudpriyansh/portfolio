'use client';

// Sample ad creatives. Each one is laid out once, as a list of layers on a
// 1080-wide canvas (1080 × 1080, 1350, 1440 or 1920 by format), and the same
// layers are drawn twice: as DOM in container units (so a thumbnail, the dialog
// and a phone all show the identical composition) and onto a <canvas> for the
// PNG download. Products are cut-outs from Zyberon's own Ad Maker artwork,
// coloured per colourway; the two "baked" creatives are its real sample output.
import { useMemo } from 'react';
import { IMG, type Creative, type Format, type Palette, type Tint } from './engine';

export const RATIO: Record<Format, number> = { '1:1': 1, '3:4': 4 / 3, '4:5': 1.25, '9:16': 16 / 9 };
const W = 1080;
const TEE = `${IMG}/tee-cut.webp`, TEE_R = 595 / 483;
const FAMILY = "Inter, 'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif";

type Pal = { bg: string; bg2: string; ink: string; sub: string; chip: string; chipInk: string; cta: string; ctaInk: string; glow: string; line: string };
const PAL: Record<Palette, Pal> = {
  clay: { bg: '#C9643F', bg2: '#B5522F', ink: '#FFF7EE', sub: '#FCE0D0', chip: '#FFF7EE', chipInk: '#8A3516', cta: '#1F1A17', ctaInk: '#FFF7EE', glow: '255,226,200,.30', line: '#FFF7EE' },
  bone: { bg: '#F1ECE3', bg2: '#E6DDCF', ink: '#1E1C19', sub: '#6B6258', chip: '#1E1C19', chipInk: '#F1ECE3', cta: '#1E1C19', ctaInk: '#F1ECE3', glow: '255,255,255,.85', line: '#1E1C19' },
  pine: { bg: '#24463D', bg2: '#183229', ink: '#F4EFE6', sub: '#BCD0C4', chip: '#EBBC4E', chipInk: '#1B2E27', cta: '#EBBC4E', ctaInk: '#1B2E27', glow: '235,188,78,.20', line: '#F4EFE6' },
  slate: { bg: '#27374D', bg2: '#1B283A', ink: '#F5F1EA', sub: '#B3BFCE', chip: '#F2A65A', chipInk: '#1B283A', cta: '#F5F1EA', ctaInk: '#1B283A', glow: '242,166,90,.18', line: '#F5F1EA' },
  sage: { bg: '#D7DECC', bg2: '#C4CEB6', ink: '#1F2B23', sub: '#56645A', chip: '#24463D', chipInk: '#F4EFE6', cta: '#24463D', ctaInk: '#F4EFE6', glow: '255,255,255,.65', line: '#1F2B23' },
  sand: { bg: '#ECDDC5', bg2: '#DFCBAB', ink: '#2A221A', sub: '#6E5E49', chip: '#2A221A', chipInk: '#ECDDC5', cta: '#2A221A', ctaInk: '#ECDDC5', glow: '255,250,240,.7', line: '#2A221A' },
  orange: { bg: '#F08A1E', bg2: '#E25D06', ink: '#FFFFFF', sub: '#FFE8CF', chip: '#FFFFFF', chipInk: '#C44D05', cta: 'transparent', ctaInk: '#FFFFFF', glow: '255,206,120,.55', line: '#FFFFFF' },
};
const TINT: Record<Tint, string | null> = { white: null, charcoal: '#343434', sage: '#7F8D6C', sand: '#DCC9A8', navy: '#2A3A52', clay: '#B95A3A' };

type Layer =
  | { k: 'rect'; x: number; y: number; w: number; h: number; fill: string; to?: string; r?: number; ring?: string }
  | { k: 'glow'; cx: number; cy: number; rx: number; ry: number; rgba: string }
  | { k: 'tee'; x: number; y: number; w: number; tint: string | null; rot?: number }
  | { k: 'photo'; src: string; x: number; y: number; w: number; h: number; fy: number; zoom?: number }
  | { k: 'text'; x: number; y: number; w: number; lines: string[]; size: number; weight: number; color: string; lh: number; align: 'left' | 'center' | 'right'; track: number }
  | { k: 'pill'; x: number; y: number; w: number; h: number; label: string; size: number; weight: number; fill: string; color: string; ring?: string; track: number }
  | { k: 'badge'; cx: number; cy: number; d: number; lines: string[]; size: number; fill: string; color: string; rot: number }
  | { k: 'brand'; x: number; y: number; size: number; color: string };

// ---- measuring (canvas metrics, so the DOM lines and the PNG lines match) ----
let measurer: CanvasRenderingContext2D | null | undefined;
function measure(text: string, size: number, weight: number, track = 0) {
  if (measurer === undefined) measurer = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  let width = text.length * size * .58;
  if (measurer) { measurer.font = `${weight} ${size}px ${FAMILY}`; width = measurer.measureText(text).width; }
  return width + track * size * text.length;
}
function wrap(text: string, size: number, weight: number, width: number, track: number) {
  const lines: string[] = []; let row = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = row ? `${row} ${word}` : word;
    if (row && measure(next, size, weight, track) > width) { lines.push(row); row = word; } else row = next;
  }
  if (row) lines.push(row);
  return lines;
}
type TextLayer = Extract<Layer, { k: 'text' }>;
type TextOpts = { size: number; min?: number; weight: number; color: string; lh: number; maxLines: number; align?: 'left' | 'center' | 'right'; track?: number };
/** Wraps text into at most maxLines, shrinking the size until it fits. Returns the layer and its bottom edge. */
function text(value: string, x: number, y: number, w: number, o: TextOpts): { layer: TextLayer; bottom: number; size: number } {
  const track = o.track ?? 0;
  let size = o.size, lines = wrap(value, size, o.weight, w, track);
  while (size > (o.min ?? o.size) && (lines.length > o.maxLines || lines.some(line => measure(line, size, o.weight, track) > w))) {
    size -= 4; lines = wrap(value, size, o.weight, w, track);
  }
  return { layer: { k: 'text', x, y, w, lines, size, weight: o.weight, color: o.color, lh: o.lh, align: o.align ?? 'left', track }, bottom: y + lines.length * size * o.lh, size };
}
/** Pill sized to its label. `at` is the left, centre or right edge depending on align. */
function pill(label: string, at: number, y: number, o: { h: number; size: number; fill: string; color: string; ring?: string; align?: 'left' | 'center' | 'right'; weight?: number; track?: number }): Layer & { k: 'pill' } {
  const weight = o.weight ?? 700, track = o.track ?? 0;
  const w = Math.round(measure(label, o.size, weight, track) + o.h * 1.05);
  const x = o.align === 'center' ? at - w / 2 : o.align === 'right' ? at - w : at;
  return { k: 'pill', x, y, w, h: o.h, label, size: o.size, weight, fill: o.fill, color: o.color, ring: o.ring, track };
}
const brandWidth = (size: number) => size * 1.5 + size * .5 + measure('NORTHPEAK', size, 800, .2);
const brand = (at: number, y: number, size: number, color: string, align: 'left' | 'center' = 'left'): Layer => ({ k: 'brand', x: align === 'center' ? at - brandWidth(size) / 2 : at, y, size, color });
const badgeLines = (value: string) => { const words = value.toUpperCase().split(/\s+/); if (words.length <= 1) return words; const half = Math.ceil(words.length / 2); return [words.slice(0, half).join(' '), words.slice(half).join(' ')]; };
function badge(value: string, cx: number, cy: number, d: number, fill: string, color: string): Layer {
  const lines = badgeLines(value);
  let size = d * (lines.length > 1 ? .24 : .27);
  while (size > 18 && lines.some(line => measure(line, size, 900) > d * .74)) size -= 2;
  return { k: 'badge', cx, cy, d, lines, size, fill, color, rot: -8 };
}
/** Product cut-out with a soft light pool behind it and a floor shadow under it. */
function product(L: Layer[], x: number, y: number, w: number, tint: Tint, p: Pal, opts: { pool?: boolean; rot?: number } = {}) {
  const h = w * TEE_R;
  if (opts.pool !== false) L.push({ k: 'glow', cx: x + w * .48, cy: y + h * .5, rx: w * .78, ry: w * .78, rgba: p.glow });
  L.push({ k: 'glow', cx: x + w * .44, cy: y + h * .975, rx: w * .5, ry: w * .07, rgba: '0,0,0,.30' });
  L.push({ k: 'tee', x, y, w, tint: TINT[tint], rot: opts.rot });
}
const background = (p: Pal, H: number): Layer => ({ k: 'rect', x: 0, y: 0, w: W, h: H, fill: p.bg, to: p.bg2 });

type Frame = { H: number; m: number; top: number; bottom: number; tall: boolean };

function hero(c: Creative, f: Frame, p: Pal): Layer[] {
  const { H, m, top, bottom, tall } = f; const L: Layer[] = [background(p, H)];
  L.push(brand(m, top + 8, 30, p.ink));
  L.push(pill(`$${c.price}`, W - m, top - 4, { h: 92, size: 54, fill: p.chip, color: p.chipInk, align: 'right', weight: 800 }));
  let y = top + 108;
  const colW = tall ? W - 2 * m : 456;
  if (c.eyebrow) { const e = text(c.eyebrow.toUpperCase(), m, y, colW, { size: 28, weight: 700, color: p.sub, lh: 1.2, maxLines: 1, track: .16 }); L.push(e.layer); y = e.bottom + 14; }
  const head = text(c.headline.toUpperCase(), m, y, colW, { size: tall ? 118 : 100, min: 56, weight: 900, color: p.ink, lh: .95, maxLines: 3, track: -.01 });
  const sub = text(c.sub, m, head.bottom + 24, tall ? colW * .8 : colW - 10, { size: 34, min: 24, weight: 500, color: p.sub, lh: 1.3, maxLines: 2 });
  const ctaY = H - bottom - 104;
  if (tall) {
    const zoneTop = sub.bottom + 44, zoneBottom = ctaY - 40;
    const w = Math.min((zoneBottom - zoneTop) / TEE_R, W * .76), h = w * TEE_R;
    product(L, (W - w) / 2 + 28, zoneTop + (zoneBottom - zoneTop - h) / 2, w, c.tint, p);
    if (c.badge) L.push(badge(c.badge, W - m - 110, zoneTop + 120, 220, p.chip, p.chipInk));
    L.push(text(c.description, W / 2, ctaY + 34, W / 2 - m, { size: 28, weight: 600, color: p.sub, lh: 1.3, maxLines: 1, align: 'right', min: 22 }).layer);
  } else {
    const w = 500, h = w * TEE_R;
    product(L, W - w - 34, Math.max(top + 110, (H - h) / 2 + 44), w, c.tint, p);
    if (c.badge) L.push(badge(c.badge, W - m - 96, top + 196, 188, p.chip, p.chipInk));
  }
  L.push(head.layer, sub.layer);
  L.push(pill(`${c.cta}  →`, m, ctaY, { h: 104, size: 44, fill: p.cta, color: p.ctaInk }));
  return L;
}

function features(c: Creative, f: Frame, p: Pal): Layer[] {
  const { H, m, top, bottom, tall } = f; const L: Layer[] = [background(p, H)];
  L.push(brand(m, top + 8, 30, p.ink));
  L.push(pill(`$${c.price}`, W - m, top - 4, { h: 92, size: 54, fill: p.chip, color: p.chipInk, align: 'right', weight: 800 }));
  let y = top + 106;
  if (c.eyebrow) { const e = text(c.eyebrow.toUpperCase(), m, y, W - 2 * m, { size: 28, weight: 700, color: p.sub, lh: 1.2, maxLines: 1, track: .16 }); L.push(e.layer); y = e.bottom + 14; }
  const head = text(c.headline, m, y, W - 2 * m, { size: tall ? 92 : 80, min: 52, weight: 800, color: p.ink, lh: 1.02, maxLines: tall ? 3 : 2, track: -.015 });
  L.push(head.layer);
  const ctaY = H - bottom - 104;
  const zoneTop = head.bottom + (tall ? 70 : 44), zoneBottom = tall ? ctaY - 44 : H - bottom + 6;
  const w = Math.min((zoneBottom - zoneTop) / TEE_R, tall ? W * .6 : 480), h = w * TEE_R;
  const x = tall ? m - 16 : m - 24, ty = zoneTop + (zoneBottom - zoneTop - h) / 2;
  product(L, x, ty, w, c.tint, p);
  const labelX = x + w + 56;
  const points = c.points ?? [];
  const anchors = [[.56, .26], [.6, .5], [.52, .74]];
  points.slice(0, 3).forEach((point, i) => {
    const [ax, ay] = anchors[i];
    const px = x + w * ax, py = ty + h * ay;
    L.push({ k: 'rect', x: px, y: py - 1.5, w: labelX - 18 - px, h: 3, fill: p.line });
    L.push({ k: 'rect', x: px - 11, y: py - 11, w: 22, h: 22, r: 11, fill: p.chip, ring: p.bg });
    L.push(text(point, labelX, py - 22, W - m - labelX, { size: 32, min: 22, weight: 700, color: p.ink, lh: 1.15, maxLines: 2 }).layer);
  });
  if (c.badge) L.push(badge(c.badge, x + w * .86, ty + 40, 170, p.cta, p.ctaInk));
  L.push(pill(`${c.cta}  →`, tall ? m : labelX, ctaY, { h: 104, size: 44, fill: p.cta, color: p.ctaInk }));
  if (tall) L.push(text(c.sub, W / 2, ctaY + 34, W / 2 - m, { size: 28, weight: 600, color: p.sub, lh: 1.3, maxLines: 1, align: 'right', min: 22 }).layer);
  return L;
}

function bundle(c: Creative, f: Frame, p: Pal): Layer[] {
  const { H, m, top, bottom, tall } = f; const L: Layer[] = [background(p, H)];
  L.push(brand(W / 2, top + 8, 30, p.ink, 'center'));
  let y = top + 100;
  if (c.eyebrow) { const e = text(c.eyebrow.toUpperCase(), m, y, W - 2 * m, { size: 28, weight: 700, color: p.sub, lh: 1.2, maxLines: 1, track: .16, align: 'center' }); L.push(e.layer); y = e.bottom + 14; }
  const head = text(c.headline.toUpperCase(), m, y, W - 2 * m, { size: tall ? 112 : 96, min: 56, weight: 900, color: p.ink, lh: .95, maxLines: 2, align: 'center', track: -.01 });
  const sub = text(c.sub, m, head.bottom + 20, W - 2 * m, { size: 34, min: 24, weight: 500, color: p.sub, lh: 1.3, maxLines: 1, align: 'center' });
  const ctaY = H - bottom - 104;
  const zoneTop = sub.bottom + (tall ? 70 : 40), zoneBottom = ctaY - (tall ? 60 : 34);
  const fw = Math.min((zoneBottom - zoneTop) / TEE_R / 1.02, W * (tall ? .5 : .4)), fh = fw * TEE_R;
  const bw = fw * .86, bh = bw * TEE_R, fy = zoneBottom - fh, by = fy - fh * .02;
  L.push({ k: 'glow', cx: W / 2, cy: fy + fh * .5, rx: fw * 1.5, ry: fw * 1.1, rgba: p.glow });
  product(L, W / 2 - fw * .58 - bw / 2, by + (fh - bh) * .55, bw, 'sand', p, { pool: false, rot: -7 });
  product(L, W / 2 + fw * .58 - bw / 2, by + (fh - bh) * .55, bw, 'clay', p, { pool: false, rot: 7 });
  product(L, W / 2 - fw / 2, fy, fw, c.tint, p, { pool: false });
  if (c.badge) L.push(badge(c.badge, W / 2 + fw * .78, zoneTop + fw * .22, tall ? 230 : 200, p.chip, p.chipInk));
  L.push(head.layer, sub.layer);
  L.push(pill(`${c.cta}  →`, W / 2, ctaY, { h: 104, size: 44, fill: p.cta, color: p.ctaInk, align: 'center' }));
  return L;
}

function split(c: Creative, f: Frame, p: Pal): Layer[] {
  const { H, m, top, bottom, tall } = f; const L: Layer[] = [];
  const light = PAL.bone;
  L.push({ k: 'rect', x: 0, y: 0, w: W, h: H, fill: light.bg, to: light.bg2 });
  if (!tall) {
    const pw = W * .5;
    L.push({ k: 'rect', x: 0, y: 0, w: pw, h: H, fill: p.bg, to: p.bg2 });
    L.push(brand(m, top + 8, 28, p.ink));
    let y = top + 104;
    if (c.eyebrow) { const e = text(c.eyebrow.toUpperCase(), m, y, pw - 2 * m, { size: 26, weight: 700, color: p.sub, lh: 1.2, maxLines: 1, track: .16 }); L.push(e.layer); y = e.bottom + 12; }
    const head = text(c.headline, m, y, pw - 2 * m, { size: 76, min: 48, weight: 800, color: p.ink, lh: 1.04, maxLines: 4, track: -.015 });
    L.push(head.layer);
    L.push(text(c.sub, m, head.bottom + 22, pw - 2 * m, { size: 30, min: 22, weight: 500, color: p.sub, lh: 1.3, maxLines: 2 }).layer);
    L.push(text(`$${c.price}`, m, H - bottom - 104 - 110, pw - 2 * m, { size: 76, weight: 800, color: p.ink, lh: 1.1, maxLines: 1 }).layer);
    L.push(pill(`${c.cta}  →`, m, H - bottom - 104, { h: 104, size: 42, fill: p.cta, color: p.ctaInk }));
    const w = 430, h = w * TEE_R;
    product(L, pw + (W - pw - w) / 2 + 14, (H - h) / 2 + 20, w, c.tint, light);
    if (c.badge) L.push(badge(c.badge, W - m - 80, top + 90, 160, p.bg, p.ink));
    return L;
  }
  const ph = top + Math.round(H * .30);
  L.push({ k: 'rect', x: 0, y: 0, w: W, h: ph, fill: p.bg, to: p.bg2 });
  L.push(brand(m, top + 8, 30, p.ink));
  L.push(pill(`$${c.price}`, W - m, top - 4, { h: 92, size: 54, fill: p.chip, color: p.chipInk, align: 'right', weight: 800 }));
  let y = top + 104;
  if (c.eyebrow) { const e = text(c.eyebrow.toUpperCase(), m, y, W - 2 * m, { size: 28, weight: 700, color: p.sub, lh: 1.2, maxLines: 1, track: .16 }); L.push(e.layer); y = e.bottom + 12; }
  const head = text(c.headline, m, y, W - 2 * m, { size: 92, min: 52, weight: 800, color: p.ink, lh: 1.02, maxLines: 3, track: -.015 });
  L.push(head.layer);
  const ctaY = H - bottom - 104;
  const zoneTop = Math.max(ph, head.bottom) + 60, zoneBottom = ctaY - 50;
  const w = Math.min((zoneBottom - zoneTop) / TEE_R, W * .7), h = w * TEE_R;
  product(L, (W - w) / 2 + 24, zoneTop + (zoneBottom - zoneTop - h) / 2, w, c.tint, light);
  if (c.badge) L.push(badge(c.badge, W - m - 110, zoneTop + 110, 210, p.bg, p.ink));
  L.push(pill(`${c.cta}  →`, m, ctaY, { h: 104, size: 44, fill: p.bg, color: p.ink }));
  L.push(text(c.sub, W / 2 - 40, ctaY + 34, W / 2 - m + 40, { size: 28, weight: 600, color: light.sub, lh: 1.3, maxLines: 1, align: 'right', min: 20 }).layer);
  return L;
}

function poster(c: Creative, f: Frame, p: Pal): Layer[] {
  const { H, m, top, bottom, tall } = f; const L: Layer[] = [background(p, H)];
  L.push({ k: 'glow', cx: W / 2, cy: H * .46, rx: W * .62, ry: H * .42, rgba: p.glow });
  L.push(brand(W / 2, top + 8, 30, p.ink, 'center'));
  let y = top + 96;
  if (c.eyebrow) { const e = text(c.eyebrow.toUpperCase(), m, y, W - 2 * m, { size: 30, weight: 700, color: p.sub, lh: 1.2, maxLines: 1, track: .16, align: 'center' }); L.push(e.layer); y = e.bottom + 10; }
  const head = text(c.headline.toUpperCase(), m, y, W - 2 * m, { size: tall ? 132 : 120, min: 60, weight: 900, color: p.ink, lh: .94, maxLines: 2, align: 'center', track: -.01 });
  const price = text(`${c.sub}  ·  $${c.price}`, m, head.bottom + 22, W - 2 * m, { size: 40, min: 28, weight: 600, color: p.sub, lh: 1.2, maxLines: 1, align: 'center' });
  const ctaY = H - bottom - 108;
  const zoneTop = price.bottom + (tall ? 70 : 34), zoneBottom = ctaY - (tall ? 60 : 30);
  const w = Math.min((zoneBottom - zoneTop) / TEE_R, W * .66), h = w * TEE_R;
  product(L, (W - w) / 2 + 20, zoneTop + (zoneBottom - zoneTop - h) / 2, w, c.tint, p, { pool: false });
  if (c.badge) L.push(badge(c.badge, W - m - 100, zoneTop + 90, 200, '#151515', '#FFFFFF'));
  L.push(head.layer, price.layer);
  L.push(pill(c.cta.toUpperCase(), W / 2, ctaY, { h: 108, size: 44, fill: 'transparent', color: p.ctaInk, ring: p.ink, align: 'center', weight: 700, track: .04 }));
  return L;
}

function studio(c: Creative, f: Frame, p: Pal): Layer[] {
  const { H, m, top, bottom, tall } = f; const L: Layer[] = [];
  const floor = H * (tall ? .74 : .72);
  L.push({ k: 'rect', x: 0, y: 0, w: W, h: H, fill: '#F3EFE8', to: '#E9E3D9' });
  L.push({ k: 'rect', x: 0, y: floor, w: W, h: H - floor, fill: '#E3DBCE', to: '#D9D0C1' });
  L.push(brand(W / 2, top + 8, 30, p.ink, 'center'));
  let y = top + 100;
  if (c.eyebrow) { const e = text(c.eyebrow.toUpperCase(), m, y, W - 2 * m, { size: 28, weight: 700, color: p.sub, lh: 1.2, maxLines: 1, track: .16, align: 'center' }); L.push(e.layer); y = e.bottom + 12; }
  const head = text(c.headline, m, y, W - 2 * m, { size: tall ? 96 : 84, min: 52, weight: 800, color: p.ink, lh: 1.02, maxLines: 2, align: 'center', track: -.015 });
  const sub = text(`$${c.price}  ·  ${c.sub}`, m, head.bottom + 18, W - 2 * m, { size: 38, min: 26, weight: 500, color: p.sub, lh: 1.3, maxLines: 1, align: 'center' });
  const ctaY = H - bottom - 104;
  const zoneTop = sub.bottom + (tall ? 70 : 36);
  const bottomEdge = Math.min(floor + (H - floor) * .45, ctaY - 30);
  const w = Math.min((bottomEdge - zoneTop) / TEE_R, W * .6), h = w * TEE_R;
  product(L, (W - w) / 2 + 18, bottomEdge - h, w, c.tint, p);
  if (c.badge) L.push(badge(c.badge, W - m - 100, zoneTop + 100, 190, p.cta, p.ctaInk));
  L.push(head.layer, sub.layer);
  L.push(pill(`${c.cta}  →`, W / 2, ctaY, { h: 104, size: 44, fill: p.cta, color: p.ctaInk, align: 'center' }));
  return L;
}

function photo(c: Creative, f: Frame, p: Pal): Layer[] {
  const { H, m, top, bottom, tall } = f; const L: Layer[] = [];
  L.push({ k: 'photo', src: c.image, x: 0, y: 0, w: W, h: H, fy: c.focus ?? 22, zoom: c.zoom });
  L.push({ k: 'rect', x: 0, y: 0, w: W, h: top + 180, fill: 'rgba(0,0,0,.38)', to: 'rgba(0,0,0,0)' });
  L.push({ k: 'rect', x: 0, y: H * .4, w: W, h: H * .6, fill: 'rgba(0,0,0,0)', to: 'rgba(0,0,0,.78)' });
  L.push(brand(m, top + 8, 30, '#FFFFFF'));
  L.push(pill(`$${c.price}`, W - m, top - 4, { h: 92, size: 54, fill: '#FFFFFF', color: '#151515', align: 'right', weight: 800 }));
  const ctaY = H - bottom - 104;
  const sub = text(c.sub, m, 0, W - 2 * m, { size: 34, min: 24, weight: 500, color: 'rgba(255,255,255,.86)', lh: 1.3, maxLines: 2 });
  const head = text(c.headline.toUpperCase(), m, 0, W - 2 * m, { size: tall ? 112 : 100, min: 56, weight: 900, color: '#FFFFFF', lh: .95, maxLines: 2, track: -.01 });
  const subY = ctaY - 40 - sub.bottom, headY = subY - 22 - head.bottom;
  sub.layer.y = subY; head.layer.y = headY;
  if (c.eyebrow) L.push(text(c.eyebrow.toUpperCase(), m, headY - 48, W - 2 * m, { size: 28, weight: 700, color: p.chip === '#FFFFFF' ? '#FFE8CF' : p.chip, lh: 1.2, maxLines: 1, track: .16 }).layer);
  if (c.badge) L.push(badge(c.badge, W - m - 100, top + 190, 190, p.chip, p.chipInk));
  L.push(head.layer, sub.layer);
  L.push(pill(`${c.cta}  →`, m, ctaY, { h: 104, size: 44, fill: '#FFFFFF', color: '#151515' }));
  return L;
}

function photoTop(c: Creative, f: Frame, p: Pal): Layer[] {
  const { H, m, top, bottom, tall } = f; const L: Layer[] = [];
  L.push({ k: 'photo', src: c.image, x: 0, y: 0, w: W, h: H, fy: c.focus ?? 30, zoom: c.zoom });
  L.push({ k: 'rect', x: 0, y: 0, w: W, h: H * .62, fill: 'rgba(10,14,20,.78)', to: 'rgba(10,14,20,0)' });
  L.push({ k: 'rect', x: 0, y: H * .7, w: W, h: H * .3, fill: 'rgba(0,0,0,0)', to: 'rgba(0,0,0,.45)' });
  L.push(brand(m, top + 8, 30, '#FFFFFF'));
  let y = top + 104;
  if (c.eyebrow) { const e = text(c.eyebrow.toUpperCase(), m, y, W - 2 * m, { size: 28, weight: 700, color: p.chip, lh: 1.2, maxLines: 1, track: .16 }); L.push(e.layer); y = e.bottom + 14; }
  const head = text(c.headline, m, y, tall ? W - 2 * m : W * .62, { size: tall ? 100 : 88, min: 52, weight: 800, color: '#FFFFFF', lh: 1.0, maxLines: 3, track: -.015 });
  L.push(head.layer);
  L.push(text(c.sub, m, head.bottom + 22, W * .6, { size: 34, min: 24, weight: 500, color: 'rgba(255,255,255,.85)', lh: 1.3, maxLines: 2 }).layer);
  if (c.badge) L.push(badge(c.badge, W - m - 96, top + 96, 180, p.chip, p.chipInk));
  const ctaY = H - bottom - 104;
  L.push(pill(`${c.cta}  →`, m, ctaY, { h: 104, size: 44, fill: p.chip, color: p.chipInk }));
  L.push(pill(`$${c.price}`, W - m, ctaY + 6, { h: 92, size: 54, fill: '#FFFFFF', color: '#151515', align: 'right', weight: 800 }));
  return L;
}

function photoPanel(c: Creative, f: Frame, p: Pal): Layer[] {
  const { H, m, top, bottom, tall } = f; const L: Layer[] = [];
  const ph = Math.round((tall ? H * .3 : H * .36) + (bottom - 72));
  const py = H - ph;
  L.push({ k: 'photo', src: c.image, x: 0, y: 0, w: W, h: py + 4, fy: c.focus ?? 18, zoom: c.zoom });
  L.push({ k: 'rect', x: 0, y: 0, w: W, h: top + 160, fill: 'rgba(0,0,0,.34)', to: 'rgba(0,0,0,0)' });
  L.push({ k: 'rect', x: 0, y: py, w: W, h: ph, fill: p.bg, to: p.bg2 });
  L.push(brand(m, top + 8, 30, '#FFFFFF'));
  if (c.badge) L.push(badge(c.badge, W - m - 96, top + 100, 180, p.chip, p.chipInk));
  const cta = pill(`${c.cta}  →`, W - m, H - bottom - 100, { h: 100, size: 42, fill: p.chip, color: p.chipInk, align: 'right' });
  const colW = W - 2 * m - cta.w - 48;
  let y = py + 52;
  if (c.eyebrow) { const e = text(c.eyebrow.toUpperCase(), m, y, colW, { size: 26, weight: 700, color: p.sub, lh: 1.2, maxLines: 1, track: .16 }); L.push(e.layer); y = e.bottom + 10; }
  const head = text(c.headline.toUpperCase(), m, y, colW, { size: 84, min: 48, weight: 900, color: p.ink, lh: .95, maxLines: 2, track: -.01 });
  L.push(head.layer);
  L.push(text(c.sub, m, head.bottom + 16, colW, { size: 30, min: 22, weight: 500, color: p.sub, lh: 1.3, maxLines: 2 }).layer);
  L.push(text(`$${c.price}`, W - m - 240, py + 48, 240, { size: 76, weight: 800, color: p.ink, lh: 1, maxLines: 1, align: 'right' }).layer);
  L.push(cta);
  return L;
}

/** Lays a creative out for a format. Pure: the same creative and format always give the same layers. */
export function compose(c: Creative, format: Format): { H: number; layers: Layer[] } {
  const H = Math.round(W * RATIO[format]);
  if (c.template === 'baked') return { H, layers: [{ k: 'photo', src: c.image, x: 0, y: 0, w: W, h: H, fy: 50 }] };
  const story = format === '9:16';
  const f: Frame = { H, m: 72, top: story ? 190 : 72, bottom: story ? 250 : 72, tall: format !== '1:1' };
  const p = PAL[c.palette];
  const make = { hero, features, bundle, split, poster, studio, photo, 'photo-top': photoTop, 'photo-panel': photoPanel }[c.template];
  return { H, layers: make(c, f, p) };
}

// ---- DOM renderer ----
const u = (v: number) => `${+(v / 10.8).toFixed(3)}cqw`;
const fade = (rgba: string) => rgba.replace(/,[\d.]+$/, ',0');
function Peak({ color }: { color: string }) {
  return <svg viewBox="0 0 30 20" className="block h-full w-auto" aria-hidden="true"><path d="M0 20 9.5 4.5 14.5 12 20 2 30 20Z" fill={color}/></svg>;
}
function LayerView({ layer: l }: { layer: Layer }) {
  switch (l.k) {
    case 'rect': return <span className="absolute block" style={{ left: u(l.x), top: u(l.y), width: u(l.w), height: u(l.h), borderRadius: l.r ? u(l.r) : undefined, background: l.to ? `linear-gradient(${l.fill}, ${l.to})` : l.fill, boxShadow: l.ring ? `0 0 0 ${u(5)} ${l.ring}` : undefined }}/>;
    case 'glow': return <span className="absolute block" style={{ left: u(l.cx - l.rx), top: u(l.cy - l.ry), width: u(l.rx * 2), height: u(l.ry * 2), background: `radial-gradient(closest-side, rgba(${l.rgba}), rgba(${fade(l.rgba)}))` }}/>;
    case 'tee': return <span className="absolute block isolate" style={{ left: u(l.x), top: u(l.y), width: u(l.w), height: u(l.w * TEE_R), transform: l.rot ? `rotate(${l.rot}deg)` : undefined }}>
      {l.tint && <span className="absolute inset-0 block [-webkit-mask-size:100%_100%] [mask-size:100%_100%]" style={{ background: l.tint, maskImage: `url(${TEE})`, WebkitMaskImage: `url(${TEE})` }}/>}
      <img src={TEE} alt="" width={483} height={595} draggable={false} className={`absolute inset-0 block size-full max-w-none ${l.tint ? 'mix-blend-multiply' : ''}`}/>
    </span>;
    case 'photo': return <span className="absolute block overflow-hidden" style={{ left: u(l.x), top: u(l.y), width: u(l.w), height: u(l.h) }}>
      <img src={l.src} alt="" width={600} height={800} draggable={false} className="absolute inset-0 block size-full max-w-none object-cover" style={{ objectPosition: `50% ${l.fy}%`, transform: l.zoom ? `scale(${l.zoom})` : undefined, transformOrigin: `50% ${l.fy}%` }}/>
    </span>;
    case 'text': return <span className="absolute block" style={{ left: u(l.x), top: u(l.y), width: u(l.w), fontSize: u(l.size), lineHeight: l.lh, fontWeight: l.weight, color: l.color, textAlign: l.align, letterSpacing: l.track ? `${l.track}em` : undefined }}>
      {l.lines.map((line, i) => <span key={i} className="block whitespace-nowrap">{line}</span>)}
    </span>;
    case 'pill': return <span className="absolute flex items-center justify-center whitespace-nowrap" style={{ left: u(l.x), top: u(l.y), width: u(l.w), height: u(l.h), borderRadius: u(l.h / 2), background: l.fill, color: l.color, fontSize: u(l.size), fontWeight: l.weight, letterSpacing: l.track ? `${l.track}em` : undefined, boxShadow: l.ring ? `inset 0 0 0 ${u(5)} ${l.ring}` : undefined }}>{l.label}</span>;
    case 'badge': return <span className="absolute flex flex-col items-center justify-center rounded-full text-center" style={{ left: u(l.cx - l.d / 2), top: u(l.cy - l.d / 2), width: u(l.d), height: u(l.d), background: l.fill, color: l.color, fontSize: u(l.size), fontWeight: 900, lineHeight: 1.02, transform: `rotate(${l.rot}deg)`, boxShadow: `0 ${u(10)} ${u(28)} rgba(0,0,0,.22)` }}>
      {l.lines.map((line, i) => <span key={i} className="block whitespace-nowrap">{line}</span>)}
    </span>;
    case 'brand': return <span className="absolute flex items-center" style={{ left: u(l.x), top: u(l.y), height: u(l.size * 1.1), gap: u(l.size * .5), color: l.color, fontSize: u(l.size), fontWeight: 800, letterSpacing: '.2em', lineHeight: 1 }}>
      <span className="block h-full" style={{ width: u(l.size * 1.5) }}><Peak color={l.color}/></span>NORTHPEAK
    </span>;
  }
}

/** The creative at its own aspect ratio, filling the width it is given. */
export function CreativeView({ creative, format, className = '' }: { creative: Creative; format: Format; className?: string }) {
  const { H, layers } = useMemo(() => compose(creative, format), [creative, format]);
  return <div className={`relative w-full overflow-hidden bg-[#e8e4dd] text-left [container-type:inline-size] ${className}`} style={{ aspectRatio: `${W} / ${H}`, fontFamily: FAMILY }}>
    {layers.map((layer, i) => <LayerView key={i} layer={layer}/>)}
  </div>;
}

// ---- canvas renderer (PNG download) ----
const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src; });

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
const setTrack = (g: CanvasRenderingContext2D, px: number) => { if ('letterSpacing' in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${px}px`; };

async function paint(g: CanvasRenderingContext2D, layers: Layer[], H: number) {
  const sources = [...new Set(layers.flatMap(l => l.k === 'tee' ? [TEE] : l.k === 'photo' ? [l.src] : []))];
  const images = Object.fromEntries(await Promise.all(sources.map(async src => [src, await loadImage(src)] as const)));
  g.fillStyle = '#e8e4dd'; g.fillRect(0, 0, W, H);
  for (const l of layers) {
    g.save();
    if (l.k === 'rect') {
      if (l.to) { const grad = g.createLinearGradient(0, l.y, 0, l.y + l.h); grad.addColorStop(0, l.fill); grad.addColorStop(1, l.to); g.fillStyle = grad; } else g.fillStyle = l.fill;
      if (l.r) { roundRect(g, l.x, l.y, l.w, l.h, l.r); if (l.ring) { g.strokeStyle = l.ring; g.lineWidth = 10; g.stroke(); } g.fill(); } else g.fillRect(l.x, l.y, l.w, l.h);
    } else if (l.k === 'glow') {
      g.translate(l.cx, l.cy); g.scale(1, l.ry / l.rx);
      const grad = g.createRadialGradient(0, 0, 0, 0, 0, l.rx); grad.addColorStop(0, `rgba(${l.rgba})`); grad.addColorStop(1, `rgba(${fade(l.rgba)})`);
      g.fillStyle = grad; g.fillRect(-l.rx, -l.rx, l.rx * 2, l.rx * 2);
    } else if (l.k === 'tee') {
      const image = images[TEE], w = l.w, h = l.w * TEE_R;
      const layer = document.createElement('canvas'); layer.width = Math.round(w); layer.height = Math.round(h);
      const t = layer.getContext('2d');
      if (!t) continue;
      t.drawImage(image, 0, 0, w, h);
      if (l.tint) { t.globalCompositeOperation = 'multiply'; t.fillStyle = l.tint; t.fillRect(0, 0, w, h); t.globalCompositeOperation = 'destination-in'; t.drawImage(image, 0, 0, w, h); }
      g.translate(l.x + w / 2, l.y + h / 2); if (l.rot) g.rotate(l.rot * Math.PI / 180);
      g.drawImage(layer, -w / 2, -h / 2, w, h);
    } else if (l.k === 'photo') {
      const image = images[l.src];
      g.beginPath(); g.rect(l.x, l.y, l.w, l.h); g.clip();
      const scale = Math.max(l.w / image.width, l.h / image.height) * (l.zoom ?? 1);
      const dw = image.width * scale, dh = image.height * scale;
      const oy = l.y + l.h * l.fy / 100, ox = l.x + l.w / 2;
      const baseH = image.height * Math.max(l.w / image.width, l.h / image.height), baseY = l.y + (l.h - baseH) * l.fy / 100;
      g.drawImage(image, ox - dw / 2, oy + (baseY - oy) * (l.zoom ?? 1), dw, dh);
    } else if (l.k === 'text') {
      g.fillStyle = l.color; g.font = `${l.weight} ${l.size}px ${FAMILY}`; g.textBaseline = 'middle'; g.textAlign = l.align; setTrack(g, l.track * l.size);
      const x = l.align === 'center' ? l.x + l.w / 2 : l.align === 'right' ? l.x + l.w : l.x;
      l.lines.forEach((line, i) => g.fillText(line, x, l.y + (i + .5) * l.size * l.lh));
    } else if (l.k === 'pill') {
      roundRect(g, l.x, l.y, l.w, l.h, l.h / 2);
      if (l.fill !== 'transparent') { g.fillStyle = l.fill; g.fill(); }
      if (l.ring) { roundRect(g, l.x + 2.5, l.y + 2.5, l.w - 5, l.h - 5, (l.h - 5) / 2); g.strokeStyle = l.ring; g.lineWidth = 5; g.stroke(); }
      g.fillStyle = l.color; g.font = `${l.weight} ${l.size}px ${FAMILY}`; g.textBaseline = 'middle'; g.textAlign = 'center'; setTrack(g, l.track * l.size);
      g.fillText(l.label, l.x + l.w / 2, l.y + l.h / 2 + 1);
    } else if (l.k === 'badge') {
      g.translate(l.cx, l.cy); g.rotate(l.rot * Math.PI / 180);
      g.shadowColor = 'rgba(0,0,0,.22)'; g.shadowBlur = 28; g.shadowOffsetY = 10;
      g.beginPath(); g.arc(0, 0, l.d / 2, 0, Math.PI * 2); g.fillStyle = l.fill; g.fill();
      g.shadowColor = 'transparent';
      g.fillStyle = l.color; g.font = `900 ${l.size}px ${FAMILY}`; g.textBaseline = 'middle'; g.textAlign = 'center';
      l.lines.forEach((line, i) => g.fillText(line, 0, (i - (l.lines.length - 1) / 2) * l.size * 1.02));
    } else if (l.k === 'brand') {
      const s = l.size, gw = s * 1.5, gh = s * 1.1;
      g.translate(l.x, l.y); g.scale(gw / 30, gh / 20);
      g.fillStyle = l.color; g.fill(new Path2D('M0 20 9.5 4.5 14.5 12 20 2 30 20Z'));
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.font = `800 ${s}px ${FAMILY}`; g.textBaseline = 'middle'; g.textAlign = 'left'; setTrack(g, s * .2);
      g.fillText('NORTHPEAK', l.x + gw + s * .5, l.y + gh / 2 + 1);
    }
    g.restore();
  }
}

/** Renders the creative to a PNG in the browser and downloads it (no upload anywhere). */
export async function downloadCreative(creative: Creative, format: Format) {
  const { H, layers } = compose(creative, format);
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  if (!g) return;
  await paint(g, layers, H);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = `northpeak-sample-ad-${creative.angle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${format.replace(':', 'x')}.png`;
  link.click();
}
