'use client';

// Hotel Social Media Agent: the n8n editor with the sanitized workflow, and the
// hotel's side of it: the social inbox the CRM forwards, and the Slack channel
// where a person approves, rewrites, hides or dismisses. An approval is a
// second webhook, so it starts a second execution, as in the real workflow.
import { useRef, useState, type FormEvent } from 'react';
import { Check, CircleSlash, EyeOff, Hash, Loader2, PenLine, ThumbsUp, TriangleAlert, X } from 'lucide-react';
import { N8nMark } from '../n8n/icons';
import { Composer, N8nShell, Panel, PanelHead, SampleNote, Working, clock, useN8nApp } from '../n8n/kit';
import { CHANNELS, CHIPS, DECISION_LABEL, HOME, HOTEL, PAST, REVIEWER, WF, classify, interaction, sample, type Channel, type Decision, type Interaction } from './engine';

type Status = 'running' | 'awaiting' | 'sending' | 'replied' | 'escalated' | 'spam' | 'manychat' | 'hidden' | 'liked' | 'dismissed' | 'stopped';
type Entry = { id: number; channel: Channel; text: string; at: string; status: Status; reply?: string };
type Card = { id: number; entryId: number; decision: Decision; reason: string; drafts: string[]; state: 'pending' | 'working' | 'done'; result?: string; at: string; earlier?: boolean };

const TEAL = '#0e7c86';
const STATUS: Record<Status, [string, string]> = {
  running: ['Workflow running', 'text-[#c4c4cc]'], awaiting: ['Waiting for approval in Slack', 'text-[#f3c26b]'], sending: ['Sending approved reply', 'text-[#c4c4cc]'],
  replied: ['Replied after approval', 'text-[#5fd39b]'], escalated: ['Escalated: Set Intent written, drafts in Slack', 'text-[#ff8c91]'], spam: ['Tagged spam by the rules, no model call', 'text-[#ff8c91]'],
  manychat: ['Left to ManyChat (exact phrase)', 'text-[#9db8ff]'], hidden: ['Comment hidden', 'text-[#9d9da6]'], liked: ['Liked by the Page', 'text-[#5fd39b]'],
  dismissed: ['Dismissed in Slack', 'text-[#9d9da6]'], stopped: ['Execution stopped', 'text-[#9d9da6]'],
};

const SEED_ENTRIES: Entry[] = [{ id: -1, channel: 'facebook', text: 'What time does the rooftop bar open tonight?', at: '08:55', status: 'replied', reply: 'Hi! The rooftop bar opens at 5pm. See you there!' }];
const SEED_CARDS: Card[] = [{ id: -1, entryId: -1, decision: 'reply', reason: 'Question about the bar', drafts: [], state: 'done', result: `Sent option 1 · ${REVIEWER}`, at: '08:56', earlier: true }];

