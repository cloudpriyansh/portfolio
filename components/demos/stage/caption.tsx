// The caption bar's frame. The loading skeleton (demo-launcher.tsx, page bundle: keep this tiny) draws the same
// frame, so the page keeps its height when the stage mounts. The bar sits on the drawing sheet, outside the app,
// so it uses the site's paper and ink, not the app's colour.
import type { ReactNode } from 'react';

/** Phones: head, line, progress, then the buttons on a row of their own. Wider: the buttons share the head row. */
export const BAR = "mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2.5 rounded-[14px] border border-solid border-line bg-surface px-4 py-3 text-ink shadow-[0_18px_40px_-34px_color-mix(in_srgb,var(--ink)_60%,transparent)] [grid-template-areas:'head_head'_'text_text'_'bar_bar'_'tools_tools'] sm:px-5 sm:[grid-template-areas:'head_tools'_'text_text'_'bar_bar']";
export const HEAD = 'flex min-h-9 min-w-0 items-center gap-3 [grid-area:head]';
export const TOOLS = 'flex min-h-9 shrink-0 items-center gap-2 [grid-area:tools] sm:justify-end';
export const TEXT = 'grid min-h-[3em] text-[13.5px] leading-[1.5] [grid-area:text] sm:text-[15px]';
export const PROGRESS = 'flex gap-1 [grid-area:bar]';
export const COUNTER = 'font-mono text-[11px] font-semibold tabular-nums text-accent';

/** Every line the bar can show, invisible and stacked in one cell: the bar is as tall as its longest line from
 *  the start, so it neither grows when the stage mounts nor jumps between chapters. */
export function CaptionStack({ lines, children }: { lines: string[]; children?: ReactNode }) {
  return <div className={TEXT}>
    {lines.map((line, i) => <span key={i} aria-hidden="true" className="invisible [grid-area:1/1]">{line}</span>)}
    {children}
  </div>;
}
