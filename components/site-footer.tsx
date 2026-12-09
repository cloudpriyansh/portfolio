import { ArrowUp } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { profile } from '@/lib/content';
import { BrandMark } from './brand-mark';
import { SHEET_COUNT } from './sheet-head';

/*
 * The footer is the drawing set's title block: who drew it, the discipline, the sheet, the status and the
 * revision, with one way back to the first sheet. Its rules draw in with a stagger when it is revealed
 * (app/globals.css, "Footer and shared marks").
 */
export function SiteFooter() {
  const now = new Date();
  const year = now.getFullYear();
  const sheet = `${String(SHEET_COUNT).padStart(2, '0')} / ${String(SHEET_COUNT).padStart(2, '0')}`;
  const cells: [string, ReactNode][] = [
    ['Drawn by', profile.name],
    ['Discipline', 'Full-stack & Applied AI'],
    ['Sheet', sheet],
    ['Status', <span key="status" className="tb-status">Available</span>],
    ['Revision', `Rev. ${year}.${String(now.getMonth() + 1).padStart(2, '0')}`],
    ['Scale', '1 : 1'],
  ];
  return <footer className="container site-footer">
    <div className="title-block" data-reveal>
      <div className="tb-cell tb-close" style={{ '--i': 0 } as CSSProperties}>
        <span className="tb-label">Sheet {sheet.slice(0, 2)} · End of set</span>
        <p id="footer-line" className="tb-line">Drafted, then <span className="accent-serif">built.</span></p>
        <BrandMark/>
      </div>
      {cells.map(([label, value], index) => <div key={label} className="tb-cell" style={{ '--i': index + 1 } as CSSProperties}><span className="tb-label">{label}</span><span className="tb-value">{value}</span></div>)}
      <a className="tb-cell tb-return draw-link" href="#top" style={{ '--i': cells.length + 1, '--nx': '0px', '--ny': '-3px' } as CSSProperties}><span className="tb-label">Return to sheet 01</span><span className="tb-value">Back to top</span><ArrowUp size={18}/></a>
    </div>
    <div className="tb-foot"><p>© {year} {profile.name}</p><span>Built with intention. And a little AI.</span></div>
  </footer>;
}
