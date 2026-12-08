// MyChatPDF demo engine: pure sample logic, no React and no network.
// It mirrors the product's flow: a document moves through processing states,
// then each question is answered only from that document's passages, with
// citations back to the page and passage, or the honest fallback.
import { docSpec, type DocSpec, type DocStatus } from './data';

export const PROCESSING: { status: DocStatus; label: string; ms: number }[] = [
  { status: 'uploaded', label: 'Uploaded', ms: 500 },
  { status: 'extracting', label: 'Extracting', ms: 1100 },
  { status: 'chunking', label: 'Chunking', ms: 800 },
  { status: 'embedding', label: 'Embedding', ms: 1000 },
  { status: 'indexing', label: 'Indexing', ms: 800 },
];

/** The status line the source app shows for each processing state. */
export function statusLabel(status: DocStatus) {
  switch (status) {
    case 'uploaded': return 'Uploading file...';
    case 'extracting': return 'Reading document...';
    case 'chunking': case 'embedding': case 'indexing': return 'Preparing document for chat...';
    case 'ready': return 'Ready to chat';
    case 'failed': return 'Processing failed. Retry or delete this document.';
  }
}
export const progressOf = (status: DocStatus) => status === 'ready' ? 100 : status === 'failed' ? 0 : Math.round(((PROCESSING.findIndex(step => step.status === status) + .5) / PROCESSING.length) * 100);

export const SCANNED_ERROR = 'This PDF appears to be scanned or image-based. Phase 1 supports text-based PDFs only.';
export const FALLBACK = 'The document does not provide enough information to answer that.';
export const PROMPTS = ['Summarize this document.', 'What are the key takeaways?', 'List action items.', 'What should I pay attention to?'];

/** Passage counts for the sample documents (one chunk per passage here). */
export const chunkCount = (doc: DocSpec) => doc.pages.reduce((sum, page) => sum + page.blocks.filter(block => block.kind !== 'title' && block.kind !== 'meta').length, 0);

export type Citation = { page: number; block: string };
export type Reply = { text: string; topic: string | null; grounded: boolean };

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hits = (question: string, key: string) => new RegExp(`(^|[^a-z])${escape(key)}`).test(question);
const FOLLOW_UP = /\b(it|its|that|this|they|them|those|these|there|same)\b/;
// Questions about the outside world are never answered from the document.
const OFF_TOPIC = /\b(football|soccer|cricket|basketball|baseball|sports?|weather|forecast|president|election|movies?|films?|recipes?|bitcoin|crypto|jokes?|news|capital of|songs?|tv)\b/;

/** Picks the answer for a question, using the previous topic for follow-ups. */
export function answer(docId: string, raw: string, lastTopic: string | null): Reply {
  const doc = docSpec(docId);
  const question = raw.toLowerCase().replace(/[’]/g, '\'').trim();
  if (!doc) return { text: FALLBACK, topic: null, grounded: false };
  if (/^(hi|hello|hey|thanks|thank you|ok|okay)\b[\s!.?]*$/.test(question) || /^(hi|hello|hey)\b/.test(question) && question.length < 18) {
    return { text: `Hi! Ask me anything about ${doc.name} and I’ll answer from its pages, with citations you can open.`, topic: lastTopic, grounded: false };
  }
  if (OFF_TOPIC.test(question)) return { text: FALLBACK, topic: lastTopic, grounded: false };
  const insight = /summar|overview|tl;?dr/.test(question) ? 'summary' : /takeaway|key point|highlight/.test(question) ? 'takeaways' : /action item|to-?do|next step|what should (i|we) do/.test(question) ? 'actions' : /pay attention|watch out|risk|red flag|careful/.test(question) ? 'attention' : null;
  if (insight) return { text: doc.insights[insight], topic: lastTopic, grounded: true };

  const followUp = !!lastTopic && FOLLOW_UP.test(question);
  let best = null as null | { id: string; score: number; text: string; topic: string };
  for (const item of doc.answers) {
    let score = item.keys.reduce((sum, key) => sum + (hits(question, key) ? (key.length > 5 ? 2 : 1) : 0), 0);
    if (item.follow) score = score && (followUp && item.follow === lastTopic ? score + 2 : score - 1);
    else if (followUp && item.topic === lastTopic && score) score += 1;
    if (score > 0 && (!best || score > best.score)) best = { id: item.id, score, text: item.text, topic: item.topic };
  }
  if (doc.absent.some(term => hits(question, term))) {
    const near = best ? citations(best.text)[0] : null;
    return { text: near ? `${FALLBACK} The nearest related passage {{${near.page}:${near.block}}} does not mention it either.` : FALLBACK, topic: lastTopic, grounded: false };
  }
  if (!best && followUp && lastTopic) {
    const same = doc.answers.find(item => item.topic === lastTopic && !item.follow);
    if (same) return { text: same.text, topic: same.topic, grounded: true };
  }
  if (!best) return { text: FALLBACK, topic: lastTopic, grounded: false };
  return { text: best.text, topic: best.topic, grounded: true };
}

const MARK = /\{\{(\d+):([a-z0-9]+)\}\}/g;
export function citations(text: string): Citation[] {
  return [...text.matchAll(MARK)].map(match => ({ page: Number(match[1]), block: match[2] }));
}

/** Splits text into stream tokens: words, spaces and whole citation markers. */
export function tokens(text: string) {
  return text.split(/(\{\{\d+:[a-z0-9]+\}\}|\s+)/).filter(Boolean);
}

export type Segment = { kind: 'text'; text: string; bold: boolean } | { kind: 'cite'; page: number; block: string };
/** Parses one line of an answer into text runs, bold runs and citation chips. */
export function segments(line: string): Segment[] {
  const out: Segment[] = [];
  for (const part of line.split(/(\{\{\d+:[a-z0-9]+\}\}|\*\*[^*]+\*\*)/).filter(Boolean)) {
    const cite = /^\{\{(\d+):([a-z0-9]+)\}\}$/.exec(part);
    const prev = out[out.length - 1];
    // Back-to-back citations of one page become one chip that highlights each passage.
    if (cite && prev?.kind === 'cite' && prev.page === Number(cite[1])) prev.block += `+${cite[2]}`;
    else if (cite) out.push({ kind: 'cite', page: Number(cite[1]), block: cite[2] });
    else if (/^\*\*[^*]+\*\*$/.test(part)) out.push({ kind: 'text', text: part.slice(2, -2), bold: true });
    else out.push({ kind: 'text', text: part.replace(/\*\*/g, ''), bold: false });
  }
  return out;
}

/** A short conversation title from the first question. */
export const titleFrom = (question: string) => {
  const clean = question.replace(/[?.!]+$/, '').trim();
  if (clean.length <= 34) return clean;
  const cut = clean.slice(0, 33);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 16 ? cut.lastIndexOf(' ') : 33).trim()}…`;
};
