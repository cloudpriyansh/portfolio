'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, move, pick, narrate, until, wait } from '../../stage/autopilot';
import VoiceAgentApp from './app';

// The outbound journey: pick a campaign, start the dialer, watch one call
// connect, handle an objection and book a meeting, read the post-call analysis
// on the prospect record, see the next call miss and get a retry, then check
// the dashboard. Every step is a real click in the app. Each caption waits for
// the moment it describes, and the cursor rests on the caller's avatar (never on
// a button or label) while the call plays.
const chapters = previewNarration['voice-agent'];
const script = [
  narrate(chapters[0]),
  pick(at('campaign-select'), 'c-dec'), wait(1000), spot(at('campaign-select')),
  narrate(chapters[1]),
  click(at('start-dialing')),
  move(at('live-header')),
  until(at('call-connected'), 10000), spot(at('live-header')),
  until(at('objection'), 20000),
  narrate(chapters[2]),
  until(at('booking-card'), 30000), wait(1200), spot(at('booking-card')),
  until(at('outcome'), 20000), spot(at('outcome')),
  narrate(chapters[3]),
  until(at('analysis-done'), 15000), wait(1200),
  click(at('details-p-dana')), until(at('modal')), wait(2800), spot(at('modal')),
  click(at('modal-close')),
  until(`${at('call-ringing')},${at('call-noanswer')}`, 12000),
  move(at('live-header')),
  narrate(chapters[4]),
  until(at('call-noanswer'), 15000), wait(500), spot(at('callback-badge'), at('call-noanswer')),
  move(at('callback-badge')), wait(1400),
  move(at('live-header')),
  click(at('nav-home')),
  narrate(chapters[5]),
  move(at('dash-rest')), wait(4200),
];

export default function VoiceAgentDemo() {
  return <Stage title="AI Voice Agent" address="Sales Dashboard · outbound calling" accent="#3B82F6" glow="#10B981" script={script}>
    <VoiceAgentApp/>
  </Stage>;
}
