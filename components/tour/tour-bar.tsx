'use client';

// The narration control bar shared by the home tour and project walkthroughs,
// ported from the n8n explorer's TourBar: captions light up word by word as
// the voice reads them, with play/pause, step skip, speed and mute.
// Styled with Tailwind (see tailwind.preset.cjs for the site tokens).
import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Pause, Play, SkipBack, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import type { NarratorState } from './narrator';
import './tour.css';

type Props = {
  label: string;
  sheet: string;
  title: string;
  text: string;
  index: number;
  total: number;
  state: NarratorState;
  playing: boolean;
  toggleRef?: RefObject<HTMLButtonElement | null>;
  onToggle: () => void;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
  onRate: (rate: number) => void;
  onMute: (muted: boolean) => void;
  /** Replaces the caption and controls, e.g. the end-of-tour card. */
  children?: ReactNode;
  /** The page is still travelling to this step: the play button shows the buffering ring. */
  waiting?: boolean;
  /** Plays the exit; `onLeft` fires when it has finished. */
  leaving?: boolean;
  onLeft?: () => void;
};

const RATES = [1, 1.15, 1.3, 1.5];
const pad = (value: number) => String(value).padStart(2, '0');

const control = 'inline-grid h-11 flex-none cursor-pointer place-items-center rounded-[10px] border-0 transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none';
const quiet = `${control} w-11 bg-transparent p-0 text-muted hover:bg-card hover:text-ink disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent`;

/** Buttons for the end-of-sequence card. */
export const tourAction = 'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-transparent px-4 text-sm text-ink transition-colors hover:border-accent';
export const tourActionPrimary = 'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-solid border-accent bg-accent px-4 text-sm text-bg';
export const tourDone = 'mb-3 mt-2.5 flex flex-wrap items-center gap-2.5 [&>p]:mb-1 [&>p]:mt-0 [&>p]:basis-full [&>p]:text-[15px] [&>p]:leading-relaxed [&>p]:text-muted';

