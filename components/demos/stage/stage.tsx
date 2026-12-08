'use client';

// The demo stage: a product window that holds a real app at its desktop size and
// scales it to fit. On scroll it rises out of a tilt; once in view the autopilot
// drives the app with a visible cursor and chapter captions. Any real click, key
// or wheel inside the app hands control to the visitor.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Expand, Pause, Play, RotateCcw, Shrink, MousePointer2 } from 'lucide-react';
import { Aborted, Pilot, chapters as chaptersOf, type Pointer, type Script } from './autopilot';

type Mode = 'idle' | 'playing' | 'paused' | 'done' | 'user';

/** Below this width the app switches to its phone layout instead of shrinking the desktop one. */
const COMPACT_BELOW = 640;
const StageLayout = createContext({ compact: false, paused: false });
/** Apps read this to render their phone layout inside the stage. */
export const useStageLayout = () => useContext(StageLayout);
/** True while the walkthrough is paused (pause button, or the stage scrolled off screen). Apps with their own
 *  clocks (call timers, streams, simulated runs) should hold them while this is true. */
export const useStagePaused = () => useContext(StageLayout).paused;

export type StageProps = {
  title: string;
  address: string;
  accent: string;
  /** Second glow colour behind the window. */
  glow?: string;
  width?: number;
  height?: number;
  /** App size used on phones; the app gets `compact: true` from useStageLayout. */
  compactSize?: { width: number; height: number };
  script: Script;
  children: ReactNode;
};

const ARROW = 'M2 1.5 2 19.5 6.6 15.4 9.6 22.2 12.7 20.8 9.8 14.2 16 14.2Z';

