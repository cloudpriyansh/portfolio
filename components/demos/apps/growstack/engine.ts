// Growstack demo engine: deterministic and browser-only. It mirrors what the
// Python service does with a question (Growstack-Backend-PythonService):
//   intent_classifier -> data_query | non_business (rejected early)
//   agent <-> tools (search_industries, search_intent_keywords)
//   output -> filter_object { company_filters, people_filters, intent_filters }
//   /preview/total -> rows plus Total / Net New (never exported) / Saved counts
// Company filters alone return companies; any people filter returns contacts.
// Zero results offer relaxation options, as the service's filter relaxation does.
import { COMPANIES, CONTACTS, COUNTRIES, FUNCTIONS, FUNDING, INDUSTRIES, LEVELS, REVENUES, SIZES, TOPICS, companyById, type Company, type Contact } from './data';

export type FilterKey = 'industries' | 'country' | 'size' | 'revenue' | 'funding' | 'founded' | 'intent' | 'jobLevel' | 'jobFunction';
export type Filters = Partial<Record<FilterKey, string[]>>;
export type DataType = 'companies' | 'contacts';
export type Panel = 'Companies:Overview' | 'Companies:Financials' | 'Companies:Company Stats' | 'Companies:Intent' | 'Contacts:Overview';

type Meta = { label: string; apiKey: string; group: 'company_filters' | 'people_filters' | 'intent_filters'; panel: Panel; options: string[]; display?: (value: string) => string };
export const FILTER_META: Record<FilterKey, Meta> = {
  industries: { label: 'Industry', apiKey: 'industries_lc', group: 'company_filters', panel: 'Companies:Overview', options: INDUSTRIES },
  country: { label: 'Company Country', apiKey: 'country_code_lc', group: 'company_filters', panel: 'Companies:Overview', options: Object.keys(COUNTRIES), display: code => COUNTRIES[code] ?? code },
  size: { label: 'Employee Count', apiKey: 'company_size_lc', group: 'company_filters', panel: 'Companies:Overview', options: SIZES },
  revenue: { label: 'Revenue', apiKey: 'revenue', group: 'company_filters', panel: 'Companies:Financials', options: REVENUES },
  funding: { label: 'Funding Rounds', apiKey: 'funding_rounds', group: 'company_filters', panel: 'Companies:Financials', options: FUNDING },
  founded: { label: 'Founded Year (Min)', apiKey: 'FOUNDED_ORG_MIN', group: 'company_filters', panel: 'Companies:Company Stats', options: ['2010', '2015', '2018'], display: year => `${year} or later` },
  intent: { label: 'Intent Keywords', apiKey: 'topic_keywords', group: 'intent_filters', panel: 'Companies:Intent', options: TOPICS },
  jobLevel: { label: 'Job Level', apiKey: 'job_level', group: 'people_filters', panel: 'Contacts:Overview', options: LEVELS },
  jobFunction: { label: 'Job Function', apiKey: 'job_function', group: 'people_filters', panel: 'Contacts:Overview', options: FUNCTIONS },
};
export const FILTER_KEYS = Object.keys(FILTER_META) as FilterKey[];
export const PANEL_KEYS = (panel: Panel) => FILTER_KEYS.filter(key => FILTER_META[key].panel === panel);
export const shown = (key: FilterKey, value: string) => FILTER_META[key].display?.(value) ?? value;
export const activeKeys = (filters: Filters) => FILTER_KEYS.filter(key => filters[key]?.length);
const PEOPLE: FilterKey[] = ['jobLevel', 'jobFunction'];

/** The source's four conversation starters, verbatim. */
export const STARTERS = [
  'Find companies in United States in the Marketing sector with 51-200 employees.',
  'Give me records of managers in United States for Real Estate',
  'Filter the data for Marketing professionals in United States with 51-200 employees.',
  'Give me HR managers in the United States with 51-200 employees',
];

export type ToolCall = { name: 'search_industries' | 'search_intent_keywords'; arg: string; result: string[] };
export type Extraction = {
  intent: 'data_query' | 'non_business';
  tools: ToolCall[];
  filters: Filters;
  dataType: DataType;
  /** What the UI says when nothing usable came back. */
  message?: string;
};

const uniq = <T,>(list: T[]) => [...new Set(list)];
const has = (text: string, re: RegExp) => re.test(text);

