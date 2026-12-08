'use client';

// "Play my portfolio": scrolls the home page section by section while the tour
// voice explains who Priyansh is, how he works and his best projects. Loaded
// only when the visitor starts the tour.
import { useCallback, useEffect, useRef, useState } from 'react';
import { SheetLink } from '../sheet-link';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { homeTour } from '@/lib/narration';
import { preloadLine, useNarrator } from './narrator';
import { TourBar, scrollBehavior, tourAction, tourActionPrimary, tourDone, useTourKeys } from './tour-bar';
import '../lazy-tailwind.css';

const GAP_MS = 650;
// A dashed drafting frame around whatever the narration is describing.
const FOCUS = ['outline-dashed', 'outline-1', 'outline-accent', 'outline-offset-[6px]', 'sm:outline-offset-[14px]'];
const line = (index: number) => ({ text: homeTour[index].text, cast: 'tour' as const, turn: index });

export default function HomeTour({ onClose }: { onClose: () => void }) {
  const { narrator, state } = useNarrator();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focused = useRef<HTMLElement | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const clearFocus = () => { focused.current?.classList.remove(...FOCUS); focused.current = null; };

  const show = useCallback((i: number) => {
    const step = homeTour[i];
    const behavior = scrollBehavior();
    const target = document.querySelector<HTMLElement>(step.target);
    clearFocus();
    if (!target) return;
    // Project cards sit in a sticky stack that knows its own scroll offsets.
    if (step.project !== undefined) window.dispatchEvent(new CustomEvent('portfolio:show-project', { detail: { index: step.project, behavior } }));
    else target.scrollIntoView({ block: 'start', behavior });
    const frame = target.querySelector<HTMLElement>('[data-project-card]') ?? target;
    frame.classList.add(...FOCUS);
    focused.current = frame;
  }, []);

  const play = useCallback((i: number) => {
    if (timer.current) clearTimeout(timer.current);
    setIndex(i); setDone(false); setPlaying(true);
    show(i);
    if (homeTour[i + 1]) preloadLine(line(i + 1));
    narrator.play(line(i), () => {
      if (i + 1 < homeTour.length) timer.current = setTimeout(() => play(i + 1), GAP_MS);
      else { setPlaying(false); setDone(true); clearFocus(); }
    });
  }, [narrator, show]);

  const close = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    narrator.stop();
    clearFocus();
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
  const next = () => { if (index < homeTour.length - 1) play(index + 1); };

  useTourKeys(true, { toggle, prev, next, close });
  useEffect(() => {
    play(0);
    toggleRef.current?.focus({ preventScroll: true });
    // Lets page chrome (the sheet indicator) step aside while the tour runs.
    document.documentElement.dataset.tour = 'on';
    return () => { if (timer.current) clearTimeout(timer.current); clearFocus(); delete document.documentElement.dataset.tour; };
  }, [play]);

  const step = homeTour[index];
  return <TourBar label="Portfolio tour" sheet={step.sheet} title={done ? 'That’s the tour' : step.title} text={step.text}
    index={index} total={homeTour.length} state={state} playing={playing} toggleRef={toggleRef}
    onToggle={toggle} onPrev={prev} onNext={next} onClose={close}
    onRate={rate => narrator.setRate(rate)} onMute={muted => narrator.setMuted(muted)}>
    {done ? <div className={tourDone}>
      <p>Every project has its own narrated walkthrough of how it works. Start with Growstack, or replay the tour.</p>
      <SheetLink slug="growstack" query="?play=1" className={tourActionPrimary} onClick={() => narrator.stop()}>Walk through Growstack <ArrowRight size={16}/></SheetLink>
      <button type="button" className={tourAction} onClick={() => play(0)}><RotateCcw size={15}/> Replay tour</button>
    </div> : undefined}
  </TourBar>;
}
