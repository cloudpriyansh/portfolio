# Performance audit — 8 October 2026

## Note — narrated live previews on every project page, 9 December 2026

Project pages lost the cover illustration and the architecture-diagram walkthrough. Each page now explains the project
inside its live preview: the autopilot drives the real interface chapter by chapter, with a voice, a spotlight
(Growstack) and an "Under the hood" tag. The preview stage still loads lazily: once the reader is about a screen away
**and** the page has settled (load, then the first interaction or 3.5 s plus idle), unless a chapter or `?play=1`
asks for it. The chapter list is server-rendered text.

**Lighthouse, mobile, Growstack page**, against `d03ba39` (cover + diagram walkthrough), alternating pairs. Two of the
first six pairs ran while the machine slowed (benchmark index ~1100–1300 against ~2100–2700) and were re-run; the six
comparable pairs:

| Growstack | `d03ba39` | Narrated preview |
| --- | --- | --- |
| Scores | 94 90 91 94 93 93 | 95 91 91 95 95 91 |
| Median score | 93 | 93 |
| Median TBT | 116 ms | **82 ms** |
| Median LCP | 3.04 s | 3.09 s |

The current build scored higher in 4 pairs, tied 1, lower 1. LCP is within noise; TBT is lower without the diagram.
`npm run check:performance` and `check:seo` pass.

## Note — real-photo hero, 9 December 2026

The cartoon developer was replaced with a cut-out of the real photo (`components/hero-portrait.tsx`).
- The photo is the LCP image. It is preloaded at high priority and never fades in.
- Its AVIF files are 15.7–40 KB, against 44–95 KB for the old sprite strip.
- The scan line art and the parallax load later with the other deferred effects (`components/enhance/portrait-fx.ts`).

**A regression found and fixed before release.** The first build scored well on Lighthouse, but it nearly doubled
main-thread work (2.50 s against 1.41 s).
- Chrome's animation trace showed why. The three rings spun with the `rotate` property on `<svg>` elements. Chrome
  cannot composite that (reason `SVGTargetHasIndependentTransformProperty`), so it rendered a main-thread frame on
  every vsync.
- The glow also ran two opacity animations at once, which Lighthouse flagged as non-composited.
- Fix: each ring now spins on a wrapper `div`. The glow fades in on `opacity` and breathes on `scale`.
- Idle page after load, before the shader starts, 1.8 s window: 107 main-thread frames before the fix, 36 after
  (most of them the entrance animations), against 1 on `852e5fb`.
- While the WebGL grid runs (30 fps on touch screens), Chrome still recalculates style for the running CSS
  animations on each of its frames: about 0.5 ms a frame on the test PC.

**Lighthouse, mobile, 6 alternating pairs** against `852e5fb` (same method as below):

| Home | `852e5fb` (cartoon hero) | Real-photo hero |
| --- | --- | --- |
| Scores | 89 90 90 90 90 90 | 92 92 92 91 92 92 |
| Median score | 90 | **92** |
| Median LCP | 3.62 s | **3.32 s** |
| Median TBT | 48 ms | 44 ms |
| Median main-thread work | 1.36 s | 1.67 s |
| Median CPU benchmark index | 2957 | 2946 |
| Non-composited animations / console errors | none / 0 | none / 0 in every run |

- The real-photo hero scored higher in all 6 pairs.
- The extra main-thread work in Lighthouse's window is the hero's entrance animations and its larger markup.

**Blueprint plate (same day).** A drafting-sheet drawing behind the arch, printed in by the first scan.
- The drawing is decorative line art from ChatGPT image generation. It shows no person and has no text.
- It is a 36 KB WebP mask, decoded with the scan art only when the effects start, so no Lighthouse run requested it.
  It never loads with reduced motion.
- Its reveal is two counter-moving transforms. Chrome's animation trace shows every portrait animation composited.
- `check:performance` keeps it out of the HTML and under 48 KiB.

Six alternating mobile pairs against `e2ef70b` (the hero without the plate), on a noisy machine (CPU index 1171–2765):

| | `e2ef70b` | With plate |
| --- | --- | --- |
| Scores | 92 90 89 91 89 60 | 91 90 91 92 90 90 |
| Median score | 89.5 | 90.5 |
| Median LCP | 3.51 s | 3.41 s |

- The baseline's 60 was a machine stall (2.1 s TBT, CPU index 1171).
- The plate build was higher in 4 pairs, tied 1 and lower by one point in 1. This is within noise, as expected for an
  asset that loads after the measured window.

## Note — sections below the fold render on demand, 9 December 2026

The comparison below this note was within noise, so the home page's load was traced to find where its main-thread
work goes. The deferred effects were not the cause: the shader and motion chunks never appeared in the network
requests of any Lighthouse run. Most of the work was style and layout for the whole page at first paint, and a
second full layout when the web fonts arrived.