const INDUSTRY_TERMS: [RegExp, string, string[]][] = [
  [/marketing (sector|industry|agenc|compan|firm|services)|advertis|\bagenc(y|ies)\b/, 'marketing', ['Marketing Services', 'Advertising Services']],
  [/\bsaas\b|software|tech(nology)? (compan|firm|startup)|\btech\b/, 'software', ['Software Development', 'IT Services and IT Consulting']],
  [/\bit (services|consulting)\b|managed services/, 'it services', ['IT Services and IT Consulting']],
  [/real estate|propert(y|ies)|realty|\bhousing\b/, 'real estate', ['Real Estate']],
  [/health ?care|hospital|clinic|medical/, 'health', ['Hospitals and Health Care']],
  [/fintech|financial|banks?\b|banking|insurance|finance (compan|firm|sector|industry)/, 'financial', ['Financial Services']],
  [/retail|e-?commerce|\bshops?\b|stores?\b/, 'retail', ['Retail']],
];
const TOPIC_TERMS: [RegExp, string[]][] = [
  [/cloud|aws|azure/, ['Cloud Computing']], [/secur|cyber/, ['Data Security']], [/\bcrm\b/, ['CRM Software']],
  [/marketing automation|email automation/, ['Marketing Automation']], [/sales (enablement|tools)/, ['Sales Enablement']], [/property management/, ['Property Management Software']],
];
const BUSINESS = /compan|business|firm|startup|agenc|organi[sz]ation|contacts?\b|people|leads?\b|prospects?|managers?|directors?|\bvps?\b|executives?|founders?|\bceo|\bcto|\bcfo|\bcmo|employees|industr|sector|records?|data\b|professionals?|decision.?makers?|revenue|funding|series|hiring|accounts?\b/;
const OFF_TOPIC = /\bjoke|weather|recipe|cook|movie|film|song|lyrics|poem|football|cricket|soccer|horoscope|capital of|who won|tell me about yourself|how are you|meaning of life/;

