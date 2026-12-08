'use client';

// Step screens of the SketchAPaw build flow, styled after app/components/build/*.
import type { ReactNode } from 'react';
import { AlertCircle, Check, ImageUp, Lock, Pencil, Trash2, X } from 'lucide-react';
import { BACKGROUNDS, FONTS, FRAMES, IMG, PET_TYPES, PLACEMENTS, PREMIUM_PRICE, PRODUCTS, ROOMS, SAMPLES, SIZES, STYLES, backgroundOf, money, orderLines, orderTotal, productOf, sizeOf, styleOf,
  type BackgroundId, type Check as PhotoCheck, type FontId, type FrameId, type Order, type PetType, type Placement, type ProductId, type RoomId, type SampleId, type SizeId, type StyleId } from './engine';
import { Formatted, Portrait, RoomView } from './portrait';

export const POPPINS = "font-['Poppins','Segoe_UI',system-ui,sans-serif]";
export const PLAYFAIR = "font-['Playfair_Display',Georgia,'Times_New_Roman',serif]";
export const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9D6BC4]';
export const continueBtn = `inline-flex h-11 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border-0 bg-[#9D6BC4] px-5 text-[15px] font-medium text-white transition hover:bg-[#B784D7] hover:shadow-[0_16px_28px_rgba(75,49,95,0.18)] disabled:cursor-not-allowed disabled:bg-[#dccbe8] disabled:shadow-none ${ring}`;
const backBase = `inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-solid border-[#CACACA] bg-white text-[15px] font-medium text-[#111111] transition hover:border-[#B784D7] ${ring}`;
export const backBtn = `${backBase} px-5`;
/** Phone: a square icon-only Back button (its own padding, so the arrow is never squeezed). */
export const backIconBtn = `${backBase} w-11 px-0`;
const option = (selected: boolean) => `cursor-pointer rounded-md border-[1.5px] border-solid font-medium transition ${ring} ${selected ? 'border-[#B784D7] bg-[#F8EDFF] text-[#231827]' : 'border-[#E8E5EC] bg-white text-[#686769] hover:border-[#DDBBEF]'}`;
const subhead = 'text-[15px] font-semibold text-[#231827]';

export function StepHeader({ label, title, accent, text, compact }: { label: string; title: string; accent: string; text: string; compact: boolean }) {
  return <header>
    <p className={`font-semibold uppercase tracking-[.5px] text-[#9D6BC4] ${compact ? 'text-[12px]' : 'text-[13px]'}`}>{label}</p>
    <h3 className={`${PLAYFAIR} mt-1.5 font-bold leading-[1.15] text-[#231827] ${compact ? 'text-[25px]' : 'text-[34px]'}`}>{title} <span className="text-[#9D6BC4]">{accent}</span></h3>
    <p className={`mt-2 text-[#686769] ${compact ? 'text-[14px]' : 'text-[15px]'}`}>{text}</p>
  </header>;
}

