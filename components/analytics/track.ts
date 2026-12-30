// What the site reports about a visit, in one place. Page views, clicks and the recording come from PostHog itself
// (./posthog.ts); these are the moments only the site knows about. `track` is a few bytes and safe to call at any
// time: events wait here until PostHog has loaded, and nothing happens on a build without a project token.
export type Events = {
  /** A section was on screen for at least two seconds (home page and project pages). */
  section_read: { section: string; seconds: number };
  /** A project was opened, and from where. */
  project_opened: { project: string; from: 'work' | 'more' | 'next' | 'previous' | 'index' | 'demo' | 'tour' };
  /** The live preview on a project page: started, each chapter reached (from 1), played to the end. */
  demo_started: { project: string; chapter: number };
  demo_chapter: { project: string; chapter: number; of: number };
  demo_finished: { project: string };
  /** "Play my portfolio": started, each step reached (from 1), closed or played to the end. */
  tour_started: Record<string, never>;
  tour_step: { step: string; number: number; of: number };
  tour_closed: { step: string; number: number; of: number; finished: boolean };
  /** Ways to reach Priyansh. What people type into the form is never sent. */
  contact_clicked: { how: 'email' | 'linkedin'; where: string };
  form_started: Record<string, never>;
  form_sent: { project_type: string };
  form_failed: { reason: 'timeout' | 'refused' | 'offline' };
  /** A sheet picked on the table at the end of the home page. */
  sheet_picked: { sheet: string };
  theme_changed: { to: 'light' | 'dark' };
  motion_changed: { to: 'paused' | 'running' };
  /** Scrolling was visibly rough (./lag.ts). */
  slow_scroll: { section: string; slow_share: number; worst_ms: number; frames: number };
};

/** `at` is set only when the event had to wait for PostHog. */
type Send = (name: string, props: object, at?: Date) => void;
export const TOKEN = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN;
const LIMIT = 60; // if PostHog never arrives, what waits for it stays small
let send: Send | null = null;
const waiting: Parameters<Send>[] = [];

export function track<Name extends keyof Events>(name: Name, props: Events[Name]) {
  if (!TOKEN) return;
  if (send) hand(send, [name, props]);
  else if (waiting.length < LIMIT) waiting.push([name, props, new Date()]);
}

/** Runs something the site does by itself in its own pages, such as the demo autopilot's clicks, so that PostHog
 * doesn't count it as the visitor's (./posthog.ts). */
export function unwatched(action: () => void) {
  acting = true;
  try { action(); } finally { acting = false; }
}
let acting = false;
export const isUnwatched = () => acting;

/** Counting a visit must never break it. */
function hand(to: Send, event: Parameters<Send>) { try { to(...event); } catch {} }

/** PostHog is ready: hands over what waited, each with the time it happened. */
export function connect(to: Send) {
  send = to;
  waiting.splice(0).forEach(event => hand(to, event));
}
