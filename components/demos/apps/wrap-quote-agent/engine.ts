// Sample data, catalog and replies for the Vehicle Wrap Quote Agent preview.
// The workflow is the sanitized export (../n8n/data). The shop, customer,
// catalog, prices and replies are invented: prices are computed in code from
// this sample catalog, the way the workflow's pricing node does, and no model
// is called.
import data from '../n8n/data/wrap-quote-agent.json';
import type { Item, Scenario, Workflow } from '../n8n/types';
import type { Past } from '../n8n/kit';

const source = data as unknown as Workflow;
/** The export marks the rebuilt nodes "NEW: …"; that was a note to the owner, so the
 * names are shown without it. Ids keep the prefix, so script targets still match. */
export const WF: Workflow = { ...source, nodes: source.nodes.map(node => ({ ...node, name: node.name.replace(/^NEW:\s*/, '') })) };

/** Framed when the workflow opens, most important first (a phone shows the first few): the router that names the service. */
export const HOME = ['new-router', 'new-router-model', 'new-router-parse', 'new-switch', 'send-a-message6', 'new-context'];

export const SHOP = 'Northline Wraps';
export const CUSTOMER = { name: 'Maya Chen', first: 'Maya', initials: 'MC', phone: '(555) 010-7731', email: 'maya.chen@example.com' };
export const PHOTO = { file: 'truck_side.jpg', vehicle: '2022 Ford F-150', colour: 'Black', detail: 'Black crew-cab pickup, factory tint on the rear glass only.' };

export const CHIPS = [
  'How much to tint all the windows on this?',
  'Price for ceramic coating on a 2023 Tesla Model Y?',
  'Thanks!',
  'My wrap is peeling at the edges after two weeks',
  'How long should I wait before washing after a coating?',
];

/* --------------------------- Sample catalog ---------------------------- */

const CATEGORIES = ['Compact', 'Sedan', 'SUV / Truck', 'Exotic'] as const;
type Category = typeof CATEGORIES[number];
const CATEGORY_MAP: [RegExp, string, Category][] = [
  [/civic/i, 'Honda Civic', 'Compact'], [/golf/i, 'Volkswagen Golf', 'Compact'], [/model\s?3/i, 'Tesla Model 3', 'Sedan'], [/camry/i, 'Toyota Camry', 'Sedan'],
  [/\bm3\b/i, 'BMW M3', 'Sedan'], [/model\s?y/i, 'Tesla Model Y', 'SUV / Truck'], [/rav\s?4/i, 'Toyota RAV4', 'SUV / Truck'], [/f-?150/i, 'Ford F-150', 'SUV / Truck'],
  [/wrangler/i, 'Jeep Wrangler', 'SUV / Truck'], [/\b911\b/, 'Porsche 911', 'Exotic'],
];
type Service = { id: string; name: string; test: RegExp; prices: number[]; chunk: string };
const SERVICES: Service[] = [
  { id: 'tint_front', name: 'Window tint · front two', test: /front (two|2|windows)/i, prices: [149, 169, 189, 229], chunk: 'Tint: front-door coverage and the legal shade limits.' },
  { id: 'tint_full', name: 'Window tint · full car', test: /tint|window/i, prices: [299, 349, 399, 499], chunk: 'Tint: full-car coverage, film types and curing time.' },
  { id: 'ceramic', name: 'Ceramic coating', test: /ceramic|coating/i, prices: [699, 849, 999, 1299], chunk: 'Ceramic: prep, layers and the first-week care.' },
  { id: 'ppf', name: 'PPF · front end', test: /ppf|paint protection|clear bra/i, prices: [1199, 1399, 1599, 1999], chunk: 'PPF: front-end coverage and self-healing film.' },
  { id: 'wrap', name: 'Full colour wrap', test: /wrap|colou?r change|satin|matte/i, prices: [2799, 3299, 3899, 4999], chunk: 'Wraps: colour change, finishes and panel prep.' },
  { id: 'chrome', name: 'Chrome delete', test: /chrome/i, prices: [349, 399, 499, 599], chunk: 'Chrome delete: trim, badges and window surrounds.' },
];
const MODIFIERS: { name: string; test: RegExp; add: number }[] = [
  { name: 'Old tint removal', test: /old tint|existing tint|remove (the )?tint/i, add: 99 },
  { name: 'Ceramic tint film', test: /ceramic tint|ir film|heat reject/i, add: 80 },
];

