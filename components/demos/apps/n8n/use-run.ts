'use client';

// The execution controller shared by canvas, logs, node details and the
// project's side panel: one execution at a time, step by step, every timer
// cleared on stop, reset and unmount. Reduced motion finishes a run at once.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildPlan } from './plan';
import type { LogEntry, Scenario, Status, Step, Workflow } from './types';
import { fastForward } from '../../stage/autopilot';

export type ExecState = 'running' | 'success' | 'error' | 'canceled';
export type Exec = {
  id: number;
  label: string;
  mode: 'Webhook' | 'Manual' | 'Retry';
  at: string;
  scenario: Scenario;
  steps: Step[];
  /** number of finished steps */
  progress: number;
  state: ExecState;
};

export const reducedMotion = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');
const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const totalMs = (exec: Exec) => exec.steps.slice(0, Math.max(exec.progress, 0)).reduce((sum, step) => sum + step.ms, 0);

type StartOptions = { mode?: Exec['mode']; onDone?: (exec: Exec) => void };

/** Past executions are finished instantly so the Executions tab has history. */
export function useRun(wf: Workflow, past: { scenario: Scenario; at: string }[] = []) {
  const [execs, setExecs] = useState<Exec[]>(() => past.map(({ scenario, at }, i): Exec => {
    const steps = buildPlan(wf, scenario);
    return { id: 1031 + i * 3, label: scenario.label, mode: 'Webhook', at, scenario, steps, progress: steps.length, state: steps.some(s => s.fail) ? 'error' : 'success' };
  }).reverse());
  const [shownId, setShownId] = useState<number | null>(null);
  const timers = useRef<number[]>([]);
  const nextId = useRef(1045);
  const live = useRef<number | null>(null);
  /** the live run's completion callback: a stopped run reports back as canceled */
  const liveDone = useRef<((exec: Exec) => void) | null>(null);

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => clear(), []);

  const update = (id: number, patch: (exec: Exec) => Exec) => setExecs(list => list.map(exec => exec.id === id ? patch(exec) : exec));

  const cancelLive = useCallback(() => {
    clear();
    const id = live.current, done = liveDone.current;
    live.current = null;
    liveDone.current = null;
    if (id === null) return;
    setExecs(list => list.map(exec => exec.id === id && exec.state === 'running' ? { ...exec, state: 'canceled' } : exec));
    done?.({ id, label: '', mode: 'Webhook', at: '', scenario: { id: '', label: '' }, steps: [], progress: 0, state: 'canceled' });
  }, []);

  const start = useCallback((scenario: Scenario, options: StartOptions = {}) => {
    cancelLive();
    const steps = buildPlan(wf, scenario);
    const id = nextId.current++;
    const failed = steps.some(step => step.fail);
    const exec: Exec = { id, label: scenario.label, mode: options.mode ?? 'Webhook', at: clock(), scenario, steps, progress: 0, state: 'running' };
    live.current = id;
    liveDone.current = options.onDone ?? null;
    setShownId(id);
    const finish = () => {
      live.current = null;
      liveDone.current = null;
      const final: Exec = { ...exec, progress: steps.length, state: failed ? 'error' : 'success' };
      setExecs(list => list.map(item => item.id === id ? final : item));
      options.onDone?.(final);
    };
    if (reducedMotion()) {
      setExecs(list => [exec, ...list]);
      finish();
      return id;
    }
    setExecs(list => [exec, ...list]);
    let at = 0;
    steps.forEach((step, index) => {
      at += step.ms;
      timers.current.push(window.setTimeout(() => {
        if (index === steps.length - 1) finish();
        else update(id, item => ({ ...item, progress: index + 1 }));
      }, at));
    });
    return id;
  }, [wf, cancelLive]);

  const shown = useMemo(() => execs.find(exec => exec.id === shownId) ?? null, [execs, shownId]);

  // Canvas state for the execution on screen.
  const view = useMemo(() => {
    const statuses: Record<string, Status> = {};
    const edges: Record<string, number> = {};
    const log: LogEntry[] = [];
    let current: string | null = null;
    if (!shown) return { statuses, edges, log, current };
    shown.steps.forEach((step, index) => {
      const finished = index < shown.progress;
      const running = index === shown.progress && shown.state === 'running';
      if (!finished && !running) return;
      const status: Status = running ? 'running' : step.fail ? 'error' : 'success';
      statuses[step.id] = status;
      for (const sub of step.subs) statuses[sub] = running ? 'running' : 'success';
      if (running) current = step.id;
      if (finished) for (const [edge, count] of step.lit) edges[edge] = count;
      log.push({ id: step.id, status, ms: step.ms, items: step.fail ? 0 : step.output.length });
      for (const sub of step.subs) log.push({ id: sub, status: running ? 'running' : 'success', ms: Math.round(step.ms * .7), items: 1, sub: true });
    });
    return { statuses, edges, log, current };
  }, [shown]);

  const stop = useCallback(() => cancelLive(), [cancelLive]);
  const show = useCallback((id: number | null) => setShownId(id), []);
  const retry = useCallback((exec: Exec, options: StartOptions = {}) => start({ ...exec.scenario, failAt: undefined, label: exec.scenario.label }, { mode: 'Retry', ...options }), [start]);

  // Any live run counts, even while an older execution is on screen.
  const running = execs.some(exec => exec.state === 'running');
  return { execs, shown, start, stop, show, retry, running, ...view };
}

export type Run = ReturnType<typeof useRun>;
