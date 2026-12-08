// Project cover art: the Remotion "system plates" rendered by
// `npm run plates` (scripts/render-project-plates.mjs) into public/projects/plates.
// Each plate is drawn from the project's architecture in lib/narration.ts, so
// it illustrates the real system instead of an invented screenshot.
import plates from './plates.json';
import { architectures } from './narration';
import { projects } from './content';
import { stories } from '../remotion/stories';
import { palettes } from '../remotion/palettes';

type PlateEntry = { hash: string; widths: number[]; video: string | null };
const manifest = plates as Record<string, PlateEntry>;

export type ProjectPlate = { widths: number[]; video: string | null; background: string; alt: string };

/** The plate for a project, or undefined if it has not been rendered yet. */
export function projectPlate(id: string): ProjectPlate | undefined {
  const entry = manifest[id], story = stories[id], arch = architectures[id];
  if (!entry || !story || !arch) return undefined;
  const label = (node: string) => node === story.focal && story.focalOverride ? story.focalOverride.label : arch.nodes.find(item => item.id === node)?.label;
  const before = story.nodes.filter(node => node.at[0] < .5).map(node => label(node.id));
  const after = story.nodes.filter(node => node.at[0] > .5).map(node => label(node.id));
  const name = projects.find(project => project.id === id)?.name ?? id;
  return {
    widths: entry.widths,
    video: entry.video,
    background: palettes[id]?.bg ?? '#0f2233',
    alt: `Illustration of the ${name} architecture: ${before.join(' and ')} lead to ${label(story.focal)}, which feeds ${after.join(' and ')}.`,
  };
}

export const plateSrc = (id: string, width: number, format: 'avif' | 'webp' = 'webp') => `/projects/plates/${id}-${width}.${format}`;
