'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, move, pick, narrate, type, until, wait } from '../../stage/autopilot';
import WorkforceApp from './app';

// The engine's path end to end: a task names an industry and agent, the router
// loads that role file, the agent thinks and calls tools while events stream,
// a purchase order pauses the job at an approval gate, approving resumes it, and
// a refund that trips an escalation keyword is rejected so it never runs.
const chapters = previewNarration['workforce-engine'];
const script = [
  narrate(chapters[0]),
  pick(at('industry'), 'ecommerce'), wait(500),
  pick(at('agent'), 'reorder-alert'), wait(500), spot(at('task-input')),
  type(at('task-input'), 'Walnut desk organiser is selling fast. Check stock and reorder if needed.'), wait(300),
  click(at('run-task')),
  until(at('span-agent')), wait(900), spot(at('span-agent')),
  narrate(chapters[1]),
  until(at('span-analyze_open_po_coverage'), 8000), wait(900),
  click(at('span-analyze_open_po_coverage')), wait(1600), spot(at('span-analyze_open_po_coverage')),
  narrate(chapters[2]),
  until(at('approve'), 12000), wait(1200), spot(at('approve')),
  move(at('approve')), wait(700),
  narrate(chapters[3]),
  click(at('approve')),
  until(at('job-complete'), 10000), wait(1600), spot(at('job-complete')),
  narrate(chapters[4]),
  click(at('job-j-1043')), until(at('reject')), wait(1800), spot(at('reject')),
  click(at('reject')),
  until(at('job-rejected')), wait(400), spot(at('job-rejected')),
  move(at('span-create_return')), wait(2400),
];

export default function WorkforceEngineDemo() {
  return <Stage title="AI Workforce Engine" address="Workforce Engine · traces" accent="#14b8a6" glow="#6366f1" script={script}>
    <WorkforceApp/>
  </Stage>;
}
