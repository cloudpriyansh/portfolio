import { scenes } from '@/lib/scenes';
import { Fragment, type CSSProperties } from 'react';
import { architectures, type Architecture } from '@/lib/narration';
import { projects } from '@/lib/content';
import { frame, sheetLayout, stripLayout, type Layout } from './arch-drawing/geometry';
import styles from './arch-drawing.module.css';

/*
 * Fig. NN.n · System drawing: the project's `architectures[slug]` graph (lib/narration.ts, the same data as the home
 * plates and the narrated walkthrough) drawn on a grid sheet. Server-rendered SVG, no client JS.
 *
 * Desktop: a ~250vh container pins the sheet. On its view timeline (--arch, inset to the pinned span) the frames and
 * leaders ink column by column (stroke-dashoffset, pathLength 1) and the labels fade in; then each walkthrough step
 * lights its frames and leaders (accent overlays, opacity only), a dot travels the main data path (offset-path) and
 * the step legend draws its rule. Phones: the columns become bands, top to bottom, inked as they scroll in; no pin.
 * Without scroll timelines, with reduced motion or html[data-motion=paused]: the finished drawing, static.
 *
 * Every animated element carries its own range in --r (desktop) / --rm (phones) so one stylesheet serves every graph.
 */

type Vars = CSSProperties & Record<`--${string}`, string | number>;
const pct = (n: number) => `${Math.round(n * 100) / 100}%`;
const contain = (a: number, b: number) => `contain ${pct(a)} contain ${pct(b)}`;
// Strip: a point y (viewBox units) is at viewport height P once the figure's cover progress has run
// y·scale + offset + (100 − P)vh. --ms is the strip's px per unit, --mo the chrome above it (module CSS).
const at = (y: number, vh: number) => `calc(${Math.round(y)} * var(--ms) + var(--mo) + ${vh}vh)`;
const cover = (y1: number, v1: number, y2: number, v2: number) => `cover ${at(y1, v1)} cover ${at(y2, v2)}`;

const INK_START = 2, INK_END = 40, STEP_START = 44, STEP_END = 92;
const KIND: Record<string, string> = { input: 'Input', service: 'Service', ai: 'AI', data: 'Data', guard: 'Guard', human: 'Human', external: 'External', output: 'Output' };

/** Keyframes for the desktop dot: it runs the main path's leaders for step k while step k lights, and waits between. */
function dotKeyframes(name: string, layout: Layout, steps: number) {
  const { segments, length } = layout.main;
  const frames: string[] = ['0%{offset-distance:0%;opacity:0}', '2%{opacity:1}'];
  let run = 0;
  const starts = segments.map(s => { const at0 = run; run += s.len; return at0; });
  for (let k = 0; k < steps; k++) {
    const idx = segments.map((s, i) => (s.step === k ? i : -1)).filter(i => i >= 0);
    if (!idx.length || !length) continue;
    const from = starts[idx[0]] / length * 100, to = (starts[idx.at(-1)!] + segments[idx.at(-1)!].len) / length * 100;
    frames.push(`${pct((k + .04) / steps * 100)}{offset-distance:${pct(from)}}`, `${pct((k + .42) / steps * 100)}{offset-distance:${pct(to)}}`);
  }
  frames.push('100%{offset-distance:100%;opacity:1}');
  return `@keyframes ${name}{${frames.join('')}}`;
}

/** Frames, glyphs and fills merged per band; leaders merged per source band; overlays merged per step. */
function groups(arch: Architecture, layout: Layout) {
  const bands = Array.from({ length: layout.bands }, (_, b) => {
    const nodes = layout.nodes.filter(n => n.band === b);
    const shapes = nodes.map(n => frame(n.kind, n.box));
    return {
      b, nodes,
      fill: shapes.map(s => s.outline).join(''),
      ink: shapes.map(s => s.outline + s.glyph).join(''),
      leaders: layout.edges.filter(e => e.band === b).map(e => e.d + e.arrow).join(''),
    };
  }).filter(g => g.nodes.length);
  const steps = arch.steps.map((step, k) => {
    const nodes = layout.nodes.filter(n => step.nodes.includes(n.id));
    return {
      k, step, nodes,
      lit: nodes.map(n => frame(n.kind, n.box).outline).join(''),
      ring: nodes.map(n => frame(n.kind, n.box, 5).outline).join(''),
      leaders: layout.edges.filter(e => e.step === k).map(e => e.d + e.arrow).join(''),
    };
  });
  return { bands, steps };
}

