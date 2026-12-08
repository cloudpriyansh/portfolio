// Zyberon demo engine: deterministic, browser-only sample data. It mirrors the
// source app's shapes: dashboard credential status (dashboard-creds-status.tsx),
// AI Ad Maker jobs and creatives (ai-ads-maker/actions.tsx, job-detail.tsx) and
// Meta campaign requests (meta-ads/actions.ts: limit check first, then a pending
// request for the n8n workflow; statuses pending → processing → drafted | error).
// The store, products, copy and counts are invented sample data.

export type IntegrationId = 'gemini' | 'shopify' | 'meta' | 'email' | 'slack';
export type Integration = { id: IntegrationId; name: string; detail: string; connected: boolean };
export type ModuleId = 'support' | 'page-builder' | 'meta-ads' | 'social' | 'profit' | 'validator' | 'ad-maker' | 'smart-reply' | 'strategic';
export type Format = '1:1' | '3:4' | '4:5' | '9:16';
export type Quality = 'medium' | 'high';
export type CreativeKind = 'deep_research' | 'inspired';
/** Layouts the sample creatives are composed with (see creative.tsx). */
export type Template = 'hero' | 'features' | 'bundle' | 'split' | 'poster' | 'studio' | 'photo' | 'photo-top' | 'photo-panel' | 'baked';
export type Palette = 'clay' | 'bone' | 'pine' | 'slate' | 'sage' | 'sand' | 'orange';
export type Tint = 'white' | 'charcoal' | 'sage' | 'sand' | 'navy' | 'clay';
export type Product = { handle: string; title: string; price: number; description: string; image: string; kind: 'flat' | 'photo'; colors: string[] };
export type Creative = {
  id: string; jobId: string; kind: CreativeKind; angle: string; template: Template; palette: Palette; tint: Tint;
  headline: string; sub: string; primary: string; description: string; cta: string; points?: string[];
  image: string; price: number; productTitle: string; badge?: string; eyebrow?: string; focus?: number; zoom?: number; ready: boolean;
};
export type Job = { id: string; product: Product; created: string; format: Format; quality: Quality; language: string; deep: number; inspired: number; creatives: Creative[]; fresh?: boolean };
export type CampaignStatus = 'pending' | 'processing' | 'drafted' | 'error';
export type Targeting = 'broad' | 'men' | 'women';
export type Campaign = { id: string; product: Product; imageSource: 'ai' | 'product'; format: Format; targeting: Targeting; countries: string[]; budgetModel: 'CBO' | 'ABO'; budget: number; adsets: number; adsPerSet: number; status: CampaignStatus; created: string; error?: string; fresh?: boolean };
export type Usage = { images: { used: number; limit: number }; campaigns: { used: number; limit: number } };

export const STORE = { name: 'Northpeak Apparel', domain: 'northpeak-apparel.example.com' };
export const IMG = '/demos/zyberon';

export const PRODUCTS: Product[] = [
  { handle: 'everyday-heavyweight-tee', title: 'Everyday Heavyweight Tee', price: 28, kind: 'flat', image: `${IMG}/tee-cut.webp`, colors: ['White', 'Charcoal', 'Sage', 'Sand', 'Navy', 'Clay'],
    description: 'Garment-dyed 240 gsm cotton tee with a relaxed fit and a ribbed collar that keeps its shape.' },
  { handle: 'performance-run-tee', title: 'Performance Run Tee', price: 34, kind: 'photo', image: `${IMG}/runner.webp`, colors: ['Ember', 'Black'],
    description: 'Lightweight quick-dry running tee with flatlock seams and a reflective logo.' },
];
export const productUrl = (product: Product) => `https://${STORE.domain}/products/${product.handle}`;
export const productPath = (product: Product) => `/products/${product.handle}`;

/** Accepts a full product URL, a handle, or words from the title. */
export function findProduct(input: string): Product | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;
  const handle = text.match(/products\/([a-z0-9-]+)/)?.[1];
  if (handle) return PRODUCTS.find(product => product.handle === handle) ?? null;
  return PRODUCTS.find(product => product.handle === text || (text.length > 2 && product.title.toLowerCase().includes(text))) ?? null;
}

