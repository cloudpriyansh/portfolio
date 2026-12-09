/**
 * Builds the curated workflow graphs behind the four n8n previews
 * (components/demos/apps/n8n/data/<slug>.json) from the owner's n8n exports.
 *
 *   node scripts/build-n8n-demos.mjs
 *
 * Security: this is an ALLOWLIST transform. For each node it keeps only the
 * display name (renamed when it names a client, brand, person or URL), type,
 * typeVersion, position, and the connections (main and AI ports). It adds a
 * short plain-English description written here, a subtitle written here, and
 * the icon (SVG path + colour) resolved at build time. Parameters, credentials,
 * pinData, webhook ids, URLs, prompts, code, expressions, notes, sticky text
 * and ids are never copied. Sticky notes keep only their box; their text is
 * written here. The script fails if the output contains anything that looks
 * like a URL, an email, a long digit run, a key or a client name.
 *
 * Sources are read-only. Never point this at execution exports (exec_*.json).
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as simpleIcons from 'simple-icons';

// Sub-workflow names carry client names, so every Execute Workflow node gets this one.
const SUBFLOW = "Call 'Form Submitted' sub-workflow";

/** The autonomous copy that holds the Notion knowledge-base nodes (see docs/project-evidence). */
function findSocialExport() {
  const hits = readdirSync(DL).filter(f => / - Autonomous Workflow\.json$/.test(f)).map(f => `${DL}/${f}`)
    .filter(f => readFileSync(f, 'utf8').includes('"Get KB Blocks1"'));
  if (hits.length !== 1) throw new Error(`Expected one autonomous export with the knowledge-base nodes, found ${hits.length}`);
  return hits[0];
}

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'components/demos/apps/n8n/data');
const SRC = 'C:/Users/BT 47/Desktop/New folder';
const DL = 'C:/Users/BT 47/Downloads';

/* ------------------------------- Icons ---------------------------------- */

const brand = (slug, color) => {
  const icon = simpleIcons['si' + slug.charAt(0).toUpperCase() + slug.slice(1)];
  if (!icon) throw new Error(`simple-icons has no ${slug}`);
  const hex = color ?? `#${icon.hex}`;
  const n = parseInt(hex.slice(1), 16);
  const lum = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return { p: icon.path, c: lum < 0.28 ? '#ececf0' : hex };
};
const lucide = (name, c) => ({ l: name, c });
const mono = (text, c) => ({ m: text, c });

/** n8n-like icon per node type (short type name). */
const TYPE_ICON = {
  webhook: () => lucide('webhook', '#ff6d5a'),
  httpRequest: () => lucide('globe', '#7b8cff'),
  code: () => lucide('code', '#ff9922'),
  set: () => lucide('pen-line', '#6f9bff'),
  if: () => lucide('signpost', '#64b95b'),
  switch: () => lucide('route', '#64b95b'),
  filter: () => lucide('filter', '#64b95b'),
  agent: () => lucide('bot', '#d6d6dc'),
  chainLlm: () => lucide('link', '#d6d6dc'),
  lmChatOpenAi: () => mono('AI', '#e8e8ec'),
  openAi: () => mono('AI', '#e8e8ec'),
  embeddingsOpenAi: () => mono('AI', '#e8e8ec'),
  lmChatAnthropic: () => brand('anthropic'),
  googleDocsTool: () => brand('googledocs'),
  googleSheets: () => brand('googlesheets'),
  gmail: () => brand('gmail'),
  notion: () => brand('notion'),
  supabase: () => brand('supabase'),
  vectorStoreSupabase: () => brand('supabase'),
  slack: () => mono('#', '#e01e5a'),
  toolThink: () => lucide('lightbulb', '#d6d6dc'),
  toolWorkflow: () => lucide('workflow', '#d6d6dc'),
  toolCalculator: () => lucide('calculator', '#d6d6dc'),
  outputParserStructured: () => lucide('braces', '#d6d6dc'),
  splitInBatches: () => lucide('repeat', '#4cc1a1'),
  splitOut: () => lucide('split', '#4cc1a1'),
  aggregate: () => lucide('layers', '#4cc1a1'),
  executeWorkflow: () => lucide('workflow', '#ff8b7b'),
  wait: () => lucide('hourglass', '#ff6d5a'),
};

const TYPE_LABEL = {
  webhook: 'Webhook', httpRequest: 'HTTP Request', code: 'Code', set: 'Edit Fields (Set)', if: 'If', switch: 'Switch',
  agent: 'AI Agent', chainLlm: 'Basic LLM Chain', lmChatOpenAi: 'OpenAI Chat Model', openAi: 'OpenAI',
  embeddingsOpenAi: 'Embeddings OpenAI', lmChatAnthropic: 'Anthropic Chat Model', googleDocsTool: 'Google Docs Tool',
  googleSheets: 'Google Sheets', gmail: 'Gmail', notion: 'Notion', supabase: 'Supabase', vectorStoreSupabase: 'Supabase Vector Store',
  slack: 'Slack', toolThink: 'Think Tool', toolWorkflow: 'Call n8n Workflow Tool', toolCalculator: 'Calculator',
  outputParserStructured: 'Structured Output Parser', splitInBatches: 'Loop Over Items', splitOut: 'Split Out',
  aggregate: 'Aggregate', executeWorkflow: 'Execute Workflow', wait: 'Wait',
};

