'use client';

// Vehicle Wrap Quote Agent: the n8n editor with the sanitized workflow and the
// customer's chat beside it. A message (with an optional sample photo) is a
// test event for the CRM webhook; the run plays node by node and the reply
// arrives with a quote computed in code from a sample catalog.
import { useRef, useState } from 'react';
import { Calculator, Car, Flag, ImagePlus, Paperclip, X } from 'lucide-react';
import { Bubble, Composer, Field, N8nShell, Panel, PanelHead, SampleNote, Working, clock, useN8nApp } from '../n8n/kit';
import { CHIPS, CUSTOMER, HOME, PAST, PHOTO, SHOP, WF, respond, sample, type Quote } from './engine';

type Msg = { id: number; from: 'customer' | 'shop'; text: string; at: string; photo?: boolean; quote?: Quote | null; escalate?: boolean };
type Record_ = { vehicle: string | null; flag: boolean; reply: string; notes: string[]; runs: number; changed: string[] };

const VIOLET = '#6d5ce7';
const HISTORY: Msg[] = [
  { id: -2, from: 'customer', text: 'Hi, do you do tint?', at: 'Yesterday' },
  { id: -1, from: 'shop', text: 'We do! What vehicle is it for? A photo works too.', at: 'Yesterday' },
];

function QuoteCard({ quote }: { quote: Quote }) {
  return <div className="mt-2 w-full max-w-[88%] rounded-[12px] border border-white/[.1] bg-[#232327] p-3 animate-demo-pop" data-demo="quote">
    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.08em] text-[#b9adff]"><Calculator size={13}/>Quote · sample price tiers</p>
    <p className="mt-1.5 text-[13px] text-[#ececef]">{quote.vehicle} <span className="text-[#8d8d96]">→ {quote.category}</span></p>
    <div className="mt-2 border-t border-white/[.08] pt-1.5">
      {quote.lines.map((line, i) => <p key={line.label} className="flex justify-between py-0.5 text-[12.5px] text-[#d6d6dc]"><span>{line.label}</span><span className="tabular-nums">{i ? '+' : ''}${line.amount}</span></p>)}
      <p className="mt-1 flex justify-between border-t border-white/[.08] pt-1.5 text-[13px] font-semibold text-white"><span>Total</span><span className="tabular-nums">${quote.total}</span></p>
    </div>
    <p className="mt-2 text-[11px] leading-snug text-[#8d8d96]">Computed in code from the price tiers, not by the model.</p>
  </div>;
}

