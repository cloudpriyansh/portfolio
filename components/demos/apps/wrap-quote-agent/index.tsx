'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, narrate, type, until, wait } from '../../stage/autopilot';
import WrapQuoteApp from './app';

// A tint question with a truck photo runs the vision, router, retrieval and
// pricing nodes and comes back with a quote; the pricing node's output shows
// the arithmetic. A problem report then takes the escalation branch.
const chapters = previewNarration['wrap-quote-agent'];
const script = [
  narrate(chapters[0]), spot('panel'),
  click(at('show-chat')),
  click(at('attach')),
  type(at('composer'), 'How much to tint all the windows on this?'),
  click(at('send')), spot('canvas'),
  narrate(chapters[1]),
  until(at('runs-1'), 25000), wait(500),
  narrate(chapters[2]),
  click(at('log-new-compute-pricing')), wait(2000), spot('ndv'),
  click(at('ndv-close')),
  click(at('show-chat')), wait(1500), spot('panel'),
  narrate(chapters[3]),
  type(at('composer'), 'My wrap is peeling at the edges after two weeks'),
  click(at('send')), spot('canvas'),
  until(at('runs-2'), 25000), wait(500),
  click(at('show-chat')),
  click(at('tab-crm')), spot('panel'),
  wait(3000),
];

export default function WrapQuoteDemo() {
  return <Stage title="Vehicle Wrap Quote Agent" address="n8n · Wrap Quote Agent (sample data)" accent="#ff6d5a" glow="#6d5ce7" script={script}>
    <WrapQuoteApp/>
  </Stage>;
}
