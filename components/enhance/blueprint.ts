/**
 * The day/night switch as a blueprint exposure. A click draws what is on screen once, as a cyanotype (outlined
 * headings, dashed boxes, the line art, the portrait's own line drawing), and a wave leaves the switch: its first
 * edge turns the page into that blueprint, its second develops the new theme right behind it.
 *
 * The drawing is one canvas made from layout boxes; after that only two clip paths move (a view transition: the old
 * page at the bottom, the new one in the inner circle, the blueprint as a ring above both). Loaded when the page is
 * idle; drawn when the pointer reaches the switch (components/header.tsx), so the click only has to start the wave.
 * Never used with reduced motion or while paused.
 */
const BLUE = '#1d4e89', INK = '#e3f0ff', EDGE = '#f2f8ff';
const TIME = 1250;
/** Milliseconds the drawing may take before it leaves out the small print: when the click waits for it, and ahead of one. */
const BUDGET = 90, AHEAD = 180;

type Box = { left: number; top: number; right: number; bottom: number; width: number; height: number };
const art = new Map<string, HTMLImageElement>();

/** Fetches and decodes the line art the drawing needs, before the first click. */
export async function warm() {
  const wanted = document.querySelector('.portrait-photo') ? ['/hero/portrait-lines.webp', '/hero/portrait-plate.webp'] : [];
  await Promise.all(wanted.map(src => {
    let image = art.get(src);
    if (!image) { image = new Image(); image.crossOrigin = 'anonymous'; image.src = src; art.set(src, image); }
    return image.complete ? null : image.decode().catch(() => {});
  }));
}

const number = (value: string) => parseFloat(value) || 0;
/** The alpha of a computed colour ("rgb(1 2 3 / .5)", "rgba(1, 2, 3, .5)", "color(srgb 0 0 0 / .5)"). */
function alphaOf(colour: string) {
  if (colour === 'transparent') return 0;
  const parts = colour.slice(colour.indexOf('(') + 1, -1).split(/[\s,/]+/).filter(Boolean);
  return /^rgba/.test(colour) || colour.includes('/') ? number(parts[parts.length - 1]) : 1;
}

