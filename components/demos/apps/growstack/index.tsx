'use client';

import { Stage } from '../../stage/stage';
import { at, click, move, say, type, until, wait } from '../../stage/autopilot';
import GrowstackApp from './app';

// The prospecting loop the Python service sits behind: a plain-English question
// becomes structured filters, Apply runs them, a people question returns linked
// contacts, and exports are tracked so Net New and Saved stay separate.
// Captions describe only that service (Priyansh built it, not the screen around it).
// `rest` is an empty spot the cursor parks on, so it never sits on a label.
const script = [
  say('A plain-English question goes to the Python backend.'),
  type(at('search'), 'Software companies in the United States with 51-200 employees'),
  click(at('send')),
  say('The backend classifies it and builds a structured filter object.'),
  until(at('filters-ready')), wait(1500),
  say('Apply runs those filters through the backend’s preview query.'),
  click(at('apply')),
  until(at('results-ready')), move(at('rest')), wait(1400),
  say('A people question adds people filters, so it returns linked contacts.'),
  type(at('search'), 'Marketing VPs and directors at US software companies, 51-200 employees'),
  click(at('send')),
  until(at('filters-ready')), wait(1300),
  click(at('apply')),
  until(at('results-ready')), move(at('rest')), wait(1300),
  say('The backend tracks exports, so saved records stay apart from net-new ones.'),
  click(at('row-check-1')), wait(200),
  click(at('row-check-2')), wait(400),
  click(at('export')),
  until(at('export-confirm')), wait(600),
  click(at('export-confirm')),
  until(at('export-done')), wait(1600),
  click(at('export-close')),
  move(at('rest')),
  wait(1800),
];

export default function GrowstackDemo() {
  return <Stage title="Growstack AI" address="Growstack AI · AI Chat" accent="#2DA771" glow="#1f7a54" script={script}>
    <GrowstackApp/>
  </Stage>;
}
