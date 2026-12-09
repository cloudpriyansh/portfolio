'use client';

// uR Agent, rebuilt from the source LiveChat screen (uR/FE/apps/recruitments/
// screen/LiveChat.tsx + styles/LiveChat.scss): dark collapsed sidebar, 52px
// header, a 50/50 split with green agent bubbles on the left and the tabbed
// record panel on the right. Data and replies come from ./engine (sample data).
// On phones the stage asks for the compact layout: chat first, records one tap away.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Bell, Bot, Briefcase, CalendarDays, Check, ClipboardCheck, GitBranch, LayoutGrid, MapPin, Settings, Users } from 'lucide-react';
import { useStageLayout, useStagePaused } from '../../stage/stage';
import { GREETING, PLACEHOLDERS, ROUTE_LABEL, STARTERS, TABS, initialRecords, respond, type Chip, type Pending, type Records, type Specialist, type Tab } from './engine';
import { fastForward } from '../../stage/autopilot';

type Message = { id: number; role: 'sent' | 'received'; text: string; shown: number; loading?: boolean; route?: Specialist; chips?: Chip[]; sources?: string[] };

const FONT = "font-['Inter','Segoe_UI',system-ui,sans-serif]";
const reducedMotion = () => typeof window !== 'undefined' && (fastForward.on || matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.motion === 'paused');

/** The source renders markdown; the demo needs bold, lines and bullets only. */
function Rich({ text }: { text: string }) {
  return <>{text.split('\n').map((line, index) => <span key={index} className={`block ${line === '' ? 'h-2' : ''}`}>
    {line.split(/(\*\*[^*]+\*\*)/).map((part, i) => part.startsWith('**') ? <strong key={i} className="font-semibold">{part.slice(2, -2)}</strong> : part)}
  </span>)}</>;
}

function StatusPill({ status }: { status: string }) {
  const tone = /draft|pending|review/i.test(status) ? 'bg-[#d97706]' : /completed/i.test(status) ? 'bg-[#6b7280]' : 'bg-[#099C73]';
  return <span className={`absolute right-4 top-4 rounded-full px-3 py-[3px] text-[12px] font-semibold uppercase leading-[1.3] tracking-[.04em] text-white ${tone}`}>{status}</span>;
}

/** Timers that hold while the walkthrough is paused and carry on from where they stopped. */
function usePausableTimers(paused: boolean) {
  type Task = { fn: () => void; left: number; due: number; handle?: number };
  const tasks = useRef(new Map<number, Task>());
  const held = useRef(paused);
  const seq = useRef(0);
  const arm = useCallback((id: number, task: Task) => {
    task.due = performance.now() + task.left;
    task.handle = window.setTimeout(() => { tasks.current.delete(id); task.fn(); }, task.left);
  }, []);
  useEffect(() => {
    held.current = paused;
    tasks.current.forEach((task, id) => {
      if (paused && task.handle !== undefined) { clearTimeout(task.handle); task.handle = undefined; task.left = Math.max(0, task.due - performance.now()); }
      else if (!paused && task.handle === undefined) arm(id, task);
    });
  }, [paused, arm]);
  const later = useCallback((ms: number, fn: () => void) => {
    const id = ++seq.current, task: Task = { fn, left: ms, due: 0 };
    tasks.current.set(id, task);
    if (!held.current) arm(id, task);
  }, [arm]);
  const clear = useCallback(() => { tasks.current.forEach(task => { if (task.handle !== undefined) clearTimeout(task.handle); }); tasks.current.clear(); }, []);
  useEffect(() => clear, [clear]);
  return { later, clear };
}

function Card({ fresh, demo, children }: { fresh?: boolean; demo?: string; children: ReactNode }) {
  return <article data-demo={demo} className={`relative mb-4 rounded-[10px] bg-white p-5 transition-shadow duration-700 ${fresh ? 'animate-demo-pop shadow-[0_0_0_2px_#099C73,0_12px_30px_rgba(9,156,115,.22)]' : 'shadow-[0_2px_8px_rgba(0,0,0,.08)]'}`}>{children}</article>;
}