/** One request through the filter graph: pure, so the UI can animate the steps. */
export function extract(question: string): Extraction {
  const raw = question.trim();
  const text = raw.toLowerCase();
  const tools: ToolCall[] = [];
  const filters: Filters = {};
  const add = (key: FilterKey, values: string[]) => { if (values.length) filters[key] = uniq([...(filters[key] ?? []), ...values]); };

  if (!has(text, BUSINESS) && (has(text, OFF_TOPIC) || text.split(/\s+/).length < 2)) {
    return { intent: 'non_business', tools, filters, dataType: 'companies', message: "I'm a business data assistant focused on helping you find companies, contacts, and business information." };
  }

  // People: job level and job function (people_filters).
  if (has(text, /\b(ceo|cto|cfo|cmo|coo|c-level|c-suite|chief|founders?|executives?)\b/)) add('jobLevel', ['C-Level']);
  if (has(text, /\bvps?\b|vice president/)) add('jobLevel', ['VP']);
  if (has(text, /\bdirectors?\b|\bheads? of\b/)) add('jobLevel', ['Director']);
  if (has(text, /\bmanagers?\b/)) add('jobLevel', ['Manager']);
  if (has(text, /marketing (professionals|people|contacts|team|leaders|leadership|managers?|directors?|heads?|vps?|executives?)|(vps?|heads?|directors?|managers?) (of )?marketing|\bcmos?\b|\bmarketers\b/)) add('jobFunction', ['Marketing']);
  if (has(text, /\bsales (professionals|people|contacts|team|leaders|reps?|managers?|directors?|heads?|vps?|executives?)|(vps?|heads?|directors?|managers?) (of )?sales\b/)) add('jobFunction', ['Sales']);
  if (has(text, /\bhr\b|human resources|people (team|ops|operations)|recruit|talent/)) add('jobFunction', ['Human Resources']);
  if (has(text, /engineering (leaders|managers?|directors?|heads?|vps?)|(vps?|heads?|directors?) (of )?engineering|\bctos?\b|developers|engineers\b/)) add('jobFunction', ['Engineering']);
  if (has(text, /\bcfos?\b|finance (leaders|team|directors?|managers?|heads?)|accounting/)) add('jobFunction', ['Finance']);
  if (has(text, /\bcoos?\b|operations (leaders|managers?|directors?|heads?)/)) add('jobFunction', ['Operations']);
  if (filters.jobLevel?.includes('C-Level')) {
    if (/\bcto/.test(text)) add('jobFunction', ['Engineering']);
    if (/\bcfo/.test(text)) add('jobFunction', ['Finance']);
    if (/\bcmo/.test(text)) add('jobFunction', ['Marketing']);
  }

  // Industries go through the search_industries tool, as in the agent loop.
  for (const [re, term, result] of INDUSTRY_TERMS) {
    if (!has(text, re)) continue;
    tools.push({ name: 'search_industries', arg: term, result });
    add('industries', result);
  }
  // Intent topics go through search_intent_keywords.
  const intentPhrase = text.match(/(?:interested in|researching|looking (?:for|at)|intent (?:for|on)|showing intent (?:for|on)?|buying)\s+([a-z ]+?)(?=$|[,.?]| in | with | and )/)?.[1];
  if (intentPhrase) {
    const match = TOPIC_TERMS.find(([re]) => re.test(intentPhrase));
    tools.push({ name: 'search_intent_keywords', arg: intentPhrase.trim(), result: match?.[1] ?? [] });
    if (match) add('intent', match[1]);
  }

  // Company country, size, revenue, funding, founding year.
  if (has(text, /united states|america|\busa\b/) || /\bU\.?S\.?A?\b/.test(raw)) add('country', ['US']);
  if (has(text, /united kingdom|britain|england|london/) || /\bUK\b/.test(raw)) add('country', ['GB']);
  if (has(text, /india|bengaluru|bangalore|pune|hyderabad/)) add('country', ['IN']);
  if (has(text, /germany|german|berlin/)) add('country', ['DE']);
  if (has(text, /canada|canadian|toronto|vancouver/)) add('country', ['CA']);

  const range = text.match(/(\d{1,4})\s*(?:-|–|to)\s*(\d{1,4})\s*(?:employees|people|staff|person)/);
  if (range) {
    const [low, high] = [Number(range[1]), Number(range[2])];
    add('size', SIZES.filter(size => { const [a, b] = size.split('-').map(Number); return a <= high && b >= low; }));
  }
  if (has(text, /\bsmall (compan|business|firm|startup)|under 50 employees/)) add('size', ['11-50']);
  if (has(text, /mid-?size|mid-?market/)) add('size', ['51-200', '201-500']);
  if (has(text, /\blarge (compan|firm|business)|enterprise compan|over 500 employees/)) add('size', ['501-1000']);
  const revenue = text.match(/\$?\s?(\d+)\s?m(?:illion)?\s*(?:-|–|to)\s*\$?\s?(\d+)\s?m/);
  if (revenue) {
    const [low, high] = [Number(revenue[1]), Number(revenue[2])];
    add('revenue', REVENUES.filter(band => { const [a, b] = band.replace(/\$|M/g, '').split('-').map(Number); return a < high && b > low; }));
  } else if (has(text, /revenue (over|above|of more than) \$?\s?(50|100)\s?m/)) add('revenue', ['$50M-$100M', '$100M-$500M']);
  const series = [...text.matchAll(/series ([abc])/g)].map(match => `Series ${match[1].toUpperCase()}`);
  add('funding', series);
  if (has(text, /\bseed\b/)) add('funding', ['Seed']);
  if (!series.length && has(text, /\b(vc|venture)[- ]backed|\bfunded\b|raised/)) add('funding', ['Seed', 'Series A', 'Series B', 'Series C']);
  const founded = text.match(/(?:founded|started|established)\s+(?:after|since|in or after)\s+(\d{4})/);
  if (founded) add('founded', [String(Math.max(2000, Math.min(2024, Number(founded[1]))))]);

  const wantsPeople = PEOPLE.some(key => filters[key]?.length) || has(text, /\bcontacts?\b|\bpeople\b|\bleads?\b|decision.?makers?|professionals|employees at|who works/);
  const dataType: DataType = wantsPeople ? 'contacts' : 'companies';
  if (!activeKeys(filters).length) {
    return { intent: 'data_query', tools, filters, dataType, message: 'Query processed successfully, but no filters were extracted.' };
  }
  return { intent: 'data_query', tools, filters, dataType };
}