export const initialIntegrations = (): Integration[] => [
  { id: 'gemini', name: 'Google Gemini API', detail: 'Copy and image prompts', connected: true },
  { id: 'shopify', name: 'Shopify Store', detail: STORE.domain, connected: true },
  { id: 'meta', name: 'Meta Business', detail: 'Page, Instagram, ad account, pixel', connected: true },
  { id: 'email', name: 'Email Configuration', detail: 'support@example.com', connected: true },
  { id: 'slack', name: 'Slack Integration', detail: 'Not connected', connected: false },
];

type Sample = { columns: string[]; rows: { cells: string[]; status: string; tone: 'green' | 'yellow' | 'blue' | 'gray' }[] };
export const MODULES: { id: ModuleId; title: string; description: string; group: string; how: string[]; sample?: { title: string; caption: string } & Sample }[] = [
  { id: 'support', title: 'AI Customer Support', group: 'Customer Support', description: 'Automate customer support with AI that learns from your responses',
    how: ['Classifies incoming support email by intent.', 'Drafts replies from order and product context.', 'Routes low-confidence cases to manual review.'],
    sample: { title: 'Support inbox', caption: 'Drafts wait for review before anything is sent.', columns: ['From', 'Subject', 'Intent'], rows: [
      { cells: ['maya.r@example.com', 'Where is my order #1042?', 'Order status'], status: 'Draft ready', tone: 'green' },
      { cells: ['leo.k@example.com', 'Can I swap to a size L?', 'Exchange'], status: 'Draft ready', tone: 'green' },
      { cells: ['ana.p@example.com', 'Parcel arrived damaged', 'Damaged item'], status: 'Needs review', tone: 'yellow' },
      { cells: ['sam.t@example.com', 'Do you ship to Ireland?', 'Shipping'], status: 'Draft ready', tone: 'green' } ] } },
  { id: 'page-builder', title: 'AI Page Builder', group: 'Business Tools', description: 'Create beautiful, responsive web pages with AI-powered design tools',
    how: ['Starts from a Shopify product or collection.', 'Generates page sections and copy.', 'Results are listed for review before use.'],
    sample: { title: 'Pages', caption: 'Generated pages are listed for review before use.', columns: ['Page', 'Source', 'Sections'], rows: [
      { cells: ['Everyday Heavyweight Tee', 'Product', '7 sections'], status: 'Ready to review', tone: 'green' },
      { cells: ['Run collection', 'Collection', '5 sections'], status: 'Generating', tone: 'blue' },
      { cells: ['Gift guide', 'Manual brief', '6 sections'], status: 'Draft', tone: 'gray' } ] } },
  { id: 'meta-ads', title: 'AI Meta Ads Generator', group: 'Media Buying', description: 'Generate high-converting Meta ads with AI optimization', how: [] },
  { id: 'social', title: 'AI Social Media Scheduler', group: 'Social Media Automation', description: 'Schedule and automate your social media content across platforms',
    how: ['Plans posts on a content calendar.', 'Drafts captions and visuals per platform.', 'Publishes on schedule through connected accounts.'],
    sample: { title: 'This week', caption: 'Posts publish only through connected accounts.', columns: ['When', 'Channel', 'Post'], rows: [
      { cells: ['Mon 09:00', 'Instagram', 'Six colours, one tee'], status: 'Scheduled', tone: 'blue' },
      { cells: ['Wed 12:30', 'Facebook', 'Behind the dye batch'], status: 'Scheduled', tone: 'blue' },
      { cells: ['Fri 18:00', 'Instagram', 'Weekend run kit'], status: 'Draft', tone: 'gray' } ] } },
  { id: 'profit', title: 'AI Profit Calculator', group: 'Business Tools', description: 'Analyze revenue and expenses to maximize profitability',
    how: ['Combines store orders with ad spend.', 'Shows monthly and yearly performance views.', 'Breaks profit down by product.'],
    sample: { title: 'By product · sample month', caption: 'Sample figures for the demo store.', columns: ['Product', 'Revenue', 'Ad spend'], rows: [
      { cells: ['Everyday Heavyweight Tee', '$2,184', '$412'], status: 'Margin 38%', tone: 'green' },
      { cells: ['Performance Run Tee', '$1,326', '$365'], status: 'Margin 31%', tone: 'green' },
      { cells: ['Tee 3-pack', '$966', '$240'], status: 'Margin 27%', tone: 'yellow' } ] } },
  { id: 'validator', title: 'Product Validator', group: 'Business Tools', description: 'Validate product ideas with market and competition analysis',
    how: ['Opens a case per product idea.', 'Collects market and competitor signals.', 'Can post results to Slack.'],
    sample: { title: 'Cases', caption: 'Each idea keeps its own research trail.', columns: ['Idea', 'Market', 'Competition'], rows: [
      { cells: ['Heavyweight long-sleeve', 'Growing', 'Medium'], status: 'Complete', tone: 'green' },
      { cells: ['Kids run tee', 'Steady', 'High'], status: 'Researching', tone: 'blue' },
      { cells: ['Organic cotton socks', 'Growing', 'High'], status: 'Queued', tone: 'gray' } ] } },
  { id: 'ad-maker', title: 'AI Ad Maker', group: 'Media Buying', description: 'Create compelling ads tailored to your audience', how: [] },
  { id: 'smart-reply', title: 'AI Smart Reply', group: 'Customer Support', description: 'Analyze customer reviews for insights and sentiment',
    how: ['Collects inbox messages and comments.', 'Drafts replies for review.', 'Keeps a moderation log.'],
    sample: { title: 'Comments', caption: 'Replies are drafted, never posted without review.', columns: ['Channel', 'Comment', 'Sentiment'], rows: [
      { cells: ['Instagram', 'Love the sage colour!', 'Positive'], status: 'Reply drafted', tone: 'green' },
      { cells: ['Facebook', 'Does it run small?', 'Question'], status: 'Reply drafted', tone: 'green' },
      { cells: ['Instagram', 'Still waiting on my order', 'Negative'], status: 'Needs review', tone: 'yellow' } ] } },
  { id: 'strategic', title: 'AI Strategic Agent', group: 'Business Tools', description: 'Generate a comprehensive strategic brand report using advanced AI research.',
    how: ['Researches the brand and its market.', 'Generates a structured strategy report.', 'Stores every report for later reading.'],
    sample: { title: 'Reports', caption: 'Every report is stored for later reading.', columns: ['Report', 'Created', 'Sections'], rows: [
      { cells: ['Northpeak brand strategy', '3 days ago', '9 sections'], status: 'Complete', tone: 'green' },
      { cells: ['Run category entry', 'Today', '6 sections'], status: 'Researching', tone: 'blue' } ] } },
];

