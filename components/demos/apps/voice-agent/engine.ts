// AI Voice Agent demo engine: deterministic, browser-only sample data.
// It mirrors the source backend (AI-Outbound-BE): prospects move new →
// contacted when a Retell call is initiated, then picked_up or error when the
// call_analyzed webhook arrives; Retell's custom_analysis_data fills the
// appointment, call-back and ebook fields (services/prospect_service.py), and
// an unanswered call gets a retry date for the call-back job
// (jobs/retry_and_call_back_scheduler.py). The business, agent, people and
// numbers are invented. Dates are day offsets from "today" so they never expire.

export type Status = 'new' | 'contacted' | 'picked_up' | 'error';
/** Display labels for the backend status values. `error` is what the backend stores for an unanswered call. */
export const STATUS_LABEL: Record<Status, string> = { new: 'New', contacted: 'Contacted', picked_up: 'Picked up', error: 'No answer' };
export type DayTime = { day: number; minute: number };

/** Retell call_analysis.custom_analysis_data, as the webhook handler reads it. */
export type Analysis = {
  call_summary_info: string;
  appointment_interest: boolean | null;
  appointment_date_time: DayTime | null;
  call_back_request: boolean | null;
  call_back_date: number | null;
  ebook: boolean | null;
  is_subscribe_to_news_letter: boolean | null;
  email: string | null;
};

export type CallStatus = 'ended' | 'voicemail_reached' | 'dial_no_answer';
export const CALL_STATUS_LABEL: Record<CallStatus, string> = { ended: 'Completed', voicemail_reached: 'Voicemail', dial_no_answer: 'No answer' };
export type CallRecord = { id: string; day: number; minute: number; durationSec: number; status: CallStatus; analysis: Analysis | null; optOut?: boolean };

export type Prospect = {
  id: string; name: string; phone: string; business: string; campaign: string;
  status: Status; retryCount: number; doNotCall: boolean;
  isCallBack: boolean | null; callBackDate: number | null; isEbook: boolean | null; isNewsletter: boolean | null; email: string | null;
  appointment: { interest: boolean | null; dateTime: DayTime | null };
  calls: CallRecord[];
};

/** `month` is an offset from the current month; such campaigns are named after that month. */
export type Campaign = { id: string; name: string; month?: number };
export type Records = { campaigns: Campaign[]; prospects: Prospect[] };

export const COMPANY = 'Northgate Business Advisory';
export const AGENT = 'Riley';
export const FROM_NUMBER = '(415) 555-0100';
export const USER = { name: 'Jordan Ellis', email: 'jordan@example.com' };

// ---------------------------------------------------------------- dates
export type Clock = { y: number; m: number; d: number };
export const FIXED_CLOCK: Clock = { y: 2026, m: 11, d: 8 };
export const clockFrom = (date: Date): Clock => ({ y: date.getFullYear(), m: date.getMonth(), d: date.getDate() });
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dateOf = (clock: Clock, day: number) => new Date(clock.y, clock.m, clock.d + day);
const pad = (n: number) => String(n).padStart(2, '0');
export const fmtDay = (clock: Clock, day: number) => { const date = dateOf(clock, day); return `${DAYS[date.getDay()].slice(0, 3)} ${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)}`; };
export const fmtTime = (minute: number) => { const h = Math.floor(minute / 60), m = minute % 60; return `${(h + 11) % 12 + 1}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`; };
/** "10 AM", "2:30 PM": for badges where space is tight. */
export const fmtTimeShort = (minute: number) => { const h = Math.floor(minute / 60), m = minute % 60; return `${(h + 11) % 12 + 1}${m ? `:${pad(m)}` : ''} ${h < 12 ? 'AM' : 'PM'}`; };
export const fmtDayTime = (clock: Clock, at: DayTime) => `${fmtDay(clock, at.day)}, ${fmtTime(at.minute)}`;
export const fmtDayTimeShort = (clock: Clock, at: DayTime) => `${fmtDay(clock, at.day)}, ${fmtTimeShort(at.minute)}`;
/** "10 Dec" */
export const fmtDate = (clock: Clock, day: number) => { const date = dateOf(clock, day); return `${date.getDate()} ${MONTHS[date.getMonth()].slice(0, 3)}`; };
/** today, tomorrow, Mon…Sun within the week, else "14 Dec": for badges. */
export const relShort = (clock: Clock, day: number) => day === 0 ? 'today' : day === 1 ? 'tomorrow' : day > 1 && day < 7 ? DAYS[dateOf(clock, day).getDay()].slice(0, 3) : fmtDate(clock, day);
export const relDay = (clock: Clock, day: number) => day === 0 ? 'today' : day === 1 ? 'tomorrow' : day === -1 ? 'yesterday' : day > 1 && day < 7 ? DAYS[dateOf(clock, day).getDay()] : fmtDay(clock, day);
export const fmtDuration = (sec: number) => { const total = Math.round(sec); return `${Math.floor(total / 60)}:${pad(total % 60)}`; };
const weekend = (clock: Clock, day: number) => { const weekday = dateOf(clock, day).getDay(); return weekday === 0 || weekday === 6; };
/** Day offset of the nth weekday after `from`. */
export function businessDay(clock: Clock, n: number, from = 0) {
  let day = from, left = n;
  while (left > 0) { day++; if (!weekend(clock, day)) left--; }
  return day;
}
const nextMonday = (clock: Clock) => { let day = 1; while (dateOf(clock, day).getDay() !== 1) day++; return day; };
export const campaignName = (campaign: Campaign, clock: Clock) => campaign.month === undefined ? campaign.name : `${MONTHS[(clock.m + campaign.month + 120) % 12]} ${campaign.name}`;

