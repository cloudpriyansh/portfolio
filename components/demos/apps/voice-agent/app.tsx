'use client';

// AI Voice Agent dashboard, rebuilt from the source React app (AI-Outbound/src:
// layout/DashboardLayout, components/Sidebar, Header, MetricCard, MetricsChart,
// ProspectSummary, pages/Home and pages/Campaigns): the white w-64 sidebar with
// its blue-50 / border-r-4 active item, the gray-100 canvas, metric cards, the
// gradient status pills and the prospect details modal. Designed upward for the
// preview: a live call panel (streamed transcript, waveform, post-call outcome)
// and a hand-rolled SVG version of the Apex line chart. Data comes from ./engine.
import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { Ban, BarChart3, BookOpen, CalendarCheck, Check, ChevronLeft, ChevronRight, History, Home, Mail, Megaphone, Newspaper, Phone, PhoneCall, PhoneMissed, PhoneOutgoing, Plus, Search, Sparkles, Square, TrendingUp, Upload, Users, Voicemail, X, type LucideIcon } from 'lucide-react';
import { useStageLayout, useStagePaused } from '../../stage/stage';
import {
  AGENT, CALL_STATUS_LABEL, COMPANY, FILTERS, FIXED_CLOCK, FROM_NUMBER, MONTHS, SERIES, STATUS_LABEL, USER,
  callMatches, callView, campaignName, chipKeys, clockFrom, daily, dateOf, fmtDate, fmtDay, fmtDayTime, fmtDayTimeShort, fmtDuration, fmtTime, fmtTimeShort, importLeft, importSample, initialRecords, metrics, periods, queueFor, recordCall, relDay, relShort, scriptFor, timeline,
  type Analysis, type CallRecord, type CallScript, type CallStatus, type ChipKey, type Clock, type DayStats, type Filter, type Period, type Prospect, type Records, type SeriesKey, type Status, type Timeline,
} from './engine';
import { fastForward } from '../../stage/autopilot';

type View = 'home' | 'analysis' | 'users' | 'campaigns';
type Live = { id: string; script: CallScript; plan: Timeline; elapsed: number; recorded: boolean; prev: Status; attempt: number; campaign: string };
type Dialer = { running: boolean; queue: string[]; live: Live | null; last: Live | null; gap: number };
type Idle = { total: number; queue: number };

const FONT = "font-[ui-sans-serif,system-ui,'Segoe_UI',Roboto,'Helvetica_Neue',Arial,sans-serif]";
const B = 'border border-solid';
const NAV: { key: View; label: string; icon: LucideIcon }[] = [
  { key: 'home', label: 'Home', icon: Home }, { key: 'analysis', label: 'Analysis', icon: BarChart3 },
  { key: 'users', label: 'Users', icon: Users }, { key: 'campaigns', label: 'Campaigns', icon: Megaphone },
];
const TITLE: Record<View, string> = { home: 'Dashboard', analysis: 'Analysis', users: 'Users', campaigns: 'Campaigns' };
const PAGE = 25;
const reducedMotion = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');
const initials = (name: string) => name.split(' ').map(word => word[0]).join('').slice(0, 2).toUpperCase();
const firstName = (name: string) => name.split(' ')[0];

