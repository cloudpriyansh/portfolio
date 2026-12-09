// Geometry for the system drawing (components/arch-drawing.tsx). Pure functions over an `architectures[slug]` graph
// from lib/narration.ts: nothing here adds a label or a number, it only places what the data already says.
//
// Two layouts share one shape language:
// - sheet (desktop): grid columns A–E left to right (node.c), rows top to bottom (node.r), leaders run rightwards;
// - strip (phones): the columns become bands stacked top to bottom, two frames per line, leaders run downwards.
// Paths are merged per column/band and per step so the whole figure stays near 30 SVG elements.
import type { Architecture, ArchNode } from '@/lib/narration';

export type Rect = { x: number; y: number; w: number; h: number };
export type Placed = ArchNode & { box: Rect; band: number };
export type Dir = 'right' | 'left' | 'down' | 'up';
export type Edge = { from: string; to: string; d: string; arrow: string; step: number; band: number };

export type Layout = {
  vw: number; vh: number; bands: number;
  nodes: Placed[];
  edges: Edge[];
  /** Band (column) label positions, in viewBox units. */
  bandMarks: { letter: string; x: number; y: number }[];
  /** The main data path through the node centres, as one continuous path, with its length. */
  main: { d: string; length: number; segments: { len: number; step: number }[] };
};

const f = (n: number) => Math.round(n * 10) / 10;
const letter = (i: number) => String.fromCharCode(65 + i);

/** Index of the first walkthrough step that names a node, or -1. */
export function firstStep(arch: Architecture, id: string) {
  return arch.steps.findIndex(step => step.nodes.includes(id));
}

/** A frame for one node: its outline (used by the lit and focus overlays) and the kind's drafting glyph. */
export function frame(kind: ArchNode['kind'], { x, y, w, h }: Rect, grow = 0) {
  // Terminals (input, output) are stadiums; on the strip's taller frames the radius is capped so they stay rounded boxes.
  const r = (kind === 'input' || kind === 'output' ? Math.min(h / 2, w * .2) : 4) + grow;
  x -= grow; y -= grow; w += grow * 2; h += grow * 2;
  let outline: string;
  if (kind === 'guard') {
    const k = 9 + grow * .4; // chamfered corners: a check
    outline = `M${f(x + k)} ${f(y)}H${f(x + w - k)}L${f(x + w)} ${f(y + k)}V${f(y + h - k)}L${f(x + w - k)} ${f(y + h)}H${f(x + k)}L${f(x)} ${f(y + h - k)}V${f(y + k)}Z`;
  } else {
    outline = `M${f(x + r)} ${f(y)}H${f(x + w - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w)} ${f(y + r)}V${f(y + h - r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + w - r)} ${f(y + h)}H${f(x + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(y + h - r)}V${f(y + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(y)}Z`;
  }
  let glyph = '';
  if (grow === 0) {
    const gx = x + w - 17, gy = y + 9;
    if (kind === 'ai') glyph = `M${f(x + 7)} ${f(y + 4)}H${f(x + w - 7)}M${f(x + 7)} ${f(y + h - 4)}H${f(x + w - 7)}`; // double frame, top and bottom
    if (kind === 'data') glyph = `M${f(gx - 1)} ${f(gy + 2)}a6 2.4 0 1 0 12 0a6 2.4 0 1 0 -12 0v8a6 2.4 0 0 0 12 0v-8`; // cylinder
    if (kind === 'external') glyph = `M${f(x + 6)} ${f(y + 1)}V${f(y + h - 1)}M${f(x + w - 6)} ${f(y + 1)}V${f(y + h - 1)}`; // subroutine bars
    if (kind === 'human') glyph = `M${f(gx + 5)} ${f(gy + 3.2)}m-3.2 0a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0M${f(gx - .5)} ${f(gy + 14)}q5.5 -9 11 0`; // person
  }
  return { outline, glyph };
}

const arrowHead = (x: number, y: number, dir: Dir, s = 5) => {
  const [dx, dy] = dir === 'right' ? [-1, 0] : dir === 'left' ? [1, 0] : dir === 'down' ? [0, -1] : [0, 1];
  // Two short strokes back from the tip, perpendicular spread.
  const px = -dy, py = dx;
  return `M${f(x + dx * s * 1.3 + px * s * .75)} ${f(y + dy * s * 1.3 + py * s * .75)}L${f(x)} ${f(y)}L${f(x + dx * s * 1.3 - px * s * .75)} ${f(y + dy * s * 1.3 - py * s * .75)}`;
};

