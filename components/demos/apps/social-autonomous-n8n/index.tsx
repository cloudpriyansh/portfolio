'use client';

import { Stage } from '../../stage/stage';
import { at, click, pick, say, type, until, wait } from '../../stage/autopilot';
import SocialAutonomousApp from './app';

// A Facebook question is decided by the model and acted on with no approval
// step: a CRM reply field and a Page like. An exact ManyChat phrase is then
// left alone without a model call, and both land in the tracker sheet.
const script = [
  say('A guest comments on a Facebook post. The CRM webhook starts the workflow.'),
  click(at('show-chat')),
  pick(at('channel'), 'facebook'),
  type(at('composer'), 'Is breakfast included with the weekend package?'),
  click(at('send')),
  say('No ManyChat phrase matches, so the model decides, prompted from Notion.'),
  until(at('runs-1'), 20000), wait(600),
  say('No approval step: the reply goes to a CRM field and the comment is liked.'),
  click(at('show-chat')), wait(2000),
  say('An exact ManyChat phrase is left to ManyChat, with no model call.'),
  type(at('composer'), 'GUIDE'),
  click(at('send')),
  until(at('runs-2'), 20000), wait(500),
  say('Every decision is appended to the tracker sheet.'),
  click(at('show-chat')),
  click(at('tab-tracker')),
  wait(3000),
];

export default function SocialAutonomousDemo() {
  return <Stage title="Autonomous Social Inbox Agent" address="n8n · Autonomous Social Inbox (sample data)" accent="#ff6d5a" glow="#2f8f5b" script={script}>
    <SocialAutonomousApp/>
  </Stage>;
}
