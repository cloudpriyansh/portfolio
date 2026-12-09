// Project cover art rendered by `npm run plates` (scripts/render-project-plates.mjs)
// into public/projects/plates. Interface and n8n projects show a captured frame of
// their own live preview (sample data, remotion/previews.ts); the backend projects
// show a system plate drawn from their architecture in lib/narration.ts.
import plates from './plates.json';
import { architectures } from './narration';
import { projects } from './content';
import { stories } from '../remotion/stories';
import { palettes } from '../remotion/palettes';
import { previews } from '../remotion/previews';

type PlateEntry = { hash: string; widths: number[]; video: string | null };
const manifest = plates as Record<string, PlateEntry>;

export type ProjectPlate = { hash: string; widths: number[]; video: string | null; background: string; alt: string };

/** The plate for a project, or undefined if it has not been rendered yet. */
export function projectPlate(id: string): ProjectPlate | undefined {
  const entry = manifest[id], story = stories[id], arch = architectures[id];
  if (!entry) return undefined;
  const base = { hash: entry.hash, widths: entry.widths, video: entry.video, background: palettes[id]?.bg ?? '#0f2233' };
  if (previews[id]) return { ...base, alt: previews[id].alt };
  if (!story || !arch) return undefined;
  const label = (node: string) => node === story.focal && story.focalOverride ? story.focalOverride.label : arch.nodes.find(item => item.id === node)?.label;
  const before = story.nodes.filter(node => node.at[0] < .5).map(node => label(node.id));
  const after = story.nodes.filter(node => node.at[0] > .5).map(node => label(node.id));
  const name = projects.find(project => project.id === id)?.name ?? id;
  return {
    ...base,
    alt: `Illustration of the ${name} architecture: ${before.join(' and ')} lead to ${label(story.focal)}, which feeds ${after.join(' and ')}.`,
  };
}

export const plateSrc = (id: string, width: number, format: 'avif' | 'webp' = 'webp') => `/projects/plates/${id}-${width}.${format}`;
