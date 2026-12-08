// What each project's cover plate shows. The full system is the walkthrough
// diagram on the project page; the plate is a close-up of the one idea that
// makes the project distinct. Labels come from the node ids in lib/narration.ts
// (written from docs/project-evidence), so the plate never invents a claim.
//
// `at` is where the node stands on the floor, as a fraction of the 1280×800
// frame: x left→right, y from the back (small) to the front (large). The
// focal node stands in the middle and carries the signature glyph.

export type Glyph =
  | { kind: 'chips'; items: string[] }
  | { kind: 'checks'; items: string[] }
  | { kind: 'wave'; items: string[] }
  | { kind: 'doc' }
  | { kind: 'gate'; items: [string, string]; note: string }
  | { kind: 'logo'; tagline: string }
  | { kind: 'samples'; items: { src: string; label: string }[] };

export type StoryNode = { id: string; at: [number, number] };
export type Story = {
  focal: string;
  glyph: Glyph;
  nodes: StoryNode[]; // the focal node is placed automatically
  edges: [string, string][];
  /** Replace the focal node's text, e.g. to show a real brand mark. */
  focalOverride?: { label: string; kind: string; note?: string };
};

const L1 = .17, R1 = .83; // left and right columns
const BACK = .45, FRONT = .865, MID = .66;

export const stories: Record<string, Story> = {
  growstack: {
    focal: 'graph',
    glyph: { kind: 'chips', items: ['Intent', 'Tools', 'Filters'] },
    nodes: [{ id: 'q', at: [L1, MID] }, { id: 'ch', at: [R1, BACK] }, { id: 'rows', at: [R1, FRONT] }],
    edges: [['q', 'graph'], ['graph', 'ch'], ['ch', 'rows']],
  },
  urecruits: {
    focal: 'sup',
    glyph: { kind: 'chips', items: ['Jobs', 'Workflows', 'Assessments', 'Scheduling', 'Read-only'] },
    nodes: [{ id: 'msg', at: [L1, MID] }, { id: 'gate', at: [R1, BACK] }, { id: 'out', at: [R1, FRONT] }],
    edges: [['msg', 'sup'], ['sup', 'gate'], ['gate', 'out']],
  },
  zyberon: {
    focal: 'action',
    focalOverride: { label: 'Zyberon', kind: 'platform' },
    glyph: { kind: 'logo', tagline: 'Connected intelligence for Shopify.' },
    nodes: [{ id: 'seller', at: [L1, BACK] }, { id: 'hooks', at: [L1, FRONT] }, { id: 'n8n', at: [R1, BACK] }, { id: 'supa', at: [R1, FRONT] }],
    edges: [['seller', 'action'], ['hooks', 'action'], ['action', 'n8n'], ['action', 'supa']],
  },
  'voice-agent': {
    focal: 'retell',
    glyph: { kind: 'wave', items: ['Qualify', 'Context', 'Schedule'] },
    nodes: [{ id: 'camp', at: [L1, MID] }, { id: 'cal', at: [R1, BACK] }, { id: 'jobs', at: [R1, FRONT] }],
    edges: [['camp', 'retell'], ['retell', 'cal'], ['retell', 'jobs']],
  },
  mychatpdf: {
    focal: 'vec',
    glyph: { kind: 'doc' },
    nodes: [{ id: 'upload', at: [L1, BACK] }, { id: 'ask', at: [L1, FRONT] }, { id: 'answer', at: [R1, MID] }],
    edges: [['upload', 'vec'], ['ask', 'vec'], ['vec', 'answer']],
  },
  'workforce-engine': {
    focal: 'adapter',
    glyph: { kind: 'chips', items: ['Redis · session', 'Qdrant · memory'] },
    nodes: [{ id: 'req', at: [L1, BACK] }, { id: 'roles', at: [L1, FRONT] }, { id: 'stream', at: [R1, BACK] }, { id: 'human', at: [R1, FRONT] }],
    edges: [['req', 'adapter'], ['roles', 'adapter'], ['adapter', 'stream'], ['adapter', 'human']],
  },
  'top-cars-n8n': {
    focal: 'agent',
    glyph: { kind: 'chips', items: ['Wrap & PPF', 'Coating & tint', 'Availability'] },
    nodes: [{ id: 'hook', at: [L1, BACK] }, { id: 'crm', at: [L1, FRONT] }, { id: 'reply', at: [R1, BACK] }, { id: 'esc', at: [R1, FRONT] }],
    edges: [['hook', 'crm'], ['crm', 'agent'], ['agent', 'reply'], ['agent', 'esc']],
  },
  'hotel-social-n8n': {
    focal: 'slack',
    glyph: { kind: 'gate', items: ['Approve', 'Edit'], note: 'Nothing sensitive goes out without a person' },
    nodes: [{ id: 'hook', at: [L1, BACK] }, { id: 'rules', at: [L1, FRONT] }, { id: 'crm', at: [R1, MID] }],
    edges: [['hook', 'rules'], ['rules', 'slack'], ['slack', 'crm']],
  },
  'epulse-discovery': {
    focal: 'gemini',
    glyph: { kind: 'checks', items: ['Structured fields', 'Missing or conflicting', 'Duplicate of a row'] },
    nodes: [{ id: 'cat', at: [L1, BACK] }, { id: 'pages', at: [L1, FRONT] }, { id: 'sheet', at: [R1, MID] }],
    edges: [['cat', 'pages'], ['pages', 'gemini'], ['gemini', 'sheet']],
  },
  'trading-engine': {
    focal: 'gates',
    glyph: { kind: 'checks', items: ['Broker preflight', 'Leader lease', 'Live configuration'] },
    nodes: [{ id: 'feed', at: [L1, BACK] }, { id: 'candles', at: [L1, FRONT] }, { id: 'recon', at: [R1, BACK] }, { id: 'sqlite', at: [R1, FRONT] }],
    edges: [['feed', 'gates'], ['candles', 'gates'], ['gates', 'recon'], ['gates', 'sqlite']],
  },
  sketchapaw: {
    focal: 'job',
    glyph: { kind: 'samples', items: [
      { src: 'demos/sketchapaw/watercolor.webp', label: 'Watercolor' },
      { src: 'demos/sketchapaw/pop-art.webp', label: 'Pop art' },
      { src: 'demos/sketchapaw/black-white-sketch.webp', label: 'Sketch' },
    ] },
    nodes: [{ id: 'build', at: [L1, BACK] }, { id: 'route', at: [L1, FRONT] }, { id: 'preview', at: [R1, BACK] }, { id: 'webhook', at: [R1, FRONT] }],
    edges: [['build', 'route'], ['route', 'job'], ['job', 'preview'], ['preview', 'webhook']],
  },
  'wrap-quote-agent': {
    focal: 'gen',
    glyph: { kind: 'chips', items: ['Vector retrieval', 'Catalog pricing'] },
    nodes: [{ id: 'vision', at: [L1, BACK] }, { id: 'router', at: [L1, FRONT] }, { id: 'deliver', at: [R1, MID] }],
    edges: [['vision', 'router'], ['router', 'gen'], ['gen', 'deliver']],
  },
  'social-autonomous-n8n': {
    focal: 'llm',
    glyph: { kind: 'chips', items: ['Anthropic', 'OpenAI fallback', 'Notion prompt'] },
    nodes: [{ id: 'hook', at: [L1, BACK] }, { id: 'filter', at: [L1, FRONT] }, { id: 'act', at: [R1, BACK] }, { id: 'log', at: [R1, FRONT] }],
    edges: [['hook', 'filter'], ['filter', 'llm'], ['llm', 'act'], ['llm', 'log']],
  },
};