/** Draws the visible page as a blueprint. */
function draw(budget = BUDGET): HTMLCanvasElement {
  const W = document.documentElement.clientWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d')!;
  const end = performance.now() + budget;
  let inHeader = false; // its words are always drawn
  const late = () => !inHeader && performance.now() > end;
  const styles = new Map<Element, CSSStyleDeclaration>();
  const styleOf = (element: Element) => { let style = styles.get(element); if (!style) styles.set(element, style = getComputedStyle(element)); return style; };

  // Drafting paper: one 120px tile, so filling a box with it hides what lies under the box without a seam.
  const tile = document.createElement('canvas');
  tile.width = tile.height = Math.round(120 * dpr);
  const t = tile.getContext('2d')!;
  t.scale(dpr, dpr); t.fillStyle = BLUE; t.fillRect(0, 0, 120, 120);
  for (let at = 0; at < 120; at += 24) { t.fillStyle = at ? '#ffffff12' : '#ffffff24'; t.fillRect(at, 0, 1, 120); t.fillRect(0, at, 120, 1); }
  const paper = ctx.createPattern(tile, 'repeat')!;
  const cover = () => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = paper; ctx.fill(); ctx.restore(); };
  ctx.fillStyle = paper; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(dpr, dpr);
  ctx.strokeStyle = ctx.fillStyle = INK;
  ctx.textBaseline = 'alphabetic';

  const outside = (box: Box, by = 0) => box.right < -by || box.bottom < -by || box.left > W + by || box.top > H + by;
  /** `k`: how much smaller than laid out the element stands on the screen. */
  const rounded = (box: Box, style: CSSStyleDeclaration, k = 1) => {
    const half = Math.min(box.width, box.height) / 2;
    const radius = (value: string) => Math.min(half, value.includes('%') ? half * number(value) / 50 : number(value) * k);
    ctx.beginPath();
    ctx.roundRect(box.left, box.top, box.width, box.height, [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius, style.borderBottomLeftRadius].map(radius));
  };
  const line = (x1: number, y1: number, x2: number, y2: number) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  const at = (alpha: number) => { ctx.globalAlpha = Math.min(1, alpha); };

  /** Art drawn in the blueprint's ink, faded out towards the bottom from `fade` (0..1). */
  const inked = (src: string, box: Box, alpha: number, fade: number) => {
    const image = art.get(src);
    if (!image?.complete || !image.naturalWidth) return;
    const copy = document.createElement('canvas');
    copy.width = Math.max(1, Math.round(box.width * dpr)); copy.height = Math.max(1, Math.round(box.height * dpr));
    const c = copy.getContext('2d')!;
    c.drawImage(image, 0, 0, copy.width, copy.height);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = INK; c.fillRect(0, 0, copy.width, copy.height);
    const down = c.createLinearGradient(0, 0, 0, copy.height);
    down.addColorStop(fade, '#000'); down.addColorStop(.97, '#0000');
    c.globalCompositeOperation = 'destination-in'; c.fillStyle = down; c.fillRect(0, 0, copy.width, copy.height);
    at(alpha); ctx.drawImage(copy, box.left, box.top, box.width, box.height);
  };

  let turn = 0; // radians: how far what is being drawn is turned on the screen
  /** An upright rectangle's size, from the box it fills when turned: `w` by `h` at one scale each way. */
  const upright = (box: Box, w: number, h: number) => {
    const cos = Math.cos(turn), sin = Math.abs(Math.sin(turn));
    return { w: w * box.width / (w * cos + h * sin || 1), h: h * box.height / (w * sin + h * cos || 1) };
  };
  const slanted = () => Math.abs(turn) > .02;
  let tipped = false; // laid back in depth, like the stacked plates: on the screen its right angles are no longer right
  /** From an element's own frame, `w` by `h` around its middle, to the screen: what `box` shows of it. */
  const plane = (box: Box, w: number, h: number) => {
    const { a, b, c, d } = chain, k = (box.width / (Math.abs(a) * w + Math.abs(c) * h || 1) + box.height / (Math.abs(b) * w + Math.abs(d) * h || 1)) / 2;
    return new DOMMatrix([a * k, b * k, c * k, d * k, box.left + box.width / 2, box.top + box.height / 2]);
  };
  /** Draws in the element's own frame: the middle of its box, turned with it. */
  const local = (box: Box, w: number, h: number, make: () => void) => {
    ctx.save();
    if (tipped) { const m = plane(box, w, h); ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f); }
    else { ctx.translate(box.left + box.width / 2, box.top + box.height / 2); ctx.rotate(turn); }
    make(); ctx.restore();
  };

  /** One run of text in its own font, sitting in `box`: display sizes as an outline, reading sizes in ink. */
  const write = (text: string, box: Box, style: CSSStyleDeclaration, alpha: number) => {
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down, width } = ctx.measureText(text);
    // A scaled element reports a scaled box; on a turned card the text is narrower, not lower.
    const lean = tipped || slanted(), own = tipped ? { w: width, h: up + down } : lean ? upright(box, width, up + down) : { w: box.width, h: box.height };
    const k = own.h / (up + down || 1), across = Math.min(own.w / (width || 1), k * 1.04);
    if (!(k > .05) || !(across > .02)) return;
    ctx.save();
    if (tipped) { const m = plane(box, width, up + down); ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f); }
    else if (lean) { ctx.translate(box.left + box.width / 2, box.top + box.height / 2); ctx.rotate(turn); }
    if (lean) ctx.translate(-width * across / 2, (up - down) * k / 2);
    else ctx.translate(box.left, box.top + up * k);
    ctx.scale(across, k);
    if (number(style.fontSize) * k >= 34) {
      // Stroked, then filled with paper: only the outside line stays, also where letters touch.
      at(alpha); ctx.lineWidth = 2.6 / k; ctx.lineJoin = 'round'; ctx.setLineDash([]); ctx.strokeText(text, 0, 0);
      at(1); ctx.fillStyle = BLUE; ctx.fillText(text, 0, 0); ctx.fillStyle = INK;
    } else { at(alpha * .85); ctx.fillText(text, 0, 0); }
    ctx.restore();
  };
  const cased = (text: string, style: CSSStyleDeclaration) => style.textTransform === 'uppercase' ? text.toUpperCase() : style.textTransform === 'lowercase' ? text.toLowerCase() : text;
  const range = document.createRange();
  const boxOf = ({ left, top, right, bottom, width, height }: Box): Box => ({ left, top, right, bottom, width, height });
  let tilted = false; // inside something turned in depth or on a slant: a line's box is then much taller than its letters
  let chain = new DOMMatrix();
  /** An element's own rotation, scale and shift, from both `transform` and the single properties. */
  const matrixOf = (style: CSSStyleDeclaration) => {
    const own = style.transform === 'none' ? new DOMMatrix() : new DOMMatrix(style.transform);
    if (style.rotate === 'none') return own;
    const parts = style.rotate.split(' '), angle = number(parts[parts.length - 1]);
    const axis = parts.length === 4 ? parts.slice(0, 3).map(Number) : parts[0] === 'x' ? [1, 0, 0] : parts[0] === 'y' ? [0, 1, 0] : [0, 0, 1];
    return new DOMMatrix().rotateAxisAngle(axis[0], axis[1], axis[2], angle).multiply(own);
  };
  /** Whether a card's side is turned to the reader. */
  const facing = (element: Element) => {
    let matrix = matrixOf(styleOf(element));
    for (let up = element.parentElement; up && styleOf(up).transformStyle === 'preserve-3d'; up = up.parentElement) matrix = matrixOf(styleOf(up)).multiply(matrix);
    return matrix.m33 > 0;
  };
  /** What a clip-path of the form inset() or circle() leaves of a box. */
  const inset = (box: Box, clip: string, k: number): { box: Box; radius: number } => {
    if (clip.startsWith('circle(')) {
      const [r = 0, x = '50%', y = '50%'] = clip.slice(7, -1).replace('at ', '').split(/\s+/) as [string, string, string];
      const px = (value: string, full: number) => value.includes('%') ? full * number(value) / 100 : number(value) * k;
      const radius = px(String(r), Math.hypot(box.width, box.height) / Math.SQRT2), cx = box.left + px(x, box.width), cy = box.top + px(y, box.height);
      return { box: { left: cx - radius, right: cx + radius, top: cy - radius, bottom: cy + radius, width: radius * 2, height: radius * 2 }, radius };
    }
    const [sides, round] = clip.slice(6, clip.lastIndexOf(')')).split('round');
    const [t = '0', r = t, b = t, l = r] = sides.trim().split(/\s+/);
    const px = (value: string, full: number) => value.includes('%') ? full * number(value) / 100 : number(value) * k;
    const left = box.left + px(l, box.width), right = box.right - px(r, box.width), top = box.top + px(t, box.height), bottom = box.bottom - px(b, box.height);
    return { box: { left, right, top, bottom, width: right - left, height: bottom - top }, radius: number(round ?? '') * k };
  };
  const words = (node: Text, style: CSSStyleDeclaration, alpha: number) => {
    const outlined = number(style.webkitTextStrokeWidth) > 0;
    // Letters filled with a gradient have no colour of their own.
    if (!node.data.trim() || (alphaOf(style.color) < .1 && !outlined && style.backgroundClip !== 'text') || !style.writingMode.startsWith('horizontal')) return;
    if (outlined) alpha *= .4;
    // From the first letter to the last: spaces around the words have a width of their own.
    range.setStart(node, node.data.search(/\S/)); range.setEnd(node, node.data.trimEnd().length);
    const lines = Array.from(range.getClientRects()).filter(box => box.width > 1);
    if (!lines.length || lines.every(box => outside(box))) return;
    // Text that ends in "…" reports itself twice: whole, and as cut.
    if (style.textOverflow === 'ellipsis' && lines.every(box => Math.abs(box.top - lines[0].top) < 2)) lines.length = 1;
    if (late() && number(style.fontSize) < 18) {
      at(alpha * .4); ctx.lineWidth = 1; ctx.setLineDash([]);
      lines.forEach(box => line(box.left, box.top + box.height * .55, box.right, box.top + box.height * .55));
      return;
    }
    const holder = node.parentElement!, whole = cased(node.data.replace(/\s+/g, ' ').trim(), style);
    if (lines.length === 1 && style.textOverflow === 'ellipsis' && lines[0].right > holder.getBoundingClientRect().right + .5) {
      const room = holder.getBoundingClientRect().right - lines[0].left, share = room / lines[0].width;
      const short = `${whole.slice(0, Math.max(1, Math.floor(whole.length * share) - 2)).trimEnd()}…`;
      ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      return write(short, { ...boxOf(lines[0]), width: Math.min(room, ctx.measureText(short).width), right: lines[0].left + room }, style, alpha);
    }
    if (lines.length === 1 && !tilted) return write(whole, lines[0], style, alpha);
    // Cut after so many lines: the rest is laid out below, out of sight.
    const tops = [...new Set(lines.map(box => Math.round(box.top)))].sort((a, b) => a - b), most = number(style.webkitLineClamp), below = (most && tops[most]) || Infinity;
    let last: Box | null = null;
    for (const word of node.data.matchAll(/\S+/g)) {
      const from = word.index, to = from + word[0].length;
      range.setStart(node, from); range.setEnd(node, to);
      const parts = Array.from(range.getClientRects()).filter(box => box.width > .5);
      if (parts[0]?.top >= below - 1) {
        if (last && !tilted) { const width = ctx.measureText('…').width; write('…', { ...boxOf(last), left: last.right, right: last.right + width, width }, style, alpha); }
        return;
      }
      last = parts[0] ?? last;
      if (parts.length < 2) { if (parts[0] && !outside(parts[0])) write(cased(word[0], style), parts[0], style, alpha); continue; }
      // A word broken over two lines, after a dash: each piece where it stands.
      for (let start = from; start < to;) {
        let stop = start + 1;
        range.setStart(node, start); range.setEnd(node, stop);
        const y = range.getBoundingClientRect().top;
        for (; stop < to; stop++) { range.setStart(node, stop); range.setEnd(node, stop + 1); if (Math.abs(range.getBoundingClientRect().top - y) > 4) break; }
        range.setStart(node, start); range.setEnd(node, stop);
        const box = range.getBoundingClientRect();
        if (!outside(box)) write(cased(node.data.slice(start, stop), style), box, style, alpha);
        start = stop;
      }
    }
  };

  /** Line art keeps its lines: every shape is stroked where it stands, whatever its own weight or fill. */
  const drawing = (svg: SVGSVGElement, alpha: number) => {
    const shapes = Array.from(svg.querySelectorAll<SVGGeometryElement>('path,circle,ellipse,line,rect,polyline,polygon')).slice(0, late() ? 24 : 240);
    ctx.setLineDash([]);
    // Turned in depth, the browser's own matrix is off: the drawing is fitted into the box it fills instead.
    const frame = svg.getBoundingClientRect(), fitted = tilted && (tipped || !slanted()) && svg.clientWidth > 0;
    let onto: DOMMatrix | null = null; // from the drawing's own units to that box
    if (fitted) {
      const { x, y, width, height } = svg.viewBox.baseVal, free = svg.preserveAspectRatio.baseVal.align === 1;
      const w = width || svg.clientWidth, h = height || svg.clientHeight, k = Math.min(svg.clientWidth / w, svg.clientHeight / h), kx = free ? svg.clientWidth / w : k, ky = free ? svg.clientHeight / h : k;
      onto = (tipped ? plane(frame, svg.clientWidth, svg.clientHeight).translate(-svg.clientWidth / 2, -svg.clientHeight / 2)
        : new DOMMatrix([frame.width / svg.clientWidth, 0, 0, frame.height / svg.clientHeight, frame.left, frame.top]))
        .multiply(new DOMMatrix([kx, 0, 0, ky, (svg.clientWidth - w * kx) / 2 - x * kx, (svg.clientHeight - h * ky) / 2 - y * ky]));
    }
    const back = onto && svg.getScreenCTM()?.inverse();
    const screen = (shape: SVGGraphicsElement) => {
      const matrix = shape.getScreenCTM();
      return matrix && onto && back ? onto.multiply(back.multiply(matrix)) : matrix;
    };
    for (const shape of shapes) {
      const style = styleOf(shape), matrix = screen(shape);
      if (!matrix || shape.closest('defs,clipPath,mask') || (style.stroke === 'none' && (style.fill === 'none' || alphaOf(style.fill) < .1))) continue;
      // Not drawn yet: a stroke still waiting for its entrance.
      if (number(style.strokeDashoffset) >= 1 && shape.hasAttribute('pathLength')) continue;
      let faint = alpha;
      for (let up: Element | null = shape; up && up !== svg; up = up.parentElement) faint *= number(styleOf(up).opacity);
      if (faint < .06) continue;
      const n = (name: string) => number(shape.getAttribute(name) ?? '0');
      const path = new Path2D(shape.tagName === 'path' ? shape.getAttribute('d') ?? '' : undefined);
      if (shape.tagName === 'circle') path.arc(n('cx'), n('cy'), n('r'), 0, Math.PI * 2);
      else if (shape.tagName === 'ellipse') path.ellipse(n('cx'), n('cy'), n('rx'), n('ry'), 0, 0, Math.PI * 2);
      else if (shape.tagName === 'line') { path.moveTo(n('x1'), n('y1')); path.lineTo(n('x2'), n('y2')); }
      else if (shape.tagName === 'rect') { const r = shape as unknown as SVGRectElement; path.roundRect(r.x.baseVal.value, r.y.baseVal.value, r.width.baseVal.value, r.height.baseVal.value, n('rx')); }
      else if (shape.tagName !== 'path') (shape.getAttribute('points') ?? '').trim().split(/\s+|(?<=\d),(?=\S+\s)/).join(' ').split(/[\s,]+/).map(Number)
        .forEach((_, i, all) => { if (i % 2) path.lineTo(all[i - 1], all[i]); });
      ctx.save();
      ctx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
      ctx.lineWidth = 1 / (Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c)) || 1);
      // A filled part hides the lines behind it.
      if (style.stroke !== 'none' && style.fill !== 'none' && alphaOf(style.fill) > .8 && faint > .5) { at(1); ctx.fillStyle = BLUE; ctx.fill(path); ctx.fillStyle = INK; }
      at(faint * .8); ctx.stroke(path);
      ctx.restore();
    }
    // Lettering on a curve, letter by letter.
    svg.querySelectorAll('text').forEach(text => {
      const matrix = text.getScreenCTM(), style = getComputedStyle(text), letters = text.textContent ?? '';
      if (!matrix || late() || !text.querySelector('textPath')) return;
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      at(alpha * number(style.opacity) * .8);
      for (let i = 0; i < Math.min(letters.length, text.getNumberOfChars()); i++) {
        const start = text.getStartPositionOfChar(i);
        ctx.save();
        ctx.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
        ctx.translate(start.x, start.y); ctx.rotate(text.getRotationOfChar(i) * Math.PI / 180);
        ctx.fillText(letters[i], 0, 0);
        ctx.restore();
      }
    });
  };

  /** A picture is a reserved space on a drawing: a frame, its diagonals and its size. */
  const picture = (box: Box, outline: () => void, alpha: number) => {
    outline(); cover();
    at(alpha * .7); ctx.lineWidth = 1; ctx.setLineDash([]); ctx.stroke();
    if (box.width < 60 || box.height < 40) return;
    ctx.save(); outline(); ctx.clip(); at(alpha * .22);
    line(box.left, box.top, box.right, box.bottom); line(box.right, box.top, box.left, box.bottom);
    ctx.restore();
    if (box.width < 180 || box.height < 90) return;
    const label = `${Math.round(box.width)} × ${Math.round(box.height)}`, x = box.left + box.width / 2, y = box.top + box.height / 2;
    ctx.font = '600 11px ui-monospace,Menlo,Consolas,monospace';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
    const w = ctx.measureText(label).width + 16;
    ctx.beginPath(); ctx.rect(x - w / 2, y - 10, w, 20); cover();
    at(alpha * .8); ctx.fillText(label, x - w / 2 + 8, y + 4);
  };

  /** `ground`: the colour this element stands on. */
  const walk = (element: Element, inherited: number, ground: string) => {
    const outer = { tilted, turn, chain, tipped };
    visit(element, inherited, ground);
    ({ tilted, turn, chain, tipped } = outer);
  };
  const visit = (element: Element, inherited: number, ground: string) => {
    const style = styleOf(element);
    if (style.display === 'none' || style.visibility !== 'visible') return;
    const alpha = inherited * number(style.opacity);
    if (alpha < .06) return;
    const box = element.getBoundingClientRect(), tag = element.tagName;
    if (style.transform !== 'none' || style.rotate !== 'none') {
      const own = matrixOf(style);
      chain = chain.multiply(own);
      turn = chain.a > 0 ? Math.atan2(chain.b, chain.a) : 0;
      tipped = Math.abs(chain.a * chain.c + chain.b * chain.d) > .12 * Math.hypot(chain.a, chain.b) * Math.hypot(chain.c, chain.d);
      if (Math.abs(own.b) + Math.abs(own.c) + Math.abs(own.m13) + Math.abs(own.m31) > .004) tilted = true;
    }
    const laid = element instanceof HTMLElement && element.offsetWidth ? element : null;
    const lean = laid && tipped ? { w: laid.offsetWidth, h: laid.offsetHeight } : laid && slanted() ? upright(box, laid.offsetWidth, laid.offsetHeight) : null;
    const scaled = laid ? (lean?.w ?? box.width) / laid.offsetWidth : 1;
    /** The element's own outline as a path. */
    const outline = () => {
      if (!lean) return rounded(box, style, scaled);
      const { w, h } = lean;
      local(box, w, h, () => rounded({ left: -w / 2, right: w / 2, top: -h / 2, bottom: h / 2, width: w, height: h }, style, scaled));
    };
    const cut = /^(inset|circle)\(/.test(style.clipPath) ? inset(box, style.clipPath, scaled) : null;
    if (cut && (cut.box.width < 1 || cut.box.height < 1)) return;
    const clips = element !== document.body && (!!cut || style.overflowX !== 'visible' || style.overflowY !== 'visible');
    // A section the browser has not rendered must not be measured inside; far-off blocks cannot reach the screen.
    // A row can be much longer than its own box ("9 more"): its end counts.
    if (box.width && outside(clips || box.right > 0 ? box : { ...boxOf(box), right: box.left + Math.max(box.width, element.scrollWidth) }, clips || style.contentVisibility === 'auto' ? 0 : H * .8)) return;
    if (clips && (box.width < 2 || box.height < 2)) return;
    // The far side of a turning card.
    if (style.backfaceVisibility === 'hidden') {
      if (!facing(element)) return;
      // Seen from its edge a card is only its outline.
      if (laid && box.width < laid.offsetWidth * .3) { outline(); cover(); at(alpha * .7); ctx.lineWidth = 1; ctx.setLineDash([5, 4]); ctx.stroke(); return; }
    }
    if (tag === 'CANVAS' || tag === 'SCRIPT' || tag === 'STYLE') return;
    if (tag === 'svg') { if (!outside(box, 200)) drawing(element as SVGSVGElement, alpha); return; }
    if (tag === 'IMG' && element.closest('.portrait-photo')) return inked('/hero/portrait-lines.webp', box, alpha, .66);
    if (tag === 'IMG' || tag === 'VIDEO' || tag === 'IFRAME') return outside(box) ? undefined : picture(box, outline, alpha);

    if (style.maskImage && style.maskImage !== 'none' && style.maskImage.includes('url(')) {
      if (style.maskImage.includes('portrait-plate')) inked('/hero/portrait-plate.webp', box, alpha, .8);
      else if (box.width < 30 && box.width > 5 && !outside(box)) { ctx.beginPath(); ctx.roundRect(box.left + 1, box.top + 1, box.width - 2, box.height - 2, 3); at(alpha * .6); ctx.lineWidth = 1; ctx.setLineDash([]); ctx.stroke(); }
      return;
    }
    // The timeline's line, as far as it is drawn.
    if (element.classList.contains('timeline')) {
      const drawn = getComputedStyle(element, '::before').transform;
      at(alpha * .8); ctx.lineWidth = 1.4; ctx.setLineDash([]); line(box.left + .5, box.top, box.left + .5, box.top + box.height * (drawn === 'none' ? 1 : new DOMMatrix(drawn).d));
    }
    if (element !== document.body && box.width <= 3 && box.width > .5 && box.height > 6 && alphaOf(style.backgroundColor) > .3 && !outside(box)) {
      at(alpha * .8); ctx.lineWidth = 1.4; ctx.setLineDash([]); line(box.left + box.width / 2, box.top, box.left + box.width / 2, box.bottom);
    } else if (element !== document.body && box.width > 3 && !outside(box)) {
      // The header hides whatever scrolls past above it, and its words are always drawn.
      const header = element.classList.contains('site-header');
      if (header) {
        inHeader = true;
        ctx.beginPath(); ctx.rect(0, 0, W, box.top + box.height / 2); cover();
        // Its panel is a pseudo-element that tightens with the first scroll.
        const panel = getComputedStyle(element, '::after'), tight = panel.transform === 'none' ? 1 : new DOMMatrix(panel.transform).d, height = box.height * tight, top = box.top + (box.height - height) / 2;
        rounded({ ...boxOf(box), top, height, bottom: top + height }, panel); cover();
        at(.72); ctx.lineWidth = 1; ctx.setLineDash([]); ctx.stroke();
      }
      const [top, right, bottom, left] = [[style.borderTopWidth, style.borderTopColor], [style.borderRightWidth, style.borderRightColor], [style.borderBottomWidth, style.borderBottomColor], [style.borderLeftWidth, style.borderLeftColor]]
        .map(([width, colour]) => number(width) > 0 && alphaOf(colour) > .05);
      // Ruled by pseudo-elements: the page's title block at the end, a project's at the top of its page.
      const ruled = (element as HTMLElement).dataset?.ruled, cell = ruled === 'cell' || element.classList.contains('tb-cell'), block = ruled === 'frame' || element.classList.contains('title-block');
      const solid = header ? 0 : alphaOf(style.backgroundColor), faded = style.maskImage?.includes('gradient') ? .35 : 1;
      const wide = box.width >= W - 2;
      const sides = (t: boolean, r: boolean, b: boolean, l: boolean) => {
        if (!t && !r && !b && !l) return;
        const w = (lean?.w ?? box.width) / 2, h = (lean?.h ?? box.height) / 2;
        local(box, w * 2, h * 2, () => {
          if (t) line(-w, .5 - h, w, .5 - h);
          if (b) line(-w, h - .5, w, h - .5);
          if (l) line(.5 - w, -h, .5 - w, h);
          if (r) line(w - .5, -h, w - .5, h);
        });
      };
      const boxed = (top && right && bottom && left) || element.classList.contains('is-study'), thin = element instanceof HTMLElement && element.offsetHeight <= 3 ? element : null;
      if (thin && box.height > 4 && solid > .3) {
        // A rule on the slant, like the bars of the menu's cross.
        const turn = matrixOf(style), angle = Math.atan2(turn.b, turn.a), dx = Math.cos(angle) * thin.offsetWidth / 2, dy = Math.sin(angle) * thin.offsetWidth / 2, x = box.left + box.width / 2, y = box.top + box.height / 2;
        at(alpha * .8); ctx.lineWidth = 1.2; ctx.setLineDash([]); line(x - dx, y - dy, x + dx, y + dy);
      } else if (box.height > 3 && (solid * alpha > .5 || boxed)) {
        if (cut) rounded(cut.box, style, scaled); else outline();
        if (solid * alpha > .8) cover();
        // A full-bleed band only needs its fill: its edges are the page's. So does a label that only hides a line behind it.
        if ((!wide || number(style.borderTopLeftRadius)) && (boxed || style.backgroundColor !== ground)) { at(alpha * faded * .72); ctx.lineWidth = 1; ctx.setLineDash(box.width > 26 ? [5, 4] : []); ctx.stroke(); }
      } else {
        at(alpha * .45); ctx.lineWidth = 1; ctx.setLineDash([]);
        if (box.height <= 3 && solid > .3) line(box.left, box.top + box.height / 2, box.right, box.top + box.height / 2);
        sides(top, right, bottom, left);
      }
      at(alpha * .45); ctx.lineWidth = 1; ctx.setLineDash([]);
      sides(cell, block, block, cell);
      if (solid * alpha > .8 && box.width > 280 && box.height > 160) ground = style.backgroundColor;
      if (element.matches('#main-navigation.is-open a[data-section]') && W <= 900) { at(alpha * .4); ctx.setLineDash([]); line(box.left + 16, box.bottom + 2.5, box.right - 16, box.bottom + 2.5); }
      if (element.matches('.portrait-tags li,.tb-status')) {
        const dot = getComputedStyle(element, '::before'), r = number(dot.width) / 2;
        ctx.beginPath(); ctx.arc(box.left + number(style.paddingLeft) + r + 1, box.top + box.height / 2, r, 0, Math.PI * 2); at(alpha * .85); ctx.fill();
      }
    }

    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      const field = element as HTMLInputElement;
      if (field.type === 'range') {
        // A slider: its line and its knob.
        const share = (number(field.value) - number(field.min || '0')) / (number(field.max || '100') - number(field.min || '0') || 1), r = 7 * scaled, x = box.left + r + share * (box.width - r * 2), y = box.top + box.height / 2;
        at(alpha * .7); ctx.lineWidth = 1.4; ctx.setLineDash([]); line(box.left, y, box.right, y);
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); cover(); ctx.stroke();
        return;
      }
      if (/^(checkbox|radio|color|file)$/.test(field.type)) return;
      const chosen = tag === 'SELECT' ? (element as HTMLSelectElement).selectedOptions[0]?.text ?? '' : field.type === 'password' ? '' : field.value || field.placeholder;
      const h = number(style.fontSize) * 1.3 * scaled, top = tag === 'TEXTAREA' ? box.top + (number(style.paddingTop) + 3) * scaled : box.top + (box.height - h) / 2;
      const left = box.left + (number(style.paddingLeft) + 1) * scaled, value = chosen.split('\n')[0];
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
      // A message field wraps its text, a one-line field does not.
      const room = box.width - (number(style.paddingLeft) + number(style.paddingRight) + 2) * scaled, rows = [''];
      if (tag === 'TEXTAREA') value.split(' ').forEach(word => { const next = `${rows[rows.length - 1]} ${word}`.trim(); if (rows[rows.length - 1] && ctx.measureText(next).width * scaled > room) rows.push(word); else rows[rows.length - 1] = next; });
      else rows[0] = value;
      const step = (number(style.lineHeight) || number(style.fontSize) * 1.5) * scaled;
      ctx.save(); rounded(box, style); ctx.clip();
      rows.forEach((row, i) => {
        const width = ctx.measureText(row).width * scaled, y = top + i * step;
        if (row) write(row, { left, top: y, right: left + width, bottom: y + h, width, height: h }, style, alpha * .8);
      });
      ctx.restore();
      return;
    }
    if (clips) {
      ctx.save();
      const margin = style.overflowX === 'clip' && !cut ? number(style.overflowClipMargin.replace(/^\D+/, '')) : 0;
      if (cut) { ctx.beginPath(); ctx.roundRect(cut.box.left, cut.box.top, cut.box.width, cut.box.height, Math.min(cut.radius, cut.box.width / 2, cut.box.height / 2)); }
      else if (margin) { ctx.beginPath(); ctx.rect(box.left - margin, box.top - margin, box.width + margin * 2, box.height + margin * 2); }
      else outline();
      ctx.clip();
    }
    // Paint order: children by z-index, page order within one level.
    const children = Array.from(element.childNodes).filter(child => child instanceof Element || child instanceof Text) as (Element | Text)[];
    const levels = children.map(child => {
      if (child instanceof Text) return 0;
      const own = styleOf(child);
      return own.zIndex === 'auto' ? 0 : number(own.zIndex);
    });
    const deep = style.transformStyle === 'preserve-3d'; // cards in one space: the nearest lies on top
    const depths = children.map(child => deep && child instanceof Element ? Math.round(matrixOf(styleOf(child)).m43) : 0);
    children.map((child, i) => ({ child, level: levels[i], depth: depths[i], i })).sort((a, b) => a.level - b.level || a.depth - b.depth || a.i - b.i)
      .forEach(({ child }) => { if (child instanceof Text) words(child, style, alpha); else walk(child, alpha, ground); });
    if (element.classList.contains('site-header')) inHeader = false;
    if (clips) ctx.restore();
  };
  walk(document.body, 1, styleOf(document.body).backgroundColor);
  return canvas;
}