/** Length of a path made of M/L/H/V/C commands with absolute coordinates (the only ones this file emits for leaders). */
function pathLength(d: string) {
  const tokens = d.match(/[MLHVC]|-?\d*\.?\d+/g) ?? [];
  let i = 0, x = 0, y = 0, total = 0, cmd = '';
  const num = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[MLHVC]/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === 'M') { x = num(); y = num(); cmd = 'L'; continue; }
    if (cmd === 'L') { const nx = num(), ny = num(); total += Math.hypot(nx - x, ny - y); x = nx; y = ny; }
    else if (cmd === 'H') { const nx = num(); total += Math.abs(nx - x); x = nx; }
    else if (cmd === 'V') { const ny = num(); total += Math.abs(ny - y); y = ny; }
    else if (cmd === 'C') {
      const p = [num(), num(), num(), num(), num(), num()];
      let px = x, py = y;
      for (let k = 1; k <= 24; k++) {
        const t = k / 24, u = 1 - t;
        const qx = u * u * u * x + 3 * u * u * t * p[0] + 3 * u * t * t * p[2] + t * t * t * p[4];
        const qy = u * u * u * y + 3 * u * u * t * p[1] + 3 * u * t * t * p[3] + t * t * t * p[5];
        total += Math.hypot(qx - px, qy - py); px = qx; py = qy;
      }
      x = p[4]; y = p[5];
    } else i++;
  }
  return total;
}

/** The longest chain of leaders from a source node: the path the data takes through the drawing. */
export function mainPath(arch: Architecture): string[] {
  const out = new Map<string, string[]>();
  const indeg = new Map<string, number>(arch.nodes.map(n => [n.id, 0]));
  for (const [a, b] of arch.edges) { out.set(a, [...(out.get(a) ?? []), b]); indeg.set(b, (indeg.get(b) ?? 0) + 1); }
  const memo = new Map<string, string[]>();
  const longest = (id: string, seen: Set<string>): string[] => {
    if (memo.has(id)) return memo.get(id)!;
    let best: string[] = [];
    for (const next of out.get(id) ?? []) {
      if (seen.has(next)) continue;
      const tail = longest(next, new Set([...seen, next]));
      if (tail.length > best.length) best = tail;
    }
    const result = [id, ...best];
    memo.set(id, result);
    return result;
  };
  let best: string[] = [];
  for (const n of arch.nodes) if (!indeg.get(n.id)) {
    const p = longest(n.id, new Set([n.id]));
    if (p.length > best.length) best = p;
  }
  return best;
}

type Geometry = { leader: (a: Placed, b: Placed) => { d: string; end: [number, number]; dir: Dir; start: [number, number] } };

function finish(arch: Architecture, nodes: Placed[], geo: Geometry): Pick<Layout, 'edges' | 'main'> {
  const byId = new Map(nodes.map(n => [n.id, n]));
  const edges: Edge[] = arch.edges.map(([from, to]) => {
    const a = byId.get(from)!, b = byId.get(to)!;
    const { d, end, dir } = geo.leader(a, b);
    return { from, to, d, arrow: arrowHead(end[0], end[1], dir), step: Math.max(firstStep(arch, from), firstStep(arch, to)), band: a.band };
  });
  // Main path: leaders joined through each node (entry point straight to its exit point). Each piece carries the
  // step that lights it, kept monotonic so the dot never runs backwards.
  const ids = mainPath(arch);
  const pieces: { cmds: string; step: number }[] = [];
  let head = '', step = 0;
  for (let i = 0; i < ids.length - 1; i++) {
    const a = byId.get(ids[i])!, b = byId.get(ids[i + 1])!;
    const leg = geo.leader(a, b);
    step = Math.max(step, firstStep(arch, a.id), firstStep(arch, b.id));
    if (i === 0) head = `M${f(leg.start[0])} ${f(leg.start[1])}`;
    else pieces.push({ cmds: `L${f(leg.start[0])} ${f(leg.start[1])}`, step });
    pieces.push({ cmds: leg.d.replace(/^M[^A-Z]+/, ''), step });
  }
  let d = head, prev = 0;
  const segments = pieces.map(piece => {
    d += piece.cmds;
    const l = pathLength(d), len = l - prev;
    prev = l;
    return { len, step: piece.step };
  });
  return { edges, main: { d, length: prev, segments } };
}

