'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { BrandMark } from './brand-mark';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Moon, Sun, Pause, Play } from 'lucide-react';
import { track } from './analytics/track';
import { backTo, whereNow, type Place } from './hold-place';
import { DUR, springEase } from './motion-tokens';

// The header is the drawing's title block. On the home page the brand line rolls over to the current section
// ("02 / 05 · About": the number turns like a counter and the name is plotted in by a pen sweep). A project page
// shows the project's place in the set instead ("No. 07 / 12 · Hotel Social Media Agent", read from
// <main data-sheet-no data-sheet-of data-sheet-name>; the plain subtitle without them).
// The links work like pencil and ink: hovering draws a dashed construction outline that springs from link to link,
// and the solid "inked" pill springs to the current section (FLIP on transform, from geometry measured once per resize).
// The bottom edge is a ruler: graduations and one station per section resolve as the header tightens on scroll,
// the fill runs as you read and inks each station it passes. Ruler fill and tightening are CSS scroll timelines.
// On the first load of a document the parts settle in once, and a pen stroke registers the ruler.
const links = [{ label: 'Work', id: 'work' }, { label: 'About', id: 'about' }, { label: 'Stack', id: 'toolkit' }, { label: 'Experience', id: 'experience' }];
const sheets = [...links, { label: 'Contact', id: 'contact' }];
const pad = (n: number) => String(n).padStart(2, '0');
type Vars = CSSProperties & Record<`--${string}`, number>;
type Box = { left: number; width: number };
const v = (vars: Record<`--${string}`, number>) => vars as Vars;
// The section band (components/header.tsx IntersectionObserver): a section becomes current when its top passes 35% of the viewport.
const BAND = .35;
const READ_MS = 2000; // a section passed faster than this was not read
// The entrance plays once per document, not again when a client-side navigation mounts a new header.
let entered = false;

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused';
/** Moves a pill-shaped marker onto `next`; FLIPs from `from` with a spring when given. */
function glide(element: HTMLElement, from: Box | null, next: Box) {
  element.style.width = `${next.width}px`;
  element.style.transform = `translateX(${next.left}px)`;
  if (from && (from.left !== next.left || from.width !== next.width) && !still()) {
    element.animate([{ transform: `translateX(${from.left}px) scaleX(${from.width / next.width})` }, { transform: `translateX(${next.left}px)` }], { duration: DUR.enter, easing: springEase() });
  }
}
const Arrow = ({ size }: { size: number }) => <span className="cta-arrow" aria-hidden="true"><ArrowUpRight size={size}/><ArrowUpRight size={size}/></span>;

