# Performance audit — 8 October 2026

## Note — live preview polish, 8 December 2026

This pass changed only the live product previews (`components/demos/apps/*`, `components/demos/stage/*`,
`app/projects/workspace.css`, `components/demos/demo-launcher.tsx`), all loaded on project pages only. The home
page code is unchanged since the update below. `check:performance` and `check:seo` pass.

Mobile Lighthouse 13.5.0 on this computer was too noisy to compare with the table below. Five runs of the same
home build scored 61 to 88: total blocking time ranged from 120 to 1,670 ms, while LCP stayed at 3.8 s. Other
apps were using the CPU at the same time. The best project-page runs were voice-agent 94 (LCP 2.9 s) and
wrap-quote-agent 91 (LCP 3.4 s). Accessibility, best practices and SEO were 100 on every run. Re-measure on a
quiet machine, or with PageSpeed Insights after deploying, before quoting new numbers.

## Update — motion overhaul and system plates, 8 December 2026

Mobile Lighthouse 13.5.0 against `next start` on localhost (headless Chrome, two runs, identical):

| Page | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Home | 90 | 100 | 100 | 100 | 3.6 s | 50 ms | 0 |
| /projects/voice-agent/ | 92 | 100 | not run | not run | 3.2 s | 120 ms | 0 |

- Homepage CSS is 9.8 KiB gzip (budget 17 KiB), down after removing the cursor, ticker, cubes, toolkit scroller and other retired effects.
- Project covers are Remotion stills (about 17 KB AVIF or 22 KB WebP at 800 px). Their loops are muted H.264 files of about 0.9 MB, `preload="none"`, fetched only when they play: in view for the featured stack and project pages, after a real pointer rest or keyboard focus in the rail. Scrolling past the rail loads none. Reduced motion, paused motion and Save-Data never fetch them.
- The project-page cover is the LCP element and stays `fetchpriority="high"`; its scroll reveal is a CSS view timeline, so it never delays paint.

## Update — narrated experience, 8 December 2026

Before/after for the Living Blueprint upgrade (shader hero, motion enhancers,
narrated tour, project walkthroughs, two new projects). Both runs used the same
environment and method:

- Production builds with `SITE_URL` and `ALLOW_INDEXING=true`, served with
  `next start -p 4173`.
- Lighthouse 13.5.0 in headless Chrome, each run alone, on this computer.

| Metric | Mobile before (3 runs) | Mobile after (3 runs) | Desktop before | Desktop after |
| --- | ---: | ---: | ---: | ---: |
| Performance | 78 / 72 / 74 (median **74**) | 88 / 89 / 89 (median **89**) | 100 | 100 |
| Largest contentful paint | 3.8 s | 3.7–3.8 s | — | 0.8 s |
| Total blocking time | 430–670 ms | 60–70 ms | — | 0 ms |
| Cumulative layout shift | 0 | 0 | — | 0 |
| Homepage CSS (gzip) | 16.9 KiB | 16.7 KiB | | |

After the upgrade, accessibility, best practices and SEO all score 100 on both
devices, and the console-errors audit passes.

Lab variance between sessions on this machine is large: the baseline's blocking
time was probably inflated by background load. The supported conclusion is that
the upgrade did not lower the mobile score, not that it raised it by 15 points.

How the new work stays off the critical path:

- **The tour loads on click.** It is a dynamic import, prefetched on hover or
  focus of the launcher. Its Tailwind CSS is a separate chunk that the home HTML
  does not link.
- **The shader and enhancers wait.** They load after `load`, on the first
  interaction or after 3.5 s plus an idle callback. With reduced motion they are
  never downloaded.
- **Narration audio is fetched only when played.** MP3s are 64 kbps and the next
  step is preloaded while the current one plays.
- **Dead homepage CSS was pruned** to make room for the launcher, which adds
  about 150 bytes.

## Reference and measurements

