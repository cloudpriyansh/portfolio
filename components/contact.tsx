'use client';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, Mail, LoaderCircle, ChevronDown } from 'lucide-react';
import { profile } from '@/lib/content';
import { track } from './analytics/track';
import { ContactLink } from './contact-link';
import { DUR, EASE } from './motion-tokens';
import { SheetHead } from './sheet-head';
import styles from './contact.module.css';

const MIN_MESSAGE = 20;
const MAX_MESSAGE = 5000;

/** The "Received." stamp comes down on the sheet, squashes and settles. */
function press(stamp: HTMLSpanElement | null) {
  if (!stamp || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused') return;
  stamp.animate([
    { opacity: 0, transform: 'rotate(-14deg) scale(2.1)' },
    { opacity: 1, transform: 'rotate(-4deg) scale(1.1,.88)', offset: .45 },
    { transform: 'rotate(-4deg) scale(.96,1.05)', offset: .7 },
    { transform: 'rotate(-4deg)' },
  ], { duration: DUR.enter, easing: EASE.out });
}

/** One numbered field of the drafting sheet (F-01 … F-05): crop marks while focused, a VALID tag once it is valid. */
function Field({ n, label, optional, hint, hintId, note, children }: { n: number; label: string; optional?: boolean; hint?: string; hintId?: string; note?: ReactNode; children: ReactNode }) {
  return <label className={styles.field} style={{ '--i': n } as CSSProperties}>
    <span className={styles.labelRow}><span>{label}{optional && <span className={styles.optional}> (optional)</span>}</span><span className={styles.code} aria-hidden="true">F-{String(n).padStart(2, '0')}</span></span>
    <span className={styles.control} data-control>{children}<span className={styles.valid} aria-hidden="true">✓ VALID</span></span>
    {hint && <span id={hintId} className={styles.hint}>{hint}</span>}
    {note}
  </label>;
}

export function Contact() {
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [error, setError] = useState('');
  const [count, setCount] = useState(0);
  // Until the page's script runs, sending would reload the page with the message in its address, and lose it.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const busy = useRef(false);
  const started = useRef(false);
  const form = useRef<HTMLFormElement>(null);

  // The lamp and the crop marks load as the form comes near (enhance/contact-details.ts).
  useEffect(() => {
    const sheet = form.current;
    if (!sheet) return;
    let stop = () => {}, gone = false;
    const near = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      near.disconnect();
      void import('./enhance/contact-details').then(({ formLamp }) => { if (!gone) stop = formLamp(sheet); });
    }, { rootMargin: '700px 0px' });
    near.observe(sheet);
    return () => { gone = true; near.disconnect(); stop(); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy.current) return;
    busy.current = true; setStatus('sending'); setError('');
    const form = event.currentTarget; const data = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: AbortSignal.timeout(20000) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Your message could not be sent. Please try again or email me directly.');
      setStatus('success'); form.reset(); setCount(0);
      track('form_sent', { project_type: String(data.projectType || 'not chosen') });
    } catch (err) {
      setStatus('error'); setError(err instanceof Error && err.name === 'TimeoutError' ? 'The request timed out. Please email me directly if you do not receive a reply.' : err instanceof Error ? err.message : 'Please try again or email me directly.');
      // fetch throws a TypeError when the request never got through.
      track('form_failed', { reason: err instanceof Error && err.name === 'TimeoutError' ? 'timeout' : err instanceof TypeError ? 'offline' : 'refused' });
    }
    finally { busy.current = false; }
  }

  const onStart = () => { if (!started.current) { started.current = true; track('form_started', {}); } };

  return <section id="contact" className={`${styles.section} defer-render`} aria-labelledby="contact-title">
    {/* The margin pen's last stretch, in the green sheet's own ink, and its leader into the rule. */}
    <div className="ink-pen" style={{ top: 0, height: 36 }} aria-hidden="true"><span className="ink-pen-line"/><span className="ink-pen-lead"/></div>
    <div className={`container ${styles.grid}`}>
    <SheetHead title="NEW BRIEF"/>
    <div className={styles.intro}>
      <div className="eyebrow" data-reveal>05 / LET’S TALK</div>
      <h2 id="contact-title">Have an idea?<br/><span className="accent-serif">Let’s build it.</span></h2>
      <p data-reveal>Tell me what you’re working on, what you need, and where you’d like to take it.</p>
      <ContactLink how="email" where="contact" className={`${styles.email} draw-link`} data-reveal href={`mailto:${profile.email}`}><Mail size={19}/><span>{profile.email}</span></ContactLink>
      <ContactLink how="linkedin" where="contact" className={`${styles.linkedin} draw-link`} data-reveal href={profile.linkedin} target="_blank" rel="noopener noreferrer"><span>Connect on LinkedIn</span><ArrowUpRight size={17}/></ContactLink>
    </div>
    <form ref={form} className={`paper ${styles.form}`} data-reveal onInput={onStart} onSubmit={submit} aria-busy={status === 'sending'}>
      <span data-form-lamp aria-hidden="true"/>
      <svg className={styles.outline} aria-hidden="true"><rect pathLength={1}/></svg>
      <div className={styles.row}>
        <Field n={1} label="Your name" hint="Enter at least 2 characters." hintId="contact-name-hint"><input name="name" autoComplete="name" required minLength={2} maxLength={100} placeholder="Alex Morgan" aria-describedby="contact-name-hint"/></Field>
        <Field n={2} label="Email address" hint="Enter a valid email address." hintId="contact-email-hint"><input name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} placeholder="alex@company.com" aria-describedby="contact-email-hint"/></Field>
      </div>
      <Field n={3} label="Company or team" optional><input name="company" autoComplete="organization" maxLength={120} placeholder="Company or startup"/></Field>
      <Field n={4} label="What can I help with?" optional><select name="projectType" defaultValue=""><option value="" disabled>Select a project type</option><option>Full-stack development</option><option>AI agents & RAG</option><option>Automation & integrations</option><option>Something else</option></select><ChevronDown className={styles.chevron} size={18} aria-hidden="true"/></Field>
      <Field n={5} label="Tell me about your project" note={<span className={styles.note}><span id="contact-message-note">At least {MIN_MESSAGE} characters.</span><span className={styles.count} aria-hidden="true">{count < MIN_MESSAGE ? `${count} / ${MIN_MESSAGE} min` : `${count} / ${MAX_MESSAGE}`}</span></span>}>
        <textarea name="message" required minLength={MIN_MESSAGE} maxLength={MAX_MESSAGE} rows={5} placeholder="The idea, the challenge, and what you have in mind…" aria-describedby="contact-message-note" onInput={event => setCount(event.currentTarget.value.length)}/>
      </Field>
      <div className={styles.trap} aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off"/></label></div>
      <div className={styles.actions} style={{ '--i': 6 } as CSSProperties}>
        <p>I’ll use these details only to respond to your enquiry.</p>
        <div className={styles.send}><span id="ink-pen-end" className={styles.penEnd} aria-hidden="true"/><button type="submit" data-magnetic disabled={!ready || status === 'sending'}>{status === 'sending' ? <><LoaderCircle className={styles.spinner} size={18}/> Sending…</> : <>Send message <ArrowUpRight size={18}/></>}</button></div>
      </div>
      <div role="status" aria-live="polite">{status === 'success' && <p className={styles.success}><span ref={press} className={styles.stamp} aria-hidden="true">Received.</span> Your message has been sent. Thanks for reaching out!</p>}{status === 'error' && <p className={styles.error}>{error} <ContactLink how="email" where="form error" href={`mailto:${profile.email}`}>Email me directly</ContactLink>.</p>}</div>
    </form>
  </div></section>;
}
