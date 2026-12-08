'use client';

import { Stage } from '../../stage/stage';
import { at, click, move, pick, say, until, wait } from '../../stage/autopilot';
import VoiceAgentApp from './app';

// The outbound journey: pick a campaign, start the dialer, watch one call
// connect, handle an objection and book a meeting, read the post-call analysis
// on the prospect record, see the next call miss and get a retry, then check
// the dashboard. Every step is a real click in the app. Each caption waits for
// the moment it describes, and the cursor rests on the caller's avatar (never on
// a button or label) while the call plays.
const script = [
  say('A campaign of sample business owners is queued for the AI caller.'),
  pick(at('campaign-select'), 'c-dec'), wait(1000),
  say('Start dialing: a Retell call connects and the transcript streams live.'),
  click(at('start-dialing')),
  move(at('live-header')),
  until(at('call-connected'), 10000),
  until(at('objection'), 20000),
  say('Dana pushes back. The agent handles it and books an advisory meeting.'),
  until(at('booking-card'), 30000), wait(1200),
  until(at('outcome'), 20000),
  say('The call ends and post-call analysis fills in the prospect record.'),
  until(at('analysis-done'), 15000), wait(1200),
  click(at('details-p-dana')), until(at('modal')), wait(2800),
  click(at('modal-close')),
  until(`${at('call-ringing')},${at('call-noanswer')}`, 12000),
  move(at('live-header')),
  say('No answer on the next call: the call-back job retries tomorrow.'),
  until(at('call-noanswer'), 15000), wait(500),
  move(at('callback-badge')), wait(1400),
  move(at('live-header')),
  click(at('nav-home')),
  say('The dashboard updates from the same records as the queue keeps dialing.'),
  move(at('dash-rest')), wait(4200),
];

export default function VoiceAgentDemo() {
  return <Stage title="AI Voice Agent" address="Sales Dashboard · outbound calling" accent="#3B82F6" glow="#10B981" script={script}>
    <VoiceAgentApp/>
  </Stage>;
}