export default function HotelSocialApp() {
  const app = useN8nApp(WF, PAST, sample);
  const [tab, setTab] = useState('inbox');
  const [channel, setChannel] = useState<Channel>('instagram');
  const [input, setInput] = useState('');
  const [entries, setEntries] = useState<Entry[]>(SEED_ENTRIES);
  const [cards, setCards] = useState<Card[]>(SEED_CARDS);
  const [modal, setModal] = useState<{ cardId: number; text: string } | null>(null);
  const nextId = useRef(1);
  const busy = app.run.running;
  const pending = cards.filter(card => card.state === 'pending').length;
  const latestPending = [...cards].reverse().find(card => card.state === 'pending')?.id;

  const patchEntry = (id: number, patch: Partial<Entry>) => setEntries(list => list.map(entry => entry.id === id ? { ...entry, ...patch } : entry));
  const patchCard = (id: number, patch: Partial<Card>) => setCards(list => list.map(card => card.id === id ? { ...card, ...patch } : card));

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    const id = nextId.current++;
    const meta = CHANNELS.find(c => c.id === channel)!;
    const result = classify(text, channel);
    setEntries(list => [...list, { id, channel, text, at: clock(), status: 'running' }]);
    setInput('');
    app.trigger(result.scenario, exec => {
      if (exec.state !== 'success') { patchEntry(id, { status: 'stopped' }); return 'The execution stopped before a decision.'; }
      const status: Status = result.decision === 'spam' ? 'spam' : result.decision === 'ignore' ? 'manychat' : result.decision === 'escalate' ? 'escalated' : 'awaiting';
      patchEntry(id, { status });
      setCards(list => [...list, { id: nextId.current++, entryId: id, decision: result.decision, reason: result.reason, drafts: result.drafts, at: clock(),
        state: result.decision === 'ignore' && meta.kind === 'dm' ? 'done' : 'pending', result: result.decision === 'ignore' && meta.kind === 'dm' ? 'No action needed' : undefined }]);
      return `Decision: ${DECISION_LABEL[result.decision]}. ${result.drafts.length ? 'Three reply drafts are waiting in Slack.' : 'Logged and posted to Slack.'}`;
    });
  };

  const act = (card: Card, action: Interaction) => {
    if (busy) return;
    const entry = entries.find(e => e.id === card.entryId)!;
    const meta = CHANNELS.find(c => c.id === entry.channel)!;
    patchCard(card.id, { state: 'working' });
    if (action.kind === 'write') patchEntry(entry.id, { status: 'sending' });
    if (action.kind !== 'modal') { setTab('inbox'); setModal(null); }
    app.trigger(interaction(action, meta.guest, meta.kind === 'comment'), exec => {
      if (exec.state !== 'success') { patchCard(card.id, { state: 'pending' }); return 'The execution stopped; nothing was sent.'; }
      if (action.kind === 'modal') {
        patchCard(card.id, { state: 'pending' });
        setModal({ cardId: card.id, text: card.drafts[0] ?? '' });
        return 'The Write-own box is open in Slack.';
      }
      const result = action.kind === 'write' ? `Sent ${action.option === 'own' ? 'own reply' : `option ${action.option}`} · ${REVIEWER} (you)`
        : action.kind === 'moderate' ? `${action.verb === 'hide' ? 'Hid the comment' : 'Liked the comment'} · ${REVIEWER} (you)` : `Dismissed · ${REVIEWER} (you)`;
      patchCard(card.id, { state: 'done', result });
      patchEntry(entry.id, action.kind === 'write' ? { status: 'replied', reply: action.text } : action.kind === 'moderate' ? { status: action.verb === 'hide' ? 'hidden' : 'liked' } : { status: 'dismissed' });
      return action.kind === 'write' ? `${HOTEL} replied to ${meta.guest}: ${action.text}` : result;
    });
  };

  const submitOwn = (event: FormEvent) => {
    event.preventDefault();
    const card = cards.find(c => c.id === modal?.cardId);
    if (!card || !modal?.text.trim()) return;
    act(card, { kind: 'write', option: 'own', text: modal.text.trim() });
  };

  const inbox = <div className="space-y-3 px-4 py-4">
    {entries.map(entry => {
      const meta = CHANNELS.find(c => c.id === entry.channel)!;
      const [label, tone] = STATUS[entry.status];
      return <article key={entry.id} className={`rounded-[12px] border border-white/[.08] bg-[#232327] p-3 ${entry.id > 0 ? 'animate-demo-in' : ''}`}>
        <header className="flex items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white" style={{ background: meta.color }}>{meta.initials}</span>
          <span className="min-w-0 flex-1 truncate text-[12.5px] text-[#9d9da6]"><b className="font-semibold text-[#ececef]">{meta.guest}</b> · {meta.label}</span>
          <span className="shrink-0 text-[11.5px] text-[#77777f]">{entry.at}</span>
        </header>
        <p className={`mt-2 text-[13.5px] leading-snug ${entry.status === 'hidden' ? 'text-[#77777f] line-through' : 'text-[#ececef]'}`}>{entry.text}</p>
        <p className={`mt-2 flex items-center gap-1.5 text-[12px] ${tone}`}>
          {entry.status === 'running' || entry.status === 'sending' ? <Loader2 size={13} className="animate-spin motion-reduce:animate-none"/> : entry.status === 'replied' || entry.status === 'liked' ? <Check size={13} strokeWidth={3}/> : entry.status === 'escalated' || entry.status === 'spam' ? <TriangleAlert size={13}/> : entry.status === 'hidden' ? <EyeOff size={13}/> : <CircleSlash size={13}/>}
          {label}
        </p>
        {entry.reply && <div className="mt-2.5 border-l-2 pl-3 animate-demo-in" style={{ borderColor: TEAL }}>
          <p className="text-[11.5px] font-semibold text-[#7fd3da]">{HOTEL}</p>
          <p className="text-[13px] leading-snug text-[#d6d6dc]">{entry.reply}</p>
        </div>}
      </article>;
    })}
    {busy && <Working wf={WF} current={app.run.current}/>}
    <SampleNote>Guests, messages and drafts are invented. Replies go out through the CRM only after a person approves them.</SampleNote>
  </div>;

  const button = 'inline-flex cursor-pointer items-center gap-1.5 rounded-[6px] border border-white/20 bg-transparent px-2.5 py-1 text-[12px] font-semibold text-[#e6e6ea] transition hover:bg-white/[.08] disabled:cursor-default disabled:opacity-50';
  const slack = <div className="py-2">
    <div className="flex items-center gap-1.5 px-4 pb-2 pt-1 text-[13px] font-semibold text-white"><Hash size={15}/> guest-replies <span className="font-normal text-[#8d8d96]">· sample workspace</span></div>
    {cards.map(card => {
      const entry = entries.find(e => e.id === card.entryId)!;
      const meta = CHANNELS.find(c => c.id === entry.channel)!;
      const live = card.id === latestPending;
      const demo = (name: string) => live ? name : undefined;
      const open = card.state === 'pending';
      return <div key={card.id} className={`flex gap-2.5 border-t border-white/[.06] px-4 py-3 ${card.earlier ? '' : 'animate-demo-in'}`}>
        <span className="grid size-8 shrink-0 place-items-center rounded-[6px] bg-[#2a2a2e]"><N8nMark size={18}/></span>
        <div className="min-w-0 flex-1">
          <p className="text-[12.5px] text-[#9d9da6]"><b className="font-semibold text-white">n8n</b> <span className="rounded-[3px] bg-white/10 px-1 text-[10px] font-semibold text-[#c4c4cc]">APP</span> · {card.at}</p>
          <p className="mt-1 text-[13px] text-[#e6e6ea]">New {meta.label} from <b className="font-semibold">{meta.guest}</b></p>
          <blockquote className="my-1.5 border-l-[3px] border-white/20 pl-2.5 text-[13px] leading-snug text-[#c4c4cc]">{entry.text}</blockquote>
          <p className="text-[12.5px] text-[#9d9da6]">Decision: <b className="font-semibold text-[#ececef]">{DECISION_LABEL[card.decision]}</b> · {card.reason}</p>
          {open && card.drafts.map((draft, i) => <div key={i} className="mt-2 rounded-[8px] border border-white/[.08] bg-[#232327] p-2.5">
            <p className="text-[12.5px] leading-snug text-[#d6d6dc]"><b className="mr-1 text-[#8d8d96]">{i + 1}.</b>{draft}</p>
            <button type="button" className={`${button} mt-2 border-[#2bac76] bg-[#2bac76] text-white hover:bg-[#25975f]`} disabled={busy} data-demo={demo(`send-${i + 1}`)}
              onClick={() => act(card, { kind: 'write', option: i + 1, text: draft })}>Send {i + 1}</button>
          </div>)}
          {open && <div className="mt-2.5 flex flex-wrap gap-1.5">
            {card.drafts.length > 0 && card.decision !== 'react_only' && <button type="button" className={button} disabled={busy} data-demo={demo('write-own')} onClick={() => act(card, { kind: 'modal' })}><PenLine size={13}/>Write own</button>}
            {meta.kind === 'comment' && card.decision !== 'react_only' && <button type="button" className={button} disabled={busy} data-demo={demo('hide')} onClick={() => act(card, { kind: 'moderate', verb: 'hide' })}><EyeOff size={13}/>Hide comment</button>}
            {meta.kind === 'comment' && card.decision === 'react_only' && <button type="button" className={button} disabled={busy} data-demo={demo('like')} onClick={() => act(card, { kind: 'moderate', verb: 'like' })}><ThumbsUp size={13}/>Like comment</button>}
            <button type="button" className={button} disabled={busy} data-demo={demo('dismiss')} onClick={() => act(card, { kind: 'dismiss' })}><X size={13}/>Dismiss</button>
          </div>}
          {card.state === 'working' && <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[#c4c4cc]"><Loader2 size={13} className="animate-spin motion-reduce:animate-none"/>Working…</p>}
          {card.state === 'done' && <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[#5fd39b]"><Check size={13} strokeWidth={3}/>{card.result}</p>}
        </div>
      </div>;
    })}
  </div>;

  const channelSelect = <>
    <label className="sr-only" htmlFor="hotel-channel">Channel</label>
    <select id="hotel-channel" data-demo="channel" value={channel} onChange={event => setChannel(event.target.value as Channel)}
      className="h-10 w-[118px] shrink-0 cursor-pointer rounded-[10px] border border-white/[.12] bg-[#242428] px-2 text-[12.5px] text-[#ececef] outline-none focus:border-[#ff6d5a]/70">
      {CHANNELS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
    </select>
  </>;

  const footer = tab === 'inbox'
    ? <Composer label="Message the hotel" value={input} onChange={setInput} onSubmit={() => send(input)} placeholder={`Write as ${CHANNELS.find(c => c.id === channel)!.guest}…`} busy={busy} chips={CHIPS} onChip={send} extra={channelSelect}/>
    : modal ? <form onSubmit={submitOwn} className="shrink-0 border-t border-white/[.08] bg-[#222226] px-4 pb-3 pt-3">
      <p className="mb-2 text-[13px] font-semibold text-white">Write your own reply</p>
      <label className="sr-only" htmlFor="hotel-own">Your reply</label>
      <textarea id="hotel-own" data-demo="own-text" rows={3} value={modal.text} onChange={event => setModal({ ...modal, text: event.target.value })}
        className="w-full resize-none rounded-[8px] border border-white/[.12] bg-[#1b1b1e] p-2.5 text-[13px] leading-snug text-white outline-none focus:border-[#ff6d5a]/70"/>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className={button} onClick={() => setModal(null)}>Cancel</button>
        <button type="submit" data-demo="modal-submit" disabled={busy || !modal.text.trim()} className={`${button} border-[#2bac76] bg-[#2bac76] text-white hover:bg-[#25975f]`}>Submit</button>
      </div>
    </form> : undefined;

  const panel = <Panel compact={app.compact} tab={tab} onTab={setTab} scrollKey={`${entries.length}-${cards.length}-${busy}`}
    tabs={[{ id: 'inbox', label: 'Inbox' }, { id: 'slack', label: 'Slack', badge: tab === 'slack' ? 0 : pending }]}
    head={<PanelHead initials="HL" color={TEAL} title={HOTEL} subtitle="Social inbox via the CRM · sample hotel"/>}
    footer={footer}>
    {tab === 'inbox' ? inbox : slack}
  </Panel>;

  return <N8nShell app={app} wf={WF} home={HOME} panel={panel} panelLabel="Inbox"/>;
}
