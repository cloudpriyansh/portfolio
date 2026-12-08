'use client';

import { Stage } from '../../stage/stage';
import { at, click, move, say, type, until, wait } from '../../stage/autopilot';
import ZyberonApp from './app';

// The journey a Shopify seller takes: start from the dashboard, generate ad
// creatives for a store product, review one, then turn the same product into a
// Meta campaign request that passes the plan-limit check, and open the draft.
const script = [
  say('Zyberon: one dashboard for the store, Meta account and nine AI workers.'),
  wait(3500),
  click(at('open-ad-maker')),
  until(at('product-url')),
  say('The AI Ad Maker pulls a product straight from the connected Shopify store.'),
  type(at('product-url'), 'northpeak-apparel.example.com/products/everyday-heavyweight-tee', true),
  until(at('product-loaded')), wait(900),
  say('Generation runs in the background; each creative appears as it finishes.'),
  click(at('generate')),
  until(at('job-new')),
  until(at('creative-ready-0'), 9000),
  move(at('creative-2')),
  until(at('creative-ready-2'), 9000), wait(900),
  say('Open a creative to review its ad copy, or send it to a Meta campaign.'),
  click(at('creative-0')),
  until(at('dialog')), wait(2600),
  click(at('dialog-close')),
  click(at('nav-meta')),
  click(at('meta-add-everyday-heavyweight-tee')),
  move(at('meta-targeting')),
  say('The same product feeds the Meta Ads Generator: audience, countries, budget.'),
  click(at('country-CA')), wait(900),
  click(at('launch')),
  say('A plan-limit check runs first, then the request is queued for the workflow.'),
  until(at('campaign-drafted'), 9000), wait(800),
  click(at('campaign-drafted')),
  until(at('campaign-detail')),
  say('Each campaign lands in Meta as paused ad sets, ready for review.'),
  wait(3200),
];

export default function ZyberonDemo() {
  return <Stage title="Zyberon AI" address="Zyberon · AI workforce dashboard" accent="#007aff" glow="#0aefdd" script={script}>
    <ZyberonApp/>
  </Stage>;
}
