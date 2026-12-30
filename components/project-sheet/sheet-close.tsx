import type { CSSProperties, ReactNode } from 'react';
import { projects } from '@/lib/content';
import { plateSrc, projectPlate } from '@/lib/project-art';
import { fallbackPalette, palettes } from '@/remotion/palettes';
import { SheetLink } from '../sheet-link';
import { heroWarm, pad, type Numbered } from './meta';
import styles from './sheet.module.css';

type Props = { current: Numbered; prev: Numbered; next: Numbered; of: string };

/**
 * The sheet close: the set's index (this drawing inked; the next one's rule fills as the close scrolls in),
 * the previous drawing, and the next one as a large cell with its plate pinned on a grid inside crop marks.
 * As the close enters the plate rises and a circle opens from behind it, until the cell stands in the next
 * project's own dark colours (remotion/palettes.ts). Following the link morphs the plate into the next hero
 * (components/sheet-link.tsx), as a home card's cover does.
 */
export function SheetClose({ current, prev, next, of }: Props) {
  const plate = projectPlate(next.project.id);
  const sizes = '(max-width: 900px) 92vw, 460px';
  const set = (format: 'avif' | 'webp') => plate?.widths.filter(width => width <= 1280).map(width => `${plateSrc(next.project.id, width, format)} ${width}w`).join(', ');
  const { bg, glow, accent, hot } = palettes[next.project.id] ?? fallbackPalette;
  // The cell is drawn twice, on paper and on the dark sheet inside the circle, so every letter keeps its contrast
  // wherever the circle's edge stands. Only the paper copy is read out; the plate exists once, above both.
  const face = (art: ReactNode) => <>
    <span className={styles.nextText}>
      <span>
        <span className={styles.cellLabel}>Next · <i>No. {next.no} / {of}</i> · {next.project.category}</span>
        <span className={styles.nextName}>{next.project.name}<span className="accent">.</span></span>
        <span className={styles.nextTag}>{next.project.title}</span>
      </span>
      <span className={styles.go}><span className={styles.goDisc} aria-hidden="true">→</span>Turn to No. {next.no}</span>
    </span>
    {plate && <span className={styles.nextPlate} aria-hidden="true">
      <span className={styles.plateLabel}>Fig. {next.no}.1</span>
      <span className={styles.frame}>{art}</span>
    </span>}
  </>;
  return <nav className={styles.close} aria-label="Projects in this set">
    <ol className={styles.index}>
      {projects.map((project, k) => {
        const no = pad(k + 1);
        const body = <><span className={styles.tick} aria-hidden="true"><span/></span><span>{no}</span></>;
        return <li key={project.id}>
          {k === current.index
            ? <span className={styles.current} aria-current="page" title={project.name}><span className="sr-only">No. </span>{body}<span className="sr-only">: {project.name}</span></span>
            : <SheetLink slug={project.id} from="index" className={k === next.index ? styles.isNext : undefined} title={project.name}><span className="sr-only">No. </span>{body}<span className="sr-only">: {project.name}</span></SheetLink>}
        </li>;
      })}
    </ol>
    <div className={styles.pair}>
      <SheetLink slug={prev.project.id} from="previous" warm={heroWarm(prev.project.id)} className={styles.prev}>
        <span className={styles.cellLabel}><span aria-hidden="true">←</span>No. <i>{prev.no}</i> · Previous</span>
        <span className={styles.prevName}>{prev.project.name}</span>
      </SheetLink>
      <SheetLink slug={next.project.id} from="next" warm={heroWarm(next.project.id)} className={styles.next}
        style={{ '--p-bg': bg, '--p-glow': glow, '--p-accent': accent, '--p-hot': hot } as CSSProperties}>
        {face(plate && <picture>
          <source type="image/avif" srcSet={set('avif')} sizes={sizes}/>
          <img data-next-plate src={plateSrc(next.project.id, 800)} srcSet={set('webp')} sizes={sizes} width={1280} height={800}
            alt="" loading="lazy" decoding="async" style={{ background: plate.background }}/>
        </picture>)}
        <span className={styles.rim} aria-hidden="true"/>
        <span className={styles.open} aria-hidden="true">{face(<span className={styles.gap}/>)}</span>
      </SheetLink>
    </div>
  </nav>;
}
