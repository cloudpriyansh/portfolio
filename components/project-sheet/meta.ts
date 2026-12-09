import { projects, type Project } from '@/lib/content';
import { plateSrc, projectPlate } from '@/lib/project-art';

/**
 * Project pages are numbered drawings in one set: "No. 07" of 12, with figures "Fig. 07.1", "Fig. 07.2"…
 * ("Sheet" is kept for the five home page sections.)
 */
export const pad = (n: number) => String(n).padStart(2, '0');

/** Short names for the header's "No. 07 / 12 · Name" line, where the full name would not fit. */
const SHORT: Record<string, string> = {
  'hotel-social-n8n': 'Hotel Social',
  'workforce-engine': 'AI Workforce',
  'epulse-discovery': 'EPulse Events',
  'trading-engine': 'Trading Engine',
  'wrap-quote-agent': 'Vehicle Wrap',
  'social-autonomous-n8n': 'Social Inbox',
};
export const shortName = (project: Project) => SHORT[project.id] ?? project.name;

export type Numbered = { project: Project; no: string; index: number };
export function numbered(slug: string): { current: Numbered; prev: Numbered; next: Numbered; of: string } | null {
  const index = projects.findIndex(project => project.id === slug);
  if (index < 0) return null;
  const at = (i: number): Numbered => { const k = (i + projects.length) % projects.length; return { project: projects[k], no: pad(k + 1), index: k }; };
  return { current: at(index), prev: at(index - 1), next: at(index + 1), of: pad(projects.length) };
}

/** The hero plate's `sizes`: the plate cell is ~1.62 / 2.62 of the container, the full width once stacked. */
export const HERO_SIZES = '(max-width: 900px) 94vw, (max-width: 1100px) 52vw, 760px';

/** What a link needs to fetch and decode a project's hero plate before navigating to it. */
export type PlateWarm = { src: string; srcSet: string; avif: string; sizes: string };
export function heroWarm(slug: string): PlateWarm | undefined {
  const plate = projectPlate(slug);
  if (!plate) return undefined;
  const set = (format: 'avif' | 'webp') => plate.widths.map(width => `${plateSrc(slug, width, format)} ${width}w`).join(', ');
  return { src: plateSrc(slug, 800), srcSet: set('webp'), avif: set('avif'), sizes: HERO_SIZES };
}

/** A sentence with its last word set in the accent serif, as the home title block draws "Drafted, then built." */
export function lastWordSerif(text: string) {
  const words = text.replace(/[.!?]+$/, '').split(' ');
  const last = words.pop();
  return { lead: words.join(' '), last: `${last}.` };
}
