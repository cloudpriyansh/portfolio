'use client';

// SketchAPaw build flow (photo → style & scene → personalize → preview → format → review),
// rebuilt from the Hydrogen storefront's app/components/build/*. Styled portraits are
// pre-rendered samples revealed in the browser; nothing is uploaded, generated or charged.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ShoppingBag } from 'lucide-react';
import { useStageLayout, useStagePaused } from '../../stage/stage';
import { IMG, PREMIUM_PRICE, SAMPLES, STEPS, backgroundOf, checkPhoto, money, productOf, styleOf,
  type BackgroundId, type FontId, type FrameId, type Order, type PetType, type Placement, type ProductId, type RoomId, type SampleId, type SizeId, type StepId, type StyleId } from './engine';
import { Portrait } from './portrait';
import { FormatPreview, FormatStep, POPPINS, PersonalizeStep, PhotoStep, PreviewStep, ReviewStep, StyleStep, backBtn, backIconBtn, continueBtn, ring } from './steps';
import { fastForward } from '../../stage/autopilot';

const reduced = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');
const ORDER: StepId[] = ['photo', 'style', 'personalize', 'preview', 'format', 'review'];

/** Timers that hold while the walkthrough is paused and carry on from where they stopped. */
function usePausableTimers(paused: boolean) {
  type Task = { fn: () => void; left: number; due: number; handle?: number };
  const tasks = useRef(new Map<number, Task>());
  const held = useRef(paused);
  const seq = useRef(0);
  const arm = useCallback((id: number, task: Task) => {
    task.due = performance.now() + task.left;
    task.handle = window.setTimeout(() => { tasks.current.delete(id); task.fn(); }, task.left);
  }, []);
  useEffect(() => {
    held.current = paused;
    tasks.current.forEach((task, id) => {
      if (paused && task.handle !== undefined) { clearTimeout(task.handle); task.handle = undefined; task.left = Math.max(0, task.due - performance.now()); }
      else if (!paused && task.handle === undefined) arm(id, task);
    });
  }, [paused, arm]);
  const later = useCallback((ms: number, fn: () => void) => {
    const id = ++seq.current, task: Task = { fn, left: ms, due: 0 };
    tasks.current.set(id, task);
    if (!held.current) arm(id, task);
    return id;
  }, [arm]);
  const cancel = useCallback((id: number | undefined) => {
    const task = id === undefined ? undefined : tasks.current.get(id);
    if (task?.handle !== undefined) clearTimeout(task.handle);
    if (id !== undefined) tasks.current.delete(id);
  }, []);
  const clear = useCallback(() => { tasks.current.forEach(task => { if (task.handle !== undefined) clearTimeout(task.handle); }); tasks.current.clear(); }, []);
  useEffect(() => clear, [clear]);
  return { later, cancel, clear, held };
}

