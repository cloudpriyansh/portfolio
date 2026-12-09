'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, move, narrate, until, wait } from '../../stage/autopilot';
import TradingEngineApp from './app';

// One paper session: preflight gates, a synthetic open, a setup that passes
// every entry check, a setup the official candle refresh blocks, a take-profit
// exit with its full trail, and a LIVE request the demo refuses.
const chapters = previewNarration['trading-engine'];
const script = [
  narrate(chapters[0]),
  click(at('preflight')), spot(at('preflight')),
  until(at('gate-mode-locked')), wait(800),
  narrate(chapters[1]),
  click(at('speed-2')),
  click(at('play')), spot(at('chart')),
  until(at('signal-a1')), wait(500),
  narrate(chapters[2]),
  move(at('checks-a1')), wait(1100), spot(at('checks-a1')),
  click(at('play')),
  until(at('fill-a1')), wait(900),
  narrate(chapters[3]),
  until(at('signal-a2')), wait(300),
  move(at('fail-a2')), spot(at('fail-a2')),
  wait(1400),
  narrate(chapters[4]),
  click(at('speed-4')),
  click(at('play')),
  until(at('exit-a1'), 15000), wait(600),
  click(at('view-trail')),
  until(at('trail')), wait(900), spot(at('trail')),
  move(at('trail-close')), wait(1100),
  narrate(chapters[5]),
  click(at('trail-close')),
  click(at('mode-live')),
  until(at('live-refused')), wait(3000), spot(at('live-refused')),
];

export default function TradingEngineDemo() {
  return <Stage title="Trading Engine" address="Trading engine · paper replay" accent="#2979FF" glow="#00E676" script={script}>
    <TradingEngineApp/>
  </Stage>;
}
