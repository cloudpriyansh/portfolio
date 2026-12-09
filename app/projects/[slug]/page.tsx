import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { ProjectLink } from '@/components/project-link';
import { ProjectVisual } from '@/components/project-visual';
import { SheetLink } from '@/components/sheet-link';
import { Header } from '@/components/header';
import { Effects } from '@/components/effects';
import { DemoLauncher } from '@/components/demos/demo-launcher';
import { previewNarration } from '@/lib/preview-narration';
import { narrationMinutes } from '@/lib/narration-duration';
import { profile, projects } from '@/lib/content';
import { plateSrc, projectPlate } from '@/lib/project-art';
import { siteUrl } from '@/lib/site';
import { previews } from '@/remotion/previews';
import styles from './project.module.css';

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export function generateStaticParams() { return projects.map(project => ({ slug: project.id })); }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find(project => project.id === slug);
  if (!project) notFound();
  const title = `${project.name}: ${project.technologies.slice(0, 2).join(" & ")} | Priyansh Dobariya`;
  const socialTitle = `${project.name} — ${project.title.replace(/[.!?]+$/, '')} | Priyansh Dobariya`;
  const url = `${siteUrl}/projects/${project.id}/`;
  // Share images are rendered with the covers (npm run plates); the version query busts social caches when a cover changes.
  const plate = projectPlate(slug);
  const image = `${siteUrl}/social/projects/${slug}.jpg${plate ? `?v=${plate.hash}` : ''}`;
  const imageAlt = plate?.alt ?? `${project.name}, a project by Priyansh Dobariya`;
  return {
    title, description: project.description, alternates: { canonical: url },
    openGraph: { type: 'website', locale: 'en_IN', title: socialTitle, description: project.description, url, siteName: profile.name,
      images: [{ url: image, width: 1200, height: 630, type: 'image/jpeg', alt: imageAlt }] },
    twitter: { card: 'summary_large_image', title: socialTitle, description: project.description, images: [image] },
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const index = projects.findIndex(project => project.id === slug);
  if (index < 0) notFound();
  const project = projects[index];
  const next = projects[(index + 1) % projects.length];
  const sheet = String(index + 1).padStart(2, '0');
  // Each project explains itself in its narrated live preview.
  const chapters = previewNarration[project.id];
  const url = `${siteUrl}/projects/${project.id}/`;
  const schema = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': `${url}#page`, url, name: project.name, description: project.description, inLanguage: 'en', isPartOf: { '@id': `${siteUrl}/#website` }, mainEntity: { '@id': `${url}#project` }, author: { '@type': 'Person', '@id': `${siteUrl}/#priyansh`, name: profile.name, sameAs: [profile.linkedin] } },
    { '@type': 'CreativeWork', '@id': `${url}#project`, name: project.name, description: project.description,
      url, about: project.category, keywords: project.technologies.join(', '),
      image: projectPlate(project.id) ? `${siteUrl}${plateSrc(project.id, 1280)}` : undefined,
      contributor: { '@type': 'Person', '@id': `${siteUrl}/#priyansh`, name: profile.name, url: siteUrl },
    },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Portfolio', item: `${siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: project.name, item: url },
    ] },
  ] };
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}/>
    <a className="skip-link" href="#main">Skip to content</a><Effects/><Header/>
    <main data-project-detail={project.id} id="main" className={`container ${styles.page}`}>
      <ProjectLink slug={project.id} returning className={styles.back}><ArrowLeft size={17}/> All projects</ProjectLink>
      {/* The hero sheet: the home card's cover grows into it (components/project-link.tsx). */}
      <div className={styles.hero}>
        <span className="absolute left-[22px] top-[18px] hidden font-heading text-[10px] font-semibold uppercase leading-none tracking-[1.6px] text-muted min-[761px]:block">
          Fig. {sheet} · {previews[project.id] ? 'Live preview' : 'Architecture'}</span>
        <div className={styles.heroMount}><ProjectVisual id={project.id} priority sizes="(max-width: 760px) 120vw, (max-width: 1100px) 86vw, 960px"/></div>
      </div>
      <header className={styles.intro}>
        <div className="eyebrow">SHEET {sheet} / {String(projects.length).padStart(2, '0')} · {project.category}</div>
        <h1 data-project-name>{project.name}<span className="accent">.</span></h1>
        <p className={styles.description}>Engineering case study by <Link href="/#about">{profile.name}</Link> · {project.technologies.join(" · ")}</p>
        {/* System plates print this headline on the hero already (remotion/SystemPlate.tsx): say it once. */}
        {previews[project.id] && <p className={styles.tagline}>{project.title}</p>}
        <p className={styles.description}>{project.description}</p>
      </header>
      <DemoLauncher slug={project.id} name={project.id === 'urecruits' ? 'uR Agent' : project.name}
        chapters={chapters} minutes={chapters && narrationMinutes(chapters, 'walkthrough')} next={{ id: next.id, name: next.name }}/>
      {project.id === 'zyberon' && <section className={styles.productContext} aria-labelledby="product-title">
        <div className="eyebrow">THE PRODUCT</div><h2 id="product-title">One workspace. A connected AI workforce.</h2>
        <p>Zyberon brings Shopify workflows together across marketing, customer service, and business operations.</p>
        <div className={styles.capabilities}>
          <article><h3>Creative & campaigns</h3><p>Generate image and video ads, build Meta campaigns from product links, and plan social content.</p></article>
          <article><h3>Store experiences</h3><p>Create pages, quiz funnels, and lifecycle emails, with customer support informed by Shopify order context.</p></article>
          <article><h3>Business intelligence</h3><p>Research products, track profit, and coordinate tasks across the store’s AI tools.</p></article>
        </div>
        <a href="https://zyberon.ai/" target="_blank" rel="noopener noreferrer" className={styles.source}>Explore Zyberon <ArrowUpRight size={16}/></a>
        <small>Product overview and brand logo sourced from Zyberon’s official website.</small>
      </section>}
      <section className={`${styles.overview} project-overview`} aria-labelledby="overview-title">
        <div><div className="eyebrow">{project.id === 'zyberon' ? 'MY CONTRIBUTIONS' : 'PROJECT OVERVIEW'}</div><h2 id="overview-title">Behind the <span className="serif">build.</span></h2></div>
        <div className={styles.content}><ul className={styles.details}>{project.details.map((detail, i) => <li key={detail} data-reveal="slide"><span aria-hidden="true">0{i + 1}</span><p>{detail}</p></li>)}</ul>
          <h3 className={styles.stackTitle}>Tools & technologies</h3><ul className={`tech-tags ${styles.tags}`}>{project.technologies.map(tech => <li key={tech}>{tech}</li>)}</ul>
        </div>
      </section>
      {project.caseStudy && <div className={styles.caseStudy}>
        {project.caseStudy.role && <section aria-labelledby="role-title"><div className="eyebrow">MY CONTRIBUTION</div><h2 id="role-title">What I built</h2><p>{project.caseStudy.role}</p></section>}
        <section aria-labelledby="problem-title"><div className="eyebrow">THE PROBLEM</div><h2 id="problem-title">What this solves</h2><p>{project.caseStudy.problem}</p></section>
        <section aria-labelledby="architecture-title"><div className="eyebrow">ARCHITECTURE</div><h2 id="architecture-title">How it works</h2><p>{project.caseStudy.architecture}</p></section>
        <section aria-labelledby="workflow-title"><div className="eyebrow">ONE WORKFLOW</div><h2 id="workflow-title">From input to outcome</h2><p>{project.caseStudy.workflow}</p></section>
        <section aria-labelledby="decisions-title"><div className="eyebrow">ENGINEERING</div><h2 id="decisions-title">Decisions visible in the code</h2><ul>{project.caseStudy.decisions.map(item => <li key={item}>{item}</li>)}</ul></section>
        <section aria-labelledby="benefit-title"><div className="eyebrow">BENEFIT & EVIDENCE</div><h2 id="benefit-title">What the workflow enables</h2><p>{project.caseStudy.benefit}</p>{project.caseStudy.boundary && <p className={styles.boundary}>{project.caseStudy.boundary}</p>}</section>
      </div>}
      <SheetLink slug={next.id} className={styles.next} data-reveal="rise" aria-label={`Next project: ${next.name}`}><div><span>EXPLORE NEXT</span><h2>{next.name}</h2></div><ArrowRight size={36} strokeWidth={1.3}/></SheetLink>
    </main>
    <footer className={`container ${styles.footer}`}><Link href="/">© {new Date().getFullYear()} {profile.name}</Link><Link href="/#contact">Let’s build something <ArrowUpRight size={16}/></Link></footer>
  </>;
}
