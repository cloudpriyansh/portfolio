'use client';

import { Stage } from '../../stage/stage';
import { at, click, say, type, until, wait } from '../../stage/autopilot';
import SketchAPawApp from './app';

// A pet owner's path through the build flow: a checked photo, a style and a premium
// scene, a name, the preview, then format, size and frame on a sample wall, and the cart.
const script = [
  say('Start with a pet photo. It is checked before any artwork job starts.'),
  click(at('sample-puppy')),
  until(at('photo-checked')), wait(1500),
  click(at('continue')),
  say('Pick an art style. The preview swaps in that style’s pre-rendered sample.'),
  click(at('style-watercolor')),
  until(at('style-ready')), wait(700),
  say('Premium scenes add $15 to the order.'),
  click(at('bg-holiday-seasonal')),
  until(at('premium-note')), wait(1000),
  click(at('continue')),
  say('Add a name, then approve the preview.'),
  type(at('pet-name'), 'Biscuit'),
  click(at('font-script')), wait(300),
  click(at('continue')),
  until(at('preview-ready'), 9000), wait(400),
  click(at('approve')),
  say('Choose a format, size and frame, then see it on a sample wall.'),
  click(at('format-framed-canvas')),
  click(at('frame-natural')),
  click(at('view-room')), wait(1600),
  say('Add to cart: the summary lists every line. Checkout is off in this preview.'),
  click(at('add-to-cart')),
  until(at('order-summary')), wait(3000),
];

export default function SketchAPawDemo() {
  return <Stage title="SketchAPaw" address="SketchAPaw · Build your pet portrait" accent="#9D6BC4" glow="#DDBBEF" script={script}>
    <SketchAPawApp/>
  </Stage>;
}
