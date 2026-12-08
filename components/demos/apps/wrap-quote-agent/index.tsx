'use client';

import { Stage } from '../../stage/stage';
import { at, click, say, type, until, wait } from '../../stage/autopilot';
import WrapQuoteApp from './app';

// A tint question with a truck photo runs the vision, router, retrieval and
// pricing nodes and comes back with a quote; the pricing node's output shows
// the arithmetic. A problem report then takes the escalation branch.
const script = [
  say('A customer asks for a tint price and attaches a photo of the truck.'),
  click(at('show-chat')),
  click(at('attach')),
  type(at('composer'), 'How much to tint all the windows on this?'),
  click(at('send')),
  say('The photo is profiled, a router picks tint, and only tint chunks are kept.'),
  until(at('runs-1'), 25000), wait(500),
  say('The price is computed in code from the catalog sheets, not by the model.'),
  click(at('log-new-compute-pricing')), wait(2000),
  click(at('ndv-close')),
  click(at('show-chat')), wait(1500),
  say('A problem report gets no quote: the reply sets the staff escalation flag.'),
  type(at('composer'), 'My wrap is peeling at the edges after two weeks'),
  click(at('send')),
  until(at('runs-2'), 25000), wait(500),
  click(at('show-chat')),
  click(at('tab-crm')),
  wait(3000),
];

export default function WrapQuoteDemo() {
  return <Stage title="Vehicle Wrap Quote Agent" address="n8n · Wrap Quote Agent (sample data)" accent="#ff6d5a" glow="#6d5ce7" script={script}>
    <WrapQuoteApp/>
  </Stage>;
}
