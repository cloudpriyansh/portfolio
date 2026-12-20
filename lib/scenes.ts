// Slugs are the only keys. The chapter map indexes architecture steps, never audio files.
export type Scene = {
  group: string;
  headline: [string, string];
  result: string;
  stops: [string, string, string];
  variant: string;
  alternate: string;
  related: string;
  link: string;
  chapters: number[];
  keys: string[];
  tags?: string;
};
export const scenes: Record<string, Scene> = {
  growstack: {
    group: 'Data',
    headline: ['A question.', 'A shortlist.'],
    result:
      'Describe the companies you want to reach. Growstack searches ClickHouse and finds a marketing contact.',
    stops: ['Question', 'SQL', 'Leads'],
    variant: 'Change city',
    alternate: 'The city clause changes. Only companies in the new city remain.',
    related: 'mychatpdf',
    link: 'Search a document instead',
    chapters: [0, 1, 2, 3, 3],
    keys: ['question', 'filters', 'sql', 'people', 'export'],
    tags: 'leads text to sql',
  },
  urecruits: {
    group: 'Agents',
    headline: ['Five specialists.', 'One recruiter.'],
    result:
      'A LangGraph supervisor picks one of five hiring agents. Scheduling proposes a time for the recruiter to approve.',
    stops: ['Request', 'Route', 'Review'],
    variant: 'Ask for guidance',
    alternate: 'The read-only assistant can explain scheduling without changing a calendar.',
    related: 'workforce-engine',
    link: 'Follow a handoff into shared memory',
    chapters: [0, 1, 3, 2, 2],
    keys: ['request', 'route', 'confirm', 'schedule', 'guidance'],
    tags: 'hiring multi-agent',
  },
  zyberon: {
    group: 'Commerce',
    headline: ['One store.', 'Nine workflows.'],
    result:
      'A Shopify seller selects a product. Zyberon creates a Meta ad and waits for the seller’s approval.',
    stops: ['Workflows', 'Meta ads', 'Review'],
    tags: 'n8n Shopify store automation customer support profit social media scheduler',
    variant: 'Reach account limit',
    alternate: 'The account check stops the request before n8n starts processing it.',
    related: 'sketchapaw',
    link: 'See a custom Shopify storefront',
    chapters: [0, 0, 2, 3, 2, 1, 3],
    keys: ['store', 'product', 'generate', 'creative', 'campaign', 'limits', 'review'],
  },
  'voice-agent': {
    group: 'Agents',
    headline: ['A call.', 'A booking.'],
    result: 'The caller asks to talk tomorrow. The voice agent books a time and updates the lead record.',
    stops: ['Call', 'Availability', 'Booking'],
    variant: 'No answer',
    alternate: 'A callback job replaces the booking. The lead stays open for another attempt.',
    related: 'urecruits',
    link: 'Try scheduling with a recruiter',
    chapters: [0, 1, 2, 2, 3, 0],
    keys: ['leads', 'call', 'objection', 'booking', 'retry', 'records'],
  },
  mychatpdf: {
    group: 'Data',
    headline: ['An answer.', 'With proof.'],
    result: 'Ask about a contract. Trace the answer back to the exact words on page four.',
    stops: ['Question', 'Citation', 'Source'],
    variant: 'Ask about fees',
    alternate: 'The passage says nothing about fees. The answer stays empty and the source stays visible.',
    related: 'growstack',
    link: 'Try structured data retrieval',
    chapters: [0, 1, 2, 2, 3],
    keys: ['ingest', 'scope', 'source', 'follow-up', 'unsupported'],
    tags: 'RAG pipelines vector databases',
  },
  'workforce-engine': {
    group: 'Agents',
    headline: ['One job.', 'Two owners.'],
    result: 'Pause a refund for human review, then resume the same job with its context intact.',
    stops: ['Request', 'Checkpoint', 'Handoff'],
    variant: 'Routine request',
    alternate: 'A balance inquiry needs only a read tool. The agent can finish it independently.',
    related: 'hotel-social-n8n',
    link: 'See the approval gate in Slack',
    chapters: [0, 3, 2, 1, 2],
    keys: ['role', 'tools', 'review', 'resume', 'escalate'],
    tags: 'multi-agent approvals vector databases',
  },
  'hotel-social-n8n': {
    group: 'Workflows',
    headline: ['Three drafts.', 'One approval.'],
    result: 'Turn a guest message into three replies for a human to review in Slack.',
    stops: ['Message', 'Drafts', 'Approval'],
    variant: 'Try spam',
    alternate: 'A known spam rule ends the run before drafting. No model or reviewer is needed.',
    related: 'social-autonomous-n8n',
    link: 'Try the same message without approval',
    chapters: [0, 1, 3, 2, 1],
    keys: ['message', 'rules', 'review', 'callback', 'spam'],
    tags: 'human approval hotel',
  },
  'epulse-discovery': {
    group: 'Data',
    headline: ['Two sources.', 'One event.'],
    result: 'Match conference listings, merge duplicates and leave the evidence ready for review.',
    stops: ['Listings', 'Match', 'Evidence'],
    variant: 'Change event date',
    alternate: 'The dates differ. Both events need separate review records.',
    related: 'mychatpdf',
    link: 'Check the source of an answer',
    chapters: [0, 0, 1, 2, 3, 3],
    keys: ['category', 'pages', 'extract', 'deduplicate', 'evidence', 'review'],
  },
  'trading-engine': {
    group: 'Workflows',
    headline: ['Feed gap.', 'Order blocked.'],
    result: 'The system checks market data coverage before it lets a simulated order through.',
    stops: ['Feed', 'Coverage', 'Decision'],
    variant: 'Restore coverage',
    alternate: 'Feed coverage recovers and the sample checks pass. Only the paper order is recorded.',
    related: 'growstack',
    link: 'Explore another ClickHouse system',
    chapters: [2, 0, 2, 1, 3, 1],
    keys: ['gates', 'evidence', 'paper', 'blocked', 'reconcile', 'locked'],
  },
  sketchapaw: {
    group: 'Commerce',
    headline: ['A pet photo.', 'A work of art.'],
    result: 'Turn a puppy photo into a framed pop-art portrait. Preview it on a real wall.',
    stops: ['Photo', 'Artwork', 'Room'],
    variant: 'Switch frame',
    alternate: 'The same print sits in a light oak frame. The artwork stays unchanged.',
    related: 'zyberon',
    link: 'Build a campaign from a product',
    chapters: [1, 0, 0, 2, 0, 3],
    keys: ['upload', 'style', 'scene', 'preview', 'frame', 'paid'],
  },
  'wrap-quote-agent': {
    group: 'Commerce',
    headline: ['One photo.', 'A firm quote.'],
    result: 'The agent identifies a truck from a photo and looks up the shop’s price for a full window tint.',
    stops: ['Vehicle', 'Catalog', 'Quote'],
    variant: 'Unknown service',
    alternate: 'Without a matching catalog price the agent leaves the amount blank and asks staff to help.',
    related: 'hotel-social-n8n',
    link: 'Follow another n8n handoff',
    chapters: [0, 1, 2, 3, 3],
    keys: ['vehicle', 'route', 'catalog', 'reply', 'staff'],
  },
  'social-autonomous-n8n': {
    group: 'Workflows',
    headline: ['Six routes.', 'One decision.'],
    result: 'ManyChat handles the keyword. The agent answers the guest’s question and logs both decisions.',
    stops: ['Comment', 'Decision', 'Log'],
    variant: 'Exact phrase',
    alternate: 'An exact match belongs to ManyChat. The agent logs the decision and skips a second reply.',
    related: 'hotel-social-n8n',
    link: 'Try the same message with approval',
    chapters: [0, 2, 3, 1, 3],
    keys: ['message', 'decision', 'act', 'silent', 'log'],
    tags: 'hotel',
  },
};
export const groups = ['Agents', 'Data', 'Commerce', 'Workflows'];
export const pad = (n: number) => String(n).padStart(2, '0');
export type WorkItem = {
  id: string;
  name: string;
  no: string;
  title: string;
  technologies: string[];
  poster: string;
  video?: string | null;
};

// Safe to pass to client components. Case-study copy stays on the server.
export function catalog(
  projects: { id: string; name: string; title: string; technologies: string[]; poster?: string }[],
  plates: Record<string, { video?: string | null; widths: number[] }>,
): WorkItem[] {
  return projects.map(({ id, name, title, technologies, poster }, i) => {
    const plate = plates[id];
    return {
      id,
      name,
      title,
      technologies,
      no: pad(i + 1),
      poster:
        poster || (plate?.widths.includes(480) ? '/projects/plates/' + id + '-480.webp' : '/favicon.svg'),
      video: plate?.video,
    };
  });
}
