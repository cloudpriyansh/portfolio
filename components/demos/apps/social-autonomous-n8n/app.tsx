'use client';

// Autonomous Social Inbox Agent: the n8n editor with the sanitized workflow, a
// unified inbox for Facebook, Instagram and TikTok, and the tracker sheet the
// workflow appends to. There is no approval step: each message is decided,
// acted on through CRM fields, tags or a Page like, and logged.
import { useRef, useState } from 'react';
import { Check, EyeOff, Loader2, MessageCircleReply, Tag, ThumbsUp, TriangleAlert, Zap } from 'lucide-react';
import { Composer, N8nShell, Panel, PanelHead, SampleNote, Working, clock, useN8nApp } from '../n8n/kit';
import { ACTION_LABEL, BRAND, CHANNELS, CHIPS, HOME, PAST, WF, decide, sample, type Action, type Channel } from './engine';

type Entry = { id: number; channel: Channel; text: string; at: string; state: 'running' | 'done' | 'stopped'; action?: Action; reason?: string; reply?: string; like?: boolean; tags?: string[] };
type Row = { id: number; at: string; platform: string; guest: string; message: string; action: Action; done: string };

const GREEN = '#2f8f5b';
const TONE: Record<Action, string> = { reply: 'bg-[#35b37e]/15 text-[#5fd39b]', react: 'bg-[#35b37e]/15 text-[#5fd39b]', hide: 'bg-white/10 text-[#c4c4cc]', escalate: 'bg-[#f2545b]/15 text-[#ff8c91]', spam: 'bg-[#f2545b]/15 text-[#ff8c91]', ignore: 'bg-[#9db8ff]/15 text-[#9db8ff]' };

const SEED: Entry[] = [{ id: -1, channel: 'instagram', text: 'Do you allow dogs in the cabins?', at: '07:58', state: 'done', action: 'reply', reason: 'Question the knowledge base answers', reply: 'Dogs are welcome in our pet-friendly cabins. Mention your dog when you book and we’ll set out a bed and bowls.' }];
const SEED_ROWS: Row[] = [{ id: -1, at: '07:58', platform: 'Instagram', guest: 'Lena Ortiz', message: 'Do you allow dogs in the cabins?', action: 'reply', done: 'AI Reply written' }];

