// Sample-data engine for the Workforce Engine trace viewer. Pure TypeScript, no React.
//
// Shapes follow the source repository: stream events from core/streaming.py
// (text_delta, tool_call_start, tool_call_end, escalation, stream_complete), job
// states and the approval gate from core/jobs/engine.py (running,
// awaiting_approval, completed, failed, rejected; resume_job approved/rejected),
// job log lines from api/routes/demo.py ({agent_id, phase, log_type, message}) and
// the frontmatter of each role file (name, role, model, tools, escalation rules).
// Role summaries, replies and every record here are written for this preview:
// no prompt text, customer data or real results are copied.

export type Industry = 'accounting' | 'ecommerce' | 'freight' | 'healthcare' | 'legal' | 'real_estate' | 'recruitment' | 'saas';
export type JobState = 'running' | 'awaiting_approval' | 'completed' | 'failed' | 'rejected';
export type Kind = 'run' | 'router' | 'role' | 'memory' | 'agent' | 'llm' | 'tool' | 'check' | 'escalation' | 'gate';
export type SpanStatus = 'running' | 'ok' | 'error' | 'waiting' | 'skipped' | 'rejected';
export type EventType = 'text_delta' | 'tool_call_start' | 'tool_call_end' | 'escalation' | 'stream_complete';
export type Decision = 'approved' | 'rejected';
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
export type Meta = Record<string, string>;

export interface Span { id: string; parent: string | null; kind: Kind; name: string; note?: string; start: number; end: number | null; status: SpanStatus; input?: Json; output?: Json; meta?: Meta }
export interface Log { at: number; agent_id: string; phase: string; log_type: 'think' | 'result'; message: string }
export interface Ev { at: number; type: EventType; data: Json; n?: number }
export interface Approval { id: string; type: string; target: string; title: string; message: string; detail: string; approve: string; reject: string; payload: Json; decision?: Decision }
export interface Usage { input_tokens: number; output_tokens: number }
export interface Escalation { reason: string; target: string; urgency: string }

type Beat =
  | { at: number; op: 'open'; span: Span }
  | { at: number; op: 'close'; id: string; status: SpanStatus; output?: Json; meta?: Meta }
  | { at: number; op: 'log'; log: Log }
  | { at: number; op: 'text'; text: string; para?: boolean }
  | { at: number; op: 'event'; event: Ev }
  | { at: number; op: 'escalate'; escalation: Escalation }
  | { at: number; op: 'gate'; approval: Approval; span: string }
  | { at: number; op: 'end'; state: 'completed' | 'failed' | 'rejected'; error?: string };

type Scenario = 'reorder' | 'refund' | 'reconcile' | 'reschedule' | 'generic';

export interface Job {
  id: string; industry: Industry; agent: string; task: string; source: 'chat' | 'scheduled'; ago: string; scenario: Scenario;
  state: JobState; clock: number; spans: Span[]; logs: Log[]; events: Ev[]; text: string;
  approval: Approval | null; escalation: Escalation | null; error: string | null; usage: Usage | null;
  beats: Beat[]; next: number; seq: number; ids: { run: string; agent: string; gate?: string };
}

// ---------------------------------------------------------------------------
// Industries and the role files shown in the viewer (a subset of the repository).
// ---------------------------------------------------------------------------

export const INDUSTRIES: { key: Industry; label: string }[] = [
  { key: 'accounting', label: 'Accounting' }, { key: 'ecommerce', label: 'E-commerce' }, { key: 'freight', label: 'Freight' },
  { key: 'healthcare', label: 'Healthcare' }, { key: 'legal', label: 'Legal' }, { key: 'real_estate', label: 'Real estate' },
  { key: 'recruitment', label: 'Recruitment' }, { key: 'saas', label: 'SaaS' },
];

interface Probe { tool: string; input: (task: string) => Json; output: Json; ms: number }
export interface AgentDef {
  industry: Industry; name: string; role: string; summary: string; model: string; memory: 'customer' | 'ops' | false;
  tools: string[]; keywords: string[]; threshold: number; target: string; channels: string[]; schedule?: string;
  samples: string[]; probes: Probe[]; reply: string; escalated?: string;
}