export default function WrapQuoteApp() {
  const app = useN8nApp(WF, PAST, sample);
  const [tab, setTab] = useState('chat');
  const [messages, setMessages] = useState<Msg[]>(HISTORY);
  const [input, setInput] = useState('');
  const [photo, setPhoto] = useState(false);
  const [record, setRecord] = useState<Record_>({ vehicle: null, flag: false, reply: '', notes: [], runs: 0, changed: [] });
  const [recordNew, setRecordNew] = useState(false);
  const nextId = useRef(1);
  const known = useRef<string | null>(null);
  known.current = record.vehicle;
  const busy = app.run.running;

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    const withPhoto = photo;
    setMessages(list => [...list, { id: nextId.current++, from: 'customer', text, at: clock(), photo: withPhoto }]);
    setInput('');
    setPhoto(false);
    const outcome = respond({ text, photo: withPhoto, known: known.current });
    app.trigger(outcome.scenario, exec => {
      if (exec.state !== 'success') return 'The execution stopped, so no reply was sent.';
      setMessages(list => [...list, { id: nextId.current++, from: 'shop', text: outcome.reply, at: clock(), quote: outcome.quote, escalate: outcome.escalate }]);
      setRecord(r => {
        const changed = ['reply', 'runs'];
        if (outcome.vehicle && outcome.vehicle !== r.vehicle) changed.push('vehicle');
        if (outcome.escalate && !r.flag) changed.push('flag');
        return { vehicle: outcome.vehicle ?? r.vehicle, flag: r.flag || outcome.escalate, reply: outcome.reply, notes: outcome.note ? [outcome.note, ...r.notes] : r.notes, runs: r.runs + 1, changed };
      });
      setRecordNew(true);
      return outcome.quote ? `${SHOP} replied with a quote: $${outcome.quote.total}.` : `${SHOP} replied: ${outcome.reply}`;
    });
  };

  const showTab = (id: string) => { setTab(id); if (id === 'crm') setRecordNew(false); };

  const chat = <div className="space-y-3 px-4 py-4">
    <p className="text-center text-[11.5px] text-[#77777f]">Yesterday</p>
    {messages.map((message, i) => <div key={message.id}>
      {i === HISTORY.length && <p className="mb-3 text-center text-[11.5px] text-[#77777f]">Today</p>}
      {message.photo && <div className="mb-1.5 ml-auto flex w-[190px] items-center gap-2 rounded-[12px] border border-white/10 bg-[#26262b] p-2 animate-demo-in">
        <span className="grid size-11 shrink-0 place-items-center rounded-[8px] bg-gradient-to-br from-[#4b4f57] to-[#15171b] text-[#c9ccd2]"><Car size={22}/></span>
        <span className="min-w-0 text-[11.5px] leading-tight text-[#c4c4cc]"><span className="block truncate font-medium text-white">{PHOTO.file}</span>Sample photo</span>
      </div>}
      <Bubble out={message.from === 'customer'} accent={VIOLET} fresh={message.id > 0}
        meta={message.from === 'shop' && message.id > 0 ? `${SHOP} · sent by the CRM from the AI Reply field · ${message.at}` : message.at}>{message.text}</Bubble>
      {message.quote && <QuoteCard quote={message.quote}/>}
      {message.escalate && <p className="mt-2 flex max-w-[88%] items-center gap-1.5 rounded-[8px] bg-[#f5a524]/10 px-3 py-2 text-[12px] text-[#f3c26b] animate-demo-in"><Flag size={13}/>Staff escalation flag set on the contact</p>}
    </div>)}
    {busy && <Working wf={WF} current={app.run.current} label={`${SHOP} is replying · n8n running`}/>}
  </div>;

  const crm = <div className="space-y-4 px-4 py-4">
    <div className="flex items-center gap-3 rounded-[10px] border border-white/[.08] bg-[#232327] p-3">
      <span className="grid size-10 place-items-center rounded-full text-[13px] font-semibold text-white" style={{ background: VIOLET }}>{CUSTOMER.initials}</span>
      <div className="min-w-0 text-[12.5px] text-[#9d9da6]"><p className="text-[14px] font-semibold text-white">{CUSTOMER.name}</p>{CUSTOMER.phone} · {CUSTOMER.email}</div>
    </div>
    <div className="rounded-[10px] border border-white/[.08] bg-[#232327] px-3 py-1">
      <Field label="Vehicle" fresh={record.changed.includes('vehicle')}>{record.vehicle ?? <span className="text-[#77777f]">Not saved yet</span>}</Field>
      <Field label="Needs staff" fresh={record.changed.includes('flag')}>{record.flag ? <span className="inline-flex items-center gap-1.5 text-[#f3c26b]"><Flag size={13}/>Yes</span> : <span className="text-[#77777f]">No</span>}</Field>
      <Field label="AI Reply" fresh={record.changed.includes('reply')}>{record.reply ? <span className="line-clamp-3 text-left">{record.reply}</span> : <span className="text-[#77777f]">Empty</span>}</Field>
      <Field label="Logged runs" fresh={record.changed.includes('runs')}>{record.runs}</Field>
    </div>
    <div>
      <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[.08em] text-[#8d8d96]">Notes</h4>
      {record.notes.length ? record.notes.map(note => <p key={note} className="mb-2 rounded-[8px] border border-white/[.08] bg-[#232327] px-3 py-2 text-[12.5px] leading-snug text-[#d6d6dc] animate-demo-in">{note}</p>)
        : <p className="text-[12.5px] text-[#77777f]">No notes yet. A photo adds a vehicle profile here.</p>}
    </div>
    <SampleNote>Fields the workflow writes back to the CRM. The catalog, prices and contact are sample data.</SampleNote>
  </div>;

  const attach = <button type="button" data-demo="attach" aria-pressed={photo} onClick={() => setPhoto(on => !on)} aria-label={photo ? 'Remove the sample photo' : 'Attach a sample vehicle photo'} title="Attach a sample vehicle photo"
    className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] border transition ${photo ? 'border-[#6d5ce7] bg-[#6d5ce7]/25 text-white' : 'border-white/[.12] bg-transparent text-[#9d9da6] hover:text-white'}`}>
    {photo ? <ImagePlus size={17}/> : <Paperclip size={17}/>}
  </button>;

  const panel = <Panel compact={app.compact} tab={tab} onTab={showTab} scrollKey={`${messages.length}-${busy}`}
    tabs={[{ id: 'chat', label: 'Chat' }, { id: 'crm', label: 'CRM record', badge: recordNew && tab !== 'crm' ? 1 : 0 }]}
    head={<PanelHead initials="NW" color="#3a3a40" title={SHOP} subtitle={<>Website chat · you are {CUSTOMER.name} (sample)</>}/>}
    footer={tab === 'chat' ? <>
      {photo && <div className="flex items-center gap-2 border-t border-white/[.08] px-4 pt-2 text-[12px] text-[#c4c4cc]"><Car size={14}/> {PHOTO.file} attached
        <button type="button" onClick={() => setPhoto(false)} aria-label="Remove photo" className="ml-auto grid size-5 cursor-pointer place-items-center rounded-full border-0 bg-white/10 p-0 text-[#c4c4cc]"><X size={12}/></button></div>}
      <Composer label="Message the shop" value={input} onChange={setInput} onSubmit={() => send(input)} placeholder={`Message ${SHOP} as ${CUSTOMER.first}…`} busy={busy}
        chips={CHIPS} onChip={send} extra={attach}/>
    </> : undefined}>
    {tab === 'chat' ? chat : crm}
  </Panel>;

  return <N8nShell app={app} wf={WF} home={HOME} panel={panel} panelLabel="Chat"/>;
}
