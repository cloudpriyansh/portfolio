const sizes =
  '(max-width: 380px) 314px, (max-width: 760px) 347px, (max-width: 1100px) 370px, (min-width: 1500px) 493px, 448px';
const sources = (format: 'avif' | 'webp') =>
  [480, 720, 960].map((width) => `/hero/portrait-${width}.${format} ${width}w`).join(', ');
// Both appearances use the same source selection, including on high-DPI screens.
export function PortraitPhoto({ hero = false }: { hero?: boolean }) {
  return (
    <picture className={hero ? 'portrait-photo' : undefined}>
      <source type="image/avif" srcSet={sources('avif')} sizes={sizes} />
      <img
        src="/hero/portrait-720.webp"
        srcSet={sources('webp')}
        sizes={sizes}
        width={640}
        height={615}
        alt="Priyansh Dobariya"
        fetchPriority={hero ? 'high' : 'low'}
        loading={hero ? 'eager' : 'lazy'}
        decoding="async"
      />
    </picture>
  );
}

export function HeroPortrait() {
  return (
    <>
      <link
        rel="preload"
        as="image"
        type="image/avif"
        imageSrcSet={sources('avif')}
        imageSizes={sizes}
        fetchPriority="high"
      />
      <div className="portrait">
        <div className="portrait-glow" aria-hidden="true" />
        <canvas className="current-field" aria-hidden="true" />
        <PortraitPhoto hero />
        <div className="portrait-veil" aria-hidden="true">
          <i />
        </div>
      </div>
    </>
  );
}
