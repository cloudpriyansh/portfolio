# Priyansh Dobariya — Portfolio

A responsive Next.js App Router portfolio with pre-rendered content, local fonts, an original laptop character, day/night themes, and accessible motion.

## Add or update projects from another laptop

Use [the project portfolio guide](docs/PROJECT-PORTFOLIO-GUIDE.md). It includes a copyable assistant prompt, source-code inspection workflow, technical case-study requirements, screenshot guidance, and instructions to implement the actual portfolio changes. The guide is an instruction file, not an automatic importer.

## Run

Node.js 20.9+ is required (Node 24 was used here).

```sh
npm ci
npm run dev
```

Open http://localhost:3000. To create the production build:

```sh
npm run build
```

The production build includes a Vercel-compatible Next.js route at `/api/contact`. The content pages remain pre-rendered while the contact endpoint runs server-side so SendGrid credentials never reach the browser.

## Content

- `lib/content.ts`: profile, project descriptions, technologies, expanded details, and skill groups. Add future projects to the `projects` array.
- `app/page.tsx`: about text and experience timeline.
- `components/project-visual.tsx`: project covers. Each cover is a system plate rendered from the project's architecture (see "Project covers: system plates"). Plates are labeled as illustrations, not product screenshots.
- `public/Priyansh_Resume.pdf`: original resume download.
- `public/llms.txt`: factual plain-text summary; update it with future content edits.
- Hero portrait (`components/hero-portrait.tsx`): Priyansh's real photo from the social card, `public/social/portfolio-portrait.jpg`. It is never regenerated or retouched by an image model; faces drawn by image models drift.
  - `scripts/portrait-cutout.py` (OpenCV) cuts it from the plain backdrop and writes `output/hero/portrait-cutout.png` plus the line art the scan reveals (`output/hero/portrait-lines.png`).
  - The blueprint plate behind the arch is decorative line art drawn by ChatGPT image generation (`output/hero/blueprint-plate-gpt.png`: a developer's drafting sheet, no person, no text). `scripts/blueprint-plate.py` drops its frame and centre circle and turns the ink into a mask (`output/hero/blueprint-plate.png`).
  - `node scripts/optimize-site-images.mjs` writes `public/hero/portrait-{480,720,960}.{avif,webp}`, `portrait-lines.webp` and `portrait-plate.webp`. The source is 640 px wide, so 960 is a gentle Lanczos upscale for 2x screens.

The resume includes four projects. No project URLs, GitHub profile, availability status, client testimonials, or unsupported business results have been invented.

## Search and launch

Copy `.env.example` to `.env.local` for local production testing, or add these environment variables on the hosting platform:

- `SITE_URL`: the real public HTTPS origin, without a path. A hosting subdomain works before purchasing a domain.
- `ALLOW_INDEXING=true`: enable indexing only on the final public production deployment.
- `GOOGLE_SITE_VERIFICATION`: optional Google Search Console HTML verification token.

Rebuild after changing these settings. Canonical URLs, sitemap entries, robots rules, structured data, and social URLs are generated at build time. The verified private review address is the fallback origin in `lib/site.ts`. The preview deliberately has `noindex` and disallows crawling. Set your final public `SITE_URL` and `ALLOW_INDEXING=true` together at launch.

After public deployment:

1. Add your domain/URL-prefix property to Google Search Console and verify ownership (DNS verification for a domain property; the optional token above works for URL-prefix HTML verification).
2. Submit `https://YOUR-ACTUAL-HOST/sitemap.xml`.
3. Inspect the homepage URL and request indexing. Confirm the served HTML contains `index, follow`, the correct canonical URL, and the right absolute social-image URL.
4. Check the public deployment with PageSpeed Insights on mobile and desktop, and test the social preview. Results depend on hosting, network and device conditions.

SEO uses metadata, a semantic heading hierarchy, ProfilePage/Person/CreativeWork JSON-LD, sitemap, robots.txt, and real HTML content. For generative engine optimization (GEO), descriptive content and consistent entities do the useful work. There is no special Google GEO meta tag and indexing or AI citations cannot be guaranteed. `llms.txt` is supplemental and is not required by Google.

References: [Next.js static exports](https://nextjs.org/docs/app/guides/static-exports), [Next.js metadata](https://nextjs.org/docs/app/getting-started/metadata-and-og-images), [Google AI search guidance](https://developers.google.com/search/docs/appearance/ai-features).

## Motion and performance

- Server components render all portfolio content; only header preferences and effects use client code.
- Native scrolling throughout. Scroll-linked effects use CSS scroll-driven animations (`animation-timeline: view()`) behind `@supports`; browsers without them show the finished state. The few JavaScript scroll effects batch writes with requestAnimationFrame and stop when their section is off screen.
- The hero headline rises line by line through a mask. As the hero scrolls away the copy lifts and the portrait sinks back. Neither delays the LCP image.
- View Transitions provides the circular day/night reveal; unsupported browsers switch directly. Theme choice persists with system theme fallback and an early script to prevent a theme flash.
- Reduced motion is respected. The header pause button stops decorative animation; the preference persists.
- The home sections below the first screen (about, toolkit, experience, contact) use `content-visibility: auto` (`.defer-render` in `app/globals.css`). The first layout covers only what is on screen.
  - A section's height is a placeholder until it renders. So the first in-page link (`components/effects.tsx`) and the narrated tour render them all before scrolling, and smooth jumps land exactly.
  - Below-the-fold checks for reveals measure the section box, not elements inside a section that has not rendered yet (`components/enhance/below-fold.ts`).
- No scroll hijacking, tracking, external font requests, or heavyweight animation libraries. Project cover loops are muted videos that load only when they play (see below). The one WebGL effect (the hero's blueprint shader) loads after first paint and is skipped with reduced motion; see "Living Blueprint" below.

## Living Blueprint: shader hero and lazy motion

`components/enhance/lazy-enhancements.tsx` is the only eager piece. After the `load` event it waits for the first pointer, key, wheel, touch or scroll, or for 3.5 s plus an idle callback. It then imports:

- `components/enhance/hero-shader.ts`: a WebGL1 drafting grid behind the hero. A cursor lens magnifies and inks it; it inks in on start and drifts as the page scrolls. The copy side stays clear so the headline reads cleanly. The pixel ratio is capped (1.5 on fine pointers, 1 on touch). Touch devices render at 30 fps. It stops offscreen, in hidden tabs, and when paused. Colors follow `--accent` / `--ink`, so it follows the day/night theme.
- `components/enhance/portrait-fx.ts`: the hero portrait's blueprint scan and depth parallax.
  - A glowing line sweeps the photo and briefly shows its line art. It runs once on start, every 12 s while the hero is on screen, and when the pointer returns after a pause.
  - The mask is fetched and decoded only here, together with the blueprint plate. The first sweep prints the plate behind the arch, top to bottom; it is filled with `--accent` through the mask, so it follows the theme, and it is cut out where the dial and rings run.
  - The photo, arch, rings, plate and tags drift at different depths with the pointer, and the stage tilts slightly.
  - The rest of the portrait stage is CSS and paints with the page: the drafting arch, three slowly turning rings, the name dial, breathing glow and floating tags. It animates only `transform` and `opacity`. The photo is the LCP image, so it never fades in, and it rises 18 px.
- `components/enhance/motion-enhancers.ts`:
  - word-mask reveals on section headings that start below the fold;
  - magnetic primary buttons on fine pointers.

With `prefers-reduced-motion: reduce`, none of this is downloaded. The header's pause control stops it and fades the shader out.

**Page transitions (View Transitions API).**
- Project cards and the "All projects" link morph the cover art and title between the card and the project page (`components/project-link.tsx`).
- Links with no shared element use `components/sheet-link.tsx`: the current page lifts away while the next sheet is drawn in from the bottom edge. These are the next-project link, a walkthrough's "Next" card and the tour's "Walk through Growstack".
- The day/night switch uses a circular reveal (`components/header.tsx`).
- With reduced motion, paused motion or no browser support, all three navigate or switch instantly.

## Narrated tour and walkthroughs

- **Play my portfolio** (hero button, `components/tour/`): a 9-step guided tour. The page scrolls section by section and the voice explains. Captions light up word by word, and the narrated section gets a dashed drafting frame. Project steps drive the sticky project stack through the `portfolio:show-project` event. The tour code loads only when the button is pressed; hovering or focusing the button prefetches it.
- **Narrated live preview** on every project page: the live product preview is the walkthrough. Project pages show no cover art and no architecture diagram. The voice reads each chapter while the autopilot does that part in the real interface. A spotlight rings what the line is about (a `data-spot` region, or any `data-demo` target via `spot(at('…'))`; each chapter clears the last ring), an "Under the hood" tag names what runs underneath, and the caption lights up word by word. The preview autoplays with the voice off (captions at reading pace). "Turn on voice", the section's "Watch with voice" button or `?play=1` turns it on. The chapter list under the preview is server-rendered text; clicking a chapter fast-forwards the earlier ones and plays from there. Chapters live in `lib/preview-narration.ts`; scripts mark them with `narrate`, `spot` and `tap` (`components/demos/stage/autopilot.ts`).
- Each preview's end card links to the next project with `?play=1`, which starts its narrated preview with the voice on.
- Keyboard: Space plays or pauses, the arrow keys move between steps, and Esc closes and returns focus. The bar offers speed and mute. Its controls are at least 44 px, and it sits full width at the bottom on phones.
- Reduced motion keeps the tour and the previews. They jump between sections instead of smooth-scrolling, and the previews skip their typing and fade animations.

**Narration text** lives in `lib/narration.ts` (`homeTour`) and `lib/preview-narration.ts` (narrated previews). `architectures` in `lib/narration.ts` now only feeds the cover plates and share cards. Every line is taken from `docs/project-evidence/` and the existing case-study copy. Each step is 20–55 words. Do not add claims there that the evidence files do not support.

**Voice** (fallback order: pre-generated clip → captions only). The site never uses the browser's own speech voice, and the player does not name the voice or the service behind it.

- Cast in `lib/voice-config.json`: three male Gemini TTS (`gemini-3.8-flash-tts`) voices take turns, one per step: **Charon**, then **Puck**, then **Fenrir**, in the home tour and in every narrated preview. Each role lists its voices, and step N uses voice N mod 3 (`voiceFor` in `lib/voice.ts`). To audition and change voices, run `npm run voice:samples`, then open `/voice-samples` in `npm run dev` (dev-only route); each button adds a voice to that role or removes it.
- `npm run voice` pre-generates MP3s and word timings into `public/narration/`. Only the narration text and the voice name are sent, with no style instructions. Gemini returns audio without timestamps, so the script trims and levels each take, finds its pauses and places every caption word between them, preferring sentence and comma breaks. A take that is implausibly fast or slow for its text is requested again. Encoding needs ffmpeg (on PATH, or set `FFMPEG` to its full path). A voice with `"provider": "elevenlabs"` uses ElevenLabs `with-timestamps` instead.
- Clips are content-addressed: the file name is a hash of voice, model, format and spoken text. Editing a line regenerates only that clip, and `npm run voice -- --prune` removes clips no longer used. `lib/narration-manifest.json` lists the existing clips and their durations, which also drive the "N min" labels.
- Keys: `GEMINI_API_KEY` (and `ELEVENLABS_API_KEY`, optional `_2` and `_3`, only for ElevenLabs voices) in the git-ignored `.env.local`. Only these scripts read them, on your machine. The browser, the contact endpoint and the build never call a voice service, and keys are never bundled.
- Every tour and preview line has a clip. The architecture lines in `lib/narration.ts` keep their older clips for the plates and share cards; `npm run voice -- --prune` would remove them. A line without a clip plays as captions only, so run `npm run voice` after editing narration.

## Tailwind setup

The homepage ships no Tailwind, to keep its CSS under the 21 KiB gzip budget (raised from 17 KiB in December 2026 for the drafted-sheet redesign). The hero launcher's few rules are plain CSS in `app/globals.css`. Everything else new is Tailwind:

- `tailwind.preset.cjs` holds the shared tokens: CSS-variable colors, a `dark:` variant on `[data-theme="dark"]`, a `paused:` variant on `[data-motion="paused"]`, the blueprint background and the tour/edge keyframes.
- `app/projects/workspace.css` (via `tailwind.config.cjs`) covers project pages.
- `components/lazy-tailwind.css` (via `tailwind.lazy.config.cjs`, scoped to `components/{tour,enhance}`) becomes a separate CSS chunk. It loads only with the tour or the enhancers.
- Each Tailwind entry file must declare its own `@config`. Tailwind v3 otherwise reuses the last config it saw for later files.

Project covers, their looping videos and the 1200×630 share images (`public/social/projects/<slug>.jpg`) all come from `npm run plates`. Interface and n8n projects use a captured frame of their own live preview (`remotion/previews.ts`, frames in `public/projects/previews`); backend projects use a system plate drawn from their architecture.

## Live product previews

Each project page has a **live product preview**: the project's real interface (or an honest one designed for it where the project has no UI) rebuilt on invented sample data. A scripted cursor walks through the core journey with chapter captions; any click inside hands control to the visitor, and every control works. Nothing leaves the browser.

- `components/demos/stage/`: the shared Stage (scaled desktop app, phone layout below 640 px, full screen, captions) and the autopilot.
- `components/demos/apps/<slug>/`: one preview per project, lazy-loaded on its own page once the page has loaded and the reader interacts (or a few idle seconds pass) and the preview is about a screen away. The four n8n projects share an n8n-style canvas in `components/demos/apps/n8n/` (React Flow); its workflow data is built by `scripts/build-n8n-demos.mjs` with an allowlist, never from raw exports.
- Details, sources and rules: `docs/demo-implementation-notes.md`.

## Validation

`npm run typecheck` checks TypeScript. `npm run build` verifies Next.js production generation. Inspect both desktop and mobile sizes, day/night switching, keyboard menu behavior, project links, email/LinkedIn links, and resume download after content changes.

## Current validation results

- Production static export and TypeScript pass.
- Browser checked at 1440 px desktop and 390/320 px mobile, in both themes; no page overflow in the mobile checks.
- Mobile menu moves focus to its first item; Escape closes it and returns focus. Project cards open dedicated pages; their return links and keyboard navigation are verified. Theme and animation pause survive reload.
- Export contains one H1, all 12 projects, valid JSON-LD, matching canonical/social URLs, local assets, and the downloadable resume.
- Current private review build correctly emits noindex and disallows crawling. Indexing remains a public-launch step.
- The character uses a 334 KB WebP. Responsive project image byte sizes are recorded in `output/imagegen/projects/optimization.json`. These are asset measurements, not live Core Web Vitals scores.
- Social card: `public/og.png`; generation prompt: `output/imagegen/social-card-prompt.txt`. Both image assets were generated using the built-in imagegen tool.
- Narrated upgrade (December 2026): typecheck, build, `check:performance`, `check:seo` (14 pages) and `test:contact` pass. Lighthouse numbers are in `docs/PERFORMANCE-AUDIT.md`. Browser checks covered:
  - the full 9-step home tour, through to its end card and the Growstack `?play=1` hand-off, on desktop and on a 390 px phone (started by a tap);
  - all 13 project walkthroughs, each played to its end card on the production build with the current three-voice clips (`tmp/verify/all-walkthroughs.mjs`). Every step played exactly the clip expected for its turn (Charon → Puck → Fenrir), every caption word lit, the browser speech engine was never called, there were no audio errors, and the console stayed clean;
  - keyboard-only use of the hero and tour (Tab order, Enter, Space, arrows, Escape with focus return), the tour in night mode, with reduced motion and on a 390 px phone;
  - no request leaves the site's origin while the live previews run;
  - all 13 live product previews on the production build: each walkthrough to its end, takeover, night theme,
    reduced motion (no autoplay), 390 px phone without page overflow, full screen, and no console errors;
  - 375 px mobile and night mode;
  - the header pause control;
  - reduced motion, emulated in headless Chrome;
  - a clean console throughout: no exceptions, errors, warnings, failed requests or 4xx/5xx responses on the home page and all 13 project pages (desktop and phone), scrolled top to bottom. Next preloads a project route's stylesheets when a card scrolls into view, and Chrome warned when they stayed unused for about 3 s. `components/prefetched-styles.tsx` now puts each preloaded stylesheet into a `media="not all"` link. The warning is gone, there are no extra requests, and a project page opened from its card looks the same as one loaded directly.

## Project covers: system plates

Every project cover on the home page (and each project's share image) is a **system plate**: a 3D blueprint close-up of that project's architecture, rendered with [Remotion](https://www.remotion.dev/) (`remotion/`). The focal node sits on a perspective drafting floor with up to four satellite stages; packets travel the real edges between them. Labels come only from the walkthrough architecture in `lib/narration.ts`, which is drawn from the project evidence, so a plate never shows a screen, metric or claim the evidence does not support. Each plate is captioned "Illustration · from the project architecture". The two real assets used are Zyberon's official logo and SketchAPaw's own style samples.

- `remotion/stories.ts`: per-project layout (focal node, glyph, satellites, edges). `remotion/SystemPlate.tsx` draws every plate.
- `npm run plates` renders stills (AVIF/WebP at 480–1920 px) and an 8-second seamless muted loop (H.264, 1280×800) per project into `public/projects/plates/`. `lib/plates.json` stores a content hash, so only changed plates re-render. `npm run plates -- <slug>` forces one.
- The still is the image (and the LCP on project pages). The loop is a `<video preload="none">` that starts only when needed: in view on project pages and the featured stack, on hover or focus in the "More systems" rail. It never loads with reduced motion, paused motion, Save-Data or a hidden tab.
- Alt text is generated from the architecture in `lib/project-art.ts`.

## Project pages and scroll sequence

The homepage shows the three featured projects as a sticky stack: each scene rises through a rounded mask as the next card covers the last, which scales back and dims. The other ten follow in **More systems**, a pinned horizontal rail: vertical scrolling moves the track sideways, the card nearest the center comes into focus and a counter tracks progress. Both use native scrolling with no wheel interception. Keyboard focus and `/#slug` links bring the matching card into view. Narrow screens get a swipeable rail with scroll snap; short viewports, reduced motion and paused motion get normal document flow.

Each `lib/content.ts` project ID is its stable slug: `/projects/growstack/`, `/projects/urecruits/`, `/projects/zyberon/`, and `/projects/voice-agent/`. The static detail pages reuse the existing summaries and verified technical points, with room for fuller case-study content later. Add or edit projects in the same data file. Each route has its own title, description, canonical, Open Graph/X fields, and structured data. Public-launch sitemap generation includes all project routes. Private indexing settings remain unchanged.

Implementation: `components/project-showcase.tsx`, `components/project-scroll.tsx`, and `app/projects/[slug]/page.tsx`. Next.js references: [static route generation](https://nextjs.org/docs/app/api-reference/functions/generate-static-params) and [route metadata](https://nextjs.org/docs/app/api-reference/functions/generate-metadata).

## Removed effects

The December 2026 review removed motion that did not earn its place: the custom cursor halo, the looping specialty ticker and logo strip, the floating 3D technology tiles and aperture, the hero parallax and typing sprite, scroll-rotated SVG patterns, tilt and glare on covers, the drafting "sheet" indicator, the about and contact scroll zooms, the horizontal toolkit scroller and the project-page cover flip. The annotated review is in `tmp/review/` (not committed).

## Navigation

The floating sticky navbar highlights the current homepage section and includes direct Work, About, Stack, and contact navigation. Its mobile menu supports Escape, outside clicks, focus return, and dismissal on navigation. Technology SVGs are served locally from `public/tech`, with provenance in `SOURCES.txt`.

The full-stack profile is reflected in the introduction, About copy, toolkit, metadata, structured data, and llms.txt. The documented job title and existing project claims are preserved.

## Contact email
The public pages are pre-rendered by Next.js and `app/api/contact/route.ts` provides the production contact endpoint. `npm run dev` runs Next.js with the same shared contact handler through a local service on 127.0.0.1:3001.

Set `SENDGRID_API_KEY`, `SENDGRID_FROM_EMAIL` (a verified SendGrid sender), and `CONTACT_TO_EMAIL` in the ignored `.env`. Set the same values in Vercel's Production environment and redeploy; `.env` is never bundled. `CONTACT_ALLOWED_ORIGINS` is optional and should be left blank when the form and API share a host. Without credentials the form returns an honest unavailable message and offers direct email. The handler uses a fixed recipient, strict server validation, same-origin checks, HTML escaping, a honeypot, and best-effort per-instance rate limiting. Run `npm run test:contact` for mocked delivery and validation tests.
