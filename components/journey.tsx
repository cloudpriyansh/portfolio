import { GraduationCap, Workflow } from 'lucide-react';
import type { CSSProperties } from 'react';
import { SheetHead } from './sheet-head';

/*
 * The Journey (sheet 04) as a survey line. The thread is the same ink pen as the rest of the page: it is drawn
 * down to a reading line 55% down the viewport, where a dot rides the rail (position: sticky) with a date tag
 * that counts back from now to 2021, and each entry lights up as the dot reaches it. The scale in the intro
 * column shows the same span, with an index (a hairline and a small triangle on the axis, not a second pen) that
 * moves with the dot; it stops short of the strip the tag crosses. All of it is CSS on scroll timelines
 * (app/globals.css, "Journey"); without them, or with reduced motion, everything is drawn and lit.
 */
const FIRST = 2021;
const JOINED = 2023 + 8 / 12; // SEP 2023
const now = new Date();
const year = now.getFullYear();
const span = year + now.getMonth() / 12 - FIRST;
const at = (t: number) => `${((t - FIRST) / span * 100).toFixed(2)}%`;
const years = Array.from({ length: year - FIRST + 1 }, (_, i) => FIRST + i); // the axis labels all but the current year: NOW stands for it
/* The tag's readings from the top of the rail: now, each year back to 2024, SEP 2023 at the end of the
   first entry, then 2022 and 2021 down the second. */
const readings = [`NOW · ${year}`, ...years.slice(3, -1).reverse().map(String), '2023 · 09', '2022', '2021'];
const firstSteps = year - 2023;

export function Journey() {
  return <section id="experience" className="section container experience-section defer-render" aria-labelledby="experience-title">
    <SheetHead title={`SURVEY · ${FIRST} — NOW`}/>
    <div className="experience-intro">
      <div className="eyebrow" data-reveal>04 / THE JOURNEY</div>
      <h2 id="experience-title">Learning by<br/><span className="accent-serif">building.</span></h2>
      <p className="section-lede" data-reveal>Where curiosity meets{' '}<br/>real-world experience.</p>
      <div className="survey-scale" data-reveal aria-hidden="true" style={{ '--joined': at(JOINED) } as CSSProperties}>
        <div className="survey-lane" style={{ left: at(JOINED), right: 0 }}><span>Applied AI · Bitontree</span></div>
        <div className="survey-lane is-study" style={{ left: 0, right: `calc(100% - ${at(2025)})` }}><span>B.Tech IT · DDU</span></div>
        <div className="survey-axis">{years.slice(0, -1).map(y => <span key={y} style={{ left: at(y) }}>{y}</span>)}<span className="survey-now">NOW</span></div>
        <div className="survey-marker"><div><span/></div></div>
      </div>
    </div>
    <div className="timeline">
      <div className="survey-dot" aria-hidden="true" style={{ '--steps': firstSteps } as CSSProperties}>
        <span className="survey-tag"><span className="survey-roll"><span><span>{readings.map(r => <span key={r}>{r}</span>)}</span></span></span></span>
      </div>
      <article className="timeline-entry" data-reveal>
        <div className="timeline-icon"><Workflow size={20}/></div>
        <div className="entry-body">
          <div className="timeline-meta"><span>SEP 2023 — PRESENT</span><span className="current-badge">Current</span></div>
          <h3>Software Engineer&nbsp;— Applied AI</h3><span className="company-link">Bitontree</span>
          <p>Building production AI across analytics, ecommerce, recruitment, and automation. Owning projects from requirement discovery and architecture to deployment and client delivery.</p>
          <a className="year-proof" href="/projects/growstack/?step=sql"><img loading="lazy" src="/projects/plates/growstack-480.webp" alt="" width={120} height={75}/>Explore my analytics work ↗</a>
          <p>Working directly with stakeholders to connect LLMs, APIs, databases, and cloud services into reliable business workflows.</p>
        </div>
      </article>
      <article className="timeline-entry education-entry" data-reveal>
        <div className="timeline-icon"><GraduationCap size={21}/></div>
        <div className="entry-body">
          <div className="timeline-meta"><span>2021 — 2025</span></div>
          <h3>B.Tech in Information Technology</h3><span className="company-link">Dharmsinh Desai University</span>
          <p>Graduated with a CPI of 8.04 / 10.</p>
        </div>
      </article>
    </div>
  </section>;
}
