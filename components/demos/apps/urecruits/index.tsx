'use client';

import { Stage } from '../../stage/stage';
import { at, click, say, type, until, wait } from '../../stage/autopilot';
import URecruitsApp from './app';

// The walkthrough a recruiter would do: create a job behind a confirmation,
// book an interview through the scheduling specialist, then ask a read-only
// question. Every step is a real click or keystroke in the app.
const script = [
  say('Recruiters talk to uR Agent in plain English.'),
  type(at('composer'), 'Create a Frontend Engineer job in Bengaluru, 3-5 years, 2 openings'),
  click(at('send')),
  say('A supervisor agent routes it to the job specialist, which drafts the job.'),
  until(at('confirm-yes')), wait(1400),
  say('Nothing changes until the recruiter confirms.'),
  click(at('confirm-yes')),
  until(at('job-new')), wait(1500),
  say('A scheduling request goes to a different specialist.'),
  type(at('composer'), 'Schedule an interview with Aarav Mehta'),
  click(at('send')),
  until(at('slot-0')), wait(900),
  click(at('slot-0')),
  until(at('confirm-yes')), wait(900),
  click(at('confirm-yes')),
  until(at('interview-new')), wait(1500),
  say('Read-only questions go to the assistant and change nothing.'),
  click(at('chip-pipeline')),
  wait(3200),
];

export default function URecruitsDemo() {
  return <Stage title="uR Agent" address="uR Agent · recruitment workspace" accent="#099C73" glow="#2a6fdb" script={script}>
    <URecruitsApp/>
  </Stage>;
}
