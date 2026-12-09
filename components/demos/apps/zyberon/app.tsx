'use client';

// Zyberon AI, rebuilt from the source dashboard (BACKUP/zyberon-ai): the w-72
// sidebar with category sections and black rounded-xl active items
// (components/sidebar.tsx), the h-16 blurred header (components/header.tsx),
// the dashboard's integration-health card and service modules
// (app/dashboard/page.tsx, components/dashboard/dashboard-creds-status.tsx),
// then the two modules this preview runs end to end: AI Ad Maker and AI Meta Ads
// Generator. The other seven modules show a sample screen only.
// Sample data; no Shopify, Meta, Gemini, Stripe or n8n calls.
import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ArrowRight, BarChart3, BrainCircuit, CheckCircle2, ChevronDown, ChevronRight, Download, FileText, Headphones, ImagePlus, Info, LayoutDashboard, Mail, Map, Megaphone, Menu, MessageSquare, RotateCcw, Search, Settings, ShoppingCart, Slack, Sparkles, Trash2, TrendingUp, X, XCircle, Lightbulb } from 'lucide-react';
import { useStageLayout, useStagePaused } from '../../stage/stage';
import { AdMaker, type AdTab } from './ad-maker';
import { MetaAds, StatusBadge, type CampaignDraft, type MetaTab } from './meta-ads';
import { CreativeView, RATIO, downloadCreative } from './creative';
import { usePausableTimers } from './clock';
import { Badge, Card, CardHead, ProductThumb, Progress, btn } from './ui';
import { COUNTRIES, FORMAT_LABEL, IMG, MODULES, PRODUCTS, STORE, TARGETING, campaignCreatives, checkLimit, initialCampaigns, initialIntegrations, initialJobs, initialUsage, newCampaign, planJob, productPath, totalBudget, type Campaign, type Creative, type Format, type Integration, type Job, type JobRequest, type ModuleId, type Product } from './engine';
import { fastForward } from '../../stage/autopilot';

type View = { page: 'dashboard' } | { page: 'admaker'; tab: AdTab } | { page: 'meta'; tab: MetaTab } | { page: 'module'; id: ModuleId } | { page: 'settings' };
type Toast = { id: number; title: string; text: string; tone?: 'error'; action?: { label: string; run: () => void } };

const FONT = "font-['Inter','Segoe_UI',system-ui,sans-serif]";
const ICONS: Record<ModuleId, typeof Headphones> = { support: Headphones, 'page-builder': FileText, 'meta-ads': BarChart3, social: Map, profit: TrendingUp, validator: ShoppingCart, 'ad-maker': ImagePlus, 'smart-reply': MessageSquare, strategic: BrainCircuit };
const SECTIONS: { category: string; items: ModuleId[] }[] = [
  { category: 'Customer Support', items: ['support', 'smart-reply'] },
  { category: 'Media Buying', items: ['meta-ads', 'ad-maker'] },
  { category: 'Social Media Automation', items: ['social'] },
  { category: 'Business Tools', items: ['page-builder', 'profit', 'validator', 'strategic'] },
];
const SUB: Partial<Record<ModuleId, { label: string; view: View }[]>> = {
  'ad-maker': [{ label: 'Generate Ads', view: { page: 'admaker', tab: 'generate' } }, { label: 'All Ads', view: { page: 'admaker', tab: 'all' } }, { label: 'Inspired Ads', view: { page: 'admaker', tab: 'inspired' } }, { label: 'Deep Research Ads', view: { page: 'admaker', tab: 'deep' } }],
  'meta-ads': [{ label: 'Generate Campaign', view: { page: 'meta', tab: 'new' } }, { label: 'Campaigns', view: { page: 'meta', tab: 'campaigns' } }],
};
const PREVIEW_ONLY = MODULES.filter(m => m.id !== 'ad-maker' && m.id !== 'meta-ads');
const reduced = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');
const moduleOf = (view: View): ModuleId | null => view.page === 'admaker' ? 'ad-maker' : view.page === 'meta' ? 'meta-ads' : view.page === 'module' ? view.id : null;
const sameView = (a: View, b: View) => JSON.stringify(a) === JSON.stringify(b);
const crumbOf = (view: View): [string | null, string] => {
  if (view.page === 'dashboard') return [null, 'Dashboard'];
  if (view.page === 'settings') return ['Account', 'Settings'];
  const module = MODULES.find(m => m.id === moduleOf(view));
  return [module?.group ?? null, module?.title ?? ''];
};
const viewFor = (id: ModuleId): View => id === 'ad-maker' ? { page: 'admaker', tab: 'generate' } : id === 'meta-ads' ? { page: 'meta', tab: 'new' } : { page: 'module', id };
const countryName = (code: string) => COUNTRIES.find(c => c.code === code)?.name ?? code;
const productOf = (creative: Creative) => PRODUCTS.find(p => p.title === creative.productTitle) ?? null;

export function IntegrationLogo({ id, className = 'size-8' }: { id: Integration['id']; className?: string }) {
  return <span className={`grid shrink-0 place-items-center rounded-lg border border-solid border-[#ececec] bg-white ${className}`}>
    {id === 'shopify' ? <img src={`${IMG}/shopify-bag.webp`} alt="" width={86} height={96} className="block h-4 w-auto"/>
      : id === 'meta' ? <img src={`${IMG}/meta-mark.svg`} alt="" width={316} height={191} className="block h-3 w-auto"/>
      : id === 'gemini' ? <Sparkles size={15} className="text-[#4f7cff]"/>
      : id === 'email' ? <Mail size={15} className="text-[#525252]"/> : <Slack size={15} className="text-[#7c3aed]"/>}
  </span>;
}

function Overlay({ children, label, compact, dim = true, onClose }: { children: ReactNode; label: string; compact: boolean; dim?: boolean; onClose: () => void }) {
  return <div className={`absolute inset-0 z-40 flex animate-demo-in items-center justify-center ${dim ? 'bg-black/55' : 'bg-black/10'} ${compact ? 'p-0' : 'p-6'}`} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }} role="dialog" aria-modal="true" aria-label={label}>{children}</div>;
}

