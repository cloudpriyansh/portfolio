import type { CSSProperties, ReactNode } from 'react';
import { pad } from './meta';
import { runs, type Mark, type Output, type RunStep } from './runs';
import styles from './one-run.module.css';

/*
 * Fig. NN.n · One run: a single sample request (runs.ts) drawn through the project's system. The pen sits at a fixed
 * height of the screen while the sheet scrolls past it, so the line, its nodes and every output are inked as they
 * reach that height (one-run.module.css). Server-rendered, no client JS. Without scroll timelines, with reduced motion
 * or html[data-motion=paused]: the finished drawing.
 */

type Vars = CSSProperties & Record<`--${string}`, string | number>;
/** Each step is a named view timeline; the names in the label column follow it (timeline-scope on the section). */
const timeline = (i: number): Vars => ({ '--t': `--run-${i + 1}` });

export const hasRun = (slug: string) => !!runs[slug];
/** The class for the section that holds both the names and the sheet. */
export const runScope = styles.scope;

/** The step names beside the sheet. The sheet's own list carries them for assistive tech and for phones. */
export function RunNames({ slug }: { slug: string }) {
  return <ol className={styles.names} aria-hidden="true">
    {runs[slug].map((step, i) => <li key={step.title} style={timeline(i)}>
      <span className={styles.no}>{pad(i + 1)}</span><span className={styles.nameText}>{step.title}</span>
      <span className={styles.state}><span>drawing</span><span>drawn</span></span>
    </li>)}
  </ol>;
}

export function OneRun({ slug, figure, name }: { slug: string; figure: string; name: string }) {
  const steps = runs[slug];
  return <figure className={styles.fig}>
    <figcaption className={styles.head}>
      <span>Fig. {figure} · <i>One run · sample data</i></span>
      <span className="max-[760px]:hidden" aria-hidden="true">01 to {pad(steps.length)} · read top to bottom</span>
    </figcaption>
    <div className={styles.sheet}>
      <span className={styles.rail} aria-hidden="true"><span className={styles.line}/><span className={styles.pen}/></span>
      <ol className={styles.steps} aria-label={`One sample request through ${name}`}>
        {steps.map((step, i) => <Step key={step.title} step={step} i={i}/>)}
      </ol>
    </div>
  </figure>;
}

function Step({ step, i }: { step: RunStep; i: number }) {
  return <li className={styles.step} style={timeline(i)}>
    <span className={styles.node} aria-hidden="true"/>
    <h3 className={`${styles.name} min-[901px]:sr-only`}><span className={styles.no} aria-hidden="true">{pad(i + 1)}</span>{step.title}</h3>
    <p className={styles.kind}>{step.label}</p>
    <Out out={step.out}/>
    {step.note && <p className={`${styles.note} ${styles.in}`}>{step.note}</p>}
  </li>;
}

/** A sheet of paper laid on the grid: pencilled (dashed) until the pen reaches it, then inked. */
const Paper = ({ className = '', children }: { className?: string; children: ReactNode }) =>
  <div className={`${styles.paper} ${className}`}><span className={styles.ink} aria-hidden="true"/>{children}</div>;

const MARK: Record<Mark, { d: string; say: string }> = {
  pass: { d: 'M3.5 8.5 6.5 11.5 12.5 4.5', say: 'Passed' },
  stop: { d: 'M4.5 4.5 11.5 11.5M11.5 4.5 4.5 11.5', say: 'Stopped here' },
  skip: { d: 'M4 8H12', say: 'Skipped' },
};

