'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, narrate, type, until, wait } from '../../stage/autopilot';
import URecruitsApp from './app';

// The walkthrough a recruiter would do: create a job behind a confirmation,
// book an interview through the scheduling specialist, then ask a read-only
// question. Every step is a real click or keystroke in the app.
const chapters = previewNarration['urecruits'];
const script = [
  narrate(chapters[0]),
  type(at('composer'), 'Create a Frontend Engineer job in Bengaluru, 3-5 years, 2 openings'), spot(at('composer')),
  click(at('send')),
  narrate(chapters[1]),
  until(at('confirm-yes')), wait(1400), spot(at('confirm-yes')),
  narrate(chapters[2]),
  click(at('confirm-yes')),
  until(at('job-new')), wait(1500), spot(at('job-new')),
  narrate(chapters[3]),
  type(at('composer'), 'Schedule an interview with Aarav Mehta'), spot(at('composer')),
  click(at('send')),
  until(at('slot-0')), wait(900), spot(at('slot-0')),
  click(at('slot-0')),
  until(at('confirm-yes')), wait(900),
  click(at('confirm-yes')),
  until(at('interview-new')), wait(1500), spot(at('interview-new')),
  narrate(chapters[4]),
  click(at('chip-pipeline')), spot(at('chip-pipeline')),
  wait(3200),
];

export default function URecruitsDemo() {
  return <Stage title="uR Agent" address="uR Agent · recruitment workspace" accent="#099C73" glow="#2a6fdb" script={script}>
    <URecruitsApp/>
  </Stage>;
}