export default function SketchAPawApp() {
  const { compact } = useStageLayout();
  const paused = useStagePaused();
  // Photo checks and the style reveal run on timers that hold while the walkthrough is paused.
  const { later, cancel, clear: clearTimers, held } = usePausableTimers(paused);
  const checkTimers = useRef<number[]>([]);
  const revealTimer = useRef<number | undefined>(undefined);
  const progressTimer = useRef<number | undefined>(undefined);
  const toastTimer = useRef<number | undefined>(undefined);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => () => { window.clearInterval(progressTimer.current); window.clearTimeout(toastTimer.current); }, []);

  const [step, setStep] = useState<StepId>('photo');
  const [reached, setReached] = useState(0);
  const [petType, setPetTypeState] = useState<PetType>('dog');
  const [sample, setSample] = useState<SampleId | null>(null);
  const [shown, setShown] = useState(0);
  const [uploadNote, setUploadNote] = useState(false);
  const [styleId, setStyleId] = useState<StyleId | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [background, setBackground] = useState<BackgroundId>('classic-white');
  const [name, setName] = useState('');
  const [placement, setPlacement] = useState<Placement>('bottom');
  const [font, setFont] = useState<FontId>('elegant');
  const [progress, setProgress] = useState(0);
  const [doneSig, setDoneSig] = useState('');
  const [productId, setProductId] = useState<ProductId>('canvas');
  const [size, setSize] = useState<SizeId>('medium');
  const [frame, setFrame] = useState<FrameId>('black');
  const [view, setView] = useState<'art' | 'room'>('art');
  const [room, setRoom] = useState<RoomId>('living');
  const [cart, setCart] = useState<Order[]>([]);
  const [toast, setToast] = useState('');
  const main = useRef<HTMLDivElement>(null);

  const photo = SAMPLES.find(item => item.id === sample) ?? null;
  const checks = photo ? checkPhoto(photo, petType) : [];
  const photoOk = !!photo && shown >= checks.length && checks.every(check => check.ok);
  const style = styleOf(styleId);
  const scene = backgroundOf(background);
  const product = productOf(productId);
  const extra = scene.premium ? PREMIUM_PRICE : 0;
  const sig = `${styleId}|${background}|${name.trim()}|${placement}|${font}`;
  const previewReady = progress >= 100 && doneSig === sig;
  const index = ORDER.indexOf(step);

  const notify = (text: string) => { setToast(text); window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(''), 2600); };

  // Each step starts at the top of its own scroll area (never the page).
  useEffect(() => { if (main.current) main.current.scrollTop = 0; setScrolled(false); }, [step]);

  const runChecks = useCallback(() => {
    checkTimers.current.forEach(cancel); checkTimers.current = [];
    if (reduced()) { setShown(4); return; }
    setShown(0);
    checkTimers.current = [0, 1, 2, 3].map(i => later(280 + i * 200, () => setShown(i + 1)));
  }, [cancel, later]);
  const chooseSample = (id: SampleId) => {
    setSample(id); setUploadNote(false); runChecks();
    // Bring the check results into view inside the app's own scroll area.
    later(60, () => { const box = main.current; if (box) box.scrollTo({ top: box.scrollHeight, behavior: reduced() ? 'auto' : 'smooth' }); });
  };
  const setPetType = (pet: PetType) => { setPetTypeState(pet); if (sample) runChecks(); };

  const pickStyle = (id: StyleId) => {
    setStyleId(id);
    cancel(revealTimer.current);
    if (reduced()) { setRevealing(false); return; }
    setRevealing(true);
    revealTimer.current = later(800, () => setRevealing(false));
  };

  // Preview "generation": a progress run over the pre-rendered sample, re-run when a choice changes.
  useEffect(() => {
    if (step !== 'preview' || doneSig === sig) return;
    window.clearInterval(progressTimer.current);
    if (reduced()) { setProgress(100); setDoneSig(sig); return; }
    setProgress(0);
    let value = 0, tick = 0;
    progressTimer.current = window.setInterval(() => {
      if (held.current) return; // paused walkthrough: the progress holds where it is
      tick += 1; value = Math.min(100, value + 4 + ((tick * 7) % 5));
      setProgress(value);
      if (value >= 100) { window.clearInterval(progressTimer.current); setDoneSig(sig); }
    }, 80);
    return () => window.clearInterval(progressTimer.current);
  }, [step, sig, doneSig, held]);

  const go = (next: StepId) => { setStep(next); setReached(r => Math.max(r, ORDER.indexOf(next))); };
  const canContinue = step === 'photo' ? photoOk : step === 'style' ? !!style && !revealing : step === 'preview' ? previewReady : true;
  const order: Order | null = style ? { style, background: scene, name, placement, font, product, size, frame } : null;
  const addToCart = () => { if (!order) return; setCart(list => [...list, order]); go('review'); notify('Added to cart'); };
  const next = () => {
    if (step === 'format') return addToCart();
    const following = ORDER[index + 1];
    if (following) go(following);
  };
  const back = () => { const previous = ORDER[index - 1]; if (previous) setStep(previous); };
  const restart = () => {
    clearTimers(); setStep('photo'); setReached(0); setSample(null); setShown(0); setStyleId(null); setBackground('classic-white');
    setName(''); setPlacement('bottom'); setFont('elegant'); setProgress(0); setDoneSig(''); setProductId('canvas'); setSize('medium'); setFrame('black'); setView('art');
  };
  const openCart = () => { if (cart.length) setStep('review'); else notify('Your cart is empty'); };
  const stepEnabled = (i: number) => i <= reached && (i === 0 || photoOk) && (i <= 1 || !!style);

  const portrait = (loading = false, demo?: string) => <Portrait style={step === 'photo' ? null : style} background={background} name={name} placement={placement} font={font}
    loading={loading} loadingLabel={step === 'preview' ? 'Crafting your preview…' : `Loading the ${style?.name ?? ''} sample…`} demo={demo}/>;
  const styleLoading = revealing && step === 'style';
  const livePortrait = portrait(styleLoading || (step === 'preview' && !previewReady), !styleLoading && style && step === 'style' ? 'style-ready' : undefined);
  const formatPreview = (width: number) => <FormatPreview view={view} setView={setView} room={room} setRoom={setRoom} productId={productId} size={size} frame={frame} physical={product.physical}
    portrait={<Portrait style={style} background={background} name={name} placement={placement} font={font}/>} width={width}/>;

  const content = <>
    {step === 'photo' && <PhotoStep compact={compact} petType={petType} setPetType={setPetType} sample={sample} chooseSample={chooseSample} checks={checks} shown={shown} uploadNote={uploadNote} onBrowse={() => setUploadNote(true)}/>}
    {step === 'style' && <StyleStep compact={compact} styleId={styleId} pickStyle={pickStyle} background={background} pickBackground={setBackground}/>}
    {step === 'personalize' && <PersonalizeStep compact={compact} name={name} setName={setName} placement={placement} setPlacement={setPlacement} font={font} setFont={setFont}/>}
    {step === 'preview' && style && <PreviewStep compact={compact} progress={doneSig === sig ? 100 : progress} order={{ style, background: scene, name, placement }}
      portrait={compact ? <div className="mx-auto w-[190px] overflow-hidden rounded-[10px] shadow-[0_12px_28px_rgba(35,24,39,.16)]">{livePortrait}</div> : undefined}
      result={compact ? undefined : portrait(!previewReady)}/>}
    {step === 'format' && <FormatStep compact={compact} productId={productId} setProductId={id => { setProductId(id); if (!productOf(id).physical) setView('art'); }} size={size} setSize={setSize} frame={frame} setFrame={setFrame} extra={extra}
      preview={compact ? formatPreview(240) : undefined}/>}
    {step === 'review' && <ReviewStep compact={compact} cart={cart} onEdit={() => setStep('format')} onRemove={i => setCart(list => list.filter((_, n) => n !== i))} onRestart={restart}/>}
  </>;

  const primaryLabel = step === 'preview' ? (previewReady ? 'Approve preview' : 'Crafting preview…') : step === 'format' ? `Add to cart · ${money(product.prices[size] + extra)}` : 'Continue';
  const primaryDemo = step === 'preview' ? 'approve' : step === 'format' ? 'add-to-cart' : 'continue';
  const actions = step === 'review'
    ? <div className={`flex gap-3 ${compact ? '' : 'justify-between'}`}>
      <button type="button" onClick={() => setStep('format')} aria-label={compact ? 'Back to format' : undefined} className={compact ? backIconBtn : backBtn} disabled={!style}><ArrowLeft size={18}/>{compact ? '' : 'Back to format'}</button>
      <button type="button" onClick={restart} className={`${continueBtn} ${compact ? 'flex-1' : ''}`}>Start another portrait</button>
    </div>
    : <div className={`flex gap-3 ${compact ? '' : 'justify-between'}`}>
      {index > 0 ? <button type="button" onClick={back} aria-label="Back" className={compact ? backIconBtn : backBtn}><ArrowLeft size={compact ? 18 : 16}/>{compact ? '' : 'Back'}</button> : !compact && <span/>}
      <button type="button" data-demo={primaryDemo} onClick={next} disabled={!canContinue} className={`${continueBtn} ${compact ? 'flex-1' : 'min-w-[180px]'}`}>{primaryLabel}</button>
    </div>;

  const summary = <dl className="m-0 mt-5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-[10px] border border-solid border-[#EFE6F4] bg-white p-4 text-[13px]">
    <dt className="text-[#8d8b90]">Style</dt><dd className="m-0 truncate text-right text-[#231827]">{style?.name ?? '—'}</dd>
    <dt className="text-[#8d8b90]">Scene</dt><dd className="m-0 truncate text-right text-[#231827]">{scene.name}{scene.premium ? ` (+$${PREMIUM_PRICE})` : ''}</dd>
    <dt className="text-[#8d8b90]">Name</dt><dd className="m-0 truncate text-right text-[#231827]">{name.trim() && placement !== 'none' ? name.trim() : '—'}</dd>
    {step === 'format' && <><dt className="text-[#8d8b90]">Total</dt><dd className="m-0 text-right font-semibold text-[#231827]">{money(product.prices[size] + extra)}</dd></>}
  </dl>;

  const aside = step === 'format' ? <>
    <p className="text-[13px] font-semibold uppercase tracking-[.5px] text-[#9D6BC4]">Live preview</p>
    <div className="mt-4">{formatPreview(300)}</div>
    {summary}
  </> : <>
    <p className="text-[13px] font-semibold uppercase tracking-[.5px] text-[#9D6BC4]">{step === 'photo' ? 'Your photo' : 'Live preview'}</p>
    {step === 'photo' && sample === 'snapshot'
      ? <div className="mx-auto mt-4 grid aspect-[2/3] w-[270px] place-items-center rounded-[10px] border-2 border-dashed border-[#E3CFEF] bg-[#F6EEFA]">
        {/* 180 × 240: shown small and soft, the way a low-resolution photo would print. */}
        <img src={`${IMG}/puppy-photo.webp`} alt="Sample pet photo at 180 × 240 pixels" width={420} height={560} className="aspect-[3/4] h-auto w-[38%] rounded-[3px] object-cover opacity-90 blur-[1.2px] contrast-[.9] saturate-[.65] shadow-[0_4px_10px_rgba(35,24,39,.18)]"/>
      </div>
      : <div className="mx-auto mt-4 w-[270px] overflow-hidden rounded-[10px] shadow-[0_16px_36px_rgba(35,24,39,.16)]">{livePortrait}</div>}
    <p className="mt-3 text-center text-[12px] text-[#8d8b90]">{step === 'photo' ? (photo ? `${photo.file} · ${photo.width} × ${photo.height}` : 'Sample photo shown until you pick one') : 'Pre-rendered sample, not a live generation'}</p>
    {step !== 'photo' && summary}
  </>;

  // On phones the live preview rides along at the top of the scroll area while choices change below it.
  const compactPreview = (step === 'style' || step === 'personalize') && <div className="sticky -top-4 z-10 -mx-4 -mt-4 mb-4 bg-white/95 px-4 pb-2.5 pt-3 backdrop-blur-sm">
    <div className="flex items-center gap-3 rounded-[12px] border border-solid border-[#EFE6F4] bg-[#FBF8FC] p-2">
    <div className="w-[64px] shrink-0 overflow-hidden rounded-[6px]">{livePortrait}</div>
    <div className="min-w-0 text-[13px]">
      <p className="text-[12px] font-semibold uppercase tracking-[.5px] text-[#9D6BC4]">Live preview</p>
      <p className="mt-1 truncate text-[#231827]">{style?.name ?? 'Pick a style'} · {scene.name}</p>
      <p className="mt-0.5 text-[12px] text-[#8d8b90]">Pre-rendered sample{extra ? ` · +$${extra} scene` : ''}</p>
    </div>
    </div>
  </div>;

  return <div className={`${POPPINS} relative flex h-full flex-col bg-white text-[#231827] [:where(&)_h3]:m-0 [:where(&)_h4]:m-0 [:where(&)_p]:m-0`}>
    <header className={`flex shrink-0 items-center justify-between gap-4 border-0 border-b border-solid border-[#EFE6F4] bg-white ${compact ? 'h-14 px-4' : 'h-16 px-8'}`}>
      <img src={`${IMG}/logo.svg`} alt="SketchAPaw" width={206} height={36} className={compact ? 'h-6 w-auto' : 'h-8 w-auto'}/>
      {!compact && step !== 'review' && <Stepper current={index} enabled={stepEnabled} onPick={i => setStep(ORDER[i])}/>}
      {!compact && step === 'review' && <span className="text-[14px] font-medium text-[#686769]">Review &amp; checkout</span>}
      <button type="button" onClick={openCart} aria-label={`Cart, ${cart.length} item${cart.length === 1 ? '' : 's'}`} className={`relative grid size-10 cursor-pointer place-items-center rounded-full border border-solid border-[#EFE6F4] bg-white text-[#231827] hover:border-[#B784D7] ${ring}`}>
        <ShoppingBag size={18}/>{cart.length > 0 && <span key={cart.length} className="absolute -right-1 -top-1 grid size-[18px] animate-demo-pop place-items-center rounded-full bg-[#9D6BC4] text-[11px] font-semibold text-white">{cart.length}</span>}
      </button>
    </header>
    {compact && step !== 'review' && <div className={`relative z-20 shrink-0 border-0 border-b border-solid border-[#EFE6F4] bg-white px-4 pb-3 pt-3 transition-shadow duration-200 ${scrolled ? 'shadow-[0_8px_14px_-10px_rgba(35,24,39,.3)]' : ''}`}>
      <div className="flex items-center justify-between text-[12px]"><span className="font-semibold text-[#9D6BC4]">Step {index + 1} of 5</span><span className="text-[#686769]">{STEPS[index]?.label}</span></div>
      <div className="mt-1.5 grid grid-cols-5 gap-1">{STEPS.map((item, i) => <button key={item.id} type="button" aria-label={`Go to ${item.label}`} disabled={!stepEnabled(i) || i === index} onClick={() => setStep(ORDER[i])}
        className={`h-1.5 cursor-pointer rounded-full border-0 p-0 disabled:cursor-default ${i <= index ? 'bg-[#9D6BC4]' : i <= reached ? 'bg-[#DDBBEF]' : 'bg-[#EAE9EE]'}`}/>)}</div>
    </div>}
    <div className="flex min-h-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        <div ref={main} onScroll={compact ? event => { const top = event.currentTarget.scrollTop > 2; if (top !== scrolled) setScrolled(top); } : undefined} className={`min-h-0 flex-1 overflow-y-auto ${compact ? 'px-4 pb-6 pt-4' : 'px-10 pb-10 pt-8'}`}>
          {compact && compactPreview}
          <div className={step === 'review' && !compact ? 'mx-auto max-w-[940px]' : ''}>{content}</div>
        </div>
        <div className={`shrink-0 border-0 border-t border-solid border-[#EFE6F4] bg-white ${compact ? 'px-4 py-3' : 'px-10 py-4'}`}>{actions}</div>
      </div>
      {!compact && step !== 'review' && <aside className="w-[372px] shrink-0 overflow-y-auto border-0 border-l border-solid border-[#EFE6F4] bg-[#FBF8FC] p-7" aria-label="Live preview">{aside}</aside>}
    </div>
    {toast && <div role="status" className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 animate-demo-in rounded-full bg-[#231827] px-4 py-2 text-[13px] font-medium text-white shadow-[0_10px_30px_rgba(35,24,39,.3)] ${compact ? 'bottom-[76px]' : 'bottom-[92px]'}`}>
      <span className="inline-flex items-center gap-2"><Check size={14}/>{toast}</span></div>}
  </div>;
}

