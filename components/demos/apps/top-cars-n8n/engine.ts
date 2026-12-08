// Sample data and the reply engine for the Top Cars preview. The workflow is
// the sanitized export (../n8n/data, built by scripts/build-n8n-demos.mjs); the
// people, vehicles, messages and replies below are invented for the demo, and
// the replies stand in for the agent: no model is called.
import data from '../n8n/data/top-cars-n8n.json';
import type { Item, Scenario, Workflow } from '../n8n/types';
import type { Past } from '../n8n/kit';

export const WF = data as unknown as Workflow;

/** Framed when the workflow opens, most important first (a phone shows the first few): the agent and the specialists it can call. */
export const HOME = ['ai-agent1', 'window-tint', 'chrome-delete-door-jamb', 'availability', 'wrap-ppf', 'ceramic-coating', 'think3'];

export const CONTACT = { name: 'Jordan Reyes', first: 'Jordan', initials: 'JR', phone: '(555) 010-2244', email: 'jordan.reyes@example.com' };

export type Msg = { id: number; from: 'customer' | 'agent' | 'system'; text: string; at: string; photo?: string; escalated?: boolean };

export const HISTORY: Msg[] = [
  { id: -2, from: 'customer', text: 'Hi, do you do window tint?', at: 'Yesterday' },
  { id: -1, from: 'agent', text: 'We do! Which vehicle is it for? I can tell you the options.', at: 'Yesterday' },
];

export const CHIPS = [
  'What tint options do you have for my 2021 Tesla Model 3?',
  'Does ceramic coating help with bird droppings?',
  'Can I bring it in on Thursday?',
  'Can I talk to someone about a chip?',
];

export const PHOTO = { file: 'IMG_0417.jpg', vehicle: '2021 Tesla Model 3 · White', detail: 'White sedan, factory glass, no existing tint visible.' };

type Topic = { id: string; test: RegExp; tool: string; intent: string; reply: (vehicle: string) => string; tool_says: string };

const TOPICS: Topic[] = [
  { id: 'tint', test: /tint|window|shade|film|limo/i, tool: 'window-tint', intent: 'window_tint', tool_says: 'Tint film types, shade options and the state tint rules (sample notes).',
    reply: v => `We do ceramic window tint in several shades, always kept within your state’s tint rules. For ${v} I can put together an exact quote: would you like the front two windows, the full car, or a windscreen strip?` },
  { id: 'ceramic', test: /ceramic|coating|bird|swirl|gloss/i, tool: 'ceramic-coating', intent: 'ceramic_coating', tool_says: 'Coating packages, prep steps and care guidance (sample notes).',
    reply: v => `Yes, ceramic coating adds a hard, glossy layer that makes the paint easier to clean and helps it resist bird droppings and water spots. We offer a few package levels. Is ${v} new, or would it need a paint correction first?` },
  { id: 'wrap', test: /wrap|ppf|paint protection|clear bra|colou?r change|satin|matte/i, tool: 'wrap-ppf', intent: 'wrap_ppf', tool_says: 'Wrap and PPF options, coverage levels and film care (sample notes).',
    reply: v => `We do both. Paint protection film (PPF) is clear and guards against stone chips; a wrap changes the colour or finish. Which are you after for ${v}, and is it the full car or the front end?` },
  { id: 'chrome', test: /chrome|door jamb|jambs|badge|trim/i, tool: 'chrome-delete-door-jamb', intent: 'chrome_delete', tool_says: 'Chrome delete and door jamb options (sample notes).',
    reply: () => 'Yes, we do chrome delete on trim and badges, and the door jambs can be wrapped so the colour matches. Could you send a photo of the trim you want changed?' },
  { id: 'availability', test: /book|appointment|availab|slot|schedule|drop.?off|monday|tuesday|wednesday|thursday|friday|saturday|this week|next week|tomorrow/i, tool: 'availability', intent: 'availability', tool_says: 'Open drop-off times this week (sample calendar).',
    reply: () => 'Thursday works. We have a morning drop-off and an early-afternoon slot open. Which suits you better? I’ll hold it once you confirm.' },
  { id: 'warranty', test: /warrant|guarantee|peel|fade|bubbl/i, tool: 'warranty-terms', intent: 'warranty', tool_says: 'Warranty terms by service (sample notes).',
    reply: () => 'All our work comes with a written warranty; the terms depend on the service and the film or coating used. Which service are you asking about? I’ll send you the exact terms.' },
  { id: 'objection', test: /expensive|too much|cheaper|pricey|discount|think about it|budget/i, tool: 'objection-handling', intent: 'price_objection', tool_says: 'How to explain value and smaller starting options (sample notes).',
    reply: () => 'That’s fair to ask. The price covers the film or coating quality, the prep work and a written warranty. If it helps, we can start with the front end and add more later. Shall I price that option?' },
];