export function Header() {
  const pathname = usePathname();
  const home = pathname === '/' ? '' : '/';
  const [active, setActive] = useState('');
  const [project, setProject] = useState<{ no: string; of: string; name: string } | null>(null);
  const [stops, setStops] = useState<number[]>([]);
  const [entering, setEntering] = useState(!entered);
  const header = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);
  const geometry = useRef<Record<string, Box>>({});
  const pillAt = useRef<Box | null>(null);
  const ghostAt = useRef<Box | null>(null);
  // A clicked link holds the pill on its target while the page scrolls there, so it glides once instead of visiting every section.
  const lock = useRef<string | null>(null);
  const unhold = useRef<(() => void) | null>(null);
  const seen = useRef('');
  const [theme, setTheme] = useState('light');
  const [menu, setMenu] = useState(false);
  const [paused, setPaused] = useState(false);
  const changing = useRef(false);
  const held = useRef<{ place: Place | null; y?: number } | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sheet = sheets.findIndex(item => item.id === active);

  useEffect(() => {
    entered = true;
    const done = setTimeout(() => setEntering(false), DUR.hero + DUR.base);
    const root = document.documentElement; setTheme(root.dataset.theme || 'light');
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onSystem = () => { try { if (localStorage.getItem('portfolio-theme')) return; } catch {} const next = mq.matches ? 'dark' : 'light'; root.dataset.theme = next; setTheme(next); };
    try { const saved = localStorage.getItem('portfolio-motion') === 'paused'; setPaused(saved); root.dataset.motion = saved ? 'paused' : 'running'; } catch {}
    mq.addEventListener('change', onSystem); return () => { clearTimeout(done); mq.removeEventListener('change', onSystem); };
  }, []);
  useEffect(() => {
    // The hero's name on its way to the header (opening.tsx) would lie over the open menu.
    document.querySelector('[data-dock]')?.toggleAttribute('hidden', menu);
    if (menu) document.querySelector<HTMLAnchorElement>('#main-navigation a')?.focus(); const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && menu) { setMenu(false); menuButton.current?.focus(); } }; document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey); }, [menu]);

  // The current section: the last one (in page order) crossing a band near the top of the viewport.
  // A project page has no links or stations for its sections: there it only serves the visit report below.
  useEffect(() => {
    setMenu(false);
    if (pathname !== '/') {
      setActive('');
      const data = document.querySelector<HTMLElement>('main[data-project-detail]')?.dataset;
      setProject(data?.sheetNo && data.sheetOf && data.sheetName ? { no: data.sheetNo, of: data.sheetOf, name: data.sheetName } : null);
    } else setProject(null);
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section, main > div > section, main > nav'));
    const nameOf = (section: HTMLElement) => section === sections[0] ? '' : section.id || (section.getAttribute('aria-labelledby')?.replace('-title', '') ?? 'next project');
    const inBand = new Set<Element>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) inBand.add(entry.target); else inBand.delete(entry.target); });
      // Below the last section (the pile of sheets on phones) it is still the current one.
      const last = sections[sections.length - 1];
      const current = sections.filter(section => inBand.has(section)).pop() ?? (last && last.getBoundingClientRect().bottom < innerHeight * BAND ? last : undefined);
      if (current) seen.current = nameOf(current);
      if (current && !lock.current) setActive(nameOf(current));
    }, { rootMargin: `-18% 0px -${100 - BAND * 100}% 0px`, threshold: 0 });
    sections.forEach(section => observer.observe(section));
    // On the drafting table Contact lies in the middle of the screen, outside the band.
    const onTable = () => { seen.current = 'contact'; if (!lock.current) setActive('contact'); };
    addEventListener('portfolio:table-shown', onTable);
    return () => { observer.disconnect(); removeEventListener('portfolio:table-shown', onTable); };
  }, [pathname]);

  // The visit report: how long each section was read, sent as it is left. The clock stands still while the tab is hidden
  // and while the voice tour moves the page. A project's sections carry its name ("growstack: overview"): by the time
  // they are left for another page the address is already the next one's.
  const place = (pathname === '/' ? '' : `${pathname.split('/')[2]}: `) + (active || 'hero');
  useEffect(() => {
    const root = document.documentElement;
    let since = 0, read = 0;
    const run = (on: boolean) => {
      const now = performance.now();
      if (since) read += now - since;
      since = on ? now : 0;
      if (!on && read >= READ_MS) { track('section_read', { section: place, seconds: Math.round(read / 1000) }); read = 0; }
    };
    const check = () => run(!document.hidden && root.dataset.tour === undefined), leave = () => run(false);
    check();
    const tour = new MutationObserver(check);
    tour.observe(root, { attributes: true, attributeFilter: ['data-tour'] });
    // Added long before PostHog's own listeners, which send what is waiting as the page goes away.
    addEventListener('visibilitychange', check, true); addEventListener('pagehide', leave, true);
    return () => { tour.disconnect(); removeEventListener('visibilitychange', check, true); removeEventListener('pagehide', leave, true); leave(); };
  }, [place]);

  // Ruler stations: where each section becomes current, as a fraction of the page's scroll range (the ruler fill's own scale).
  // Measured on resize and when the page height changes (deferred sections render), never while scrolling.
  useEffect(() => {
    if (pathname !== '/') { setStops([]); return; }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const range = document.documentElement.scrollHeight - innerHeight;
      if (range <= 0) return;
      // Contact is pinned while the drafting table shows (enhance/table.ts): its place is where the section before it ends.
      const next = sheets.map(({ id }) => { const section = document.getElementById(id), box = (id === 'contact' ? section?.previousElementSibling : section)?.getBoundingClientRect(); return box ? Math.min(1, Math.max(0, Math.round(((id === 'contact' ? box.bottom : box.top) + scrollY - innerHeight * BAND) / range * 1e4) / 1e4)) : 0; });
      setStops(previous => previous.join() === next.join() ? previous : next);
    };
    const queue = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const resize = new ResizeObserver(queue);
    resize.observe(document.body); addEventListener('resize', queue);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); removeEventListener('resize', queue); };
  }, [pathname]);

  // Link geometry, read once per layout change and cached for the pill and the hover outline.
  const measure = useCallback(() => {
    const list = nav.current; if (!list) return;
    list.querySelectorAll<HTMLElement>('a[data-section]').forEach(link => { geometry.current[link.dataset.section!] = { left: link.offsetLeft, width: link.offsetWidth }; });
  }, []);
  const placePill = useCallback((animate: boolean) => {
    const element = pill.current; if (!element) return;
    const next = active && innerWidth > 900 ? geometry.current[active] : undefined;
    if (!next) { element.style.opacity = '0'; pillAt.current = null; return; }
    glide(element, animate ? pillAt.current : null, next);
    element.style.opacity = '1';
    pillAt.current = next;
  }, [active]);
  useLayoutEffect(() => { if (!Object.keys(geometry.current).length) measure(); placePill(true); }, [placePill, measure]);
  useEffect(() => {
    const onResize = () => { measure(); placePill(false); };
    addEventListener('resize', onResize);
    void document.fonts?.ready.then(onResize);
    return () => removeEventListener('resize', onResize);
  }, [placePill, measure]);

  // The construction outline follows a mouse between the links (touch and keyboard rely on the focus ring and the pill).
  function trace(event: React.PointerEvent<HTMLAnchorElement>) {
    const element = ghost.current, next = geometry.current[event.currentTarget.dataset.section!];
    if (event.pointerType !== 'mouse' || !element || !next || innerWidth <= 900) return;
    glide(element, ghostAt.current, next);
    element.style.opacity = '1';
    ghostAt.current = next;
  }
  function untrace() { if (ghost.current) ghost.current.style.opacity = '0'; ghostAt.current = null; }
  function go(id: string) {
    setMenu(false);
    if (pathname !== '/') return;
    unhold.current?.();
    lock.current = id; setActive(id);
    let arm = 0, timer = 0;
    const release = () => { clearTimeout(arm); clearTimeout(timer); removeEventListener('scrollend', release); unhold.current = null; lock.current = null; if (seen.current) setActive(seen.current); };
    unhold.current = release;
    // scrollend ends the hold; the timer covers browsers without it and clicks that don't scroll.
    arm = window.setTimeout(() => addEventListener('scrollend', release), DUR.instant);
    timer = window.setTimeout(release, DUR.scene + DUR.base);
  }

  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => { if (!header.current?.contains(event.target as Node)) setMenu(false); };
    const onResize = () => { if (innerWidth > 900) setMenu(false); };
    document.addEventListener('pointerdown', outside); window.addEventListener('resize', onResize);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', onResize); };
  }, [menu]);

  // Day/night: a blueprint wave leaves the switch (enhance/blueprint.ts). It loads once the page is idle, or as the
  // pointer or the focus reaches the switch; without it, with reduced motion or while paused the colors simply change.
  const wave = useRef<Promise<typeof import('./enhance/blueprint') | null> | null>(null);
  const loadWave = useCallback(() => wave.current ??= import('./enhance/blueprint').then(module => { module.warm(); return module; }, () => { wave.current = null; return null; }), []);
  useEffect(() => {
    const timer = setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(() => void loadWave()) : void loadWave()), DUR.scene * 2.5);
    return () => clearTimeout(timer);
  }, [loadWave]);
  async function toggleTheme(e: React.MouseEvent<HTMLButtonElement>) {
    if (changing.current) return;
    changing.current = true;
    const next = theme === 'light' ? 'dark' : 'light', root = document.documentElement;
    const box = e.currentTarget.getBoundingClientRect(), x = e.clientX || box.x + box.width / 2, y = e.clientY || box.y + box.height / 2;
    const update = () => { root.dataset.theme = next; setTheme(next); try { localStorage.setItem('portfolio-theme', next); } catch {} };
    try {
      track('theme_changed', { to: next });
      // Nor does it run while the tour covers the page between two sections: it would photograph the wrong one.
      const module = 'startViewTransition' in document && !still() && !document.querySelector('[data-dip=on]') ? await Promise.race([loadWave(), new Promise<null>(resolve => setTimeout(resolve, DUR.quick, null))]) : null;
      if (module) await module.expose(x, y, update); else update();
    } catch { if (root.dataset.theme !== next) update(); } finally { changing.current = false; }
  }
  function toggleMotion() {
    // Paused, the page has no drafting table: whoever stood there and has not moved since goes back to it.
    const next = !paused, before = held.current, place = before && Math.abs(scrollY - (before.y ?? scrollY)) < 4 ? before.place : whereNow();
    held.current = null;
    setPaused(next); document.documentElement.dataset.motion = next ? 'paused' : 'running'; backTo(place);
    track('motion_changed', { to: next ? 'paused' : 'running' });
    if (next) {
      const stay: { place: Place | null; y?: number } = held.current = { place };
      setTimeout(() => { stay.y = scrollY; }, DUR.enter); // the page has settled
      ['wheel', 'touchmove'].forEach(type => addEventListener(type, () => { if (held.current === stay) held.current = null; }, { once: true, passive: true }));
    }
    try { localStorage.setItem('portfolio-motion', next ? 'paused' : 'running'); } catch {}
  }

  const shown = sheets[Math.max(0, sheet)];
  return <><div id="top" className="top-anchor" aria-hidden="true"/><header ref={header} className={`site-header${entering ? ' is-entering' : ''}`} onBlur={e => { if (menu && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setMenu(false); }}>
    <a className="nav-brand" href={`${home}#top`} aria-label="Priyansh Full-stack &amp; AI, home"><BrandMark/><span className="nav-brand-copy">Priyansh
      <span className="brand-sub"><span className={`brand-roll${sheet >= 0 || project ? ' is-sheet' : ''}`}>
        <span>Full-stack &amp; AI</span>
        {project ? <span className="sheet-line" aria-hidden="true">No. {project.no} / {project.of} · <span className="sheet-name sheet-project">{project.name}<i className="sheet-plot"/></span></span>
        : <span className="sheet-line" aria-hidden="true">0<span className="sheet-roll"><span style={v({ '--n': Math.max(0, sheet) })}>{sheets.map((item, i) => <span key={item.id}>{i + 1}</span>)}</span></span> / {pad(sheets.length)} · <span key={shown.id + (sheet < 0 ? '-' : '')} className="sheet-name">{shown.label}<i className="sheet-plot"/></span></span>}
      </span></span>
    </span></a>
    <nav ref={nav} id="main-navigation" className={menu ? 'is-open' : ''} aria-label="Main navigation" onPointerLeave={untrace}>
      <span ref={pill} className="nav-pill" aria-hidden="true"/><span ref={ghost} className="nav-ghost" aria-hidden="true"/>
      {links.map((link, i) => <a key={link.id} data-section={link.id} href={`${home}#${link.id}`} style={v({ '--i': i + 1 })} aria-current={active === link.id ? 'location' : undefined} onPointerEnter={trace} onClick={() => go(link.id)}><span className="nav-no" aria-hidden="true">{pad(i + 1)}</span><span className="nav-indicator"/>{link.label}</a>)}
      <a className="mobile-nav-contact" href={`${home}#contact`} style={v({ '--i': links.length + 1 })} onClick={() => go('contact')}>Let’s talk <Arrow size={17}/></a>
    </nav>
    <div className="header-tools"><div className="nav-preferences" style={v({ '--i': 5 })}><button className="icon-button motion-toggle" onClick={toggleMotion} aria-label={paused ? 'Resume animations' : 'Pause animations'} aria-pressed={paused} title={paused ? 'Resume animations' : 'Pause animations'}>{paused ? <Play size={15}/> : <Pause size={15}/>}</button><button className="theme-toggle" onClick={toggleTheme} onKeyDown={e => { if (e.repeat) e.preventDefault(); /* a held key is one press */ }} onPointerEnter={() => void loadWave().then(module => { if (module && !still()) module.prepare(); })} onFocus={() => void loadWave()} aria-label={`Switch to ${theme === 'light' ? 'night' : 'day'} mode`} title={`Switch to ${theme === 'light' ? 'night' : 'day'} mode`}><span className="theme-track"><span className="theme-sun"><Sun size={14}/></span><span className="theme-moon"><Moon size={13}/></span><span className="theme-knob"/></span></button></div><a className="nav-contact" href={`${home}#contact`} style={v({ '--i': 6 })}>Let’s talk <Arrow size={16}/></a><button ref={menuButton} className="icon-button menu-toggle" style={v({ '--i': 6 })} aria-expanded={menu} aria-controls="main-navigation" aria-label={menu ? 'Close menu' : 'Open menu'} onClick={() => setMenu(!menu)}><span className="menu-icon" aria-hidden="true"><i/><i/><i/></span></button></div>
    <div className="header-ruler" aria-hidden="true"><span className="ruler-fill"/>{stops.length > 0 && <span className="ruler-stops">{stops.map((at, i) => <i key={sheets[i].id} className={i <= sheet ? 'is-inked' : undefined} style={v({ '--at': at })}/>)}</span>}</div>
  </header><div className={`menu-scrim${menu ? ' is-open' : ''}`} aria-hidden="true"/></>;
}
