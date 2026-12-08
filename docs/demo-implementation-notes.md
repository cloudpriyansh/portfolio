# Live product preview notes

Every project page has a **live product preview**: the project's real interface (or, where it has none, an
honest interface designed for it), rebuilt in React and Tailwind on invented sample data. It runs entirely in
the browser. There is no demo backend, live model call, real message, real order, real trade or real checkout.

## How it works

- `components/demos/demo-launcher.tsx` maps each slug to a lazily loaded preview in `components/demos/apps/<slug>/`.
  A preview's code loads only on its own project page.
- `components/demos/stage/stage.tsx` is the shared **Stage**: a product window that renders the app at its
  desktop size (1280×800 by default) and scales it to fit. Below 640px of width the app switches to its own phone
  layout (420×680, read with `useStageLayout().compact`) instead of shrinking. The window rises out of a tilt on a
  scroll timeline, has a full-screen dialog (Escape closes it, focus returns), a caption bar and chapter progress.
- `components/demos/stage/autopilot.ts` drives the real UI with a visible cursor: real DOM clicks, typing through
  React's input setter, selects, waits. It starts when the stage is 45% in view, pauses off screen, never moves
  keyboard focus and never scrolls the page. Any trusted click, key or wheel inside the app hands control to the
  visitor ("Take control"); every control then works with sample data. Reduced motion (or the site's pause
  control) turns autoplay off; the "Watch it run" button still plays it, with instant replies.
- Each preview folder holds `index.tsx` (Stage + chapter script), `app.tsx` (the UI) and `engine.ts` / `data.ts`
  (typed sample-data logic). Assets live in `public/demos/<slug>/`, copied from the source and converted to small
  WebP files.
- `useStagePaused()` (from `stage.tsx`) is true while the walkthrough is paused (the pause button, or the stage off
  screen). Any clock an app runs on its own (call timers, streaming text, simulated runs, tickers) holds while it is
  true and continues from where it stopped.
- The cursor aims at the lower-right part of its target (about 80% across and down) so the arrow does not cover the
  label it points at. The address pill truncates with "…".
- The four n8n previews share a camera (`components/demos/apps/n8n/camera.ts`). It frames each chapter's nodes above
  the zoom, Execute and Chat controls at a readable zoom (at least 0.75 on desktop, 0.7 on phone), and moves
  linearly between views so long jumps do not zoom far out on the way.

## Tailwind inside a preview

The site runs Tailwind without preflight, so two resets are scoped to the preview's app layer:

- **Borders.** `app/projects/workspace.css` gives every element under `[data-stage-app]` `border-width: 0;
  border-style: solid; border-color: #e5e7eb` at zero specificity (`:where(...)`). `border`, `border-b` and
  `divide-y` then behave like normal Tailwind. Form controls get no browser border, so give each one a designed
  border.
- **Margins.** App roots reset text margins with `[:where(&)_p]:m-0` (and the same for headings and lists), which
  emits `:where(.root) p { margin: 0 }`. Do not use `[&_p]:m-0`: its `.root p` selector outranks `mt-*`, `mb-*` and
  `mt-auto` on those elements, so the spacing utilities silently stop working.

Captions stay at about 75 characters or fewer, so they fit two lines on a phone and the stage does not jump. Text a
caption refers to should display at 10px or more, which is about 12px as written at the usual stage scale.

## Per project

