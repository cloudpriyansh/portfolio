import { ArrowDown } from 'lucide-react';
import { Contact } from '@/components/contact';
import { Header } from '@/components/header';
import { Effects } from '@/components/effects';
import { ProjectShowcase } from '@/components/project-showcase';
import { HeroPortrait } from '@/components/hero-portrait';
import { About } from '@/components/about';
import { Toolkit } from '@/components/toolkit';
import { Journey } from '@/components/journey';
import { SiteFooter } from '@/components/site-footer';

import { profile, projects } from '@/lib/content';
import { siteUrl } from '@/lib/site';
import { projectPlate, plateSrc } from '@/lib/project-art';
import { TourLauncher } from '@/components/tour/tour-launcher';
import { LazyEnhancements } from '@/components/enhance/lazy-enhancements';
import { homeTour } from '@/lib/narration';
import { narrationMinutes } from '@/lib/narration-duration';


// Each line keeps the voice its clip was generated with, whatever the step order.
const tourByVoice = [...homeTour].sort((a, b) => a.turn - b.turn);

export default function Home() {
  const schema = {'@context':'https://schema.org','@graph':[
    {'@type':'Person','@id':`${siteUrl || ''}/#priyansh`,name:profile.name,jobTitle:profile.role,description:profile.description,email:`mailto:${profile.email}`,url:siteUrl||undefined,sameAs:[profile.linkedin],worksFor:{'@type':'Organization',name:'Bitontree'},alumniOf:{'@type':'CollegeOrUniversity',name:'Dharmsinh Desai University'},knowsAbout:['Full-stack development','React','Next.js','Node.js','NestJS','Redis','PostgreSQL','MongoDB','Applied AI','LLM systems','RAG','Python','TypeScript','LangGraph','FastAPI','Stripe payments','RAG pipelines','Vector databases','n8n workflows','NestJS microservices','AWS deployment','AI agents','Multi-agent architecture','LLM observability']},
    {'@type':'WebSite','@id':`${siteUrl}/#website`,url:siteUrl,name:profile.name,description:profile.description,inLanguage:'en',publisher:{'@id':`${siteUrl}/#priyansh`}},
    {'@type':'ProfilePage','@id':`${siteUrl||''}/#profile`,url:siteUrl||undefined,name:`${profile.name} — ${profile.role}`,mainEntity:{'@id':`${siteUrl||''}/#priyansh`}},
    ...projects.map(project=>({'@type':'CreativeWork',name:project.name,description:project.description,about:project.category,image:siteUrl&&projectPlate(project.id)?`${siteUrl}${plateSrc(project.id, 1280)}`:undefined,contributor:{'@id':`${siteUrl||''}/#priyansh`},url:siteUrl?`${siteUrl}/projects/${project.id}/`:undefined}))
  ]};
  return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,'\\u003c')}}/>
    <a className="skip-link" href="#main">Skip to content</a><Effects/><LazyEnhancements/><Header/>
    <main id="main">
      <section className="hero container" aria-labelledby="hero-title">
        <div className="hero-copy"><div className="eyebrow"><span className="tiny-line"/> FULL-STACK &amp; APPLIED AI ENGINEER</div>
          <h1 id="hero-title" aria-label="Priyansh Dobariya"><span className="line"><span>{Array.from('Priyansh', (c,i)=><span className="glyph" key={i}>{c}</span>)}</span></span> <span className="line"><span className="serif">{Array.from('Dobariya.', (c,i)=><span className="glyph" key={i}>{c}</span>)}</span></span></h1>
          <p className="hero-intro">I build web products and AI agents you can try right here.</p>
          <div className="hero-actions"><a className="button button-primary" href="#work">Explore all {projects.length} projects <ArrowDown size={17}/></a><TourLauncher minutes={narrationMinutes(tourByVoice, 'tour')}/></div></div>
        <div className="hero-stage" data-ambient><div className="scene-grid" aria-hidden="true"/><HeroPortrait/></div>
        <div className="hero-bottom"><span>Based in India · Building for everywhere</span><a className="scroll-cue" href="#work">SCROLL TO EXPLORE <span className="scroll-cue-arrow"><ArrowDown size={14}/></span></a>
          <span className="hero-rule" aria-hidden="true"><i className="rule-reg"/><i className="rule-ink"/></span></div>
      </section>
      <ProjectShowcase/>
      <About/>
      <Toolkit/>
      <Journey/>
      <Contact subjects={projects.map(({id,name})=>({id,name}))}/>

    </main><SiteFooter/>
  </>;
}
