// Spoken chapters for the narrated live previews. On these project pages the
// live preview is the walkthrough: the voice reads one chapter while the
// autopilot does that part in the real interface, and `tag` names what runs
// underneath. Every claim comes from the walkthrough evidence in
// lib/narration.ts and the preview captions, which follow lib/content.ts.
//
// Imported by the browser bundle and by Node scripts (scripts/generate-voice.mjs),
// so it must stay free of runtime imports.
import type { Cast } from './voice';

export type PreviewChapter = { title: string; tag: string; text: string };

export const previewNarration: Record<string, PreviewChapter[]> = {
  growstack: [
    { title: 'A plain question', tag: 'FastAPI · chat manager', text: 'Growstack starts with a plain business question. Priyansh built the Python service behind it: FastAPI routes hand each question to a chat manager, which works out what data the user is after.' },
    { title: 'Structured filters', tag: 'LangGraph filter graph', text: 'A separate LangGraph filter graph classifies the intent, turns away anything that is not a business question, calls tools when it needs more, and returns a structured filter object instead of a vague answer.' },
    { title: 'Filters become SQL', tag: 'QueryGenerator → ClickHouse', text: 'Apply sends those filters to a dedicated query generator, which turns them into ClickHouse SQL. One sentence reaches a company and people architecture built for more than three hundred million records.' },
    { title: 'Companies to people', tag: 'Linked companies ↔ people', text: 'Ask about people instead, and people filters are added, so the results are contacts linked to their companies. The applied filters stay visible, so anyone can check exactly how the question was read.' },
    { title: 'Net new or saved', tag: 'Export tracking', text: 'Exports are tracked too, so records already saved stay apart from net-new ones. That is Growstack: plain questions in, inspectable filters and linked results out.' },
  ],
  urecruits: [
    { title: 'One conversation', tag: 'NestJS · tenant context', text: 'Recruiters talk to uR Agent in plain English. Priyansh built the agent service behind it: a NestJS API reads the company, user and permissions from the token, so every request carries tenant context.' },
    { title: 'A supervisor routes', tag: 'LangGraph supervisor', text: 'A LangGraph supervisor reads the conversation and routes this request to the job specialist, which drafts the job. A checkpointer keeps session state, so a half-finished post continues with the same specialist.' },
    { title: 'Confirm first', tag: 'Pending-action confirmation gate', text: 'Nothing changes until the recruiter confirms. Changes wait at a pending-action confirmation gate, and the reply comes back as complete JSON or as streamed server-sent events.' },
    { title: 'Another specialist', tag: 'Interview scheduling specialist', text: 'A scheduling request goes to a different specialist. Five specialists own their own tools: jobs, hiring workflows, assessments, interview scheduling, and a read-only assistant.' },
    { title: 'Read-only answers', tag: 'Read-only assistant', text: 'Read-only questions go to the general assistant, which cannot change anything. Actions that create or schedule always go to the specialist built for them.' },
  ],
  zyberon: [
    { title: 'One workspace', tag: 'Next.js · Supabase', text: 'Zyberon is a Shopify operations platform Priyansh built from scratch. One Next.js dashboard on Supabase brings the store, the Meta account and nine AI workers into the same context.' },
    { title: 'Products from Shopify', tag: 'Shopify store context', text: 'The AI Ad Maker pulls a product straight from the connected Shopify store, so the creative starts from the store’s own product details.' },
    { title: 'Background generation', tag: 'n8n webhook · async', text: 'Generation runs in the background: accepted batches go to an n8n webhook as pending requests, so slow creative work stays asynchronous and each creative appears as it finishes.' },
    { title: 'Review the creative', tag: 'Creative review', text: 'Open a creative to review its ad copy, or send it straight to a Meta campaign.' },
    { title: 'Build a campaign', tag: 'Meta Ads Generator', text: 'The same product feeds the Meta Ads Generator. The seller picks the creative, audience, countries and budget for the campaign.' },
    { title: 'Checks before work', tag: 'Server action · plan limits', text: 'Before anything leaves the app, the server action authenticates, resolves the account and checks plan limits. Only then is the request queued, and usage counts once it is accepted.' },
    { title: 'Paused for review', tag: 'Meta campaign status', text: 'Each campaign lands in Meta as paused ad sets, ready for review, and campaign status and Meta IDs flow back to the dashboard, so sellers see progress and failures in one place.' },
  ],
  'voice-agent': [
    { title: 'Campaigns and state', tag: 'FastAPI · MongoDB', text: 'The AI Voice Agent handles first calls with outbound leads. A FastAPI backend manages the campaign queue and keeps each prospect’s state in MongoDB.' },
    { title: 'Starting the call', tag: 'Initiation service → Retell AI', text: 'A dedicated initiation service starts the call through Retell AI, and the transcript streams live. Campaign logic stays separate from how calls are placed.' },
    { title: 'Objection to meeting', tag: 'Calendly scheduling', text: 'The prospect pushes back. The agent handles the objection and, when it fits, moves straight to scheduling through the Calendly integration.' },
    { title: 'Outcome drives the next step', tag: 'Post-call analysis', text: 'The call ends and post-call analysis fills in the prospect record. The outcome decides what happens next, and the conversational context carries forward.' },
    { title: 'Recovery built in', tag: 'Scheduler jobs · retries', text: 'No answer on the next call, so a scheduler job retries tomorrow, built on the stored prospect state instead of starting over.' },
    { title: 'One set of records', tag: 'Campaign dashboard', text: 'The dashboard updates from the same records while the queue keeps dialing, so every lead’s stage is visible in one place.' },
  ],
  mychatpdf: [
    { title: 'Processing, made visible', tag: 'Processing service · state', text: 'MyChatPDF is a document workspace. After upload, a processing service extracts the PDF’s content for retrieval, and a separate processing state lets the interface show progress honestly.' },
    { title: 'Scoped questions', tag: 'Chat route · selected document', text: 'Ask a question. The chat route resolves the user and the selected document first, so the answer is tied to the files that person chose, and it cites the pages it used.' },
    { title: 'Retrieval with a source', tag: 'Vector retrieval', text: 'The vector service retrieves the most relevant passages and the answer is built from them, so each citation opens the exact passage in the original PDF.' },
    { title: 'Follow-ups', tag: 'Conversation context', text: 'Follow-up questions keep the conversation’s context, so people can dig deeper without repeating themselves.' },
    { title: 'Honest answers', tag: 'Preview routes · evidence', text: 'If the document doesn’t say, the answer says so. Ask quickly, then open the original PDF and check the evidence for yourself.' },
  ],
  'workforce-engine': [
    { title: 'Agents by role', tag: 'Agent router · role files', text: 'The AI Workforce Engine is a runtime for specialist agents. A task names an industry and an agent, and the router loads that agent’s role and permitted tools from a definition file.' },
    { title: 'Tools and streaming', tag: 'Runtime adapter · event stream', text: 'A runtime adapter invokes the model and tools. The agent thinks, calls tools and streams its answer back as events, with Redis holding session context and Qdrant holding longer memory.' },
    { title: 'A human gate', tag: 'Approval gate', text: 'A purchase order needs a person, so the job pauses at an approval gate instead of letting automation carry on.' },
    { title: 'Resume where it paused', tag: 'Approval → resume', text: 'Approve it and the job resumes where it paused, then completes. Handoff and context boundaries stay explicit in the code.' },
    { title: 'Escalation is a path', tag: 'Escalation rules', text: 'A refund request hits an escalation keyword. A keyword rule, a confidence threshold or a tool failure can hand work to human review, and here the reviewer rejects it, so no refund runs.' },
  ],
  'top-cars-n8n': [
    { title: 'Context first', tag: 'n8n webhook · GoHighLevel', text: 'A customer texts the shop, and a CRM webhook starts this n8n workflow. Before it writes a word, it pulls GoHighLevel notes and conversation history.' },
    { title: 'A coordinator agent', tag: 'AI agent · specialist tools', text: 'Nodes run in order: CRM context first, then the AI agent, which calls a specialist tool for tint instead of guessing product details.' },
    { title: 'Every step inspectable', tag: 'Node input and output', text: 'Each step keeps its input and output, so any run can be opened and checked node by node. The items here are sample data.' },
    { title: 'Hand off to a person', tag: 'Escalation branch', text: 'Asking for a person takes the escalation branch, so the conversation is handed off to the team instead of answered by the agent.' },
    { title: 'Written back to the CRM', tag: 'Structured output → CRM', text: 'Structured output decides what is saved: the reply, the vehicle and the hand-off are written to the customer’s CRM contact.' },
  ],
  'hotel-social-n8n': [
    { title: 'One shape for every event', tag: 'Webhook · normalize', text: 'A guest sends the hotel an Instagram message, and a CRM webhook starts the workflow. Each event is normalized into one shape, with CRM notes and history gathered first.' },
    { title: 'Rules before models', tag: 'Rules → LLM chain', text: 'Deterministic rules run first. No rule settles this message, so it reaches the language model, which drafts reply options.' },
    { title: 'A human boundary', tag: 'Slack review', text: 'Nothing is sent yet. Three drafts wait for a person in Slack, so nothing sensitive is published without a reviewer.' },
    { title: 'Approval callback', tag: 'Second webhook', text: 'The approval click calls a second webhook, which starts its own execution and targets the original conversation.' },
    { title: 'No model needed', tag: 'Keyword rules', text: 'Spam is settled by deterministic rules and keyword data alone, skipping the model call entirely.' },
  ],
  'epulse-discovery': [
    { title: 'From a category', tag: 'Hermes Agent · queries', text: 'EPulse narrows event research into a reviewable list. Pick a category and a state, and the pipeline, orchestrated by Hermes Agent, turns them into search queries.' },
    { title: 'Public pages only', tag: 'Page collection', text: 'It collects text from public pages in the results. Login pages and paywalls are skipped, not bypassed.' },
    { title: 'Structured extraction', tag: 'Gemini · validation', text: 'Gemini extracts structured event fields, the details a researcher would otherwise copy by hand. Validation, scoring and state policy then filter the candidates.' },
    { title: 'No duplicates', tag: 'Deduplication', text: 'One page matches an existing row, so that row is updated instead of piling up as a new one.' },
    { title: 'Evidence for review', tag: 'Google Sheets output', text: 'Every row lands in Google Sheets with a source URL and a confidence level. Open a row to check the extracted fields, the evidence and the score.' },
    { title: 'Phase one stops here', tag: 'Review only', text: 'Phase one deliberately stops there. It never approves, books, pays or contacts organisers: it gives a person evidence to review.' },
  ],
  'trading-engine': [
    { title: 'Gated execution', tag: 'Preflight gates · SQLite', text: 'Before the open, the engine checks every live-execution gate: an eligible account, broker and market-data preflight, a durable leader lease and explicit live configuration.' },
    { title: 'Evidence at the boundary', tag: 'Feed capture', text: 'The market opens and a synthetic feed streams one-minute candles. At the strategy boundary, the engine captures feed ticks for later parity review.' },
    { title: 'A paper order', tag: 'Strategy · entry checks', text: 'The Gap15 strategy flags a setup. Every entry check passes, so a paper order goes in.' },
    { title: 'Fail closed', tag: 'Official candle refresh', text: 'A second setup fails the official candle refresh, so it is blocked. The engine waits for the broker’s official candles instead of trading on numbers it cannot trust.' },
    { title: 'Reconcile everything', tag: 'Broker adapter · reconciliation', text: 'Take-profit hits and the exit fills. Orders are reconciled against the order book, and callbacks are matched to engine-owned correlation IDs, so every trade can be traced.' },
    { title: 'Live stays locked', tag: 'Execution off by default', text: 'Live trading stays locked. Execution is disabled by default, and this build can never place a real order.' },
  ],
  sketchapaw: [
    { title: 'Validate first', tag: 'Preview route · checks', text: 'SketchAPaw turns a pet photo into a custom portrait. The photo is checked for file type, dimensions and pet context before any artwork job starts.' },
    { title: 'Pick a style', tag: 'Hydrogen guided build', text: 'The Hydrogen storefront guides each step. Pick an art style, and this preview swaps in that style’s pre-rendered sample.' },
    { title: 'Scenes and pricing', tag: 'Order options', text: 'Choose a background next. Premium scenes add fifteen dollars to the order.' },
    { title: 'Owned previews', tag: 'Shopify metaobjects', text: 'Add a name, then approve the preview. Shopify metaobjects record each job, and ownership checks keep a preview tied to the customer who asked for it.' },
    { title: 'Format and frame', tag: 'Product options', text: 'Choose a format, size and frame, then see the portrait on a sample wall.' },
    { title: 'Paid entitlement', tag: 'Paid-order webhook', text: 'The cart lists every line. After a real checkout, a verified paid-order webhook unlocks the final artwork. Checkout is off in this preview.' },
  ],
  'wrap-quote-agent': [
    { title: 'Message and photo', tag: 'CRM webhook · photo analysis', text: 'A customer asks what tint costs and sends a photo of the truck. The CRM webhook brings in the message with its history and notes, and a vision model profiles the vehicle and saves it to the contact’s notes.' },
    { title: 'A fast router', tag: 'Router · fallback model', text: 'A fast router model reads the message, photo and history and names the service and the vehicle. If it fails, a second model takes over, and greetings or spam never reach the costly steps.' },
    { title: 'Prices from the catalog', tag: 'Price tiers · pricing in code', text: 'Service knowledge comes from a Supabase vector store, filtered to tint. The price tiers come from a pricing sub-workflow, and the quote is computed in code, never invented by a model.' },
    { title: 'One grounded reply', tag: 'Persona · CRM field · tracker', text: 'One step writes the reply in the shop’s business-hours voice. It lands in a CRM field the shop’s automation sends, and every run is logged to Supabase and the tracker sheet.' },
    { title: 'Escalate to staff', tag: 'Escalation flag → CRM', text: 'A problem report gets no quote. The router flags it, the reply is a short handoff, and a staff flag is set on the contact so a person takes over.' },
  ],
  'social-autonomous-n8n': [
    { title: 'Every channel, one shape', tag: 'GoHighLevel webhook · normalize', text: 'This is the autonomous mode of the hotel social workflow. A guest comments on a Facebook post, and the event arrives through GoHighLevel and is normalized by its shape.' },
    { title: 'The model decides', tag: 'Notion prompt · fallback model', text: 'No ManyChat phrase matches, so the model decides, with a system prompt built live from a Notion knowledge base. Anthropic’s model picks the action, and OpenAI takes over if it fails.' },
    { title: 'Act directly', tag: 'CRM fields · Meta Graph API', text: 'There is no approval step in this mode. The reply goes to a CRM field for delivery, and the comment gets a like through the Meta Graph API.' },
    { title: 'Stay silent when needed', tag: 'Exact-match pre-filter', text: 'An exact ManyChat phrase is left to ManyChat, with no model call, so guests are never answered twice. The phrases live in a Google Sheet the client can edit.' },
    { title: 'Act, then log', tag: 'Tracker sheet audit log', text: 'Every decision is appended to the tracker sheet, which serves as the audit trail.' },
  ],
};

/** The preview chapters as narration lines, for the voice scripts. Chapters take turns through the walkthrough voices. */
export function previewLines(): { text: string; cast: Cast; turn: number }[] {
  return Object.values(previewNarration).flatMap(chapters => chapters.map((chapter, turn) => ({ text: chapter.text, cast: 'walkthrough' as const, turn })));
}