| Project | Interface | Ported from | Journey |
| --- | --- | --- | --- |
| uRecruits | Real uR Agent screen | `uR/FE/apps/recruitments/screen/LiveChat.tsx` and helper copy; agent behaviour from `uR/BE/libs/agents` | Create a job behind a confirmation, book an interview through the scheduling specialist, ask a read-only pipeline question |
| Growstack AI | Real Growstack AI Chat screen; captions describe only the Python backend Priyansh built | `BACKUP/Growstack/GrowStackAI-Frontend` (ai-studio contact chat, data table, navbar); logic from `Growstack-Backend-PythonService` filter agent, preview and lists endpoints | Plain-English question → filters the backend extracted (shown in a "What the backend understood" panel) → companies → linked contacts → tracked exports |
| MyChatPDF | Real MyPDFChat workspace | `mychatpdf/frontend` (DocumentWorkspace, PdfViewer, chats, upload, billing); backend status and fallback copy | Upload and index a sample PDF, ask, follow citations to the highlighted passage, follow-up, honest "not in the document" answer |
| Zyberon AI | Real Zyberon dashboard | `BACKUP/zyberon-ai` sidebar, dashboard, Ad Maker and Meta Ads pages; `zyberon-ai-platform.md` | Connected store → AI Ad Maker job → creatives → detail → Meta Ads request checked against the plan and queued as paused drafts |
| SketchAPaw | Real custom builder | `SketchAPawFE/app/components/build/*`, personalization constants, checkout copy | Photo check → style (pre-rendered samples, labelled) → premium scene +$15 → name → format, frame and wall preview → cart (checkout off) |
| Trading Strategy & Execution Engine | Real dashboard | `40-minute-auto-trader/ui/src` views and components; gates from `python-engine/README.md` | Live-execution gates (LIVE always locked) → synthetic candles → Gap15 paper entry → a setup blocked by the official candle refresh → take-profit and reconciliation |
| EPulse Event Discovery | Designed operator console with a spreadsheet-style review grid (the source has no UI) | Rules ported from `BACKUP/E-Pulse/epulse-hermes-agent/app/services` (validation, scoring, state policy, dedupe, repository merge) | Category and state → queries → public pages (login/paywall skipped) → extraction → validation and scoring → update-not-duplicate → row evidence; Phase 1 stops at review |
| AI Voice Agent | Source dashboard, designed upward (campaigns, live call, analysis) | `BACKUP/AI-Outbound/AI-Outbound` layout and components; statuses from `AI-Outbound-BE` | Queue a campaign → call connects and the transcript streams → objection handled, meeting booked → post-call analysis → no-answer call-back → metrics |
| AI Workforce Engine | Designed trace viewer (the engine has no UI), labelled as such | `BACKUP/bitontree-force-engine` router, streaming, escalation, jobs engine, agent frontmatter | Router loads a role → think/tool/stream events on a waterfall → approval gate → approve and complete → a refund escalation rejected |
| Top Cars Sales Agent, Hotel Social Media Agent, Vehicle Wrap Quote Agent, Autonomous Social Inbox Agent | n8n-style editor on one shared canvas (`components/demos/apps/n8n/`, React Flow) | The owner's React n8n explorer (`n8n-workflow/n8n-workflow`) and the look of n8n's own editor canvas | Inbound message → nodes run in n8n v1 order with item counts → node details with sample input/output → the workflow's real branches (escalation, approval, rules-only, pricing in code) |

## n8n workflow data

`scripts/build-n8n-demos.mjs` turns the source exports into `components/demos/apps/n8n/data/<slug>.json` with an
**allowlist**: node display name, type, version, position, connections (including AI ports), a plain-English
description per node type, and the icons actually used. Parameters, credentials, pinned data, webhook ids, URLs,
prompts, code, expressions and client notes are dropped; sub-workflow calls are renamed. The output contains no
URLs, emails or client brand names. Never ship a raw export.

## Rules the previews keep

- Invented people and businesses only; emails on example.com; phone numbers in the 555 range.
- Every number is sample data; nothing claims real usage, results or returns. The Stage shows a "Sample data" badge.
- Authorship boundaries follow `lib/content.ts` (for example, Growstack's captions describe only the Python backend).
- No network requests, no `focus()` or `scrollIntoView` from app code, timers cleared on unmount.

## Checking a preview

With a server running (dev on port 3000, or `next start -p 4173` with the base passed as the second argument):

```
node tmp/verify/demo.mjs <slug> [base]         # autoplay walkthrough, screenshots, console errors
node tmp/verify/demo-modes.mjs <slug> [base]   # night theme, reduced motion, phone, full screen
```

(`tmp/` is git-ignored; set `CDP_PORT` to run several checks at once.)
