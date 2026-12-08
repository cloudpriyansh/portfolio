// Sample data and decisions for the Hotel Social Media preview. The workflow is
// the sanitized export (../n8n/data, built by scripts/build-n8n-demos.mjs). The
// hotel, guests, messages and reply drafts are invented; the drafts stand in
// for the model, which is not called.
import data from '../n8n/data/hotel-social-n8n.json';
import type { Item, Scenario, Workflow } from '../n8n/types';
import type { Past } from '../n8n/kit';

export const WF = data as unknown as Workflow;

/** Framed when the workflow opens, most important first (a phone shows the first few): the rules, then the model. */
export const HOME = ['needs-ai-q', 'generate', 'anthropic-chat-model', 'openai-model-fallback', 'parse-llm'];

export const HOTEL = 'Harbour Lane Hotel';
export const REVIEWER = 'Alex Kim';

export type Channel = 'instagram' | 'facebook' | 'tiktok';
export const CHANNELS: { id: Channel; label: string; kind: 'dm' | 'comment'; guest: string; initials: string; color: string }[] = [
  { id: 'instagram', label: 'Instagram DM', kind: 'dm', guest: 'Dana Brooks', initials: 'DB', color: '#c13584' },
  { id: 'facebook', label: 'Facebook comment', kind: 'comment', guest: 'Marcus Lee', initials: 'ML', color: '#1877f2' },
  { id: 'tiktok', label: 'TikTok comment', kind: 'comment', guest: 'Tess Morgan', initials: 'TM', color: '#3a3a40' },
];

export type Decision = 'reply' | 'escalate' | 'spam' | 'moderate_hide' | 'react_only' | 'ignore';
const ROUTE: Record<Decision, number> = { reply: 0, escalate: 1, spam: 2, moderate_hide: 3, react_only: 4, ignore: 5 };
export const DECISION_LABEL: Record<Decision, string> = {
  reply: 'Reply', escalate: 'Escalate', spam: 'Spam', moderate_hide: 'Hide', react_only: 'React only', ignore: 'Ignore (ManyChat)',
};

export const CHIPS = [
  'Hi! Do you have a sea-view room for two nights from Friday?',
  'Is parking included for hotel guests?',
  'Our room was dirty and nobody at reception helped',
  'Earn $500 a day from home, DM me now!!',
  'BOOK',
];

const MANYCHAT = ['BOOK', 'MENU', 'SPA', 'OFFER'];
const SPAM = /crypto|bitcoin|forex|earn \$|followers|promo code|dm me now|click (the )?link|link in bio|whatsapp me/i;
const COMPLAINT = /dirty|rude|refund|complain|terrible|awful|worst|broken|noisy|charged twice|unacceptable|nobody .*help|manager|disappoint/i;
const ABUSE = /idiot|stupid|scam|trash|garbage|hate (this|you)|liars?\b/i;
const PRAISE = /love|amazing|beautiful|stunning|gorgeous|best|great stay|thank you|thanks/i;

const TOPICS: { test: RegExp; reason: string; drafts: string[] }[] = [
  { test: /sea.?view|room|night|availab|book(ing)?\b.*\?|stay|friday|saturday|weekend/i, reason: 'Question about room availability',
    drafts: [
      'Hi! Thanks for reaching out. Sea-view rooms are popular at weekends, so could you send us your dates and number of guests? We’ll check and hold one for you.',
      'Hello! We’d love to host you. Please share your exact dates and we’ll confirm a sea-view room and the best rate.',
      'Thanks for your message! For availability on specific dates, the quickest way is to reply with your dates here and our team will confirm today.',
    ] },
  { test: /park/i, reason: 'Question about parking',
    drafts: [
      'Hi! Yes, we have on-site parking for guests. Let us know your arrival time and we’ll make sure a space is ready.',
      'Good question! Guest parking is available at the hotel; reception can share the details when you check in.',
      'Thanks for asking! We do offer guest parking. Reply with your dates and we’ll note it on your booking.',
    ] },
  { test: /breakfast|restaurant|dinner|menu|bar/i, reason: 'Question about food and drink',
    drafts: [
      'Hi! Breakfast is served every morning in our restaurant. Would you like us to add it to your stay?',
      'Thanks for asking! Our restaurant and bar are open to guests and visitors; reception can share today’s hours.',
      'Hello! We’d be happy to help with dining. What date are you planning to visit?',
    ] },
  { test: /pet|dog|cat/i, reason: 'Question about pets',
    drafts: [
      'Hi! We welcome well-behaved dogs in selected rooms. Let us know your dates and we’ll check one is free.',
      'Thanks for asking! Pet-friendly rooms are limited, so please share your dates and we’ll confirm.',
      'Hello! Yes, some rooms are pet-friendly. Reply with your dates and your dog’s size and we’ll sort it out.',
    ] },
  { test: /check.?in|check.?out|early|late/i, reason: 'Question about check-in or check-out',
    drafts: [
      'Hi! Check-in is from mid-afternoon and check-out is late morning. We can often arrange an early arrival if you let us know.',
      'Thanks for asking! Let us know your arrival time and we’ll do our best to have your room ready early.',
      'Hello! Our standard times are on your booking confirmation; reply with your dates and we’ll check for early check-in.',
    ] },
];
const GENERAL = { reason: 'General question',
  drafts: [
    'Hi! Thanks for getting in touch. Could you share a few more details so we can help?',
    'Hello! Happy to help. What dates or details should we look at for you?',
    'Thanks for your message! Our team will check and get back to you shortly.',
  ] };
