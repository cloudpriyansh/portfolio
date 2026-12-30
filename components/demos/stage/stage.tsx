'use client';

// The demo stage: a product window that holds a real app at its desktop size and
// scales it to fit. On scroll it rises out of a tilt; once in view the autopilot
// drives the app with a visible cursor and chapter captions. Any real click, key
// or wheel inside the app hands control to the visitor.
//
// Narrated stages (scripts built with `narrate`) are the project's walkthrough:
// the walkthrough voice reads each chapter while the autopilot does that part,
// a spotlight marks what the line is about, and the caption lights up word by
// word. Autoplay starts with the voice off (captions at reading pace); the voice
// button, the section's "Watch with voice" button or ?play=1 turn it on. A line
// without a clip shows as captions only.
//
// The stage sits on the page's drawing sheet (demo-launcher.tsx). The app's own
// colour (`accent`, as --demo-accent) stays inside the app canvas; everything
// around it (caption bar, buttons, spotlight) is drawn in the site's ink.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, Expand, Pause, Play, RotateCcw, Shrink, MousePointer2, Volume2 } from 'lucide-react';
import { Aborted, Pilot, chapters as chaptersOf, type Pointer, type Script } from './autopilot';
import { NarrationLink } from './narration-link';
import { COMPACT_BELOW, STAGE_WIDTH, fitStage, type Fit } from './fit';
import { BAR, COUNTER, CaptionStack, HEAD, PROGRESS, TOOLS } from './caption';
import { DUR } from '../../motion-tokens';
import { track } from '../../analytics/track';
import { preloadLine, useNarrator } from '../../tour/narrator';
import { SheetLink } from '../../sheet-link';

type Mode = 'idle' | 'playing' | 'paused' | 'done' | 'user';

const StageLayout = createContext({ compact: false, paused: false });
/** Apps read this to render their phone layout inside the stage. */
export const useStageLayout = () => useContext(StageLayout);
/** True while the walkthrough is paused (pause button, or the stage scrolled off screen). Apps with their own
 *  clocks (call timers, streams, simulated runs) should hold them while this is true. */
export const useStagePaused = () => useContext(StageLayout).paused;

export type StageProps = {
  title: string;
  address: string;
  /** The app's own colour. It stays inside the app canvas (as --demo-accent). */
  accent: string;
  /** Kept for the apps' props; the stage sits on the drawing sheet and draws no glow. */
  glow?: string;
  width?: number;
  height?: number;
  /** App size used on phones; the app gets `compact: true` from useStageLayout. */
  compactSize?: { width: number; height: number };
  script: Script;
  children: ReactNode;
};

const ARROW = 'M2 1.5 2 19.5 6.6 15.4 9.6 22.2 12.7 20.8 9.8 14.2 16 14.2Z';
const pad = (value: number) => String(value).padStart(2, '0');
/** `jump`: the spotlight has just come on, so it appears in place instead of travelling from where it last was. */
type Spot = { x: number; y: number; w: number; h: number; on: boolean; jump: boolean };
/** The spotlight's corner marks, in px. */
const MARK = 14;
const CORNERS = [
  ['border-l-2 border-t-2 rounded-tl-[5px]', 0, 0],
  ['border-r-2 border-t-2 rounded-tr-[5px]', 1, 0],
  ['border-l-2 border-b-2 rounded-bl-[5px]', 0, 1],
  ['border-r-2 border-b-2 rounded-br-[5px]', 1, 1],
] as const;

const TAKE_OVER = 'Your turn. Every control works, with sample data.';
const idleLine = (narrated: boolean) => narrated ? 'Press Watch with voice to hear how it works, or just start clicking.' : 'Press play to watch it run, or just start clicking.';
const doneLine = (narrated: boolean, title: string) => narrated ? `That’s how ${title} works. Replay it, or try it yourself.` : 'That is the journey. Replay it, or try it yourself.';

