'use client';

// Trading engine dashboard, rebuilt from the source React UI
// (40-minute-auto-trader/ui/src: App.tsx nav + sidebar, views/Dashboard.tsx
// stat cards, Signal Log with Order Flow and Live Event Feed, components/Badge
// and Toggle, views/Accounts.tsx and Strategies/StrategyCard.tsx). The candle
// chart, the gate checklist and the replay controls are demo additions: the
// source has no chart, and the gates come from python-engine/README.md.
// Everything runs on ./engine's synthetic paper replay; no order can leave it.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, ChevronRight, CircleDot, Clock, LayoutDashboard, Layers3, Loader2,
  Lock, Pause, Play, Power, RotateCcw, ShieldCheck, SkipForward, Timer, TrendingDown, TrendingUp, User, Users, Wifi, X, XCircle, Zap,
} from 'lucide-react';
import { useStageLayout, useStagePaused } from '../../stage/stage';
import { CandleChart, type Marker, type Overlay } from './chart';
import {
  CHECK_LABELS, GATES, SCENARIOS, SCENARIO_IDS, STRATEGY_LABELS, TICKS, advance, clock, closePositions, gateResult, initialReplay, inr, logEvent,
  priceNow, signedInr, summary, unrealized, visibleCandles,
  type Ctx, type FeedKind, type GateKey, type GateStatus, type Replay, type ScenarioId, type Signal, type Status, type StrategyType,
} from './engine';
import { fastForward } from '../../stage/autopilot';

type View = 'live' | 'positions' | 'accounts' | 'strategies';
type BadgeVariant = 'buy' | 'sell' | 'tp' | 'sl' | 'time' | 'manual' | 'open' | 'neutral';

// Type scale: the stage shows the desktop app at about 0.84, so 12px here reads as 10px on screen.
// Body copy and figures are 12 to 13px, uppercase labels and badges 11 to 11.5px, nothing smaller.
const FONT = "font-['Inter','Segoe_UI',system-ui,sans-serif]";
const CARD = 'rounded-xl border border-[#1E2330] bg-[#141720]';
const LABEL = 'text-[12px] font-semibold uppercase tracking-[.07em] text-[#7C869C]';
const TITLE = 'text-[12.5px] font-semibold uppercase tracking-[.08em] text-gray-200';
const GHOST = 'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border-0 bg-transparent px-2 py-1 text-[12.5px] font-medium text-[#8B93A8] transition hover:bg-[#1A1F2E] hover:text-gray-100 disabled:cursor-not-allowed disabled:opacity-40';
const DANGER = 'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#FF5252]/30 bg-[#FF5252]/10 px-2.5 py-1 text-[12.5px] font-medium text-[#FF5252] transition hover:bg-[#FF5252]/20 disabled:cursor-not-allowed disabled:opacity-40';
// Long panes fade at their lower edge instead of slicing the last line in half.
const FADE_BOTTOM = '[-webkit-mask-image:linear-gradient(to_bottom,#000_calc(100%_-_22px),transparent)] [mask-image:linear-gradient(to_bottom,#000_calc(100%_-_22px),transparent)]';
const CHART_H = 300;
const NAV: { id: View; label: string; icon: typeof Activity }[] = [
  { id: 'live', label: 'Live', icon: LayoutDashboard }, { id: 'positions', label: 'Positions', icon: TrendingUp },
  { id: 'accounts', label: 'Accounts', icon: Users }, { id: 'strategies', label: 'Strategies', icon: Layers3 },
];
const STRATEGY_META: Record<StrategyType, { short: string; accent: string; tint: string; instance: string; behavior: string; schedule: string; exposure: string }> = {
  GAP15: { short: 'G15', accent: '#2979FF', tint: 'from-[#2979FF]/[.09] border-[#2979FF]/25', instance: 'PAPER_GAP15_A', schedule: '09:16 → 09:59', exposure: '₹2.5L',
    behavior: 'Enters after 09:15 when the opening gap is between 1.5% and 15% and price is at most ₹1,000, ranked top 15. Exits at +3% target, −0.5% stop or 09:59.' },
  VOLUME_SPIKE_3X3_20DAY: { short: 'VS3', accent: '#FFD740', tint: 'from-[#FFD740]/[.07] border-[#FFD740]/20', instance: 'PAPER_VOLSPIKE_B', schedule: '09:16 → 09:59', exposure: '₹1.2L',
    behavior: 'Enters after three bars at three times the 20-day average volume. Sample parameters: +1.2% target, −0.6% stop, 09:59 time exit.' },
};
const STRATEGY_TYPES = Object.keys(STRATEGY_META) as StrategyType[];
const reducedMotion = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');

const BADGE: Record<BadgeVariant, string> = {
  buy: 'bg-[#00E676]/10 text-[#00E676] border-[#00E676]/25', sell: 'bg-[#FF5252]/10 text-[#FF5252] border-[#FF5252]/25',
  tp: 'bg-[#2979FF]/10 text-[#5B9BFF] border-[#2979FF]/25', sl: 'bg-[#FF5252]/10 text-[#FF5252] border-[#FF5252]/20',
  time: 'bg-[#FFD740]/10 text-[#FFD740] border-[#FFD740]/25', manual: 'bg-[#FF8A00]/10 text-[#FF8A00] border-[#FF8A00]/25',
  open: 'bg-[#1A1F2E] text-[#AAB4C8] border-[#2A3045]', neutral: 'bg-[#1A1F2E] text-[#AAB4C8] border-[#2A3045]',
};
function Badge({ label, variant, className = '' }: { label: string; variant: BadgeVariant; className?: string }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-md border px-1.5 py-px text-[12px] font-bold uppercase leading-[16px] tracking-wide ${BADGE[variant]} ${className}`}>{label}</span>;
}

function Toggle({ checked, onChange, label, demo }: { checked: boolean; onChange: (value: boolean) => void; label: string; demo?: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} data-demo={demo} onClick={() => onChange(!checked)}
    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 p-0 transition-colors ${checked ? 'border-[#2979FF] bg-[#2979FF]' : 'border-[#2A3045] bg-[#1A1F2E]'}`}>
    <span className={`inline-block size-3.5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-3.5' : 'translate-x-0.5'}`}/>
  </button>;
}

const pnlClass = (value: number | null) => value === null || Math.abs(value) < .005 ? 'text-[#8B93A8]' : value > 0 ? 'text-[#00E676]' : 'text-[#FF5252]';
const statusVariant = (status: Status): BadgeVariant => status === 'TP' ? 'tp' : status === 'SL' || status === 'NO TRADE' ? 'sl' : status === 'TIME' ? 'time' : status === 'MANUAL' ? 'manual' : 'open';
const statusLabel = (status: Status) => status === 'PENDING' ? 'PENDING' : status;
function StatusIcon({ status }: { status: Status }) {
  if (status === 'NO TRADE' || status === 'SL') return <XCircle size={13} className="shrink-0 text-[#FF5252]"/>;
  if (status === 'TP') return <CheckCircle2 size={13} className="shrink-0 text-[#2979FF]"/>;
  if (status === 'TIME') return <Timer size={13} className="shrink-0 text-[#FFD740]"/>;
  if (status === 'MANUAL') return <AlertTriangle size={13} className="shrink-0 text-[#FF8A00]"/>;
  return <CircleDot size={13} className={`shrink-0 ${status === 'PENDING' ? 'text-[#FFD740]' : 'text-[#00E676]'}`}/>;
}
/** "09:20:00.513" → milliseconds since midnight, to show broker steps as offsets from placing. */
const clockMs = (t: string) => { const [h, m, sec] = t.split(':').map(Number); return ((h * 60 + m) * 60 + sec) * 1000; };
const statusSub = (s: Signal) => s.status === 'NO TRADE' ? 'fail-closed · no order' : s.status === 'PENDING' ? `${s.order?.first ?? 'placed'} · limit ${s.order ? inr(s.order.limit) : ''}`
  : s.status === 'OPEN' ? `${s.qty} filled` : s.exit ? `exit ${s.exit.time}` : '';
const signalPnl = (s: Signal, price: number) => s.status === 'OPEN' ? unrealized(s, price) : s.pnl;

