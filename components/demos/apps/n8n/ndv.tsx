'use client';

// A trimmed node details view, laid out like n8n's NDV (input | node | output),
// ported from the owner's NodeDrawer. It shows what the node does in plain
// words and the sample items of the execution on screen. Real parameters,
// credentials and prompts are not part of the preview.
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, CornerDownRight, Loader2, TriangleAlert } from 'lucide-react';
import { NodeIcon } from './icons';
import type { Item, Status, WfNode, Workflow } from './types';

export type NodeRun = { input: Item[]; output: Item[]; status?: Status; ms?: number; error?: string; parent?: string };

/** True while a horizontal scroller has more content to its right (for a fade cue). */
export function useMoreRight<T extends HTMLElement>(key?: unknown) {
  const ref = useRef<T>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setMore(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
    check();
    el.addEventListener('scroll', check, { passive: true });
    const observer = new ResizeObserver(check);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => { el.removeEventListener('scroll', check); observer.disconnect(); };
  }, [key]);
  return [ref, more] as const;
}

function Cell({ value }: { value: unknown }) {
  if (value === null || value === undefined || value === '') return <span className="text-[#77777f]">empty</span>;
  if (typeof value === 'boolean') return <span className="text-[#ff9f8f]">{String(value)}</span>;
  if (typeof value === 'number') return <span className="text-[#8fd3a8]">{value}</span>;
  if (typeof value === 'object') return <span className="font-mono text-[12px] text-[#b9b9c2]">{JSON.stringify(value)}</span>;
  return <span>{String(value)}</span>;
}

function Json({ items }: { items: Item[] }) {
  const text = JSON.stringify(items, null, 2);
  return <pre className="m-0 whitespace-pre-wrap break-words font-mono text-[12px] leading-[1.55] text-[#d6d6dc]">
    {text.split('\n').map((line, i) => {
      const match = line.match(/^(\s*)("[^"]+")(:\s?)(.*)$/);
      if (!match) return <span key={i}>{line}{'\n'}</span>;
      const value = match[4];
      const tone = value.startsWith('"') ? 'text-[#8fd3a8]' : /^(true|false|null)/.test(value) ? 'text-[#ff9f8f]' : /^-?\d/.test(value) ? 'text-[#f2c66d]' : '';
      return <span key={i}>{match[1]}<span className="text-[#9db8ff]">{match[2]}</span>{match[3]}<span className={tone}>{value}</span>{'\n'}</span>;
    })}
  </pre>;
}

function Items({ items, mode }: { items: Item[]; mode: 'table' | 'json' }) {
  const [scroller, more] = useMoreRight<HTMLDivElement>(mode === 'table' ? items : null);
  if (mode === 'json') return <Json items={items}/>;
  const columns = [...new Set(items.flatMap(item => Object.keys(item)))].slice(0, 8);
  if (!columns.length) return <p className="m-0 text-[12.5px] text-[#9d9da6]">Items with no fields.</p>;
  // Columns take the width of their values (up to a cap, then they wrap at word breaks);
  // a wider table scrolls sideways, with a fade while more columns sit to the right.
  return <div className="relative">
    <div ref={scroller} className="overflow-x-auto rounded-[6px] border border-white/10 [scrollbar-color:#55555c_transparent] [scrollbar-width:thin]">
      <table className="w-max min-w-full border-collapse text-left text-[12.5px] text-[#e2e2e6]">
        <thead><tr>{columns.map(column => <th key={column} className="whitespace-nowrap border-b border-white/10 bg-white/[.04] px-2.5 py-1.5 font-medium text-[#b9b9c2]">{column}</th>)}</tr></thead>
        <tbody>{items.map((item, row) => <tr key={row} className="align-top odd:bg-white/[.015]">
          {columns.map(column => <td key={column} className="min-w-[64px] max-w-[300px] border-b border-white/[.06] px-2.5 py-1.5 [overflow-wrap:break-word]"><Cell value={item[column]}/></td>)}
        </tr>)}</tbody>
      </table>
    </div>
    {more && <span aria-hidden="true" className="pointer-events-none absolute inset-y-px right-px w-10 rounded-r-[6px] bg-gradient-to-l from-[#232326] to-transparent"/>}
  </div>;
}

function Pane({ title, items, run, side, demo }: { title: string; items: Item[] | null; run?: NodeRun; side: 'input' | 'output'; demo?: string }) {
  const [mode, setMode] = useState<'table' | 'json'>('table');
  const count = items?.length ?? 0;
  return <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#232326]" aria-label={title}>
    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-white/[.07] px-3.5">
      <h4 className="text-[12px] font-semibold uppercase tracking-[.08em] text-[#c4c4cc]">{title}</h4>
      {items && <span className="text-[12px] text-[#8d8d96]">{count} item{count === 1 ? '' : 's'}</span>}
      <div className="ml-auto flex rounded-[6px] bg-black/25 p-0.5" role="group" aria-label={`${title} display`}>
        {(['table', 'json'] as const).map(value => <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)} data-demo={value === 'json' && demo ? demo : undefined}
          className={`cursor-pointer rounded-[5px] border-0 px-2 py-1 text-[12px] font-medium capitalize ${mode === value ? 'bg-white/[.12] text-white' : 'bg-transparent text-[#9d9da6] hover:text-white'}`}>{value === 'json' ? 'JSON' : 'Table'}</button>)}
      </div>
    </header>
    <div className="min-h-0 flex-1 overflow-auto p-3.5 [scrollbar-color:#55555c_transparent] [scrollbar-width:thin]">
      {side === 'output' && run?.status === 'running' && <p className="m-0 flex items-center gap-2 text-[13px] text-[#c4c4cc]"><Loader2 size={15} className="animate-spin motion-reduce:animate-none"/> Executing node…</p>}
      {side === 'output' && run?.status === 'error' && <div className="mb-3 rounded-[8px] border border-[#f2545b]/40 bg-[#f2545b]/10 p-3 text-[12.5px] text-[#ffb3b6]"><b className="font-semibold text-[#ff8c91]">Problem in node</b><br/>{run.error ?? 'The request failed.'}</div>}
      {items && run?.status !== 'running' && items.length > 0 && <Items items={items} mode={mode}/>}
      {!items && <div className="grid h-full place-items-center text-center">
        <p className="m-0 max-w-[230px] text-[13px] leading-relaxed text-[#9d9da6]">{side === 'input' ? 'No input data. This node has not run in the execution on screen.' : 'No output data. Execute the workflow to see what this node returns.'}</p>
      </div>}
    </div>
  </section>;
}

