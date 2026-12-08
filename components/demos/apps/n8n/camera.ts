// The canvas camera. React Flow's fitView only knows node boxes, so it frames
// nodes with their names hanging off the edges, under the zoom controls and the
// Execute button, or with a sliver of a sticky note at the side. This module
// knows what each node really covers on screen (name, subtitle, port and output
// labels) and picks a viewport that:
//   - keeps the subject (the nodes a step is about, most important first) whole
//     and readable: never below the zoom floor, so names stay legible;
//   - leaves the bottom band to the controls;
//   - avoids cutting other nodes or sticky notes at the edges, by shifting the
//     view (and zooming out a little) within the room the subject leaves.
import type { WfNode, WfSticky } from './types';

export type Box = { x0: number; y0: number; x1: number; y1: number };
/** `title`: the room a sticky note's title needs (it slides into whatever part of the note is on screen). */
export type Item = { box: Box; sticky?: boolean; title?: { w: number; h: number } };
export type View = { x: number; y: number; zoom: number };

/** Type sizes on the canvas, in flow units (they scale with the zoom). */
export const typeScale = (compact: boolean) => ({ name: compact ? 18 : 16, sub: compact ? 14 : 13, port: compact ? 13 : 12, edge: compact ? 14 : 13 });

const AVG = .56; // average glyph width of Inter, as a share of the font size

const union = (a: Box, b: Box): Box => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) });

/** What a node covers on screen, in flow units: the node, its labels and its ports. */
export function nodeBox(node: WfNode, compact: boolean, portLabel: (port: string) => string): Box {
  const t = typeScale(compact);
  const { x, y, w, h, kind } = node;
  let box: Box = { x0: x - 6, y0: y - 6, x1: x + w + 8, y1: y + h + 6 };
  if (kind === 'trigger') box.x0 = x - 32; // the bolt left of a trigger
  if (kind !== 'root') {
    const room = kind === 'sub' ? w * 1.5 : w * 2;
    const nameWidth = node.name.length * t.name * AVG;
    const lines = nameWidth > room ? 2 : 1;
    const subWidth = node.sub && kind !== 'sub' ? Math.min(room, node.sub.length * t.sub * AVG) : 0;
    const half = Math.max(Math.min(room, nameWidth), subWidth) / 2;
    const cx = x + w / 2;
    box = union(box, { x0: cx - half, y0: y, x1: cx + half, y1: y + h + 10 + lines * t.name * 1.25 + (subWidth ? 2 + t.sub * 1.4 : 0) + 4 });
  }
  const ports = node.ai ?? [];
  if (ports.length) {
    ports.forEach((port, i) => {
      const px = x + w * (i + 1) / (ports.length + 1), half = (portLabel(port).length + 1) * t.port * AVG / 2 + 4;
      box = union(box, { x0: px - half, y0: y, x1: px + half, y1: y + h + 18 + t.port * 1.4 + 4 });
    });
  }
  const outLabel = Math.max(0, ...node.outs.map(label => label.length));
  if (kind !== 'sub' && outLabel) box.x1 = Math.max(box.x1, x + w + 14 + outLabel * t.port * AVG + 8);
  return box;
}

/** The width a sticky note's title needs, in flow units (20px semibold, plus the note's padding). */
export const titleRoom = (note: WfSticky) => Math.min(note.w, 48 + note.title.length * 20 * AVG);

export function stickyItem(note: WfSticky): Item {
  return { sticky: true, box: { x0: note.x, y0: note.y, x1: note.x + note.w, y1: note.y + note.h }, title: { w: titleRoom(note), h: Math.min(note.h, 56) } };
}

/** The strip of a note its title needs, placed over the part of the note that lines up with `near`. */
export function titleStrip(note: WfSticky, near: Box): Box {
  const room = titleRoom(note);
  const x0 = Math.min(note.x + note.w - room, Math.max(note.x, near.x0));
  return { x0, y0: note.y, x1: x0 + room, y1: note.y + Math.min(note.h, 56) };
}

export type Solve = {
  /** boxes to frame, most important first; later ones are dropped when they do not fit at the floor */
  subject: Box[];
  /** everything else that may show at the edges */
  items: Item[];
  /** canvas size in px (unscaled) */
  width: number; height: number;
  /** wished-for margins in px; `bottom` includes the controls */
  pad: { top: number; right: number; bottom: number; left: number };
  /** the height of the bottom band the controls cover, in px */
  band: number;
  /** the controls themselves (zoom group, Execute, Chat), in canvas px; defaults to the whole band */
  avoid?: Box[];
  minZoom: number; maxZoom: number;
  /** keep this zoom (follow mode) instead of fitting */
  zoom?: number;
};

const fits = (b: Box, z: number, w: number, h: number) => (b.x1 - b.x0) * z <= w + .5 && (b.y1 - b.y0) * z <= h + .5;

