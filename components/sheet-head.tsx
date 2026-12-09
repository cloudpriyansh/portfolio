import styles from './sheet.module.css';

/** The home page is drawn as a set of sheets: 01 Work … 05 Contact (the footer's title block closes sheet 05). */
export const SHEET_COUNT = 5;
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * A sheet change: the section's top rule inks in from the left as it scrolls into view
 * and the sheet number in the tab rolls over from the previous sheet. Decorative only;
 * the section's own eyebrow and heading carry the meaning.
 */
export function SheetHead({ sheet, title }: { sheet: number; title: string }) {
  return <div className={styles.head} aria-hidden="true">
    <span className={styles.rule}><span className={styles.ink}/></span>
    <span className={styles.tab}>SHEET <span className={styles.roll}><span className={styles.digits}><span>{pad(sheet - 1)}</span><span>{pad(sheet)}</span></span></span> / {pad(SHEET_COUNT)}<span className={styles.title}> · {title}</span></span>
  </div>;
}
