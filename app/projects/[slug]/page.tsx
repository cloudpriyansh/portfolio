import { ZyberonWorkflows } from '@/components/project-sheet/zyberon';
import {Result} from '@/components/studio/result';
import { Inspect } from '@/components/studio/inspect';
import { scenes } from '@/lib/scenes';
import { architectures } from '@/lib/narration';
import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowUpRight, Play } from 'lucide-react';
import { ProjectLink } from '@/components/project-link';
import { ProjectVisual } from '@/components/project-visual';
import { Header } from '@/components/header';
import { Effects } from '@/components/effects';
import { SiteFooter } from '@/components/site-footer';
import { ArchDrawing } from '@/components/arch-drawing';
import { DemoLauncher } from '@/components/demos/demo-launcher';
import { SpecSection } from '@/components/project-sheet/spec-section';
import { SheetClose } from '@/components/project-sheet/sheet-close';
import { HERO_SIZES, lastWordSerif, numbered, shortName } from '@/components/project-sheet/meta';
import spec from '@/components/project-sheet/sheet.module.css';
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

const cell = (i: number) => ({ '--i': i }) as CSSProperties;

/*
 * A project page is one numbered drawing of the set ("No. 07" of 12; its figures "Fig. 07.1", "Fig. 07.2"…):
 * a title-block hero (the plate the home card morphs into, beside the title and its labelled cells), the
 * narrated stage, one spec-sheet grid for the case study, then the sheet close (the set's index, the previous
 * and next drawings) and the home page's title block filled in with this project's fields.
 */
