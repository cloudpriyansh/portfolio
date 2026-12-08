// EPulse Event Discovery demo engine: pure and deterministic. The rules are
// ported from the source service (BACKUP/E-Pulse/epulse-hermes-agent/app):
// query templates (constants/search_constants.py), validation
// (services/validation_service.py), weighted scoring with the starter rules
// (services/scoring_service.py, constants/sheet_constants.py), the state policy
// (services/state_threshold_service.py), duplicate detection
// (services/dedupe_service.py) and the row merge (repositories/
// google_sheets_repository.py). Every event, organiser, page and domain here is
// invented sample data on example.com-style domains.

export type Status = 'New' | 'Needs Review' | 'Updated' | 'Blocked' | 'Rejected';
export type Confidence = 'High' | 'Medium' | 'Low';
export type Recommendation = 'Save' | 'Needs Review' | 'Reject';
export type Priority = 'High Priority' | 'Medium Priority' | 'Low Priority';
export const STATUSES: Status[] = ['New', 'Needs Review', 'Updated', 'Blocked', 'Rejected'];
const UNKNOWN = 'Unknown';

export type Fields = {
  category: string; event_name: string; website: string; start_date: string; end_date: string; city: string; state: string; venue: string;
  attendee_estimate: string; exhibitor_available: string; booth_cost: string; sponsorship_cost: string; prospectus_url: string;
  registration_url: string; contact_email: string; source_url: string; notes: string;
};
export type RuleScore = { name: string; weight: number; raw: number; weighted: number; reason: string };
export type Dedupe = { duplicate: boolean; row: number | null; score: number; reason: string };
export type Evidence = { url: string; quote: string };
export type EventRow = Fields & {
  row: number; event_id: string; status: Status; confidence: Confidence; last_checked: string;
  score: number; recommendation: Recommendation; priority: Priority; breakdown: RuleScore[]; warnings: string[];
  evidence: Evidence[]; touched?: { run: string; kind: 'created' | 'updated'; dedupe?: Dedupe; changed: string[] };
};
export type Category = { id: string; name: string; enabled: boolean; priority: number; minAttendees: number; keywords: string; exclude: string; notes: string };
export type StateCfg = { name: string; abbr: string; priority: number; minScore: number; minAttendees: number; maxQueries: number; resultsPerQuery: number; linkDepth: number; notes: string };

export const STATES: StateCfg[] = [
  { name: 'California', abbr: 'CA', priority: 1, minScore: 65, minAttendees: 300, maxQueries: 20, resultsPerQuery: 15, linkDepth: 2, notes: 'Highest operating priority; accept smaller qualified events.' },
  { name: 'Texas', abbr: 'TX', priority: 2, minScore: 72, minAttendees: 500, maxQueries: 15, resultsPerQuery: 10, linkDepth: 1, notes: 'Stricter thresholds while priority is lower.' },
];

const CATEGORY_ROWS: [string, string, string, string][] = [
  ['Behavioral Health', 'conference,exhibitor,sponsor prospectus,vendor registration', 'webinar,virtual only,job posting', 'Pilot category'],
  ['Law Enforcement', 'conference,trade show,vendor,exhibitor,sponsor', 'job fair,training only,online only', 'Future expansion category'],
  ['Narcotics Officers', 'conference,association meeting,vendor,exhibitor,sponsor', 'job fair,training only,online only', 'Phase 1 target category'],
  ['Child Safety', 'conference,summit,expo,vendor,exhibitor,sponsor', 'job fair,training only,online only', 'Phase 1 target category'],
  ['Healthcare', 'conference,trade show,expo,vendor,exhibitor,sponsor', 'webinar,online only,job posting', 'Phase 1 target category'],
  ['Restaurant Industry', 'conference,trade show,expo,vendor,exhibitor,sponsor', 'job fair,training only,online only', 'Phase 1 target category'],
  ['Pickleball', 'convention,tournament expo,vendor,exhibitor,sponsor', 'local league,weekly clinic,online only', 'Phase 1 target category'],
  ['Professional Associations', 'annual meeting,conference,expo,vendor,exhibitor,sponsor', 'webinar,online only,job posting', 'Phase 1 target category'],
  ['Government Organizations', 'conference,annual meeting,summit,vendor,exhibitor,sponsor', 'job posting,bid only,online only', 'Phase 1 target category'],
];
export const initialCategories = (): Category[] => CATEGORY_ROWS.map(([name, keywords, exclude, notes], i) => ({ id: `CAT-00${i + 1}`, name, enabled: true, priority: i + 1, minAttendees: 300, keywords, exclude, notes }));

