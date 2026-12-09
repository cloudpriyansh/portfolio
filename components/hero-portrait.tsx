// Priyansh's real photo (cut out by scripts/portrait-cutout.py) on a drafting
// arch. The photo is the LCP image: it paints at once and is never faded,
// clipped or filtered. The entrance is a blueprint draw-on in CSS only
// (app/globals.css, "Hero"): centrelines, the arch as one stroke, the rings
// with their callouts, then a plotter line prints the portrait top-down by
// sliding a paper veil off it (the veil is a separate element above the photo).
// Rings, glow and tags are CSS; the blueprint plate behind the arch (decorative
// line art drawn by ChatGPT, see scripts/blueprint-plate.py), the depth
// parallax and the drafting crosshair load later (components/enhance/portrait-fx.ts).
// The orbit and dotted rings turn on a wrapper div because Chrome runs a rotating
// <svg> on the main thread instead of the compositor. The dial does not turn: its
// lettering runs on the upper arc only (215° to 355°, clear of the tags beside it).
// The draft SVGs use the portrait's own units: 1 = 1% of the portrait width (the box is 100 × 133.33).
// The photo is 112% of the portrait box, which is 280/310/330/400/440px wide by breakpoint.
const sizes = '(max-width: 380px) 314px, (max-width: 760px) 347px, (max-width: 1100px) 370px, (min-width: 1500px) 493px, 448px';
const sources = (format: 'avif' | 'webp') => [480, 720, 960].map(width => `/hero/portrait-${width}.${format} ${width}w`).join(', ');
const ring = 'PRIYANSH DOBARIYA · FULL-STACK & APPLIED AI ENGINEER';
const RINGS = [45, 54, 62.4];

export function HeroPortrait() {
  return <>
    <link rel="preload" as="image" type="image/avif" imageSrcSet={sources('avif')} imageSizes={sizes} fetchPriority="high"/>
    <div className="portrait">
      <div className="portrait-glow" aria-hidden="true"/>
      <div className="portrait-plate" aria-hidden="true"><div className="plate-reveal"><div className="plate-art"/></div></div>
      <div className="portrait-arch" aria-hidden="true"/>
      <i className="draft-cx" aria-hidden="true"/><i className="draft-cy" aria-hidden="true"/>
      <div className="portrait-dial" aria-hidden="true"><svg viewBox="-100 -100 200 200">
        <circle r="99" className="ring-ticks"/>
        {/* From the left (180°) clockwise; the lettering starts 35° along and spans 140° (2π·88 = 553 per turn). */}
        <path id="portrait-ring-path" d="M-88,0a88,88 0 1,1 176,0a88,88 0 1,1 -176,0" fill="none" stroke="none"/>
        <text className="ring-text"><textPath href="#portrait-ring-path" startOffset="53.8" textLength="215" lengthAdjust="spacing">{ring}</textPath></text>
      </svg></div>
      <div className="portrait-ring ring-orbit" aria-hidden="true"><div className="ring-spin"><svg viewBox="-100 -100 200 200">
        <circle r="99" className="ring-line"/>
        <path d="M0,-103v8M103,0h-8M0,103v-8M-103,0h8" className="ring-line"/>
        <circle cy="-99" r="6" className="ring-halo"/>
        <circle cy="-99" r="2.4" className="ring-dot"/>
      </svg></div></div>
      <div className="portrait-ring ring-dots" aria-hidden="true"><div className="ring-spin"><svg viewBox="-100 -100 200 200">
        <circle r="99" className="ring-dotted"/>
      </svg></div></div>
      <picture className="portrait-photo">
        <source type="image/avif" srcSet={sources('avif')} sizes={sizes}/>
        <img src="/hero/portrait-720.webp" srcSet={sources('webp')} sizes={sizes} width={640} height={615}
          alt="Priyansh Dobariya" fetchPriority="high" loading="eager" decoding="async"/>
      </picture>
      <div className="portrait-veil" aria-hidden="true"><i/></div>
      <div className="draft-ink" aria-hidden="true"><svg viewBox="0 0 100 133.33">
        <path pathLength={1} d="M9 128V83A41 41 0 0 1 91 83V128"/>
        {RINGS.map(r => <circle key={r} pathLength={1} cx="50" cy="63" r={r} transform="rotate(-90 50 63)"/>)}
      </svg></div>
      <div className="draft-notes" aria-hidden="true"><svg viewBox="0 0 100 133.33">
        <path d="M-12.4 60.6v4.8M-25 63h12.6"/>
        <text x="-13.6" y="61.2" textAnchor="end">Ø 126</text>
      </svg></div>
      <ul className="portrait-tags" aria-hidden="true">
        <li>Web products</li>
        <li>LLM applications</li>
        <li>Multi-agent systems</li>
      </ul>
    </div>
  </>;
}