export default function SocialAutonomousApp() {
  const app = useN8nApp(WF, PAST, sample);
  const [tab, setTab] = useState('inbox');
  const [channel, setChannel] = useState<Channel>('facebook');
  const [input, setInput] = useState('');
  const [entries, setEntries] = useState<Entry[]>(SEED);
  const [rows, setRows] = useState<Row[]>(SEED_ROWS);
  const [rowsNew, setRowsNew] = useState(0);
  const nextId = useRef(1);
  const busy = app.run.running;

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    const id = nextId.current++;
    const meta = CHANNELS.find(c => c.id === channel)!;
    const d = decide(text, channel);
    setEntries(list => [...list, { id, channel, text, at: clock(), state: 'running' }]);
    setInput('');
    app.trigger(d.scenario, exec => {
      if (exec.state !== 'success') { setEntries(list => list.map(e => e.id === id ? { ...e, state: 'stopped' } : e)); return 'The execution stopped before acting.'; }
      setEntries(list => list.map(e => e.id === id ? { ...e, state: 'done', action: d.action, reason: d.reason, reply: d.reply || undefined, like: d.like, tags: d.tags } : e));
      const done = [d.fields.length ? (d.action === 'reply' ? 'AI Reply written' : 'Set Intent = escalate') : '', d.tags.length ? `Tagged ${d.tags.join(', ')}` : '', d.like ? 'Liked by the Page' : ''].filter(Boolean).join(' · ') || 'No action';
      setRows(list => [...list, { id, at: clock(), platform: meta.short, guest: meta.guest, message: text, action: d.action, done }]);
      setRowsNew(n => n + 1);
      return `Decision: ${ACTION_LABEL[d.action]}. ${done}.`;
    });
  };

  const showTab = (id: string) => { setTab(id); if (id === 'tracker') setRowsNew(0); };

  const inbox = <div className="space-y-3 px-4 py-4">
    {entries.map(entry => {
      const meta = CHANNELS.find(c => c.id === entry.channel)!;
      return <article key={entry.id} className={`rounded-[12px] border border-white/[.08] bg-[#232327] p-3 ${entry.id > 0 ? 'animate-demo-in' : ''}`}>
        <header className="flex items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white" style={{ background: meta.color }}>{meta.initials}</span>
          <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#9d9da6]"><b className="font-semibold text-[#ececef]">{meta.guest}</b> · {meta.label}</span>
          <span className="shrink-0 text-[11.5px] text-[#77777f]">{entry.at}</span>
        </header>
        <p className={`mt-2 text-[13.5px] leading-snug ${entry.action === 'hide' ? 'text-[#77777f]' : 'text-[#ececef]'}`}>{entry.text}</p>
        {entry.state === 'running' && <p className="mt-2 flex items-center gap-1.5 text-[12px] text-[#c4c4cc]"><Loader2 size={13} className="animate-spin motion-reduce:animate-none"/>Deciding…</p>}
        {entry.state === 'stopped' && <p className="mt-2 text-[12px] text-[#9d9da6]">Execution stopped</p>}
        {entry.state === 'done' && entry.action && <>
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${TONE[entry.action]}`}><Zap size={11}/>{ACTION_LABEL[entry.action]}</span>
            <span className="text-[#9d9da6]">{entry.reason}</span>
          </p>
          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[12px]">
            {entry.like && <span className="inline-flex items-center gap-1 text-[#7fb2ff]"><ThumbsUp size={12}/>Liked by the Page</span>}
            {entry.tags?.map(tag => <span key={tag} className="inline-flex items-center gap-1 text-[#c4c4cc]"><Tag size={12}/>Tagged {tag}</span>)}
            {entry.action === 'escalate' && <span className="inline-flex items-center gap-1 text-[#ff8c91]"><TriangleAlert size={12}/>Set Intent = escalate, the team is notified</span>}
            {entry.action === 'hide' && <span className="inline-flex items-center gap-1 text-[#c4c4cc]"><EyeOff size={12}/>Left for the separate hide workflow</span>}
            {entry.action === 'ignore' && <span className="inline-flex items-center gap-1 text-[#9db8ff]"><MessageCircleReply size={12}/>ManyChat answers it; no model call</span>}
          </div>
          {entry.reply && <div className="mt-2.5 border-l-2 pl-3 animate-demo-in" style={{ borderColor: GREEN }}>
            <p className="flex items-center gap-1 text-[11.5px] font-semibold text-[#7fd3a8]">{BRAND} <Check size={11} strokeWidth={3}/></p>
            <p className="text-[13px] leading-snug text-[#d6d6dc]">{entry.reply}</p>
          </div>}
        </>}
      </article>;
    })}
    {busy && <Working wf={WF} current={app.run.current}/>}
    <SampleNote>Guests and messages are invented. Replies are written to a CRM field and sent by the CRM’s own automation.</SampleNote>
  </div>;

  const tracker = <div className="px-3 py-3">
    <p className="mb-2 px-1 text-[12px] text-[#9d9da6]">Tracker sheet · <b className="font-semibold text-[#c4c4cc]">Decisions</b> tab (sample)</p>
    <div className="overflow-x-auto rounded-[8px] border border-white/10 [scrollbar-width:thin]">
      <table className="w-full border-collapse text-left text-[12px] text-[#e2e2e6]">
        <thead><tr>{['Time', 'Guest', 'Message', 'Action'].map(h => <th key={h} className="whitespace-nowrap border-b border-white/10 bg-white/[.04] px-2 py-1.5 font-medium text-[#b9b9c2]">{h}</th>)}</tr></thead>
        <tbody>{rows.map(row => <tr key={row.id} className={`align-top odd:bg-white/[.015] ${row.id > 0 ? 'animate-demo-in' : ''}`}>
          <td className="whitespace-nowrap border-b border-white/[.06] px-2 py-1.5 text-[#9d9da6]">{row.at}</td>
          <td className="border-b border-white/[.06] px-2 py-1.5"><span className="block whitespace-nowrap">{row.guest}</span><span className="text-[11px] text-[#8d8d96]">{row.platform}</span></td>
          <td className="min-w-[120px] border-b border-white/[.06] px-2 py-1.5 text-[#c4c4cc]">{row.message}</td>
          <td className="border-b border-white/[.06] px-2 py-1.5"><span className={`rounded-full px-1.5 py-0.5 font-semibold ${TONE[row.action]}`}>{row.action}</span><span className="mt-1 block text-[11px] leading-snug text-[#9d9da6]">{row.done}</span></td>
        </tr>)}</tbody>
      </table>
    </div>
    <SampleNote>Rows appended by the two Google Sheets nodes, one per message.</SampleNote>
  </div>;

  const channelSelect = <>
    <label className="sr-only" htmlFor="social-channel">Channel</label>
    <select id="social-channel" data-demo="channel" value={channel} onChange={event => setChannel(event.target.value as Channel)}
      className="h-10 w-[118px] shrink-0 cursor-pointer rounded-[10px] border border-white/[.12] bg-[#242428] px-2 text-[12.5px] text-[#ececef] outline-none focus:border-[#ff6d5a]/70">
      {CHANNELS.map(c => <option key={c.id} value={c.id}>{c.kind === 'dm' ? c.label : c.short}</option>)}
    </select>
  </>;

  const panel = <Panel compact={app.compact} tab={tab} onTab={showTab} scrollKey={`${entries.length}-${rows.length}-${busy}`}
    tabs={[{ id: 'inbox', label: 'Inbox' }, { id: 'tracker', label: 'Tracker', badge: tab === 'tracker' ? 0 : rowsNew }]}
    head={<PanelHead initials="CP" color={GREEN} title={BRAND} subtitle="Facebook, Instagram, TikTok · autonomous"/>}
    footer={tab === 'inbox' ? <Composer label="Message the lodge" value={input} onChange={setInput} onSubmit={() => send(input)} placeholder={`Write as ${CHANNELS.find(c => c.id === channel)!.guest}…`} busy={busy} chips={CHIPS} onChip={send} extra={channelSelect}/> : undefined}>
    {tab === 'inbox' ? inbox : tracker}
  </Panel>;

  return <N8nShell app={app} wf={WF} home={HOME} panel={panel} panelLabel="Inbox"/>;
}
