'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, move, pick, narrate, until, wait } from '../../stage/autopilot';
import EpulseApp from './app';

// One Phase 1 discovery run: queries from the real templates, public pages read
// (login and paywall skipped), Gemini extraction, validation, scoring and state
// policy, a duplicate that updates an existing row, then a row opened for review.
const chapters = previewNarration['epulse-discovery'];
const script = [
  narrate(chapters[0]),
  pick(at('category'), 'CAT-001'),
  pick(at('state'), 'CA'), wait(1500),
  click(at('run')),
  move(at('run-progress')), spot(at('run-progress')),
  until(at('step-queries-done')),
  narrate(chapters[1]),
  until(at('page-login')), spot(at('page-login')),
  move(at('page-login')), wait(1400),
  narrate(chapters[2]),
  move(at('run-progress')), spot(at('run-progress')),
  until(at('step-score-done'), 12000), wait(3000),
  narrate(chapters[3]),
  until(at('run-done'), 12000),
  click(at('show-changes')), spot(at('focus-2')),
  move(at('focus-2')), wait(2400),
  narrate(chapters[4]),
  click(at('focus-2')),
  until(at('drawer')), wait(600), spot(at('evidence'), at('drawer')),
  move(at('evidence')), wait(2600),
  narrate(chapters[5]),
  move(at('boundary')), wait(3800), spot(at('boundary')),
];

export default function EpulseDiscoveryDemo() {
  return <Stage title="EPulse Event Discovery" address="EPulse · event discovery · operator console" accent="#0F766E" glow="#34D399" script={script}>
    <EpulseApp/>
  </Stage>;
}
