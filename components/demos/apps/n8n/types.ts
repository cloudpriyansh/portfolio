// Shared types for the n8n previews. The workflow JSON comes from
// scripts/build-n8n-demos.mjs (an allowlist transform of the owner's exports).

export type NodeKind = 'trigger' | 'regular' | 'root' | 'sub';

export type WfNode = {
  id: string;
  name: string;
  /** n8n node type without the package scope, e.g. n8n-nodes-base.webhook */
  type: string;
  v: number;
  x: number; y: number; w: number; h: number;
  kind: NodeKind;
  /** human label of the node type */
  tl: string;
  icon: string;
  desc: string;
  sub?: string;
  /** number of main inputs */
  ins: number;
  /** main output labels; the array length is the output count */
  outs: string[];
  /** AI input ports on a root node, e.g. ai_languageModel, ai_languageModel:1, ai_tool */
  ai?: string[];
  /** AI output type of a sub-node */
  aiOut?: string;
};

/** sh/th: main ports are o0/i0; AI ports use their type (and :index for a fallback model). */
export type WfEdge = { id: string; s: string; t: string; sh: string; th: string; ai?: 1 };
export type WfSticky = { x: number; y: number; w: number; h: number; color: number; title: string; text: string };
export type WfIcon = { p?: string; l?: string; m?: string; c: string };
export type Workflow = { name: string; nodes: WfNode[]; edges: WfEdge[]; stickies: WfSticky[]; icons: Record<string, WfIcon> };

export type Status = 'running' | 'success' | 'error';
/** One n8n item: the `json` of an item, as shown in the output table. */
export type Item = Record<string, unknown>;

/** A sample execution: which branches the data takes and what each node returns. */
export type Scenario = {
  id: string;
  /** shown in the executions list */
  label: string;
  /** trigger node id; defaults to the first trigger */
  trigger?: string;
  /** node id → output indexes that carry items (default: output 0) */
  branch?: Record<string, number[]>;
  /** AI tool sub-nodes the agent calls in this run */
  tools?: string[];
  /** fallback models that run instead of failing */
  fallback?: string[];
  /** node id → number of output items (default 1) */
  items?: Record<string, number>;
  /** node id → sample output items (invented data) */
  data?: Record<string, Item[]>;
  /** node id → run time in ms (illustrative) */
  ms?: Record<string, number>;
  /** stop the run with an error at this node */
  failAt?: string;
  failMessage?: string;
  /** nodes the canvas frames when this execution ends, most important first (default: the last steps) */
  frame?: string[];
};

export type Step = {
  id: string;
  ms: number;
  /** sub-nodes that run with this node (model, parser, tools) */
  subs: string[];
  input: Item[];
  output: Item[];
  /** edges that carry items once this node finishes: [edge id, item count] */
  lit: [string, number][];
  fail?: boolean;
};

export type LogEntry = { id: string; status: Status; ms: number; items: number; sub?: boolean };