function Stepper({ current, enabled, onPick }: { current: number; enabled: (i: number) => boolean; onPick: (i: number) => void }) {
  return <ol className="m-0 flex list-none items-center gap-2 p-0" aria-label="Build steps">
    {STEPS.map((item, i) => {
      const done = i < current, active = i === current;
      return <li key={item.id} className="flex items-center gap-2">
        {i > 0 && <span className={`h-px w-6 ${i <= current ? 'bg-[#B784D7]' : 'bg-[#E1DCE5]'}`} aria-hidden="true"/>}
        <button type="button" onClick={() => onPick(i)} disabled={active || !enabled(i)} aria-current={active ? 'step' : undefined}
          className={`flex cursor-pointer items-center gap-2 rounded-full border-0 bg-transparent px-1.5 py-1 text-[13px] disabled:cursor-default ${ring} ${active ? 'font-semibold text-[#231827]' : done ? 'text-[#686769] hover:text-[#231827]' : 'text-[#a3a1a6]'}`}>
          <span className={`grid size-6 place-items-center rounded-full border-[1.5px] border-solid text-[12px] font-semibold ${done ? 'border-[#9D6BC4] bg-[#9D6BC4] text-white' : active ? 'border-[#9D6BC4] text-[#9D6BC4]' : 'border-[#CACACA] text-[#a3a1a6]'}`}>{done ? <Check size={13} strokeWidth={3}/> : i + 1}</span>
          {item.label}
        </button>
      </li>;
    })}
  </ol>;
}

