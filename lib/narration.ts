// Narration and architecture data for the guided tour and the per-project
// walkthroughs. Every claim comes from lib/content.ts case studies and
// docs/project-evidence. Personal authorship is only stated where the evidence
// confirms it (Growstack service, uRecruits agent service, Zyberon, voice agent).
//
// This module is imported by the browser bundle (lazily) and by Node scripts
// (scripts/generate-voice.mjs), so it must stay free of runtime imports.
import type { Cast } from './voice';

export type NodeKind = 'input' | 'service' | 'ai' | 'data' | 'guard' | 'human' | 'external' | 'output';
export type ArchNode = { id: string; label: string; kind: NodeKind; c: number; r: number; note?: string };
export type ArchEdge = [from: string, to: string];
export type WalkStep = { id: string; title: string; text: string; nodes: string[] };
export type Architecture = { nodes: ArchNode[]; edges: ArchEdge[]; steps: WalkStep[] };
export type TourStep = { id: string; title: string; text: string; target: string; project?: number; sheet: string };

const n = (id: string, label: string, kind: NodeKind, c: number, r: number, note?: string): ArchNode => ({ id, label, kind, c, r, note });

export const architectures: Record<string, Architecture> = {
  growstack: {
    nodes: [
      n('q', 'Business question', 'input', 0, 1, 'Plain English'),
      n('chat', 'FastAPI chat manager', 'service', 1, 1, 'Data intent'),
      n('graph', 'LangGraph filters', 'ai', 2, 0, 'Intent · tools · filters'),
      n('guard', 'Off-topic rejected', 'guard', 2, 2, 'Non-business requests'),
      n('sql', 'QueryGenerator', 'service', 3, 0, 'Filters → SQL'),
      n('ch', 'ClickHouse', 'data', 3, 1, '300M+ record architecture'),
      n('filters', 'Visible filters', 'output', 4, 0, 'How it was read'),
      n('rows', 'Companies ↔ people', 'output', 4, 1, 'Linked records'),
    ],
    edges: [['q', 'chat'], ['chat', 'graph'], ['graph', 'guard'], ['graph', 'sql'], ['sql', 'ch'], ['sql', 'filters'], ['ch', 'rows']],
    steps: [
      { id: 'growstack-1', title: 'A plain question', nodes: ['q', 'chat'], text: 'Growstack starts with a plain business question. Priyansh built the Python service behind it: FastAPI routes hand each question to a chat manager, which works out what kind of data the user is really after.' },
      { id: 'growstack-2', title: 'A separate filter graph', nodes: ['graph', 'guard'], text: 'A separate LangGraph filter graph classifies the intent, turns away requests that are not business questions, loops through tools when it needs more, and returns structured filters instead of a vague answer.' },
      { id: 'growstack-3', title: 'Filters become SQL', nodes: ['sql', 'ch'], text: 'Those filters become ClickHouse SQL through a dedicated query generator, so one sentence can reach a company and people architecture built for more than three hundred million records, without anyone writing SQL by hand.' },
      { id: 'growstack-4', title: 'Results you can check', nodes: ['filters', 'rows'], text: 'The applied filters stay visible beside the results. Users can check exactly how their question was read, then move from a matching company straight to its people, with every relationship intact.' },
    ],
  },
  urecruits: {
    nodes: [
      n('msg', 'Recruiter message', 'input', 0, 2, 'Session + screen context'),
      n('api', 'NestJS agents API', 'service', 1, 2, 'JWT tenant context'),
      n('sup', 'LangGraph supervisor', 'ai', 2, 2, 'Routes every turn'),
      n('ckpt', 'Checkpointer', 'data', 2, 4, 'Session state'),
      n('job', 'Job agent', 'ai', 3, 0),
      n('flow', 'Workflow agent', 'ai', 3, 1),
      n('assess', 'Assessment agent', 'ai', 3, 2),
      n('sched', 'Interview scheduling', 'ai', 3, 3),
      n('assist', 'Read-only assistant', 'ai', 3, 4),
      n('gate', 'Pending-action gate', 'human', 4, 1, 'Confirm before change'),
      n('out', 'JSON or SSE stream', 'output', 4, 3, 'Tokens, then final payload'),
    ],
    edges: [['msg', 'api'], ['api', 'sup'], ['sup', 'ckpt'], ['sup', 'job'], ['sup', 'flow'], ['sup', 'assess'], ['sup', 'sched'], ['sup', 'assist'], ['job', 'gate'], ['sched', 'gate'], ['assess', 'out'], ['assist', 'out'], ['gate', 'out']],
    steps: [
      { id: 'urecruits-1', title: 'One entry point', nodes: ['msg', 'api'], text: 'uRecruits gives recruiters one conversation for hiring work. Priyansh built its agent service: a NestJS API that reads the company, user and permissions from the token, so every request carries tenant context from the start.' },
      { id: 'urecruits-2', title: 'A supervisor routes', nodes: ['sup', 'ckpt'], text: 'A LangGraph supervisor reads the active conversation and routes each turn. A checkpointer keeps session state, so a half-finished job post or interview booking continues with the same specialist.' },
      { id: 'urecruits-3', title: 'Five specialists', nodes: ['job', 'flow', 'assess', 'sched', 'assist'], text: 'Five specialists own their own tools: jobs, hiring workflows, assessments, interview scheduling, and a read-only assistant. The general assistant cannot change anything; actions that create or schedule go to the specialist built for them.' },
      { id: 'urecruits-4', title: 'Confirm, then reply', nodes: ['gate', 'out'], text: 'Changes can wait at a pending-action confirmation gate. The reply then returns as complete JSON, or as streamed token events followed by a final server-sent event payload.' },
    ],
  },
  zyberon: {
    nodes: [
      n('seller', 'Seller dashboard', 'input', 0, 1, 'Next.js'),
      n('hooks', 'Provider webhooks', 'external', 0, 2, 'Shopify · Stripe · signed'),
      n('action', 'Server action', 'service', 1, 1, 'Auth · account · limits'),
      n('supa', 'Supabase', 'data', 1, 2, 'Auth · Postgres · storage'),
      n('gemini', 'Gemini', 'ai', 2, 0, 'Classification · copy'),
      n('n8n', 'n8n webhook', 'service', 2, 1, 'Pending campaign batch'),
      n('meta', 'Meta campaigns', 'external', 3, 1, 'Creative + campaign'),
      n('status', 'Status & Meta IDs', 'output', 4, 1, 'Back in the dashboard'),
    ],
    edges: [['seller', 'action'], ['action', 'supa'], ['hooks', 'supa'], ['action', 'n8n'], ['n8n', 'gemini'], ['n8n', 'meta'], ['meta', 'status']],
    steps: [
      { id: 'zyberon-1', title: 'One shared context', nodes: ['seller', 'action', 'supa'], text: 'Zyberon is a Shopify operations platform Priyansh built from scratch. A Next.js dashboard and server actions sit on Supabase for authentication, Postgres data and storage, so every module shares the same store context.' },
      { id: 'zyberon-2', title: 'Checks before work', nodes: ['action', 'n8n'], text: 'Take a Meta campaign. The seller picks products, creative, audience and budget. The server action authenticates, resolves the account and checks feature limits before anything leaves the app, so a disallowed request never starts work.' },
      { id: 'zyberon-3', title: 'Asynchronous automation', nodes: ['n8n', 'gemini', 'meta'], text: 'Accepted batches go to an n8n webhook as pending requests, keeping slow creative and advertising work asynchronous. A failed webhook returns an error, and usage only counts once a request is accepted.' },
      { id: 'zyberon-4', title: 'Verified and visible', nodes: ['hooks', 'status'], text: 'Shopify and Stripe events are verified by signature before the platform acts on them, and campaign status and Meta IDs flow back to the dashboard, so sellers review progress and failures in one place.' },
    ],
  },
  'voice-agent': {
    nodes: [
      n('camp', 'Campaign routes', 'input', 0, 1, 'Prospects · FastAPI'),
      n('init', 'Call initiation', 'service', 1, 1, 'Provider boundary'),
      n('db', 'MongoDB', 'data', 1, 2, 'Prospect state'),
      n('retell', 'Retell AI call', 'ai', 2, 1, 'Voice conversation'),
      n('outcome', 'Call outcome', 'service', 3, 1, 'Qualify · context'),
      n('cal', 'Calendly scheduling', 'output', 4, 0, 'Booking path'),
      n('jobs', 'Callback jobs', 'service', 4, 2, 'Retries · scheduler'),
    ],
    edges: [['camp', 'init'], ['camp', 'db'], ['init', 'retell'], ['retell', 'outcome'], ['outcome', 'cal'], ['outcome', 'jobs'], ['db', 'jobs']],
    steps: [
      { id: 'voice-1', title: 'Campaigns and state', nodes: ['camp', 'db'], text: 'The AI Voice Agent handles first calls with outbound leads. A FastAPI backend manages campaigns and prospects, and keeps each prospect’s state in MongoDB, so later steps know exactly where every lead stands.' },
      { id: 'voice-2', title: 'Starting the call', nodes: ['init', 'retell'], text: 'When a prospect is selected for a campaign, a dedicated initiation service starts the call through Retell AI. Campaign logic stays separate from the provider, so audience management does not depend on how calls are placed.' },
      { id: 'voice-3', title: 'Outcome drives the next step', nodes: ['outcome', 'cal'], text: 'The call outcome decides what happens next: qualifying the lead, carrying the conversational context forward, and, when it fits, moving straight to scheduling through the Calendly integration.' },
      { id: 'voice-4', title: 'Recovery built in', nodes: ['jobs', 'db'], text: 'If the first conversation does not finish the job, scheduler jobs handle later calls and callbacks, with retry and recovery built on the stored prospect state instead of starting over.' },
    ],
  },
  mychatpdf: {
    nodes: [
      n('upload', 'PDF upload', 'input', 0, 0),
      n('ask', 'Question', 'input', 0, 2),
      n('proc', 'Processing service', 'service', 1, 0, 'Extract content'),
      n('chat', 'Chat route', 'service', 1, 2, 'User + document scope'),
      n('state', 'Processing state', 'data', 2, 0, 'Progress & failures'),
      n('vec', 'Vector service', 'data', 2, 1, 'Retrieval'),
      n('preview', 'Preview & folders', 'output', 3, 0, 'Original PDF'),
      n('answer', 'Answer + source', 'output', 3, 2, 'Path back to evidence'),
    ],
    edges: [['upload', 'proc'], ['proc', 'state'], ['proc', 'vec'], ['ask', 'chat'], ['chat', 'vec'], ['vec', 'answer'], ['state', 'preview']],
    steps: [
      { id: 'mychatpdf-1', title: 'Processing, made visible', nodes: ['upload', 'proc', 'state'], text: 'MyChatPDF is a document workspace. After upload, a processing service extracts each PDF’s content and prepares it for retrieval, while a separate processing state lets the interface show progress and failures honestly.' },
      { id: 'mychatpdf-2', title: 'Scoped questions', nodes: ['ask', 'chat'], text: 'When someone asks a question, the chat route first resolves the user and the selected document. Authenticated dependencies keep each answer tied to the files that person actually chose.' },
      { id: 'mychatpdf-3', title: 'Retrieval with a source', nodes: ['vec', 'answer'], text: 'The vector service retrieves the most relevant passages and the chat service builds the answer from them, so every response keeps a path back to its source in the original document.' },
      { id: 'mychatpdf-4', title: 'Check the evidence', nodes: ['preview'], text: 'Preview and folder routes let people open the original PDF and organize their collection. The result is a workspace where you can ask quickly, then check the evidence for yourself.' },
    ],
  },
  'workforce-engine': {
    nodes: [
      n('req', 'REST / WebSocket', 'input', 0, 1, 'FastAPI endpoints'),
      n('roles', 'Declarative roles', 'data', 1, 0, 'Role + permitted tools'),
      n('router', 'Agent router', 'service', 1, 1),
      n('redis', 'Redis', 'data', 2, 0, 'Session context'),
      n('adapter', 'Runtime adapter', 'ai', 2, 1, 'Models + tools'),
      n('qdrant', 'Qdrant', 'data', 2, 2, 'Lifecycle memory'),
      n('esc', 'Escalation engine', 'guard', 3, 2, 'Threshold · rules · failures'),
      n('stream', 'Streamed response', 'output', 4, 1),
      n('human', 'Human review', 'human', 4, 2),
    ],
    edges: [['req', 'router'], ['roles', 'router'], ['router', 'adapter'], ['adapter', 'redis'], ['adapter', 'qdrant'], ['adapter', 'stream'], ['adapter', 'esc'], ['esc', 'human']],
    steps: [
      { id: 'workforce-1', title: 'Agents by role', nodes: ['req', 'roles', 'router'], text: 'The AI Workforce Engine is a runtime for specialist agents. REST and WebSocket endpoints reach an agent router, and each agent’s role and permitted tools load from declarative definition files.' },
      { id: 'workforce-2', title: 'Scoped memory', nodes: ['adapter', 'redis', 'qdrant'], text: 'A runtime adapter invokes the models and tools. Memory is scoped on purpose: Redis holds short-lived session context and Qdrant stores vector-backed lifecycle memory, so sessions, agents and customers stay separate.' },
      { id: 'workforce-3', title: 'Escalation is a path', nodes: ['esc', 'human'], text: 'Escalation is a first-class path, not an afterthought. A confidence threshold, a keyword rule or a tool failure can hand the interaction to human review instead of letting automation carry on.' },
      { id: 'workforce-4', title: 'One shared runtime', nodes: ['stream'], text: 'Everything else streams back to the caller. Teams can build new specialized flows on one shared runtime, while handoff and context boundaries stay explicit in the code.' },
    ],
  },
  'top-cars-n8n': {
    nodes: [
      n('hook', 'Webhook', 'input', 0, 1, 'Inbound lead message'),
      n('crm', 'GHL notes & history', 'external', 1, 1, 'Earlier context'),
      n('agent', 'AI agent', 'ai', 2, 1, 'Vehicle in view'),
      n('docs', 'Service docs', 'data', 2, 2, 'Google Docs reference'),
      n('ppf', 'Wrap & PPF', 'service', 3, 0, 'Sub-workflow'),
      n('coat', 'Coating & tint', 'service', 3, 1, 'Sub-workflows'),
      n('avail', 'Availability', 'service', 3, 2, 'Warranty · objections'),
      n('esc', 'Escalation', 'human', 3, 3, 'Off-hours routing'),
      n('reply', 'Reply + CRM update', 'output', 4, 1, 'Notes and fields'),
    ],
    edges: [['hook', 'crm'], ['crm', 'agent'], ['docs', 'agent'], ['agent', 'ppf'], ['agent', 'coat'], ['agent', 'avail'], ['agent', 'esc'], ['ppf', 'reply'], ['coat', 'reply'], ['avail', 'reply']],
    steps: [
      { id: 'topcars-1', title: 'Context first', nodes: ['hook', 'crm'], text: 'The Top Cars sales agent starts at an n8n webhook. Before it writes a word, it normalizes the message and pulls GoHighLevel notes and conversation history, so a repeat question builds on what was already said.' },
      { id: 'topcars-2', title: 'A coordinator', nodes: ['agent', 'docs'], text: 'An AI agent coordinates the conversation with the customer’s vehicle in view, and uses Google Docs as service reference material instead of guessing product details.' },
      { id: 'topcars-3', title: 'Specialist sub-workflows', nodes: ['ppf', 'coat', 'avail'], text: 'Specific questions go to specialist sub-workflows: wrap and paint protection, ceramic coating, tint, availability, warranty and objection handling, each keeping its knowledge separate from the coordinator.' },
      { id: 'topcars-4', title: 'Reply or hand off', nodes: ['reply', 'esc'], text: 'Structured output and conditional nodes decide the reply and whether CRM fields or notes are updated, while off-hours and escalation branches change the route when a person should step in.' },
    ],
  },
  'hotel-social-n8n': {
    nodes: [
      n('hook', 'Social event', 'input', 0, 1, 'Comment or DM'),
      n('norm', 'Normalize + context', 'service', 1, 1, 'CRM notes · history'),
      n('rules', 'Rule-first filter', 'guard', 2, 1, 'Keyword data'),
      n('llm', 'LLM chain', 'ai', 3, 0, 'Only when needed'),
      n('router', 'Decision router', 'service', 3, 1),
      n('slack', 'Slack approval', 'human', 4, 0, 'Approve or edit'),
      n('crm', 'CRM fields & tags', 'output', 4, 1),
      n('meta', 'Meta Graph action', 'external', 4, 2, 'Comment actions'),
    ],
    edges: [['hook', 'norm'], ['norm', 'rules'], ['rules', 'llm'], ['rules', 'router'], ['llm', 'router'], ['router', 'slack'], ['router', 'crm'], ['router', 'meta'], ['slack', 'crm']],
    steps: [
      { id: 'hotel-1', title: 'One shape for every event', nodes: ['hook', 'norm'], text: 'Hotels receive comments and messages across several channels. This n8n workflow normalizes each event into one shape and gathers CRM notes and conversation history before deciding anything.' },
      { id: 'hotel-2', title: 'Rules before models', nodes: ['rules', 'llm'], text: 'Known cases are settled by deterministic rules and keyword data first, which skips a model call entirely. Only messages that still need language understanding reach the LLM chain.' },
      { id: 'hotel-3', title: 'Route the decision', nodes: ['router', 'crm', 'meta'], text: 'A decision router then picks the path: update CRM fields or tags, take a comment action through the Meta Graph API, or ask a person first.' },
      { id: 'hotel-4', title: 'A human boundary', nodes: ['slack'], text: 'Sensitive or uncertain replies go to Slack. A reviewer approves or edits the draft, and the callback targets the original conversation, so nothing sensitive is published without a person.' },
    ],
  },
  'epulse-discovery': {
    nodes: [
      n('cat', 'Event category', 'input', 0, 1),
      n('hermes', 'Hermes Agent', 'service', 1, 0, 'Orchestrates discovery'),
      n('queries', 'Search queries', 'service', 1, 1),
      n('pages', 'Public page text', 'external', 2, 1),
      n('gemini', 'Gemini extraction', 'ai', 3, 1, 'Structured fields'),
      n('validate', 'Validation', 'guard', 4, 0, 'Missing or conflicting'),
      n('dedupe', 'Duplicate check', 'guard', 4, 2, 'Against existing rows'),
      n('sheet', 'Sheets review list', 'output', 5, 1, 'Source URL + confidence'),
    ],
    edges: [['cat', 'queries'], ['hermes', 'queries'], ['queries', 'pages'], ['pages', 'gemini'], ['gemini', 'validate'], ['gemini', 'dedupe'], ['validate', 'sheet'], ['dedupe', 'sheet']],
    steps: [
      { id: 'epulse-1', title: 'From a category', nodes: ['cat', 'hermes', 'queries'], text: 'EPulse narrows event research into a reviewable list. Orchestrated by Hermes Agent, the pipeline starts from a category and generates search queries for future trade shows and niche conferences.' },
      { id: 'epulse-2', title: 'Structured extraction', nodes: ['pages', 'gemini'], text: 'It collects public page text from the results and asks Gemini for structured event fields, the details a researcher would otherwise copy by hand from page after page.' },
      { id: 'epulse-3', title: 'Validate and deduplicate', nodes: ['validate', 'dedupe'], text: 'Every candidate is checked for missing or conflicting fields and compared with existing rows, so a duplicate updates its record instead of piling up as a new one.' },
      { id: 'epulse-4', title: 'Evidence for review', nodes: ['sheet'], text: 'The output lands in Google Sheets with a source URL and a confidence level on every row. Phase one deliberately stops there: no approvals, bookings, payments or outreach, just evidence for a person to review.' },
    ],
  },
  'trading-engine': {
    nodes: [
      n('feed', 'Market feed', 'input', 0, 0, 'WebSocket ticks'),
      n('broker', 'Broker data', 'external', 0, 2, 'Official candles'),
      n('capture', 'Tick capture', 'data', 1, 0, 'Parity review'),
      n('candles', 'Candle refresh', 'guard', 1, 2, 'Fails closed'),
      n('strategy', 'Strategy logic', 'service', 2, 1),
      n('gates', 'Readiness gates', 'guard', 3, 1, 'Preflight · lease · config'),
      n('sqlite', 'SQLite state', 'data', 3, 2, 'Durable execution state'),
      n('orders', 'Broker adapter', 'external', 4, 1, 'Orders'),
      n('recon', 'Reconciliation', 'service', 4, 2, 'Order book · callbacks'),
    ],
    edges: [['feed', 'capture'], ['broker', 'candles'], ['capture', 'strategy'], ['candles', 'strategy'], ['strategy', 'gates'], ['gates', 'orders'], ['gates', 'sqlite'], ['orders', 'recon'], ['sqlite', 'recon']],
    steps: [
      { id: 'trading-1', title: 'Evidence at the boundary', nodes: ['feed', 'capture', 'broker', 'candles'], text: 'A backtest can behave differently live. At the strategy boundary, this engine captures feed ticks for later parity review and refreshes candles from the broker’s official source.' },
      { id: 'trading-2', title: 'Fail closed', nodes: ['candles', 'strategy'], text: 'The refresh fails closed: if WebSocket-only data would change a backtest-to-live decision, the strategy waits for official candles instead of trading on numbers it cannot trust.' },
      { id: 'trading-3', title: 'Gated execution', nodes: ['gates', 'sqlite'], text: 'Execution is disabled by default. Going live needs an eligible account, broker and market-data preflight, a durable leader lease and explicit live configuration, with execution state kept in SQLite.' },
      { id: 'trading-4', title: 'Reconcile everything', nodes: ['orders', 'recon'], text: 'Orders go through a broker adapter and are reconciled against the broker’s order book. Callbacks are deduplicated and matched to engine-owned correlation IDs, so operators can trace why a trade did or did not happen.' },
    ],
  },
  sketchapaw: {
    nodes: [
      n('build', 'Guided builder', 'input', 0, 1, 'Style · background · text'),
      n('route', 'Preview route', 'guard', 1, 1, 'Validate photo + owner'),
      n('files', 'Shopify Files', 'data', 1, 2, 'Reference photo'),
      n('job', 'Image-generation job', 'ai', 2, 1),
      n('metaobj', 'Metaobjects', 'data', 2, 2, 'Jobs & assets'),
      n('checkout', 'Checkout', 'service', 3, 0),
      n('preview', 'Preview & format', 'output', 3, 1),
      n('webhook', 'Paid-order webhook', 'guard', 4, 0, 'Verified event'),
      n('review', 'Artwork review', 'human', 4, 2, 'Admin queue'),
    ],
    edges: [['build', 'route'], ['route', 'files'], ['route', 'job'], ['job', 'metaobj'], ['job', 'preview'], ['preview', 'checkout'], ['checkout', 'webhook'], ['metaobj', 'review'], ['webhook', 'review']],
    steps: [
      { id: 'sketchapaw-1', title: 'A guided build', nodes: ['build'], text: 'SketchAPaw turns a pet photo into a custom portrait. Its Hydrogen storefront guides the customer through style, background, personalization, preview, format and checkout, one clear step at a time.' },
      { id: 'sketchapaw-2', title: 'Validate first', nodes: ['route', 'files'], text: 'The preview route validates file type, dimensions, pet context and requester identity before anything is generated, and stores the reference photo in Shopify Files.' },
      { id: 'sketchapaw-3', title: 'Owned preview jobs', nodes: ['job', 'metaobj', 'preview'], text: 'Only then does it create an image-generation job. Shopify metaobjects record jobs and assets, and ownership checks keep each preview tied to the guest or customer who asked for it.' },
      { id: 'sketchapaw-4', title: 'Paid entitlement', nodes: ['checkout', 'webhook', 'review'], text: 'After checkout, a verified paid-order webhook unlocks the final artwork, keeping preview access separate from paid entitlement, while staff review production jobs in an admin queue.' },
    ],
  },
  'wrap-quote-agent': {
    nodes: [
      n('hook', 'GHL webhook', 'input', 0, 1, 'Any channel'),
      n('vision', 'Photo analysis', 'ai', 1, 0, 'Vehicle → CRM notes'),
      n('norm', 'Normalize', 'service', 1, 1, 'History · notes · photo'),
      n('router', 'Router model', 'ai', 2, 1, 'Services + vehicles'),
      n('trivial', 'Short reply', 'output', 2, 2, 'Greetings · spam ignored'),
      n('retrieve', 'Vector retrieval', 'data', 3, 0, 'Supabase · intent filter'),
      n('pricing', 'Catalog pricing', 'service', 3, 2, 'Price tiers · code'),
      n('gen', 'Grounded reply', 'ai', 4, 1, 'On / off-hours persona'),
      n('deliver', 'CRM field + flags', 'output', 5, 1, 'Escalation flag'),
    ],
    edges: [['hook', 'norm'], ['norm', 'vision'], ['vision', 'router'], ['norm', 'router'], ['router', 'trivial'], ['router', 'retrieve'], ['router', 'pricing'], ['retrieve', 'gen'], ['pricing', 'gen'], ['gen', 'deliver']],
    steps: [
      { id: 'wrap-1', title: 'Message and photo', nodes: ['hook', 'norm', 'vision'], text: 'This n8n sales agent answers a vehicle-wrap shop’s enquiries. A normalize step turns any channel into one message with history and notes, and when a customer sends a photo, image analysis profiles the car.' },
      { id: 'wrap-2', title: 'A cheap, fast router', nodes: ['router', 'trivial'], text: 'A small router model reads the message, photo and history to work out which services and vehicles are in play. Greetings get a quick, friendly reply, and obvious spam is ignored.' },
      { id: 'wrap-3', title: 'Deterministic lookups', nodes: ['retrieve', 'pricing'], text: 'Then come two deterministic lookups: service knowledge from a Supabase vector store, filtered in code to what was asked, and prices computed in code from the catalog’s price tiers, never invented by a model.' },
      { id: 'wrap-4', title: 'One grounded reply', nodes: ['gen', 'deliver'], text: 'One generation step writes the reply in an on-hours or off-hours persona, grounded only in that context. Escalations set a flag for staff, and the reply lands in a CRM field that the shop’s existing automation sends.' },
    ],
  },
  'social-autonomous-n8n': {
    nodes: [
      n('hook', 'GHL webhook', 'input', 0, 1, 'FB · IG · TikTok'),
      n('norm', 'Normalize by shape', 'service', 1, 1, 'History + notes'),
      n('cid', 'Save comment ID', 'data', 1, 2, 'For the hide workflow'),
      n('filter', 'ManyChat pre-filter', 'guard', 2, 1, 'Exact match · sheet'),
      n('kb', 'Notion knowledge', 'data', 3, 0, 'Live system prompt'),
      n('llm', 'AI decision', 'ai', 3, 1, 'Anthropic · OpenAI fallback'),
      n('like', 'Meta like', 'external', 4, 0, 'Kept FB comments'),
      n('act', 'CRM fields & tags', 'output', 4, 1, 'GoHighLevel delivers'),
      n('log', 'Tracker sheet', 'data', 4, 2, 'Every decision'),
    ],
    edges: [['hook', 'norm'], ['norm', 'cid'], ['norm', 'filter'], ['filter', 'llm'], ['kb', 'llm'], ['llm', 'like'], ['llm', 'act'], ['llm', 'log'], ['filter', 'log']],
    steps: [
      { id: 'social-1', title: 'Every channel, one shape', nodes: ['hook', 'norm', 'cid'], text: 'This is the autonomous mode of the hotel social workflow. Facebook, Instagram and TikTok comments and messages arrive through GoHighLevel, get normalized by their shape, and comments have their IDs saved for a later hide workflow.' },
      { id: 'social-2', title: 'Stay silent when needed', nodes: ['filter'], text: 'An exact-match pre-filter stays silent on ManyChat funnel replies, so guests are never answered twice. The phrases live in a Google Sheet, so the client can change them without touching code.' },
      { id: 'social-3', title: 'Six possible actions', nodes: ['kb', 'llm'], text: 'Messages that need judgment go to the model, with a system prompt built live from a Notion knowledge base. Anthropic’s model picks one of six actions, OpenAI takes over if it fails, and unreadable output escalates instead of replying.' },
      { id: 'social-4', title: 'Act, then log', nodes: ['act', 'like', 'log'], text: 'The decision becomes CRM field writes or tags, and GoHighLevel delivers the reply. Kept Facebook comments get a like through the Meta Graph API, and every message is logged to a tracker sheet as the audit trail.' },
    ],
  },
};

