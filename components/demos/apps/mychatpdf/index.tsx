'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, move, narrate, type, until, wait } from '../../stage/autopilot';
import MyChatPdfApp from './app';

// Naming rule: everything a visitor reads inside the preview window (address bar, captions, the app itself) uses the
// product's own name from its logo, MyPDFChat. The portfolio lists the project as MyChatPDF; that name is used only
// for the portfolio's own label of this preview (the Stage title, read as "MyChatPDF live preview").
//
// The loop the case study describes: upload, processing into searchable content, a question answered from
// retrieved passages with citations, a citation opening the original page, a follow-up that keeps context, and the
// honest fallback when the document does not cover the question.
const chapters = previewNarration['mychatpdf'];
const script = [
  narrate(chapters[0]),
  click(at('sample-agreement')),
  until(at('processing-steps')+','+at('doc-ready'), 6000), move(at('processing-card')+','+at('doc-ready')), spot(at('processing-card')), // rests beside the live steps, off the PDF text and the labels
  until(at('doc-ready'), 12000), wait(900),
  narrate(chapters[1]),
  type(at('composer'), 'How much notice is needed to terminate?'), spot(at('composer')),
  click(at('send')),
  until(at('answer-done')), wait(900), spot(at('answer-done')),
  narrate(chapters[2]),
  click(at('cite-0')),
  until(at('source-active')), wait(1900), spot(at('viewer')),
  narrate(chapters[3]),
  type(at('composer'), 'Does that change if they miss a payment?'), spot(at('composer')),
  click(at('send')),
  until(at('answer-done')), wait(500), spot(at('answer-done')),
  click(at('cite-0')),
  until(at('source-active')), wait(1500),
  narrate(chapters[4]),
  type(at('composer'), 'Is there a discount for paying annually?'), spot(at('composer')),
  click(at('send')),
  until(at('answer-done')), wait(2400), spot(at('answer-done')),
];

export default function MyChatPdfDemo() {
  return <Stage title="MyChatPDF" address="MyPDFChat · document workspace" accent="#2068f8" glow="#8040f0" script={script}>
    <MyChatPdfApp/>
  </Stage>;
}
