// Growstack demo sample data. Every company and person here is invented; the
// field names and value sets follow the shape the Python service filters on
// (industry, country, employee range, revenue range, founding year, funding
// round, intent topic; job level and job function for people).

export type Company = {
  id: string; name: string; industry: string; country: string; city: string; size: string;
  revenue: string; founded: number; funding: string; topics: string[];
};
export type Contact = {
  id: string; name: string; title: string; level: string; fn: string; companyId: string; email: string;
};

export const COUNTRIES: Record<string, string> = { US: 'United States', GB: 'United Kingdom', IN: 'India', DE: 'Germany', CA: 'Canada' };
export const INDUSTRIES = ['Software Development', 'IT Services and IT Consulting', 'Marketing Services', 'Advertising Services', 'Real Estate', 'Hospitals and Health Care', 'Financial Services', 'Retail'];
export const SIZES = ['11-50', '51-200', '201-500', '501-1000'];
export const REVENUES = ['$1M-$10M', '$10M-$50M', '$50M-$100M', '$100M-$500M'];
export const FUNDING = ['Seed', 'Series A', 'Series B', 'Series C', 'Private Equity'];
export const TOPICS = ['Cloud Computing', 'Data Security', 'CRM Software', 'Marketing Automation', 'Sales Enablement', 'Property Management Software'];
export const LEVELS = ['C-Level', 'VP', 'Director', 'Manager'];
export const FUNCTIONS = ['Marketing', 'Sales', 'Engineering', 'Human Resources', 'Finance', 'Operations'];

const IND = ['Software Development', 'IT Services and IT Consulting', 'Marketing Services', 'Advertising Services', 'Real Estate', 'Hospitals and Health Care', 'Financial Services', 'Retail'];
const TOP = TOPICS;

// name | industry index | country | city | size | revenue index | founded | funding index (- for none) | topic indexes
const RAW = [
  'Cobaltline|0|US|Austin, TX|51-200|1|2016|2|0,1',
  'Brightwire Labs|0|US|Denver, CO|51-200|1|2018|1|4,2',
  'Quillstack|0|US|Seattle, WA|51-200|0|2019|1|0',
  'Harborview Systems|1|US|Boston, MA|51-200|1|2012|4|1',
  'Tidepool Analytics|0|US|Chicago, IL|51-200|1|2017|2|3',
  'Northpeak Cloud|1|US|Raleigh, NC|51-200|1|2014|3|0',
  'Fernway Software|0|US|Portland, OR|51-200|0|2020|0|2',
  'Ironleaf Data|0|US|San Jose, CA|51-200|1|2015|2|1,0',
  'Copperhill Apps|0|US|Atlanta, GA|51-200|0|2019|1|4',
  'Vantafold|0|US|San Francisco, CA|201-500|2|2011|3|0,2',
  'Pebblerock Dev|0|US|Miami, FL|11-50|0|2021|0|',
  'Signalcraft|1|US|New York, NY|501-1000|3|2008|4|1',
  'Bright Meadow Media|2|US|Nashville, TN|51-200|1|2013|-|3',
  'Redkite Agency|3|US|Los Angeles, CA|51-200|1|2010|-|3,2',
  'Ampersand & Oak|2|US|Brooklyn, NY|51-200|0|2016|-|3',
  'Clearcoast Growth|2|US|San Diego, CA|51-200|1|2015|0|4',
  'Paperplane Studio|3|US|Minneapolis, MN|11-50|0|2020|-|3',
  'Stonegate Property Group|4|US|Dallas, TX|201-500|2|2006|4|5',
  'Elmwood Realty Partners|4|US|Phoenix, AZ|51-200|1|2011|-|5',
  'Bayline Residential|4|US|Tampa, FL|51-200|1|2014|-|5,2',
  'Keystone Commons|4|US|Philadelphia, PA|11-50|0|2018|-|5',
  'Wellbridge Clinics|5|US|Columbus, OH|201-500|2|2009|4|1',
  'Sunvale Health|5|US|Salt Lake City, UT|51-200|1|2016|2|1,0',
  'Ledgerly Finance|6|US|Charlotte, NC|51-200|1|2017|1|1,2',
  'Mintpath Capital|6|US|New York, NY|11-50|0|2021|0|',
  'Corner & Crate|7|US|Kansas City, MO|201-500|2|2012|-|3',
  'Driftwood Outfitters|7|US|Boise, ID|51-200|1|2015|-|3,2',
  'Thamesbyte|0|GB|London|51-200|1|2017|2|0',
  'Mossgrove Digital|2|GB|Manchester|51-200|0|2014|-|3',
  'Kestrel Lane Homes|4|GB|Bristol|51-200|1|2010|-|5',
  'Fairmarsh Software|0|GB|Edinburgh|201-500|2|2012|3|1',
  'Saffronlane Tech|0|IN|Bengaluru|51-200|0|2018|1|0,4',
  'Indigo Harbor IT|1|IN|Pune|201-500|1|2011|4|0',
  'Marigold Health Systems|5|IN|Hyderabad|51-200|0|2016|1|1',
  'Lindenwerk Software|0|DE|Berlin|51-200|1|2015|2|1',
  'Rheinfeld Immobilien|4|DE|Cologne|51-200|1|2009|-|5',
  'Maplecrest Analytics|0|CA|Toronto|51-200|1|2017|1|0,3',
  'Northshore Media Co.|2|CA|Vancouver|11-50|0|2019|-|3',
];