export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const set = numbered(slug);
  if (!set) notFound();
  const { current: { project, no }, prev, next, of } = set;
  // Each project explains itself in its narrated live preview.
  const item={id:slug,name:project.name,title:project.title,technologies:project.technologies,no,poster:'/projects/plates/'+slug+'-480.webp'};
  const scene=scenes[slug];
  const chapters = previewNarration[project.id];
  const minutes = chapters && narrationMinutes(chapters, 'walkthrough');
  const caseStudy = project.caseStudy;
  // Figures 1 and 2 are the plate and the stage; the spec sheet's sections number on from 3.
  let figure = 2;
  const ref = () => `${no}.${++figure}`;
  let archRef = '';
  const tagline = lastWordSerif(project.title);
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
    <main data-project-detail={project.id} data-sheet-no={no} data-sheet-of={of} data-sheet-name={shortName(project)} id="main" className={`container ${styles.page}`}>
      <ProjectLink slug={project.id} returning className={styles.back}><ArrowLeft size={17}/> All projects</ProjectLink>

      {/* The title block. The plate is the home card cover's view-transition target (components/project-link.tsx). */}
      <section className={styles.hero} aria-labelledby="project-title">
        <div className={`${styles.cell} ${styles.plate}`} style={cell(0)}>
          <span className={styles.label}>Fig. {no}.1 · Plate</span>
          <div className={styles.heroMount}><ProjectVisual id={project.id} priority sizes={HERO_SIZES}/><Result item={item}/></div>
        </div>
        <div className={styles.titleCol}>
          <div className={`${styles.cell} ${styles.head}`} style={cell(1)}>
            <span className={styles.label}>No. {no} / {of}</span>
            <h1 id="project-title" data-project-name className={project.name.length > 24 ? styles.long : undefined}>{project.name}<span className="accent">.</span></h1>
            {/* System plates print this headline on the plate already (remotion/SystemPlate.tsx): say it once. */}
            {previews[project.id] && <p className={styles.tagline}>{project.title}</p>}
            <p className={styles.summary}>{scene?.result || project.description}</p>
            <div className="case-controls"><a className="inspect" href="#walkthrough">Try demo ↓</a><Inspect item={item} arch={architectures[slug]}/></div>
          </div>
          <div className={styles.cells}>
            <div className={styles.cell} style={cell(2)}><span className={styles.label}>Discipline</span><span className={styles.value}>{project.category}</span></div>
            <div className={styles.cell} style={cell(3)}><span className={styles.label}>Drawn by</span><span className={styles.value}><Link href="/#about" className={styles.byline}>{profile.name}</Link></span></div>
            <div className={`${styles.cell} ${styles.stack}`} style={cell(4)}><span className={styles.label}>Stack</span><span className={styles.value}>{project.technologies.join(' · ')}</span></div>
            <a href={chapters ? '#walkthrough' : '#interactive-workspace'} className={`${styles.cell} ${styles.walk}`} style={cell(5)}>
              <span className={styles.label}>Fig. {no}.2 · {chapters ? 'Narrated walkthrough' : 'Live preview'}</span>
              <span className={styles.walkRow}>
                <span>{chapters ? 'Watch it work, with voice' : 'Try it on sample data'}</span>
                <span className={styles.walkMeta}>{minutes ? <span className={styles.minutes}>{minutes} min</span> : null}<span className={styles.play} aria-hidden="true"><Play size={12} fill="currentColor"/></span></span>
              </span>
            </a>
          </div>
        </div>
      </section>

      <DemoLauncher number={no} slug={project.id} name={project.id === 'urecruits' ? 'uR Agent' : project.name}
        chapters={chapters} minutes={minutes} next={{ id: next.project.id, name: next.project.name }}/>

      {/* The spec sheet: one grid for the whole case study, the label column beside the body column. */}
      <div className={spec.sheet}>
        {project.id === 'zyberon' && <SpecSection id="product-title" refNo={ref()} sticky eyebrow="HOW WE BUILT IT" title={<>Nine workflows for <span className="accent-serif">Shopify stores.</span></>}>
          <p>I built these nine tools on n8n. A Shopify store owner can take a product from a supplier link to a published page, prepare ads, answer customers and see how much profit each sale brings in.</p>
          <ZyberonWorkflows/>
          <a href="https://zyberon.ai/" target="_blank" rel="noopener noreferrer" className={spec.source}>Explore Zyberon <ArrowUpRight size={16}/></a>
          <small className={spec.credit}>Brand logo from Zyberon’s official website.</small>
        </SpecSection>}
        <SpecSection id="overview-title" refNo={ref()} sticky eyebrow={caseStudy?.role ? 'MY CONTRIBUTION' : 'PROJECT OVERVIEW'}
          title={<>Behind the <span className="accent-serif">build.</span></>} className="project-overview">
          {caseStudy?.role && <p className={spec.lede}>{caseStudy.role}</p>}
          <ol className={spec.details}>{project.details.map((detail, i) => <li key={detail}><span aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><p>{detail}</p></li>)}</ol>
        </SpecSection>
        {caseStudy && <>
          <SpecSection id="problem-title" refNo={ref()} eyebrow="THE PROBLEM" title="What this solves"><p>{caseStudy.problem}</p></SpecSection>
          {/* The system drawing is figured under its section's number and runs wider than the body column: it takes the row under the paragraph. */}
          <SpecSection id="architecture-title" refNo={archRef = ref()} eyebrow="ARCHITECTURE" title="How it works" figure={<ArchDrawing slug={project.id} figure={archRef}/>}>
            <p>{caseStudy.architecture}</p>
          </SpecSection>
          <SpecSection id="workflow-title" refNo={ref()} eyebrow="ONE WORKFLOW" title="From input to outcome"><p>{caseStudy.workflow}</p></SpecSection>
          <SpecSection id="decisions-title" refNo={ref()} eyebrow="ENGINEERING" title="Decisions visible in the code">
            <ul className={spec.decisions}>{caseStudy.decisions.map(item => <li key={item}>{item}</li>)}</ul>
          </SpecSection>
          <SpecSection id="benefit-title" refNo={ref()} eyebrow="BENEFIT & EVIDENCE" title="What the workflow enables">
            <p>{caseStudy.benefit}</p>{caseStudy.boundary && <p className={spec.boundary}>{caseStudy.boundary}</p>}
          </SpecSection>
        </>}
      </div>

      <nav className="next-case" aria-label="Continue exploring">
        <ProjectLink returning slug={slug}>← All work</ProjectLink>
        {scene&&<Link href={'/projects/'+scene.related+'/'+(scene.group==='Workflows'&&scene.related.includes('social')?'?message=0#compare':'')}>{scene.link} ↗</Link>}
        <Link href={'/?project='+slug+'#contact'}>Discuss a similar build ↗</Link>
      </nav>
      <SheetClose current={set.current} prev={prev} next={next} of={of}/>
    </main>
    <SiteFooter close={{ label: `No. ${no} · ${project.name}`, line: <>{tagline.lead} <span className="accent-serif">{tagline.last}</span></> }}
      discipline={project.category} number={{ label: 'No.', value: `${no} / ${of}` }}
      back={{ label: 'Return to the set', value: 'All projects', icon: <ArrowLeft size={18}/>,
        render: ({ className, style, children }) => <ProjectLink slug={project.id} returning className={className} style={style}>{children}</ProjectLink> }}/>
  </>;
}
