import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

// Check the built artifact, not the source: preload hints and route CSS can be
// lost during bundling even when the components look correctly configured.
const appDir = '.next/server/app';
const publicAsset = path => `public${path}`;
const nextAsset = path => path.replace('/_next/', '.next/');
const home = await readFile(`${appDir}/index.html`, 'utf8');
const cssPaths = [...new Set([...home.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map(match => match[1]))];
let cssBytes = 0;
for (const path of cssPaths) cssBytes += gzipSync(await readFile(nextAsset(path))).length;
// 2026-12-09: raised from 17 to 21 KiB (user's decision) for the drafted-sheet redesign.
assert(cssBytes < 21 * 1024, `Homepage CSS exceeds 21 KiB gzip: ${cssBytes}`);
assert(!home.includes('portrait-cutout.png'), 'Homepage downloads the unoptimized portrait master');
assert(!/<link[^>]+portrait-(lines|plate)/.test(home), 'The scan line art and blueprint plate must load with the effects, not with the page');
assert.match(home, /<link[^>]+as="image"[^>]+imageSrcSet="\/hero\/[^>]+fetchPriority="high"/);
assert.match(home, /<img[^>]+src="\/hero\/portrait-[^>]+fetchPriority="high"[^>]+loading="eager"/);

for (const font of ['manrope', 'dm-sans', 'instrument-serif-italic']) {
  const link = [...home.matchAll(/<link\b[^>]*>/g)].map(match => match[0])
    .find(tag => tag.includes(`href="/fonts/${font}.woff2"`) && tag.includes('rel="preload"'));
  assert(link && /as="font"/.test(link) && /crossorigin="anonymous"/i.test(link), `Missing ${font} preload`);
}
for (const width of [480, 720, 960]) {
  assert((await stat(publicAsset(`/hero/portrait-${width}.avif`))).size < 60 * 1024, 'Hero portrait exceeds 60 KiB');
}
assert((await stat(publicAsset('/hero/portrait-plate.webp'))).size < 48 * 1024, 'Blueprint plate exceeds 48 KiB');

const projectFiles = (await readdir(`${appDir}/projects`, { withFileTypes: true }))
  .filter(entry => entry.isFile() && entry.name.endsWith('.html'));
const pages = [`${appDir}/index.html`, ...projectFiles.map(entry => `${appDir}/projects/${entry.name}`)];
const images = new Set();
for (const page of pages) {
  const html = await readFile(page, 'utf8');
  for (const match of html.matchAll(/(?:src|srcSet)="([^"]+)"/g)) {
    for (const candidate of match[1].split(',')) {
      const url = candidate.trim().split(/\s+/)[0];
      if (/^\/(?:projects|hero)\/.*\.(avif|webp)$/.test(url)) images.add(url);
    }
  }
  if (page !== pages[0]) {
    const projectCss = [...html.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map(match => match[1]);
    assert(projectCss.some(path => !cssPaths.includes(path)), `Missing project-only stylesheet: ${page}`);
  }
}
for (const url of images) assert((await stat(publicAsset(url))).size > 0, `Missing responsive image: ${url}`);
console.log(`Performance assets verified: ${pages.length} pages, ${images.size} images, ${(cssBytes / 1024).toFixed(1)} KiB homepage CSS (gzip), early hero and font preloads.`);