// ---- Sheet (desktop): columns left to right ----------------------------------------------------------------------
const PADX = 22, PADY = 16;

export function sheetLayout(arch: Architecture): Layout {
  const minR = Math.min(...arch.nodes.map(n => n.r));
  const cols = Math.max(...arch.nodes.map(n => n.c)) + 1;
  const rows = Math.max(...arch.nodes.map(n => n.r)) - minR + 1;
  // Six columns (two graphs) run a little narrower so every sheet keeps about the same scale.
  const NW = cols > 5 ? 160 : 176, GAP = cols > 5 ? 40 : 46;
  const nh = rows > 3 ? 72 : 82, ry = rows > 3 ? 90 : 110;
  const vw = PADX * 2 + cols * NW + (cols - 1) * GAP;
  const vh = PADY * 2 + (rows - 1) * ry + nh;
  const nodes: Placed[] = arch.nodes.map(n => ({ ...n, band: n.c, box: { x: PADX + n.c * (NW + GAP), y: PADY + (n.r - minR) * ry, w: NW, h: nh } }));
  const leader: Geometry['leader'] = (a, b) => {
    const A = a.box, B = b.box;
    if (b.c === a.c) {
      const down = b.r > a.r;
      const x = A.x + A.w / 2, y1 = down ? A.y + A.h : A.y, y2 = down ? B.y : B.y + B.h;
      return { d: `M${f(x)} ${f(y1)}V${f(y2)}`, start: [x, y1], end: [x, y2], dir: down ? 'down' : 'up' };
    }
    if (b.c > a.c) {
      const x1 = A.x + A.w, y1 = A.y + A.h / 2, x2 = B.x, y2 = B.y + B.h / 2;
      if (y1 === y2) return { d: `M${f(x1)} ${f(y1)}H${f(x2)}`, start: [x1, y1], end: [x2, y2], dir: 'right' };
      // Bend inside the first gutter, then run along the target's row (cells between are empty in every graph).
      const gx = x1 + GAP, mx = x1 + GAP / 2;
      const tail = b.c - a.c > 1 ? `H${f(x2)}` : '';
      const bendEnd = b.c - a.c > 1 ? gx : x2;
      const bm = b.c - a.c > 1 ? mx : (x1 + x2) / 2;
      return { d: `M${f(x1)} ${f(y1)}C${f(bm)} ${f(y1)} ${f(bm)} ${f(y2)} ${f(bendEnd)} ${f(y2)}${tail}`, start: [x1, y1], end: [x2, y2], dir: 'right' };
    }
    const x1 = A.x, y1 = A.y + A.h / 2, x2 = B.x + B.w, y2 = B.y + B.h / 2, mx = (x1 + x2) / 2;
    return { d: `M${f(x1)} ${f(y1)}C${f(mx)} ${f(y1)} ${f(mx)} ${f(y2)} ${f(x2)} ${f(y2)}`, start: [x1, y1], end: [x2, y2], dir: 'left' };
  };
  const bandMarks = Array.from({ length: cols }, (_, c) => ({ letter: letter(c), x: PADX + c * (NW + GAP) + NW / 2, y: 0 }));
  return { vw, vh, bands: cols, nodes, bandMarks, ...finish(arch, nodes, { leader }) };
}

// ---- Strip (phones): columns become bands, top to bottom, two frames per line ------------------------------------
// Band letters sit at x 7; a leader that would pass behind another frame runs down a side lane (x 19 or 313) instead
// and enters its target from the side, so no leader reads as a link it is not.
const MW = 320, LEFT = 28, RIGHT = 14, MGAP = 12, MNW = (MW - LEFT - RIGHT - MGAP) / 2, MNH = 84, LINE = 14, BAND_GAP = 40, MPAD = 10;
const MID = LEFT + MNW + MGAP / 2, LANE_L = 19, LANE_R = MW - 7;

