'use client';

// "Play my portfolio": walks the home page in page order while the tour voice
// explains who Priyansh is, how he works and his best projects. The tour camera
// (./camera.ts) frames each step, dims the rest of the page and inks the words
// being spoken; each line starts only once the page has arrived. Loaded only
// when the visitor asks for the tour (or hovers its button).
import { useCallback, useEffect, useRef, useState } from 'react';
import { SheetLink } from '../sheet-link';
import { ArrowRight, RotateCcw } from 'lucide-react';
import { homeTour } from '@/lib/narration';
import { preloadLine, useNarrator } from './narrator';
import { TourBar, tourAction, tourActionPrimary, tourDone, useTourKeys } from './tour-bar';
import { TourCamera } from './camera';
import { motionReduced } from './motion';
import '../lazy-tailwind.css';

const GAP_MS = 650;
// Each line keeps the voice slot its clip was generated with (lib/narration.ts `turn`).
const line = (index: number) => ({ text: homeTour[index].text, cast: 'tour' as const, turn: homeTour[index].turn });

let warmed = false;
/** Fetches the first line's voice and timings ahead of the click (the launcher calls this on hover or focus). */
export function preloadTour() {
  if (warmed) return;
  warmed = true;
  preloadLine(line(0));
}

export default function HomeTour({ onClose }: { onClose: () => void }) {
  const { narrator, state } = useNarrator();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [travelling, setTravelling] = useState(false);
  const [done, setDone] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const camera = useRef<TourCamera | null>(null);
  const run = useRef(0);
  const hold = useRef(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const play = useCallback(async (i: number) => {
    if (timer.current) clearTimeout(timer.current);
    const token = ++run.current;
    hold.current = false;
    narrator.stop();
    setIndex(i); setDone(false); setPlaying(true); setTravelling(true);
    if (homeTour[i + 1]) preloadLine(line(i + 1));
    await camera.current?.aim(homeTour[i]);
    if (token !== run.current) return;
    setTravelling(false);
    if (hold.current) return;
    narrator.play(line(i), () => {
      if (i + 1 < homeTour.length) timer.current = setTimeout(() => void play(i + 1), GAP_MS);
      else { setPlaying(false); setDone(true); }
    });
  }, [narrator]);

  const close = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    run.current++;
    narrator.stop();
    void camera.current?.hide();
    // The page takes its own shape back (components/enhance/table.ts) while the bar still covers its end.
    delete document.documentElement.dataset.tour;
    if (motionReduced()) onClose(); else setLeaving(true);
  }, [narrator, onClose]);

  const toggle = () => {
    if (done) return void play(0);
    if (playing) {
      if (timer.current) { clearTimeout(timer.current); timer.current = null; }
      if (state.speaking) narrator.pause(); else hold.current = true;
      setPlaying(false);
    } else if (state.paused) { narrator.resume(); setPlaying(true); }
    else void play(index);
  };
  const prev = () => { if (index > 0) void play(index - 1); };
  const next = () => { if (index < homeTour.length - 1) void play(index + 1); };

  useTourKeys(!leaving, { toggle, prev, next, close });
  useEffect(() => {
    // Lets page chrome step aside and renders every deferred section, so jumps land exactly.
    document.documentElement.dataset.tour = 'on';
    camera.current = new TourCamera();
    void play(0);
    toggleRef.current?.focus({ preventScroll: true });
    return () => {
      run.current++;
      if (timer.current) clearTimeout(timer.current);
      camera.current?.destroy(); camera.current = null;
      delete document.documentElement.dataset.tour;
    };
  }, [play]);
  useEffect(() => { camera.current?.word(state.word); }, [state.word]);

  const step = homeTour[index];
  return <TourBar label="Portfolio tour" sheet={step.sheet} title={done ? 'That’s the tour' : step.title} text={step.text}
    index={index} total={homeTour.length} state={state} playing={playing} toggleRef={toggleRef} waiting={travelling}
    leaving={leaving} onLeft={onClose}
    onToggle={toggle} onPrev={prev} onNext={next} onClose={close}
    onRate={rate => narrator.setRate(rate)} onMute={muted => narrator.setMuted(muted)}>
    {done ? <div className={tourDone}>
      <p>Every project has its own narrated walkthrough of how it works. Start with Growstack, or replay the tour.</p>
      <SheetLink slug="growstack" query="?play=1" className={tourActionPrimary} onClick={() => narrator.stop()}>Walk through Growstack <ArrowRight size={16}/></SheetLink>
      <button type="button" className={tourAction} onClick={() => void play(0)}><RotateCcw size={15}/> Replay tour</button>
    </div> : undefined}
  </TourBar>;
}
