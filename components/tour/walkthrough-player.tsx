'use client';

// Reads a project's walkthrough steps with the walkthrough voice and reports the
// current step so the diagram can light up. Loaded on the first play.
import { useCallback, useEffect, useRef, useState } from 'react';
import { SheetLink } from '../sheet-link';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { WalkStep } from '@/lib/narration';
import { preloadLine, useNarrator } from './narrator';
import { TourBar, tourAction, tourActionPrimary, tourDone, useTourKeys } from './tour-bar';

const GAP_MS = 600;

export type PlayerProps = {
  name: string;
  figure: string;
  steps: WalkStep[];
  /** A new key restarts playback at `index` (Play, or Play from here). */
  request: { index: number; key: number };
  next: { id: string; name: string };
  onStep: (index: number) => void;
  onDone: () => void;
  onClose: () => void;
};

export function WalkthroughPlayer({ name, figure, steps, request, next, onStep, onDone, onClose }: PlayerProps) {
  const { narrator, state } = useNarrator();
  const [index, setIndex] = useState(request.index);
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const line = useCallback((i: number) => ({ text: steps[i].text, cast: 'walkthrough' as const, turn: i }), [steps]);

  const play = useCallback((i: number) => {
    if (timer.current) clearTimeout(timer.current);
    setIndex(i); setDone(false); setPlaying(true);
    onStep(i);
    if (steps[i + 1]) preloadLine(line(i + 1));
    narrator.play(line(i), () => {
      if (i + 1 < steps.length) timer.current = setTimeout(() => play(i + 1), GAP_MS);
      else { setPlaying(false); setDone(true); onDone(); }
    });
  }, [narrator, steps, line, onStep, onDone]);

  const close = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    narrator.stop();
    onClose();
  }, [narrator, onClose]);

  const toggle = () => {
    if (done) return play(0);
    if (playing) {
      if (timer.current) { clearTimeout(timer.current); timer.current = null; }
      narrator.pause(); setPlaying(false);
    } else if (state.paused) { narrator.resume(); setPlaying(true); }
    else play(index);
  };
  const prev = () => { if (index > 0) play(index - 1); };
  const forward = () => { if (index < steps.length - 1) play(index + 1); };

  useTourKeys(true, { toggle, prev, next: forward, close });
  useEffect(() => {
    play(request.index);
    toggleRef.current?.focus({ preventScroll: true });
    return () => { if (timer.current) clearTimeout(timer.current); };
    // Restart only when the page asks for a step, not when callbacks change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.key]);

  const step = steps[index];
  return <TourBar label={`${name} walkthrough`} sheet={`Fig. ${figure}`} title={done ? `That’s how ${name} works` : step.title} text={step.text}
    index={index} total={steps.length} state={state} playing={playing} toggleRef={toggleRef}
    onToggle={toggle} onPrev={prev} onNext={forward} onClose={close}
    onRate={rate => narrator.setRate(rate)} onMute={muted => narrator.setMuted(muted)}>
    {done ? <div className={tourDone}>
      <p>Keep going with the next project’s walkthrough, or replay this one.</p>
      <SheetLink slug={next.id} query="?play=1" className={tourActionPrimary} onClick={() => narrator.stop()}>Next: {next.name} <ArrowRight size={16}/></SheetLink>
      <button type="button" className={tourAction} onClick={() => play(0)}><RotateCcw size={15}/> Replay</button>
    </div> : undefined}
  </TourBar>;
}
