'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, move, narrate, type, until, wait } from '../../stage/autopilot';
import ZyberonApp from './app';

// The journey a Shopify seller takes: start from the dashboard, generate ad
// creatives for a store product, review one, then turn the same product into a
// Meta campaign request that passes the plan-limit check, and open the draft.
const chapters = previewNarration['zyberon'];
const script = [
  narrate(chapters[0]),
  wait(3500),
  click(at('open-ad-maker')), spot(at('product-url')),
  until(at('product-url')),
  narrate(chapters[1]),
  type(at('product-url'), 'northpeak-apparel.example.com/products/everyday-heavyweight-tee', true),
  until(at('product-loaded')), wait(900), spot(at('product-loaded')),
  narrate(chapters[2]),
  click(at('generate')),
  until(at('job-new')), spot(at('job-new')),
  until(at('creative-ready-0'), 9000),
  move(at('creative-2')),
  until(at('creative-ready-2'), 9000), wait(900), spot(at('creative-0')),
  narrate(chapters[3]),
  click(at('creative-0')),
  until(at('dialog')), wait(2600), spot(at('dialog')),
  click(at('dialog-close')),
  click(at('nav-meta')),
  click(at('meta-add-everyday-heavyweight-tee')),
  move(at('meta-targeting')), spot(at('meta-targeting')),
  narrate(chapters[4]),
  click(at('country-CA')), wait(900),
  click(at('launch')), spot(at('campaign-drafted'), at('launch')),
  narrate(chapters[5]),
  until(at('campaign-drafted'), 9000), wait(800),
  click(at('campaign-drafted')),
  until(at('campaign-detail')), spot(at('campaign-detail')),
  narrate(chapters[6]),
  wait(3200),
];

export default function ZyberonDemo() {
  return <Stage title="Zyberon AI" address="Zyberon · AI workforce dashboard" accent="#007aff" glow="#0aefdd" script={script}>
    <ZyberonApp/>
  </Stage>;
}
