'use client';

import { Stage } from '../../stage/stage';
import { at, click, move, pick, say, until, wait } from '../../stage/autopilot';
import EpulseApp from './app';

// One Phase 1 discovery run: queries from the real templates, public pages read
// (login and paywall skipped), Gemini extraction, validation, scoring and state
// policy, a duplicate that updates an existing row, then a row opened for review.
const script = [
  say('Pick a category and a state. The agent turns them into search queries.'),
  pick(at('category'), 'CAT-001'),
  pick(at('state'), 'CA'), wait(1500),
  click(at('run')),
  move(at('run-progress')),
  until(at('step-queries-done')),
  say('It reads public pages. Login pages and paywalls are skipped, not bypassed.'),
  until(at('page-login')),
  move(at('page-login')), wait(1400),
  say('Gemini extracts fields; validation, scoring and state policy filter them.'),
  move(at('run-progress')),
  until(at('step-score-done'), 12000), wait(3000),
  say('One page matches an existing row, so that row is updated, not duplicated.'),
  until(at('run-done'), 12000),
  click(at('show-changes')),
  move(at('focus-2')), wait(2400),
  say('Open a row to check the extracted fields, the evidence and the score.'),
  click(at('focus-2')),
  until(at('drawer')), wait(600),
  move(at('evidence')), wait(2600),
  say('Phase 1 only reviews: it never approves, books, pays or contacts organisers.'),
  move(at('boundary')), wait(3800),
];

export default function EpulseDiscoveryDemo() {
  return <Stage title="EPulse Event Discovery" address="EPulse · event discovery · operator console" accent="#0F766E" glow="#34D399" script={script}>
    <EpulseApp/>
  </Stage>;
}
