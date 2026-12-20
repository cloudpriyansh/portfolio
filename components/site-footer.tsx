import { ArrowUp } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { profile } from '@/lib/content';
import { BrandMark } from './brand-mark';
import { SHEET_COUNT } from './sheet-head';

/** The return cell's markup, handed to a page that renders its own link there (a project's way back to the set). */
export type ReturnCell = { className: string; style: CSSProperties; children: ReactNode };

type Props = {
  /** The closing cell's label and line. Home: "Sheet 05 · End of set", "Drafted, then built." */
  close?: { label: string; line: ReactNode };
  /** The Discipline cell. Home: "Full-stack · AI". */
  discipline?: string;
  /** The numbering cell. Home: "Sheet", "05 / 05". */
  number?: { label: string; value: string };
  /** The return cell. Home: "Return to sheet 01", back to top. */
  back?: { label: string; value: string; icon: ReactNode; render: (cell: ReturnCell) => ReactNode };
};

/*
 * The footer is the drawing set's title block: who drew it, the discipline, the sheet, the status and the
 * revision, with one way back to the first sheet. Its rules draw in with a stagger when it is revealed
 * (app/globals.css, "Footer and shared marks"). A project page fills the same block with its own fields;
 * with no props it renders the home page's block.
 */
export function SiteFooter({ close, discipline, number, back }: Props = {}) {
  const now = new Date();
  const year = now.getFullYear();
  const sheet = `${String(SHEET_COUNT).padStart(2, '0')} / ${String(SHEET_COUNT).padStart(2, '0')}`;
  const cells: [string, ReactNode][] = [
    ['Drawn by', profile.name],
    ['Discipline', discipline ?? 'Full-stack · AI'],
    [number?.label ?? 'Sheet', number?.value ?? sheet],
    ['Status', <span key="status" className="tb-status">Available</span>],
    ['Revision', `Rev. ${year}.${String(now.getMonth() + 1).padStart(2, '0')}`],
    ['Scale', '1 : 1'],
  ];
  return <footer className="container site-footer">
    <div className="title-block" data-reveal>
      <div className="tb-cell tb-close" style={{ '--i': 0 } as CSSProperties}>
        {/* A project's line is longer than the home's: it is set a size down and kept clear of the mark. */}
        {close ? <span className="tb-label" style={{ paddingRight: 36 }}>{close.label}</span> : <span className="tb-label">Sheet {sheet.slice(0, 2)} · End of set</span>}
        {close ? <p className="tb-line" style={{ maxWidth: 'min(9em, 100% - 44px)', fontSize: 'clamp(30px, 2.9vw, 44px)', textWrap: 'balance' }}>{close.line}</p> : <p id="footer-line" className="tb-line">Drafted, then <span className="accent-serif">built.</span></p>}
        <BrandMark/>
      </div>
      {cells.map(([label, value], index) => <div key={label} className="tb-cell" style={{ '--i': index + 1 } as CSSProperties}><span className="tb-label">{label}</span><span className="tb-value">{value}</span></div>)}
      {back
        ? back.render({ className: 'tb-cell tb-return draw-link', style: { '--i': cells.length + 1, '--nx': '-3px', '--ny': '0px' } as CSSProperties,
          children: <><span className="tb-label">{back.label}</span><span className="tb-value">{back.value}</span>{back.icon}</> })
        : <a className="tb-cell tb-return draw-link" href="#top" style={{ '--i': cells.length + 1, '--nx': '0px', '--ny': '-3px' } as CSSProperties}><span className="tb-label">Return to sheet 01</span><span className="tb-value">Back to top</span><ArrowUp size={18}/></a>}
    </div>
    <div className="tb-foot"><p>© {year} {profile.name}</p><details><summary>Credits</summary><p>Manrope, DM Sans and Instrument Serif. Project art uses interface recreations and architecture drawings. Walkthroughs use sample data and recorded narration.</p></details></div>
  </footer>;
}
