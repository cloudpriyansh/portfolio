'use client';

import { Stage } from '../../stage/stage';
import { at, click, say, type, until, wait } from '../../stage/autopilot';
import TopCarsApp from './app';

// A customer texts the shop twice: a tint question that runs the agent with
// its tint specialist, then a request for a person that takes the Escalate?
// branch. In between, the logs open one node's sample data.
const script = [
  say('A customer texts the shop. The CRM webhook starts this n8n workflow.'),
  click(at('show-chat')),
  type(at('composer'), 'What tint options do you have for my 2021 Tesla Model 3?'),
  click(at('send')),
  say('Nodes run in order: CRM context first, then the agent with its tint tool.'),
  until(at('runs-1'), 20000), wait(500),
  say('Each step keeps its input and output. These items are sample data.'),
  click(at('log-ai-agent1')), wait(1200),
  click(at('ndv-json')), wait(1500),
  click(at('ndv-close')),
  say('Asking for a person takes the Escalate? branch and hands off to the team.'),
  click(at('show-chat')),
  type(at('composer'), 'Can I talk to someone about a chip?'),
  click(at('send')),
  until(at('runs-2'), 20000), wait(400),
  say('The reply, the vehicle and the hand-off are written to the CRM contact.'),
  click(at('show-chat')),
  click(at('tab-contact')),
  wait(3200),
];

export default function TopCarsDemo() {
  return <Stage title="Top Cars Sales Agent" address="n8n · Top Cars Main Agent (sample data)" accent="#ff6d5a" glow="#2f6fe4" script={script}>
    <TopCarsApp/>
  </Stage>;
}
