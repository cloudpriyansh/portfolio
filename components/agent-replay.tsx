'use client';

import { useEffect, useRef, useState } from 'react';
import { Play, Route, UserRoundCheck, Wrench } from 'lucide-react';
import styles from './agent-replay.module.css';

const stages = [
  { name: 'Route', icon: Route, detail: 'The router selects a specialist and loads its permitted tools.' },
  { name: 'Tool call', icon: Wrench, detail: 'The specialist calls a tool. In this example, the tool fails.' },
  { name: 'Handoff', icon: UserRoundCheck, detail: 'The escalation rule sends the request to a person for review.' },
];

export function AgentReplay() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const activeRun = useRef<AbortController | null>(null);
  const [stage, setStage] = useState(-1);
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => activeRun.current?.abort(), []);

  async function replay() {
    if (!canvas.current || activeRun.current) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused') {
      setStage(current => (current + 1) % stages.length);
      return;
    }

    const run = new AbortController();
    activeRun.current = run;
    setPlaying(true);
    setStage(0);
    try {
      const { playHandoff } = await import('./handoff-particles');
      if (!run.signal.aborted && canvas.current) await playHandoff(canvas.current, run.signal, setStage);
    } catch {
      // The final handoff stays available if the optional animation chunk fails to load.
    } finally {
      if (!run.signal.aborted) {
        setPlaying(false);
        setStage(2);
      }
      activeRun.current = null;
    }
  }

  return <figure id="agent-handoff" className={styles.replay} aria-label="Illustrated agent handoff">
    <div className={styles.track}>
      <ol>{stages.map(({ name, icon: Icon }, index) =>
        <li key={name} data-current={index === stage}><Icon aria-hidden="true" size={20}/><span>{name}</span></li>)}</ol>
      <canvas ref={canvas} aria-hidden="true"/>
    </div>
    <button type="button" onClick={replay} aria-disabled={playing}>
      <Play aria-hidden="true" size={14}/> {playing ? 'Tracing handoff…' : 'Trace example handoff'}
    </button>
    <figcaption aria-live="polite">{stage < 0 ? 'Example workflow for a failed tool call.' : stages[stage].detail}</figcaption>
  </figure>;
}