**Change:** the four sections below the first screen (about, toolkit, experience, contact) now use
`content-visibility: auto` with a 1200 px placeholder (`.defer-render`, `app/globals.css`). The browser lays them
out when they come near the viewport.
- `#work` and the "More systems" rail are left alone, because their scripts measure card sizes on mount.
- While a section has not rendered, its height is only a guess. A smooth jump past it landed in the wrong place in
  testing (up to 790 px off), so the first in-page link (`components/effects.tsx`) and the narrated tour
  (`data-tour`) switch rendering on for every section before scrolling.
- Below-the-fold checks for reveals and heading masks measure the section box instead of elements inside an
  unrendered section (`components/enhance/below-fold.ts`), so they do not force that layout early.

**Checked in Chrome** (fresh visit, phone 412×823 and desktop 1440×900 and 1024×768):
- Header links to every deferred section and the tour jumping ahead (+2, +7, +8 steps) all land at the 100 px
  scroll padding.
- Page height, section heights and the sticky toolkit and experience intros are identical with deferral on or off.
- Screenshots of each section in both themes match, apart from sub-pixel text anti-aliasing, so nothing is clipped.
- All 12 reveals still fire.
- Keyboard path, tour keys, night theme, reduced motion, phone tap, and one full narrated tour (9 steps, right clip
  per step) all pass with no console errors.
- `check:performance` passes (9.9 KiB homepage CSS, gzip), as do `check:seo` and `test:contact`.

**Main thread on first load.** These are fresh headless Chrome loads at Lighthouse's phone size, unthrottled, with
the first 6 s traced. The figures are the median of 6 alternating rounds:

| | `639d33c` (pre-upgrade) | Final build |
| --- | --- | --- |
| First layout | 258 ms | 121 ms |
| Style recalculation | 119 ms | 63 ms |
| Paint | 81 ms | 37 ms |
| Long-task time over 50 ms | 358 ms | 147 ms |
| First contentful paint | 1.01 s | 0.76 s |

The final build's script time inside this window is higher (424 against 228 ms). About 130 ms of that is the
deferred shader starting about 4.5 s in, which is after Lighthouse's window.

**Lighthouse, mobile, 10 alternating pairs** (13.5.0, default settings, same method as the note below):

| Home | `639d33c` (pre-upgrade) | Final build |
| --- | --- | --- |
| Scores | 88 89 89 81 87 79 85 89 85 88 | 89 90 90 87 90 89 88 89 89 88 |
| Median score | 87.5 | **89** |
| Median TBT | 139 ms | **85 ms** |
| Median LCP | 3.79 s | **3.70 s** |
| Median main-thread work | 2.61 s | **1.73 s** |
| Median CPU benchmark index | 2042 | 1744 |
| Best practices / console errors | — | 100 / 0 in every run |

- The final build scored higher in 8 pairs and tied 2. It was lower in none.
- Its lowest score was 87, against 79 for the pre-upgrade build.
- It did this although its runs happened to get the slower CPU (median benchmark index 1744 against 2042).
- Every run is well above the pre-upgrade score of 74, so mobile performance has not dropped.

## Note — voice switch and quiet-machine check, 9 December 2026

The narration now plays pre-generated Gemini TTS clips only, with three voices taking turns (Charon, Puck, Fenrir).
The browser speech fallback and the voice label in the tour bar were removed. The narrator lives in the tour chunk,
which loads only when a tour starts, and the clips download only while a tour plays, so the home page's first load
does not depend on the voices. `check:performance` passes (9.8 KiB homepage CSS, gzip). The runs below were taken
with an earlier two-voice cast; the home page's code and bytes are the same.

With other jobs on this computer stopped (CPU about 5% between runs), the pre-upgrade commit (`639d33c`, port 4174)
and the final build (port 4173) were measured in 12 alternating pairs with mobile Lighthouse 13.5.0, default
settings and no priority changes. Lighthouse's CPU benchmark index still drifted between 984 and 2481 from run to
run. Scores follow it closely:

| Home, mobile, 12 pairs | `639d33c` (pre-upgrade) | Final build |
| --- | --- | --- |
| Scores | 89 89 89 77 88 87 88 77 86 84 83 89 | 90 90 90 82 69 75 83 84 82 89 90 88 |
| Median score | 87.5 | 86 |
| Median LCP / FCP | 3.81 s / 1.22 s | 3.84 s / 1.22 s |
| Median TBT | 121 ms | 153 ms |
| Runs with a benchmark index of 2100 or more: median score / TBT | 89 / 81 ms (6 runs) | **90 / 63 ms** (6 runs) |
| Runs with a benchmark index below 2100: median score | 85 (6 runs) | 82 (6 runs) |
| Accessibility | 100 in every run | 100 in every run |