// ---------------------------------------------------------------- sample people and businesses
function rng(seed: number) {
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const shuffle = <T,>(list: T[], rand: () => number) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };
const FIRST = ['Grace', 'Owen', 'Nadia', 'Felix', 'Rosa', 'Deepak', 'Irene', 'Hamza', 'Carmen', 'Jonah', 'Kavya', 'Leo', 'Paula', 'Victor', 'Wendy', 'Yusuf', 'Tara', 'Ben', 'Elena', 'Quinn', 'Zoe', 'Sam', 'Ivy', 'Marco', 'Helen', 'Arjun', 'Bea', 'Callum', 'Dina', 'Erik', 'Farah', 'Gil', 'Hana', 'Isaac', 'June', 'Kofi', 'Lena', 'Mateo', 'Nora', 'Omar', 'Pia', 'Rafael', 'Sienna', 'Theo', 'Uma', 'Wes'];
const LAST = ['Alvarez', 'Brooks', 'Chen', 'Dubois', 'Evans', 'Fischer', 'Gupta', 'Hughes', 'Ito', 'Jensen', 'Kowalski', 'Laurent', 'Murphy', 'Novak', 'Okafor', 'Patel', 'Reyes', 'Silva', 'Tanaka', 'Walsh', 'Abbott', 'Bauer', 'Castillo', 'Doyle', 'Erikson', 'Farrell', 'Grant', 'Haddad', 'Iqbal', 'Keane', 'Lindqvist', 'Moreau', 'Nakamura', 'Ortiz', 'Price', 'Quinlan', 'Rossi', 'Sato', 'Turner', 'Varga'];
const PLACE = ['Harbor', 'Cedar Lane', 'Summit', 'Northside', 'Bluebird', 'Greenway', 'Ironwood', 'Copperleaf', 'Fairview', 'Lakeshore', 'Pinecrest', 'Atlas', 'Maple Street', 'Sterling', 'Oakridge', 'Brightwater', 'Meadowbrook', 'Silver Fern', 'Keystone', 'Driftwood', 'Hillside', 'Northwind', 'Granite Peak', 'Sunset', 'Riverbend', 'Clearview', 'Evergreen', 'Willow Creek', 'Beacon', 'Foxglove', 'Quarry Road', 'Tidewater', 'Morningside', 'Westbrook', 'Juniper', 'Bayview', 'Old Mill', 'Kestrel', 'Larkspur', 'Cobalt', 'Red Barn', 'Two Rivers', 'Elm Street', 'Highland', 'Lantern'];
/** Trades that read naturally as a family firm ("Kowalski & Sons Roofing"). */
const FAMILY_TRADES = ['Roofing', 'Plumbing', 'Auto Repair', 'Electrical', 'Landscaping', 'Removals', 'Cabinetry', 'Tile & Stone', 'Fencing', 'Flooring', 'Butchers', 'Bakery', 'Hardware', 'Scaffolding', 'Glass & Glazing', 'Machine Works', 'Heating & Air', 'Builders'];
const OTHER_TRADES = ['Dental', 'Veterinary Clinic', 'Physiotherapy', 'Café', 'Pet Grooming', 'Self Storage', 'Optometry', 'Pool Care', 'Childcare', 'Catering', 'Chiropractic', 'Fitness Studio', 'Signworks', 'Bookkeeping', 'Window Cleaning', 'Tree Care', 'Pizzeria', 'IT Support', 'Interiors', 'Brewing Co.', 'Pharmacy', 'Car Wash', 'Dry Cleaners', 'Bridal', 'Garden Centre', 'Music School', 'Martial Arts', 'Upholstery', 'Pest Control', 'Laundromat', 'Tailors', 'Print Co.', 'Coffee Roasters', 'Picture Framing', 'Bike Repairs', 'Deli', 'Yoga Studio', 'Hair Salon', 'Barbers', 'Bookshop', 'Driving School', 'Photography', 'Event Hire', 'Marine Supply', 'Courier', 'Auto Glass', 'Wine Bar', 'Packaging', 'Solar'];
const AREA = ['415', '312', '646', '737', '503', '617', '206', '720', '404', '512'];
/** (area) 555-01xx: numbers reserved for fiction. */
const phone = (area: string, n: number) => `(${area}) 555-${String(n).padStart(4, '0')}`;
/** History numbers: 555-0101…0189 in a scattered order, a different area code each time a number repeats. */
const historyPhone = (i: number) => {
  const cycle = Math.floor(i / 89), area = AREA[(i * 7 + cycle * 3) % AREA.length], number = phone(area, 101 + (i * 53 + 17) % 89);
  return ['(415) 555-0143', '(415) 555-0187', '(312) 555-0119', '(646) 555-0161', '(737) 555-0175'].includes(number) ? phone(area, 190 + cycle) : number;
};
export const emailFor = (name: string) => `${name.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/\s+/g, '.')}@example.com`;

