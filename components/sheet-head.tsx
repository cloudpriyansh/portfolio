import styles from './sheet.module.css';

/** The home page is drawn as a set of sheets: 01 Work … 05 Contact (the footer's title block closes sheet 05). */
export const SHEET_COUNT = 5;

/**
 * A sheet change: the section's top rule inks in from the left as it scrolls into view, with the sheet's title in
 * the tab under it. The header's "0n / 05" is the one running sheet counter, so the tab carries no number.
 * Decorative only; the section's own eyebrow and heading carry the meaning. The margin ink pen (ink-pen.tsx)
 * measures every [data-sheet-rule] to place its section ticks.
 */
export function SheetHead({ title }: { title: string }) {
  return <div className={styles.head} aria-hidden="true">
    <span className={styles.rule} data-sheet-rule><span className={styles.ink}/></span>
    <span>{title}</span>
  </div>;
}
