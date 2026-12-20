import { ArrowDown, Braces, Server, Sparkles, Database } from 'lucide-react';
import type { CSSProperties } from 'react';
import { SkillList } from './studio/skill';
import { projects,skillGroups } from '@/lib/content';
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

/* One isometric plate: top face, front edge and the layer's icon laid on the face, toward its front corner so the plate above (46px up) never covers it. */
const TOP = 'M70 0 140 40.4 70 80.8 0 40.4Z';
const EDGE = 'M0 40.4 70 80.8 140 40.4V48.4L70 88.8 0 48.4Z';

const search:Record<string,string[]>={'NestJS microservices':['NestJS'],'Stripe payments':['Stripe'],'n8n workflows':['n8n'],'Vector databases':['Qdrant','Vector search','Supabase vector store'],'RAG pipelines':['Vector search','Supabase vector store'],'Multi-agent architecture':['LangGraph','LangChain'],'AI agents':['LangGraph','LangChain','Retell AI'],'Agent orchestration':['LangGraph','LangChain']};
function examples(label:string){
  const tags=search[label]||[label];
  return {label,matches:projects.filter(p=>p.technologies.some(tech=>tags.includes(tech))).map(({id,name})=>({id,name}))};
}
export function Toolkit() {
  return <section id="toolkit" className={`section container ${styles.stack} defer-render`} aria-labelledby="skills-title">
    <SheetHead title="ASSEMBLY · 4 LAYERS"/>
    <div className={styles.stackBody}><header className={styles.stackIntro}>
      <div className="eyebrow" data-reveal>03 / MY TOOLKIT</div>
      <h2 id="skills-title">The whole stack.<br/><span className="accent-serif">One builder.</span></h2>
      <p data-reveal>Choose a tool to see where I used it.</p>
      <a className="draw-link" data-reveal href="#skill-frontend" style={{ '--nx': '0px', '--ny': '3px' } as CSSProperties}><span>Explore the layers</span><ArrowDown size={16}/></a>
      {/* Exploded assembly drawing: plate n lifts and gets its callout while layer n is read. */}
      <div className={styles.model} data-reveal>
        {icons.map((Icon, index) => <div key={index} className={styles.part} style={{ '--c': `${(1.5 - index) * 34}px`, top: index * 46, zIndex: 4 - index } as CSSProperties}>
          <a className="part-link" href={'#skill-'+skillGroups[index].id} aria-label={'Explore '+skillGroups[index].label}/>
          <svg className={styles.plate} viewBox="-1 -1 142 91">
            <path className={styles.edge} d={EDGE}/><path className={styles.face} d={TOP}/>
            <g transform="translate(70 60) matrix(.866 .5 -.866 .5 0 0) translate(-16 -16)"><Icon size={32} strokeWidth={1.5}/></g>
          </svg>
          <svg className={styles.glow} viewBox="-1 -1 142 91"><path d={TOP}/></svg>
          <span className={styles.leader}/><span className={styles.callout}><b>L{index + 1}</b> {skillGroups[index].label}</span>
        </div>)}
      </div>
    </header>
    <div className={styles.layers}>{skillGroups.map((group, i) => {
      const Icon = icons[i];
      return <article className={styles.layer} key={group.id} data-layer={group.id} aria-labelledby={`skill-${group.id}`} data-reveal>
        <div className={styles.layerTop}><span>L{i + 1} · {group.label}</span><Icon size={24} strokeWidth={1.3}/></div>
        <h3 id={`skill-${group.id}`}>{group.title}</h3><p>{group.description}</p>
        <SkillList description={group.description} skills={withMarksFirst(group.items).map(examples)}>{withMarksFirst(group.items).map(item=>marks[item]?<TechnologyMark key={item} slug={marks[item]}/>:null)}</SkillList>
      </article>;
    })}</div></div>
    {/* Parts list: every tool once, looping slowly. Hovering pauses it and marks the layer the part belongs to. */}
    <div className={styles.parts} aria-hidden="true"><div className={styles.partsTrack}>{[0, 1].map(copy => <ul key={copy}>{parts.map((part, index) => <li key={part.name} data-layer={part.layer}><span>P-{pad(index + 1)}</span>{part.name}</li>)}</ul>)}</div></div>
  </section>;
}
