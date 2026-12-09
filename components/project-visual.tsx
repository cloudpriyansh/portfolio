import styles from './project-visual.module.css';
import { plateSrc, projectPlate } from '@/lib/project-art';
import { plateFocal } from '@/lib/plate-geometry';

type Props = {
  id: string;
  sizes?: string;
  priority?: boolean;
  /**
   * `view` plays the motion loop while the art is on screen (and not covered by
   * another sheet); `rail` plays it while its rail card is the focused one;
   * `hover` waits for hover or focus.
   */
  motion?: 'view' | 'rail' | 'hover' | 'none';
};

/**
 * A project's system plate: a still (frame 0 of the loop) that is also the
 * LCP-safe image, with the muted motion loop layered on top once it plays.
 * components/effects.tsx loads and plays the video; nothing loads it up front.
 * On phones the plate shows in a 4:3 frame: interface plates crop in on their
 * focal point (lib/plate-geometry.ts), the rest sit whole on their own colour.
 */
export function ProjectVisual({ id, sizes = '(max-width: 760px) 120vw, 640px', priority = false, motion = 'view' }: Props) {
  const plate = projectPlate(id);
  if (!plate) return <figure className={`project-visual ${styles.cover}`}/>;
  const focal = plateFocal(id);
  const set = (format: 'avif' | 'webp') => plate.widths.map(width => `${plateSrc(id, width, format)} ${width}w`).join(', ');
  return <figure className={`project-visual ${styles.cover}`} data-fit={focal === undefined ? 'whole' : 'crop'}
    style={{ '--art-background': plate.background, '--focal-x': focal === undefined ? undefined : `${focal}%` } as React.CSSProperties}>
    <picture className={styles.picture}>
      <source type="image/avif" srcSet={set('avif')} sizes={sizes}/>
      <img className={styles.image} data-project-image src={plateSrc(id, 800)} srcSet={set('webp')} sizes={sizes} width={1280} height={800}
        alt={plate.alt} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async"/>
    </picture>
    {plate.video && motion !== 'none' && <video className={styles.video} data-plate-video={motion} data-src={plate.video}
      muted loop playsInline preload="none" disablePictureInPicture aria-hidden="true" tabIndex={-1}/>}
  </figure>;
}