/** Keywords, names and values in a line of SQL or JSON. */
const ink = (line: string) => line.split(/("[^"]*"(?=:)|"[^"]*"|'[^']*'|\b[A-Z]{2,}\b(?=[ ,]|$))/).map((part, k) =>
  k % 2 === 0 ? part : <span key={k} className={/^['"]/.test(part) && !line.trimStart().startsWith(`${part}:`) ? 'text-accent' : 'font-semibold'}>{part}</span>);

function Out({ out }: { out: Output }) {
  switch (out.as) {
    case 'ask': return <p className={`${styles.ask} ${styles.in}`}>{out.text}</p>;
    case 'talk': return <div className="grid gap-3">
      {out.lines.map(line => <Paper key={line.text} className={`${styles.bubble}${line.out ? ` ${styles.reply}` : ''}`}>
        <p className={styles.in}><b>{line.who}</b>{line.text}</p>
      </Paper>)}
    </div>;
    case 'chips': return <ul className={styles.chips}>
      {out.items.map(([key, value], i) => <li key={value} className={styles.in} style={{ '--i': i } as Vars}><b>{key}</b> {value}</li>)}
    </ul>;
    case 'record': return <Paper><dl className={styles.record}>
      {out.items.map(([key, value], i) => <div key={key} className={styles.in} style={{ '--i': i % 3 } as Vars}><dt>{key}</dt><dd>{value}</dd></div>)}
    </dl></Paper>;
    case 'code': return <Paper><pre className={styles.code}><code>
      {out.lines.map((line, i) => <span key={i} className={styles.type}><span>{ink(line)}{'\n'}</span></span>)}
    </code></pre></Paper>;
    case 'table': return <Paper><table className={styles.table}>
      <thead><tr>{out.head.map(cell => <th key={cell} scope="col">{cell}</th>)}</tr></thead>
      <tbody>{out.rows.map((row, i) => <tr key={i} className={`${styles.in}${out.now === i ? ` ${styles.now}` : ''}`}>
        {row.map((cell, k) => <td key={k}>{cell}{k === 0 && out.now === i && <span className="sr-only"> (this run)</span>}</td>)}
      </tr>)}</tbody>
      {out.total && <tfoot><tr className={styles.in}><th scope="row" colSpan={out.head.length - 1}>{out.total[0]}</th><td>{out.total[1]}</td></tr></tfoot>}
    </table></Paper>;
    case 'checks': return <Paper><ul className={styles.checks}>
      {out.items.map(({ label, detail, mark }) => <li key={label} className={styles.in} data-mark={mark}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d={MARK[mark].d}/></svg>
        <span className="sr-only">{MARK[mark].say}: </span><b>{label}</b><span>{detail}</span>
      </li>)}
    </ul></Paper>;
    case 'pick': return <Paper><ul className={styles.pick} data-through={out.through || undefined} style={{ '--n': out.options.length } as Vars}>
      {out.options.map((option, i) => <li key={option} data-on={i === out.picked || (out.through && i < out.picked) || undefined} data-end={i === out.picked || undefined} style={{ '--i': i } as Vars}>
        <span className={styles.in}>{option}{i === out.picked && !out.through && <span className="sr-only"> (chosen)</span>}</span>
      </li>)}
    </ul></Paper>;
    case 'passages': return <ul className="m-0 grid list-none gap-3 p-0">
      {out.items.map(({ page, text }) => <li key={text}><Paper className={styles.slip}><p className={styles.in}><b>Page {page}</b>{text}</p></Paper></li>)}
    </ul>;
    case 'answer': return <p className={styles.answer}>
      {out.parts.map(({ text, cite }) => <span key={text} className={styles.in}>{text.slice(0, text.lastIndexOf(' '))} <span className="whitespace-nowrap">{text.slice(text.lastIndexOf(' ') + 1)} <b>p. {cite}</b></span></span>)}
    </p>;
    case 'card': return <Paper className={styles.card}>
      <p className={`${styles.app} ${styles.in}`}>{out.app}</p>
      <p className={`${styles.cardTitle} ${styles.in}`}>{out.title}</p>
      <p className={`${styles.cardBody} ${styles.in}`}>{out.body}</p>
      <ul className={styles.in}>{out.actions.map((action, i) => <li key={action} data-on={i === out.done || undefined}>{action}{i === out.done && <span className="sr-only"> (chosen)</span>}</li>)}</ul>
      <span className={styles.stamp}><span>{out.stamp}</span></span>
    </Paper>;
    case 'prints': return <div className={styles.prints}>
      {out.images.map(({ src, alt, caption }, i) => <figure key={src} style={{ '--i': i } as Vars}>
        {/* The first print is laid down; the last one is painted by the pen as it travels down the sheet. */}
        <Paper><span className={styles.canvas}><span className={i ? styles.paint : styles.in}><img src={src} alt={alt} width={420} height={560} loading="lazy" decoding="async"/></span></span></Paper>
        <figcaption>{caption}</figcaption>
      </figure>)}
    </div>;
  }
}