export function Stage({ title, address, accent, glow = accent, width = 1280, height = 800, compactSize = { width: 420, height: 680 }, script, children }: StageProps) {
  const outer = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const app = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const pilot = useRef<Pilot | null>(null);
  const pendingStart = useRef(false);
  const offscreenPause = useRef(false);
  const [run, setRun] = useState(0);
  const [mode, setMode] = useState<Mode>('idle');
  const [scale, setScale] = useState(0);
  const [compact, setCompact] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [visible, setVisible] = useState(false);
  const [caption, setCaption] = useState({ text: '', chapter: -1 });
  const [pointer, setPointer] = useState<Pointer>({ x: 0, y: 0, down: false, visible: false, ms: 0 });
  const [rings, setRings] = useState<{ id: number; x: number; y: number }[]>([]);
  const chapterList = useMemo(() => chaptersOf(script), [script]);

  const reduced = useCallback(() => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused', []);

  // Fit the desktop-sized app to the available width (or the screen when expanded).
  // Phones get the app's compact layout at a size that stays readable.
  useEffect(() => {
    const fit = () => {
      const available = expanded ? innerWidth - 24 : outer.current?.clientWidth ?? 0;
      if (!available) return;
      const narrow = available < COMPACT_BELOW;
      const w = narrow ? compactSize.width : width, h = narrow ? compactSize.height : height;
      setCompact(narrow);
      setScale(expanded ? Math.min(1, available / w, (innerHeight - 150) / h) : Math.min(1, available / w));
    };
    fit();
    const size = new ResizeObserver(fit);
    if (outer.current) size.observe(outer.current);
    addEventListener('resize', fit);
    return () => { size.disconnect(); removeEventListener('resize', fit); };
  }, [expanded, width, height, compactSize.width, compactSize.height]);

  useEffect(() => {
    const element = outer.current;
    if (!element) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= .45), { threshold: [0, .45, .7] });
    io.observe(element);
    return () => io.disconnect();
  }, []);

  const begin = useCallback((fresh: boolean) => {
    pilot.current?.abort();
    pilot.current = null;
    setCaption({ text: '', chapter: -1 });
    setPointer(p => ({ ...p, visible: false, ms: 0 }));
    pendingStart.current = true;
    setMode('playing');
    if (fresh) setRun(value => value + 1); else setRun(value => value);
  }, []);

  const finish = useCallback(() => {
    pilot.current = null;
    setPointer(p => ({ ...p, visible: false, ms: 300 }));
    setCaption({ text: '', chapter: chapterList.length - 1 });
    setMode('done');
  }, [chapterList.length]);

  // Start the pilot once the (possibly remounted) app is in the DOM.
  useEffect(() => {
    if (!pendingStart.current || mode !== 'playing') return;
    pendingStart.current = false;
    const current = new Pilot({
      root: () => app.current,
      frame: () => frame.current,
      reduced,
      onPointer: setPointer,
      onClick: (x, y) => { const id = Date.now() + Math.random(); setRings(list => [...list, { id, x, y }]); setTimeout(() => setRings(list => list.filter(ring => ring.id !== id)), 650); },
      onCaption: (text, chapter) => setCaption({ text, chapter }),
    });
    pilot.current = current;
    current.run(script).then(
      () => { if (pilot.current === current) finish(); },
      error => { if (!(error instanceof Aborted) && pilot.current === current) finish(); },
    );
  }, [run, mode, script, reduced, finish]);

  // Autoplay when the stage is mostly in view; pause while it is off screen.
  useEffect(() => {
    if (visible && mode === 'idle' && !reduced()) begin(false);
    if (!visible && mode === 'playing') { pilot.current?.pause(); offscreenPause.current = true; setMode('paused'); }
    if (visible && mode === 'paused' && offscreenPause.current) { offscreenPause.current = false; pilot.current?.resume(); setMode('playing'); }
  }, [visible, mode, begin, reduced]);

  useEffect(() => () => pilot.current?.abort(), []);

  const takeControl = useCallback(() => {
    pilot.current?.abort();
    pilot.current = null;
    setPointer(p => ({ ...p, visible: false, ms: 200 }));
    setCaption({ text: 'Your turn. Every control works, with sample data.', chapter: chapterList.length });
    setMode('user');
  }, [chapterList.length]);

  // A real interaction inside the app means the visitor wants the wheel.
  useEffect(() => {
    const element = app.current;
    if (!element) return;
    const onInput = (event: Event) => { if (event.isTrusted && mode !== 'user') takeControl(); };
    element.addEventListener('pointerdown', onInput);
    element.addEventListener('keydown', onInput);
    element.addEventListener('wheel', onInput, { passive: true });
    return () => { element.removeEventListener('pointerdown', onInput); element.removeEventListener('keydown', onInput); element.removeEventListener('wheel', onInput); };
  }, [mode, takeControl, run]);

  const togglePause = () => {
    if (!pilot.current) return;
    offscreenPause.current = false;
    if (mode === 'playing') { pilot.current.pause(); setMode('paused'); } else { pilot.current.resume(); setMode('playing'); }
  };

  // Expanded view: Escape closes, focus moves in and comes back, the page stops scrolling.
  useEffect(() => {
    if (!expanded) return;
    const opener = document.activeElement as HTMLElement | null;
    closeButton.current?.focus();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setExpanded(false); };
    addEventListener('keydown', onKey);
    return () => { root.style.overflow = previous; removeEventListener('keydown', onKey); opener?.focus?.(); };
  }, [expanded]);

  const live = mode === 'playing' || mode === 'paused';
  const appWidth = compact ? compactSize.width : width, appHeight = compact ? compactSize.height : height;
  const layout = useMemo(() => ({ compact, paused: mode === 'paused' }), [compact, mode]);
  const button = 'inline-flex h-9 min-w-9 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[.06] px-3 text-[12px] font-semibold text-white/85 transition hover:bg-white/[.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--demo-accent)]';

  return <div style={{ '--demo-accent': accent, '--demo-glow': glow } as CSSProperties}
    className={expanded ? 'fixed inset-0 z-[90] flex flex-col items-center justify-center gap-3 bg-[#05080c]/95 p-3 backdrop-blur-md' : 'relative isolate'}
    role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined} aria-label={expanded ? `${title} live preview` : undefined}>
    {!expanded && <div aria-hidden="true" className="pointer-events-none absolute -inset-x-[6%] -bottom-[6%] -top-[10%] -z-10 opacity-70 blur-3xl [background:radial-gradient(45%_55%_at_22%_40%,color-mix(in_srgb,var(--demo-accent)_45%,transparent),transparent_70%),radial-gradient(40%_50%_at_80%_65%,color-mix(in_srgb,var(--demo-glow)_40%,transparent),transparent_70%)] dark:opacity-90"/>}
    <div ref={outer} className={expanded ? 'w-full' : 'mx-auto w-full max-w-[max(560px,calc((100svh-230px)*1.6))] origin-top motion-safe:supports-[animation-timeline:view()]:animate-[stage-rise_linear_both] motion-safe:supports-[animation-timeline:view()]:![animation-timeline:view()] motion-safe:supports-[animation-timeline:view()]:![animation-range:entry_5%_cover_30%] paused:!animate-none'}
      style={expanded ? { width: appWidth * scale } : undefined}>
      <div className="overflow-hidden rounded-[16px] bg-[#0b1016] shadow-[0_0_0_1px_rgba(255,255,255,.08),0_50px_120px_-30px_rgba(5,10,20,.55),0_20px_50px_-25px_color-mix(in_srgb,var(--demo-accent)_55%,transparent)] sm:rounded-[20px]">
        <div className="flex h-9 items-center gap-3 border-b border-white/[.07] bg-[linear-gradient(#141b23,#0e141b)] px-3.5 sm:h-11">
          <div className="flex gap-[7px]" aria-hidden="true"><span className="size-2.5 rounded-full bg-[#ff5f57]"/><span className="size-2.5 rounded-full bg-[#febc2e]"/><span className="size-2.5 rounded-full bg-[#28c840]"/></div>
          <div className="mx-auto flex h-6 min-w-0 max-w-[420px] flex-1 items-center justify-center gap-2 truncate rounded-md bg-white/[.06] px-3 text-[11px] text-white/60 sm:h-7 sm:text-[12px]">
            <span className="size-1.5 shrink-0 rounded-full bg-[var(--demo-accent)] shadow-[0_0_8px_var(--demo-accent)]"/><span className="min-w-0 truncate">{address}</span>
          </div>
          <span className="hidden rounded-full border border-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[.12em] text-white/55 sm:inline">Sample data</span>
          {expanded
            ? <button ref={closeButton} type="button" className={button} onClick={() => setExpanded(false)} aria-label="Close full screen"><Shrink size={14}/></button>
            : <button type="button" className={`${button} h-7 min-w-7 px-2`} onClick={() => setExpanded(true)} aria-label="Open full screen"><Expand size={13}/></button>}
        </div>
        <div ref={frame} className="relative overflow-hidden bg-white" style={{ height: scale ? appHeight * scale : undefined, aspectRatio: scale ? undefined : `${width} / ${height}` }}>
          <div ref={app} key={run} data-stage-app="" className="absolute left-0 top-0 origin-top-left [&_:is(button,input,textarea,select)]:[font-family:inherit]" style={{ width: appWidth, height: appHeight, transform: `scale(${scale || 1})`, visibility: scale ? 'visible' : 'hidden' }}>
            <StageLayout.Provider value={layout}>{children}</StageLayout.Provider>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-50">
            {rings.map(ring => <span key={ring.id} className="absolute size-10 rounded-full border-2 border-[var(--demo-accent)] bg-[color-mix(in_srgb,var(--demo-accent)_20%,transparent)] animate-click-ring" style={{ left: ring.x, top: ring.y }}/>)}
            <svg width="26" height="28" viewBox="0 0 18 24" className="absolute left-0 top-0 drop-shadow-[0_3px_6px_rgba(0,0,0,.35)]"
              style={{ transform: `translate(${pointer.x - 3}px, ${pointer.y - 2}px) scale(${pointer.down ? .85 : 1})`, opacity: pointer.visible ? 1 : 0, transition: `transform ${pointer.ms}ms cubic-bezier(.3,.7,.2,1), opacity .3s` }}>
              <path d={ARROW} fill="#0b1016" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round"/>
            </svg>
          </div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-3 rounded-2xl bg-[#0b1016] px-4 py-3 text-white shadow-[0_0_0_1px_rgba(255,255,255,.07)] sm:flex">
        <div className="col-span-2 flex min-w-0 flex-1 items-start gap-3 sm:items-center">
          <span className="pt-[3px] font-mono text-[11px] font-semibold tabular-nums text-[var(--demo-accent)] sm:pt-0">{mode === 'user' ? 'LIVE' : `${String(Math.max(1, caption.chapter + 1)).padStart(2, '0')}/${String(chapterList.length).padStart(2, '0')}`}</span>
          <p className="m-0 min-h-[2.75em] min-w-0 text-[13px] leading-snug text-white/85 sm:min-h-0 sm:truncate sm:text-[14px]" aria-live="polite" key={caption.text}>
            <span className="inline-block animate-demo-in">{caption.text || (mode === 'idle' ? 'Press play to watch it run, or just start clicking.' : mode === 'done' ? 'That is the journey. Replay it, or try it yourself.' : ' ')}</span>
          </p>
        </div>
        <div className="flex min-w-0 gap-1 sm:hidden" aria-hidden="true">{chapterList.map((_, i) => <span key={i} className={`h-[3px] flex-1 rounded-full ${i <= caption.chapter || mode === 'user' || mode === 'done' ? 'bg-[var(--demo-accent)]' : 'bg-white/15'}`}/>)}</div>
        <div className="flex shrink-0 items-center justify-end gap-2">
          {live && <button type="button" className={button} onClick={takeControl}><MousePointer2 size={14}/> Take control</button>}
          {live
            ? <button type="button" className={button} onClick={togglePause} aria-label={mode === 'playing' ? 'Pause walkthrough' : 'Resume walkthrough'}>{mode === 'playing' ? <Pause size={14}/> : <Play size={14}/>}</button>
            : <button type="button" className={`${button} bg-[var(--demo-accent)] text-[#05080c] hover:bg-[var(--demo-accent)] hover:text-[#05080c]`} onClick={() => begin(mode !== 'idle')}>{mode === 'idle' ? <><Play size={14}/> Watch it run</> : <><RotateCcw size={14}/> Replay</>}</button>}
        </div>
      </div>
      <div className="mt-2 hidden gap-1 px-1 sm:flex" aria-hidden="true">{chapterList.map((_, i) => <span key={i} className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${i <= caption.chapter || mode === 'user' || mode === 'done' ? 'bg-[var(--demo-accent)]' : 'bg-[var(--line)]'}`}/>)}</div>
    </div>
  </div>;
}
