import type { ReactNode } from 'react';
import { Rotate3d } from 'lucide-react';
import type { Project } from '@/lib/content';
import styles from './cover.module.css';

export function ProjectCover({ project, children }: { project: Project; children: ReactNode }) {
  const context = project.caseStudy?.decisions[0] ?? project.details[0] ?? project.description;
  return <div className={styles.cover}>
    <input className={styles.toggle} id="flip-project-cover" type="checkbox" aria-controls="cover-notes"/>
    <label className={styles.control} htmlFor="flip-project-cover">
      <Rotate3d aria-hidden="true" size={18}/> Show engineering notes
    </label>
    <div className={styles.stage} data-cover-art>
      <div className={styles.rotor}>
        <div className={styles.front}>{children}</div>
        <section className={styles.notes} id="cover-notes" aria-label={`${project.name} engineering notes`}>
          <h2>{project.name}</h2>
          <p>{context}</p>
          <ul className="tech-tags" aria-label="Key technologies">{project.technologies.slice(0, 4).map(tool => <li key={tool}>{tool}</li>)}</ul>
        </section>
      </div>
    </div>
  </div>;
}
