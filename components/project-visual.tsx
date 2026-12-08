import styles from './project-visual.module.css';
import { plateSrc, projectPlate } from '@/lib/project-art';

type Props = {
  id: string;
  sizes?: string;
  priority?: boolean;
  /** `view` plays the motion loop while the art is on screen; `hover` waits for hover or focus. */
  motion?: 'view' | 'hover' | 'none';
};

/**
 * A project's system plate: a still (frame 0 of the loop) that is also the
 * LCP-safe image, with the muted motion loop layered on top once it plays.
 * components/effects.tsx loads and plays the video; nothing loads it up front.
 */
export function ProjectVisual({ id, sizes = '(max-width: 760px) calc(100vw - 40px), 640px', priority = false, motion = 'view' }: Props) {
  const plate = projectPlate(id);
  if (!plate) return <figure className={`project-visual ${styles.cover}`}/>;
  const set = (format: 'avif' | 'webp') => plate.widths.map(width => `${plateSrc(id, width, format)} ${width}w`).join(', ');
  return <figure className={`project-visual ${styles.cover}`} style={{ '--art-background': plate.background } as React.CSSProperties}>
    <picture className={styles.picture}>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes}/>
      <img className={styles.image} data-project-image src={plateSrc(id, 800)} srcSet={set('webp')} sizes={sizes} width={1280} height={800}
        alt={plate.alt} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async"/>
    </picture>
    {plate.video && motion !== 'none' && <video className={styles.video} data-plate-video={motion} data-src={plate.video}
      muted loop playsInline preload="none" disablePictureInPicture aria-hidden="true" tabIndex={-1}/>}
  </figure>;
}