Against the score recorded before the upgrade (74), the guardrail holds: 11 of the final build's 12 runs reached 74
or more, and on a fast CPU it scores 88–90. Against the pre-upgrade build measured alongside it, the result is not a
clear win. The final build scored higher in 7 pairs and lower in 5. Its median over all 12 pairs is 1.5 points
lower (86 against 87.5), and its median TBT is 32 ms higher. On a fast CPU it is slightly ahead (90 against 89, TBT
63 against 81 ms). In slower runs it is behind (82 against 85).

The one run below 74 (69) ran the same scripts as the 90-point runs, each about twice as slow (the framework chunk
took 636 ms against 313 ms, and main-thread work rose from 2.0 s to 4.5 s). The page itself was identical: same
bytes, same requests, same final screenshot. The final build ships 2 KiB more JavaScript (152 against 150 KiB) and
36 KiB less in total (449 against 485 KiB). Twelve pairs cannot separate a difference of 1–3 points from this
machine's drift. An earlier 10-pair set on a heavily loaded machine went the other way (85 against 77.5, below).

## Note — live preview polish, 8 December 2026

This pass changed only the live product previews (`components/demos/apps/*`, `components/demos/stage/*`,
`app/projects/workspace.css`, `components/demos/demo-launcher.tsx`), all loaded on project pages only. The home
page code is unchanged since the update below. `check:performance` and `check:seo` pass.

This computer was busy with other apps, so single Lighthouse runs swung widely (the same home build scored 61 to
88). To compare fairly, the pre-upgrade commit (`639d33c`) and the current build were served side by side and
measured alternately with mobile Lighthouse 13.5.0, so both saw the same load:

| Page | Runs each | Before: median score (runs) | After: median score (runs) | Median LCP before → after | CLS |
| --- | --- | --- | --- | --- | --- |
| Home | 6 | 58.5 (81 77 61 55 53 56) | 61.5 (84 63 87 60 58 59) | 3.98 s → 3.84 s | 0 |
| /projects/growstack/ | 4 | 77.5 (70 82 78 77) | 80.5 (79 72 82 91) | 3.76 s → 3.13 s | 0 |

The current build scored higher in 5 of 6 home pairs and 3 of 4 project pairs, and its median LCP is lower on
both pages. Under the same conditions, mobile performance did not drop below the pre-upgrade site. The absolute
scores are low for both builds because of the machine load; on a quiet machine the home page scored 90 (table
below). Accessibility, best practices and SEO were 100 on every run.

Re-check after adding the remaining narration clips, same method, home page, two sets of 6 alternating runs. During
the second set a video-encoding job was using about 70% of all eight cores, and the test browser ran at high CPU
priority. Lighthouse's CPU benchmark index was 750–1975 in that set. It was 1120–1725 when the pre-upgrade score of 74 was
recorded, and 2638–2875 when the current build scored 88–89 on a quiet machine.

| Home, mobile | `639d33c` (pre-upgrade) | Current |
| --- | --- | --- |
| Set 1 | 71.5 (74 53 61 81 69 86) | 71 (58 68 67 82 82 74) |
| Set 2 | 64 (54 54 89 79 68 60) | 79 (50 82 79 79 62 82) |
| All 12 runs, median | 68.5 | 76.5 |

Across the 12 pairs the current build scored higher 6 times, tied once and scored lower 5 times. Its median LCP was
3.92 s against 3.94 s in set 1, its FCP 1.24 s against 1.37 s, and its Speed Index 2.54 s against 2.84 s. Both pages
ship the same JavaScript (150.7 KiB against 150.1 KiB), and the current page is lighter in total (446 KiB against
483 KiB). The clips download only when a visitor starts a tour, so they add nothing to page load. On this busy
machine the pre-upgrade build no longer reaches its own 74. Measured under the same conditions, the current build
was not slower, and its median over all 12 runs (76.5) is above 74.

Final build, after the console fix (`components/prefetched-styles.tsx`): 10 more pairs under the same conditions, with
the order switched every pair so drift in machine load affects both builds equally:

| Home, mobile, 10 pairs | `639d33c` (pre-upgrade) | Final build |
| --- | --- | --- |
| Scores | 83 78 71 64 62 77 86 67 86 87 | 85 85 58 83 86 87 85 86 85 75 |
| Median score | 77.5 | **85** |
| Median TBT | 417 ms | 204 ms |
| Median LCP | 3.90 s | 3.87 s |
| CPU benchmark index (median) | 1054 | 1011 |

The final build scored 74 or more in 9 of 10 runs. The one low run (58) came when the benchmark index fell to 525,
the lowest of the session. It scored higher than the pre-upgrade build in 6 of 10 pairs, and its median is above the
74 recorded before the upgrade.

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