const ease = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
/** How far each edge has come (0..1 of the way to the farthest corner) at time `t` of the wave. */
const first = (t: number) => ease(t / .66), second = (t: number) => ease((t - .3) / .7);

let ready: { key: string; canvas: HTMLCanvasElement; until: number } | null = null;
const pageKey = () => [scrollX, scrollY, innerWidth, innerHeight, document.documentElement.dataset.theme, document.getElementById('main-navigation')?.className].join();
/** Headings and blocks still arriving are put in place, or the wave would carry a drawing of them halfway up. */
function arrive() {
  const arriving = document.getAnimations().filter(animation => {
    const target = (animation.effect as KeyframeEffect | null)?.target;
    return animation.playState === 'running' && animation.timeline === document.timeline && !!target?.closest('[data-mask],[data-reveal]') && Number.isFinite(animation.effect!.getComputedTiming().endTime as number);
  });
  arriving.forEach(animation => animation.finish());
  return arriving.length > 0;
}
/** Draws ahead, when the pointer arrives at the switch. The drawing is used if the page still stands as it did. */
export async function prepare() {
  await warm();
  if (ready && ready.key === pageKey() && performance.now() < ready.until) return;
  ready = { key: pageKey(), canvas: draw(AHEAD), until: performance.now() + 5000 };
}

