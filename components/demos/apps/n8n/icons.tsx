// Node icons, ported from the owner's n8n explorer (components/NodeIcon.tsx):
// brand marks arrive as SVG paths resolved at build time from simple-icons,
// core nodes use lucide glyphs, everything else a monogram.
import { Box, Braces, Bot, Calculator, Code, Globe, Hourglass, Layers, Lightbulb, Link, PenLine, Repeat, Route, Signpost, Split, Webhook, Workflow, type LucideIcon } from 'lucide-react';
import type { WfIcon } from './types';

const LUCIDE: Record<string, LucideIcon> = {
  webhook: Webhook, globe: Globe, code: Code, 'pen-line': PenLine, signpost: Signpost, route: Route, bot: Bot, link: Link,
  lightbulb: Lightbulb, workflow: Workflow, calculator: Calculator, braces: Braces, repeat: Repeat, split: Split, layers: Layers,
  hourglass: Hourglass, box: Box,
};

export function NodeIcon({ icon, size = 40 }: { icon?: WfIcon; size?: number }) {
  if (!icon) return null;
  if (icon.p) return <svg viewBox="0 0 24 24" width={size} height={size} fill={icon.c} aria-hidden="true"><path d={icon.p}/></svg>;
  if (icon.l) {
    const Glyph = LUCIDE[icon.l] ?? Box;
    return <Glyph width={size} height={size} color={icon.c} strokeWidth={1.75} aria-hidden="true"/>;
  }
  return <span aria-hidden="true" className="inline-grid shrink-0 place-items-center rounded-[22%] font-bold tracking-tight"
    style={{ width: size, height: size, fontSize: size * (icon.m!.length > 1 ? .4 : .62), color: icon.c, background: `color-mix(in srgb, ${icon.c} 12%, transparent)`, boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${icon.c} 40%, transparent)` }}>{icon.m}</span>;
}

/** n8n's logo mark (simple-icons path, embedded so the runtime needs no icon package). */
export function N8nMark({ size = 22 }: { size?: number }) {
  return <svg viewBox="0 0 24 24" width={size} height={size} fill="#EA4B71" aria-hidden="true"><path d={N8N_PATH}/></svg>;
}

// simple-icons "n8n" path, copied at build time.
const N8N_PATH = "M4.8 16.8c.45 0 .6-.15.6-.6V15c0-1.8.6-2.4 2.4-2.4H9c1.8 0 2.4.6 2.4 2.4v1.2c0 .45.15.6.6.6s.6-.15.6-.6V15c0-1.8.6-2.4 2.4-2.4h1.2c1.8 0 2.4.6 2.4 2.4v1.2c0 .45.15.6.6.6s.6-.15.6-.6V15c0-1.8.6-2.4 2.4-2.4h1.2c.45 0 .6-.15.6-.6s-.15-.6-.6-.6h-1.2c-1.8 0-2.4-.6-2.4-2.4V7.8c0-.45-.15-.6-.6-.6s-.6.15-.6.6V9c0 1.8-.6 2.4-2.4 2.4H15c-1.8 0-2.4-.6-2.4-2.4V7.8c0-.45-.15-.6-.6-.6s-.6.15-.6.6V9c0 1.8-.6 2.4-2.4 2.4H7.8c-1.8 0-2.4-.6-2.4-2.4V7.8c0-.45-.15-.6-.6-.6s-.6.15-.6.6V9c0 1.8-.6 2.4-2.4 2.4H.6c-.45 0-.6.15-.6.6s.15.6.6.6h1.2c1.8 0 2.4.6 2.4 2.4v1.2c0 .45.15.6.6.6";
