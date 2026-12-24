/**
 * One sample request per project, step by step, for the "From input to outcome" drawing (one-run.tsx).
 * The steps follow lib/content.ts (caseStudy), lib/narration.ts (architectures) and docs/project-evidence; the people,
 * companies, messages, prices and rows are the invented sample data of the live previews (components/demos/apps/<slug>).
 * Server-only: nothing here reaches the client bundle.
 */
export type Mark = 'pass' | 'stop' | 'skip';
export type Output =
  /** A plain sentence, set large. */
  | { as: 'ask'; text: string }
  /** Message bubbles; `out` is the system's side. */
  | { as: 'talk'; lines: { who: string; text: string; out?: boolean }[] }
  /** Name and value pills. */
  | { as: 'chips'; items: [string, string][] }
  /** A filled-in form: labelled cells. */
  | { as: 'record'; items: [string, string][] }
  /** Mono lines, written one by one. */
  | { as: 'code'; lines: string[] }
  /** `now` marks the row this run touched; `total` closes a quote. */
  | { as: 'table'; head: string[]; rows: string[][]; now?: number; total?: [string, string] }
  | { as: 'checks'; items: { label: string; detail: string; mark: Mark }[] }
  /** One of several paths lights up. `through`: they are stages, and all before it are done too. */
  | { as: 'pick'; options: string[]; picked: number; through?: boolean }
  | { as: 'passages'; items: { page: string; text: string }[] }
  /** An answer whose parts each point back to a source. */
  | { as: 'answer'; parts: { text: string; cite: string }[] }
  /** A decision waiting for a person, then stamped. */
  | { as: 'card'; app: string; title: string; body: string; actions: string[]; done: number; stamp: string }
  | { as: 'prints'; images: { src: string; alt: string; caption: string }[] };

/** `title` names the step, `label` its output, `note` what ran underneath. */
export type RunStep = { title: string; label: string; out: Output; note?: string };

