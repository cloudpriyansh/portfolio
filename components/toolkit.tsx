import { ArrowDown, Braces, Server, Sparkles, Database } from 'lucide-react';
import type { CSSProperties } from 'react';
import { skillGroups } from '@/lib/content';
import { TechnologyCylinder } from './technology-cylinder';
import { TechnologyMark } from './technology';
import styles from './profile-sections.module.css';
const icons = [Braces, Server, Sparkles, Database];
const logos = [['react','nextdotjs','typescript'],['nodedotjs','nestjs','python'],['python'],['redis','postgresql','docker']];
export function Toolkit() {
  return <><section id="toolkit" className={`section container ${styles.stack}`} aria-labelledby="skills-title">
    <header className={styles.stackIntro}><div className="eyebrow">03 / MY TOOLKIT</div><h2 id="skills-title"><b className="stack-line">The whole stack.</b><br/><span className="stack-line">One builder.</span></h2><p>From what you see to everything that makes it work.</p><a href="#skill-frontend">Explore the layers <ArrowDown size={16}/></a>
      <div className={styles.model} aria-hidden="true">
        <div className={styles.assembly}>
          {icons.map((Icon, index) => <div key={index} className={styles.plate}
            style={{ '--level': 1.5 - index } as CSSProperties}><Icon size={44} strokeWidth={1.4}/></div>)}
        </div>
      </div>
    </header>
    <div className={styles.layers}>{skillGroups.map((group,i)=>{const Icon=icons[i];return <article className={styles.layer} key={group.id} aria-labelledby={`skill-${group.id}`} data-reveal="rise">
      <div className={styles.layerTop}><span>0{i+1} / {group.label}</span><Icon size={24} strokeWidth={1.3}/></div>
      <h3 id={`skill-${group.id}`}>{group.title}</h3><p>{group.description}</p>
      <div className={styles.layerTools}><div className={styles.logos} aria-hidden="true">{logos[i].map(slug=><TechnologyMark key={slug} slug={slug}/>)}</div><ul aria-label={`${group.label} technologies`}>{group.items.map(item=><li key={item}>{item}</li>)}</ul></div>
    </article>})}</div>
  </section><TechnologyCylinder/></>;
}
