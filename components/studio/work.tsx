'use client';
import { flushSync } from 'react-dom';
import { useEffect, useLayoutEffect, useState, useRef, type CSSProperties } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, LayoutGrid, List, Orbit, X, ArrowDown } from 'lucide-react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { groups, scenes, pad, type WorkItem } from '@/lib/scenes';
import { ProjectLink } from '../project-link';
import { motionReduced } from '../tour/motion';
import { Inspect } from './inspect';
import { cue } from './sound';
import { useActive } from './hooks';
import { useFilm } from './film/use-film';
import { colors, cuts, span, readTime } from './film/sequence';

const Space = dynamic(() => import('./film/space'), { ssr: false });
const empty = { group: 'All', query: '', layout: 'film', id: '', y: 0, time: 0 };
const key = 'work-position';
const change = (apply: () => void) => {
  if (!document.startViewTransition || motionReduced()) apply();
  else document.startViewTransition(apply);
};
function read() {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null') as typeof empty | null;
  } catch {
    return null;
  }
}

export function Work({ items }: { items: WorkItem[] }) {
  const [current, set] = useState(empty);
  const [preview, show] = useState('');
  const archive = current.layout !== 'film';
  const { root: ref, stage, canvas, controls, last, index, step } = useFilm(items, archive);
  const item = items[index],
    story = scenes[item.id];
  const drag = useRef<{ x: number; y: number } | null>(null);
  const outcomes = items.filter((p) => {
    const story = scenes[p.id];
    return (
      (current.group === 'All' || story?.group === current.group) &&
      [p.name, p.title, ...p.technologies, story?.result, story?.tags, story?.group]
        .join(' ')
        .toLowerCase()
        .includes(current.query.trim().toLowerCase())
    );
  });
  function manual() {
    dispatchEvent(new Event('portfolio:takeover'));
    cue('tap');
  }
  function pick(n: number, t = 0.12) {
    manual();
    controls.current?.jump(n, t);
  }
  function remember(id: string) {
    try {
      sessionStorage.setItem(key, JSON.stringify({ ...current, id, y: scrollY, time: last.current }));
    } catch {}
  }
  function layout(next: string) {
    manual();
    show('');
    const leaving = next === 'film';
    const time = last.current;
    change(() => {
      flushSync(() => set((prev) => ({ ...prev, layout: next })));
      if (leaving) {
        const { index, progress, transition } = readTime(time, items.length);
        controls.current?.jump(index, transition >= 0.5 ? 0 : progress, true);
        if (motionReduced() || ref.current?.hasAttribute('data-static'))
          ref.current?.scrollIntoView({ behavior: 'instant' });
        stage.current?.querySelector<HTMLElement>('.film-open')?.focus({ preventScroll: true });
      } else {
        ref.current?.scrollIntoView({ behavior: 'instant' });
        if (!archive) document.querySelector<HTMLElement>('.archive-top button')?.focus({ preventScroll: true });
      }
    });
  }
  useLayoutEffect(() => {
    const params = new URL(location.href).searchParams;
    const hash = (location.hash === '#work' && params.get('work')) || location.hash.slice(1);
    const saved = read();
    const id = items.some((i) => i.id === hash) ? hash : saved?.id;
    if (!id || (hash && hash !== 'work' && hash !== id)) return;
    const n = items.findIndex((i) => i.id === id);
    if (n < 0) return;
    const back = saved?.id === id ? saved : null;
    if (back) {
      last.current = back.time || 0;
      set({ ...back, layout: ['index', 'gallery', 'space'].includes(back.layout) ? back.layout : 'film' });
    }
    const timer = setTimeout(() => {
      if (!ref.current) return;
      if (params.has('work') && location.hash === '#work' && items.some((i) => i.id === hash)) {
        // Consume the deep link so later Back actions follow the visitor's most recent choice.
        params.delete('work');
        history.replaceState(history.state, '', location.pathname + (params.size ? '?' + params : '') + '#work');
      }
      try {
        sessionStorage.removeItem(key);
      } catch {}
      const article = document.getElementById(id);
      const returningToArchive = !!back && back.layout !== 'film';
      if (returningToArchive) {
        scrollTo({ top: back.y, behavior: 'instant' });
        const box = article?.getBoundingClientRect();
        if (box && (box.top < 76 || box.top > innerHeight - 70))
          article?.scrollIntoView({ block: 'center', behavior: 'instant' });
        (article?.querySelector('a') || document.getElementById('project-search'))?.focus({ preventScroll: true });
      } else {
        const point = back?.time;
        const savedPoint = typeof point === 'number' ? readTime(point, items.length) : null;
        const t =
          savedPoint && savedPoint.index === n ? (savedPoint.transition >= 0.5 ? 0 : savedPoint.progress) : 0.98;
        if (ref.current.hasAttribute('data-static')) ref.current.scrollIntoView({ behavior: 'instant' });
        controls.current?.jump(n, t, true);
        stage.current?.querySelector<HTMLElement>('.film-open')?.focus({ preventScroll: true });
      }
    }, 110);
    return () => clearTimeout(timer);
  }, [items, last, ref, stage, controls]);
  useEffect(() => {
    if (!archive || current.layout === 'space') return;
    const visible = new Map<Element, number>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.intersectionRatio > 0.45) visible.set(e.target, e.intersectionRatio);
          else visible.delete(e.target);
        });
        if (matchMedia('(pointer:coarse)').matches)
          show(Array.from(visible).sort((a, b) => b[1] - a[1])[0]?.[0].id || '');
        else show((prev) => (Array.from(visible.keys()).some((e) => e.id === prev) ? prev : ''));
      },
      { threshold: [0, 0.45, 0.8, 1], rootMargin: '-12% 0px -12%' },
    );
    ref.current?.querySelectorAll('[data-project-step]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [archive, current.group, current.query, current.layout, ref]);
  // A tour launched after browsing the index still needs its scroll stage.
  useEffect(() => {
    if (!archive) return;
    const close = () => flushSync(() => set((prev) => ({ ...prev, layout: 'film' })));
    addEventListener('portfolio:tour-start', close);
    return () => removeEventListener('portfolio:tour-start', close);
  }, [archive]);
  const title = item.name.split(' '),
    end = title.pop();
  const tint = colors[item.id] || colors.growstack;
  const sceneStyle = { '--shade': tint[0], '--glint': tint[1] } as CSSProperties;
  const open = (e: React.MouseEvent) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
      remember(item.id);
      dispatchEvent(new Event('portfolio:takeover'));
    }
  };
  return (
    <div
      className={'work-studio ' + (archive ? 'shelf-open' : '')}
      ref={ref}
      style={{ '--duration': span(items.length) * 116 + 'svh' } as CSSProperties}
    >
      {!archive && (
        <div
          id="work-stage"
          ref={stage}
          style={sceneStyle}
          data-project-step=""
          data-selected={item.id}
          onKeyDown={(e) => {
            if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
            const n = (
              { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 } as Record<
                string,
                number
              >
            )[e.key];
            if (n !== undefined) {
              e.preventDefault();
              pick(n);
            }
          }}
        >
          <div className="film-light" aria-hidden="true" />
          <div className="film-top">
            <div className="film-kicker">
              <span>Selected work</span>
              <strong>
                {pad(index + 1)} / {items.length}
              </strong>
            </div>
            <div>
              <button className="film-index" onClick={() => layout('index')}>
                <List size={17} />
                All {items.length} projects
              </button>
              <a href="#about" className="skip-work">
                Skip work <ArrowDown size={15} />
              </a>
            </div>
          </div>
          <div className="film-title" key={item.id} aria-live="polite" aria-atomic="true">
            <h2 id="work-title" data-long={item.name.length > 23}>
              {title.join(' ')} <em>{end}</em>
            </h2>
            <p>{story?.result || item.title}</p>
          </div>
          <div
            className="film-screen"
            data-film-art=""
            data-hint="Open"
            onPointerDown={(e) => {
              delete e.currentTarget.dataset.swipe;
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerCancel={() => (drag.current = null)}
            onPointerUp={(e) => {
              const d = drag.current;
              drag.current = null;
              if (!d) return;
              const dx = d.x - e.clientX;
              if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(d.y - e.clientY)) {
                pick(index + Math.sign(dx));
                e.currentTarget.dataset.swipe = 'yes';
              }
            }}
          >
            <canvas aria-hidden="true" ref={canvas} />
            <ProjectLink
              slug={item.id}
              prefetch={false}
              aria-label={'Open ' + item.name}
              onClick={(e) => {
                const el = e.currentTarget.parentElement!;
                if (el.dataset.swipe) {
                  delete el.dataset.swipe;
                  e.preventDefault();
                  return;
                }
                open(e);
              }}
            />
            <span aria-hidden="true" className="film-fallback">
              {story?.headline.join(' ') || item.name}
            </span>
          </div>
          <div className="film-foot">
            <div className="film-actions">
              <ProjectLink slug={item.id} prefetch={false} className="film-open" onClick={open}>
                Open project <ArrowUpRight size={18} />
              </ProjectLink>
              {story && <Inspect key={item.id} item={item} />}
            </div>
            {story && (
              <div className="film-steps" role="group" aria-label="Sample stages">
                <span>Sample</span>
                {story.stops.map((s, i) => (
                  <button key={i} aria-pressed={i === step} onClick={() => pick(index, cuts[i])}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div className="film-arrows">
              <button aria-label="Previous project" onClick={() => pick(index - 1)}>
                <ArrowLeft size={19} />
              </button>
              <button aria-label="Next project" onClick={() => pick(index + 1)}>
                <ArrowRight size={19} />
              </button>
            </div>
          </div>
          <div className="film-tracks" role="group" aria-label="Jump to a project">
            {items.map((i, n) => (
              <button
                key={i.id}
                title={i.name}
                aria-label={i.name}
                aria-pressed={index === n}
                data-past={n < index}
                onClick={() => pick(n)}
              >
                <span>{pad(n + 1)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {archive && (
        <div
          className="archive container"
          hidden={!archive}
          onKeyDown={(e) => {
            if (e.key === 'Escape') layout('film');
          }}
        >
          <div className="archive-top">
            <h2>
              All <span className="serif">projects.</span>
            </h2>
            <button onClick={() => layout('film')}>
              <X size={18} /> Back to work
            </button>
          </div>
          <div className="archive-tools">
            <input
              type="search"
              id="project-search"
              aria-label="Search projects and technologies"
              value={current.query}
              placeholder="Search projects or tools"
              onChange={(e) => {
                show('');
                set({ ...current, query: e.target.value });
              }}
            />
            <div>
              {['index', 'gallery', 'space'].map((l, i) => (
                <button aria-label={l} key={l} aria-pressed={l === current.layout} onClick={() => layout(l)}>
                  {i === 2 ? (
                    <>
                      <Orbit size={18} />
                      Space
                    </>
                  ) : i ? (
                    <LayoutGrid size={18} />
                  ) : (
                    <List size={18} />
                  )}
                </button>
              ))}
            </div>
            <div>
              {['All', ...groups].map((g) => (
                <button
                  key={g}
                  aria-pressed={g === current.group}
                  onClick={() => {
                    cue('tap');
                    show('');
                    change(() => set({ ...current, group: g }));
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
            <span role="status">
              {outcomes.length} {outcomes.length === 1 ? 'result' : 'results'}
            </span>
            <button onClick={() => set({ ...current, query: '', group: 'All' })}>Reset</button>
          </div>
          {!outcomes.length ? (
            <p role="status">No matching projects. Try another tool or reset the filters.</p>
          ) : current.layout === 'space' ? (
            <Space items={outcomes} remember={remember} initial={current.id || item.id} />
          ) : (
            <div className={'covers ' + current.layout}>
              {outcomes.map((p) => (
                <article
                  key={p.id}
                  id={archive ? p.id : undefined}
                  data-project-step=""
                  onFocus={() => show(p.id)}
                  onBlur={() => show('')}
                  onPointerEnter={(e) => {
                    if (e.pointerType === 'mouse') show(p.id);
                  }}
                  onPointerLeave={() => show('')}
                >
                  <ProjectLink
                    prefetch={false}
                    slug={p.id}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey) remember(p.id);
                    }}
                  >
                    <figure
                      className="project-visual"
                      data-hint="Open"
                      style={{ viewTransitionName: archive ? 'cover-' + p.id : undefined }}
                    >
                      <img data-project-image loading="lazy" width="480" height="300" src={p.poster} alt="" />
                      {archive && preview === p.id && p.video && <Clip src={p.video} />}
                    </figure>
                    <div>
                      <b>{p.name}</b>
                      <p>{p.title}</p>
                      <small>{p.technologies.join(' · ')}</small>
                    </div>
                  </ProjectLink>
                  <Link
                    prefetch={false}
                    href={'/projects/' + p.id + '/?play=1'}
                    onClick={(e) => {
                      if (!e.metaKey && !e.ctrlKey && !e.shiftKey) remember(p.id);
                    }}
                  >
                    Try demo ↗
                  </Link>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
function Clip({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const active = useActive(ref);
  useEffect(() => {
    const video = ref.current!;
    if (!active) return;
    const t = setTimeout(() => {
      video.src = src;
      video.play().then(
        () => video.classList.add('playing'),
        () => {},
      );
    }, 180);
    return () => {
      clearTimeout(t);
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [active, src]);
  return <video aria-hidden ref={ref} muted playsInline preload="none" />;
}