export const runs: Record<string, RunStep[]> = {
  growstack: [
    { title: 'A question comes in', label: 'Question', out: { as: 'ask', text: 'Find companies in United States in the Marketing sector with 51‑200 employees.' } },
    { title: 'Four filters come out', label: 'Filters found', note: 'Intent: data_query. Tool call: search_industries("marketing").',
      out: { as: 'chips', items: [['Industry', 'Marketing Services'], ['Industry', 'Advertising Services'], ['Country', 'United States'], ['Employees', '51-200']] } },
    { title: 'The SQL is written', label: 'ClickHouse SQL', out: { as: 'code', lines: [
      'SELECT company_name, industry,', '       employee_range, city, country', 'FROM companies', 'WHERE industry IN (', "    'Marketing Services',", "    'Advertising Services')",
      "  AND country_code IN ('US')", "  AND employee_range IN ('51-200')", 'LIMIT 20'] } },
    { title: 'Four companies match', label: 'Matching companies', note: 'The filters stay beside the rows. Opening a company leads to its people: Grace Ostrowski, VP of Marketing.',
      out: { as: 'table', head: ['Company', 'Industry', 'City'], rows: [
        ['Bright Meadow Media', 'Marketing Services', 'Nashville, TN'], ['Redkite Agency', 'Advertising Services', 'Los Angeles, CA'],
        ['Ampersand & Oak', 'Marketing Services', 'Brooklyn, NY'], ['Clearcoast Growth', 'Marketing Services', 'San Diego, CA']] } },
  ],
  urecruits: [
    { title: 'A recruiter asks', label: 'Recruiter message', note: 'Company, user and permissions are read from the token.',
      out: { as: 'ask', text: 'Create a Frontend Engineer job in Bengaluru, 3-5 years, 2 openings.' } },
    { title: 'The supervisor picks Jobs', label: 'Sent to one specialist', out: { as: 'pick', options: ['Jobs', 'Workflows', 'Assessments', 'Scheduling', 'Read-only help'], picked: 0 } },
    { title: 'The job agent drafts', label: 'Draft job', out: { as: 'record', items: [
      ['Title', 'Frontend Engineer'], ['Location', 'Bengaluru, Karnataka'], ['Type', 'Full-time'], ['Experience', '3 - 5 years'], ['Openings', '2'], ['Skills', 'React, TypeScript, Next.js']] } },
    { title: 'Confirm before change', label: 'Pending action', out: { as: 'card', app: 'uR Agent', title: 'Please confirm', body: 'Create Frontend Engineer in Bengaluru with 2 openings?', actions: ['Yes, create it', 'No, cancel'], done: 0, stamp: 'Confirmed' } },
    { title: 'The reply streams back', label: 'Reply', note: 'Sent as token events, then one final payload.',
      out: { as: 'talk', lines: [{ who: 'uR Agent', text: 'Done. Frontend Engineer is saved as a draft job with 2 openings. You can publish it when it’s ready.', out: true }] } },
  ],
  zyberon: [
    { title: 'The seller sets it up', label: 'Campaign request', out: { as: 'record', items: [
      ['Product', 'Performance Run Tee'], ['Creative', 'AI image, 1:1'], ['Audience', 'Broad'], ['Countries', 'US, GB, IE'], ['Budget', '$60 a day'], ['Structure', '3 ad sets, 2 ads each']] } },
    { title: 'Checks before work', label: 'Server action', out: { as: 'checks', items: [
      { label: 'Signed in', detail: 'Supabase session', mark: 'pass' }, { label: 'Account', detail: 'Effective account resolved', mark: 'pass' },
      { label: 'Plan limit', detail: '1 of 5 campaigns used, 1 needed', mark: 'pass' }] } },
    { title: 'Handed to n8n', label: 'Pending request', note: 'Usage counts only once the webhook accepts the request. A failed call returns an error.', out: { as: 'code', lines: [
      '{', '  "status": "pending",', '  "product": "performance-run-tee",', '  "targeting": "broad",', '  "countries": ["US", "GB", "IE"],', '  "budget": 60,', '  "adsets": 3', '}'] } },
    { title: 'Back in the dashboard', label: 'Campaign list', note: 'Drafted means created in Meta as paused. Nothing runs until the seller publishes it.',
      out: { as: 'table', head: ['Product', 'Countries', 'Status'], now: 0, rows: [
        ['Performance Run Tee', 'US, GB, IE', 'Drafted'], ['Everyday Heavyweight Tee', 'CA', 'Error'], ['Everyday Heavyweight Tee', 'US, AU', 'Drafted']] } },
  ],
  'voice-agent': [
    { title: 'A prospect is selected', label: 'Prospect record', note: 'MongoDB keeps this state for every later step.', out: { as: 'record', items: [
      ['Name', 'Dana Whitfield'], ['Business', 'Whitfield Joinery'], ['Phone', '(415) 555-0143']] } },
    { title: 'The call', label: 'Retell AI, live transcript', out: { as: 'talk', lines: [
      { who: 'Agent', text: 'Hi Dana, this is Riley, an AI assistant calling for Northgate Business Advisory.', out: true },
      { who: 'Dana', text: 'Speaking. I’m not looking to sell, though.' },
      { who: 'Agent', text: 'Understood. A free valuation just gives you a benchmark for planning, with no obligation.', out: true },
      { who: 'Dana', text: 'Useful, actually. When are you free?' },
      { who: 'Agent', text: 'An advisor can meet Thursday at 10 or Friday at 2.', out: true },
      { who: 'Dana', text: 'Thursday at 10 works.' }] } },
    { title: 'The call becomes fields', label: 'Call analysis', out: { as: 'code', lines: [
      '{', '  "appointment_interest": true,', '  "appointment_date_time": "Thu 10:00",', '  "call_back_request": false', '}'] } },
    { title: 'A slot is booked', label: 'Calendly', note: 'No answer? A scheduler job calls again later, from the stored state.', out: { as: 'pick', options: ['Thu 10:00', 'Fri 14:00'], picked: 0 } },
  ],
  mychatpdf: [
    { title: 'The file is processed', label: 'vendor-services-agreement.pdf', out: { as: 'pick', options: ['Uploaded', 'Extracted', 'Chunked', 'Embedded', 'Indexed', 'Ready'], picked: 5, through: true } },
    { title: 'One question, one file', label: 'Question', note: 'Limited to this user and this document.', out: { as: 'ask', text: 'How do we terminate this agreement?' } },
    { title: 'Passages retrieved', label: 'Closest passages', out: { as: 'passages', items: [
      { page: '4', text: '5.1 Either party may terminate this Agreement for convenience by giving the other party ninety (90) days’ written notice.' },
      { page: '4', text: '5.2 Either party may terminate this Agreement if the other party materially breaches it and does not cure the breach within thirty (30) days of written notice describing it.' },
      { page: '1', text: '1.2 … the Agreement renews automatically … unless either party gives written notice of non-renewal at least sixty (60) days before the end of the current term.' }] } },
    { title: 'An answer with its source', label: 'Answer', note: 'The page numbers lead back to the original PDF.', out: { as: 'answer', parts: [
      { text: 'Either party can end the agreement with 90 days’ written notice.', cite: '4' },
      { text: 'After a material breach, you can terminate once 30 days pass without a fix.', cite: '4' },
      { text: 'To stop the automatic renewal, give notice 60 days before the term ends.', cite: '1' }] } },
  ],
  'workforce-engine': [
    { title: 'A request arrives', label: 'Customer message', out: { as: 'talk', lines: [{ who: 'Customer', text: 'Order #48213 arrived damaged in transit. I would like a refund.' }] } },
    { title: 'The role file loads', label: 'Declared role', note: 'Session context comes from Redis, customer history from Qdrant.', out: { as: 'record', items: [
      ['Role', 'Returns Processing Agent'], ['Industry', 'E-commerce'], ['Hands off to', 'returns_manager']] } },
    { title: 'Permitted tools run', label: 'Tool results', out: { as: 'table', head: ['Tool', 'Result'], rows: [
      ['get_order_status', 'Delivered 2 days ago'], ['check_return_eligibility', 'Eligible, 28 days left'], ['check_existing_return', 'None open']] } },
    { title: 'A rule stops the run', label: 'Escalation check', out: { as: 'checks', items: [
      { label: 'Tool failure', detail: 'None', mark: 'pass' }, { label: 'Confidence', detail: 'Above the role’s threshold', mark: 'pass' },
      { label: 'Keyword rule', detail: '“damaged in transit” goes to a person', mark: 'stop' }] } },
    { title: 'A person decides', label: 'Human review', out: { as: 'card', app: 'returns_manager', title: 'Free return and refund, order #48213', body: 'Large ceramic vase, $64.00', actions: ['Approve free return', 'Deny'], done: 0, stamp: 'Approved' } },
  ],
  'hotel-social-n8n': [
    { title: 'A complaint comes in', label: 'Instagram message', note: 'Joined with CRM notes and the conversation so far.', out: { as: 'talk', lines: [{ who: 'Dana Brooks', text: 'Our room was dirty and nobody at reception helped' }] } },
    { title: 'No rule settles it', label: 'Rule check', out: { as: 'checks', items: [
      { label: 'Spam rules', detail: 'No match', mark: 'pass' }, { label: 'Keyword list', detail: 'No exact phrase', mark: 'pass' }, { label: 'Known case', detail: 'No, so the model reads it', mark: 'skip' }] } },
    { title: 'The model escalates', label: 'Decision', out: { as: 'code', lines: ['{', '  "action": "escalate",', '  "reason": "Complaint about a stay",', '  "drafts": 3', '}'] } },
    { title: 'A person approves', label: 'Slack', out: { as: 'card', app: '#guest-replies', title: 'Dana Brooks needs a reply', body: 'We’re very sorry to hear this. Our guest relations manager will contact you directly today to put it right.', actions: ['Send 1', 'Send 2', 'Send 3', 'Write own', 'Dismiss'], done: 0, stamp: 'Approved' } },
    { title: 'The reply goes back', label: 'Same conversation', note: 'Written through the CRM, to the conversation it came from.', out: { as: 'talk', lines: [{ who: 'Harbour Lane Hotel', text: 'We’re very sorry to hear this. Our guest relations manager will contact you directly today to put it right.', out: true }] } },
  ],
  'epulse-discovery': [
    { title: 'One category, three searches', label: 'Search queries', out: { as: 'code', lines: [
      'Behavioral Health sponsor prospectus 2027 California', 'Behavioral Health exhibitor registration 2027 California', 'mental health symposium summit 2027 sponsor California'] } },
    { title: 'Page text becomes fields', label: 'Gemini extraction', out: { as: 'record', items: [
      ['Event', 'Pacific Behavioral Health Summit 2027'], ['Dates', 'Apr 14 to 16, 2027'], ['City', 'Sacramento, CA'], ['Venue', 'Riverfront Convention Center'], ['Booth', '$950'], ['Source', 'pacificbhsummit.\u200bexample.com']] } },
    { title: 'Checked and compared', label: 'Validation', out: { as: 'checks', items: [
      { label: 'Required fields', detail: 'Name, category and source URL present', mark: 'pass' }, { label: 'Dates', detail: 'In the future, no conflict', mark: 'pass' },
      { label: 'Duplicate check', detail: 'Already in the sheet, so that row is updated', mark: 'pass' }] } },
    { title: 'Saved for review', label: 'Google Sheets', note: 'It stops here. Nothing is booked, paid or sent.', out: { as: 'table', head: ['Event', 'Confidence', 'Status'], now: 0, rows: [
      ['Pacific Behavioral Health Summit', 'High', 'Updated'], ['California Directors Forum', 'High', 'Needs review'], ['Coastal Recovery Conference', 'High', 'New']] } },
  ],
  'trading-engine': [
    { title: 'A setup appears', label: 'Strategy signal, paper mode', out: { as: 'record', items: [
      ['Symbol', 'NIMBUSFAB (invented)'], ['Strategy', 'Gap15'], ['Side', 'Buy']] } },
    { title: 'The broker is asked too', label: 'Same minute, two sources', note: 'Feed ticks are kept, so the difference can be reviewed later.', out: { as: 'table', head: ['Source', 'Close', 'Entry rule'], now: 1, rows: [
      ['WebSocket feed', '₹212.40', 'Holds'], ['Broker candle', '₹211.85', 'Fails']] } },
    { title: 'The gates fail closed', label: 'Entry checks, in order', out: { as: 'checks', items: [
      { label: 'Strategy condition', detail: 'Met on the feed', mark: 'pass' }, { label: 'Data quality', detail: 'Feed coverage is good', mark: 'pass' },
      { label: 'Official candle', detail: 'Would change the decision', mark: 'stop' }, { label: 'Account eligible', detail: 'Not evaluated', mark: 'skip' }, { label: 'Execution mode', detail: 'Not evaluated', mark: 'skip' }] } },
    { title: 'No order, and a reason', label: 'Operator log', out: { as: 'code', lines: [
      '09:24:00 signal  Gap15 BUY NIMBUSFAB', '09:24:00 gate    official candle differs', '09:24:00 result  NO TRADE, nothing sent'] } },
  ],
  sketchapaw: [
    { title: 'The customer chooses', label: 'Customer choices', out: { as: 'chips', items: [['Pet', 'Dog'], ['Style', 'Watercolor'], ['Background', 'Classic White'], ['Photo', 'puppy-on-white.jpg']] } },
    { title: 'The photo is checked', label: 'Preview route', out: { as: 'checks', items: [
      { label: 'File type', detail: 'JPEG', mark: 'pass' }, { label: 'Dimensions', detail: '1200 × 1600 px', mark: 'pass' },
      { label: 'Pet in the photo', detail: 'Looks like a dog', mark: 'pass' }, { label: 'Requester', detail: 'Owns this session', mark: 'pass' }] } },
    { title: 'A preview job runs', label: 'Reference and preview', note: 'Both are prepared samples, not a live generation.', out: { as: 'prints', images: [
      { src: '/demos/sketchapaw/puppy-photo.webp', alt: 'Reference photo: a golden puppy sitting on a white background', caption: 'Photo' },
      { src: '/demos/sketchapaw/puppy-watercolor.webp', alt: 'The same puppy as a watercolor portrait', caption: 'Preview' }] } },
    { title: 'Paid, then unlocked', label: 'After checkout', out: { as: 'pick', options: ['Order paid', 'Webhook verified', 'Artwork unlocked', 'Staff review'], picked: 3, through: true } },
  ],
  'wrap-quote-agent': [
    { title: 'A question and a photo', label: 'Website chat', out: { as: 'talk', lines: [{ who: 'Maya Chen', text: 'How much to tint all the windows on this? (photo: truck_side.jpg)' }] } },
    { title: 'The photo names the car', label: 'Vehicle profile', note: 'Saved to the CRM notes.', out: { as: 'record', items: [['Vehicle', '2022 Ford F-150'], ['Colour', 'Black'], ['Seen', 'Tint on the rear glass only']] } },
    { title: 'The router picks', label: 'Service in play', note: 'Only tint knowledge is kept from the vector store.', out: { as: 'pick', options: ['Full-car tint', 'Ceramic coating', 'Paint protection', 'Colour wrap', 'Chrome delete'], picked: 0 } },
    { title: 'Code looks up the price', label: 'Quote sheet, sample catalog', out: { as: 'table', head: ['Vehicle tier', 'Full-car tint'], now: 2, rows: [['Compact', '$299'], ['Sedan', '$349'], ['SUV / Truck', '$399'], ['Exotic', '$499']], total: ['2022 Ford F-150', '$399'] } },
    { title: 'One grounded reply', label: 'Reply', note: 'Written to a CRM field that the shop’s own automation sends.', out: { as: 'talk', lines: [{ who: 'Northline Wraps', text: 'For your 2022 Ford F-150, full-car tint comes to $399. Want me to find you a time to bring it in?', out: true }] } },
  ],
  'social-autonomous-n8n': [
    { title: 'A guest comments', label: 'Facebook comment, normalized', out: { as: 'code', lines: [
      '{', '  "platform": "Facebook",', '  "kind": "comment",', '  "guest": "Owen Hart",', '  "text": "Is breakfast included with the weekend package?"', '}'] } },
    { title: 'No funnel phrase matches', label: 'ManyChat pre-filter', out: { as: 'checks', items: [
      { label: 'Phrase list', detail: 'GUIDE, MENU, BOOK, PRICES', mark: 'pass' }, { label: 'Exact match', detail: 'None, so ManyChat stays out of it', mark: 'pass' }] } },
    { title: 'The model picks Reply', label: 'Six possible actions', note: 'Its prompt is built live from the Notion knowledge base.', out: { as: 'pick', options: ['Reply', 'React', 'Hide', 'Escalate', 'Spam', 'Ignore'], picked: 0 } },
    { title: 'The CRM delivers', label: 'Reply', note: 'Sent by GoHighLevel. The comment also gets a like through the Meta Graph API.', out: { as: 'talk', lines: [{ who: 'Cedar & Pine Lodge', text: 'Yes! Breakfast is included with the weekend package, served in the main lodge each morning. Enjoy your stay!', out: true }] } },
    { title: 'Every message is logged', label: 'Tracker sheet', out: { as: 'table', head: ['Guest', 'Channel', 'Action'], now: 2, rows: [['Lena Ortiz', 'Instagram', 'Reply'], ['Sam Rivera', 'TikTok', 'Reply'], ['Owen Hart', 'Facebook', 'Reply']] } },
  ],
};
