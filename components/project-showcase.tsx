import { ArrowUpRight } from 'lucide-react';
import { projects } from '@/lib/content';
import { plateOutline } from '@/lib/plate-geometry';
import { previews } from '@/remotion/previews';
import { ProjectLink } from './project-link';
import { ProjectScroll } from './project-scroll';
import { ProjectVisual } from './project-visual';
import { RailScroll } from './rail-scroll';
import styles from './project-showcase.module.css';

// The narrated home tour walks through the first three (lib/narration.ts), so
// they lead as full scenes; every other project follows in the rail.
const FEATURED = 3;
const pad = (value: number) => String(value).padStart(2, '0');
const TOTAL = pad(projects.length);

/** The cover's main boxes, drawn in ink before the plate develops beneath them. */
function PlateOutline({ id }: { id: string }) {
  const paths = plateOutline(id);
  if (!paths) return null;
  // On phones interface plates crop to 4:3 from their left edge; the outline follows (lib/plate-geometry.ts).
  return <svg className={styles.outline} viewBox="0 0 1280 800" preserveAspectRatio={previews[id] ? 'xMinYMid slice' : 'xMidYMid meet'} aria-hidden="true" focusable="false">
    {paths.map(d => <path key={d} d={d} pathLength={1}/>)}
  </svg>;
}

/** The rail meter's scale: one tick per project. */
const Ticks = ({ className }: { className: string }) =>
  <span className={className}>{projects.map(project => <i key={project.id}/>)}</span>;

export function ProjectShowcase() {
  const featured = projects.slice(0, FEATURED), more = projects.slice(FEATURED);
  return <>
    <ProjectScroll>
      {featured.map((project, index) =>
        <article id={project.id} key={project.id} className={styles.step} data-project-step aria-labelledby={`${project.id}-title`}
          style={{ '--i': index, '--rest': featured.length - 1 - index } as React.CSSProperties}>
          {/* The lamp tilts the whole sheet (tab and border included), so the card never overhangs it. */}
          <div className={styles.sheet} data-project-card data-lamp-frame>
            {/* The cross-page pen hooks onto [data-ink-sheet]. */}
            <svg className={styles.ink} data-ink-sheet aria-hidden="true" focusable="false"><rect width="100%" height="100%" rx="20" pathLength={1}/></svg>
            <div className={styles.tab} data-sheet-tab={index} aria-hidden="true" title={`Back to ${project.name}`}>
              <span>No. {pad(index + 1)}</span><b>{project.name}</b><span>{project.category}</span>
            </div>
            <ProjectLink slug={project.id} className={`${styles.card} project`} data-lamp aria-labelledby={`${project.id}-title ${project.id}-cta`}>
              <div className={styles.art}>
                <div className={styles.mount} data-lamp-shift>
                  <ProjectVisual id={project.id} sizes="(max-width: 760px) 120vw, (max-width: 1416px) 50vw, 680px"/>
                  <PlateOutline id={project.id}/>
                </div>
              </div>
              <div className={styles.body}>
                <h3 id={`${project.id}-title`} data-project-name>{project.name}</h3>
                <p className={styles.description}>{project.description}</p>
                <ul className="tech-tags" aria-label="Technologies">{project.technologies.map(tech => <li key={tech}>{tech}</li>)}</ul>
                {project.caseStudy?.role && <p className={styles.role}><span>My part</span>{project.caseStudy.role.match(/^[^.]+./)?.[0]}</p>}
                <div className={styles.cta}><span id={`${project.id}-cta`}>Explore project</span><span className={styles.arrow}><ArrowUpRight size={22}/></span></div>
              </div>
              <span className={styles.lampClip} aria-hidden="true"><span className={styles.lamp} data-lamp-light/></span>
            </ProjectLink>
            <span className={styles.grid} data-sheet-grid aria-hidden="true"/>
            <span className={styles.shade} aria-hidden="true"/>
          </div>
        </article>
      )}
    </ProjectScroll>

    <RailScroll count={more.length} first={FEATURED + 1} total={projects.length} ticks={<Ticks className={styles.ticks}/>}>{more.map((project, index) => {
      // Each sheet turns flat as the focus passes it: its scroll range spans the neighbours' centres. The last one plays
      // only the first half, so it leaves the screen flat and in full colour.
      const step = 100 / Math.max(1, more.length - 1);
      return <li id={project.id} key={project.id} className={styles.railItem} data-project-step data-rail-item
        style={{ '--r0': `${((index - 1) * step).toFixed(2)}%`, '--r1': `${Math.min(100, (index + 1) * step).toFixed(2)}%`, ...(index === more.length - 1 && { '--n': .5 }) } as React.CSSProperties}>
        <ProjectLink slug={project.id} className={`${styles.railCard} project`} data-lamp aria-labelledby={`${project.id}-title`}>
          <div className={styles.railArt}>
            <div className={styles.railMount} data-lamp-shift>
              <ProjectVisual id={project.id} motion="rail" sizes="(max-width: 760px) 94vw, (max-width: 1100px) 60vw, 560px"/>
            </div>
            <span className={styles.veil} aria-hidden="true"/>
          </div>
          <div className={styles.railBody}>
            <div className={styles.meta}><span>{project.category}</span><span className={styles.number}>{pad(index + FEATURED + 1)}<span> / {TOTAL}</span></span></div>
            <h3 id={`${project.id}-title`} data-project-name>{project.name}</h3>
            <p className={styles.railDesc}>{project.description}</p>
            <span className={styles.railCta} aria-hidden="true">Explore <ArrowUpRight size={17}/></span>
          </div>
          <span className={styles.lampClip} aria-hidden="true"><span className={styles.lamp} data-lamp-light/></span>
        </ProjectLink>
        {/* The name wraps away (and the number stays) when the line is too short for it. */}
        <div className={styles.dim} aria-hidden="true"><span><b>No. {pad(index + FEATURED + 1)}</b><i>· {project.name}</i></span></div>
      </li>;
    })}</RailScroll>
  </>;
}