// Buttons on the paper caption bar, and on the dark window chrome.
const button = 'inline-flex h-9 min-w-9 cursor-pointer items-center justify-center gap-2 rounded-full border border-solid border-line bg-bg px-3 text-[12px] font-semibold text-ink transition-colors duration-200 hover:border-accent hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none';
const primary = `${button} !border-accent !bg-accent !text-bg hover:!bg-[color-mix(in_srgb,var(--accent)_84%,var(--ink))]`;
const chromeButton = 'inline-flex cursor-pointer items-center justify-center rounded-full border border-solid border-white/10 bg-white/[.06] p-0 text-white/85 transition-colors duration-200 hover:bg-white/[.12] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent motion-reduce:transition-none';
const spotMotion = '[transition:transform_var(--spot-ms)_cubic-bezier(.2,.75,.2,1)] motion-reduce:[transition:none] paused:[transition:none]';
const at = (x: number, y: number) => `translate(${Math.round(x * 10) / 10}px, ${Math.round(y * 10) / 10}px)`;

export function Stage({ title, address, accent, width = 1280, height = 800, compactSize = { width: 420, height: 680 }, script, children }: StageProps) {
  const outer = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const app = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const pilot = useRef<Pilot | null>(null);
  const pendingStart = useRef(false);
  const offscreenPause = useRef(false);
  const [run, setRun] = useState(0);
  const [mode, setMode] = useState<Mode>('idle');
  const [fit, setFit] = useState<Fit | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [visible, setVisible] = useState(false);
  const [caption, setCaption] = useState({ text: '', chapter: -1 });
  const [pointer, setPointer] = useState<Pointer>({ x: 0, y: 0, down: false, visible: false, ms: 0 });
  const [rings, setRings] = useState<{ id: number; x: number; y: number }[]>([]);
  const chapterList = useMemo(() => chaptersOf(script), [script]);
  const narrated = useMemo(() => chapterList.some(chapter => chapter.tag), [chapterList]);
  const { narrator, state: voice } = useNarrator();
  const link = useContext(NarrationLink);
  const linkRef = useRef(link);
  linkRef.current = link;
  const startFrom = useRef(0);
  // Only runs the visitor started are reported, not the silent autoplay. Autoplay is only ever the first run, so
  // `watching` never goes back to false. Starts from outside the stage are reported in demo-launcher.tsx.
  const watching = useRef(false);
  const project = link?.slug ?? title;
  const reportStart = (chapter: number) => { watching.current = true; track('demo_started', { project, chapter: chapter + 1 }); };
  const reportChapter = useCallback((chapter: number) => {
    if (watching.current) track('demo_chapter', { project, chapter: chapter + 1, of: chapterList.length });
  }, [project, chapterList.length]);
  const spotTargets = useRef<string[] | null>(null);
  const [spot, setSpot] = useState<Spot>({ x: 0, y: 0, w: 0, h: 0, on: false, jump: true });

  const reduced = useCallback(() => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused', []);

  // Fit the app to the stage (fit.ts), or to the screen when expanded. Narrow stages get the app's compact layout.
  // Before paint, so the first frame already has the right size and layout.
  const compactWidth = compactSize.width, compactHeight = compactSize.height;
  useLayoutEffect(() => {
    const update = () => {
      let next: Fit;
      if (expanded) {
        const available = innerWidth - 24, narrow = available < COMPACT_BELOW;
        const w = narrow ? compactWidth : width, h = narrow ? compactHeight : height;
        const room = innerHeight - 24 - 44 - 12 - (bar.current?.offsetHeight ?? 150);
        next = { compact: narrow, scale: Math.min(1, available / w, room / h), appWidth: w, appHeight: h };
      } else {
        const available = outer.current?.clientWidth ?? 0;
        if (!available) return;
        next = fitStage(available, innerHeight, { width, height }, { width: compactWidth, height: compactHeight });
      }
      setFit(current => current && current.compact === next.compact && Math.abs(current.scale - next.scale) < 1e-4 && current.appWidth === next.appWidth && current.appHeight === next.appHeight ? current : next);
    };
    update();
    const size = new ResizeObserver(update);
    if (outer.current) size.observe(outer.current);
    addEventListener('resize', update);
    return () => { size.disconnect(); removeEventListener('resize', update); };
  }, [expanded, width, height, compactWidth, compactHeight]);

  useEffect(() => {
    const element = outer.current;
    if (!element) return;
    const io = new IntersectionObserver(entries => setVisible(entries[entries.length - 1].intersectionRatio >= .45), { threshold: [0, .45, .7] });
    io.observe(element);
    return () => io.disconnect();
  }, []);

  // Marks the first spotlit element that is on screen, in the frame's coordinates. Coming on, the spotlight
  // appears where its subject is (jump, then fade in); only later moves travel.
  const measureSpot = useCallback(() => {
    const root = app.current, holder = frame.current, targets = spotTargets.current;
    const element = root && targets ? targets.map(selector => root.querySelector<HTMLElement>(selector)).find(found => found?.getClientRects().length) : null;
    if (!element || !holder) { setSpot(current => current.on ? { ...current, on: false } : current); return; }
    const box = holder.getBoundingClientRect(), rect = element.getBoundingClientRect(), gap = 6;
    const x = Math.max(3, rect.left - box.left - gap), y = Math.max(3, rect.top - box.top - gap);
    const w = Math.min(box.width - 3, rect.right - box.left + gap) - x, h = Math.min(box.height - 3, rect.bottom - box.top + gap) - y;
    // A subject (nearly) scrolled out of the frame gets no spotlight rather than a sliver at the edge.
    if (w < 28 || h < 22) { setSpot(current => current.on ? { ...current, on: false } : current); return; }
    setSpot(current => {
      if (current.on && Math.abs(current.x - x) < 1 && Math.abs(current.y - y) < 1 && Math.abs(current.w - w) < 1 && Math.abs(current.h - h) < 1) return current;
      return { x, y, w, h, on: true, jump: !current.on };
    });
  }, []);
  const clearSpot = useCallback(() => { spotTargets.current = null; setSpot(current => current.on ? { ...current, on: false } : current); }, []);

  // Autoplay starts with the voice off; a click turns it on.
  useEffect(() => { if (narrated) narrator.setMuted(true); }, [narrated, narrator]);

  const begin = useCallback((fresh: boolean, from = 0) => {
    pilot.current?.abort();
    pilot.current = null;
    narrator.stop();
    clearSpot();
    startFrom.current = from;
    setCaption({ text: '', chapter: -1 });
    setPointer(p => ({ ...p, visible: false, ms: 0 }));
    pendingStart.current = true;
    setMode('playing');
    if (fresh) setRun(value => value + 1); else setRun(value => value);
  }, [narrator, clearSpot]);

  const finish = useCallback(() => {
    pilot.current = null;
    clearSpot();
    setPointer(p => ({ ...p, visible: false, ms: 300 }));
    setCaption({ text: '', chapter: chapterList.length - 1 });
    setMode('done');
    linkRef.current?.onChapter(-1, true);
  }, [chapterList.length, clearSpot]);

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
      onCaption: (text, chapter) => {
        setCaption({ text, chapter });
        linkRef.current?.onChapter(chapter);
        reportChapter(chapter);
        if (!narrated) return;
        narrator.play({ text, cast: 'walkthrough', turn: chapter });
        const next = chapterList[chapter + 1];
        if (next && !narrator.getState().muted) preloadLine({ text: next.text, cast: 'walkthrough', turn: chapter + 1 });
      },
      onSpot: selectors => { spotTargets.current = selectors; measureSpot(); },
      speaking: narrated ? () => narrator.getState().speaking : undefined,
    });
    pilot.current = current;
    const from = startFrom.current;
    startFrom.current = 0;
    current.run(script, from).then(
      () => {
        if (pilot.current !== current) return;
        if (watching.current) track('demo_finished', { project });
        finish();
      },
      // A script that got stuck looks finished on screen, but is not reported as played to the end.
      error => { if (!(error instanceof Aborted) && pilot.current === current) finish(); },
    );
  }, [run, mode, script, reduced, finish, narrated, narrator, chapterList, measureSpot, project, reportChapter]);

  // Follow the spotlit element while it moves (results load, panels scroll).
  useEffect(() => {
    if (!narrated || mode !== 'playing') return;
    const id = setInterval(measureSpot, 160);
    return () => clearInterval(id);
  }, [narrated, mode, measureSpot]);

  // The section's buttons, chapter list and ?play=1 start the walkthrough at a chapter.
  const requestKey = link?.request?.key;
  useEffect(() => {
    const request = linkRef.current?.request;
    if (!request) return;
    narrator.setMuted(!request.voice);
    watching.current = true;
    begin(true, request.chapter);
  }, [requestKey, begin, narrator]);

  // Autoplay when the stage is mostly in view; pause while it is off screen.
  useEffect(() => {
    if (visible && mode === 'idle' && !reduced()) begin(false);
    if (!visible && mode === 'playing') { pilot.current?.pause(); narrator.pause(); offscreenPause.current = true; setMode('paused'); }
    if (visible && mode === 'paused' && offscreenPause.current) { offscreenPause.current = false; pilot.current?.resume(); narrator.resume(); setMode('playing'); }
  }, [visible, mode, begin, reduced, narrator]);

  useEffect(() => () => pilot.current?.abort(), []);

  const takeControl = useCallback(() => {
    pilot.current?.abort();
    pilot.current = null;
    narrator.stop();
    clearSpot();
    linkRef.current?.onChapter(-1);
    setPointer(p => ({ ...p, visible: false, ms: 200 }));
    setCaption({ text: TAKE_OVER, chapter: chapterList.length });
    setMode('user');
  }, [chapterList.length, narrator, clearSpot]);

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
    if (mode === 'playing') { pilot.current.pause(); narrator.pause(); setMode('paused'); } else { pilot.current.resume(); narrator.resume(); setMode('playing'); }
  };
  const watchWithVoice = () => { reportStart(0); narrator.setMuted(false); begin(mode !== 'idle'); };
  // Turning the voice on during the silent autoplay makes it the visitor's walkthrough, from the chapter on screen.
  const turnOnVoice = () => {
    narrator.setMuted(false);
    if (watching.current) return;
    reportStart(Math.max(0, caption.chapter));
    if (caption.chapter >= 0) reportChapter(caption.chapter);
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
  const compact = fit?.compact ?? false, scale = fit?.scale ?? 0;
  const appWidth = fit?.appWidth ?? width, appHeight = fit?.appHeight ?? height;
  const layout = useMemo(() => ({ compact, paused: mode === 'paused' }), [compact, mode]);

  // Caption bar: chapter, what runs underneath, and the line lit word by word as it is read.
  const chapter = caption.chapter >= 0 ? chapterList[caption.chapter] : undefined;
  const reading = live && !!caption.text;
  const lines = useMemo(() => [...chapterList.map(item => item.text), idleLine(narrated), doneLine(narrated, title), TAKE_OVER], [chapterList, narrated, title]);
  const filled = (i: number) => i < caption.chapter || (i === caption.chapter && (reading || !narrated)) || mode === 'user' || mode === 'done';
  let seen = 0;
  const captionBar = <div ref={bar} className={BAR}>
    <div className={HEAD}>
      <span className={COUNTER}>{mode === 'user' ? 'LIVE' : `${pad(Math.max(1, caption.chapter + 1))}/${pad(chapterList.length)}`}</span>
      {narrated && <span className="min-w-0 flex-1">{reading && chapter?.tag && <span key={chapter.tag} className="inline-block max-w-full animate-demo-in truncate rounded-full border border-solid border-line px-2.5 py-1 align-middle font-mono text-[10.5px] tracking-[.04em] text-muted motion-reduce:animate-none paused:animate-none"><span className="text-accent">Under the hood · </span>{chapter.tag}</span>}</span>}
    </div>
    <div className={TOOLS}>
      {narrated && live && (voice.muted
        ? <button type="button" className={primary} onClick={turnOnVoice}><Volume2 size={14}/> Turn on voice</button>
        : <button type="button" className={button} onClick={() => narrator.setMuted(true)} aria-label="Mute the voice" title="Mute the voice"><Volume2 size={14}/></button>)}
      {live && <button type="button" className={button} onClick={takeControl} aria-label="Take control"><MousePointer2 size={14}/><span className="hidden sm:inline">Take control</span></button>}
      {live
        ? <button type="button" className={button} onClick={togglePause} aria-label={mode === 'playing' ? 'Pause walkthrough' : 'Resume walkthrough'}>{mode === 'playing' ? <Pause size={14}/> : <Play size={14}/>}</button>
        : mode === 'idle'
          ? <button type="button" className={primary} onClick={narrated ? watchWithVoice : () => { reportStart(0); begin(false); }}><Play size={14}/> {narrated ? 'Watch with voice' : 'Watch it run'}</button>
          : <button type="button" className={button} onClick={() => { reportStart(0); begin(true); }}><RotateCcw size={14}/> Replay</button>}
      {mode === 'done' && link?.next && <SheetLink slug={link.next.id} query="?play=1" from="demo" className={primary} onClick={() => narrator.stop()}>Next: {link.next.name} <ArrowRight size={14}/></SheetLink>}
    </div>
    <CaptionStack lines={lines}>
      <div aria-live="polite" className="[grid-area:1/1]">
        <p className="m-0" key={caption.text}>
          {reading && narrated ? caption.text.split(/(\s+)/).map((part, i) => {
            if (!part.trim()) return part;
            seen++;
            return <span key={i} className={`transition-opacity duration-200 motion-reduce:transition-none ${seen <= voice.word + 1 ? 'opacity-100' : 'opacity-40'}`}>{part}</span>;
          }) : <span className="inline-block animate-demo-in motion-reduce:animate-none paused:animate-none">{reading ? caption.text : mode === 'idle' ? idleLine(narrated) : mode === 'done' ? doneLine(narrated, title) : mode === 'user' ? caption.text : ' '}</span>}
        </p>
      </div>
    </CaptionStack>
    <div className={PROGRESS} aria-hidden="true">{chapterList.map((_, i) => <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-line">
      <span className={`block size-full origin-left rounded-full bg-accent transition-transform duration-500 ease-[cubic-bezier(.2,.75,.2,1)] motion-reduce:transition-none ${filled(i) ? 'scale-x-100' : 'scale-x-0'}`}/>
    </span>)}</div>
  </div>;

  const spotOn = narrated && spot.on && live;

  return <div className={expanded ? 'fixed inset-0 z-[90] flex flex-col items-center justify-center gap-3 bg-[#05080c]/95 p-3 backdrop-blur-md' : 'relative'}
    role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined} aria-label={expanded ? `${title} live preview` : undefined}>
    <div ref={outer} className={expanded ? 'w-full' : `mx-auto w-full ${STAGE_WIDTH} origin-top motion-safe:supports-[animation-timeline:view()]:animate-[stage-rise_linear_both] motion-safe:supports-[animation-timeline:view()]:![animation-timeline:view()] motion-safe:supports-[animation-timeline:view()]:![animation-range:entry_5%_cover_30%] paused:!animate-none`}
      style={expanded ? { width: appWidth * scale } : undefined}>
      {/* A compact app drawn at full size (tablets, short laptops) may be narrower than the stage: centre it. */}
      <div className="mx-auto" style={!expanded && compact && scale ? { width: Math.round(appWidth * scale) } : undefined}>
        <div className="overflow-hidden rounded-[12px] bg-[#0b1016] shadow-[0_0_0_1px_rgba(255,255,255,.08),0_30px_60px_-32px_rgba(11,26,20,.7)] sm:rounded-[16px]">
          <div className="flex h-9 items-center gap-3 border-0 border-b border-solid border-white/[.07] bg-[linear-gradient(#141b23,#0e141b)] px-3.5 sm:h-11">
            <div className="flex gap-[7px]" aria-hidden="true"><span className="size-2.5 rounded-full bg-[#ff5f57]"/><span className="size-2.5 rounded-full bg-[#febc2e]"/><span className="size-2.5 rounded-full bg-[#28c840]"/></div>
            <div className="mx-auto flex h-6 min-w-0 max-w-[420px] flex-1 items-center justify-center truncate rounded-md bg-white/[.06] px-3 text-[11px] text-white/60 sm:h-7 sm:text-[12px]">
              <span className="min-w-0 truncate">{address}</span>
            </div>
            <span className="hidden rounded-full border border-solid border-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[.12em] text-white/55 sm:inline">Sample data</span>
            {expanded
              ? <button ref={closeButton} type="button" className={`${chromeButton} size-9`} onClick={() => setExpanded(false)} aria-label="Close full screen"><Shrink size={14}/></button>
              : <button type="button" className={`${chromeButton} size-7`} onClick={() => setExpanded(true)} aria-label="Open full screen"><Expand size={13}/></button>}
          </div>
          <div ref={frame} className="relative overflow-hidden bg-white" style={{ '--demo-accent': accent, height: scale ? appHeight * scale : undefined, aspectRatio: scale ? undefined : `${width} / ${height}` } as CSSProperties}>
            <div ref={app} key={run} data-stage-app="" className="absolute left-0 top-0 origin-top-left [&_:is(button,input,textarea,select)]:[font-family:inherit]" style={{ width: appWidth, height: appHeight, transform: `scale(${scale || 1})`, visibility: scale ? 'visible' : 'hidden' }}>
              <StageLayout.Provider value={layout}>{children}</StageLayout.Provider>
            </div>
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-50">
              {narrated && <span className="absolute inset-0 transition-opacity motion-reduce:transition-none" style={{ opacity: spotOn ? 1 : 0, transitionDuration: `${DUR.base}ms`, '--spot-ms': spot.jump ? '0ms' : `${DUR.enter}ms` } as CSSProperties}>
                {/* The dim with a hole: a 100px box scaled to the subject, so it moves on the compositor. */}
                <span className={`absolute left-0 top-0 size-[100px] origin-top-left shadow-[0_0_0_9999px_rgba(6,10,16,.28)] ${spotMotion}`}
                  style={{ transform: `${at(spot.x, spot.y)} scale(${Math.max(.01, spot.w / 100)}, ${Math.max(.01, spot.h / 100)})` }}/>
                {/* Corner marks in the site's ink, with a paper edge so they read on dark and light apps alike. */}
                {CORNERS.map(([edges, right, bottom]) => <span key={edges} className={`absolute left-0 top-0 size-[14px] border-0 border-solid border-accent [filter:drop-shadow(0_0_1px_var(--bg))_drop-shadow(0_0_1px_var(--bg))] ${edges} ${spotMotion}`}
                  style={{ transform: at(spot.x + right * (spot.w - MARK), spot.y + bottom * (spot.h - MARK)) }}/>)}
              </span>}
              {rings.map(ring => <span key={ring.id} className="absolute size-10 animate-click-ring rounded-full border-2 border-solid border-accent bg-[color-mix(in_srgb,var(--accent)_20%,transparent)] motion-reduce:animate-none" style={{ left: ring.x, top: ring.y }}/>)}
              <svg width="26" height="28" viewBox="0 0 18 24" className="absolute left-0 top-0 drop-shadow-[0_3px_6px_rgba(0,0,0,.35)]"
                style={{ transform: `translate(${pointer.x - 3}px, ${pointer.y - 2}px) scale(${pointer.down ? .85 : 1})`, opacity: pointer.visible ? 1 : 0, transition: `transform ${pointer.ms}ms cubic-bezier(.3,.7,.2,1), opacity .3s` }}>
                <path d={ARROW} fill="#0b1016" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round"/>
              </svg>
            </div>
          </div>
        </div>
        {captionBar}
      </div>
    </div>
  </div>;
}
