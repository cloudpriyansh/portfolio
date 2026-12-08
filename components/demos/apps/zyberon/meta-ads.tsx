'use client';

// AI Meta Ads Generator, ported from app/dashboard/meta-ads: CampaignForm
// (product creative settings, products in campaign, Targeting, BudgetStructure,
// "Launch Campaign with N Products") and CampaignList (search, status filter,
// table, details). Launch runs the same order as createCampaignRequest: setup
// check, plan-limit check, then a pending request; statuses are simulated.
import { useRef, useState } from 'react';
import { AlertTriangle, ChevronRight, Plus, RefreshCw, Search, X } from 'lucide-react';
import { useStagePaused } from '../../stage/stage';
import { usePausableTimers } from './clock';
import { FORMAT_SHORT } from './ad-maker';
import { Badge, Card, CardHead, ProductThumb, Spinner, Tabs, btn, field, label } from './ui';
import { COUNTRIES, IMG, PRODUCTS, STORE, TARGETING, findProduct, productPath, totalBudget, type Campaign, type CampaignStatus, type Format, type Product, type Quality, type Targeting, type Usage } from './engine';

export type MetaTab = 'new' | 'campaigns';
export type CampaignDraft = Omit<Campaign, 'id' | 'status' | 'created' | 'fresh' | 'product'> & { products: Product[] };

type Props = {
  compact: boolean; tab: MetaTab; setTab: (tab: MetaTab) => void; usage: Usage; campaigns: Campaign[]; setupComplete: boolean;
  onLaunch: (draft: CampaignDraft) => string | null; onDetails: (campaign: Campaign) => void; goSettings: () => void; prefill: Product | null;
};

const FORMATS: Format[] = ['1:1', '4:5', '3:4', '9:16'];
const AUDIENCE: Record<Targeting, string> = { broad: 'Broad', women: 'Women', men: 'Men' };

export function StatusBadge({ status, still = false }: { status: CampaignStatus; still?: boolean }) {
  const map = { pending: ['yellow', 'Pending'], processing: ['blue', 'Processing'], drafted: ['green', 'Drafted'], error: ['red', 'Error'] } as const;
  return <Badge tone={map[status][0]}>{status === 'processing' && !still && <Spinner className="size-2.5"/>}{map[status][1]}</Badge>;
}

function Countries({ codes, max = 2 }: { codes: string[]; max?: number }) {
  return <span className="flex flex-wrap gap-1">{codes.slice(0, max).map(code => <span key={code} className="rounded border border-solid border-[#e5e5e5] bg-[#fafafa] px-1.5 text-[12px] font-medium leading-[18px] text-[#404040]">{code}</span>)}
    {codes.length > max && <span className="rounded px-1 text-[12px] font-medium leading-[18px] text-[#737373]">+{codes.length - max}</span>}</span>;
}

export function MetaAds(props: Props) {
  const { compact, tab, setTab, usage } = props;
  const left = usage.campaigns.limit - usage.campaigns.used;
  return <div className="space-y-5">
    <div className={`flex gap-4 ${compact ? 'flex-col' : 'items-end justify-between'}`}>
      <div>
        <h3 className={`${compact ? 'text-[22px]' : 'text-[26px]'} font-bold leading-tight tracking-[-.02em]`}>{tab === 'new' ? 'Generate Campaign' : 'Campaigns'}</h3>
        <p className="mt-1 text-[14px] text-[#737373]">{tab === 'new' ? 'Build a Meta campaign request from your Shopify products' : 'Track campaign requests and their status'}</p>
      </div>
      <div className={`flex items-center gap-2.5 rounded-lg border border-solid border-[#e5e5e5] bg-white px-3 py-2 text-[12px] ${compact ? 'self-start' : ''}`}>
        <img src={`${IMG}/meta.svg`} alt="Meta" width={948} height={191} className="h-3 w-auto"/>
        <span className="h-3.5 w-px bg-[#e5e5e5]"/>
        <span className="text-[#737373]">Media Buyer</span><span className={`font-semibold tabular-nums ${left <= 0 ? 'text-[#dc2626]' : ''}`} data-demo="campaign-usage">{usage.campaigns.used}/{usage.campaigns.limit} used today</span>
      </div>
    </div>
    <Tabs demoPrefix="meta-tab" value={tab} onChange={setTab} className={compact ? 'w-full' : 'w-[340px]'} items={[{ value: 'new', label: 'Generate Campaign' }, { value: 'campaigns', label: 'Campaigns' }]}/>
    {tab === 'new' ? <CampaignForm {...props}/> : <><CampaignList {...props}/><Lifecycle compact={compact}/></>}
  </div>;
}

