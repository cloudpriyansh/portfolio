'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, narrate, type, until, wait } from '../../stage/autopilot';
import TopCarsApp from './app';

// A customer texts the shop twice: a tint question that runs the agent with
// its tint specialist, then a request for a person that takes the Escalate?
// branch. In between, the logs open one node's sample data.
const chapters = previewNarration['top-cars-n8n'];
const script = [
  narrate(chapters[0]), spot('panel'),
  click(at('show-chat')),
  type(at('composer'), 'What tint options do you have for my 2021 Tesla Model 3?'),
  click(at('send')), spot('canvas'),
  narrate(chapters[1]),
  until(at('runs-1'), 20000), wait(500), spot('logs', 'canvas'),
  narrate(chapters[2]),
  click(at('log-ai-agent1')), wait(1200), spot('ndv'),
  click(at('ndv-json')), wait(1500),
  click(at('ndv-close')), spot('canvas'),
  narrate(chapters[3]), spot('panel'),
  click(at('show-chat')),
  type(at('composer'), 'Can I talk to someone about a chip?'),
  click(at('send')),
  until(at('runs-2'), 20000), wait(400), spot('canvas'),
  narrate(chapters[4]),
  click(at('show-chat')),
  click(at('tab-contact')), spot('panel'),
  wait(3200),
];

export default function TopCarsDemo() {
  return <Stage title="Top Cars Sales Agent" address="n8n · Top Cars Main Agent (sample data)" accent="#ff6d5a" glow="#2f6fe4" script={script}>
    <TopCarsApp/>
  </Stage>;
}