export const COMPANIES: Company[] = RAW.map((line, index) => {
  const [name, ind, country, city, size, rev, founded, fund, topics] = line.split('|');
  return {
    id: `c${index}`, name, industry: IND[Number(ind)], country, city, size, revenue: REVENUES[Number(rev)], founded: Number(founded),
    funding: fund === '-' ? '' : FUNDING[Number(fund)], topics: topics ? topics.split(',').map(t => TOP[Number(t)]) : [],
  };
});

// Three people per company, rotating through a fixed role table so every
// sample question has a predictable, believable answer.
const ROLES: [string, string, string][] = [
  ['Marketing', 'VP', 'VP of Marketing'], ['Sales', 'Director', 'Director of Sales'], ['Engineering', 'C-Level', 'CTO'],
  ['Human Resources', 'Manager', 'HR Manager'], ['Marketing', 'Director', 'Director of Demand Generation'], ['Operations', 'Manager', 'Operations Manager'],
  ['Sales', 'VP', 'VP of Sales'], ['Marketing', 'Manager', 'Marketing Manager'], ['Finance', 'C-Level', 'CFO'],
  ['Human Resources', 'Director', 'Director of People'], ['Sales', 'Manager', 'Sales Manager'], ['Engineering', 'Director', 'Director of Engineering'],
];
const FIRST = ['Maya', 'Daniel', 'Priya', 'Owen', 'Sofia', 'Marcus', 'Elena', 'Jonah', 'Aisha', 'Lucas', 'Hannah', 'Ravi', 'Grace', 'Theo', 'Nadia', 'Caleb', 'Iris', 'Mateo', 'Leah', 'Samuel', 'Zoe', 'Arjun', 'Clara', 'Felix'];
const LAST = ['Brennan', 'Okafor', 'Lindqvist', 'Moreau', 'Castillo', 'Whitfield', 'Nakamura', 'Ferreira', 'Holloway', 'Iyer', 'Kowalski', 'Mendes', 'Sato', 'Delacroix', 'Abernathy', 'Varga', 'Quinlan', 'Haddad', 'Ostrowski', 'Pereira', 'Rasmussen', 'Thorne', 'Valdez'];

export const CONTACTS: Contact[] = COMPANIES.flatMap((company, i) => [0, 1, 2].map(k => {
  const [fn, level, title] = ROLES[(i * 3 + k) % ROLES.length];
  const first = FIRST[(i * 5 + k * 7) % FIRST.length], last = LAST[(i * 7 + k * 5 + 3) % LAST.length];
  return { id: `${company.id}p${k}`, name: `${first} ${last}`, title, level, fn, companyId: company.id, email: `${first}.${last}`.toLowerCase() + '@example.com' };
}));

export const companyById = (id: string) => COMPANIES.find(company => company.id === id)!;

/** Records this sample user exported before: the "Saved" side of Total / Net New / Saved. */
export const INITIAL_SAVED = ['c1', 'c6', 'c0p0', 'c13', 'c18p1'];

/** Letter-mark logos and avatars: four muted tints, a stable one per name. */
const LOGO_TONES: { bg: string; fg: string }[] = [{ bg: '#E2F3EA', fg: '#1D7A52' }, { bg: '#E4ECF5', fg: '#2F5D86' }, { bg: '#ECE8F5', fg: '#5B4A8A' }, { bg: '#F5ECDC', fg: '#87591A' }];
export const logoTone = (name: string) => LOGO_TONES[[...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % LOGO_TONES.length];
export const initials = (name: string) => name.replace(/&/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();