// ---------------------------------------------------------------- outcomes and summaries
type Outcome = 'booked' | 'callback' | 'ebook' | 'declined' | 'voicemail' | 'no_answer';
type Talk = Exclude<Outcome, 'voicemail' | 'no_answer'>;
const SUMMARY: Record<Talk, ((business: string) => string)[]> = {
  booked: [
    business => `Owner of ${business} is open to a valuation; advisory meeting booked.`,
    () => 'Thinking about retiring in two or three years; booked a meeting with an advisor.',
    business => `Wants a benchmark value for ${business} before expanding; meeting booked.`,
    () => 'Co-owner keen on a succession plan; booked an advisory meeting.',
  ],
  callback: [
    () => 'Busy with customers at the time; asked for a call back.',
    () => 'Driving when called; asked to be called back later in the week.',
    business => `Wants to talk it over with the other owner of ${business} first; call back requested.`,
    () => 'Between appointments; asked for a call back next week.',
  ],
  ebook: [
    () => 'Selling is a few years off; requested the exit-planning guide.',
    business => `Early in planning for ${business}; asked for the guide and the newsletter.`,
    () => 'Not ready to talk numbers yet; happy to read the exit-planning guide first.',
    () => 'Curious about valuations; asked for the guide by email.',
  ],
  declined: [
    () => 'Not planning a sale; asked not to be contacted again.',
    business => `Says ${business} is a family business and not for sale; declined politely.`,
    () => 'Already working with an accountant on succession; not interested.',
    () => 'Asked to be removed from the call list.',
  ],
};
/** Declined variants 0 and 3 are opt-outs: the prospect asked not to be called again. */
const OPT_OUT = [true, false, false, true];
const DURATION: Record<Talk, [number, number]> = { booked: [150, 330], callback: [32, 85], ebook: [70, 170], declined: [18, 58] };

function analysisFor(outcome: Talk, variant: number, day: number, prospect: Prospect, rand: () => number, clock: Clock): Analysis {
  const booked = outcome === 'booked', ebook = outcome === 'ebook' || (booked && rand() > .55);
  return {
    call_summary_info: SUMMARY[outcome][variant](prospect.business),
    appointment_interest: booked ? true : outcome === 'callback' ? null : false,
    appointment_date_time: booked ? { day: businessDay(clock, 2 + Math.floor(rand() * 3), day), minute: [570, 600, 660, 840, 900, 930][Math.floor(rand() * 6)] } : null,
    call_back_request: outcome === 'callback',
    call_back_date: outcome === 'callback' ? businessDay(clock, 2 + Math.floor(rand() * 3), day) : null,
    ebook: ebook ? true : outcome === 'declined' ? false : null,
    is_subscribe_to_news_letter: outcome === 'ebook' ? variant === 1 || rand() > .5 : false,
    email: booked || ebook ? emailFor(prospect.name) : null,
  };
}