// Source getStatusColor(), plus a "contacted" pill for a call in progress. An unanswered call is an ordinary
// event, so its pill keeps the gradient but loses the glow.
const PILL: Record<Status, string> = {
  new: 'bg-gradient-to-r from-slate-400 to-slate-600 text-white',
  contacted: 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white shadow-[0_0_15px_rgba(59,130,246,.35)]',
  picked_up: 'bg-gradient-to-r from-emerald-400 via-green-500 to-teal-600 text-white shadow-[0_0_15px_rgba(16,185,129,.35)]',
  error: 'bg-gradient-to-r from-rose-400 to-rose-500 text-white',
};
function StatusPill({ status }: { status: Status }) {
  return <span key={status} className={`inline-flex animate-demo-pop items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none tracking-[.04em] ${PILL[status]}`}>
    {status === 'contacted' && <span className="size-1.5 animate-pulse rounded-full bg-white"/>}{STATUS_LABEL[status].toUpperCase()}
  </span>;
}
const CALL_PILL: Record<CallStatus, string> = { ended: 'bg-emerald-50 text-emerald-700 ring-emerald-200', voicemail_reached: 'bg-amber-50 text-amber-700 ring-amber-200', dial_no_answer: 'bg-rose-50 text-rose-700 ring-rose-200' };
const CallPill = ({ status }: { status: CallStatus }) => <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[12px] font-semibold ring-1 ${CALL_PILL[status]}`}>{CALL_STATUS_LABEL[status]}</span>;

const TONE = {
  violet: 'bg-violet-50 text-violet-700 border-violet-200', amber: 'bg-amber-50 text-amber-800 border-amber-200', pink: 'bg-pink-50 text-pink-700 border-pink-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200', slate: 'bg-slate-50 text-slate-600 border-slate-200', rose: 'bg-rose-50 text-rose-700 border-rose-200',
};
function Badge({ tone, icon: Icon, children }: { tone: keyof typeof TONE; icon?: LucideIcon; children: ReactNode }) {
  return <span className={`inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-md ${B} px-1.5 py-[3px] text-[12px] font-medium leading-4 ${TONE[tone]}`}>{Icon && <Icon size={12} className="shrink-0" aria-hidden="true"/>}<span className="truncate">{children}</span></span>;
}

/** The outcome fields of one call as chips; false and null fields are not shown. */
function outcomeChips(analysis: Analysis | null, optOut: boolean, clock: Clock, keys = chipKeys(analysis, optOut)) {
  return keys.map(key => {
    const a = analysis as Analysis;
    const chip: Record<ChipKey, () => [keyof typeof TONE, LucideIcon, string]> = {
      meeting: () => ['violet', CalendarCheck, `Meeting ${a.appointment_date_time ? fmtDayTimeShort(clock, a.appointment_date_time) : ''}`],
      callback: () => ['amber', History, `Call back ${a.call_back_date !== null ? fmtDay(clock, a.call_back_date) : ''}`],
      ebook: () => ['pink', BookOpen, 'Ebook sent'],
      newsletter: () => ['emerald', Newspaper, 'Newsletter'],
      email: () => ['slate', Mail, a.email ?? ''],
      optout: () => ['slate', Ban, 'Do not call'],
    };
    const [tone, icon, text] = chip[key]();
    return <Badge key={key} tone={tone} icon={icon}>{text}</Badge>;
  });
}

function FollowUp({ p, clock, stack }: { p: Prospect; clock: Clock; stack?: boolean }) {
  const items: ReactNode[] = [];
  if (p.appointment.interest && p.appointment.dateTime) items.push(<Badge key="a" tone="violet" icon={CalendarCheck}>{fmtDate(clock, p.appointment.dateTime.day)}, {fmtTimeShort(p.appointment.dateTime.minute)}</Badge>);
  else if (p.callBackDate !== null && p.callBackDate >= 0 && p.status !== 'contacted') items.push(<Badge key="c" tone="amber" icon={History}>{p.isCallBack ? 'Call back' : 'Retry'} {relShort(clock, p.callBackDate)}</Badge>);
  if (p.isEbook) items.push(<Badge key="e" tone="pink" icon={BookOpen}>Ebook sent</Badge>);
  if (p.doNotCall) items.push(<Badge key="d" tone="slate" icon={Ban}>Do not call</Badge>);
  if (!items.length && p.status === 'picked_up') items.push(<Badge key="n" tone="slate">No follow-up</Badge>);
  if (!items.length && p.status === 'error') items.push(<Badge key="x" tone="slate">Retries used</Badge>);
  return items.length ? <div className={`flex min-w-0 gap-1 ${stack ? 'flex-col items-start' : 'flex-wrap'}`}>{items}</div>
    : <span className={`whitespace-nowrap text-[12.5px] ${p.status === 'contacted' ? 'font-medium text-blue-600' : 'text-slate-500'}`}>{p.status === 'contacted' ? 'Call in progress' : 'Not called yet'}</span>;
}

/** Bars that move while someone speaks (WAAPI, so React does not re-render per frame). Holds while paused. */
function Waveform({ level, color, paused }: { level: 'speak' | 'idle'; color: string; paused: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const running = useRef<Animation[]>([]);
  useEffect(() => {
    const el = box.current;
    if (!el || reducedMotion()) return;
    const amp = level === 'speak' ? 1 : .22;
    running.current = ([...el.children] as HTMLElement[]).map((bar, i) => bar.animate(
      [{ transform: 'scaleY(.14)' }, { transform: `scaleY(${.14 + amp * (.3 + ((i * 37) % 60) / 100)})` }, { transform: `scaleY(${.14 + amp * (.1 + ((i * 53) % 45) / 100)})` }, { transform: `scaleY(${.14 + amp * (.35 + ((i * 29) % 50) / 100)})` }],
      { duration: (level === 'speak' ? 520 : 1500) + ((i * 71) % 380), iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' }));
    return () => { running.current.forEach(animation => animation.cancel()); running.current = []; };
  }, [level]);
  useEffect(() => { running.current.forEach(animation => { if (paused) animation.pause(); else animation.play(); }); }, [paused, level]);
  return <div ref={box} className="flex h-8 min-w-0 flex-1 items-center justify-between" aria-hidden="true">
    {Array.from({ length: 44 }, (_, i) => <span key={i} className="h-full w-[3px] rounded-full transition-colors duration-300" style={{ background: color, transform: `scaleY(${level === 'speak' ? .3 + ((i * 37) % 60) / 140 : .16 + ((i * 53) % 30) / 300})` }}/>)}
  </div>;
}

/** Monotone cubic (Fritsch–Carlson): smooth, but never overshoots its own data. */
function monotone(points: [number, number][]) {
  const n = points.length, f = (v: number) => v.toFixed(1);
  if (!n) return '';
  if (n === 1) return `M${f(points[0][0])},${f(points[0][1])}`;
  const slopes = points.slice(0, -1).map((p, i) => (points[i + 1][1] - p[1]) / (points[i + 1][0] - p[0]));
  const tangents = points.map((_, i) => i === 0 ? slopes[0] : i === n - 1 ? slopes[n - 2] : slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2);
  slopes.forEach((slope, i) => {
    if (slope === 0) { tangents[i] = 0; tangents[i + 1] = 0; return; }
    const a = tangents[i] / slope, b = tangents[i + 1] / slope, s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); tangents[i] = t * a * slope; tangents[i + 1] = t * b * slope; }
  });
  let d = `M${f(points[0][0])},${f(points[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = points[i], [x1, y1] = points[i + 1], h = (x1 - x0) / 3;
    d += ` C${f(x0 + h)},${f(y0 + tangents[i] * h)} ${f(x1 - h)},${f(y1 - tangents[i + 1] * h)} ${f(x1)},${f(y1)}`;
  }
  return d;
}

/** The source's Apex "Performance Metrics" chart, drawn in SVG: calls as a soft area, outcomes as lines. */
function Chart({ data, hidden, period, clock, compact }: { data: DayStats[]; hidden: SeriesKey[]; period: Period; clock: Clock; compact: boolean }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = compact ? 380 : 900, H = compact ? 220 : 250, L = compact ? 26 : 32, R = 12, T = 18, Bt = 26, fs = compact ? 13.5 : 12.5;
  const n = data.length;
  const visible = SERIES.filter(s => !hidden.includes(s.key));
  const max = Math.max(4, ...data.flatMap(d => d ? visible.map(s => d[s.key]) : [0]));
  const unit = max <= 8 ? 2 : max <= 16 ? 4 : max <= 40 ? 10 : 20;
  const top = Math.ceil(max / unit) * unit;
  const x = (i: number) => L + (W - L - R) * (i / Math.max(1, n - 1));
  const y = (v: number) => T + (H - T - Bt) * (1 - v / top);
  const empty = data.every(d => !d || d.calls === 0);
  const lastIndex = data.reduce((last, d, i) => d ? i : last, -1);
  const step = compact ? 7 : 3;
  const today = -period.start >= 0 && -period.start < n ? -period.start : null;
  const label = (i: number) => { const date = dateOf(clock, period.start + i); return `${String(date.getDate()).padStart(2, '0')} ${MONTHS[date.getMonth()].slice(0, 3)}`; };
  const hovered = hover !== null ? data[hover] : null;
  return <div className="relative">
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`Daily call metrics, ${period.label}`} onMouseLeave={() => setHover(null)}>
      <defs><linearGradient id="va-calls-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B82F6" stopOpacity=".2"/><stop offset="1" stopColor="#3B82F6" stopOpacity="0"/></linearGradient></defs>
      {Array.from({ length: top / unit + 1 }, (_, k) => <g key={k}>
        <line x1={L} x2={W - R} y1={y(k * unit)} y2={y(k * unit)} stroke={k ? '#eef0f3' : '#e2e8f0'} strokeWidth="1"/>
        <text x={L - 8} y={y(k * unit) + 4} textAnchor="end" fontSize={fs} fill="#64748b">{k * unit}</text>
      </g>)}
      {data.map((_, i) => (n - 1 - i) % step === 0 && <text key={i} x={x(i)} y={H - 6} textAnchor={i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle'} fontSize={fs} fill="#64748b">{label(i)}</text>)}
      {today !== null && <g><line x1={x(today)} x2={x(today)} y1={T} y2={H - Bt} stroke="#3B82F6" strokeDasharray="3 4" strokeWidth="1" opacity=".55"/><text x={today >= n - 3 ? x(today) - 4 : x(today)} y={T - 5} textAnchor={today >= n - 3 ? 'end' : 'middle'} fontSize={fs} fontWeight="600" fill="#2563eb">Today</text></g>}
      {hover !== null && hovered && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - Bt} stroke="#cbd5e1" strokeWidth="1"/>}
      {!empty && visible.map(series => {
        const points = data.flatMap((d, i) => d ? [[x(i), y(d[series.key])] as [number, number]] : []);
        const line = monotone(points);
        return <g key={series.key}>
          {series.key === 'calls' && points.length > 1 && <path d={`${line} L${points[points.length - 1][0].toFixed(1)},${H - Bt} L${points[0][0].toFixed(1)},${H - Bt} Z`} fill="url(#va-calls-area)" className="[transition:d_.6s_ease]"/>}
          <path d={line} fill="none" stroke={series.color} strokeWidth={series.key === 'calls' ? 2.25 : 2} strokeLinecap="round" strokeLinejoin="round" className="[transition:d_.6s_ease]"/>
          {[lastIndex, hover].map((i, k) => i !== null && i >= 0 && data[i] && (k === 0 || i !== lastIndex) && <circle key={k} cx={x(i)} cy={y((data[i] as Record<SeriesKey, number>)[series.key])} r={k ? 4 : 3.5} fill="#fff" stroke={series.color} strokeWidth="2"/>)}
        </g>;
      })}
      {data.map((d, i) => d && <rect key={i} x={x(i) - (W - L - R) / n / 2} y={T} width={(W - L - R) / n} height={H - T - Bt} fill="transparent" onMouseEnter={() => setHover(i)}/>)}
    </svg>
    {empty && <div className="absolute inset-0 grid place-items-center"><p className="rounded-lg bg-white/90 px-4 py-2 text-[13px] text-slate-500">No call activity in {period.label}.</p></div>}
    {hover !== null && hovered && !empty && <div className="pointer-events-none absolute top-2 z-10 min-w-[184px] rounded-lg bg-white px-3 py-2 text-[12px] shadow-[0_6px_20px_rgba(15,23,42,.16)] ring-1 ring-black/5" style={{ left: `clamp(0px, calc(${x(hover) / W * 100}% - 92px), calc(100% - 184px))` }}>
      <div className="mb-1 font-semibold text-slate-700">{label(hover)} {dateOf(clock, period.start + hover).getFullYear()}</div>
      {visible.map(s => <div key={s.key} className="flex items-center gap-2 text-slate-600"><span className="size-2 rounded-full" style={{ background: s.color }}/>{s.name}<b className="ml-auto pl-3 font-semibold text-slate-800">{hovered[s.key]}</b></div>)}
    </div>}
  </div>;
}

function Toast({ text, compact }: { text: string; compact: boolean }) {
  return <div className={`pointer-events-none absolute inset-x-0 z-50 flex justify-center px-4 ${compact ? 'bottom-[72px]' : 'bottom-5'}`}>
    <div role="status" className="animate-demo-pop rounded-lg bg-slate-900 px-4 py-2.5 text-[13px] text-white shadow-xl">{text}</div>
  </div>;
}

const TAG: Record<string, [string, string]> = {
  objection: ['Objection', 'bg-amber-100 text-amber-800'], handled: ['Objection handled', 'bg-emerald-100 text-emerald-800'], optout: ['No further contact', 'bg-rose-100 text-rose-700'],
  callback: ['Call-back requested', 'bg-amber-100 text-amber-800'], 'ebook-prospect': ['Ebook requested', 'bg-pink-100 text-pink-700'], 'ebook-agent': ['Ebook sent', 'bg-pink-100 text-pink-700'],
};
const Shimmer = ({ w }: { w: string }) => <div className={`h-3 ${w} animate-shimmer rounded bg-[linear-gradient(90deg,#e2e8f0_30%,#f8fafc_50%,#e2e8f0_70%)] bg-[length:200%_100%]`}/>;

type Step = { label: string; sub?: string; state: 'done' | 'active' | 'bad' | 'todo' };
function Steps({ steps }: { steps: Step[] }) {
  return <ol className="m-0 flex list-none flex-col gap-3 p-0 px-1 pt-1">
    {steps.map((step, i) => <li key={i} className="flex animate-demo-in items-start gap-3">
      <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[12px] font-semibold ${step.state === 'done' ? 'bg-emerald-100 text-emerald-700' : step.state === 'bad' ? 'bg-rose-100 text-rose-600' : step.state === 'active' ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-200' : 'bg-slate-100 text-slate-400'}`}>
        {step.state === 'done' ? <Check size={13} aria-hidden="true"/> : step.state === 'bad' ? <PhoneMissed size={12} aria-hidden="true"/> : step.state === 'active' ? <span className="size-3 animate-spin rounded-full border-2 border-solid border-blue-200 border-t-blue-600"/> : i + 1}
      </span>
      <span className="min-w-0 pt-[3px] leading-tight">
        <span className={`block text-[13px] ${step.state === 'todo' ? 'text-slate-400' : step.state === 'bad' ? 'font-medium text-rose-700' : step.state === 'active' ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>{step.label}</span>
        {step.sub && <span className="mt-0.5 block text-[12px] tabular-nums text-slate-500">{step.sub}</span>}
      </span>
    </li>)}
  </ol>;
}

/** The live call: Retell rings, the transcript streams, then call_analyzed fills the record. */
function LivePanel({ live, prospect, clock, compact, next, running, paused, idle, campaignLabel, onStop }: {
  live: Live | null; prospect: Prospect | undefined; clock: Clock; compact: boolean; next: { name: string; business: string; seconds: number } | null;
  running: boolean; paused: boolean; idle: Idle; campaignLabel: string; onStop: () => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const reduced = reducedMotion();
  const view = live ? callView(live.script, live.plan, live.elapsed, reduced) : null;
  const blocks = live && view ? `${live.id}:${live.attempt}:${view.lines.length}:${view.phase}:${view.revealed}` : '';
  const chars = view?.lines.reduce((sum, item) => sum + item.text.length, 0) ?? 0;
  // Keep the newest line (and then the outcome) in view inside the panel's own scroll area.
  useEffect(() => { const el = list.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: reduced ? 'auto' : 'smooth' }); }, [blocks, reduced]);
  useEffect(() => { const el = list.current; if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 120) el.scrollTo({ top: el.scrollHeight, behavior: reduced ? 'auto' : 'smooth' }); }, [chars, reduced]);
  const card = `flex min-h-0 flex-col overflow-hidden rounded-lg bg-white shadow-sm ${B} border-slate-200 ${compact ? '' : 'h-full'}`;
  const footer = (running || next) && <div className="flex h-11 shrink-0 items-center gap-2 border-0 border-t border-slate-100 px-4 text-[12.5px] text-slate-500">
    <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-blue-500"/><span className="truncate">{next ? `Next: ${next.name} in ${next.seconds}s` : 'Dialer running'}</span>
    <button type="button" onClick={onStop} className={`ml-auto inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md ${B} border-slate-200 bg-white px-2.5 py-1 text-[12px] font-medium text-slate-600 transition-colors hover:border-rose-300 hover:text-rose-600`}><Square size={10} aria-hidden="true"/>Stop</button>
  </div>;

  if (!live || !view || !prospect) {
    const title = next ? `Next call: ${next.name}` : idle.total === 0 ? 'No contacts yet' : idle.queue ? 'Ready to call' : 'All called';
    const copy = next ? `${next.business} · dialing in ${next.seconds}s` : idle.total === 0 ? 'Upload a CSV of names and phone numbers to start calling.'
      : idle.queue ? `Press Start dialing to call the ${idle.queue} new prospect${idle.queue === 1 ? '' : 's'} in this campaign. Call-backs run on their own schedule.` : 'Everyone in this campaign has been called. Results are in the table.';
    return <aside data-live-panel="" className={card} aria-label="Live call">
      <div className="flex h-[49px] shrink-0 items-center justify-between border-0 border-b border-slate-100 px-4"><h3 className="text-[14px] font-semibold text-slate-800">Live call</h3><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-medium text-slate-500">{next ? 'Up next' : 'Idle'}</span></div>
      <div className={`flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center ${compact ? 'py-6' : ''}`}>
        <span data-demo="live-header" className={`grid size-14 place-items-center rounded-full ${idle.queue || next ? 'bg-blue-50 text-blue-600' : 'bg-emerald-50 text-emerald-600'}`}>{idle.queue || next || idle.total === 0 ? <PhoneOutgoing size={24} aria-hidden="true"/> : <Check size={24} aria-hidden="true"/>}</span>
        <p className="text-[15px] font-semibold text-slate-800">{title}</p>
        <p className="max-w-[290px] text-[13px] leading-relaxed text-slate-500">{copy}</p>
        <div className="mt-1 rounded-lg bg-slate-50 px-3 py-2 text-[12px] text-slate-500"><b className="font-semibold text-slate-700">{AGENT}</b> · Retell voice agent · from <span className="tabular-nums">{FROM_NUMBER}</span></div>
      </div>
      {footer}
    </aside>;
  }

  const script = live.script;
  const connected = script.kind === 'connected';
  const first = firstName(prospect.name);
  const ringing = view.phase === 'ringing', talking = view.phase === 'connected', analyzed = view.phase === 'analyzed';
  const voicemail = script.status === 'voicemail_reached';
  const chip: [string, string] = ringing ? ['Ringing', 'bg-amber-50 text-amber-700'] : talking ? ['Connected', 'bg-emerald-50 text-emerald-700'] : !connected ? [voicemail ? 'Voicemail' : 'No answer', 'bg-rose-50 text-rose-700']
    : view.phase === 'ended' ? ['Call ended', 'bg-slate-100 text-slate-600'] : view.phase === 'analyzing' ? ['Analyzing', 'bg-indigo-50 text-indigo-700'] : ['Analyzed', 'bg-indigo-50 text-indigo-700'];
  const timer = ringing ? 'Calling…' : connected ? fmtDuration(view.seconds) : voicemail ? fmtDuration(script.durationSec) : 'Rang 0:30';
  const speaking = talking && (view.speaking === 'agent' || view.speaking === 'prospect');
  const color = ringing ? '#a5b4fc' : view.speaking === 'prospect' ? '#10B981' : view.speaking === 'agent' ? '#3B82F6' : '#cbd5e1';
  const stripLabel = ringing ? `Calling ${first}…` : view.speaking === 'agent' ? `${AGENT} (AI) speaking` : view.speaking === 'prospect' ? `${first} speaking` : 'Listening';
  const analysis = script.analysis;
  const keys = chipKeys(analysis, script.optOut);
  const steps: Step[] = connected ? [
    { label: 'Call placed via Retell', sub: `from ${FROM_NUMBER}`, state: 'done' },
    { label: 'Ringing', sub: prospect.phone, state: 'active' },
    { label: 'Connected', state: 'todo' },
    { label: 'Post-call analysis', state: 'todo' },
  ] : [
    { label: 'Call placed via Retell', sub: `from ${FROM_NUMBER}`, state: 'done' },
    { label: ringing ? 'Ringing' : voicemail ? 'Rang, then voicemail answered' : 'Rang for 30 seconds', sub: prospect.phone, state: ringing ? 'active' : 'done' },
    { label: ringing ? 'Waiting for an answer' : voicemail ? 'Voicemail: the agent hung up' : 'No answer', state: ringing ? 'todo' : 'bad' },
    { label: analyzed ? 'Prospect record updated' : 'Update prospect record', state: analyzed ? 'done' : ringing ? 'todo' : 'active' },
  ];

  return <aside data-live-panel="" className={card} aria-label="Live call" data-demo={ringing ? 'call-ringing' : connected ? 'call-connected' : undefined}>
    <div className="flex h-16 shrink-0 items-center gap-3 border-0 border-b border-slate-100 px-4">
      <span data-demo="live-header" className="relative grid size-10 shrink-0 place-items-center rounded-full bg-indigo-600 text-[13px] font-semibold text-white">
        {ringing && <span className={`absolute -inset-1 rounded-full ring-2 ring-indigo-300 ${reduced ? '' : 'animate-pulse'}`}/>}{initials(prospect.name)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14.5px] font-semibold text-slate-900">{prospect.name}</div>
        <div className="truncate text-[12.5px] text-slate-500">{prospect.business} · <span className="tabular-nums">{prospect.phone}</span></div>
      </div>
      <div className="flex h-10 shrink-0 flex-col items-end justify-between">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-semibold leading-4 ${chip[1]}`}>{talking && <span className="size-1.5 animate-pulse rounded-full bg-emerald-500"/>}{chip[0]}</span>
        <span className={`tabular-nums leading-4 ${ringing || timer.startsWith('Rang') ? 'text-[12.5px] text-slate-500' : 'text-[15px] font-semibold text-slate-800'}`} title="Call length. The preview plays calls faster than real time.">{timer}</span>
      </div>
    </div>
    {(ringing || talking) && <div className="flex h-11 shrink-0 items-center gap-3 border-0 border-b border-slate-100 bg-slate-50/70 px-4">
      <span className="flex w-[132px] shrink-0 items-center gap-2 text-[12.5px] font-medium text-slate-600"><span className="size-2 shrink-0 rounded-full transition-colors" style={{ background: color }}/><span className="truncate">{stripLabel}</span></span>
      {ringing
        ? <span className="flex flex-1 items-center gap-1.5" aria-hidden="true">{[0, 1, 2].map(i => <span key={i} className={`size-2 rounded-full bg-indigo-400 ${paused ? 'opacity-60' : 'motion-safe:animate-pulse'}`} style={{ animationDelay: `${i * 220}ms` }}/>)}</span>
        : <Waveform level={speaking ? 'speak' : 'idle'} color={color} paused={paused}/>}
    </div>}
    <div ref={list} onScroll={event => { event.currentTarget.dataset.fade = event.currentTarget.scrollTop > 4 ? '1' : ''; }} aria-label="Call transcript"
      className={`flex flex-col gap-2.5 overflow-y-auto px-3 py-3 [scrollbar-width:thin] data-[fade=1]:[mask-image:linear-gradient(to_bottom,transparent,#000_28px)] ${compact ? 'h-[360px] shrink-0' : 'min-h-0 flex-1'}`}>
      {(ringing || !connected) && <Steps steps={steps}/>}
      {ringing && <dl className="m-0 mt-2 grid animate-demo-in grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg bg-slate-50 p-3 text-[12.5px]">
        {[['Campaign', campaignLabel], ['Attempt', `${live.attempt}`], ['Agent', `${AGENT} (AI)`], ['Prospect status', 'Contacted']].map(([term, value]) => <div key={term} className="min-w-0">
          <dt className="text-[12px] font-semibold uppercase tracking-[.06em] text-slate-400">{term}</dt><dd className="m-0 mt-0.5 truncate font-medium text-slate-700">{value}</dd></div>)}
      </dl>}
      {connected && !ringing && view.lines.map(({ line, text, done }, i) => line.who === 'system'
        ? line.tag === 'booked' && analysis?.appointment_date_time
          ? <div key={i} data-demo="booking-card" className="my-1 flex shrink-0 animate-demo-pop items-center gap-3 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 px-3.5 py-3 text-white shadow-[0_8px_20px_rgba(99,102,241,.28)]">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/15"><CalendarCheck size={18} aria-hidden="true"/></span>
              <div className="min-w-0 flex-1"><div className="text-[14px] font-semibold">Advisory meeting booked</div><div className="text-[12.5px] text-white/85">{fmtDayTime(clock, analysis.appointment_date_time)} · 60 min (sample)</div></div>
            </div>
          : <div key={i} className={`mx-auto flex shrink-0 animate-demo-in items-center gap-1.5 rounded-full ${B} border-slate-200 bg-slate-50 px-2.5 py-1 text-[12px] font-medium text-slate-500`}><CalendarCheck size={12} aria-hidden="true"/>{text}</div>
        : <div key={i} className={`flex shrink-0 animate-demo-in flex-col ${line.who === 'agent' ? 'items-start' : 'items-end'}`}>
            <span className="mb-1 px-1 text-[12px] font-semibold uppercase tracking-[.06em] text-slate-400">{line.who === 'agent' ? `${AGENT} · AI` : first}</span>
            <div className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-[13.5px] leading-[1.5] text-slate-800 ${line.who === 'agent' ? 'rounded-tl-sm bg-blue-50' : 'rounded-tr-sm bg-slate-100'}`}>
              {text}{!done && <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-blink bg-slate-500"/>}
            </div>
            {line.tag && done && line.tag !== 'booked' && (() => { const [label, tone] = TAG[line.tag === 'ebook' ? `ebook-${line.who}` : line.tag]; return <span data-demo={line.tag === 'objection' ? 'objection' : undefined} className={`mt-1 animate-demo-in rounded px-1.5 py-0.5 text-[12px] font-semibold uppercase tracking-[.05em] ${tone}`}>{label}</span>; })()}
          </div>)}
      {connected && !ringing && !talking && <section data-demo="outcome" className="mt-1 shrink-0 animate-demo-in rounded-xl bg-white p-3.5 shadow-[0_1px_3px_rgba(15,23,42,.06)] ring-1 ring-slate-200">
        <h4 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-slate-800"><Sparkles size={14} className="text-indigo-500" aria-hidden="true"/>Post-call analysis</h4>
        {view.phase === 'ended' || !analysis ? <div className="mt-3 space-y-2"><Shimmer w="w-full"/><Shimmer w="w-2/3"/></div> : <>
          <p className="mt-2 animate-demo-in text-[13px] leading-[1.5] text-slate-700">{analysis.call_summary_info}</p>
          {view.revealed > 1 && <div className="mt-2.5 flex flex-wrap gap-1.5">{outcomeChips(analysis, script.optOut, clock, keys.slice(0, view.revealed - 1)).map(chipNode => <span key={chipNode.key} className="inline-flex min-w-0 max-w-full animate-demo-pop">{chipNode}</span>)}</div>}
        </>}
        {analyzed && <div data-demo="analysis-done" className="mt-3 flex animate-demo-in items-center gap-2 border-0 border-t border-slate-100 pt-2.5 text-[12.5px] text-slate-500"><Check size={14} className="text-emerald-600" aria-hidden="true"/>Prospect record updated<span className="ml-auto"><StatusPill status="picked_up"/></span></div>}
      </section>}
      {!connected && !ringing && <section data-demo={analyzed ? 'call-noanswer' : undefined} className="mt-2 shrink-0 animate-demo-in rounded-xl bg-white p-3.5 shadow-[0_1px_3px_rgba(15,23,42,.06)] ring-1 ring-slate-200">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-rose-50 text-rose-600">{voicemail ? <Voicemail size={17} aria-hidden="true"/> : <PhoneMissed size={17} aria-hidden="true"/>}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2"><h4 className="text-[13.5px] font-semibold text-slate-800">{voicemail ? 'Voicemail, no conversation' : 'No answer'}</h4>{analyzed && <StatusPill status="error"/>}</div>
            <p className="mt-0.5 text-[12.5px] leading-snug text-slate-500">{voicemail ? 'The agent hangs up instead of leaving a message.' : 'The line rang out without an answer.'}</p>
          </div>
        </div>
        {analyzed ? <div className="mt-3 animate-demo-in border-0 border-t border-slate-100 pt-3">
          <p className="text-[12.5px] text-slate-500">Attempt {live.attempt} · the call-back job dials again</p>
          <span className="relative mt-2 inline-flex"><Badge tone="amber" icon={History}>Retry {relDay(clock, 1)}</Badge><span data-demo="callback-badge" aria-hidden="true" className="pointer-events-none absolute left-full top-0 ml-1 h-4 w-4"/></span>
        </div> : <div className="mt-3 border-0 border-t border-slate-100 pt-3"><Shimmer w="w-1/2"/></div>}
      </section>}
    </div>
    {footer}
  </aside>;
}

/** Re-renders only the live panel on every dialer tick; the rest of the app renders on real changes. */
function LiveSlot({ dial, pulse, records, clock, compact, paused, idle, onStop }: { dial: { current: Dialer }; pulse: { current: Set<() => void> }; records: Records; clock: Clock; compact: boolean; paused: boolean; idle: Idle; onStop: () => void }) {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { const listeners = pulse.current; listeners.add(tick); return () => { listeners.delete(tick); }; }, [pulse]);
  const d = dial.current;
  const shown = d.live ?? d.last;
  const prospect = shown ? records.prospects.find(p => p.id === shown.id) : undefined;
  const upcoming = !d.live && d.running && d.queue.length ? records.prospects.find(p => p.id === d.queue[0]) : undefined;
  const next = upcoming ? { name: upcoming.name, business: upcoming.business, seconds: Math.max(1, Math.ceil(d.gap / 1000)) } : null;
  const campaign = records.campaigns.find(c => c.id === shown?.campaign);
  return <LivePanel live={shown} prospect={prospect} clock={clock} compact={compact} next={next} running={d.running} paused={paused} idle={idle} campaignLabel={campaign ? campaignName(campaign, clock) : ''} onStop={onStop}/>;
}

function Modal({ label, onClose, compact, children, demo }: { label: string; onClose: () => void; compact: boolean; children: ReactNode; demo?: string }) {
  return <div className={`absolute inset-0 z-40 flex animate-demo-in bg-slate-900/45 ${compact ? 'items-end' : 'items-center justify-center p-8'}`} onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={label} data-demo={demo} onClick={event => event.stopPropagation()} onKeyDown={event => { if (event.key === 'Escape') onClose(); }}
      className={`flex max-h-full w-full flex-col overflow-hidden bg-white shadow-2xl ${compact ? 'h-[92%] rounded-t-2xl' : 'max-w-[680px] rounded-2xl'}`}>{children}</div>
  </div>;
}

/** Where each prospect stands in its campaign, for the results bar. */
const BUCKETS = [
  { key: 'booked', label: 'Booked', dot: 'bg-violet-500' }, { key: 'callback', label: 'Call-back', dot: 'bg-amber-400' }, { key: 'ebook', label: 'Ebook only', dot: 'bg-pink-400' },
  { key: 'noanswer', label: 'No answer', dot: 'bg-rose-400' }, { key: 'declined', label: 'Declined', dot: 'bg-slate-400' }, { key: 'calling', label: 'On call', dot: 'bg-blue-500' },
] as const;
const bucketOf = (p: Prospect) => p.status === 'new' ? 'new' : p.status === 'contacted' ? 'calling' : p.appointment.interest ? 'booked' : p.isCallBack && (p.callBackDate ?? -1) >= 0 ? 'callback' : p.status === 'error' ? 'noanswer' : p.isEbook ? 'ebook' : 'declined';

export default function VoiceAgentApp() {
  const { compact } = useStageLayout();
  const paused = useStagePaused();
  const [clock, setClock] = useState<Clock>(FIXED_CLOCK);
  const [records, setRecords] = useState<Records>(() => initialRecords(FIXED_CLOCK));
  const [view, setView] = useState<View>('campaigns');
  const [campaign, setCampaign] = useState('c-nov');
  const [collapsed, setCollapsed] = useState(false);
  const [details, setDetails] = useState<string | null>(null);
  const [creating, setCreating] = useState<{ name: string; error: string } | null>(null);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState<{ id: number; text: string } | null>(null);
  const [periodKey, setPeriodKey] = useState('last30');
  const [hidden, setHidden] = useState<SeriesKey[]>([]);
  const [search, setSearch] = useState('');
  const [userCampaign, setUserCampaign] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [userLimit, setUserLimit] = useState(PAGE);
  const [callLimit, setCallLimit] = useState(PAGE);
  const [, force] = useReducer((n: number) => n + 1, 0);
  const dial = useRef<Dialer>({ running: false, queue: [], live: null, last: null, gap: 0 });
  const pulse = useRef(new Set<() => void>());
  const timers = useRef<number[]>([]);
  const menuRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const seq = useRef(1);
  const latest = useRef({ records, clock });
  latest.current = { records, clock };
  // The dialer's clock holds while the walkthrough is paused, and the gap before the next call waits while a dialog is open.
  const hold = useRef({ paused, dialog: false });
  hold.current = { paused, dialog: !!details || !!creating };

  // Dates are relative to the visitor's today; the first render uses a fixed day so server and client agree.
  useEffect(() => { const today = clockFrom(new Date()); setClock(today); setRecords(initialRecords(today)); }, []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  useEffect(() => {
    if (!menu) return;
    const close = (event: MouseEvent) => { if (!menuRef.current?.contains(event.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [menu]);
  // Phones show two series by default so the lines stay readable.
  useEffect(() => { setHidden(compact ? ['booked', 'callbacks', 'ebooks'] : []); }, [compact]);
  // Each view opens at its top.
  useEffect(() => { if (mainRef.current) mainRef.current.scrollTop = 0; }, [view]);
  useEffect(() => { setUserLimit(PAGE); }, [search, userCampaign]);
  useEffect(() => { setCallLimit(PAGE); }, [filter]);

  const toast = (text: string) => {
    const id = seq.current++;
    setNotice({ id, text });
    timers.current.push(window.setTimeout(() => setNotice(current => current?.id === id ? null : current), 3400));
  };

  const startCall = (id: string) => {
    const prospect = latest.current.records.prospects.find(p => p.id === id);
    if (!prospect) return;
    const script = scriptFor(prospect, latest.current.clock);
    dial.current.live = { id, script, plan: timeline(script), elapsed: 0, recorded: false, prev: prospect.status, attempt: prospect.retryCount + 1, campaign: prospect.campaign };
    // call_initiation_service: the prospect is "contacted" as soon as Retell accepts the call.
    setRecords(r => ({ ...r, prospects: r.prospects.map(p => p.id === id ? { ...p, status: 'contacted' } : p) }));
  };

  const d = dial.current;
  const busy = !!d.live || (d.running && d.queue.length > 0);
  useEffect(() => {
    if (!busy) return;
    let last = performance.now();
    const tick = window.setInterval(() => {
      // A chapter jump fast-forwards the calls it skips past.
      const now = performance.now(), dt = Math.min(250, now - last) * (fastForward.on ? 12 : 1);
      last = now;
      if (hold.current.paused) return;
      const state = dial.current;
      const live = state.live;
      if (live) {
        live.elapsed += dt;
        if (!live.recorded && live.elapsed >= live.plan.doneAt) {
          // The call_analyzed webhook: write the call and its analysis onto the prospect.
          live.recorded = true;
          const date = new Date();
          const call: CallRecord = { id: `call_${seq.current++}`, day: 0, minute: date.getHours() * 60 + date.getMinutes(), durationSec: live.script.durationSec, status: live.script.status, analysis: live.script.analysis, optOut: live.script.optOut };
          setRecords(r => ({ ...r, prospects: r.prospects.map(p => p.id === live.id ? recordCall({ ...p, retryCount: p.retryCount + 1 }, call) : p) }));
          state.last = live; state.live = null;
          if (state.running && state.queue.length) state.gap = 4000; else state.running = false;
        }
      } else if (state.running && state.queue.length) {
        if (!hold.current.dialog) state.gap -= dt;
        if (state.gap <= 0) startCall(state.queue.shift() as string);
      }
      pulse.current.forEach(render => render());
    }, 60);
    return () => clearInterval(tick);
    // startCall reads refs only, so the interval never needs a fresh copy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy]);

  // On a phone the live panel sits under the campaign card: bring each new call to the top of the screen.
  const liveKey = d.live ? `${d.live.id}:${d.live.attempt}` : null;
  useEffect(() => {
    const main = mainRef.current, panel = main?.querySelector<HTMLElement>('[data-live-panel]');
    if (!compact || !liveKey || view !== 'campaigns' || !main || !panel) return;
    main.scrollTo({ top: Math.max(0, panel.offsetTop - 12), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [liveKey, compact, view]);

  const nameOf = (id: string) => { const found = records.campaigns.find(c => c.id === id); return found ? campaignName(found, clock) : 'Campaign'; };
  const queue = queueFor(records, campaign);
  const startDialing = () => {
    if (d.running || d.live || !queue.length) return;
    d.running = true; d.queue = queue.slice(1); d.gap = 0; d.last = null;
    startCall(queue[0]);
    force();
  };
  const stopDialing = () => {
    const live = d.live;
    d.running = false; d.queue = []; d.gap = 0;
    if (live && !live.recorded) {
      setRecords(r => ({ ...r, prospects: r.prospects.map(p => p.id === live.id ? { ...p, status: live.prev } : p) }));
      d.live = null; d.last = null;
      toast('Dialer stopped. The call in progress was not recorded.');
    } else toast('Dialer stopped.');
    force();
  };
  const callNow = (id: string) => {
    if (d.live || d.running) return;
    const prospect = records.prospects.find(p => p.id === id);
    if (!prospect || prospect.doNotCall) return;
    setDetails(null); setView('campaigns'); setCampaign(prospect.campaign);
    d.queue = []; d.last = null;
    startCall(id);
    force();
  };
  const reset = () => {
    timers.current.forEach(clearTimeout); timers.current = [];
    dial.current = { running: false, queue: [], live: null, last: null, gap: 0 };
    setRecords(initialRecords(latest.current.clock)); setCampaign('c-nov'); setDetails(null); setCreating(null); setMenu(false); setSearch(''); setUserCampaign(''); setFilter('all'); setPeriodKey('last30'); setHidden(compact ? ['booked', 'callbacks', 'ebooks'] : []);
    toast('Sample data reset.');
  };
  const createCampaign = () => {
    if (!creating) return;
    const name = creating.name.trim();
    if (!name) return setCreating({ ...creating, error: 'Enter a campaign name.' });
    if (records.campaigns.some(c => campaignName(c, clock).toLowerCase() === name.toLowerCase())) return setCreating({ ...creating, error: 'A campaign with this name already exists.' });
    const id = `c-${seq.current++}`;
    setRecords(r => ({ ...r, campaigns: [...r.campaigns, { id, name }] }));
    setCampaign(id); setCreating(null); setView('campaigns');
    toast(`Campaign “${name}” created. Import contacts to start calling.`);
  };
  const importList = () => {
    const result = importSample(records, campaign);
    if (!result.added) return toast('The sample contact list is already imported.');
    setRecords(result.records);
    toast(`Imported ${result.added} contacts from contacts.csv (sample).`);
  };
  const go = (next: View) => { setView(next); setMenu(false); };

  const shown = d.live ?? d.last;
  const nextUp = !d.live && d.running && d.queue.length > 0;
  const periodList = useMemo(() => periods(clock), [clock]);
  const period = periodList.find(item => item.key === periodKey) ?? periodList[0];
  const m = useMemo(() => metrics(records), [records]);
  const todayCalls = useMemo(() => records.prospects.flatMap(p => p.calls).filter(call => call.day === 0), [records]);
  const days = useMemo(() => daily(records, period), [records, period]);
  const inCampaign = records.prospects.filter(p => p.campaign === campaign);
  const called = inCampaign.filter(p => p.status !== 'new').length;
  const selected = details ? records.prospects.find(p => p.id === details) : undefined;
  const liveProspect = d.live ? records.prospects.find(p => p.id === d.live?.id) : undefined;
  const idle: Idle = { total: inCampaign.length, queue: queue.length };

  const select = `cursor-pointer rounded-lg ${B} border-slate-300 bg-white px-3 py-2 text-[13.5px] text-slate-700 outline-none transition-colors hover:border-slate-400 focus:border-blue-500 focus:shadow-[0_0_0_3px_rgba(59,130,246,.2)]`;
  const primary = 'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg border-0 bg-blue-500 px-4 py-2 text-[13.5px] font-medium text-white transition-colors hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50';
  const secondary = `inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg ${B} border-slate-300 bg-white px-3 py-2 text-[13.5px] font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50`;
  const settled = `inline-flex cursor-not-allowed items-center justify-center gap-2 whitespace-nowrap rounded-lg ${B} border-slate-200 bg-slate-100 px-4 py-2 text-[13.5px] font-medium text-slate-500`;
  const detailsButton = (p: Prospect) => <button type="button" data-demo={`details-${p.id}`} onClick={() => setDetails(p.id)} className="cursor-pointer whitespace-nowrap rounded-full border-0 bg-gradient-to-r from-blue-500 to-blue-600 px-3 py-1.5 text-[12px] font-medium text-white transition-shadow hover:shadow-[0_0_15px_rgba(59,130,246,.35)]">View Details</button>;
  const onCall = (p: Prospect) => d.live?.id === p.id;
  const onCallChip = <span className="inline-flex h-[18px] items-center gap-1 rounded-full bg-blue-100 px-1.5 text-[12px] font-semibold text-blue-700"><span className="size-1.5 animate-pulse rounded-full bg-blue-500"/>On call</span>;

  // ---------------------------------------------------------------- campaigns
  const importButton = <button type="button" onClick={importList} disabled={!importLeft(records)} className={secondary} title={importLeft(records) ? 'Adds contacts from a bundled sample CSV' : 'The sample contact list is already imported'}><Upload size={14} aria-hidden="true"/>{compact ? <span className="sr-only">Import contacts</span> : 'Import CSV'}</button>;
  const dialButton = d.running || d.live
    ? <button type="button" data-demo="stop-dialing" onClick={stopDialing} className={`${primary} bg-rose-500 hover:bg-rose-600`}><Square size={13} aria-hidden="true"/>Stop dialer</button>
    : !inCampaign.length
      ? <button type="button" onClick={importList} disabled={!importLeft(records)} className={primary}><Upload size={15} aria-hidden="true"/>Import contacts</button>
      : queue.length
        ? <button type="button" data-demo="start-dialing" onClick={startDialing} className={primary}><PhoneOutgoing size={15} aria-hidden="true"/>Start dialing · {queue.length}</button>
        : <button type="button" disabled title="Everyone in this campaign has been called" className={settled}><Check size={15} aria-hidden="true"/>All called</button>;
  const campaignSelect = <select data-demo="campaign-select" aria-label="Select campaign" value={campaign} onChange={event => setCampaign(event.target.value)} className={`${select} ${compact ? 'min-w-0 flex-1' : 'w-[270px]'}`}>
    {records.campaigns.map(c => <option key={c.id} value={c.id}>{campaignName(c, clock)}</option>)}
  </select>;
  const counts = Object.fromEntries(BUCKETS.map(b => [b.key, inCampaign.filter(p => bucketOf(p) === b.key).length])) as Record<typeof BUCKETS[number]['key'], number>;
  const results = <section aria-label="Campaign results" className={`shrink-0 rounded-lg bg-white px-4 py-3.5 shadow-sm ${B} border-slate-200`}>
    <div className="flex items-baseline justify-between gap-3"><h3 className="text-[14px] font-semibold text-slate-800">Campaign results</h3><span className="text-[12.5px] text-slate-500"><b className="font-semibold tabular-nums text-slate-800">{called}</b> of {inCampaign.length} called</span></div>
    <div className="mt-2.5 flex h-2 gap-px overflow-hidden rounded-full bg-slate-100">{BUCKETS.map(b => counts[b.key] > 0 && <span key={b.key} className={`${b.dot} transition-[flex-grow] duration-500`} style={{ flexGrow: counts[b.key], flexBasis: 0 }}/>)}{inCampaign.length - called > 0 && <span className="bg-slate-100" style={{ flexGrow: inCampaign.length - called, flexBasis: 0 }}/>}</div>
    <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-slate-600">{BUCKETS.filter(b => b.key !== 'calling' || counts.calling).map(b => <span key={b.key} className="inline-flex items-center gap-1.5"><span className={`size-2 rounded-full ${b.dot}`}/>{b.label}<b className="font-semibold tabular-nums text-slate-800">{counts[b.key]}</b></span>)}</div>
  </section>;
  const emptyCampaign = <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
    <span className="grid size-12 place-items-center rounded-full bg-blue-50 text-blue-600"><Upload size={20} aria-hidden="true"/></span>
    <p className="text-[14px] font-semibold text-slate-700">No prospects in this campaign yet</p>
    <p className="max-w-[300px] text-[13px] text-slate-500">Upload a CSV of names and phone numbers to start calling.</p>
  </div>;
  const prospectsHeader = <div className="flex h-[49px] shrink-0 items-center justify-between gap-3 border-0 border-b border-slate-100 px-4">
    <h3 className="flex items-center gap-2 text-[14px] font-semibold text-slate-800">Prospects<span className="rounded-full bg-slate-100 px-2 py-0.5 text-[12px] font-semibold tabular-nums text-slate-600">{inCampaign.length}</span></h3>
    <span className="text-[12.5px] text-slate-500">{compact ? `${called} of ${inCampaign.length} called` : <>Calling from <span className="tabular-nums">{FROM_NUMBER}</span></>}</span>
  </div>;

  const campaignsView = compact ? <div className="flex flex-col gap-3">
    <section className="rounded-lg bg-white p-3.5 shadow-lg">
      <div className="flex items-center gap-2">{campaignSelect}{importButton}<button type="button" data-demo="create-campaign" onClick={() => setCreating({ name: '', error: '' })} className={`${primary} px-3`}><Plus size={15} aria-hidden="true"/><span className="sr-only">Create Campaign</span></button></div>
      <div className="mt-3 flex items-center justify-between gap-3"><p className="text-[13px] text-slate-500">{inCampaign.length} prospects · <b className="font-semibold text-slate-700">{queue.length} to call</b></p>{dialButton}</div>
    </section>
    {(shown || nextUp) && <LiveSlot dial={dial} pulse={pulse} records={records} clock={clock} compact paused={paused} idle={idle} onStop={stopDialing}/>}
    <section className={`overflow-hidden rounded-lg bg-white shadow-sm ${B} border-slate-200`} aria-label="Campaign prospects">
      {prospectsHeader}
      {!inCampaign.length ? emptyCampaign : <ul className="m-0 list-none divide-y divide-slate-100 p-0">
        {inCampaign.map(p => <li key={p.id} className={`flex items-center gap-3 px-4 py-3 ${onCall(p) ? 'bg-blue-50/70' : ''}`}>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2"><span className="truncate text-[14px] font-semibold text-slate-900">{p.name}</span>{onCall(p) && onCallChip}</div>
            <div className="truncate text-[12.5px] text-slate-600">{p.business}</div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5"><StatusPill status={p.status}/><FollowUp p={p} clock={clock}/></div>
          </div>
          {detailsButton(p)}
        </li>)}
      </ul>}
    </section>
    {inCampaign.length > 0 && results}
  </div> : <div className="flex h-full flex-col gap-4">
    <section className="shrink-0 rounded-lg bg-white px-5 py-4 shadow-lg">
      <div className="flex items-end gap-3">
        <label className="flex flex-col gap-1.5 text-[12.5px] font-semibold text-gray-700">Select Campaign{campaignSelect}</label>
        <p className="whitespace-nowrap pb-2.5 text-[13px] text-slate-500">{inCampaign.length} prospects · <b className="font-semibold text-slate-700">{queue.length} to call</b></p>
        <span className="flex-1"/>
        {importButton}
        <button type="button" data-demo="create-campaign" onClick={() => setCreating({ name: '', error: '' })} className={secondary}><Plus size={15} aria-hidden="true"/>Create Campaign</button>
        {dialButton}
      </div>
    </section>
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <section className={`flex min-h-0 flex-col overflow-hidden rounded-lg bg-white shadow-sm ${B} border-slate-200 ${inCampaign.length ? '' : 'flex-1'}`} aria-label="Campaign prospects">
          {prospectsHeader}
          {!inCampaign.length ? emptyCampaign : <div className="min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-width:thin]">
            <table className="w-full table-fixed border-collapse text-left">
              <colgroup><col/><col className="w-[124px]"/><col className="w-[148px]"/><col className="w-[118px]"/></colgroup>
              <thead className="sticky top-0 z-[1] bg-gradient-to-r from-slate-100 to-slate-50"><tr>{['Prospect', 'Status', 'Follow-up', ''].map((h, i) => <th key={i} className={`whitespace-nowrap py-2.5 text-[12px] font-bold uppercase tracking-wider text-slate-600 ${i === 0 ? 'pl-4 pr-3' : 'px-2.5'}`}>{h}</th>)}</tr></thead>
              <tbody>{inCampaign.map((p, i) => <tr key={p.id} className={`border-0 border-t border-slate-100 transition-colors ${onCall(p) ? 'bg-blue-50' : i % 2 ? 'bg-slate-100/50' : 'bg-white'} hover:bg-slate-50`}>
                <td className="py-2.5 pl-4 pr-3 align-middle"><div className="truncate text-[14px] font-semibold leading-5 text-slate-900">{p.name}</div><div className="truncate text-[12.5px] leading-[18px] text-slate-600">{p.business}</div><div className="flex h-[18px] items-center gap-2 text-[12px] tabular-nums text-slate-500">{p.phone}{onCall(p) && onCallChip}</div></td>
                <td className="px-2.5 py-2.5"><StatusPill status={p.status}/></td>
                <td className="px-2 py-2.5"><FollowUp p={p} clock={clock} stack/></td>
                <td className="py-2.5 pl-2 pr-4 text-right">{detailsButton(p)}</td>
              </tr>)}</tbody>
            </table>
          </div>}
        </section>
        {inCampaign.length > 0 && results}
      </div>
      <div className="w-[380px] shrink-0"><LiveSlot dial={dial} pulse={pulse} records={records} clock={clock} compact={false} paused={paused} idle={idle} onStop={stopDialing}/></div>
    </div>
  </div>;

  // ---------------------------------------------------------------- home
  const cards: { id: string; title: string; value: string | number; icon: LucideIcon; tone: string; today?: number }[] = [
    { id: 'calls-made', title: 'Total Calls Made', value: m.calls, icon: Phone, tone: 'bg-blue-500/10 text-blue-600', today: todayCalls.length },
    { id: 'calls-connected', title: 'Calls Connected', value: m.connected, icon: PhoneCall, tone: 'bg-green-500/10 text-green-600', today: todayCalls.filter(c => c.status === 'ended').length },
    { id: 'appointments', title: 'Appointments Booked', value: m.booked, icon: CalendarCheck, tone: 'bg-purple-500/10 text-purple-600', today: todayCalls.filter(c => c.analysis?.appointment_interest).length },
    { id: 'callbacks', title: 'Call-backs Scheduled', value: m.callbacks, icon: History, tone: 'bg-yellow-500/10 text-yellow-600' },
    { id: 'ebooks', title: 'Ebooks Sent', value: m.ebooks, icon: BookOpen, tone: 'bg-pink-500/10 text-pink-600', today: todayCalls.filter(c => c.analysis?.ebook).length },
    { id: 'conversion', title: 'Conversion Rate', value: `${m.conversion.toFixed(2)}%`, icon: TrendingUp, tone: 'bg-red-500/10 text-red-600' },
  ];
  const homeView = <div className="flex flex-col gap-4">
    {!compact && <h2 className="m-0 mt-1 text-2xl font-bold text-gray-800">Dashboard Overview</h2>}
    <div className={`grid ${compact ? 'grid-cols-2 gap-3' : 'grid-cols-3 gap-4'}`}>
      {cards.map(card => <div key={card.id} data-demo={`metric-${card.id}`} className={`rounded-lg bg-white shadow-sm transition-shadow duration-300 hover:shadow-md ${compact ? 'p-3' : 'p-5'}`}>
        <div className="flex items-center">
          <div className={`shrink-0 rounded-lg ${card.tone} ${compact ? 'p-2' : 'p-3'}`}><card.icon size={compact ? 18 : 22} aria-hidden="true"/></div>
          <div className={compact ? 'ml-2.5 min-w-0' : 'ml-4'}>
            <h3 className={`font-medium text-gray-500 ${compact ? 'truncate text-[12px]' : 'text-sm'}`}>{card.title}</h3>
            <div className="flex items-baseline gap-2"><span key={String(card.value)} className={`inline-block animate-demo-pop font-semibold tabular-nums text-gray-900 ${compact ? 'text-xl' : 'text-2xl'}`}>{card.value}</span>
              {!!card.today && <span key={`t${card.today}`} className="animate-demo-in whitespace-nowrap text-[12px] font-semibold text-emerald-600">+{card.today} today</span>}</div>
          </div>
        </div>
      </div>)}
    </div>
    <section className={`rounded-lg bg-white shadow-sm ${compact ? 'p-4' : 'p-6'}`} aria-label="Performance metrics">
      <div className={`mb-4 flex gap-3 ${compact ? 'flex-col' : 'items-center'}`}>
        <div className="flex items-center"><h3 className={`font-semibold text-gray-800 ${compact ? 'text-[16px]' : 'text-lg'}`}>Performance Metrics</h3><span data-demo="dash-rest" aria-hidden="true" className="h-6 w-40"/></div>
        {!compact && <span className="flex-1"/>}
        <select aria-label="Period" data-demo="chart-period" value={period.key} onChange={event => setPeriodKey(event.target.value)} className={select}>{periodList.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select>
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        {SERIES.map(s => { const on = !hidden.includes(s.key); return <button key={s.key} type="button" aria-pressed={on} onClick={() => setHidden(list => on ? [...list, s.key] : list.filter(k => k !== s.key))}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border-0 px-3 py-1 text-[12.5px] font-medium transition ${on ? '' : 'bg-gray-100 text-gray-500'}`} style={on ? { background: `${s.color}1f`, color: s.color === '#F59E0B' ? '#B45309' : s.color } : undefined}>
          <span className="size-2 rounded-full" style={{ background: on ? s.color : '#cbd5e1' }}/>{s.name}</button>; })}
      </div>
      <Chart data={days} hidden={hidden} period={period} clock={clock} compact={compact}/>
    </section>
  </div>;

  // ---------------------------------------------------------------- users
  const q = search.trim().toLowerCase();
  const people = records.prospects.filter(p => (!userCampaign || p.campaign === userCampaign) && (!q || `${p.name} ${p.business} ${p.phone} ${STATUS_LABEL[p.status]}`.toLowerCase().includes(q)));
  const more = (left: number, onMore: () => void) => left > 0 && <div className="flex justify-center border-0 border-t border-slate-100 p-3"><button type="button" onClick={onMore} className={secondary}>Show {Math.min(PAGE, left)} more</button></div>;
  const usersView = <section className="overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-200">
    <div className={compact ? 'p-4' : 'px-6 pb-4 pt-6'}>
      <div className={`flex gap-3 ${compact ? 'flex-col' : 'items-center justify-between'}`}>
        <h2 className="m-0 text-xl font-semibold text-gray-700">Prospects Call Status</h2>
        <div className={`flex gap-3 ${compact ? 'flex-col' : 'items-center'}`}>
          <label className="relative block"><span className="sr-only">Search prospects</span><Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true"/>
            <input data-demo="search" value={search} onChange={event => setSearch(event.target.value.slice(0, 60))} placeholder="Search name, business or phone" className={`${select} cursor-text pl-8 ${compact ? 'w-full' : 'w-[250px]'}`}/></label>
          <select aria-label="Campaign" value={userCampaign} onChange={event => setUserCampaign(event.target.value)} className={select}><option value="">All Campaigns</option>{records.campaigns.map(c => <option key={c.id} value={c.id}>{campaignName(c, clock)}</option>)}</select>
        </div>
      </div>
      <p className="mt-2 text-[12.5px] text-slate-500">Showing {Math.min(userLimit, people.length)} of {people.length} prospects</p>
    </div>
    {!people.length ? <div className="flex flex-col items-center gap-3 px-6 pb-10 pt-4 text-center">
      <p className="text-[14px] text-slate-600">No prospects match “{search.trim() || 'this filter'}”.</p>
      <button type="button" onClick={() => { setSearch(''); setUserCampaign(''); }} className={secondary}>Clear filters</button>
    </div> : compact ? <ul className="m-0 list-none divide-y divide-slate-100 border-0 border-t border-slate-100 p-0">
      {people.slice(0, userLimit).map(p => <li key={p.id} className="flex items-center gap-3 px-4 py-3"><div className="min-w-0 flex-1"><div className="truncate text-[14px] font-semibold text-slate-900">{p.name}</div><div className="truncate text-[12.5px] tabular-nums text-slate-500">{p.phone}</div><div className="mt-1.5"><StatusPill status={p.status}/></div></div>{detailsButton(p)}</li>)}
    </ul> : <table className="w-full table-fixed border-collapse text-left">
      <colgroup><col/><col className="w-[190px]"/><col className="w-[160px]"/><col className="w-[150px]"/></colgroup>
      <thead className="bg-gradient-to-r from-slate-100 to-slate-50"><tr>{['Name', 'Phone Number', 'Status', 'Actions'].map(h => <th key={h} className="px-6 py-3 text-[12px] font-bold uppercase tracking-wider text-slate-600">{h}</th>)}</tr></thead>
      <tbody>{people.slice(0, userLimit).map((p, i) => <tr key={p.id} className={`border-0 border-t border-slate-200 ${i % 2 ? 'bg-slate-100/50' : 'bg-white'} transition-colors hover:bg-slate-50`}>
        <td className="px-6 py-3"><div className="truncate text-[14px] font-semibold text-slate-900">{p.name}</div><div className="truncate text-[12.5px] text-slate-500">{p.business}</div></td>
        <td className="px-6 py-3 text-[13px] tabular-nums text-slate-600">{p.phone}</td>
        <td className="px-6 py-3"><StatusPill status={p.status}/></td>
        <td className="px-6 py-3">{detailsButton(p)}</td>
      </tr>)}</tbody>
    </table>}
    {more(people.length - userLimit, () => setUserLimit(limit => limit + PAGE))}
  </section>;

  // ---------------------------------------------------------------- analysis
  const calls = useMemo(() => records.prospects.flatMap(p => p.calls.map(call => ({ p, call }))).sort((a, b) => b.call.day - a.call.day || b.call.minute - a.call.minute), [records]);
  const callRows = calls.filter(row => callMatches(row.call, filter));
  const analysisView = <section className="overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-slate-200">
    <div className={compact ? 'p-4' : 'px-6 pb-4 pt-6'}>
      <h2 className={`m-0 ${compact ? 'text-[18px]' : 'text-2xl'} font-bold text-gray-800`}>Call Analysis</h2>
      <p className="mt-1.5 text-[13px] text-slate-500">Every analyzed call with the fields Retell returned in <code className="rounded bg-slate-100 px-1 font-mono text-[12px]">custom_analysis_data</code>.</p>
      <div className={`mt-4 flex gap-2 ${compact ? '-mx-4 overflow-x-auto px-4 [scrollbar-width:none]' : 'flex-wrap'}`} role="tablist" aria-label="Filter calls">
        {FILTERS.map(f => <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} onClick={() => setFilter(f.key)}
          className={`shrink-0 cursor-pointer whitespace-nowrap rounded-full ${B} px-3 py-1 text-[12.5px] font-medium transition ${filter === f.key ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300'}`}>{f.label} <span className="tabular-nums opacity-70">{calls.filter(row => callMatches(row.call, f.key)).length}</span></button>)}
      </div>
    </div>
    {!callRows.length ? <p className="px-6 pb-8 text-[13px] text-slate-500">No calls in this group yet.</p> : <ul className="m-0 list-none divide-y divide-slate-100 border-0 border-t border-slate-100 p-0">
      {callRows.slice(0, callLimit).map(({ p, call }) => <li key={call.id}>
        <button type="button" onClick={() => setDetails(p.id)} className={`grid w-full cursor-pointer items-center gap-x-4 gap-y-1 border-0 text-left transition-colors hover:bg-slate-50 ${compact ? 'grid-cols-[minmax(0,1fr)_auto] px-4 py-3' : 'grid-cols-[180px_132px_44px_minmax(0,1fr)_auto] px-6 py-3'} ${call.day === 0 ? 'bg-blue-50/40' : 'bg-white'}`}>
          <span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold text-slate-900">{p.name}</span><span className="block truncate text-[12.5px] text-slate-500">{p.business}</span></span>
          <span className="text-[12.5px] tabular-nums text-slate-500">{call.day === 0 ? 'Today' : fmtDay(clock, call.day)}, {fmtTime(call.minute)}</span>
          {!compact && <span className="text-[12.5px] tabular-nums text-slate-500">{call.durationSec ? fmtDuration(call.durationSec) : '–'}</span>}
          <span className={`min-w-0 text-[13px] leading-snug ${compact ? 'col-span-2' : ''} ${call.analysis ? 'text-slate-700' : 'text-slate-500'}`}>{call.analysis ? call.analysis.call_summary_info : call.status === 'voicemail_reached' ? 'Voicemail, no conversation' : 'No answer'}</span>
          <span className={`flex flex-wrap gap-1 ${compact ? 'col-span-2' : 'justify-end'}`}>
            {call.analysis?.appointment_interest && <Badge tone="violet" icon={CalendarCheck}>Booked</Badge>}
            {call.analysis?.call_back_request && <Badge tone="amber" icon={History}>Call-back</Badge>}
            {call.analysis?.ebook && <Badge tone="pink" icon={BookOpen}>Ebook</Badge>}
            {call.optOut && <Badge tone="slate" icon={Ban}>Do not call</Badge>}
            {!call.analysis && <Badge tone="amber" icon={History}>Retry</Badge>}
          </span>
        </button>
      </li>)}
    </ul>}
    {more(callRows.length - callLimit, () => setCallLimit(limit => limit + PAGE))}
  </section>;

  const content = view === 'home' ? homeView : view === 'analysis' ? analysisView : view === 'users' ? usersView : campaignsView;
  const liveChip = d.live && liveProspect && <button type="button" onClick={() => go('campaigns')} className="inline-flex cursor-pointer items-center gap-2 rounded-full border-0 bg-emerald-50 px-3 py-1.5 text-[12.5px] font-medium text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100">
    <span className="size-2 animate-pulse rounded-full bg-emerald-500"/>{compact ? 'On call' : `On call · ${liveProspect.name}`}</button>;
  const avatar = <div className="relative" ref={menuRef}>
    <button type="button" onClick={() => setMenu(open => !open)} aria-expanded={menu} aria-haspopup="menu" className="group flex cursor-pointer items-center gap-3 border-0 bg-transparent p-0">
      {!compact && <span className="max-w-[150px] truncate text-sm text-gray-700">{USER.name}</span>}
      <span className={`grid place-items-center rounded-full bg-indigo-600 font-medium text-white ring-4 ring-transparent transition-all group-hover:ring-indigo-100 ${compact ? 'size-9 text-[12px]' : 'size-10 text-sm'}`}>{initials(USER.name)}</span>
    </button>
    {menu && <div className="absolute right-0 top-12 z-30 w-64 animate-demo-in rounded-lg bg-white py-2 shadow-lg ring-1 ring-black/5" role="menu">
      <div className="border-0 border-b border-gray-100 px-4 py-3"><div className="text-sm font-medium text-gray-900">{USER.name}</div><div className="mt-1 truncate text-sm text-gray-500">{USER.email}</div></div>
      <div className="px-2 pt-2"><button type="button" role="menuitem" onClick={reset} className="w-full cursor-pointer rounded-md border-0 bg-transparent px-3 py-2 text-left text-sm text-gray-700 transition-colors hover:bg-indigo-50 hover:text-indigo-700">Reset sample data</button></div>
    </div>}
  </div>;

  const busyHint = selected ? selected.doNotCall ? 'Asked not to be contacted' : d.live && liveProspect ? `On a call with ${liveProspect.name.split(' ')[0]}` : d.live || d.running ? 'Stop the dialer to call' : null : null;
  const prospectModal = selected && <Modal label={`${selected.name} details`} onClose={() => setDetails(null)} compact={compact} demo="modal">
    <div className="flex shrink-0 items-center justify-between border-0 border-b border-slate-100 px-6 py-4">
      <h3 className="text-xl font-semibold text-slate-800">Prospect Details</h3>
      <button type="button" data-demo="modal-close" onClick={() => setDetails(null)} aria-label="Close" className="grid size-8 cursor-pointer place-items-center rounded-full border-0 bg-transparent text-gray-500 hover:bg-slate-100 hover:text-gray-700"><X size={18} aria-hidden="true"/></button>
    </div>
    <div className={`flex-1 space-y-4 overflow-y-auto py-5 [scrollbar-width:thin] ${compact ? 'px-4' : 'px-6'}`}>
      {[
        ['Basic Information', <div key="b" className="grid grid-cols-2 gap-x-5 gap-y-4">
          <Field label="Name">{selected.name}</Field><Field label="Phone Number"><span className="tabular-nums">{selected.phone}</span></Field>
          <Field label="Business">{selected.business}</Field><Field label="Status"><StatusPill status={selected.status}/></Field>
          <div className="col-span-2"><Field label="Campaign"><span className="inline-flex items-center gap-2 text-blue-700"><Megaphone size={14} aria-hidden="true"/>{nameOf(selected.campaign)}</span></Field></div>
        </div>],
        ['Call History', selected.calls.length ? <div key="h" className="space-y-3">{[...selected.calls].reverse().map(call => <div key={call.id} className={`rounded-lg bg-white p-3.5 ${B} border-slate-200`}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] tabular-nums text-slate-500"><CallPill status={call.status}/><span>{call.day === 0 ? 'Today' : fmtDay(clock, call.day)}, {fmtTime(call.minute)}</span>{call.durationSec > 0 && <span>· {fmtDuration(call.durationSec)}</span>}</div>
          <p className="mt-2 text-[13.5px] leading-relaxed text-slate-700">{call.analysis?.call_summary_info || (call.status === 'voicemail_reached' ? 'Voicemail, no conversation. A retry was scheduled.' : 'No answer. A retry was scheduled.')}</p>
          {call.analysis && chipKeys(call.analysis, !!call.optOut).filter(key => key !== 'email').length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{outcomeChips(call.analysis, !!call.optOut, clock, chipKeys(call.analysis, !!call.optOut).filter(key => key !== 'email'))}</div>}
        </div>)}</div> : <p key="h" className="text-sm italic text-slate-500">No calls yet.</p>],
        ['Engagement Details', <div key="e" className="grid grid-cols-2 gap-x-5 gap-y-4">
          <Field label="Call Back">{selected.isCallBack && selected.callBackDate !== null ? fmtDay(clock, selected.callBackDate) : selected.callBackDate !== null && selected.callBackDate >= 0 ? `Retry ${relDay(clock, selected.callBackDate)}` : selected.status === 'new' || selected.status === 'contacted' ? 'Not called yet' : 'Not requested'}</Field>
          <Field label="E-Book Interest">{selected.isEbook === null ? 'Not specified' : selected.isEbook ? 'Interested' : 'Not interested'}</Field>
          <Field label="Appointment">{selected.appointment.interest ? selected.appointment.dateTime ? <span className="inline-flex items-center gap-2"><CalendarCheck size={16} className="text-green-500" aria-hidden="true"/>{fmtDayTime(clock, selected.appointment.dateTime)}</span> : 'Interested (No date set)' : selected.appointment.interest === false ? 'Not interested' : 'Not discussed'}</Field>
          <Field label="Contact">{selected.doNotCall ? <span className="inline-flex items-center gap-1.5 text-slate-600"><Ban size={14} aria-hidden="true"/>Do not call</span> : selected.email ?? 'Phone only'}</Field>
        </div>],
      ].map(([title, body]) => <div key={title as string} className={`rounded-xl bg-gradient-to-r from-slate-50 to-white p-5 ${B} border-slate-100`}><h4 className="mb-3.5 text-[15px] font-semibold text-slate-800">{title}</h4>{body}</div>)}
    </div>
    <div className="flex shrink-0 items-center justify-end gap-2 border-0 border-t border-slate-100 px-6 py-3">
      {busyHint && <p className="mr-auto min-w-0 truncate text-[12.5px] text-slate-500">{busyHint}</p>}
      <button type="button" onClick={() => setDetails(null)} className={secondary}>Close</button>
      <button type="button" onClick={() => callNow(selected.id)} disabled={!!busyHint} title={busyHint ?? `Call ${selected.name} now`} className={busyHint ? settled : primary}><Phone size={14} aria-hidden="true"/>Call now</button>
    </div>
  </Modal>;

  const campaignModal = creating && <Modal label="Create campaign" onClose={() => setCreating(null)} compact={false}>
    <form onSubmit={event => { event.preventDefault(); createCampaign(); }} className="p-6">
      <h3 className="text-lg font-semibold text-gray-800">Create New Campaign</h3>
      <label className="mt-4 block text-[13px] font-medium text-gray-700" htmlFor="va-campaign-name">Campaign name</label>
      <input id="va-campaign-name" value={creating.name} onChange={event => setCreating({ name: event.target.value.slice(0, 48), error: '' })} placeholder="e.g. January owner outreach" aria-invalid={!!creating.error} aria-describedby={creating.error ? 'va-campaign-error' : undefined}
        className={`mt-1.5 w-full rounded-lg ${B} px-3 py-2.5 text-[14px] outline-none focus:shadow-[0_0_0_3px_rgba(59,130,246,.2)] ${creating.error ? 'border-rose-400' : 'border-gray-300 focus:border-blue-500'}`}/>
      {creating.error && <p id="va-campaign-error" className="mt-1.5 text-[12.5px] text-rose-600">{creating.error}</p>}
      <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setCreating(null)} className={secondary}>Cancel</button><button type="submit" className={primary}>Create</button></div>
    </form>
  </Modal>;

  // :where() keeps the margin reset at zero specificity so margin utilities win; h2 carries m-0 itself because
  // the site's global h2 rule sets a margin of its own.
  const root = `${FONT} [:where(&)_:is(h3,h4,p)]:m-0 [&_:is(h1,h2,h3,h4)]:tracking-normal [&_:is(h1,h2,h3,h4)]:[font-family:inherit]`;
  if (compact) return <div className={`relative flex h-full flex-col bg-gray-100 text-slate-800 ${root}`}>
    <header className="z-20 flex h-14 shrink-0 items-center gap-3 bg-white px-4 shadow-sm">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white"><PhoneCall size={17} aria-hidden="true"/></span>
      <div className="min-w-0 flex-1"><div className="text-[15px] font-bold leading-tight text-gray-800">Sales Dashboard</div><div className="text-[12px] text-gray-500">{TITLE[view]}</div></div>
      {liveChip}{avatar}
    </header>
    <main ref={mainRef} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3 [scrollbar-width:thin]">{content}</main>
    <nav className="grid h-[60px] shrink-0 grid-cols-4 gap-0 border-0 border-t border-slate-200 bg-white" aria-label="Sales dashboard">
      {NAV.map(item => <button key={item.key} type="button" data-demo={`nav-${item.key}`} aria-current={view === item.key ? 'page' : undefined} onClick={() => go(item.key)}
        className={`flex cursor-pointer flex-col items-center justify-center gap-1 border-0 bg-transparent text-[12px] font-medium ${view === item.key ? 'text-blue-600' : 'text-gray-500'}`}><item.icon size={19} aria-hidden="true"/>{item.label}</button>)}
    </nav>
    {prospectModal}{campaignModal}{notice && <Toast key={notice.id} text={notice.text} compact/>}
  </div>;

  return <div className={`relative flex h-full bg-gray-100 text-slate-800 ${root}`}>
    <aside className={`z-20 flex h-full shrink-0 flex-col bg-white shadow-lg transition-[width] duration-300 ${collapsed ? 'w-20' : 'w-64'}`} aria-label="Sales dashboard navigation">
      <div className="flex h-16 items-center justify-between border-0 border-b border-gray-200 px-4">
        {!collapsed && <h2 className="m-0 whitespace-nowrap text-xl font-bold text-gray-800">Sales Dashboard</h2>}
        <button type="button" onClick={() => setCollapsed(c => !c)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} className={`grid cursor-pointer place-items-center rounded-lg border-0 bg-transparent p-2 text-gray-600 transition-colors hover:bg-gray-100 ${collapsed ? 'mx-auto' : ''}`}>{collapsed ? <ChevronRight size={20}/> : <ChevronLeft size={20}/>}</button>
      </div>
      <nav className="mt-4 flex flex-1 flex-col gap-0">
        {NAV.map(item => <button key={item.key} type="button" data-demo={`nav-${item.key}`} aria-current={view === item.key ? 'page' : undefined} onClick={() => go(item.key)} title={collapsed ? item.label : undefined}
          className={`flex w-full cursor-pointer items-center border-0 py-3 text-[15px] transition-all duration-200 ${collapsed ? 'justify-center' : 'justify-start px-4'} ${view === item.key ? 'border-r-4 border-solid border-blue-600 bg-blue-50 text-blue-600' : 'bg-transparent text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}>
          <span className={`flex items-center justify-center ${collapsed ? 'w-full' : 'w-8'}`}><item.icon size={20} aria-hidden="true"/></span>{!collapsed && <span className="ml-3 font-medium">{item.label}</span>}
        </button>)}
      </nav>
      {!collapsed && <div className="m-4 rounded-xl bg-gradient-to-br from-slate-50 to-blue-50/60 p-4 ring-1 ring-slate-200/70">
        <div className="flex items-center gap-2.5"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white"><PhoneCall size={16} aria-hidden="true"/></span><div className="min-w-0"><div className="text-[13.5px] font-semibold text-slate-800">{AGENT}</div><div className="truncate text-[12px] text-slate-500">Retell voice agent</div></div></div>
        <div className="mt-3 flex items-center gap-2 text-[12px] text-slate-600"><span className={`size-2 shrink-0 rounded-full ${d.live ? 'animate-pulse bg-emerald-500' : d.running ? 'bg-blue-500' : 'bg-slate-300'}`}/>{d.live ? 'On a call' : d.running ? 'Dialing queue' : 'Idle'}<span className="ml-auto tabular-nums text-slate-500">{FROM_NUMBER}</span></div>
      </div>}
    </aside>
    <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
      <header className="z-10 flex h-16 shrink-0 items-center justify-between bg-white px-6 shadow-sm">
        <h2 className="m-0 text-lg font-semibold text-gray-800">{TITLE[view]}</h2>
        <div className="flex items-center gap-4">{liveChip}{avatar}</div>
      </header>
      <main ref={mainRef} className={`relative min-h-0 flex-1 bg-gray-100 p-4 [scrollbar-width:thin] ${view === 'campaigns' ? 'overflow-hidden' : 'overflow-y-auto'}`}>{content}</main>
      {notice && <Toast key={notice.id} text={notice.text} compact={false}/>}
    </div>
    {prospectModal}{campaignModal}
  </div>;
}

function Field({ label, children, small }: { label: string; children: ReactNode; small?: boolean }) {
  return <div className="min-w-0 space-y-1"><p className={`font-medium text-slate-500 ${small ? 'text-[12px]' : 'text-[13px]'}`}>{label}</p><div className={`font-semibold text-slate-700 ${small ? 'text-[13px]' : 'text-[14.5px]'}`}>{children}</div></div>;
}
