import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

// Keep the reviewed source assets unchanged so generated sizes are reproducible.
// The hero portrait is Priyansh's real photo, cut out by scripts/portrait-cutout.py.
await mkdir('public/hero', { recursive: true });
// The photo is shown up to ~900 device pixels wide on 2x screens, past the 640 px
// source, so the largest size is a gentle Lanczos upscale rather than leaving the
// browser to stretch it.
for (const width of [480, 720, 960]) {
  let portrait = sharp('output/hero/portrait-cutout.png').resize({ width, kernel: 'lanczos3' });
  if (width > 640) portrait = portrait.sharpen({ sigma: .7, m1: .4, m2: 1.2 });
  for (const format of ['avif', 'webp']) {
    const options = format === 'avif' ? { quality: 58, effort: 8 } : { quality: 82, alphaQuality: 90, effort: 6 };
    const result = await portrait.clone()[format](options).toFile(`public/hero/portrait-${width}.${format}`);
    console.log(`Portrait ${width} ${format}: ${result.size} bytes`);
  }
}
// The scan's line art is only ever used as a mask, so the alpha channel is all that matters.
const lines = await sharp('output/hero/portrait-lines.png').webp({ quality: 70, alphaQuality: 80, effort: 6 })
  .toFile('public/hero/portrait-lines.webp');
console.log(`Portrait lines: ${lines.size} bytes`);
// The blueprint plate behind the portrait (scripts/blueprint-plate.py) is a mask too.
const plate = await sharp('output/hero/blueprint-plate.png').webp({ quality: 60, alphaQuality: 70, effort: 6 })
  .toFile('public/hero/portrait-plate.webp');
console.log(`Portrait plate: ${plate.size} bytes`);
for (const width of [320, 480, 800]) {
  await sharp('public/projects/zyberon-brand.webp').resize({ width })
    .webp({ quality: 82, effort: 6 }).toFile(`public/projects/zyberon-brand-${width}.webp`);
}
// Project covers are Remotion system plates now: `npm run plates`.