/** One-line descriptions per node type, used when a node has no override below. */
const TYPE_DESC = {
  webhook: 'Starts the workflow when the CRM sends an event to this webhook.',
  httpRequest: 'Calls an external API.',
  code: 'Runs a short JavaScript step that reshapes the data.',
  set: 'Sets the fields the next steps need.',
  if: 'Checks a condition and sends the item down the true or false branch.',
  switch: 'Sends the item down one of several branches.',
  agent: 'An AI agent that reasons over the input and can call tools.',
  chainLlm: 'Sends a prompt to a language model and returns its answer.',
  lmChatOpenAi: 'An OpenAI chat model used by the step above it.',
  lmChatAnthropic: 'An Anthropic chat model used by the step above it.',
  openAi: 'Calls an OpenAI model.',
  embeddingsOpenAi: 'Turns text into vectors for the vector search.',
  googleDocsTool: 'Lets the agent read a reference document in Google Docs.',
  googleSheets: 'Reads or writes rows in a Google Sheet.',
  gmail: 'Sends an email alert to the team.',
  notion: 'Reads content from Notion.',
  supabase: 'Reads or writes a row in Supabase.',
  vectorStoreSupabase: 'Searches the Supabase vector store.',
  slack: 'Posts a message to Slack.',
  toolThink: 'Lets the agent reason through a plan before it answers.',
  toolWorkflow: 'A specialist n8n sub-workflow the agent can call as a tool.',
  toolCalculator: 'Lets the agent do arithmetic.',
  outputParserStructured: 'Makes the model answer in a fixed JSON shape.',
  splitInBatches: 'Processes the items one at a time.',
  splitOut: 'Turns a list into one item per entry.',
  aggregate: 'Collects many items back into one.',
  executeWorkflow: 'Hands the item to a separate n8n sub-workflow.',
  wait: 'Pauses before the next step.',
};

/* ----------------------- Shared node descriptions ------------------------ */

// Written here from what each node does; never copied from the export.
const CRM_CONTEXT = {
  'Get Conversation ID': ['Looks up the contact’s conversation in the CRM.', 'GET: CRM conversation'],
  'Get Conversation History': ['Loads the recent messages in that conversation.', 'GET: CRM messages'],
  'Get Notes GHL': ['Loads the notes saved on the contact in the CRM.', 'GET: CRM notes'],
  'Format Conversation History1': ['Turns the raw message list into a readable transcript.'],
  'Format Conversation History': ['Turns the raw message list into a readable transcript.'],
  'Format Notes': ['Condenses the CRM notes into short context lines.'],
};

const VEHICLE_INTAKE = {
  'Update Car Details in CRM': ['A small model extracts the vehicle’s year, make, model and colour from the conversation.'],
  'Basic LLM Chain2': ['Cleans that answer into the CRM field format.'],
  'Form Submitted?': ['Checks whether this event came from the lead form rather than a chat reply.'],
  Code1: ['Reads the customer and inspiration vehicle photos sent with the form.'],
  Code: ['Reads the customer and inspiration vehicle photos sent with the form.'],
  Switch3: ['Picks a path by which vehicle photos exist.'],
  Switch1: ['Picks a path by which vehicle photos exist.'],
  Code6: ['Splits the two photo links so both vehicles can be described.'],
  'Customer /Inspiration Vehicle1': ['A vision model describes both vehicles in the photos.', 'analyze: image'],
  'Contains (```json)?1': ['Checks whether the model wrapped its JSON in a code fence.'],
  'Remove json1': ['Strips the code fence so the JSON can be read.'],
  'Customer/Inspiration Vehicle': ['Saves both vehicle descriptions as fields.'],
  'Customer Vehicle1': ['A vision model describes the customer’s vehicle photo.', 'analyze: image'],
  'Customer car': ['Saves the customer vehicle description.'],
  'Inspiration Vehicle': ['A vision model describes the inspiration vehicle photo.', 'analyze: image'],
  'Inspiration car': ['Saves the inspiration vehicle description.'],
  'Message From Customer': ['Assembles the form details: message, requested service and timeframe.'],
  'Car Details Exists?': ['Checks whether any vehicle details were found.'],
  "Cars' JSON Profile": ['Builds a vehicle profile from the photo descriptions.'],
  'Create Note': ['Saves the vehicle profile as a CRM note.', 'POST: CRM note'],
  'Split Out': ['Emits one item per photo.'],
  'Loop Over Items': ['Analyses the photos one at a time.'],
  'Analyze image': ['A vision model describes the vehicle in each photo.', 'analyze: image'],
  Aggregate1: ['Collects the photo descriptions into one item.'],
};

const PRE = (extra = {}) => ({ ...CRM_CONTEXT, ...VEHICLE_INTAKE, ...extra });

/* ---------------------------- Workflow configs --------------------------- */