export function solve({ subject, items, width: W, height: H, pad, band, minZoom, maxZoom, zoom, avoid = [{ x0: 0, y0: H - band, x1: W, y1: H }] }: Solve): View & { kept: number } {
  const innerW = Math.max(40, W - pad.left - pad.right), innerH = Math.max(40, H - pad.top - pad.bottom);
  const floor = zoom ?? minZoom;
  // The subject, greedily: the first box always, the rest while they still fit.
  let U = subject[0], kept = 1;
  for (const box of subject.slice(1)) {
    const next = union(U, box);
    if (fits(next, floor, innerW, innerH)) { U = next; kept++; }
  }
  const fitZoom = Math.min(innerW / Math.max(1, U.x1 - U.x0), innerH / Math.max(1, U.y1 - U.y0));
  const z0 = zoom ?? Math.min(maxZoom, Math.max(minZoom, fitZoom));
  const zooms = zoom ? [z0] : [...new Set([...[1, .96, .92, .88].map(k => z0 * k).filter(z => z >= minZoom - 1e-6), Math.min(z0, Math.max(minZoom, z0 * .85))])];

  // the subject may sit closer to an edge than the wished-for padding, but not closer than this
  const near = { left: Math.min(pad.left, 18), right: Math.min(pad.right, 18), top: Math.min(pad.top, 14), bottom: band + 6 };
  let best: (View & { cost: number }) | null = null;
  for (const z of zooms) {
    const Lx = W / z, Ly = H / z, safe = (H - band) / z;
    const wide = (U.x1 - U.x0) * z > W - near.left - near.right, tall = (U.y1 - U.y0) * z > H - near.top - near.bottom;
    const idealX = wide ? U.x0 - pad.left / z : (U.x0 + U.x1) / 2 - (pad.left + innerW / 2) / z;
    const idealY = tall ? U.y0 - pad.top / z : (U.y0 + U.y1) / 2 - (pad.top + innerH / 2) / z;
    const xMin = wide ? idealX : U.x1 + near.right / z - Lx, xMax = wide ? idealX : U.x0 - near.left / z;
    const yMin = tall ? idealY : U.y1 + near.bottom / z - Ly, yMax = tall ? idealY : U.y0 - near.top / z;
    const clampX = (v: number) => Math.min(xMax, Math.max(xMin, v)), clampY = (v: number) => Math.min(yMax, Math.max(yMin, v));
    const e = 3 / z;
    const local = items.filter(({ box: b }) => b.x1 > xMin - 1 && b.x0 < xMax + Lx + 1 && b.y1 > yMin - 1 && b.y0 < yMax + Ly + 1);
    const candX = [idealX, xMin, xMax, ...local.flatMap(({ box: b }) => [b.x1 + e, b.x0 - Lx - e, b.x0 - e, b.x1 - Lx + e,
      ...avoid.flatMap(r => [b.x0 - r.x1 / z - e, b.x1 - r.x0 / z + e])])].map(clampX);
    const candY = [idealY, yMin, yMax, ...local.flatMap(({ box: b }) => [b.y1 + e, b.y0 - e, b.y0 - Ly - e, b.y1 - safe + e])].map(clampY);
    const cost = (vx: number, vy: number) => {
      let c = 0;
      const x1 = vx + Lx, y1 = vy + Ly;
      const hits = (b: Box) => avoid.some(r => b.x1 > vx + r.x0 / z && b.x0 < vx + r.x1 / z && b.y1 > vy + r.y0 / z && b.y0 < vy + r.y1 / z);
      for (const it of local) {
        const b = it.box;
        if (b.x1 <= vx || b.x0 >= x1 || b.y1 <= vy || b.y0 >= y1) continue; // off screen
        const whole = b.x0 >= vx && b.x1 <= x1 && b.y0 >= vy && b.y1 <= y1;
        if (it.sticky && it.title) {
          // a cut note whose visible part has room for its title still reads; a bare fragment does not
          const top = Math.max(b.y0, vy), w = Math.min(b.x1, x1) - Math.max(b.x0, vx), h = Math.min(b.y1, y1) - top;
          const titled = w >= Math.min(it.title.w, 180) - 1 && h >= it.title.h + (w < it.title.w ? 24 : 0) - 1; // a narrow part wraps the title
          const covered = hits({ x0: Math.max(b.x0, vx), y0: top, x1: Math.max(b.x0, vx) + Math.min(w, it.title.w), y1: top + it.title.h });
          c += !titled || covered ? 2.5 : whole ? 0 : .6;
        } else if (hits(b)) c += 2; // a name under a button reads worse than one cut at the edge
        else if (!whole) c += 1;
      }
      return c + (Math.abs(vx - idealX) + Math.abs(vy - idealY)) * z * .004 + (1 - z / z0) * 4;
    };
    const pick = (cands: number[], f: (v: number) => number, start: number) => {
      let value = start, lowest = f(start);
      for (const v of cands) { const c = f(v); if (c < lowest - 1e-9) { lowest = c; value = v; } }
      return value;
    };
    // coordinate descent: across, then down, then across again
    let bx = clampX(idealX), by = clampY(idealY);
    bx = pick(candX, v => cost(v, by), bx);
    by = pick(candY, v => cost(bx, v), by);
    bx = pick(candX, v => cost(v, by), bx);
    const c = cost(bx, by);
    if (!best || c < best.cost - 1e-6) best = { x: -bx * z, y: -by * z, zoom: z, cost: c };
  }
  return { x: best!.x, y: best!.y, zoom: best!.zoom, kept };
}

/** True when the boxes sit inside the canvas, clear of the edges and the controls. */
export function inView(boxes: Box[], view: View, width: number, height: number, band: number, margin = 14) {
  const { x, y, zoom } = view;
  return boxes.every(b => b.x0 * zoom + x >= margin && b.x1 * zoom + x <= width - margin && b.y0 * zoom + y >= margin && b.y1 * zoom + y <= height - band - 4);
}

export const unionAll = (boxes: Box[]) => boxes.reduce(union);