const LABELS: Record<string, string> = { tint: 'Window tint question', ceramic: 'Ceramic coating question', wrap: 'Wrap & PPF question', chrome: 'Chrome delete question', availability: 'Booking request', warranty: 'Warranty question', objection: 'Price objection' };

const ESCALATE = /talk to (a |an )?(someone|person|human|manager|real)|speak (to|with)|complain|refund|damag|scratch|chip from|unhappy|not happy|angry|call me/i;

const MAKES = ['Tesla', 'Ford', 'Toyota', 'Honda', 'BMW', 'Audi', 'Mercedes', 'Chevrolet', 'Jeep', 'Porsche', 'Kia', 'Hyundai', 'Nissan', 'Subaru', 'Mazda', 'Lexus', 'Ram', 'Dodge', 'Volkswagen', 'Rivian', 'Volvo'];
const MODELS: [RegExp, string][] = [
  [/model\s?3/i, 'Tesla Model 3'], [/model\s?y/i, 'Tesla Model Y'], [/f-?150/i, 'Ford F-150'], [/mustang/i, 'Ford Mustang'], [/civic/i, 'Honda Civic'],
  [/accord/i, 'Honda Accord'], [/camry/i, 'Toyota Camry'], [/rav\s?4/i, 'Toyota RAV4'], [/tacoma/i, 'Toyota Tacoma'], [/wrangler/i, 'Jeep Wrangler'],
  [/\b911\b/, 'Porsche 911'], [/\bm3\b/i, 'BMW M3'], [/golf/i, 'Volkswagen Golf'], [/outback/i, 'Subaru Outback'], [/cybertruck/i, 'Tesla Cybertruck'],
];
const COLOURS = /\b(white|black|silver|grey|gray|red|blue|green|yellow|orange|pearl)\b/i;

/** Year, make, model and colour, as the extraction chain would return them. */
export function vehicleIn(text: string) {
  const year = text.match(/\b(19[89]\d|20[0-3]\d)\b/)?.[1];
  const model = MODELS.find(([re]) => re.test(text))?.[1] ?? MAKES.find(make => new RegExp(`\\b${make}\\b`, 'i').test(text));
  if (!model) return null;
  const colour = text.match(COLOURS)?.[1];
  const name = [year, model].filter(Boolean).join(' ');
  return colour ? `${name} · ${colour[0].toUpperCase()}${colour.slice(1).toLowerCase()}` : name;
}

const intentFields = (vehicle: string | null) => {
  if (!vehicle) return { year: '', make: '', model: '', color: '' };
  const [name, color = ''] = vehicle.split(' · ');
  const parts = name.split(' ');
  const year = /^\d{4}$/.test(parts[0]) ? parts.shift()! : '';
  return { year, make: parts[0] ?? '', model: parts.slice(1).join(' '), color };
};

export type Outcome = { scenario: Scenario; reply: string; vehicle: string | null; escalate: boolean; note?: string };

type Context = { text: string; photo: boolean; known: string | null; label?: string; offHours?: boolean };

