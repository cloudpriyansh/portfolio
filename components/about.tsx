import { ArrowUpRight } from 'lucide-react';
import { profile } from '@/lib/content';
import { ContactLink } from './contact-link';
import { Monogram } from './monogram';
import { principleArt } from './principle-art';
import { SheetHead } from './sheet-head';
import styles from './profile-sections.module.css';

const principles = [['01', 'Think in systems', 'Understand how the pieces fit.'], ['02', 'Build for people', 'Make the complex feel intuitive.'], ['03', 'Care about the details', 'From the first interaction to delivery.']];

export function About() {
  return <section id="about" className={`${styles.about} defer-render`} aria-labelledby="about-title"><div className="container">
    <SheetHead title="THE PERSON BEHIND THE BUILD"/>
    <div className={styles.aboutGrid}>
      <aside className={styles.identity} data-reveal aria-label="Profile summary">
        <Monogram year={new Date().getFullYear()}/>
        <div className={styles.idName}><p>Priyansh Dobariya</p><p>Full-Stack &amp; Applied AI Engineer</p></div>
        <dl className={styles.spec}><div><dt>Currently</dt><dd>Applied AI at Bitontree</dd></div><div><dt>Based in</dt><dd>India · Building for everywhere</dd></div></dl>
      </aside>
      <div className={styles.aboutCopy}>
        <div className="eyebrow" data-reveal>02 / ABOUT ME</div>
        <h2 id="about-title">A developer’s mind.<br/><span className="accent-serif">A builder’s instinct.</span></h2>
        <p className={styles.lead} data-pencil>I connect the interface, the systems, and the intelligence that make a product work.</p>
        <p data-reveal>I’m Priyansh. At Bitontree, I work on Applied AI. Across my projects, I also build the full stack—from React and Next.js experiences to Node.js and NestJS services, databases, and Redis caching.</p>
        <p data-reveal>I also connect Stripe payments, build NestJS microservices and n8n workflows, and deploy on AWS. For AI applications, I build RAG pipelines with embeddings and vector databases to give agents the right context.</p>
        <ContactLink how="linkedin" where="about" className={`${styles.profileLink} draw-link`} data-reveal href={profile.linkedin} target="_blank" rel="noopener noreferrer"><span>More about me on LinkedIn</span><ArrowUpRight size={18}/></ContactLink>
      </div>
    </div>
    <div className={styles.principles}>{principles.map(([n, t, d], i) => { const Art = principleArt[i]; return <div key={n} data-reveal><Art/><span>{n}</span><div><h3>{t}</h3><p>{d}</p></div></div>; })}</div>
  </div></section>;
}
