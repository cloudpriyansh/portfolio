import { ArrowUpRight } from 'lucide-react';
import { profile } from '@/lib/content';
import Link from 'next/link';
import { SheetHead } from './sheet-head';
import { PortraitPhoto } from './hero-portrait';
import styles from './profile-sections.module.css';

const principles = [['01', 'Think in systems', 'Understand how the pieces fit.'], ['02', 'Build for people', 'Make the complex feel intuitive.'], ['03', 'Care about the details', 'From the first interaction to delivery.']];

export function About() {
  return <section id="about" className={`${styles.about} defer-render`} aria-labelledby="about-title"><div className="container">
    <SheetHead title="THE PERSON BEHIND THE BUILD"/>
    <div className={styles.aboutGrid}>
      <aside className={styles.identity} data-reveal aria-label="Profile summary">
        <figure className="proof-photo">
          <PortraitPhoto/>
          <figcaption>Ask first. Then build.</figcaption>
        </figure>
        <div className={styles.idName}><p>Priyansh Dobariya</p><p>Full-Stack &amp; Applied AI Engineer</p></div>
        <dl className={styles.spec}><div><dt>Currently</dt><dd>Applied AI at Bitontree</dd></div><div><dt>Based in</dt><dd>India · Building for everywhere</dd></div></dl>
      </aside>
      <div className={styles.aboutCopy}>
        <div className="eyebrow" data-reveal>02 / ABOUT ME</div>
        <h2 id="about-title">How I make<br/><span className="accent-serif">a decision.</span></h2>
        <p className={styles.lead} data-reveal>I connect the interface, the systems, and the intelligence that make a product work.</p>
        <p data-reveal>I’m Priyansh. At Bitontree, I work on Applied AI. Across my projects, I also build the full stack—from React and Next.js experiences to Node.js and NestJS services, databases, and Redis caching.</p>
        <p data-reveal>I also connect Stripe payments, build NestJS microservices and n8n workflows, and deploy on AWS. For AI applications, I build RAG pipelines with embeddings and vector databases to give agents the right context.</p>
        <Link className="proof-note" href="/projects/urecruits/?step=confirm" prefetch={false}>
          <img src="/projects/plates/urecruits-480.webp" width={126} height={79} loading="lazy" alt="Recruiter chat"/>
          <span>Here’s where I ask the recruiter to confirm. ↗</span>
        </Link>
        <a className={`${styles.profileLink} draw-link`} data-reveal href={profile.linkedin} target="_blank" rel="noopener noreferrer"><span>More about me on LinkedIn</span><ArrowUpRight size={18}/></a>
      </div>
    </div>
    <div className={styles.principles}>{principles.map(([n, t, d]) => <div key={n} data-reveal><span>{n}</span><div><h3>{t}</h3><p>{d}</p></div></div>)}</div>
  </div></section>;
}
