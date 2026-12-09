'use client';

// AI Ad Maker, ported from app/dashboard/ai-ads-maker: Generate Ads (product
// URL or manual input + ad generation settings), All Ads (job cards with status
// indicators, progress and the creatives grid) and the Inspired / Deep Research
// filters. Generation is simulated on sample data; nothing is sent anywhere.
import { useRef, useState, type ReactNode } from 'react';
import { AlertCircle, Check, ChevronDown, Download, ImageIcon, Lightbulb, Search, Sparkles, Trash2, Zap } from 'lucide-react';
import { useStagePaused } from '../../stage/stage';
import { usePausableTimers } from './clock';
import { Badge, Card, CardHead, ProductThumb, Progress, Spinner, Tabs, btn, field, label } from './ui';
import { CreativeView, RATIO, downloadCreative } from './creative';
import { FORMAT_LABEL, IMG, PRODUCTS, QUALITY_PRICE, STORE, findProduct, productPath, productUrl, type Creative, type Format, type Job, type JobRequest, type Product, type Quality, type Usage } from './engine';
import { fastForward } from '../../stage/autopilot';

export type AdTab = 'generate' | 'all' | 'inspired' | 'deep';
export const FORMAT_SHORT: Record<Format, string> = { '1:1': '1:1 · Square', '4:5': '4:5 · Feed post', '3:4': '3:4 · Vertical', '9:16': '9:16 · Reels' };
const FORMATS: Format[] = ['1:1', '4:5', '3:4', '9:16'];
const SHIMMER = 'animate-shimmer bg-[linear-gradient(100deg,#f3f3f3_30%,#e8e8e8_50%,#f3f3f3_70%)] bg-[length:200%_100%]';
const reduced = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');

type Props = {
  compact: boolean; tab: AdTab; setTab: (tab: AdTab) => void; jobs: Job[]; usage: Usage; expanded: Record<string, boolean>;
  toggleJob: (id: string) => void; onGenerate: (request: JobRequest) => string | null; onOpen: (creative: Creative, format: Format) => void;
  onDelete: (creative: Creative) => void; onDeleteJob: (job: Job) => void; shopifyConnected: boolean; geminiConnected: boolean; goSettings: () => void;
};

export function AdMaker(props: Props) {
  const { compact, tab, setTab, usage } = props;
  const left = usage.images.limit - usage.images.used;
  const percent = usage.images.used / usage.images.limit * 100;
  return <div className="space-y-5">
    <div className={`flex gap-4 ${compact ? 'flex-col' : 'items-end justify-between'}`}>
      <div>
        <h3 className={`${compact ? 'text-[22px]' : 'text-[26px]'} font-bold leading-tight tracking-[-.02em]`}>{tab === 'generate' ? 'Create Ads' : tab === 'all' ? 'All Ads' : tab === 'inspired' ? 'Inspired Ads' : 'Deep Research Ads'}</h3>
        <p className="mt-1 text-[14px] text-[#737373]">{tab === 'generate' ? 'Generate AI-powered ad creatives for your products' : 'View and manage all your generated ad creatives'}</p>
      </div>
      <div className={`rounded-lg border border-solid border-[#e5e5e5] bg-white px-3 py-2 ${compact ? 'w-full' : 'w-[250px]'}`} data-demo="image-usage">
        <div className="mb-1.5 flex items-center justify-between gap-3 text-[12px]">
          <span className="inline-flex items-center gap-1.5 font-medium">{percent >= 90 ? <AlertCircle size={14} className="text-[#dc2626]"/> : <Zap size={14} className="text-[#007aff]"/>}AI Images (24h)</span>
          <span className={`font-semibold tabular-nums ${left <= 3 ? 'text-[#dc2626]' : 'text-[#0a0a0a]'}`}>{left} of {usage.images.limit} left</span>
        </div>
        <Progress value={percent} tone="accent" className="h-1.5"/>
      </div>
    </div>
    <Tabs demoPrefix="ad-tab" value={tab} onChange={setTab} className={compact ? 'w-full' : 'w-full max-w-[640px]'}
      items={compact ? [{ value: 'generate', label: 'Generate' }, { value: 'all', label: 'All Ads' }, { value: 'inspired', label: 'Inspired' }, { value: 'deep', label: 'Research' }]
        : [{ value: 'generate', label: 'Generate Ads' }, { value: 'all', label: 'All Ads' }, { value: 'inspired', label: 'Inspired Ads' }, { value: 'deep', label: 'Deep Research Ads' }]}/>
    {tab === 'generate' && <GenerateForm {...props}/>}
    {tab === 'all' && (props.jobs.length ? <div className="space-y-4">{props.jobs.map(job => <JobCard key={job.id} job={job} {...props}/>)}</div>
      : <Empty title="No ads yet" text="Generate ads for a product and they will appear here." action={() => setTab('generate')}/>)}
    {(tab === 'inspired' || tab === 'deep') && <Filtered kind={tab === 'inspired' ? 'inspired' : 'deep_research'} {...props}/>}
  </div>;
}