export const SCORING_RULES = [
  { name: 'Audience Relevance', weight: 30, type: 'keyword_match', fields: 'category,event_name,notes', target: '', values: 'massage therapy,massage,healthcare,wellness,physical therapy,physiotherapy,chiropractic,chiropractor,behavioral health,mental health,rehabilitation,sports medicine' },
  { name: 'Attendance Size', weight: 25, type: 'numeric_growth', fields: 'attendee_estimate', target: '300', values: '1000' },
  { name: 'Category Match', weight: 15, type: 'keyword_match', fields: 'category,event_name,notes', target: '', values: 'behavioral health,law enforcement,narcotics officers,child safety,healthcare,restaurant industry,pickleball,professional associations,government organizations,massage therapy,wellness,physical therapy,chiropractic' },
  { name: 'Exhibitor Cost', weight: 10, type: 'cost_lower_is_better', fields: 'booth_cost,sponsorship_cost', target: '1500', values: '500' },
  { name: 'Event Date', weight: 10, type: 'date_future', fields: 'start_date', target: '', values: '' },
  { name: 'Data Confidence', weight: 10, type: 'data_confidence', fields: 'start_date,city,state,venue,attendee_estimate,booth_cost,sponsorship_cost,contact_email,website,source_url', target: '', values: '' },
] as const;

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const isUnknown = (value: unknown) => !String(value ?? '').trim() || String(value).trim().toLowerCase() === 'unknown';
const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parseDay = (value: string) => { const m = value.match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null; };
const numbers = (value: string) => [...value.replace(/,/g, '').matchAll(/\b\d+(?:\.\d+)?\b/g)].map(m => Number(m[0]));

/** Short deterministic hex digest, shaped like the source's EVT-[A-F0-9]{10} ids. */
function digest(text: string) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const ch = text.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0')).slice(0, 10).toUpperCase();
}
const eventId = (f: Fields) => `EVT-${digest([f.event_name, f.start_date, f.state, f.source_url].join('|').toLowerCase())}`;

