// Drafting geometry for the project plates (1280×800, rendered by `npm run plates`).
// Measured from frame 0 of each plate: the title card sits at the same place on
// every plate (remotion/Header.tsx), preview windows follow PreviewPlate.tsx's
// tilt, and system-plate boxes come from the rendered frame. Used only for the
// line-drawing reveal of the featured covers; nothing here is project data.

/** Rounded rectangle as a path, so every outline draws with stroke-dashoffset. */
const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;

// The tilted app window of a preview plate (PreviewPlate.tsx at frame 0) and its title card and badge.
const WINDOW = 'M248.6 252.7L1268.3 232.3L1270.8 919.3L230.1 898Z';
const PREVIEW_HEAD = [box(57, 56, 640, 182, 18), box(926, 68, 296, 34, 17), WINDOW];

const OUTLINES: Record<string, string[]> = {
  growstack: [
    box(57, 56, 718, 182, 18),
    box(62, 416, 304, 190, 12), box(380, 367, 520, 250, 14), box(914, 420, 304, 190, 12),
    'M197 642C330 610 450 700 575 690S900 650 1085 642',
  ],
  urecruits: [...PREVIEW_HEAD, 'M933 262L937 800', box(952, 415, 316, 167, 10)],
  zyberon: [...PREVIEW_HEAD, box(378, 326, 607, 474, 6)],
};

/** The main boxes of a plate, as paths in its 1280×800 space. */
export const plateOutline = (id: string) => OUTLINES[id];

// Phones show covers in a 4:3 frame so interface text stays legible (whole 8:5 plates rendered it at 4-6 px). Preview
// plates crop to it with this horizontal focal point (%), keeping the title card;
// system plates and the SketchAPaw portrait are shown whole on their own field.
const FOCAL: Record<string, number> = {
  urecruits: 0, zyberon: 0, 'voice-agent': 0, mychatpdf: 0, 'hotel-social-n8n': 20,
  'trading-engine': 0, 'wrap-quote-agent': 10, 'social-autonomous-n8n': 0,
};
export const plateFocal = (id: string): number | undefined => FOCAL[id];