/** update_prospect_call_info, condensed: a finished call updates the prospect record. */
export function recordCall(prospect: Prospect, call: CallRecord): Prospect {
  const analysis = call.analysis;
  const keepAppointment = prospect.appointment.interest === true;
  const request = analysis ? analysis.call_back_request : null;
  const newDate = request === true ? analysis?.call_back_date ?? call.day + 1 : request === null ? call.day + 1 : null;
  const updateCallback = prospect.isCallBack == null || prospect.isCallBack === false || request === true;
  return {
    ...prospect,
    status: call.status === 'ended' ? 'picked_up' : 'error',
    doNotCall: prospect.doNotCall || !!call.optOut,
    email: analysis?.email ?? prospect.email,
    appointment: keepAppointment ? prospect.appointment : { interest: analysis?.appointment_interest ?? null, dateTime: analysis?.appointment_date_time ?? null },
    isCallBack: updateCallback ? request : prospect.isCallBack,
    callBackDate: updateCallback ? newDate : prospect.callBackDate,
    isEbook: prospect.isEbook ? true : analysis?.ebook ?? null,
    isNewsletter: prospect.isNewsletter ? true : analysis?.is_subscribe_to_news_letter ?? null,
    calls: [...prospect.calls, call],
  };
}

const QUEUE: Pick<Prospect, 'id' | 'name' | 'business' | 'phone' | 'campaign'>[] = [
  { id: 'p-dana', name: 'Dana Whitfield', business: 'Whitfield Joinery', phone: phone('415', 143), campaign: 'c-dec' },
  { id: 'p-marcus', name: 'Marcus Lee', business: 'Lee & Sons Plumbing', phone: phone('415', 187), campaign: 'c-dec' },
  { id: 'p-priya', name: 'Priya Nair', business: 'Nair Dental Studio', phone: phone('312', 119), campaign: 'c-dec' },
  { id: 'p-tom', name: 'Tom Becker', business: 'Becker Auto Repair', phone: phone('646', 161), campaign: 'c-dec' },
  { id: 'p-alicia', name: 'Alicia Romero', business: 'Romero Floral Design', phone: phone('737', 175), campaign: 'c-dec' },
];
const blank = { status: 'new' as Status, retryCount: 0, doNotCall: false, isCallBack: null, callBackDate: null, isEbook: null, isNewsletter: null, email: null, appointment: { interest: null, dateTime: null }, calls: [] };

/** First day of sample history. Chart periods only offer months that start on or after it. */
export const HISTORY_START = -84;

