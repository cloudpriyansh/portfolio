import type { ReactNode } from 'react';
import styles from './sheet.module.css';

type Props = {
  /** The heading's id (the section is labelled by it). */
  id: string;
  /** The figure reference printed at the rule's end, e.g. "07.3". */
  refNo: string;
  eyebrow: string;
  title: ReactNode;
  /** The label column stays in view while its body scrolls past (the overview). */
  sticky?: boolean;
  /** Under the heading, in the label column (the step names of the drawn run). */
  aside?: ReactNode;
  /** A figure wider than the body column (the system drawing): it takes the full row under label and body. */
  figure?: ReactNode;
  className?: string;
  children: ReactNode;
};

/**
 * One section of the spec sheet: a 12-column grid aligned to the container, the label column (eyebrow, heading)
 * beside the body column. It opens with an ink rule that draws on its own view() timeline and a mono reference.
 */
export function SpecSection({ id, refNo, eyebrow, title, sticky, aside, figure, className, children }: Props) {
  return <section className={`${styles.section}${className ? ` ${className}` : ''}`} aria-labelledby={id}>
    <span className={styles.rule} aria-hidden="true"><span className={styles.ink}/></span>
    <span className={styles.ref} aria-hidden="true">{refNo}</span>
    <div className={`${styles.label}${sticky ? ` ${styles.sticky}` : ''}`}>
      <div className="eyebrow">{eyebrow}</div>
      <h2 id={id}>{title}</h2>
      {aside}
    </div>
    <div className={styles.body}>{children}</div>
    {figure && <div className={styles.figure}>{figure}</div>}
  </section>;
}