const ESCALATE_DRAFTS = [
  'We’re very sorry to hear this. Our guest relations manager will contact you directly today to put it right.',
  'I’m sorry your stay fell short. Please send us your booking name in a DM and our manager will follow up personally.',
  'Thank you for telling us, and we apologise. A member of our management team will reach out to you shortly.',
];
const PRAISE_DRAFTS = [
  'Thank you so much! We’re delighted you enjoyed your stay.',
  'This made our day. Thank you, and we hope to welcome you back soon!',
  'Thanks for the kind words! The team will be thrilled.',
];

export type Classified = { decision: Decision; reason: string; drafts: string[]; rule: 'none' | 'spam' | 'manychat_exact'; scenario: Scenario };

/** Rules first (spam, exact ManyChat phrases), then the sample model decision. */
export function classify(text: string, channel: Channel, label?: string): Classified {
  const meta = CHANNELS.find(c => c.id === channel)!;
  const comment = meta.kind === 'comment';
  const exact = MANYCHAT.includes(text.trim().toUpperCase());
  const rule = SPAM.test(text) ? 'spam' as const : exact ? 'manychat_exact' as const : 'none' as const;
  let decision: Decision, reason: string, drafts: string[] = [];
  if (rule === 'spam') { decision = 'spam'; reason = 'Pre-filter: matches the spam rules'; }
  else if (rule === 'manychat_exact') { decision = 'ignore'; reason = `Pre-filter: exact ManyChat phrase “${text.trim().toUpperCase()}”, ManyChat answers it`; }
  else if (ABUSE.test(text)) { decision = 'moderate_hide'; reason = 'Abusive comment'; }
  else if (COMPLAINT.test(text)) { decision = 'escalate'; reason = 'Complaint about a stay'; drafts = ESCALATE_DRAFTS; }
  else if (PRAISE.test(text) && !text.includes('?')) { decision = 'react_only'; reason = 'Praise, no question'; drafts = PRAISE_DRAFTS; }
  else { const topic = TOPICS.find(t => t.test.test(text)) ?? GENERAL; decision = 'reply'; reason = topic.reason; drafts = topic.drafts; }

  const ai = rule === 'none';
  const commentId = comment ? 'cm_sample_guest' : '';
  const decisionItem: Item = { action: decision, reason, drafts: drafts.length, platform: meta.label, guest: meta.guest };
  const out: Record<string, Item[]> = {
    webhook: [{ platform: channel, type: meta.kind, from: meta.guest, message: text, ...(comment ? { commentId } : {}) }],
    'manychat-phrases': MANYCHAT.map(phrase => ({ phrase })),
    'get-conversation-id': [{ conversationId: 'conv_sample_guest', contactId: 'ct_sample_guest' }],
    'get-conversation-history': [{ messages: 1, lastInbound: text }],
    'get-notes-ghl': [{ notes: 0 }],
    'format-conversation-history1': [{ transcript: `Guest: ${text}` }],
    'format-notes': [{ notes: 'No earlier notes' }],
    'format-conversation-history': [{ message: text, history: 'first message', notes: 'none' }],
    'normalize-input': [{ channel: meta.label, kind: meta.kind, guest: meta.guest, text, commentId: commentId || null }],
    'pre-filter': [{ decided: !ai, rule, text }],
    generate: [{ text: JSON.stringify({ action: decision, reason, replies: drafts }) }],
    'anthropic-chat-model': [{ response: 'One decision with three reply drafts, as JSON (sample).' }],
    'openai-model-fallback': [{ response: 'Answered while the primary model was unavailable (sample).' }],
    'parse-llm': [decisionItem],
    'resolve-from-pre-filter': [decisionItem],
    'build-decision-log': [decisionItem],
    'append-row-in-sheet': [{ row: 'appended', action: decision, guest: meta.guest }],
    'ghl-write-fields': [{ field: 'Set Intent', value: decision === 'escalate' ? 'escalate' : 'hide' }],
    'ghl-add-tags': [{ tags: ['spam'] }],
    'build-slack-blocks': [{ channel: '#guest-replies', blocks: drafts.length ? 9 : 5, buttons: drafts.length ? 'Send 1 · Send 2 · Send 3 · Write own · Dismiss' : 'Dismiss' }],
    'send-a-message': [{ ok: true, channel: '#guest-replies' }],
    'send-a-message1': [{ ok: true, channel: '#hotel-ops' }],
    'update-comment-id': [{ field: 'Comment ID', value: commentId }],
  };
  return {
    decision, reason, drafts, rule,
    scenario: {
      id: `event-${decision}`, label: label ?? `${meta.label} · ${DECISION_LABEL[decision]}`,
      branch: { 'store-comment-id-q': [comment ? 0 : 1], 'needs-ai-q': [ai ? 0 : 1], 'route-action': [ROUTE[decision]] },
      data: out,
      // where the canvas settles: the Slack drafts after a model decision, the rules-only path otherwise
      frame: ai ? ['build-slack-blocks', 'send-a-message', 'send-a-message1', 'route-action', 'ghl-write-fields']
        : ['resolve-from-pre-filter', 'needs-ai-q', 'build-decision-log', 'route-action', ...(decision === 'spam' ? ['ghl-add-tags'] : [])],
    },
  };
}