const LIFECYCLE: { status: CampaignStatus; text: string }[] = [
  { status: 'pending', text: 'Checked against your plan, saved and handed to the campaign workflow.' },
  { status: 'processing', text: 'Creatives are generated for each product and the campaign structure is built.' },
  { status: 'drafted', text: 'Created in Meta Ads Manager as PAUSED, so nothing runs until you publish it.' },
  { status: 'error', text: 'The reason is kept on the request. Fix it, then retry from the details.' },
];

function Lifecycle({ compact }: { compact: boolean }) {
  return <Card>
    <CardHead title="What happens to a request" description="Each status the workflow reports back"/>
    <ol className={`m-0 grid list-none gap-3 px-5 pb-5 ${compact ? 'grid-cols-1' : 'grid-cols-4'}`}>
      {LIFECYCLE.map((step, index) => <li key={step.status} className="rounded-lg border border-solid border-[#f0f0f0] bg-[#fafafa] p-3">
        <div className="flex items-center gap-2"><span className="grid size-5 place-items-center rounded-full bg-white text-[12px] font-semibold text-[#737373] shadow-[0_0_0_1px_#e5e5e5]">{index + 1}</span><StatusBadge status={step.status} still/></div>
        <p className="mt-2 text-[12.5px] leading-snug text-[#525252]">{step.text}</p>
      </li>)}
    </ol>
  </Card>;
}