export default function TradingEngineApp() {
  const { compact } = useStageLayout();
  const paused = useStagePaused();
  const [view, setViewState] = useState<View>('live');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('gap15');
  const [replay, setReplay] = useState<Replay>(() => initialReplay('gap15'));
  const [playing, setPlaying] = useState(false);
  const [pausedOn, setPausedOn] = useState<'signal' | 'exit' | null>(null);
  const [speed, setSpeed] = useState(1);
  const [pauseOnSignal, setPauseOnSignal] = useState(true);
  const [gateRun, setGateRun] = useState<{ phase: 'idle' | 'running' | 'done'; done: number }>({ phase: 'idle', done: 0 });
  const [enabled, setEnabled] = useState<Record<StrategyType, boolean>>({ GAP15: true, VOLUME_SPIKE_3X3_20DAY: true });
  const [accountEnabled, setAccountEnabled] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [trailFor, setTrailFor] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [feedFilter, setFeedFilter] = useState<'all' | 'signal' | 'order' | 'gate'>('all');
  const [refusal, setRefusal] = useState(0);
  const [refusalOpen, setRefusalOpen] = useState(false);
  // Changing page also dismisses the LIVE refusal, so it never sits over another view.
  const setView = (next: View) => { setViewState(next); setRefusalOpen(false); };
  const [confirmClose, setConfirmClose] = useState(false);
  const [posFilter, setPosFilter] = useState<'OPEN' | 'CLOSED' | 'ALL'>('ALL');
  const main = useRef<HTMLElement>(null);
  const replayRef = useRef(replay);
  replayRef.current = replay;
  const ctx: Ctx = useMemo(() => ({ enabled, accountEnabled }), [enabled, accountEnabled]);
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const pauseRef = useRef(pauseOnSignal);
  pauseRef.current = pauseOnSignal;

  const commit = useCallback((next: Replay) => { replayRef.current = next; setReplay(next); }, []);
  // Advances up to `count` ticks (stopping at a held signal or the session end) and renders once.
  const tickOnce = useCallback((count: number) => {
    const before = replayRef.current;
    let next = before, hold: string | null = null;
    for (let i = 0; i < count && !hold && !next.done; i++) {
      const prev = next, out = advance(prev, ctxRef.current);
      next = out.next; hold = out.hold;
      if (next.signals.some(s => s.exit && !prev.signals.find(p => p.id === s.id)?.exit)) break;
    }
    commit(next);
    // A fresh exit becomes the selected decision, so its trail is one click away.
    const exited = next.signals.find(s => s.exit && !before.signals.find(b => b.id === s.id)?.exit);
    // With "Pause on signal" on, an exit pauses the replay too, so the fill and its trail can be read.
    if (exited) { setSelected(exited.id); if (pauseRef.current) { setPlaying(false); setPausedOn('exit'); } }
    if (hold) { setSelected(hold); if (pauseRef.current) { setPlaying(false); setPausedOn('signal'); } }
    if (next.done) setPlaying(false);
  }, [commit]);

  // The replay clock holds while the walkthrough is paused and continues from the same tick.
  useEffect(() => {
    if (!playing || paused) return;
    // Faster speeds batch ticks so the dashboard re-renders about seven times a second at most.
    const perTick = 700 / speed / TICKS, batch = Math.max(1, Math.round(140 / perTick));
    const id = window.setInterval(() => tickOnce(batch), perTick * batch);
    return () => clearInterval(id);
  }, [playing, paused, speed, tickOnce]);

  // Preflight checks one gate at a time; like the replay, it holds while the walkthrough is paused.
  useEffect(() => {
    if (gateRun.phase !== 'running' || paused) return;
    const id = window.setTimeout(() => {
      const done = gateRun.done + 1;
      if (done < GATES.length) { setGateRun({ phase: 'running', done }); return; }
      setGateRun({ phase: 'done', done });
      const green = GATES.filter(g => gateResult(g.key, replayRef.current, ctxRef.current).status === 'pass').length;
      commit(logEvent(replayRef.current, 'gate', `Preflight · ${green}/${GATES.length} gates green · LIVE locked → orders go to the paper ledger`));
    }, reducedMotion() ? 0 : 230);
    return () => clearTimeout(id);
  }, [gateRun, paused, commit]);

  // Escape closes the trail drawer.
  useEffect(() => {
    if (!trailFor) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setTrailFor(null); };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [trailFor]);

  // Every view opens at its top.
  useLayoutEffect(() => { if (main.current) main.current.scrollTop = 0; }, [view]);

  const scenario = SCENARIOS[scenarioId];
  const price = priceNow(replay);
  const candles = visibleCandles(replay);
  const stats = summary(replay);
  const openPnl = replay.signals.reduce((sum, s) => sum + unrealized(s, price), 0);
  const current = replay.signals.find(s => s.id === selected) ?? replay.signals[0] ?? null;
  const trail = replay.signals.find(s => s.id === trailFor) ?? null;
  // Before the open the header quotes the indicative open, the price the gap is measured to.
  const quote = replay.started ? price : scenario.dayOpen;
  const change = (quote / scenario.prevClose - 1) * 100;
  const marketTime = replay.started ? clock(replay.candle, replay.tick) : '09:14:30';
  const gateStatus = (key: GateKey, index: number): { status: GateStatus; detail: string } => {
    if (gateRun.phase === 'idle') return { status: 'idle', detail: 'not checked' };
    if (index < gateRun.done) return gateResult(key, replay, ctx);
    return gateRun.phase === 'running' && index === gateRun.done ? { status: 'checking', detail: 'checking…' } : { status: 'idle', detail: 'queued' };
  };
  const gatesGreen = gateRun.phase === 'done' ? GATES.filter(g => gateResult(g.key, replay, ctx).status === 'pass').length : 0;

  const runPreflight = () => { if (gateRun.phase !== 'running') setGateRun({ phase: 'running', done: 0 }); };
  const requestLive = () => {
    setRefusal(n => n + 1); setRefusalOpen(true);
    commit(logEvent(replayRef.current, 'gate', 'LIVE request refused · EXECUTION_MODE and LIVE_EXECUTION_CONFIRM are not set'));
  };
  const chooseScenario = (id: ScenarioId) => {
    setPlaying(false); setPausedOn(null); setScenarioId(id); commit(initialReplay(id)); setSelected(null); setTrailFor(null); setHover(null); setConfirmClose(false);
  };
  const reset = () => chooseScenario(scenarioId);
  const step = () => {
    setPausedOn(null);
    let r = replayRef.current, hold: string | null = null;
    for (let i = 0; i < TICKS && !r.done; i++) { const out = advance(r, ctxRef.current); r = out.next; hold = out.hold ?? hold; }
    commit(r);
    if (hold) setSelected(hold);
  };
  const closeIds = (ids: string[]) => { commit(closePositions(replayRef.current, ids)); setConfirmClose(false); };
  const openIds = replay.signals.filter(s => s.status === 'OPEN').map(s => s.id);

  // Chart overlays follow the open (or just-selected) trade on the charted symbol.
  const focus = replay.signals.find(s => s.onChart && (s.status === 'OPEN' || s.status === 'PENDING')) ?? null;
  const overlay: Overlay = focus ? { entry: focus.order?.fillPrice ?? focus.price, tp: focus.tp, sl: focus.sl } : {};
  const markers: Marker[] = replay.signals.filter(s => s.onChart).flatMap(s => {
    const list: Marker[] = [{ candle: s.candle, kind: s.blocked ? 'blocked' : 'buy', price: s.price, label: s.blocked ? 'BLOCKED' : s.direction }];
    if (s.exit) {
      const minute = Number(s.exit.time.slice(3, 5)) - 15 + (Number(s.exit.time.slice(0, 2)) - 9) * 60;
      list.push({ candle: minute, kind: s.status === 'TP' ? 'win' : s.status === 'SL' ? 'loss' : 'flat', price: s.exit.price, label: s.status === 'MANUAL' ? 'MAN' : s.status });
    }
    return list;
  });
  const hovered = hover !== null ? candles[hover] : candles[candles.length - 1];

  // ─── Execution mode: PAPER only. LIVE is a locked request that is always refused. ──
  const modeSwitch = <div className="relative flex shrink-0 items-center">
    <div className="flex rounded-lg border border-[#2A3045] bg-[#0D0F14] p-0.5" role="radiogroup" aria-label="Execution mode">
      <button type="button" role="radio" aria-checked="true" onClick={() => setRefusalOpen(false)} title="Orders go to the paper ledger" className="cursor-pointer rounded-md border-0 bg-[#FFD740]/15 px-2.5 py-1 text-[12px] font-bold leading-4 tracking-wide text-[#FFD740]">PAPER</button>
      <button type="button" role="radio" aria-checked="false" data-demo="mode-live" onClick={requestLive} title="LIVE is locked in this demo" className="inline-flex cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent px-2.5 py-1 text-[12px] font-bold leading-4 tracking-wide text-[#8B93A8] transition hover:text-gray-200"><Lock size={11}/>LIVE</button>
    </div>
    {refusalOpen && refusal > 0 && <div key={refusal} data-demo="live-refused" role="status" className={`absolute left-0 top-full z-40 mt-2 animate-demo-pop rounded-xl border border-[#FFD740]/30 bg-[#17150D] p-3 shadow-[0_18px_44px_rgba(0,0,0,.6)] ${compact ? 'w-[396px]' : 'w-[420px]'}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#FFD740]/15"><Lock size={15} className="text-[#FFD740]"/></span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-[#FFD740]">LIVE refused · the order path stays closed</p>
          <p className="mt-1 text-[12.5px] leading-[18px] text-[#CBD5E0]">LIVE needs <span className="font-mono text-[12px] text-white">EXECUTION_MODE=LIVE</span>, <span className="font-mono text-[12px] text-white">LIVE_EXECUTION_CONFIRM</span> and every gate green. This demo never sets them, so it cannot place a real order.</p>
        </div>
        <button type="button" aria-label="Dismiss" onClick={() => setRefusalOpen(false)} className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-[#8B93A8] hover:bg-white/5 hover:text-white"><X size={14}/></button>
      </div>
    </div>}
  </div>;

  const header = <nav className="relative z-20 flex h-[52px] shrink-0 items-center gap-3 border-b border-[#1E2330] bg-[#0A0C10] px-4">
    <span className="grid size-7 place-items-center rounded-lg bg-[linear-gradient(135deg,#2979FF,#00E676)] shadow-[0_0_12px_rgba(41,121,255,.35)]"><Activity size={14} strokeWidth={2.5} className="text-white" aria-hidden="true"/></span>
    <span className="select-none text-[15px] font-bold tracking-tight text-white">trading<span className="text-[#2979FF]">engine</span></span>
    {!compact && <>
      <span className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-[#FFD740]/25 bg-[#FFD740]/[.08] px-2.5 py-1 text-[12px] font-semibold text-[#FFD740]"><Lock size={12} aria-hidden="true"/>Paper replay · synthetic data · no real orders</span>
      {modeSwitch}
    </>}
    <div className="ml-auto flex items-center gap-3">
      <span className="flex items-center gap-2">
        <span className="relative flex">
          <span className={`size-2 rounded-full ${!replay.started ? 'bg-[#FFD740]' : replay.done ? 'bg-[#7C869C]' : 'bg-[#00E676]'}`}/>
          {replay.started && !replay.done && playing && <span className="absolute size-2 animate-ping rounded-full bg-[#00E676] opacity-40"/>}
        </span>
        <span className={`text-[13px] font-medium ${!replay.started ? 'text-[#FFD740]' : replay.done ? 'text-[#8B93A8]' : 'text-[#00E676]'}`}>{!replay.started ? 'Pre-Open' : replay.done ? 'Replay End' : compact ? 'Open' : 'Market Open'}</span>
        <span className="font-mono text-[13px] tabular-nums text-[#AAB4C8]">{marketTime}{compact ? '' : ' IST'}</span>
      </span>
      {!compact && <>
        <span className="h-4 w-px bg-[#1E2330]"/>
        <span className="flex items-center gap-1.5 rounded-full border border-[#243044] bg-[#111722] px-2.5 py-1" title="Market data mode (sample)">
          <span className={`size-1.5 rounded-full ${replay.feedOk ? 'bg-[#00E676]' : 'bg-[#FF5252]'}`}/><span className="font-mono text-[12px] font-semibold text-[#AAB4C8]">WS_PRIMARY</span>
        </span>
      </>}
      <span className="flex items-center gap-1.5" title="Synthetic feed connected"><Wifi size={13} className={replay.feedOk ? 'text-[#00E676]' : 'text-[#FF5252]'} aria-hidden="true"/>{!compact && <span className={`text-[13px] font-medium ${replay.feedOk ? 'text-[#00E676]' : 'text-[#FF5252]'}`}>Feed</span>}</span>
    </div>
  </nav>;

  const statCards = [
    { label: 'Signals', value: String(stats.total), sub: stats.total ? `${stats.traded} traded · ${stats.noTrade} blocked` : 'fired today', icon: <Zap size={13} className="text-[#5B9BFF]"/> },
    { label: 'Outcomes', value: `${stats.tp} / ${stats.sl} / ${stats.time} / ${stats.open}`, sub: `TP / SL / Time / Open${stats.manual ? ` · ${stats.manual} manual` : ''}`, icon: <CheckCircle2 size={13} className="text-[#5B9BFF]"/> },
    { label: 'Exec drift', value: stats.drift === null ? '—' : `${stats.drift.toFixed(2)}%`, sub: stats.drift === null ? 'waiting for fills' : 'fill vs signal price', icon: <AlertTriangle size={13} className="text-[#FFD740]"/>, cls: stats.drift === null ? 'text-[#7C869C]' : 'text-[#FFD740]' },
    { label: 'P&L · paper', value: signedInr(stats.realized), sub: stats.open ? `open ${signedInr(openPnl)} · sample` : 'realized · sample data', icon: stats.realized >= 0 ? <TrendingUp size={13} className="text-[#00E676]"/> : <TrendingDown size={13} className="text-[#FF5252]"/>, cls: pnlClass(stats.realized) },
  ];
  const statsRow = <div className={`grid shrink-0 gap-2.5 ${compact ? 'grid-cols-2' : 'grid-cols-4'}`}>
    {statCards.map(s => <div key={s.label} className={`${CARD} min-w-0 px-3 py-2.5`}>
      <p className={`${LABEL} flex items-center gap-1.5 truncate`}>{s.icon}{s.label}</p>
      <p className={`mt-1 truncate text-[19px] font-bold leading-6 tabular-nums ${s.cls ?? 'text-gray-100'}`}>{s.value}</p>
      <p className="truncate text-[12px] text-[#8B93A8]">{s.sub}</p>
    </div>)}
  </div>;

  const controls = <div className={`flex items-center gap-1.5 border-[#1E2330] ${compact ? 'flex-wrap gap-y-2 border-b px-3 py-2' : 'h-[44px] shrink-0 border-t px-3'}`}>
    <button type="button" data-demo="play" onClick={() => { setPausedOn(null); setPlaying(p => !p); }} disabled={replay.done}
      className="inline-flex h-[30px] cursor-pointer items-center gap-1.5 rounded-md border-0 bg-[#2979FF] px-3 text-[12.5px] font-semibold text-white transition hover:bg-[#448AFF] disabled:cursor-not-allowed disabled:opacity-40">
      {playing ? <Pause size={13}/> : <Play size={13}/>}{playing ? 'Pause' : replay.started ? 'Resume' : 'Play'}
    </button>
    <button type="button" className={GHOST} onClick={step} disabled={playing || replay.done}><SkipForward size={13}/>Step</button>
    <button type="button" className={GHOST} onClick={reset}><RotateCcw size={13}/>Reset</button>
    <span className="mx-1 h-4 w-px bg-[#1E2330]"/>
    <div className="flex rounded-md border border-[#1E2330] bg-[#0D0F14] p-0.5" role="radiogroup" aria-label="Replay speed">
      {[1, 2, 4].map(value => <button key={value} type="button" role="radio" aria-checked={speed === value} data-demo={`speed-${value}`} onClick={() => setSpeed(value)}
        className={`cursor-pointer rounded border-0 px-2 py-0.5 font-mono text-[12px] transition ${speed === value ? 'bg-[#1A1F2E] text-gray-100' : 'bg-transparent text-[#7C869C] hover:text-gray-200'}`}>{value}x</button>)}
    </div>
    <label className="ml-1 flex cursor-pointer items-center gap-2 text-[12.5px] text-[#AAB4C8]">
      <Toggle checked={pauseOnSignal} onChange={setPauseOnSignal} label="Pause on signal"/>Pause on signal
    </label>
    <span className={`text-[12px] text-[#7C869C] ${compact ? 'w-full' : 'ml-auto'}`}>Candle <span className="font-mono tabular-nums text-[#AAB4C8]">{replay.started ? replay.candle + 1 : 0}/45</span>{!playing && replay.started && !replay.done && pausedOn ? <> · <span className="text-[#FFD740]">paused on {pausedOn}</span></> : ''}</span>
  </div>;

  const chartCard = <section className={`${CARD} flex shrink-0 flex-col overflow-hidden`} aria-label="Synthetic one-minute chart">
    <div className={`flex items-center gap-2.5 border-b border-[#1E2330] ${compact ? 'flex-wrap gap-y-2 px-3 py-2.5' : 'h-[44px] px-3.5'}`}>
      <span className="font-mono text-[15px] font-bold text-gray-100">{scenario.symbol}</span>
      <span className="rounded border border-[#2A3045] px-1 font-mono text-[12px] leading-4 text-[#8B93A8]" title="One-minute candles from the synthetic feed">1m</span>
      <span className="font-mono text-[15px] font-semibold tabular-nums text-gray-100">{inr(quote)}</span>
      <span className={`inline-flex items-center font-mono text-[13px] font-semibold tabular-nums ${change >= 0 ? 'text-[#00E676]' : 'text-[#FF5252]'}`}>{change >= 0 ? <ArrowUpRight size={14}/> : <ArrowDownRight size={14}/>}{change >= 0 ? '+' : ''}{change.toFixed(2)}%</span>
      {!replay.started && <span className="text-[12px] text-[#5B9BFF]">indicative</span>}
      {!compact && hovered && <span className="flex min-w-0 gap-2.5 overflow-hidden whitespace-nowrap font-mono text-[12px] tabular-nums text-[#7C869C]">
        {(['o', 'h', 'l', 'c'] as const).map(key => <span key={key}>{key.toUpperCase()} <span className="text-[#AAB4C8]">{hovered[key].toFixed(2)}</span></span>)}
      </span>}
      <label className={`flex items-center gap-2 ${compact ? 'w-full' : 'ml-auto shrink-0'}`}>
        <span className="sr-only">Replay scenario</span>
        <select data-demo="scenario" value={scenarioId} onChange={event => chooseScenario(event.target.value as ScenarioId)} title={scenario.blurb}
          className={`cursor-pointer rounded-md border border-[#2A3045] bg-[#0D0F14] px-2 py-1 text-[12.5px] text-gray-200 outline-none focus:border-[#2979FF] ${compact ? 'w-full' : ''}`}>
          {SCENARIO_IDS.map(id => <option key={id} value={id}>{SCENARIOS[id].label}</option>)}
        </select>
      </label>
    </div>
    {compact && controls}
    <div className="relative bg-[#11141B]">
      <CandleChart candles={candles} width={compact ? 394 : 718} height={compact ? 214 : CHART_H} dayOpen={scenario.dayOpen} overlay={overlay} markers={markers} hover={hover} onHover={setHover}
        pre={{ prevClose: scenario.prevClose, note: compact ? 'Press Play to stream the session' : scenario.blurb }}/>
      {focus && <span className="absolute left-2 top-2 rounded-md border border-[#2979FF]/30 bg-[#0D0F14]/90 px-2 py-1 font-mono text-[12px] text-[#AAB4C8] animate-demo-in">
        <span className="font-bold text-[#00E676]">LONG {focus.qty}</span> @ {inr(focus.order?.fillPrice ?? focus.price)} · <span className={pnlClass(unrealized(focus, price))}>{focus.status === 'OPEN' ? signedInr(unrealized(focus, price), 2) : 'filling…'}</span>
      </span>}
    </div>
    {!compact && controls}
  </section>;

  const gateCard = <section className={`${CARD} shrink-0 overflow-hidden`} aria-label="Execution gate">
    <div className="flex h-[42px] items-center gap-2 border-b border-[#1E2330] px-3.5">
      <ShieldCheck size={14} className="text-[#5B9BFF]" aria-hidden="true"/>
      <span className={TITLE}>Execution Gate</span>
      {gateRun.phase === 'done' && <span className="text-[12px] text-[#8B93A8]">{gatesGreen}/{GATES.length} green</span>}
      <button type="button" data-demo="preflight" onClick={runPreflight} disabled={gateRun.phase === 'running'} className={`${GHOST} ml-auto border border-[#2A3045]`}>
        {gateRun.phase === 'running' ? <Loader2 size={13} className="animate-spin"/> : <RotateCcw size={12}/>}{gateRun.phase === 'idle' ? 'Run preflight' : 'Re-run'}
      </button>
    </div>
    <ul className="m-0 list-none px-3.5 py-1.5">
      {GATES.map((gate, index) => {
        const g = gateStatus(gate.key, index);
        const icon = g.status === 'pass' ? <CheckCircle2 size={14} className="text-[#00E676]"/> : g.status === 'fail' ? <XCircle size={14} className="text-[#FF5252]"/>
          : g.status === 'locked' ? <Lock size={13} className="text-[#FFD740]"/> : g.status === 'checking' ? <Loader2 size={14} className="animate-spin text-[#2979FF]"/> : <CircleDot size={14} className="text-[#2A3045]"/>;
        return <li key={gate.key} title={gate.config} data-demo={`gate-${gate.key}-${g.status}`} className="flex h-[27px] items-center gap-2.5 text-[12.5px]">
          <span className="grid w-3.5 shrink-0 place-items-center">{icon}</span>
          <span className={`truncate ${gate.key === 'mode' ? 'font-mono text-[12px]' : ''} ${g.status === 'idle' ? 'text-[#7C869C]' : 'text-gray-200'}`}>{gate.label}</span>
          <span key={gate.key === 'mode' ? refusal : 0} className={`ml-auto shrink-0 font-mono text-[12px] ${g.status === 'fail' ? 'text-[#FF5252]' : g.status === 'locked' ? 'text-[#FFD740]' : 'text-[#8B93A8]'} ${gate.key === 'mode' && refusal > 0 ? 'animate-demo-pop' : ''}`}>{g.detail}</span>
        </li>;
      })}
    </ul>
  </section>;

  const decisionCard = <section className={`${CARD} flex shrink-0 flex-col overflow-hidden`} aria-label="Entry decision">
    <div className="flex h-[42px] shrink-0 items-center gap-2 border-b border-[#1E2330] px-3.5">
      <span className={TITLE}>Entry Decision</span>
      {current && <span className="font-mono text-[13px] font-bold text-gray-100">{current.symbol}</span>}
      {current
        ? <span key={current.id + current.status} data-demo={`verdict-${current.id}`} className={`ml-auto shrink-0 whitespace-nowrap animate-demo-pop rounded-md border px-1.5 py-px text-[12px] font-bold uppercase leading-4 tracking-wide ${current.blocked ? 'border-[#FF5252]/30 bg-[#FF5252]/10 text-[#FF5252]' : 'border-[#00E676]/25 bg-[#00E676]/10 text-[#00E676]'}`}>{current.blocked ? 'Blocked' : 'Paper order'}</span>
        : <span className="ml-auto text-[12px] text-[#7C869C]">waiting for a setup</span>}
    </div>
    {current
      ? <ul key={current.id} data-demo={`checks-${current.id}`} className="m-0 list-none px-3.5 py-1.5">
        {current.checks.map((check, index) => {
          const delay = { animationDelay: reducedMotion() ? '0ms' : `${index * 90}ms` };
          // The failing check is the evidence: it gets its own row with the full, unclipped reason.
          if (check.state === 'fail') return <li key={check.label} data-demo={`fail-${current.id}`} className="-mx-2 my-0.5 animate-demo-in rounded-lg bg-[#FF5252]/[.08] px-2 py-1 ring-1 ring-inset ring-[#FF5252]/20" style={delay}>
            <div className="flex h-5 items-center gap-2 text-[12.5px]">
              <XCircle size={14} className="shrink-0 text-[#FF5252]"/><span className="font-semibold text-gray-100">{check.label}</span>
              <span className="ml-auto rounded border border-[#FF5252]/30 bg-[#FF5252]/10 px-1.5 text-[12px] font-bold uppercase leading-4 tracking-wide text-[#FF5252]">Failed</span>
            </div>
            <p className="pl-[22px] pr-12 text-[12px] leading-[17px] text-[#FF9C94]">{check.detail}</p>
          </li>;
          return <li key={check.label} className="flex h-[23px] animate-demo-in items-center gap-2 text-[12.5px]" style={delay}>
            {check.state === 'pass' ? <CheckCircle2 size={14} className="shrink-0 text-[#00E676]"/> : <CircleDot size={14} className="shrink-0 text-[#3A4255]"/>}
            <span className={`shrink-0 ${check.state === 'skip' ? 'text-[#7C869C]' : 'text-gray-200'}`}>{check.label}</span>
            <span className={`min-w-0 truncate text-[12px] ${check.state === 'skip' ? 'text-[#6B7489]' : 'text-[#8B93A8]'}`} title={check.detail}>{check.detail}</span>
          </li>;
        })}
      </ul>
      : <ul className="m-0 list-none px-3.5 py-1.5" aria-label="Checks the engine runs on every setup">
        {CHECK_LABELS.map((label, index) => <li key={label} className="flex h-[23px] items-center gap-2 text-[12.5px] text-[#8B93A8]">
          <CircleDot size={14} className="shrink-0 text-[#3A4255]"/>{label}
          {index === 0 && <span className="ml-auto text-[12px] text-[#6B7489]">runs on each setup</span>}
        </li>)}
      </ul>}
    <div className="flex h-[40px] shrink-0 items-center gap-2 border-t border-[#1E2330] px-3.5">
      {current
        ? <><span className="truncate text-[12px] text-[#8B93A8]">{STRATEGY_LABELS[current.strategy]} · {current.time} · {current.instance}</span>
          <button type="button" data-demo="view-trail" onClick={() => setTrailFor(current.id)} className={`${GHOST} ml-auto shrink-0 text-[#5B9BFF]`}>View trail<ChevronRight size={13}/></button></>
        : <span className="truncate text-[12px] text-[#8B93A8]">Any failing check blocks the setup (fail-closed).</span>}
    </div>
  </section>;

  const orderFlow = (s: Signal) => {
    const o = s.order;
    if (!o) return <span className="font-mono text-[12px] text-[#8B93A8]">no order sent</span>;
    // Each line is a broker state and when it happened: placed, first status, then the final status and its delay.
    const delay = o.delayMs === undefined ? '—' : `${(o.delayMs / 1000).toFixed(1)}s`;
    return <div className="min-w-[148px] font-mono text-[12px] leading-[17px]" data-demo={o.final ? `fill-${s.id}` : undefined}>
      <div className="flex justify-between gap-2"><span className="text-[#8B93A8]">PLACED</span><span className="text-gray-300">{o.placed.slice(0, 8)}</span></div>
      <div className="flex justify-between gap-2"><span className="text-[#AAB4C8]">{o.first ?? 'awaiting'}</span><span className="text-[#8B93A8]">{o.firstAt ? `+${((clockMs(o.firstAt) - clockMs(o.placed)) / 1000).toFixed(1)}s` : '—'}</span></div>
      <div className="flex justify-between gap-2"><span className={o.final ? 'font-semibold text-[#00E676]' : 'text-[#7C869C]'}>{o.final ?? 'pending'}</span><span className={o.delayMs === undefined ? 'text-[#7C869C]' : o.delayMs <= 1500 ? 'text-[#00E676]' : 'text-[#FFD740]'}>{o.final ? `+${delay}` : '—'}</span></div>
    </div>;
  };

  const signalRow = (s: Signal) => {
    const pnl = signalPnl(s, price);
    const active = current?.id === s.id;
    return <tr key={s.id} data-demo={`signal-${s.id}`} onClick={() => setSelected(s.id)} aria-selected={active}
      className={`cursor-pointer animate-demo-in border-b border-[#1E2330] transition-colors last:border-0 hover:bg-[#1A1F2E] ${active ? 'bg-[#2979FF]/[.07] shadow-[inset_2px_0_0_#2979FF]' : ''}`}>
      <td className="py-2.5 pl-3.5 pr-2 align-top">
        <p className="flex items-center gap-1.5"><span className="font-mono text-[13px] font-semibold text-gray-100">{s.symbol}</span><Badge label={s.direction} variant={s.direction === 'BUY' ? 'buy' : 'sell'}/></p>
        <p className="mt-1 flex items-center gap-1 whitespace-nowrap text-[12px] text-[#8B93A8]"><Clock size={11}/><span className="font-mono">{s.time}</span> · {STRATEGY_LABELS[s.strategy]}</p>
      </td>
      <td className="px-2 py-2.5 align-top font-mono"><p className="text-[13px] text-gray-200">{inr(s.price)}</p><p className="mt-1 text-[12px] text-[#8B93A8]">{s.order?.fillPrice ? `exec ${inr(s.order.fillPrice)}` : 'exec —'}</p></td>
      <td className="px-2 py-2.5 align-top">{orderFlow(s)}</td>
      <td className="px-2 py-2.5 align-top font-mono text-[12.5px]"><p className="text-[#5B9BFF]">{inr(s.tp)}</p><p className="mt-1 text-[#FFD740]">{inr(s.sl)}</p></td>
      <td className="px-2 py-2.5 align-top" data-demo={s.exit ? `exit-${s.id}` : undefined}>
        <div className="flex items-center gap-1.5"><StatusIcon status={s.status}/><Badge label={statusLabel(s.status)} variant={statusVariant(s.status)}/></div>
        <p className="mt-1 max-w-[132px] truncate text-[12px] text-[#8B93A8]">{statusSub(s)}</p>
      </td>
      <td className={`py-2.5 pl-2 pr-3.5 text-right align-top font-mono text-[13px] font-semibold ${pnlClass(pnl)}`}>{pnl === null ? '—' : signedInr(pnl, 2)}{s.status === 'OPEN' && <p className="mt-1 text-[12px] font-normal text-[#8B93A8]">open</p>}</td>
    </tr>;
  };

  const signalCard = (s: Signal) => {
    const pnl = signalPnl(s, price);
    return <button key={s.id} type="button" data-demo={`signal-${s.id}`} onClick={() => setSelected(s.id)}
      className={`block w-full cursor-pointer animate-demo-in border-0 border-b border-solid border-[#1E2330] px-3.5 py-2.5 text-left last:border-b-0 ${current?.id === s.id ? 'bg-[#2979FF]/[.07]' : 'bg-transparent'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><p className="font-mono text-[14px] font-semibold text-gray-100">{s.symbol} <span className="text-[12px] font-normal text-[#8B93A8]">{s.time}</span></p><p className="mt-0.5 text-[12.5px] text-[#8B93A8]">{STRATEGY_LABELS[s.strategy]} · {inr(s.price)}</p></div>
        <div className="flex shrink-0 items-center gap-1.5" data-demo={s.order?.final ? `fill-${s.id}` : undefined}><Badge label={s.direction} variant="buy"/><span data-demo={s.exit ? `exit-${s.id}` : undefined}><Badge label={statusLabel(s.status)} variant={statusVariant(s.status)}/></span></div>
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-3 font-mono text-[12px]"><span className="truncate text-[#8B93A8]">{statusSub(s)}</span><span className={`shrink-0 font-semibold ${pnlClass(pnl)}`}>{pnl === null ? '—' : signedInr(pnl, 2)}</span></div>
    </button>;
  };

  const closeAll = confirmClose
    ? <span className="flex animate-demo-pop items-center gap-1.5 text-[12.5px] text-[#FF8A80]">Close {openIds.length}?
      <button type="button" className={DANGER} onClick={() => closeIds(openIds)}>Close</button><button type="button" className={GHOST} onClick={() => setConfirmClose(false)}>Cancel</button></span>
    : <button type="button" className={DANGER} disabled={!openIds.length} onClick={() => setConfirmClose(true)} title={openIds.length ? 'Paper exit at the current synthetic price' : 'No open paper positions'}><AlertTriangle size={13}/>Close all</button>;

  // Before the first signal the log lists what is armed, so the panel says what it is waiting for.
  const armed = <div className="flex flex-1 flex-col justify-center gap-2.5 px-3.5 py-3">
    <p className="flex items-center gap-2 text-[13px] text-[#AAB4C8]"><Zap size={14} className="text-[#5B9BFF]"/>No signals yet{replay.started ? ' · strategies are watching the feed' : ' · market opens at 09:15'}</p>
    <ul className="m-0 list-none space-y-1.5 p-0">{STRATEGY_TYPES.map(type => {
      const on = enabled[type], meta = STRATEGY_META[type];
      return <li key={type} className="flex items-center gap-2.5 rounded-lg border border-[#1E2330] bg-[#0D0F14]/60 px-3 py-2 text-[12.5px]">
        <span className={`size-2 shrink-0 rounded-full ${on ? 'bg-[#00E676] shadow-[0_0_6px_#00E676]' : 'bg-[#3A4255]'}`}/>
        <span className="font-medium text-gray-200">{STRATEGY_LABELS[type]}</span>
        {!compact && <span className="font-mono text-[12px] text-[#7C869C]">{meta.instance}</span>}
        <span className={`ml-auto shrink-0 text-[12px] ${on ? 'text-[#8B93A8]' : 'text-[#6B7489]'}`}>{on ? `armed · ${meta.schedule}` : 'off · setups ignored'}</span>
      </li>;
    })}</ul>
  </div>;

  const signalLog = <section className={`${CARD} flex min-h-0 flex-col overflow-hidden ${compact ? '' : 'flex-1'}`} aria-label="Signal log">
    <div className="flex h-[42px] shrink-0 items-center gap-2.5 border-b border-[#1E2330] px-3.5">
      <span className={TITLE}>Signal Log</span>
      <span className="text-[12px] text-[#8B93A8]">{replay.signals.length} signal{replay.signals.length === 1 ? '' : 's'}</span>
      <div className="ml-auto">{closeAll}</div>
    </div>
    {replay.signals.length === 0
      ? armed
      : compact ? <div>{replay.signals.map(signalCard)}</div>
        : <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]"><table className="w-full border-collapse">
          <thead className="sticky top-0 z-10 bg-[#141720]"><tr className="border-b border-[#1E2330]">
            {['Symbol', 'Signal / Exec ₹', 'Order flow', 'TP / SL ₹', 'Status', 'P&L ₹'].map((h, i) => <th key={h} className={`${LABEL} whitespace-nowrap py-2 font-semibold ${i === 5 ? 'pl-2 pr-3.5 text-right' : i === 0 ? 'pl-3.5 pr-2 text-left' : 'px-2 text-left'}`}>{h}</th>)}
          </tr></thead>
          <tbody>{replay.signals.map(signalRow)}</tbody>
        </table></div>}
  </section>;

  const feedEvents = replay.events.filter(e => feedFilter === 'all' || (feedFilter === 'signal' ? e.kind === 'signal' || e.kind === 'exit' : feedFilter === 'order' ? e.kind === 'order' : e.kind === 'gate' || e.kind === 'error'));
  const feedTone = (kind: FeedKind) => kind === 'signal' ? ['bg-[#2979FF]', 'text-[#7FB0FF]'] : kind === 'exit' ? ['bg-[#00E676]', 'text-[#00E676]'] : kind === 'error' ? ['bg-[#FF5252]', 'text-[#FF9C94]'] : kind === 'gate' ? ['bg-[#FFD740]', 'text-[#FFD740]'] : kind === 'order' ? ['bg-[#8B93A8]', 'text-[#CBD5E0]'] : ['bg-[#3A4255]', 'text-[#8B93A8]'];
  const feed = <section className={`${CARD} flex min-h-0 flex-col overflow-hidden ${compact ? 'h-[300px]' : 'flex-1'}`} aria-label="Event feed">
    <div className="flex h-[42px] shrink-0 items-center gap-2 border-b border-[#1E2330] px-3.5">
      <span className="relative flex"><span className="size-1.5 animate-pulse rounded-full bg-[#00E676]"/><span className="absolute size-1.5 animate-ping rounded-full bg-[#00E676] opacity-40"/></span>
      <span className={TITLE}>Event Feed</span>
      <div className="ml-auto flex gap-0.5" role="tablist" aria-label="Filter events">
        {(['all', 'signal', 'order', 'gate'] as const).map(key => <button key={key} type="button" role="tab" aria-selected={feedFilter === key} data-demo={`feed-${key}`} onClick={() => setFeedFilter(key)}
          className={`cursor-pointer rounded border-0 px-1.5 py-0.5 text-[12px] font-medium capitalize transition ${feedFilter === key ? 'bg-[#2979FF]/15 text-[#5B9BFF]' : 'bg-transparent text-[#7C869C] hover:text-gray-200'}`}>{key === 'signal' ? 'Signals' : key === 'order' ? 'Orders' : key === 'gate' ? 'Gate' : 'All'}</button>)}
      </div>
    </div>
    <div className={`min-h-0 flex-1 overflow-y-auto px-1.5 pb-3 pt-1.5 [scrollbar-width:thin] ${FADE_BOTTOM}`}>
      {feedEvents.length === 0 ? <p className="grid h-full place-items-center text-[12.5px] text-[#7C869C]">No events of this type yet</p>
        : feedEvents.slice(0, 30).map(e => { const [dot, text] = feedTone(e.kind); return <div key={e.id} className="flex animate-demo-in items-start gap-2 rounded-md px-1.5 py-[5px] hover:bg-[#1A1F2E]">
          <span className="w-[58px] shrink-0 font-mono text-[12px] leading-[18px] text-[#6B7489]">{e.time}</span>
          <span className={`mt-[6px] size-1.5 shrink-0 rounded-full ${dot}`}/>
          <span className={`min-w-0 break-words text-[12.5px] leading-[18px] ${text}`}>{e.text}</span>
        </div>; })}
    </div>
  </section>;

  const live = compact
    ? <div className="space-y-3">{statsRow}{chartCard}{decisionCard}{signalLog}{gateCard}{feed}</div>
    : <div className="flex h-full gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-3">{statsRow}{chartCard}{signalLog}</div>
      <div className="flex w-[352px] shrink-0 flex-col gap-3">{gateCard}{decisionCard}{feed}</div>
    </div>;

  const pageHead = (title: string, sub: string, aside?: ReactNode) => <div className="flex flex-wrap items-center gap-3">
    <div className="min-w-0"><h3 className="text-[18px] font-semibold leading-tight tracking-normal text-gray-100">{title}</h3><p className="mt-1 text-[12.5px] text-[#8B93A8]">{sub}</p></div>
    {aside}
  </div>;
  const metric = (label: string, value: string, sub: string, cls = 'text-gray-100') => <div key={label} className={`${CARD} min-w-0 p-3.5`}><p className={`${LABEL} truncate`}>{label}</p><p className={`mt-1.5 truncate text-[20px] font-bold leading-none tabular-nums ${cls}`}>{value}</p><p className="mt-1.5 truncate text-[12px] text-[#8B93A8]">{sub}</p></div>;

  // ─── Positions ──────────────────────────────────────────────────────────────
  const traded = replay.signals.filter(s => s.order?.fillPrice !== undefined);
  const positions = traded.filter(s => posFilter === 'ALL' || (posFilter === 'OPEN' ? s.status === 'OPEN' : s.status !== 'OPEN'));
  const exposure = traded.filter(s => s.status === 'OPEN').reduce((sum, s) => sum + (s.order?.fillPrice ?? 0) * s.qty, 0);
  const ledger = [...replay.signals].reverse();
  const brokerFlow = (s: Signal) => !s.order ? 'not sent · blocked before entry' : ['PLACED', s.order.first, s.order.final].filter(Boolean).join(' → ') + (s.order.delayMs ? ` · ${(s.order.delayMs / 1000).toFixed(1)}s` : '');
  const positionsView = <div className="space-y-4">
    {pageHead('Positions', 'Paper positions and orders from the replay ledger · synthetic prices', <div className="ml-auto flex rounded-lg border border-[#1E2330] bg-[#0D0F14] p-0.5" role="tablist" aria-label="Position filter">
      {(['OPEN', 'CLOSED', 'ALL'] as const).map(key => <button key={key} type="button" role="tab" aria-selected={posFilter === key} onClick={() => setPosFilter(key)}
        className={`cursor-pointer rounded-md border-0 px-3 py-1 text-[12px] font-semibold transition ${posFilter === key ? 'bg-[#2979FF]/15 text-[#5B9BFF]' : 'bg-transparent text-[#7C869C] hover:text-gray-200'}`}>{key}</button>)}
    </div>)}
    <div className={`grid gap-2.5 ${compact ? 'grid-cols-2' : 'grid-cols-4'}`}>
      {metric('Open positions', String(openIds.length), 'paper ledger')}
      {metric('Unrealized P&L', signedInr(openPnl, 2), 'marked to synthetic price', pnlClass(openPnl))}
      {metric('Realized P&L', signedInr(stats.realized, 2), 'closed today · sample', pnlClass(stats.realized))}
      {metric('Gross exposure', inr(exposure, 0), 'open notional')}
    </div>
    <section className={`${CARD} overflow-hidden`} aria-label="Positions">
      <div className="flex items-center gap-2 border-b border-[#1E2330] px-4 py-2.5"><span className={TITLE}>Positions</span><span className="text-[12px] text-[#8B93A8]">{positions.length} shown</span></div>
      {positions.length === 0
        ? <div className="flex flex-col items-center gap-3 py-8 text-center"><p className="text-[13px] text-[#8B93A8]">{traded.length ? `No ${posFilter.toLowerCase()} positions.` : 'No paper positions yet. Play the replay to see fills land here.'}</p>
          <button type="button" className="cursor-pointer rounded-lg border-0 bg-[#2979FF] px-3.5 py-1.5 text-[12.5px] font-medium text-white" onClick={() => setView('live')}>Go to Live</button></div>
        : compact ? positions.map(s => <div key={s.id} className="border-b border-[#1E2330] px-3.5 py-2.5 last:border-0">
          <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 font-mono text-[14px] font-semibold text-gray-100">{s.symbol} <Badge label="LONG" variant="buy"/></span><Badge label={statusLabel(s.status)} variant={statusVariant(s.status)}/></div>
          <div className="mt-1.5 flex items-center justify-between gap-2 font-mono text-[12px] text-[#AAB4C8]"><span>{s.qty} @ {inr(s.order?.fillPrice ?? 0)}</span><span className={pnlClass(signalPnl(s, price))}>{signedInr(signalPnl(s, price) ?? 0, 2)}</span>
            {s.status === 'OPEN' && <button type="button" className={DANGER} onClick={() => closeIds([s.id])}>Close</button>}</div>
        </div>)
          : <table className="w-full border-collapse">
            <thead><tr className="border-b border-[#1E2330]">{['Symbol', 'Side', 'Qty', 'Avg', 'LTP', 'Unrealized', 'Realized', 'Status', ''].map(h => <th key={h} className={`${LABEL} px-3 py-2.5 text-left`}>{h}</th>)}</tr></thead>
            <tbody>{positions.map(s => { const live = s.status === 'OPEN'; const ltp = live ? (s.onChart ? price : s.price) : s.exit?.price ?? 0; return <tr key={s.id} className="border-b border-[#1E2330] last:border-0 hover:bg-[#1A1F2E]">
              <td className="px-3 py-2.5"><p className="font-mono text-[13px] font-semibold text-gray-100">{s.symbol}</p><p className="mt-0.5 text-[12px] text-[#8B93A8]">{STRATEGY_LABELS[s.strategy]}</p></td>
              <td className="px-3 py-2.5"><Badge label="LONG" variant="buy"/></td>
              <td className="px-3 py-2.5 font-mono text-[13px] text-gray-300">{live ? s.qty : 0}<span className="text-[#7C869C]">/{s.qty}</span></td>
              <td className="px-3 py-2.5 font-mono text-[13px] text-gray-300">{inr(s.order?.fillPrice ?? 0)}</td>
              <td className="px-3 py-2.5 font-mono text-[13px] text-gray-300">{inr(ltp)}</td>
              <td className={`px-3 py-2.5 font-mono text-[13px] ${pnlClass(live ? unrealized(s, price) : 0)}`}>{signedInr(live ? unrealized(s, price) : 0, 2)}</td>
              <td className={`px-3 py-2.5 font-mono text-[13px] ${pnlClass(live ? 0 : s.pnl)}`}>{signedInr(live ? 0 : s.pnl ?? 0, 2)}</td>
              <td className="px-3 py-2.5"><Badge label={statusLabel(s.status)} variant={statusVariant(s.status)}/></td>
              <td className="px-3 py-2.5 text-right">{live && <button type="button" className={DANGER} onClick={() => closeIds([s.id])}>Close</button>}</td>
            </tr>; })}</tbody>
          </table>}
    </section>
    <section className={`${CARD} overflow-hidden`} aria-label="Paper order book">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-[#1E2330] px-4 py-2.5"><span className={TITLE}>Paper order book</span><span className="text-[12px] text-[#8B93A8]">every setup, with engine-owned correlation IDs</span></div>
      {ledger.length === 0
        ? <p className="px-4 py-6 text-[12.5px] text-[#8B93A8]">No orders yet. Each setup lands here, including the ones the entry checks block.</p>
        : compact ? ledger.map(s => <div key={s.id} className="border-b border-[#1E2330] px-3.5 py-2.5 last:border-0">
          <div className="flex items-center gap-2"><span className="font-mono text-[12px] text-[#8B93A8]">{s.time}</span><span className="font-mono text-[13px] font-semibold text-gray-100">{s.symbol}</span><span className="ml-auto"><Badge label={statusLabel(s.status)} variant={statusVariant(s.status)}/></span></div>
          <p className="mt-1 font-mono text-[12px] text-[#AAB4C8]">{s.order?.corr ?? 'no correlation ID'} · {s.direction} {s.blocked ? 0 : s.qty}</p>
          <p className={`mt-0.5 text-[12px] ${s.blocked ? 'text-[#FF9C94]' : 'text-[#8B93A8]'}`}>{s.blocked ? s.blockReason : brokerFlow(s)}</p>
        </div>)
          : <table className="w-full border-collapse">
            <thead><tr className="border-b border-[#1E2330]">{['Time', 'Symbol', 'Correlation ID', 'Side · Qty', 'Limit', 'Broker status', 'Fill', 'Result'].map(h => <th key={h} className={`${LABEL} px-3 py-2.5 text-left`}>{h}</th>)}</tr></thead>
            <tbody>{ledger.map(s => <tr key={s.id} className="border-b border-[#1E2330] last:border-0">
              <td className="px-3 py-2.5 font-mono text-[12.5px] text-[#AAB4C8]">{s.time}</td>
              <td className="px-3 py-2.5 font-mono text-[13px] font-semibold text-gray-100">{s.symbol}</td>
              <td className="px-3 py-2.5 font-mono text-[12.5px] text-[#AAB4C8]">{s.order?.corr ?? '—'}</td>
              <td className="px-3 py-2.5 font-mono text-[12.5px] text-gray-300">{s.direction} {s.blocked ? 0 : s.qty}</td>
              <td className="px-3 py-2.5 font-mono text-[12.5px] text-gray-300">{s.order ? inr(s.order.limit) : '—'}</td>
              <td className={`max-w-[260px] px-3 py-2.5 text-[12.5px] ${s.blocked ? 'text-[#FF9C94]' : 'text-[#AAB4C8]'}`}>{s.blocked ? `not sent · ${s.checks.find(c => c.state === 'fail')?.label.toLowerCase() ?? 'blocked'}` : brokerFlow(s)}</td>
              <td className="px-3 py-2.5 font-mono text-[12.5px] text-gray-300">{s.order?.fillPrice ? inr(s.order.fillPrice) : '—'}</td>
              <td className="px-3 py-2.5"><span className="flex items-center gap-2"><Badge label={statusLabel(s.status)} variant={statusVariant(s.status)}/><span className={`font-mono text-[12.5px] ${pnlClass(signalPnl(s, price))}`}>{signalPnl(s, price) === null ? '' : signedInr(signalPnl(s, price) ?? 0, 2)}</span></span></td>
            </tr>)}</tbody>
          </table>}
    </section>
  </div>;

  // ─── Accounts ───────────────────────────────────────────────────────────────
  const accountsView = <div className="space-y-4">
    {pageHead('Accounts', 'Broker access, token health, and execution mode.', <button type="button" onClick={runPreflight} disabled={gateRun.phase === 'running'} className={`${GHOST} ml-auto border border-[#2A3045] px-3 py-1.5`}>{gateRun.phase === 'running' ? <Loader2 size={13} className="animate-spin"/> : <ShieldCheck size={13}/>}Run preflight</button>)}
    <div className={`grid gap-2.5 ${compact ? 'grid-cols-2' : 'grid-cols-4'}`}>
      {metric('Accounts', '1', 'sample paper account')}
      {metric('Enabled', accountEnabled ? '1' : '0', accountEnabled ? 'eligible for entry' : 'entries blocked')}
      {metric('Live accounts', '0', 'LIVE is locked in this demo')}
      {metric('Gates green', gateRun.phase === 'done' ? `${gatesGreen}/${GATES.length}` : '—', gateRun.phase === 'done' ? 'last preflight' : 'run preflight')}
    </div>
    <section className={`${CARD} p-4 ${accountEnabled ? '' : 'border-[#FF5252]/25'}`}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid size-10 place-items-center rounded-lg bg-[#1A1F2E]"><User size={17} className="text-[#8B93A8]"/></span>
        <div className="min-w-0"><p className="flex items-center gap-2 text-[14px] font-semibold text-gray-100">Sample paper account <span className="rounded-md border border-[#2979FF]/30 bg-[#2979FF]/10 px-1.5 py-px text-[12px] font-bold tracking-wide text-[#64B5F6]">DHAN</span></p><p className="mt-1 font-mono text-[12px] text-[#8B93A8]">PAPER-0001 · broker adapter simulated</p></div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold ${accountEnabled ? 'border-[#00E676]/25 bg-[#00E676]/10 text-[#00E676]' : 'border-[#FF5252]/25 bg-[#FF5252]/10 text-[#FF5252]'}`}>{accountEnabled ? <CheckCircle2 size={13}/> : <XCircle size={13}/>}{accountEnabled ? 'Healthy' : 'Disabled'}</span>
          <button type="button" onClick={requestLive} className="cursor-pointer rounded-lg border border-[#FFD740]/30 bg-[#FFD740]/10 px-2.5 py-1.5 text-[12px] font-bold tracking-wider text-[#FFD740]" title="Request LIVE mode">PAPER</button>
          <span className="flex items-center gap-2 rounded-lg border border-[#1E2330] bg-[#0D0F14] px-2.5 py-1.5 text-[12px] text-[#8B93A8]">Enabled<Toggle checked={accountEnabled} onChange={setAccountEnabled} label="Account enabled"/></span>
        </div>
      </div>
      {refusal > 0 && <p key={refusal} className="mt-3 animate-demo-pop rounded-md border border-[#FFD740]/20 bg-[#FFD740]/[.08] px-3 py-2 text-[12.5px] text-[#FFD740]">LIVE refused. Live mode needs EXECUTION_MODE=LIVE, LIVE_EXECUTION_CONFIRM and every gate green; this demo never sets them.</p>}
      <p className="mt-3 text-[12px] text-[#8B93A8]">No credentials are entered or stored here. This preview has no broker connection.</p>
    </section>
    <section className={`${CARD} overflow-hidden`}>
      <div className={`border-b border-[#1E2330] px-4 py-2.5 ${TITLE}`}>Live-execution gates</div>
      {GATES.map((gate, index) => { const g = gateStatus(gate.key, index); return <div key={gate.key} className="flex items-center gap-3 border-b border-[#1E2330] px-4 py-2.5 last:border-0">
        {g.status === 'pass' ? <CheckCircle2 size={15} className="shrink-0 text-[#00E676]"/> : g.status === 'fail' ? <XCircle size={15} className="shrink-0 text-[#FF5252]"/> : g.status === 'locked' ? <Lock size={14} className="shrink-0 text-[#FFD740]"/> : g.status === 'checking' ? <Loader2 size={15} className="shrink-0 animate-spin text-[#2979FF]"/> : <CircleDot size={15} className="shrink-0 text-[#2A3045]"/>}
        <div className="min-w-0"><p className="text-[13px] text-gray-200">{gate.label}</p><p className="mt-0.5 text-[12px] text-[#8B93A8]">{gate.config}</p></div>
        <span className={`ml-auto shrink-0 font-mono text-[12px] ${g.status === 'fail' ? 'text-[#FF5252]' : g.status === 'locked' ? 'text-[#FFD740]' : 'text-[#AAB4C8]'}`}>{g.detail}</span>
      </div>; })}
    </section>
  </div>;

  // ─── Strategies ─────────────────────────────────────────────────────────────
  const strategiesView = <div className="space-y-4">
    {pageHead('Strategies', 'Instances the engine evaluates each session. Turning one off makes the replay ignore its setups.')}
    <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-2'}`}>
      {STRATEGY_TYPES.map(type => {
        const meta = STRATEGY_META[type], on = enabled[type], setups = replay.signals.filter(s => s.strategy === type);
        return <article key={type} className={`relative overflow-hidden rounded-2xl border bg-gradient-to-br to-[#141720] p-4 ${meta.tint}`}>
          <div className="flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl text-[12px] font-black text-[#0D0F14]" style={{ backgroundColor: meta.accent }}>{meta.short}</span>
            <div className="min-w-0"><h3 className="truncate font-mono text-[14px] font-semibold text-gray-100">{meta.instance}</h3><p className="text-[12.5px] text-[#AAB4C8]">{STRATEGY_LABELS[type]}</p></div>
            <div className="ml-auto flex items-center gap-2"><Toggle checked={on} onChange={value => setEnabled(map => ({ ...map, [type]: value }))} label={`${STRATEGY_LABELS[type]} enabled`}/>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[12px] font-bold uppercase leading-4 tracking-wide ${on ? 'border-[#00E676]/25 bg-[#00E676]/10 text-[#00E676]' : 'border-[#2A3045] bg-[#1A1F2E] text-[#7C869C]'}`}><Power size={11}/>{on ? 'On' : 'Off'}</span></div>
          </div>
          <div className="mt-3.5 rounded-xl border border-[#1E2330] bg-[#0D0F14]/80 p-3"><p className={LABEL}>Resolved behavior</p><p className="mt-1 text-[12.5px] leading-relaxed text-gray-300">{meta.behavior}</p></div>
          <div className="mt-3 grid grid-cols-2 gap-2">{[['Schedule', meta.schedule], ['Gross exposure', meta.exposure], ['Fired policy', 'PerDaySingle'], ['Conflict', 'Global']].map(([label, value]) =>
            <div key={label} className="rounded-lg border border-[#1E2330] bg-[#0D0F14]/70 px-3 py-2"><p className={LABEL}>{label}</p><p className="mt-1 truncate text-[13px] font-medium text-gray-200">{value}</p></div>)}</div>
          <div className="mt-3 rounded-xl border border-[#1E2330] bg-[#0D0F14]/65 p-3">
            <div className="flex items-center justify-between"><p className={LABEL}>Today&apos;s setups</p>{on ? <span className="inline-flex items-center gap-1 text-[12px] text-[#00E676]"><CheckCircle2 size={13}/>Safety check clean</span> : <span className="inline-flex items-center gap-1 text-[12px] text-[#7C869C]"><Power size={13}/>Off · setups ignored</span>}</div>
            {setups.length
              ? <ul className="m-0 mt-2 list-none space-y-1.5 p-0">{setups.map(s => <li key={s.id} className="flex items-center gap-2 text-[12.5px]">
                <span className="font-mono text-[12px] text-[#8B93A8]">{s.time}</span><span className="font-mono font-semibold text-gray-100">{s.symbol}</span><Badge label={statusLabel(s.status)} variant={statusVariant(s.status)}/>
                <span className={`min-w-0 truncate text-[12px] ${s.blocked ? 'text-[#FF9C94]' : 'text-[#8B93A8]'}`}>{s.blocked ? s.checks.find(c => c.state === 'fail')?.label : statusSub(s)}</span>
                <span className={`ml-auto shrink-0 font-mono text-[12.5px] ${pnlClass(signalPnl(s, price))}`}>{signalPnl(s, price) === null ? '' : signedInr(signalPnl(s, price) ?? 0, 2)}</span>
              </li>)}</ul>
              : <p className="mt-2 text-[12.5px] text-[#8B93A8]">{on ? 'No setups yet this session. Play the replay on Live.' : 'Turned off: its setups are ignored.'}</p>}
          </div>
          <div className="mt-3"><p className={LABEL}>Entry checks, in order</p><div className="mt-1.5 flex flex-wrap gap-1">{CHECK_LABELS.map(label => <span key={label} className="rounded-md border border-[#1E2330] bg-[#0D0F14]/70 px-2 py-0.5 text-[12px] text-[#AAB4C8]">{label}</span>)}</div></div>
        </article>;
      })}
    </div>
  </div>;

  // ─── Trail drawer ───────────────────────────────────────────────────────────
  const drawer = trail && <aside className={`absolute z-30 flex flex-col border-l border-[#1E2330] bg-[#10131A] shadow-[-24px_0_60px_rgba(0,0,0,.5)] animate-demo-pop ${compact ? 'inset-0' : 'inset-y-0 right-0 w-[420px]'}`} aria-label={`${trail.symbol} signal trail`} data-demo="trail">
    <div className="flex h-[50px] shrink-0 items-center gap-2.5 border-b border-[#1E2330] px-4">
      <span className="font-mono text-[15px] font-bold text-gray-100">{trail.symbol}</span><Badge label={trail.direction} variant="buy"/><Badge label={statusLabel(trail.status)} variant={statusVariant(trail.status)}/>
      <span className="truncate text-[12px] text-[#8B93A8]">{STRATEGY_LABELS[trail.strategy]} · {trail.time}</span>
      <button type="button" data-demo="trail-close" aria-label="Close trail" onClick={() => setTrailFor(null)} className="ml-auto grid size-7 cursor-pointer place-items-center rounded-md border-0 bg-transparent text-[#8B93A8] hover:bg-[#1A1F2E] hover:text-white"><X size={16}/></button>
    </div>
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 [scrollbar-width:thin]">
      <div className="grid grid-cols-3 gap-2">{[['Signal', inr(trail.price)], ['Entry limit', trail.order ? inr(trail.order.limit) : '—'], ['Entry exec', trail.order?.fillPrice ? inr(trail.order.fillPrice) : '—'], ['Exit exec', trail.exit ? inr(trail.exit.price) : '—'], ['Qty', trail.blocked ? '0' : String(trail.qty)], ['P&L · paper', signalPnl(trail, price) === null ? '—' : signedInr(signalPnl(trail, price) ?? 0, 2)]].map(([label, value], i) =>
        <div key={label} className="min-w-0 rounded-lg border border-[#1E2330] bg-[#0D0F14] px-2.5 py-2"><p className={`${LABEL} truncate`}>{label}</p><p className={`mt-0.5 truncate font-mono text-[13px] ${i === 5 ? pnlClass(signalPnl(trail, price)) : 'text-gray-200'}`}>{value}</p></div>)}</div>
      {trail.order && <div><p className={`${LABEL} mb-1.5`}>Order flow · <span className="font-mono normal-case tracking-normal">{trail.order.corr}</span></p><div className="rounded-lg border border-[#1E2330] bg-[#0D0F14] px-3 py-2 font-mono text-[12px] leading-[1.75] text-[#8B93A8]">
        <div className="flex justify-between gap-3"><span>Placed (paper LIMIT)</span><span className="text-gray-300">{trail.order.placed}</span></div>
        <div className="flex justify-between gap-3"><span>First broker status {trail.order.first ?? ''}</span><span className="text-gray-300">{trail.order.firstAt ?? '—'}</span></div>
        <div className="flex justify-between gap-3"><span>Filled · delay {trail.order.delayMs ? `${(trail.order.delayMs / 1000).toFixed(1)}s` : '—'}</span><span className="text-gray-300">{trail.order.filledAt ?? '—'}</span></div>
        <div className="flex justify-between gap-3"><span>Final</span><span className="text-gray-300">{trail.order.final ?? 'pending'}</span></div>
      </div></div>}
      <div><p className={`${LABEL} mb-1.5`}>Entry checks</p><ul className="m-0 list-none space-y-1 p-0">{trail.checks.map(check => <li key={check.label} className="flex items-start gap-2 text-[12.5px] leading-[18px]">
        {check.state === 'pass' ? <CheckCircle2 size={14} className="mt-0.5 shrink-0 text-[#00E676]"/> : check.state === 'fail' ? <XCircle size={14} className="mt-0.5 shrink-0 text-[#FF5252]"/> : <CircleDot size={14} className="mt-0.5 shrink-0 text-[#3A4255]"/>}
        <span><span className="text-gray-200">{check.label}</span> <span className={check.state === 'fail' ? 'text-[#FF9C94]' : 'text-[#8B93A8]'}>· {check.detail}</span></span></li>)}</ul></div>
      <div><p className={`${LABEL} mb-2`}>Trail</p><ol className="relative m-0 list-none space-y-2.5 border-l border-[#2A3045] p-0 pl-4">{trail.trail.map((item, i) => <li key={i} className="relative animate-demo-in text-[12.5px] leading-[18px]">
        <span className={`absolute -left-[21px] top-1 size-2.5 rounded-full border-2 border-[#10131A] ${item.tone === 'green' ? 'bg-[#00E676]' : item.tone === 'red' ? 'bg-[#FF5252]' : item.tone === 'yellow' ? 'bg-[#FFD740]' : item.tone === 'blue' ? 'bg-[#2979FF]' : 'bg-[#7C869C]'}`}/>
        <span className="mr-2 font-mono text-[12px] text-[#8B93A8]">{item.time}</span><span className="text-gray-300">{item.text}</span></li>)}</ol></div>
      <p className="rounded-md border border-[#1E2330] bg-[#0D0F14] px-3 py-2 text-[12px] text-[#8B93A8]">Paper ledger on a synthetic feed. Prices and P&amp;L are sample arithmetic, not results.</p>
    </div>
  </aside>;

  const content = view === 'live' ? live : view === 'positions' ? positionsView : view === 'accounts' ? accountsView : strategiesView;

  return <div className={`flex h-full flex-col bg-[#0D0F14] text-[#CBD5E0] ${FONT} [:where(&)_h1]:m-0 [:where(&)_h3]:m-0 [:where(&)_p]:m-0`}>
    {header}
    {compact && <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-[#1E2330] bg-[#0A0C10] px-3 py-2 [scrollbar-width:none]">
      {NAV.map(item => { const Icon = item.icon; const active = view === item.id; return <button key={item.id} type="button" data-demo={`nav-${item.id}`} onClick={() => setView(item.id)}
        className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-medium transition ${active ? 'border-[#2979FF]/30 bg-[#2979FF]/10 text-[#5B9BFF]' : 'border-transparent bg-transparent text-[#8B93A8]'}`}><Icon size={14} strokeWidth={active ? 2.5 : 2}/>{item.label}</button>; })}
    </div>}
    {compact && <div className="relative z-20 flex shrink-0 items-center gap-2.5 border-b border-[#FFD740]/15 bg-[#FFD740]/[.06] px-3 py-1.5">
      {modeSwitch}
      <span className="flex min-w-0 items-center gap-1.5 truncate text-[12px] font-semibold text-[#FFD740]"><Lock size={12} className="shrink-0"/>Synthetic data · no real orders</span>
    </div>}
    <div className="relative flex min-h-0 flex-1">
      {!compact && <aside className="flex w-[164px] shrink-0 flex-col border-r border-[#1E2330] px-2.5 py-4" aria-label="Trading engine navigation">
        <div className="space-y-1">{NAV.map(item => { const Icon = item.icon; const active = view === item.id; return <button key={item.id} type="button" data-demo={`nav-${item.id}`} onClick={() => setView(item.id)}
          className={`relative flex w-full cursor-pointer items-center gap-3 rounded-lg border-0 px-3 py-2.5 text-left text-[14px] font-medium transition ${active ? 'bg-[#2979FF]/10 text-[#5B9BFF]' : 'bg-transparent text-[#8B93A8] hover:bg-[#141720] hover:text-gray-100'}`}>
          {active && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-[#2979FF]"/>}<Icon size={16} strokeWidth={active ? 2.5 : 2}/>{item.label}
          {item.id === 'positions' && openIds.length > 0 && <span className="ml-auto rounded-full bg-[#00E676]/15 px-1.5 text-[12px] font-bold text-[#00E676]">{openIds.length}</span>}
        </button>; })}</div>
        <div className="mt-auto rounded-lg border border-[#1E2330] bg-[#0A0C10] p-3">
          <p className="flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[.07em] text-[#FFD740]"><Lock size={11}/>Paper only</p>
          <p className="mt-1.5 text-[12px] leading-snug text-[#8B93A8]">Synthetic one-minute feed. No broker connection, no real orders.</p>
        </div>
      </aside>}
      <main ref={main} className={`relative min-w-0 flex-1 ${compact ? 'overflow-y-auto p-3 [scrollbar-width:thin]' : view === 'live' ? 'overflow-hidden p-4' : 'overflow-y-auto p-5 [scrollbar-width:thin]'}`}>{content}</main>
      {drawer}
    </div>
  </div>;
}