export const COUNTRIES: { code: string; name: string }[] = [
  { code: 'US', name: 'United States' }, { code: 'CA', name: 'Canada' }, { code: 'GB', name: 'United Kingdom' }, { code: 'AU', name: 'Australia' },
  { code: 'DE', name: 'Germany' }, { code: 'FR', name: 'France' }, { code: 'NL', name: 'Netherlands' }, { code: 'IE', name: 'Ireland' },
];
export const TARGETING: { value: Targeting; label: string }[] = [{ value: 'broad', label: 'Broad (all genders)' }, { value: 'women', label: 'Women' }, { value: 'men', label: 'Men' }];
export const FORMAT_LABEL: Record<Format, string> = { '1:1': '1:1 (Square)', '3:4': '3:4 (Vertical)', '4:5': '4:5 (Instagram post)', '9:16': '9:16 (Reels)' };
export const QUALITY_PRICE: Record<Quality, number> = { medium: .04, high: .17 };

type Angle = Pick<Creative, 'angle' | 'template' | 'palette' | 'tint' | 'headline' | 'sub' | 'primary' | 'description' | 'cta' | 'points' | 'badge' | 'focus' | 'zoom'>;
const FLAT: Angle[] = [
  { angle: 'Everyday comfort', template: 'hero', palette: 'clay', tint: 'white', headline: 'Your new everyday tee', sub: 'Heavyweight cotton that softens with every wash', cta: 'Shop now',
    primary: 'The tee you reach for first. Heavyweight 240 gsm cotton, a relaxed fit and a ribbed collar that keeps its shape, wash after wash.', description: 'Free returns within 30 days' },
  { angle: 'Built to last', template: 'features', palette: 'bone', tint: 'charcoal', headline: 'Made to outlast fast fashion', sub: 'Built for years, not one season', cta: 'Shop now', points: ['240 gsm cotton', 'Reinforced seams', 'Collar keeps its shape'],
    primary: 'Most tees lose their shape by summer. Ours is cut from 240 gsm garment-dyed cotton with reinforced seams, so it still looks right next year.', description: 'Heavyweight cotton, built to last' },
  { angle: 'Bundle value', template: 'bundle', palette: 'pine', tint: 'white', headline: 'Stock up on the basics', sub: 'Mix any three colours and save $15', cta: 'Build your 3-pack', badge: '3 for $69',
    primary: 'Three heavyweight tees, one simple order. Pick the colours you wear most and your week is sorted.', description: 'Bundle price applied at checkout' },
  { angle: 'Effortless style', template: 'split', palette: 'slate', tint: 'sand', headline: 'Goes with everything you own', sub: 'Tuck it, layer it or wear it on its own', cta: 'Shop colours',
    primary: 'Tuck it, layer it or wear it on its own. A clean heavyweight tee in six easy colours that works with everything in your wardrobe.', description: 'Six colours, one relaxed fit' },
  { angle: 'Gift idea', template: 'hero', palette: 'sage', tint: 'navy', headline: 'The gift that always fits', sub: 'Relaxed sizing and free exchanges', cta: 'Shop gifts',
    primary: 'Not sure of their size? Relaxed sizing and free exchanges make it an easy gift, wrapped and ready to go.', description: 'Free size exchanges' },
  { angle: 'Conscious cotton', template: 'features', palette: 'sand', tint: 'sage', headline: 'Cotton you can feel good about', sub: 'Small-batch dyed, packed plastic-free', cta: 'Learn more', badge: 'New', points: ['Garment-dyed', 'Plastic-free packing', 'Made to be worn for years'],
    primary: 'Garment-dyed in small batches and shipped plastic-free. A tee made to be worn for years, not replaced every season.', description: 'Plastic-free packaging' },
];
const PHOTO: Angle[] = [
  { angle: 'Stay cool', template: 'photo', palette: 'slate', tint: 'white', focus: 20, headline: 'Run cooler for longer', sub: 'Quick-dry fabric pulls sweat away', cta: 'Shop now',
    primary: 'Quick-dry fabric pulls sweat away, so the last mile feels like the first. Flatlock seams, no chafe.', description: 'Free returns within 30 days' },
  { angle: 'Lightweight', template: 'photo-top', palette: 'slate', tint: 'white', focus: 30, zoom: 1.2, headline: 'Light on every mile', sub: 'Barely-there weight, flatlock seams', cta: 'Shop now',
    primary: 'Barely-there weight and flatlock seams, from warm-up to cool-down. You will forget you have it on.', description: 'Lightweight performance knit' },
  { angle: 'Race day', template: 'photo-panel', palette: 'slate', tint: 'white', focus: 16, badge: 'New', headline: 'Built for race day', sub: 'Breathable, and it keeps its shape', cta: 'Shop now',
    primary: 'A breathable tee that keeps its shape when the pace picks up. Ready for race day, and every run before it.', description: 'New for this season' },
  { angle: 'Early starts', template: 'photo', palette: 'slate', tint: 'white', focus: 42, headline: 'Seen on early runs', sub: 'A reflective logo for dim mornings', cta: 'Shop now',
    primary: 'Heading out before sunrise? A reflective logo adds a little visibility when the light is low.', description: 'Reflective logo detail' },
  { angle: 'Training block', template: 'photo-top', palette: 'clay', tint: 'white', focus: 24, zoom: 1.35, headline: 'Your new long-run favourite', sub: 'Comfort that lasts the whole block', cta: 'Shop now',
    primary: 'Comfort that lasts the whole training block, wash after wash. Soft, stretchy and quick to dry.', description: 'Quick-dry, wash after wash' },
  { angle: 'Comfort', template: 'photo-panel', palette: 'clay', tint: 'white', focus: 30, headline: 'Train in comfort', sub: 'Soft, stretchy and quick to dry', cta: 'Shop now',
    primary: 'Soft, stretchy and quick to dry, so it is ready for tomorrow too.', description: 'Ready for tomorrow' },
];
const INSPIRED: Angle[] = [
  { angle: 'Inspired · bold sale', template: 'poster', palette: 'orange', tint: 'white', headline: 'T-shirts on sale', sub: 'Heavyweight cotton, relaxed fit', cta: 'Shop now',
    primary: 'T-shirts on sale. The Everyday Heavyweight Tee in six colours: 240 gsm cotton, relaxed fit, built to last.', description: 'This week only' },
  { angle: 'Inspired · clean studio', template: 'studio', palette: 'bone', tint: 'white', headline: 'Simply the one tee', sub: 'Heavyweight cotton · free returns', cta: 'Shop now',
    primary: 'One tee, done right. Heavyweight cotton, a relaxed fit and a collar that keeps its shape.', description: 'Free returns within 30 days' },
  { angle: 'Inspired · offer first', template: 'poster', palette: 'orange', tint: 'charcoal', headline: 'This week only', sub: 'Every colour, one price', cta: 'Shop now', badge: 'Sale',
    primary: 'This week only: every colour of the Everyday Heavyweight Tee at one price. Stock up before Sunday.', description: 'Offer ends Sunday' },
];
const PHOTO_INSPIRED: Angle[] = [
  { angle: 'Inspired · bold sale', template: 'photo', palette: 'orange', tint: 'white', focus: 26, headline: 'Running? Time to run.', sub: 'Quick-dry, built for every mile', cta: 'Shop now',
    primary: 'Running? Time to run. A quick-dry tee with flatlock seams that keeps up with every mile.', description: 'Free returns within 30 days' },
  { angle: 'Inspired · offer first', template: 'photo-panel', palette: 'orange', tint: 'white', focus: 18, badge: 'Sale', headline: 'This week only', sub: 'Run tees at one price', cta: 'Shop now',
    primary: 'This week only: the Performance Run Tee at one price. Light, quick-dry and ready for race day.', description: 'Offer ends Sunday' },
  { angle: 'Inspired · clean studio', template: 'photo-top', palette: 'slate', tint: 'white', focus: 34, zoom: 1.12, headline: 'Simply made to run', sub: 'Quick-dry knit, flatlock seams', cta: 'Shop now',
    primary: 'One running tee, done right. Quick-dry knit, flatlock seams and a reflective logo for early starts.', description: 'Free returns within 30 days' },
];