function Drawing({ arch, layout, mode, slug }: { arch: Architecture; layout: Layout; mode: 'sheet' | 'strip'; slug: string }) {
  const sheet = mode === 'sheet';
  const { bands, steps } = groups(arch, layout);
  const n = arch.steps.length, span = (INK_END - INK_START) / bands.length, W = (STEP_END - STEP_START) / n;
  // Desktop ranges, in % of the pinned span.
  const inkR = (i: number, a: number, b: number) => contain(INK_START + (i + a) * span, INK_START + (i + b) * span);
  const stepR = (k: number, len: number) => contain(STEP_START + k * W, STEP_START + (k + len) * W);
  // Phone ranges, by where each band sits on the strip.
  const bandTop = (i: number) => Math.min(...bands[i].nodes.map(nd => nd.box.y));
  const bandBottom = (i: number) => Math.max(...bands[i].nodes.map(nd => nd.box.y + nd.box.h));
  const stepY: number[] = [];
  steps.forEach(({ nodes }, k) => {
    const y = nodes.length ? Math.max(...nodes.map(nd => nd.box.y + nd.box.h)) : 0;
    stepY.push(Math.max(y, k ? stepY[k - 1] + 36 : 0));
  });
  const ids = layout.nodes;
  const firstY = ids.length ? Math.min(...ids.map(nd => nd.box.y + nd.box.h / 2)) : 0;
  const lastY = ids.length ? Math.max(...ids.map(nd => nd.box.y + nd.box.h / 2)) : 0;
  const dotName = `arch-dot-${slug.replace(/[^a-z0-9-]/gi, '')}`;
  const r = (desktop: string, phone: string): Vars => ({ '--r': sheet ? desktop : phone });

  return <div className={`${styles.plot} ${sheet ? styles.sheetPlot : styles.stripPlot}`}
    style={{ '--vw': layout.vw, '--vh': layout.vh } as Vars}>
    <svg className={styles.svg} viewBox={`0 0 ${layout.vw} ${layout.vh}`} aria-hidden="true" focusable="false">
      {/* Leaders first, under the frames' paper, so a leader that has to pass a frame runs beneath it. */}
      {bands.map((g, i) => g.leaders && <path key={g.b} className={styles.leader} d={g.leaders} pathLength={1}
        style={r(inkR(i, .75, 1.45), cover(bandBottom(i), 12, bandBottom(i), 34))}/>)}
      {steps.map(({ k, leaders }) => leaders && <path key={k} className={styles.litLeader} d={leaders} pathLength={1}
        style={r(stepR(k, 1.25), cover(stepY[k], 36, stepY[k], 66))}/>)}
      {bands.map((g, i) => <Fragment key={g.b}>
        <path className={styles.fill} d={g.fill} style={r(inkR(i, 0, .5), cover(bandTop(i), 10, bandTop(i), 24))}/>
        <path className={styles.ink} d={g.ink} pathLength={1} style={r(inkR(i, 0, 1), cover(bandTop(i), 8, bandTop(i), 36))}/>
      </Fragment>)}
      {steps.map(({ k, lit, ring }) => <Fragment key={k}>
        {lit && <path className={styles.lit} d={lit} style={r(stepR(k, 1.25), cover(stepY[k], 36, stepY[k], 66))}/>}
        {sheet && ring && <path className={styles.ring} d={ring} style={r(stepR(k, 1), '')}/>}
      </Fragment>)}
      {layout.main.d && <circle className={sheet ? styles.dot : `${styles.dot} ${styles.dotStrip}`} r={4.5}
        style={{ offsetPath: `path('${layout.main.d}')`, '--dot': dotName,
          ...r(contain(STEP_START, STEP_END), cover(firstY, 50, lastY, 50)) } as Vars}/>}
    </svg>
    {sheet && layout.main.d && <style>{dotKeyframes(dotName, layout, n)}</style>}
    <ol className={styles.marks} aria-hidden="true">
      {layout.bandMarks.map(m => <li key={m.letter} style={{ left: pct(m.x / layout.vw * 100), top: sheet ? undefined : pct(m.y / layout.vh * 100) }}>{m.letter}</li>)}
    </ol>
    <ul className={styles.labels} aria-label="Components, column by column">
      {layout.nodes.map(nd => {
        const i = bands.findIndex(g => g.b === nd.band);
        return <li key={nd.id} className={styles.node} data-kind={nd.kind}
          style={{ left: pct(nd.box.x / layout.vw * 100), top: pct(nd.box.y / layout.vh * 100),
            width: pct(nd.box.w / layout.vw * 100), height: pct(nd.box.h / layout.vh * 100),
            ...r(inkR(i, .55, 1.05), cover(nd.box.y, 22, nd.box.y, 40)) } as Vars}>
          {scenes[slug]&&<button className="arch-target" aria-label={'Play chapter for '+nd.label} data-node-step={Math.max(0,scenes[slug].chapters.indexOf(arch.steps.findIndex(s=>s.nodes.includes(nd.id))))} data-node-band={arch.steps.findIndex(s=>s.nodes.includes(nd.id))}/>}
          <span className={styles.kind}>{KIND[nd.kind]}</span>
          <span className={styles.label}>{nd.label}</span>
          {nd.note && <span className={styles.note}>{nd.note}</span>}
        </li>;
      })}
    </ul>
  </div>;
}

