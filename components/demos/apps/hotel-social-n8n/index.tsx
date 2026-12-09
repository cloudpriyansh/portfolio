'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, narrate, type, until, wait } from '../../stage/autopilot';
import HotelSocialApp from './app';

// A guest's question runs the rules, then the model, and lands in Slack as
// three drafts. A reviewer's click is a second webhook and a second execution
// that delivers the reply. Spam is then caught by the rules with no model call.
const chapters = previewNarration['hotel-social-n8n'];
const script = [
  narrate(chapters[0]), spot('panel'),
  click(at('show-chat')),
  type(at('composer'), 'Hi! Do you have a sea-view room for two nights from Friday?'),
  click(at('send')), spot('canvas'),
  narrate(chapters[1]),
  until(at('runs-1'), 20000), wait(800),
  narrate(chapters[2]),
  click(at('show-chat')),
  click(at('tab-slack')), wait(1600), spot('panel'),
  click(at('send-2')), spot('canvas'),
  narrate(chapters[3]),
  until(at('runs-2'), 15000), wait(500),
  click(at('show-chat')), wait(1800), spot('panel'),
  narrate(chapters[4]),
  type(at('composer'), 'Earn $500 a day from home, DM me now!!'),
  click(at('send')),
  until(at('runs-3'), 20000), spot('canvas'),
  wait(2600),
];

export default function HotelSocialDemo() {
  return <Stage title="Hotel Social Media Agent" address="n8n · Hotel Social Media (sample data)" accent="#ff6d5a" glow="#0e7c86" script={script}>
    <HotelSocialApp/>
  </Stage>;
}
