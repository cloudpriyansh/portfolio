import { Braces, Server, Sparkles, Database } from 'lucide-react';
import type { CSSProperties } from 'react';
import { skillGroups } from '@/lib/content';
import { SheetHead } from './sheet-head';
import { TechnologyMark } from './technology';
import styles from './profile-sections.module.css';

const icons = [Braces, Server, Sparkles, Database];
/** The three core tools of each layer carry their mark (Simple Icons, public/tech). */
const marks: Record<string, string> = {
  React: 'react', 'Next.js': 'nextdotjs', TypeScript: 'typescript',
  'Node.js': 'nodedotjs', NestJS: 'nestjs', Python: 'python',
  LangGraph: 'langgraph', LangChain: 'langchain', CrewAI: 'crewai',
  Redis: 'redis', PostgreSQL: 'postgresql', Docker: 'docker',
};
const withMarksFirst = (items: string[]) => [...items.filter(item => marks[item]), ...items.filter(item => !marks[item])];
const parts = skillGroups.flatMap(group => group.items.map(name => ({ name, layer: group.id })));
const pad = (n: number) => String(n).padStart(2, '0');

/* One isometric plate: top face, front edge and the layer's icon laid on the face. */
const TOP = 'M70 0 140 40.4 70 80.8 0 40.4Z';
const EDGE = 'M0 40.4 70 80.8 140 40.4V48.4L70 88.8 0 48.4Z';
/** Each layer's part numbers in the parts list, e.g. "P-07 to P-15". */
const range = (id: string) => { const at = parts.flatMap((part, i) => part.layer === id ? [i + 1] : []); return `Parts P-${pad(at[0])} to P-${pad(at[at.length - 1])}`; };

/**
 * Sheet 03, the page's one night sheet. The four layers wait as an exploded pile of blueprint plates; scrolling deals
 * them into a row, then turns them over in reading order to their text and tools (CSS view timeline, module "Toolkit").
 * Narrow or short screens keep a plain list in which each card turns as it arrives; without scroll timelines, with
 * reduced motion or while paused, the four faces simply stand open.
 */
export function Toolkit() {
  return <section id="toolkit" className={`night ${styles.stack} defer-render`} aria-labelledby="skills-title">
    <span className={styles.nightSheet} aria-hidden="true"/>
    {/* The margin pen again, in the night sheet's own ink (globals.css "Ink pen"). */}
    <div className="ink-pen" style={{ top: 0, height: '100%' }} aria-hidden="true"><span className="ink-pen-track"/><span className="ink-pen-line"/><span className="ink-pen-tip"><span/></span></div>
    <div className="container">
      <SheetHead title="ASSEMBLY · 4 LAYERS"/>
      <div className={styles.deck} data-deck><div className={styles.stage} data-deck-stage>
        <header className={styles.stackHead}>
          <div><div className="eyebrow">03 / MY TOOLKIT</div><h2 id="skills-title">The whole stack. <span className="accent-serif">One builder.</span></h2></div>
          <p>From what you see to everything that makes it work.</p>
        </header>
        <div className={styles.cards}>{skillGroups.map((group, i) => {
          const Icon = icons[i];
          return <div className={styles.slot} key={group.id} style={{ '--i': i } as CSSProperties}><div className={styles.flip}>
            <article className={styles.face} data-layer={group.id} aria-labelledby={`skill-${group.id}`}>
              <div className={styles.tag}><span>L{i + 1} · {group.label}</span><Icon size={20} strokeWidth={1.4} aria-hidden="true"/></div>
              <h3 id={`skill-${group.id}`}>{group.title}</h3><p>{group.description}</p>
              <span className={styles.partNo} aria-hidden="true">{range(group.id)}</span>
              <ul className={styles.chips} aria-label={`${group.label} technologies`}>{withMarksFirst(group.items).map(item => <li key={item}>{marks[item] && <TechnologyMark slug={marks[item]}/>}{item}</li>)}</ul>
            </article>
            <div className={styles.back} aria-hidden="true"><div>
              <svg viewBox="-1 -1 142 91"><path d={EDGE}/><path d={TOP}/><g transform="translate(70 40.4) matrix(.866 .5 -.866 .5 0 0) translate(-18 -18)"><Icon size={36} strokeWidth={1.3}/></g></svg>
              <div className={styles.cap}><b>L{i + 1}</b><span>{group.label.replace('infrastructure', 'infra')}</span><span>{i + 1}/4</span></div>
            </div></div>
          </div></div>;
        })}</div>
      </div></div>
    </div>
    {/* Parts list: every tool once, looping slowly. Hovering pauses it. */}
    <div className={styles.parts} aria-hidden="true"><div className={styles.partsTrack}>{[0, 1].map(copy => <ul key={copy}>{parts.map((part, index) => <li key={part.name}><span>P-{pad(index + 1)}</span>{part.name}</li>)}</ul>)}</div></div>
  </section>;
}
