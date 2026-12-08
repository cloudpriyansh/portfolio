'use client';

// Hand-rolled one-minute candlestick chart for the paper replay. The source UI
// has no chart, so this follows its palette: green/red candles, blue TP and
// yellow SL lines (Dashboard.tsx colours them the same way in the Signal Log).
import { SESSION, minuteLabel, type Candle } from './engine';

export type Overlay = { entry?: number; tp?: number; sl?: number };
export type Marker = { candle: number; kind: 'buy' | 'blocked' | 'win' | 'loss' | 'flat'; price: number; label: string };
/** What the empty pre-open chart draws: the gap Gap15 trades, from the previous close to the indicative open. */
export type PreOpen = { prevClose: number; note: string };

const GREEN = '#00E676', RED = '#FF5252', BLUE = '#2979FF', YELLOW = '#FFD740', MUTED = '#7C869C', GRID = '#1E2330';

function niceStep(raw: number) {
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  return (unit < 1.5 ? 1 : unit < 3 ? 2 : unit < 7 ? 5 : 10) * power;
}

export function CandleChart({ candles, width, height, dayOpen, overlay, markers, hover, onHover, pre }: {
  candles: Candle[]; width: number; height: number; dayOpen: number; overlay: Overlay; markers: Marker[];
  hover: number | null; onHover: (index: number | null) => void; pre: PreOpen;
}) {
  const axis = 72, left = 6, top = 12, timeH = 22, volH = height < 240 ? 26 : 40;
  // The window starts at 24 one-minute slots and widens to the full session as candles arrive.
  const slots = Math.min(SESSION, Math.max(24, candles.length + 4));
  const plotW = width - axis - left, slot = plotW / slots, body = Math.max(3, Math.min(11, slot * .6));
  const bottom = height - timeH - volH - 8;
  const empty = candles.length === 0;
  const levels = empty ? [pre.prevClose, dayOpen] : [...candles.flatMap(c => [c.h, c.l]), ...[overlay.entry, overlay.tp, overlay.sl].filter((v): v is number => v !== undefined)];
  const lo = Math.min(...levels), hi = Math.max(...levels);
  const padding = Math.max((hi - lo) * (empty ? .28 : .1), dayOpen * .0012);
  const min = lo - padding, max = hi + padding;
  const y = (price: number) => top + (max - price) / (max - min) * (bottom - top);
  const x = (index: number) => left + slot * (index + .5);
  const step = niceStep((max - min) / 4.5);
  const ticks: number[] = [];
  for (let value = Math.ceil(min / step) * step; value <= max; value += step) ticks.push(Math.round(value * 100) / 100);
  const vmax = Math.max(1, ...candles.map(c => c.v));
  const last = candles[candles.length - 1];
  let pv = 0, vol = 0;
  const vwap = candles.map(c => { pv += (c.h + c.l + c.c) / 3 * c.v; vol += c.v; return pv / vol; });
  const shown = hover !== null && candles[hover] ? hover : null;
  const gap = (dayOpen / pre.prevClose - 1) * 100;
  // Axis tick labels hide where a price tag (TP, SL, last, pre-open) sits on top of them.
  const tagPrices = empty ? [pre.prevClose, dayOpen] : [overlay.tp, overlay.sl, last?.c].filter((v): v is number => v !== undefined);
  const underTag = (value: number) => tagPrices.some(p => Math.abs(y(p) - y(value)) < 16);

  const tag = (price: number, fill: string, text: string, ink = '#0D0F14') => {
    const ty = Math.min(Math.max(y(price), top + 9), bottom - 9);
    return <g key={`${text}-${fill}`}>
      <rect x={width - axis + 2} y={ty - 10} width={axis - 4} height={20} rx={3} fill={fill}/>
      <text x={width - axis / 2} y={ty + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill={ink}>{text}</text>
    </g>;
  };
  const level = (price: number | undefined, color: string, dash: string) => price === undefined ? null
    : <line x1={left} x2={width - axis} y1={y(price)} y2={y(price)} stroke={color} strokeWidth={1} strokeDasharray={dash} opacity={.85}/>;

  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block font-mono" role="img" data-demo="chart"
    aria-label={last ? `Synthetic one-minute candles, ${candles.length} of ${SESSION}; last price ${last.c.toFixed(2)}` : `Pre-open: previous close ${pre.prevClose.toFixed(2)}, indicative open ${dayOpen.toFixed(2)}`}
    onMouseLeave={() => onHover(null)}
    onMouseMove={event => {
      const box = event.currentTarget.getBoundingClientRect();
      const px = (event.clientX - box.left) * (width / box.width);
      const index = Math.floor((px - left) / slot);
      onHover(index >= 0 && index < candles.length ? index : null);
    }}>
    {ticks.map(value => <g key={value}>
      <line x1={left} x2={width - axis} y1={y(value)} y2={y(value)} stroke={GRID} strokeWidth={1}/>
      {!underTag(value) && <text x={width - axis + 8} y={y(value) + 4} fontSize={12} fill={MUTED}>{value.toFixed(2)}</text>}
    </g>)}
    {Array.from({ length: Math.ceil(slots / 5) }, (_, i) => i * 5).map(index => <g key={index}>
      <line x1={x(index)} x2={x(index)} y1={top} y2={height - timeH} stroke={GRID} strokeWidth={1} opacity={.5}/>
      <text x={index === 0 ? left : x(index)} y={height - 6} textAnchor={index === 0 ? 'start' : 'middle'} fontSize={12} fill={MUTED}>{minuteLabel(index)}</text>
    </g>)}
    <line x1={left} x2={width - axis} y1={height - timeH} y2={height - timeH} stroke={GRID}/>
    <line x1={width - axis} x2={width - axis} y1={top - 4} y2={height - timeH} stroke={GRID}/>

    {candles.map((c, i) => <rect key={`v${i}`} x={x(i) - body / 2} width={body} y={height - timeH - c.v / vmax * volH} height={c.v / vmax * volH} fill={c.c >= c.o ? GREEN : RED} opacity={.22}/>)}
    {vwap.length > 1 && <polyline points={vwap.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke="#B388FF" strokeWidth={1.2} opacity={.7}/>}
    {level(overlay.tp, BLUE, '5 4')}
    {level(overlay.sl, YELLOW, '5 4')}
    {level(overlay.entry, '#AAB4C8', '2 3')}

    {candles.map((c, i) => {
      const up = c.c >= c.o, color = up ? GREEN : RED;
      const yTop = y(Math.max(c.o, c.c)), h = Math.max(1, Math.abs(y(c.o) - y(c.c)));
      return <g key={i} opacity={shown !== null && shown !== i ? .55 : 1}>
        <line x1={x(i)} x2={x(i)} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth={1}/>
        <rect x={x(i) - body / 2} y={yTop} width={body} height={h} fill={color} rx={.5}/>
      </g>;
    })}

    {markers.filter(m => m.candle < candles.length).map(m => {
      const cx = x(m.candle);
      if (m.kind === 'buy') { const by = y(candles[m.candle].l) + 7; return <g key={`m${m.candle}${m.kind}`}><path d={`M${cx} ${by} l5.5 9 h-11 Z`} fill={BLUE}/><text x={cx} y={by + 22} textAnchor="middle" fontSize={12} fontWeight={700} fill="#5B9BFF">{m.label}</text></g>; }
      if (m.kind === 'blocked') { const by = y(candles[m.candle].h) - 10; return <g key={`m${m.candle}${m.kind}`} stroke={RED} strokeWidth={2}><line x1={cx - 4} x2={cx + 4} y1={by - 4} y2={by + 4}/><line x1={cx + 4} x2={cx - 4} y1={by - 4} y2={by + 4}/><text x={cx} y={by - 9} textAnchor="middle" fontSize={12} fontWeight={700} fill={RED} stroke="none">{m.label}</text></g>; }
      const color = m.kind === 'win' ? '#5B9BFF' : m.kind === 'loss' ? RED : YELLOW;
      return <g key={`m${m.candle}${m.kind}`}><circle cx={cx} cy={y(m.price)} r={5} fill="#0D0F14" stroke={color} strokeWidth={2}/><text x={cx} y={y(m.price) - 10} textAnchor="middle" fontSize={12} fontWeight={700} fill={color}>{m.label}</text></g>;
    })}

    {last && <line x1={x(candles.length - 1)} x2={width - axis} y1={y(last.c)} y2={y(last.c)} stroke={last.c >= last.o ? GREEN : RED} strokeDasharray="1 3" opacity={.8}/>}
    {overlay.tp !== undefined && tag(overlay.tp, BLUE, `TP ${overlay.tp.toFixed(2)}`, '#fff')}
    {overlay.sl !== undefined && tag(overlay.sl, YELLOW, `SL ${overlay.sl.toFixed(2)}`)}
    {last && tag(last.c, last.c >= last.o ? GREEN : RED, last.c.toFixed(2))}
    {shown !== null && <line x1={x(shown)} x2={x(shown)} y1={top} y2={height - timeH} stroke="#AAB4C8" strokeDasharray="3 3" opacity={.6}/>}

    {/* Pre-open: the overnight gap between the previous close and the indicative open, which Gap15 ranks. */}
    {empty && <g>
      <rect x={left} width={plotW} y={y(Math.max(pre.prevClose, dayOpen))} height={Math.abs(y(pre.prevClose) - y(dayOpen))} fill={BLUE} opacity={.08}/>
      <line x1={left} x2={width - axis} y1={y(pre.prevClose)} y2={y(pre.prevClose)} stroke={MUTED} strokeDasharray="4 4"/>
      <line x1={left} x2={width - axis} y1={y(dayOpen)} y2={y(dayOpen)} stroke={BLUE} strokeDasharray="4 4"/>
      <text x={left + 8} y={y(pre.prevClose) + 17} fontSize={12} fill="#AAB4C8" className="font-sans">Previous close {pre.prevClose.toFixed(2)}</text>
      <text x={left + 8} y={y(dayOpen) - 8} fontSize={12} fill="#5B9BFF" className="font-sans">Pre-open indicative {dayOpen.toFixed(2)} · gap {gap >= 0 ? '+' : ''}{gap.toFixed(2)}%</text>
      <text x={(width - axis) / 2} y={(y(dayOpen) + y(pre.prevClose)) / 2 - 4} textAnchor="middle" fontSize={14} fontWeight={600} fill="#CBD5E0" className="font-sans">Pre-open · market opens at 09:15</text>
      <text x={(width - axis) / 2} y={(y(dayOpen) + y(pre.prevClose)) / 2 + 16} textAnchor="middle" fontSize={12} fill="#8B93A8" className="font-sans">{pre.note}</text>
      {tag(pre.prevClose, '#2A3045', pre.prevClose.toFixed(2), '#CBD5E0')}
      {tag(dayOpen, BLUE, dayOpen.toFixed(2), '#fff')}
    </g>}
  </svg>;
}