export default function ZyberonApp() {
  const { compact } = useStageLayout();
  const paused = useStagePaused();
  const { later, clearAll } = usePausableTimers(paused);
  const [view, setView] = useState<View>({ page: 'dashboard' });
  const [openMenu, setOpenMenu] = useState<ModuleId | null>(null);
  const [integrations, setIntegrations] = useState<Integration[]>(initialIntegrations);
  const [usage, setUsage] = useState(initialUsage);
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [campaigns, setCampaigns] = useState<Campaign[]>(initialCampaigns);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [detail, setDetail] = useState<{ creative: Creative; format: Format } | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'creative'; creative: Creative } | { kind: 'job'; job: Job } | null>(null);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const [profile, setProfile] = useState(false);
  const [more, setMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [prefill, setPrefill] = useState<Product | null>(null);
  const main = useRef<HTMLDivElement>(null);
  const toastId = useRef(0);

  const connected = (id: Integration['id']) => integrations.find(item => item.id === id)?.connected ?? false;
  const setupComplete = connected('meta') && connected('gemini');
  const toast = (item: Omit<Toast, 'id'>) => {
    const id = ++toastId.current;
    setToasts(list => [...list.slice(-2), { ...item, id }]);
    later(4600, () => setToasts(list => list.filter(t => t.id !== id)));
  };
  const go = useCallback((next: View, withProduct: Product | null = null) => {
    setView(next); setProfile(false); setMore(false); setPrefill(withProduct);
    const id = moduleOf(next);
    setOpenMenu(id && SUB[id] ? id : null);
    main.current?.scrollTo({ top: 0 });
  }, []);

  const generate = (request: JobRequest): string | null => {
    const count = request.deep + request.inspired;
    const limit = checkLimit(usage.images, count, 'AI images');
    if (limit) { toast({ title: 'Image limit reached', text: limit, tone: 'error', action: { label: 'View usage', run: () => go({ page: 'settings' }) } }); return limit; }
    const job = planJob(request);
    setJobs(list => [job, ...list.map(item => ({ ...item, fresh: false }))]);
    setExpanded(map => ({ ...map, [job.id]: true }));
    setUsage(u => ({ ...u, images: { ...u.images, used: u.images.used + count } }));
    go({ page: 'admaker', tab: 'all' });
    toast({ title: 'Ad generation job created', text: 'Processing started. Creatives appear as each one finishes.' });
    const ready = (id: string) => setJobs(list => list.map(item => item.id === job.id ? { ...item, creatives: item.creatives.map(c => c.id === id ? { ...c, ready: true } : c) } : item));
    job.creatives.forEach((creative, index) => reduced() ? ready(creative.id) : later(1100 + index * 950, () => ready(creative.id)));
    return null;
  };

  const advance = (ids: string[]) => {
    const set = (status: Campaign['status']) => setCampaigns(list => list.map(c => ids.includes(c.id) ? { ...c, status } : c));
    if (reduced()) { set('drafted'); return; }
    later(1200, () => set('processing'));
    later(2900, () => set('drafted'));
  };
  const launch = (draft: CampaignDraft): string | null => {
    if (!setupComplete) return 'Connect Meta and add your Gemini API key in Settings first.';
    const limit = checkLimit(usage.campaigns, draft.products.length, 'campaign requests');
    if (limit) { toast({ title: 'Campaign Creation Limited', text: limit, tone: 'error', action: { label: 'View Plans', run: () => go({ page: 'settings' }) } }); return limit; }
    const { products, ...fields } = draft;
    const created = products.map(product => newCampaign({ ...fields, product }));
    setCampaigns(list => [...created, ...list.map(c => ({ ...c, fresh: false }))]);
    setUsage(u => ({ ...u, campaigns: { ...u.campaigns, used: u.campaigns.used + created.length } }));
    go({ page: 'meta', tab: 'campaigns' });
    toast({ title: 'Campaign request sent', text: `${created.length} request${created.length === 1 ? '' : 's'} queued for the campaign workflow.` });
    advance(created.map(c => c.id));
    return null;
  };
  const retry = (campaign: Campaign) => {
    const limit = checkLimit(usage.campaigns, 1, 'campaign requests');
    if (limit) { toast({ title: 'Campaign Creation Limited', text: limit, tone: 'error', action: { label: 'View Plans', run: () => { setCampaignId(null); go({ page: 'settings' }); } } }); return; }
    setCampaigns(list => list.map(c => c.id === campaign.id ? { ...c, status: 'pending', error: undefined, created: 'Just now' } : c));
    setUsage(u => ({ ...u, campaigns: { ...u.campaigns, used: u.campaigns.used + 1 } }));
    advance([campaign.id]);
  };

  const removeCreative = (creative: Creative) => {
    setJobs(list => list.map(job => job.id === creative.jobId ? { ...job, creatives: job.creatives.filter(c => c.id !== creative.id) } : job).filter(job => job.creatives.length));
    if (detail?.creative.id === creative.id) setDetail(null);
    toast({ title: 'Ad creative deleted', text: creative.headline });
  };
  const resetAll = () => {
    clearAll();
    setIntegrations(initialIntegrations()); setUsage(initialUsage()); setJobs(initialJobs()); setCampaigns(initialCampaigns()); setExpanded({}); setDetail(null); setConfirm(null); setCampaignId(null); setToasts([]);
    go({ page: 'dashboard' });
  };
  // Escape closes the top-most layer. Listening on the app root catches it wherever focus sits inside the app.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    if (confirm) setConfirm(null); else if (detail) setDetail(null); else if (campaignId) setCampaignId(null); else if (more) setMore(false); else if (profile) setProfile(false); else return;
    event.stopPropagation();
  };

  const current = moduleOf(view);
  const campaign = campaigns.find(c => c.id === campaignId) ?? null;
  const connectedCount = integrations.filter(item => item.connected).length;
  const allCreatives = jobs.flatMap(job => job.creatives.filter(c => c.ready).map(creative => ({ creative, format: job.format })));
  const [crumb, title] = crumbOf(view);

  const avatar = <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#7c3aed] text-[12px] font-semibold text-white">SO</span>;
  const profileMenu = <div className="relative">
    <button type="button" onClick={() => setProfile(open => !open)} aria-expanded={profile} aria-label="Profile menu" className={`${btn.base} ${btn.ghost} h-10 gap-2 px-1.5`}>
      {avatar}{!compact && <><span className="text-[13px] font-medium">Sample Owner</span><ChevronDown size={14} className="text-[#737373]"/></>}
    </button>
    {profile && <div className="absolute right-0 top-11 z-30 w-[230px] animate-demo-pop rounded-lg border border-solid border-[#e5e5e5] bg-white p-1 shadow-[0_10px_30px_rgba(0,0,0,.12)]" data-menu="profile">
      <div className="flex items-center gap-2.5 px-2.5 py-2">{avatar}<span className="min-w-0"><span className="block text-[13px] font-medium">Sample Owner</span><span className="block truncate text-[12px] text-[#737373]">owner@example.com</span></span></div>
      <div className="my-1 h-px bg-[#f0f0f0]"/>
      <button type="button" onClick={() => go({ page: 'settings' })} className={`${btn.base} ${btn.ghost} h-8 w-full justify-start px-2.5 text-[13px]`}><Settings size={14}/>Settings</button>
      <button type="button" onClick={resetAll} className={`${btn.base} ${btn.ghost} h-8 w-full justify-start px-2.5 text-[13px]`}><RotateCcw size={14}/>Reset demo data</button>
    </div>}
  </div>;

  const sidebar = <aside className="flex h-full w-72 shrink-0 flex-col border-0 border-r border-solid border-[#e5e7eb] bg-white pb-3 pt-4" aria-label="Zyberon navigation">
    <div className="mx-6">
      <button type="button" onClick={() => go({ page: 'dashboard' })} className="group block cursor-pointer rounded-lg border border-solid border-[#e5e7eb] bg-white px-2 py-1 shadow-[0_1px_2px_rgba(0,0,0,.05)] transition hover:shadow-md" aria-label="Zyberon dashboard">
        <img src={`${IMG}/logo.webp`} alt="Zyberon" width={180} height={40} className="block h-auto w-[180px] transition-transform duration-300 group-hover:scale-105"/>
      </button>
    </div>
    <nav className="mt-2 min-h-0 flex-1 overflow-y-auto pr-2 [scrollbar-width:thin]">
      <div className="mx-4 space-y-3 pb-2">
        <button type="button" data-demo="nav-dashboard" onClick={() => go({ page: 'dashboard' })} className={`group flex h-9 w-full cursor-pointer items-center rounded-xl border-0 px-3 text-left text-[13.5px] font-medium transition-colors ${view.page === 'dashboard' ? 'bg-black text-white shadow-lg' : 'bg-transparent text-[#0a0a0a] hover:bg-[#f3f4f6]'}`}>
          <span className={`mr-3 grid size-7 place-items-center rounded-lg ${view.page === 'dashboard' ? 'bg-white text-black' : 'bg-[#f3f4f6] text-[#4b5563] group-hover:bg-white'}`}><LayoutDashboard size={15}/></span>Dashboard</button>
        {SECTIONS.map(section => <div key={section.category}>
          <div className="mb-1 px-3"><h3 className="text-[12px] font-bold uppercase tracking-[.07em] text-[#6b7280]">{section.category}</h3><div className="mt-1 h-px bg-[linear-gradient(90deg,#d1d5db,transparent)]"/></div>
          <div className="space-y-0.5">{section.items.map(id => {
            const module = MODULES.find(m => m.id === id)!; const Icon = ICONS[id]; const active = current === id; const open = openMenu === id; const sub = SUB[id];
            return <div key={id}>
              <button type="button" data-demo={id === 'meta-ads' ? 'nav-meta' : id === 'ad-maker' ? 'nav-admaker' : `nav-${id}`} aria-expanded={sub ? open : undefined}
                onClick={() => { if (sub && open && active) setOpenMenu(null); else go(viewFor(id)); }}
                className={`group flex h-9 w-full cursor-pointer items-center justify-between rounded-xl border-0 px-3 text-left text-[13.5px] font-medium transition-colors ${active && !open ? 'bg-black text-white shadow-lg' : active ? 'bg-[#f3f4f6] text-[#0a0a0a]' : 'bg-transparent text-[#0a0a0a] hover:bg-[#f3f4f6]'}`}>
                <span className="flex min-w-0 items-center">
                  <span className={`mr-3 grid size-7 shrink-0 place-items-center rounded-lg transition-colors ${active ? 'bg-white text-black shadow-[0_1px_2px_rgba(0,0,0,.12)]' : 'bg-[#f3f4f6] text-[#4b5563] group-hover:bg-white'}`}><Icon size={15}/></span>
                  <span className="truncate">{module.title}</span>
                </span>
                {sub && <ChevronDown size={15} className={`shrink-0 transition-transform ${open ? 'rotate-180 text-black' : 'text-[#9ca3af]'} ${active && !open ? 'text-white/70' : ''}`}/>}
              </button>
              {open && sub && <div className="ml-6 mt-1 animate-demo-in space-y-0.5 pb-1">{sub.map(item => <button key={item.label} type="button" onClick={() => go(item.view)}
                className={`flex h-[30px] w-full cursor-pointer items-center rounded-lg border-0 border-l-4 border-solid pl-4 text-left text-[13px] font-medium transition ${sameView(view, item.view) ? 'border-black bg-black text-white shadow-md' : 'border-transparent bg-transparent text-[#4b5563] hover:border-[#d1d5db] hover:bg-[#f3f4f6] hover:text-black'}`}>{item.label}</button>)}</div>}
            </div>;
          })}</div>
        </div>)}
      </div>
    </nav>
    <div className="border-0 border-t border-solid border-[#e5e7eb] pl-4 pr-6 pt-2.5">
      <button type="button" onClick={() => go({ page: 'settings' })} className={`group flex h-9 w-full cursor-pointer items-center rounded-xl border-0 px-3 text-[13.5px] font-medium transition-colors ${view.page === 'settings' ? 'bg-black text-white shadow-lg' : 'bg-transparent text-[#4b5563] hover:bg-[#f3f4f6] hover:text-black'}`}>
        <span className={`mr-3 grid size-7 place-items-center rounded-lg ${view.page === 'settings' ? 'bg-white text-black' : 'bg-[#f3f4f6] group-hover:bg-white'}`}><Settings size={15}/></span>Settings</button>
    </div>
  </aside>;

  // ---- dashboard: figures from the sample workspace's own state ----
  const drafted = campaigns.filter(c => c.status === 'drafted').length;
  const imagesLeft = usage.images.limit - usage.images.used;
  const kpis: { label: string; value: string; note: string; icon: typeof Headphones; bar?: number }[] = [
    { label: 'AI images left · 24h', value: `${imagesLeft}`, note: `${usage.images.used} of ${usage.images.limit} used today`, icon: Sparkles, bar: usage.images.used / usage.images.limit * 100 },
    { label: 'Ad creatives', value: `${allCreatives.length}`, note: `From ${jobs.length} generation job${jobs.length === 1 ? '' : 's'}`, icon: ImagePlus },
    { label: 'Campaign requests · 24h', value: `${usage.campaigns.used}/${usage.campaigns.limit}`, note: 'Checked before any work starts', icon: Megaphone, bar: usage.campaigns.used / usage.campaigns.limit * 100 },
    { label: 'Drafts in Meta', value: `${drafted}`, note: 'Paused, ready for review', icon: BarChart3 },
  ];
  // Latest creatives at one height, each at its own aspect; only as many as fit the card's width.
  const stripH = compact ? 104 : 132;
  const latest = allCreatives.reduce<{ items: typeof allCreatives; used: number }>((acc, item) => {
    const w = stripH / RATIO[item.format] + (acc.items.length ? 10 : 0);
    return acc.used + w <= (compact ? 346 : 454) ? { items: [...acc.items, item], used: acc.used + w } : acc;
  }, { items: [], used: 0 }).items;
  const dashboard = <div className="space-y-5">
    <div className={`flex gap-3 ${compact ? 'flex-col' : 'items-end justify-between'}`}>
      <div><p className="text-[13px] font-medium text-[#737373]">Sample workspace</p><h3 className={`${compact ? 'text-[22px]' : 'text-[26px]'} mt-0.5 font-bold leading-tight tracking-[-.02em]`}>{STORE.name}</h3></div>
      <div className="flex gap-2">
        <button type="button" onClick={() => go({ page: 'meta', tab: 'new' })} className={`${btn.base} ${btn.outline} ${btn.md} ${compact ? 'flex-1' : ''}`}><BarChart3 size={15}/>New campaign</button>
        <button type="button" onClick={() => go({ page: 'admaker', tab: 'generate' })} className={`${btn.base} ${btn.primary} ${btn.md} ${compact ? 'flex-1' : ''}`}><Sparkles size={15}/>Generate ads</button>
      </div>
    </div>
    <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'grid-cols-4'}`}>{kpis.map(k => <div key={k.label} className="rounded-xl border border-solid border-[#e5e5e5] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,.04)]">
      <div className="flex items-start justify-between gap-2"><span className="text-[12.5px] font-medium leading-tight text-[#737373]">{k.label}</span><k.icon size={15} className="shrink-0 text-[#a3a3a3]"/></div>
      <p className="mt-2 text-[26px] font-semibold leading-none tracking-[-.02em] tabular-nums">{k.value}</p>
      {k.bar !== undefined ? <Progress value={k.bar} tone="accent" className="mt-3 h-1.5"/> : <span className="mt-3 block h-1.5"/>}
      <p className="mt-2 text-[12px] leading-snug text-[#737373]">{k.note}</p>
    </div>)}</div>
    <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'}`}>
      <Card className="flex flex-col">
        <CardHead title={<span className="flex items-center gap-2.5"><span className="grid size-8 place-items-center rounded-lg bg-black text-white"><ImagePlus size={16}/></span>AI Ad Maker</span>}
          right={<Badge tone="green"><span className="size-1.5 rounded-full bg-[#22c55e]"/>Live in this preview</Badge>}/>
        <div className="flex-1 px-5">
          <p className="text-[12.5px] font-medium text-[#737373]">Latest creatives</p>
          <div className="mt-2 flex items-end gap-2.5 overflow-hidden" style={{ height: stripH }}>{latest.map(({ creative, format }) => <button key={creative.id} type="button" onClick={() => setDetail({ creative, format })} aria-label={`Open ${creative.headline}`}
            className="group relative h-full shrink-0 cursor-pointer overflow-hidden rounded-lg border-0 bg-transparent p-0 shadow-[0_1px_3px_rgba(0,0,0,.14)]" style={{ aspectRatio: `1 / ${RATIO[format]}` }}>
            <CreativeView creative={creative} format={format} className="transition-transform duration-300 group-hover:scale-105"/>
          </button>)}</div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-3 border-0 border-t border-solid border-[#f0f0f0] px-5 py-3.5">
          <span className="text-[12.5px] text-[#737373]">{allCreatives.length} creatives · {imagesLeft} AI images left</span>
          <button type="button" data-demo="open-ad-maker" onClick={() => go({ page: 'admaker', tab: 'generate' })} className={`${btn.base} ${btn.primary} ${btn.sm}`}>Open Ad Maker<ArrowRight size={14}/></button>
        </div>
      </Card>
      <Card className="flex flex-col">
        <CardHead title={<span className="flex items-center gap-2.5"><span className="grid size-8 place-items-center rounded-lg bg-black text-white"><BarChart3 size={16}/></span>Meta Ads Generator</span>}
          right={<Badge tone="green"><span className="size-1.5 rounded-full bg-[#22c55e]"/>Live in this preview</Badge>}/>
        <ul className="m-0 flex-1 list-none space-y-0.5 px-3 pb-1">{campaigns.slice(0, 3).map(c => <li key={c.id}>
          <button type="button" onClick={() => setCampaignId(c.id)} className="flex w-full cursor-pointer items-center gap-3 rounded-lg border-0 bg-transparent p-2 text-left transition-colors hover:bg-[#f7f7f7]">
            <ProductThumb product={c.product} className="size-9"/>
            <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{c.product.title}</span><span className="block truncate text-[12px] text-[#737373]">{c.countries.join(' · ')} · ${totalBudget(c.budgetModel, c.budget, c.adsets)}/day · {c.created}</span></span>
            <StatusBadge status={c.status}/>
          </button></li>)}</ul>
        <div className="mt-4 flex items-center justify-between gap-3 border-0 border-t border-solid border-[#f0f0f0] px-5 py-3.5">
          <span className="text-[12.5px] text-[#737373]">{usage.campaigns.used} of {usage.campaigns.limit} requests used today</span>
          <button type="button" data-demo="open-meta-ads" onClick={() => go({ page: 'meta', tab: 'campaigns' })} className={`${btn.base} ${btn.outline} ${btn.sm}`}>Campaigns<ArrowRight size={14}/></button>
        </div>
      </Card>
    </div>
    <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]'}`}>
      <Card demo="health" className="flex flex-col">
        <CardHead title="API & Integration Health" description={`${connectedCount}/${integrations.length} integrations connected`}/>
        <div className="px-5">
          <Progress value={connectedCount / integrations.length * 100} tone="accent" className="h-1.5"/>
          <ul className="m-0 mt-3 list-none p-0">{integrations.map(item => <li key={item.id} className="flex items-center gap-3 border-0 border-b border-solid border-[#f3f3f3] py-2 last:border-b-0">
            <IntegrationLogo id={item.id} className="size-7"/>
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{item.name}</span>
            {item.connected ? <CheckCircle2 size={15} className="shrink-0 text-[#22c55e]"/> : <XCircle size={15} className="shrink-0 text-[#a3a3a3]"/>}
            <span className={`w-[86px] text-right text-[12px] ${item.connected ? 'text-[#15803d]' : 'text-[#737373]'}`}>{item.connected ? 'Connected' : 'Not connected'}</span>
          </li>)}</ul>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 border-0 border-t border-solid border-[#f0f0f0] px-5 py-3.5">
          <span className="min-w-0 text-[12.5px] leading-snug text-[#737373]">{setupComplete ? 'Ad Maker and Meta Ads have what they need.' : 'Meta Ads needs Meta and Gemini connected.'}</span>
          <button type="button" onClick={() => go({ page: 'settings' })} className={`${btn.base} ${btn.outline} ${btn.sm} shrink-0`}><Settings size={14}/>Configure</button>
        </div>
      </Card>
      <Card>
        <CardHead title="More AI workers" description="Seven more modules share the same store context. Each opens a sample screen here."/>
        <ul className="m-0 grid list-none gap-0.5 px-3 pb-3">{PREVIEW_ONLY.map(module => { const Icon = ICONS[module.id]; return <li key={module.id}>
          <button type="button" data-demo={`open-${module.id}`} onClick={() => go(viewFor(module.id))} className="group flex w-full cursor-pointer items-center gap-3 rounded-lg border-0 bg-transparent px-2 py-1.5 text-left transition-colors hover:bg-[#f7f7f7]">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#f3f4f6] text-[#4b5563]"><Icon size={14}/></span>
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{module.title}</span>
            <span className="rounded-md bg-[#f5f5f5] px-1.5 py-0.5 text-[12px] font-medium text-[#737373]">Preview</span>
            <ChevronRight size={15} className="shrink-0 text-[#a3a3a3] transition-transform group-hover:translate-x-0.5"/>
          </button></li>; })}</ul>
      </Card>
    </div>
  </div>;

  // ---- preview-only modules: a designed sample screen instead of a stub ----
  const moduleView = view.page === 'module' && (() => {
    const module = MODULES.find(m => m.id === view.id)!; const Icon = ICONS[module.id]; const sample = module.sample;
    return <div className="space-y-5">
      <div className={`flex gap-4 ${compact ? 'flex-col' : 'items-center justify-between'}`}>
        <div className="flex items-center gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-xl bg-black text-white"><Icon size={22}/></span>
          <div className="min-w-0"><h3 className={`${compact ? 'text-[21px]' : 'text-[26px]'} font-bold leading-tight tracking-[-.02em]`}>{module.title}</h3><p className="mt-1 text-[14px] leading-snug text-[#737373]">{module.description}</p></div></div>
        {!compact && <Badge tone="gray" className="self-start">Sample screen</Badge>}
      </div>
      <div className="flex items-start gap-3 rounded-xl border border-solid border-[#bfdbfe] bg-[#eff6ff] p-3.5 text-[13px] text-[#1e3a8a]">
        <Info size={16} className="mt-px shrink-0 text-[#2563eb]"/>
        <div className="min-w-0 flex-1"><p className="font-medium">Preview only</p><p className="mt-0.5 text-[#1e40af]">This module is shown with sample data. AI Ad Maker and Meta Ads run end to end.</p></div>
        {!compact && <div className="flex shrink-0 gap-2"><button type="button" onClick={() => go({ page: 'admaker', tab: 'generate' })} className={`${btn.base} ${btn.primary} ${btn.sm}`}>Try Ad Maker</button><button type="button" onClick={() => go({ page: 'meta', tab: 'new' })} className={`${btn.base} ${btn.outline} ${btn.sm}`}>Try Meta Ads</button></div>}
      </div>
      {sample && <Card><CardHead title={sample.title} description={sample.caption} right={<Badge tone="outline">Sample data</Badge>}/>
        <div className="px-5 pb-5">{compact ? <ul className="m-0 list-none overflow-hidden rounded-lg border border-solid border-[#ececec] p-0">{sample.rows.map((row, index) => <li key={row.cells.join()} className={`flex items-center gap-3 px-3 py-2.5 ${index ? 'border-0 border-t border-solid border-[#f0f0f0]' : ''}`}>
            <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{row.cells[0]}</span><span className="mt-0.5 block truncate text-[12px] text-[#737373]">{row.cells.slice(1).join(' · ')}</span></span>
            <Badge tone={row.tone}>{row.status}</Badge></li>)}</ul>
          : <div className="overflow-hidden rounded-lg border border-solid border-[#ececec]">
          <table className="w-full table-fixed border-collapse text-[13px]">
            <thead><tr className="bg-[#fafafa] text-left text-[12px] text-[#737373]">{[...sample.columns, 'Status'].map((column, i) => <th key={column} className={`h-9 px-3 font-medium ${compact && i === 1 ? 'hidden' : ''} ${i === 0 ? (compact ? 'w-[42%]' : 'w-[30%]') : i === sample.columns.length ? (compact ? 'w-[116px]' : 'w-[150px]') : ''}`}>{column}</th>)}</tr></thead>
            <tbody>{sample.rows.map(row => <tr key={row.cells.join()} className="border-0 border-t border-solid border-[#f0f0f0]">
              {row.cells.map((cell, i) => <td key={i} className={`truncate px-3 py-3 ${i === 0 ? 'font-medium' : 'text-[#525252]'} ${compact && i === 1 ? 'hidden' : ''}`}>{cell}</td>)}
              <td className="px-3 py-3"><Badge tone={row.tone}>{row.status}</Badge></td></tr>)}</tbody>
          </table></div>}</div></Card>}
      <Card><CardHead title="How it works" description={`Shares ${STORE.name}'s store context with the other modules.`}/>
        <ol className={`m-0 grid list-none gap-3 px-5 pb-5 ${compact ? 'grid-cols-1' : 'grid-cols-3'}`}>{module.how.map((step, index) => <li key={step} className="flex items-start gap-3 rounded-lg border border-solid border-[#f0f0f0] bg-[#fafafa] p-3.5 text-[13.5px] leading-snug">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-black text-[12px] font-semibold text-white">{index + 1}</span><span className="pt-0.5">{step}</span></li>)}</ol></Card>
      {compact && <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => go({ page: 'admaker', tab: 'generate' })} className={`${btn.base} ${btn.primary} ${btn.md}`}>Try Ad Maker</button><button type="button" onClick={() => go({ page: 'meta', tab: 'new' })} className={`${btn.base} ${btn.outline} ${btn.md}`}>Try Meta Ads</button></div>}
    </div>;
  })();

  const settings = <div className="max-w-[820px] space-y-5">
    <div><h3 className={`${compact ? 'text-[22px]' : 'text-[26px]'} font-bold tracking-[-.02em]`}>Integrations and plan</h3><p className="mt-1 text-[14px] text-[#737373]">Connections and usage limits for the sample workspace</p></div>
    <Card><CardHead title="Integrations" description="Disconnect one to see how modules react. Nothing real is connected."/>
      <ul className="m-0 list-none px-5 pb-3">{integrations.map(item => <li key={item.id} className="flex items-center gap-3 border-0 border-b border-solid border-[#f0f0f0] py-3 last:border-b-0">
        <IntegrationLogo id={item.id} className="size-9"/>
        <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium">{item.name}</span><span className="block truncate text-[12px] text-[#737373]">{item.connected ? item.detail : 'Not connected'}</span></span>
        {!compact && <Badge tone={item.connected ? 'green' : 'gray'}>{item.connected ? 'Connected' : 'Disconnected'}</Badge>}
        <button type="button" onClick={() => setIntegrations(list => list.map(i => i.id === item.id ? { ...i, connected: !i.connected } : i))} className={`${btn.base} ${item.connected ? btn.outline : btn.primary} ${btn.sm} w-[104px]`}>{item.connected ? 'Disconnect' : 'Connect'}</button>
      </li>)}</ul></Card>
    <Card><CardHead title="Plan usage" description="Rolling 24-hour limits, checked before any work starts"/>
      <div className="grid gap-4 px-5 pb-5">
        {([['AI Images (Ad Maker)', usage.images], ['Media Buyer campaigns', usage.campaigns]] as const).map(([name, bucket]) => <div key={name}>
          <div className="mb-1.5 flex justify-between text-[13px]"><span className="font-medium">{name}</span><span className="text-[#737373]">{bucket.used} of {bucket.limit} used</span></div><Progress value={bucket.used / bucket.limit * 100}/></div>)}
        <div className="flex flex-wrap gap-2 pt-1"><button type="button" onClick={() => setUsage(initialUsage())} className={`${btn.base} ${btn.outline} ${btn.sm}`}><RotateCcw size={14}/>Reset sample usage</button>
          <button type="button" onClick={() => setUsage(u => ({ images: { ...u.images, used: u.images.limit - 2 }, campaigns: { ...u.campaigns, used: u.campaigns.limit } }))} className={`${btn.base} ${btn.outline} ${btn.sm}`}>Simulate a nearly-used plan</button></div>
      </div></Card>
  </div>;

  const page = view.page === 'dashboard' ? dashboard : view.page === 'settings' ? settings : view.page === 'module' ? moduleView
    : view.page === 'admaker' ? <AdMaker compact={compact} tab={view.tab} setTab={tab => go({ page: 'admaker', tab })} jobs={jobs} usage={usage} expanded={expanded} toggleJob={id => setExpanded(map => ({ ...map, [id]: !map[id] }))}
      onGenerate={generate} onOpen={(creative, format) => setDetail({ creative, format })} onDelete={creative => setConfirm({ kind: 'creative', creative })} onDeleteJob={job => setConfirm({ kind: 'job', job })}
      shopifyConnected={connected('shopify')} geminiConnected={connected('gemini')} goSettings={() => go({ page: 'settings' })}/>
    : <MetaAds compact={compact} tab={view.tab} setTab={tab => go({ page: 'meta', tab })} usage={usage} campaigns={campaigns} setupComplete={setupComplete} onLaunch={launch} onDetails={c => setCampaignId(c.id)} goSettings={() => go({ page: 'settings' })} prefill={prefill}/>;

  const tabs = [{ id: 'nav-home', label: 'Home', icon: LayoutDashboard, view: { page: 'dashboard' } as View, active: !more && view.page === 'dashboard' },
    { id: 'nav-admaker', label: 'Ad Maker', icon: ImagePlus, view: { page: 'admaker', tab: 'generate' } as View, active: !more && view.page === 'admaker' },
    { id: 'nav-meta', label: 'Meta Ads', icon: BarChart3, view: { page: 'meta', tab: 'new' } as View, active: !more && view.page === 'meta' }];
  const moreActive = more || view.page === 'module' || view.page === 'settings';
  const tabClass = (active: boolean) => `relative flex cursor-pointer flex-col items-center justify-center gap-1 border-0 bg-transparent text-[12px] font-medium transition-colors ${active ? 'text-black' : 'text-[#6b7280]'}`;
  const tabMark = (active: boolean) => active && <span className="absolute top-0 h-[3px] w-9 rounded-b-full bg-black"/>;

  // tabIndex -1: a mouse click on any non-focusable part of the app keeps focus inside it, so Escape reaches onKeyDown.
  return <div tabIndex={-1} className={`relative flex h-full overflow-hidden bg-white text-[#0a0a0a] outline-none antialiased ${FONT} [:where(&)_h3]:m-0 [:where(&)_h4]:m-0 [:where(&)_p]:m-0`} onKeyDown={onKeyDown}
    onClick={event => { if (profile && !(event.target as HTMLElement).closest('[aria-label="Profile menu"],[data-menu="profile"]')) setProfile(false); }}>
    {!compact && sidebar}
    <div className="flex min-w-0 flex-1 flex-col">
      <header className={`relative z-20 flex shrink-0 items-center justify-between gap-3 border-0 border-b border-solid border-[#e5e5e5] bg-white/95 backdrop-blur ${compact ? 'h-14 px-4' : 'h-16 pl-8 pr-6'}`}>
        <div className="flex min-w-0 items-center gap-2.5">
          {compact && <img src={`${IMG}/mark.svg`} alt="Zyberon" width={28} height={28} className="size-7 shrink-0"/>}
          {!compact && crumb && <><span className="whitespace-nowrap text-[14px] font-medium text-[#737373]">{crumb}</span><ChevronRight size={15} className="shrink-0 text-[#c4c4c4]"/></>}
          <h3 className={`truncate bg-[linear-gradient(90deg,#111827,#4b5563)] bg-clip-text font-bold text-transparent ${compact ? 'text-[17px]' : 'text-[18px]'}`}>{title}</h3>
        </div>
        <div className="flex items-center gap-2">
          {!compact && <span className="inline-flex items-center gap-2 rounded-full border border-solid border-[#e5e5e5] py-1 pl-2 pr-3 text-[12px]"><img src={`${IMG}/shopify-bag.webp`} alt="Shopify" width={86} height={96} className="h-3.5 w-auto"/><span className="text-[#525252]">{STORE.domain}</span></span>}
          {!compact && <span className="mx-1 h-6 w-px bg-[#e5e5e5]"/>}
          {profileMenu}
        </div>
      </header>
      <div ref={main} className={`min-h-0 flex-1 overflow-y-auto bg-[#fcfcfc] [scrollbar-width:thin] ${compact ? 'p-4 pb-6' : 'p-6'}`}>
        <div key={JSON.stringify(view)} className="animate-demo-in">{page}</div>
      </div>
      {compact && <div className="relative z-20 grid h-[58px] shrink-0 grid-cols-4 border-0 border-t border-solid border-[#e5e5e5] bg-white" role="tablist" aria-label="Zyberon sections">
        {tabs.map(tab => <button key={tab.id} type="button" role="tab" aria-selected={tab.active} data-demo={tab.id} onClick={() => go(tab.view)} className={tabClass(tab.active)}>{tabMark(tab.active)}<tab.icon size={19} strokeWidth={tab.active ? 2.2 : 1.8}/>{tab.label}</button>)}
        <button type="button" role="tab" aria-selected={moreActive} onClick={() => setMore(open => !open)} aria-expanded={more} className={tabClass(moreActive)}>{tabMark(moreActive)}<Menu size={19} strokeWidth={moreActive ? 2.2 : 1.8}/>More</button>
      </div>}
    </div>

    {compact && more && <div className="absolute inset-x-0 bottom-[58px] top-14 z-30 animate-demo-in overflow-y-auto bg-white p-4" role="dialog" aria-label="All modules">
      <p className="px-2 pb-2 text-[12px] font-bold uppercase tracking-[.07em] text-[#6b7280]">All modules</p>
      <div className="grid gap-1">{MODULES.map(module => { const Icon = ICONS[module.id]; const live = module.id === 'ad-maker' || module.id === 'meta-ads'; return <button key={module.id} type="button" onClick={() => go(viewFor(module.id))} className="flex h-12 cursor-pointer items-center gap-3 rounded-xl border-0 bg-transparent px-2 text-left text-[14px] font-medium hover:bg-[#f3f4f6]"><span className="grid size-8 place-items-center rounded-lg bg-[#f3f4f6]"><Icon size={16}/></span><span className="min-w-0 flex-1 truncate">{module.title}</span>{live ? <Badge tone="green">Live</Badge> : <span className="text-[12px] text-[#737373]">Preview</span>}</button>; })}
        <button type="button" onClick={() => go({ page: 'settings' })} className="flex h-12 cursor-pointer items-center gap-3 rounded-xl border-0 bg-transparent px-2 text-left text-[14px] font-medium hover:bg-[#f3f4f6]"><span className="grid size-8 place-items-center rounded-lg bg-[#f3f4f6]"><Settings size={16}/></span>Settings</button></div>
    </div>}

    {detail && <Overlay compact={compact} label={detail.creative.headline} onClose={() => setDetail(null)}>
      <div data-demo="dialog" className={`relative flex w-full animate-demo-pop overflow-hidden bg-white shadow-2xl ${compact ? 'h-full flex-col' : 'h-[620px] max-w-[1010px] rounded-xl'}`}>
        <button type="button" data-demo="dialog-close" onClick={() => setDetail(null)} aria-label="Close" className={`${btn.base} absolute right-3 top-3 z-10 size-8 border-0 bg-white/90 p-0 text-[#0a0a0a] shadow hover:bg-white`}><X size={16}/></button>
        <div className={`flex items-center justify-center bg-[#141414] ${compact ? 'h-[290px] shrink-0 p-3' : 'w-[58%] p-6'}`}>
          <div className="shadow-[0_20px_50px_rgba(0,0,0,.45)]" style={{ width: `min(100%, ${Math.round((compact ? 266 : 568) / RATIO[detail.format])}px)` }}><CreativeView creative={detail.creative} format={detail.format}/></div>
        </div>
        <div className={`flex min-h-0 flex-col ${compact ? 'flex-1' : 'w-[42%]'}`}>
          <div className="min-h-0 flex-1 overflow-y-auto p-6 pb-4">
            <div className="flex flex-wrap items-center gap-1.5 pr-10">
              <Badge tone={detail.creative.kind === 'inspired' ? 'secondary' : 'solid'}>{detail.creative.kind === 'inspired' ? <Lightbulb size={12}/> : <Search size={12}/>}{detail.creative.kind === 'inspired' ? 'Inspired' : 'Deep Research'}</Badge>
              <Badge tone="outline">{FORMAT_LABEL[detail.format]}</Badge>
            </div>
            <h3 className="mt-3 text-[20px] font-bold leading-tight tracking-[-.01em]">{detail.creative.headline}</h3>
            <p className="mt-1 text-[12.5px] text-[#737373]">Angle: {detail.creative.angle.replace('Inspired · ', '')}{(() => { const job = jobs.find(j => j.id === detail.creative.jobId); return job ? ` · Generated ${job.created.toLowerCase()} · ${job.quality === 'high' ? 'High' : 'Medium'} quality · ${job.language}` : ''; })()}</p>
            <dl className="m-0 mt-4 grid gap-3.5 text-[13.5px]">
              <div><dt className="text-[12px] font-medium text-[#737373]">Primary text</dt><dd className="m-0 mt-1 leading-relaxed">{detail.creative.primary}</dd></div>
              <div className="grid grid-cols-2 gap-3">
                <div><dt className="text-[12px] font-medium text-[#737373]">Headline</dt><dd className="m-0 mt-1 font-medium leading-snug">{detail.creative.headline}</dd></div>
                <div><dt className="text-[12px] font-medium text-[#737373]">Description</dt><dd className="m-0 mt-1 leading-snug">{detail.creative.description}</dd></div>
              </div>
              <div><dt className="text-[12px] font-medium text-[#737373]">Call to action</dt><dd className="m-0 mt-1"><span className="inline-flex items-center gap-1.5 rounded-md border border-solid border-[#e5e5e5] bg-[#fafafa] px-2 py-1 text-[12.5px] font-medium">{detail.creative.cta === 'Learn more' ? 'Learn more' : 'Shop now'}<ChevronRight size={13}/></span></dd></div>
            </dl>
            {(() => { const product = productOf(detail.creative); return product && <div className="mt-4 flex items-center gap-3 rounded-lg border border-solid border-[#efefef] bg-[#fafafa] p-2.5">
              <ProductThumb product={product} className="size-11"/>
              <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{product.title}</span><span className="block truncate text-[12px] text-[#737373]">${product.price} · {productPath(product)}</span></span>
              <img src={`${IMG}/shopify-bag.webp`} alt="Shopify" width={86} height={96} className="h-4 w-auto shrink-0"/>
            </div>; })()}
          </div>
          <div className="flex gap-2 border-0 border-t border-solid border-[#e5e5e5] bg-[#fafafa] p-4">
            <button type="button" onClick={() => { const product = productOf(detail.creative); setDetail(null); go({ page: 'meta', tab: 'new' }, product); }} className={`${btn.base} ${btn.primary} ${btn.md} flex-1 px-3`}><BarChart3 size={15}/>Use in Meta campaign</button>
            <button type="button" disabled={saving} onClick={async () => { setSaving(true); try { await downloadCreative(detail.creative, detail.format); } finally { setSaving(false); } }} aria-label="Download PNG" className={`${btn.base} ${btn.outline} ${btn.md} px-3`}><Download size={15}/>{!compact && 'PNG'}</button>
            <button type="button" onClick={() => setConfirm({ kind: 'creative', creative: detail.creative })} aria-label="Delete creative" className={`${btn.base} ${btn.danger} ${btn.md} px-3`}><Trash2 size={15}/></button>
          </div>
        </div>
      </div>
    </Overlay>}

    {confirm && <Overlay compact={false} dim={!detail} label="Confirm delete" onClose={() => setConfirm(null)}>
      <div className="w-full max-w-[420px] animate-demo-pop rounded-xl border border-solid border-[#e5e5e5] bg-white p-6 shadow-[0_24px_60px_rgba(0,0,0,.3)]">
        <h3 className="text-[17px] font-semibold">{confirm.kind === 'creative' ? 'Delete this ad creative?' : 'Delete all ads for this product?'}</h3>
        <p className="mt-2 text-[14px] leading-relaxed text-[#737373]">This will delete <strong className="text-[#0a0a0a]">{confirm.kind === 'creative' ? confirm.creative.headline : confirm.job.product.title}</strong> from this sample workspace. You can bring it back with Reset demo data.</p>
        <div className="mt-5 flex gap-3"><button type="button" onClick={() => setConfirm(null)} className={`${btn.base} ${btn.outline} ${btn.md} flex-1`}>Cancel</button>
          <button type="button" onClick={() => { if (confirm.kind === 'creative') removeCreative(confirm.creative); else { setJobs(list => list.filter(j => j.id !== confirm.job.id)); toast({ title: 'Ads deleted', text: confirm.job.product.title }); } setConfirm(null); }} className={`${btn.base} ${btn.md} flex-1 border-0 bg-[#dc2626] text-white hover:bg-[#b91c1c]`}><Trash2 size={15}/>Delete</button></div>
      </div>
    </Overlay>}

    {campaign && <Overlay compact={compact} label="Campaign details" onClose={() => setCampaignId(null)}>
      <CampaignDetail campaign={campaign} compact={compact} onClose={() => setCampaignId(null)} onRetry={() => retry(campaign)}/>
    </Overlay>}

    <div className={`pointer-events-none absolute z-50 flex flex-col gap-2 ${compact ? 'inset-x-3 top-16' : 'right-5 top-[76px] w-[330px]'}`}>
      {toasts.map(t => <div key={t.id} role="status" className={`pointer-events-auto flex animate-demo-pop items-start gap-3 rounded-lg border border-solid bg-white p-3.5 shadow-[0_10px_30px_rgba(0,0,0,.14)] ${t.tone === 'error' ? 'border-[#fecaca]' : 'border-[#e5e5e5]'}`}>
        <span className={`mt-1 size-2 shrink-0 rounded-full ${t.tone === 'error' ? 'bg-[#ef4444]' : 'bg-[#22c55e]'}`}/>
        <div className="min-w-0 flex-1"><p className="text-[13px] font-semibold">{t.title}</p><p className="mt-0.5 text-[12px] leading-snug text-[#737373]">{t.text}</p>
          {t.action && <button type="button" onClick={() => { t.action?.run(); setToasts(list => list.filter(x => x.id !== t.id)); }} className={`${btn.base} ${btn.outline} mt-2 h-7 px-2.5 text-[12px]`}>{t.action.label}</button>}</div>
        <button type="button" onClick={() => setToasts(list => list.filter(x => x.id !== t.id))} aria-label="Dismiss" className="cursor-pointer border-0 bg-transparent p-0 text-[#a3a3a3] hover:text-black"><X size={14}/></button>
      </div>)}
    </div>
  </div>;
}

/** A campaign request: its settings, then the ad sets and ads it was drafted with. */
function CampaignDetail({ campaign, compact, onClose, onRetry }: { campaign: Campaign; compact: boolean; onClose: () => void; onRetry: () => void }) {
  const ads = useMemo(() => campaignCreatives(campaign.product, Math.max(1, campaign.adsPerSet + campaign.adsets - 1)), [campaign.product, campaign.adsPerSet, campaign.adsets]);
  const building = campaign.status === 'pending' || campaign.status === 'processing';
  const steps = [['pending', 'Accepted after the plan-limit check'], ['processing', 'Copy, images and ad sets are built'], ['drafted', 'Created in Meta as paused drafts']] as const;
  const reached = ['pending', 'processing', 'drafted'].indexOf(campaign.status);
  const audience = TARGETING.find(t => t.value === campaign.targeting)?.label ?? '';
  return <div className={`relative flex w-full animate-demo-pop flex-col overflow-hidden bg-white shadow-2xl ${compact ? 'h-full' : 'max-h-[700px] max-w-[640px] rounded-xl'}`} data-demo="campaign-detail">
    <div className="flex items-start gap-3 border-0 border-b border-solid border-[#efefef] p-5 pr-14">
      <ProductThumb product={campaign.product} className="size-12"/>
      <div className="min-w-0 flex-1"><h3 className="truncate text-[17px] font-semibold">{campaign.product.title}</h3>
        <div className="mt-1 flex flex-wrap items-center gap-2"><StatusBadge status={campaign.status}/><span className="text-[12px] text-[#737373]">Requested {campaign.created.toLowerCase()} · {productPath(campaign.product)}</span></div></div>
      <button type="button" onClick={onClose} aria-label="Close" className={`${btn.base} ${btn.ghost} absolute right-3 top-3 size-8 p-0`}><X size={16}/></button>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto p-5">
      <dl className={`m-0 grid gap-x-4 gap-y-3 rounded-lg bg-[#fafafa] p-4 text-[13px] ${compact ? 'grid-cols-2' : 'grid-cols-3'}`}>
        {[['Image source', campaign.imageSource === 'ai' ? 'AI-generated' : 'Product photos'], ['Audience', audience], ['Countries', campaign.countries.map(countryName).join(', ')],
          ['Daily budget', `$${totalBudget(campaign.budgetModel, campaign.budget, campaign.adsets)} (${campaign.budgetModel})`], ['Structure', `${campaign.adsets} ad sets × ${campaign.adsPerSet} ads`], ['Meta IDs', campaign.status === 'drafted' ? 'Stored with the request' : 'Assigned once drafted']].map(([k, v]) =>
          <div key={k} className="min-w-0"><dt className="text-[12px] text-[#737373]">{k}</dt><dd className="m-0 mt-0.5 font-medium leading-snug">{v}</dd></div>)}
      </dl>
      {campaign.status === 'error' ? <div className="mt-4 rounded-lg border border-solid border-[#fecaca] bg-[#fef2f2] p-3.5 text-[13px] text-[#b91c1c]"><p className="font-medium">Request failed</p><p className="mt-1">{campaign.error}</p>
        <button type="button" onClick={onRetry} className={`${btn.base} ${btn.primary} ${btn.sm} mt-3`}><RotateCcw size={14}/>Retry request</button></div>
        : <>
          <ol className="m-0 mt-4 grid list-none grid-cols-3 gap-2 p-0">{steps.map(([status, text], index) => <li key={status} className={`rounded-lg border border-solid p-2.5 text-[12px] leading-snug ${index <= reached ? 'border-[#e5e5e5] bg-white' : 'border-dashed border-[#e5e5e5] bg-[#fafafa] text-[#a3a3a3]'}`}>
            <span className="flex items-center gap-1.5 font-semibold capitalize text-[#0a0a0a]"><span className={`size-2 rounded-full ${index <= reached ? (index === reached && building ? 'bg-[#2563eb]' : 'bg-[#16a34a]') : 'bg-[#d4d4d4]'}`}/>{status}</span>
            <span className={`mt-1 block ${index <= reached ? 'text-[#525252]' : ''}`}>{text}</span></li>)}</ol>
          <h4 className="mt-5 text-[14px] font-semibold">Campaign structure</h4>
          <p className="mt-0.5 text-[12px] text-[#737373]">{campaign.status === 'drafted' ? 'Every ad set and ad is created paused, so nothing runs until you publish it in Meta.' : 'Ad sets appear here once the workflow has built them.'}</p>
          <div className="mt-3 grid gap-2.5">{Array.from({ length: campaign.adsets }, (_, set) => <div key={set} className="rounded-lg border border-solid border-[#ececec] p-3">
            <div className="flex items-center justify-between gap-3 text-[12.5px]"><span className="min-w-0 truncate font-medium">Ad set {set + 1} · {audience.replace(' (all genders)', '')} · {campaign.countries.join(', ')}</span><span className="shrink-0 text-[#737373]">{campaign.budgetModel === 'ABO' ? `$${campaign.budget}/day` : 'Campaign budget'}</span></div>
            <div className={`mt-2.5 grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-3'}`}>{Array.from({ length: campaign.adsPerSet }, (_, i) => { const ad = ads[(i + set) % ads.length]; return <div key={i} className="flex min-w-0 items-start gap-2.5 rounded-md bg-[#fafafa] p-2">
              <span className="w-12 shrink-0">{building ? <span className="block aspect-square animate-shimmer rounded bg-[linear-gradient(100deg,#f3f3f3_30%,#e6e6e6_50%,#f3f3f3_70%)] bg-[length:200%_100%]"/>
                : campaign.imageSource === 'ai' ? <span className="block overflow-hidden rounded shadow-[0_1px_2px_rgba(0,0,0,.15)]"><CreativeView creative={ad} format={campaign.format}/></span>
                : <ProductThumb product={campaign.product} className="aspect-square w-full"/>}</span>
              <span className="min-w-0 flex-1 pt-0.5"><span className="block text-[12px] font-medium text-[#737373]">Ad {i + 1}</span>
                {building ? <span className="mt-1.5 block h-2.5 w-4/5 rounded bg-[#ececec]"/> : <span className="mt-0.5 line-clamp-2 text-[12.5px] font-medium leading-snug">{ad.headline}</span>}</span>
            </div>; })}</div>
          </div>)}</div>
        </>}
      <p className="mt-4 text-[12px] leading-relaxed text-[#8a8a8a]">Statuses are simulated in this preview. In Zyberon the request goes to an n8n workflow, which reports status back for review.</p>
    </div>
  </div>;
}
