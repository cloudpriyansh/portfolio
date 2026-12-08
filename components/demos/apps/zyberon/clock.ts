'use client';

// Timers for the simulated work (generation, campaign statuses, toasts). They
// hold while the walkthrough is paused or off screen and carry on from where
// they stopped; every pending timer is cleared on unmount.
import { useCallback, useEffect, useRef } from 'react';

type Task = { id: number; left: number; started: number; handle?: number; fn: () => void };

export function usePausableTimers(paused: boolean) {
  const tasks = useRef(new Map<number, Task>());
  const held = useRef(paused);
  const seq = useRef(0);

  const arm = useCallback((task: Task) => {
    task.started = Date.now();
    task.handle = window.setTimeout(() => { tasks.current.delete(task.id); task.fn(); }, task.left);
  }, []);

  useEffect(() => {
    held.current = paused;
    for (const task of tasks.current.values()) {
      if (paused && task.handle !== undefined) {
        window.clearTimeout(task.handle); task.handle = undefined;
        task.left = Math.max(0, task.left - (Date.now() - task.started));
      } else if (!paused && task.handle === undefined) arm(task);
    }
  }, [paused, arm]);

  useEffect(() => {
    const map = tasks.current;
    return () => { for (const task of map.values()) window.clearTimeout(task.handle); map.clear(); };
  }, []);

  const later = useCallback((ms: number, fn: () => void) => {
    const task: Task = { id: ++seq.current, left: ms, started: 0, fn };
    tasks.current.set(task.id, task);
    if (!held.current) arm(task);
    return task.id;
  }, [arm]);
  const cancel = useCallback((id: number | undefined) => {
    if (id === undefined) return;
    const task = tasks.current.get(id);
    if (task) { window.clearTimeout(task.handle); tasks.current.delete(id); }
  }, []);
  const clearAll = useCallback(() => { for (const task of tasks.current.values()) window.clearTimeout(task.handle); tasks.current.clear(); }, []);
  return { later, cancel, clearAll };
}