const Meta = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[14px] text-[#444]">{children}</div>;

export default function URecruitsApp() {
  const { compact } = useStageLayout();
  const paused = useStagePaused();
  const [view, setView] = useState<'chat' | 'records'>('chat');
  const [notice, setNotice] = useState<{ id: number; tab: Tab; saved?: string } | null>(null);
  const [records, setRecords] = useState<Records>(initialRecords);
  const [tab, setTab] = useState<Tab>('jobs');
  const [messages, setMessages] = useState<Message[]>([{ id: 0, role: 'received', text: GREETING, shown: GREETING.length, chips: STARTERS }]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [placeholder, setPlaceholder] = useState(0);
  const [feedback, setFeedback] = useState<Record<number, 'up' | 'down'>>({});
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const { later, clear } = usePausableTimers(paused);
  const held = useRef(paused);
  const list = useRef<HTMLDivElement>(null);
  const tabRow = useRef<HTMLDivElement>(null);
  const [tabsAtEnd, setTabsAtEnd] = useState(false);
  const nextId = useRef(1);
  const state = useRef({ pending, records, busy });
  state.current = { pending, records, busy };

  useEffect(() => { held.current = paused; }, [paused]);
  const hints = compact ? PLACEHOLDERS.filter(text => text.length <= 34) : PLACEHOLDERS;
  useEffect(() => { const t = window.setInterval(() => { if (!held.current) setPlaceholder(i => i + 1); }, 3200); return () => clearInterval(t); }, []);
  // Keep the newest message in view: scroll the chat pane, never the page.
  useEffect(() => { const el = list.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: reducedMotion() ? 'auto' : 'smooth' }); }, [messages]);
  // Phone: keep the active record tab inside the scrolling tab row (the row's own scroll, never the page).
  useEffect(() => {
    const row = tabRow.current, active = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!compact || !row || !active) return;
    const left = active.offsetLeft, right = left + active.offsetWidth;
    if (left < row.scrollLeft || right > row.scrollLeft + row.clientWidth - 32) row.scrollTo({ left: Math.max(0, right - row.clientWidth + 48), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [tab, view, compact]);

  const send = useCallback((raw: string) => {
    const text = raw.trim();
    if (!text || state.current.busy) return;
    const reply = respond(text, state.current.pending, state.current.records);
    const userId = nextId.current++, botId = nextId.current++;
    setBusy(true);
    setInput('');
    setMessages(list => [...list.map(m => ({ ...m, chips: undefined })), { id: userId, role: 'sent', text, shown: text.length }, { id: botId, role: 'received', text: reply.text, shown: 0, loading: true, route: reply.route }]);
    const instant = reducedMotion();
    const words = reply.text.split(/(\s+)/);
    const finish = () => {
      setMessages(list => list.map(m => m.id === botId ? { ...m, shown: reply.text.length, loading: false, chips: reply.chips, sources: reply.sources } : m));
      if (reply.apply) setRecords(reply.apply);
      if (reply.tab) setTab(reply.tab);
      if (reply.apply && reply.tab) { const tabKey = reply.tab; setNotice({ id: botId, tab: tabKey, saved: reply.saved }); later(4200, () => setNotice(current => current?.id === botId ? null : current)); }
      if (reply.pending !== undefined) setPending(reply.pending);
      setBusy(false);
    };
    later(instant ? 0 : 900, () => {
      if (instant) return finish();
      setMessages(list => list.map(m => m.id === botId ? { ...m, loading: false } : m));
      let shown = 0;
      words.forEach((word, index) => later(index * 18, () => {
        shown += word.length;
        const visible = shown;
        setMessages(list => list.map(m => m.id === botId ? { ...m, shown: visible } : m));
        if (index === words.length - 1) later(120, finish);
      }));
    });
  }, [later]);

  const submit = (event: FormEvent) => { event.preventDefault(); send(input); };
  const resetSession = () => {
    clear();
    setBusy(false); setPending(null); setInput('');
    setMessages([{ id: nextId.current++, role: 'received', text: GREETING, shown: GREETING.length, chips: STARTERS }]);
  };
  const lastReceived = [...messages].reverse().find(m => m.role === 'received')?.id;
  const counts: Record<Tab, number> = { jobs: records.jobs.length, workflows: records.workflows.length, assessment: records.assessments.length, scheduler: records.interviews.length, 'ai-prescreening': records.prescreens.length };
  const toggle = (key: string) => setOpen(map => ({ ...map, [key]: !map[key] }));
  const detailsButton = (key: string) => <button type="button" onClick={() => toggle(key)} className="mt-4 cursor-pointer rounded-[6px] border-[1.5px] border-[#d1d5db] bg-white px-3 py-[5px] text-[13px] font-medium text-black transition-colors hover:border-[#018687] hover:bg-[#018687] hover:text-white">{open[key] ? 'Hide Details' : 'View Details'}</button>;

  const nav = [[LayoutGrid, 'Dashboard'], [Briefcase, 'Jobs'], [Users, 'Candidates'], [ClipboardCheck, 'Assessments'], [CalendarDays, 'Calendar'], [Bot, 'uR Agent'], [GitBranch, 'Workflows']] as const;

  return <div className={`flex h-full bg-[#F8F9FB] text-[#343B43] ${FONT} [:where(&)_h3]:m-0 [:where(&)_h4]:m-0 [:where(&)_p]:m-0`}>
    <aside className={`${compact ? 'hidden' : 'flex'} w-[68px] shrink-0 flex-col items-center gap-2 bg-[#2A2C33] py-4`} aria-label="uRecruits navigation (sample)">
      <div className="mb-4 grid size-11 place-items-center rounded-[10px] bg-white"><img src="/demos/urecruits/ur-logo.svg" alt="uRecruits" width={30} height={22}/></div>
      {nav.map(([Icon, label]) => <span key={label} title={label} className={`grid size-10 place-items-center rounded-[8px] ${label === 'uR Agent' ? 'bg-[#099C73]/70 text-white shadow-[0_6px_16px_rgba(9,156,115,.35)]' : 'text-white/55'}`}><Icon size={19} strokeWidth={1.8} aria-hidden="true"/><span className="sr-only">{label}</span></span>)}
      <span className="mt-auto grid size-10 place-items-center text-white/45" title="Settings"><Settings size={19} strokeWidth={1.8} aria-hidden="true"/></span>
    </aside>

    <div className="flex min-w-0 flex-1 flex-col">
      <header className={`z-10 flex h-[52px] shrink-0 items-center gap-3 bg-white shadow-[0_4px_9px_rgba(7,7,12,.08)] ${compact ? 'px-4' : 'px-6'}`}>
        {compact && <span className="grid size-8 place-items-center rounded-[8px] bg-[#2A2C33]"><img src="/demos/urecruits/ur-logo.svg" alt="uRecruits" width={20} height={15} className="brightness-0 invert"/></span>}
        <span className="text-[15px] font-semibold text-[#2A2C33]">uR Agent</span>
        <span className="rounded-full bg-[#099C73]/10 px-2 py-0.5 text-[12px] font-semibold uppercase tracking-[.08em] text-[#099C73]">AI</span>
        {!compact && <span className="text-[13px] text-[#8a8f98]">Recruitment · Sample company</span>}
        <span className="ml-auto grid size-8 place-items-center rounded-full text-[#5f6b76]"><Bell size={17} aria-hidden="true"/></span>
        <span className="grid size-8 place-items-center rounded-full bg-[linear-gradient(125deg,#099C73,#015462)] text-[12px] font-semibold text-white">SR</span>
      </header>

      {compact && <div className="flex shrink-0 gap-1 bg-white px-4 pb-3 pt-3" role="tablist" aria-label="uR Agent view">
        {(['chat', 'records'] as const).map(key => <button key={key} type="button" role="tab" aria-selected={view === key} data-demo={`view-${key}`} onClick={() => setView(key)}
          className={`flex-1 cursor-pointer rounded-[8px] border px-3 py-2 text-[13px] font-semibold transition ${view === key ? 'border-[#099C73] bg-[#099C73] text-white' : 'border-[#d1d5db] bg-white text-[#2A2C33]'}`}>
          {key === 'chat' ? 'Chat' : `Records · ${counts.jobs + counts.scheduler + counts.workflows + counts.assessment}`}</button>)}
      </div>}

      <main className={`relative min-h-0 flex-1 ${compact ? '' : 'p-5'}`}>
        {/* Phone: the record lands in the Records view, so a notice says where it went. The walkthrough waits on it. */}
        {compact && notice && <button type="button" onClick={() => { setTab(notice.tab); setView('records'); setNotice(null); }}
          data-demo={notice.tab === 'jobs' ? 'job-new' : notice.tab === 'scheduler' ? 'interview-new' : undefined}
          className="absolute inset-x-4 top-3 z-20 flex animate-demo-pop cursor-pointer items-center gap-3 rounded-[12px] border-0 bg-[#2A2C33] px-3.5 py-3 text-left text-[13px] text-white shadow-[0_12px_30px_rgba(7,7,12,.3)]">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#099C73]"><Check size={15} aria-hidden="true"/></span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="font-semibold">Saved to {TABS.find(item => item.key === notice.tab)?.label}</span>
            {notice.saved && <span className="truncate text-[12.5px] text-white/70">{notice.saved}</span>}
          </span>
          <span className="rounded-[8px] bg-white/10 px-2.5 py-1.5 text-[13px] font-semibold text-[#5fd3b0]">View</span>
        </button>}
        <div className={`flex h-full overflow-hidden bg-white ${compact ? '' : 'rounded-[24px] shadow-[0_4px_20px_5px_rgba(153,158,165,.1)]'}`}>
          {/* Chat */}
          <section className={`${compact && view !== 'chat' ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col border-r border-[#e0e0e0] bg-[#f9f9f9]`} aria-label="uR Agent chat">
            <div ref={list} className={`flex flex-1 flex-col gap-2.5 overflow-y-auto bg-white ${compact ? 'p-4' : 'p-5'} [scrollbar-color:#099c73_transparent] [scrollbar-width:thin]`}>
              {messages.map(message => <div key={message.id} className={`flex items-start gap-2.5 animate-demo-in ${message.role === 'sent' ? 'justify-end' : ''}`}>
                {message.role === 'received' && <img src="/demos/urecruits/ur-agent.webp" alt="" width={35} height={35} className="size-[35px] shrink-0 rounded-full object-cover"/>}
                <div className={`flex ${compact ? 'max-w-[84%]' : 'max-w-[78%]'} flex-col ${message.role === 'sent' ? 'items-end' : 'items-start'}`}>
                  {message.route && <span className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#099C73]/25 bg-[#099C73]/[.06] px-2.5 py-[3px] font-mono text-[12px] leading-[1.35] text-[#015462]" title="Demo annotation: the supervisor's routing decision">
                    <span className="size-1.5 rounded-full bg-[#099C73]"/>supervisor → {ROUTE_LABEL[message.route]}
                  </span>}
                  <div className={`rounded-[15px] px-[15px] py-2.5 text-[14px] leading-[1.45] [overflow-wrap:anywhere] ${message.role === 'sent' ? 'bg-[#f4f6f8] text-[#333]' : 'bg-[#099C73] text-white'}`}>
                    {message.loading
                      ? <span className="inline-flex h-5 items-center gap-1" aria-label="uR Agent is typing">{[0, 1, 2].map(i => <span key={i} className="size-1.5 animate-bounce rounded-full bg-white" style={{ animationDelay: `${i * .2}s` }}/>)}</span>
                      : <Rich text={message.text.slice(0, message.shown)}/>}
                    {!message.loading && message.shown < message.text.length && <span className="ml-0.5 inline-block h-3.5 w-[2px] translate-y-0.5 animate-blink bg-white/80"/>}
                  </div>
                  {message.sources && message.id === lastReceived && <p className="mt-1.5 text-[12px] text-[#7b818a]">Sources: {message.sources.join(' · ')}</p>}
                  {message.chips && message.id === lastReceived && <div className="mt-2 flex max-w-full flex-wrap gap-2">
                    {message.chips.map(chip => <button key={chip.id} type="button" data-demo={chip.id} onClick={() => send(chip.text)} disabled={busy}
                      className="max-w-full cursor-pointer whitespace-normal rounded-[8px] border border-[#099C73]/35 bg-white px-2.5 py-1.5 text-left text-[12.5px] font-medium leading-[1.3] text-black transition hover:border-[#099C73] hover:bg-[#099C73]/[.08] hover:text-[#099C73] hover:shadow-[0_2px_6px_rgba(9,156,115,.15)] disabled:opacity-50">{chip.text}</button>)}
                  </div>}
                  {message.role === 'received' && message.id !== 0 && !message.loading && message.shown >= message.text.length && <div className="mt-1.5 flex gap-2.5">
                    {(['up', 'down'] as const).map(kind => <button key={kind} type="button" onClick={() => setFeedback(map => ({ ...map, [message.id]: kind }))} aria-pressed={feedback[message.id] === kind} aria-label={kind === 'up' ? 'Helpful' : 'Not helpful'}
                      className={`cursor-pointer border-0 bg-transparent p-0 text-[14px] transition-opacity ${feedback[message.id] === kind ? 'opacity-100' : 'opacity-45 hover:opacity-80'}`}>{kind === 'up' ? '👍' : '👎'}</button>)}
                  </div>}
                </div>
                {message.role === 'sent' && <span className="grid size-[35px] shrink-0 place-items-center rounded-full bg-[#2A2C33] text-[12px] font-semibold text-white">SR</span>}
              </div>)}
            </div>
            <form onSubmit={submit} className={`flex gap-2.5 border-t border-[#e0e0e0] bg-[#f4f6f8] ${compact ? 'p-3' : 'p-5'}`}>
              <div className="flex flex-1 flex-col gap-1">
                <label htmlFor="ur-composer" className="sr-only">Message uR Agent</label>
                <textarea id="ur-composer" data-demo="composer" rows={1} value={input} placeholder={hints[placeholder % hints.length]}
                  onChange={event => setInput(event.target.value.slice(0, 240))}
                  onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(input); } }}
                  className="max-h-[96px] min-h-[46px] resize-none rounded-[10px] [field-sizing:content] border border-[#d8dde3] bg-white px-3.5 py-3 text-[14px] text-[#2A2C33] outline-none transition focus:border-[#099C73] focus:shadow-[0_0_0_3px_rgba(9,156,115,.15)]"/>
                {!compact && <p className="ml-1 mt-1 text-[12.5px] text-[#6b7280]">🤖 Ask in plain English. Changes wait for your confirmation.</p>}
              </div>
              <button type="submit" data-demo="send" disabled={busy || !input.trim()} aria-label="Send message"
                className="grid size-[46px] shrink-0 cursor-pointer place-items-center rounded-[10px] border-0 bg-[#099C73] text-white transition hover:bg-[#015462] disabled:cursor-not-allowed disabled:opacity-45">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7Z"/></svg>
              </button>
            </form>
          </section>

          {/* Records */}
          <section className={`${compact && view !== 'records' ? 'hidden' : 'flex'} min-w-0 flex-1 flex-col bg-white`} aria-label="Recruitment records">
            <div className={`border-b border-[#e0e0e0] ${compact ? 'p-4' : 'p-5'}`}>
              <div className="flex items-center justify-between">
                <h4 className="text-[16px] font-semibold text-[#2A2C33]">{TABS.find(item => item.key === tab)?.label} ({counts[tab]})</h4>
                <button type="button" onClick={resetSession} data-demo="new-session" className="cursor-pointer rounded-[6px] border border-[#e5e7eb] bg-[#018687] px-3 py-1.5 text-[12px] font-semibold tracking-[.5px] text-white transition hover:bg-[#015462]">Start New Session</button>
              </div>
              <div className={`relative mt-4 ${compact ? '-mx-4' : ''}`}>
                <div ref={tabRow} onScroll={event => { const row = event.currentTarget; setTabsAtEnd(row.scrollLeft + row.clientWidth >= row.scrollWidth - 4); }}
                  className={`relative flex gap-3 ${compact ? 'overflow-x-auto px-4 pb-1 [scrollbar-width:none]' : ''}`} role="tablist" aria-label="Record type">
                  {TABS.map(item => <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} data-demo={`tab-${item.key}`} onClick={() => setTab(item.key)}
                    className={`shrink-0 cursor-pointer whitespace-nowrap rounded-[8px] border px-3 py-1.5 text-[13px] font-semibold transition ${tab === item.key ? 'border-[#099C73] bg-[#099C73] text-white' : 'border-[#d1d5db] bg-white text-[#2A2C33] hover:border-[#099C73]'}`}>{item.label}</button>)}
                </div>
                {compact && <span aria-hidden="true" className={`pointer-events-none absolute inset-y-0 right-0 w-12 bg-[linear-gradient(to_left,#fff_20%,rgba(255,255,255,0))] transition-opacity duration-300 ${tabsAtEnd ? 'opacity-0' : 'opacity-100'}`}/>}
              </div>
            </div>
            <div className={`flex-1 overflow-y-auto bg-[#f4f6f8] [scrollbar-width:thin] ${compact ? 'p-4' : 'p-5'}`} role="tabpanel">
              {tab === 'jobs' && records.jobs.map(job => <Card key={job.id} fresh={job.fresh} demo={job.fresh ? 'job-new' : undefined}>
                <StatusPill status={job.status}/>
                <h3 className="pr-24 text-[18px] font-medium text-black">{job.title}</h3>
                <Meta><span className="inline-flex items-center gap-1.5"><MapPin size={14} aria-hidden="true"/>{job.location}</span><span>{job.type}</span></Meta>
                <div className="mt-2 flex gap-8 text-[14px]"><span><b className="font-medium text-black">Experience:</b> <span className="text-[#444]">{job.experience} Years</span></span><span><b className="font-medium text-black">Openings:</b> <span className="text-[#444]">{job.openings}</span></span></div>
                {detailsButton(job.id)}
                {open[job.id] && <div className="mt-3 animate-demo-in border-t border-[#eef0f2] pt-3 text-[13px] text-[#444]">
                  <div className="flex flex-wrap gap-1.5">{job.skills.map(skill => <span key={skill} className="rounded-full bg-[#099C73]/10 px-2.5 py-1 text-[12px] font-medium text-[#015462]">{skill}</span>)}</div>
                  <p className="mt-2">{job.applicants ? `${job.applicants} applicants` : 'No applicants yet'} · Author: Sample Recruiter</p>
                </div>}
              </Card>)}
              {tab === 'workflows' && records.workflows.map(workflow => <Card key={workflow.id} fresh={workflow.fresh}>
                <StatusPill status={workflow.status}/>
                <h3 className="pr-24 text-[18px] font-medium text-black">{workflow.title}</h3>
                <ol className="m-0 mt-3 flex list-none flex-wrap items-center gap-1.5 p-0">{workflow.stages.map((stage, index) => <li key={stage} className="flex items-center gap-1.5 text-[12px] text-[#444]"><span className="rounded-[6px] border border-[#e0e0e0] bg-[#f8f9fb] px-2 py-1">{stage}</span>{index < workflow.stages.length - 1 && <span className="text-[#ACD8D1]">→</span>}</li>)}</ol>
              </Card>)}
              {tab === 'assessment' && records.assessments.map(assessment => <Card key={assessment.id} fresh={assessment.fresh}>
                <StatusPill status={assessment.status}/>
                <h3 className="pr-24 text-[18px] font-medium text-black">{assessment.title}</h3>
                <Meta><span>{assessment.kind}</span><span>{assessment.minutes} min</span></Meta>
              </Card>)}
              {tab === 'scheduler' && (records.interviews.length ? records.interviews.map(interview => <Card key={interview.id} fresh={interview.fresh} demo={interview.fresh ? 'interview-new' : undefined}>
                <StatusPill status={interview.fresh ? 'Scheduled' : 'Upcoming'}/>
                <h3 className="pr-28 text-[18px] font-medium text-black">{interview.candidate}</h3>
                <Meta><span>{interview.role}</span></Meta>
                <div className="mt-2 inline-flex items-center gap-2 rounded-[8px] bg-[#099C73]/[.07] px-3 py-1.5 text-[13px] font-medium text-[#015462]"><CalendarDays size={14} aria-hidden="true"/>{interview.when} · {interview.panel}</div>
              </Card>) : <p className="text-[14px] text-[#6b7280]">No interviews scheduled.</p>)}
              {tab === 'ai-prescreening' && records.prescreens.map(item => <Card key={item.id}>
                <StatusPill status={item.score}/>
                <h3 className="pr-32 text-[18px] font-medium text-black">{item.candidate}</h3>
                <Meta><span>{item.role}</span></Meta>
                <p className="mt-2 text-[13px] leading-relaxed text-[#444]">{item.summary}</p>
              </Card>)}
            </div>
          </section>
        </div>
      </main>
    </div>
  </div>;
}