const WORKFLOWS = [
  {
    slug: 'top-cars-n8n',
    file: `${SRC}/BACKUP/n8n_tobi/n8n_json/1. Top Cars Main Agent.json`, // primary n8n_tobi/n8n_json copy is empty
    name: 'Top Cars Main Agent',
    keep: n => true,
    rename: {},
    outs: { Switch3: ['both photos', 'customer car', 'no photos', 'inspiration car'] },
    nodes: PRE({
      Webhook: ['Receives each inbound customer message from the CRM (GoHighLevel).', 'POST'],
      'HTTP Request1': ['Writes the extracted vehicle details to the contact in the CRM.', 'PUT: CRM contact'],
      'Format Conversation History': ['Combines the transcript and notes into one conversation summary.'],
      'OpenAI Chat Model9': ['Model used to extract the vehicle details.'],
      'OpenAI Chat Model3': ['Fallback model for the extraction step.'],
      'OpenAI Chat Model12': ['Model that formats the CRM field.'],
      'Anthropic Chat Model': ['Fallback model for the formatting step.'],
      [SUBFLOW]: ['Hands lead-form submissions to a separate n8n sub-workflow.'],
      If3: ['Checks whether the message and the attachment are both empty.'],
      If4: ['Checks whether the attachment field is blank.'],
      'Send a message3': ['Emails the team when an inbound message arrives empty.', 'send: message'],
      If: ['Checks whether the customer attached photos.'],
      Code3: ['Turns the attachment field into a list of photo links.'],
      "Cars' JSON Profile1": ['Builds a vehicle profile from the photo descriptions.'],
      'Create Note1': ['Saves that vehicle profile to the contact’s CRM notes.', 'POST: CRM note'],
      'Message From Customer1': ['Assembles the agent’s input: the new message, the conversation summary and vehicle context.'],
      'Off-Hours?': ['Checks the shop’s local time against business hours.'],
      'OFF-HOURS': ['Loads the off-hours persona and instructions for the agent.'],
      'ON-HOURS': ['Loads the business-hours persona and instructions for the agent.'],
      'AI Agent1': ['The sales agent. It reads the message with its context and calls the specialist sub-workflows it needs.', 'Tools agent'],
      'Anthropic Chat Model2': ['The language model behind the sales agent.'],
      'Customer Journey Document2': ['Reads the customer-journey reference document.', 'get: document'],
      Think3: ['Lets the agent plan before it answers.'],
      'Ceramic Coating': ['Specialist sub-workflow for ceramic coating questions.'],
      'Wrap & PPF': ['Specialist sub-workflow for vinyl wrap and paint protection film questions.'],
      Availability: ['Specialist sub-workflow that checks booking availability.'],
      'Chrome Delete / Door Jamb': ['Specialist sub-workflow for chrome delete and door jamb questions.'],
      'Window Tint': ['Specialist sub-workflow for window tint questions.'],
      'Warranty Terms': ['Specialist sub-workflow for warranty questions.'],
      'Objection-Handling': ['Specialist sub-workflow for price and timing objections.'],
      Calculator: ['Lets the agent add up service prices.'],
      'Structured Output Parser': ['Makes the agent answer as JSON with a reply and an intent.'],
      'Send a message': ['Emails the team if the agent fails.', 'send: message'],
      'Contains (```json)?': ['Checks whether the agent’s JSON came wrapped in a code fence.'],
      'Remove json': ['Strips the code fence so the JSON can be read.'],
      'Escalate?': ['Checks whether the agent set the intent to escalate.'],
      'HTTP Request3': ['Updates the contact in the CRM so a person takes over the conversation.', 'PUT: CRM contact'],
      'Edit Fields1': ['Takes the agent’s JSON answer as the item.'],
      'Basic LLM Chain10': ['Formats the reply into the CRM custom-field payload.'],
      'OpenAI Chat Model11': ['Model that formats the CRM payload.'],
      'OpenAI Chat Model4': ['Fallback model for the CRM payload.'],
      'HTTP Request': ['Writes the reply to a CRM field; the CRM’s own automation sends it.', 'PUT: CRM contact'],
    }),
    stickies: {},
  },
  {
    slug: 'hotel-social-n8n',
    file: `${SRC}/n8n_tobi/backups/Hotel_Social_Media_EtBfnzIS7iH8yRQP_backup_2026-07-31.json`,
    name: 'Hotel Social Media',
    keep: n => !['Get Custom Fields', 'Slack: Post Approval'].includes(n.name), // unconnected in the export
    rename: { 'Manychat keywords': 'ManyChat phrases' },
    outs: { 'Route Action': ['reply', 'escalate', 'spam', 'moderate_hide', 'react_only', 'ignore'], 'Route Interaction': ['write', 'open_modal', 'moderate', 'Fallback'] },
    nodes: {
      ...CRM_CONTEXT,
      Webhook: ['Receives every comment and DM event from the CRM (GoHighLevel).', 'POST'],
      'Has Message?': ['Stops early when the event carries no message.'],
      'Manychat keywords': ['Reads the exact ManyChat phrase list that the team maintains in a sheet.', 'read: rows'],
      'Format Conversation History': ['Combines the transcript and notes into one summary.'],
      'Normalize Input': ['Turns a Facebook, Instagram or TikTok payload into one message shape.'],
      'Store Comment ID?': ['For comments only: checks there is a comment ID to save.'],
      'Update Comment Id': ['Saves the comment ID on the CRM contact so it can be hidden later.', 'PUT: CRM contact'],
      'Pre-Filter': ['Rules before AI: attachments go to a person, empty messages stop, obvious spam is tagged, exact ManyChat phrases are left to ManyChat.'],
      'Needs AI?': ['Sends the message to the model only when the rules did not decide.'],
      Generate: ['The model reads the message with history and notes and returns one decision with reply drafts, as JSON.'],
      'Anthropic Chat Model': ['Primary model for the decision.'],
      'OpenAI Model Fallback': ['Used automatically if the primary model fails.'],
      'Notify: AI Error': ['Emails the team if generation fails.', 'send: message'],
      'Parse LLM': ['Reads the model’s JSON decision and its reply drafts.'],
      'Resolve From Pre-Filter': ['Builds the same decision object for messages the rules already decided.'],
      'Build Decision & Log': ['Packages the decision, drafts and reasoning for routing and logging.'],
      'Append row in sheet': ['Logs the message and decision to the tracker sheet.', 'append: row'],
      'Route Action': ['One branch per decision: reply, escalate, spam, hide, react or ignore.'],
      'GHL: Write Fields': ['Writes CRM fields, for example Set Intent = escalate, so the team is notified.', 'PUT: CRM contact'],
      'GHL: Add Tags': ['Adds the spam tag so the CRM stops the bot for that contact.', 'POST: CRM tags'],
      'Build Slack Blocks': ['Builds the approval card: the message, its context and three reply options.'],
      'Send a message': ['Posts the card to the reviewers’ Slack channel.', 'post: message'],
      'Send a message1': ['Posts the card to a second Slack channel.', 'post: message'],
      'Webhook: Slack Interactions': ['Second trigger: Slack calls it when a reviewer clicks a button on a card.', 'POST'],
      'Parse Slack Interaction': ['Reads which button was clicked, by whom, for which contact, and the chosen reply.'],
      'Route Interaction': ['Write the reply, open a Write-own box, or moderate the comment.'],
      'GHL: Write Reply': ['Writes the approved reply to the CRM field that delivers it to the guest.', 'PUT: CRM contact'],
      'Slack: Open Modal': ['Opens the Write-own text box in Slack, pre-filled with option 1.', 'POST: Slack API'],
      'GHL: Tag (interaction)': ['Tags the contact with what the reviewer chose.', 'POST: CRM tags'],
      'Build Graph Request': ['Prepares the Meta Graph call when the action needs one, such as hiding a comment.'],
      'Graph call needed?': ['Skips Meta when no comment action is needed.'],
      'Meta: Get Page Token': ['Gets the Facebook Page access for the comment action.', 'GET: Graph API'],
      'Meta: Comment Action': ['Calls the Meta Graph API to act on the comment.', 'Graph API'],
      'Slack: Update Card': ['Updates the Slack card to show what was done.', 'POST: Slack'],
    },
    icons: { 'Meta: Get Page Token': () => brand('meta'), 'Meta: Comment Action': () => brand('meta'), 'Slack: Open Modal': () => mono('#', '#e01e5a'), 'Slack: Update Card': () => mono('#', '#e01e5a') },
    stickies: {
      'Sticky - Pre-Filter': ['Pre-filter: rules before AI', 'Attachments go to a person, empty messages stop, obvious spam is tagged and exact ManyChat phrases are left to ManyChat. Only the rest reach the model.'],
      'Sticky - Generate': ['Generate: one decision as JSON', 'The model reads the message with conversation history and CRM notes. A second model takes over if the first fails.'],
      // 'Sticky - Route Action' is left out: in the export it frames only Resolve From Pre-Filter, which covers its text.
      'Sticky - Slack Receiver': ['Slack receiver: the second webhook', 'Slack calls it when a reviewer clicks Send, Write own or Hide. It writes the approved reply to the CRM and updates the card.'],
    },
  },
  {
    slug: 'wrap-quote-agent',
    // The live reply flow is the upper copy in the export (y < 1900). The lower copy is the
    // older draft. The vehicle-details write is disabled in the export, so that branch is left out.
    file: `${SRC}/n8n_tobi/sellmorewraps_n8n/exports/1_New_New_Main_Agent_2026-12-09.json`,
    name: 'Wrap Quote Agent',
    keep: n => n.position[1] < 1900 && !n.disabled
      && !['Sticky Note', 'Sticky Note2', 'Sticky Note5', 'Sticky Note6', 'Update Car Details in CRM1', 'OpenAI Chat Model', 'OpenAI Chat Model4'].includes(n.name),
    // Copy suffixes and the "NEW:" build markers are notes to the owner; the canvas shows plain names.
    rename: {
      Webhook1: 'Webhook', 'Get Conversation ID1': 'Get Conversation ID', 'Get Conversation History1': 'Get Conversation History',
      'Get Notes GHL1': 'Get CRM Notes', 'Format Conversation History2': 'Format Conversation History', 'Format Notes1': 'Format Notes',
      'Format Conversation History3': 'Combine Context', 'Form Submitted?1': 'Form Submitted?', Code1: 'Read Form Photos',
      Switch: 'Which Photos?', Code8: 'Split Photo Links', 'Customer /Inspiration Vehicle': 'Describe Both Vehicles',
      'Contains (```json)?': 'Has Code Fence?', 'Remove json': 'Remove Code Fence', 'Customer/Inspiration Vehicle1': 'Both Vehicles',
      'Customer Vehicle': 'Describe Customer Car', 'Customer car1': 'Customer Car', 'Inspiration Vehicle1': 'Describe Inspiration Car',
      'Inspiration car1': 'Inspiration Car', 'Message From Customer1': 'Message From Customer', 'Car Details Exists?1': 'Car Details Exist?',
      "Cars' JSON Profile1": 'Form Vehicle Profile', 'Create Note1': 'Save Form Note',
      If: 'Empty Message?', If5: 'No Attachment?', 'Send a message4': 'Alert: Empty Message',
      'NEW: Normalize1': 'Normalize', 'NEW: Has Photo?1': 'Has Photo?', Code5: 'Photo Links', 'Split Out1': 'Split Out',
      'Loop Over Items1': 'Loop Over Photos', 'Analyze image1': 'Analyze Photo', Aggregate: 'Collect Photos',
      "Cars' JSON Profile3": 'Photo Vehicle Profile', 'Create Note3': 'Save Vehicle Note', 'NEW: Merge Vision1': 'Merge Vision',
      'NEW: Context1': 'Context', 'NEW: Router1': 'Router', 'NEW: Router Model1': 'Router Model', 'OpenAI Chat Model3': 'Router Fallback',
      'Send a message5': 'Alert: Router Failed', 'NEW: Router Parse1': 'Router Parse', 'NEW: Switch1': 'Route',
      'NEW: Trivial Reply1': 'Trivial Reply', 'NEW: Retrieve1': 'Retrieve Knowledge', 'NEW: Embeddings1': 'Embeddings',
      'NEW: Filter Chunks1': 'Filter Chunks', 'NEW: Get Tier Pricing1': 'Get Tier Pricing', 'NEW: Compute Pricing1': 'Compute Pricing',
      'NEW: Assemble1': 'Assemble', 'NEW: Off-Hours?1': 'Off-Hours?', 'NEW: Persona Off-Hours1': 'Persona Off-Hours',
      'NEW: Persona On-Hours1': 'Persona On-Hours', 'NEW: Generate1': 'Generate Reply', 'NEW: Generate Model2': 'Reply Model',
      'OpenAI Chat Model2': 'Reply Fallback', 'Send a message2': 'Alert: Reply Failed', 'NEW: Generate Parse1': 'Reply Parse',
      'NEW: Log Prep1': 'Log Prep', 'NEW: Log1': 'Log Run', 'NEW: Escalated?1': 'Escalated?', 'HTTP Request5': 'Set Staff Flag',
      'NEW: Deliver Prep1': 'Deliver Prep', 'HTTP Request4': 'Write AI Reply', 'NEW: Sheet Log Prep1': 'Sheet Log Prep',
      'Append row in sheet': 'Append to Tracker',
    },
    outs: { Switch: ['both photos', 'customer car', 'no photos', 'inspiration car'], 'NEW: Switch1': ['trivial', 'full'] },
    nodes: {
      Webhook: ['Receives each inbound message from the CRM (GoHighLevel), from any channel.', 'POST'],
      'Get Conversation ID': ['Looks up the contact’s conversation in the CRM.', 'GET: CRM conversation'],
      'Get Conversation History': ['Loads the recent messages in that conversation.', 'GET: CRM messages'],
      'Get CRM Notes': ['Loads the notes saved on the contact, including any vehicle profile.', 'GET: CRM notes'],
      'Format Conversation History': ['Turns the raw message list into a readable transcript.'],
      'Format Notes': ['Condenses the CRM notes into short context lines.'],
      'Combine Context': ['Combines the transcript and notes into one summary.'],
      'Form Submitted?': ['Checks whether this event came from the lead form rather than a chat reply.'],
      'Read Form Photos': ['Reads the customer and inspiration vehicle photos sent with the form.'],
      'Which Photos?': ['Picks a path by which vehicle photos exist.'],
      'Split Photo Links': ['Splits the two photo links so both vehicles can be described.'],
      'Describe Both Vehicles': ['A vision model describes both vehicles in the photos.', 'analyze: image'],
      'Has Code Fence?': ['Checks whether the model wrapped its JSON in a code fence.'],
      'Remove Code Fence': ['Strips the code fence so the JSON can be read.'],
      'Both Vehicles': ['Saves both vehicle descriptions as fields.'],
      'Describe Customer Car': ['A vision model describes the customer’s vehicle photo.', 'analyze: image'],
      'Customer Car': ['Saves the customer vehicle description.'],
      'Describe Inspiration Car': ['A vision model describes the inspiration vehicle photo.', 'analyze: image'],
      'Inspiration Car': ['Saves the inspiration vehicle description.'],
      'Message From Customer': ['Assembles the form details: message, requested service and timeframe.'],
      [SUBFLOW]: ['Hands lead-form submissions to a separate n8n sub-workflow.'],
      'Car Details Exist?': ['Checks whether any vehicle details were found.'],
      'Form Vehicle Profile': ['Builds a vehicle profile from the photo descriptions.'],
      'Save Form Note': ['Saves the vehicle profile as a CRM note.', 'POST: CRM note'],
      'Empty Message?': ['Checks whether the message text is empty.'],
      'No Attachment?': ['Checks whether there is no attachment either.'],
      'Alert: Empty Message': ['Emails the team when an inbound message arrives empty.', 'send: message'],
      Normalize: ['Builds one canonical message: text, channel, history, CRM notes, photo fields and a duplicate check.'],
      'Has Photo?': ['Branches when the message carries a vehicle photo.'],
      'Photo Links': ['Turns the attachment field into a list of photo links.'],
      'Split Out': ['Emits one item per photo.'],
      'Loop Over Photos': ['Analyses the photos one at a time.'],
      'Analyze Photo': ['A vision model describes the vehicle in each photo.', 'analyze: image'],
      'Collect Photos': ['Collects the photo descriptions into one item.'],
      'Photo Vehicle Profile': ['Builds a vehicle profile from the photo descriptions.'],
      'Save Vehicle Note': ['Saves that profile to the contact’s CRM notes, so later messages remember the car.', 'POST: CRM note'],
      'Merge Vision': ['Merges the photo analysis into the message.'],
      Context: ['Assembles the router’s input from the message, history, notes and photo.'],
      Router: ['A fast model names the service and the vehicle, and flags greetings, spam and escalations.'],
      'Router Model': ['The fast model behind the router.'],
      'Router Fallback': ['Takes over automatically if the router model fails.'],
      'Alert: Router Failed': ['Emails the team if the router fails.', 'send: message'],
      'Router Parse': ['Reads the router’s JSON.'],
      Route: ['Greetings and thanks get a short reply, spam gets none, and everything else takes the full path.'],
      'Trivial Reply': ['A short, friendly reply for greetings and thanks, with no retrieval or pricing.'],
      'Retrieve Knowledge': ['Loads the top service chunks from the Supabase vector store.', 'load: documents'],
      Embeddings: ['Embeds the query for the vector search.'],
      'Filter Chunks': ['Keeps only the chunks that match the router’s services.'],
      'Get Tier Pricing': ['A pricing sub-workflow returns the catalog price tiers for the service.'],
      'Compute Pricing': ['Resolves the vehicle to its catalog category and computes the price in code. No match means: ask for details.'],
      Assemble: ['Assembles the filtered knowledge, prices, history and notes into the reply context.'],
      'Off-Hours?': ['Checks the shop’s local time against business hours.'],
      'Persona Off-Hours': ['Loads the after-hours persona.'],
      'Persona On-Hours': ['Loads the business-hours persona.'],
      'Generate Reply': ['Writes one reply in the shop’s voice, grounded in the assembled knowledge and prices.'],
      'Reply Model': ['The model that writes the reply.'],
      'Reply Fallback': ['Takes over automatically if the reply model fails.'],
      'Alert: Reply Failed': ['Emails the team if the reply fails.', 'send: message'],
      'Reply Parse': ['Reads the reply JSON and its escalate flag.'],
      'Log Prep': ['Prepares the log row and the delivery payload.'],
      'Log Run': ['Logs the run to a Supabase table.', 'create: row'],
      'Escalated?': ['Checks whether a person should take over.'],
      'Set Staff Flag': ['Sets the staff escalation flag on the contact.', 'PUT: CRM contact'],
      'Deliver Prep': ['Prepares the CRM field update with the reply.'],
      'Write AI Reply': ['Writes the reply to a CRM field; the CRM’s send automation delivers it.', 'PUT: CRM contact'],
      'Sheet Log Prep': ['Shapes the conversation row for the tracker sheet.'],
      'Append to Tracker': ['Appends the message and reply to the tracker sheet.', 'append: row'],
    },
    stickies: {
      'Doc: Overview1': ['Reply flow', 'A fast router reads the message, history and photo, a lookup in code prices it from the catalog, and one step writes the reply.'],
      'Doc: Escalation1': ['Escalation', 'When a person should take over, the reply is a short handoff and a staff flag is set on the contact.'],
      'Doc: Pricing1': ['Deterministic pricing', 'Prices come from the catalog tiers through a lookup in code, never from the model, so quotes match the price sheet.'],
      'Doc: Generate1': ['Reply writer', 'One step writes the reply in the on-hours or off-hours persona. A second model takes over if the first fails.'],
      'Doc: Delivery1': ['Delivery and memory', 'The reply goes to a CRM field the send automation delivers. Vehicle details are saved as notes, so the agent remembers the car.'],
    },
  },
  {
    slug: 'social-autonomous-n8n',
    // One of several near-identical client copies, found by content so that no
    // client name is written here (file names carry client brands).
    file: findSocialExport,
    name: 'Autonomous Social Inbox',
    keep: n => !['Get Custom Fields', 'Doc - 5 Slack Card', 'Doc - Credentials & Help'].includes(n.name),
    rename: { 'Manychat keywords': 'ManyChat phrases' },
    outs: {},
    nodes: {
      ...CRM_CONTEXT,
      Webhook: ['Receives every comment and DM event from the CRM (GoHighLevel).', 'POST'],
      'Has Message?': ['Stops early when the event carries no message.'],
      'Manychat keywords': ['Reads the exact ManyChat phrase list that the team maintains in a sheet.', 'read: rows'],
      'Format Conversation History4': ['Combines the transcript and notes into one summary.'],
      'Normalize Input': ['Reads a Facebook, Instagram or TikTok payload by its shape and turns it into one message.'],
      'Store Comment ID?': ['For comments only: checks there is a comment ID to save.'],
      'Update Comment Id': ['Saves the comment ID on the CRM contact for the separate hide workflow.', 'PUT: CRM contact'],
      'Pre-Filter': ['Exact-matches the message against the ManyChat phrases. A message that only starts like one still goes to the AI.'],
      'Needs AI?': ['Sends the message to the model only when the pre-filter did not decide.'],
      'Get KB Blocks1': ['Reads the knowledge base from Notion.', 'getAll: block'],
      'Build System Prompt1': ['Builds the system prompt from the knowledge base.'],
      Generate: ['The model chooses one action: reply, react, hide, escalate, spam or ignore, as JSON.'],
      'Anthropic Chat Model1': ['Primary model for the decision.'],
      'OpenAI Model Fallback': ['Used automatically if the primary model fails.'],
      'Notify: AI Error': ['Emails the team if generation fails.', 'send: message'],
      'Parse LLM2': ['Reads the decision JSON. Small slips are repaired; anything unreadable escalates.'],
      'Resolve From Pre-Filter': ['Builds the same decision object for messages the pre-filter decided.'],
      'Build Decision & Log': ['Packages the action, the reply and the reasoning. An explicit escalate flag outranks the action.'],
      'Build GHL Actions': ['Turns the decision into CRM field writes, tags and a like flag.'],
      'Has Fields?': ['Continues when there are CRM fields to write.'],
      'Has Tags?': ['Continues when there are tags to add.'],
      'Should Like?': ['Continues for Facebook comments that are kept.'],
      'GHL: Write Fields1': ['Writes the reply (or Set Intent = escalate) to CRM fields; the CRM delivers it.', 'PUT: CRM contact'],
      'GHL: Add Tags': ['Adds the spam or hide tag to the contact.', 'POST: CRM tags'],
      Wait: ['Waits a few seconds before liking the comment.'],
      'Meta: Get Page Token (auto)': ['Gets the Facebook Page access for the like.', 'GET: Graph API'],
      'Meta: Like Comment (auto)': ['Likes the kept Facebook comment as the Page.', 'POST: Graph API'],
      'Append row in sheet1': ['Logs the message, decision and action to the tracker sheet.', 'append: row'],
      'Append row in sheet2': ['Logs the same row to a second tab of the tracker.', 'append: row'],
    },
    icons: { 'Meta: Get Page Token (auto)': () => brand('meta'), 'Meta: Like Comment (auto)': () => brand('meta') },
    stickies: {
      'Doc - AUTONOMOUS MODE': ['Autonomous mode', 'The AI acts on its own, with no Slack approval. Decisions become CRM writes or tags, and every message is logged.'],
      'Doc - Overview': ['What this workflow does', 'Watches comments and DMs from Facebook, Instagram and TikTok and decides what to do with each one.'],
      'Doc - 1 Message In': ['1 · A message comes in', 'The CRM calls the webhook; the workflow loads the conversation and the contact’s notes.'],
      'Sticky - Pre-Filter': ['2 · Normalize and filter', 'Each platform payload is read by its shape. Exact ManyChat phrases skip the AI.'],
      'Sticky - Generate': ['3 · The AI decides', 'The system prompt comes from the Notion knowledge base. OpenAI is the automatic fallback.'],
      'Sticky - Route Action': ['4 · Record and act', 'The decision becomes CRM fields or tags. Kept Facebook comments are liked after a short wait.'],
      'Doc - Autonomous Actions': ['Autonomous actions', 'The CRM delivers the reply from the written field. Every message is appended to the tracker sheet.'],
      'Doc - 6 Save Comment IDs2': ['Save comment IDs', 'Comments only: the ID is stored on the contact so a separate workflow can hide it later.'],
    },
  },
];