/** About 190 sample owners across four earlier campaigns, each called one to four times. */
export function initialRecords(clock: Clock = FIXED_CLOCK): Records {
  const rand = rng(11);
  const pick = <T,>(weights: [T, number][]) => { let r = rand() * weights.reduce((s, [, w]) => s + w, 0); for (const [o, w] of weights) { if ((r -= w) <= 0) return o; } return weights[0][0]; };
  const monthStart = (offset: number) => Math.round((new Date(clock.y, clock.m + offset, 1).getTime() - new Date(clock.y, clock.m, clock.d).getTime()) / 86400000);
  const span = (offset: number): [number, number] => [Math.max(HISTORY_START, monthStart(offset)), Math.min(-1, monthStart(offset + 1) - 1)];
  const lastMonth = span(-1), monthBefore = span(-2);
  const campaigns: (Campaign & { size: number; range: [number, number] })[] = [
    { id: 'c-nov', name: 'valuation follow-ups', month: -1, size: 55, range: lastMonth[0] <= lastMonth[1] ? lastMonth : [-30, -2] },
    { id: 'c-ref', name: 'Local referrals', size: 45, range: [-30, -1] },
    { id: 'c-oct', name: 'owner outreach', month: -2, size: 45, range: monthBefore[0] <= monthBefore[1] ? monthBefore : [-60, -31] },
    { id: 'c-q4', name: 'Exit-planning list', size: 45, range: [HISTORY_START, -45] },
  ];
  const names = new Set(QUEUE.map(p => p.name)), businesses = new Set(QUEUE.map(p => p.business));
  const history: Prospect[] = [];
  let index = 0;
  for (const campaign of campaigns) {
    const trades = shuffle([...FAMILY_TRADES, ...OTHER_TRADES], rand).slice(0, campaign.size);
    trades.forEach((trade, k) => {
      let name = '';
      do name = `${FIRST[Math.floor(rand() * FIRST.length)]} ${LAST[Math.floor(rand() * LAST.length)]}`; while (names.has(name));
      names.add(name);
      const surname = name.split(' ')[1];
      let business = '';
      for (let tries = 0; !business || businesses.has(business); tries++) {
        const style = rand();
        business = FAMILY_TRADES.includes(trade) && style < .3 && tries < 3 ? `${surname} & ${rand() < .75 ? 'Sons' : 'Daughters'} ${trade}`
          : style < .55 && tries < 3 ? `${surname} ${trade}`
          : style < .63 && tries < 3 ? `${surname} & ${LAST[Math.floor(rand() * LAST.length)]} ${trade}`
          : `${PLACE[Math.floor(rand() * PLACE.length)]} ${trade}`;
      }
      businesses.add(business);
      let prospect: Prospect = { ...blank, id: `p-h${index}`, name, business, phone: historyPhone(index), campaign: campaign.id };
      index++;
      // First call: a weekday in the campaign's range (the first prospect of the oldest list opens the history).
      const within = () => campaign.range[0] + Math.floor(rand() * (campaign.range[1] - campaign.range[0] + 1));
      let day = campaign.id === 'c-q4' && k === 0 ? HISTORY_START : within();
      for (let tries = 0; tries < 6 && weekend(clock, day) && day !== HISTORY_START; tries++) day = within();
      let outcome: Outcome = pick<Outcome>([['booked', 12], ['callback', 14], ['ebook', 14], ['declined', 18], ['voicemail', 24], ['no_answer', 18]]);
      let attempt = 1;
      for (; day <= -1 && attempt <= 4; attempt++) {
        const talk = outcome !== 'voicemail' && outcome !== 'no_answer';
        const variant = Math.floor(rand() * 4);
        const analysis = talk ? analysisFor(outcome as Talk, variant, day, prospect, rand, clock) : null;
        const [low, high] = talk ? DURATION[outcome as Talk] : [12, 40];
        const call: CallRecord = {
          id: `call_h${prospect.id.slice(3)}_${attempt}`, day, minute: 540 + Math.floor(rand() * 470), status: outcome === 'voicemail' ? 'voicemail_reached' : outcome === 'no_answer' ? 'dial_no_answer' : 'ended',
          durationSec: outcome === 'no_answer' ? 0 : low + Math.floor(rand() * (high - low)), analysis, optOut: outcome === 'declined' && OPT_OUT[variant],
        };
        prospect = recordCall({ ...prospect, retryCount: prospect.retryCount + 1 }, call);
        // The call-back job dials unanswered prospects the next business day; requested call-backs on their date.
        if (!talk) day = businessDay(clock, 1, day);
        else if (outcome === 'callback' && analysis?.call_back_date != null) day = analysis.call_back_date;
        else break;
        outcome = talk ? pick<Outcome>([['booked', 35], ['ebook', 25], ['declined', 25], ['voicemail', 15]]) : pick<Outcome>([['booked', 16], ['callback', 12], ['ebook', 16], ['declined', 16], ['voicemail', 22], ['no_answer', 18]]);
      }
      // Unanswered: the retry is due on the next business day, unless the retries ran out.
      if (prospect.status === 'error') prospect = { ...prospect, callBackDate: day >= 0 && attempt <= 4 ? day : null };
      history.push(prospect);
    });
  }
  const last = (p: Prospect) => { const call = p.calls[p.calls.length - 1]; return call ? call.day * 1440 + call.minute : 0; };
  history.sort((a, b) => last(b) - last(a));
  return {
    campaigns: [{ id: 'c-dec', name: 'owner outreach', month: 0 }, ...campaigns.map(({ id, name, month }) => ({ id, name, month }))],
    prospects: [...QUEUE.map(item => ({ ...blank, ...item })), ...history],
  };
}

/** Sample contact list the Campaigns page can "import" (the source parses a CSV of name and phoneNumber). */
const IMPORT_POOL = [['Hugo Martins', 'Martins Bike Repairs'], ['Sofia Rossi', 'Rossi Deli'], ['Kenji Watanabe', 'Watanabe Framing'], ['Amara Obi', 'Obi Bookkeeping'], ['Lars Holm', 'Holm Boatworks'], ['Mei Lin', 'Lin Tea House']];
export function importSample(records: Records, campaign: string): { records: Records; added: number } {
  const used = new Set(records.prospects.map(p => p.name));
  const fresh = IMPORT_POOL.filter(([name]) => !used.has(name)).slice(0, 3);
  const added: Prospect[] = fresh.map(([name, business], i) => ({ ...blank, id: `p-i${used.size + i}`, name, business, phone: phone(AREA[(used.size + i) % AREA.length], 193 + IMPORT_POOL.findIndex(([n]) => n === name)), campaign }));
  return { records: { ...records, prospects: [...added, ...records.prospects] }, added: added.length };
}
export const importLeft = (records: Records) => IMPORT_POOL.filter(([name]) => !records.prospects.some(p => p.name === name)).length;