/** Python difflib.SequenceMatcher.ratio(), via recursive longest common blocks. */
function matched(a: string, b: string): number {
  if (!a || !b) return 0;
  let best = 0, ai = 0, bi = 0;
  const row = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let diag = 0;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = a[i - 1] === b[j - 1] ? diag + 1 : 0;
      if (row[j] > best) { best = row[j]; ai = i - best; bi = j - best; }
      diag = keep;
    }
  }
  return best ? best + matched(a.slice(0, ai), b.slice(0, bi)) + matched(a.slice(ai + best), b.slice(bi + best)) : 0;
}
const similarity = (a: string, b: string) => !a || !b ? 0 : 200 * matched(a, b) / (a.length + b.length);
const normName = (value: string) => value.toLowerCase().replace(/\b20\d{2}\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const normUrl = (value: string) => {
  if (isUnknown(value)) return '';
  const url = value.includes('://') ? value.split('://')[1] : value;
  const [host, ...path] = url.split('/');
  return `${host.toLowerCase().replace(/^www\./, '')}${path.length ? `/${path.join('/')}` : ''}`.replace(/\/+$/, '');
};
const domainOf = (value: string) => value.split('/')[0];
const sameKnown = (a: string, b: string) => !isUnknown(a) && !isUnknown(b) && a.trim().toLowerCase() === b.trim().toLowerCase();

// ─── Rules ───────────────────────────────────────────────────────────────────

export function checkDuplicate(candidate: Fields, rows: EventRow[]): Dedupe {
  let best: Dedupe = { duplicate: false, row: null, score: 0, reason: 'No duplicate found.' };
  for (const existing of rows) {
    const result = compare(candidate, existing);
    if (result.score > best.score) best = result;
  }
  return best;
}

function compare(event: Fields, existing: EventRow): Dedupe {
  const nameScore = Math.round(similarity(normName(event.event_name), normName(existing.event_name)) * 10) / 10;
  const site = normUrl(event.website), existingSite = normUrl(existing.website);
  const source = normUrl(event.source_url), existingSource = normUrl(existing.source_url);
  const domain = domainOf(site || source), existingDomain = domainOf(existingSite || existingSource);
  const sameState = sameKnown(event.state, existing.state), sameCity = sameKnown(event.city, existing.city), sameDate = sameKnown(event.start_date, existing.start_date);
  const hit = (score: number, reason: string): Dedupe => ({ duplicate: true, row: existing.row, score: Math.min(100, score), reason });
  if (source && source === existingSource) return hit(100, 'Exact source URL match.');
  if (site && site === existingSite && nameScore >= 70) return hit(Math.max(95, nameScore), 'Same website and similar event name.');
  if (domain && domain === existingDomain && nameScore >= 85) return hit(nameScore, 'Same domain and highly similar event name.');
  if (sameState && sameCity && sameDate && nameScore >= 75) return hit(nameScore, 'Same city, state, date, and similar event name.');
  if (sameState && nameScore >= 92) return hit(nameScore, 'Same state and near-identical event name.');
  return { duplicate: false, row: existing.row, score: nameScore, reason: 'Potential match did not meet duplicate threshold.' };
}

export type Validation = { ok: boolean; reason: string; confidence: Confidence; warnings: string[] };
export function validate(f: Fields, today: Date): Validation {
  const missing = (['event_name', 'category', 'source_url'] as const).filter(key => isUnknown(f[key]));
  if (missing.length) return { ok: false, reason: `Required event fields are missing: ${missing.join(', ')}.`, confidence: 'Low', warnings: [] };
  if (!/^https?:\/\//.test(f.source_url)) return { ok: false, reason: 'source_url must be a public http(s) URL.', confidence: 'Low', warnings: [] };
  const start = parseDay(f.start_date);
  if (start && start < new Date(today.getFullYear(), today.getMonth(), today.getDate())) return { ok: false, reason: 'Event appears to be in the past.', confidence: 'Low', warnings: [] };
  const warnings = (['website', 'start_date', 'city', 'state', 'venue'] as const).filter(key => isUnknown(f[key])).map(key => `${key} is Unknown`);
  const hasDate = !isUnknown(f.start_date), hasPlace = [f.city, f.state, f.venue].some(v => !isUnknown(v));
  const hasExhibitor = [f.exhibitor_available, f.booth_cost, f.sponsorship_cost, f.prospectus_url, f.registration_url].some(v => !isUnknown(v));
  const confidence: Confidence = hasDate && hasPlace && hasExhibitor ? 'High' : hasDate && hasPlace ? 'Medium' : 'Low';
  return { ok: true, reason: 'Event payload is valid for Phase 1.', confidence, warnings };
}

export type Score = { score: number; priority: Priority; recommendation: Recommendation; breakdown: RuleScore[] };
export function score(f: Fields, confidence: Confidence, today: Date): Score {
  const value = (key: string) => (f as Record<string, string>)[key] ?? UNKNOWN;
  const breakdown = SCORING_RULES.map(rule => {
    const fields = rule.fields.split(',');
    const values = rule.values ? rule.values.split(',') : [];
    let raw = 0, reason = '';
    if (rule.type === 'keyword_match') {
      const hay = fields.map(value).join(' ').toLowerCase();
      const hits = values.filter(k => hay.includes(k));
      raw = hits.length ? 100 : 0; reason = hits.length ? `matched keywords: ${hits.slice(0, 3).join(', ')}` : 'no configured keywords matched';
    } else if (rule.type === 'numeric_growth') {
      const n = numbers(value(fields[0]))[0], min = Number(rule.target), full = Number(values[0]);
      if (isUnknown(value(fields[0])) || n === undefined) { raw = 0; reason = 'no numeric value found'; }
      else if (n < min) { raw = Math.max(0, Math.min(70, Math.round(n / min * 70))); reason = `${n} below preferred minimum ${min}`; }
      else if (n >= full) { raw = 100; reason = `${n} meets full-score value ${full}`; }
      else { raw = Math.round(70 + (n - min) / (full - min) * 30); reason = `${n} is above minimum ${min}`; }
    } else if (rule.type === 'cost_lower_is_better') {
      const costs = fields.flatMap(key => isUnknown(value(key)) ? [] : numbers(value(key)));
      const max = Number(rule.target), ideal = Number(values[0]);
      if (!costs.length) { raw = 0; reason = 'no exhibitor or sponsorship cost found'; }
      else { const c = Math.min(...costs); raw = c <= ideal ? 100 : c <= max ? Math.round(100 - (c - ideal) / (max - ideal) * 40) : Math.max(0, Math.round(max / c * 60)); reason = c <= max ? `${c} is within preferred max ${max}` : `${c} exceeds preferred max ${max}`; }
    } else if (rule.type === 'date_future') {
      const d = parseDay(value(fields[0]));
      raw = d && d >= today ? 100 : 0; reason = d ? (d >= today ? 'future date confirmed' : 'event date is in the past') : 'missing or invalid date';
    } else {
      const present = fields.filter(key => !isUnknown(value(key))).length;
      const multiplier = confidence === 'High' ? 1 : confidence === 'Medium' ? .8 : .5;
      raw = Math.round(present / fields.length * 100 * multiplier); reason = `${present}/${fields.length} fields present; ${confidence.toLowerCase()} confidence`;
    }
    return { name: rule.name, weight: rule.weight, raw, weighted: Math.round(raw * rule.weight / 100 * 100) / 100, reason };
  });
  const total = Math.max(0, Math.min(100, Math.round(breakdown.reduce((sum, item) => sum + item.weighted, 0))));
  return { score: total, breakdown, priority: total >= 80 ? 'High Priority' : total >= 50 ? 'Medium Priority' : 'Low Priority', recommendation: total >= 70 ? 'Save' : total >= 50 ? 'Needs Review' : 'Reject' };
}

export type Policy = { decision: 'auto_save' | 'needs_review' | 'reject'; reason: string };
export function statePolicy(f: Fields, total: number, state: StateCfg): Policy {
  if (total < state.minScore) return { decision: 'reject', reason: `Score ${total} is below ${state.abbr} minimum score ${state.minScore}.` };
  const counts = numbers(isUnknown(f.attendee_estimate) ? '' : f.attendee_estimate);
  if (!counts.length) return { decision: 'needs_review', reason: `Score ${total} passes ${state.abbr} minimum score, but attendee estimate is Unknown and needs review against minimum ${state.minAttendees}.` };
  const attendees = Math.max(...counts);
  if (attendees < state.minAttendees) return { decision: 'reject', reason: `Attendee estimate ${attendees} is below ${state.abbr} minimum attendee threshold ${state.minAttendees}.` };
  return { decision: 'auto_save', reason: `Score ${total} and attendee estimate ${attendees} pass ${state.abbr} state policy.` };
}

/** The repository's merge: fill Unknowns, refresh cost/contact/score fields, keep the stronger confidence; Rejected stays Rejected. */
function merge(existing: EventRow, incoming: EventRow, stamp: string): { row: EventRow; changed: string[] } {
  const refresh = new Set(['booth_cost', 'sponsorship_cost', 'prospectus_url', 'registration_url', 'contact_email']);
  const keys = Object.keys(BLANK) as (keyof Fields)[];
  const next = { ...existing };
  const changed: string[] = [];
  for (const key of keys) {
    const now = existing[key], incomingValue = incoming[key];
    if ((isUnknown(now) && !isUnknown(incomingValue)) || (refresh.has(key) && !isUnknown(incomingValue) && incomingValue !== now)) { next[key] = incomingValue; changed.push(key); }
  }
  const rank = { Low: 1, Medium: 2, High: 3 };
  const confidence = rank[existing.confidence] >= rank[incoming.confidence] ? existing.confidence : incoming.confidence;
  if (confidence !== existing.confidence) changed.push('confidence');
  return { changed, row: { ...next, confidence, last_checked: stamp, score: incoming.score, recommendation: incoming.recommendation, priority: incoming.priority, breakdown: incoming.breakdown, warnings: incoming.warnings,
    status: existing.status === 'Rejected' ? 'Rejected' : 'Updated', evidence: [...incoming.evidence, ...existing.evidence.filter(e => !incoming.evidence.some(x => x.url === e.url))].slice(0, 3) } };
}

const BLANK: Fields = { category: UNKNOWN, event_name: UNKNOWN, website: UNKNOWN, start_date: UNKNOWN, end_date: UNKNOWN, city: UNKNOWN, state: UNKNOWN, venue: UNKNOWN, attendee_estimate: UNKNOWN, exhibitor_available: UNKNOWN, booth_cost: UNKNOWN, sponsorship_cost: UNKNOWN, prospectus_url: UNKNOWN, registration_url: UNKNOWN, contact_email: UNKNOWN, source_url: UNKNOWN, notes: UNKNOWN };

// ─── Sample fixtures ─────────────────────────────────────────────────────────

export type Candidate = { fields: Fields; evidence: Evidence[]; page: string };
type Seed = [stem: string, attendees: string, booth: string, sponsor: string, audienceNote: string];
const SEEDS: Record<string, Seed[]> = {
  'CAT-001': [['Behavioral Health Conference', '900', '$1,100', '$3,000', 'Exhibit hall open to wellness vendors.'], ['Mental Health & Recovery Summit', '450', 'Unknown', '$1,800', 'Sponsor packet lists clinician wellness lounge.'], ['Counseling Association Annual Meeting', 'Unknown', '$750', 'Unknown', 'Vendor tables listed; attendance not published.']],
  'CAT-002': [['Law Enforcement Expo', '1,800', '$1,450', '$4,000', 'Trade show floor with vendor booths.'], ['Peace Officers Wellness Conference', '700', '$800', 'Unknown', 'Officer wellness track; exhibitor tables available.'], ['Police Technology Summit', 'Unknown', 'Unknown', 'Unknown', 'Agenda only; no exhibitor details yet.']],
  'CAT-003': [['Narcotics Officers Conference', '1,100', '$1,200', '$2,500', 'Annual training conference with vendor hall.'], ['Drug Enforcement Training Institute', '500', '$650', 'Unknown', 'Vendor registration form published.'], ['Narcotics Investigators Forum', '250', 'Unknown', 'Unknown', 'Small regional forum.']],
  'CAT-004': [['Child Advocacy Conference', '800', '$900', '$2,000', 'Exhibitor and sponsor prospectus available.'], ['Child Safety Summit', 'Unknown', '$500', 'Unknown', 'Exhibitor tables listed; attendance not published.'], ['Youth Protection Forum', '350', 'Unknown', 'Unknown', 'Sponsorship by request.']],
  'CAT-005': [['Healthcare Innovation Expo', '2,400', '$1,800', '$5,000', 'Large expo hall; wellness pavilion.'], ['Chiropractic & Rehab Conference', '600', '$700', 'Unknown', 'Chiropractic and rehabilitation exhibitors.'], ['Physical Therapy Association Meeting', '950', '$1,000', '$2,200', 'Physical therapy vendors welcome.']],
  'CAT-006': [['Restaurant & Hospitality Show', '3,000', '$2,200', '$6,000', 'Foodservice equipment exhibitors.'], ['Foodservice Operators Expo', '1,200', '$1,300', 'Unknown', 'Operator expo with vendor floor.'], ['Restaurant Owners Forum', 'Unknown', 'Unknown', 'Unknown', 'Invite-only forum page.']],
  'CAT-007': [['Pickleball Championships Expo', '1,500', '$900', '$2,500', 'Tournament expo with player wellness village.'], ['Pickleball Vendor Expo', '600', '$400', 'Unknown', 'Vendor booths beside the courts.'], ['Paddle Sports Convention', '300', 'Unknown', 'Unknown', 'Exhibitor details to follow.']],
  'CAT-008': [['Massage Therapy Association Convention', '1,300', '$850', '$2,000', 'Massage therapy trade hall.'], ['Allied Health Professionals Meeting', '700', '$1,100', 'Unknown', 'Allied health exhibitors.'], ['Wellness Practitioners Annual Meeting', 'Unknown', '$600', 'Unknown', 'Wellness vendor tables.']],
  'CAT-009': [['Counties Association Conference', '1,600', '$1,500', '$3,500', 'Exhibit hall for public-sector vendors.'], ['Municipal Leaders Summit', '900', '$1,250', 'Unknown', 'Sponsor and exhibitor packages.'], ['Public Employees Wellness Forum', '400', 'Unknown', 'Unknown', 'Employee wellness focus.']],
};
const REGION: Record<string, string[]> = { CA: ['Pacific', 'Golden State', 'California'], TX: ['Lone Star', 'Texas', 'Gulf Coast'] };
const CITIES: Record<string, string[]> = { CA: ['Sacramento', 'San Diego', 'Anaheim', 'Fresno', 'Long Beach', 'San Jose', 'Ontario', 'Palm Springs', 'Monterey'], TX: ['Austin', 'Houston', 'Dallas', 'San Antonio', 'Fort Worth', 'Galveston', 'El Paso', 'Plano', 'Corpus Christi'] };
const slug = (text: string) => text.toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').filter(w => !['and', 'of', 'the'].includes(w)).slice(0, 4).join('-');
const day = (year: number, month: number, d: number) => `${year}-${pad(month)}-${pad(d)}`;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function generic(catIndex: number, category: Category, state: StateCfg, year: number): Candidate[] {
  return SEEDS[category.id].map(([stem, attendees, booth, sponsor, note], i) => {
    const name = `${REGION[state.abbr][i]} ${stem}`;
    const host = `${slug(name)}.example.org`;
    const city = CITIES[state.abbr][(catIndex * 2 + i) % CITIES[state.abbr].length];
    const month = 2 + ((catIndex * 3 + i * 4) % 9), start = 6 + ((catIndex * 5 + i * 7) % 18);
    const path = ['exhibitors', 'sponsors', 'vendor-registration'][i];
    const fields: Fields = {
      ...BLANK, category: category.name, event_name: name, website: `https://${host}`, start_date: day(year, month, start), end_date: day(year, month, start + 1 + (i % 2)),
      city, state: state.abbr, venue: i === 2 ? UNKNOWN : `${city} Convention Center`, attendee_estimate: attendees, exhibitor_available: booth === UNKNOWN && i === 2 ? UNKNOWN : 'TRUE',
      booth_cost: booth, sponsorship_cost: sponsor, prospectus_url: i === 0 ? `https://${host}/prospectus` : UNKNOWN, registration_url: i < 2 ? `https://${host}/${path}` : UNKNOWN,
      contact_email: i === 0 ? `exhibits@${host}` : UNKNOWN, source_url: `https://${host}/${path}`, notes: note,
    };
    return { fields, page: `${host}/${path}`, evidence: [{ url: fields.source_url, quote: `${name} · ${MONTHS[month - 1]} ${start} · ${city}, ${state.abbr}. ${booth !== UNKNOWN ? `Booth ${booth}.` : ''} ${attendees !== UNKNOWN ? `Expected attendance ${attendees}.` : ''} ${note}`.replace(/\s+/g, ' ').trim() }] };
  });
}

/** Behavioral Health · California: the hand-written unit the walkthrough runs. */
function pilot(year: number): Candidate[] {
  const c = (fields: Partial<Fields>, page: string, quote: string): Candidate => ({ fields: { ...BLANK, category: 'Behavioral Health', state: 'CA', ...fields }, page, evidence: [{ url: fields.source_url ?? '', quote }] });
  return [
    c({ event_name: `Pacific Behavioral Health Summit ${year}`, website: 'https://pacificbhsummit.example.com', start_date: day(year, 4, 14), end_date: day(year, 4, 16), city: 'Sacramento', venue: 'Riverfront Convention Center', attendee_estimate: '1,200', exhibitor_available: 'TRUE', booth_cost: '$950', sponsorship_cost: '$2,500', prospectus_url: 'https://pacificbhsummit.example.com/prospectus', registration_url: 'https://pacificbhsummit.example.com/exhibit/register', contact_email: 'exhibits@pacificbhsummit.example.com', source_url: 'https://pacificbhsummit.example.com/exhibit', notes: 'Exhibit hall with wellness and recovery vendors.' },
      'pacificbhsummit.example.com/exhibit', `Exhibit at the ${year} Pacific Behavioral Health Summit, April 14–16, Riverfront Convention Center, Sacramento. Standard booth $950; sponsorships from $2,500. 1,200+ attendees expected.`),
    c({ event_name: 'Coastal Recovery & Mental Health Conference', website: 'https://coastalrecoveryconf.example.org', start_date: day(year, 6, 9), end_date: day(year, 6, 11), city: 'San Diego', venue: 'Harborview Conference Center', attendee_estimate: '650', exhibitor_available: 'TRUE', booth_cost: '$1,200', source_url: 'https://coastalrecoveryconf.example.org/sponsors', notes: 'Mental health and recovery clinicians; exhibitor tables.' },
      'coastalrecoveryconf.example.org/sponsors', 'June 9–11 · Harborview Conference Center, San Diego. Exhibitor table $1,200. Around 650 mental health and recovery professionals attend.'),
    c({ event_name: 'California Behavioral Health Directors Forum', website: 'https://calbhdirectors.example.org', start_date: day(year, 9, 22), end_date: day(year, 9, 23), city: 'Long Beach', exhibitor_available: 'TRUE', booth_cost: '$600', registration_url: 'https://calbhdirectors.example.org/exhibitors', source_url: 'https://calbhdirectors.example.org/annual-forum', notes: 'Exhibitor tables offered; attendance not published.' },
      'calbhdirectors.example.org/annual-forum', 'Annual Forum · September 22–23 · Long Beach. Exhibitor tables $600. Venue to be announced.'),
    c({ event_name: 'Bay Area Youth Mental Health Symposium', website: 'https://youthmhsymposium.example.net', start_date: day(year - 2, 3, 12), end_date: day(year - 2, 3, 13), city: 'Oakland', venue: 'Lakeside Hall', attendee_estimate: '400', source_url: `https://youthmhsymposium.example.net/${year - 2}`, notes: 'Only a past edition is published.' },
      `youthmhsymposium.example.net/${year - 2}`, `Thank you for joining the ${year - 2} symposium, March 12–13, Oakland. Next edition to be announced.`),
    c({ event_name: 'SoCal Wellness Expo Weekend', website: 'https://wellnessweekend.example.com', start_date: day(year, 5, 2), end_date: day(year, 5, 3), city: 'Ontario', venue: 'Ontario Expo Hall', attendee_estimate: '150', source_url: 'https://wellnessweekend.example.com/vendors', notes: 'Consumer wellness fair with vendor tents.' },
      'wellnessweekend.example.com/vendors', 'Wellness Expo Weekend · May 2–3 · Ontario Expo Hall. About 150 guests. Vendor tents available.'),
  ];
}

export function candidatesFor(category: Category, state: StateCfg, year: number): Candidate[] {
  if (category.id === 'CAT-001' && state.abbr === 'CA') return pilot(year);
  return generic(Number(category.id.slice(-1)) - 1, category, state, year);
}

const QUERY_TEMPLATES: [string, string][] = [
  ['{category} conference expo trade show {year} exhibitors sponsors {state}', 'core_event'],
  ['{category} sponsor prospectus {year} {state}', 'opportunity'],
  ['{category} exhibitor registration {year} {state}', 'opportunity'],
  ['{category} association conference {year} exhibitors sponsors {state}', 'association'],
  ['{category} events calendar {year} sponsors exhibitors {state}', 'calendar'],
  ['{keyword} symposium summit {year} sponsor exhibitors {state}', 'subcategory'],
];
const SUBCATEGORY: Record<string, string> = { 'CAT-001': 'mental health', 'CAT-002': 'police', 'CAT-003': 'drug enforcement', 'CAT-004': 'child advocacy', 'CAT-005': 'chiropractic', 'CAT-006': 'foodservice', 'CAT-007': 'paddle sports', 'CAT-008': 'massage therapy', 'CAT-009': 'county government' };
export const queriesFor = (category: Category, state: StateCfg, year: number) => QUERY_TEMPLATES.map(([template, group]) => ({
  group, text: template.replace('{category}', category.name).replace('{keyword}', SUBCATEGORY[category.id]).replace('{year}', String(year)).replace('{state}', `${state.name} OR ${state.abbr}`),
}));

// ─── A discovery run, computed up front and revealed step by step ───────────

export type Page = { url: string; outcome: 'fetched' | 'calendar' | 'login' | 'paywall'; note: string };
export type Outcome = { name: string; candidate: Candidate; validation: Validation; score?: Score; policy?: Policy; save?: { kind: 'created' | 'updated'; row: number; dedupe: Dedupe; status: Status } };
export type Run = { id: string; card: string; category: Category; state: StateCfg; queries: { group: string; text: string }[]; pages: Page[]; outcomes: Outcome[]; rows: EventRow[]; summary: string };

export function toRow(candidate: Candidate, row: number, status: Status, today: Date, stamp: string): EventRow {
  const v = validate(candidate.fields, today);
  const s = score(candidate.fields, v.confidence, today);
  return { ...candidate.fields, row, event_id: eventId(candidate.fields), status, confidence: v.confidence, last_checked: stamp, score: s.score, recommendation: s.recommendation, priority: s.priority, breakdown: s.breakdown, warnings: v.warnings, evidence: candidate.evidence };
}

export function planRun(category: Category, state: StateCfg, sheet: EventRow[], today: Date, sequence: number): Run {
  const year = today.getFullYear() + 1;
  const runDay = isoDay(today);
  const id = `RUN-${runDay.replace(/-/g, '')}-${pad(sequence)}`;
  const stamp = `${runDay}T${pad(9 + sequence % 8)}:${pad((sequence * 7) % 60)}:00Z`;
  const candidates = candidatesFor(category, state, year);
  const pages: Page[] = [
    ...candidates.map(c => ({ url: c.page, outcome: 'fetched' as const, note: 'event page · public text read' })),
    { url: `eventcalendar.example.net/${slug(category.name)}`, outcome: 'calendar', note: `calendar · ${Math.min(3, candidates.length)} links followed (depth ${state.linkDepth})` },
    { url: `members.${slug(category.name).split('-')[0]}assoc.example.org/login`, outcome: 'login', note: 'login page · skipped, not bypassed' },
    { url: 'journal.example.com/events/upcoming', outcome: 'paywall', note: 'paywall · skipped' },
  ];
  let rows = sheet.map(r => ({ ...r }));
  const outcomes: Outcome[] = [];
  let nextRow = Math.max(1, ...rows.map(r => r.row)) + 1;
  for (const candidate of candidates) {
    const name = candidate.fields.event_name;
    const validation = validate(candidate.fields, today);
    if (!validation.ok) { outcomes.push({ name, candidate, validation }); continue; }
    const s = score(candidate.fields, validation.confidence, today);
    const policy: Policy = s.recommendation === 'Reject' ? { decision: 'reject', reason: `Score ${s.score} is below the save threshold.` } : statePolicy(candidate.fields, s.score, state);
    if (policy.decision === 'reject') { outcomes.push({ name, candidate, validation, score: s, policy }); continue; }
    const status: Status = policy.decision === 'needs_review' || s.recommendation === 'Needs Review' ? 'Needs Review' : 'New';
    const incoming = toRow(candidate, 0, status, today, stamp);
    if (status === 'Needs Review') incoming.notes = `${incoming.notes} State policy: ${policy.reason}`;
    const dedupe = checkDuplicate(candidate.fields, rows);
    if (dedupe.duplicate && dedupe.row !== null) {
      const existing = rows.find(r => r.row === dedupe.row)!;
      const merged = merge(existing, incoming, stamp);
      rows = rows.map(r => r.row === existing.row ? { ...merged.row, touched: { run: id, kind: 'updated', dedupe, changed: merged.changed } } : r);
      outcomes.push({ name, candidate, validation, score: s, policy, save: { kind: 'updated', row: existing.row, dedupe, status: merged.row.status } });
    } else {
      const created = { ...incoming, row: nextRow, touched: { run: id, kind: 'created' as const, dedupe, changed: [] } };
      rows = [...rows, created];
      outcomes.push({ name, candidate, validation, score: s, policy, save: { kind: 'created', row: nextRow, dedupe, status } });
      nextRow += 1;
    }
  }
  const created = outcomes.filter(o => o.save?.kind === 'created').length, updated = outcomes.filter(o => o.save?.kind === 'updated').length;
  const blocked = outcomes.filter(o => !o.validation.ok).length, rejected = outcomes.filter(o => o.policy?.decision === 'reject').length;
  return { id, card: `epulse:${category.id}:${state.abbr}:${runDay}`, category, state, queries: queriesFor(category, state, year), pages, outcomes, rows,
    summary: `${created} created, ${updated} updated, ${rejected} rejected by score or state policy, ${blocked} blocked by validation.` };
}

/** The sheet as earlier sample runs left it: a few rows, each built by the same rules. */
export function initialSheet(today: Date): EventRow[] {
  const year = today.getFullYear() + 1;
  const cats = initialCategories();
  const [ca, tx] = STATES;
  const stamp = `${isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6))}T09:20:00Z`;
  const pick = (catId: string, state: StateCfg, index: number) => candidatesFor(cats.find(c => c.id === catId)!, state, year)[index];
  const genericOnly = (catId: string, state: StateCfg, index: number) => generic(Number(catId.slice(-1)) - 1, cats.find(c => c.id === catId)!, state, year)[index];
  const from = (base: Candidate, patch: Partial<Fields>, quote?: string): Candidate => ({ ...base, fields: { ...base.fields, ...patch }, evidence: base.evidence.map(e => ({ url: patch.source_url ?? e.url, quote: quote ?? e.quote })) });
  const pacific = pick('CAT-001', ca, 0);
  // null = the status a run would give it (Save → New, otherwise Needs Review); the rest are reviewer or earlier-run states.
  const rows: [Candidate, Status | null][] = [
    [from(pacific, { event_name: `Pacific Behavioral Health Summit ${year}`, website: UNKNOWN, booth_cost: UNKNOWN, sponsorship_cost: UNKNOWN, prospectus_url: UNKNOWN, registration_url: UNKNOWN, contact_email: UNKNOWN, source_url: `https://pacificbhsummit.example.com/${year}`, notes: 'Found on the summit home page; exhibitor pricing not listed there.' }, `Pacific Behavioral Health Summit ${year} · April 14–16 · Riverfront Convention Center, Sacramento. 1,200+ attendees expected. Exhibitor information coming soon.`), null],
    [from(genericOnly('CAT-003', tx, 0), { city: UNKNOWN, website: UNKNOWN, source_url: 'https://txlawcalendar.example.net/narcotics-officers', booth_cost: UNKNOWN }), null],
    [genericOnly('CAT-005', ca, 0), null],
    [from(genericOnly('CAT-006', tx, 0), { notes: 'Reviewer rejected: audience outside current focus.' }), 'Rejected'],
    [from(genericOnly('CAT-007', tx, 1), { notes: 'Vendor page sits behind a member login; details not verified.' }), 'Blocked'],
    [{ ...pick('CAT-001', ca, 1), fields: { ...pick('CAT-001', ca, 1).fields, event_name: 'Central Valley Mental Health & Wellness Forum', website: 'https://cvmhforum.example.org', city: 'Fresno', venue: 'Fresno Civic Hall', start_date: day(year, 3, 18), end_date: day(year, 3, 19), source_url: 'https://cvmhforum.example.org/exhibit', attendee_estimate: '520', booth_cost: '$700' }, evidence: [{ url: 'https://cvmhforum.example.org/exhibit', quote: 'March 18–19 · Fresno Civic Hall. Exhibitor booths $700. Approximately 520 attendees.' }] }, null],
    [from(genericOnly('CAT-008', ca, 0), { notes: 'Massage therapy trade hall. Booth price refreshed by an earlier run.' }), 'Updated'],
  ];
  return rows.map(([candidate, status], i) => {
    const row = toRow(candidate, i + 2, 'New', today, stamp);
    return { ...row, status: status ?? (row.recommendation === 'Save' ? 'New' : 'Needs Review') };
  });
}

export type DiscoveryRun = { run_id: string; run_date: string; category: string; state: string; status: string; queries: number; saved: string; summary: string };
export function initialRuns(today: Date): DiscoveryRun[] {
  const d = (back: number) => isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - back));
  return [
    { run_id: `RUN-${d(6).replace(/-/g, '')}-01`, run_date: d(6), category: 'Behavioral Health', state: 'CA', status: 'completed', queries: 6, saved: '2 events', summary: '2 created, 0 updated, 1 rejected by score or state policy, 0 blocked by validation.' },
    { run_id: `RUN-${d(5).replace(/-/g, '')}-01`, run_date: d(5), category: 'Narcotics Officers', state: 'TX', status: 'completed', queries: 6, saved: '1 event', summary: '1 created, 0 updated, 2 rejected by score or state policy, 0 blocked by validation.' },
    { run_id: `RUN-${d(3).replace(/-/g, '')}-01`, run_date: d(3), category: 'Pickleball', state: 'TX', status: 'completed', queries: 6, saved: '1 event', summary: 'Vendor page behind login recorded as Blocked for review.' },
  ];
}
