'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Layers, RotateCcw, X } from 'lucide-react';
import { scenes, type WorkItem } from '@/lib/scenes';
import type { Architecture } from '@/lib/narration';
import { cue } from './sound';
import { SceneArt } from './scene-art';
import { truckOptions } from '../demos/apps/wrap-quote-agent/prices';
import { motionReduced } from '../tour/motion';
import './lab.css';

const titles = ['Input', 'Decision', 'Output'];
const anchors: Record<string, string> = {
  'voice-agent': '10 AM',
  growstack: 'city',
  mychatpdf: 'p. 4',
  sketchapaw: 'Puppy',
  urecruits: 'Interview',
  zyberon: 'T-shirt',
  'trading-engine': 'Feed',
  'workforce-engine': 'Job 082',
  'epulse-discovery': 'Expo',
  'wrap-quote-agent': 'F-150',
  'hotel-social-n8n': 'Guest DM',
  'social-autonomous-n8n': 'Comment',
};
const sample = {
  Pune: [
    ['North', 'Asha · Design'],
    ['Alto', 'Leo · Sales'],
  ],
  Mumbai: [
    ['Orbit', 'Mira · Growth'],
    ['Field', 'Raj · Operations'],
  ],
};
const branches = ['Build an ad', 'Support', 'Publishing', 'Profit'];
const messages = ['Can I check in late?', 'Offers', 'Offers for June?'];
export function Compare({ initial = 0 }: { initial?: number }) {
  const [message, set] = useState(initial);
  const [side, select] = useState(0);
  return (
    <div className="compare">
      <h3>One message, two inboxes.</h3>
      <div className="choices">
        {messages.map((m, i) => (
          <button key={m} aria-pressed={message === i} onClick={() => set(i)}>
            {m}
          </button>
        ))}
      </div>
      <div className="compare-tabs choices">
        {['With approval', 'Autonomous'].map((s, i) => (
          <button key={s} aria-pressed={side === i} onClick={() => select(i)}>
            {s}
          </button>
        ))}
      </div>
      <div key={message} className="compare-grid">
        {['hotel-social-n8n', 'social-autonomous-n8n'].map((slug, i) => (
          <section key={slug} data-active={side === i}>
            <b>{i ? 'Autonomous' : 'With approval'}</b>
            <p>Guest comment → CRM</p>
            <p>
              {i
                ? message === 1
                  ? 'Exact phrase → ManyChat'
                  : 'No exact match → Reply'
                : 'Drafts → Slack review'}
            </p>
            <p>
              {i ? (message === 1 ? 'No duplicate · logged' : 'Reply queued · logged') : 'Waiting for approval'}
            </p>
            <Link href={'/projects/' + slug + '/?message=' + message + '#compare'}>
              Explore {i ? 'Social Inbox' : 'Hotel Social'} ↗
            </Link>
          </section>
        ))}
      </div>
    </div>
  );
}
export default function Lab({
  item,
  arch,
  close,
  inside = false,
}: {
  item: WorkItem;
  arch: Architecture;
  close: () => void;
  inside?: boolean;
}) {
  const slug = item.id,
    scene = scenes[slug];
  const [cut, toggle] = useState(inside);
  const [step, go] = useState(2),
    [alt, change] = useState(false);
  const [choice, choose] = useState(0),
    [approved, approve] = useState(false);
  const [seam, slide] = useState<number | undefined>();
  const [message, setMessage] = useState(0);
  const [playing, play] = useState(false);
  const [layer, select] = useState(0);
  const modal = useRef<HTMLDialogElement>(null);
  const hold = useRef<number | undefined>(undefined);
  const release = () => clearTimeout(hold.current);
  const city = alt ? 'Mumbai' : 'Pune';
  const path =
    slug === 'voice-agent'
      ? [1, 2, 5]
      : slug === 'mychatpdf'
        ? [1, 2, 4]
        : slug === 'urecruits'
          ? [0, 1, 2]
          : slug === 'zyberon'
            ? [1, 5, 6]
            : slug === 'growstack'
              ? [0, 2, 3]
              : [0, Math.floor(scene.keys.length / 2), scene.keys.length - 1];
  const layers = path.map((i) => arch.steps[scene.chapters[i]]);
  const social = slug === 'hotel-social-n8n' || slug === 'social-autonomous-n8n';
  const jump = scene.keys[path[layer]];
  useEffect(() => {
    const node = modal.current!;
    node.showModal();
    const m = Number(new URL(location.href).searchParams.get('message'));
    if (messages[m]) setMessage(m);
    if (location.hash === '#compare')
      node.querySelector('.compare')?.scrollIntoView({ block: 'end', behavior: 'instant' });
    dispatchEvent(new Event('portfolio:takeover'));
    return () => {
      release();
      node.close();
    };
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (document.hidden || motionReduced()) {
        play(false);
        go(2);
        return;
      }
      if (step === 1) {
        play(false);
        cue(slug === 'sketchapaw' ? 'wood' : 'done');
      }
      go(step + 1);
    }, 950);
    return () => clearTimeout(timer);
  }, [playing, step, slug]);
  function reset() {
    play(false);
    go(2);
    change(false);
    approve(false);
    choose(0);
    slide(undefined);
    toggle(false);
    select(0);
  }
  function chapter(e: React.MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (e.currentTarget.pathname === location.pathname) {
      e.preventDefault();
      history.pushState(history.state, '', e.currentTarget.href);
      dispatchEvent(new Event('portfolio:chapter'));
    }
    close();
  }
  return (
    <dialog
      className="lab"
      ref={modal}
      aria-label={item.name + ' interactive sample'}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <article>
        <header>
          <span className="eyebrow">
            {item.no} / {item.name} · Sample data
          </span>
          <button onClick={close} aria-label="Close sample">
            <X size={20} />
          </button>
        </header>
        <div className="lab-grid">
          <div className="bench">
            {cut ? (
              <div className="cutaway" data-hint="See inside">
                {layers.map((l, i) => (
                  <button
                    key={i}
                    aria-pressed={layer === i}
                    onClick={() => {
                      select(i);
                      cue('tap');
                    }}
                  >
                    <span>
                      {titles[i]}　/　{anchors[slug]}
                    </span>
                    <b>{l.title}</b>
                    <i />
                  </button>
                ))}
              </div>
            ) : (
              <div
                className="orb"
                onDragStart={(e) => e.preventDefault()}
                onPointerDown={(e) => {
                  if (!e.isPrimary || e.button !== 0) return;
                  release();
                  hold.current = window.setTimeout(() => {
                    play(false);
                    toggle(true);
                    cue('paper');
                  }, 500);
                }}
                onPointerUp={release}
                onPointerLeave={release}
                onPointerCancel={release}
              >
                <SceneArt {...{ item, step, alt, seam, approved, choice }} />
              </div>
            )}
          </div>
          <div>
            <h2>{cut ? 'See inside.' : scene.headline[0] + ' ' + scene.headline[1]}</h2>
            <div className="choices">
              <button
                onClick={() => {
                  toggle(!cut);
                  play(false);
                  cue('paper');
                }}
                aria-pressed={cut}
              >
                <Layers size={16} />
                {cut ? 'See outcome' : 'See inside'}
              </button>
              <button onClick={reset}>
                <RotateCcw size={14} /> Reset
              </button>
            </div>
            {cut ? (
              <div key={layer} className="explain">
                <h3>{layers[layer].title}</h3>
                <p>{layers[layer].text}</p>
                <p>{layers[layer].nodes.map((n) => arch.nodes.find((nd) => nd.id === n)?.label).join(' → ')}</p>
                <Link onClick={chapter} href={'/projects/' + slug + '/?step=' + jump}>
                  Go to chapter ↗
                </Link>
              </div>
            ) : (
              <>
                <div className="choices">
                  {scene.stops.map((stop, i) => (
                    <button
                      key={stop}
                      aria-pressed={step === i}
                      onClick={() => {
                        play(false);
                        go(i);
                        slide(undefined);
                        cue('tap');
                      }}
                    >
                      {stop}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      reset();
                      go(0);
                      play(true);
                    }}
                  >
                    Replay
                  </button>
                </div>
                <input
                  className="lab-scrub"
                  aria-label="Sample stage"
                  type="range"
                  min={0}
                  max={2}
                  step={1}
                  value={step}
                  onChange={(e) => {
                    play(false);
                    go(+e.target.value);
                  }}
                />
                <p aria-live="polite">{alt ? scene.alternate : scene.result}</p>
                <div className="choices">
                  <button
                    className="what"
                    aria-pressed={alt}
                    onClick={() => {
                      reset();
                      change(!alt);
                      cue(slug === 'sketchapaw' ? 'wood' : 'tap');
                    }}
                  >
                    What if?　{scene.variant}
                  </button>
                </div>
                {slug === 'growstack' && (
                  <>
                    <p>
                      SELECT * FROM companies WHERE city = <mark>‘{city}’</mark>
                    </p>
                    <div className="choices">
                      {sample[city].map(([name], i) => (
                        <button key={name} aria-pressed={choice === i} onClick={() => choose(i)}>
                          {name}
                        </button>
                      ))}
                    </div>
                    <p>
                      {sample[city][choice][0]} → {sample[city][choice][1]}
                    </p>
                  </>
                )}
                {slug === 'sketchapaw' && (
                  <label data-hint="Drag">
                    Photo → Print
                    <input
                      aria-label="Photo to print"
                      type="range"
                      value={seam ?? (step ? 100 : 0)}
                      onChange={(e) => {
                        play(false);
                        slide(+e.target.value);
                      }}
                    />
                  </label>
                )}
                {slug === 'zyberon' && (
                  <>
                    <div className="choices">
                      {branches.map((b, i) => (
                        <button onClick={() => choose(i)} key={b} aria-pressed={choice === i}>
                          {b}
                        </button>
                      ))}
                    </div>
                    <p>
                      {
                        [
                          'Product URL → Creative → Meta review',
                          'Product details → Support reply draft',
                          'Product media → Social post draft',
                          'Order data → Revenue and cost review',
                        ][choice]
                      }
                    </p>
                  </>
                )}
                {slug === 'epulse-discovery' && (
                  <details>
                    <summary>Inspect the evidence</summary>
                    <p>
                      Expo · Organizer page, June 14
                      <br />
                      Expo · Venue calendar, June {alt ? 15 : 14}
                    </p>
                  </details>
                )}
                {slug === 'wrap-quote-agent' && !alt && (
                  <>
                    <div className="choices">
                      {truckOptions.map((option, i) => (
                        <button key={option.label} onClick={() => choose(i)} aria-pressed={choice === i}>
                          {option.label}
                        </button>
                      ))}
                    </div>
                    <p aria-live="polite">
                      {truckOptions[choice].label} · F-150 × 1 → ${truckOptions[choice].cost} from the sample catalog.
                    </p>
                  </>
                )}
                {slug === 'mychatpdf' && (
                  <blockquote>§ 4　Termination requires 90 days’ written notice.</blockquote>
                )}
                {slug === 'hotel-social-n8n' && !alt && (
                  <div className="choices">
                    {['Offer help', 'Ask for details', 'Escalate'].map((label, i) => (
                      <button
                        key={label}
                        aria-pressed={choice === i}
                        disabled={approved}
                        onClick={() => choose(i)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {(slug === 'workforce-engine' || slug === 'hotel-social-n8n') && !alt && (
                  <div className="choices">
                    <button
                      disabled={approved}
                      onClick={() => {
                        approve(true);
                        go(2);
                        cue('done');
                      }}
                    >
                      {approved
                        ? 'Approved ✓'
                        : slug === 'workforce-engine'
                          ? 'Approve and resume'
                          : 'Approve reply'}
                    </button>
                  </div>
                )}
                <Link
                  className="lab-open"
                  onClick={chapter}
                  href={'/projects/' + slug + '/?step=' + scene.keys[0]}
                >
                  Try demo <ArrowUpRight size={16} />
                </Link>
              </>
            )}
          </div>
        </div>
        {social && <Compare key={message} initial={message} />}
      </article>
    </dialog>
  );
}