function CampaignForm({ compact, setupComplete, onLaunch, goSettings, prefill }: Props) {
  const [url, setUrl] = useState('');
  const [urlError, setUrlError] = useState('');
  const [products, setProducts] = useState<Product[]>(() => prefill ? [prefill] : []);
  const [imageSource, setImageSource] = useState<'ai' | 'product'>('ai');
  const [format, setFormat] = useState<Format>('1:1');
  const [quality, setQuality] = useState<Quality>('medium');
  const [targeting, setTargeting] = useState<Targeting>('broad');
  const [language, setLanguage] = useState('English');
  const [countries, setCountries] = useState<string[]>(['US']);
  const [budgetModel, setBudgetModel] = useState<'CBO' | 'ABO'>('ABO');
  const [budget, setBudget] = useState(20);
  const [adsets, setAdsets] = useState(2);
  const [adsPerSet, setAdsPerSet] = useState(3);
  const [error, setError] = useState('');

  const add = (product: Product | null) => {
    setUrlError('');
    if (!product) { setUrlError(`Enter a product URL from ${STORE.name} (sample store).`); return; }
    if (products.some(item => item.handle === product.handle)) { setUrlError('That product is already in this campaign.'); return; }
    if (products.length >= 10) { setUrlError('A campaign can include up to 10 products.'); return; }
    setProducts(list => [...list, product]); setUrl(''); setError('');
  };
  const toggleCountry = (code: string) => setCountries(list => list.includes(code) ? list.filter(c => c !== code) : [...list, code]);
  const launch = () => {
    if (!countries.length) { setError('Select at least one country.'); return; }
    const problem = onLaunch({ products, imageSource, format, targeting, countries, budgetModel, budget, adsets, adsPerSet });
    setError(problem ?? '');
    if (!problem) setProducts([]);
  };
  const total = totalBudget(budgetModel, budget, adsets);
  const canLaunch = products.length > 0 && countries.length > 0 && setupComplete;

  return <div className="space-y-4">
    {!setupComplete && <div className="flex items-start gap-3 rounded-lg border border-solid border-[#fde68a] bg-[#fefce8] p-4 text-[#854d0e]">
      <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#eab308]"/>
      <div><h4 className="text-[14px] font-medium">Meta Account And Gemini API Key Required</h4><p className="mt-1 text-[13px]">You need to connect your Meta account and add your Gemini API key before creating campaigns.</p>
        <button type="button" onClick={goSettings} className="mt-2 cursor-pointer border-0 bg-transparent p-0 text-[13px] font-medium text-[#a16207] underline">Complete Meta Ads Setup →</button></div>
    </div>}
    <Card>
      <CardHead title="Product Creative Settings" description="Configure creative settings for each product in your campaign"/>
      <div className={`grid gap-5 px-5 pb-5 ${compact ? 'grid-cols-1' : 'grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]'}`}>
        <div>
          <label htmlFor="zy-meta-url" className={label}>Shopify Product URL</label>
          <form className="mt-2 flex gap-2" onSubmit={event => { event.preventDefault(); add(findProduct(url)); }}>
            <input id="zy-meta-url" className={field} value={url} onChange={e => setUrl(e.target.value.slice(0, 160))} placeholder={`https://${STORE.domain}/products/…`} autoComplete="off"/>
            <button type="submit" disabled={!url.trim()} className={`${btn.base} ${btn.outline} ${btn.md} shrink-0`}><Plus size={15}/>Add</button>
          </form>
          {urlError && <p className="mt-2 text-[12px] text-[#dc2626]" role="alert">{urlError}</p>}
          <p className="mt-3 text-[12px] text-[#737373]">From your connected store</p>
          <div className="mt-1.5 grid gap-2">{PRODUCTS.map(product => {
            const added = products.some(item => item.handle === product.handle);
            return <button key={product.handle} type="button" data-demo={`meta-add-${product.handle}`} onClick={() => add(product)} disabled={added}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-solid border-[#e5e5e5] bg-white p-2 text-left text-[#0a0a0a] transition hover:bg-[#fafafa] disabled:cursor-default disabled:bg-[#fafafa]">
              <ProductThumb product={product} className="size-10"/>
              <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{product.title}</span><span className="block text-[12px] text-[#737373]">${product.price} · {product.colors.length} colours</span></span>
              <span className={`inline-flex items-center gap-1 pr-1 text-[12px] font-medium ${added ? 'text-[#15803d]' : 'text-[#007aff]'}`}>{added ? 'Added' : <><Plus size={13}/>Add</>}</span>
            </button>;
          })}</div>
        </div>
        <div>
          <span className={label}>Image Source</span>
          <Tabs demoPrefix="image-source" value={imageSource} onChange={setImageSource} className="mt-2 w-full" items={[{ value: 'ai', label: 'AI-Generated' }, { value: 'product', label: 'Product Photos' }]}/>
          {imageSource === 'ai' ? <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="grid gap-1.5"><span className={label}>Output Format</span><select className={field} value={format} onChange={e => setFormat(e.target.value as Format)}>{FORMATS.map(key => <option key={key} value={key}>{FORMAT_SHORT[key]}</option>)}</select></label>
            <label className="grid gap-1.5"><span className={label}>Image Quality</span><select className={field} value={quality} onChange={e => setQuality(e.target.value as Quality)}><option value="medium">Medium</option><option value="high">High</option></select></label>
            <p className="col-span-2 text-[12px] text-[#737373]">Higher quality images may perform better but cost more per generation</p>
          </div> : <p className="mt-3 rounded-md bg-[#f5f5f5] p-3 text-[12px] text-[#525252]">Uses the top product photos fetched from each Shopify product page.</p>}
        </div>
      </div>
    </Card>
    <Card>
      <CardHead title={`Products in Campaign (${products.length}/10)`} description="Products that will be included in this campaign"/>
      <div className="px-5 pb-5">{products.length ? <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0">{products.map(product => <li key={product.handle} data-demo="campaign-product" className="flex animate-demo-in items-center gap-3 rounded-lg border border-solid border-[#e5e5e5] p-2">
        <ProductThumb product={product} className="size-9"/>
        <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{product.title}</span><span className="block truncate text-[12px] text-[#737373]">{productPath(product)} · ${product.price}</span></span>
        {prefill?.handle === product.handle && !compact && <Badge tone="blue">From Ad Maker</Badge>}
        <button type="button" onClick={() => setProducts(list => list.filter(item => item.handle !== product.handle))} aria-label={`Remove ${product.title}`} className={`${btn.base} ${btn.ghost} size-8 p-0`}><X size={14}/></button>
      </li>)}</ul> : <p className="rounded-lg border border-dashed border-[#d4d4d4] bg-[#fafafa] p-3 text-center text-[13px] text-[#737373]">Add at least one product to build a campaign.</p>}</div>
    </Card>
    <div className={`grid gap-4 ${compact ? '' : 'grid-cols-2'}`}>
      <Card>
        <CardHead title="Audience Targeting" description="Define your audience targeting settings"/>
        <div className="grid gap-4 px-5 pb-5">
          <label className="grid gap-1.5"><span className={label}>Target Audience</span><select data-demo="meta-targeting" className={field} value={targeting} onChange={e => setTargeting(e.target.value as Targeting)}>{TARGETING.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
          <label className="grid gap-1.5"><span className={label}>Ad Language</span><input className={field} value={language} maxLength={24} onChange={e => setLanguage(e.target.value)} placeholder="English"/></label>
          <div className="grid gap-1.5"><span className={label}>Countries (at least one required)</span>
            <div className="flex flex-wrap gap-1.5 rounded-md border border-solid border-[#e5e5e5] p-2">{COUNTRIES.map(country => <button key={country.code} type="button" data-demo={`country-${country.code}`} aria-pressed={countries.includes(country.code)} onClick={() => toggleCountry(country.code)}
              className={`cursor-pointer rounded-md border border-solid px-2 py-0.5 text-[12px] font-semibold transition ${countries.includes(country.code) ? 'border-transparent bg-[#171717] text-white' : 'border-[#e5e5e5] bg-white text-[#0a0a0a] hover:bg-[#f5f5f5]'}`}>{country.name}</button>)}</div>
            {!countries.length && <p className="text-[12px] text-[#dc2626]">Select at least one country.</p>}
          </div>
        </div>
      </Card>
      <Card>
        <CardHead title="Budget & Campaign Structure" description="Configure your campaign budget and structure"/>
        <div className="grid gap-4 px-5 pb-5">
          <div className="grid gap-2"><span className={label}>Budget Model</span>
            <div className="flex flex-wrap gap-x-4 gap-y-2">{(['CBO', 'ABO'] as const).map(model => <label key={model} className="flex cursor-pointer items-center gap-2 text-[13px]">
              <input type="radio" name="zy-budget-model" checked={budgetModel === model} onChange={() => setBudgetModel(model)} className="m-0 size-4 accent-[#171717]"/>{model === 'CBO' ? 'Campaign budget (CBO)' : 'Ad set budget (ABO)'}</label>)}</div></div>
          <div className="grid grid-cols-3 gap-3">
            <label className="grid gap-1.5"><span className={label}>{budgetModel === 'CBO' ? 'Campaign $' : 'Per ad set $'}</span><input type="number" min={5} max={budgetModel === 'CBO' ? 1500 : 150} className={field} value={budget} onChange={e => setBudget(Math.max(0, Math.min(budgetModel === 'CBO' ? 1500 : 150, Number(e.target.value) || 0)))}/></label>
            <label className="grid gap-1.5"><span className={label}>Ad sets</span><select className={field} value={adsets} onChange={e => setAdsets(Number(e.target.value))}>{Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
            <label className="grid gap-1.5"><span className={label}>Ads per set</span><select className={field} value={adsPerSet} onChange={e => setAdsPerSet(Number(e.target.value))}>{Array.from({ length: 5 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
          </div>
          {budget < 5 && <p className="text-[12px] text-[#dc2626]">Minimum budget is $5.</p>}
          <div className="rounded-lg bg-[#f5f5f5] p-3 text-[12.5px]" data-demo="campaign-summary">
            <h4 className="mb-1.5 text-[13px] font-medium">Campaign Summary</h4>
            <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-[#525252]">
              <span>Structure:</span><b className="font-medium text-[#0a0a0a]">{adsets} ad set{adsets === 1 ? '' : 's'} × {adsPerSet} ad{adsPerSet === 1 ? '' : 's'}</b>
              <span>Budget Model:</span><b className="font-medium text-[#0a0a0a]">{budgetModel}</b>
              <span>Total Budget:</span><b className="font-medium text-[#0a0a0a]">${total}/day</b>
              <span>Target Countries:</span><b className="font-medium text-[#0a0a0a]">{countries.join(', ') || '—'}</b>
            </div>
          </div>
        </div>
      </Card>
    </div>
    {error && <div className="flex items-start gap-2 rounded-lg border border-solid border-[#fecaca] bg-[#fef2f2] px-3 py-2.5 text-[13px] text-[#b91c1c]" role="alert"><AlertTriangle size={16} className="mt-px shrink-0"/><span className="flex-1">{error}</span>
      {/limit/i.test(error) && <button type="button" onClick={goSettings} className="cursor-pointer border-0 bg-transparent p-0 text-[13px] font-semibold text-[#b91c1c] underline">View Plans</button>}</div>}
    <div className="flex justify-end"><button type="button" data-demo="launch" onClick={launch} disabled={!canLaunch || budget < 5} className={`${btn.base} ${btn.primary} h-10 px-5 disabled:!opacity-40 ${compact ? 'w-full' : ''}`}>Launch Campaign with {products.length} Product{products.length === 1 ? '' : 's'}</button></div>
  </div>;
}

function CampaignList({ compact, campaigns, onDetails, setTab }: Props) {
  const { later, cancel } = usePausableTimers(useStagePaused());
  const spin = useRef<number | undefined>(undefined);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | CampaignStatus>('all');
  const [spinning, setSpinning] = useState(false);
  const visible = campaigns.filter(c => (status === 'all' || c.status === status) && (!query.trim() || c.product.title.toLowerCase().includes(query.trim().toLowerCase())));
  const refresh = () => { setSpinning(true); cancel(spin.current); spin.current = later(600, () => setSpinning(false)); };
  const budgetNote = (c: Campaign) => c.budgetModel === 'ABO' ? `ABO · $${c.budget} × ${c.adsets}` : 'CBO · shared';
  return <Card>
    <CardHead title="Campaign Requests" description="Requests are checked against your plan, then handed to the campaign workflow"/>
    <div className="px-5 pb-4">
      <div className={`mb-4 flex gap-2 ${compact ? 'flex-col' : 'items-center justify-between'}`}>
        <label className="relative block w-full max-w-[280px]"><span className="sr-only">Search campaigns</span><Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#a3a3a3]"/>
          <input className={`${field} pl-8`} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by product…"/></label>
        <div className="flex gap-2">
          <select aria-label="Filter by status" className={`${field} ${compact ? 'flex-1' : 'w-[150px]'}`} value={status} onChange={e => setStatus(e.target.value as typeof status)}>
            <option value="all">All Statuses</option><option value="pending">Pending</option><option value="processing">Processing</option><option value="drafted">Drafted</option><option value="error">Error</option>
          </select>
          <button type="button" onClick={refresh} aria-label="Refresh" className={`${btn.base} ${btn.outline} ${btn.icon}`}><RefreshCw size={15} className={spinning ? 'animate-spin' : ''}/></button>
        </div>
      </div>
      {visible.length ? compact
        ? <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0">{visible.map(c => <li key={c.id}><button type="button" onClick={() => onDetails(c)} data-demo={c.fresh ? `campaign-${c.status}` : undefined}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border border-solid border-[#e5e5e5] bg-white p-3 text-left transition-colors hover:bg-[#fafafa] ${c.fresh ? 'animate-demo-pop' : ''}`}>
            <ProductThumb product={c.product} className="size-10"/>
            <span className="min-w-0 flex-1"><span className="block truncate text-[14px] font-medium">{c.product.title}</span>
              <span className="block truncate text-[12px] text-[#737373]">{AUDIENCE[c.targeting]} · {c.countries.join(' ')} · ${totalBudget(c.budgetModel, c.budget, c.adsets)}/day</span></span>
            <span className="flex shrink-0 flex-col items-end gap-1"><StatusBadge status={c.status}/><span className="text-[12px] text-[#737373]">{c.created}</span></span></button></li>)}</ul>
        : <div className="overflow-hidden rounded-lg border border-solid border-[#e5e5e5]"><table className="w-full table-fixed border-collapse text-[13px]">
          <thead><tr className="border-0 border-b border-solid border-[#e5e5e5] bg-[#fafafa] text-left text-[12px] text-[#737373]">
            {([['Product', ''], ['Audience', 'w-[150px]'], ['Structure', 'w-[104px]'], ['Budget', 'w-[116px]'], ['Status', 'w-[112px]'], ['Created', 'w-[92px]'], ['', 'w-[48px]']] as const).map(([h, w]) => <th key={h || 'actions'} className={`h-10 px-3 font-medium ${w}`}>{h || <span className="sr-only">Details</span>}</th>)}</tr></thead>
          <tbody>{visible.map(c => <tr key={c.id} data-demo={c.fresh ? `campaign-${c.status}` : undefined} onClick={() => onDetails(c)}
            className={`cursor-pointer border-0 border-b border-solid border-[#f0f0f0] transition-colors last:border-b-0 hover:bg-[#fafafa] ${c.fresh ? 'animate-demo-in bg-[#007aff]/[.04]' : ''}`}>
            <td className="px-3 py-2.5"><span className="flex items-center gap-3"><ProductThumb product={c.product} className="size-9"/><span className="min-w-0"><span className="block truncate font-medium">{c.product.title}</span><span className="block truncate text-[12px] text-[#737373]">{productPath(c.product)}</span></span></span></td>
            <td className="px-3 py-2.5"><span className="block text-[12.5px]">{AUDIENCE[c.targeting]}</span><span className="mt-1 block"><Countries codes={c.countries}/></span></td>
            <td className="px-3 py-2.5"><span className="block font-medium tabular-nums">{c.adsets} × {c.adsPerSet}</span><span className="block text-[12px] text-[#737373]">{c.imageSource === 'ai' ? 'AI images' : 'Photos'}</span></td>
            <td className="px-3 py-2.5"><span className="block font-medium tabular-nums">${totalBudget(c.budgetModel, c.budget, c.adsets)}/day</span><span className="block truncate text-[12px] text-[#737373]">{budgetNote(c)}</span></td>
            <td className="px-3 py-2.5"><StatusBadge status={c.status}/></td>
            <td className="px-3 py-2.5 text-[#737373]">{c.created}</td>
            <td className="px-2 py-2.5 text-right"><button type="button" onClick={event => { event.stopPropagation(); onDetails(c); }} aria-label={`Details for ${c.product.title}`} className={`${btn.base} ${btn.ghost} size-8 p-0 text-[#737373]`}><ChevronRight size={16}/></button></td>
          </tr>)}</tbody>
        </table></div>
        : <div className="py-10 text-center"><h4 className="text-[16px] font-semibold">No campaigns found</h4><p className="mt-1 text-[13px] text-[#737373]">{query || status !== 'all' ? 'Try changing your search or filter.' : 'Create your first campaign request.'}</p>
          {query || status !== 'all' ? <button type="button" onClick={() => { setQuery(''); setStatus('all'); }} className={`${btn.base} ${btn.outline} ${btn.sm} mt-3`}>Clear filters</button>
            : <button type="button" onClick={() => setTab('new')} className={`${btn.base} ${btn.outline} ${btn.sm} mt-3`}>Generate Campaign</button>}</div>}
      <p className="mt-3 text-[12px] text-[#737373]">Showing {visible.length} of {campaigns.length} campaigns</p>
    </div>
  </Card>;
}
