// Turns a workflow and a sample scenario into an ordered execution plan, the
// way n8n's v1 execution order runs a workflow: depth first from the trigger,
// one branch at a time (top branch first), and a node with several inputs waits
// until every predecessor that runs in this execution has finished. Branches
// the data does not take never run, so they stay grey on the canvas.
import type { Item, Scenario, Step, WfEdge, WfNode, Workflow } from './types';

const short = (type: string) => type.split('.').pop() ?? type;

/** Illustrative run times per node type (sample values, not measurements). */
function duration(node: WfNode) {
  const s = short(node.type);
  if (s === 'agent') return 1700;
  if (s === 'chainLlm') return 1050;
  if (s === 'openAi') return 900;
  if (s.startsWith('vectorStore')) return 650;
  if (s === 'wait') return 900;
  if (s === 'httpRequest' || s === 'googleSheets' || s === 'notion' || s === 'supabase' || s === 'slack' || s === 'gmail') return 340;
  if (s === 'executeWorkflow') return 520;
  if (node.kind === 'trigger') return 260;
  return 170;
}

function fallbackOutput(node: WfNode, input: Item[]): Item[] {
  const s = short(node.type);
  if (s === 'httpRequest') return [{ succeeded: true, status: 200 }];
  if (s === 'gmail') return [{ id: 'msg_sample', labelIds: ['SENT'] }];
  if (s === 'slack') return [{ ok: true, ts: 'sample' }];
  if (s === 'executeWorkflow') return [{ started: true }];
  return input.length ? input : [{}];
}

export function buildPlan(wf: Workflow, sc: Scenario): Step[] {
  const byId = new Map(wf.nodes.map(n => [n.id, n]));
  const outs = new Map<string, WfEdge[]>();
  const aiIn = new Map<string, WfEdge[]>();
  for (const e of wf.edges) {
    const map = e.ai ? aiIn : outs;
    const key = e.ai ? e.t : e.s;
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(e);
  }
  const outIndex = (e: WfEdge) => Number(e.sh.slice(1));
  const taken = (id: string) => sc.branch?.[id] ?? [0];
  const takenEdges = (id: string) => (outs.get(id) ?? []).filter(e => taken(id).includes(outIndex(e)));

  // Nodes this execution reaches, and each node's predecessors among them.
  const start = sc.trigger ?? wf.nodes.find(n => n.kind === 'trigger')!.id;
  const active = new Set([start]);
  const stack = [start];
  while (stack.length) for (const e of takenEdges(stack.pop()!)) if (!active.has(e.t)) { active.add(e.t); stack.push(e.t); }
  const preds = new Map<string, Set<string>>();
  for (const id of active) for (const e of takenEdges(id)) { if (!preds.has(e.t)) preds.set(e.t, new Set()); preds.get(e.t)!.add(id); }
  const reach = (from: string) => {
    const seen = new Set<string>(); const todo = [from];
    while (todo.length) for (const e of takenEdges(todo.pop()!)) if (!seen.has(e.t)) { seen.add(e.t); todo.push(e.t); }
    return seen;
  };

  const order: string[] = [];
  const done = new Set<string>();
  const visit = (id: string) => {
    if (done.has(id) || (sc.failAt && done.has(sc.failAt))) return;
    // wait for predecessors that run in this execution (loops excepted)
    const waiting = [...(preds.get(id) ?? [])].some(p => !done.has(p) && !reach(id).has(p));
    if (waiting) return;
    done.add(id); order.push(id);
    if (id === sc.failAt) return;
    const node = byId.get(id)!;
    const edges = [...takenEdges(id)].sort((a, b) => {
      // Loop Over Items runs its loop branch before "done".
      const loopFirst = short(node.type) === 'splitInBatches' ? outIndex(b) - outIndex(a) : outIndex(a) - outIndex(b);
      return loopFirst || byId.get(a.t)!.y - byId.get(b.t)!.y;
    });
    for (const e of edges) visit(e.t);
  };
  visit(start);

  const outputs = new Map<string, Item[]>();
  const steps = order.map(id => {
    const node = byId.get(id)!;
    const from = wf.edges.find(e => !e.ai && e.t === id && outputs.has(e.s) && taken(e.s).includes(outIndex(e)));
    const input = from ? outputs.get(from.s)! : [];
    const output = sc.data?.[id] ?? fallbackOutput(node, input);
    outputs.set(id, output);
    const items = sc.items?.[id] ?? output.length;
    const subs = (aiIn.get(id) ?? []).filter(e => {
      const fallback = e.th.includes(':');
      if (e.th.startsWith('ai_tool')) return sc.tools?.includes(e.s);
      if (e.th.startsWith('ai_languageModel')) return fallback ? !!sc.fallback?.includes(e.s) : !(aiIn.get(id) ?? []).some(f => f.th.includes(':') && sc.fallback?.includes(f.s));
      return true;
    }).map(e => e.s);
    const fail = id === sc.failAt;
    const lit: [string, number][] = fail ? [] : takenEdges(id).filter(e => done.has(e.t)).map(e => [e.id, items]);
    for (const s of subs) for (const e of aiIn.get(id) ?? []) if (e.s === s) lit.push([e.id, 1]);
    return { id, ms: sc.ms?.[id] ?? duration(node), subs, input, output, lit, fail };
  });
  // Timings are samples. A long path is paced down so a run takes about
  // 6 s plus a fifth of the rest, which keeps runs short but still different.
  const total = steps.reduce((sum, step) => sum + step.ms, 0);
  const pace = total > MAX_RUN_MS ? (MAX_RUN_MS + (total - MAX_RUN_MS) * .2) / total : 1;
  return pace < 1 ? steps.map(step => ({ ...step, ms: Math.max(90, Math.round(step.ms * pace)) })) : steps;
}

const MAX_RUN_MS = 6000;