export function NodeDetails({ wf, node, run, compact, onClose, onSelect }: { wf: Workflow; node: WfNode; run?: NodeRun; compact: boolean; onClose: () => void; onSelect: (id: string) => void }) {
  const [tab, setTab] = useState<'input' | 'node' | 'output'>('output');
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [onClose]);

  const byId = new Map(wf.nodes.map(n => [n.id, n]));
  const from = [...new Set(wf.edges.filter(e => e.t === node.id && !e.ai).map(e => e.s))].map(id => byId.get(id)!);
  const to = [...new Set(wf.edges.filter(e => e.s === node.id).map(e => e.t))].map(id => byId.get(id)!);
  const subs = [...new Set(wf.edges.filter(e => e.t === node.id && e.ai).map(e => e.s))].map(id => byId.get(id)!);
  const parent = run?.parent ? byId.get(run.parent) : undefined;
  const ran = run && run.status !== undefined;

  const list = (title: string, nodes: WfNode[]) => <div className="min-w-0">
    <h5 className="mb-1.5 text-[12px] font-semibold uppercase tracking-[.06em] text-[#8d8d96]">{title}</h5>
    {nodes.length ? <ul className="m-0 list-none space-y-0.5 p-0">{nodes.map(n => <li key={n.id}>
      <button type="button" onClick={() => onSelect(n.id)} className="flex w-full cursor-pointer items-center gap-1.5 rounded-[6px] border-0 bg-transparent px-1.5 py-1 text-left text-[12.5px] text-[#c4c4cc] transition hover:bg-white/[.07] hover:text-white">
        <CornerDownRight size={12} className="shrink-0 text-[#77777f]"/><NodeIcon icon={wf.icons[n.icon]} size={14}/><span className="truncate">{n.name}</span>
      </button></li>)}</ul> : <p className="m-0 text-[12.5px] text-[#77777f]">None</p>}
  </div>;

  const centre = <section className="flex min-h-0 min-w-0 flex-col bg-[#2a2a2e] shadow-[0_0_0_1px_rgba(255,255,255,.08),0_10px_40px_rgba(0,0,0,.4)]" aria-label="Node">
    <header className="flex items-center gap-3 border-b border-white/[.08] px-4 py-3.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-[8px] bg-black/25"><NodeIcon icon={wf.icons[node.icon]} size={24}/></span>
      <div className="min-w-0">
        <h3 className="truncate text-[15px] font-semibold text-white">{node.name}</h3>
        <p className="truncate text-[12px] text-[#9d9da6]">{node.tl} · v{node.v}</p>
      </div>
    </header>
    <div className="min-h-0 flex-1 space-y-5 overflow-auto px-4 py-4 [scrollbar-width:thin]">
      <div>
        <h5 className="mb-1.5 text-[12px] font-semibold uppercase tracking-[.06em] text-[#ff8a7a]">What it does</h5>
        <p className="text-[14px] leading-[1.5] text-[#e6e6ea]">{node.desc}</p>
        {parent && <p className="mt-2 text-[12.5px] text-[#9d9da6]">Sub-node of <b className="font-medium text-[#d6d6dc]">{parent.name}</b>; it runs when that node calls it.</p>}
      </div>
      {ran && <p className={`flex items-center gap-1.5 text-[12.5px] ${run!.status === 'error' ? 'text-[#ff8c91]' : run!.status === 'running' ? 'text-[#c4c4cc]' : 'text-[#5fd39b]'}`}>
        {run!.status === 'error' ? <TriangleAlert size={14}/> : run!.status === 'running' ? <Loader2 size={14} className="animate-spin motion-reduce:animate-none"/> : <Check size={14} strokeWidth={3}/>}
        {run!.status === 'error' ? 'Failed in this execution' : run!.status === 'running' ? 'Running now' : `Succeeded in ${run!.ms ?? 0}ms (sample timing)`}
      </p>}
      <div className="grid grid-cols-2 gap-3">{list('Receives from', from)}{list(node.kind === 'sub' ? 'Used by' : 'Sends to', to)}</div>
      {subs.length > 0 && <div>
        <h5 className="mb-1.5 text-[12px] font-semibold uppercase tracking-[.06em] text-[#8d8d96]">Sub-nodes</h5>
        <div className="flex flex-wrap gap-1.5">{subs.map(n => <button key={n.id} type="button" onClick={() => onSelect(n.id)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/[.12] bg-transparent py-1 pl-1.5 pr-2.5 text-[12px] text-[#c4c4cc] transition hover:border-white/30 hover:text-white">
          <NodeIcon icon={wf.icons[n.icon]} size={14}/>{n.name}</button>)}</div>
      </div>}
      <div className="rounded-[8px] border border-white/[.08] bg-black/20 px-3 py-2.5 text-[12px] leading-relaxed text-[#9d9da6]">
        <span className="font-mono text-[12px] text-[#b9b9c2]">{node.type}</span><br/>
        Parameters, credentials and prompts are not part of this preview. Items are invented sample data.
      </div>
    </div>
  </section>;

  const input = <Pane title="Input" items={ran && run!.input.length ? run!.input : ran && node.kind === 'trigger' ? null : ran ? [] : null} run={run} side="input"/>;
  const output = <Pane title="Output" items={ran && run!.status !== 'running' ? run!.output : null} run={run} side="output" demo="ndv-json"/>;

  return <div className="absolute inset-0 z-40 flex flex-col bg-black/60 animate-demo-in" role="dialog" data-spot="ndv" aria-label={`${node.name} details`}>
    <div className={`flex min-h-0 flex-1 flex-col overflow-hidden bg-[#1f1f22] ${compact ? '' : 'm-4 rounded-[10px] shadow-[0_20px_60px_rgba(0,0,0,.5)] ring-1 ring-white/10'}`}>
      <div className="flex h-11 shrink-0 items-center gap-3 border-b border-white/[.07] px-3">
        <button type="button" onClick={onClose} data-demo="ndv-close" className="inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border-0 bg-transparent px-2 py-1.5 text-[13px] font-medium text-[#d6d6dc] transition hover:bg-white/[.08] hover:text-white">
          <ArrowLeft size={15}/> Back to canvas
        </button>
        {compact && <div className="ml-auto flex rounded-[7px] bg-black/30 p-0.5" role="tablist" aria-label="Node details view">
          {(['input', 'node', 'output'] as const).map(value => <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
            className={`cursor-pointer rounded-[6px] border-0 px-2.5 py-1 text-[12px] font-medium capitalize ${tab === value ? 'bg-white/[.14] text-white' : 'bg-transparent text-[#9d9da6]'}`}>{value}</button>)}
        </div>}
      </div>
      {compact
        ? <div className="flex min-h-0 flex-1 flex-col">{tab === 'input' ? input : tab === 'node' ? centre : output}</div>
        : <div className="grid min-h-0 flex-1 grid-cols-[1fr_minmax(300px,.9fr)_1.15fr]">{input}{centre}{output}</div>}
    </div>
  </div>;
}