/** `figure` is the figure number the page gives it (e.g. "07.5", its section's reference); defaults to NN.3. */
export function ArchDrawing({ slug, figure }: { slug: string; figure?: string }) {
  const arch = architectures[slug];
  if (!arch || !arch.nodes.length) return null;
  const index = projects.findIndex(p => p.id === slug);
  const fig = String((index < 0 ? 0 : index) + 1).padStart(2, '0');
  const sheet = sheetLayout(arch), strip = stripLayout(arch);
  const letters = `${sheet.bandMarks[0].letter}–${sheet.bandMarks.at(-1)!.letter}`;
  const n = arch.steps.length, W = (STEP_END - STEP_START) / n;
  const stripSteps = arch.steps.map(step => {
    const ys = strip.nodes.filter(nd => step.nodes.includes(nd.id)).map(nd => nd.box.y + nd.box.h);
    return ys.length ? Math.max(...ys) : 0;
  }).reduce<number[]>((acc, y, k) => [...acc, Math.max(y, k ? acc[k - 1] + 36 : 0)], []);

  return <div className={styles.pin} style={{ '--vw': sheet.vw, '--vh': sheet.vh } as Vars}><div className={styles.track}>
    <figure className={styles.fig}>
      <figcaption className={styles.head}>
        <span>Fig. {figure ?? `${fig}.3`} · <i>System drawing</i></span>
        <span className={styles.hint} aria-hidden="true">{letters}<span className={styles.wide}> · read left to right</span></span>
      </figcaption>
      <div className={styles.sheet}>
        <Drawing arch={arch} layout={sheet} mode="sheet" slug={slug}/>
        <Drawing arch={arch} layout={strip} mode="strip" slug={slug}/>
      </div>
      <ol className={styles.legend} aria-label="Walkthrough steps" style={{ '--n': n } as Vars}>
        {arch.steps.map((step, k) => <li key={step.id} className={styles.step}
          style={{ '--r': contain(STEP_START + k * W, STEP_START + (k + 1.25) * W), '--rm': cover(stripSteps[k], 36, stripSteps[k], 66) } as Vars}>
          <b>{String(k + 1).padStart(2, '0')}</b><span>{step.title}</span>
        </li>)}
      </ol>
    </figure>
  </div></div>;
}