function Empty({ title, text, action }: { title: string; text: string; action?: () => void }) {
  return <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#d4d4d4] bg-[#fafafa] px-6 py-12 text-center">
    <span className="mb-3 grid size-14 place-items-center rounded-full bg-white text-[#737373] shadow-[0_1px_2px_rgba(0,0,0,.06)]"><ImageIcon size={26}/></span>
    <h4 className="text-[17px] font-medium">{title}</h4>
    <p className="mt-1 max-w-[340px] text-[14px] text-[#737373]">{text}</p>
    {action && <button type="button" onClick={action} className={`${btn.base} ${btn.outline} ${btn.sm} mt-4`}>Generate ads</button>}
  </div>;
}

function GenerateForm({ compact, usage, onGenerate, shopifyConnected, geminiConnected, goSettings }: Props) {
  const { later, cancel } = usePausableTimers(useStagePaused());
  const timer = useRef<number | undefined>(undefined);
  const [mode, setMode] = useState<'url' | 'manual'>('url');
  const [url, setUrl] = useState('');
  const [fetching, setFetching] = useState(false);
  const [fetched, setFetched] = useState<Product | null>(null);
  const [fetchError, setFetchError] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [includeInspired, setIncludeInspired] = useState(false);
  const [inspired, setInspired] = useState(1);
  const [deep, setDeep] = useState(3);
  const [format, setFormat] = useState<Format>('1:1');
  const [quality, setQuality] = useState<Quality>('medium');
  const [language, setLanguage] = useState('English');
  const [saleType, setSaleType] = useState('');
  const [discount, setDiscount] = useState('');
  const [error, setError] = useState('');

  const fill = (product: Product) => { setFetched(product); setTitle(product.title); setDescription(product.description); setPrice(String(product.price)); setImage(product.image); };
  const fetchProduct = (value = url) => {
    setFetchError(''); setError('');
    if (!shopifyConnected) { setFetchError('Connect your Shopify store in Settings to fetch products.'); return; }
    const product = findProduct(value);
    setFetched(null); cancel(timer.current);
    if (!product) { setFetchError(`That product was not found in ${STORE.name} (sample store). Try one of the products below.`); return; }
    if (reduced()) { fill(product); return; }
    setFetching(true);
    timer.current = later(650, () => { setFetching(false); fill(product); });
  };
  const pick = (product: Product) => { setUrl(productUrl(product)); fetchProduct(productUrl(product)); };

  const total = deep + (includeInspired ? inspired : 0);
  const left = usage.images.limit - usage.images.used;
  const base = mode === 'url' ? fetched : { handle: 'manual-product', title, description, price: Number(price) || 0, image: image ?? '', kind: image?.includes('runner') ? 'photo' as const : 'flat' as const, colors: [] };
  const ready = !!base && !!image && !!title.trim() && !!description.trim() && total > 0 && total <= 50 && !!language.trim();
  const submit = () => {
    if (!ready || !base || !image) { setError('Please fill in all required fields: product, image, title and description.'); return; }
    if (!geminiConnected) { setError('Add your Gemini API key in Settings before generating ads.'); return; }
    const source = PRODUCTS.find(p => p.image === image) ?? PRODUCTS[0];
    const product: Product = { ...base, title: title.trim().slice(0, 80), description: description.trim().slice(0, 300), price: Number(price) || base.price, image, kind: source.kind, colors: base.colors.length ? base.colors : source.colors };
    const problem = onGenerate({ product, deep, inspired: includeInspired ? inspired : 0, format, quality, language, saleType, discount });
    setError(problem ?? '');
  };

  const productFields = <div className="mt-4 grid gap-3">
    <div className="grid grid-cols-[minmax(0,1fr)_104px] gap-3">
      <label className="grid gap-1.5"><span className={label}>Product Title</span><input className={field} value={title} maxLength={80} onChange={e => setTitle(e.target.value)} placeholder="Product Title"/></label>
      <label className="grid gap-1.5"><span className={label}>Price (USD)</span><input className={field} value={price} inputMode="decimal" onChange={e => setPrice(e.target.value.replace(/[^\d.]/g, '').slice(0, 7))} placeholder="0.00"/></label>
    </div>
    <label className="grid gap-1.5"><span className={label}>Product Description</span><textarea className={`${field} h-auto min-h-[64px] resize-none py-2 leading-snug`} rows={2} value={description} maxLength={300} onChange={e => setDescription(e.target.value)} placeholder="Product Description"/></label>
  </div>;
  const imagePicker = (choices: Product[]) => <div className="mt-4">
    <span className={label}>Product image for the ad</span>
    <div className="mt-2 flex gap-2">{choices.map(choice => <button key={choice.image} type="button" onClick={() => setImage(choice.image)} aria-pressed={image === choice.image} aria-label={`Use the ${choice.title} image`}
      className={`relative cursor-pointer rounded-lg border-2 border-solid bg-transparent p-0.5 transition-colors ${image === choice.image ? 'border-[#171717]' : 'border-transparent hover:border-[#e5e5e5]'}`}>
      <ProductThumb product={choice} className="size-[60px] rounded-md"/>
      {image === choice.image && <span className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border-2 border-solid border-white bg-[#171717] text-white"><Check size={11} strokeWidth={3}/></span>}
    </button>)}</div>
  </div>;
  const preview = (product: Product) => <div className="mt-4 flex gap-4 rounded-lg border border-solid border-[#ececec] bg-[#fafafa] p-3">
    <ProductThumb product={product} className="size-[84px] rounded-lg"/>
    <div className="min-w-0 flex-1 py-0.5">
      <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#15803d]"><img src={`${IMG}/shopify-bag.webp`} alt="" width={86} height={96} className="h-3.5 w-auto"/>Fetched from Shopify</p>
      <p className="mt-1 truncate text-[15px] font-semibold">{product.title}</p>
      <p className="mt-0.5 truncate text-[13px] text-[#525252]">${product.price.toFixed(2)} · {productPath(product)}</p>
      <div className="mt-2 flex flex-wrap gap-1">{product.colors.map(color => <span key={color} className="rounded-md border border-solid border-[#e5e5e5] bg-white px-1.5 py-px text-[12px] text-[#525252]">{color}</span>)}</div>
    </div>
  </div>;

  return <div className="space-y-4">
    <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] items-start'}`}>
      <Card className="flex flex-col">
        <CardHead title="Product Information" description="Fetch a product from your Shopify store or enter it manually"/>
        <div className="flex flex-1 flex-col px-5 pb-5">
          <Tabs demoPrefix="input" value={mode} onChange={value => { setMode(value); setError(''); if (value === 'manual' && !image) setImage(PRODUCTS[0].image); }} className="w-full" items={[{ value: 'url', label: 'Product URL' }, { value: 'manual', label: 'Manual Input' }]}/>
          {mode === 'url' ? <div className="mt-4 flex flex-1 flex-col">
            <label htmlFor="zy-product-url" className={label}>Shopify Product URL</label>
            <form className="mt-2 flex gap-2" onSubmit={event => { event.preventDefault(); fetchProduct(); }}>
              <input id="zy-product-url" data-demo="product-url" className={field} value={url} onChange={e => setUrl(e.target.value.slice(0, 160))} placeholder={`https://${STORE.domain}/products/your-product`} autoComplete="off"/>
              <button type="submit" data-demo="fetch" disabled={!url.trim() || fetching} className={`${btn.base} ${btn.primary} ${btn.md} shrink-0`}>{fetching ? <><Spinner/>Fetching</> : 'Fetch'}</button>
            </form>
            {fetchError && <p className="mt-2 text-[12px] text-[#dc2626]" role="alert">{fetchError}</p>}
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[#737373]">
              <span>From {STORE.name}:</span>
              {PRODUCTS.map(product => <button key={product.handle} type="button" onClick={() => pick(product)} className="cursor-pointer rounded-full border border-solid border-[#e5e5e5] bg-white px-2.5 py-1 text-[12px] text-[#0a0a0a] hover:bg-[#f5f5f5]">{product.title}</button>)}
            </div>
            {fetching ? <div className="mt-4 flex gap-4 rounded-lg border border-solid border-[#ececec] p-3" aria-label="Fetching product">
                <span className={`block size-[84px] shrink-0 rounded-lg ${SHIMMER}`}/>
                <span className="flex-1 space-y-2.5 py-1"><span className={`block h-3 w-28 rounded ${SHIMMER}`}/><span className={`block h-4 w-3/4 rounded ${SHIMMER}`}/><span className={`block h-3 w-1/2 rounded ${SHIMMER}`}/></span>
              </div>
              : fetched ? <div data-demo="product-loaded" className="animate-demo-in">{preview(fetched)}{imagePicker([fetched])}{productFields}</div>
              : <div className="mt-4 flex min-h-[258px] flex-1 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#d9d9d9] bg-[#fafafa] p-6 text-center">
                <span className="mb-1 grid size-11 place-items-center rounded-full bg-white text-[#a3a3a3] shadow-[0_1px_2px_rgba(0,0,0,.06)]"><ImageIcon size={20}/></span>
                <p className="text-[13px] font-medium">Product preview</p>
                <p className="max-w-[270px] text-[12px] leading-snug text-[#737373]">Title, price, images and colour variants appear here once the product is fetched.</p>
              </div>}
          </div> : <div>{imagePicker(PRODUCTS)}{productFields}</div>}
        </div>
      </Card>

      <Card className={`flex flex-col ${compact ? '' : 'sticky top-6'}`}>
        <CardHead title="Ad Generation Settings" description="Configure how many ads to generate and their style"/>
        <div className="flex flex-1 flex-col gap-4 px-5 pb-5">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-solid border-[#e5e5e5] p-3">
            <div><span className={label}>Include Inspired Ads</span><p className="mt-1 text-[12px] text-[#737373]">Match the style of a competitor ad you provide</p></div>
            <button type="button" role="switch" aria-checked={includeInspired} aria-label="Include Inspired Ads" onClick={() => setIncludeInspired(on => !on)}
              className={`relative h-5 w-9 shrink-0 cursor-pointer rounded-full border-0 p-0 transition-colors ${includeInspired ? 'bg-[#171717]' : 'bg-[#d4d4d4]'}`}>
              <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-[left] ${includeInspired ? 'left-[18px]' : 'left-0.5'}`}/>
            </button>
          </div>
          {includeInspired && <div className="flex animate-demo-in items-center gap-3 rounded-lg border border-solid border-[#efefef] bg-[#fafafa] p-3">
            <img src={`${IMG}/tee-sale-ad.webp`} alt="Sample competitor ad" width={600} height={800} className="h-[60px] w-[45px] rounded object-cover shadow-[0_1px_2px_rgba(0,0,0,.15)]"/>
            <div className="min-w-0 flex-1"><span className="text-[12px] font-medium">Competitor reference (sample)</span>
              <label className="mt-1.5 flex items-center gap-3 text-[12px] text-[#525252]"><span className="w-[92px] shrink-0">Inspired Ads: {inspired}</span><input type="range" min={1} max={3} value={inspired} onChange={e => setInspired(Number(e.target.value))} className="min-w-0 flex-1 accent-[#171717]"/></label></div>
          </div>}
          <label className="grid gap-2"><span className="flex items-center justify-between"><span className={label}>Deep Research Ads</span><span className="text-[13px] font-semibold tabular-nums">{deep}</span></span>
            <input type="range" data-demo="deep-count" min={1} max={6} value={deep} onChange={e => setDeep(Number(e.target.value))} className="w-full accent-[#171717]"/></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5"><span className={label}>Ad Format</span><select className={field} value={format} onChange={e => setFormat(e.target.value as Format)}>{FORMATS.map(key => <option key={key} value={key}>{FORMAT_SHORT[key]}</option>)}</select></label>
            <label className="grid gap-1.5"><span className={label}>Image Quality</span><select className={field} value={quality} onChange={e => setQuality(e.target.value as Quality)}><option value="medium">Medium · $0.04</option><option value="high">High · $0.17</option></select></label>
            <label className="grid gap-1.5"><span className={label}>Sale Type</span><input className={field} value={saleType} maxLength={24} onChange={e => setSaleType(e.target.value)} placeholder="e.g., Winter Sale"/></label>
            <label className="grid gap-1.5"><span className={label}>Discount Text</span><input className={field} value={discount} maxLength={18} onChange={e => setDiscount(e.target.value)} placeholder="e.g., 30% Off"/></label>
          </div>
          <label className="grid gap-1.5"><span className={label}>Ad Language</span><input className={field} value={language} maxLength={24} onChange={e => setLanguage(e.target.value)} placeholder="English"/></label>
          <div className="mt-auto grid gap-3 border-0 border-t border-solid border-[#ececec] pt-4">
            {error && <div className="flex items-start gap-2 rounded-lg border border-solid border-[#fecaca] bg-[#fef2f2] px-3 py-2.5 text-[13px] text-[#b91c1c]" role="alert">
              <AlertCircle size={16} className="mt-px shrink-0"/><span className="flex-1">{error}</span>
              {/Settings|limit/i.test(error) && <button type="button" onClick={goSettings} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-[#b91c1c] underline">{/limit/i.test(error) ? 'View plan usage' : 'Open Settings'}</button>}
            </div>}
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[13.5px] font-medium">{total} ad creative{total === 1 ? '' : 's'} · {FORMAT_LABEL[format]}</span>
              <span className="shrink-0 text-[13px] font-semibold tabular-nums">${(total * QUALITY_PRICE[quality]).toFixed(2)}</span>
            </div>
            <p className="-mt-2 text-[12px] text-[#737373]">Estimated image cost · uses {total} of {left} AI images left today</p>
            <button type="button" data-demo="generate" onClick={submit} disabled={!ready} className={`${btn.base} ${btn.primary} h-10 w-full px-5 disabled:!opacity-40`}><Sparkles size={15}/>Generate Ad Creatives</button>
          </div>
        </div>
      </Card>
    </div>
  </div>;
}

function statusOf(job: Job, kind: Creative['kind']) {
  const list = job.creatives.filter(c => c.kind === kind);
  const done = list.filter(c => c.ready).length;
  return done === list.length ? 'complete' : done ? 'generating' : 'pending';
}

function Status({ status }: { status: string }) {
  if (status === 'complete') return <Badge tone="green"><Check size={12} strokeWidth={2.6}/>Complete</Badge>;
  return <Badge tone={status === 'pending' ? 'outline' : 'blue'}><Spinner className="size-2.5"/>{status === 'pending' ? 'Pending' : 'Generating'}</Badge>;
}

function CreativeCard({ creative, format, index, fresh, compact, showFormat, onOpen, onDelete }: { creative: Creative; format: Format; index: number; fresh: boolean; compact: boolean; showFormat?: boolean; onOpen: Props['onOpen']; onDelete: Props['onDelete'] }) {
  const [saving, setSaving] = useState(false);
  const save = async () => { setSaving(true); try { await downloadCreative(creative, format); } finally { setSaving(false); } };
  const inspired = creative.kind === 'inspired';
  return <article className="flex flex-col overflow-hidden rounded-xl border border-solid border-[#e5e5e5] bg-white shadow-[0_1px_2px_rgba(0,0,0,.04)]">
    <button type="button" data-demo={fresh ? `creative-${index}` : undefined} disabled={!creative.ready} onClick={() => onOpen(creative, format)} aria-label={`View details: ${creative.headline}`}
      className="group relative block w-full cursor-pointer overflow-hidden border-0 bg-[#f3f3f3] p-0 text-left disabled:cursor-progress" style={{ aspectRatio: `1 / ${RATIO[format]}` }}>
      {creative.ready ? <span data-demo={fresh ? `creative-ready-${index}` : undefined} className="absolute inset-0 block animate-demo-pop">
        <CreativeView creative={creative} format={format} className="transition-transform duration-300 group-hover:scale-[1.03]"/>
        <span className="absolute inset-0 grid place-items-center bg-black/30 opacity-0 transition-opacity group-hover:opacity-100"><span className="rounded-md bg-white px-3 py-1.5 text-[13px] font-medium text-[#0a0a0a] shadow">View details</span></span>
      </span> : <span className={`absolute inset-0 grid place-items-center ${SHIMMER}`}>
        <span className="flex flex-col items-center gap-2 px-3 text-center text-[12px] font-medium text-[#525252]"><Spinner className="size-4"/>Generating<span className="font-normal text-[#8a8a8a]">{creative.angle.replace('Inspired · ', '')}</span></span>
      </span>}
    </button>
    <div className="flex flex-1 flex-col px-3.5 pb-3 pt-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge tone={inspired ? 'secondary' : 'solid'}>{inspired ? <Lightbulb size={12}/> : <Search size={12}/>}{inspired ? 'Inspired' : compact ? 'Research' : 'Deep Research'}</Badge>
        {showFormat && <Badge tone="outline">{format}</Badge>}
      </div>
      <h4 className="mt-2 line-clamp-2 text-[14px] font-semibold leading-snug">{creative.ready ? creative.headline : <span className={`inline-block h-4 w-32 rounded ${SHIMMER}`}/>}</h4>
      <p className="mt-0.5 truncate text-[12px] text-[#737373]">{creative.ready ? creative.angle.replace('Inspired · ', 'Inspired by ') : ' '}</p>
      <div className="mt-auto flex items-center gap-2 pt-3">
        <button type="button" onClick={save} disabled={!creative.ready || saving} aria-label="Download PNG" className={`${btn.base} ${btn.outline} ${btn.sm} ${compact ? 'size-8 px-0' : 'flex-1'}`}>{saving ? <Spinner/> : <Download size={14}/>}{!compact && 'Download'}</button>
        {compact && <span className="flex-1"/>}
        <button type="button" onClick={() => onDelete(creative)} disabled={!creative.ready} aria-label="Delete creative" className={`${btn.base} ${btn.ghost} size-8 px-0 text-[#dc2626] hover:bg-[#ef4444]/10`}><Trash2 size={14}/></button>
      </div>
    </div>
  </article>;
}

function Grid({ children, compact, format }: { children: ReactNode; compact: boolean; format: Format }) {
  return <div className={`grid ${compact ? 'grid-cols-2 gap-3' : format === '9:16' ? 'grid-cols-4 gap-4' : 'grid-cols-3 gap-4'}`}>{children}</div>;
}

function JobCard({ job, compact, expanded, toggleJob, onOpen, onDelete, onDeleteJob }: Props & { job: Job }) {
  const total = job.creatives.length;
  const done = job.creatives.filter(c => c.ready).length;
  const open = expanded[job.id] ?? false;
  const count = (kind: Creative['kind']) => job.creatives.filter(c => c.kind === kind).length;
  const kinds = (['deep_research', 'inspired'] as const).filter(kind => count(kind) > 0);
  const body = open || done < total || (compact && done > 0);
  const strip = !open && done > 0 && <div className="flex shrink-0 items-center gap-1.5">
    {job.creatives.filter(c => c.ready).slice(0, compact ? 4 : 5).map(creative => <button key={creative.id} type="button" onClick={() => onOpen(creative, job.format)} aria-label={`Open ${creative.headline}`}
      className="block h-14 shrink-0 cursor-pointer overflow-hidden rounded-[5px] border-0 bg-transparent p-0 shadow-[0_1px_3px_rgba(0,0,0,.18)] transition-transform hover:-translate-y-0.5" style={{ aspectRatio: `1 / ${RATIO[job.format]}` }}>
      <CreativeView creative={creative} format={job.format}/></button>)}
  </div>;
  return <Card demo={job.fresh ? 'job-new' : undefined} className={job.fresh ? 'animate-demo-pop' : ''}>
    <div className={`flex items-center gap-3.5 p-5 ${body ? 'pb-4' : ''}`}>
      <ProductThumb product={job.product} className="size-12 rounded-lg"/>
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[16px] font-semibold leading-tight">{job.product.title}</h3>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] text-[#737373]">
          <span>Created {job.created.toLowerCase()} · {job.format} · {total} {total === 1 ? 'ad' : 'ads'}</span>
          {kinds.map(kind => <span key={kind} className="inline-flex items-center gap-1.5">{kind === 'inspired' ? 'Inspired' : 'Deep research'}<Status status={statusOf(job, kind)}/></span>)}
        </div>
      </div>
      {!compact && strip}
      <button type="button" onClick={() => toggleJob(job.id)} aria-label={open ? 'Hide generated ads' : 'Show generated ads'} aria-expanded={open} className={`${btn.base} ${btn.ghost} size-8 shrink-0 p-0`}><ChevronDown size={17} className={`transition-transform ${open ? 'rotate-180' : ''}`}/></button>
    </div>
    {body && <div className="px-5 pb-5">
      {compact && strip && <div className={open || done < total ? 'mb-3' : ''}>{strip}</div>}
      {open && <dl className={`m-0 grid gap-3 rounded-lg bg-[#fafafa] px-4 py-3 text-[13px] ${compact ? 'grid-cols-2' : 'grid-cols-4'}`}>
        {([['Ad Format', FORMAT_LABEL[job.format]], ['Total Ads', total], ['Deep Research Ads', count('deep_research')], ['Inspired Ads', count('inspired')]] as const).map(([name, value]) =>
          <div key={name} className="min-w-0"><dt className="truncate text-[12px] text-[#737373]">{name}</dt><dd className="m-0 mt-0.5 truncate font-medium">{value}</dd></div>)}
      </dl>}
      {done < total && <div className={open ? 'mt-4' : ''}>
        <div className="mb-1.5 flex justify-between text-[12px]"><span className="text-[#737373]">Generation progress</span><span className="font-medium tabular-nums">{done} of {total} ads generated</span></div>
        <Progress value={done / total * 100} tone="accent"/>
      </div>}
      {open && <div className="mt-4 border-0 border-t border-solid border-[#ececec] pt-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h4 className="text-[15px] font-semibold">Generated Ads <span className="ml-1 text-[13px] font-normal text-[#737373]">{done} {done === 1 ? 'ad' : 'ads'} available</span></h4>
          <button type="button" onClick={() => onDeleteJob(job)} disabled={done < total} aria-label="Delete all ads for this product" className={`${btn.base} ${btn.danger} ${btn.sm} ${compact ? 'size-8 px-0' : ''}`}><Trash2 size={14}/>{!compact && 'Delete All'}</button>
        </div>
        <Grid compact={compact} format={job.format}>{job.creatives.map((creative, index) => <CreativeCard key={creative.id} creative={creative} format={job.format} index={index} fresh={!!job.fresh} compact={compact} onOpen={onOpen} onDelete={onDelete}/>)}</Grid>
      </div>}
    </div>}
  </Card>;
}

function Filtered({ kind, jobs, compact, onOpen, onDelete, setTab }: Props & { kind: Creative['kind'] }) {
  const items = jobs.flatMap(job => job.creatives.filter(c => c.kind === kind && c.ready).map(creative => ({ creative, format: job.format })));
  if (!items.length) return <Empty title={kind === 'inspired' ? 'No inspired ads yet' : 'No deep research ads yet'} text={kind === 'inspired' ? 'Turn on Include Inspired Ads when you generate.' : 'Deep research ads appear here once a job finishes.'} action={() => setTab('generate')}/>;
  return <div className={compact ? 'columns-2 gap-3 [&>*]:mb-3' : 'columns-3 gap-4 [&>*]:mb-4'}>
    {items.map(({ creative, format }, index) => <div key={creative.id} className="break-inside-avoid"><CreativeCard creative={creative} format={format} index={index} fresh={false} compact={compact} showFormat onOpen={onOpen} onDelete={onDelete}/></div>)}
  </div>;
}
