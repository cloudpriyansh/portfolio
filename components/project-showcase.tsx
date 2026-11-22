import { ArrowUpRight } from 'lucide-react';
import { projects } from '@/lib/content';
import { ProjectLink } from './project-link';
import { ProjectScroll } from './project-scroll';
import { ProjectVisual } from './project-visual';
import styles from './project-showcase.module.css';

export function ProjectShowcase() {
  return <ProjectScroll>{projects.map((project, index) =>
    <article id={project.id} key={project.id} className={styles.step} data-project-step aria-labelledby={`${project.id}-title`}>
      <ProjectLink slug={project.id} className={`${styles.card} project`} data-project-card aria-labelledby={`${project.id}-title ${project.id}-cta`}>
        <div data-cover-art className={styles.art}>
          <ProjectVisual id={project.id} sizes="(max-width: 760px) 95vw, (max-width: 1416px) 56vw, 750px"/>
        </div>
        <div className={styles.body}>
          <div className={styles.meta}><span>{project.category}</span><span className={styles.number}>{String(index + 1).padStart(2, '0')}<span> / {String(projects.length).padStart(2, '0')}</span></span></div>
          <h3 id={`${project.id}-title`}>{project.name}</h3>
          <p className={styles.title}>{project.title}</p>
          <p className={styles.description}>{project.description}</p>
          <ul className="tech-tags" aria-label="Technologies">{project.technologies.map(tech => <li key={tech}>{tech}</li>)}</ul>
          <div className={styles.cta}><span id={`${project.id}-cta`}>Explore project</span><span className={styles.arrow}><ArrowUpRight size={22}/></span></div>
        </div>
      </ProjectLink>
    </article>
  )}</ProjectScroll>;
}