export function stripLayout(arch: Architecture): Layout {
  const cols = Math.max(...arch.nodes.map(n => n.c)) + 1;
  const nodes: Placed[] = [];
  const bandMarks: Layout['bandMarks'] = [];
  let y = MPAD;
  for (let c = 0; c < cols; c++) {
    const band = arch.nodes.filter(n => n.c === c).sort((a, b) => a.r - b.r);
    if (!band.length) continue;
    bandMarks.push({ letter: letter(c), x: 7, y: y + MNH / 2 });
    for (let i = 0; i < band.length; i += 2) {
      const line = band.slice(i, i + 2);
      line.forEach((n, j) => {
        // A band of one is centred; an odd last frame in a longer band keeps the left slot.
        const x = band.length === 1 ? MID - MNW / 2 : LEFT + j * (MNW + MGAP);
        nodes.push({ ...n, band: c, box: { x, y, w: MNW, h: MNH } });
      });
      y += MNH + (i + 2 < band.length ? LINE : 0);
    }
    y += BAND_GAP;
  }
  const vh = y - BAND_GAP + MPAD;
  const blocked = (pts: [number, number][], a: Placed, b: Placed) => nodes.some(n => n !== a && n !== b
    && pts.some(([px, py]) => px > n.box.x + 1 && px < n.box.x + n.box.w - 1 && py > n.box.y + 1 && py < n.box.y + n.box.h - 1));
  const leader: Geometry['leader'] = (a, b) => {
    const A = a.box, B = b.box;
    if (A.y === B.y) { // same line: facing sides
      const right = B.x > A.x;
      const x1 = right ? A.x + A.w : A.x, x2 = right ? B.x : B.x + B.w, yy = A.y + A.h / 2;
      return { d: `M${f(x1)} ${f(yy)}H${f(x2)}`, start: [x1, yy], end: [x2, yy], dir: right ? 'right' : 'left' };
    }
    const down = B.y > A.y;
    const x1 = A.x + A.w / 2, y1 = down ? A.y + A.h : A.y, x2 = B.x + B.w / 2, y2 = down ? B.y : B.y + B.h;
    const k = Math.min(Math.abs(y2 - y1) / 2, 30) * (down ? 1 : -1);
    const pts = Array.from({ length: 33 }, (_, i): [number, number] => {
      const t = i / 32, u = 1 - t;
      return [u * u * u * x1 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x2, u * u * u * y1 + 3 * u * u * t * (y1 + k) + 3 * u * t * t * (y2 - k) + t * t * t * y2];
    });
    if (!blocked(pts, a, b)) {
      if (x1 === x2) return { d: `M${f(x1)} ${f(y1)}V${f(y2)}`, start: [x1, y1], end: [x2, y2], dir: down ? 'down' : 'up' };
      return { d: `M${f(x1)} ${f(y1)}C${f(x1)} ${f(y1 + k)} ${f(x2)} ${f(y2 - k)} ${f(x2)} ${f(y2)}`, start: [x1, y1], end: [x2, y2], dir: down ? 'down' : 'up' };
    }
    // Side lane, on the target's side; enter the target at mid-height.
    const left = x2 < MID;
    const lane = left ? LANE_L : LANE_R, ex = left ? B.x : B.x + B.w, ey = B.y + B.h / 2;
    const tail = `H${f(lane)}V${f(ey)}H${f(ex)}`;
    const dir: Dir = left ? 'right' : 'left';
    if (left ? x1 < MID : x1 > MID) { // the source is on that side too: leave by its side
      const sx = left ? A.x : A.x + A.w, sy = A.y + A.h / 2;
      return { d: `M${f(sx)} ${f(sy)}${tail}`, start: [sx, sy], end: [ex, ey], dir };
    }
    // The gap under (or over) the source is always clear; left- and right-bound runs keep apart in it.
    const gy = down ? A.y + A.h + LINE / 2 + (left ? -3 : 3) : A.y - LINE / 2 + (left ? -3 : 3);
    return { d: `M${f(x1)} ${f(y1)}V${f(gy)}${tail}`, start: [x1, y1], end: [ex, ey], dir };
  };
  return { vw: MW, vh, bands: cols, nodes, bandMarks, ...finish(arch, nodes, { leader }) };
}