const matchCompany = (company: Company, filters: Filters) =>
  (!filters.industries?.length || filters.industries.includes(company.industry)) &&
  (!filters.country?.length || filters.country.includes(company.country)) &&
  (!filters.size?.length || filters.size.includes(company.size)) &&
  (!filters.revenue?.length || filters.revenue.includes(company.revenue)) &&
  (!filters.funding?.length || filters.funding.includes(company.funding)) &&
  (!filters.founded?.length || company.founded >= Number(filters.founded[0])) &&
  (!filters.intent?.length || filters.intent.some(topic => company.topics.includes(topic)));
const matchContact = (contact: Contact, filters: Filters) =>
  (!filters.jobLevel?.length || filters.jobLevel.includes(contact.level)) &&
  (!filters.jobFunction?.length || filters.jobFunction.includes(contact.fn)) &&
  matchCompany(companyById(contact.companyId), filters);

export type Row = { kind: 'company'; id: string; company: Company; saved: boolean } | { kind: 'contact'; id: string; contact: Contact; company: Company; saved: boolean };
export type Preview = { dataType: DataType; rows: Row[]; total: number; saved: number; netNew: number };
export type View = 'total' | 'new' | 'saved';

export const resolveType = (filters: Filters, requested: DataType): DataType => PEOPLE.some(key => filters[key]?.length) ? 'contacts' : requested;

/** /preview/total: saved rows first, then new, with the three counts. */
export function preview(filters: Filters, requested: DataType, saved: Set<string>): Preview {
  const dataType = resolveType(filters, requested);
  const rows: Row[] = dataType === 'companies'
    ? COMPANIES.filter(company => matchCompany(company, filters)).map(company => ({ kind: 'company', id: company.id, company, saved: saved.has(company.id) }))
    : CONTACTS.filter(contact => matchContact(contact, filters)).map(contact => ({ kind: 'contact', id: contact.id, contact, company: companyById(contact.companyId), saved: saved.has(contact.id) }));
  rows.sort((a, b) => Number(b.saved) - Number(a.saved));
  const savedCount = rows.filter(row => row.saved).length;
  return { dataType, rows, total: rows.length, saved: savedCount, netNew: rows.length - savedCount };
}

export type Relaxation = { id: string; title: string; filters: Filters; count: number };
/** Zero results: try dropping one constraint at a time and offer the ones that return rows. */
export function relaxations(filters: Filters, requested: DataType, saved: Set<string>): Relaxation[] {
  const options: Relaxation[] = [];
  for (const key of activeKeys(filters)) {
    const next = { ...filters }; delete next[key];
    if (!activeKeys(next).length) continue;
    const count = preview(next, requested, saved).total;
    if (count) options.push({ id: `drop-${key}`, title: `Remove ${FILTER_META[key].label}`, filters: next, count });
  }
  if (filters.size?.length) {
    const wider = uniq(filters.size.flatMap(size => { const i = SIZES.indexOf(size); return SIZES.slice(Math.max(0, i - 1), i + 2); }));
    const next = { ...filters, size: wider };
    const count = preview(next, requested, saved).total;
    if (wider.length > filters.size.length && count) options.unshift({ id: 'widen-size', title: `Widen Employee Count to ${wider[0]} – ${wider[wider.length - 1]}`, filters: next, count });
  }
  // Nothing from one change: offer dropping two constraints together.
  if (!options.length) {
    const keys = activeKeys(filters);
    keys.forEach((a, i) => keys.slice(i + 1).forEach(b => {
      const next = { ...filters }; delete next[a]; delete next[b];
      if (!activeKeys(next).length) return;
      const count = preview(next, requested, saved).total;
      if (count) options.push({ id: `drop-${a}-${b}`, title: `Remove ${FILTER_META[a].label} and ${FILTER_META[b].label}`, filters: next, count });
    }));
  }
  return options.sort((a, b) => a.count - b.count).slice(0, 3);
}

/** The filter_object the service returns, grouped the way the API shapes it.
 *  For a people question the people_filters group comes first, since it is what changed. */
export function filterObject(filters: Filters, dataType: DataType) {
  const groups: Record<string, Record<string, string[] | string>> = {};
  for (const key of activeKeys(filters)) {
    const meta = FILTER_META[key];
    (groups[meta.group] ??= {})[meta.apiKey] = key === 'founded' ? filters[key]![0] : filters[key]!;
  }
  const order = dataType === 'contacts' ? ['people_filters', 'company_filters', 'intent_filters'] : ['company_filters', 'intent_filters', 'people_filters'];
  const object: Record<string, unknown> = { data_type: dataType === 'contacts' ? 'people' : 'company' };
  for (const group of order) if (groups[group]) object[group] = groups[group];
  return object;
}

