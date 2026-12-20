// Sample data, catalog and replies for the Vehicle Wrap Quote Agent preview.
// The workflow is the sanitized export of the live reply flow (../n8n/data). The shop, customer,
// catalog, prices and replies are invented: prices are computed in code from
// sample price tiers, the way the workflow's pricing node does, and no model
// is called.
import data from '../n8n/data/wrap-quote-agent.json';
import { frontTint, fullTint } from './prices';
import type { Item, Scenario, Workflow } from '../n8n/types';
import type { Past } from '../n8n/kit';

export const WF = data as unknown as Workflow;

/** Framed when the workflow opens, most important first (a phone shows the first few): the router that names the service. */
export const HOME = ['router', 'router-model', 'router-fallback', 'router-parse', 'route', 'context'];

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
  { id: 'tint_front', name: 'Window tint · front two', test: /front (two|2|windows)/i, prices: frontTint, chunk: 'Tint: front-door coverage and the legal shade limits.' },
  { id: 'tint_full', name: 'Window tint · full car', test: /tint|window/i, prices: fullTint, chunk: 'Tint: full-car coverage, film types and curing time.' },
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
  const knowledge = !trivial && !escalate && !services.length && RARE.test(text);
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
  else if (knowledge) reply = `Good question. After a ceramic coating, wait about a week before the first wash and avoid automatic car washes; hand-wash with a pH-neutral soap after that. Anything else I can help with?`;
  else if (photo) reply = `Thanks for the photo! That looks like a ${PHOTO.colour.toLowerCase()} ${PHOTO.vehicle}. Are you thinking tint, ceramic coating, PPF or a wrap?`;
  else reply = `Thanks for reaching out! We do window tint, ceramic coating, PPF and wraps. What vehicle is it for, and what are you looking for?`;

  const chunks = SERVICES.slice(0, 6).map(s => ({ service: s.id, chunk: s.chunk }));
  const kept = services.map(s => ({ service: s.id, chunk: s.chunk }));
  const fields = vehicle ? { vehicle: vehicle.name, color: photo && !found ? PHOTO.colour : '' } : { vehicle: '', color: '' };
  const out: Record<string, Item[]> = {
    webhook: [{ contactId: 'ct_sample_maya', channel: 'Website chat', message: text, attachments: photo ? 1 : 0 }],
    'get-conversation-id': [{ conversationId: 'conv_sample_maya', contactId: 'ct_sample_maya' }],
    'get-conversation-history': [{ messages: 2, lastInbound: text }],
    'get-crm-notes': [{ notes: known ? 1 : 0, latest: known ? `Vehicle: ${known}` : '' }],
    'format-conversation-history': [{ transcript: 'Customer: Hi, do you do tint?\nShop: We do! What vehicle is it for?' }],
    'format-notes': [{ notes: known ? `Vehicle on file: ${known}` : 'No vehicle on file' }],
    'combine-context': [{ message: text, history: '2 earlier messages', notes: known ?? 'none' }],
    normalize: [{ text, channel: 'Website chat', history: 2, notes: known ? 1 : 0, photo, duplicate: false }],
    context: [{ message: text, vehicle_hint: vehicle?.name ?? null, photo_profile: photo ? PHOTO.detail : null }],
    router: [{ text: JSON.stringify({ trivial, escalate, services: services.map(s => s.id), vehicle: vehicle?.name ?? null }) }],
    'router-model': [{ response: 'Service, vehicle and flags as JSON (sample).' }],
    'router-parse': [{ trivial, escalate, services: services.map(s => s.id).join(', ') || 'none', vehicle: vehicle?.name ?? 'none' }],
    'trivial-reply': [{ reply }],
    'retrieve-knowledge': chunks,
    embeddings: [{ response: 'Query embedding (sample).' }],
    'filter-chunks': kept.length ? kept : [{ service: 'general', chunk: 'Services overview and how quotes work.' }],
    'get-tier-pricing': services.length ? [...services.map((s): Item => ({ service: s.name, compact: s.prices[0], sedan: s.prices[1], suv_truck: s.prices[2], exotic: s.prices[3] })),
      ...modifiers.map((m): Item => ({ adjustment: m.name, add: m.add }))] : [{ service: 'none', tiers: 'no service to price' }],
    'compute-pricing': [quote ? { vehicle: quote.vehicle, category: quote.category, lines: quote.lines.map(l => `${l.label}: ${l.amount}`).join('; '), total: quote.total }
      : { vehicle: vehicle?.name ?? 'unknown', category: vehicle?.category ?? null, quote: null, action: services.length ? 'ask for vehicle details' : 'no service to price' }],
    assemble: [{ chunks: kept.length, quote: quote ? quote.total : null, history: '2 earlier messages', notes: known ? 1 : 0 }],
    'persona-on-hours': [{ persona: 'Business hours', next_step: escalate ? 'Hand off to the team' : 'Offer a booking' }],
    'persona-off-hours': [{ persona: 'After hours', next_step: 'Promise a follow-up' }],
    'generate-reply': [{ text: JSON.stringify({ reply, escalate }) }],
    'reply-model': [{ response: 'Reply JSON (sample).' }],
    'reply-parse': [{ reply, escalate }],
    'log-prep': [{ services: services.map(s => s.id).join(', ') || 'none', quote: quote?.total ?? null, escalate }],
    'log-run': [{ inserted: true, table: 'agent_runs' }],
    'deliver-prep': [{ field: 'AI Reply', value: reply }],
    'write-ai-reply': [{ succeeded: true, field: 'AI Reply', delivered: 'by the CRM’s send automation' }],
    'set-staff-flag': [{ succeeded: true, field: 'Needs staff', value: true }],
    'sheet-log-prep': [{ contact: CUSTOMER.name, message: text, reply }],
    'append-to-tracker': [{ appended: true, sheet: 'Conversations' }],
  };
  if (photo) Object.assign(out, {
    'photo-links': [{ photo: PHOTO.file }], 'split-out': [{ photo: PHOTO.file }],
    'analyze-photo': [{ photo: PHOTO.file, description: PHOTO.detail }],
    'collect-photos': [{ photos: 1, descriptions: [PHOTO.detail] }],
    'photo-vehicle-profile': [{ vehicle: PHOTO.vehicle, color: PHOTO.colour, source: 'photo' }],
    'save-vehicle-note': [{ succeeded: true, note: `Vehicle profile from photo: ${PHOTO.vehicle}, ${PHOTO.colour.toLowerCase()}` }],
    'merge-vision': [{ message: text, photo_profile: PHOTO.detail }],
  });
  const id = trivial ? 'trivial' : escalate ? 'escalate' : knowledge ? 'knowledge' : quote ? 'quote' : 'details';
  return {
    reply, quote, escalate, trivial, vehicle: vehicle?.name ?? null,
    note: photo ? `Vehicle profile from photo: ${PHOTO.vehicle}, ${PHOTO.colour.toLowerCase()}. ${PHOTO.detail}` : undefined,
    scenario: {
      id, label: label ?? ({ trivial: 'Greeting (trivial branch)', escalate: 'Problem report (escalated)', knowledge: 'Question answered from the knowledge base', quote: `Quote · ${services.map(s => s.name).join(', ')}`, details: 'Asked for vehicle details' } as Record<string, string>)[id],
      branch: {
        'form-submitted-q': [1], 'empty-message-q': [1], 'has-photo-q': [photo ? 0 : 1], 'loop-over-photos': [0, 1], route: [trivial ? 0 : 1],
        'off-hours-q': [1], 'escalated-q': [escalate ? 0 : 1],
      },
      items: { 'retrieve-knowledge': chunks.length },
      data: out,
      // where the canvas settles: the pricing chain for a quote, the escalation flag for a problem report
      frame: escalate ? ['escalated-q', 'set-staff-flag', 'log-run', 'log-prep', 'deliver-prep', 'write-ai-reply']
        : quote ? ['compute-pricing', 'get-tier-pricing', 'filter-chunks', 'assemble', 'retrieve-knowledge'] : undefined,
    },
  };
}

/** Earlier runs in the Executions tab (sample history). */
export const PAST: Past[] = [
  { at: 'Yesterday 17:20', scenario: respond({ text: 'Price for PPF on the front of a 2021 BMW M3?', photo: false, known: null }).scenario },
  { at: 'Today 08:41', scenario: { ...respond({ text: 'How much for a satin black wrap on a Civic?', photo: false, known: null }).scenario, failAt: 'get-tier-pricing', failMessage: 'The pricing sub-workflow did not return the price tiers. (Sample error: retry the execution.)' } },
  { at: 'Today 09:15', scenario: respond({ text: 'How long should I wait before washing after a coating?', photo: false, known: null }).scenario },
];

export const sample = () => respond({ text: CHIPS[0], photo: true, known: null }).scenario;
