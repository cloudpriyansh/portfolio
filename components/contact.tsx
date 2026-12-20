'use client';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, Mail, LoaderCircle, ChevronDown } from 'lucide-react';
import { cue } from './studio/sound';
import { profile } from '@/lib/content';
import { SheetHead } from './sheet-head';
import styles from './contact.module.css';

const MIN_MESSAGE = 20;
const MAX_MESSAGE = 5000;

/** One numbered field of the drafting sheet (F-01 … F-05): crop marks while focused, a VALID tag once it is valid. */
function Field({ n, label, optional, hint, hintId, note, children }: { n: number; label: string; optional?: boolean; hint?: string; hintId?: string; note?: ReactNode; children: ReactNode }) {
  return <label className={styles.field} style={{ '--i': n } as CSSProperties}>
    <span className={styles.labelRow}><span>{label}{optional && <span className={styles.optional}> (optional)</span>}</span><span className={styles.code} aria-hidden="true">F-{String(n).padStart(2, '0')}</span></span>
    <span className={styles.control}>{children}<span className={styles.valid} aria-hidden="true">✓ VALID</span></span>
    {hint && <span id={hintId} className={styles.hint}>{hint}</span>}
    {note}
  </label>;
}

// Keep a draft only in this tab's memory across Next.js route changes.
let draft:Record<string,string>={};
export function Contact({subjects}:{subjects:{id:string;name:string}[]}) {
  const [context,setContext]=useState('');
  const subject=subjects.find(s=>s.id===context);
  const prefix=subject?'About '+subject.name+'\n\n':'';
  useEffect(()=>{
    const node=form.current!;
    const url=new URL(location.href);
    setContext(url.searchParams.get('project')||'');
    for(const [field,value] of Object.entries(draft)){
      const el=node.elements.namedItem(field);
      if(el instanceof HTMLInputElement||el instanceof HTMLTextAreaElement||el instanceof HTMLSelectElement)el.value=value;
    }
    setCount(draft.message?.length||0);
    const save=()=>{draft=Object.fromEntries([...new FormData(node)].filter(([k])=>k!=='website').map(([k,v])=>[k,String(v)]));};
    const clear=(e:MouseEvent)=>{if((e.target as Element)?.closest('a[href="#contact"]'))setContext('');};
    node.addEventListener('input',save);document.addEventListener('click',clear);
    return ()=>{node.removeEventListener('input',save);document.removeEventListener('click',clear);};
  },[]);
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');
  const [count, setCount] = useState(0);
  const busy = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const lamp = useRef<HTMLSpanElement>(null);

  // Drafting lamp: a soft accent light that follows a fine pointer over the sheet, or sits on the focused field.
  // Only the lamp's own transform is written, at most once a frame.
  useEffect(() => {
    const sheet = form.current, light = lamp.current;
    if (!sheet || !light) return;
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const usable = () => fine.matches && !reduce.matches && document.documentElement.dataset.motion !== 'paused';
    let frame = 0, x = 0, y = 0;
    const paint = () => { frame = 0; light.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; };
    const aim = (px: number, py: number) => {
      const box = sheet.getBoundingClientRect();
      x = px - box.left; y = py - box.top;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const move = (event: PointerEvent) => { if (event.pointerType === 'mouse' && usable()) aim(event.clientX, event.clientY); };
    const focus = (event: FocusEvent) => {
      if (!usable() || !(event.target instanceof HTMLElement)) return;
      const box = (event.target.closest(`.${styles.control}`) ?? event.target).getBoundingClientRect();
      aim(box.left + box.width / 2, box.top + box.height / 2);
    };
    sheet.addEventListener('pointermove', move, { passive: true });
    sheet.addEventListener('focusin', focus);
    return () => { cancelAnimationFrame(frame); sheet.removeEventListener('pointermove', move); sheet.removeEventListener('focusin', focus); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy.current) return;
    busy.current = true; setStatus('sending'); setError('');
    const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
    try {
      data.message=prefix+data.message;
      if(data.message.length>MAX_MESSAGE)throw new Error('Please shorten the message or remove the project suggestion.');
      const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(20000) });
      const result = await response.json();
      if (!response.ok || result?.ok !== true) throw new Error(result?.error || 'Your message could not be sent. Please try again or email me directly.');
      if (form.isConnected) dispatchEvent(new Event('portfolio:message-sent'));
      setStatus('success'); draft={}; form.reset(); setCount(0);setContext('');cue('done');
    } catch (err) { setStatus('error'); setError(err instanceof Error && err.name === 'TimeoutError' ? 'The request timed out. Please email me directly if you do not receive a reply.' : err instanceof Error ? err.message : 'Please try again or email me directly.'); }
    finally { busy.current = false; }
  }

  return <section id="contact" className={`${styles.section} defer-render`} aria-labelledby="contact-title"><div className={`container ${styles.grid}`}>
    <SheetHead title="NEW BRIEF"/>
    <div className={styles.intro}>
      <div className="eyebrow" data-reveal>05 / LET’S TALK</div>
      <h2 id="contact-title">Have an idea?<br/><span className="accent-serif">Let’s build it.</span></h2>
      <p data-reveal>Tell me what you’re working on, what you need, and where you’d like to take it.</p>
      <a className={`${styles.email} draw-link`} data-reveal href={`mailto:${profile.email}`}><Mail size={19}/><span>{profile.email}</span></a>
      <a className={`${styles.linkedin} draw-link`} data-reveal href={profile.linkedin} target="_blank" rel="noopener noreferrer"><span>Connect on LinkedIn</span><ArrowUpRight size={17}/></a>
    </div>
    <form data-message-state={status} onInput={()=>{if(status==='success')setStatus('idle');}} ref={form} className={styles.form} data-reveal onSubmit={submit} aria-busy={status === 'sending'}>
      <span ref={lamp} className={styles.lamp} aria-hidden="true"/>
      <svg className={styles.outline} aria-hidden="true"><rect pathLength={1}/></svg>
      <div className={styles.row}>
        <Field n={1} label="Your name" hint="Enter at least 2 characters." hintId="contact-name-hint"><input name="name" autoComplete="name" required minLength={2} maxLength={100} placeholder="Alex Morgan" aria-describedby="contact-name-hint"/></Field>
        <Field n={2} label="Email address" hint="Enter a valid email address." hintId="contact-email-hint"><input name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} placeholder="alex@company.com" aria-describedby="contact-email-hint"/></Field>
      </div>
      <Field n={3} label="Company or team" optional><input name="company" autoComplete="organization" maxLength={120} placeholder="Your company, startup, or team"/></Field>
      <Field n={4} label="What can I help with?" optional><select name="projectType" defaultValue=""><option value="" disabled>Select a project type</option><option>Full-stack development</option><option>AI agents & RAG</option><option>Automation & integrations</option><option>Something else</option></select><ChevronDown className={styles.chevron} size={18} aria-hidden="true"/></Field>
      {subject&&<div className="suggestion"><img width="65" height="41" src={'/projects/plates/'+subject.id+'-480.webp'} alt=""/>{subject.name}<button type="button" aria-label="Remove project" disabled={status==='sending'} onClick={()=>setContext('')}>×</button></div>}
      <Field n={5} label="Tell me about your project" note={<span className={styles.note}><span id="contact-message-note">At least {MIN_MESSAGE} characters.</span><span className={styles.count} aria-hidden="true">{count < MIN_MESSAGE ? `${count} / ${MIN_MESSAGE} min` : `${count} / ${MAX_MESSAGE-prefix.length}`}</span></span>}>
        <textarea name="message" required minLength={MIN_MESSAGE} maxLength={MAX_MESSAGE-prefix.length} rows={5} placeholder="The idea, the challenge, and what you have in mind…" aria-describedby="contact-message-note" onInput={event => setCount(event.currentTarget.value.length)}/>
      </Field>
      <div className={styles.trap} aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
      <div className={styles.actions} style={{ '--i': 6 } as CSSProperties}>
        <p>I’ll use these details only to respond to your enquiry.</p>
        <div className={styles.send}><span data-paper-dock="" className={styles.dock} aria-hidden="true"><Mail size={25}/></span><button type="submit" data-magnetic disabled={status === 'sending'}>{status === 'sending' ? <><LoaderCircle className={styles.spinner} size={18}/> Sending…</> : <>Send message <ArrowUpRight size={18}/></>}</button></div>
      </div>
      <div role="status" aria-live="polite">{status === 'success' && <p className={styles.success}><span className={styles.stamp} aria-hidden="true">Sent</span> Your message has been sent. Thanks for reaching out!</p>}{status === 'error' && <p className={styles.error}>{error} <a href={`mailto:${profile.email}`}>Email me directly</a>.</p>}</div>
    </form>
  </div></section>;
}