let counter = 0;
const uid = (prefix: string) => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

export type JobRequest = { product: Product; deep: number; inspired: number; format: Format; quality: Quality; language: string; saleType: string; discount: string };

const creativeFrom = (angle: Angle, kind: CreativeKind, jobId: string, product: Product, extra: Partial<Creative> = {}): Creative => ({
  ...angle, id: uid('cr'), jobId, kind, image: product.image, price: product.price, productTitle: product.title, ready: false,
  primary: `${angle.primary}`, ...extra,
});

/** Plans a job's creatives up front; the UI marks them ready one by one. */
export function planJob(request: JobRequest): Job {
  const id = uid('job');
  const photo = request.product.kind === 'photo';
  const angles = photo ? PHOTO : FLAT, inspired = photo ? PHOTO_INSPIRED : INSPIRED;
  const discount = request.discount.trim().slice(0, 18), sale = request.saleType.trim().slice(0, 24);
  const extra = (angle: Angle): Partial<Creative> => ({
    badge: discount || angle.badge, eyebrow: sale || undefined,
    description: discount ? `${discount} · ${angle.description}` : angle.description,
    primary: `${sale ? `${sale}: ` : ''}${angle.primary}${discount ? ` ${discount} for a limited time.` : ''}`,
  });
  const creatives = [
    ...Array.from({ length: request.deep }, (_, i) => angles[i % angles.length]).map(angle => creativeFrom(angle, 'deep_research', id, request.product, extra(angle))),
    ...Array.from({ length: request.inspired }, (_, i) => inspired[i % inspired.length]).map(angle => creativeFrom(angle, 'inspired', id, request.product, extra(angle))),
  ];
  return { id, product: request.product, created: 'Just now', format: request.format, quality: request.quality, language: request.language.trim() || 'English', deep: request.deep, inspired: request.inspired, creatives, fresh: true };
}