export type Interaction = { kind: 'write'; option: number | 'own'; text: string } | { kind: 'modal' } | { kind: 'moderate'; verb: 'hide' | 'like' } | { kind: 'dismiss' };

/** The second trigger: Slack calls the interaction webhook when a reviewer clicks a button. */
export function interaction(act: Interaction, guest: string, comment: boolean, label?: string): Scenario {
  const route = act.kind === 'write' ? 0 : act.kind === 'modal' ? 1 : act.kind === 'moderate' ? 2 : 3;
  const action = act.kind === 'write' ? (act.option === 'own' ? 'submit_own_reply' : `send_option_${act.option}`) : act.kind === 'modal' ? 'write_own' : act.kind === 'moderate' ? `${act.verb}_comment` : 'dismiss';
  const result = act.kind === 'write' ? `Sent ${act.option === 'own' ? 'own reply' : `option ${act.option}`} · ${REVIEWER}` : act.kind === 'moderate' ? `${act.verb === 'hide' ? 'Comment hidden' : 'Comment liked'} · ${REVIEWER}` : act.kind === 'dismiss' ? `Dismissed · ${REVIEWER}` : '';
  return {
    id: `slack-${action}`, label: label ?? `Slack · ${action.replace(/_/g, ' ')}`, trigger: 'webhook-slack-interactions',
    frame: ['webhook-slack-interactions', 'parse-slack-interaction', 'route-interaction', act.kind === 'write' ? 'ghl-write-reply' : act.kind === 'modal' ? 'slack-open-modal' : 'ghl-tag-interaction'],
    branch: { 'route-interaction': [route], 'graph-call-needed-q': [act.kind === 'moderate' ? 0 : 1] },
    data: {
      'webhook-slack-interactions': [{ type: 'block_actions', action, user: REVIEWER }],
      'parse-slack-interaction': [{ action: act.kind === 'modal' ? 'open_modal' : act.kind === 'dismiss' ? 'dismiss' : act.kind, guest, contactId: 'ct_sample_guest', ...(act.kind === 'write' ? { reply: act.text } : {}) }],
      'ghl-write-reply': [{ field: 'Approved Reply', value: act.kind === 'write' ? act.text : '' }],
      'slack-open-modal': [{ ok: true, view: 'Write your own reply', prefilled: 'option 1' }],
      'ghl-tag-interaction': [{ tags: [act.kind === 'write' ? 'reply-approved' : act.kind === 'moderate' ? `comment-${act.verb}` : 'dismissed'] }],
      'build-graph-request': [{ graphCall: act.kind === 'moderate', ...(act.kind === 'moderate' ? { action: act.verb, comment: comment ? 'cm_sample_guest' : null } : {}) }],
      'meta-get-page-token': [{ page: HOTEL, access: 'granted (sample)' }],
      'meta-comment-action': [{ success: true, action: act.kind === 'moderate' ? act.verb : '' }],
      'slack-update-card': [{ ok: true, card: result }],
    },
  };
}

/** Earlier runs in the Executions tab (sample history). */
export const PAST: Past[] = [
  { at: 'Today 08:55', scenario: classify('What time does the rooftop bar open tonight?', 'facebook', 'Facebook comment · Reply').scenario },
  { at: 'Today 08:57', scenario: interaction({ kind: 'write', option: 1, text: 'Hi! The rooftop bar opens at 5pm.' }, 'Marcus Lee', true, 'Slack · send option 1') },
  { at: 'Today 09:40', scenario: { ...classify('Do you allow dogs in the rooms?', 'instagram', 'Instagram DM · Reply (fallback model)').scenario, fallback: ['openai-model-fallback'] } },
];

export const sample = () => classify(CHIPS[0], 'instagram').scenario;