/* ------------------------------ Transform -------------------------------- */

const AI_ORDER = ['ai_languageModel', 'ai_memory', 'ai_tool', 'ai_outputParser', 'ai_retriever', 'ai_vectorStore', 'ai_embedding'];
const ROOT_DEFAULT_AI = { agent: ['ai_languageModel', 'ai_memory', 'ai_tool'], chainLlm: ['ai_languageModel'] };
const ALLOWED_OP = /^(GET|POST|PUT|PATCH|DELETE)$/;
const short = type => type.split('.').pop();
const slugify = text => text.toLowerCase().replace(/\?/g, ' q').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'node';

function build(cfg) {
  const raw = JSON.parse(readFileSync(typeof cfg.file === 'function' ? cfg.file() : cfg.file, 'utf8'));
  const display = n => cfg.rename[n.name] ?? (short(n.type) === 'executeWorkflow' ? SUBFLOW : n.name);
  const wf = Array.isArray(raw) ? raw[0] : raw;
  const selected = wf.nodes.filter(cfg.keep);
  const stickies = selected.filter(n => short(n.type) === 'stickyNote');
  const real = selected.filter(n => short(n.type) !== 'stickyNote');
  const names = new Set(real.map(n => n.name));

  // Connections between kept nodes only.
  const links = [];
  for (const [source, byType] of Object.entries(wf.connections ?? {})) {
    if (!names.has(source)) continue;
    for (const [type, outputs] of Object.entries(byType ?? {})) {
      (outputs ?? []).forEach((targets, out) => (targets ?? []).forEach(t => {
        if (t && names.has(t.node)) links.push({ source, target: t.node, type: t.type ?? type, out, in: t.index ?? 0 });
      }));
    }
  }
  // Drop nodes left with no connection at all.
  const linked = new Set(links.flatMap(l => [l.source, l.target]));
  const nodes = real.filter(n => linked.has(n.name));

  const ids = new Map();
  const used = new Set();
  for (const n of nodes) {
    const label = display(n);
    let id = slugify(label), i = 2;
    while (used.has(id)) id = `${slugify(label)}-${i++}`;
    used.add(id); ids.set(n.name, id);
  }

  const icons = {};
  const iconKey = icon => {
    const key = JSON.stringify(icon);
    let found = Object.entries(icons).find(([, value]) => JSON.stringify(value) === key)?.[0];
    if (!found) { found = `i${Object.keys(icons).length}`; icons[found] = icon; }
    return found;
  };

  const outNodes = nodes.map(n => {
    const s = short(n.type);
    const incoming = links.filter(l => l.target === n.name), outgoing = links.filter(l => l.source === n.name);
    const aiInLinks = incoming.filter(l => l.type !== 'main');
    const aiOut = [...new Set(outgoing.filter(l => l.type !== 'main').map(l => l.type))];
    const mainIn = incoming.filter(l => l.type === 'main'), mainOut = outgoing.filter(l => l.type === 'main');

    const aiPorts = new Map();
    for (const t of ROOT_DEFAULT_AI[s] ?? []) aiPorts.set(`${t}:0`, { type: t, index: 0 });
    for (const l of aiInLinks) aiPorts.set(`${l.type}:${l.in}`, { type: l.type, index: l.in });
    const ai = [...aiPorts.values()].sort((a, b) => AI_ORDER.indexOf(a.type) - AI_ORDER.indexOf(b.type) || a.index - b.index);

    const isTrigger = s === 'webhook' || /Trigger$/.test(s);
    const kind = aiOut.length && !mainIn.length && !mainOut.length ? 'sub' : isTrigger ? 'trigger' : ai.length ? 'root' : 'regular';

    // Output labels follow n8n: If → true/false, Loop → done/loop, error outputs → Success/Error.
    const usedOuts = mainOut.reduce((m, l) => Math.max(m, l.out + 1), 0);
    let outs;
    if (kind === 'sub') outs = [];
    else if (cfg.outs[n.name]) outs = cfg.outs[n.name];
    else if (s === 'if') outs = ['true', 'false'];
    else if (s === 'splitInBatches') outs = ['done', 'loop'];
    else if (n.onError === 'continueErrorOutput') outs = ['Success', 'Error'];
    else outs = Array.from({ length: Math.max(1, usedOuts) }, (_, i) => (usedOuts > 1 ? String(i) : ''));
    const ins = kind === 'sub' || kind === 'trigger' ? 0 : Math.max(1, mainIn.reduce((m, l) => Math.max(m, l.in + 1), 0));

    const [desc, subtitle] = cfg.nodes[display(n)] ?? cfg.nodes[n.name] ?? [];
    let sub = subtitle;
    if (!sub && s === 'httpRequest' && ALLOWED_OP.test(String(n.parameters?.method ?? 'GET'))) sub = String(n.parameters?.method ?? 'GET');
    const icon = (cfg.icons?.[n.name] ?? TYPE_ICON[s] ?? (() => lucide('box', '#d6d6dc')))();
    const width = kind === 'sub' ? 80 : kind === 'root' ? (ai.length > 3 ? 320 : 256) : 100;
    const node = {
      id: ids.get(n.name),
      name: display(n),
      type: n.type.replace("@n8n/", ""), // package scope dropped; the UI shows the type label
      v: n.typeVersion ?? 1,
      x: Math.round(n.position[0]), y: Math.round(n.position[1]),
      w: width, h: kind === 'sub' ? 80 : 100,
      kind,
      tl: TYPE_LABEL[s] ?? s,
      icon: iconKey(icon),
      desc: desc ?? TYPE_DESC[s] ?? 'A step in the workflow.',
      ins,
      outs,
    };
    if (sub) node.sub = sub;
    if (ai.length) node.ai = ai.map(p => (p.index ? `${p.type}:${p.index}` : p.type));
    if (aiOut.length) node.aiOut = aiOut[0];
    return node;
  });

  const edges = links.map((l, i) => {
    const main = l.type === 'main';
    const edge = { id: `e${i}`, s: ids.get(l.source), t: ids.get(l.target), sh: main ? `o${l.out}` : l.type, th: main ? `i${l.in}` : (l.in ? `${l.type}:${l.in}` : l.type) };
    if (!main) edge.ai = 1;
    return edge;
  });

  // The sticky text is ours and much shorter than the original notes, so each
  // sticky is shrunk to fit it, keeping the edge that faces its nodes: a note
  // above its group keeps its bottom edge, any other note its top edge.
  const notes = stickies.flatMap(n => {
    const text = cfg.stickies[n.name];
    if (!text) return [];
    const p = n.parameters ?? {};
    const x = Math.round(n.position[0]), y = Math.round(n.position[1]);
    const w = Number(p.width) || 240, h = Number(p.height) || 160;
    const room = Math.min(w - 40, 560);
    const lines = (str, px) => Math.ceil(str.length * px * 1.15 / room); // 1.15: room for word wrapping
    const fit = Math.round(32 + lines(text[0], 10.5) * 25 + 8 + lines(text[1], 7.4) * 22 + 20);
    const nearest = real
      .filter(m => m.position[0] + 50 > x && m.position[0] + 50 < x + w)
      .map(m => ({ above: m.position[1] >= y + h, gap: m.position[1] >= y + h ? m.position[1] - (y + h) : Math.abs(m.position[1] - y) }))
      .sort((l, r) => l.gap - r.gap)[0];
    const height = Math.min(h, fit);
    return [{ x, y: nearest?.above ? y + h - height : y, w, h: height, color: Number(p.color) || 1, title: text[0], text: text[1] }];
  });

  return { name: cfg.name, nodes: outNodes, edges, stickies: notes, icons };
}