/** The creatives a drafted campaign carries (one per ad), in the campaign's output format. Pure, so it can be memoised. */
export function campaignCreatives(product: Product, count: number): Creative[] {
  const angles = product.kind === 'photo' ? PHOTO : FLAT;
  return Array.from({ length: count }, (_, i) => ({ ...creativeFrom(angles[i % angles.length], 'deep_research', `cmp-${product.handle}`, product), id: `${product.handle}-ad-${i}`, ready: true }));
}

/** Earlier jobs. Two of them are real Ad Maker samples from Zyberon's own marketing artwork. */
export const initialJobs = (): Job[] => {
  const [tee, run] = PRODUCTS;
  const ready = (creative: Creative): Creative => ({ ...creative, ready: true });
  const baked = (jobId: string, product: Product, image: string, angle: Angle, kind: CreativeKind): Creative =>
    ready(creativeFrom({ ...angle }, kind, jobId, product, { id: `${jobId}-baked`, template: 'baked', image }));
  return [
    { id: 'job-tee45', product: tee, created: '2 days ago', format: '4:5', quality: 'high', language: 'English', deep: 2, inspired: 1, creatives: [
      ready(creativeFrom(FLAT[4], 'deep_research', 'job-tee45', tee, { id: 'job-tee45-1' })),
      ready(creativeFrom(FLAT[5], 'deep_research', 'job-tee45', tee, { id: 'job-tee45-2' })),
      ready(creativeFrom(INSPIRED[1], 'inspired', 'job-tee45', tee, { id: 'job-tee45-3' })),
    ] },
    { id: 'job-run', product: run, created: '4 days ago', format: '3:4', quality: 'high', language: 'English', deep: 2, inspired: 0, creatives: [
      baked('job-run', run, `${IMG}/run-ad.webp`, { ...PHOTO_INSPIRED[0], angle: 'Motivation' }, 'deep_research'),
      ready(creativeFrom(PHOTO[2], 'deep_research', 'job-run', run, { id: 'job-run-2' })),
    ] },
    { id: 'job-sale', product: tee, created: '6 days ago', format: '3:4', quality: 'medium', language: 'English', deep: 0, inspired: 1, creatives: [
      baked('job-sale', tee, `${IMG}/tee-sale-ad.webp`, INSPIRED[0], 'inspired'),
    ] },
  ];
};

