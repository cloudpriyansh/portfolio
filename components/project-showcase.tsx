import './studio/details.css';
import { projects } from '@/lib/content';
import plates from '@/lib/plates.json';
import { catalog } from '@/lib/scenes';
import { program } from './studio/film/sequence';
import { Work } from './studio/work';
import './studio/work.css';

export function ProjectShowcase() {
  const items = program(catalog(projects, plates));
  return (
    <section id="work" aria-label="Selected work">
      <Work items={items} />
      <noscript>
        {items.map((p) => (
          <p key={p.id}>
            <a href={'/projects/' + p.id + '/'}>{p.name}</a>
          </p>
        ))}
      </noscript>
    </section>
  );
}