The supplied [PageSpeed report](https://pagespeed.web.dev/analysis/https-www-priyanshbuilds-com/2rs0j6g7u4?form_factor=mobile)
reported mobile performance **87**, desktop **99**, accessibility **97**, and
best practices / SEO **100**. Mobile LCP was **3.9 s**. It had no CrUX field data.

Local before/after checks used the exported production site, Lighthouse 13.5.0,
Chrome 154, Lighthouse's default mobile simulation, and its desktop preset.
The local baseline was commit `fdb32b4`. These are lab results on this computer,
not updated scores for the deployed domain. They are not directly comparable
to Google's report or a guarantee of real-user performance.

| Metric | Mobile before | Mobile after | Desktop before | Desktop after |
| --- | ---: | ---: | ---: | ---: |
| Performance | 73 | 88 | 98 | 100 |
| First contentful paint | 2.0 s | 1.2 s | 0.4 s | 0.3 s |
| Largest contentful paint | 5.2 s | 3.8 s | 1.1 s | 0.8 s |
| Total blocking time | 293 ms | 73 ms | 0 ms | 0 ms |
| Cumulative layout shift | 0 | 0 | <0.001 | 0 |
| Speed index | 2.6 s | 3.0 s | 0.8 s | 0.6 s |

Both final device checks scored **100** for accessibility, best practices, and
SEO. The initial local build used preview indexing settings, so its SEO score
is intentionally excluded from the comparison. The public report already had
100 SEO. The production checks used the public domain and enabled indexing.

The mobile Speed Index varied and did not improve in this sample. LCP and
blocking time improved; mobile LCP still needs confirmation on the deployed
origin. Raw local reports are in the ignored `tmp/performance/` directory.

## Changes

- Replace the CSS background sprite with a responsive `<picture>`, preserving
  the four-frame animation and transparency. AVIF is preloaded with matching
  `srcset` / `sizes` and high fetch priority; WebP remains the fallback.
- The sprite was 334,308 bytes. The desktop 1x AVIF is 51,946 bytes (84% smaller);
  the mobile 1.75x variant is 79,232 bytes (76% smaller). Other pixel densities
  choose their own size. Both final image-delivery audits pass.
- Re-encode project artwork from its reviewed originals, add 640px variants,
  and provide responsive Zyberon wordmarks. All original artwork is retained.
- Load Tailwind workspace utilities only on project routes. Homepage CSS drops
  from 19.9 to 15.7 KiB gzip. Initialize Tailwind's gradient/shadow variables
  on those routes while keeping its reset and container utility disabled.
- Preload the three above-the-fold fonts from stable self-hosted URLs. The
  original static export did not emit their preload links. Preserve the
  existing font files, swap behavior, and metric-adjusted fallbacks.
- Render the main heading immediately; retain the other decorative animation.
- Batch reveal measurements before style changes, update the reading progress
  bar directly instead of changing an inherited root variable, and coalesce
  sticky-card measurements into animation frames. Mobile forced-reflow audit
  passes; small geometry reads remain on desktop for sticky scrolling.
- Fix prohibited ARIA labels with appropriate image/group semantics, including
  the ticker identified by the supplied report.
- Pin Next's file-tracing root to this portfolio rather than the parent user's
  unrelated lockfile.

Framework compatibility code and React/Next hydration are retained. Lighthouse
can still flag unused framework JavaScript, compatibility polyfills, blocking
stylesheets, and DOM-size information. Removing required runtime code or hiding
case-study content to silence those notices would harm the site.

## Verification

- Production build and TypeScript compilation passed.
- `npm run check:performance`: exported preload hints, homepage CSS budget,
  hero byte budgets, project stylesheet separation, and 92 responsive image
  paths across all 12 pages.
- `node scripts/check-seo.mjs`: all 12 pages, canonicals, social images,
  structured data, internal links, robots, and sitemap.
- Browser checks at 390px mobile and 1440px desktop: navigation, light/dark
  appearance, no horizontal overflow, project styles, Growstack question-to-filter
  behavior, uR Agent rendering, and completion of an n8n sample scenario.

Build with the deployment's existing production environment. For a local
production audit in PowerShell:

```powershell
$env:SITE_URL = 'https://www.priyanshbuilds.com'
$env:ALLOW_INDEXING = 'true'
npm run build
npm run check:performance
node scripts/check-seo.mjs
npx --yes serve out -l 4173 --no-clipboard
```

In another terminal, run each Lighthouse audit separately with no simultaneous
builds or image encoding. Use `--preset=desktop` for the desktop run:

```powershell
$env:CHROME_PATH = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npx --yes lighthouse@13.5.0 http://localhost:4173/ --chrome-flags="--headless=new" --only-categories=performance,accessibility,best-practices,seo
```

Regenerate hero and logo sizes with `scripts/optimize-site-images.mjs`. Project
covers are Remotion plates: `npm run plates`.

After deployment, run a fresh PageSpeed analysis of the public URL on both
devices. An existing saved report does not update when code changes. Field
Core Web Vitals require real traffic and a separate observation period.