// ---------------------------------------------------------------- call scripts
export type Tag = 'objection' | 'handled' | 'booked' | 'callback' | 'optout' | 'ebook';
export type Line = { who: 'agent' | 'prospect' | 'system'; text: string; tag?: Tag };
export type CallScript = { kind: 'connected' | 'no_answer'; ringMs: number; lines: Line[]; analysis: Analysis | null; status: CallStatus; durationSec: number; optOut: boolean };

const intro = (first: string): Line => ({ who: 'agent', text: `Hi ${first}, this is ${AGENT}, an AI assistant calling for ${COMPANY}.` });

/** Builds the call a prospect gets. The five queued owners have fixed outcomes; anyone else gets one by a stable hash. */
export function scriptFor(prospect: Prospect, clock: Clock): CallScript {
  const first = prospect.name.split(' ')[0];
  const email = emailFor(prospect.name);
  const fixed: Record<string, Outcome> = { 'p-dana': 'booked', 'p-marcus': 'voicemail', 'p-priya': 'callback', 'p-tom': 'declined', 'p-alicia': 'ebook' };
  const cycle: Outcome[] = ['booked', 'voicemail', 'callback', 'ebook', 'declined', 'no_answer'];
  const hash = [...prospect.id].reduce((sum, ch) => sum + ch.charCodeAt(0), prospect.calls.length);
  const outcome = fixed[prospect.id] && !prospect.calls.length ? fixed[prospect.id] : cycle[hash % cycle.length];
  const variant = fixed[prospect.id] ? 0 : hash % 4;
  const base = { ringMs: 1600, status: 'ended' as const, kind: 'connected' as const, optOut: false };
  const analysis = (extra: Partial<Analysis>): Analysis => ({ call_summary_info: '', appointment_interest: null, appointment_date_time: null, call_back_request: false, call_back_date: null, ebook: null, is_subscribe_to_news_letter: false, email: null, ...extra });

  if (outcome === 'voicemail' || outcome === 'no_answer') return {
    kind: 'no_answer', ringMs: outcome === 'voicemail' ? 3200 : 3800, analysis: null, optOut: false,
    status: outcome === 'voicemail' ? 'voicemail_reached' : 'dial_no_answer', durationSec: outcome === 'voicemail' ? 14 + hash % 24 : 0,
    lines: [{ who: 'system', text: outcome === 'voicemail' ? 'Voicemail answered · the agent hung up' : 'No answer after 30 seconds' }],
  };
  if (outcome === 'booked') {
    const a = businessDay(clock, 2), b = businessDay(clock, 3);
    const slotA: DayTime = { day: a, minute: 600 }, slotB: DayTime = { day: b, minute: 840 };
    const when = (at: DayTime) => `${relDay(clock, at.day).replace(/^./, c => c.toUpperCase())} at ${fmtTime(at.minute)}`;
    const summary = prospect.id === 'p-dana' ? 'Owner, not selling yet. Agreed to a free valuation and booked an advisory meeting; asked for the exit-planning guide.' : SUMMARY.booked[variant](prospect.business);
    return { ...base, durationSec: 164, analysis: analysis({ call_summary_info: summary, appointment_interest: true, appointment_date_time: slotA, ebook: true, email }), lines: [
      intro(first),
      { who: 'prospect', text: "Speaking. I'm not looking to sell, though.", tag: 'objection' },
      { who: 'agent', text: 'Understood. A free valuation just gives you a benchmark for planning, with no obligation.', tag: 'handled' },
      { who: 'prospect', text: 'Useful, actually. When are you free?' },
      { who: 'system', text: 'Calendar · checking advisor availability' },
      { who: 'agent', text: `An advisor can meet ${when(slotA)} or ${when(slotB)}.` },
      { who: 'prospect', text: `${relDay(clock, slotA.day).replace(/^./, c => c.toUpperCase())} at 10 works.` },
      { who: 'system', text: `Advisory meeting booked for ${fmtDayTime(clock, slotA)}`, tag: 'booked' },
      { who: 'agent', text: "You're booked. I'll email the invite and our exit-planning guide.", tag: 'ebook' },
    ] };
  }
  if (outcome === 'callback') {
    const day = nextMonday(clock);
    return { ...base, durationSec: 48, analysis: analysis({ call_summary_info: `Busy at the time of the call; asked for a call back on ${fmtDay(clock, day)}.`, call_back_request: true, call_back_date: day }), lines: [
      intro(first),
      { who: 'prospect', text: "Sorry, I'm in the middle of something right now." },
      { who: 'agent', text: `No problem. When is a better time for a quick call about ${prospect.business}?` },
      { who: 'prospect', text: 'Monday morning works.' },
      { who: 'agent', text: `I'll call you back on Monday. Thanks, ${first}.`, tag: 'callback' },
    ] };
  }
  if (outcome === 'ebook') return { ...base, durationSec: 96, analysis: analysis({ call_summary_info: prospect.id === 'p-alicia' ? 'Selling is a few years off. Requested the exit-planning guide and the newsletter.' : SUMMARY.ebook[variant](prospect.business), ebook: true, is_subscribe_to_news_letter: true, email, appointment_interest: false }), lines: [
    intro(first),
    { who: 'prospect', text: "I'm the owner. Selling is a few years off for me, though." },
    { who: 'agent', text: 'A good time to start planning. Can I email you our free exit-planning guide?' },
    { who: 'prospect', text: `Yes please, to ${email}. Add me to your newsletter too.`, tag: 'ebook' },
    { who: 'agent', text: `Done, both are on their way. Thanks, ${first}.` },
  ] };
  return { ...base, durationSec: 37, optOut: true, analysis: analysis({ call_summary_info: SUMMARY.declined[0](prospect.business), appointment_interest: false, ebook: false }), lines: [
    intro(first),
    { who: 'prospect', text: "I've no plans to sell, and please don't call again.", tag: 'optout' },
    { who: 'agent', text: `Understood. We won't contact you again. Have a good day, ${first}.` },
  ] };
}

