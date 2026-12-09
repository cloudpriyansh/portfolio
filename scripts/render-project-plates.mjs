/**
 * Renders each project's Remotion "system plate" (remotion/) into:
 *   public/projects/plates/<slug>-<w>.avif|webp  cover stills (frame 0) at 480–1920 w
 *   public/projects/plates/<slug>.mp4             seamless 8 s motion loop (H.264, muted)
 *   public/social/projects/<slug>.jpg             1200×630 share image (name, headline, cover)
 * and records them in lib/plates.json. Interface projects (remotion/previews.ts)
 * show a captured frame of their live preview; the rest show a system plate.
 *
 * Content-addressed: a plate re-renders only when its slug's architecture,
 * the Remotion sources or this script change. Uses the installed Chrome, so
 * Remotion never downloads a browser.
 *
 *   node scripts/render-project-plates.mjs            # render what changed
 *   node scripts/render-project-plates.mjs growstack  # force one or more slugs
 *   node scripts/render-project-plates.mjs --stills   # skip the videos
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { architectures } from '../lib/narration.ts';

const CHROME = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUT = 'public/projects/plates';
const MANIFEST = 'lib/plates.json';
const WIDTHS = [480, 640, 800, 1280, 1920];
const args = process.argv.slice(2);
const stillsOnly = args.includes('--stills');
const forced = args.filter(arg => !arg.startsWith('--'));

const sources = ['remotion', 'scripts/render-project-plates.mjs'].flatMap(entry => {
  const files = existsSync(entry) && !entry.endsWith('.mjs') ? readdirSync(entry, { recursive: true }).map(file => path.join(entry, String(file))).filter(file => /\.(ts|tsx)$/.test(file)) : [entry];
  return files.sort().map(file => readFileSync(file, 'utf8'));
}).join('\n');
const previewBytes = slug => { const file = `public/projects/previews/${slug}.webp`; return existsSync(file) ? readFileSync(file) : ''; };
const hashFor = slug => createHash('sha256').update(sources).update(JSON.stringify(architectures[slug])).update(previewBytes(slug)).digest('hex').slice(0, 12);

const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
const todo = Object.keys(architectures).filter(slug => forced.includes(slug) || manifest[slug]?.hash !== hashFor(slug)
  || (!stillsOnly && !manifest[slug]?.video));
if (!todo.length) { console.log('plates: everything is current'); process.exit(0); }

mkdirSync(OUT, { recursive: true });
console.log(`plates: bundling Remotion (${todo.length} to render: ${todo.join(', ')})`);
const serveUrl = await bundle({ entryPoint: path.resolve('remotion/index.ts'), publicDir: path.resolve('public') });

for (const slug of todo) {
  const started = Date.now();
  const inputProps = { slug };
  const composition = await selectComposition({ serveUrl, id: `plate-${slug}`, inputProps, browserExecutable: CHROME });
  // Frame 0 is both the cover and the video's first frame, so the loop can
  // replace the image without a visible jump.
  const png = path.resolve(`tmp/plates/${slug}-cover.png`);
  mkdirSync(path.dirname(png), { recursive: true });
  await renderStill({ serveUrl, composition, inputProps, output: png, frame: 0, scale: 1.5, browserExecutable: CHROME });
  for (const width of WIDTHS) {
    const image = sharp(png).resize({ width });
    await image.clone().avif({ quality: 58, effort: 6 }).toFile(`${OUT}/${slug}-${width}.avif`);
    await image.clone().webp({ quality: 80, effort: 6 }).toFile(`${OUT}/${slug}-${width}.webp`);
  }
  let video = manifest[slug]?.video ?? null;
  if (!stillsOnly) {
    const file = `${OUT}/${slug}.mp4`;
    await renderMedia({ serveUrl, composition, inputProps, codec: 'h264', crf: 27, pixelFormat: 'yuv420p', muted: true, outputLocation: path.resolve(file), browserExecutable: CHROME });
    video = `/projects/plates/${slug}.mp4`;
  }
  manifest[slug] = { hash: hashFor(slug), widths: WIDTHS, video };
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`  ${slug}  ${((Date.now() - started) / 1000).toFixed(1)} s`);
}
// Share images embed the cover just rendered, so they need a fresh bundle of public/.
const shareUrl = await bundle({ entryPoint: path.resolve('remotion/index.ts'), publicDir: path.resolve('public') });
for (const slug of todo) {
  const inputProps = { slug };
  const composition = await selectComposition({ serveUrl: shareUrl, id: `share-${slug}`, inputProps, browserExecutable: CHROME });
  const png = path.resolve(`tmp/plates/${slug}-share.png`);
  await renderStill({ serveUrl: shareUrl, composition, inputProps, output: png, frame: 0, browserExecutable: CHROME });
  await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toFile(`public/social/projects/${slug}.jpg`);
  console.log(`  share ${slug}`);
}
rmSync('tmp/plates', { recursive: true, force: true });
console.log('plates: done');