const orderIn = (task: string) => task.match(/#?\b(\d{4,6})\b/)?.[1] ?? null;
const excerpt = (text: string, n = 60) => text.length > n ? `${text.slice(0, n - 1)}…` : text;

export const AGENTS: AgentDef[] = [
  {
    industry: 'ecommerce', name: 'track', role: 'Order Tracking Agent', model: 'gpt-5.2', memory: 'customer',
    summary: 'Answers where-is-my-order questions from order and shipment tracking data, on the customer’s channel.',
    tools: ['get_order_status', 'get_order_history', 'get_shipment_tracking', 'send_whatsapp_message', 'send_email'],
    keywords: ['lost package', 'damaged', 'stolen', 'missing', 'refund demand'], threshold: 0.6, target: 'customer_support_lead', channels: ['whatsapp', 'email'],
    samples: ['Where is my order #50419?', 'My parcel says delivered but it is missing.'],
    probes: [
      { tool: 'get_order_status', input: task => ({ order_id: orderIn(task) ?? 'latest' }), output: { status: 'shipped', shipped: 'yesterday' }, ms: 280 },
      { tool: 'get_shipment_tracking', input: task => ({ order_id: orderIn(task) ?? 'latest' }), output: { carrier: 'UPS', last_scan: 'regional hub, this morning', eta: '1–2 business days' }, ms: 420 },
    ],
    reply: 'Your order has shipped. The last carrier scan was at the regional hub this morning, and delivery is expected in 1–2 business days. I will message you if that changes.',
  },
  {
    industry: 'ecommerce', name: 'reorder-alert', role: 'Reorder Alert Agent', model: 'gemini-2.5-flash', memory: 'ops',
    summary: 'Watches stock against open purchase orders and supplier lead times, and raises purchase orders for a person to approve.',
    tools: ['get_latest_inventory_snapshot', 'get_open_purchase_orders', 'analyze_open_po_coverage', 'analyze_warehouse_stock_balance', 'get_supplier_catalog', 'create_po_approval_request', 'post_founder_alert', 'write_audit_log_entry'],
    keywords: ['critical stockout', 'out of stock', 'urgent', 'supplier failed', 'inbound delayed'], threshold: 0.4, target: 'inventory_manager', channels: ['web', 'email'],
    samples: ['Walnut desk organiser is selling fast. Check stock and reorder if needed.', 'Supplier failed to confirm the inbound order for linen napkins.'],
    probes: [{ tool: 'get_latest_inventory_snapshot', input: () => ({ client_id: 'demo' }), output: { snapshot: '06:00 UTC', skus: 48, below_reorder_point: 0 }, ms: 340 }],
    reply: 'I checked the latest inventory snapshot: no SKU is below its reorder point right now, so there is nothing to approve. Name a product or SKU and I will show its cover and open purchase orders.',
  },
  {
    industry: 'ecommerce', name: 'return', role: 'Returns Processing Agent', model: 'gpt-5.2', memory: 'customer',
    summary: 'Takes a customer through a return: checks the order, its eligibility and any open return, then creates the return or exchange.',
    tools: ['get_order_status', 'check_return_eligibility', 'check_existing_return', 'create_return', 'create_exchange', 'get_shipment_tracking'],
    keywords: ['legal action', 'fraud', 'warranty claim', 'exchange not available', 'damaged in transit', 'non-returnable defect'], threshold: 0.6, target: 'returns_manager', channels: ['whatsapp', 'email'],
    samples: ['Order #48213 arrived damaged in transit. I would like a refund.', 'I want to return order #51007, the size is wrong.'],
    probes: [
      { tool: 'get_order_status', input: task => ({ order_id: orderIn(task) ?? 'latest' }), output: { status: 'delivered', delivered: '5 days ago', items: 1 }, ms: 300 },
      { tool: 'check_return_eligibility', input: task => ({ order_id: orderIn(task) ?? 'latest' }), output: { eligible: true, days_left: 25 }, ms: 240 },
    ],
    reply: 'I found the order and it is eligible for a return, with 25 days left in the window. Would you like a refund or an exchange? Once you choose, I will create the return and email a prepaid label.',
  },
  {
    industry: 'ecommerce', name: 'shipstation-reconciliation-agent', role: 'Shipping Reconciliation Manager', model: 'gpt-5.2', memory: false, schedule: '06:00 UTC daily',
    summary: 'Runs on a daily schedule: compares fulfilled store orders with shipping records and reports the mismatches.',
    tools: ['get_latest_inventory_snapshot', 'run_and_report_reconciliation', 'store_reconciliation_result', 'write_audit_log_entry'],
    keywords: ['api auth failure', 'shopify 401', 'shipstation 401'], threshold: 0.8, target: 'ops_manager', channels: [],
    samples: ['Run yesterday’s reconciliation and summarise the mismatches.', 'We are seeing a Shopify 401 on the nightly sync.'],
    probes: [
      { tool: 'run_and_report_reconciliation', input: () => ({ date: 'yesterday' }), output: { orders_checked: 214, mismatches: 2 }, ms: 760 },
      { tool: 'store_reconciliation_result', input: () => ({ date: 'yesterday' }), output: { stored: true }, ms: 160 },
    ],
    reply: 'Reconciliation for yesterday: 214 fulfilled orders checked and 2 have no matching shipment. Both are in the ops report with their order numbers and fulfilment times.',
  },
  {
    industry: 'healthcare', name: 'appointment-booking', role: 'Appointment Booking Agent', model: 'gemini-2.5-flash', memory: 'customer',
    summary: 'Finds doctors and open slots, and books, moves or cancels a patient’s appointments.',
    tools: ['get_current_date', 'search_doctors', 'get_doctor_slots_for_date', 'get_doctor_slots_range', 'hold_and_request_appointment', 'cancel_my_appointment', 'reschedule_my_appointment', 'get_my_appointments', 'get_my_profile', 'update_user_profile', 'resolve_appointment_date'],
    keywords: ['emergency', 'chest pain', 'severe bleeding', 'suicidal', 'unconscious'], threshold: 0.4, target: 'clinical_staff', channels: ['api'],
    samples: ['Move my Thursday check-up with Dr. Osei to next week, mornings only.', 'Book me a dermatology appointment this month.'],
    probes: [
      { tool: 'get_my_appointments', input: () => ({ patient: 'current user' }), output: { appointments: [{ doctor: 'Dr. Ama Osei', when: 'Mon 09:00', type: 'Check-up' }] }, ms: 260 },
      { tool: 'get_doctor_slots_range', input: () => ({ range: 'next 7 days' }), output: { slots: ['Tue 10:30', 'Wed 14:15', 'Fri 08:45'] }, ms: 380 },
    ],
    reply: 'You have a check-up with Dr. Osei on Monday at 09:00. For another visit, the next open slots are Tuesday 10:30, Wednesday 14:15 and Friday 08:45. Shall I hold one?',
    escalated: 'If this is an emergency, call your local emergency number now. I have also alerted the clinical team so a person can follow up.',
  },
  {
    industry: 'legal', name: 'intake', role: 'Client Intake', model: 'gpt-5.2', memory: 'customer',
    summary: 'Qualifies new client enquiries and gathers what is needed to book a first consultation.',
    tools: [], keywords: ['criminal', 'emergency', 'restraining order', 'urgent injunction'], threshold: 0.5, target: 'senior_partner', channels: ['email'],
    samples: ['I was let go last week and think it was unfair. Can I book a consultation?', 'I need an urgent injunction against my landlord.'],
    probes: [],
    reply: 'Thanks for getting in touch. So we can check whether we are able to help, please share a short summary of what happened, the key dates and who the other party is. I will then offer you a first consultation slot.',
  },
  {
    industry: 'legal', name: 'research', role: 'Case Assistant', model: 'gpt-5.2', memory: 'ops',
    summary: 'Helps with case-law lookups and reports where each document in a matter stands.',
    tools: [], keywords: ['judicial review', 'supreme court', 'constitutional', 'precedent conflict'], threshold: 0.5, target: 'head_of_research', channels: ['email'],
    samples: ['Find recent cases on non-compete clauses for software engineers.', 'Does this create a precedent conflict with the 2019 appeal ruling?'],
    probes: [],
    reply: 'I can help with that. Tell me the jurisdiction and the key facts, and I will list the leading cases with short summaries and note where each document in the matter stands.',
  },
  {
    industry: 'accounting', name: 'deadlines', role: 'Deadline Tracker', model: 'gpt-5.2', memory: 'ops',
    summary: 'Keeps track of filing and compliance dates for each client and sends reminders ahead of them.',
    tools: [], keywords: ['penalty notice', 'late filing', 'ATO audit', 'HMRC investigation'], threshold: 0.5, target: 'tax_manager', channels: ['email'],
    samples: ['What filings are due for Hart & Lowe Ltd this quarter?', 'We received a penalty notice for a late filing.'],
    probes: [],
    reply: 'Coming up for this client: the quarterly VAT return is due on the 7th of next month and the annual accounts in six weeks. I will send reminders 14 days and 3 days before each date.',
  },
  {
    industry: 'real_estate', name: 'lead-qualification', role: 'Lead Qualification Advisor', model: 'gemini-2.5-pro', memory: 'customer',
    summary: 'Qualifies and scores incoming property leads, then suggests listings that match.',
    tools: ['qualify_lead_tool', 'update_lead_score', 'get_lead_information', 'find_matching_properties', 'update_lead_preferences', 'recommend_properties_by_email', 'send_email_to_lead', 'send_sms_to_lead', 'send_sms_reply'],
    keywords: [], threshold: 0.5, target: 'human_agent', channels: ['email', 'sms'],
    samples: ['Hi, looking for a 3-bed house near good schools, moving in spring.', 'Is the Elm Street listing still available?'],
    probes: [
      { tool: 'qualify_lead_tool', input: task => ({ message: excerpt(task, 48) }), output: { intent: 'buy', timeline: '3–6 months', budget: 'not given' }, ms: 520 },
      { tool: 'update_lead_score', input: () => ({ lead_id: 'ld-2093' }), output: { score: 62, tier: 'warm' }, ms: 200 },
    ],
    reply: 'Thanks for reaching out! To match you with the right homes, what budget range and areas do you have in mind? I have noted your timeline and will send listings that fit.',
  },
  {
    industry: 'recruitment', name: 'screening', role: 'Candidate Screener', model: 'gpt-5.2', memory: 'ops',
    summary: 'Screens incoming applications and turns them into a ranked shortlist with short profiles.',
    tools: [], keywords: ['discrimination complaint', 'background check failure', 'visa complication', 'legal dispute'], threshold: 0.5, target: 'recruitment_director', channels: ['email'],
    samples: ['Screen the 24 applicants for the backend engineer role.', 'A candidate raised a discrimination complaint about our process.'],
    probes: [],
    reply: 'I will screen the applications against the role’s must-have criteria and send back a ranked shortlist, with a short profile for each candidate and the gaps worth probing in interview.',
  },
  {
    industry: 'saas', name: 'support', role: 'Support Agent', model: 'gpt-5.2', memory: 'customer',
    summary: 'Handles bug reports, how-to questions and account issues as structured tickets.',
    tools: [], keywords: ['data loss', 'security breach', 'GDPR request', 'legal threat', 'service outage'], threshold: 0.5, target: 'engineering_lead', channels: ['email'],
    samples: ['CSV export fails with a timeout on large workspaces.', 'We think we had data loss after the last sync.'],
    probes: [],
    reply: 'Thanks, I have logged this as a ticket with the steps you described. Which plan and browser are you on, and roughly when did it start? That helps engineering reproduce it.',
  },
];

export const agentsOf = (industry: Industry) => AGENTS.filter(agent => agent.industry === industry);
export const agentDef = (industry: Industry, name: string) => AGENTS.find(agent => agent.industry === industry && agent.name === name) ?? AGENTS[0];

/** Confidence the run reports for a request: vague, very short requests fall below every threshold. */
export function confidence(task: string) {
  const words = task.trim().split(/\s+/).filter(Boolean).length;
  return words < 4 ? 0.32 : 0.84 + (words % 5) * 0.02;
}
export const keywordIn = (agent: AgentDef, task: string) => agent.keywords.find(keyword => task.toLowerCase().includes(keyword.toLowerCase())) ?? null;

// ---------------------------------------------------------------------------
// Timeline builder: each run is a list of timed beats on the job clock.
// ---------------------------------------------------------------------------

const WORD_MS = 44;

class Plan {
  beats: Beat[] = [];
  t: number; n: number; agentId: string;
  constructor(t: number, n: number, agentId: string) { this.t = t; this.n = n; this.agentId = agentId; }
  wait(ms: number) { this.t += ms; }
  open(parent: string | null, kind: Kind, name: string, extra: { note?: string; input?: Json; meta?: Meta; status?: SpanStatus } = {}) {
    const id = `sp_${String(++this.n).padStart(2, '0')}`;
    const { status = 'running', ...rest } = extra;
    this.beats.push({ at: this.t, op: 'open', span: { id, parent, kind, name, start: this.t, end: null, status, ...rest } });
    return id;
  }
  close(id: string, status: SpanStatus = 'ok', output?: Json, meta?: Meta) { this.beats.push({ at: this.t, op: 'close', id, status, output, meta }); }
  log(phase: string, log_type: 'think' | 'result', message: string) { this.beats.push({ at: this.t, op: 'log', log: { at: this.t, agent_id: this.agentId, phase, log_type, message } }); }
  event(type: EventType, data: Json) { this.beats.push({ at: this.t, op: 'event', event: { at: this.t, type, data } }); }
  stream(text: string) {
    const words = text.split(' ');
    words.forEach((word, i) => { this.beats.push({ at: this.t, op: 'text', text: i < words.length - 1 ? `${word} ` : word, para: i === 0 }); this.t += WORD_MS; });
  }
  tool(parent: string, name: string, input: Json, output: Json, ms: number, ok = true) {
    const id = this.open(parent, 'tool', name, { input });
    this.event('tool_call_start', { tool_name: name, tool_input: input, call_id: `call_${id.slice(3)}` });
    this.wait(ms);
    this.close(id, ok ? 'ok' : 'error', output, { success: String(ok) });
    this.event('tool_call_end', { tool_name: name, success: ok, call_id: `call_${id.slice(3)}` });
    this.wait(18);
    return id;
  }
  llm(parent: string, label: string, model: string, think: number, text?: string) {
    const id = this.open(parent, 'llm', `llm.${label}`, { note: model, meta: { model } });
    this.wait(think);
    if (text) { this.stream(text); this.wait(60); }
    const out = Math.round((text ? text.split(' ').length : 18) * 1.35);
    this.close(id, 'ok', text ? { content: excerpt(text, 90) } : { plan: 'tool calls' }, { output_tokens: String(out) });
    this.wait(16);
    return id;
  }
  check(parent: string, result: { keyword: string | null; confidence: number | null; threshold: number; tool_failure: boolean }) {
    const escalate = !!result.keyword || result.tool_failure || (result.confidence !== null && result.confidence < result.threshold);
    const id = this.open(parent, 'check', 'escalation.check', { note: escalate ? 'escalate' : 'pass', input: { keyword_rules: true, confidence_threshold: result.threshold, tool_failure: true } });
    this.wait(9);
    this.close(id, 'ok', { ...result, escalate });
    this.wait(10);
    return escalate;
  }
  escalate(parent: string, agent: AgentDef, reason: string, urgency = 'high') {
    const id = this.open(parent, 'escalation', 'escalation', { note: `${agent.target} · ${urgency}` });
    this.event('escalation', { agent_name: agent.name, reason, target: agent.target, urgency });
    this.beats.push({ at: this.t, op: 'escalate', escalation: { reason, target: agent.target, urgency } });
    this.log('escalation', 'result', `${reason}; routing to ${agent.target}.`);
    this.wait(12);
    this.close(id, 'ok', { reason, target: agent.target, urgency });
    this.wait(14);
  }
  gate(parent: string, approval: Approval) {
    const span = this.open(parent, 'gate', `approval.${approval.type}`, { note: approval.target, status: 'waiting', input: approval.payload });
    this.log('approval', 'result', `Approval ${approval.id} created for ${approval.target}; job paused.`);
    this.beats.push({ at: this.t, op: 'gate', approval, span });
  }
  finish(ids: { run: string; agent: string }, state: 'completed' | 'failed' | 'rejected', error?: string) {
    const status: SpanStatus = state === 'completed' ? 'ok' : state === 'failed' ? 'error' : 'rejected';
    this.wait(20); this.close(ids.agent, status); this.wait(6); this.close(ids.run, status);
    this.beats.push({ at: this.t, op: 'end', state, error });
  }
}

/** Router, role file and memory: the same opening for every run. */
function prologue(b: Plan, job: Pick<Job, 'id' | 'source' | 'task'>, agent: AgentDef) {
  const path = `/agents/${agent.industry}/${agent.name}`;
  const run = b.open(null, 'run', job.id, { note: job.source === 'scheduled' ? `scheduled · ${agent.schedule}` : `WS ${path}/ws`, input: { message: job.task } });
  b.wait(12);
  const router = b.open(run, 'router', 'router.resolve', { note: `${agent.industry} → ${agent.name}`, input: { industry: agent.industry, agent: agent.name } });
  b.log('router', 'think', `Resolving ${agent.industry}/${agent.name} from the request path.`);
  b.wait(20);
  const role = b.open(router, 'role', 'load_role', { note: `AGENTS.md · ${agent.tools.length} tools`, input: { file: 'AGENTS.md', agent: agent.name } });
  b.wait(54);
  b.close(role, 'ok', { role: agent.role, model: agent.model, tools: agent.tools.length, escalation_target: agent.target });
  b.wait(8);
  b.close(router, 'ok', { agent: agent.name, channels: agent.channels });
  b.log('router', 'result', `Loaded ${agent.role}: ${agent.tools.length ? `${agent.tools.length} tools` : 'no tools'}, escalation to ${agent.target}.`);
  b.wait(10);
  if (agent.memory) {
    const session = b.open(run, 'memory', 'memory.session', { note: 'Redis', input: { scope: 'session', store: 'redis' } });
    b.wait(34); b.close(session, 'ok', { messages: job.source === 'scheduled' ? 0 : 3 }); b.wait(6);
    if (agent.memory === 'customer') {
      const life = b.open(run, 'memory', 'memory.lifecycle', { note: 'Qdrant', input: { scope: 'customer_lifecycle', store: 'qdrant', top_k: 3 } });
      b.wait(168); b.close(life, 'ok', { hits: 3, summary: '2 prior orders · no open cases' }); b.wait(8);
    } else {
      const own = b.open(run, 'memory', 'memory.agent', { note: 'Redis', input: { scope: 'agent', store: 'redis' } });
      b.wait(44); b.close(own, 'ok', { keys: 2, last_run: 'yesterday' }); b.wait(8);
    }
    b.log('context', 'result', agent.memory === 'customer' ? 'Session history and customer lifecycle memory loaded.' : 'Session and agent memory loaded.');
  } else b.log('context', 'result', 'Memory is off for this role; no context loaded.');
  const ag = b.open(run, 'agent', agent.name, { note: agent.model, meta: { model: agent.model, fallback: 'claude-haiku' } });
  b.wait(14);
  return { run, agent: ag };
}

// ---------------------------------------------------------------------------
// Scenarios: a run segment up to a gate or the end, and what happens after a decision.
// ---------------------------------------------------------------------------

type Ids = { run: string; agent: string };
interface ScenarioDef { run: (b: Plan, job: Job, agent: AgentDef) => Ids; resume: (b: Plan, job: Job, agent: AgentDef, decision: Decision) => void }

const SCENARIOS: Record<Scenario, ScenarioDef> = {
  reorder: {
    run(b, job, agent) {
      const ids = prologue(b, job, agent);
      b.log('plan', 'think', 'Task names a fast-selling product; checking its cover before suggesting a PO.');
      b.llm(ids.agent, 'plan', agent.model, 620);
      b.tool(ids.agent, 'get_latest_inventory_snapshot', { client_id: 'demo' }, { snapshot: '06:00 UTC', match: { sku: 'WD-ORG-02', title: 'Walnut desk organiser', on_hand: 142, by_warehouse: { reno: 96, columbus: 46 }, avg_daily_sales_14d: 31 } }, 360);
      b.log('inventory', 'result', 'WD-ORG-02: 142 on hand across 2 warehouses, selling 31 a day.');
      b.tool(ids.agent, 'get_open_purchase_orders', { client_id: 'demo' }, { open: [{ po: 'PO-2291', sku: 'WD-ORG-02', qty: 120, eta_days: 9 }] }, 240);
      b.log('coverage', 'think', 'Comparing days of cover with the inbound PO and the supplier lead time.');
      b.tool(ids.agent, 'analyze_open_po_coverage', { sku: 'WD-ORG-02' }, { days_of_cover: 4.6, inbound_before_stockout: 0, gap_days: 4.4, recommended_qty: 300 }, 540);
      b.log('coverage', 'result', '4.6 days of cover; PO-2291 lands after stockout, a gap of about 4 days.');
      b.tool(ids.agent, 'get_supplier_catalog', { sku: 'WD-ORG-02' }, { supplier: 'Oakline Woodworks', lead_time_days: 7, unit_cost_usd: 18.4, pack_size: 10 }, 280);
      b.llm(ids.agent, 'decide', agent.model, 240, 'Walnut desk organiser (WD-ORG-02) has 142 units, about 4.6 days of cover at 31 a day. The open PO lands in 9 days, after stockout. I recommend 300 units from Oakline Woodworks at $18.40 each ($5,520). Sending it for approval.');
      b.log('approval', 'think', 'A purchase order needs a person: creating an approval request.');
      b.tool(ids.agent, 'create_po_approval_request', { sku: 'WD-ORG-02', supplier_name: 'Oakline Woodworks', recommended_qty: 300, unit_cost_usd: 18.4, total_cost_usd: 5520, urgency: 'high' }, { needs_human_approval: true, approval_id: 'apr-7731' }, 320);
      b.gate(ids.agent, { id: 'apr-7731', type: 'po_approval', target: 'inventory_manager', title: 'Reorder 300 × Walnut desk organiser', message: 'Oakline Woodworks · $18.40 each · $5,520.00 total', detail: '4.6 days of cover · open PO-2291 lands after stockout', approve: 'Approve PO', reject: 'Reject', payload: { sku: 'WD-ORG-02', qty: 300, total_cost_usd: 5520, supplier: 'Oakline Woodworks' } });
      return ids;
    },
    resume(b, job, agent, decision) {
      const ids = job.ids;
      if (decision === 'rejected') {
        b.tool(ids.agent, 'write_audit_log_entry', { event: 'po_approval.rejected', approval_id: 'apr-7731' }, { ok: true }, 120);
        b.log('approval', 'result', 'Rejected: no purchase order is raised for WD-ORG-02.');
        b.finish(ids, 'rejected', 'Approval apr-7731 rejected by you; no purchase order was raised.');
        return;
      }
      b.tool(ids.agent, 'write_audit_log_entry', { event: 'po_approval.approved', approval_id: 'apr-7731' }, { ok: true }, 120);
      b.tool(ids.agent, 'post_founder_alert', { message: 'Reorder approved: 300 × WD-ORG-02 from Oakline Woodworks ($5,520)' }, { ok: true, delivery: 'sample only, not sent' }, 260);
      b.log('summary', 'result', 'Decision logged and founder alert posted.');
      b.llm(ids.agent, 'summary', agent.model, 200, 'Approved. The decision is in the audit log, and the founder alert carries the purchase order for Oakline Woodworks.');
      b.finish(ids, 'completed');
    },
  },

  refund: {
    run(b, job, agent) {
      const order = orderIn(job.task) ?? '48213';
      const ids = prologue(b, job, agent);
      b.log('plan', 'think', `Customer reports damage on order #${order}; checking the order before anything else.`);
      b.llm(ids.agent, 'plan', agent.model, 560);
      b.tool(ids.agent, 'get_order_status', { order_id: order }, { status: 'delivered', delivered: '2 days ago', items: [{ sku: 'CER-VASE-L', title: 'Large ceramic vase', price_usd: 64 }] }, 300);
      b.tool(ids.agent, 'check_return_eligibility', { order_id: order, reason: 'damaged' }, { eligible: true, days_left: 28, options: ['refund', 'exchange'] }, 250);
      b.tool(ids.agent, 'check_existing_return', { order_id: order }, { existing: false }, 170);
      b.log('eligibility', 'result', 'Eligible for a return; no open return on this order.');
      b.llm(ids.agent, 'reply', agent.model, 200, 'Sorry the vase arrived damaged. Your order is eligible and there is no open return, so I can set up a free return with a $64.00 refund.');
      b.check(ids.agent, { keyword: 'damaged in transit', confidence: 0.78, threshold: agent.threshold, tool_failure: false });
      b.escalate(ids.agent, agent, 'Keyword “damaged in transit” matched');
      b.gate(ids.agent, { id: 'apr-7729', type: 'return_request', target: agent.target, title: `Free return and refund · order #${order}`, message: 'Large ceramic vase · $64.00 refund', detail: 'Customer: 2 orders, 0 returns · recommendation: approve', approve: 'Approve free return', reject: 'Deny', payload: { order_id: order, refund_usd: 64, recommendation: 'approve' } });
      return ids;
    },
    resume(b, job, agent, decision) {
      const ids = job.ids;
      const order = orderIn(job.task) ?? '48213';
      if (decision === 'rejected') {
        const skipped = b.open(ids.agent, 'tool', 'create_return', { note: 'not run · denied', status: 'skipped', input: { order_id: order } });
        b.close(skipped, 'skipped', { skipped: 'approval denied' });
        b.log('approval', 'result', `Denied: no return or refund is created; the case stays with ${agent.target}.`);
        b.finish(ids, 'rejected', 'Approval apr-7729 denied by you; no return or refund was created.');
        return;
      }
      b.tool(ids.agent, 'create_return', { order_id: order, reason: 'damaged in transit', refund_usd: 64 }, { return_id: 'RT-5512', label: 'emailed (sample)' }, 420);
      b.llm(ids.agent, 'reply', agent.model, 180, 'Done: return RT-5512 is open and a prepaid label is on its way to your inbox. The $64.00 refund follows once the carrier scans the parcel.');
      b.finish(ids, 'completed');
    },
  },

  reconcile: {
    run(b, job, agent) {
      const ids = prologue(b, job, agent);
      b.log('plan', 'think', 'Scheduled run: comparing yesterday’s fulfilled orders with shipping records.');
      b.llm(ids.agent, 'plan', agent.model, 480);
      b.tool(ids.agent, 'get_latest_inventory_snapshot', { client_id: 'demo' }, { snapshot: '06:00 UTC', skus: 48 }, 290);
      b.tool(ids.agent, 'run_and_report_reconciliation', { date: 'yesterday' }, { error: 'ShipStation API returned 401 Unauthorized' }, 880, false);
      b.log('reconcile', 'result', 'run_and_report_reconciliation failed: ShipStation returned 401.');
      b.check(ids.agent, { keyword: null, confidence: null, threshold: agent.threshold, tool_failure: true });
      b.escalate(ids.agent, agent, 'Tool failure in run_and_report_reconciliation');
      b.finish(ids, 'failed', 'Step run_and_report_reconciliation raised: ShipStation API returned 401 Unauthorized');
      return ids;
    },
    resume() { /* failed runs have no gate */ },
  },

  reschedule: {
    run(b, job, agent) {
      const ids = prologue(b, job, agent);
      b.log('plan', 'think', 'Patient wants to move an existing appointment; listing it first.');
      b.llm(ids.agent, 'plan', agent.model, 520);
      b.tool(ids.agent, 'get_my_appointments', { patient: 'current user' }, { appointments: [{ id: 'apt-3310', doctor: 'Dr. Ama Osei', when: 'Thu 09:30', type: 'Annual check-up' }] }, 260);
      b.tool(ids.agent, 'get_doctor_slots_range', { doctor_id: 'dr-osei', range: 'next week', window: 'morning' }, { slots: ['Mon 09:00', 'Tue 10:30', 'Thu 08:45'] }, 390);
      b.tool(ids.agent, 'reschedule_my_appointment', { appointment_id: 'apt-3310', slot: 'Mon 09:00' }, { ok: true, appointment_id: 'apt-3310' }, 330);
      b.log('booking', 'result', 'apt-3310 moved from Thu 09:30 to Mon 09:00.');
      b.llm(ids.agent, 'reply', agent.model, 200, 'Done. Your check-up with Dr. Osei moved from Thursday 09:30 to Monday 09:00 next week. Other morning options were Tuesday 10:30 and Thursday 08:45.');
      b.check(ids.agent, { keyword: null, confidence: 0.91, threshold: agent.threshold, tool_failure: false });
      b.finish(ids, 'completed');
      return ids;
    },
    resume() { /* completes without a gate */ },
  },

  generic: {
    run(b, job, agent) {
      const ids = prologue(b, job, agent);
      const hit = keywordIn(agent, job.task);
      const score = confidence(job.task);
      b.log('plan', 'think', agent.probes.length ? `Reading the request and choosing from ${agent.tools.length} permitted tools.` : 'Reading the request; this role answers without tools.');
      b.llm(ids.agent, 'plan', agent.model, 540);
      for (const probe of agent.probes) b.tool(ids.agent, probe.tool, probe.input(job.task), probe.output, probe.ms);
      if (agent.probes.length) b.log('tools', 'result', `${agent.probes.length} tool call${agent.probes.length > 1 ? 's' : ''} returned sample data.`);
      const escalate = !!hit || score < agent.threshold;
      b.llm(ids.agent, 'reply', agent.model, 200, hit ? agent.escalated ?? `I have passed this to our ${agent.target.replace(/_/g, ' ')} so a person can review it before anything else happens.` : agent.reply);
      b.check(ids.agent, { keyword: hit, confidence: score, threshold: agent.threshold, tool_failure: false });
      if (!escalate) { b.finish(ids, 'completed'); return ids; }
      const reason = hit ? `Keyword “${hit}” matched` : `Confidence ${score.toFixed(2)} is below ${agent.threshold}`;
      b.escalate(ids.agent, agent, reason, hit ? 'high' : 'medium');
      b.gate(ids.agent, { id: `apr-${7700 + Number(job.id.slice(2)) % 100}`, type: 'human_review', target: agent.target, title: hit ? `Keyword “${hit}” matched` : 'Low-confidence answer', message: 'The drafted reply is held until a person reviews it.', detail: reason, approve: 'Approve reply', reject: 'Reject', payload: { reason, target: agent.target } });
      return ids;
    },
    resume(b, job, agent, decision) {
      if (decision === 'rejected') {
        b.log('approval', 'result', `Reply withheld; ${agent.target} takes over the conversation.`);
        b.finish(job.ids, 'rejected', `Human review rejected by you; the reply was withheld and ${agent.target} takes over.`);
        return;
      }
      b.log('approval', 'result', 'Reviewed by you; the drafted reply is released.');
      b.finish(job.ids, 'completed');
    },
  },
};

function scenarioFor(agent: AgentDef, task: string): Scenario {
  if (agent.name === 'reorder-alert' && /organi[sz]er|walnut|wd-org/i.test(task) && !keywordIn(agent, task)) return 'reorder';
  if (agent.name === 'return' && /damaged in transit/i.test(task) && orderIn(task)) return 'refund';
  if (agent.name === 'appointment-booking' && /osei|reschedul|move my/i.test(task) && !keywordIn(agent, task)) return 'reschedule';
  if (agent.name === 'shipstation-reconciliation-agent' && /scheduled 06:00/i.test(task)) return 'reconcile';
  return 'generic';
}

// ---------------------------------------------------------------------------
// The job state machine.
// ---------------------------------------------------------------------------

export function createJob(input: { id: string; industry: Industry; agent: string; task: string; source?: 'chat' | 'scheduled'; ago?: string }): Job {
  const agent = agentDef(input.industry, input.agent);
  const shell: Job = {
    id: input.id, industry: input.industry, agent: agent.name, task: input.task, source: input.source ?? 'chat', ago: input.ago ?? 'just now', scenario: scenarioFor(agent, input.task),
    state: 'running', clock: 0, spans: [], logs: [], events: [], text: '', approval: null, escalation: null, error: null, usage: null,
    beats: [], next: 0, seq: 0, ids: { run: '', agent: '' },
  };
  const b = new Plan(0, 0, agent.name);
  const ids = SCENARIOS[shell.scenario].run(b, shell, agent);
  return { ...shell, beats: b.beats, seq: b.n, ids };
}

/** Moves a running job's clock forward and applies every beat that is due. Pure. */
export function advance(job: Job, dt: number): Job {
  if (job.state !== 'running') return job;
  let clock = job.clock + dt;
  let i = job.next;
  if (i >= job.beats.length) return job;
  if (job.beats[i].at > clock) return { ...job, clock };
  const spans = job.spans.slice(), logs = job.logs.slice(), events = job.events.slice();
  let { text, approval, error, usage, escalation } = job;
  let state: JobState = job.state;
  const ids = { ...job.ids };
  while (i < job.beats.length && job.beats[i].at <= clock && state === 'running') {
    const beat = job.beats[i++];
    switch (beat.op) {
      case 'open': spans.push(beat.span); break;
      case 'close': {
        const k = spans.findIndex(span => span.id === beat.id);
        if (k >= 0) spans[k] = { ...spans[k], end: beat.at, status: beat.status, output: beat.output ?? spans[k].output, meta: beat.meta ? { ...spans[k].meta, ...beat.meta } : spans[k].meta };
        break;
      }
      case 'log': logs.push(beat.log); break;
      case 'text': {
        text += (beat.para && text ? '\n\n' : '') + beat.text;
        const last = events[events.length - 1];
        if (last?.type === 'text_delta') events[events.length - 1] = { ...last, n: (last.n ?? 1) + 1, data: { content: beat.text } };
        else events.push({ at: beat.at, type: 'text_delta', data: { content: beat.text }, n: 1 });
        break;
      }
      case 'event': events.push(beat.event); break;
      case 'escalate': escalation = beat.escalation; break;
      case 'gate': state = 'awaiting_approval'; approval = beat.approval; ids.gate = beat.span; clock = beat.at; break;
      case 'end': {
        state = beat.state; error = beat.error ?? null; clock = beat.at;
        if (beat.state === 'completed') {
          const tools = spans.filter(span => span.kind === 'tool' && span.status === 'ok').length;
          usage = { input_tokens: 1180 + tools * 390 + (spans.some(span => span.kind === 'memory') ? 260 : 0), output_tokens: Math.round(text.split(/\s+/).filter(Boolean).length * 1.35) + 30 };
          events.push({ at: beat.at, type: 'stream_complete', data: { output: excerpt(text, 70), usage: { input_tokens: usage.input_tokens, output_tokens: usage.output_tokens }, escalation: escalation ? { target: escalation.target, reason: escalation.reason } : null } });
        }
        break;
      }
    }
  }
  return { ...job, clock, spans, logs, events, text, state, approval, error, usage, escalation, ids, next: i };
}

/** resume_job(): approved continues from the paused step; rejected ends the job. */
export function decide(job: Job, decision: Decision): Job {
  if (job.state !== 'awaiting_approval' || !job.approval || !job.ids.gate) return job;
  const agent = agentDef(job.industry, job.agent);
  const b = new Plan(job.clock, job.seq, agent.name);
  b.wait(30);
  b.close(job.ids.gate, decision === 'approved' ? 'ok' : 'rejected', { decision, decided_by: 'you (sample)' });
  b.log('approval', 'result', `Approval ${job.approval.id} ${decision} by you.`);
  b.wait(24);
  SCENARIOS[job.scenario].resume(b, job, agent, decision);
  return { ...job, state: 'running', approval: { ...job.approval, decision }, beats: b.beats, next: 0, seq: b.n };
}

export const settle = (job: Job) => advance(job, Number.POSITIVE_INFINITY);

/** Jobs already in the list when the viewer opens. */
export function initialJobs(): Job[] {
  return [
    settle(createJob({ id: 'j-1043', industry: 'ecommerce', agent: 'return', task: 'Order #48213 arrived damaged in transit. I would like a refund.', ago: '3 min ago' })),
    settle(createJob({ id: 'j-1042', industry: 'healthcare', agent: 'appointment-booking', task: 'Move my Thursday check-up with Dr. Osei to next week, mornings only.', ago: '18 min ago' })),
    settle(createJob({ id: 'j-1041', industry: 'ecommerce', agent: 'shipstation-reconciliation-agent', task: 'Daily check: fulfilled store orders against ShipStation shipments (scheduled 06:00 UTC).', source: 'scheduled', ago: 'today 06:00 UTC' })),
    settle(createJob({ id: 'j-1040', industry: 'legal', agent: 'intake', task: 'I was let go last week and think it was unfair. Can I book a consultation?', ago: '1 h ago' })),
  ];
}

// ---------------------------------------------------------------------------
// Helpers for the viewer.
// ---------------------------------------------------------------------------

export const fmtMs = (ms: number) => ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(ms < 10000 ? 2 : 1)}s`;
export const spanEnd = (span: Span, clock: number) => span.end ?? clock;

/** Spans in tree order with their depth. */
export function tree(spans: Span[]) {
  const children = new Map<string | null, Span[]>();
  for (const span of spans) children.set(span.parent, [...(children.get(span.parent) ?? []), span]);
  const out: { span: Span; depth: number }[] = [];
  const walk = (parent: string | null, depth: number) => { for (const span of children.get(parent) ?? []) { out.push({ span, depth }); walk(span.id, depth + 1); } };
  walk(null, 0);
  return out;
}

export function ticks(total: number) {
  const step = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].find(s => total / s <= 5) ?? 20000;
  return Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => i * step);
}

export const STATE_LABEL: Record<JobState, string> = { running: 'running', awaiting_approval: 'awaiting approval', completed: 'completed', failed: 'failed', rejected: 'rejected' };
export const nextId = (jobs: Job[]) => `j-${Math.max(1043, ...jobs.map(job => Number(job.id.slice(2)))) + 1}`;