// ---------------------------------------------------------------- post-call outcome
export type ChipKey = 'meeting' | 'callback' | 'ebook' | 'newsletter' | 'email' | 'optout';
/** The outcome fields worth showing: false and null values are left out. */
export function chipKeys(analysis: Analysis | null, optOut: boolean): ChipKey[] {
  if (!analysis) return [];
  const keys: ChipKey[] = [];
  if (analysis.appointment_interest && analysis.appointment_date_time) keys.push('meeting');
  if (analysis.call_back_request && analysis.call_back_date !== null) keys.push('callback');
  if (analysis.ebook) keys.push('ebook');
  if (analysis.is_subscribe_to_news_letter) keys.push('newsletter');
  if (analysis.email) keys.push('email');
  if (optOut) keys.push('optout');
  return keys;
}

// ---------------------------------------------------------------- call timeline
/** About 3.8 words a second: slow enough to read along. Reduced motion shows each line whole on the same cadence. */
export const WORD_MS = 260;
const LINE_GAP = 520, SYSTEM_MS = 1200, BOOKED_MS = 2000, ANALYZE_MS = 1500, ITEM_MS = 450;

export type Timeline = { connectAt: number; lines: { start: number; end: number; words: string[] }[]; endAt: number; analyzedAt: number; items: number; doneAt: number };
export function timeline(script: CallScript): Timeline {
  let t = script.ringMs;
  const lines = script.lines.map(line => {
    const words = line.text.split(' ');
    const start = t, end = start + (line.who === 'system' ? 0 : words.length * WORD_MS);
    t = end + (line.who !== 'system' ? LINE_GAP : line.tag === 'booked' ? BOOKED_MS : SYSTEM_MS);
    return { start, end, words };
  });
  const endAt = t;
  const analyzedAt = endAt + ANALYZE_MS;
  const items = script.analysis ? 1 + chipKeys(script.analysis, script.optOut).length : 1;
  return { connectAt: script.kind === 'connected' ? script.ringMs : Infinity, lines, endAt, analyzedAt, items, doneAt: analyzedAt + items * ITEM_MS + 300 };
}

export type CallView = { phase: 'ringing' | 'connected' | 'ended' | 'analyzing' | 'analyzed'; lines: { line: Line; text: string; done: boolean }[]; speaking: Line['who'] | null; revealed: number; seconds: number };
/** What the live panel shows `elapsed` ms into a call: a pure function, so pause and replay are free. */
export function callView(script: CallScript, plan: Timeline, elapsed: number, whole = false): CallView {
  const lines: CallView['lines'] = [];
  let speaking: CallView['speaking'] = null;
  plan.lines.forEach((slot, i) => {
    if (elapsed < slot.start) return;
    const line = script.lines[i];
    const shown = line.who === 'system' || whole ? slot.words.length : Math.min(slot.words.length, Math.floor((elapsed - slot.start) / WORD_MS) + 1);
    if (elapsed < slot.end) speaking = line.who;
    lines.push({ line, text: slot.words.slice(0, shown).join(' '), done: shown >= slot.words.length });
  });
  const phase = elapsed < script.ringMs ? 'ringing' : elapsed < plan.endAt && script.kind === 'connected' ? 'connected' : elapsed < plan.analyzedAt ? 'ended' : elapsed < plan.doneAt ? 'analyzing' : 'analyzed';
  const talk = plan.endAt - plan.connectAt;
  const seconds = script.kind === 'connected' && elapsed >= plan.connectAt ? Math.min(script.durationSec, (Math.min(elapsed, plan.endAt) - plan.connectAt) / talk * script.durationSec) : 0;
  const revealed = elapsed >= plan.analyzedAt ? Math.min(plan.items, Math.floor((elapsed - plan.analyzedAt) / ITEM_MS) + 1) : 0;
  return { phase, lines, speaking, revealed, seconds };
}

