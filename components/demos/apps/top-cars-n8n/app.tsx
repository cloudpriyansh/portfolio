'use client';

// Top Cars Sales Agent: the n8n editor with the workflow from the sanitized
// export, and Jordan's phone beside it. A text to the shop is a test event for
// the CRM webhook; the run plays node by node and the agent's sample reply
// comes back as an SMS. The CRM contact tab shows what the HTTP nodes wrote.
import { useRef, useState } from 'react';
import { Car, ImagePlus, Paperclip, UserRound, X } from 'lucide-react';
import { Bubble, Composer, Field, N8nShell, Panel, PanelHead, SampleNote, Working, clock, useN8nApp } from '../n8n/kit';
import { CHIPS, CONTACT, HISTORY, HOME, PAST, PHOTO, WF, respond, sample, type Msg } from './engine';

type Contact = { vehicle: string | null; owner: string; reply: string; intent: string; notes: string[]; changed: string[] };

const BLUE = '#2f6fe4';

export default function TopCarsApp() {
  const app = useN8nApp(WF, PAST, sample);
  const [tab, setTab] = useState('messages');
  const [messages, setMessages] = useState<Msg[]>(HISTORY);
  const [input, setInput] = useState('');
  const [photo, setPhoto] = useState(false);
  const [contact, setContact] = useState<Contact>({ vehicle: null, owner: 'AI agent', reply: '', intent: '', notes: [], changed: [] });
  const [contactNew, setContactNew] = useState(false);
  const nextId = useRef(1);
  const known = useRef<string | null>(null);
  known.current = contact.vehicle;
  const busy = app.run.running;

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    const withPhoto = photo;
    setMessages(list => [...list, { id: nextId.current++, from: 'customer', text, at: clock(), photo: withPhoto ? PHOTO.file : undefined }]);
    setInput('');
    setPhoto(false);
    const outcome = respond({ text, photo: withPhoto, known: known.current });
    app.trigger(outcome.scenario, exec => {
      if (exec.state !== 'success') return 'The execution stopped, so no reply was sent.';
      setMessages(list => [...list,
        { id: nextId.current++, from: 'agent', text: outcome.reply, at: clock() },
        ...(outcome.escalate ? [{ id: nextId.current++, from: 'system' as const, text: 'Conversation handed to a team member. The agent stays quiet from here.', at: clock() }] : []),
      ]);
      setContact(c => {
        const changed = ['reply', 'intent'];
        if (outcome.vehicle && outcome.vehicle !== c.vehicle) changed.push('vehicle');
        if (outcome.escalate && c.owner !== 'Team member') changed.push('owner');
        if (outcome.note) changed.push('notes');
        return { vehicle: outcome.vehicle ?? c.vehicle, owner: outcome.escalate ? 'Team member' : c.owner, reply: outcome.reply,
          intent: outcome.escalate ? 'escalate' : String((outcome.scenario.data?.['ai-agent1']?.[0]?.output as { intent?: string })?.intent ?? ''), notes: outcome.note ? [outcome.note, ...c.notes] : c.notes, changed };
      });
      setContactNew(true);
      return `Top Cars replied by SMS: ${outcome.reply}`;
    });
  };

  const showTab = (id: string) => { setTab(id); if (id === 'contact') setContactNew(false); };

  const thread = <div className="space-y-3 px-4 py-4">
    <p className="text-center text-[11.5px] text-[#77777f]">Yesterday</p>
    {messages.map((message, i) => {
      const fresh = message.id > 0;
      if (message.from === 'system') return <p key={message.id} className="mx-auto max-w-[90%] rounded-[8px] bg-[#f5a524]/10 px-3 py-2 text-center text-[12px] text-[#f3c26b] animate-demo-in">{message.text}</p>;
      return <div key={message.id}>
        {i === HISTORY.length && <p className="mb-3 text-center text-[11.5px] text-[#77777f]">Today</p>}
        {message.photo && <div className={`mb-1.5 ml-auto flex w-[180px] items-center gap-2 rounded-[12px] border border-white/10 bg-[#26262b] p-2 ${fresh ? 'animate-demo-in' : ''}`}>
          <span className="grid size-11 shrink-0 place-items-center rounded-[8px] bg-gradient-to-br from-[#d9dde3] to-[#8d96a3] text-[#2b3038]"><Car size={22}/></span>
          <span className="min-w-0 text-[11.5px] leading-tight text-[#c4c4cc]"><span className="block truncate font-medium text-white">{message.photo}</span>Sample photo</span>
        </div>}
        <Bubble out={message.from === 'customer'} accent={BLUE} fresh={fresh}
          meta={message.from === 'agent' ? (fresh ? `AI agent · sent by the CRM from the AI Reply field · ${message.at}` : message.at) : message.at}>{message.text}</Bubble>
      </div>;
    })}
    {busy && <Working wf={WF} current={app.run.current} label="Top Cars is replying · n8n running"/>}
  </div>;

  const contactView = <div className="space-y-4 px-4 py-4">
    <div className="flex items-center gap-3 rounded-[10px] border border-white/[.08] bg-[#232327] p-3">
      <span className="grid size-10 place-items-center rounded-full bg-[#2f6fe4] text-[13px] font-semibold text-white">{CONTACT.initials}</span>
      <div className="min-w-0 text-[12.5px] text-[#9d9da6]"><p className="text-[14px] font-semibold text-white">{CONTACT.name}</p>{CONTACT.phone} · {CONTACT.email}</div>
    </div>
    <div className="rounded-[10px] border border-white/[.08] bg-[#232327] px-3 py-1" data-demo="contact-fields">
      <Field label="Vehicle" fresh={contact.changed.includes('vehicle')}>{contact.vehicle ?? <span className="text-[#77777f]">Not saved yet</span>}</Field>
      <Field label="Conversation owner" fresh={contact.changed.includes('owner')}>
        <span className={`inline-flex items-center gap-1.5 ${contact.owner === 'Team member' ? 'text-[#f3c26b]' : ''}`}><UserRound size={13}/>{contact.owner}</span>
      </Field>
      <Field label="Intent" fresh={contact.changed.includes('intent')}>{contact.intent || <span className="text-[#77777f]">None</span>}</Field>
      <Field label="AI Reply" fresh={contact.changed.includes('reply')}>{contact.reply ? <span className="line-clamp-3 text-left">{contact.reply}</span> : <span className="text-[#77777f]">Empty</span>}</Field>
    </div>
    <div>
      <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-[.08em] text-[#8d8d96]">Notes</h4>
      {contact.notes.length ? contact.notes.map(note => <p key={note} className="mb-2 rounded-[8px] border border-white/[.08] bg-[#232327] px-3 py-2 text-[12.5px] leading-snug text-[#d6d6dc] animate-demo-in">{note}</p>)
        : <p className="text-[12.5px] text-[#77777f]">No notes yet. Send a photo to see the vehicle profile saved here.</p>}
    </div>
    <SampleNote>Fields the workflow writes through its HTTP Request nodes. Everything here is sample data.</SampleNote>
  </div>;

  const attach = <button type="button" data-demo="attach" aria-pressed={photo} onClick={() => setPhoto(on => !on)} aria-label={photo ? 'Remove the sample photo' : 'Attach a sample car photo'} title="Attach a sample car photo"
    className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-[10px] border transition ${photo ? 'border-[#2f6fe4] bg-[#2f6fe4]/20 text-white' : 'border-white/[.12] bg-transparent text-[#9d9da6] hover:text-white'}`}>
    {photo ? <ImagePlus size={17}/> : <Paperclip size={17}/>}
  </button>;

  const panel = <Panel compact={app.compact} tab={tab} onTab={showTab} scrollKey={`${messages.length}-${busy}`}
    tabs={[{ id: 'messages', label: 'Messages' }, { id: 'contact', label: 'CRM contact', badge: contactNew && tab !== 'contact' ? 1 : 0 }]}
    head={<PanelHead initials="TC" color="#3a3a40" title="Top Cars" subtitle={<>SMS · you are {CONTACT.name} (sample)</>}/>}
    footer={tab === 'messages' ? <>
      {photo && <div className="flex items-center gap-2 border-t border-white/[.08] px-4 pt-2 text-[12px] text-[#c4c4cc]"><Car size={14}/> {PHOTO.file} attached
        <button type="button" onClick={() => setPhoto(false)} aria-label="Remove photo" className="ml-auto grid size-5 cursor-pointer place-items-center rounded-full border-0 bg-white/10 p-0 text-[#c4c4cc]"><X size={12}/></button></div>}
      <Composer label="Text Top Cars" value={input} onChange={setInput} onSubmit={() => send(input)} placeholder={`Text the shop as ${CONTACT.first}…`} busy={busy}
        chips={CHIPS} onChip={send} extra={attach}/>
    </> : undefined}>
    {tab === 'messages' ? thread : contactView}
  </Panel>;

  return <N8nShell app={app} wf={WF} home={HOME} panel={panel} panelLabel="Messages"/>;
}