const NL = '\n';
const inline = (value: unknown): string => Array.isArray(value) ? `[${value.map(inline).join(', ')}]`
  : value && typeof value === 'object' ? `{ ${Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${inline(item)}`).join(', ')} }`
  : JSON.stringify(value);
/** JSON that keeps short arrays on one line, so a filter object reads at a glance in a narrow panel. */
export function prettyJson(value: unknown, width = 38): string {
  const walk = (item: unknown, pad: string, prefix: string, comma: string): string[] => {
    const one = `${pad}${prefix}${inline(item)}${comma}`;
    if (!item || typeof item !== 'object' || (Array.isArray(item) && one.length <= width)) return [one];
    const entries: [string, unknown][] = Array.isArray(item) ? item.map(entry => ['', entry]) : Object.entries(item).map(([key, entry]) => [`${JSON.stringify(key)}: `, entry]);
    const [open, close] = Array.isArray(item) ? ['[', ']'] : ['{', '}'];
    return [`${pad}${prefix}${open}`, ...entries.flatMap(([key, entry], index) => walk(entry, `${pad}  `, key, index < entries.length - 1 ? ',' : '')), `${pad}${close}${comma}`];
  };
  return walk(value, '', '', '').join(NL);
}

const q = (value: string) => `'${value.replace(/'/g, "''")}'`;
/** A simplified, read-only rendering of the preview query. Nothing is executed. */
export function sqlPreview(filters: Filters, dataType: DataType, width = 38) {
  const col: Partial<Record<FilterKey, string>> = { industries: 'industry', country: 'country_code', size: 'employee_range', revenue: 'revenue_range', funding: 'last_funding_type', intent: 'intent_topic', jobLevel: 'job_level', jobFunction: 'job_function' };
  const keys = activeKeys(filters);
  const ordered = dataType === 'contacts' ? [...keys.filter(key => PEOPLE.includes(key)), ...keys.filter(key => !PEOPLE.includes(key))] : keys;
  const where = ordered.flatMap((key, index) => {
    const lead = index ? '  AND ' : 'WHERE ';
    if (key === 'founded') return [`${lead}founded >= ${Number(filters.founded![0])}`];
    const values = filters[key]!.map(q);
    const one = `${lead}${col[key]} IN (${values.join(', ')})`;
    return one.length <= width ? [one] : [`${lead}${col[key]} IN (`, ...values.map((value, at) => `    ${value}${at < values.length - 1 ? ',' : ')'}`)];
  });
  const select = dataType === 'contacts' ? ['SELECT full_name, job_title,', '       company_name, email'] : ['SELECT company_name, industry,', '       employee_range, country'];
  return [...select, `FROM ${dataType === 'contacts' ? 'people' : 'companies'}`, ...where, 'ORDER BY is_saved DESC,', '         updated_at DESC', 'LIMIT 20'].join(NL);
}

/** The source's toast after a successful extraction, verbatim in shape. */
export const extractedToast = (filters: Filters) => {
  const keys = activeKeys(filters);
  return `✓ ${keys.length} filter(s) extracted and applied: ${keys.map(key => FILTER_META[key].label).join(', ')}. Click "Apply" button to preview results.`;
};

const cell = (value: string | number) => {
  const text = String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;   // keep spreadsheet formulas inert
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
/** CSV of exactly the exported sample rows. */
export function toCsv(rows: Row[]) {
  const header = rows[0]?.kind === 'contact' ? ['Name', 'Title', 'Company', 'Email', 'Location'] : ['Company', 'Industry', 'Employees', 'Revenue', 'Founded', 'Location'];
  const lines = rows.map(row => row.kind === 'contact'
    ? [row.contact.name, row.contact.title, row.company.name, row.contact.email, `${row.company.city}, ${COUNTRIES[row.company.country]}`]
    : [row.company.name, row.company.industry, row.company.size, row.company.revenue, row.company.founded, `${row.company.city}, ${COUNTRIES[row.company.country]}`]);
  return [header, ...lines].map(line => line.map(cell).join(',')).join('\n');
}
