// Trading engine demo: a deterministic paper replay on a synthetic one-minute
// feed. It follows the source engine's shape (40-minute-auto-trader:
// python-engine/README.md and ui/src/views/Dashboard.tsx): execution is
// disabled by default, LIVE needs every preflight gate plus explicit
// configuration, each candidate is re-checked against the official candle
// before entry (fail-closed), fills reconcile against engine-owned correlation
// IDs and duplicate callbacks are ignored. Symbols, prices, fills and P&L are
// invented sample data; nothing here talks to a broker or a market feed.

export const TICKS = 5;
export const SESSION = 45; // one-minute candles, 09:15 → 09:59

export type ScenarioId = 'gap15' | 'volspike' | 'degraded';
export type StrategyType = 'GAP15' | 'VOLUME_SPIKE_3X3_20DAY';
export type Dir = 'BUY' | 'SELL';
export type Candle = { o: number; h: number; l: number; c: number; v: number; ticks: number[] };
export type CheckState = 'pass' | 'fail' | 'skip';
export type Check = { label: string; detail: string; state: CheckState };
export type Status = 'PENDING' | 'OPEN' | 'TP' | 'SL' | 'TIME' | 'MANUAL' | 'NO TRADE';
export type FeedKind = 'signal' | 'order' | 'exit' | 'gate' | 'error' | 'poll';
export type FeedEvent = { id: number; time: string; kind: FeedKind; text: string };
export type Tone = 'blue' | 'green' | 'red' | 'yellow' | 'muted';
export type TrailItem = { time: string; text: string; tone: Tone };
export type Order = { corr: string; limit: number; placedMs: number; placed: string; first?: string; firstAt?: string; fillPrice?: number; filledAt?: string; delayMs?: number; final?: string };
export type Signal = {
  id: string; symbol: string; strategy: StrategyType; instance: string; direction: Dir; candle: number; time: string;
  price: number; tp: number; sl: number; qty: number; reasons: string[]; checks: Check[]; blocked: boolean; blockReason?: string;
  status: Status; stage: number; order?: Order; exit?: { price: number; time: string; filledQty: number }; pnl: number | null;
  timeExit: number; dup: boolean; onChart: boolean; trail: TrailItem[];
};
export type Replay = { scenario: ScenarioId; started: boolean; done: boolean; candle: number; tick: number; feedOk: boolean; signals: Signal[]; events: FeedEvent[]; seq: number };
export type Ctx = { enabled: Record<StrategyType, boolean>; accountEnabled: boolean };

export const STRATEGY_LABELS: Record<StrategyType, string> = { GAP15: 'Gap15', VOLUME_SPIKE_3X3_20DAY: 'Volume Spike 3x3' };

type Outcome = { kind: 'TP' | 'SL' | 'TIME'; at: number };
type Plan = {
  id: string; at: number; symbol: string; strategy: StrategyType; instance: string; direction: Dir; reasons: string[];
  price?: number; qty: number; tpPct: number; slPct: number; timeExit: number; outcome?: Outcome;
  block?: { label: string; detail: string }; dup?: boolean; slip: number; firstMs: number; delayMs: number;
};
export type Scenario = { id: ScenarioId; label: string; blurb: string; symbol: string; prevClose: number; dayOpen: number; coverage: number; recoverAt?: number; candles: Candle[]; plans: Plan[] };