export const initialCampaigns = (): Campaign[] => {
  const [tee, run] = PRODUCTS;
  return [
    { id: 'cmp-3', product: run, imageSource: 'ai', format: '1:1', targeting: 'broad', countries: ['US', 'GB', 'IE'], budgetModel: 'CBO', budget: 60, adsets: 3, adsPerSet: 2, status: 'drafted', created: 'Yesterday' },
    { id: 'cmp-2', product: tee, imageSource: 'product', format: '1:1', targeting: 'women', countries: ['CA'], budgetModel: 'ABO', budget: 15, adsets: 2, adsPerSet: 3, status: 'error', created: '3 days ago', error: 'Product page could not be fetched (404). Check the product URL and retry.' },
    { id: 'cmp-1', product: tee, imageSource: 'ai', format: '1:1', targeting: 'men', countries: ['US', 'AU'], budgetModel: 'ABO', budget: 20, adsets: 2, adsPerSet: 2, status: 'drafted', created: '6 days ago' },
  ];
};

export const initialUsage = (): Usage => ({ images: { used: 8, limit: 30 }, campaigns: { used: 1, limit: 5 } });

/** Mirrors checkFeatureAvailability: the request is refused before any work starts. */
export function checkLimit(bucket: { used: number; limit: number }, count: number, label: string): string | null {
  const left = bucket.limit - bucket.used;
  if (count <= left) return null;
  return left <= 0 ? `Daily limit reached for ${label}. Your plan allows ${bucket.limit} per rolling 24 hours.` : `Daily limit: only ${left} ${label} left in your rolling 24-hour window, but this request needs ${count}.`;
}

export const newCampaign = (fields: Omit<Campaign, 'id' | 'status' | 'created' | 'fresh'>): Campaign => ({ ...fields, id: uid('cmp'), status: 'pending', created: 'Just now', fresh: true });
export const totalBudget = (model: 'CBO' | 'ABO', budget: number, adsets: number) => model === 'CBO' ? budget : budget * adsets;
