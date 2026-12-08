'use client';

import { Stage } from '../../stage/stage';
import { at, click, say, type, until, wait } from '../../stage/autopilot';
import HotelSocialApp from './app';

// A guest's question runs the rules, then the model, and lands in Slack as
// three drafts. A reviewer's click is a second webhook and a second execution
// that delivers the reply. Spam is then caught by the rules with no model call.
const script = [
  say('A guest DMs the hotel on Instagram. The CRM webhook starts the workflow.'),
  click(at('show-chat')),
  type(at('composer'), 'Hi! Do you have a sea-view room for two nights from Friday?'),
  click(at('send')),
  say('Rules run first; no rule decides this one, so the model drafts replies.'),
  until(at('runs-1'), 20000), wait(800),
  say('Nothing is sent yet: three drafts wait for a person in Slack.'),
  click(at('show-chat')),
  click(at('tab-slack')), wait(1600),
  click(at('send-2')),
  say('The approval click calls a second webhook, which starts its own execution.'),
  until(at('runs-2'), 15000), wait(500),
  click(at('show-chat')), wait(1800),
  say('Spam is decided by the rules alone, without a model call.'),
  type(at('composer'), 'Earn $500 a day from home, DM me now!!'),
  click(at('send')),
  until(at('runs-3'), 20000),
  wait(2600),
];

export default function HotelSocialDemo() {
  return <Stage title="Hotel Social Media Agent" address="n8n · Hotel Social Media (sample data)" accent="#ff6d5a" glow="#0e7c86" script={script}>
    <HotelSocialApp/>
  </Stage>;
}
