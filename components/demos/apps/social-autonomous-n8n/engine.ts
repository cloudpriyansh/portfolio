// Sample data and decisions for the Autonomous Social Inbox preview. The
// workflow is the sanitized export (../n8n/data). The lodge, guests, messages,
// replies and phrase list are invented; the decision stands in for the model,
// which is not called.
import data from '../n8n/data/social-autonomous-n8n.json';
import type { Item, Scenario, Workflow } from '../n8n/types';
import type { Past } from '../n8n/kit';

export const WF = data as unknown as Workflow;

/** Framed when the workflow opens, most important first (a phone shows the first few): the AI decision and the prompt it gets. */
export const HOME = ['generate', 'anthropic-chat-model1', 'openai-model-fallback', 'build-system-prompt1', 'get-kb-blocks1'];

export const BRAND = 'Cedar & Pine Lodge';

export type Channel = 'facebook' | 'instagram' | 'tiktok';
export const CHANNELS: { id: Channel; label: string; short: string; kind: 'dm' | 'comment'; guest: string; initials: string; color: string }[] = [
  { id: 'facebook', label: 'Facebook comment', short: 'Facebook', kind: 'comment', guest: 'Owen Hart', initials: 'OH', color: '#1877f2' },
  { id: 'instagram', label: 'Instagram DM', short: 'Instagram', kind: 'dm', guest: 'Lena Ortiz', initials: 'LO', color: '#c13584' },
  { id: 'tiktok', label: 'TikTok comment', short: 'TikTok', kind: 'comment', guest: 'Sam Rivera', initials: 'SR', color: '#3a3a40' },
];

export type Action = 'reply' | 'react' | 'hide' | 'escalate' | 'spam' | 'ignore';
export const ACTION_LABEL: Record<Action, string> = { reply: 'Reply', react: 'React', hide: 'Hide', escalate: 'Escalate', spam: 'Spam', ignore: 'Ignore' };

export const CHIPS = [
  'Is breakfast included with the weekend package?',
  'GUIDE',
  'Best weekend we have had in years, thank you!',
  'The cabin heater was broken and nobody came to fix it',
  'Get 10k followers fast, link in bio',
  'Guide me to the hiking trails please?',
];

const MANYCHAT = ['GUIDE', 'MENU', 'BOOK', 'PRICES'];
const SPAM = /followers|crypto|bitcoin|forex|earn \$|link in bio|promo code|dm me now|whatsapp me/i;
const ABUSE = /idiot|stupid|scam|trash|garbage|liars?\b|hate (this|you)/i;
const COMPLAINT = /broken|dirty|rude|refund|complain|terrible|awful|worst|cold|noisy|charged twice|unacceptable|nobody came|disappoint/i;
const PRAISE = /love|amazing|beautiful|stunning|best|great stay|thank you|thanks/i;

const REPLIES: { test: RegExp; reply: string }[] = [
  { test: /breakfast/i, reply: 'Yes! Breakfast is included with the weekend package, served in the main lodge each morning. Enjoy your stay!' },
  { test: /hik|trail|walk/i, reply: 'Happy to! The lake trail starts right behind the main lodge, and the front desk has free trail maps. Enjoy the views!' },
  { test: /pet|dog/i, reply: 'Dogs are welcome in our pet-friendly cabins. Mention your dog when you book and we’ll set out a bed and bowls.' },
  { test: /check.?in|check.?out/i, reply: 'Check-in opens mid-afternoon and check-out is late morning. Message us if you need an early arrival and we’ll do our best.' },
  { test: /park|car|drive/i, reply: 'There’s free parking next to every cabin, so you can unload right at your door.' },
  { test: /wifi|wi-fi|internet/i, reply: 'Yes, there’s free Wi-Fi in all cabins and the main lodge.' },
];
const GENERAL = 'Thanks for reaching out! Could you share a few more details so we can help?';

export type Decided = { action: Action; reason: string; reply: string; fields: string[]; tags: string[]; like: boolean; ai: boolean; scenario: Scenario };

