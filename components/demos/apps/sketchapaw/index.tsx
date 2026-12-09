'use client';

import { previewNarration } from '@/lib/preview-narration';
import { Stage } from '../../stage/stage';
import { at, spot, click, narrate, type, until, wait } from '../../stage/autopilot';
import SketchAPawApp from './app';

// A pet owner's path through the build flow: a checked photo, a style and a premium
// scene, a name, the preview, then format, size and frame on a sample wall, and the cart.
const chapters = previewNarration['sketchapaw'];
const script = [
  narrate(chapters[0]),
  click(at('sample-puppy')),
  until(at('photo-checked')), wait(1500), spot(at('photo-checked')),
  click(at('continue')),
  narrate(chapters[1]),
  click(at('style-watercolor')),
  until(at('style-ready')), wait(700), spot(at('preview-ready'), at('style-ready')),
  narrate(chapters[2]),
  click(at('bg-holiday-seasonal')),
  until(at('premium-note')), wait(1000), spot(at('premium-note')),
  click(at('continue')),
  narrate(chapters[3]),
  type(at('pet-name'), 'Biscuit'),
  click(at('font-script')), wait(300),
  click(at('continue')),
  until(at('preview-ready'), 9000), wait(400), spot(at('preview-ready')),
  click(at('approve')),
  narrate(chapters[4]),
  click(at('format-framed-canvas')),
  click(at('frame-natural')),
  click(at('view-room')), wait(1600), spot(at('preview-ready')),
  narrate(chapters[5]),
  click(at('add-to-cart')),
  until(at('order-summary')), wait(3000), spot(at('order-summary')),
];

export default function SketchAPawDemo() {
  return <Stage title="SketchAPaw" address="SketchAPaw · Build your pet portrait" accent="#9D6BC4" glow="#DDBBEF" script={script}>
    <SketchAPawApp/>
  </Stage>;
}
