'use client';

import { Stage } from '../../stage/stage';
import { at, click, move, say, until, wait } from '../../stage/autopilot';
import TradingEngineApp from './app';

// One paper session: preflight gates, a synthetic open, a setup that passes
// every entry check, a setup the official candle refresh blocks, a take-profit
// exit with its full trail, and a LIVE request the demo refuses.
const script = [
  say('Before the open, the engine checks every live-execution gate.'),
  click(at('preflight')),
  until(at('gate-mode-locked')), wait(800),
  say('Market opens. A synthetic feed streams one-minute candles.'),
  click(at('speed-2')),
  click(at('play')),
  until(at('signal-a1')), wait(500),
  say('Gap15 flags a setup. Every entry check passes, so a paper order goes in.'),
  move(at('checks-a1')), wait(1100),
  click(at('play')),
  until(at('fill-a1')), wait(900),
  say('A second setup fails the official candle refresh, so it is blocked.'),
  until(at('signal-a2')), wait(300),
  move(at('fail-a2')),
  wait(1400),
  say('Take-profit hits, the exit fills and the paper book reconciles.'),
  click(at('speed-4')),
  click(at('play')),
  until(at('exit-a1'), 15000), wait(600),
  click(at('view-trail')),
  until(at('trail')), wait(900),
  move(at('trail-close')), wait(1100),
  say('LIVE stays locked: this build can never place a real order.'),
  click(at('trail-close')),
  click(at('mode-live')),
  until(at('live-refused')), wait(3000),
];

export default function TradingEngineDemo() {
  return <Stage title="Trading Engine" address="Trading engine · paper replay" accent="#2979FF" glow="#00E676" script={script}>
    <TradingEngineApp/>
  </Stage>;
}