/* ------------------------------ Safety check ----------------------------- */

const FORBIDDEN = [
  [/https?:|www\.|\.com\b|\.io\b|\.co\b/i, 'URL'],
  [/@/, 'email or handle'],
  [/\d{5,}/, 'long digit run'],
  [/\d{3}[-. )]\d{3}[-. ]\d{4}/, 'phone number'],
  // Client and brand names, base64-encoded so they never appear in this repo as text.
  [new RegExp(Buffer.from('bHVtZW58a2lyYWh8Y291bnRyeXBvbGl0YW58c2hlbGwgP3Nob2NrfHNoZWxseXxzdHJtZmxvd3x0b2Jp', 'base64').toString(), 'i'), 'client name'],
  [/sk-|eyJ|pit-|bearer|apikey|api[_ -]?key|secret|password|token=/i, 'secret'],
  [/\{\{|\$json|\$\(/, 'n8n expression'],
];

mkdirSync(outDir, { recursive: true });
for (const cfg of WORKFLOWS) {
  const data = build(cfg);
  // The icon paths are vector data; check everything else strictly.
  const text = JSON.stringify({ ...data, icons: Object.fromEntries(Object.entries(data.icons).map(([k, v]) => [k, { ...v, p: v.p ? '' : undefined }])) });
  for (const [re, label] of FORBIDDEN) {
    const hit = text.match(re);
    if (hit) throw new Error(`${cfg.slug}: output contains a ${label}: "${text.slice(Math.max(0, hit.index - 40), hit.index + 40)}"`);
  }
  writeFileSync(path.join(outDir, `${cfg.slug}.json`), JSON.stringify(data));
  console.log(`${cfg.slug}: ${data.nodes.length} nodes, ${data.edges.length} edges, ${data.stickies.length} notes, ${Object.keys(data.icons).length} icons`);
  if (process.argv.includes('--ids')) console.log(data.nodes.map(n => `  ${n.id}  ${n.kind}${n.outs.length > 1 ? ` [${n.outs.join('|')}]` : ''}`).join('\n'));
}
