// PostHog, in its small build with only the parts this site uses: page views and clicks, heatmaps, page speed and
// the session recording. Every visit is recorded; what people type into a field is hidden before it leaves the browser.
// Requests go through this site's own address (next.config.ts), since blockers often stop PostHog's.
import posthog, { type CaptureResult } from 'posthog-js/dist/module.slim';
import { AnalyticsExtensions, SessionReplayExtensions } from 'posthog-js/dist/extension-bundles';
import { connect, isUnwatched } from './track';
import { watchScrolling } from './lag';

let started = false;

type Point = { x: number; type: string };

/** Leaves out clicks nobody made with a pointer: the demo autopilot's, and in heatmaps also those of the Enter key.
 * Both arrive at x = 0 and would pile up at the edge of the page. */
function onlyVisitors(event: CaptureResult | null) {
  if (!event) return event;
  if (isUnwatched() && (event.event === '$autocapture' || event.event === '$rageclick')) return null;
  const heat = event.properties.$heatmap_data as Record<string, Point[]> | undefined;
  if (!heat) return event;
  for (const url of Object.keys(heat)) {
    heat[url] = heat[url].filter(point => point.x > 0 || !point.type.endsWith('click'));
    if (!heat[url].length) delete heat[url];
  }
  return event.event === '$$heatmap' && !Object.keys(heat).length ? null : event;
}

export async function startPostHog(token: string) {
  if (started) return;
  started = true;
  // Priyansh opens the site once with ?me=1 on each of his devices: his own visits are then left out of the numbers.
  // It leaves the address bar, so a link he copies from there doesn't hide the person he sends it to.
  const address = new URL(location.href), mine = address.searchParams.get('me') === '1';
  if (mine) { address.searchParams.delete('me'); history.replaceState(history.state, '', address.pathname + address.search + address.hash); }
  // The recorder is its own chunk, and the pause lets the page draw and answer between running it and starting it.
  await import('posthog-js/dist/posthog-recorder');
  await new Promise(go => setTimeout(go));
  posthog.init(token, {
    api_host: '/bp',
    ui_host: 'https://us.posthog.com',
    defaults: '2026-08-30',
    extensionClasses: { ...AnalyticsExtensions, ...SessionReplayExtensions },
    person_profiles: 'always', // one page per visitor, with everything they did over all their visits
    capture_heatmaps: true,
    capture_performance: { web_vitals: true, network_timing: false },
    disable_surveys: true,
    advanced_disable_feature_flags: true,
    session_recording: {
      maskAllInputs: true,
      // Never the contents of requests, whatever the project's settings say: the contact form's message is one.
      recordBody: false, recordHeaders: false,
      // Lighter while scrolling, with the same recording: a batch is still compressed as a whole when it is sent, and
      // the stylesheets are read in idle moments instead of all in the first picture of the page.
      compress_events: false, inlineStylesheetBudgetRules: 1, captureJsonLd: false,
    },
    before_send: onlyVisitors,
  });
  // Otherwise the recorder waits for a first move or click before it sends anything, and someone who only looks is lost.
  posthog.startSessionRecording({ sampling: true });
  if (mine) posthog.setInternalOrTestUser();
  // Any option makes PostHog send at once instead of with its next batch, and such a request is lost when the tab closes.
  connect((name, props, at) => { posthog.capture(name, { ...props }, at && { timestamp: at }); });
  watchScrolling();
}