// ---------------------------------------------------------------- metrics and chart
export type Metrics = { calls: number; connected: number; booked: number; callbacks: number; ebooks: number; conversion: number };
/** The Home page cards (stats_service.py): totals over every prospect record. */
export function metrics(records: Records): Metrics {
  const calls = records.prospects.flatMap(p => p.calls);
  const connected = calls.filter(c => c.status === 'ended').length;
  return {
    calls: calls.length, connected,
    booked: records.prospects.filter(p => p.appointment.interest === true).length,
    callbacks: records.prospects.filter(p => p.callBackDate !== null).length,
    ebooks: records.prospects.filter(p => p.isEbook === true).length,
    conversion: calls.length ? connected / calls.length * 100 : 0,
  };
}

export const SERIES = [
  { key: 'calls', name: 'Calls Made', color: '#3B82F6' },
  { key: 'connected', name: 'Calls Connected', color: '#10B981' },
  { key: 'booked', name: 'Appointments Booked', color: '#8B5CF6' },
  { key: 'callbacks', name: 'Call-backs Scheduled', color: '#F59E0B' },
  { key: 'ebooks', name: 'Ebooks Sent', color: '#EC4899' },
] as const;
export type SeriesKey = typeof SERIES[number]['key'];
export type DayStats = Record<SeriesKey, number> | null;

export type Period = { key: string; label: string; start: number; days: number };
/** "Last 30 days" plus the calendar months the sample history covers, as day-offset ranges from today. */
export function periods(clock: Clock): Period[] {
  const months = Array.from({ length: 6 }, (_, i) => {
    const first = new Date(clock.y, clock.m - i, 1);
    const start = Math.round((first.getTime() - new Date(clock.y, clock.m, clock.d).getTime()) / 86400000);
    return { key: `${first.getFullYear()}-${first.getMonth()}`, label: `${MONTHS[first.getMonth()]} ${first.getFullYear()}`, start, days: new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate() };
  }).filter((month, i) => i === 0 ? clock.d > 1 : month.start >= HISTORY_START);
  return [{ key: 'last30', label: 'Last 30 days', start: -29, days: 30 }, ...months];
}
/** Daily stats for a range of days, from the same call records. Future days, and today until a call is made, are null. */
export function daily(records: Records, period: Period): DayStats[] {
  const out: DayStats[] = Array.from({ length: period.days }, (_, i) => period.start + i > 0 ? null : { calls: 0, connected: 0, booked: 0, callbacks: 0, ebooks: 0 });
  for (const call of records.prospects.flatMap(p => p.calls)) {
    const slot = out[call.day - period.start];
    if (!slot) continue;
    slot.calls++;
    if (call.status === 'ended') slot.connected++;
    if (call.analysis?.appointment_interest) slot.booked++;
    if (!call.analysis || call.analysis.call_back_request) slot.callbacks++;
    if (call.analysis?.ebook) slot.ebooks++;
  }
  const today = -period.start;
  if (today >= 0 && today < out.length && !out[today]?.calls) out[today] = null;
  return out;
}

/** Prospects the dialer will call in a campaign: everyone not yet contacted. */
export const queueFor = (records: Records, campaign: string) => records.prospects.filter(p => p.campaign === campaign && p.status === 'new' && !p.doNotCall).map(p => p.id);

export type Filter = 'all' | 'booked' | 'callback' | 'noanswer' | 'declined';
export const FILTERS: { key: Filter; label: string }[] = [{ key: 'all', label: 'All calls' }, { key: 'booked', label: 'Booked' }, { key: 'callback', label: 'Call-back' }, { key: 'noanswer', label: 'No answer' }, { key: 'declined', label: 'Declined' }];
export const callMatches = (call: CallRecord, filter: Filter) => filter === 'all' ? true : filter === 'booked' ? !!call.analysis?.appointment_interest : filter === 'callback' ? !!call.analysis?.call_back_request : filter === 'noanswer' ? call.status !== 'ended' : call.status === 'ended' && call.analysis?.appointment_interest === false && !call.analysis.ebook;
