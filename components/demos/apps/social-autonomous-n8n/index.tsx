'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, pick, narrate, type, until, wait } from '../../stage/autopilot';
import SocialAutonomousApp from './app';

// A Facebook question is decided by the model and acted on with no approval
// step: a CRM reply field and a Page like. An exact ManyChat phrase is then
// left alone without a model call, and both land in the tracker sheet.
const chapters = previewNarration['social-autonomous-n8n'];
const script = [
  narrate(chapters[0]), spot('panel'),
  click(at('show-chat')),
  pick(at('channel'), 'facebook'),
  type(at('composer'), 'Is breakfast included with the weekend package?'),
  click(at('send')), spot('canvas'),
  narrate(chapters[1]),
  until(at('runs-1'), 20000), wait(600),
  narrate(chapters[2]),
  click(at('show-chat')), wait(2000), spot('panel'),
  narrate(chapters[3]),
  type(at('composer'), 'GUIDE'),
  click(at('send')), spot('canvas'),
  until(at('runs-2'), 20000), wait(500),
  narrate(chapters[4]),
  click(at('show-chat')),
  click(at('tab-tracker')), spot('panel'),
  wait(3000),
];

export default function SocialAutonomousDemo() {
  return <Stage title="Autonomous Social Inbox Agent" address="n8n · Autonomous Social Inbox (sample data)" accent="#ff6d5a" glow="#2f8f5b" script={script}>
    <SocialAutonomousApp/>
  </Stage>;
}
