import type { CSSProperties } from 'react';

export function TechnologyMark({ slug }: { slug: string }) {
  return <span className="technology-mark" style={{ maskImage: `url(/tech/${slug}.svg)`, WebkitMaskImage: `url(/tech/${slug}.svg)` }}/>;
}

export function FloatingTechnologies() {
  return <div className="floating-technologies">
    {['javascript', 'react', 'nextdotjs', 'nodedotjs', 'typescript', 'redis'].map((slug, i) =>
      <div className={`tech-float float-${slug}`} key={slug}>
        <div className="tech-cube ambient-moving" aria-hidden="true" style={{ '--float-delay': `${i * -1.7}s`, '--float-duration': `${6.5 + i * .6}s` } as CSSProperties}>
          <div className="tech-cube-back"/><div className="tech-cube-face"><TechnologyMark slug={slug}/></div>
        </div>
        {slug === 'react' && <button type="button" data-toss-tile disabled aria-label="Spin the React tile" title="Spin the React tile"/>}
      </div>)}
  </div>;
}