/** Exact ManyChat phrases first; everything else gets one of six sample decisions. */
export function decide(text: string, channel: Channel, label?: string): Decided {
  const meta = CHANNELS.find(c => c.id === channel)!;
  const comment = meta.kind === 'comment';
  const exact = MANYCHAT.includes(text.trim().toUpperCase());
  let action: Action, reason: string, reply = '';
  if (exact) { action = 'ignore'; reason = `Exact ManyChat phrase “${text.trim().toUpperCase()}”: ManyChat already answers it`; }
  else if (SPAM.test(text)) { action = 'spam'; reason = 'Promotional spam'; }
  else if (ABUSE.test(text)) { action = 'hide'; reason = 'Abusive comment'; }
  else if (COMPLAINT.test(text)) { action = 'escalate'; reason = 'Complaint that needs a person'; }
  else if (PRAISE.test(text) && !text.includes('?')) { action = 'react'; reason = 'Praise with no question'; }
  else { action = 'reply'; reason = 'Question the knowledge base answers'; reply = (REPLIES.find(r => r.test.test(text))?.reply) ?? GENERAL; }

  const fields = action === 'reply' ? ['AI Reply'] : action === 'escalate' ? ['Set Intent = escalate'] : [];
  const tags = action === 'spam' ? ['spam'] : action === 'hide' ? ['hide-comment'] : [];
  const like = channel === 'facebook' && (action === 'reply' || action === 'react');
  const ai = !exact;
  const decision: Item = { action, reason, reply: reply || null, escalate: action === 'escalate', platform: meta.short, guest: meta.guest };
  const commentId = comment ? 'cm_sample_guest' : '';
  const out: Record<string, Item[]> = {
    webhook: [{ platform: channel, type: meta.kind, from: meta.guest, message: text, ...(comment ? { commentId } : {}) }],
    'manychat-phrases': MANYCHAT.map(phrase => ({ phrase })),
    'get-conversation-id': [{ conversationId: 'conv_sample_guest', contactId: 'ct_sample_guest' }],
    'get-conversation-history': [{ messages: 1, lastInbound: text }],
    'get-notes-ghl': [{ notes: 0 }],
    'format-conversation-history': [{ transcript: `Guest: ${text}` }],
    'format-notes': [{ notes: 'No earlier notes' }],
    'format-conversation-history4': [{ message: text, history: 'first message', notes: 'none' }],
    'normalize-input': [{ platform: meta.short, kind: meta.kind, guest: meta.guest, text, commentId: commentId || null, matched_by: 'payload shape' }],
    'pre-filter': [{ manychat_match: exact, text }],
    'get-kb-blocks1': [{ block: 'Packages and meals' }, { block: 'Cabins and pets' }, { block: 'Trails and parking' }, { block: 'House rules' }],
    'build-system-prompt1': [{ sections: 4, rules: 'Pick one action; escalate when unsure' }],
    generate: [{ text: JSON.stringify({ action, reply: reply || null, escalate: action === 'escalate', reason }) }],
    'anthropic-chat-model1': [{ response: 'One action as JSON (sample).' }],
    'openai-model-fallback': [{ response: 'Answered while the primary model was unavailable (sample).' }],
    'parse-llm2': [decision],
    'resolve-from-pre-filter': [decision],
    'build-decision-log': [decision],
    'build-ghl-actions': [{ fields: fields.join(', ') || 'none', tags: tags.join(', ') || 'none', like }],
    'append-row-in-sheet1': [{ row: 'appended', tab: 'Decisions', action }],
    'append-row-in-sheet2': [{ row: 'appended', tab: 'All messages', action }],
    'ghl-write-fields1': [{ fields: fields.join(', '), value: action === 'reply' ? reply : 'escalate' }],
    'ghl-add-tags': [{ tags }],
    wait: [{ waited: 'a few seconds' }],
    'meta-get-page-token-auto': [{ page: BRAND, access: 'granted (sample)' }],
    'meta-like-comment-auto': [{ success: true, liked: commentId }],
    'update-comment-id': [{ field: 'Comment ID', value: commentId }],
  };
  return {
    action, reason, reply, fields, tags, like, ai,
    scenario: {
      id: `event-${action}`, label: label ?? `${meta.label} · ${ACTION_LABEL[action]}`,
      branch: {
        'store-comment-id-q': [comment ? 0 : 1], 'needs-ai-q': [ai ? 0 : 1],
        'has-fields-q': [fields.length ? 0 : 1], 'has-tags-q': [tags.length ? 0 : 1], 'should-like-q': [like ? 0 : 1],
      },
      data: out,
      // where the canvas settles: the actions this decision turned into, or the tracker rows when there are none
      frame: [
        ...(fields.length ? ['ghl-write-fields1'] : []), ...(like ? ['meta-like-comment-auto', 'wait', 'meta-get-page-token-auto', 'should-like-q'] : []),
        ...(tags.length ? ['ghl-add-tags', 'has-tags-q'] : []), ...(fields.length ? ['has-fields-q'] : []),
        ...(fields.length || tags.length || like ? ['build-ghl-actions'] : ['append-row-in-sheet2', 'build-ghl-actions', 'has-fields-q', 'has-tags-q', 'append-row-in-sheet1']),
      ],
    },
  };
}

/** Earlier runs in the Executions tab (sample history). */
export const PAST: Past[] = [
  { at: 'Today 07:58', scenario: decide('Do you allow dogs in the cabins?', 'instagram', 'Instagram DM · Reply').scenario },
  { at: 'Today 08:30', scenario: { ...decide('Is there parking at the cabins?', 'tiktok', 'TikTok comment · Reply (fallback model)').scenario, fallback: ['openai-model-fallback'] } },
  { at: 'Today 09:05', scenario: { ...decide('Love the new sauna!', 'facebook', 'Facebook comment · React').scenario, failAt: 'meta-like-comment-auto', failMessage: 'The Graph API rejected the like: the Page access had expired. (Sample error: retry the execution.)' } },
];

export const sample = () => decide(CHIPS[0], 'facebook').scenario;