// ── Step 1 · Photo ────────────────────────────────────────────────────────────
type PhotoProps = {
  compact: boolean; petType: PetType; setPetType: (pet: PetType) => void; sample: SampleId | null; chooseSample: (id: SampleId) => void;
  checks: PhotoCheck[]; shown: number; uploadNote: boolean; onBrowse: () => void;
};
export function PhotoStep({ compact, petType, setPetType, sample, chooseSample, checks, shown, uploadNote, onBrowse }: PhotoProps) {
  const done = sample && shown >= checks.length;
  const failed = checks.find(c => !c.ok);
  return <div className="space-y-6">
    <StepHeader compact={compact} label="Step 1 of 5" title="Upload your" accent="pet's photo" text="A clear, well-lit photo works best. It is checked before any artwork job starts."/>
    <div>
      <h4 className={subhead}>What kind of pet?</h4>
      <div className="mt-2.5 grid grid-cols-4 gap-2" role="radiogroup" aria-label="Pet type">
        {PET_TYPES.map(pet => <button key={pet.id} type="button" role="radio" aria-checked={petType === pet.id} data-demo={`pet-${pet.id}`} onClick={() => setPetType(pet.id)} className={`h-11 text-[14px] ${option(petType === pet.id)}`}>{pet.label}</button>)}
      </div>
    </div>
    <div className={`rounded-[10px] border-2 border-dashed border-[#DDBBEF] bg-[#FBF8FC] text-center ${compact ? 'p-4' : 'p-6'}`}>
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-[#F8EDFF] text-[#9D6BC4]"><ImageUp size={20}/></span>
      <p className="mt-2.5 text-[15px] font-medium text-[#231827]">Drop your photo here</p>
      <p className="mt-1 text-[13px] text-[#686769]">JPEG or PNG · up to 10 MB · at least 256 px on each side</p>
      <button type="button" onClick={onBrowse} className={`mt-3 inline-flex h-9 cursor-pointer items-center rounded-md border border-solid border-[#CACACA] bg-white px-4 text-[14px] font-medium text-[#111111] hover:border-[#B784D7] ${ring}`}>Browse files</button>
      {uploadNote && <p className="mt-3 animate-demo-in text-[13px] text-[#9D6BC4]" role="status">Uploads are switched off in this preview, so no file leaves your device. Try a sample photo below.</p>}
    </div>
    <div>
      <h4 className={subhead}>Or try a sample photo</h4>
      <div className="mt-2.5 grid grid-cols-2 gap-3">
        {SAMPLES.map(item => <button key={item.id} type="button" data-demo={`sample-${item.id}`} onClick={() => chooseSample(item.id)} aria-pressed={sample === item.id}
          className={`flex items-center gap-3 p-2.5 text-left ${option(sample === item.id)}`}>
          <img src={item.image} alt="" width={420} height={560} className={`h-16 w-12 shrink-0 rounded object-cover ${item.id === 'snapshot' ? 'blur-[1.5px] saturate-[.7]' : ''}`}/>
          <span className="min-w-0"><span className="block truncate text-[14px] font-semibold text-[#231827]">{item.label}</span>
            <span className="block truncate text-[12px] font-normal text-[#686769]">{item.type} · {item.width} × {item.height}</span></span>
        </button>)}
      </div>
    </div>
    {sample && <div className="rounded-[10px] border border-solid border-[#EFE6F4] bg-white p-4">
      <h4 className="text-[14px] font-semibold text-[#231827]">Photo checks</h4>
      <ul className="m-0 mt-2.5 grid list-none grid-cols-1 gap-2 p-0">
        {checks.map((check, index) => <li key={check.label} className="flex items-center gap-2.5 text-[13.5px]">
          {index >= shown ? <span className="size-5 shrink-0 animate-spin rounded-full border-2 border-solid border-[#DDBBEF] border-t-transparent" aria-hidden="true"/>
            : <span className={`grid size-5 shrink-0 animate-demo-pop place-items-center rounded-full text-white ${check.ok ? 'bg-[#9D6BC4]' : 'bg-[#D64545]'}`}>{check.ok ? <Check size={12} strokeWidth={3}/> : <X size={12} strokeWidth={3}/>}</span>}
          <span className={`flex-1 ${index >= shown ? 'text-[#a3a1a6]' : 'text-[#231827]'}`}>{check.label}</span>
          {index < shown && <span className={`text-[12.5px] ${check.ok ? 'text-[#686769]' : 'font-medium text-[#B3261E]'}`}>{check.detail}</span>}
        </li>)}
      </ul>
      {done && (failed
        ? <p className="mt-3 flex animate-demo-in items-start gap-2 rounded-md border border-solid border-[#F5C2C2] bg-[#FFF4F4] p-3 text-[13px] text-[#B3261E]" role="alert"><AlertCircle size={16} className="mt-px shrink-0"/>
          {failed.label.startsWith('Pet') ? 'This photo shows a dog. Switch the pet type or choose another photo.' : 'This photo is too small to print well. Use one at least 256 px on each side.'}</p>
        : <p data-demo="photo-checked" className="mt-3 flex animate-demo-in items-center gap-2 rounded-md bg-[#F8EDFF] p-3 text-[13px] font-medium text-[#6f4596]"><Check size={16}/>Photo accepted. Ready for styling.</p>)}
    </div>}
  </div>;
}

// ── Step 2 · Style & scene ────────────────────────────────────────────────────
type StyleProps = { compact: boolean; styleId: StyleId | null; pickStyle: (id: StyleId) => void; background: BackgroundId; pickBackground: (id: BackgroundId) => void };
export function StyleStep({ compact, styleId, pickStyle, background, pickBackground }: StyleProps) {
  const style = styleOf(styleId);
  const scene = backgroundOf(background);
  return <div className="space-y-6">
    <div className="flex items-end justify-between gap-6">
      <StepHeader compact={compact} label="Step 2 of 5" title="Choose your" accent="style & scene" text="Pick an art style, then the background it sits on."/>
      {!compact && style && <PawTrail style={style} background={background}/>}
    </div>
    <section>
      <h4 className={subhead}>1. Art style</h4>
      <div className={`mt-3 grid ${compact ? 'grid-cols-3 gap-2.5' : 'grid-cols-4 gap-4'}`}>
        {STYLES.map(item => {
          const selected = item.id === styleId;
          return <button key={item.id} type="button" data-demo={`style-${item.id}`} onClick={() => pickStyle(item.id)} aria-pressed={selected}
            className={`relative aspect-[188/236] cursor-pointer overflow-hidden rounded-[10px] border-0 bg-white p-0 shadow-[1.05px_1.05px_10.48px_0px_#00000005] transition hover:-translate-y-0.5 ${ring} ${selected ? 'outline outline-2 outline-[#B784D7]' : 'outline outline-1 outline-[#E5E5E5]'}`}>
            <img src={`${IMG}/${item.card}.webp`} alt="" width={240} height={278} className="absolute inset-0 size-full object-cover" draggable={false}/>
            <span className={`absolute left-2 top-2 rounded-[6px] bg-white px-2 py-0.5 font-semibold text-[#111111] shadow-[0_4px_12px_rgba(45,34,55,0.10)] text-[12px]`}>{item.name}</span>
            {selected && <span className="absolute right-1.5 top-1.5 grid size-4 animate-demo-pop place-items-center rounded-full bg-[#b877dd] text-[10px] text-white" aria-hidden="true">✓</span>}
          </button>;
        })}
      </div>
    </section>
    <section>
      <h4 className={subhead}>2. Background</h4>
      {style && !style.cutout && <p className="mt-1.5 text-[13px] text-[#686769]">The {style.name} sample already has a painted backdrop, so this preview keeps it. Your scene choice still goes on the order.</p>}
      <div className={`mt-3 grid ${compact ? 'grid-cols-4 gap-2' : 'grid-cols-4 gap-4'}`}>
        {BACKGROUNDS.map(item => {
          const selected = item.id === background;
          return <button key={item.id} type="button" data-demo={`bg-${item.id}`} onClick={() => pickBackground(item.id)} aria-pressed={selected} className={`group cursor-pointer border-0 bg-transparent p-0 text-left ${ring}`}>
            <span className={`relative block overflow-hidden rounded-[10px] ${compact ? 'aspect-square' : 'aspect-[4/3]'} ${selected ? 'outline outline-2 outline-offset-2 outline-[#B784D7]' : 'outline outline-1 outline-[#E5E5E5]'}`}>
              {item.image ? <img src={`${IMG}/${item.image}.webp`} alt="" width={400} height={520} className="absolute inset-0 size-full object-cover transition group-hover:scale-105" draggable={false}/> : <span className="absolute inset-0" style={{ background: item.color }}/>}
              {item.premium && <img src={`${IMG}/addon.svg`} alt="" width={22} height={22} className="absolute bottom-1.5 left-1.5 size-[22px]"/>}
              {item.premium && !compact && <span className="absolute bottom-1.5 right-1.5 rounded-[5px] bg-white/95 px-1.5 text-[12px] font-semibold text-[#231827]">+${PREMIUM_PRICE}</span>}
              {selected && <span className="absolute right-1.5 top-1.5 grid size-4 animate-demo-pop place-items-center rounded-full bg-[#b877dd] text-[10px] text-white" aria-hidden="true">✓</span>}
            </span>
            <span className={`mt-1.5 block truncate text-[#231827] ${compact ? 'text-[12px]' : 'text-[13px]'} ${selected ? 'font-semibold' : ''}`}>{item.name}</span>
          </button>;
        })}
      </div>
      {scene.premium && <p data-demo="premium-note" className="mt-4 animate-demo-in rounded-md border border-solid border-[#EFEFEF] bg-[#FFF8E8] px-3.5 py-2.5 text-[13.5px] text-[#686769]">
        <strong className="font-semibold text-[#231827]">{scene.name}</strong> is a premium background - adds ${PREMIUM_PRICE} to your order.</p>}
    </section>
  </div>;
}

function PawTrail({ style, background }: { style: NonNullable<ReturnType<typeof styleOf>>; background: BackgroundId }) {
  const scene = backgroundOf(background);
  const dot = (content: ReactNode, caption: string) => <span className="flex min-w-0 flex-col items-center gap-1.5">
    <span className="grid size-14 place-items-center overflow-hidden rounded-full border-2 border-solid border-[#B784D7] bg-white shadow-[0_6px_14px_rgba(75,49,95,.12)]">{content}</span>
    <span className="max-w-[120px] truncate text-[12.5px] text-[#686769]">{caption}</span>
  </span>;
  return <div className="flex shrink-0 animate-demo-in items-start gap-3 pb-1" aria-label={`Selected: ${style.name} on ${scene.name}`}>
    {dot(<img src={`${IMG}/${style.card}.webp`} alt="" width={240} height={278} className="size-full object-cover"/>, style.name)}
    <span className="mt-[18px] flex gap-1" aria-hidden="true">{[0, 1, 2].map(i => <img key={i} src={`${IMG}/paw.svg`} alt="" width={16} height={16} className={`size-4 ${i % 2 ? 'translate-y-1' : ''}`}/>)}</span>
    {dot(scene.image ? <img src={`${IMG}/${scene.image}.webp`} alt="" width={400} height={520} className="size-full object-cover"/> : <span className="size-full shadow-[inset_0_0_0_1px_#EFE6F4]" style={{ background: scene.color }}/>, `${scene.name}${scene.premium ? ` (+$${PREMIUM_PRICE})` : ''}`)}
  </div>;
}

// ── Step 3 · Personalize ──────────────────────────────────────────────────────
type PersonalizeProps = { compact: boolean; name: string; setName: (name: string) => void; placement: Placement; setPlacement: (p: Placement) => void; font: FontId; setFont: (f: FontId) => void };
export function PersonalizeStep({ compact, name, setName, placement, setPlacement, font, setFont }: PersonalizeProps) {
  return <div className="space-y-6">
    <StepHeader compact={compact} label="Step 3 of 5" title="Make it" accent="personal" text="Add your pet's name and choose how it is lettered. You can skip this."/>
    <label className="grid min-w-0 gap-2.5 text-[15px] font-semibold text-[#111111]">Pet&apos;s Name
      <input data-demo="pet-name" value={name} maxLength={16} onChange={event => setName(event.target.value.replace(/[^\p{L}\p{N} '&.-]/gu, ''))} placeholder="e.g. Max" autoComplete="off"
        className={`min-h-[52px] w-full rounded-[8px] border border-solid border-[#E8E5EC] bg-white px-4 text-[15px] font-normal text-[#111111] outline-none transition placeholder:text-[#A2A2A2] focus:border-[#B784D7] focus:shadow-[0_0_0_3px_rgba(183,132,215,.18)]`}/>
    </label>
    <div>
      <h4 className={subhead}>Name placement</h4>
      <div className="mt-2.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Name placement">
        {PLACEMENTS.map(item => <button key={item.id} type="button" role="radio" aria-checked={placement === item.id} data-demo={`place-${item.id}`} onClick={() => setPlacement(item.id)} className={`h-11 text-[14px] ${option(placement === item.id)}`}>{item.label}</button>)}
      </div>
    </div>
    <div>
      <h4 className={subhead}>Font style</h4>
      <div className={`mt-2.5 grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-4'}`} role="radiogroup" aria-label="Font style">
        {FONTS.map(item => <button key={item.id} type="button" role="radio" aria-checked={font === item.id} data-demo={`font-${item.id}`} onClick={() => setFont(item.id)} disabled={placement === 'none'}
          className={`flex h-[74px] flex-col items-center justify-center gap-1 px-2 disabled:cursor-not-allowed disabled:opacity-50 ${option(font === item.id)}`}>
          <span className={`max-w-full truncate text-[20px] leading-tight text-[#231827] ${item.className}`}>{name.trim() || 'Max'}</span>
          <span className="text-[12px] font-normal text-[#686769]">{item.label}</span>
        </button>)}
      </div>
    </div>
  </div>;
}

// ── Step 4 · Preview ──────────────────────────────────────────────────────────
type PreviewProps = { compact: boolean; progress: number; order: Pick<Order, 'style' | 'background' | 'name' | 'placement'>; portrait?: ReactNode; result?: ReactNode };
export function PreviewStep({ compact, progress, order, portrait, result }: PreviewProps) {
  const ready = progress >= 100;
  const stages = [
    { label: 'Photo checks passed', at: 0 },
    { label: `Applying the ${order.style.name} style`, at: 35 },
    { label: `Composing the ${order.background.name} scene`, at: 70 },
    ...(order.name.trim() && order.placement !== 'none' ? [{ label: `Lettering “${order.name.trim()}”`, at: 90 }] : []),
  ];
  return <div className="space-y-6">
    <StepHeader compact={compact} label={ready ? 'Preview ready' : 'Preview in progress'} title="Your preview is" accent={ready ? 'ready' : 'on its way'} text={ready ? 'Approve it to choose a format, or go back and change anything.' : 'Great things take a little time.'}/>
    {portrait}
    <div className="rounded-[12px] border border-solid border-[#EFE6F4] bg-white p-5 shadow-[0_10px_30px_rgba(75,49,95,.06)]">
      <div className="flex items-center justify-between gap-3">
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-medium ${ready ? 'bg-[#EAF7EE] text-[#2f7a46]' : 'bg-[#F9EFFF] text-[#9D6BC4]'}`}>
          {ready ? <Check size={14}/> : <span className="size-3 animate-spin rounded-full border-2 border-solid border-current border-t-transparent" aria-hidden="true"/>}{ready ? 'Preview ready' : 'Crafting...'}</span>
        <span data-demo={ready ? 'preview-ready' : undefined} className={`${PLAYFAIR} text-[40px] font-bold leading-none text-[#B784D7] tabular-nums`}>{Math.round(progress)}%</span>
      </div>
      <div className="mt-4 h-3 overflow-hidden rounded-full bg-[#EAE9EE]" role="progressbar" aria-label="Preview progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <div className="h-full rounded-full bg-[linear-gradient(90deg,#B784D7,#DDBBEF,#B784D7)] transition-[width] duration-150" style={{ width: `${progress}%` }}/>
      </div>
      <ul className="m-0 mt-4 grid list-none grid-cols-1 gap-2 p-0">
        {stages.map(stage => { const done = progress >= Math.min(100, stage.at + 30) || ready; const active = !done && progress >= stage.at;
          return <li key={stage.label} className={`flex items-center gap-2.5 text-[13.5px] ${done ? 'text-[#231827]' : active ? 'text-[#9D6BC4]' : 'text-[#a3a1a6]'}`}>
            {done ? <span className="grid size-5 place-items-center rounded-full bg-[#9D6BC4] text-white"><Check size={12} strokeWidth={3}/></span>
              : <span className={`size-5 rounded-full border-2 border-solid ${active ? 'animate-spin border-[#B784D7] border-t-transparent' : 'border-[#E8E5EC]'}`} aria-hidden="true"/>}{stage.label}</li>; })}
      </ul>
      <p className="mt-4 border-0 border-t border-solid border-[#F1ECF4] pt-3 text-[12.5px] leading-snug text-[#8d8b90]">In SketchAPaw this step starts a generation job once the photo checks pass. In this preview, a pre-rendered sample stands in for the result.</p>
    </div>
    {result && <figure className="m-0 flex items-center gap-5 rounded-[12px] bg-[#FBF8FC] px-6 py-4">
      <span className="flex w-[96px] shrink-0 flex-col items-center gap-1.5">
        <img src={`${IMG}/puppy-photo.webp`} alt="Your sample photo" width={420} height={560} className="aspect-[2/3] h-auto w-full rounded-[8px] object-cover shadow-[0_8px_20px_rgba(35,24,39,.12)]"/>
        <span className="text-[12.5px] text-[#686769]">Your photo</span>
      </span>
      <span className="flex shrink-0 flex-col items-center gap-1 text-[#B784D7]" aria-hidden="true"><img src={`${IMG}/paw.svg`} alt="" width={20} height={20} className="size-5"/><span className="text-[22px] leading-none">→</span></span>
      <span className="flex w-[96px] shrink-0 flex-col items-center gap-1.5">
        <span className="block w-full overflow-hidden rounded-[8px] shadow-[0_8px_20px_rgba(35,24,39,.16)]">{result}</span>
        <span className="text-[12.5px] font-medium text-[#231827]">{ready ? 'Your preview' : 'Crafting…'}</span>
      </span>
      <figcaption className="min-w-0 flex-1 text-[14px] leading-relaxed text-[#686769]">
        <span className="block font-semibold text-[#231827]">{order.style.name} on {order.background.name}</span>
        {order.name.trim() && order.placement !== 'none' ? `Lettered “${order.name.trim()}” at the ${order.placement}.` : 'No name on the artwork.'}
        <span className="mt-1.5 block text-[13px] text-[#8d8b90]">Next, pick a print, canvas or digital file. Nothing is charged here.</span>
      </figcaption>
    </figure>}
  </div>;
}

// ── Step 5 · Format ───────────────────────────────────────────────────────────
type FormatProps = { compact: boolean; productId: ProductId; setProductId: (id: ProductId) => void; size: SizeId; setSize: (s: SizeId) => void; frame: FrameId; setFrame: (f: FrameId) => void; extra: number; preview?: ReactNode };
export function FormatStep({ compact, productId, setProductId, size, setSize, frame, setFrame, extra, preview }: FormatProps) {
  const product = productOf(productId);
  return <div className="space-y-6">
    <StepHeader compact={compact} label="Step 5 of 5" title="Choose your" accent="format" text="Pick how you want to keep it. Prices shown are sample prices."/>
    {preview}
    <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'grid-cols-2'}`} role="radiogroup" aria-label="Format">
      {PRODUCTS.map(item => { const selected = item.id === productId;
        return <button key={item.id} type="button" role="radio" aria-checked={selected} data-demo={`format-${item.id}`} onClick={() => setProductId(item.id)}
          className={`grid min-h-[98px] cursor-pointer content-start gap-1 rounded-[6px] border-[1.5px] border-solid bg-white text-left transition ${ring} ${compact ? 'p-3' : 'p-4'} ${selected ? 'border-[#B784D7] bg-[#FDFAFE]' : 'border-[#E8E5EC] hover:border-[#DDBBEF]'}`}>
          <span className="flex items-start justify-between gap-2">
            <span className={`font-semibold leading-tight text-[#231827] ${compact ? 'text-[15px]' : 'text-[19px]'}`}>{item.name}</span>
            <span className={`mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border-[1.5px] border-solid ${selected ? 'border-[#B784D7]' : 'border-[#CACACA]'}`}>{selected && <span className="size-2.5 rounded-full bg-[#B784D7]"/>}</span>
          </span>
          <span className="text-[12.5px] leading-snug text-[#686769]">{item.blurb}</span>
          <span className="text-[13px] font-medium text-[#9D6BC4]">{item.physical ? 'from ' : ''}{money(item.prices.small)}</span>
        </button>; })}
    </div>
    {product.physical && <div>
      <h4 className={subhead}>Size <span className="font-normal text-[#686769]">(inches)</span></h4>
      <div className="mt-2.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Size">
        {SIZES.map(item => <button key={item.id} type="button" role="radio" aria-checked={size === item.id} data-demo={`size-${item.id}`} onClick={() => setSize(item.id)} className={`flex flex-col items-center justify-center gap-0.5 py-2.5 ${option(size === item.id)}`}>
          <span className="text-[14px] font-semibold text-[#231827]">{item.inches}</span>
          <span className="text-[12px] font-normal">{item.label} · {money(product.prices[item.id])}</span>
        </button>)}
      </div>
    </div>}
    {product.framed && <div>
      <h4 className={subhead}>Frame colour</h4>
      <div className="mt-2.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Frame colour">
        {FRAMES.map(item => <button key={item.id} type="button" role="radio" aria-checked={frame === item.id} data-demo={`frame-${item.id}`} onClick={() => setFrame(item.id)} className={`flex h-10 items-center gap-2 px-3 text-[13px] ${option(frame === item.id)}`}>
          <span className="size-5 rounded-full border border-solid border-black/10" style={{ background: `linear-gradient(135deg, ${item.color}, ${item.edge})` }}/>{item.label}</button>)}
      </div>
    </div>}
    <div className="flex items-baseline justify-between rounded-md bg-[#FBF8FC] px-4 py-3 text-[14px] text-[#686769]">
      <span>{product.name}{product.physical ? ` · ${sizeOf(size).inches} in` : ''}{extra ? ` + premium scene $${extra}` : ''}</span>
      <span className="text-[18px] font-semibold text-[#231827]">{money(product.prices[size] + extra)}</span>
    </div>
  </div>;
}

/** Artwork / On your wall toggle with the formatted portrait. */
export function FormatPreview({ view, setView, room, setRoom, productId, size, frame, physical, portrait, width }: {
  view: 'art' | 'room'; setView: (v: 'art' | 'room') => void; room: RoomId; setRoom: (r: RoomId) => void; productId: ProductId; size: SizeId; frame: FrameId; physical: boolean; portrait: ReactNode; width: number;
}) {
  const product = productOf(productId);
  const wall = view === 'room' && physical;
  return <div className="flex flex-col items-center gap-3">
    <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-[#F1EAF5] p-1" role="tablist" aria-label="Preview view">
      {([['art', 'Artwork'], ['room', 'On your wall']] as const).map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={view === id} data-demo={`view-${id}`} disabled={id === 'room' && !physical} onClick={() => setView(id)}
        className={`h-8 cursor-pointer rounded-md border-0 text-[13px] font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${ring} ${view === id ? 'bg-white text-[#231827] shadow-[0_1px_3px_rgba(35,24,39,.12)]' : 'bg-transparent text-[#686769]'}`}>{label}</button>)}
    </div>
    <div style={{ width }} className="max-w-full">
      {wall ? <RoomView room={room} size={size} demo="room-view"><Formatted product={product} frame={frame}>{portrait}</Formatted></RoomView>
        : <div className="px-[8%] py-[4%]"><Formatted product={product} frame={frame}>{portrait}</Formatted></div>}
    </div>
    {wall && <div className="flex gap-1.5">{ROOMS.map(item => <button key={item.id} type="button" onClick={() => setRoom(item.id)} aria-pressed={room === item.id}
      className={`h-7 cursor-pointer rounded-full border border-solid px-3 text-[12px] ${ring} ${room === item.id ? 'border-[#B784D7] bg-[#F8EDFF] text-[#231827]' : 'border-[#E8E5EC] bg-white text-[#686769]'}`}>{item.label}</button>)}</div>}
    {wall && <p className="text-center text-[12px] text-[#8d8b90]">Sample room. Size on the wall follows the print size you pick.</p>}
  </div>;
}

// ── Review & checkout ─────────────────────────────────────────────────────────
type ReviewProps = { compact: boolean; cart: Order[]; onEdit: () => void; onRemove: (index: number) => void; onRestart: () => void };
export function ReviewStep({ compact, cart, onEdit, onRemove, onRestart }: ReviewProps) {
  const subtotal = cart.reduce((sum, order) => sum + orderTotal(order), 0);
  return <div className="space-y-6">
    <StepHeader compact={compact} label="Checkout" title="Review &" accent="checkout" text="One last look before we bring your portrait to life."/>
    {cart.length ? <div data-demo="order-summary" className={`animate-demo-in ${compact ? '' : 'grid grid-cols-[minmax(0,1fr)_260px] items-start gap-8'}`}>
      <div className="space-y-4">
      {cart.map((order, index) => <article key={index} className="flex gap-4 rounded-[12px] border border-solid border-[#EFE6F4] bg-white p-4 shadow-[0_10px_30px_rgba(75,49,95,.05)]">
        <div className={`shrink-0 ${compact ? 'w-[76px]' : 'w-[104px]'}`}><Formatted product={order.product} frame={order.frame} shadow={false}><Portrait style={order.style} background={order.background.id} name={order.name} placement={order.placement} font={order.font}/></Formatted></div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h4 className={`${PLAYFAIR} text-[19px] font-bold leading-tight text-[#231827]`}>Custom pet portrait</h4>
            <span className="flex gap-1">
              <button type="button" onClick={onEdit} aria-label="Edit format" className={`grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-[#686769] hover:bg-[#F8EDFF] ${ring}`}><Pencil size={15}/></button>
              <button type="button" onClick={() => onRemove(index)} aria-label="Remove from cart" className={`grid size-8 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-[#686769] hover:bg-[#FFF4F4] hover:text-[#B3261E] ${ring}`}><Trash2 size={15}/></button>
            </span>
          </div>
          <p className="mt-1 text-[13px] text-[#686769]">{order.style.name} · {order.background.name}{order.name.trim() && order.placement !== 'none' ? ` · “${order.name.trim()}”` : ''}</p>
          <ul className="m-0 mt-3 grid list-none grid-cols-1 gap-1.5 p-0">
            {orderLines(order).map(line => <li key={line.label} className="flex items-baseline justify-between gap-3 text-[13.5px]"><span className="min-w-0"><span className="text-[#231827]">{line.label}</span> <span className="text-[#8d8b90]">· {line.detail}</span></span><span className="shrink-0 font-medium text-[#231827]">{money(line.amount)}</span></li>)}
          </ul>
        </div>
      </article>)}
      <div className="rounded-[12px] bg-[#FBF8FC] p-4 text-[14px]">
        <div className="flex justify-between text-[#686769]"><span>Subtotal</span><span className="text-[#231827]">{money(subtotal)}</span></div>
        <div className="mt-1.5 flex justify-between text-[#686769]"><span>Shipping &amp; tax</span><span>Calculated at checkout</span></div>
        <div className="mt-3 flex items-baseline justify-between border-0 border-t border-solid border-[#EFE6F4] pt-3"><span className="font-semibold text-[#231827]">Total</span><span className={`${PLAYFAIR} text-[24px] font-bold text-[#231827]`}>{money(subtotal)}</span></div>
        <button type="button" disabled className={`${continueBtn} mt-4 w-full`}><Lock size={15}/>Checkout is off in this preview</button>
        <p className="mt-2.5 text-[12.5px] leading-snug text-[#8d8b90]">No payment is taken here. In SketchAPaw, a paid order is what unlocks the final artwork.</p>
      </div>
      </div>
      {!compact && (() => { const last = cart[cart.length - 1]; return <figure className="m-0 rounded-[14px] bg-[#FBF8FC] p-7">
        <Formatted product={last.product} frame={last.frame}><Portrait style={last.style} background={last.background.id} name={last.name} placement={last.placement} font={last.font}/></Formatted>
        <figcaption className="mt-4 text-center text-[12px] text-[#8d8b90]">{last.product.name}{last.product.physical ? ` · ${sizeOf(last.size).inches} in` : ''}<br/>Pre-rendered sample, not a live generation</figcaption>
      </figure>; })()}
    </div>
      : <div className="rounded-[12px] border border-dashed border-[#DDBBEF] p-8 text-center"><p className="text-[15px] font-medium text-[#231827]">Your cart is empty</p><button type="button" onClick={onRestart} className={`${backBtn} mt-3`}>Start a portrait</button></div>}
  </div>;
}
