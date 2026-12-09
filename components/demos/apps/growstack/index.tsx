'use client';

import { Stage } from '../../stage/stage';
import { at, click, move, narrate, spot, tap, type, until, wait } from '../../stage/autopilot';
import { previewNarration } from '@/lib/preview-narration';
import GrowstackApp from './app';

// The narrated walkthrough of the Python service: a plain-English question
// becomes structured filters, Apply runs them, a people question returns linked
// contacts, and exports are tracked so Net New and Saved stay separate. Each
// chapter's line (lib/preview-narration.ts) is read while its steps run; the
// spotlight follows what the line is about. Lines describe only that service
// (Priyansh built it, not the screen around it).
// `rest` is an empty spot the cursor parks on, so it never sits on a label. It
// only exists in the phone layout's results view, so it is used after results.
// The backend panel is a tab on phones: spots fall back to what is on screen.
const [question, filters, sql, people, exports] = previewNarration.growstack;

const script = [
  narrate(question),
  spot('search'),
  type(at('search'), 'Software companies in the United States with 51-200 employees'),
  click(at('send')),
  spot('backend', 'pills'),
  until(at('filters-ready')),

  narrate(filters),
  spot('backend', 'pills'),
  wait(5200),
  spot('pills'),

  narrate(sql),
  click(at('apply')),
  until(at('results-ready')), spot('results'), move(at('rest')), wait(2400),
  tap(at('show-query')), spot('backend', 'results'),

  narrate(people),
  spot('search'),
  type(at('search'), 'Marketing VPs and directors at US software companies, 51-200 employees'),
  click(at('send')),
  until(at('filters-ready')), spot('pills'), wait(1300),
  click(at('apply')),
  until(at('results-ready')), spot('results'), move(at('rest')),

  narrate(exports),
  spot('counts'),
  click(at('row-check-1')), wait(200),
  click(at('row-check-2')), wait(400),
  click(at('export')),
  until(at('export-confirm')), spot('export'), wait(600),
  click(at('export-confirm')),
  until(at('export-done')), wait(1600),
  click(at('export-close')),
  spot('counts'),
  move(at('rest')),
];

export default function GrowstackDemo() {
  return <Stage title="Growstack AI" address="Growstack AI · AI Chat" accent="#2DA771" glow="#1f7a54" script={script}>
    <GrowstackApp/>
  </Stage>;
}
