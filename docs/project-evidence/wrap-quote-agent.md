# wrap-quote-agent evidence

Source: an n8n workflow export supplied by the owner ("Sell More Wraps", main agent). The export is not shipped; only a curated, sanitized architecture appears on the site. Client and persona names are omitted from public pages.

| Claim | Evidence | Confidence / boundary | Public wording |
| --- | --- | --- | --- |
| Any-channel normalization with history, notes and photo | Workflow node `NEW: Normalize` (code comments: canonical object, dedup key, photo fields, off-hours inputs) | Node configuration observed; runtime unverified | A normalize step turns any channel into one canonical message. |
| Vehicle photo analysis saved to CRM notes | Nodes `Analyze image` (OpenAI image analyze), `Cars' JSON Profile`, `Create Note`; `Doc: Delivery` sticky | Observed; vision quality unverified | Image analysis profiles the vehicle; details are saved to CRM notes. |
| Router model and trivial-reply branch | Nodes `NEW: Router`, `NEW: Router Parse`, `NEW: Switch`, `NEW: Trivial Reply`; `Doc: Overview` | Observed | A small router identifies services and vehicles; greetings get a short reply. |
| Retrieval filtered by intent | Nodes `NEW: Embeddings`, `NEW: Retrieve` (Supabase vector store, load mode, topK 20), `NEW: Filter Chunks` (code comments) | Observed | Retrieved chunks are filtered by the router's intents in code. |
| Deterministic catalog pricing with empty-catalog guard | Nodes `NEW: Get Pricing`, `NEW: Get Modifiers`, `NEW: Get Category Map` (Google Sheets), `NEW: Compute Pricing` (code comments) | Observed; the export's own "audited match" note has no supplied method, so it is not published | Prices come from a code lookup over the catalog. |
| Persona, bounded broaden, escalation, delivery | Nodes `NEW: Off-Hours?`, `NEW: Persona On/Off-Hours`, `NEW: Needs More?` → `NEW: Broaden` (one-shot), `NEW: Escalated?`, `NEW: Deliver Prep`; stickies `Doc: Escalation`, `Doc: Generate`, `Doc: Delivery` | Observed; live delivery unverified | One generation step writes the reply; escalation sets a staff flag; the reply is written to a CRM field. |

The export's cost and accuracy statements are omitted because no measurement method or data was supplied. No screenshots exist; the cover is an implementation diagram. Personal role and quantitative benefit need owner confirmation.