/** Runs the wave from (x, y). `update` puts the new theme on the page. Resolves when the page is back to normal. */
export async function expose(x: number, y: number, update: () => void) {
  // A first click can come before the line art: a moment's wait is better than a drawing with a hole in it.
  await Promise.race([warm(), new Promise(resolve => setTimeout(resolve, 180))]);
  if (arrive()) ready = null;
  const canvas = ready && ready.key === pageKey() && performance.now() < ready.until ? ready.canvas : draw();
  ready = null;
  const layer = (name: string, css: string) => {
    const element = document.createElement('div');
    element.setAttribute('aria-hidden', 'true');
    element.style.cssText = `position:fixed;inset:0;z-index:100;pointer-events:none;overflow:hidden;view-transition-name:${name};${css}`;
    return element;
  };
  const sheet = layer('theme-blueprint', `background:${BLUE}`), edge = layer('theme-edge', `background:${EDGE}`);
  canvas.style.cssText = 'display:block;width:100%;height:100%';
  sheet.append(canvas);
  const rules = document.createElement('style');
  rules.textContent = '::view-transition-new(theme-blueprint),::view-transition-new(theme-edge){animation:none;mix-blend-mode:normal}::view-transition{pointer-events:none}';
  document.head.append(rules);
  let over = false;
  const running: Animation[] = [];
  const transition = document.startViewTransition(() => { update(); if (!over) document.body.append(edge, sheet); });
  // Scrolling on ends the wave: the snapshots stand still, the page must not.
  const inputs = ['wheel', 'touchmove', 'keydown', 'resize'];
  const skip = (event?: Event) => { if (!(event as KeyboardEvent | undefined)?.repeat) transition.skipTransition(); };
  const began = performance.now();
  // While the snapshots stand in for the page nothing on it can be clicked: a press ends the wave, and its click is
  // handed to what lies under it. The switch itself has to wait for the wave.
  const root = document.documentElement;
  const press = (down: PointerEvent) => {
    if (down.button || down.target !== root) return;
    down.stopPropagation(); // an open menu must not take it for a press outside
    // The second half of a double click on the switch: the wave goes on, and the switch keeps the focus.
    if (performance.now() - began < 450 && Math.hypot(down.clientX - x, down.clientY - y) < 40) return addEventListener('mousedown', event => event.preventDefault(), { once: true, capture: true });
    skip();
    const pass = (event: MouseEvent) => {
      if (event.target !== root) return;
      event.stopPropagation();
      void transition.finished.then(() => requestAnimationFrame(() => {
        const hit = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('a,button,input,select,textarea,label,summary');
        if (hit && !hit.closest('.theme-toggle')) { hit.focus({ preventScroll: true }); hit.click(); }
      }));
    };
    addEventListener('click', pass, { once: true, capture: true });
    setTimeout(() => removeEventListener('click', pass, true), 700);
  };
  addEventListener('pointerdown', press, true);
  try {
    await transition.ready;
    inputs.forEach(type => addEventListener(type, skip, { passive: true }));
    // Under a phone's address bar the page's own picture starts at the top of the bar, the two layers below it.
    const bar = new DOMMatrix(getComputedStyle(document.documentElement, '::view-transition-group(theme-blueprint)').transform).f || 0;
    const reach = bar + Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 4, STEPS = 32;
    const circle = (r: number) => { const q = Math.max(.01, r).toFixed(2); return `M${(x - +q).toFixed(2)},${y}a${q},${q} 0 1,0 ${(+q * 2).toFixed(2)},0a${q},${q} 0 1,0 ${(-q * 2).toFixed(2)},0Z`; };
    const frames = (path: (outer: number, inner: number) => string) => Array.from({ length: STEPS + 1 }, (_, i) => ({ clipPath: path(first(i / STEPS) * reach, second(i / STEPS) * reach) }));
    const run = (name: string, path: (outer: number, inner: number) => string) =>
      running.push(document.documentElement.animate(frames(path), { duration: TIME, easing: 'linear', fill: 'both', pseudoElement: `::view-transition-new(${name})` }));
    // The layers may reach the screen a frame apart. So the new page runs ahead under the blueprint, and the bright edge
    // is two thin rings just outside it: a frame early or late it is still a line, never a band.
    const ahead = Array.from({ length: STEPS + 1 }, (_, i) => ({ clipPath: `circle(${(second(i / STEPS + .05) * reach).toFixed(2)}px at ${x}px ${y + bar}px)` }));
    const reveal = document.documentElement.animate(ahead, { duration: TIME, easing: 'linear', fill: 'both', pseudoElement: '::view-transition-new(root)' });
    running.push(reveal);
    run('theme-edge', (outer, inner) => `path(evenodd,"${circle(outer)}${circle(outer - 4)}${circle(inner + 1)}${circle(inner - 2)}")`);
    run('theme-blueprint', (outer, inner) => `path(evenodd,"${circle(outer - 3)}${circle(inner)}")`);
    // The hero's sheet flashes as the second edge passes it (hero-shader.ts).
    dispatchEvent(new CustomEvent('portfolio:theme-sweep', { detail: { x, y, radius: reach, animation: reveal, reach: second } }));
    await transition.finished;
  } finally {
    over = true;
    inputs.forEach(type => removeEventListener(type, skip));
    removeEventListener('pointerdown', press, true);
    running.forEach(animation => animation.cancel());
    sheet.remove(); edge.remove(); rules.remove();
  }
}