export function TourBar({ label, sheet, title, text, index, total, state, playing, toggleRef, onToggle, onPrev, onNext, onClose, onRate, onMute, children, waiting, leaving, onLeft }: Props) {
  const parts = text.split(/(\s+)/);
  let seen = -1;
  const overall = (index + Math.min(1, state.progress)) / total;

  // Portalled to <body>: animated ancestors (like the hero's entrance transform)
  // would otherwise become the containing block for this fixed bar.
  const busy = !children && playing && (waiting || state.buffering);

  // A caption taller than its box (phones on their side) follows the voice, line by line.
  const caption = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const box = caption.current, word = box?.querySelector<HTMLElement>(`[data-word="${state.word}"]`);
    if (box && word && box.scrollHeight > box.clientHeight + 4) box.scrollTop = word.offsetTop - box.offsetTop;
  }, [state.word, index]);
  return createPortal(<section aria-label={label} data-tour-bar onAnimationEnd={event => { if (leaving && event.target === event.currentTarget) onLeft?.(); }} className={`fixed inset-x-0 bottom-0 z-[70] mx-auto w-full ${leaving ? 'pointer-events-none animate-[tour-out_var(--dur-quick)_var(--ease-exit)_both]' : 'animate-[tour-in_var(--dur-enter)_var(--ease-out)_both]'} overflow-hidden rounded-t-2xl low:flex low:flex-wrap low:items-center border-0 border-t border-solid border-line bg-surface pb-[env(safe-area-inset-bottom)] text-ink shadow-[0_24px_60px_#0f1d1626,0_2px_8px_#0f1d160d] motion-reduce:animate-none paused:animate-none dark:shadow-[0_24px_60px_#0000006b] sm:bottom-[max(16px,env(safe-area-inset-bottom))] sm:w-[min(780px,calc(100%-32px))] [@media(min-width:1000px)_and_(min-height:701px)_and_(max-height:960px)]:!w-[min(1060px,calc(100%-32px))] flat:!w-[min(1240px,calc(100%-32px))] flat:flex flat:flex-wrap flat:items-center sm:rounded-[14px] sm:border sm:pb-0`}>
    <div className="h-0.5 bg-line low:basis-full flat:basis-full" aria-hidden="true"><span className="block h-full origin-left bg-accent transition-transform duration-[var(--dur-base)] motion-reduce:transition-none" style={{ transform: `scaleX(${children ? 1 : overall})` }}/></div>
    <p className="sr-only" aria-live="polite">{children ? `${label} finished.` : `Step ${index + 1} of ${total}: ${title}`}</p>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 pl-4 pr-1 pt-3 low:min-w-0 low:flex-1 flat:min-w-0 flat:flex-1 flat:!grid-cols-[minmax(0,1fr)_auto] flat:!pb-3 low:!grid-cols-[minmax(0,1fr)_auto] low:!py-1.5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-4 sm:pb-0.5 sm:pr-2.5 sm:pt-3.5">
      <div className="hidden min-w-[84px] gap-[3px] rounded-md border border-solid border-line bg-title-block px-[9px] py-[7px] font-mono text-[9.5px] flat:!hidden font-medium uppercase leading-tight tracking-[1.3px] text-muted sm:grid low:!hidden" aria-hidden="true">
        <span>Step</span><b className="font-mono text-[13px] font-semibold tracking-[.5px] text-accent">{pad(index + 1)} / {pad(total)}</b><span>{sheet}</span>
      </div>
      <div className="min-w-0">
        <div className="flex min-w-0 items-baseline gap-2.5 text-xs text-muted">
          <span className="whitespace-nowrap font-mono text-[11px] font-semibold tracking-[.6px] text-accent sm:hidden">Step {pad(index + 1)} / {pad(total)}</span>
          <span className="truncate font-semibold tracking-[.2px] text-ink">{title}</span>
        </div>
        {children ?? <p ref={caption} className="mb-0 mt-1.5 max-h-[9.3em] overflow-y-auto text-[15px] leading-[1.55] text-muted sm:max-h-none sm:overflow-visible sm:text-base sm:leading-[1.62] low:!max-h-[1.62em] low:!overflow-hidden">{parts.map((part, i) => {
          if (!part.trim()) return part;
          seen++;
          return <span key={`${index}-${i}`} data-word={seen} className={seen <= state.word ? 'text-ink transition-colors duration-[var(--dur-quick)] motion-reduce:transition-none' : 'transition-colors duration-[var(--dur-quick)] motion-reduce:transition-none'}>{part}</span>;
        })}</p>}
      </div>
      <button type="button" onClick={onClose} className={quiet} aria-label={`Close ${label.toLowerCase()}`} title="Close (Esc)"><X size={18}/></button>
    </div>
    {!children && <div className="flex items-center justify-between gap-2 pb-2.5 pl-2 pr-2.5 pt-1 low:!py-1 flat:!py-1">
      <div className="flex min-w-0 items-center gap-0.5">
        <button type="button" onClick={onPrev} disabled={index === 0} className={quiet} aria-label="Previous step" title="Previous (←)"><SkipBack size={17}/></button>
        <span className="relative mx-1 grid">
          <button type="button" ref={toggleRef} onClick={onToggle} className={`${control} w-12 !h-12 rounded-full bg-accent p-0 text-bg hover:scale-105`} aria-label={playing ? 'Pause narration' : 'Play narration'} aria-busy={busy || undefined} title={`${playing ? 'Pause' : 'Play'} (Space)`}>
            {playing ? <Pause size={18} fill="currentColor"/> : <Play size={18} fill="currentColor" className="translate-x-px"/>}
          </button>
          {/* Buffering: a ring turns around the button until the voice starts. */}
          <span aria-hidden="true" className={`pointer-events-none absolute -inset-[5px] rounded-full border-2 border-transparent border-t-accent transition-opacity duration-[var(--dur-quick)] animate-[spin_var(--dur-enter)_linear_infinite] motion-reduce:animate-none motion-reduce:border-dashed motion-reduce:border-accent paused:animate-none ${busy ? 'opacity-100' : 'opacity-0'}`}/>
        </span>
        <button type="button" onClick={onNext} disabled={index >= total - 1} className={quiet} aria-label="Next step" title="Next (→)"><SkipForward size={17}/></button>
      </div>
      <div className="flex min-w-0 items-center gap-0.5">
        <button type="button" onClick={() => onRate(RATES[(RATES.indexOf(state.rate) + 1) % RATES.length] ?? 1)} className={`${control} min-w-[50px] bg-transparent px-2 font-mono text-xs font-semibold text-muted hover:bg-card hover:text-ink`} aria-label={`Playback speed ${state.rate} times`}>{state.rate}×</button>
        <button type="button" onClick={() => onMute(!state.muted)} className={quiet} aria-label={state.muted ? 'Turn voice on' : 'Captions only, no voice'} aria-pressed={state.muted}>
          {state.muted ? <VolumeX size={17}/> : <Volume2 size={17}/>}
        </button>
      </div>
    </div>}
  </section>, document.body);
}

/** Space plays or pauses, arrows change step, Escape closes. Form fields and other widgets keep their own keys. */
export function useTourKeys(active: boolean, keys: { toggle: () => void; prev: () => void; next: () => void; close: () => void }) {
  const latest = useRef(keys);
  useEffect(() => { latest.current = keys; });
  useEffect(() => {
    if (!active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : document.body;
      if (target.closest('input, textarea, select, [contenteditable="true"], [role="slider"], [role="tablist"], dialog')) return;
      const onControl = Boolean(target.closest('button, a, summary'));
      if (event.key === 'Escape') { latest.current.close(); return; }
      if (event.key === ' ' && !onControl) { event.preventDefault(); latest.current.toggle(); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); latest.current.next(); }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); latest.current.prev(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);
}

export { scrollBehavior } from './motion';
