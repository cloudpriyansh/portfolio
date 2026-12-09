'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { BrandMark } from './brand-mark';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Moon, Sun, Menu, X, Pause, Play } from 'lucide-react';
import { DUR, EASE } from './motion-tokens';

// The header is the drawing's title block: the brand line rolls over to the
// current sheet ("02 / 05 · About"), one pill slides between the nav links, and
// its bottom edge is a ruler that fills as you read, with a tick per section
// (click a tick to jump there). The ruler fill and the header tightening on
// scroll are CSS scroll timelines; this file only measures where the ticks go.
const links = [{ label: 'Work', id: 'work' }, { label: 'About', id: 'about' }, { label: 'Stack', id: 'toolkit' }, { label: 'Experience', id: 'experience' }];
const sheets = [...links, { label: 'Contact', id: 'contact' }];
const pad = (n: number) => String(n).padStart(2, '0');
type Roll = CSSProperties & { '--n': number };

export function Header() {
  const pathname = usePathname();
  const home = pathname === '/' ? '' : '/';
  const [active, setActive] = useState('');
  const header = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const pillAt = useRef<{ left: number; width: number } | null>(null);
  const [ticks, setTicks] = useState<number[]>([]);
  const [theme, setTheme] = useState('light');
  const [menu, setMenu] = useState(false);
  const [paused, setPaused] = useState(false);
  const changing = useRef(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const sheet = sheets.findIndex(item => item.id === active);

  useEffect(() => {
    const root = document.documentElement; setTheme(root.dataset.theme || 'light');
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onSystem = () => { try { if (localStorage.getItem('portfolio-theme')) return; } catch {} const next = mq.matches ? 'dark' : 'light'; root.dataset.theme = next; setTheme(next); };
    try { const saved = localStorage.getItem('portfolio-motion') === 'paused'; setPaused(saved); root.dataset.motion = saved ? 'paused' : 'running'; } catch {}
    mq.addEventListener('change', onSystem); return () => mq.removeEventListener('change', onSystem);
  }, []);
  useEffect(() => { if (menu) document.querySelector<HTMLAnchorElement>('#main-navigation a')?.focus(); const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && menu) { setMenu(false); menuButton.current?.focus(); } }; document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey); }, [menu]);

  // The current section: the last one (in page order) crossing a band near the top of the viewport.
  useEffect(() => {
    setMenu(false);
    if (pathname !== '/') { setActive('work'); return; }
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section'));
    const inBand = new Set<Element>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) inBand.add(entry.target); else inBand.delete(entry.target); });
      const current = sections.filter(section => inBand.has(section)).pop();
      if (current) setActive(current.id);
    }, { rootMargin: '-18% 0px -65% 0px', threshold: 0 });
    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [pathname]);

  // Ruler ticks: where each section starts, as a share of the page's scroll range (the fill is scroll(root)).
  useEffect(() => {
    if (pathname !== '/') { setTicks([]); return; }
    let frame = 0;
    const measure = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      if (max <= 0) return;
      const next = sheets.map(({ id }) => {
        const section = document.getElementById(id);
        return section ? Math.max(0, Math.min(1, (section.getBoundingClientRect().top + scrollY - offset) / max)) : -1;
      });
      setTicks(previous => previous.length === next.length && previous.every((value, i) => Math.abs(value - next[i]) < .001) ? previous : next);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const size = new ResizeObserver(schedule); size.observe(document.body);
    addEventListener('resize', schedule);
    schedule();
    return () => { cancelAnimationFrame(frame); size.disconnect(); removeEventListener('resize', schedule); };
  }, [pathname]);

  // One pill slides between the links (FLIP on transform), so no link ever shifts.
  const placePill = useCallback((animate: boolean) => {
    const element = pill.current, list = nav.current;
    if (!element || !list) return;
    const link = active ? list.querySelector<HTMLElement>(`a[data-section="${active}"]`) : null;
    if (!link || innerWidth <= 900) { element.style.opacity = '0'; pillAt.current = null; return; }
    const next = { left: link.offsetLeft, width: link.offsetWidth };
    const previous = pillAt.current;
    element.style.width = `${next.width}px`;
    element.style.transform = `translateX(${next.left}px)`;
    element.style.opacity = '1';
    pillAt.current = next;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused';
    if (animate && previous && !still && (previous.left !== next.left || previous.width !== next.width)) {
      element.animate([{ transform: `translateX(${previous.left}px) scaleX(${previous.width / next.width})` }, { transform: `translateX(${next.left}px)` }], { duration: DUR.base, easing: EASE.inout });
    }
  }, [active]);
  useLayoutEffect(() => { placePill(true); }, [placePill]);
  useEffect(() => {
    const onResize = () => placePill(false);
    addEventListener('resize', onResize);
    void document.fonts?.ready.then(onResize);
    return () => removeEventListener('resize', onResize);
  }, [placePill]);

  useEffect(() => {
    if (!menu) return;
    const outside = (event: PointerEvent) => { if (!header.current?.contains(event.target as Node)) setMenu(false); };
    const onResize = () => { if (innerWidth > 900) setMenu(false); };
    document.addEventListener('pointerdown', outside); window.addEventListener('resize', onResize);
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', onResize); };
  }, [menu]);

  // Day/night: a cyanotype sweep. The new theme grows from the toggle in a circle whose leading edge
  // glows (a ring above both snapshots), and the hero's drafting grid flashes as the edge passes it.
  async function toggleTheme(e: React.MouseEvent<HTMLButtonElement>) {
    if (changing.current) return;
    const next = theme === 'light' ? 'dark' : 'light'; const root = document.documentElement;
    const rect = e.currentTarget.getBoundingClientRect(); const x = e.clientX || rect.x + rect.width / 2; const y = e.clientY || rect.y + rect.height / 2;
    const update = () => { root.dataset.theme = next; setTheme(next); try { localStorage.setItem('portfolio-theme', next); } catch {} };
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || paused) { update(); return; }
    changing.current = true;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const sweep = document.createElement('div');
    sweep.className = 'theme-sweep'; sweep.setAttribute('aria-hidden', 'true');
    sweep.style.setProperty('--x', `${x}px`); sweep.style.setProperty('--y', `${y}px`);
    const ring = document.createElement('i'); sweep.append(ring);
    try {
      const transition = document.startViewTransition(() => { update(); document.body.append(sweep); });
      await transition.ready;
      const timing = { duration: DUR.enter * 1.25, easing: EASE.inout };
      const reveal = root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] }, { ...timing, pseudoElement: '::view-transition-new(root)' });
      ring.animate([{ transform: 'translate(-50%,-50%) scale(0)', opacity: 1 }, { opacity: 1, offset: .7 }, { transform: `translate(-50%,-50%) scale(${radius / 150})`, opacity: 0 }], timing);
      dispatchEvent(new CustomEvent('portfolio:theme-sweep', { detail: { x, y, radius, animation: reveal } }));
      await reveal.finished; await transition.finished;
    } catch { if (root.dataset.theme !== next) update(); } finally { sweep.remove(); changing.current = false; }
  }
  function toggleMotion() { const next = !paused; setPaused(next); document.documentElement.dataset.motion = next ? 'paused' : 'running'; try { localStorage.setItem('portfolio-motion', next ? 'paused' : 'running'); } catch {} }

  return <><div id="top" className="top-anchor" aria-hidden="true"/><header ref={header} className="site-header" onBlur={e => { if (menu && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setMenu(false); }}>
    <a className="nav-brand" href={`${home}#top`} aria-label="Priyansh Full-stack &amp; AI, home"><BrandMark/><span className="nav-brand-copy">Priyansh
      <span className="brand-sub"><span className={`brand-roll${sheet >= 0 ? ' is-sheet' : ''}`}>
        <span>Full-stack &amp; AI</span>
        <span className="sheet-line" aria-hidden="true">0<span className="sheet-roll"><span style={{ '--n': Math.max(0, sheet) } as Roll}>{sheets.map((item, i) => <span key={item.id}>{i + 1}</span>)}</span></span> / {pad(sheets.length)} · <span className="sheet-roll sheet-name"><span style={{ '--n': Math.max(0, sheet) } as Roll}>{sheets.map(item => <span key={item.id}>{item.label}</span>)}</span></span></span>
      </span></span>
    </span></a>
    <nav ref={nav} id="main-navigation" className={menu ? 'is-open' : ''} aria-label="Main navigation"><span ref={pill} className="nav-pill" aria-hidden="true"/>{links.map(link => <a key={link.id} data-section={link.id} href={`${home}#${link.id}`} aria-current={active === link.id ? 'location' : undefined} onClick={() => setMenu(false)}><span className="nav-indicator"/>{link.label}</a>)}<a className="mobile-nav-contact" href={`${home}#contact`} onClick={() => setMenu(false)}>Let’s talk <ArrowUpRight size={17}/></a></nav>
    <div className="header-tools"><div className="nav-preferences"><button className="icon-button motion-toggle" onClick={toggleMotion} aria-label={paused ? 'Resume animations' : 'Pause animations'} aria-pressed={paused} title={paused ? 'Resume animations' : 'Pause animations'}>{paused ? <Play size={15}/> : <Pause size={15}/>}</button><button className="theme-toggle" onClick={toggleTheme} aria-label={`Switch to ${theme === 'light' ? 'night' : 'day'} mode`} title={`Switch to ${theme === 'light' ? 'night' : 'day'} mode`}><span className="theme-track"><span className="theme-sun"><Sun size={14}/></span><span className="theme-moon"><Moon size={13}/></span><span className="theme-knob"/></span></button></div><a className="nav-contact" href={`${home}#contact`}>Let’s talk <ArrowUpRight size={16}/></a><button ref={menuButton} className="icon-button menu-toggle" aria-expanded={menu} aria-controls="main-navigation" aria-label={menu ? 'Close menu' : 'Open menu'} onClick={() => setMenu(!menu)}>{menu ? <X size={21}/> : <Menu size={21}/>}</button></div>
    <div className="header-ruler" aria-hidden="true"><span className="ruler-fill"/>{ticks.length > 0 && sheets.map((item, i) => ticks[i] >= 0 && <a key={item.id} className="ruler-tick" href={`#${item.id}`} tabIndex={-1} data-on={active === item.id || undefined} style={{ left: `${ticks[i] * 100}%` }}><i/><span>{pad(i + 1)} {item.label}</span></a>)}</div>
  </header><div className={`menu-scrim${menu ? ' is-open' : ''}`} aria-hidden="true"/></>;
}
