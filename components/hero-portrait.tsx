// Priyansh's real photo (cut out by scripts/portrait-cutout.py) on a drafting
// arch. The photo is the LCP image, so it paints at once and never fades in.
// Rings, glow and tags are CSS; the scan, the blueprint plate behind the arch
// (decorative line art drawn by ChatGPT, see scripts/blueprint-plate.py) and the
// depth parallax load later (components/enhance/portrait-fx.ts). Each ring spins
// on a wrapper div because Chrome runs a rotating <svg> on the main thread
// instead of the compositor.
// The photo is 112% of the portrait box, which is 280/310/330/400/440px wide by breakpoint.
const sizes = '(max-width: 380px) 314px, (max-width: 760px) 347px, (max-width: 1100px) 370px, (min-width: 1500px) 493px, 448px';
const sources = (format: 'avif' | 'webp') => [480, 720, 960].map(width => `/hero/portrait-${width}.${format} ${width}w`).join(', ');
const ring = 'PRIYANSH DOBARIYA · FULL-STACK & APPLIED AI ENGINEER · ';

export function HeroPortrait() {
  return <>
    <link rel="preload" as="image" type="image/avif" imageSrcSet={sources('avif')} imageSizes={sizes} fetchPriority="high"/>
    <div className="portrait">
      <div className="portrait-glow" aria-hidden="true"/>
      <div className="portrait-plate" aria-hidden="true"><div className="plate-reveal"><div className="plate-art"/></div></div>
      <div className="portrait-arch" aria-hidden="true"/>
      <div className="portrait-dial" aria-hidden="true"><div className="ring-spin"><svg viewBox="-100 -100 200 200">
        <circle r="99" className="ring-ticks"/>
        <path id="portrait-ring-path" d="M0,-88a88,88 0 1,1 0,176a88,88 0 1,1 0,-176" fill="none" stroke="none"/>
        <text className="ring-text"><textPath href="#portrait-ring-path" textLength="552" lengthAdjust="spacing">{ring.repeat(3)}</textPath></text>
      </svg></div></div>
      <div className="portrait-ring ring-orbit" aria-hidden="true"><svg viewBox="-100 -100 200 200">
        <circle r="99" className="ring-line"/>
        <path d="M0,-103v8M103,0h-8M0,103v-8M-103,0h8" className="ring-line"/>
        <circle cy="-99" r="6" className="ring-halo"/>
        <circle cy="-99" r="2.4" className="ring-dot"/>
      </svg></div>
      <div className="portrait-ring ring-dots" aria-hidden="true"><svg viewBox="-100 -100 200 200">
        <circle r="99" className="ring-dotted"/>
      </svg></div>
      <picture className="portrait-photo">
        <source type="image/avif" srcSet={sources('avif')} sizes={sizes}/>
        <img src="/hero/portrait-720.webp" srcSet={sources('webp')} sizes={sizes} width={640} height={615}
          alt="Priyansh Dobariya" fetchPriority="high" loading="eager" decoding="async"/>
      </picture>
      <div className="portrait-scan" aria-hidden="true"><div className="scan-band"><div className="scan-lines"/></div></div>
      <ul className="portrait-tags" aria-hidden="true">
        <li>Web products</li>
        <li>LLM applications</li>
        <li>Multi-agent systems</li>
      </ul>
    </div>
  </>;
}