export const homeTour: TourStep[] = [
  { id: 'tour-hero', sheet: 'Who', title: 'Meet Priyansh', target: '#main .hero', text: 'Meet Priyansh Dobariya, a full-stack and applied AI engineer based in India. He builds web products, LLM applications and multi-agent systems, from the interface to the API, and from the first idea to production.' },
  { id: 'tour-about', sheet: 'How', title: 'How he works', target: '#about', text: 'He thinks in systems: the interface people touch, the services that do the work, and the intelligence that makes a product useful. The principles are simple. Build for people, and care about the details.' },
  { id: 'tour-toolkit', sheet: 'Stack', title: 'What he builds with', target: '#toolkit', text: 'The toolkit spans the whole stack: React and Next.js interfaces, Node.js, NestJS and Python services, databases and Redis caching, and the applied AI on top, from retrieval pipelines to agent orchestration.' },
  { id: 'tour-growstack', sheet: 'Work 01', title: 'Growstack AI', target: '#growstack', project: 0, text: 'Start with Growstack. Priyansh built the Python backend that turns plain-English business questions into inspectable ClickHouse filters, with linked company and people results across a three-hundred-million-record architecture.' },
  { id: 'tour-urecruits', sheet: 'Work 02', title: 'uRecruits', target: '#urecruits', project: 1, text: 'At uRecruits, he built the multi-agent service: a supervisor that routes recruiter requests to specialist agents for jobs, workflows, assessments and interview scheduling, with a confirmation gate before changes.' },
  { id: 'tour-zyberon', sheet: 'Work 03', title: 'Zyberon AI', target: '#zyberon', project: 2, text: 'And Zyberon, which he built from scratch: one Shopify workspace connecting support, product pages, ad creative, campaigns and profit analysis, with n8n automation behind a Next.js dashboard.' },
  { id: 'tour-more', sheet: 'Work +', title: 'Thirteen case studies', target: '#more-work', text: 'Beyond these, the work runs from voice agents and document chat to n8n sales automations, trading infrastructure and personalized commerce. Every project page has a narrated live preview of how it works.' },
  { id: 'tour-experience', sheet: 'Journey', title: 'Experience', target: '#experience', text: 'Since September 2023 he has been a software engineer in applied AI at Bitontree, building production AI across analytics, ecommerce, recruitment and automation, and owning projects from discovery to delivery.' },
  { id: 'tour-contact', sheet: 'Contact', title: 'Let’s talk', target: '#contact', text: 'If you have something in mind, the form right here goes straight to his inbox. Thanks for listening. Open any project to hear how it works, part by part.' },
];

/** Every narrated line on the site, in a stable order (used by the voice scripts). */
/** Every narrated line with its voice: the home tour first, then projects in site order. */
export function allNarration(): { text: string; cast: Cast; turn: number }[] {
  return [
    ...homeTour.map((step, turn) => ({ text: step.text, cast: 'tour' as const, turn })),
    ...Object.values(architectures).flatMap(arch => arch.steps.map((step, turn) => ({ text: step.text, cast: 'walkthrough' as const, turn }))),
  ];
}
