import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { ProjectLink } from '@/components/project-link';
import { SheetLink } from '@/components/sheet-link';
import { Header } from '@/components/header';
import { Effects } from '@/components/effects';
import { ProjectVisual } from '@/components/project-visual';
import { DemoLauncher } from '@/components/demos/demo-launcher';
import { ProjectWalkthrough } from '@/components/architecture/project-walkthrough';
import { architectures } from '@/lib/narration';
import { narrationMinutes } from '@/lib/narration-duration';
import { profile, projects } from '@/lib/content';
import { plateSrc, projectPlate } from '@/lib/project-art';
import { siteUrl } from '@/lib/site';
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
  const shareCards: Partial<Record<string, { name: string; alt: string }>> = {
    growstack: { name: 'growstack-lead-search', alt: 'Growstack AI finds leads in plain English. An example fintech search runs through ClickHouse and returns two sample companies.' },
    urecruits: { name: 'urecruits-agent-routing', alt: 'A uRecruits supervisor agent routes a recruiter request to specialist agents for jobs, assessments, and interviews.' },
    mychatpdf: { name: 'mychatpdf-source-chat', alt: 'MyChatPDF answers a question about support hours and shows the highlighted source on page one of an example handbook.' },
    'voice-agent': { name: 'voice-agent-booked-meeting', alt: 'An AI Voice Agent workflow shows a lead call, lead qualification, and a booked meeting.' },
    zyberon: { name: 'zyberon-workspace', alt: 'Zyberon AI brings creative and campaigns, pages and funnels, customer support, and profit analytics into one Shopify workspace.' },
    'workforce-engine': { name: 'workforce-engine-workflow', alt: 'AI Workforce Engine routes a request to a specialist tool and escalates to human review.' },
    'top-cars-n8n': { name: 'top-cars-n8n-workflow', alt: 'The Top Cars Sales Agent uses CRM context to draft a reply to an automotive sales enquiry.' },
    'hotel-social-n8n': { name: 'hotel-social-n8n-workflow', alt: 'The Hotel Social Media Agent drafts replies to inbound social messages and sends sensitive cases for Slack review.' },
    'epulse-discovery': { name: 'epulse-discovery-workflow', alt: 'EPulse discovers events, checks sources, and sends records to Sheets for review.' },
    'trading-engine': { name: 'trading-engine-workflow', alt: 'The trading engine pairs a market feed with broker checks and durable execution state.' },
    sketchapaw: { name: 'sketchapaw-workflow', alt: 'SketchAPaw shows a dog photo and its watercolor portrait, with steps for upload, preview, and checkout.' },
    'wrap-quote-agent': { name: 'wrap-quote-agent-architecture', alt: 'Architecture sheet of the Vehicle Wrap Quote Agent: a message and vehicle photo pass through a router, filtered retrieval and catalog pricing to one grounded reply.' },
    'social-autonomous-n8n': { name: 'social-autonomous-n8n-architecture', alt: 'Architecture sheet of the Autonomous Social Inbox Agent: social events pass a pre-filter and an AI decision, then become CRM actions with an audit log.' },
  };
  const shareCard = shareCards[slug];
  const image = `${siteUrl}/social/projects/${shareCard?.name ?? slug}.jpg`;
  const imageAlt = shareCard?.alt ?? projectPlate(slug)?.alt ?? `${project.name}, a project by Priyansh Dobariya`;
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
  const architecture = architectures[project.id];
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
      <header className={styles.intro}>
        <div className="eyebrow">PROJECT {String(index + 1).padStart(2, '0')} / {project.category}</div>
        <h1>{project.name}<span className="accent">.</span></h1>
        <p className={styles.description}>Engineering case study by <Link href="/#about">{profile.name}</Link> · {project.technologies.join(" · ")}</p>
        <p className={styles.tagline}>{project.title}</p>
        <p className={styles.description}>{project.description}</p>
      </header>
      <div className={styles.cover} data-cover-art><ProjectVisual id={project.id} priority motion="view" sizes="(max-width: 760px) calc(100vw - 40px), (max-width: 1100px) calc(100vw - 64px), (max-width: 1416px) calc(100vw - 112px), 1304px"/></div>
      {architecture && <ProjectWalkthrough name={project.name} architecture={architecture} figure={String(index + 1).padStart(2, '0')}
        minutes={narrationMinutes(architecture.steps, 'walkthrough')} next={{ id: next.id, name: next.name }}/>}
      <DemoLauncher slug={project.id} name={project.id === 'urecruits' ? 'uR Agent' : project.name}/>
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
