import { ArrowUpRight } from 'lucide-react';
import { projects } from '@/lib/content';
import { ProjectLink } from './project-link';
import { ProjectScroll } from './project-scroll';
import { ProjectVisual } from './project-visual';
import { RailScroll } from './rail-scroll';
import styles from './project-showcase.module.css';

// The narrated home tour walks through the first three (lib/narration.ts), so
// they lead as full scenes; every other project follows in the rail.
const FEATURED = 3;
const pad = (value: number) => String(value).padStart(2, '0');

export function ProjectShowcase() {
  const featured = projects.slice(0, FEATURED), more = projects.slice(FEATURED);
  return <>
    <ProjectScroll>{featured.map((project, index) =>
      <article id={project.id} key={project.id} className={styles.step} data-project-step aria-labelledby={`${project.id}-title`}>
        <ProjectLink slug={project.id} className={`${styles.card} project`} data-project-card aria-labelledby={`${project.id}-title ${project.id}-cta`}>
          <div data-cover-art className={styles.art}>
            <ProjectVisual id={project.id} sizes="(max-width: 760px) 95vw, (max-width: 1416px) 56vw, 750px"/>
          </div>
          <div className={styles.body}>
            <div className={styles.meta}><span>{project.category}</span><span className={styles.number}>{pad(index + 1)}<span> / {pad(projects.length)}</span></span></div>
            <h3 id={`${project.id}-title`}>{project.name}</h3>
            <p className={styles.title}>{project.title}</p>
            <p className={styles.description}>{project.description}</p>
            <ul className="tech-tags" aria-label="Technologies">{project.technologies.map(tech => <li key={tech}>{tech}</li>)}</ul>
            <div className={styles.cta}><span id={`${project.id}-cta`}>Explore project</span><span className={styles.arrow}><ArrowUpRight size={22}/></span></div>
          </div>
        </ProjectLink>
      </article>
    )}</ProjectScroll>

    <RailScroll count={more.length} first={FEATURED + 1} total={projects.length}>{more.map((project, index) =>
      <li id={project.id} key={project.id} className={styles.railItem} data-project-step data-rail-item>
        <ProjectLink slug={project.id} className={`${styles.railCard} project`} aria-labelledby={`${project.id}-title`}>
          <div data-cover-art className={styles.railArt}>
            <ProjectVisual id={project.id} motion="hover" sizes="(max-width: 760px) 84vw, (max-width: 1100px) 60vw, 600px"/>
          </div>
          <div className={styles.railBody}>
            <div className={styles.meta}><span>{project.category}</span><span className={styles.number}>{pad(index + FEATURED + 1)}</span></div>
            <h3 id={`${project.id}-title`}>{project.name}</h3>
            <p className={styles.railTitle}>{project.title}</p>
            <span className={styles.railCta} aria-hidden="true">Explore <ArrowUpRight size={17}/></span>
          </div>
        </ProjectLink>
      </li>
    )}</RailScroll>
  </>;
}