// ─── Formatting ──────────────────────────────────────────────────────────────

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
export const minuteLabel = (candle: number) => { const m = 9 * 60 + 15 + candle; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
export const clock = (candle: number, tick: number) => `${minuteLabel(candle)}:${pad(tick * 12)}`;
const openMs = (candle: number) => ((9 * 60 + 15 + candle) * 60) * 1000;
/** Milliseconds since midnight as HH:MM:SS.mmm, the precision the source's order-flow cell shows. */
export const msClock = (ms: number) => `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)}.${pad(ms % 1000, 3)}`;
export const inr = (value: number, digits = 2) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
export const signedInr = (value: number, digits = 0) => Math.abs(value) < .005 ? '₹0' : `${value > 0 ? '+' : '-'}₹${Math.abs(value).toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const tick05 = (value: number) => Math.round(value * 20) / 20;
const rs = (value: number) => `Rs ${value.toFixed(2)}`;

// ─── Synthetic series ────────────────────────────────────────────────────────

function prng(seed: number) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Closes follow the anchors with a little seeded noise; wicks and volume are seeded too. */
function series(seed: number, open: number, anchors: [number, number][], wick: number, baseVol: number, spikes: number[] = []): Candle[] {
  const rand = prng(seed);
  const target = (k: number) => {
    const next = anchors.findIndex(([at]) => at >= k);
    if (next <= 0) return anchors[Math.max(0, next)][1];
    const [a, va] = anchors[next - 1], [b, vb] = anchors[next];
    return va + (vb - va) * (k - a) / (b - a);
  };
  const out: Candle[] = [];
  let prev = open;
  for (let k = 0; k < SESSION; k++) {
    const o = k === 0 ? open : tick05(prev + (rand() - .5) * wick * .25);
    const c = tick05(target(k) + (rand() - .5) * wick * .7);
    const h = tick05(Math.max(o, c) + rand() * wick);
    const l = tick05(Math.min(o, c) - rand() * wick);
    const v = Math.round(baseVol * (.55 + rand() * .9) * (spikes.includes(k) ? 3.2 : k < 3 ? 2.1 : 1));
    out.push({ o, h, l, c, v, ticks: [] });
    prev = c;
  }
  return out;
}

const withTicks = (candle: Candle): Candle => {
  const mid = tick05((candle.o + candle.c) / 2);
  return { ...candle, ticks: candle.c >= candle.o ? [candle.o, candle.l, mid, candle.h, candle.c] : [candle.o, candle.h, mid, candle.l, candle.c] };
};

/** Keeps the scripted trade honest to its own rule: stops and targets are only touched where the plan says. */
function shape(candles: Candle[], plans: Plan[]): Candle[] {
  const out = candles.map(c => ({ ...c }));
  for (const plan of plans) {
    if (!plan.outcome || plan.price !== undefined) continue;
    const price = out[plan.at - 1].c, tp = tick05(price * (1 + plan.tpPct / 100)), sl = tick05(price * (1 - plan.slPct / 100));
    const end = plan.outcome.at;
    for (let k = plan.at; k <= end; k++) {
      const bar = out[k];
      const last = k === end;
      const low = last && plan.outcome.kind === 'SL' ? Math.min(bar.l, sl - .35) : Math.max(bar.l, sl + .4);
      const high = last && plan.outcome.kind === 'TP' ? Math.max(bar.h, tp + .45) : Math.min(bar.h, tp - .25);
      bar.l = tick05(low); bar.h = tick05(high);
      bar.o = Math.min(Math.max(bar.o, bar.l), bar.h); bar.c = Math.min(Math.max(bar.c, bar.l), bar.h);
      if (last && plan.outcome.kind === 'SL') { bar.c = Math.min(bar.c, tick05(sl + .2)); bar.o = Math.max(bar.o, bar.c + .3); }
      if (last && plan.outcome.kind === 'TP') { bar.c = Math.max(bar.c, tick05(tp - .3)); bar.o = Math.min(bar.o, bar.c - .3); }
      bar.h = Math.max(bar.h, bar.o, bar.c); bar.l = Math.min(bar.l, bar.o, bar.c);
    }
  }
  return out.map(withTicks);
}

function scenario(base: Omit<Scenario, 'candles'> & { seed: number; anchors: [number, number][]; wick: number; vol: number; spikes?: number[] }): Scenario {
  const { seed, anchors, wick, vol, spikes, ...rest } = base;
  return { ...rest, candles: shape(series(seed, rest.dayOpen, anchors, wick, vol, spikes), rest.plans) };
}

const GAP15_REASONS = (gap: string, rank: string) => [`gap +${gap}% in 1.5–15%`, 'price ≤ ₹1,000', `rank ${rank} of top 15`];

export const SCENARIOS: Record<ScenarioId, Scenario> = {
  gap15: scenario({
    id: 'gap15', label: 'Gap15 · ORBITEX', blurb: 'Take-profit exit, plus a setup blocked by the official candle refresh.',
    symbol: 'ORBITEX', prevClose: 471.2, dayOpen: 483.1, coverage: 99.4, seed: 7, wick: .9, vol: 42000, spikes: [4],
    anchors: [[0, 484], [2, 482.6], [3, 484.6], [4, 486.4], [5, 487.3], [7, 489], [9, 489.6], [11, 492.5], [13, 495.6], [15, 499.2], [16, 500.6], [18, 499], [22, 497.5], [28, 498.8], [34, 496.2], [40, 497.9], [44, 497]],
    plans: [
      { id: 'a1', at: 5, symbol: 'ORBITEX', strategy: 'GAP15', instance: 'PAPER_GAP15_A', direction: 'BUY', reasons: GAP15_REASONS('2.53', '2'), qty: 50, tpPct: 3, slPct: .5, timeExit: 44, outcome: { kind: 'TP', at: 16 }, dup: true, slip: .1, firstMs: 118, delayMs: 906 },
      { id: 'a2', at: 9, symbol: 'NIMBUSFAB', strategy: 'GAP15', instance: 'PAPER_GAP15_A', direction: 'BUY', reasons: GAP15_REASONS('1.62', '9'), price: 212.4, qty: 110, tpPct: 3, slPct: .5, timeExit: 44,
        block: { label: 'Official candle refresh', detail: 'Official 1-min close ₹211.85 ≠ feed ₹212.40 · decision changes' }, slip: 0, firstMs: 0, delayMs: 0 },
    ],
  }),
  volspike: scenario({
    id: 'volspike', label: 'Volume Spike · KESTREL', blurb: 'Stop-loss exit, then a re-entry refused by the fired-symbol policy.',
    symbol: 'KESTREL', prevClose: 812.4, dayOpen: 815, coverage: 99.1, seed: 21, wick: 1.3, vol: 26000, spikes: [5, 6, 7],
    anchors: [[0, 815.6], [3, 818], [5, 820.4], [7, 822.5], [8, 823.4], [10, 822.6], [12, 821.4], [13, 817.2], [15, 815], [18, 818.5], [19, 821], [22, 819.4], [30, 817], [40, 818.2], [44, 817.6]],
    plans: [
      { id: 'b1', at: 8, symbol: 'KESTREL', strategy: 'VOLUME_SPIKE_3X3_20DAY', instance: 'PAPER_VOLSPIKE_B', direction: 'BUY', reasons: ['3 bars ≥ 3× 20-day volume', 'breakout close'], qty: 30, tpPct: 1.2, slPct: .6, timeExit: 44, outcome: { kind: 'SL', at: 13 }, slip: .15, firstMs: 140, delayMs: 1240 },
      { id: 'b2', at: 20, symbol: 'KESTREL', strategy: 'VOLUME_SPIKE_3X3_20DAY', instance: 'PAPER_VOLSPIKE_B', direction: 'BUY', reasons: ['3 bars ≥ 3× 20-day volume', 'breakout close'], qty: 30, tpPct: 1.2, slPct: .6, timeExit: 44, slip: 0, firstMs: 0, delayMs: 0 },
    ],
  }),
  degraded: scenario({
    id: 'degraded', label: 'Feed degraded · ORBITEX', blurb: 'The data-quality gate blocks entries until WebSocket coverage recovers.',
    symbol: 'ORBITEX', prevClose: 471.2, dayOpen: 482.4, coverage: 81.2, recoverAt: 14, seed: 33, wick: .8, vol: 38000, spikes: [6, 17],
    anchors: [[0, 482.9], [3, 484.1], [6, 485.6], [9, 484.8], [12, 486], [16, 487.1], [17, 488.2], [20, 489.4], [26, 490.6], [32, 489.8], [38, 491.2], [44, 490.4]],
    plans: [
      { id: 'c1', at: 7, symbol: 'ORBITEX', strategy: 'GAP15', instance: 'PAPER_GAP15_A', direction: 'BUY', reasons: GAP15_REASONS('2.38', '3'), qty: 50, tpPct: 3, slPct: .5, timeExit: 44, slip: 0, firstMs: 0, delayMs: 0 },
      { id: 'c2', at: 18, symbol: 'ORBITEX', strategy: 'GAP15', instance: 'PAPER_GAP15_A', direction: 'BUY', reasons: GAP15_REASONS('2.38', '3'), qty: 50, tpPct: 3, slPct: .5, timeExit: 44, outcome: { kind: 'TIME', at: 44 }, slip: .05, firstMs: 96, delayMs: 742 },
    ],
  }),
};
export const SCENARIO_IDS = Object.keys(SCENARIOS) as ScenarioId[];

// ─── Gates ───────────────────────────────────────────────────────────────────

export type GateKey = 'token' | 'accounts' | 'ip' | 'feed' | 'lease' | 'mode';
export type GateStatus = 'idle' | 'checking' | 'pass' | 'fail' | 'locked';
export const GATES: { key: GateKey; label: string; config: string }[] = [
  { key: 'token', label: 'Dhan token current', config: 'Order and market-feed paths rotate together' },
  { key: 'accounts', label: 'Accounts authenticated', config: 'Every account eligible for protected entry' },
  { key: 'ip', label: 'Static IP registered', config: 'Must equal EXPECTED_PUBLIC_IP' },
  { key: 'feed', label: 'WebSocket quality gate', config: 'Subscription plus open-market coverage ≥ 95%' },
  { key: 'lease', label: 'Durable leader lease', config: 'Only one engine may hold the order path' },
  { key: 'mode', label: 'EXECUTION_MODE=LIVE', config: 'Plus LIVE_EXECUTION_CONFIRM; never set in this demo' },
];

export function coverageNow(r: Replay) {
  const s = SCENARIOS[r.scenario];
  return r.feedOk ? Math.max(s.coverage, 99.1) : s.coverage;
}

export function gateResult(key: GateKey, r: Replay, ctx: Ctx): { status: GateStatus; detail: string } {
  switch (key) {
    case 'token': return { status: 'pass', detail: 'valid · sample token' };
    case 'accounts': return ctx.accountEnabled ? { status: 'pass', detail: '1 paper account' } : { status: 'fail', detail: 'no enabled account' };
    case 'ip': return { status: 'pass', detail: '203.0.113.24 matches' };
    case 'feed': return r.feedOk ? { status: 'pass', detail: `coverage ${coverageNow(r)}%` } : { status: 'fail', detail: `coverage ${coverageNow(r)}% < 95%` };
    case 'lease': return { status: 'pass', detail: 'held · renews 10s' };
    case 'mode': return { status: 'locked', detail: 'PAPER · locked' };
  }
}

// ─── Replay ──────────────────────────────────────────────────────────────────

export const initialReplay = (id: ScenarioId): Replay => ({
  scenario: id, started: false, done: false, candle: 0, tick: 0, feedOk: SCENARIOS[id].coverage >= 95, signals: [], seq: 1,
  events: [{ id: 0, time: '09:14:30', kind: 'poll', text: 'Engine ready · execution disabled by default (PAPER)' }],
});

export function priceNow(r: Replay): number {
  const s = SCENARIOS[r.scenario];
  if (!r.started) return s.prevClose;
  return s.candles[r.candle].ticks[r.tick];
}

/** Completed candles plus the forming one, as the chart should draw them. */
export function visibleCandles(r: Replay): Candle[] {
  const s = SCENARIOS[r.scenario];
  if (!r.started) return [];
  if (r.done) return s.candles;
  const forming = s.candles[r.candle], seen = forming.ticks.slice(0, r.tick + 1);
  return [...s.candles.slice(0, r.candle), { o: seen[0], c: seen[seen.length - 1], h: Math.max(...seen), l: Math.min(...seen), v: Math.round(forming.v * (r.tick + 1) / TICKS), ticks: seen }];
}

export const unrealized = (signal: Signal, price: number) => signal.status === 'OPEN' && signal.order?.fillPrice !== undefined
  ? (signal.direction === 'BUY' ? price - signal.order.fillPrice : signal.order.fillPrice - price) * signal.qty : 0;

export function logEvent(r: Replay, kind: FeedKind, text: string, at?: string): Replay {
  const time = at ?? (r.started ? clock(r.candle, r.tick) : '09:14:45');
  return { ...r, seq: r.seq + 1, events: [{ id: r.seq, time, kind, text }, ...r.events].slice(0, 80) };
}

/** The entry checks, in the order the engine runs them on every setup (see evaluate). */
export const CHECK_LABELS = ['Strategy condition', 'Data-quality gate', 'Official candle refresh', 'Fired-symbol policy', 'Account eligible', 'Risk limits', 'Execution mode'] as const;

function evaluate(plan: Plan, r: Replay, ctx: Ctx): Check[] {
  const active = r.signals.filter(s => s.status === 'OPEN' || s.status === 'PENDING').length;
  const firedToday = r.signals.some(s => s.symbol === plan.symbol && s.strategy === plan.strategy && !s.blocked);
  const cov = coverageNow(r);
  const rows: [string, string, boolean][] = [
    ['Strategy condition', plan.reasons.join(' · '), true],
    ['Data-quality gate', r.feedOk ? `WS coverage ${cov}% ≥ 95%` : `WS coverage ${cov}% < 95% · entries blocked`, r.feedOk],
    ['Official candle refresh', plan.block?.label === 'Official candle refresh' ? plan.block.detail : 'Official 1-min candle matches feed', plan.block?.label !== 'Official candle refresh'],
    ['Fired-symbol policy', firedToday ? 'PerDaySingle · symbol already entered today' : 'PerDaySingle · first entry today', !firedToday],
    ['Account eligible', ctx.accountEnabled ? 'Paper account enabled' : 'No enabled account for entry', ctx.accountEnabled],
    ['Risk limits', `Open positions ${active}/3 · daily loss within 2%`, active < 3],
    ['Execution mode', 'PAPER → paper ledger · LIVE locked', true],
  ];
  let failed = false;
  return rows.map(([label, detail, ok]) => {
    if (failed) return { label, detail: 'Not evaluated (fail-closed)', state: 'skip' as const };
    if (!ok) { failed = true; return { label, detail, state: 'fail' as const }; }
    return { label, detail, state: 'pass' as const };
  });
}

/** One feed tick: pure, so the UI can play, pause, step and reset it. `hold` names a signal that just fired. */
export function advance(prev: Replay, ctx: Ctx): { next: Replay; hold: string | null } {
  if (prev.done) return { next: prev, hold: null };
  const s = SCENARIOS[prev.scenario];
  let candle = prev.candle, tick = prev.tick;
  if (prev.started) { tick += 1; if (tick === TICKS) { tick = 0; candle += 1; } }
  if (candle >= SESSION) {
    const done = { ...prev, done: true };
    return { next: logEvent(done, 'poll', 'Replay complete · session window closed'), hold: null };
  }
  let r: Replay = { ...prev, started: true, candle, tick, signals: prev.signals.map(x => ({ ...x })) };
  let hold: string | null = null;
  const now = clock(candle, tick);
  const log = (kind: FeedKind, text: string, at?: string) => { r = logEvent(r, kind, text, at); };
  const trail = (signal: Signal, text: string, tone: Tone, time = now) => { signal.trail = [...signal.trail, { time, text, tone }]; };
  const price = s.candles[candle].ticks[tick];

  if (tick === 0 && candle === 0) {
    log('poll', 'Market open · WebSocket subscribed · synthetic feed');
    log('poll', `Previous-close packet · ${s.symbol} gap +${((s.dayOpen / s.prevClose - 1) * 100).toFixed(2)}%`);
    if (!r.feedOk) log('error', `Error: data-quality gate failed · WS coverage ${s.coverage}% < 95% · entries blocked`);
  }
  if (tick === 0 && s.recoverAt === candle && !r.feedOk) { r = { ...r, feedOk: true }; log('gate', 'Coverage back to 99.1% · data-quality gate passes'); }

  // A repeated broker callback for an order filled on an earlier tick is ignored.
  for (const signal of r.signals) {
    if (signal.status === 'OPEN' && signal.dup && signal.stage === 2) {
      signal.stage = 3;
      trail(signal, `Duplicate postback ignored · ${signal.order?.corr} already processed`, 'yellow');
      log('gate', `Duplicate postback ignored · ${signal.order?.corr}`);
    }
  }
  // Orders already in flight move one broker status per tick.
  for (const signal of r.signals) {
    if (signal.status !== 'PENDING' || !signal.order) continue;
    const plan = s.plans.find(p => p.id === signal.id);
    if (!plan) continue;
    signal.stage += 1;
    if (signal.stage === 1) {
      const firstAt = msClock(signal.order.placedMs + plan.firstMs);
      signal.order = { ...signal.order, first: 'TRANSIT', firstAt };
      trail(signal, `Broker status TRANSIT · ${signal.order.corr}`, 'muted', firstAt.slice(0, 8));
      log('order', `Order TRANSIT · ${signal.symbol} · ${signal.order.corr}`, firstAt.slice(0, 8));
    } else if (signal.stage === 2) {
      const fill = tick05(signal.price + plan.slip);
      const filledAt = msClock(signal.order.placedMs + plan.delayMs);
      signal.order = { ...signal.order, fillPrice: fill, filledAt, delayMs: plan.delayMs, final: 'TRADED' };
      signal.status = 'OPEN';
      trail(signal, `TRADED ${signal.qty} @ ${inr(fill)} · ${(plan.delayMs / 1000).toFixed(1)}s after placing`, 'green', filledAt.slice(0, 8));
      log('order', `Paper fill · ${signal.symbol} ${signal.qty} @ ${rs(fill)} · ${(plan.delayMs / 1000).toFixed(1)}s`, filledAt.slice(0, 8));
    }
  }

  // New setups fire at the open of their candle, on the previous close.
  if (tick === 0) for (const plan of s.plans.filter(p => p.at === candle)) {
    if (!ctx.enabled[plan.strategy]) { log('poll', `${STRATEGY_LABELS[plan.strategy]} is off · ${plan.symbol} setup ignored`); continue; }
    const at = plan.price ?? s.candles[candle - 1].c;
    const checks = evaluate(plan, r, ctx);
    const failed = checks.find(c => c.state === 'fail');
    const tp = tick05(at * (1 + plan.tpPct / 100)), sl = tick05(at * (1 - plan.slPct / 100));
    const signal: Signal = {
      id: plan.id, symbol: plan.symbol, strategy: plan.strategy, instance: plan.instance, direction: plan.direction, candle, time: minuteLabel(candle),
      price: at, tp, sl, qty: plan.qty, reasons: plan.reasons, checks, blocked: !!failed, blockReason: failed ? `${failed.label}: ${failed.detail}` : undefined,
      status: failed ? 'NO TRADE' : 'PENDING', stage: 0, pnl: null, timeExit: plan.timeExit, dup: !!plan.dup, onChart: plan.symbol === s.symbol, trail: [],
    };
    trail(signal, `${STRATEGY_LABELS[plan.strategy]} ${plan.direction} signal on the ${minuteLabel(candle - 1)} close · ${inr(at)}`, 'blue');
    log('signal', `${STRATEGY_LABELS[plan.strategy]} ${plan.direction} signal - ${plan.symbol} @ ${rs(at)}`);
    if (failed) {
      trail(signal, `Blocked · ${failed.label}: ${failed.detail}`, 'red');
      trail(signal, 'No order placed (fail-closed)', 'muted');
      log('error', `Error: ${plan.symbol} entry blocked · ${failed.label.toLowerCase()} (fail-closed)`);
    } else {
      const limit = tick05(at * 1.0005);
      const placedMs = openMs(candle) + 380 + candle * 3;
      signal.order = { corr: `ENG-${minuteLabel(candle).replace(':', '')}-${plan.id.toUpperCase()}`, limit, placedMs, placed: msClock(placedMs) };
      trail(signal, `${checks.filter(c => c.state === 'pass').length} entry checks passed`, 'green');
      trail(signal, `Paper LIMIT ${plan.direction} ${plan.qty} @ ${inr(limit)} placed · ${signal.order.corr}`, 'blue');
      log('order', `Entry checks passed · paper LIMIT ${plan.direction} ${plan.qty} @ ${rs(limit)}`);
    }
    r = { ...r, signals: [signal, ...r.signals] };
    hold = plan.id;
  }

  // Open positions on the charted symbol: target, stop, then the time exit.
  for (const signal of r.signals) {
    if (signal.status !== 'OPEN' || !signal.onChart || signal.order?.fillPrice === undefined) continue;
    const long = signal.direction === 'BUY';
    const hitTp = long ? price >= signal.tp : price <= signal.tp;
    const hitSl = long ? price <= signal.sl : price >= signal.sl;
    const timeUp = tick === 0 && candle >= signal.timeExit;
    if (!hitTp && !hitSl && !timeUp) continue;
    const reason: Status = hitTp ? 'TP' : hitSl ? 'SL' : 'TIME';
    const exitPrice = reason === 'TP' ? signal.tp : reason === 'SL' ? signal.sl : price;
    closeInPlace(signal, reason, exitPrice, now, trail, log);
  }
  return { next: r, hold };
}

function closeInPlace(signal: Signal, reason: Status, exitPrice: number, now: string, trail: (s: Signal, text: string, tone: Tone, time?: string) => void, log: (kind: FeedKind, text: string) => void) {
  const fill = signal.order?.fillPrice ?? signal.price;
  const pnl = (signal.direction === 'BUY' ? exitPrice - fill : fill - exitPrice) * signal.qty;
  const pct = (exitPrice / fill - 1) * 100 * (signal.direction === 'BUY' ? 1 : -1);
  signal.status = reason;
  signal.exit = { price: exitPrice, time: now.slice(0, 5), filledQty: signal.qty };
  signal.pnl = Math.round(pnl * 100) / 100;
  const label = reason === 'TP' ? 'Take-profit hit' : reason === 'SL' ? 'Stop-loss hit' : reason === 'TIME' ? 'Time exit' : 'Manual paper exit';
  trail(signal, `${label} · exit ${signal.qty} @ ${inr(exitPrice)} · ${signedInr(signal.pnl, 2)}`, reason === 'TP' ? 'green' : reason === 'SL' ? 'red' : 'yellow');
  trail(signal, 'Reconciled with paper order book · entry and exit matched to engine IDs', 'muted');
  log('exit', `Exit ${signal.symbol} ${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`);
  log('poll', `Reconciled ${signal.symbol} · 1 entry, 1 exit matched · 0 mismatches`);
}

/** Paper-only manual exit at the current synthetic price (the source's MANUAL exit). */
export function closePositions(prev: Replay, ids: string[]): Replay {
  const price = priceNow(prev);
  const now = prev.started ? clock(prev.candle, prev.tick) : '09:15:00';
  let r: Replay = { ...prev, signals: prev.signals.map(x => ({ ...x })) };
  const log = (kind: FeedKind, text: string) => { r = logEvent(r, kind, text); };
  const trail = (signal: Signal, text: string, tone: Tone, time = now) => { signal.trail = [...signal.trail, { time, text, tone }]; };
  for (const signal of r.signals) if (ids.includes(signal.id) && signal.status === 'OPEN') closeInPlace(signal, 'MANUAL', signal.onChart ? price : signal.price, now, trail, log);
  return r;
}

export function summary(r: Replay) {
  const traded = r.signals.filter(s => !s.blocked);
  const closed = traded.filter(s => s.exit);
  const drift = traded.filter(s => s.order?.fillPrice !== undefined).map(s => Math.abs((s.order!.fillPrice! - s.price) / s.price * 100));
  return {
    total: r.signals.length, traded: traded.length, noTrade: r.signals.length - traded.length,
    tp: closed.filter(s => s.status === 'TP').length, sl: closed.filter(s => s.status === 'SL').length,
    time: closed.filter(s => s.status === 'TIME').length, manual: closed.filter(s => s.status === 'MANUAL').length,
    open: traded.filter(s => s.status === 'OPEN' || s.status === 'PENDING').length,
    realized: closed.reduce((sum, s) => sum + (s.pnl ?? 0), 0),
    drift: drift.length ? drift.reduce((a, b) => a + b, 0) / drift.length : null,
  };
}
