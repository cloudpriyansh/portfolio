'use client';

// "Play my portfolio": walks the home page in page order while the tour voice
// explains who Priyansh is, how he works and his best projects. The tour camera
// (./camera.ts) frames each step, dims the rest of the page and inks the words
// being spoken; each line starts only once the page has arrived. Loaded only
// when the visitor asks for the tour (or hovers its button).
import { useCallback, useEffect, useRef, useState } from 'react';
import { SheetLink } from '../sheet-link';
import { ArrowRight, RotateCcw } from 'lucide-react';
import type { TourStep } from '@/lib/narration';
import { preloadLine, useNarrator } from './narrator';
import { TourBar, tourAction, tourActionPrimary, tourDone, useTourKeys } from './tour-bar';
import { TourCamera } from './camera';
import { motionReduced } from './motion';
import '../lazy-tailwind.css';

const GAP_MS = 650;
// Each line keeps the voice slot its clip was generated with (lib/narration.ts `turn`).
function line(step: TourStep) {
  return { text: step.text, turn: step.turn, cast: step.cast ?? ('tour' as const) };
}
// Cue on caption words, so these changes follow rate, silence and pause as well as the MP3.
function sceneAt(step: TourStep, word: number) {
  if (step.project !== 'intro') return step.project;
  return word >= 20
    ? 'room'
    : word >= 18
      ? 'sketchapaw'
      : word >= 15
        ? 'trading-engine'
        : word >= 12
          ? 'wrap-quote-agent'
          : word >= 9
            ? 'mychatpdf'
            : word >= 6
              ? 'voice-agent'
              : 'intro';
}
function select(id?: string, quick = false, progress = 0) {
  if (!id) return;
  const slug = id === 'intro' ? 'urecruits' : id === 'room' ? 'sketchapaw' : id;
  const mode = id === 'intro' || id === 'room' ? id : quick ? 'glimpse' : 'playing';
  dispatchEvent(
    new CustomEvent('portfolio:show-project', {
      detail: { slug, mode, progress: id === 'room' ? 1 : quick ? (id === 'sketchapaw' ? 0.55 : 0.93) : progress },
    }),
  );
}
export default function HomeTour({ onClose, steps }: { onClose: () => void; steps: TourStep[] }) {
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

  const play = useCallback(
    async (i: number) => {
      if (timer.current) clearTimeout(timer.current);
      const token = ++run.current;
      hold.current = false;
      narrator.stop();
      setIndex(i);
      setDone(false);
      setPlaying(true);
      setTravelling(true);
      if (steps[i + 1]) preloadLine(line(steps[i + 1]));
      select(steps[i].project);
      await new Promise<void>((done) => requestAnimationFrame(() => done()));
      if (token !== run.current) return;
      await camera.current?.aim(steps[i]);
      if (token !== run.current) return;
      setTravelling(false);
      if (hold.current) return;
      narrator.play(line(steps[i]), () => {
        if (i + 1 < steps.length) timer.current = setTimeout(() => void play(i + 1), GAP_MS);
        else {
          setPlaying(false);
          setDone(true);
        }
      });
    },
    [narrator, steps],
  );

  const close = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    run.current++;
    narrator.stop();
    void camera.current?.hide();
    if (motionReduced()) onClose();
    else setLeaving(true);
  }, [narrator, onClose]);

  const toggle = () => {
    if (done) return void play(0);
    if (playing) {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (state.speaking) narrator.pause();
      else hold.current = true;
      setPlaying(false);
    } else if (state.paused) {
      narrator.resume();
      setPlaying(true);
    } else void play(index);
  };
  const prev = () => {
    if (index > 0) void play(index - 1);
  };
  const next = () => {
    if (index < steps.length - 1) void play(index + 1);
  };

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
      camera.current?.destroy();
      camera.current = null;
      const anchor = document.getElementById('about');
      const y = anchor?.getBoundingClientRect().top;
      delete document.documentElement.dataset.tour;
      if (anchor && y != null && y < innerHeight * 0.35) {
        scrollBy({ top: anchor.getBoundingClientRect().top - y, behavior: 'instant' });
      }
      delete document.documentElement.dataset.touring;
      dispatchEvent(new Event('portfolio:tour-end'));
    };
  }, [play]);
  useEffect(() => {
    camera.current?.word(state.word);
  }, [state.word]);

  const step = steps[index];
  const cue = sceneAt(step, state.word);
  useEffect(() => {
    document.documentElement.dataset.touring = playing ? 'playing' : 'paused';
    if (playing && !travelling) {
      dispatchEvent(
        new CustomEvent('portfolio:flight-guide', {
          detail: { id: step.project ? 'work' : step.id, progress: state.progress },
        }),
      );
      select(cue, step.project === 'intro', state.progress);
    }
  }, [cue, playing, travelling, step, state.progress]);
  useEffect(() => {
    function pause() {
      if (playing) toggle();
    }
    const takeWheel = (event: WheelEvent | TouchEvent) => {
      if (!step.project || leaving || document.querySelector('dialog[open]')) return;
      if ('deltaY' in event && Math.abs(event.deltaY) < 5) return;
      onClose();
    };
    addEventListener('wheel', takeWheel, { passive: true });
    addEventListener('touchmove', takeWheel, { passive: true });
    function hide() {
      if (document.hidden) pause();
    }
    const interact = (e: Event) => {
      if ((e.target as Element)?.closest('form,.site-header,.tech-proof')) pause();
    };
    document.addEventListener('focusin', interact);
    addEventListener('portfolio:takeover', pause);
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('focusin', interact);
      removeEventListener('portfolio:takeover', pause);
      removeEventListener('wheel', takeWheel);
      removeEventListener('touchmove', takeWheel);
      document.removeEventListener('visibilitychange', hide);
    };
  });
  const first = steps.find((s) => s.project);

  return (
    <TourBar
      label="Portfolio tour"
      sheet={step.sheet}
      title={done ? 'That’s the tour' : step.title}
      text={step.text}
      index={index}
      total={steps.length}
      state={state}
      playing={playing}
      toggleRef={toggleRef}
      waiting={travelling}
      leaving={leaving}
      onLeft={onClose}
      onToggle={toggle}
      onPrev={prev}
      onNext={next}
      onClose={close}
      onRate={(rate) => narrator.setRate(rate)}
      onMute={(muted) => narrator.setMuted(muted)}
    >
      {done ? (
        <div className={tourDone}>
          <p>
            Every project has its own narrated walkthrough of how it works. Open the first project or replay the
            tour.
          </p>
          <SheetLink
            slug={first?.project || 'urecruits'}
            query="?play=1"
            className={tourActionPrimary}
            onClick={() => narrator.stop()}
          >
            Walk through {first?.title} <ArrowRight size={16} />
          </SheetLink>
          <button type="button" className={tourAction} onClick={() => void play(0)}>
            <RotateCcw size={15} /> Replay tour
          </button>
        </div>
      ) : undefined}
    </TourBar>
  );
}
