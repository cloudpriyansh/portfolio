# social-autonomous-n8n evidence

Source: three n8n workflow exports supplied by the owner (two "Autonomous Workflow" client copies and one "Slack Pre-Autonomous" copy). They share the same template as `hotel-social-n8n`; one autonomous copy was selected as representative and the client names are omitted. The exports are not shipped.

| Claim | Evidence | Confidence / boundary | Public wording |
| --- | --- | --- | --- |
| Shape-based payload normalization (Facebook, Instagram, TikTok) | Node `Normalize Input` (code comments on matching payload shape, TikTok attribution) | Observed; runtime unverified | Normalizes each platform payload by its shape. |
| Exact-match ManyChat pre-filter from a sheet | Nodes `Manychat keywords` (Google Sheets), `Pre-Filter` (code comments: exact match, fail-safe), `Needs AI?` | Observed | Exact-match pre-filter with a sheet-maintained phrase list. |
| Notion knowledge base in the system prompt | Nodes `Get KB Blocks1` (Notion block getAll), `Build System Prompt1` | Observed in the selected copy | System prompt built from a live Notion knowledge base. |
| Six-way decision, model fallback, safe parsing | Nodes `Generate`, `Anthropic Chat Model1`, `OpenAI Model Fallback`, `Parse LLM2` (repair then escalate), `Notify: AI Error`; sticky `Sticky - Generate` | Observed | Reply, react, hide, escalate, spam or ignore; OpenAI fallback; unparseable output escalates. |
| Autonomous CRM actions, Facebook like, audit log | Nodes `Build Decision & Log`, `Build GHL Actions`, `GHL: Write Fields1`, `GHL: Add Tags`, `Should Like?` → `Wait` → `Meta: Like Comment (auto)`, `Append row in sheet1/2`; stickies `Doc - AUTONOMOUS MODE`, `Doc - Autonomous Actions` | Observed; live delivery unverified | Decisions become CRM field writes or tags; every message is logged. |
| Comment IDs saved for a separate hide workflow | Nodes `Store Comment ID?`, `Update Comment Id`; sticky `Doc - 6 Save Comment IDs` | Observed | Comment IDs are saved for a later hide workflow. |

No screenshots exist; the cover is an implementation diagram. Volume, reply quality and personal authorship are not verified.