export type QuoteLine = { label: string; amount: number };
export type Quote = { vehicle: string; category: Category; lines: QuoteLine[]; total: number };

const TRIVIAL = /^\s*(hi|hello|hey|thanks|thank you|thx|ok|okay|cool|great|perfect|sounds good)[\s!.]*$/i;
const ESCALATE = /peel|bubbl|lifting|damag|scratch|refund|complain|unhappy|not happy|talk to (someone|a person|a human|the manager)/i;
const RARE = /wash|aftercare|how long|cure|insurance|lease|warranty|care/i;

function vehicleOf(text: string, photo: boolean) {
  const hit = CATEGORY_MAP.find(([re]) => re.test(text));
  const year = text.match(/\b(19[89]\d|20[0-3]\d)\b/)?.[1];
  if (hit) return { name: [year, hit[1]].filter(Boolean).join(' '), category: hit[2] };
  if (photo) return { name: PHOTO.vehicle, category: 'SUV / Truck' as Category };
  return null;
}

export type Outcome = { scenario: Scenario; reply: string; quote: Quote | null; escalate: boolean; trivial: boolean; vehicle: string | null; note?: string };

/** Router, retrieval filter, pricing and the sample reply for one message. */
export function respond({ text, photo, known, label }: { text: string; photo: boolean; known: string | null; label?: string }): Outcome {
  const trivial = !photo && TRIVIAL.test(text);
  const escalate = !trivial && ESCALATE.test(text);
  const matched = SERVICES.filter(s => s.test.test(text));
  const services = escalate ? [] : matched.some(s => s.id === 'tint_front') ? matched.filter(s => s.id !== 'tint_full') : matched;
  const found = vehicleOf(text, photo);
  const vehicle = found ?? (known ? { name: known, category: (CATEGORY_MAP.find(([, name]) => known.includes(name))?.[2] ?? null) as Category | null } : null);
  const needsMore = !trivial && !escalate && !services.length && RARE.test(text);
  const ci = vehicle?.category ? CATEGORIES.indexOf(vehicle.category) : -1;
  const modifiers = MODIFIERS.filter(m => m.test.test(text));
  const quote: Quote | null = services.length && vehicle && ci >= 0 ? (() => {
    const lines = [...services.map(s => ({ label: s.name, amount: s.prices[ci] })), ...modifiers.map(m => ({ label: m.name, amount: m.add }))];
    return { vehicle: vehicle.name, category: vehicle.category as Category, lines, total: lines.reduce((sum, line) => sum + line.amount, 0) };
  })() : null;

  let reply: string;
  if (trivial) reply = `You’re welcome, ${CUSTOMER.first}! Message us any time if you have more questions.`;
  else if (escalate) reply = `I’m really sorry to hear that, ${CUSTOMER.first}. That isn’t how it should look. I’ve flagged this for our team and someone will contact you today to book an inspection.`;
  else if (quote) reply = `For your ${quote.vehicle} (${quote.category} in our catalog), ${quote.lines.map(l => l.label.toLowerCase()).join(' plus ')} comes to $${quote.total}. Want me to find you a time to bring it in?`;
  else if (services.length) reply = `Happy to price that! Which vehicle is it for? Send the year, make and model (or a photo) and I’ll give you an exact quote.`;
  else if (needsMore) reply = `Good question. After a ceramic coating, wait about a week before the first wash and avoid automatic car washes; hand-wash with a pH-neutral soap after that. Anything else I can help with?`;
  else if (photo) reply = `Thanks for the photo! That looks like a ${PHOTO.colour.toLowerCase()} ${PHOTO.vehicle}. Are you thinking tint, ceramic coating, PPF or a wrap?`;
  else reply = `Thanks for reaching out! We do window tint, ceramic coating, PPF and wraps. What vehicle is it for, and what are you looking for?`;

  const chunks = SERVICES.slice(0, 6).map(s => ({ service: s.id, chunk: s.chunk }));
  const kept = services.map(s => ({ service: s.id, chunk: s.chunk }));
  const fields = vehicle ? { vehicle: vehicle.name, color: photo && !found ? PHOTO.colour : '' } : { vehicle: '', color: '' };
  const out: Record<string, Item[]> = {
    webhook: [{ contactId: 'ct_sample_maya', channel: 'Website chat', message: text, attachments: photo ? 1 : 0 }],
    'get-conversation-id': [{ conversationId: 'conv_sample_maya', contactId: 'ct_sample_maya' }],
    'get-conversation-history': [{ messages: 2, lastInbound: text }],
    'get-notes-ghl': [{ notes: known ? 1 : 0, latest: known ? `Vehicle: ${known}` : '' }],
    'format-conversation-history': [{ transcript: 'Customer: Hi, do you do tint?\nShop: We do! What vehicle is it for?' }],
    'format-notes': [{ notes: known ? `Vehicle on file: ${known}` : 'No vehicle on file' }],
    'format-conversation-history4': [{ message: text, history: '2 earlier messages', notes: known ?? 'none' }],
    'update-car-details-in-crm': [{ text: JSON.stringify(fields) }],
    'http-request': [{ succeeded: true, field: 'Vehicle', value: vehicle?.name ?? 'Not stated yet' }],
    'new-normalize': [{ text, channel: 'Website chat', history: 2, notes: known ? 1 : 0, photo, duplicate: false }],
    'new-context': [{ message: text, vehicle_hint: vehicle?.name ?? null, photo_profile: photo ? PHOTO.detail : null }],
    'new-router': [{ text: JSON.stringify({ trivial, services: services.map(s => s.id), vehicles: vehicle ? [vehicle.name] : [] }) }],
    'new-router-model': [{ response: 'Services and vehicles as JSON (sample).' }],
    'new-router-parse': [{ trivial, services: services.map(s => s.id).join(', ') || 'none', vehicles: vehicle?.name ?? 'none' }],
    'new-trivial-reply': [{ reply }],
    'new-retrieve': chunks,
    'new-embeddings': [{ response: 'Query embedding (sample).' }],
    'new-filter-chunks': kept.length ? kept : [{ service: 'general', chunk: 'Services overview and how quotes work.' }],
    'new-get-pricing': SERVICES.map(s => ({ service: s.name, compact: s.prices[0], sedan: s.prices[1], suv_truck: s.prices[2], exotic: s.prices[3] })),
    'new-get-modifiers': MODIFIERS.map(m => ({ modifier: m.name, add: m.add })),
    'new-get-category-map': CATEGORY_MAP.map(([, name, category]) => ({ vehicle: name, category })),
    'new-compute-pricing': [quote ? { vehicle: quote.vehicle, category: quote.category, lines: quote.lines.map(l => `${l.label}: ${l.amount}`).join('; '), total: quote.total }
      : { vehicle: vehicle?.name ?? 'unknown', category: vehicle?.category ?? null, quote: null, action: services.length ? 'ask for vehicle details' : 'no service to price' }],
    'new-assemble': [{ chunks: kept.length, quote: quote ? quote.total : null, history: '2 earlier messages', notes: known ? 1 : 0 }],
    'new-persona-on-hours': [{ persona: 'Business hours', next_step: 'Offer a booking' }],
    'new-persona-off-hours': [{ persona: 'After hours', next_step: 'Promise a follow-up' }],
    'new-generate': [{ text: JSON.stringify({ reply, escalate, needs_more_context: needsMore }) }],
    'new-generate-model': [{ response: 'Reply JSON (sample).' }],
    'new-generate-parse': [{ reply, escalate, needs_more_context: needsMore }],
    'new-broaden': [{ chunks: 6, note: 'Second and last retrieval pass' }],
    'new-generate-1': [{ text: JSON.stringify({ reply, escalate: false }) }],
    'new-generate-model4': [{ response: 'Reply JSON with the broader context (sample).' }],
    'new-generate-parse-1': [{ reply, escalate: false }],
    'new-log-prep': [{ services: services.map(s => s.id).join(', ') || 'none', quote: quote?.total ?? null, escalate }],
    'new-log': [{ inserted: true, table: 'agent_runs' }],
    'new-deliver-prep': [{ field: 'AI Reply', value: reply }],
    'http-request6': [{ succeeded: true, field: 'AI Reply', delivered: 'by the CRM’s send automation' }],
    'http-request7': [{ succeeded: true, field: 'Needs staff', value: true }],
  };
  if (photo) Object.assign(out, {
    code7: [{ photo: PHOTO.file }], 'split-out': [{ photo: PHOTO.file }],
    'analyze-image': [{ photo: PHOTO.file, description: PHOTO.detail }],
    aggregate1: [{ photos: 1, descriptions: [PHOTO.detail] }],
    'cars-json-profile4': [{ vehicle: PHOTO.vehicle, color: PHOTO.colour, source: 'photo' }],
    'create-note4': [{ succeeded: true, note: `Vehicle profile from photo: ${PHOTO.vehicle}, ${PHOTO.colour.toLowerCase()}` }],
    'new-merge-vision': [{ message: text, photo_profile: PHOTO.detail }],
  });
  const id = trivial ? 'trivial' : escalate ? 'escalate' : needsMore ? 'broaden' : quote ? 'quote' : 'details';
  return {
    reply, quote, escalate, trivial, vehicle: vehicle?.name ?? null,
    note: photo ? `Vehicle profile from photo: ${PHOTO.vehicle}, ${PHOTO.colour.toLowerCase()}. ${PHOTO.detail}` : undefined,
    scenario: {
      id, label: label ?? ({ trivial: 'Greeting (trivial branch)', escalate: 'Problem report (escalated)', broaden: 'Rare question (broadened once)', quote: `Quote · ${services.map(s => s.name).join(', ')}`, details: 'Asked for vehicle details' } as Record<string, string>)[id],
      branch: {
        'form-submitted-q': [1], if1: [1], 'new-has-photo-q': [photo ? 0 : 1], 'loop-over-items': [0, 1], 'new-switch': [trivial ? 0 : 1],
        'new-off-hours-q': [1], 'new-needs-more-q': [needsMore ? 0 : 1], 'new-escalated-q': [escalate ? 0 : 1],
      },
      items: { 'new-retrieve': chunks.length },
      data: out,
      // where the canvas settles: the pricing chain for a quote, the escalation flag for a problem report
      frame: escalate ? ['new-escalated-q', 'new-log', 'http-request7', 'new-log-prep', 'new-deliver-prep', 'http-request6']
        : quote ? ['new-compute-pricing', 'new-get-category-map', 'new-get-modifiers', 'new-get-pricing', 'new-filter-chunks'] : undefined,
    },
  };
}

/** Earlier runs in the Executions tab (sample history). */
export const PAST: Past[] = [
  { at: 'Yesterday 17:20', scenario: respond({ text: 'Price for PPF on the front of a 2021 BMW M3?', photo: false, known: null }).scenario },
  { at: 'Today 08:41', scenario: { ...respond({ text: 'How much for a satin black wrap on a Civic?', photo: false, known: null }).scenario, failAt: 'new-get-pricing', failMessage: 'The Google Sheets node could not read the catalog. (Sample error: retry the execution.)' } },
  { at: 'Today 09:15', scenario: respond({ text: 'How long should I wait before washing after a coating?', photo: false, known: null }).scenario },
];

export const sample = () => respond({ text: CHIPS[0], photo: true, known: null }).scenario;