/** Decides what the sample run does and writes the agent's sample reply. */
export function respond({ text, photo, known, label, offHours = false }: Context): Outcome {
  const said = vehicleIn(text);
  const vehicle = said ?? (photo ? PHOTO.vehicle : known);
  const v = vehicle ? `your ${vehicle.split(' · ')[0]}` : 'your car';
  const escalate = ESCALATE.test(text);
  const topics = escalate ? [] : TOPICS.filter(topic => topic.test.test(text));
  const tools = escalate ? [] : topics.length ? topics.map(topic => topic.tool) : ['customer-journey-document2'];
  if (!escalate && topics.length > 1) tools.push('think3');
  const first = topics[0];
  let reply = escalate
    ? `I’m sorry to hear that, ${CONTACT.first}. I’ve passed this to our team and a team member will text you shortly to sort it out.`
    : first ? first.reply(v)
      : photo ? `Thanks for the photo! That looks like ${PHOTO.vehicle.split(' · ')[0]}. What would you like done: tint, ceramic coating, a wrap or PPF?`
        : 'Happy to help! We do window tint, ceramic coating, wraps and PPF, and chrome delete. Which vehicle is it for, and what would you like done?';
  if (offHours && !escalate) reply = `Thanks for your message! We’re closed right now, so here’s a quick answer: ${reply}`;
  const intent = escalate ? 'escalate' : first?.intent ?? (photo ? 'photo_received' : 'general_question');
  const fields = intentFields(vehicle);

  const out: Record<string, Item[]> = {
    webhook: [{ contactId: 'ct_sample_jordan', channel: 'SMS', message: text, attachments: photo ? 1 : 0 }],
    'get-conversation-id': [{ conversationId: 'conv_sample_jordan', contactId: 'ct_sample_jordan' }],
    'get-conversation-history': [{ messages: 3, lastInbound: text }],
    'get-notes-ghl': [{ notes: known ? 1 : 0, latest: known ? `Vehicle: ${known}` : '' }],
    'format-conversation-history1': [{ transcript: 'Customer: Hi, do you do window tint?\nShop: We do! Which vehicle is it for?' }],
    'format-notes': [{ notes: known ? `Vehicle on file: ${known}` : 'No vehicle on file yet' }],
    'format-conversation-history': [{ message: text, history: '2 earlier messages', notes: known ? `Vehicle on file: ${known}` : 'none' }],
    'update-car-details-in-crm': [{ text: JSON.stringify(fields) }],
    'basic-llm-chain2': [{ vehicle: vehicle ?? 'Not stated yet', ...fields }],
    'http-request1': [{ succeeded: true, field: 'Vehicle', value: vehicle ?? 'Not stated yet' }],
    'message-from-customer1': [{ message: text, photos: photo ? 1 : 0, vehicle: vehicle ?? 'unknown', summary: '2 earlier messages about window tint' }],
    'off-hours': [{ persona: 'After hours', note: 'Answer briefly; the team follows up next business day' }],
    'on-hours': [{ persona: 'Business hours', note: 'Answer and offer the next step' }],
    'ai-agent1': [{ output: { reply, intent, escalate } }],
    'structured-output-parser': [{ reply, intent, escalate }],
    'anthropic-chat-model2': [{ response: 'Tool calls and the final JSON answer (sample).' }],
    think3: [{ response: 'Combine both services in one reply and ask one question.' }],
    'customer-journey-document2': [{ response: 'Service overview and the questions to ask a new lead (sample document).' }],
    'remove-json': [{ reply, intent, escalate }],
    'http-request3': [{ succeeded: true, field: 'Conversation owner', value: 'Team member' }],
    'edit-fields1': [{ reply, intent }],
    'basic-llm-chain10': [{ customField: 'AI Reply', value: reply }],
    'openai-chat-model11': [{ response: 'CRM field payload (sample).' }],
    'http-request': [{ succeeded: true, field: 'AI Reply', delivered: 'by the CRM’s send automation' }],
  };
  for (const topic of topics) out[topic.tool] = [{ response: topic.tool_says }];
  if (photo) Object.assign(out, {
    code3: [{ photo: PHOTO.file }],
    'split-out': [{ photo: PHOTO.file }],
    'analyze-image': [{ photo: PHOTO.file, description: PHOTO.detail }],
    aggregate1: [{ photos: 1, descriptions: [PHOTO.detail] }],
    'cars-json-profile1': [{ vehicle: PHOTO.vehicle, source: 'photo', detail: PHOTO.detail }],
    'create-note1': [{ succeeded: true, note: `Vehicle profile from photo: ${PHOTO.vehicle}` }],
  });

  return {
    vehicle, escalate, reply,
    note: photo ? `Vehicle profile from photo: ${PHOTO.vehicle}. ${PHOTO.detail}` : undefined,
    scenario: {
      id: `msg-${intent}`, label: label ?? (escalate ? 'Escalated to the team' : first ? LABELS[first.id] : photo ? 'Photo received' : 'General question'),
      branch: {
        'form-submitted-q': [1], if3: [1], if: [photo ? 0 : 1], 'loop-over-items': [0, 1],
        'off-hours-q': [offHours ? 0 : 1], 'contains-json-q': [1], 'escalate-q': [escalate ? 0 : 1],
      },
      tools, data: out,
      // where the canvas settles when the run ends: the hand-off branch, or the agent with the specialists it called
      frame: escalate ? ['escalate-q', 'http-request3', 'edit-fields1', 'contains-json-q'] : ['ai-agent1', ...tools],
    },
  };
}

/** Earlier runs in the Executions tab (sample history). */
export const PAST: Past[] = [
  { at: 'Yesterday 18:47', scenario: respond({ text: 'Does ceramic coating help with bird droppings?', photo: false, known: null, label: 'Ceramic coating question', offHours: true }).scenario },
  { at: 'Yesterday 19:02', scenario: { id: 'empty', label: 'Empty message', branch: { 'form-submitted-q': [1], if3: [0], if4: [0] },
    data: { webhook: [{ contactId: 'ct_sample_avery', channel: 'SMS', message: '', attachments: 0 }], 'send-a-message3': [{ to: 'team@example.com', subject: 'Empty inbound message' }] } } },
  { at: 'Today 09:12', scenario: { ...respond({ text: 'Do you do chrome delete on a Model Y?', photo: false, known: null, label: 'Chrome delete question' }).scenario, failAt: 'http-request', failMessage: 'The CRM API answered 429 Too Many Requests. (Sample error: retry the execution.)' } },
];

export const sample = () => respond({ text: CHIPS[0], photo: false, known: null }).scenario;
