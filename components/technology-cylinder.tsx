'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useRef, useState, type CSSProperties } from 'react';
import { TechnologyMark } from './technology';
import styles from './technology-cylinder.module.css';

const tools = [
  { slug: 'react', name: 'React', use: 'Building interactive interfaces from reusable components.', color: '#53bfdc' },
  { slug: 'nextdotjs', name: 'Next.js', use: 'Rendering fast pages and connecting them to server-side data.', color: 'var(--ink)' },
  { slug: 'typescript', name: 'TypeScript', use: 'Keeping types consistent across the interface and API.', color: '#458ed1' },
  { slug: 'nodedotjs', name: 'Node.js', use: 'Running the services behind web products and automations.', color: '#68a84e' },
  { slug: 'nestjs', name: 'NestJS', use: 'Organizing backend services into modules and microservices.', color: '#e55676' },
  { slug: 'redis', name: 'Redis', use: 'Caching frequently requested data close to the application.', color: '#dc6257' },
  { slug: 'mongodb', name: 'MongoDB', use: 'Storing application data as flexible documents.', color: '#49a766' },
  { slug: 'postgresql', name: 'PostgreSQL', use: 'Modeling relational data and querying it with SQL.', color: '#568ebc' },
  { slug: 'python', name: 'Python', use: 'Building retrieval pipelines, agent tools, and data workflows.', color: '#d5ae53' },
  { slug: 'docker', name: 'Docker', use: 'Packaging services into reproducible deployment environments.', color: '#3ba2d5' },
];

export function TechnologyCylinder() {
  const [step, setStep] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const count = tools.length;
  const current = tools[((step % count) + count) % count];
  const turn = (direction: number) => setStep(previous => previous + direction);

  return <section id="technology-stack" className={`container ${styles.panel}`} aria-label="Explore the technology stack">
    <div className={styles.caption}>
      <span className="eyebrow">Inside the toolkit</span>
      <div aria-live="polite" aria-atomic="true"><h3>{current.name}</h3><p>{current.use}</p></div>
      <div className={styles.controls}>
        <button type="button" onClick={() => turn(-1)} aria-label="Previous technology"><ArrowLeft/></button>
        <button type="button" onClick={() => turn(1)} aria-label="Next technology"><ArrowRight/></button>
      </div>
    </div>
    <div className={styles.scene}
      onTouchStart={event => { const first = event.touches[0]; touch.current = event.touches.length === 1 ? { x: first.clientX, y: first.clientY } : null; }}
      onTouchCancel={() => { touch.current = null; }}
      onTouchEnd={event => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const dx = event.changedTouches[0].clientX - start.x;
        const dy = event.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
      }}>
      <ul className={styles.drum} aria-label="Technologies" style={{ '--turn': `${-step * 360 / count}deg`, '--radius-ratio': 1 / (2 * Math.tan(Math.PI / count)) } as CSSProperties}>
        {tools.map((tool, i) => <li key={tool.slug} className={styles.face} style={{ '--angle': `${i * 360 / count}deg`, '--tint': tool.color } as CSSProperties}>
          <TechnologyMark slug={tool.slug}/><span>{tool.name}</span>
        </li>)}
      </ul>
    </div>
  </section>;
}
