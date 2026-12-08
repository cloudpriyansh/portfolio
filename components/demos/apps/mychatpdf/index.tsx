'use client';

import { Stage } from '../../stage/stage';
import { at, click, move, say, type, until, wait } from '../../stage/autopilot';
import MyChatPdfApp from './app';

// Naming rule: everything a visitor reads inside the preview window (address bar, captions, the app itself) uses the
// product's own name from its logo, MyPDFChat. The portfolio lists the project as MyChatPDF; that name is used only
// for the portfolio's own label of this preview (the Stage title, read as "MyChatPDF live preview").
//
// The loop the case study describes: upload, processing into searchable content, a question answered from
// retrieved passages with citations, a citation opening the original page, a follow-up that keeps context, and the
// honest fallback when the document does not cover the question.
const script = [
  say('Upload a PDF and MyPDFChat prepares it for questions.'),
  click(at('sample-agreement')),
  until(at('processing-steps'), 6000), move(at('processing-card')), // rests beside the live steps, off the PDF text and the labels
  until(at('doc-ready'), 12000), wait(900),
  say('Ask a question; the answer cites the pages it used.'),
  type(at('composer'), 'How much notice is needed to terminate?'),
  click(at('send')),
  until(at('answer-done')), wait(900),
  say('Each citation opens the exact passage in the PDF.'),
  click(at('cite-0')),
  until(at('source-active')), wait(1900),
  say('Follow-up questions keep the conversation’s context.'),
  type(at('composer'), 'Does that change if they miss a payment?'),
  click(at('send')),
  until(at('answer-done')), wait(500),
  click(at('cite-0')),
  until(at('source-active')), wait(1500),
  say('If the document doesn’t say, the answer says so.'),
  type(at('composer'), 'Is there a discount for paying annually?'),
  click(at('send')),
  until(at('answer-done')), wait(2400),
];

export default function MyChatPdfDemo() {
  return <Stage title="MyChatPDF" address="MyPDFChat · document workspace" accent="#2068f8" glow="#8040f0" script={script}>
    <MyChatPdfApp/>
  </Stage>;
}
